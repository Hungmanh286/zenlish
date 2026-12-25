"""Tách Reading Part 6 (điền vào đoạn văn) từ PDF "Giải chi tiết".

Có 3 kiểu trình bày (L11/L14/BTVN 26-30-34; L7; BTVN 13) và mỗi đoạn văn
là một bảng có độ rộng cột riêng, nên KHÔNG cắt cột như Part 5. Thay vào đó
đọc cả trang bằng `pdftotext -raw`: chế độ này in chữ theo thứ tự trong file,
tức là hết ô trái rồi mới tới ô phải của cùng một hàng:

    ô trái : đoạn trích  "131."  (A)..(D)  ---  TỪ VỰNG BỔ SUNG: 1) ...
    ô phải : bản dịch    "131."  (A) nghĩa..(D) nghĩa  ---  GIẢI THÍCH CHI TIẾT ... -> Chọn (B)
    (BTVN 13: ô phải không có dòng "131.")

Mốc chắc chắn nhất: mỗi câu có đúng 1 dòng "GIẢI THÍCH ...". Từ mốc đó dò
ngược lên dòng "131." gần nhất để biết số câu, lựa chọn và phần phân tích.

Một hàng bị ngắt sang trang sau thì chữ in xen kẽ: [trái 1][phải 1][trái 2][phải 2],
nên từ vựng của ô trái có thể chen vào giữa phần phân tích; ta nhặt riêng
khối "TỪ VỰNG BỔ SUNG" ra trước khi tách các phần khác.
"""
import re
from dataclasses import dataclass, field
from pathlib import Path

from rc_pdf import (GRID_LINE_RE, GRID_RE, OPTION_RE, REFER_RE, VI_CHARS, LayoutLine, RcQuestion,
                    decide_answer, drop_footers, layout_lines, paragraphs, pdftotext, split_options, unwrap)

# Mọi chữ có dấu tiếng Việt (rộng hơn VI_CHARS, vì ở đây chỉ phân biệt Việt/Anh trong bản dịch).
VI_ANY_RE = re.compile(r'[àáâãèéêìíòóôõùúýăđĩũơưạ-ỹ]', re.I)
FOOTER_RE = re.compile(r'^(?:TOP 1 TRUNG TÂM.*|\d{1,3})$')      # chân trang + số trang
NUM_RE = re.compile(r'^(1[34]\d)\.$')                            # '131.' đứng riêng 1 dòng
HEADER_RE = re.compile(r'^GIẢI THÍCH')                           # đầu lời giải, mỗi câu 1 dòng
VOCAB_RE = re.compile(r'^TỪ VỰNG BỔ SUNG')
ITEM_RE = re.compile(r'^\d+[.)]\s*(.*)$')                        # '1) guard /../ (n): bảo vệ'
NOTE_RE = re.compile(r'^(Dạng văn bản|Mục đích|Ngôi xưng|Nội dung chính)\s*:')
SEPARATOR_RE = re.compile(r'^-{2,}$')                            # '---' giữa lựa chọn và phần sau
NOISE_RE = re.compile(r'^Đề bài\b')                              # dòng tiêu đề bảng
COMPLETE_RE = re.compile(r'^BÀI ĐỌC HOÀN CHỈNH')
FULL_VI_RE = re.compile(r'^BẢN DỊCH HOÀN CHỈNH')
# "-> Chọn (B)", "⇒ Chọn A", "Chọn (D) regarding: ..." ở đầu dòng.
# Không bắt "Bước 3: Chọn đáp án" (không đứng đầu dòng, không có A-D theo sau).
CHOSEN_RE = re.compile(r'^(?:(?:->|=>|→|⇒)\s*)?Chọn\s*(?:đáp án\s*)?\(?([A-D])\)?(?![\w/])', re.M)
BLANK_RE = re.compile(r'([_-])\1+\s*(1[34]\d)\s*\1{2,}|\((1[34]\d)\)\s*_{2,}')


@dataclass
class P6Question(RcQuestion):
    excerpt: list = field(default_factory=list)   # đoạn trích tiếng Anh ở ô trái (trước "131.")
    rest: list = field(default_factory=list)      # chữ sau lựa chọn ở ô trái (BTVN 13: bản dịch)
    grid: str | None = None                       # đáp án theo bảng đầu đề


