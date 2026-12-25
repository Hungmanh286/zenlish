"""Tách Reading Part 7 (đọc hiểu đoạn đơn/đôi/ba) từ PDF "Giải chi tiết".

Mỗi đoạn văn trong PDF gồm:
  1. Câu dẫn "Questions 147-148 refer to ..." (hoặc "Đoạn 1: Refer to ..." ở các
     file đánh số 1.1-1.5), đoạn văn và các câu hỏi + lựa chọn: in hết khổ
     trang nên đọc toàn văn (`pdftotext -raw`) là sạch.
  2. BƯỚC 1 (bối cảnh), BƯỚC 2 (bảng từ khoá).
  3. BƯỚC 3: bảng 3 cột  Đề bài | Bản dịch & Tóm tắt ý chính | Giải quyết câu hỏi,
     kéo dài nhiều trang. Toàn văn in 3 cột xen kẽ ở mỗi chỗ sang trang, nên phần
     này đọc theo TOẠ ĐỘ (rc_pdf.layout_lines): lấy các dòng nằm giữa tiêu đề
     "BƯỚC 3" và câu dẫn của đoạn kế tiếp, chia cột theo x của dòng tiêu đề bảng.
     Cột 2 -> bản dịch đoạn văn; cột 3 -> lời giải từng câu ("Giải quyết Câu 147" ...).
"""
import re
from dataclasses import dataclass, field
from pathlib import Path

from rc_part6 import clean_lines, reflow
from rc_pdf import (LayoutLine, RcQuestion, answer_grid, decide_answer, drop_footers,
                    layout_lines, paragraphs, pdftotext, split_options, unwrap)

# "Questions 147-148 refer to the following invitation." / "Đoạn 1: Refer to the following ..."
REFER_RE = re.compile(r'^(?:Questions?\s+(\d{3})\s*[-–]\s*(\d{3})\s+refer\s+to'
                      r'|Đoạn\s+(\d+)\s*:\s*Refer\s+to)', re.I)
# '147. What ...' / '1.1. What ...' / '1.1 What ...' (file có chỗ quên dấu chấm; khi đó
# phải là chữ hoa ngay sau, để '1.5 million ...' trong đoạn văn không bị nhận là câu hỏi).
LOOSE_QUESTION_RE = re.compile(r'^(1[4-9]\d|200)\s+([A-Z].*)$')
QUESTION_RE = re.compile(r'^(?:(1[4-9]\d|200)\.|(\d\.\d)(?:\.|(?=\s+[A-Z])))\s+(\S.*)$')
STEP1_RE = re.compile(r'^BƯỚC 1\b')
STEP3_RE = re.compile(r'^BƯỚC 3\b')
SOLVE_RE = re.compile(r'^Giải quyết Câu\s*(\d{3}|\d\.\d)\b')
# Kết luận lời giải: "Đáp án: (B).", "→ chọn A.", "Chọn (D)." (có khi chữ cái bị đẩy xuống dòng sau).
ANSWER_RE = re.compile(r'(?:[Cc]họn|Đáp án(?: đúng)?\s*:)\s*(?:đáp án\s*)?\(?([A-D])\)?(?![\w/])')
FINAL_RE = re.compile(r'Đáp án(?: đúng)?\s*:\s*\(?([A-D])\)?(?![\w/])')
# Dòng phân tích một lựa chọn trong lời giải: '- (A) To provide ... (Để cung cấp ...): Sai ...'
# Không nhận '(A).' / '(A),' : đó là đuôi câu 'Chọn (A).' bị ngắt xuống dòng, không phải phân tích A.
SOL_OPTION_RE = re.compile(r'^[-•●]?\s*\(([A-D])\)(?!\s*[.,;:)])\s*(.*)$')
# Dòng mở đầu phần ghi chú sau khi phân tích xong 4 lựa chọn. Ghi chú có thể nói về
# CÂU KHÁC ('Giữ căn cứ cho Câu 184', 'Đối chiếu Câu 182', '- (D) ...' của câu khác),
# nên không được tính vào phân tích lựa chọn D, cũng không được bỏ phiếu đáp án.
NOTE_RE = re.compile(r'^(?:→|->|=>|⇒|-{3,}|Đáp án|Ghi chú|Ghi nhận|Giữ (?:căn|thông)'
                     r'|Lưu (?:ý|căn|thông)|Đối chiếu|Khoanh vùng|Chưa (?:có|biết|chốt)|Căn cứ'
                     r'|[-•●]\s+(?!\(?[A-D][.)]))')
