"""Tách transcript, bản dịch và đáp án in đậm từ PDF "GIẢI CHI TIẾT" của Actual Test LC.

Mỗi PDF là lời giải 1 đề ETS (Test 06/07/08), trang dọc 2 cột:
  cột TRÁI  (tiếng Anh): câu hỏi + A-D, rồi "32- 34" + transcript ("W - Br: ...")
  cột PHẢI  (tiếng Việt): câu hỏi dịch + A-D (lựa chọn đúng IN ĐẬM),
                          rồi "Lời dịch:" + bản dịch, rồi "Tóm tắt: ..."
  chân trang: "TOP 1 TRUNG TÂM ..." + số trang -> bỏ
Hai cột song song: nhóm thứ k ở cột trái ứng với "Lời dịch" thứ k ở cột phải.

Vì sao không dùng pdftotext như rc_pdf.py: chữ Việt trong PDF này bị cắt thành
nhiều mảnh (mỗi khi đổi font con, vd "NHI" + "Ề" + "U"); pdftotext chèn dấu cách
giữa các mảnh nên ra "NHI ỀU". Ở đây đọc từng mảnh kèm toạ độ bằng
`pdftohtml -xml`, rồi nối các mảnh cùng dòng lại NGUYÊN VĂN (dấu cách thật đã
nằm sẵn trong mảnh), nên chữ liền lại đúng như bản gốc.
"""
import re
import subprocess
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path

SAME_LINE = 4            # 2 mảnh lệch nhau <= 4 px theo chiều dọc thì coi là cùng dòng
FOOTER = 'TOP 1 TRUNG TÂM'   # đầu dòng chân trang (vị trí dòng này khác nhau giữa các file)

GROUP_RE = re.compile(r'^\s*(\d{2,3})\s*-\s*(\d{2,3})\s*$')          # '32- 34'
QUESTION_RE = re.compile(r'^\s*(\d{1,3})\s*\.')                       # '35. Where ...'
OPTION_RE = re.compile(r'^\s*\(\s*([A-D])\s*\)')                      # '(C) ...'
# Nhãn người nói: 'W - Br:', 'M- Cn :', 'M2- Au:' (hội thoại 3 người có số 1/2).
# Có chỗ PDF quên dấu hai chấm ('M-Cn Tuyệt.') nên dấu ':' không bắt buộc.
SPEAKER_RE = re.compile(r'(?<!\S)([MW])\d?\s*-\s*(Am|Br|Cn|Au|Ca)\b\s*:?\s*')
TRANSLATION_RE = re.compile(r'^\s*Lời\s*dịch\s*:?\s*', re.I)
SUMMARY_RE = re.compile(r'^\s*Tóm\s*tắt', re.I)
# Dấu nháy cong -> thẳng, cho giống transcript của lcBook.json.
QUOTES = str.maketrans({'’': "'", '‘': "'", '“': '"', '”': '"'})


@dataclass
class Line:
    """Một dòng chữ trong 1 cột: các mảnh (chữ, có in đậm không) theo thứ tự trái -> phải."""
    runs: list[tuple[str, bool]]

    @property
    def text(self) -> str:
        return ''.join(t for t, _ in self.runs)

    def starts_bold(self) -> bool:
        """Mảnh có chữ đầu tiên của dòng có in đậm không (bỏ qua mảnh chỉ có dấu cách)."""
        return next((b for t, b in self.runs if t.strip()), False)


@dataclass
class AtGroup:
    """Một đoạn hội thoại/bài nói, vd câu 32-34."""
    q_from: int
    q_to: int
    turns: list[dict]                 # giống Turn[] trong src/data/lcTypes.ts
    translation: str | None = None    # mỗi lượt nói 1 dòng: 'W-Br: ...'


# ---------------------------------------------------------------- đọc PDF

