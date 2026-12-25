"""Nhập Reading từ các PDF "Giải chi tiết" trong data-src.

Mỗi file thuộc về 1 bộ đề, đoán từ tên file:
  '... Lesson 11 ...' -> bộ 'RC-L11-EX' (phần luyện tập của Lesson 11), loại practice
  '... BTVN 26 ...'   -> bộ 'RC-BTVN26', loại homework
Một bộ có thể gồm nhiều file (vd 'PART 5. BTVN 26' và 'PART 6. BTVN 26').

Tách PDF: Part 5 ở tools/db/rc_pdf.py, Part 6 ở tools/db/rc_part6.py,
Part 7 ở tools/db/rc_part7.py. Đoạn văn nào không đạt kiểm tra thì không nhập (có cảnh báo).

Mọi bộ tách trả về các "mục" giống nhau, nên phần ghi DB dùng chung:
  Item(part, id_suffix, question, group_id)
  id câu = '<bộ đề>-<id_suffix>': 'RC-BTVN26-131'; file có 2 đề (L7, BTVN 13): 'RC-L7-EX-T2-131'.
"""
import json
import re
from pathlib import Path
from typing import NamedTuple

import rc_part6
import rc_part7
import rc_pdf
from dbutil import COURSE_ID, DATA_DIR, ROOT, upsert


class Item(NamedTuple):
    part: int
    id_suffix: str                  # phần sau mã bộ đề trong id câu
    question: rc_pdf.RcQuestion
    group_id: str | None            # Part 5 không có nhóm

SOURCE = 'drive-rc-pdf'
FOLDERS = ['4.2. Reading', '4.3. Bộ BTVN/4.3.2. Reading']

# Part của từng lesson Reading (theo đầu đề các PDF; xem docs/drive-inventory.md).
LESSON_PARTS = {1: [5], 2: [5], 3: [5], 4: [5], 5: [5], 6: [5], 7: [6], 8: [7], 9: [7],
                10: [7], 11: [5, 6], 12: [7], 13: [7], 14: [5, 6], 15: [7], 16: [7]}
LESSON_TITLE_RE = re.compile(r'^LESSON\s+(\d+)\s*[:.]\s*(.+)$', re.M)


def run(con) -> list[str]:
    if not DATA_DIR.exists():
        return [f'Bỏ qua Reading: chưa có {DATA_DIR.relative_to(ROOT)}']
    warnings: list[str] = []
    files = discover(warnings)                   # {set_id: [Path, ...]}
    texts = {p: rc_pdf.pdftotext(p) for paths in files.values() for p in paths}

    import_lessons(con, texts)

    skipped = []
    for set_id, paths in sorted(files.items()):
        items: list[Item] = []
        groups: dict[str, dict] = {}             # id nhóm -> dòng question_groups
        parts = {pdf: rc_pdf.detect_part(texts[pdf]) for pdf in paths}
        for pdf in sorted(paths, key=lambda f: parts[f] or 9):   # Part 5 trước, rồi 6, 7
            if parts[pdf] == 5:
                qs, w = rc_pdf.parse_part5(pdf)
                items += [Item(5, q.label, q, None) for q in qs]
            elif parts[pdf] == 6:
                passages, w = rc_part6.parse_part6(pdf)
                items += part6_items(set_id, passages, groups)
            elif parts[pdf] == 7:
                passages, w = rc_part7.parse_part7(pdf)
                items += part7_items(set_id, passages, groups)
            else:
                skipped.append(pdf.name)
                continue
            warnings += w
        if items:
            import_set(con, set_id, items, groups, warnings)
        elif con.execute('SELECT 1 FROM question_sets WHERE id = ?', (set_id,)).fetchone():
            con.execute('DELETE FROM set_questions WHERE set_id = ?', (set_id,))
            prune_set(con, set_id, set(), set(), warnings)   # mọi đoạn đều bị loại: xoá dữ liệu cũ
            warnings.append(f'{set_id}: không còn câu nào đạt kiểm tra, bộ đề trống')
    if skipped:
        warnings.append(f'Reading: không đoán được Part của {len(skipped)} file: {skipped}')
    return warnings


def part7_items(set_id: str, passages: list, groups: dict) -> list[Item]:
    """Mỗi đoạn Part 7 (đơn/đôi/ba) -> 1 nhóm. Đoạn đôi/ba hiện lưu chung 1 thân bài."""
    items = []
    for p in passages:
        if not p.ok:
            continue
        gid = f'{set_id}-G{p.first}'
        groups[gid] = {'id': gid, 'part': 7, 'translation_vi': p.translation,
                       'passages_json': json.dumps([{'title': p.refer, 'body': p.body}],
                                                   ensure_ascii=False)}
        items += [Item(7, q.label, q, gid) for q in p.questions]
    return items


def part6_items(set_id: str, passages: list, groups: dict) -> list[Item]:
    """Mỗi đoạn văn đạt kiểm tra -> 1 nhóm + 4 câu. Đoạn không đạt đã có cảnh báo, bỏ qua."""
    multi = any(p.test > 1 for p in passages)    # file có 2 đề cùng đánh số 131-146
    items = []
    for p in passages:
        if not p.ok:
            continue
        prefix = f'T{p.test}-' if multi else ''
        gid = f'{set_id}-{prefix}G{p.first}'
        passage = {'title': p.refer, 'body': p.body, 'notes': p.notes}
        if multi:
            passage['test'] = p.test
        groups[gid] = {'id': gid, 'part': 6, 'translation_vi': p.translation,
                       'passages_json': json.dumps([passage], ensure_ascii=False)}
        items += [Item(6, prefix + q.label, q, gid) for q in p.questions]
    return items