DEFAULT_COLS = (300.0, 540.0)        # x bắt đầu cột 2 và cột 3 nếu không thấy dòng tiêu đề bảng
COL_GAP = 150.0                      # 2 câu hỏi lệch nhau quá ngần này theo x = in 2 cột
# Mở ngoặc của bản dịch tiếng Việt: '... small businesses. (Nó làm việc ...)'.
# Gồm cả à/á/â/ê/ô (rc_pdf.VI_CHARS bỏ chúng vì 'café'), vì ở đây chỉ xét chữ trong ngoặc.
VI_PAREN_RE = re.compile(r'\s\((?=[^)]*[àáâãèéêìíòóôõùúýăđĩũơưạ-ỹ])', re.I)


@dataclass
class Passage7:
    first: str                      # nhãn câu đầu: '147', '176', '1.1'
    refer: str
    allowed: set = field(default_factory=set)       # các nhãn câu câu dẫn cho phép
    body: str = ''
    translation: str | None = None
    questions: list = field(default_factory=list)   # [RcQuestion]
    problems: list = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.problems


def parse_part7(pdf: Path) -> tuple[list[Passage7], list[str]]:
    warnings: list[str] = []
    full = pdftotext(pdf)
    grid = answer_grid(full)
    layout = sorted(drop_footers(layout_lines(pdf)), key=lambda ln: (ln.page, ln.y, ln.x))
    passages = read_passages(clean_lines(full), layout)
    if not passages:
        return [], [f'{pdf.name}: không thấy câu dẫn đoạn văn Part 7']

    tables = read_tables(layout)
    for p in passages:
        # Ghép bảng với đoạn theo nhãn câu ("Giải quyết Câu 147"), không theo thứ tự,
        # để một đoạn bị sót không làm lệch mọi bảng phía sau.
        translation, solutions = max(tables, key=lambda t: len(p.allowed & set(t[1])),
                                     default=(None, {}))
        if not p.allowed & set(solutions):
            translation, solutions = None, {}
        p.translation = translation
        if not p.questions and solutions:            # PDF không in danh sách câu hỏi
            p.questions = questions_from_solutions(solutions, p.allowed)
            if p.questions:
                warnings.append(f'{pdf.name}: đoạn {p.first}: không in câu hỏi, dựng lại từ lời giải')
        for q in p.questions:
            block = solutions.get(q.label)
            verdict = None
            if block:
                q.explanation = unwrap(block) or None
                q.chosen = chosen_answer(block)
                analysis = solution_options(block)
                if len(analysis) == 4:
                    q.analysis = analysis
                    verdict = verdict_pick(analysis)
                    if sorted(q.options) != ['A', 'B', 'C', 'D'] or len(set(q.options.values())) < 4:
                        q.options = {k: option_from_analysis(v) for k, v in analysis.items()}
                        warnings.append(f'{pdf.name}: câu {q.label}: lựa chọn lấy từ lời giải')
            q.correct, problem = decide_answer({      # thứ tự = độ tin cậy giảm dần
                'lời giải': q.chosen,
                'phân tích Đúng/Sai': verdict,
                'bảng đáp án': grid.get(q.label),
            })
            if problem:
                warnings.append(f'{pdf.name}: câu {q.label}: {problem}')
            if not block:
                warnings.append(f'{pdf.name}: câu {q.label}: không tìm thấy lời giải')
        check(p)
        if p.problems:
            warnings.append(f'{pdf.name}: đoạn {p.first}: BỎ QUA, ' + '; '.join(p.problems))
    if len(tables) != len(passages):
        warnings.append(f'{pdf.name}: {len(passages)} đoạn văn nhưng {len(tables)} bảng BƯỚC 3')
    found = {q.label for p in passages for q in p.questions}
    missing = sorted(set(grid) - found)
    if missing:
        warnings.append(f'{pdf.name}: bảng đáp án có nhưng không tách được câu {missing}')
    return passages, warnings


# ---------------------------------------------------------------- đoạn văn + câu hỏi

