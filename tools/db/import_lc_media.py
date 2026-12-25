"""Gắn file audio thật cho các bộ đề LC (GĐ3).

Nguồn: folder Drive đã tải về (data-src/), mỗi bộ đề 1 folder:
  L1, L2, L3-EX ... L8-EX -> 4.1. Listening/Sub. LC. Lesson <k>/Sub. LC. Lesson <k> (Làm ở nhà)
  L3-AT ... L8-AT         -> 4.1. Listening/Sub. LC. Lesson <k>/Actual Test <m> (Làm trên lớp)
  BTVN<N>                 -> 4.3. Bộ BTVN/4.3.1. Listening/Sub. LC. BTVN <N>
  (BTVN 2, 6 còn 1 bản giống hệt trong folder Lesson 1, 2 "(Làm trên lớp)": không dùng bản đó.)
  L1-WARM: Drive không có audio.

Trong folder, file mp3 được nhận theo tên:
  Part 1/Q3.mp3, Part 2/Part 2 - BTVN 09.12.mp3 -> câu Part 1/2 (số câu = số cuối tên) -> questions.audio_id
  TEST 01_PART 3_32-34.mp3, Test_06-32-34.mp3    -> nhóm Part 3/4               -> question_groups.audio_id
  Part 3 - Full.mp3, Audio - Full.mp3             -> cả bộ                       -> question_sets.full_audio_id
Không dùng: "Part 1 - Full" + "Part 2 - Full" của bộ Part 1-2 (2 file cho 1 bộ, DB chỉ có
1 chỗ, mà file từng câu đã đủ), "Audio 10 câu nghe nhắc lại" (không ứng với câu nào).

Mỗi file 1 dòng media_files: id '/lc/audio/<tên>.mp3' (server phục vụ ở '/media' + id,
đọc file ở local_path), Drive id tra trong docs/drive-inventory.md, thời lượng đo bằng
ffprobe (chạy song song cho nhanh). File ffprobe không đọc được -> status 'broken', không gắn.

File nguồn hỏng/thiếu được dựng lại bằng ffmpeg vào data-build/lc/ (không đưa lên git;
dựng lại được bất cứ lúc nào, không cần mạng). File đã dựng được dùng lại nếu nó mới hơn
mọi file nguồn của nó; nguồn đổi thì dựng lại. ffmpeg lỗi -> cảnh báo, bỏ qua file đó:
  - file cả bộ hỏng (L3-AT "Audio - Full.mp3" chỉ 51 KB) -> ghép các đoạn cắt lẻ của bộ đó;
  - đoạn thiếu có khung thời gian trong CUTS (L6-AT 92-94) -> cắt từ file cả bộ.
"""
import re
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path

from dbutil import DATA_DIR, ROOT, upsert
from drive_inventory import drive_id

LISTENING = DATA_DIR / '4.1. Listening'
BTVN_LC = DATA_DIR / '4.3. Bộ BTVN' / '4.3.1. Listening'
BUILD_DIR = ROOT / 'data-build' / 'lc'

QUESTION_FILE = re.compile(r'(\d+)\.mp3$')        # số cuối tên file, trong folder "Part 1"/"Part 2"
GROUP_FILE = re.compile(r'(?:TEST \d+_PART [34]_|Test_\d+-)(\d+)-(\d+)\.mp3$')
FULL_FILE = re.compile(r'(?:Part [34] - Full|Audio - Full)\.mp3$')

# Đoạn thiếu trên Drive, cắt lại từ file cả bộ: (bộ, câu đầu) -> (giây bắt đầu, giây kết thúc).
# Test_06-92-94.mp3 không có. Đo 1 lần bằng cách so đường bao âm lượng của các đoạn còn
# lại với "Audio - Full.mp3" của L6-AT: các đoạn nằm nối tiếp nhau, 89-91 kết thúc ở
# 569,2 s và 95-97 bắt đầu ở 653,7 s, nên 92-94 là khoảng giữa (84,5 s, dài cỡ các đoạn khác).
CUTS = {('L6-AT', 92): (569.2, 653.7)}


@dataclass
class Clips:
    """Các file mp3 tìm thấy trong folder của 1 bộ đề."""
    questions: dict = field(default_factory=dict)   # (part, số câu) -> file
    groups: dict = field(default_factory=dict)      # (câu đầu, câu cuối) -> file
    full: Path | None = None                        # file cả bộ
    rars: list = field(default_factory=list)        # tên file .rar (có thể chứa đoạn còn thiếu)


