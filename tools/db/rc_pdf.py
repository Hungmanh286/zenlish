"""Tách câu hỏi Reading từ các PDF "Giải chi tiết" (xuất từ Google Docs).

Bố cục mỗi trang (Part 5) là một bảng 2 cột, mỗi hàng là 1 câu:
  cột TRÁI  (x < 268pt): "Câu N:", đề, A-D, TỪ VỰNG BỔ SUNG, DỊCH ĐỀ BÀI
  cột PHẢI  (x >= 268pt): 1. DẤU HIỆU NHẬN BIẾT, 2. GIẢI THÍCH LỰA CHỌN,
                          Phân tích lựa chọn
  chân trang (y >= 790pt): dòng quảng cáo + số trang -> bỏ
Trang đầu có bảng đáp án "101. B", "102. A"...

Nếu đọc cả trang một lượt, chữ 2 cột bị trộn vào nhau. Nên ta cắt riêng
từng cột (pdftotext -x -y -W -H), được 2 dòng chữ dài; khối thứ k của
cột trái và khối thứ k của cột phải là cùng một câu.
"""
import re
import subprocess
from html import unescape
from dataclasses import dataclass, field
from pathlib import Path

# Khung cắt cột, đơn vị point (1/72 inch): (rộng trang, vị trí chia cột, đáy phần nội dung)
PORTRAIT = (596, 268, 790)        # Part 5: trang dọc A4
LANDSCAPE = (842, 421, 545)       # Part 6: trang ngang A4

GRID_RE = re.compile(r'(\d{1,3}(?:\.\d)?)\.\s*([A-D])\b')            # 1 cặp '101. B'
# Dòng chỉ gồm các cặp; Part 7 có thể mở đầu bằng 'Đoạn 1 (176 - 180)'.
GRID_LINE_RE = re.compile(r'^(?:Đoạn \d+ \([^)]*\)\s*)?(?:\d{1,3}(?:\.\d)?\.\s*[A-D]\b\s*){2,}$', re.M)
QUESTION_RE = re.compile(r'^Câu (\d{1,3}(?:\.\d)?)\s*[:.]?[ \t]*(.*)$', re.M)
SIGNAL_RE = re.compile(r'^1\. DẤU HIỆU NHẬN BIẾT', re.M)
PASSAGE_RE = re.compile(r'Questions?\s+\d{1,3}\s*[-–]\s*\d{1,3}\s+refer\s+to')   # câu dẫn Part 6/7
OPTION_RE = re.compile(r'^\(?([A-D])[.)]\s*(.*)$')                     # 'A. last' hoặc '(A) last'
CHOSEN_RE = re.compile(r'(?:=>|⇒|→|->)\s*Chọn\s*\(?([A-D])\b')
REFER_RE = re.compile(r'^Questions?\s+(\d{3})\s*[-–]\s*(\d{3})\s+refer\s+to.*$', re.M)
# Ký tự CHỈ tiếng Việt mới có. Bỏ các chữ Latin chung như é, è, ô, à, á
# vì từ mượn tiếng Anh (café, résumé, façade) cũng có, sẽ bị nhận nhầm là câu dịch.
VI_CHARS = re.compile(r'[ạảầấậẩẫăằắặẳẵẹẻẽềếệểễịỉĩọỏồốộổỗơờớợởỡụủũưừứựửữỳỵỷỹđ]', re.I)
ARROW_ONLY_RE = re.compile(r'^(?:→|⇒|=>|->)$')


@dataclass
class RcQuestion:
    label: str                      # số câu in trên đề: '101', '1', '1.1'
    stem: str = ''
    options: dict = field(default_factory=dict)      # {'A': 'last', ...}
    correct: str | None = None      # từ bảng đáp án
    stem_vi: str | None = None      # câu dịch tiếng Việt
    chunks: str | None = None       # câu tiếng Anh tách cụm "The LAST shop / in / ..."
    vocab: list = field(default_factory=list)        # các mục TỪ VỰNG BỔ SUNG
    explanation: str | None = None  # cột phải, trước "Phân tích lựa chọn"
    analysis: dict = field(default_factory=dict)     # {'A': 'last (Adj): cuối cùng', ...}
    chosen: str | None = None       # đáp án mà lời giải chọn ("=> Chọn A")


# ---------------------------------------------------------------- đọc PDF