@dataclass
class Passage:
    """Một đoạn văn Part 6 = 1 nhóm câu (question_groups)."""
    test: int                       # đề thứ mấy trong file (L7, BTVN 13 có 2 đề)
    first: int                      # câu đầu: 131, 135, 139, 143
    refer: str = ''                 # 'Questions 131-134 refer to the following e-mail.'
    body: str | None = None         # đoạn văn có chỗ trống '___131___'
    translation: str | None = None  # bản dịch hoàn chỉnh
    notes: list = field(default_factory=list)       # 'Dạng văn bản: ...', 'Mục đích: ...'
    questions: list = field(default_factory=list)   # [RcQuestion]
    completed: str = ''             # bài đọc đã điền đáp án (VIẾT HOA) - chỉ để đối chiếu
    problems: list = field(default_factory=list)    # lý do không đạt kiểm tra -> không nhập

    @property
    def ok(self) -> bool:
        return not self.problems


def parse_part6(pdf: Path) -> tuple[list[Passage], list[str]]:
    warnings: list[str] = []
    lines = clean_lines(pdftotext(pdf))
    tests = split_tests(lines)
    if not tests:
        return [], [f'{pdf.name}: không thấy bảng đáp án Part 6']

    passages: list[Passage] = []
    tables = iter(completed_tables(layout_lines(pdf)))    # dùng chung cho mọi đề, theo thứ tự trong file
    for t, (start, end, grid) in enumerate(tests, 1):
        part = lines[start:end]
        found = parse_test(part, t, grid, warnings, tables)
        got = sum(len(p.questions) for p in found)
        if got != len(grid):
            warnings.append(f'{pdf.name}: đề {t} có {len(grid)} câu trong bảng đáp án, tách được {got}')
        passages += found
    return passages, [f'{pdf.name}: {w}' if not w.startswith(pdf.name) else w for w in warnings]


# ---------------------------------------------------------------- chia file

def clean_lines(text: str) -> list[str]:
    lines = (ln.strip() for ln in text.splitlines())
    return [ln for ln in lines if ln and not FOOTER_RE.match(ln)]


def split_tests(lines: list[str]) -> list[tuple[int, int, dict]]:
    """Mỗi bảng đáp án (1-2 dòng '131. B 132. A ...' liền nhau) mở đầu một đề."""
    starts: list[tuple[int, dict]] = []
    prev_grid = -2
    for i, ln in enumerate(lines):
        if GRID_LINE_RE.fullmatch(ln):
            pairs = dict(GRID_RE.findall(ln))
            if i == prev_grid + 1 and starts:
                starts[-1][1].update(pairs)          # dòng thứ 2 của cùng bảng
            else:
                starts.append((i, pairs))
            prev_grid = i
    return [(s, starts[k + 1][0] if k + 1 < len(starts) else len(lines), grid)
            for k, (s, grid) in enumerate(starts)]


