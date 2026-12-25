"""Hàm dùng chung cho các script nhập dữ liệu vào DB."""
import os
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]          # gốc repo
# Đặt biến môi trường ZENLISH_DB để build/thử nghiệm vào file DB khác, không đụng DB chính.
DB_PATH = Path(os.environ.get('ZENLISH_DB') or ROOT / 'db' / 'zenlish.db')
SCHEMA_PATH = ROOT / 'db' / 'schema.sql'
# Folder Drive "4. Submarine TOEIC 2026" tải về (không đưa lên git).
DATA_DIR = ROOT / 'data-src' / '4. Submarine TOEIC 2026'
COURSE_ID = 'sub-2026'


def connect(path: Path = DB_PATH) -> sqlite3.Connection:
    con = sqlite3.connect(path)
    # SQLite mặc định KHÔNG kiểm tra khoá ngoại; phải bật cho từng kết nối.
    con.execute('PRAGMA foreign_keys = ON')
    return con


def upsert(con: sqlite3.Connection, table: str, row: dict, key: tuple = ('id',)) -> None:
    """Thêm 1 dòng; nếu dòng có cùng khoá đã tồn tại thì cập nhật nó.

    Nhờ vậy chạy lại script nhập liệu không sinh dòng trùng, và id cũ giữ
    nguyên (tiến độ học trỏ vào id đó không bị mất).
    `table` và tên cột lấy từ code của mình, không từ dữ liệu ngoài, nên
    ghép thẳng vào câu SQL được; còn giá trị thì luôn truyền qua dấu `?`.
    """
    cols = list(row)
    updates = [c for c in cols if c not in key]
    on_conflict = (
        'DO UPDATE SET ' + ', '.join(f'{c} = excluded.{c}' for c in updates)
        if updates else 'DO NOTHING'
    )
    sql = (
        f'INSERT INTO {table} ({", ".join(cols)}) '
        f'VALUES ({", ".join("?" * len(cols))}) '
        f'ON CONFLICT ({", ".join(key)}) {on_conflict}'
    )
    con.execute(sql, [row[c] for c in cols])