def read_columns(pdf: Path) -> tuple[list[Line], list[Line]]:
    """Đọc cả file, trả về (các dòng cột trái, các dòng cột phải), nối liền qua các trang."""
    # -wbt 100: chỉ coi là dấu cách khi khoảng trống > 100% cỡ chữ, tức là
    # không tự "đoán" dấu cách nữa; dấu cách thật là 1 ký tự có sẵn trong PDF.
    xml = subprocess.run(['pdftohtml', '-xml', '-i', '-q', '-stdout', '-wbt', '100', str(pdf)],
                         capture_output=True, check=True).stdout
    left: list[Line] = []
    right: list[Line] = []
    for page in ET.fromstring(xml).iter('page'):
        width = float(page.get('width'))
        pieces = [(float(t.get('top')), float(t.get('left')), ''.join(t.itertext()),
                   t.find('.//b') is not None)          # mảnh này có in đậm không
                  for t in page.iter('text')]
        pieces = drop_footer(pieces)
        left += group_lines([p for p in pieces if p[1] < width / 2])
        right += group_lines([p for p in pieces if p[1] >= width / 2])
    return left, right


def drop_footer(pieces: list[tuple]) -> list[tuple]:
    """Bỏ mọi mảnh nằm cùng dòng với chữ chân trang (kể cả số trang ở góc phải)."""
    footer_tops = [top for top, _, text, _ in pieces if text.startswith(FOOTER)]
    return [p for p in pieces if all(abs(p[0] - top) > SAME_LINE for top in footer_tops)]


def group_lines(pieces: list[tuple]) -> list[Line]:
    """Xếp các mảnh (top, left, chữ, đậm) thành dòng: cùng độ cao thì cùng dòng."""
    lines: list[Line] = []
    line_top = None
    for top, _, text, bold in sorted(pieces, key=lambda p: (p[0], p[1])):
        if line_top is None or top - line_top > SAME_LINE:
            lines.append(Line([]))
            line_top = top
        lines[-1].runs.append((text, bold))
    return lines


# ---------------------------------------------------------------- đáp án in đậm

def bold_answers(lines: list[Line]) -> dict[int, set[str]]:
    """{số câu: các lựa chọn in đậm}. Đúng ra mỗi câu có đúng 1 lựa chọn in đậm."""
    found: dict[int, set[str]] = {}
    current = None
    for line in lines:
        q = QUESTION_RE.match(line.text)
        if q:
            current = int(q.group(1))
            continue
        opt = OPTION_RE.match(line.text)
        if opt and current is not None and line.starts_bold():
            found.setdefault(current, set()).add(opt.group(1))
    return found


# ---------------------------------------------------------------- transcript

def parse_groups(left: list[Line], right: list[Line]) -> tuple[list[AtGroup], list[str]]:
    """Tách các nhóm hội thoại (cột trái) và ghép bản dịch (cột phải) theo thứ tự."""
    warnings: list[str] = []
    groups = []
    for q_from, q_to, body in transcript_blocks(left):
        turns = split_turns(join_lines(body))
        if not turns:
            warnings.append(f'câu {q_from}-{q_to}: không tách được lượt nói nào')
        groups.append(AtGroup(q_from, q_to, turns))

    translations = translation_blocks(right)
    if len(translations) == len(groups):
        for g, body in zip(groups, translations):
            g.translation = format_translation(join_lines(body), g.turns)
    else:
        warnings.append(f'{len(groups)} nhóm transcript nhưng {len(translations)} '
                        f'đoạn "Lời dịch": không ghép bản dịch')
    return groups, warnings


def transcript_blocks(left: list[Line]) -> list[tuple[int, int, list[Line]]]:
    """Các khối (câu đầu, câu cuối, các dòng transcript) của cột trái.

    Khối bắt đầu ở dòng tiêu đề '32- 34' và kết thúc ở câu hỏi kế tiếp
    ('35. ...'), ở tiêu đề nhóm sau, hoặc hết file.
    """
    blocks = []
    current = None
    for line in left:
        head = GROUP_RE.match(line.text)
        q = QUESTION_RE.match(line.text)
        if head:
            current = (int(head.group(1)), int(head.group(2)), [])
            blocks.append(current)
        elif current and q and int(q.group(1)) == current[1] + 1:
            current = None
        elif current:
            current[2].append(line)
    return blocks