def pdftotext(pdf: Path, crop: tuple | None = None) -> str:
    """Chữ của cả file. crop = (x, y, rộng, cao) áp cho MỌI trang."""
    cmd = ['pdftotext', '-q', '-raw']
    if crop:
        x, y, w, h = crop
        cmd += ['-x', str(x), '-y', str(y), '-W', str(w), '-H', str(h)]
    text = subprocess.run(cmd + [str(pdf), '-'], capture_output=True, text=True, check=True).stdout
    return text.replace('\u200b', '').replace('\f', '\n')   # bỏ ký tự rộng 0 và dấu ngắt trang


def columns(pdf: Path, frame: tuple = PORTRAIT) -> tuple[str, str]:
    width, split, bottom = frame
    left = pdftotext(pdf, (0, 0, split, bottom))
    right = pdftotext(pdf, (split, 0, width - split, bottom))
    return left, right


def answer_grid(text: str) -> dict[str, str]:
    """Bảng đáp án: các dòng chỉ gồm cặp '101. B 102. A ...' (ít nhất 2 cặp/dòng).
    Chỉ nhận dòng toàn cặp, để không bắt nhầm '1. A news...' trong phần lý thuyết."""
    grid: dict[str, str] = {}
    for line in GRID_LINE_RE.finditer(text):
        grid.update(GRID_RE.findall(line.group(0)))
    return grid


def detect_part(full_text: str) -> int | None:
    """Đoán Part của file.
    5: có mục "DẤU HIỆU NHẬN BIẾT" và không có câu dẫn đoạn văn.
    6: câu dẫn "Questions 131-134 refer to ..." với số câu 131-146.
    7: câu dẫn với số câu từ 147, hoặc 'Đoạn 1: Refer to ...' (file đánh số 1.1).
    (Không dò riêng chữ "refer to": nó có thể nằm ngay trong đề Part 5.)"""
    refers = [int(m.group(1)) for m in REFER_RE.finditer(full_text)]
    if refers:
        return 6 if all(131 <= n <= 146 for n in refers) else 7
    if SIGNAL_RE.search(full_text):
        return 5
    # File đánh số 1.1-1.5: câu dẫn 'Đoạn 1: Refer to the following ...'
    if re.search(r'^Đoạn\s+\d+\s*:\s*Refer\s+to', full_text, re.M | re.I):
        return 7
    return 7 if re.search(r'^Câu \d\.\d', full_text, re.M) else None


def is_part5_only(full_text: str) -> bool:
    return detect_part(full_text) == 5


# ---------------------------------------------------------------- tách Part 5

def parse_part5(pdf: Path) -> tuple[list[RcQuestion], list[str]]:
    warnings: list[str] = []
    full = pdftotext(pdf)
    grid = answer_grid(full)
    left, right = columns(pdf)
    right = right.split('Lời giải chi tiết:', 1)[-1]    # bỏ phần lý thuyết phía trên (nếu có)

    lefts = split_blocks(left, QUESTION_RE)               # [(nhãn, khối chữ), ...]
    rights = [b for _, b in split_blocks(right, SIGNAL_RE)]
    if len(rights) != len(lefts):
        warnings.append(f'{pdf.name}: {len(lefts)} câu nhưng {len(rights)} lời giải; '
                        'bỏ lời giải để khỏi ghép lệch')
        rights = [''] * len(lefts)

    # Vài file (vd BTVN 4) đánh số bảng đáp án 101-130 nhưng thân bài 1-30:
    # nếu không số nào khớp mà số lượng bằng nhau thì ghép theo thứ tự.
    labels = [label for label, _ in lefts]
    if grid and not set(labels) & set(grid) and len(grid) == len(labels):
        warnings.append(f'{pdf.name}: bảng đáp án đánh số {next(iter(grid))}..., thân bài '
                        f'{labels[0]}...; ghép theo thứ tự')
        grid = dict(zip(labels, grid.values()))

    questions = []
    for (label, lblock), rblock in zip(lefts, rights):
        q = RcQuestion(label=label)
        parse_left(q, lblock)
        parse_right(q, rblock)
        q.correct, problem = decide_answer({          # thứ tự = độ tin cậy giảm dần
            'lời giải': q.chosen,
            'câu tách cụm': uppercase_pick(q),
            'bảng đáp án': grid.get(label),
        })
        for msg in ([problem] if problem else []) + check_analysis(q):
            warnings.append(f'{pdf.name}: câu {label}: {msg}')
        if sorted(q.options) != ['A', 'B', 'C', 'D']:
            warnings.append(f'{pdf.name}: câu {label} có lựa chọn {sorted(q.options)}')
        if q.explanation and len(q.analysis) != 4:
            warnings.append(f'{pdf.name}: câu {label}: chỉ có phân tích cho {sorted(q.analysis)}')
        questions.append(q)
    if len(questions) != len(grid):
        warnings.append(f'{pdf.name}: bảng đáp án {len(grid)} câu, tách được {len(questions)} câu')
    return questions, warnings


