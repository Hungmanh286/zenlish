"""Nhập từ vựng RC từ Google Sheet "2026_Su_Danh sách từ vựng" (tải về dạng .xlsx).

Sheet có nhiều tab; chỉ dùng 2 tab đang HIỆN cho học viên:
  "Danh sách BTVN "     -> danh sách 'BTVN N'   (Quizlet N = BTVN N)
  "Danh sách trên lớp"  -> danh sách 'Lesson N' (Quizlet N = Lesson N)
Mỗi tab có các cặp cột [Từ vựng | Phiên âm + Dịch nghĩa], hàng 1 là "Quizlet N".
Tab "Mục lục" chứa link Quizlet của từng danh sách.

Vì sao bỏ tab ẩn "Danh sách (Official)": đối chiếu với PDF đáp án BTVN thì
tab hiện khớp 85-100% số từ, tab Official chỉ khớp 0-20% (xem
docs/decisions/0001-database.md).
"""
import re

from dbutil import COURSE_ID, DATA_DIR, ROOT, upsert
from xlsx import read_workbook

SOURCE = 'drive-vocab-sheet'
XLSX_PATH = DATA_DIR / '2026_Su_Danh sách từ vựng.xlsx'
TABS = {  # tên tab -> (tiền tố id danh sách, tên hiển thị, danh sách trỏ tới bộ đề hay lesson)
    'Danh sách BTVN ': ('RC-BTVN', 'BTVN', 'set'),       # tên tab có dấu cách ở cuối
    'Danh sách trên lớp': ('RC-L', 'Lesson', 'lesson'),
}
INDEX_TAB = 'Mục lục'

TERM_RE = re.compile(r'^(.+?)\s*\(([^()]+)\)\s*$')          # 'compile (v)'
LEADING_POS_RE = re.compile(r'^\(([^()]+)\)\s*')              # '(phr) /.../ - ...'
# Phiên âm kết thúc ở dấu '/' đầu tiên có khoảng trắng (hoặc hết chuỗi) phía sau:
#   '/kəmˈpaɪl/ - biên soạn'                    -> '/kəmˈpaɪl/'  (có gạch)
#   '/əˈʃʊr/ đảm bảo'                           -> '/əˈʃʊr/'     (thiếu gạch)
#   '/set ˌsʌmθɪŋ/ˌsʌmbədi əˈpɑːrt/ - làm nổi'  -> giữ cả 2 cách đọc
#   '/ə rɪəl ˈæs.et/ người/vật có ích'          -> không nuốt '/' trong phần nghĩa
IPA_RE = re.compile(r'^(/.*?/)(?=\s|$)\s*[-–]?\s*(.*)$')


def parse_term(cell: str) -> tuple[str, str | None]:
    """'compile (v)' -> ('compile', 'v');  'take effect' -> ('take effect', None)"""
    m = TERM_RE.match(cell)
    if not m:
        return cell.strip(), None
    return m.group(1).strip(), normalize_pos(m.group(2))


def normalize_pos(pos: str) -> str:
    """'n.' -> 'n', 'n / v' -> 'n/v', 'v,n' -> 'v/n'"""
    pos = re.sub(r'\s*[/,]\s*', '/', pos.strip())
    return pos.rstrip('.')


def parse_meaning(cell: str) -> tuple[str | None, str, str | None]:
    """Ô 'Phiên âm + Dịch nghĩa' -> (ipa, nghĩa, loại từ nếu ghi ở đầu ô)."""
    pos = None
    m = LEADING_POS_RE.match(cell)
    if m:
        pos, cell = normalize_pos(m.group(1)), cell[m.end():]
    m = IPA_RE.match(cell)
    if not m:
        return None, cell.strip(), pos
    return m.group(1).strip(), m.group(2).strip(), pos


