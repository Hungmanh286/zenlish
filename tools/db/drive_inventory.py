"""Đọc docs/drive-inventory.md để tra Drive id của một file đã tải về.

File inventory là cây thư mục Drive, mỗi dòng 1 file/thư mục, thụt 2 dấu cách mỗi cấp:
    - 4. Submarine TOEIC 2026 | 1h7ib... | application/vnd.google-apps.folder | -
      - 4.1. Listening | 1wbo... | application/vnd.google-apps.folder | -
        - Sub. LC. Lesson 1 | 18zH... | ...
Ghép tên các cấp lại thành đường dẫn, ta có bảng
    '4.1. Listening/Sub. LC. Lesson 1/.../Q1.mp3' -> Drive id
với đường dẫn tính từ folder gốc của khoá học (giống DATA_DIR trên đĩa).
"""
import re
import unicodedata
from functools import cache

from dbutil import ROOT

INVENTORY_PATH = ROOT / 'docs' / 'drive-inventory.md'

# "<thụt lề>- <tên> | <id> | <mimeType> | <cỡ>[ | <chủ sở hữu>]"
LINE = re.compile(r'^( *)- (.+?) \| ([\w-]{20,}) \| [^|]+ \| [^|]+')


def nfc(text: str) -> str:
    """Chuẩn hoá Unicode: chữ Việt có thể lưu 'ộ' (1 ký tự) hoặc 'o'+dấu (nhiều ký tự).

    Tên file trên đĩa và trong inventory có thể khác kiểu, nên so sánh
    sau khi đưa cả hai về cùng dạng NFC.
    """
    return unicodedata.normalize('NFC', text)


@cache
def drive_ids() -> dict[str, str]:
    """Trả về {đường dẫn tương đối từ folder khoá học: Drive id}."""
    ids: dict[str, str] = {}
    stack: list[str] = []          # tên các thư mục cha, theo cấp
    for line in INVENTORY_PATH.read_text(encoding='utf-8').splitlines():
        m = LINE.match(line)
        if not m:
            continue
        depth = len(m.group(1)) // 2
        del stack[depth:]              # quay về đúng cấp của dòng này
        stack.append(nfc(m.group(2)))
        if depth >= 1:                 # bỏ cấp 0 = chính folder khoá học
            ids['/'.join(stack[1:])] = m.group(3)
    return ids


def drive_id(rel_path: str) -> str | None:
    """Drive id của file, hoặc None nếu inventory không có."""
    return drive_ids().get(nfc(rel_path))