@dataclass
class Audio:
    """1 file sẽ ghi vào media_files, và dòng sẽ trỏ tới nó."""
    media_id: str       # '/lc/audio/L3-EX-G32.mp3'
    path: Path          # file trên đĩa (trong data-src/ hoặc data-build/)
    table: str          # bảng chứa dòng trỏ tới file
    column: str         # cột trỏ tới file: audio_id / full_audio_id
    row_id: str         # id của dòng đó


def run(con) -> list[str]:
    warnings: list[str] = []
    if not shutil.which('ffprobe'):
        warnings.append('Máy chưa cài ffprobe (gói ffmpeg): không đo được audio, mọi file bị coi là hỏng')
    # 1) Lập danh sách file cần gắn (và dựng file thay thế nếu cần).
    audios: list[Audio] = []
    for (set_id,) in con.execute(
            "SELECT id FROM question_sets WHERE skill = 'LC' AND source = 'lcBook' ORDER BY id").fetchall():
        audios += plan_set(con, set_id, warnings)
    # Gỡ mọi link audio do importer này gắn lần trước, rồi gắn lại ở bước 3 (cùng 1
    # transaction nên không có lúc nào DB thiếu link). Nhờ vậy file nay hỏng/mất không
    # còn bị trỏ tới. Chỉ importer này dùng id '/lc/audio/...'.
    for table, column in (('questions', 'audio_id'), ('question_groups', 'audio_id'),
                          ('question_sets', 'full_audio_id')):
        con.execute(f"UPDATE {table} SET {column} = NULL WHERE {column} LIKE '/lc/audio/%'")
    # 2) Đo thời lượng tất cả (ffprobe mỗi file ~50 ms; chạy 8 luồng song song).
    with ThreadPoolExecutor(max_workers=8) as pool:
        seconds = list(pool.map(duration, [a.path for a in audios]))
    # 3) Ghi DB.
    for audio, sec in zip(audios, seconds):
        save(con, audio, sec, warnings)
    return warnings


# ---------------------------------------------------------------- tìm file

def plan_set(con, set_id: str, warnings: list[str]) -> list[Audio]:
    folder = source_folder(set_id)
    if folder is None:
        warnings.append(f'{set_id}: Drive không có folder audio cho bộ này')
        return []
    clips = scan(folder)
    rows = con.execute(
        'SELECT q.id, q.part, CAST(sq.display_label AS INTEGER), q.group_id FROM set_questions sq '
        'JOIN questions q ON q.id = sq.question_id WHERE sq.set_id = ? ORDER BY sq.position',
        (set_id,)).fetchall()
    singles = plan_questions(set_id, rows, clips, warnings)
    groups, complete = plan_groups(set_id, rows, clips, warnings)
    full = plan_full(set_id, clips, groups if complete else [], warnings)
    return singles + groups + full


def source_folder(set_id: str) -> Path | None:
    """Folder Drive chứa audio của bộ đề, hoặc None nếu không có."""
    m = re.fullmatch(r'BTVN(\d+)', set_id)
    if m:
        folder = BTVN_LC / f'Sub. LC. BTVN {m[1]}'
        return folder if folder.is_dir() else None
    m = re.fullmatch(r'L(\d)(?:-(EX|AT))?', set_id)      # L1-WARM không khớp
    if not m:
        return None
    # "Lesson*" vì tên folder Lesson 2 có 2 dấu cách: 'Sub. LC. Lesson  2 (Làm ở nhà)'.
    pattern = 'Actual Test * (Làm trên lớp)' if m[2] == 'AT' else f'Sub. LC. Lesson*{m[1]} (Làm ở nhà)'
    found = sorted((LISTENING / f'Sub. LC. Lesson {m[1]}').glob(pattern))
    return found[0] if len(found) == 1 else None


def scan(folder: Path) -> Clips:
    clips = Clips(rars=sorted(p.name for p in folder.glob('*.rar')))
    for path in sorted(folder.rglob('*.mp3')):
        part_dir = re.fullmatch(r'Part ([12])', path.parent.name)
        single, group = QUESTION_FILE.search(path.name), GROUP_FILE.search(path.name)
        if part_dir and single:
            clips.questions[(int(part_dir[1]), int(single[1]))] = path
        elif group:
            clips.groups[(int(group[1]), int(group[2]))] = path
        elif FULL_FILE.search(path.name):
            clips.full = path
    return clips