def split_blocks(text: str, marker: re.Pattern) -> list[tuple[str, str]]:
    """Cắt chữ thành các khối, mỗi khối bắt đầu ở một dòng khớp `marker`."""
    hits = list(marker.finditer(text))
    out = []
    for i, m in enumerate(hits):
        end = hits[i + 1].start() if i + 1 < len(hits) else len(text)
        label = m.group(1) if m.groups() else ''
        out.append((label, text[m.start():end]))
    return out


def parse_left(q: RcQuestion, block: str) -> None:
    m = QUESTION_RE.match(block)
    lines = ([m.group(2)] if m.group(2) else []) + block[m.end():].splitlines()
    lines = [ln.strip() for ln in lines if ln.strip()]
    sec_vocab = index_of(lines, 'TỪ VỰNG BỔ SUNG')
    sec_trans = index_of(lines, 'DỊCH ĐỀ BÀI')
    end_q = min(i for i in (sec_vocab, sec_trans, len(lines)) if i is not None)

    stem, q.options = split_options(lines[:end_q])
    q.stem = ' '.join(stem)

    if sec_vocab is not None:
        stop = sec_trans if sec_trans is not None and sec_trans > sec_vocab else len(lines)
        q.vocab = numbered_items(lines[sec_vocab + 1:stop])
    if sec_trans is not None:
        trans = lines[sec_trans + 1:]
        first_vi = next((i for i, ln in enumerate(trans) if VI_CHARS.search(ln)), len(trans))
        q.chunks = ' '.join(trans[:first_vi]) or None
        q.stem_vi = ' '.join(trans[first_vi:]) or None


def parse_right(q: RcQuestion, block: str) -> None:
    if not block:
        return
    lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
    sec = index_of(lines, 'Phân tích lựa chọn')
    body = lines if sec is None else lines[:sec]
    q.explanation = unwrap(body)
    chosen = CHOSEN_RE.findall(q.explanation)
    q.chosen = chosen[-1] if chosen else None
    if sec is not None:
        _, q.analysis = split_options(lines[sec + 1:])


def split_options(lines: list[str]) -> tuple[list[str], dict[str, str]]:
    """Tách [dòng trước lựa chọn] và {A: ..., B: ..., C: ..., D: ...}.

    Dò TỪ DƯỚI LÊN: D cuối cùng, rồi C cuối cùng phía trên D, rồi B, rồi A.
    Nhờ vậy dòng đề bị ngắt trông giống lựa chọn ('A.M. on Monday') vẫn
    thuộc về đề, vì lựa chọn A thật nằm thấp hơn nó. Lựa chọn có thể dài nhiều dòng.
    """
    starts: dict[str, int] = {}
    end = len(lines)
    for label in 'DCBA':
        for i in range(end - 1, -1, -1):
            m = OPTION_RE.match(lines[i])
            if m and m.group(1) == label:
                starts[label] = end = i
                break
    order = sorted(starts, key=starts.get)
    options = {}
    for k, label in enumerate(order):
        stop = starts[order[k + 1]] if k + 1 < len(order) else len(lines)
        first = OPTION_RE.match(lines[starts[label]]).group(2)
        options[label] = ' '.join([first, *lines[starts[label] + 1:stop]]).strip()
    return lines[:end], options


def check_analysis(q: RcQuestion) -> list[str]:
    """Phân tích của lựa chọn X phải mở đầu bằng chữ của lựa chọn X
    ('last (Adj): cuối cùng' cho A. last). Đây cũng là phép kiểm tra cột trái
    và cột phải được ghép đúng câu. PDF có chỗ ghi nhầm nhãn: nếu đoạn phân tích
    khớp với một lựa chọn khác đang trống thì chuyển sang đó."""
    def matches(text, option):
        return bool(option) and text.lower().startswith(option.lower())

    problems = []
    for label, text in list(q.analysis.items()):
        if matches(text, q.options.get(label)):
            continue
        owner = next((o for o, opt in q.options.items()
                      if o not in q.analysis and matches(text, opt)), None)
        if owner:
            q.analysis[owner] = q.analysis.pop(label)
            problems.append(f'phân tích ghi nhãn {label} nhưng là của {owner}; đã chuyển')
        else:
            problems.append(f'phân tích {label} ({text[:25]!r}) không khớp lựa chọn '
                            f'{q.options.get(label)!r}; vẫn giữ')
    return problems