def discover(warnings: list[str]) -> dict[str, list[Path]]:
    files: dict[str, list[Path]] = {}
    for folder in FOLDERS:
        for pdf in sorted((DATA_DIR / folder).rglob('*Giải chi tiết*.pdf')):
            m = re.search(r'(Lesson|BTVN)\s*(\d+)', pdf.name)
            if not m:
                warnings.append(f'Reading: không đoán được bộ đề từ tên file {pdf.name}')
                continue
            set_id = f'RC-L{m.group(2)}-EX' if m.group(1) == 'Lesson' else f'RC-BTVN{m.group(2)}'
            files.setdefault(set_id, []).append(pdf)
    return files


def import_lessons(con, texts: dict[Path, str]) -> None:
    """16 lesson Reading. Tên lấy từ dòng 'LESSON 3: DANH TỪ, ĐẠI TỪ' đầu PDF (nếu có)."""
    titles = {}
    for text in texts.values():
        m = LESSON_TITLE_RE.search(text[:500])
        if m:
            titles[int(m.group(1))] = m.group(2).strip()
    for n, parts in LESSON_PARTS.items():
        default = 'Luyện đề Part ' + ' + '.join(map(str, parts))
        upsert(con, 'lessons', {
            'id': f'RC-L{n}', 'course_id': COURSE_ID, 'skill': 'RC', 'number': n,
            'title': titles.get(n, default), 'parts_json': str(parts),
        })


def import_set(con, set_id: str, items: list[Item], groups: dict, warnings: list[str]) -> None:
    m = re.fullmatch(r'RC-L(\d+)-EX|RC-BTVN(\d+)', set_id)
    lesson_no, btvn_no = m.group(1), m.group(2)
    upsert(con, 'question_sets', {
        'id': set_id, 'course_id': COURSE_ID,
        'lesson_id': f'RC-L{lesson_no}' if lesson_no else None,
        'skill': 'RC',
        'kind': 'practice' if lesson_no else 'homework',
        'number': int(btvn_no) if btvn_no else None,
        'title': f'Lesson {lesson_no} – Luyện tập' if lesson_no else f'BTVN {btvn_no}',
        'parts_json': str(sorted({it.part for it in items})),
        'source': SOURCE,
    })
    for row in groups.values():                  # nhóm trước, vì câu hỏi trỏ tới nhóm (khoá ngoại)
        upsert(con, 'question_groups', row)

    con.execute('DELETE FROM set_questions WHERE set_id = ?', (set_id,))
    seen: set[str] = set()
    for part, suffix, q, group_id in items:
        qid = f'{set_id}-{suffix}'
        if qid in seen:
            warnings.append(f'{set_id}: câu {suffix} xuất hiện 2 lần, bỏ lần sau')
            continue
        seen.add(qid)
        upsert(con, 'questions', {
            'id': qid, 'part': part, 'group_id': group_id,
            'stem': q.stem or None, 'stem_vi': q.stem_vi, 'correct': q.correct,
            'explanation_md': explanation_md(q),
        })
        for label, text in q.options.items():
            upsert(con, 'question_options', {
                'question_id': qid, 'label': label, 'text': text,
                'analysis_vi': q.analysis.get(label),
            }, key=('question_id', 'label'))
        labels = list(q.options)
        con.execute(
            f'DELETE FROM question_options WHERE question_id = ? '
            f'AND label NOT IN ({", ".join("?" * len(labels))})', (qid, *labels))
        con.execute(
            'INSERT INTO set_questions (set_id, question_id, position, display_label) '
            'VALUES (?, ?, ?, ?)', (set_id, qid, len(seen), q.label))
    prune_set(con, set_id, seen, set(groups), warnings)


def prune_set(con, set_id: str, kept_questions: set, kept_groups: set, warnings: list[str]) -> None:
    """Xoá câu/nhóm của bộ đề mà lần nhập này không còn sinh ra (vd đoạn văn nay
    bị gate loại, hay parser đổi cách đặt mã). Câu đã có học viên làm bài thì GIỮ
    (xoá sẽ mất lịch sử học), chỉ cảnh báo; câu đó không còn trong bộ đề nên không hiện ra."""
    prefix = f'{set_id}-'
    own = 'substr(id, 1, ?) = ?'                 # không dùng LIKE: '_' trong LIKE là ký tự đại diện
    stale = [r[0] for r in con.execute(f'SELECT id FROM questions WHERE {own}', (len(prefix), prefix))
             if r[0] not in kept_questions]
    for qid in stale:
        used = con.execute('SELECT 1 FROM attempt_answers WHERE question_id = ? UNION ALL '
                           'SELECT 1 FROM set_questions WHERE question_id = ?', (qid, qid)).fetchone()
        if used:
            warnings.append(f'{set_id}: câu cũ {qid} không còn trong bộ đề nhưng đã được dùng, giữ lại')
        else:
            con.execute('DELETE FROM questions WHERE id = ?', (qid,))   # lựa chọn tự xoá theo (CASCADE)
    con.execute(f'DELETE FROM question_groups WHERE {own} AND id NOT IN '
                f'(SELECT group_id FROM questions WHERE group_id IS NOT NULL)'
                f' AND id NOT IN ({", ".join("?" * len(kept_groups)) or "NULL"})',
                (len(prefix), prefix, *kept_groups))


def explanation_md(q: rc_pdf.RcQuestion) -> str | None:
    """Ghép lời giải: câu tách cụm + các bước giải + từ vựng bổ sung."""
    parts = []
    if q.chunks:
        parts.append(f'**Tách cụm:** {q.chunks}')
    if q.explanation:
        parts.append(q.explanation)
    if q.vocab:
        parts.append('**Từ vựng bổ sung:**\n' + '\n'.join(f'- {v}' for v in q.vocab))
    return '\n\n'.join(parts) or None
