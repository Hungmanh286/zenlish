"""Tách phần "I. LÝ THUYẾT" ở đầu các PDF "Giải chi tiết" Reading thành các mục Markdown.

Phần lý thuyết nằm giữa dòng "I. LÝ THUYẾT" và dòng "II. LỜI GIẢI ..." (trang 1-14 tuỳ
lesson). Đọc từng dòng kèm TOẠ ĐỘ và cỡ chữ (`pdftotext -bbox-layout`), vì cần biết:
  - dòng nào là tiêu đề: chữ to hơn chữ thường (cao >= 14pt, chữ thường ~13pt);
  - dòng nào bị ngắt do hết chỗ: dòng trước chạm lề phải và dòng sau không mở đầu
    bằng dấu đầu dòng (●, ○, ■, -, "Bước 2"...) -> nối lại thành 1 dòng;
  - chỗ nào là BẢNG: nhiều dòng chữ nằm ngang hàng nhau (các ô cùng 1 hàng).
    pdftotext -raw in các ô của bảng xen kẽ nhau, nên phải tự ghép theo toạ độ:
    cột = các khoảng x có chữ (giữa 2 cột luôn có khe trống), hàng = các dải dòng sát nhau.

Chia mục: tiêu đề "cấp 1" là dòng chữ to sát lề trái, cùng kiểu đánh số với tiêu đề
đầu tiên ("1. ...", "A. ...", hoặc "BƯỚC 1: ..."). Các dòng chữ to khác thành '### '.
Bảng thành các dòng thường (trình hiển thị Markdown của web không vẽ bảng), mỗi hàng:
    **Nhóm cấu trúc: V + To V**                      <- "tên cột đầu: ô cột đầu" (nhãn hàng)
    - Động từ thường gặp: decide, plan, hope, ...    <- "tên cột: ô"
    - Ví dụ minh họa: The company plans to ...
hoặc, khi trong hàng có ô gồm nhiều ý (nhiều đoạn, "• ...", "1. ..."):
    **Bước 2: KEYWORD CÂU HỎI**                      <- nhãn đã tự đánh số: bỏ tên cột đầu
    Thao tác chi tiết:
    - 1. Đọc kỹ nội dung câu hỏi ...
    - 2. Phân loại câu hỏi: ...

Cửa kiểm tra, cho TỪNG mục: (1) mọi dòng chữ PDF của mục phải có mặt trong kết quả, và
(2) đúng thứ tự đọc (vd đuôi 1 ô không được bị dồn sang hàng sau). Mục nào trượt thì bỏ
riêng mục đó (có cảnh báo), vì lý thuyết thiếu/sai ý còn tệ hơn không có.
"""
import re
import subprocess
from bisect import bisect_right
from dataclasses import dataclass
from html import unescape
from pathlib import Path

from rc_pdf import drop_footers

BIG_FONT = 14.0       # cao chữ (pt) từ mức này trở lên là tiêu đề
ROW_GAP = 4.5         # 2 dòng cách nhau (pt) ít hơn mức này là cùng 1 đoạn / cùng 1 hàng bảng
WORD_GAP = 8          # 2 từ cách nhau hơn chừng này (pt) là thuộc 2 ô bảng khác nhau
COLUMN_GAP = 4        # 2 cột bảng cách nhau ít nhất chừng này (pt)
PDFTOTEXT_TIMEOUT_SEC = 120
WRAP_SLACK = 70       # dòng kết thúc cách lề phải ít hơn mức này (pt) là dòng bị ngắt
# Dấu đầu dòng -> mức thụt vào (Google Docs dùng ● ○ ■ cho cấp 1, 2, 3).
GLYPH_LEVEL = {'●': 0, '•': 0, '➢': 0, '-': 0, '○': 1, '■': 2, '▪': 2}
# Dòng mở đầu như thế này là dòng mới, không phải phần tiếp của dòng trước:
# dấu đầu dòng, mũi tên, "1. ", "A. ", "Bước 2", hoặc nhãn ngắn kèm dấu hai chấm
# ("Ví dụ: ", "Nguyên tắc: ", "Cách kiểm tra: ").
NEW_LINE_RE = re.compile(r'^(?:[●•➢○■▪→⇒👉]|-\s|=>|->|\d{1,2}[.)]\s|[A-H][.)]\s|'
                         r'(?:Bước|BƯỚC|Dạng|DẠNG)\s+\d|[A-ZĐ][^\s:]*(?:\s[^\s:]+){0,3}:\s)')
