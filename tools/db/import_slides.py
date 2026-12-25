"""Gắn slide bài giảng Reading vào lesson_media (GĐ5).

Nguồn: folder "4.4. Bộ Slide Reading" (7 file PowerPoint .ppt):
  Lesson <k>_RC Sub (mới).ppt   -> lesson RC-L<k>
  Part 6 - 2026.ppt             -> mọi lesson RC có Part 6 (theo lessons.parts_json)
  Part 7 - 2026.ppt             -> mọi lesson RC có Part 7
Trình duyệt không mở được .ppt, nên đổi sang PDF bằng LibreOffice (soffice) vào
data-build/slides/ (không đưa lên git; dựng lại được bất cứ lúc nào, không cần mạng).
PDF đã có được dùng lại nếu nó mới hơn file .ppt; .ppt đổi thì đổi lại.
LibreOffice lỗi/quá giờ -> cảnh báo, bỏ qua file đó (không làm hỏng cả build).
Quá giờ thì giết cả nhóm tiến trình: 'soffice' chỉ là vỏ, chạy thật là 'soffice.bin';
giết mỗi vỏ thì soffice.bin còn sống và giữ profile, các lần đổi sau bị kẹt.

Mỗi slide 1 dòng media_files, kind 'slide', id '/slides/RC-L1.pdf', '/slides/RC-Part6.pdf'
(server phục vụ ở '/media' + id). drive_file_id là id của file .ppt gốc, để tra lại trên Drive.
Mỗi lần chạy, mọi dòng '/slides/...' cũ bị đánh dấu 'missing' (server không phục vụ) rồi
slide còn đổi được thì ghi lại 'ok': slide bị bỏ khỏi Drive không còn tải được qua /media.
"""
import json
import os
import re
import signal
import shutil
import subprocess
from pathlib import Path

from dbutil import DATA_DIR, ROOT, upsert
from drive_inventory import drive_id, nfc

SLIDE_DIR = DATA_DIR / '4.4. Bộ Slide Reading'
BUILD_DIR = ROOT / 'data-build' / 'slides'
# Thư mục cấu hình riêng cho LibreOffice: không đụng cấu hình của người dùng, và không
# bị lỗi khi người dùng đang mở LibreOffice (2 tiến trình không dùng chung được 1 profile).
LO_PROFILE = ROOT / 'data-build' / '.lo-profile'
TIMEOUT_SEC = 300                 # file lớn nhất (Lesson 5, 30 MB) đổi mất vài chục giây

LESSON_FILE = re.compile(r'Lesson (\d+)_RC Sub.*\.ppt$')
PART_FILE = re.compile(r'Part ([67]) - \d{4}\.ppt$')