def run(con) -> list[str]:
    if not XLSX_PATH.exists():
        return [f'Bỏ qua từ vựng: chưa có {XLSX_PATH.relative_to(ROOT)}']
    warnings: list[str] = []
    sheets = {s.name: s for s in read_workbook(XLSX_PATH)}
    links = quizlet_links(sheets[INDEX_TAB]) if INDEX_TAB in sheets else {}
    if not links:
        warnings.append(f'Từ vựng: không đọc được link Quizlet từ tab "{INDEX_TAB}"')

    seen: set[str] = set()
    unlinked = 0
    for tab, (prefix, label, target) in TABS.items():
        if tab not in sheets:
            warnings.append(f'Từ vựng: không thấy tab {tab!r} (sheet đổi tên tab?)')
            continue
        s = sheets[tab]
        for col in range(2, s.max_col + 1, 2):
            header = s.get(1, col)
            rows = [(s.get(r, col), s.get(r, col + 1))
                    for r in range(3, s.max_row + 1) if s.get(r, col) or s.get(r, col + 1)]
            if not rows:                   # cột trống (vd 'Quizlet 32 (RC 16)')
                continue
            m = re.match(r'Quizlet (\d+)\s*(\(.*\))?', header)
            if not m:
                warnings.append(f'{tab.strip()}: cột {col} có {len(rows)} từ nhưng tiêu đề '
                                f'{header!r} không có dạng "Quizlet N", bỏ qua')
                continue
            n, note = int(m.group(1)), m.group(2)
            list_id = f'{prefix}{n}'
            if list_id in seen:
                warnings.append(f'{tab.strip()}: "Quizlet {n}" xuất hiện 2 lần, bỏ cột {col}')
                continue
            seen.add(list_id)
            # Trỏ tới bộ đề/lesson RC cùng số, nếu đã có trong DB (RC nhập ở GĐ2).
            # Tra theo (skill, số) chứ không ghép chuỗi id, để không phụ thuộc cách đặt id.
            set_id = find_rc_set(con, n) if target == 'set' else None
            lesson_id = find_rc_lesson(con, n) if target == 'lesson' else None
            unlinked += (set_id or lesson_id) is None
            upsert(con, 'vocab_lists', {
                'id': list_id, 'course_id': COURSE_ID,
                'name': f'{label} {n}' + (f' {note}' if note else ''),
                'quizlet_url': links.get((label, n)),
                'lesson_id': lesson_id, 'set_id': set_id, 'source': SOURCE,
            })
            import_entries(con, list_id, rows, warnings)

    if unlinked:
        warnings.append(f'{unlinked} danh sách từ vựng chưa nối được bộ đề/lesson RC (chưa nhập RC?)')
    # Danh sách có trong DB nhưng không còn trong sheet: không tự xoá, chỉ báo.
    stale = [i for (i,) in con.execute('SELECT id FROM vocab_lists WHERE source = ?', (SOURCE,))
             if i not in seen]
    if stale:
        warnings.append(f'{len(stale)} danh sách từ vựng không còn trong sheet: {stale[:5]}')
    return warnings


def import_entries(con, list_id: str, rows: list[tuple[str, str]], warnings: list[str]) -> None:
    kept: list[str] = []
    for term_cell, meaning_cell in rows:
        if not term_cell or not meaning_cell:
            warnings.append(f'{list_id}: dòng thiếu {"từ" if not term_cell else "nghĩa"}: '
                            f'{(term_cell or meaning_cell)[:50]!r}')
            if not term_cell:
                continue
        term, pos = parse_term(term_cell)
        ipa, meaning, pos_in_meaning = parse_meaning(meaning_cell)
        if term in kept:
            warnings.append(f'{list_id}: từ "{term}" lặp lại, bỏ lần sau')
            continue
        if not ipa:
            warnings.append(f'{list_id}: "{term}" không tách được phiên âm: {meaning_cell[:50]!r}')
        kept.append(term)
        # Nhận diện bằng (list_id, term) => id giữ nguyên khi đổi thứ tự trong sheet.
        upsert(con, 'vocab_entries', {
            'list_id': list_id, 'position': len(kept), 'term': term,
            'pos': pos or pos_in_meaning, 'ipa': ipa, 'meaning_vi': meaning,
        }, key=('list_id', 'term'))
    # Từ đã bị bỏ khỏi sheet (kể cả khi chỉ sửa chính tả: "từ mới" có id mới):
    # xoá, kéo theo tiến độ ôn của từ đó (ON DELETE CASCADE), và báo rõ.
    stale = f'list_id = ? AND term NOT IN ({", ".join("?" * len(kept))})'
    (reviews,) = con.execute(
        f'SELECT COUNT(*) FROM vocab_reviews WHERE entry_id IN '
        f'(SELECT id FROM vocab_entries WHERE {stale})', (list_id, *kept)).fetchone()
    removed = con.execute(f'DELETE FROM vocab_entries WHERE {stale} RETURNING term',
                          (list_id, *kept)).fetchall()
    if removed:
        warnings.append(f'{list_id}: xoá {len(removed)} từ không còn trong sheet '
                        f'(kèm {reviews} lượt ôn của học viên): {[t for (t,) in removed][:5]}')


def find_rc_set(con, number: int) -> str | None:
    """Bộ đề RC của buổi BTVN số `number` (bài tập hoặc Demo Test)."""
    row = con.execute(
        "SELECT id FROM question_sets WHERE skill = 'RC' AND number = ? "
        "AND kind IN ('homework', 'demo_test')", (number,)).fetchone()
    return row[0] if row else None


def find_rc_lesson(con, number: int) -> str | None:
    row = con.execute("SELECT id FROM lessons WHERE skill = 'RC' AND number = ?",
                      (number,)).fetchone()
    return row[0] if row else None


def quizlet_links(index) -> dict[tuple[str, int], str]:
    """Tab 'Mục lục': cột C = số BTVN, link ở cột E; cột H = số Lesson, link ở cột J."""
    out = {}
    for r in range(1, index.max_row + 1):
        for label, num_col, link_col in (('BTVN', 3, 5), ('Lesson', 8, 10)):
            num = index.get(r, num_col)
            if num.isdigit() and (r, link_col) in index.links:
                out[(label, int(num))] = index.links[(r, link_col)]
    return out
