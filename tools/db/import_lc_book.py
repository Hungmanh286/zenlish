"""Nhập src/data/lcBook.json vào DB.

lcBook.json được tools/lc-extract tách từ giáo trình LC (PDF). Nó có:
  sets[] -> questions[] (câu hỏi + lựa chọn + đáp án)
         -> groups[]    (đoạn hội thoại Part 3/4, có transcript)
Mỗi câu Part 3/4 có `group` = vị trí nhóm của nó trong groups[] của cùng bộ.

Quy tắc quan trọng: chỉ ghi những cột mà lcBook CÓ dữ liệu. Các cột khác
(lời giải, bản dịch, audio, video...) do importer của GĐ sau điền; nếu ở đây
ghi NULL vào chúng thì mỗi lần chạy lại build sẽ xoá mất dữ liệu đó.
"""
import json
import re

from dbutil import COURSE_ID, ROOT, upsert

SOURCE = 'lcBook'
BOOK_PATH = ROOT / 'src' / 'data' / 'lcBook.json'

# Tên lesson lấy theo LC_TIMELINE trong src/data/lcGuide.ts.
LESSON_TITLES = {
    1: 'Part 1 & 2 (1): Luyện đề',
    2: 'Part 1 & 2 (2): Luyện đề',
    3: 'Part 3 (1): Luyện đề',
    4: 'Part 3 (2): Luyện đề',
    5: 'Part 3 (3): Luyện đề',
    6: 'Part 4 (1): Luyện đề',
    7: 'Part 4 (2): Luyện đề',
    8: 'Part 4 (3): Luyện đề',
}

# lcBook dùng 'actual-test'; trong DB thống nhất kiểu snake_case.
KIND = {'warmup': 'warmup', 'practice': 'practice',
        'actual-test': 'actual_test', 'homework': 'homework'}


def run(con) -> list[str]:
    """Nhập toàn bộ lcBook. Trả về danh sách cảnh báo để in ra cuối."""
    book = json.loads(BOOK_PATH.read_text(encoding='utf-8'))
    warnings: list[str] = []

    upsert(con, 'courses', {'id': COURSE_ID, 'title': 'Submarine TOEIC 2026'})

    # Mỗi lesson gồm những Part nào = hợp các Part của các bộ đề trong lesson đó.
    parts_by_lesson: dict[int, set[int]] = {}
    for s in book['sets']:
        parts_by_lesson.setdefault(s['lesson'], set()).update(s['parts'])
    for no, parts in sorted(parts_by_lesson.items()):
        upsert(con, 'lessons', {
            'id': f'LC-L{no}', 'course_id': COURSE_ID, 'skill': 'LC', 'number': no,
            'title': LESSON_TITLES.get(no, f'Lesson {no}'),
            'parts_json': json.dumps(sorted(parts)),
        })

    for s in book['sets']:
        import_set(con, s, warnings)
    return warnings


def import_set(con, s: dict, warnings: list[str]) -> None:
    btvn = re.fullmatch(r'BTVN(\d+)', s['id'])
    upsert(con, 'question_sets', {       # không ghi full_audio_id: GĐ3 điền
        'id': s['id'], 'course_id': COURSE_ID, 'lesson_id': f'LC-L{s["lesson"]}',
        'skill': 'LC', 'kind': KIND[s['kind']],
        'number': int(btvn.group(1)) if btvn else None,
        'title': s['title'], 'parts_json': json.dumps(sorted(s['parts'])),
        'source': SOURCE,
    })

    # 1) Nhóm hội thoại. Id theo câu đầu nhóm ('L3-EX-G32') chứ không theo
    #    vị trí trong mảng, để thêm/bớt nhóm không làm lệch id các nhóm khác.
    group_ids = []
    for i, g in enumerate(s['groups']):
        members = [q for q in s['questions'] if q.get('group') == i]
        gid = f'{s["id"]}-G{g["qFrom"]}'
        group_ids.append(gid)
        if not members:
            warnings.append(f'{gid}: nhóm không có câu hỏi nào')
        upsert(con, 'question_groups', {   # không ghi audio/bản dịch: GĐ sau điền
            'id': gid,
            'part': members[0]['part'] if members else s['parts'][0],
            'transcript_json': json.dumps(g['turns'], ensure_ascii=False),
        })
        # g['answers'] (vd "DBB") trùng với đáp án từng câu nên không lưu;
        # chỉ dùng để đối chiếu xem dữ liệu tách từ PDF có khớp không.
        got = ''.join(q['correct'] or '?' for q in sorted(members, key=lambda q: q['num']))
        if got != g['answers']:
            warnings.append(f'{gid}: nhóm ghi đáp án "{g["answers"]}" nhưng các câu có "{got}"')

    # 2) Câu hỏi + lựa chọn.
    for q in s['questions']:
        group = q.get('group')
        row = {
            'id': q['id'], 'part': q['part'],
            'group_id': group_ids[group] if group is not None else None,
            'stem': q.get('stem'),
            'image_id': upsert_image(con, q['image'], warnings) if q.get('image') else None,
        }
        # 220 câu (Actual Test, khởi động) giáo trình không in đáp án.
        # Chỉ ghi khi có, để không xoá đáp án mà GĐ3 sẽ lấy từ Drive.
        if q['correct'] is not None:
            row['correct'] = q['correct']
        upsert(con, 'questions', row)

        # Lựa chọn: cập nhật nội dung tiếng Anh, giữ text_vi/analysis_vi
        # của importer khác; lựa chọn không còn trong nguồn thì xoá.
        labels = [opt['id'] for opt in q['options']]
        for opt in q['options']:
            upsert(con, 'question_options',
                   {'question_id': q['id'], 'label': opt['id'], 'text': opt['text']},
                   key=('question_id', 'label'))
        con.execute(
            f'DELETE FROM question_options WHERE question_id = ? '
            f'AND label NOT IN ({", ".join("?" * len(labels))})', (q['id'], *labels))

    # 3) Bộ đề gồm những câu nào, theo thứ tự nào. Danh sách này thuộc hẳn
    #    về bộ đề, nên xoá rồi ghi lại cho gọn.
    con.execute('DELETE FROM set_questions WHERE set_id = ?', (s['id'],))
    seen: set[str] = set()
    for q in s['questions']:
        if q['id'] in seen:
            warnings.append(f'{s["id"]}: câu {q["id"]} xuất hiện 2 lần, bỏ lần sau')
            continue
        seen.add(q['id'])
        con.execute(
            'INSERT INTO set_questions (set_id, question_id, position, display_label) '
            'VALUES (?, ?, ?, ?)', (s['id'], q['id'], len(seen), str(q['num'])))


def upsert_image(con, web_path: str, warnings: list[str]) -> str:
    """Ghi ảnh vào media_files. Ảnh nằm trong data-build/ (không phải public/, vì
    ảnh giáo trình chỉ phát cho người đã đăng nhập), server phục vụ ở '/media' + web_path."""
    local = ROOT / 'data-build' / web_path.lstrip('/')
    exists = local.is_file()
    if not exists:
        warnings.append(f'Thiếu file ảnh: {local.relative_to(ROOT)}')
    upsert(con, 'media_files', {
        'id': web_path, 'kind': 'image',
        'local_path': str(local.relative_to(ROOT)),
        'size_bytes': local.stat().st_size if exists else None,
        'status': 'ok' if exists else 'missing',
    })
    return web_path
