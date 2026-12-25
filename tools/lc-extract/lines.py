"""Reconstruct logical lines (bold-aware, mixed 1-/2-column) from pdftohtml -xml output.

Pages in this book mix a two-column block (Part 1/2 answer keys) above a
single-column block (Part 3/4 transcripts), so column handling is per band,
not per page.
"""
import os, re, xml.etree.ElementTree as ET
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("LC_WORK", os.path.join(HERE, "work"))
FOOTER_TOP = 1190

def _frag_text(el):
    parts, bold = [], False
    def walk(n, b):
        nonlocal bold
        if n.tag == 'b': b = True
        if n.text:
            parts.append(n.text)
            if b: bold = True
        for c in n:
            walk(c, b)
            if c.tail: parts.append(c.tail)
    walk(el, False)
    return ''.join(parts), bold

def _read_frags(path):
    root = ET.parse(path).getroot()
    pages = {}
    for page in root.findall('page'):
        fl = []
        for t in page.findall('text'):
            txt, bold = _frag_text(t)
            if not txt or not txt.strip(): continue
            left, w = int(t.get('left')), int(t.get('width'))
            fl.append({'top': int(t.get('top')), 'left': left, 'right': left + w,
                       'text': txt, 'bold': bold})
        pages[int(page.get('number'))] = fl
    return pages

def _rows(frags):
    rows = []
    for f in sorted(frags, key=lambda f: (f['top'], f['left'])):
        for r in rows:
            if abs(r['top'] - f['top']) <= 6:
                r['frags'].append(f); r['top'] = min(r['top'], f['top']); break
        else:
            rows.append({'top': f['top'], 'frags': [f]})
    for r in rows: r['frags'].sort(key=lambda f: f['left'])
    return sorted(rows, key=lambda r: r['top'])

def _mkline(frags, pno, col):
    frags = sorted(frags, key=lambda f: f['left'])
    # a visible horizontal gap between runs is a real space; abutting runs are a
    # word poppler split mid-glyph and must be rejoined without one
    buf, runs = [], []
    for i, f in enumerate(frags):
        gap = ' ' if (i and f['left'] - frags[i - 1]['right'] > 3) else ''
        buf.append(gap + f['text'])
        runs.append({'t': gap + f['text'], 'b': f['bold']})
    text = re.sub(r'\s+', ' ', ''.join(buf)).strip()
    bc = sum(len(f['text'].strip()) for f in frags if f['bold'])
    ac = sum(len(f['text'].strip()) for f in frags)
    return {'page': pno, 'col': col, 'top': min(f['top'] for f in frags),
            'left': min(f['left'] for f in frags), 'right': max(f['right'] for f in frags),
            'text': text, 'bold_ratio': bc / ac if ac else 0.0,
            'frags': [(f['text'], f['bold']) for f in frags],
            'runs': runs}

def page_boundary(frags):
    """x of the corridor between the two columns, from where the right column starts."""
    body = [f for f in frags if 60 < f['top'] < FOOTER_TOP]
    if len(body) < 8: return None
    c = Counter((f['left'] // 4) * 4 for f in body)
    cands = [k for k, v in c.items() if v >= 4 and k >= 380]
    return min(cands) - 6 if cands else None

def _crosses(f, b):  return f['left'] < b - 15 and f['right'] > b + 15
def _row_kind(r, b):
    """Only a fragment spanning the corridor proves a row is full-width.

    Column rows are often vertically offset from each other, so 'this row has
    text on both sides' misses most of them and must not be required."""
    return 'single' if any(_crosses(f, b) for f in r['frags']) else 'double'

def page_lines(frags, pno):
    rows = [r for r in _rows(frags) if r['top'] < FOOTER_TOP]
    if not rows: return []
    b = page_boundary(frags)
    if b is None:
        return [l for l in (_mkline(r['frags'], pno, 0) for r in rows)
                if l['text'] and 'TOP 1 TRUNG TÂM' not in l['text']]
    # segment rows into bands of consistent column-ness
    bands, cur, kind = [], [], None
    for r in rows:
        k = _row_kind(r, b)
        if kind is None or k == kind:
            kind = k; cur.append(r)
        else:
            bands.append((kind, cur)); cur, kind = [r], k
    if cur: bands.append((kind or 'single', cur))

    out = []
    for kind, brows in bands:
        if kind == 'double':
            allf = [f for r in brows for f in r['frags']]
            right = [f for f in allf if f['left'] >= b]
            left = [f for f in allf if f['left'] < b]   # keep every fragment
            for col, side in ((0, left), (1, right)):
                for r in _rows(side):
                    out.append(_mkline(r['frags'], pno, col))
        else:
            for r in brows:
                out.append(_mkline(r['frags'], pno, 0))
    return [l for l in out if l['text'] and 'TOP 1 TRUNG TÂM' not in l['text']]

def load_pages(path=None):
    raw = _read_frags(path or f"{WORK}/book.xml")
    return {p: page_lines(f, p) for p, f in raw.items()}

if __name__ == '__main__':
    import sys
    pages = load_pages()
    for p in [int(x) for x in sys.argv[1:]] or [109]:
        print(f"===== PAGE {p} =====")
        for l in pages[p]:
            flag = 'B' if l['bold_ratio'] > 0.6 else ('b' if l['bold_ratio'] > 0.1 else ' ')
            print(f"{flag} c{l['col']} t{l['top']:4d} | {l['text']}")
