"""Ảnh Part 1 cho các bộ BTVN LC chưa có ảnh (BTVN 1, 3, 4, 5, 7, 8, 9).

lcBook.json chỉ có ảnh của các bộ in trong giáo trình (L1, L2, BTVN 2, BTVN 6).
Ảnh của các bộ BTVN còn lại nằm trong PDF đề "Sub. LC. BTVN <N>.pdf" trên Drive.
Module này:
  1. Lấy ảnh ra data-build/lc/BTVN<N>-p1-<câu>.jpg (cùng kiểu tên với ảnh có sẵn),
     chỉ khi file đó chưa có (chạy lại không làm lại);
  2. Ghi media_files và gắn questions.image_id.

PDF có 2 kiểu:
  - Ảnh nhúng nguyên (BTVN 1, 4, 7, 8, 9): `pdfimages -j` chép thẳng file JPEG gốc,
    không nén lại. Ảnh chụp = ảnh JPEG cỡ >= 150x150 px ở 2 trang đầu; thứ tự trong
    PDF trùng thứ tự câu 1..6 (đã xem tay từng ảnh).
  - Trang scan cắt thành dải ngang (BTVN 3, 5): không có ảnh riêng, nên render trang
    rồi cắt theo khung đo sẵn trong CROPS.

import_lc_book chạy TRƯỚC và ghi image_id = NULL cho các câu này (lcBook không có
ảnh); module này chạy sau trong cùng lần build nên gắn lại.
"""
import shutil
import subprocess
import tempfile
from pathlib import Path

from dbutil import DATA_DIR, ROOT
from import_lc_book import upsert_image

PUBLIC_LC = ROOT / 'data-build' / 'lc'    # không public: chỉ phát qua /media sau đăng nhập
BTVN_DIR = DATA_DIR / '4.3. Bộ BTVN' / '4.3.1. Listening'
PHOTO_PAGES = (1, 2)       # Part 1 luôn nằm ở 2 trang đầu của PDF đề
MIN_SIDE = 150             # px; nhỏ hơn là logo, icon, khung viền
RENDER_DPI = 200           # ảnh cắt ra rộng ~660 px, cỡ như ảnh có sẵn của giáo trình

# Khung ảnh trên trang scan: (trang, x, y, rộng, cao), đơn vị point (1/72 inch),
# gốc toạ độ ở góc trên-trái trang. Đo 1 lần: render trang, lấy vùng tối bên
# trong từng ô của bảng ảnh, rồi xem lại từng ảnh cắt ra.
CROPS = {
    3: [(1, 60, 191, 238, 168), (1, 330, 192, 238, 174), (1, 64, 408, 240, 172),
        (1, 329, 425, 240, 174), (2, 68, 110, 238, 174), (2, 332, 110, 238, 174)],
    5: [(1, 64, 166, 158, 204), (1, 350, 192, 157, 204), (1, 64, 438, 226, 164),
        (1, 315, 441, 230, 164), (2, 63, 108, 152, 198), (2, 358, 114, 139, 199)],
}


def run(con) -> list[str]:
    warnings: list[str] = []
    for set_id, questions in questions_without_photo(con).items():
        n = int(set_id.removeprefix('BTVN'))
        targets = {num: PUBLIC_LC / f'{set_id}-p1-{num}.jpg' for _, num in questions}
        if not all(p.is_file() for p in targets.values()):
            extract(n, targets, warnings)
        for qid, num in questions:
            if not targets[num].is_file():
                continue                    # đã cảnh báo lúc lấy ảnh
            web_path = f'/lc/{targets[num].name}'
            upsert_image(con, web_path, warnings)
            con.execute('UPDATE questions SET image_id = ? WHERE id = ?', (web_path, qid))
    return warnings


def questions_without_photo(con) -> dict[str, list[tuple[str, int]]]:
    """{bộ BTVN: [(id câu, số câu)]} của các câu Part 1 chưa có ảnh."""
    found: dict[str, list[tuple[str, int]]] = {}
    for set_id, qid, num in con.execute(
            "SELECT sq.set_id, q.id, CAST(sq.display_label AS INTEGER) FROM set_questions sq "
            "JOIN questions q ON q.id = sq.question_id "
            "WHERE q.part = 1 AND q.image_id IS NULL AND sq.set_id GLOB 'BTVN[0-9]*' "
            "ORDER BY sq.set_id, sq.position"):
        found.setdefault(set_id, []).append((qid, num))
    return found


def extract(n: int, targets: dict[int, Path], warnings: list[str]) -> None:
    """Lấy ảnh câu 1..6 từ PDF đề BTVN n, ghi vào các đường dẫn trong targets."""
    pdf = BTVN_DIR / f'Sub. LC. BTVN {n}' / f'Sub. LC. BTVN {n}.pdf'
    if not pdf.is_file():
        warnings.append(f'BTVN{n}: thiếu {pdf.relative_to(ROOT)}, không lấy được ảnh Part 1')
        return
    PUBLIC_LC.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        try:
            photos = crop_scans(pdf, CROPS[n], Path(tmp)) if n in CROPS else embedded_jpegs(pdf, Path(tmp))
        except (subprocess.CalledProcessError, ValueError) as e:     # PDF hỏng / poppler đổi định dạng
            warnings.append(f'BTVN{n}: không lấy được ảnh từ {pdf.name} ({e}), bỏ qua')
            return
        if len(photos) != len(targets):
            warnings.append(f'BTVN{n}: PDF có {len(photos)} ảnh nhưng có {len(targets)} câu Part 1, bỏ qua')
            return
        for (num, target), photo in zip(sorted(targets.items()), photos):
            shutil.copyfile(photo, target)


def embedded_jpegs(pdf: Path, tmp: Path) -> list[Path]:
    """Các ảnh chụp JPEG nhúng trong 2 trang đầu, theo thứ tự trong PDF."""
    pages = ['-f', str(PHOTO_PAGES[0]), '-l', str(PHOTO_PAGES[-1])]
    listing = subprocess.run(['pdfimages', '-list', *pages, str(pdf)],
                             capture_output=True, text=True, check=True).stdout
    # Cột của `pdfimages -list`: page num type width height color comp bpc enc ...
    wanted = []
    for line in listing.splitlines()[2:]:          # bỏ 2 dòng tiêu đề
        col = line.split()
        if len(col) < 9:
            raise ValueError(f'dòng `pdfimages -list` lạ: {line!r}')
        if col[2] == 'image' and col[8] == 'jpeg' and min(int(col[3]), int(col[4])) >= MIN_SIDE:
            wanted.append(int(col[1]))
    # -j: ảnh JPEG được ghi nguyên văn ra <tiền tố>-<num 3 chữ số>.jpg
    subprocess.run(['pdfimages', '-j', *pages, str(pdf), str(tmp / 'img')], check=True)
    return [tmp / f'img-{num:03d}.jpg' for num in wanted]


def crop_scans(pdf: Path, boxes: list[tuple], tmp: Path) -> list[Path]:
    """Render từng khung ảnh của trang scan ra JPEG."""
    scale = RENDER_DPI / 72                         # point -> pixel
    photos = []
    for i, (page, x, y, w, h) in enumerate(boxes):
        out = tmp / f'crop{i}'
        subprocess.run([
            'pdftoppm', '-jpeg', '-r', str(RENDER_DPI), '-f', str(page), '-l', str(page),
            '-singlefile', '-x', str(round(x * scale)), '-y', str(round(y * scale)),
            '-W', str(round(w * scale)), '-H', str(round(h * scale)), str(pdf), str(out)],
            check=True)
        photos.append(out.with_suffix('.jpg'))
    return photos