def run(con) -> list[str]:
    if not SLIDE_DIR.exists():
        return [f'Bỏ qua slide: chưa có {SLIDE_DIR.relative_to(ROOT)}']
    warnings: list[str] = []
    rc_lessons = {lid: json.loads(parts) for lid, parts in con.execute(
        "SELECT id, parts_json FROM lessons WHERE skill = 'RC' ORDER BY number")}

    # 1) Mỗi file .ppt -> (tên PDF, tiêu đề, các lesson dùng nó).
    plans = []
    for ppt in sorted(SLIDE_DIR.glob('*.ppt')):
        name = nfc(ppt.name)
        if m := LESSON_FILE.fullmatch(name):
            lessons = [f'RC-L{m[1]}'] if f'RC-L{m[1]}' in rc_lessons else []
            plans.append((ppt, f'RC-L{m[1]}', f'Slide bài giảng Lesson {m[1]}', lessons))
        elif m := PART_FILE.fullmatch(name):
            part = int(m[1])
            lessons = [lid for lid, parts in rc_lessons.items() if part in parts]
            plans.append((ppt, f'RC-Part{part}', f'Slide Part {part}', lessons))
        else:
            warnings.append(f'{ppt.name}: không biết slide này thuộc lesson nào, bỏ qua')

    # 2) Gỡ mọi slide importer này gắn lần trước rồi gắn lại (cùng 1 transaction).
    # drive_file_id cũ để trống tạm cho khỏi vướng cột UNIQUE, upsert bên dưới điền lại.
    con.execute("DELETE FROM lesson_media WHERE media_id LIKE '/slides/%'")
    con.execute("UPDATE media_files SET status = 'missing', drive_file_id = NULL WHERE id LIKE '/slides/%'")
    for ppt, stem, title, lessons in plans:
        if not lessons:
            warnings.append(f'{ppt.name}: chưa có lesson RC tương ứng trong DB, bỏ qua')
            continue
        pdf = to_pdf(ppt, BUILD_DIR / f'{stem}.pdf', warnings)
        if pdf is None:
            continue
        media_id = f'/slides/{stem}.pdf'
        rel = ppt.relative_to(DATA_DIR)
        upsert(con, 'media_files', {
            'id': media_id, 'kind': 'slide',
            'local_path': str(pdf.relative_to(ROOT)),
            'drive_file_id': drive_id(str(rel)),
            'drive_path': f'{DATA_DIR.name}/{rel.parent}',
            'size_bytes': pdf.stat().st_size,
            'status': 'ok',
        })
        for lesson_id in lessons:
            # Slide riêng của lesson đứng trước, slide Part 6/7 dùng chung đứng sau.
            (pos,) = con.execute('SELECT COUNT(*) + 1 FROM lesson_media WHERE lesson_id = ?',
                                 (lesson_id,)).fetchone()
            con.execute('INSERT INTO lesson_media (lesson_id, media_id, position, title) '
                        'VALUES (?, ?, ?, ?)', (lesson_id, media_id, pos, title))
    return warnings


def to_pdf(ppt: Path, out: Path, warnings: list[str]) -> Path | None:
    """Đổi .ppt -> PDF (hoặc dùng lại PDF cũ còn mới). Trả về None nếu không đổi được."""
    if out.is_file() and out.stat().st_mtime >= ppt.stat().st_mtime:
        return out
    # soffice đặt tên PDF theo tên file gốc, nên cho ra 1 thư mục tạm rồi đổi tên.
    # Nhờ vậy nếu dừng giữa chừng thì không để lại PDF dở mà lần sau tưởng là xong.
    tmp_dir = BUILD_DIR / '.tmp'
    shutil.rmtree(tmp_dir, ignore_errors=True)
    tmp_dir.mkdir(parents=True)
    cmd = ['soffice', '--headless', '--norestore',
           f'-env:UserInstallation={LO_PROFILE.as_uri()}',
           '--convert-to', 'pdf', '--outdir', str(tmp_dir), str(ppt)]
    try:
        # start_new_session: soffice và các tiến trình con của nó thành 1 nhóm riêng,
        # để khi quá giờ giết được cả nhóm (os.killpg), không sót soffice.bin.
        proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                start_new_session=True)
    except FileNotFoundError:
        warnings.append(f'{ppt.name}: máy chưa cài LibreOffice (soffice), không đổi được sang PDF')
        return None
    try:
        proc.wait(timeout=TIMEOUT_SEC)
    except subprocess.TimeoutExpired:
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except ProcessLookupError:                  # vừa kịp tự thoát
            pass
        proc.wait()
        warnings.append(f'{ppt.name}: LibreOffice chạy quá {TIMEOUT_SEC} giây, đã dừng, bỏ qua')
        return None
    made = tmp_dir / (ppt.stem + '.pdf')
    if not made.is_file() or made.stat().st_size == 0:
        warnings.append(f'{ppt.name}: LibreOffice không đổi được sang PDF, bỏ qua')
        return None
    made.replace(out)
    shutil.rmtree(tmp_dir, ignore_errors=True)
    warnings.append(f'{ppt.name}: đã đổi sang PDF -> {out.relative_to(ROOT)}')   # chỉ để biết
    return out
