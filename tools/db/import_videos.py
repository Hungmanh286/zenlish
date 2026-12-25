"""Gắn "Video chữa chi tiết" (mỗi câu 1 video) vào questions.video_id (GĐ5).

Video nằm trong các folder tên "Video chữa chi tiết" trên Drive. Bộ đề đoán từ folder cha:
  4.2. Reading/Su.RC. Lesson <k>/...                  -> RC-L<k>-EX (phần luyện tập của lesson)
  4.1. Listening/Sub. LC. Lesson <k>/... (Làm ở nhà)/ -> L<k> hoặc L<k>-EX (bộ lcBook có trong DB)
  4.3. Bộ BTVN/4.3.1. Listening/Sub. LC. BTVN <N>/... -> BTVN<N>
Folder không đoán được bộ đề -> cảnh báo, bỏ qua.

Số câu = số cuối tên file, và chính là số in trên đề (set_questions.display_label):
  Su_L1_RC1_12.mp4                  -> câu 12 của RC-L1-EX
  Part 2/Sub_Lesson 1_P2_Q10.mp4    -> câu Part 2 số 10 của L1 (Part 2 của L1 đánh số 1-25)
  Part 2/Su_BTVN 04_LC_7.mp4        -> câu Part 2 số 7 của BTVN4 (Part 2 của BTVN đánh số 7-31)
Nếu file nằm trong folder "Part N" thì ghép theo (Part, số câu), vì L1 có cả Part 1 câu 1-6
lẫn Part 2 câu 1-25. Đã xem thử khung hình vài video: số in trên video khớp số câu.
(Video Part 1 của L1 tên "Su_L2_LC1_P1_<n>" dù nằm trong folder Lesson 1; ảnh trong video
khớp ảnh câu của L1, nên chữ "L2" trong tên là nhầm của người đặt tên.)

Mỗi video 1 dòng media_files (server phục vụ ở '/media' + id, đọc file ở local_path trong
data-src/), thời lượng đo bằng ffprobe, Drive id tra trong docs/drive-inventory.md.
Id gắn với FILE, không gắn với câu hỏi: '/video/<Drive id>.mp4' (file chưa có trong
inventory thì '/video/local-<băm đường dẫn>.mp4'). Nhờ vậy khi cách ghép đổi (video chuyển
sang câu khác) dòng cũ chỉ được cập nhật, không sinh dòng mới trùng drive_file_id (cột UNIQUE).

Mỗi lần chạy: mọi dòng '/video/...' cũ bị gỡ khỏi câu hỏi và đánh dấu 'missing' (server
không phục vụ file 'missing'), rồi video còn thấy trên đĩa được ghi lại 'ok'. Video đã bị
xoá khỏi Drive vì thế không còn tải được qua /media.
"""
import hashlib
import re
import shutil
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from dbutil import DATA_DIR, ROOT, upsert
from drive_inventory import drive_id, nfc
from import_lc_media import duration

VIDEO_DIR_NAME = 'Video chữa chi tiết'
NUMBER_RE = re.compile(r'(\d+)\.mp4$', re.I)        # số cuối tên file
PART_DIR_RE = re.compile(r'Part (\d)')


def run(con) -> list[str]:
    if not DATA_DIR.exists():
        return [f'Bỏ qua video chữa bài: chưa có {DATA_DIR.relative_to(ROOT)}']
    if not shutil.which('ffprobe'):                 # không đo được thì giữ nguyên video đã gắn
        return ['Bỏ qua video chữa bài: máy chưa cài ffprobe (gói ffmpeg), giữ nguyên dữ liệu cũ']
    warnings: list[str] = []
    links: list[tuple[str, Path]] = []              # (id câu, file video)
    # So tên sau khi chuẩn hoá Unicode (nfc): chữ Việt trên đĩa có thể lưu kiểu khác.
    folders = [p for p in DATA_DIR.rglob('Video*') if p.is_dir() and nfc(p.name) == VIDEO_DIR_NAME]
    for folder in sorted(folders):
        set_id = set_for_folder(con, folder)
        if set_id is None:
            warnings.append(f'{folder.relative_to(DATA_DIR)}: không đoán được bộ đề, bỏ qua')
            continue
        links += match_set(con, set_id, folder, warnings)

    # Gỡ mọi video do importer này gắn lần trước rồi gắn lại (cùng 1 transaction).
    # Nhờ vậy video bị xoá/đổi tên trên Drive không còn bị trỏ tới, cũng không còn tải được.
    # drive_file_id của dòng cũ để trống tạm, để dòng cũ (vd id kiểu cũ) không chặn dòng mới
    # cùng file vì cột UNIQUE; save() điền lại cho các file còn thấy.
    con.execute("UPDATE questions SET video_id = NULL WHERE video_id LIKE '/video/%'")
    con.execute("UPDATE media_files SET status = 'missing', drive_file_id = NULL WHERE id LIKE '/video/%'")
    # ffprobe mỗi file vài chục ms; chạy 8 luồng song song cho nhanh.
    with ThreadPoolExecutor(max_workers=8) as pool:
        seconds = list(pool.map(duration, [path for _, path in links]))
    for (qid, path), sec in zip(links, seconds):
        save(con, qid, path, sec, warnings)
    return warnings