def parse_test(lines: list[str], test: int, grid: dict, warnings: list[str],
               tables=iter(())) -> list[Passage]:
    passages: dict[int, Passage] = {}

    def passage_of(n: int) -> Passage:
        first = 131 + (n - 131) // 4 * 4             # Part 6 luôn là 4 đoạn x 4 câu
        return passages.setdefault(first, Passage(test=test, first=first))

    headers = [i for i, ln in enumerate(lines) if HEADER_RE.match(ln)]
    completes = [i for i, ln in enumerate(lines) if COMPLETE_RE.match(ln)]
    refers = [i for i, ln in enumerate(lines) if REFER_RE.match(ln)]
    prev_end, prev_label = 0, None
    for k, h in enumerate(headers):
        nums = [i for i in range(prev_end, h) if NUM_RE.match(lines[i])]
        if nums:
            label = NUM_RE.match(lines[nums[-1]]).group(1)
            same = [i for i in nums if lines[i] == lines[nums[-1]]]
        elif prev_label:                             # quên ghi "135." -> lấy số câu trước + 1
            label, same = str(int(prev_label) + 1), [excerpt_start(lines, prev_end)]
            warnings.append(f'đề {test}: câu {label} không ghi số, suy ra từ câu trước')
        else:
            warnings.append(f'đề {test}: lời giải ở dòng {h} không có số câu phía trên')
            continue
        prev_label = label
        # Mốc kết thúc vùng của câu này: lời giải câu sau / bài hoàn chỉnh / câu dẫn đoạn sau.
        nxt = headers[k + 1] if k + 1 < len(headers) else len(lines)
        stop = min([i for i in completes + refers if h < i < nxt] + [nxt])
        next_num = next((i for i in range(h, stop) if NUM_RE.match(lines[i])), stop)

        q = P6Question(label=label, grid=grid.get(label))
        # "131." ô trái: dòng áp chót nếu ô phải cũng ghi số (kiểu mới, L7), không thì dòng cuối (BTVN 13)
        left = same[-2] if len(same) >= 2 else same[-1]
        if nums:
            q.excerpt = [ln for ln in lines[excerpt_start(lines, left):left] if ln]
        else:                                        # không có "135.": đoạn trích chạy tới dòng tiếng Việt
            stop = next((i for i in range(left, h) if VI_CHARS.search(lines[i])
                         or OPTION_RE.match(lines[i])), h)
            q.excerpt = [ln for ln in lines[left:stop] if ln]
        q.vocab = take_vocab(lines, left, h)
        q.options, q.analysis, q.rest = collect_options(lines[left:h])
        if not q.options and len(q.analysis) == 4:   # PDF quên in lựa chọn ô trái
            q.options = {k: option_from_analysis(v) for k, v in q.analysis.items()}
            warnings.append(f'đề {test} câu {label}: thiếu lựa chọn, lấy từ phần phân tích')
        expl, prev_end, more_vocab = explanation(lines, h, next_num)
        q.vocab += more_vocab
        q.explanation = unwrap(expl) or None
        chosen = CHOSEN_RE.findall(q.explanation or '')
        q.chosen = chosen[-1] if chosen else None
        passage_of(int(label)).questions.append(q)

    for i in refers:                                 # câu dẫn + đoạn văn có chỗ trống (trang 1)
        m = REFER_RE.match(lines[i])
        p = passage_of(int(m.group(1)))
        p.refer = p.refer or lines[i]
        body = []
        for ln in lines[i + 1:]:
            if NUM_RE.match(ln) or NOTE_RE.match(ln) or NOISE_RE.match(ln) or REFER_RE.match(ln):
                break
            body.append(ln)
        if body and not p.body:
            p.body = normalize_blanks(reflow(body))
        for ln in lines[i + 1:i + 40]:
            if NOTE_RE.match(ln) and ln not in p.notes:
                p.notes.append(ln)
            elif p.notes and is_note_tail(p.notes[-1], ln):   # ghi chú dài bị ngắt dòng
                p.notes[-1] += ' ' + ln
            elif p.notes and not NOTE_RE.match(ln):
                break

    for i in completes:                              # bài đọc + bản dịch hoàn chỉnh
        table = next(tables, None)                   # lấy TRƯỚC mọi `continue` để không lệch thứ tự
        # Bản đọc theo toạ độ (nếu có) đúng hơn: toàn văn in xen kẽ 2 ô khi bảng sang trang,
        # nên đuôi bài tiếng Anh rơi vào bản dịch, và đầu bản dịch có khi in trước cả bài.
        if table:
            m = re.search(r'\((1[34]\d)\)', table[0])
            if m:
                p = passage_of(int(m.group(1)))
                p.completed, p.translation = table[0], table[1] or None
                continue
        end = next((j for j in range(i + 1, len(lines)) if FULL_VI_RE.match(lines[j])), None)
        if end is None:
            continue
        completed = ' '.join(lines[i + 1:end])
        m = re.search(r'\((1[34]\d)\)', completed)
        if not m:
            continue
        p = passage_of(int(m.group(1)))
        stop = next((j for j in range(end + 1, len(lines)) if is_table_end(lines[j])), len(lines))
        p.completed, p.translation = completed, reflow(lines[end + 1:stop]) or None

    out = [passages[k] for k in sorted(passages)]
    for p in out:
        finish_passage(p, warnings)
    return out


# ---------------------------------------------------------------- từng câu

def is_analysis(line: str) -> bool:
    """Dòng phân tích ở ô phải: '(A) secure (adj/v): an toàn' hoặc
    '(B) Installing lights ... garden:' (nghĩa tiếng Việt ở dòng sau).
    Lựa chọn ở ô trái chỉ có tiếng Anh, không có dấu ':' giải nghĩa."""
    return bool(VI_CHARS.search(line) or re.search(r'\):|:\s*$', line))