def plan_questions(set_id: str, rows: list, clips: Clips, warnings: list[str]) -> list[Audio]:
    """Part 1/2: mỗi câu 1 file. Id media đặt theo id câu: '/lc/audio/BTVN1-p1-3.mp3'."""
    audios, missing = [], []
    for qid, part, num, _ in rows:
        if part > 2:
            continue
        path = clips.questions.get((part, num))
        if path:
            audios.append(Audio(f'/lc/audio/{qid}.mp3', path, 'questions', 'audio_id', qid))
        else:
            missing.append(qid)
    if missing:
        warnings.append(f'{set_id}: {len(missing)} câu Part 1/2 không có file audio: {", ".join(missing)}')
    return audios


def plan_groups(set_id: str, rows: list, clips: Clips, warnings: list[str]) -> tuple[list[Audio], bool]:
    """Part 3/4: mỗi nhóm 1 file. Trả về (các file, có đủ cho mọi nhóm không)."""
    members: dict[str, list[int]] = {}           # id nhóm -> các số câu, theo thứ tự câu
    for qid, part, num, group_id in rows:
        if part < 3:
            continue
        if group_id is None:
            warnings.append(f'{qid}: câu Part {part} chưa thuộc nhóm nào, không gắn được audio')
            continue
        members.setdefault(group_id, []).append(num)

    audios, missing = [], []
    for group_id, nums in members.items():
        first, last = min(nums), max(nums)
        path = clips.groups.get((first, last)) or cut_from_full(set_id, first, last, clips, warnings)
        if path:
            audios.append(Audio(f'/lc/audio/{group_id}.mp3', path, 'question_groups', 'audio_id', group_id))
        else:
            missing.append(f'{first}-{last}')
    if missing:
        where = f'; có thể nằm trong {", ".join(clips.rars)} (chưa giải nén)' if clips.rars else ''
        warnings.append(f'{set_id}: {len(missing)}/{len(members)} nhóm chưa có audio cắt lẻ '
                        f'({", ".join(missing)}){where}')
    return audios, not missing


def plan_full(set_id: str, clips: Clips, groups: list[Audio], warnings: list[str]) -> list[Audio]:
    """File nghe cả bộ. Hỏng thì ghép lại từ các đoạn nhóm (khi có đủ đoạn)."""
    if clips.full is None:
        return []
    path = clips.full
    if duration(path) is None:                   # ffprobe không đọc được: file hỏng
        kb = path.stat().st_size // 1024
        if not groups:
            warnings.append(f'{set_id}: {path.name} trên Drive hỏng ({kb} KB), không đủ đoạn để ghép lại')
            return []
        broken = [g.path.name for g in groups if duration(g.path) is None]
        if broken:
            warnings.append(f'{set_id}: {path.name} trên Drive hỏng ({kb} KB), đoạn để ghép cũng hỏng: {broken}')
            return []
        path = BUILD_DIR / f'{set_id}-full.mp3'
        if not is_fresh(path, [g.path for g in groups]) and not concat([g.path for g in groups], path):
            warnings.append(f'{set_id}: ffmpeg không ghép được file cả bộ, bỏ qua')
            return []
        warnings.append(f'{set_id}: {clips.full.name} trên Drive hỏng ({kb} KB), '
                        f'đã ghép lại từ {len(groups)} đoạn cắt lẻ -> {path.relative_to(ROOT)}')
    return [Audio(f'/lc/audio/{set_id}-full.mp3', path, 'question_sets', 'full_audio_id', set_id)]


def cut_from_full(set_id: str, first: int, last: int, clips: Clips, warnings: list[str]) -> Path | None:
    """Cắt đoạn còn thiếu từ file cả bộ, nếu đã đo khung thời gian của nó (CUTS)."""
    span = CUTS.get((set_id, first))
    if span is None or clips.full is None:
        return None
    start, end = span
    out = BUILD_DIR / f'{set_id}-G{first}.mp3'
    if duration(clips.full) is None:
        warnings.append(f'{set_id}: cần cắt đoạn {first}-{last} nhưng {clips.full.name} hỏng')
        return None
    if not is_fresh(out, [clips.full]) and not ffmpeg(
            ['-ss', str(start), '-t', f'{end - start:.2f}', '-i', str(clips.full)], out):
        warnings.append(f'{set_id}: ffmpeg không cắt được đoạn {first}-{last}, bỏ qua')
        return None
    warnings.append(f'{set_id}: Drive thiếu đoạn {first}-{last}, đã cắt từ {clips.full.name} '
                    f'({start}-{end} s) -> {out.relative_to(ROOT)}')
    return out