def read_passages(lines: list[str], layout: list[LayoutLine]) -> list[Passage7]:
    """Từ câu dẫn tới "BƯỚC 1": thân đoạn văn (đọc toàn văn), rồi câu hỏi (đọc theo toạ độ).

    Câu hỏi đoạn đôi/ba in 2 cột (176-178 trái, 179-180 phải); toàn văn in xen kẽ
    từng dòng của hai cột nên lựa chọn các câu bị trộn. Vì vậy phần câu hỏi đọc
    theo toạ độ: hết cột trái rồi tới cột phải.
    """
    refers_raw = [i for i, ln in enumerate(lines) if REFER_RE.match(ln)]
    refers_lay = [k for k, ln in enumerate(layout) if REFER_RE.match(ln.text)]
    out = []
    for n, i in enumerate(refers_raw):
        m = REFER_RE.match(lines[i])
        allowed = expected_labels(m)
        end = next((j for j in range(i + 1, len(lines)) if STEP1_RE.match(lines[j])
                    or REFER_RE.match(lines[j])), len(lines))
        section = lines[i + 1:end]
        first_q = next((j for j, s in enumerate(section) if question_start(s, allowed)), len(section))
        p = Passage7(first=first_label(m), refer=lines[i], allowed=allowed,
                     body=reflow(section[:first_q]))
        if n < len(refers_lay):
            k = refers_lay[n]
            stop = next((j for j in range(k + 1, len(layout)) if STEP1_RE.match(layout[j].text)
                         or REFER_RE.match(layout[j].text)), len(layout))
            p.questions = read_questions(layout[k + 1:stop], allowed)
        out.append(p)
    return out


def read_questions(region: list[LayoutLine], allowed: set) -> list[RcQuestion]:
    seen: set[str] = set()

    def is_start(ln):
        return question_start(ln.text, allowed) is not None

    def loose_start(ln):
        """'194 What is suggested ...' (quên dấu chấm). Chỉ nhận trong vùng câu hỏi, khi
        nhãn hợp lệ, chưa gặp, và chữ sau viết hoa: dòng đoạn văn không đi qua đây."""
        m = LOOSE_QUESTION_RE.match(ln.text)
        return bool(m) and m.group(1) in allowed - seen

    starts = [ln for ln in region if is_start(ln)]
    if not starts:
        return []
    first = min(starts, key=lambda ln: (ln.page, ln.y))
    area = [ln for ln in region if (ln.page, ln.y) >= (first.page, first.y - 1)]

    # Hai cột: có câu hỏi bắt đầu xa bên phải câu hỏi khác (vd x=75 và x=382).
    # Ranh giới cột = ngay bên trái câu hỏi cột phải. Một cột thì split = vô cùng.
    left_x = min(ln.x for ln in starts)
    right = [ln.x for ln in starts if ln.x > left_x + COL_GAP]
    split = min(right) - 5 if right else float('inf')
    # Hai cách đọc 2 cột khi sang trang:
    #   bảng 2 ô:  cột trái trang 1, cột trái trang 2, rồi cột phải trang 1, trang 2
    #   báo chí:   trang 1 trái, trang 1 phải, rồi trang 2 trái, trang 2 phải
    # Chọn cách làm các câu hỏi hiện ra theo đúng thứ tự nhãn (147, 148...).
    orders = [lambda ln: (ln.x >= split, ln.page, ln.y, ln.x),
              lambda ln: (ln.page, ln.x >= split, ln.y, ln.x)]
    for key in orders:
        area.sort(key=key)
        labels = [label_key(question_start(ln.text, allowed)[0]) for ln in area if is_start(ln)]
        if labels == sorted(labels):
            break
    questions: list[RcQuestion] = []
    block: list[str] = []
    for ln in area + [None]:
        if ln is not None and loose_start(ln):
            ln = LayoutLine(ln.page, ln.x, ln.y, LOOSE_QUESTION_RE.sub(r'\1. \2', ln.text))
        if ln is not None and is_start(ln):
            seen.add(question_start(ln.text, allowed)[0])
        if ln is None or is_start(ln):
            if block:
                label, head = question_start(block[0], allowed)
                stem, options = split_options([head, *block[1:]])
                questions.append(RcQuestion(label=label, stem=' '.join(stem), options=options))
            block = [ln.text] if ln else []
        elif block:
            block.append(ln.text)
    return questions