def translation_blocks(right: list[Line]) -> list[list[Line]]:
    """Các khối bản dịch: từ sau 'Lời dịch:' đến trước 'Tóm tắt:'."""
    blocks: list[list[Line]] = []
    inside = False
    for line in right:
        if TRANSLATION_RE.match(line.text):
            rest = TRANSLATION_RE.sub('', line.text, count=1)
            blocks.append([Line([(rest, False)])] if rest.strip() else [])
            inside = True
        elif SUMMARY_RE.match(line.text) or QUESTION_RE.match(line.text):
            inside = False
        elif inside:
            blocks[-1].append(line)
    return blocks


def join_lines(lines: list[Line]) -> list[tuple[str, bool]]:
    """Nối các dòng thành 1 chuỗi mảnh; giữa 2 dòng thêm dấu cách nếu chưa có."""
    runs: list[tuple[str, bool]] = []
    for line in lines:
        if runs and not runs[-1][0].endswith((' ', '\u00a0')) and not line.text.startswith(' '):
            runs.append((' ', runs[-1][1]))
        runs += line.runs
    return [(t.translate(QUOTES), b) for t, b in runs]


def split_turns(runs: list[tuple[str, bool]]) -> list[dict]:
    """Cắt chuỗi mảnh thành các lượt nói theo nhãn 'W - Br:', mỗi lượt giữ in đậm."""
    text, bold = flatten(runs)
    labels = list(SPEAKER_RE.finditer(text))
    turns = []
    for i, m in enumerate(labels):
        end = labels[i + 1].start() if i + 1 < len(labels) else len(text)
        turn_runs = to_runs(text[m.end():end], bold[m.end():end])
        if turn_runs:
            turns.append({'gender': m.group(1), 'accent': m.group(2), 'runs': turn_runs})
    return turns


def flatten(runs: list[tuple[str, bool]]) -> tuple[str, list[bool]]:
    """Chuỗi chữ liền + cờ in đậm cho TỪNG ký tự (để cắt lượt nói mà không mất in đậm).

    Dấu cách lấy cờ của chữ đứng trước, để ranh giới đậm/thường rơi đúng đầu chữ.
    """
    text = ''.join(t for t, _ in runs)
    bold: list[bool] = []
    for t, b in runs:
        for ch in t:
            bold.append(bold[-1] if ch.isspace() and bold else b)
    return text, bold


def to_runs(text: str, bold: list[bool]) -> list[dict]:
    """Gom các ký tự liền nhau cùng kiểu (đậm/thường) thành run {'t', 'b'}; gọn dấu cách."""
    runs: list[dict] = []
    for ch, b in zip(text, bold):
        if runs and runs[-1]['b'] == b:
            runs[-1]['t'] += ch
        else:
            runs.append({'t': ch, 'b': b})
    for r in runs:
        r['t'] = re.sub(r'\s+', ' ', r['t'])
    if runs:
        runs[0]['t'] = runs[0]['t'].lstrip()
        runs[-1]['t'] = runs[-1]['t'].rstrip()
    return [r for r in runs if r['t'].strip()]


def format_translation(runs: list[tuple[str, bool]], english: list[dict]) -> str | None:
    """Bản dịch dạng chữ thường: mỗi lượt nói 1 dòng 'W-Br: ...' (bỏ in đậm).

    Bài nói Part 4 đôi khi không ghi nhãn người nói ở bản dịch: khi đó, nếu
    bản tiếng Anh chỉ có 1 người nói thì mượn nhãn của người đó.
    """
    turns = split_turns(runs)
    if not turns:
        text = re.sub(r'\s+', ' ', ''.join(t for t, _ in runs)).strip()
        if not text:
            return None
        if len(english) != 1:
            return text
        turns = [{**english[0], 'runs': [{'t': text, 'b': False}]}]
    return '\n'.join(f'{t["gender"]}-{t["accent"]}: ' + ''.join(r['t'] for r in t['runs'])
                     for t in turns)
