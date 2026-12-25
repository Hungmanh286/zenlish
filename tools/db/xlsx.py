"""Đọc file .xlsx chỉ bằng thư viện chuẩn của Python (không cần openpyxl).

File .xlsx thực chất là 1 file zip chứa các file XML:
  xl/workbook.xml             danh sách sheet (tên, ẩn/hiện, mã liên kết r:id)
  xl/_rels/workbook.xml.rels  r:id -> đường dẫn file XML của sheet
  xl/sharedStrings.xml        mọi chuỗi chữ; ô chữ chỉ lưu số thứ tự vào đây
  xl/worksheets/sheetN.xml    các ô: <c r="B3" t="s"><v>12</v></c>
  xl/worksheets/_rels/...     link (hyperlink) gắn với ô
"""
import posixpath
import re
import zipfile
import xml.etree.ElementTree as ET

NS = {
    'm': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
    'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'rel': 'http://schemas.openxmlformats.org/package/2006/relationships',
}
R_ID = f'{{{NS["r"]}}}id'


class Sheet:
    def __init__(self, name: str, hidden: bool, cells: dict, links: dict):
        self.name = name
        self.hidden = hidden
        self.cells = cells      # {(hàng, cột): chuỗi}, đánh số từ 1 như Excel
        self.links = links      # {(hàng, cột): url}

    def get(self, row: int, col: int) -> str:
        return self.cells.get((row, col), '')

    @property
    def max_row(self) -> int:
        return max((r for r, _ in self.cells), default=0)

    @property
    def max_col(self) -> int:
        return max((c for _, c in self.cells), default=0)


def read_workbook(path) -> list[Sheet]:
    with zipfile.ZipFile(path) as z:
        strings = _shared_strings(z)
        rels = _rels(z, 'xl/_rels/workbook.xml.rels')
        wb = ET.fromstring(z.read('xl/workbook.xml'))
        sheets = []
        for el in wb.find('m:sheets', NS):
            target = _resolve('xl', rels[el.get(R_ID)])
            sheets.append(_read_sheet(z, target, el.get('name'),
                                      el.get('state') in ('hidden', 'veryHidden'), strings))
        return sheets


def _read_sheet(z, target: str, name: str, hidden: bool, strings: list[str]) -> Sheet:
    root = ET.fromstring(z.read(target))
    cells = {}
    for c in root.iter(f'{{{NS["m"]}}}c'):
        value = _cell_value(c, strings)
        if value != '':
            cells[_ref(c.get('r'))] = value
    links = {}
    rels_path = posixpath.join(posixpath.dirname(target), '_rels', posixpath.basename(target) + '.rels')
    if rels_path in z.namelist():
        rels = _rels(z, rels_path)
        for h in root.iter(f'{{{NS["m"]}}}hyperlink'):
            if h.get(R_ID) in rels:
                links[_ref(h.get('ref').split(':')[0])] = rels[h.get(R_ID)]
    return Sheet(name, hidden, cells, links)


def _cell_value(c, strings: list[str]) -> str:
    kind = c.get('t')
    if kind == 'inlineStr':
        return ''.join(t.text or '' for t in c.iter(f'{{{NS["m"]}}}t')).strip()
    v = c.find('m:v', NS)
    if v is None or v.text is None or kind == 'e':   # 'e' = ô lỗi như #N/A
        return ''
    if kind == 's':                     # chuỗi nằm trong sharedStrings
        return strings[int(v.text)].strip()
    if re.fullmatch(r'-?\d+\.0', v.text):   # số nguyên lưu dạng 3.0
        return v.text[:-2]
    return v.text.strip()


def _shared_strings(z) -> list[str]:
    if 'xl/sharedStrings.xml' not in z.namelist():
        return []
    root = ET.fromstring(z.read('xl/sharedStrings.xml'))
    # Một chuỗi là <t> trực tiếp, hoặc chia nhiều đoạn định dạng <r><t>..</t></r>:
    # ghép lại. Không lấy <rPh><t> (chú âm phụ của chữ Nhật/Trung), vì nó không
    # phải nội dung ô.
    return [''.join(t.text or '' for t in si.findall('m:t', NS) + si.findall('m:r/m:t', NS))
            for si in root.findall('m:si', NS)]


def _rels(z, path: str) -> dict[str, str]:
    root = ET.fromstring(z.read(path))
    return {r.get('Id'): r.get('Target') for r in root.findall('rel:Relationship', NS)}


def _resolve(base: str, target: str) -> str:
    return target.lstrip('/') if target.startswith('/') else posixpath.normpath(posixpath.join(base, target))


def _ref(ref: str) -> tuple[int, int]:
    """'B3' -> (3, 2)"""
    letters, digits = re.fullmatch(r'([A-Z]+)(\d+)', ref).groups()
    col = 0
    for ch in letters:
        col = col * 26 + ord(ch) - 64
    return int(digits), col