def questions_from_solutions(solutions: dict, allowed: set) -> list[RcQuestion]:
    """Dựng câu hỏi từ lời giải ở cột 3, khi PDF không in danh sách câu hỏi:
        '181. What is ... ?' / '(Điều gì ...?)' / ... / '(A) It works ... (Nó làm ...): Đúng vì ...'
    """
    out = []
    for label in sorted(allowed & set(solutions), key=label_key):
        block = solutions[label]
        if not block or not block[0].startswith(f'{label}.'):
            continue
        stem = [block[0][len(label) + 1:].strip()]
        for ln in block[1:]:
            if ln.startswith('(') or VI_PAREN_RE.search(' ' + ln):
                break
            stem.append(ln)
        options = {k: option_from_analysis(v) for k, v in solution_options(block).items()}
        out.append(RcQuestion(label=label, stem=' '.join(stem), options=options))
    return out


def solution_options(block: list[str]) -> dict[str, str]:
    """Phân tích từng lựa chọn trong lời giải, đọc TỪ TRÊN XUỐNG:
        - (A) To provide ... (Để cung cấp ...): Không đề cập ...      <- A
        ...                                                          <- (dòng nối của A)
        - (D) To inform ... (Để thông báo ...): Đúng. ...            <- D
        → Paraphrase: ...  /  Đáp án: (D).  /  Giữ căn cứ cho Câu 184: ...   <- ghi chú: dừng

    Khác split_options (dò từ dưới lên, dùng cho đề bài): ở lời giải, phần ghi chú
    cuối khối có thể chứa '(D) ...' của câu khác, dò từ dưới lên sẽ bắt nhầm.
    """
    parts: dict[str, list[str]] = {}
    for ln in block:
        m = SOL_OPTION_RE.match(ln)
        if m and len(parts) < 4 and m.group(1) == 'ABCD'[len(parts)]:
            parts[m.group(1)] = [m.group(2)]
        elif parts and NOTE_RE.match(ln):
            if 'D' in parts:
                break
            parts[list(parts)[-1]].append(ln)    # '→ Paraphrase' ngay sau lựa chọn đúng (A-C)
        elif parts:
            parts[list(parts)[-1]].append(ln)
    return {k: ' '.join(v).strip() for k, v in parts.items()}


def chosen_answer(block: list[str]) -> str | None:
    """Đáp án lời giải chốt cho CHÍNH câu này.

    Ưu tiên dòng 'Đáp án: (X)' đầu tiên. Không có thì lấy 'chọn X' cuối cùng, nhưng
    chỉ trong phần trước ghi chú về câu khác ('Giữ căn cứ…', 'Đối chiếu Câu…'),
    vì ghi chú có thể viết 'Chưa có căn cứ chọn (D)' cho một câu khác.
    """
    text = ' '.join(block)
    m = FINAL_RE.search(text)
    if m:
        return m.group(1)
    own = next((i for i, ln in enumerate(block)
                if re.match(r'^(?:Giữ|Lưu (?:căn|thông)|Đối chiếu|Khoanh vùng|Ghi chú)', ln)), len(block))
    found = ANSWER_RE.findall(' '.join(block[:own]))
    return found[-1] if found else None


def verdict_pick(analysis: dict[str, str]) -> str | None:
    """Lựa chọn duy nhất có kết luận 'Đúng' ngay sau phần dịch: '...(Để cung cấp ...): Đúng. ...'."""
    hits = [k for k, v in analysis.items() if re.search(r':\s*Đúng\b', v)]
    return hits[0] if len(hits) == 1 else None


def option_from_analysis(text: str) -> str:
    """'It works with small businesses. (Nó làm việc ...): Đúng vì ...' -> 'It works with small businesses.'"""
    m = VI_PAREN_RE.search(text)
    head = text[:m.start()] if m else text.split(': ', 1)[0]
    return head.strip()


def question_start(text: str, allowed: set) -> tuple[str, str] | None:
    """(nhãn, phần đề trên dòng đầu) nếu dòng mở đầu một câu hỏi của đoạn này."""
    m = QUESTION_RE.match(text)
    if not m:
        return None
    label = m.group(1) or m.group(2)
    return (label, m.group(3)) if label in allowed else None


def first_label(m: re.Match) -> str:
    """Nhãn câu đầu theo câu dẫn: 'Questions 147-148' -> '147'; 'Đoạn 1: Refer' -> '1.1'.
    Dùng làm mã nhóm, nên không phụ thuộc parser tách được câu nào."""
    return m.group(1) or f'{m.group(3)}.1'


def label_key(label: str) -> list[int]:
    """'147' -> [147]; '1.10' sắp sau '1.9': so theo số, không theo chữ."""
    return [int(x) for x in label.split('.')]


