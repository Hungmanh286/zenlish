"""Ghi phần lý thuyết của các lesson vào lesson_sections (GĐ5).

Reading (RC-L1 .. RC-L10): phần "I. LÝ THUYẾT" ở đầu PDF "Giải chi tiết" của lesson,
  tách bằng tools/db/rc_theory.py, mỗi tiêu đề cấp 1 ("1. ...", "A. ...", "BƯỚC 1") là 1 mục.
  Lesson 11-16 là luyện đề, PDF không có phần lý thuyết.
  Lesson nào tách không sạch (mất dòng, không thấy tiêu đề) thì bỏ, có cảnh báo.
Listening (mọi lesson LC): phần phương pháp trong src/data/lcGuide.ts (đọc như văn bản bằng
  tools/db/lc_guide.py, không chạy file TS). Lesson nhận nội dung theo Part của nó
  (lessons.parts_json):
    - "Giới thiệu Part N" (LC_PART_INTROS) cho từng Part của lesson;
    - các khối phương pháp (LC_METHODS) có "Part N" trong tiêu đề, nếu lesson có Part đó
      (vd "5 bước luyện tập Part 1 & Part 2" -> Lesson 1, 2);
    - khối không nhắc Part nào (5 bước học từ vựng - Automatic Listening) -> mọi lesson LC.

Mục lý thuyết thuộc hẳn về importer này: lesson nào tách được nội dung mới thì xoá hết
mục cũ của nó rồi ghi lại (lesson_sections không có bảng nào khác trỏ vào nên xoá được an
toàn). Lesson tách thất bại lần này (thiếu PDF, thiếu pdftotext, lcGuide.ts hỏng) thì giữ
nguyên mục cũ, chỉ cảnh báo.
"""
import json
import re

import lc_guide
import rc_theory
from dbutil import DATA_DIR, ROOT

READING = DATA_DIR / '4.2. Reading'
RC_THEORY_LESSONS = range(1, 11)
GUIDE_PATH = ROOT / 'src' / 'data' / 'lcGuide.ts'


def run(con) -> list[str]:
    warnings: list[str] = []
    sections: dict[str, list[tuple[str, str]]] = {}      # lesson id -> [(tiêu đề, Markdown)]
    lessons = {lid: json.loads(parts) for lid, parts in con.execute('SELECT id, parts_json FROM lessons')}

    if READING.exists():
        for k in RC_THEORY_LESSONS:
            lesson_id = f'RC-L{k}'
            if lesson_id not in lessons:
                warnings.append(f'{lesson_id}: chưa có trong DB, bỏ qua lý thuyết')
                continue
            sections[lesson_id] = rc_sections(k, warnings)
    else:
        warnings.append(f'Bỏ qua lý thuyết Reading: chưa có {READING.relative_to(ROOT)}')

    try:
        guide = lc_guide.load(GUIDE_PATH)
        lc = {lesson_id: lc_sections(guide, parts)
              for lesson_id, parts in sorted(lessons.items()) if lesson_id.startswith('LC-')}
        sections.update(lc)
    except (OSError, ValueError, KeyError, TypeError) as e:   # thiếu file / file đổi cấu trúc
        warnings.append(f'Bỏ qua lý thuyết Listening: không đọc được {GUIDE_PATH.name} ({e})')

    for lesson_id, items in sections.items():
        if not items:
            # Lần này không tách được (thiếu PDF, PDF hỏng...): giữ nguyên mục đã ghi lần
            # trước thay vì xoá mất (đã có cảnh báo ở trên).
            continue
        con.execute('DELETE FROM lesson_sections WHERE lesson_id = ?', (lesson_id,))
        for pos, (title, body) in enumerate(items, 1):
            con.execute('INSERT INTO lesson_sections (lesson_id, position, title, body_md) '
                        'VALUES (?, ?, ?, ?)', (lesson_id, pos, title, body))
    return warnings


# ---------------------------------------------------------------- Reading

def rc_sections(k: int, warnings: list[str]) -> list[tuple[str, str]]:
    pdfs = sorted((READING / f'Su.RC. Lesson {k}').glob('*Giải chi tiết*.pdf'))
    if len(pdfs) != 1:
        warnings.append(f'RC-L{k}: cần đúng 1 file "Giải chi tiết", thấy {len(pdfs)}; bỏ qua lý thuyết')
        return []
    items, w = rc_theory.extract(pdfs[0])
    warnings += [f'RC-L{k}: {x}' for x in w]
    return items


# ---------------------------------------------------------------- Listening

def lc_sections(guide: dict, parts: list[int]) -> list[tuple[str, str]]:
    out = []
    for intro in guide['LC_PART_INTROS']:
        if intro['part'] in parts:
            out.append((f'Giới thiệu Part {intro["part"]}: {intro["name"]}', part_intro_md(intro)))
    general = []
    for block in guide['LC_METHODS']:
        block_parts = {int(n) for n in re.findall(r'Part (\d)', block['title'])}
        title = block['title'] + (f' ({block["subtitle"]})' if block.get('subtitle') else '')
        if not block_parts:
            general.append((title, method_md(block)))
        elif block_parts & set(parts):
            out.append((title, method_md(block)))
    return out + general                            # phương pháp chung để cuối


def part_intro_md(intro: dict) -> str:
    lines = [f'**Số câu:** {intro["questionRange"]}', f'**Mục tiêu:** {intro["target"]}']
    lines += [f'**{row["label"]}:** {row["value"]}' for row in intro['rows']]
    return '\n'.join(lines)


def method_md(block: dict) -> str:
    lines = []
    for step in block['steps']:
        # 'Bước 1' + chi tiết ngắn -> 1 dòng; 'Bước 5: LUYỆN TẬP ...' -> tiêu đề riêng 1 dòng.
        if step.get('detail') and ':' not in step['title']:
            lines.append(f'**{step["title"]}:** {step["detail"]}')
        else:
            lines.append(f'**{step["title"]}**')
            if step.get('detail'):
                lines.append(step['detail'])
        lines += [f'- {b}' for b in step.get('bullets', [])]
    if block.get('secret'):
        lines.append(f'**Bí quyết:** {block["secret"]}')
    return '\n'.join(lines)