# ---------------------------------------------------------------- chốt đáp án

def uppercase_pick(q: RcQuestion) -> str | None:
    """Câu tách cụm viết HOA đáp án đúng: 'is ELABORATELY decorated'.
    Trả về lựa chọn duy nhất có chữ viết hoa nguyên từ xuất hiện trong đó."""
    if not q.chunks:
        return None
    hits = [label for label, text in q.options.items()
            if text and re.search(rf'(?<![A-Z]){re.escape(text.upper())}(?![A-Z])', q.chunks)]
    return hits[0] if len(hits) == 1 else None


def decide_answer(votes: dict[str, str | None]) -> tuple[str | None, str | None]:
    """Chốt đáp án từ nhiều nguồn, truyền vào THEO THỨ TỰ TIN CẬY GIẢM DẦN.
    Lấy theo đa số; hoà thì lấy nguồn đứng trước. Trả về (đáp án, vấn đề cần báo).

    Đã gặp bảng đáp án in sai (Lesson 11 câu 115, BTVN 2 câu 14) trong khi
    lời giải và câu tách cụm cùng chỉ ra đáp án khác, nên bảng đáp án xếp cuối.
    Chỉ có 1 nguồn cũng báo, vì không có gì để đối chiếu.
    """
    given = {k: v for k, v in votes.items() if v}
    if not given:
        return None, 'không tìm thấy đáp án ở nguồn nào'
    detail = ', '.join(f'{k} {v}' for k, v in given.items())
    if len(given) == 1:
        return next(iter(given.values())), f'chỉ có 1 nguồn ({detail}), chưa đối chiếu được'
    counts: dict[str, int] = {}
    for v in given.values():
        counts[v] = counts.get(v, 0) + 1
    if len(counts) == 1:
        return next(iter(counts)), None
    top = max(counts.values())
    best = next(v for v in given.values() if counts[v] == top)   # hoà -> nguồn đứng trước
    tie = list(counts.values()).count(top) > 1
    how = 'hoà, lấy nguồn tin cậy hơn' if tie else 'lấy đa số'
    return best, f'các nguồn lệch nhau ({detail}) -> {how}: {best}'


# ---------------------------------------------------------------- tiện ích

def index_of(lines: list[str], prefix: str) -> int | None:
    return next((i for i, ln in enumerate(lines) if ln.startswith(prefix)), None)


def numbered_items(lines: list[str]) -> list[str]:
    """'1. lecture /../ (n): bài' + 'giảng' -> ['lecture /../ (n): bài giảng', ...]"""
    items: list[str] = []
    for ln in lines:
        m = re.match(r'^\d+\.\s*(.*)$', ln)
        if m:
            items.append(m.group(1))
        elif items:
            items[-1] += ' ' + ln
    return items


def unwrap(lines: list[str]) -> str:
    """Nối các dòng bị ngắt do cột hẹp.

    Quy tắc: dòng bắt đầu bằng chữ thường hoặc '(' là phần tiếp của dòng
    trước (câu chưa hết); còn lại (chữ hoa, '=>', 'Bước 2', 'A.') là dòng mới.

    Mũi tên đầu mục (font ký hiệu riêng) bị pdftotext in thành dòng riêng,
    nằm SAU dòng đầu hoặc dòng thứ hai của mục đó:
        'Chọn B.' / '⇒'                     ->  '⇒ Chọn B.'
        'Đứng sau ... mệnh' / 'đề sau ...' / '→'  ->  '→ Đứng sau ... mệnh đề sau ...'
    Nên gặp dòng chỉ có mũi tên thì gắn nó lên đầu mục đang ghép dở (out[-1]).
    """
    out: list[str] = []
    for ln in lines:
        if ARROW_ONLY_RE.match(ln) and out:
            out[-1] = f'{ln} {out[-1]}'
        elif out and (ln[0].islower() or ln[0] == '('):
            out[-1] += ' ' + ln
        else:
            out.append(ln)
    return '\n'.join(out)