HEADING_KINDS = [('số', re.compile(r'^\d{1,2}\.\s')), ('chữ', re.compile(r'^[A-H]\.\s')),
                 ('bước', re.compile(r'^BƯỚC\s+\d'))]


@dataclass
class Line:
    page: int
    x: float          # mép trái
    y: float          # mép trên
    x1: float         # mép phải
    y1: float         # mép dưới
    text: str
    big: bool         # chữ to (tiêu đề)


@dataclass
class Table:
    rows: list        # các dòng Markdown đã dựng
    placed: list      # [(dòng, cột, dải, mở đầu nhãn?)] mọi dòng của bảng, cho cửa kiểm tra
    omitted: set      # id các dòng cố ý không in (tên cột đầu kiểu "STT", "Các bước thực hiện")


# ---------------------------------------------------------------- đọc PDF

def read_lines(pdf: Path) -> list[Line]:
    """Mọi dòng chữ kèm toạ độ (giống rc_pdf.layout_lines, thêm mép phải/dưới và cỡ chữ).

    pdftotext đôi khi gộp chữ của 2 ô bảng cạnh nhau thành 1 dòng; khoảng trống giữa
    2 từ rộng hơn WORD_GAP thì tách ra thành 2 dòng (trừ khoảng trống ngay sau dấu đầu dòng).
    """
    html = subprocess.run(['pdftotext', '-q', '-bbox-layout', str(pdf), '-'],
                          capture_output=True, text=True, check=True, timeout=PDFTOTEXT_TIMEOUT_SEC).stdout
    word_re = re.compile(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>')
    out: list[Line] = []
    for page_no, page in enumerate(html.split('<page ')[1:], 1):
        for line in re.findall(r'<line [^>]*>(.*?)</line>', page, re.S):
            words = [(float(a), float(b), float(c), float(d), unescape(t).replace('\u200b', ''))
                     for a, b, c, d, t in word_re.findall(line)]
            gaps = sorted(b[0] - a[2] for a, b in zip(words, words[1:]))
            normal_gap = gaps[len(gaps) // 2] if gaps else 0      # khoảng cách từ thường gặp
            pieces: list[list[tuple]] = []
            for w in words:
                gap = w[0] - pieces[-1][-1][2] if pieces else 0
                # Chỉ tách ở khoảng trống rộng hẳn so với các khoảng khác của dòng (dòng căn
                # đều 2 bên có mọi khoảng đều rộng), và không tách ngay sau dấu đầu dòng /
                # số thứ tự ('●', '2.', 'Bước 1:'), nơi thường là 1 dấu tab rộng.
                left_text = ' '.join(x[4] for x in pieces[-1]) if pieces else ''
                if pieces and (gap <= max(WORD_GAP, 3 * normal_gap) or len(left_text) <= 8):
                    pieces[-1].append(w)
                else:
                    pieces.append([w])
            for ws in pieces:
                text = ' '.join(w[4] for w in ws).strip()
                if not text:
                    continue
                # Cỡ chữ đo ở từ đầu tiên (biểu tượng như 👉 cao bất thường nên không lấy max).
                height = ws[0][3] - ws[0][1]
                out.append(Line(page_no, ws[0][0], min(w[1] for w in ws),
                                max(w[2] for w in ws), max(w[3] for w in ws), text,
                                height >= BIG_FONT))
    return out


def theory_lines(pdf: Path) -> list[Line] | None:
    """Các dòng giữa "I. LÝ THUYẾT" và "II. ...", đã bỏ chân trang. None nếu không thấy."""
    lines = drop_footers(read_lines(pdf))
    start = next((i for i, ln in enumerate(lines) if ln.text.startswith('I. LÝ THUYẾT')), None)
    if start is None:
        return None
    end = next((i for i in range(start + 1, len(lines)) if re.match(r'II\.\s', lines[i].text)), None)
    if end is None:
        return None
    body = sorted(lines[start + 1:end], key=lambda ln: (ln.page, ln.y, ln.x))
    return merge_glyphs(body)


def merge_glyphs(lines: list[Line]) -> list[Line]:
    """Có file in dấu '●' thành 1 dòng riêng, ngang hàng với chữ của nó: gắn lại vào chữ."""
    glyphs = [ln for ln in lines if ln.text in GLYPH_LEVEL]
    merged: dict[int, Line] = {}                    # id(dòng chữ) -> dòng đã gắn dấu
    used: set[int] = set()                          # id(dấu) đã gắn
    for g in glyphs:
        same_row = [ln for ln in lines if ln.page == g.page and abs(ln.y - g.y) < 3
                    and ln.x > g.x and ln.text not in GLYPH_LEVEL and id(ln) not in merged]
        if same_row:
            ln = min(same_row, key=lambda ln: ln.x)
            merged[id(ln)] = Line(ln.page, g.x, ln.y, ln.x1, ln.y1, f'{g.text} {ln.text}', ln.big)
            used.add(id(g))
    return [merged.get(id(ln), ln) for ln in lines if id(ln) not in used]


# ---------------------------------------------------------------- bảng

def bands(lines: list[Line]) -> list[list[Line]]:
    """Gom các dòng sát nhau (cách < ROW_GAP) thành dải. Trong bảng, 1 dải = 1 hàng."""
    out: list[list[Line]] = []
    bottom = 0.0
    for ln in lines:
        if out and ln.page == out[-1][0].page and ln.y < bottom + ROW_GAP:
            out[-1].append(ln)
            bottom = max(bottom, ln.y1)
        else:
            out.append([ln])
            bottom = ln.y1
    return out


def is_table_row(band: list[Line]) -> bool:
    """Dải có 2 dòng nằm ngang hàng nhau (chồng nhau theo chiều dọc, tách nhau theo chiều ngang)."""
    for i, a in enumerate(band):
        for b in band[i + 1:]:
            overlap_y = min(a.y1, b.y1) - max(a.y, b.y)
            apart_x = a.x1 < b.x or b.x1 < a.x
            if overlap_y > 3 and apart_x:
                return True
    return False


def column_spans(rows: list[list[Line]]) -> list[tuple[float, float]]:
    """Bề ngang các cột của bảng = các khoảng x có chữ, sau khi gộp mọi dòng của mọi hàng.

    Ô của 2 cột kề nhau không bao giờ chồng lên nhau, nên giữa 2 cột luôn có 1 khe dọc
    không có chữ nào. Cách này không cần biết ô căn trái hay căn giữa.
    """
    spans: list[list[float]] = []
    for ln in sorted((ln for row in rows for ln in row), key=lambda ln: ln.x):
        if spans and ln.x < spans[-1][1] + COLUMN_GAP:
            spans[-1][1] = max(spans[-1][1], ln.x1)
        else:
            spans.append([ln.x, ln.x1])
    return [(a, b) for a, b in spans]


def table_extent(bl: list[list[Line]], i: int) -> int:
    """Bảng bắt đầu ở dải i kéo tới dải nào (trả về chỉ số dải ngay sau bảng).

    Dải tiếp theo thuộc bảng nếu mọi dòng của nó nằm gọn trong 1 cột: không lấn sang
    cột bên cạnh (chữ thường ngoài bảng thì chạy ngang qua nhiều cột). Nhờ vậy nhận được
    cả phần còn lại của 1 ô cao, ô bị ngắt sang trang, hay hàng chỉ có chữ ở 1 ô.
    Dòng tiêu đề chữ to sát lề thì luôn là hết bảng.
    """
    rows = [bl[i]]
    margin = min(ln.x for band in bl for ln in band)
    j = i + 1
    while j < len(bl):
        band = bl[j]
        if any(ln.big and ln.x <= margin + 2 for ln in band):
            break
        spans = column_spans(rows)
        if not all(fits_column(ln, spans) for ln in band):
            break
        rows.append(band)
        j += 1
    return j


def fits_column(ln: Line, spans: list[tuple[float, float]]) -> bool:
    """Dòng chồng lên đúng 1 cột và không chạm cột bên trái/phải của cột đó."""
    hits = [k for k, (a, b) in enumerate(spans) if ln.x < b and ln.x1 > a]
    if len(hits) != 1:
        return False
    k = hits[0]
    left = spans[k - 1][1] if k > 0 else 0          # cột đầu: tiêu đề căn giữa có thể hẹp hơn chữ trong ô
    right = spans[k + 1][0] if k + 1 < len(spans) else float('inf')
    return left < ln.x and ln.x1 < right


def render_table(rows: list[list[Line]]) -> Table:
    """Dựng bảng thành các dòng Markdown (xem docstring đầu file).

    Dải đầu tiên là hàng tiêu đề. Các dải sau:
      - in lại đúng hàng tiêu đề (bảng sang trang) -> bỏ;
      - không có chữ ở cột đầu -> phần tiếp của hàng đang dựng (ô có nhiều đoạn, cách nhau
        1 dòng trống, nên 1 hàng có thể gồm nhiều dải);
      - có chữ ở cột đầu -> hàng mới, trừ dải đầu trang nối tiếp hàng bị ngắt (continues_row).
    """
    spans = column_spans(rows)
    names = [' '.join(ln.text for ln in c) for c in split_cells(rows[0], spans)]
    table: list[list[list[Line]]] = []          # hàng -> cột -> các dòng chữ của ô
    for k, band in enumerate(rows[1:], 1):
        cells = split_cells(band, spans)
        texts = [' '.join(ln.text for ln in c) for c in cells]
        if texts == names:
            continue
        new_page = band[0].page != rows[k - 1][0].page
        if table and (not cells[0] or new_page and continues_row(row_texts(table[-1]), texts)):
            for j, c in enumerate(cells):
                table[-1][j] += c
        else:
            table.append(cells)
    md: list[str] = []
    for cells in table:
        md += row_markdown(names, cells) + ['']
    # Cho cửa kiểm tra (tính chỉ từ toạ độ, không dựa vào cách gom hàng ở trên): dòng cột
    # đầu ở đầu trang mới là phần sau của nhãn bị ngắt trang (không phải nhãn mới) nếu nó
    # không tự đánh số và dòng cột đầu trước đó chưa hết câu ("2. Chu trình Tuyển dụng &").
    col0 = [ln for band in rows[1:] for ln in sorted(band, key=lambda ln: ln.y)
            if column_of(ln, spans) == 0]
    soft = {id(ln) for prev, ln in zip(col0, col0[1:])
            if ln.page != prev.page and not NEW_LINE_RE.match(ln.text) and not finished(prev.text)}
    placed = [(ln, column_of(ln, spans), k, id(ln) not in soft)
              for k, band in enumerate(rows) for ln in band]
    # Tên cột không hàng nào dùng (nhãn đã tự đánh số, cột STT) là cố ý bỏ: báo cho cửa kiểm tra.
    header = split_cells(rows[0], spans)
    omitted = {id(ln) for j, name in enumerate(names) if name and not any(
                   m.startswith((f'**{name}: ', f'- {name}: ')) or m == f'{name}:' for m in md)
               for ln in header[j]}
    return Table(md, placed, omitted)


def split_cells(band: list[Line], spans: list[tuple[float, float]]) -> list[list[Line]]:
    """Các dòng của 1 dải, chia theo cột (trong mỗi cột: từ trên xuống)."""
    out: list[list[Line]] = [[] for _ in spans]
    for ln in sorted(band, key=lambda ln: ln.y):
        out[column_of(ln, spans)].append(ln)
    return out


def column_of(ln: Line, spans: list[tuple[float, float]]) -> int:
    """Cột chứa mép trái của dòng (mỗi dòng nằm trọn trong 1 khoảng cột, vì các khoảng
    cột được gộp từ chính các dòng này)."""
    return next((k for k, (a, b) in enumerate(spans) if a <= ln.x <= b), len(spans) - 1)


def row_texts(cells: list[list[Line]]) -> list[str]:
    return [' '.join(ln.text for ln in c) for c in cells]


def continues_row(prev: list[str], texts: list[str]) -> bool:
    """Dải đầu trang CÓ chữ ở cột đầu vẫn là phần còn lại của hàng bị ngắt sang trang
    (không phải hàng mới) nếu:
      - mọi ô có chữ của nó đều nối tiếp 1 ô còn dở ở hàng trước (ô chưa hết câu), hoặc
      - quá nửa số ô có chữ của hàng trước (trừ cột đầu) còn dở.
    (Hàng mới thật sự thì hàng trước thường đã hết câu ở hầu hết các ô. Cột đầu thường là
    nhãn ngắn không có dấu chấm, nên không tính.)"""
    def unfinished(cell: str) -> bool:
        return bool(cell) and not finished(cell)
    filled = [p for p in prev[1:] if p]
    return (all(unfinished(p) for p, t in zip(prev, texts) if t)
            or sum(map(unfinished, filled)) * 2 > len(filled))


def finished(text: str) -> bool:
    """Câu đã hết (kết thúc bằng dấu chấm, hai chấm, ngoặc đóng...)."""
    return bool(re.search(r'[.!?:)”"]$', text))


def cell_items(lines: list[Line]) -> list[str]:
    """Chữ của 1 ô thành danh sách ý. Dòng bị ngắt do hết chỗ thì nối vào ý trước; còn lại
    (xuống đoạn, "• ...", "- ...", "2. ...") là ý mới. Dấu đầu dòng bị bỏ vì ý sẽ được
    in thành '- '. Dòng bị ngắt là dòng không mở đầu bằng dấu đầu dòng / số thứ tự và:
      - cùng trang: sát ngay dưới dòng trên (dòng có 👉 cao hơn chữ thường nên chỉ so
        mép trên của dòng này với mép dưới dòng trên, cho phép chồng lên nhau 1 chút);
      - sang trang mới: câu rõ ràng chưa hết (dòng mới bắt đầu bằng chữ thường, hoặc ý
        trước kết thúc bằng ',', '&', '/', '+', '('...)."""
    items: list[str] = []
    prev: Line | None = None
    for ln in lines:
        if ln.page == prev_page(prev):
            wrapped = prev.y < ln.y and ln.y - prev.y1 < ROW_GAP
        else:
            wrapped = bool(items) and (ln.text[:1].islower() or items[-1][-1:] in ',&/+(-')
        if items and wrapped and not NEW_LINE_RE.match(ln.text):
            items[-1] += ' ' + ln.text
        else:
            items.append(ln.text)
        prev = ln
    return [strip_glyph(t) for t in items]


def prev_page(prev: Line | None) -> int:
    return prev.page if prev else -1


def row_markdown(names: list[str], cells: list[list[Line]]) -> list[str]:
    """1 hàng bảng thành Markdown:
        **nhãn hàng (ô cột đầu)**
        - Tên cột: chữ của ô                 <- khi mọi ô của hàng chỉ có 1 ý
    hoặc, khi có ô gồm nhiều ý:
        Tên cột:
        - ý 1
        - ý 2
    Nhãn hàng chỉ ghi kèm tên cột đầu ("Nhóm cấu trúc: V + To V") khi nhãn chưa tự đánh
    số ("Bước 1: ...", "2. ..."). Cột đầu là số thứ tự (STT) thì ghép số với ô cột 2."""
    items = [cell_items(c) for c in cells]
    rest = list(range(1, len(cells)))
    label = ' '.join(items[0])
    if re.fullmatch(r'\d{1,2}\.?', label) and rest and items[1]:
        label = f'{label.rstrip(".")}. {" ".join(items[1])}'
        rest = rest[1:]
    md: list[str] = []
    if label:
        named = names[0] and not NEW_LINE_RE.match(label)
        md.append(f'**{names[0]}: {label}**' if named else f'**{label}**')
    many = any(len(items[j]) > 1 for j in rest)
    for j in rest:
        if not items[j]:
            continue
        if many:
            md += [f'{names[j]}:'] if names[j] else []
            md += [f'- {t}' for t in items[j]]
        else:
            md.append(f'- {names[j]}: {items[j][0]}' if names[j] else f'- {items[j][0]}')
    return md


# ---------------------------------------------------------------- chữ thường -> Markdown

def join_wrapped(lines: list[Line], right: float) -> list[Line]:
    """Nối dòng bị ngắt do hết chỗ vào dòng trước (xem docstring đầu file)."""
    out: list[Line] = []
    for ln in lines:
        prev = out[-1] if out else None
        if prev and continues(prev, ln, right):
            # Giữ mép trái của dòng đầu; trang/mép dưới lấy theo dòng sau để so với dòng kế tiếp.
            out[-1] = Line(ln.page, prev.x, prev.y, ln.x1, ln.y1, f'{prev.text} {ln.text}', prev.big)
        else:
            out.append(ln)
    return out


def continues(prev: Line, ln: Line, right: float) -> bool:
    if prev.big != ln.big or NEW_LINE_RE.match(ln.text) or prev.x1 < right - WRAP_SLACK:
        return False
    if ln.page == prev.page:
        return 0 <= ln.y - prev.y1 < ROW_GAP
    return ln.page == prev.page + 1                 # câu chạy sang trang sau


def heading_kind(text: str) -> str:
    return next((kind for kind, rx in HEADING_KINDS if rx.match(text)), 'khác')


def to_markdown(line: Line, margin: float) -> str:
    text = line.text
    if line.big:
        return f'### {text}'
    glyph = text.split(' ', 1)[0]
    if glyph in GLYPH_LEVEL and ' ' in text:
        return '  ' * GLYPH_LEVEL[glyph] + '- ' + text.split(' ', 1)[1].strip()
    at_margin = line.x <= margin + 2
    if at_margin and (re.match(r'^[A-H]\.\s', text) or (text.endswith(':') and len(text) < 70)):
        return f'**{text}**'                        # tiêu đề nhỏ cùng cỡ chữ thường
    return text


# ---------------------------------------------------------------- ghép lại

def extract(pdf: Path) -> tuple[list[tuple[str, str]], list[str]]:
    """Trả về ([(tiêu đề mục, nội dung Markdown), ...], cảnh báo). Rỗng nếu không tách được."""
    warnings: list[str] = []
    try:
        lines = theory_lines(pdf)
    except FileNotFoundError:                       # máy chưa cài pdftotext (gói poppler-utils)
        return [], [f'{pdf.name}: máy chưa cài pdftotext (poppler-utils), bỏ qua lý thuyết']
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, UnicodeDecodeError):
        return [], [f'{pdf.name}: pdftotext không đọc được file (PDF hỏng?), bỏ qua lý thuyết']
    if not lines:
        return [], [f'{pdf.name}: không thấy phần "I. LÝ THUYẾT ... II." ']

    # 1) Tách bảng ra khỏi chữ thường. Bảng bắt đầu ở 1 hàng nhiều ô (hàng tiêu đề) và
    #    phải có thêm ít nhất 1 hàng; 1 hàng lẻ thì coi là chữ thường.
    items: list = []                                # Line hoặc Table, theo thứ tự trong PDF
    bl = bands(lines)
    i = 0
    while i < len(bl):
        end = table_extent(bl, i) if is_table_row(bl[i]) else i + 1
        if end - i >= 2:
            items.append(render_table(bl[i:end]))
        else:
            items += sorted(bl[i], key=lambda ln: (ln.y, ln.x))
            end = i + 1
        i = end

    flow = [it for it in items if isinstance(it, Line)] or lines
    margin = min(ln.x for ln in flow)               # lề trái của chữ thường
    right = max(ln.x1 for ln in flow)               # lề phải (để biết dòng nào chạm lề)

    # 2) Nối dòng bị ngắt (chỉ trong từng đoạn chữ thường, không nối qua bảng).
    joined: list = []
    run: list[Line] = []
    for it in items + [None]:
        if isinstance(it, Line):
            run.append(it)
            continue
        joined += join_wrapped(run, right)
        run = []
        if it is not None:
            joined.append(it)

    # 3) Chia mục theo tiêu đề cấp 1.
    def is_top(it, kind) -> bool:
        return (isinstance(it, Line) and it.big and it.x <= margin + 2
                and it.text[:1].isalnum() and heading_kind(it.text) == kind)
    kinds = [heading_kind(it.text) for it in joined
             if isinstance(it, Line) and it.big and it.x <= margin + 2 and it.text[:1].isalnum()]
    top_kind = next((k for k in kinds if k != 'khác'), None)
    if top_kind is None:
        return [], [f'{pdf.name}: không thấy tiêu đề mục nào trong phần lý thuyết']

    sections: list[tuple[str, list[str]]] = [('', [])]
    starts = [(0, -1.0)]                            # (trang, y) nơi mỗi mục bắt đầu
    for it in joined:
        if is_top(it, top_kind):
            sections.append((it.text, []))
            starts.append((it.page, it.y))
        elif isinstance(it, Table):
            sections[-1][1].extend(['', *it.rows, ''])
        else:
            md = to_markdown(it, margin)
            sections[-1][1].extend(['', md] if md.startswith('#') else [md])

    # Phần trước tiêu đề đầu tiên (vd "PHƯƠNG PHÁP 5 BƯỚC..." của Lesson 1): lấy dòng
    # tiêu đề đầu của nó làm tên mục, không có thì gọi là "Tổng quan".
    intro_title, intro = sections[0]
    intro = [ln for ln in intro if ln]
    if intro and intro[0].startswith('### '):
        intro_title, intro = intro[0][4:], intro[1:]
    sections[0] = (intro_title or 'Tổng quan', intro)

    # 4) Cửa kiểm tra từng mục (xem docstring đầu file); mục nào hỏng thì bỏ riêng mục đó.
    tables = [it for it in items if isinstance(it, Table)]
    where = {id(ln): (t, *rest) for t, tb in enumerate(tables) for ln, *rest in tb.placed}
    order = {id(ln): i for i, ln in enumerate(lines)}
    omitted = set().union(*(tb.omitted for tb in tables))
    owner = [bisect_right(starts, (ln.page, ln.y + 0.5)) - 1 for ln in lines]   # mục chứa dòng
    out = []
    for s, (title, body) in enumerate(sections):
        text = re.sub(r'\n{3,}', '\n\n', '\n'.join(body)).strip()
        if not text:
            if title and title != 'Tổng quan':
                warnings.append(f'{pdf.name}: mục "{title}" không có nội dung')
            continue
        own = [ln for ln, o in zip(lines, owner) if o == s and id(ln) not in omitted]
        problem = check_section(own, f'{title} {text}', where, order)
        if problem:
            warnings.append(f'{pdf.name}: bỏ mục "{title[:40]}" vì {problem}')
        else:
            out.append((title, text))
    return out, warnings


# ---------------------------------------------------------------- cửa kiểm tra

def check_section(lines: list[Line], text: str, where: dict, order: dict) -> str | None:
    """Mô tả lỗi nếu mục không khớp PDF, None nếu ổn. Hai điều kiện:
      1) đủ: mọi dòng PDF của mục có mặt trong kết quả;
      2) đúng thứ tự: dòng nào phải đọc trước thì đứng trước (xem must_precede).
    So sau khi bỏ dấu đầu dòng, '**' và gộp khoảng trắng. Dòng có chữ xuất hiện nhiều lần
    trong mục (vd "Ví dụ:") không biết là lần nào nên không dùng để so thứ tự."""
    out = normalize(text)
    pos: dict[int, int] = {}
    for ln in lines:
        core = normalize(strip_glyph(ln.text))
        if core not in out:
            return f'mất dòng "{ln.text[:50]}"'
        if out.count(core) == 1:
            pos[id(ln)] = out.index(core)
    known = [ln for ln in lines if id(ln) in pos]
    for a in known:
        for b in known:
            if pos[id(a)] > pos[id(b)] and must_precede(a, b, where, order):
                return f'sai thứ tự: "{a.text[:40]}" phải đứng trước "{b.text[:40]}"'
    return None


def must_precede(a: Line, b: Line, where: dict, order: dict) -> bool:
    """Dòng a có bắt buộc đứng trước dòng b trong kết quả không.
      - Ngoài bảng (hoặc khác bảng): theo thứ tự đọc trên trang.
      - Cùng bảng, cùng cột: dòng trên trước dòng dưới.
      - Cùng bảng, khác cột, 1 dòng ở cột đầu (nhãn hàng, ô bảng căn trên): nhãn đứng
        sau mọi chữ ở các dải phía trên nó, và trước mọi chữ cùng dải hoặc dải dưới.
        (Đây là điều kiện bắt được lỗi "đuôi ô của hàng trước bị dồn sang hàng sau".)
      - Cùng bảng, 2 cột khác không phải cột đầu: không ràng buộc (hàng in từng cột một)."""
    wa, wb = where.get(id(a)), where.get(id(b))
    if not (wa and wb and wa[0] == wb[0]):
        return order[id(a)] < order[id(b)]
    (_, col_a, band_a, _), (_, col_b, band_b, _) = wa, wb
    if col_a == col_b:
        return (a.page, a.y) < (b.page, b.y)
    if col_b == 0:
        return band_a < band_b and wb[3]            # wb[3]: b mở đầu 1 nhãn (không phải phần sau
                                                    # của nhãn bị ngắt sang trang)
    if col_a == 0:
        return band_a <= band_b
    return False


def strip_glyph(text: str) -> str:
    glyph, _, rest = text.partition(' ')
    return rest if glyph in GLYPH_LEVEL and rest else text


def normalize(text: str) -> str:
    return re.sub(r'\s+', ' ', text.replace('**', '')).strip()