def collect_options(lines: list[str]) -> tuple[dict, dict, list[str]]:
    """Tách lựa chọn (ô trái) và phân tích (ô phải) trong vùng của 1 câu.

    Không dựa vào vị trí, vì khi hàng bảng bị ngắt trang thì chữ hai ô xen nhau:
      [trái: 133. (A) efficient] [phải: bản dịch...] [sang trang] [trái: (B) (C) (D)] [phải: ...]
    Mỗi dòng '(X) ...' được xếp loại theo nội dung (is_analysis); dòng thường thì
    nối vào mục đang mở: lựa chọn chỉ nhận dòng tiếng Anh, phân tích nhận mọi dòng.
    Trả về (lựa chọn, phân tích, các dòng tiếng Việt không thuộc mục nào - bản dịch đoạn trích).
    """
    options: dict[str, str] = {}
    analysis: dict[str, str] = {}
    other: list[str] = []
    current = None                                   # (dict đang ghi, nhãn)
    for ln in drop_noise(lines):
        m = OPTION_RE.match(ln)
        if m:
            label = m.group(1)
            # Ô trái đứng trước ô phải, nên nhãn đã có ở lựa chọn mà gặp lại là phân tích.
            target = analysis if is_analysis(ln) or label in options else options
            if label in target:                      # nhãn lặp lần 3 -> chữ thường, vd 'A.M.'
                current = None
                continue
            target[label] = m.group(2).strip()
            current = (target, label)
        elif SEPARATOR_RE.match(ln) or NUM_RE.match(ln) or VOCAB_RE.match(ln):
            current = None
        elif current and (current[0] is analysis or not VI_CHARS.search(ln)):
            current[0][current[1]] += ' ' + ln
        else:
            current = None
            other.append(ln)
    return options, analysis, other


def take_vocab(lines: list[str], start: int, stop: int) -> list[str]:
    """Nhặt khối 'TỪ VỰNG BỔ SUNG' trong lines[start:stop] và XOÁ nó khỏi lines
    (thay bằng chuỗi rỗng, giữ nguyên chỉ số), để phần còn lại không lẫn từ vựng."""
    items: list[str] = []
    for i in range(start, stop):
        if VOCAB_RE.match(lines[i]):
            items += pop_vocab_run(lines, i)
    return items


def pop_vocab_run(lines: list[str], i: int) -> list[str]:
    """Đọc các mục '1) ...' sau tiêu đề ở dòng i. Dòng tiếp theo của một mục chỉ
    được nhận khi mục đó rõ ràng chưa hết: còn ngoặc '(' chưa đóng ('(rely' / 'on, turn to)')
    hoặc kết thúc bằng ':' ',' '/' ('(idiom):' / 'không có gì bất ngờ')."""
    lines[i] = ''
    items: list[str] = []
    j = i + 1
    while j < len(lines):
        ln = lines[j]
        m = ITEM_RE.match(ln)
        if m and not NUM_RE.match(ln):
            items.append(m.group(1))
        elif items and (items[-1].count('(') > items[-1].count(')') or items[-1].endswith((':', ',', '/'))):
            items[-1] += ' ' + ln
        elif not ln:
            pass
        else:
            break
        lines[j] = ''
        j += 1
    return items


def explanation(lines: list[str], h: int, stop: int) -> tuple[list[str], int, list[str]]:
    """Lời giải từ sau dòng tiêu đề tới dòng "Chọn X" cuối cùng trước `stop`.
    Không có dòng "Chọn" thì cắt bỏ đoạn trích tiếng Anh của câu sau ở cuối.
    Trả về (các dòng lời giải, chỉ số dòng kết thúc, từ vựng chen vào do ngắt trang)."""
    vocab = take_vocab(lines, h + 1, stop)           # từ vựng ô trái chen vào do ngắt trang
    chosen = [i for i in range(h + 1, stop) if CHOSEN_RE.match(lines[i])]
    end = chosen[-1] + 1 if chosen else excerpt_start(lines, stop)
    body = [ln for ln in lines[h + 1:end] if ln and not NOISE_RE.match(ln)]
    return body, end, vocab


def excerpt_start(lines: list[str], end: int) -> int:
    """Đoạn trích tiếng Anh ngay trước dòng `end`: lùi lên tới khi gặp dòng có
    chữ tiếng Việt (thuộc lời giải câu trước) hoặc dòng "Chọn"."""
    i = end
    while i > 0 and lines[i - 1] and not VI_CHARS.search(lines[i - 1]) \
            and not CHOSEN_RE.match(lines[i - 1]) and not NOTE_RE.match(lines[i - 1]):
        i -= 1
    while i < end and (not lines[i] or NOISE_RE.match(lines[i])):
        i += 1
    return i