def expected_labels(m: re.Match) -> set[str]:
    """Nhãn câu hợp lệ cho câu dẫn này, để không nhận nhầm một dòng trong đoạn văn."""
    if m.group(1):
        return {str(n) for n in range(int(m.group(1)), int(m.group(2)) + 1)}
    return {f'{m.group(3)}.{k}' for k in range(1, 10)}


# ---------------------------------------------------------------- bảng BƯỚC 3

def read_tables(lines: list[LayoutLine]) -> list[tuple[str | None, dict]]:
    """Với mỗi bảng BƯỚC 3: (bản dịch ở cột 2, {nhãn câu: các dòng lời giải ở cột 3})."""
    starts = [k for k, ln in enumerate(lines) if STEP3_RE.match(ln.text)]
    refers = [k for k, ln in enumerate(lines) if REFER_RE.match(ln.text)]
    tables = []
    for s in starts:
        e = next((r for r in refers if r > s), len(lines))
        region = lines[s + 1:e]
        col2, col3 = column_edges(region)
        c2 = [ln for ln in region if col2 <= ln.x < col3]
        c3 = [ln for ln in region if ln.x >= col3]
        tables.append((translation(c2), solutions(c3)))
    return tables


def column_edges(region: list[LayoutLine]) -> tuple[float, float]:
    """x bắt đầu cột 2, cột 3 = vị trí chữ tiêu đề bảng ('Bản dịch...', 'Giải quyết câu hỏi')."""
    c2 = next((ln.x for ln in region if ln.text.startswith('Bản dịch')), None)
    c3 = next((ln.x for ln in region if ln.text.startswith('Giải quyết câu hỏi')), None)
    if c2 is None or c3 is None:
        return DEFAULT_COLS
    # Lề 15pt: dòng câu hỏi trong cột 3 có khi lùi trái hơn tiêu đề ~6pt (546 so với 552);
    # chữ cột bên trái kết thúc cách xa hơn nhiều nên không lấn sang.
    return c2 - 15, c3 - 15


def by_column(lines: list[LayoutLine]) -> list[str]:
    """Một cột đọc từ trên xuống, hết trang này sang trang sau."""
    return [ln.text for ln in sorted(lines, key=lambda ln: (ln.page, ln.y))]


def translation(lines: list[LayoutLine]) -> str | None:
    rows = sorted((ln for ln in lines if not ln.text.startswith('Bản dịch')),
                  key=lambda ln: (ln.page, ln.y))
    return paragraphs(rows) or None


def solutions(lines: list[LayoutLine]) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    current = None
    for t in by_column(lines):
        m = SOLVE_RE.match(t)
        if m:
            current = out.setdefault(m.group(1), [])
        elif current is not None and not t.startswith('Giải quyết câu hỏi'):
            current.append(t)
    return out


def check(p: Passage7) -> None:
    """Chỉ nhập đoạn đủ dữ liệu: thà thiếu còn hơn đưa đoạn sai cho học viên."""
    if not p.body:
        p.problems.append('không có đoạn văn')
    elif any(question_start(ln, p.allowed) for ln in p.body.split('\n')) or re.search(r'\(A\)\s', p.body):
        p.problems.append('đoạn văn lẫn câu hỏi/lựa chọn')
    if not p.translation:
        p.problems.append('không có bản dịch')
    bad = [q.label for q in p.questions
           if not q.stem or sorted(q.options) != ['A', 'B', 'C', 'D'] or not q.correct]
    if bad:
        p.problems.append(f'câu thiếu đề/lựa chọn/đáp án: {bad}')
    # Lựa chọn lẫn sang câu khác ('4 (D) 7') hay dính bản dịch ('Mr. Panzius (Ông Panzius)').
    mixed = [f'{q.label}{k}' for q in p.questions for k, v in q.options.items()
             if re.search(r'\([A-D]\)', v) or VI_PAREN_RE.search(v)]
    if mixed:
        p.problems.append(f'lựa chọn lẫn chữ lạ: {mixed}')
    dup = [q.label for q in p.questions if len(set(q.options.values())) < len(q.options)]
    if dup:
        p.problems.append(f'lựa chọn trùng nhau: {dup}')
    stems = [q.label for q in p.questions if re.search(r'\([A-D]\)\s', q.stem or '')]
    if stems:
        p.problems.append(f'đề câu hỏi lẫn lựa chọn: {stems}')
