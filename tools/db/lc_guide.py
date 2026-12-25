"""Đọc phần lý thuyết Listening trong src/data/lcGuide.ts thành dữ liệu Python.

lcGuide.ts là file TypeScript, nhưng phần dữ liệu chỉ là "literal" đơn giản:
    export const LC_PART_INTROS: PartIntro[] = [ { part: 1, name: 'Mô tả tranh', ... }, ... ];
    const STEP_4_REPEAT = { title: '...', bullets: ['...', '...'] };
Ta KHÔNG chạy file đó (không cần Node, và không thực thi mã), mà tự đọc như văn bản bằng
1 bộ phân tích nhỏ, chỉ hiểu đúng các thứ có trong file:
  - chuỗi '...' hoặc "..." (có \\' \\" \\\\ \\n), số nguyên, true/false/null;
  - mảng [...] và object { khoá: giá trị } (cho phép dấu phẩy thừa cuối);
  - tên hằng đã khai báo trước đó (STEP_4_REPEAT) -> thay bằng giá trị của nó.
Gặp thứ khác (template `...`, phép tính, gọi hàm...) thì báo lỗi rõ ràng.
"""
import re
from pathlib import Path

TOKEN_RE = re.compile(r'''
    (?P<space>\s+|//[^\n]*|/\*.*?\*/)               # khoảng trắng, chú thích (bỏ qua)
  | (?P<string>'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")
  | (?P<number>-?\d+(?:\.\d+)?)
  | (?P<name>[A-Za-z_$][\w$]*)
  | (?P<punct>[\[\]{}:,;=|<>?.()])
''', re.S | re.X)
ESCAPES = {'n': '\n', 't': '\t', '\\': '\\', "'": "'", '"': '"'}


def tokenize(src: str) -> list[tuple[str, str]]:
    tokens, pos = [], 0
    while pos < len(src):
        m = TOKEN_RE.match(src, pos)
        if not m:
            raise ValueError(f'lcGuide.ts: không hiểu ký tự {src[pos]!r} ở vị trí {pos}')
        if m.lastgroup != 'space':
            tokens.append((m.lastgroup, m.group()))
        pos = m.end()
    return tokens


def unquote(literal: str) -> str:
    """'It\\'s' -> It's"""
    return re.sub(r'\\(.)', lambda m: ESCAPES.get(m[1], m[1]), literal[1:-1])


class Parser:
    def __init__(self, tokens):
        self.tokens, self.i = tokens, 0
        self.consts: dict[str, object] = {}

    def peek(self) -> tuple[str, str]:
        return self.tokens[self.i] if self.i < len(self.tokens) else ('end', '')

    def take(self, expected: str | None = None) -> str:
        kind, text = self.peek()
        if kind == 'end':                           # hết file mà còn cần token: báo lỗi, không lặp mãi
            raise ValueError('lcGuide.ts: hết file giữa chừng' + (f', còn thiếu {expected!r}' if expected else ''))
        if expected is not None and text != expected:
            raise ValueError(f'lcGuide.ts: cần {expected!r} nhưng gặp {text!r}')
        self.i += 1
        return text

    def value(self):
        kind, text = self.peek()
        if kind == 'string':
            self.take()
            return unquote(text)
        if kind == 'number':
            self.take()
            return int(text) if re.fullmatch(r'-?\d+', text) else float(text)
        if text == '[':
            return self.array()
        if text == '{':
            return self.obj()
        if kind == 'name':
            self.take()
            literals = {'true': True, 'false': False, 'null': None}
            if text in literals:
                return literals[text]
            if text in self.consts:
                return self.consts[text]
            raise ValueError(f'lcGuide.ts: tên {text!r} chưa được khai báo')
        raise ValueError(f'lcGuide.ts: không đọc được giá trị bắt đầu bằng {text!r}')

    def array(self) -> list:
        self.take('[')
        out = []
        while self.peek()[1] != ']':
            out.append(self.value())
            if self.peek()[1] == ',':
                self.take()
        self.take(']')
        return out

    def obj(self) -> dict:
        self.take('{')
        out = {}
        while self.peek()[1] != '}':
            kind, key = self.peek()
            if kind not in ('name', 'string'):
                raise ValueError(f'lcGuide.ts: khoá object không hợp lệ {key!r}')
            self.take()
            self.take(':')
            out[unquote(key) if kind == 'string' else key] = self.value()
            if self.peek()[1] == ',':
                self.take()
        self.take('}')
        return out

    def program(self) -> dict[str, object]:
        """Đọc mọi `const TÊN[: kiểu] = giá trị;`; bỏ qua phần còn lại (interface, export...)."""
        while self.i < len(self.tokens):
            if self.peek()[1] != 'const':
                self.i += 1
                continue
            self.take()
            kind, name = self.peek()
            if kind != 'name':                          # vd `] as const;`: không phải khai báo
                continue
            self.take()
            while self.peek()[1] != '=':                # bỏ qua chú thích kiểu ': PartIntro[]'
                self.take()                             # (hết file thì take() báo lỗi)
            self.take('=')
            self.consts[name] = self.value()
        return self.consts


def load(path: Path) -> dict[str, object]:
    """{tên hằng: giá trị} của mọi `const` trong file."""
    return Parser(tokenize(path.read_text(encoding='utf-8'))).program()