def set_for_folder(con, folder: Path) -> str | None:
    """Id bộ đề ứng với 1 folder "Video chữa chi tiết", hoặc None nếu không đoán được."""
    rel = nfc(str(folder.relative_to(DATA_DIR)))
    if m := re.search(r'Su\.RC\. Lesson (\d+)/', rel):
        candidates = [f'RC-L{m[1]}-EX']
    elif m := re.search(r'Sub\. LC\. BTVN (\d+)/', rel):
        candidates = [f'BTVN{m[1]}']
    elif m := re.search(r'Sub\. LC\. Lesson\s+(\d+) \(Làm ở nhà\)/', rel):
        # Bài làm ở nhà của Lesson 1, 2 là bộ 'L1', 'L2'; từ Lesson 3 là 'L3-EX'...
        # (giống import_lc_media.source_folder).
        candidates = [f'L{m[1]}', f'L{m[1]}-EX']
    else:
        return None
    for set_id in candidates:
        if con.execute('SELECT 1 FROM question_sets WHERE id = ?', (set_id,)).fetchone():
            return set_id
    return None


def match_set(con, set_id: str, folder: Path, warnings: list[str]) -> list[tuple[str, Path]]:
    """Ghép từng file video với câu hỏi của bộ đề theo (Part, số câu)."""
    rows = con.execute(
        'SELECT q.id, q.part, sq.display_label FROM set_questions sq '
        'JOIN questions q ON q.id = sq.question_id WHERE sq.set_id = ? ORDER BY sq.position',
        (set_id,)).fetchall()
    by_part_label = {(part, label): qid for qid, part, label in rows}
    by_label: dict[str, list[str]] = {}
    for qid, _, label in rows:
        by_label.setdefault(label, []).append(qid)

    links: dict[str, Path] = {}
    for path in sorted(folder.rglob('*.mp4')):
        num = NUMBER_RE.search(path.name)
        part_dir = PART_DIR_RE.fullmatch(path.parent.name)
        where = path.relative_to(DATA_DIR)
        if not num:
            warnings.append(f'{where}: tên file không có số câu, bỏ qua')
            continue
        label = str(int(num[1]))                    # '07' -> '7'
        if part_dir:
            qid = by_part_label.get((int(part_dir[1]), label))
        else:                                       # không có folder Part: số câu phải duy nhất
            found = by_label.get(label, [])
            qid = found[0] if len(found) == 1 else None
        if qid is None:
            warnings.append(f'{where}: {set_id} không có câu số {label}'
                            + (f' ở Part {part_dir[1]}' if part_dir else '') + ', bỏ qua')
        elif qid in links:
            warnings.append(f'{where}: câu {qid} đã có video {links[qid].name}, bỏ qua file này')
        else:
            links[qid] = path

    if len(links) != len(rows):
        missing = [label for qid, _, label in rows if qid not in links]
        warnings.append(f'{set_id}: {len(links)}/{len(rows)} câu có video chữa bài; '
                        f'thiếu câu {", ".join(missing)}')
    return list(links.items())


def save(con, qid: str, path: Path, seconds: float | None, warnings: list[str]) -> None:
    rel = path.relative_to(DATA_DIR)
    drive = drive_id(str(rel))
    if drive is None:
        warnings.append(f'{rel}: không tìm thấy trong docs/drive-inventory.md (drive_file_id để trống)')
        media_id = f'/video/local-{hashlib.sha1(nfc(str(rel)).encode()).hexdigest()[:16]}.mp4'
    else:
        media_id = f'/video/{drive}.mp4'
    upsert(con, 'media_files', {
        'id': media_id, 'kind': 'video',
        'local_path': str(path.relative_to(ROOT)),
        'drive_file_id': drive,
        'drive_path': f'{DATA_DIR.name}/{rel.parent}',
        'size_bytes': path.stat().st_size,
        'duration_sec': seconds,
        'status': 'ok' if seconds else 'broken',
    })
    if seconds is None:
        warnings.append(f'{rel}: ffprobe không đọc được, không gắn')
        return
    con.execute('UPDATE questions SET video_id = ? WHERE id = ?', (media_id, qid))