# ---------------------------------------------------------------- dòng chữ kèm toạ độ

@dataclass
class LayoutLine:
    page: int
    x: float          # mép trái dòng (point)
    y: float          # mép trên dòng (point)
    text: str


def layout_lines(pdf: Path) -> list[LayoutLine]:
    """Mọi dòng chữ kèm toạ độ, lấy từ `pdftotext -bbox-layout` (XHTML: page > block > line > word).

    Dùng khi bảng kéo dài qua nhiều trang: chỉ cần lọc theo vùng (trang, y) và cột (x),
    không phụ thuộc thứ tự pdftotext in các ô ra.
    """
    html = subprocess.run(['pdftotext', '-q', '-bbox-layout', str(pdf), '-'],
                          capture_output=True, text=True, check=True).stdout
    out: list[LayoutLine] = []
    for page_no, page in enumerate(html.split('<page ')[1:], 1):
        for line in re.findall(r'<line [^>]*>(.*?)</line>', page, re.S):
            words = re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)"[^>]*>([^<]*)</word>', line)
            if not words:
                continue
            text = ' '.join(unescape(w[2]) for w in words).replace('\u200b', '').strip()
            if text:
                out.append(LayoutLine(page_no, float(words[0][0]), float(words[0][1]), text))
    return out


# Dòng luôn mở đoạn mới trong bản dịch: '→ Ý chính: ...', 'VĂN BẢN 2 — BÀI BÁO'.
PARA_START_RE = re.compile(r'^(?:→|->|VĂN BẢN\s+\d)')


def paragraphs(rows: list[LayoutLine]) -> str:
    """Nối dòng thành đoạn theo TOẠ ĐỘ: trong một trang, hai dòng cách nhau xa hơn
    khoảng cách dòng thường (15pt so với 30pt) là sang đoạn mới. Chỗ sang trang thì
    không đo được, nên đoán theo chữ (xem new_paragraph)."""
    if not rows:
        return ''
    gaps = sorted(b.y - a.y for a, b in zip(rows, rows[1:]) if a.page == b.page and b.y > a.y)
    step = gaps[len(gaps) // 2] if gaps else 15.0          # khoảng cách dòng phổ biến nhất
    width = max(len(ln.text) for ln in rows)
    paras = [[rows[0].text]]
    for prev, ln in zip(rows, rows[1:]):
        if new_paragraph(prev, ln, step, width):
            paras.append([])
        paras[-1].append(ln.text)
    return '\n'.join(' '.join(p) for p in paras)


def new_paragraph(prev: LayoutLine, ln: LayoutLine, step: float, width: int) -> bool:
    if PARA_START_RE.match(ln.text):                       # '→ Ý chính: ...', 'VĂN BẢN 2 — ...'
        return True
    if prev.page == ln.page:
        return ln.y - prev.y > 1.5 * step
    # Sang trang: đoạn cũ đã hết câu, hoặc dòng trước ngắn hẳn mà dòng sau viết hoa.
    return bool(re.search(r'[.!?:;”"]$', prev.text)) or (
        ln.text[:1].isupper() and len(prev.text) < 0.7 * width)


def drop_footers(lines: list[LayoutLine]) -> list[LayoutLine]:
    """Bỏ chân trang 'TOP 1 TRUNG TÂM ...' và số trang. Dòng chỉ có số (vd '5' của
    '5 tháng 12' bị ngắt dòng) chỉ là số trang khi nằm ở chân trang: ngang/dưới dòng
    'TOP 1 ...' của trang đó, hoặc là dòng thấp nhất trang nếu trang không có dòng ấy."""
    top: dict[int, float] = {}
    lowest: dict[int, float] = {}
    for ln in lines:
        lowest[ln.page] = max(lowest.get(ln.page, 0), ln.y)
        if ln.text.startswith('TOP 1 TRUNG TÂM'):
            top[ln.page] = min(top.get(ln.page, ln.y), ln.y)

    def is_footer(ln: LayoutLine) -> bool:
        if ln.text.startswith('TOP 1 TRUNG TÂM'):
            return True
        if re.fullmatch(r'\d{1,3}', ln.text):
            return ln.y >= top.get(ln.page, lowest[ln.page]) - 2
        return False
    return [ln for ln in lines if not is_footer(ln)]