def option_from_analysis(text: str) -> str:
    """'capable (Adj): có khả năng' -> 'capable'; 'Staff ... newspaper: Các ...' -> 'Staff ... newspaper'."""
    return re.split(r'\s*\((?:[A-Za-z/-]+\s*)+\)\s*:|:\s', text, maxsplit=1)[0].strip()


def drop_noise(lines: list[str]) -> list[str]:
    return [ln for ln in lines if ln and not NOISE_RE.match(ln)]


# ---------------------------------------------------------------- cả đoạn văn

def finish_passage(p: Passage, warnings: list[str]) -> None:
    """Chốt đáp án từng câu và dựng lại đoạn văn nếu file không in sẵn (BTVN 13)."""
    # BTVN 13 không có "BÀI ĐỌC HOÀN CHỈNH": đoạn trích các câu sau đã điền
    # (VIẾT HOA) đáp án các câu trước, dùng thay để đối chiếu.
    filled = p.completed or ' '.join(' '.join(q.excerpt) for q in p.questions)
    for q in p.questions:
        q.correct, problem = decide_answer({          # thứ tự = độ tin cậy giảm dần
            'lời giải': q.chosen,
            'bài hoàn chỉnh': uppercase_in(filled, q),
            'bảng đáp án': q.grid,
        })
        if problem:
            warnings.append(f'đề {p.test} câu {q.label}: {problem}')
        if sorted(q.options) != ['A', 'B', 'C', 'D']:
            warnings.append(f'đề {p.test} câu {q.label}: có lựa chọn {sorted(q.options)}')
        if len(q.analysis) != 4:
            warnings.append(f'đề {p.test} câu {q.label}: phân tích cho {sorted(q.analysis)}')
    last = p.questions[-1] if p.questions else None
    if not p.body and last is not None and last.excerpt:
        p.body = rebuild_body(reflow(last.excerpt), p)
    if not p.translation and last is not None and last.rest:
        p.translation = reflow(last.rest) or None      # BTVN 13: bản dịch ở ô phải câu cuối
    english = english_lines(p.translation or '')
    if len(english) >= 3:                              # lẫn bài tiếng Anh: bỏ bản dịch, giữ câu hỏi
        warnings.append(f'đề {p.test} đoạn {p.first}: bản dịch lẫn {len(english)} dòng tiếng Anh, bỏ bản dịch')
        p.translation = None
    # Kiểm tra trước khi cho nhập: thà thiếu một đoạn còn hơn đưa đoạn sai cho học viên.
    blanks = set(BLANK_TOKEN_RE.findall(p.body or ''))
    labels = {q.label for q in p.questions}
    if len(p.questions) != 4:
        p.problems.append(f'có {len(p.questions)}/4 câu')
    if blanks != labels:
        p.problems.append(f'chỗ trống {sorted(blanks)} không khớp câu {sorted(labels)}')
    if any(len(q.options) != 4 or not q.correct for q in p.questions):
        p.problems.append('có câu thiếu lựa chọn hoặc đáp án')
    if p.problems:
        warnings.append(f'đề {p.test} đoạn {p.first}: BỎ QUA, ' + '; '.join(p.problems))


BLANK_TOKEN_RE = re.compile(r'___(1[34]\d)___')


def uppercase_in(text: str, q: RcQuestion) -> str | None:
    """Trong bài đã điền đáp án, đáp án đúng được VIẾT HOA ngay sau '(131)'
    (hoặc không có số, như đoạn trích của BTVN 13). Trả về lựa chọn duy nhất khớp."""
    if not text:
        return None
    flat = ' '.join(text.split())
    numbered = f'({q.label})' in flat                # có đánh số thì chỉ xét ngay sau '(131)'
    hits = []
    for label, opt in q.options.items():
        up = re.escape(' '.join(opt.upper().split()).rstrip('.'))
        pattern = rf'\({q.label}\)\s*{up}(?![A-Z])' if numbered else rf'(?<![A-Z]){up}(?![A-Z])'
        if len(opt) > 1 and re.search(pattern, flat):
            hits.append(label)
    return hits[0] if len(hits) == 1 else None


