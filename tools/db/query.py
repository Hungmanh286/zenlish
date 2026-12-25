"""Chạy 1 câu SQL trên db/zenlish.db và in kết quả (chỉ đọc, không sửa DB).

Dùng thay cho công cụ `sqlite3` (máy chưa cài). Ví dụ:
    python3 tools/db/query.py "SELECT part, COUNT(*) AS so_cau FROM questions GROUP BY part"
"""
import sqlite3
import sys

from dbutil import DB_PATH

MAX_WIDTH = 60      # cắt bớt ô quá dài cho dễ nhìn


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    if not DB_PATH.exists():
        sys.exit(f'Chưa có {DB_PATH.name}. Chạy trước: python3 tools/db/build.py')
    # mode=ro: mở chỉ-đọc, lỡ gõ UPDATE/DELETE cũng không hỏng DB.
    con = sqlite3.connect(DB_PATH.as_uri() + '?mode=ro', uri=True)
    cur = con.execute(sys.argv[1])
    if cur.description is None:     # câu lệnh không trả về bảng kết quả
        print('(không có kết quả)')
        return
    headers = [d[0] for d in cur.description]
    rows = [[('' if v is None else str(v))[:MAX_WIDTH] for v in r] for r in cur.fetchall()]
    widths = [max([len(h)] + [len(r[i]) for r in rows]) for i, h in enumerate(headers)]
    print(' | '.join(h.ljust(w) for h, w in zip(headers, widths)))
    print('-+-'.join('-' * w for w in widths))
    for r in rows:
        print(' | '.join(v.ljust(w) for v, w in zip(r, widths)))
    print(f'({len(rows)} dòng)')


if __name__ == '__main__':
    main()
