"""Bổ sung cho 6 bộ Actual Test LC (L3-AT ... L8-AT) những gì giáo trình không in.

lcBook.json có câu hỏi + lựa chọn của Actual Test, nhưng KHÔNG có đáp án,
transcript, và không chia nhóm hội thoại. Module này thêm:
  1. Nhóm hội thoại: Part 3/4 cứ 3 câu liền nhau là 1 nhóm (32-34, 35-37...).
     Id '<bộ>-G<câu đầu>' (vd 'L3-AT-G32') giống import_lc_book; gắn questions.group_id.
  2. Đáp án: lấy từ tools/db/data/lc_at_answers.json (chép tay từ ảnh bảng đáp án),
     rồi đối chiếu với lựa chọn in đậm trong PDF "GIẢI CHI TIẾT". Lệch thì in
     cảnh báo và tin bảng đáp án (vd Test 07 câu 49: PDF in đậm B, bảng ghi A).
  3. Transcript (tiếng Anh, giữ in đậm) và bản dịch tiếng Việt từ PDF đó (lc_at_pdf.py).

Ai ghi cột nào:
  - import_lc_book chạy TRƯỚC và ghi group_id = NULL cho các câu này (lcBook
    không có nhóm); module này chạy sau trong cùng lần build nên gắn lại.
  - Nhóm của Actual Test do module này tạo, nên transcript/bản dịch của chúng
    cũng do module này ghi. Không đụng tới nhóm của các bộ khác.
"""
import json

import lc_at_pdf
from dbutil import DATA_DIR, ROOT, upsert

ANSWERS_PATH = ROOT / 'tools' / 'db' / 'data' / 'lc_at_answers.json'
PDF_NAME = 'GIẢI CHI TIẾT.pdf'      # nằm cùng thư mục với ảnh bảng đáp án


def run(con) -> list[str]:
    warnings: list[str] = []
    for test in json.loads(ANSWERS_PATH.read_text(encoding='utf-8'))['tests']:
        key = {int(n): a for n, a in test['answers'].items()}
        pdf = DATA_DIR / test['source'][0].rsplit('/', 1)[0] / PDF_NAME
        pdf_groups, bold = read_pdf(pdf, test['test'], warnings)
        if pdf.is_file() and not bold:
            warnings.append(f"{test['test']}: PDF không có lựa chọn in đậm nào, không đối chiếu được đáp án")
        check_answers(test['test'], key, bold, warnings)
        for set_id in test['sets']:
            import_set(con, set_id, key, pdf_groups, warnings)
    return warnings


def read_pdf(pdf, test_name: str, warnings: list[str]):
    """Đọc PDF giải chi tiết -> ({câu đầu nhóm: AtGroup}, {số câu: lựa chọn in đậm})."""
    if not pdf.is_file():
        warnings.append(f'{test_name}: thiếu {pdf.relative_to(ROOT)}, không có transcript/bản dịch')
        return {}, {}
    left, right = lc_at_pdf.read_columns(pdf)
    groups, problems = lc_at_pdf.parse_groups(left, right)
    warnings += [f'{test_name}: {p}' for p in problems]
    # Lựa chọn đúng thường in đậm ở cột tiếng Việt; vài câu chỉ in đậm ở cột
    # tiếng Anh (Test 07 câu 83, Test 08 câu 54) nên gộp cả hai cột.
    bold = lc_at_pdf.bold_answers(right)
    for q, letters in lc_at_pdf.bold_answers(left).items():
        bold.setdefault(q, set()).update(letters)
    return {g.q_from: g for g in groups}, bold


def check_answers(test_name: str, key: dict, bold: dict, warnings: list[str]) -> None:
    """So bảng đáp án với lựa chọn in đậm trong PDF; mọi chỗ lệch đều báo."""
    if not bold:
        return                      # không có PDF: đã cảnh báo ở read_pdf
    for q, answer in sorted(key.items()):
        letters = bold.get(q, set())
        if letters != {answer}:
            seen = ', '.join(sorted(letters)) or 'không có'
            warnings.append(f'{test_name} câu {q}: bảng đáp án {answer}, PDF in đậm {seen} '
                            f'-> lấy {answer} theo bảng đáp án')


def import_set(con, set_id: str, key: dict, pdf_groups: dict, warnings: list[str]) -> None:
    rows = con.execute(
        'SELECT q.id, q.part, CAST(sq.display_label AS INTEGER) FROM set_questions sq '
        'JOIN questions q ON q.id = sq.question_id WHERE sq.set_id = ? ORDER BY sq.position',
        (set_id,)).fetchall()
    if not rows:
        warnings.append(f'{set_id}: chưa có trong DB (lcBook chưa nhập?)')
        return

    # 1) Nhóm trước (câu hỏi trỏ tới nhóm nên nhóm phải có trước).
    parts = {group_start(num): part for _, part, num in rows}
    for first, part in parts.items():
        upsert_group(con, f'{set_id}-G{first}', part, pdf_groups.get(first),
                     have_pdf=bool(pdf_groups), warnings=warnings)

    # 2) Câu hỏi (đã có sẵn từ import_lc_book nên dùng UPDATE): gắn nhóm + đáp án.
    #    COALESCE(?, correct): bảng đáp án thiếu câu này thì giữ đáp án đang có.
    for qid, _, num in rows:
        if num not in key:
            warnings.append(f'{qid}: bảng đáp án không có câu {num}')
        con.execute('UPDATE questions SET group_id = ?, correct = COALESCE(?, correct) WHERE id = ?',
                    (f'{set_id}-G{group_start(num)}', key.get(num), qid))


def group_start(num: int) -> int:
    """Câu đầu của nhóm chứa câu `num`. Part 3 bắt đầu ở câu 32, Part 4 ở câu 71
    (71 - 32 = 39 chia hết cho 3), nên cả hai đều là 32 + bội số của 3."""
    return num - (num - 32) % 3


def upsert_group(con, group_id: str, part: int, pdf_group, have_pdf: bool,
                 warnings: list[str]) -> None:
    """Tạo nhóm; nếu PDF có đoạn tương ứng thì ghi cả transcript và bản dịch."""
    row = {'id': group_id, 'part': part}
    if pdf_group and pdf_group.turns:
        row['transcript_json'] = json.dumps(pdf_group.turns, ensure_ascii=False)
        row['translation_vi'] = pdf_group.translation
    elif have_pdf:
        warnings.append(f'{group_id}: PDF không có transcript cho nhóm này')
    upsert(con, 'question_groups', row)