def rebuild_body(text: str, p: Passage) -> str:
    """BTVN 13 không in đoạn văn gốc: lấy đoạn trích của câu cuối (đã điền
    đáp án các câu trước bằng chữ VIẾT HOA) rồi đổi các đáp án đó lại thành chỗ trống."""
    body = normalize_blanks(text)
    for q in p.questions:
        if f'___{q.label}___' in body or not q.correct:
            continue
        up = ' '.join(q.options.get(q.correct, '').upper().split())
        if up:
            body = re.sub(rf'(?<![A-Z]){re.escape(up)}(?![A-Z])', f'___{q.label}___', body, count=1)
    return body


def normalize_blanks(text: str) -> str:
    """'__131__', '--139--', '(131) ______', '(132)_____' -> '___131___'."""
    return BLANK_RE.sub(lambda m: f'___{m.group(2) or m.group(3)}___', text)


def english_lines(text: str) -> list[str]:
    """Các dòng/câu từ 5 chữ trở lên mà không có dấu tiếng Việt: dấu hiệu bản dịch lẫn bài gốc."""
    parts = re.split(r'(?<=[.!?])\s+|\n', text)
    return [t for t in parts if len(t.split()) >= 5 and not VI_ANY_RE.search(t)]


def is_table_end(text: str) -> bool:
    """Dòng kết thúc bảng 'bài đọc / bản dịch hoàn chỉnh': sang phần khác của tài liệu."""
    return bool(VOCAB_RE.match(text) or REFER_RE.match(text) or HEADER_RE.match(text)
                or NUM_RE.match(text) or COMPLETE_RE.match(text))


def completed_tables(layout: list[LayoutLine]) -> list[tuple[str, str] | None]:
    """Mỗi bảng  BÀI ĐỌC HOÀN CHỈNH | BẢN DỊCH HOÀN CHỈNH  (2 ô cạnh nhau), đọc theo toạ độ:
    (bài tiếng Anh, bản dịch). None nếu tiêu đề không nằm cạnh nhau (kiểu BTVN 13),
    để vị trí trong danh sách vẫn khớp với thứ tự tiêu đề trong toàn văn."""
    lines = sorted(drop_footers(layout), key=lambda ln: (ln.page, ln.y, ln.x))
    out: list[tuple[str, str] | None] = []
    for k, head in enumerate(lines):
        if not COMPLETE_RE.match(head.text):
            continue
        vi_head = next((ln for ln in lines[k + 1:k + 4] if FULL_VI_RE.match(ln.text)
                        and ln.page == head.page and abs(ln.y - head.y) < 3), None)
        if vi_head is None:
            out.append(None)
            continue
        split = vi_head.x - 15                          # mép ô phải
        stop = next((j for j in range(k + 1, len(lines))
                     if lines[j] is not vi_head and is_table_end(lines[j].text)), len(lines))
        region = [ln for ln in lines[k + 1:stop] if ln is not vi_head]
        english = sorted((ln for ln in region if ln.x < split), key=lambda ln: (ln.page, ln.y))
        vietnamese = sorted((ln for ln in region if ln.x >= split), key=lambda ln: (ln.page, ln.y))
        out.append((' '.join(ln.text for ln in english), paragraphs(vietnamese)))
    return out


def is_note_tail(note: str, ln: str) -> bool:
    """Dòng `ln` là phần bị ngắt của ghi chú `note`?
        '... trong thời gian' + 'giới hạn.'     (bắt đầu chữ thường)
        '... tại Nhà hát'     + 'Lost Ocean.'   (ghi chú chưa hết câu, dòng ngắn khép câu)"""
    if ln[:1].islower():
        return True
    return not re.search(r'[.!?)]$', note) and ln.endswith('.') and len(ln.split()) <= 6


def reflow(lines: list[str]) -> str:
    """Nối các dòng bị ngắt thành đoạn: xuống đoạn sau dòng ngắn hẳn
    (dưới 70% dòng dài nhất) - thường là dòng cuối đoạn hoặc tiêu đề."""
    lines = [ln for ln in lines if ln]
    if not lines:
        return ''
    width = max(len(ln) for ln in lines)
    paras: list[str] = []
    current: list[str] = []
    for ln in lines:
        current.append(ln)
        if len(ln) < 0.7 * width:
            paras.append(' '.join(current))
            current = []
    if current:
        paras.append(' '.join(current))
    return '\n'.join(paras)