# ---------------------------------------------------------------- ffmpeg / ffprobe

FFPROBE_TIMEOUT_SEC = 60                         # file treo ffprobe quá lâu thì coi như hỏng


def duration(path: Path) -> float | None:
    """Thời lượng (giây) theo ffprobe; None nếu không đọc được (file hỏng, ffprobe treo,
    hoặc máy chưa cài ffprobe: run() đã cảnh báo riêng trường hợp này)."""
    try:
        result = subprocess.run(
            ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)],
            capture_output=True, text=True, timeout=FFPROBE_TIMEOUT_SEC)
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return None
    try:
        return round(float(result.stdout.strip()), 2) if result.returncode == 0 else None
    except ValueError:                           # in ra 'N/A' hoặc rỗng
        return None


def is_fresh(out: Path, sources: list[Path]) -> bool:
    """File dựng sẵn còn dùng được: có, và mới hơn mọi file nguồn (nguồn đổi thì dựng lại)."""
    return out.is_file() and out.stat().st_mtime >= max(s.stat().st_mtime for s in sources)


def concat(parts: list[Path], out: Path) -> bool:
    """Nối các file mp3 liền nhau (không nén lại) bằng "concat demuxer" của ffmpeg."""
    out.parent.mkdir(parents=True, exist_ok=True)
    listing = out.with_suffix('.txt')
    # Mỗi dòng: file '<đường dẫn>'; dấu ' trong đường dẫn phải viết thành '\''.
    listing.write_text(''.join("file '" + str(p).replace("'", "'\\''") + "'\n" for p in parts),
                       encoding='utf-8')
    try:
        return ffmpeg(['-f', 'concat', '-safe', '0', '-i', str(listing)], out)
    finally:
        listing.unlink()


def ffmpeg(input_args: list[str], out: Path) -> bool:
    """Chạy ffmpeg chỉ chép luồng âm thanh (-c copy: không nén lại, bỏ ảnh bìa và tag).
    Trả về False nếu ffmpeg lỗi (nơi gọi cảnh báo và bỏ qua file, không làm hỏng cả build).

    Ghi ra file tạm rồi mới đổi tên, để nếu dừng giữa chừng thì không để lại
    file dở mà lần build sau tưởng là đã xong.
    """
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_name(out.stem + '.tmp.mp3')
    result = subprocess.run(['ffmpeg', '-v', 'error', '-y', *input_args,
                             '-map', '0:a', '-c', 'copy', '-map_metadata', '-1', str(tmp)])
    if result.returncode != 0:
        tmp.unlink(missing_ok=True)
        return False
    tmp.replace(out)
    return True


# ---------------------------------------------------------------- ghi DB

def save(con, audio: Audio, seconds: float | None, warnings: list[str]) -> None:
    from_drive = DATA_DIR in audio.path.parents
    rel_drive = audio.path.relative_to(DATA_DIR) if from_drive else None
    if from_drive and drive_id(str(rel_drive)) is None:
        warnings.append(f'{rel_drive}: không tìm thấy trong docs/drive-inventory.md (drive_file_id để trống)')
    upsert(con, 'media_files', {
        'id': audio.media_id, 'kind': 'audio',
        'local_path': str(audio.path.relative_to(ROOT)),
        'drive_file_id': drive_id(str(rel_drive)) if from_drive else None,
        'drive_path': f'{DATA_DIR.name}/{rel_drive.parent}' if from_drive else None,
        'size_bytes': audio.path.stat().st_size,
        'duration_sec': seconds,
        'status': 'ok' if seconds else 'broken',
    })
    if seconds is None:
        warnings.append(f'{audio.path.relative_to(ROOT)}: ffprobe không đọc được, không gắn')
        return
    # Tên bảng/cột lấy từ code của mình (không từ dữ liệu ngoài) nên ghép thẳng vào SQL được.
    con.execute(f'UPDATE {audio.table} SET {audio.column} = ? WHERE id = ?',
                (audio.media_id, audio.row_id))
