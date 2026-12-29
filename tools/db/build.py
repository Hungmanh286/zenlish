"""Tạo hoặc cập nhật DB SQLite từ các nguồn dữ liệu.

Chạy từ gốc repo:
    python3 tools/db/build.py           # tạo db/zenlish.db nếu chưa có, rồi nhập/cập nhật dữ liệu
    python3 tools/db/build.py --fresh   # xoá DB cũ, build lại từ đầu (từ chối nếu đã có người học)

Chạy lại bao nhiêu lần cũng được: dữ liệu được "upsert" (có rồi thì cập nhật),
không sinh dòng trùng. Cuối cùng in số dòng mỗi bảng và các cảnh báo.
"""
import argparse
import sqlite3
import sys

import import_lc_at
import import_lc_book
import import_lc_media
import import_lc_photos
import import_rc
import import_slides
import import_theory
import import_videos
import import_vocab
from dbutil import DB_PATH, ROOT, SCHEMA_PATH, connect

# Mỗi nguồn dữ liệu là 1 module có hàm run(con) -> list[cảnh báo].
# Thứ tự có ý nghĩa:
#  - các importer LC của GĐ3 chạy SAU import_lc_book: chúng bổ sung vào câu hỏi
#    lcBook đã tạo (import_lc_at tạo nhóm Actual Test, rồi import_lc_media mới gắn
#    audio cho các nhóm đó; import_lc_photos gắn ảnh Part 1 BTVN);
#  - từ vựng chạy SAU các importer tạo bộ đề/lesson, vì nó chỉ trỏ tới bộ đề/lesson đã có;
#  - GĐ5 (video chữa bài, slide, lý thuyết) chạy cuối: chúng gắn vào câu hỏi/lesson đã có.
IMPORTERS = [import_lc_book, import_rc, import_lc_at, import_lc_media, import_lc_photos, import_vocab,
             import_videos, import_slides, import_theory]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--fresh', action='store_true', help='xoá DB cũ trước khi build')
    args = ap.parse_args()

    if args.fresh and DB_PATH.exists():
        refuse_if_has_learners()
        DB_PATH.unlink()
    DB_PATH.parent.mkdir(exist_ok=True)

    con = connect(DB_PATH)
    # executescript() tự COMMIT trước khi chạy, nên bước tạo bảng nằm ngoài
    # transaction bên dưới. Không sao: mọi lệnh đều IF NOT EXISTS.
    con.executescript(SCHEMA_PATH.read_text(encoding='utf-8'))

    warnings: list[str] = []
    # Gói mọi thao tác ghi trong 1 transaction: lỗi giữa chừng (kể cả lỗi
    # khoá ngoại phát hiện ở cuối) thì không ghi gì cả.
    with con:
        for importer in IMPORTERS:
            warnings += importer.run(con)
        problems = con.execute('PRAGMA foreign_key_check').fetchall()
        if problems:
            raise RuntimeError(f'{len(problems)} dòng trỏ tới khoá ngoại không tồn tại: {problems[:5]}')

    print(f'DB: {DB_PATH}\n')
    for (table,) in con.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"):
        (n,) = con.execute(f'SELECT COUNT(*) FROM {table}').fetchone()
        print(f'  {table:<18} {n:>6}')

    # Dòng "mồ côi": thường do nguồn đã bỏ hoặc đổi chỗ, DB vẫn giữ bản cũ.
    # Không tự xoá (có thể tiến độ học đang trỏ vào), chỉ báo để người xem quyết.
    orphan_checks = {
        'câu hỏi không thuộc bộ đề nào':
            'SELECT COUNT(*) FROM questions q WHERE NOT EXISTS '
            '(SELECT 1 FROM set_questions sq WHERE sq.question_id = q.id)',
        'nhóm câu không còn câu hỏi nào':
            'SELECT COUNT(*) FROM question_groups g WHERE NOT EXISTS '
            '(SELECT 1 FROM questions q WHERE q.group_id = g.id)',
    }
    for label, sql in orphan_checks.items():
        (n,) = con.execute(sql).fetchone()
        if n:
            warnings.append(f'{n} {label}')

    print(f'\nCảnh báo: {len(warnings)}')
    for w in warnings:
        print(f'  - {w}')
    con.close()


def refuse_if_has_learners() -> None:
    """--fresh xoá cả file DB, nên không cho chạy khi có dữ liệu không build lại được."""
    con = sqlite3.connect(DB_PATH)
    try:
        (n,) = con.execute('SELECT COUNT(*) FROM users').fetchone()
    except sqlite3.OperationalError:        # DB cũ chưa có bảng users
        n = 0
    try:
        (docs,) = con.execute('SELECT COUNT(*) FROM raw_documents').fetchone()
    except sqlite3.OperationalError:        # DB cũ chưa có bảng raw_documents
        docs = 0
    con.close()
    if docs:
        sys.exit(f'Không xoá: DB đang có {docs} tài liệu thô. Hãy sao lưu và xoá tay nếu thật sự muốn.')
    if n:
        sys.exit(f'Không xoá: DB đang có {n} người học. Hãy sao lưu và xoá tay nếu thật sự muốn.')


if __name__ == '__main__':
    main()
