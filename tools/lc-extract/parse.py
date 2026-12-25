"""Parse 'GT Submarine LC 2026' into structured JSON."""
import os, sys, re, json, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lines import load_pages

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("LC_WORK", os.path.join(HERE, "work"))
P = load_pages()

AK_FROM, AK_TO = 103, 178      # answer-key region
EX_FROM, EX_TO = 9, 102        # exercise region

def sq(s):
    s = s.replace('Đ', 'D').replace('đ', 'd')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^A-Z0-9]', '', s.upper())

# words that start a clause -- a spaced dash before one of these is punctuation,
# not a hyphen ("sorry about this - we take ...")
CLAUSE_START = {
    'we', 'i', 'you', 'he', 'she', 'it', 'they', 'and', 'but', 'so', 'or', 'the',
    'a', 'an', 'this', 'that', 'there', 'these', 'those', 'please', 'again', 'my',
    'our', 'your', 'their', 'his', 'her', 'its', 'if', 'when', 'then', 'now',
    'yes', 'no', 'ok', 'okay', 'just', 'all', 'not',
}
# genuine mid-word splits in the source PDF (verified individually)
ARTIFACTS = [
    ('lea ding', 'leading'), ('inst all', 'install'), ('progra m', 'program'),
    ('peri od', 'period'), ('o pportunity', 'opportunity'), ('fo r', 'for'),
    ('I s ee it', 'I see it'), ('athletic s hoes', 'athletic shoes'),
]

def clean_run(s):
    """clean() for a bold-run: collapses whitespace but keeps the edge spaces
    that separate this run from its neighbours."""
    lead = ' ' if s[:1].isspace() else ''
    trail = ' ' if s[-1:].isspace() else ''
    body = clean(s)
    return f'{lead}{body}{trail}' if body else ''

def clean(s):
    s = s.replace('\u2019', "'").replace('\u2018', "'")
    s = s.replace('\u201c', '"').replace('\u201d', '"')
    s = re.sub(r'\s+', ' ', s).strip()
    s = re.sub(r'\s+([,.!?;:])', r'\1', s)
    s = re.sub(r'\b(\w+) - (\w+)\b',
               lambda m: m.group(0) if m.group(2).lower() in CLAUSE_START
               else f"{m.group(1)}-{m.group(2)}", s)
    for bad, good in ARTIFACTS:
        s = s.replace(bad, good)
    # the PDF's font subset maps capital I to a lowercase l in a few contractions
    s = re.sub(r"\bl'(m|d|ll|ve|re)\b", r"I'\1", s)
    return s.strip()

RE_L      = re.compile(r'LESSON(\d)PART')
RE_B      = re.compile(r'^BTVN(\d+)')
RE_GROUP  = re.compile(r'^\s*(\d{1,3})\s*[-–]\s*(\d{1,3})\s*\.?\s*[–-]\s*\.?\s*([A-D](?:\s*[A-D]){1,4})\s*\.?\s*$')
RE_SPK    = re.compile(r'^\s*([MW])\s*-\s*(Am|Au|Br|Cn|Ca)\b\s*', re.I)
RE_SUBP   = re.compile(r'^[AB12]\s*[.)]\s*Part\s*([12])\b', re.I)
RE_P1     = re.compile(r'^(\d{1,2})\s*[.)]\s*(?:\(\s*([A-D])\s*\)|([A-D])\s*[.)])\s+(.+)$')
RE_OPT    = re.compile(r'^[(\[]?([A-D])[)\]]?\s*[.)]\s*(.+)$')
RE_OPT2   = re.compile(r'^[(\[]([A-D])[)\]]\s*(.+)$')
RE_QNUM   = re.compile(r'^(\d{1,3})\s*[.)]\s*(.*)$')

def opt_match(t):
    m = RE_OPT.match(t) or RE_OPT2.match(t)
    return (m.group(1), m.group(2)) if m else None

# ------------------------------------------------------------------ sections
def split_sections(lo, hi):
    """-> [ {key, lines:[line...]} ] over the given page range.

    Section headings are full-width dividers in the page flow, so a line's
    section is decided by its (page, top) position -- not by the column-major
    order lines are read in, which would put a right-column item that sits
    above a heading into the following section.
    """
    heads = []
    for p in range(lo, hi + 1):
        pagesq = ' '.join(sq(l['text']) for l in P.get(p, []))
        for l in P.get(p, []):
            s = sq(l['text'])
            m = RE_L.search(s)
            if m and ('DAPAN' in s or 'DAPAN' in pagesq):
                heads.append((p, l['top'], f"L{m.group(1)}", id(l)))
            else:
                mb = RE_B.match(s)
                if mb and l['bold_ratio'] > 0.4 and len(s) < 14:
                    heads.append((p, l['top'], f"BTVN{int(mb.group(1))}", id(l)))
    heads.sort(key=lambda h: (h[0], h[1]))
    hids = {h[3] for h in heads}

    secs, bykey = [], {}
    for p in range(lo, hi + 1):
        for l in P.get(p, []):
            if id(l) in hids: continue
            key = None
            for hp, ht, hk, _ in heads:
                if hp < p or (hp == p and ht <= l['top']): key = hk
                else: break
            if key is None: continue
            if key not in bykey:
                bykey[key] = {'key': key, 'lines': []}
                secs.append(bykey[key])
            bykey[key]['lines'].append(l)
    return secs

# ------------------------------------------------------------------ part 3/4
def parse_transcripts(lines):
    """-> [ {qFrom,qTo,answers,turns:[{speaker,gender,accent,runs}]} ]"""
    groups, cur = [], None
    for l in lines:
        t = clean(l['text'])
        m = RE_GROUP.match(l['text'])
        if m:
            cur = {'qFrom': int(m.group(1)), 'qTo': int(m.group(2)),
                   'answers': re.sub(r'\s+', '', m.group(3)), 'turns': []}
            groups.append(cur)
            continue
        if cur is None or not t:
            continue
        ms = RE_SPK.match(l['text'])
        runs = [r for r in ({'t': clean_run(x['t']), 'b': x['b']} for x in l['runs']) if r['t'].strip()]
        if ms:
            g, a = ms.group(1).upper(), ms.group(2).title()
            # strip the speaker tag out of the first run(s)
            consumed, tag = 0, ms.group(0)
            taglen = len(re.sub(r'\s+', '', tag))
            out = []
            for r in runs:
                if consumed < taglen:
                    body = re.sub(r'\s+', '', r['t'])
                    if len(body) <= taglen - consumed:
                        consumed += len(body); continue
                    keep = r['t']
                    # drop the leading tag characters from this run
                    k = 0; seen = 0
                    while k < len(keep) and seen < taglen - consumed:
                        if not keep[k].isspace(): seen += 1
                        k += 1
                    consumed = taglen
                    r = {'t': keep[k:].strip(), 'b': r['b']}
                    if not r['t']: continue
                out.append(r)
            cur['turns'].append({'gender': g, 'accent': a, 'runs': out})
        elif cur['turns']:
            cur['turns'][-1]['runs'].append({'t': ' ' + t, 'b': runs[0]['b'] if runs else False})
        # else: stray line before first speaker -> ignore

    for g in groups:
        for turn in g['turns']:
            turn['runs'] = _tidy_runs(turn['runs'])
    return groups

def _tidy_runs(runs):
    """Drop the doubled space where one run's trailing space meets the next
    run's leading one, and merge neighbours that share a bold state."""
    out = []
    for r in runs:
        t = r['t']
        if out and out[-1]['t'].endswith(' ') and t.startswith(' '):
            t = t.lstrip(' ')
        if not t: continue
        if out and out[-1]['b'] == r['b']:
            out[-1]['t'] += t
        else:
            out.append({'t': t, 'b': r['b']})
    if out:
        out[0]['t'] = out[0]['t'].lstrip()
        out[-1]['t'] = out[-1]['t'].rstrip()
    return [r for r in out if r['t']]

def parse_stems(lines):
    """Question stems + options from exercise pages -> {num: {stem, options}}"""
    qs, cur, curopt = {}, None, None
    for l in lines:
        t = clean(l['text'])
        if not t: continue
        om = opt_match(t)
        mq = RE_QNUM.match(t)
        if mq and 30 <= int(mq.group(1)) <= 100 and not om:
            cur = {'num': int(mq.group(1)), 'stem': mq.group(2).strip(), 'options': {}}
            qs[cur['num']] = cur; curopt = None
        elif om and cur is not None:
            curopt = om[0]; cur['options'][curopt] = om[1].strip()
        elif cur is not None and curopt:
            cur['options'][curopt] += ' ' + t
        elif cur is not None and not cur['options']:
            cur['stem'] += ' ' + t
    return qs

# ------------------------------------------------------------------ part 1/2
RE_P1NUM  = re.compile(r'^(\d{1,2})\s*[.)]?\s*$')

def parse_p12(lines):
    """Answer-key Part 1 & Part 2 items.

    Part 1 items carry four options and no stem; Part 2 items carry a stem and
    three.  That is a far steadier signal than the 'A. Part 1' / '2. Part 2'
    dividers, which straddle columns and page breaks.  Part 1 items are printed
    inconsistently -- numbered inline ('1. A. ...'), numbered on their own line,
    or not numbered at all -- so an 'A' option also opens a new item, and any
    missing numbers are recovered from row-major position afterwards.
    """
    blocks, cur, curopt = [], None, None

    def start(l, num=None, stem=''):
        nonlocal cur, curopt
        cur = {'num': num, 'stem': stem, 'options': {}, 'correct': None,
               'page': l['page'], 'top': l['top'], 'col': l['col']}
        blocks.append(cur); curopt = None

    for l in lines:
        t = clean(l['text'])
        if not t or RE_SUBP.match(t): continue
        bold = l['bold_ratio'] > 0.55
        om = opt_match(t)
        mn = RE_P1NUM.match(t)
        m1 = RE_P1.match(t)
        mq = RE_QNUM.match(t)
        if mn and not om:                       # "3."  -> bare item number
            start(l, int(mn.group(1))); continue
        if m1 and not om:                       # "3. A. some text"
            letter = m1.group(2) or m1.group(3)
            start(l, int(m1.group(1)))
            cur['options'][letter] = m1.group(4).strip(); curopt = letter
            if bold: cur['correct'] = letter
            continue
        if mq and not om:                       # "7. Did you remember ...?"
            start(l, int(mq.group(1)), mq.group(2).strip()); continue
        if om:
            letter = om[0]
            if letter == 'A' and (cur is None or cur['options']):
                start(l)                        # unnumbered item opens on its (A)
            if cur is None: continue
            curopt = letter
            cur['options'][curopt] = om[1].strip()
            if bold: cur['correct'] = curopt
            continue
        if cur is not None:                     # wrapped continuation line
            if curopt: cur['options'][curopt] += ' ' + t
            else: cur['stem'] += ' ' + t

    items = {1: {}, 2: {}}
    unnumbered = []
    for b in blocks:
        if not b['options']: continue   # a bare figure label, not an item
        part = 1 if (len(b['options']) >= 4 and not b['stem'].strip()) else 2
        b['stem'] = b['stem'].strip()
        if b['num'] is None:
            if part == 1: unnumbered.append(b)
            continue
        items[part].setdefault(b['num'], b)
    if unnumbered:
        used = set(items[1])
        free = [n for n in range(1, 7) if n not in used]
        for b, n in zip(sorted(unnumbered, key=lambda b: (b['page'], b['top'], b['col'])), free):
            b['num'] = n
            items[1].setdefault(n, b)
    return items

if __name__ == '__main__':
    secs = split_sections(AK_FROM, AK_TO)
    print("SECTIONS:", [s['key'] for s in secs])
    for s in secs:
        g = parse_transcripts(s['lines'])
        it = parse_p12(s['lines'])
        print(f"{s['key']:8s} lines={len(s['lines']):4d} groups={len(g):3d} "
              f"p1={len(it[1]):3d} p2={len(it[2]):3d}")

# ------------------------------------------------------------------ exercises
RE_EX_LESSON = re.compile(r'^LESSON(\d)?')
RE_EX_AT     = re.compile(r'^ACTUALTEST(\d)?')
RE_EX_BTVN   = re.compile(r'^BTVN(\d+)$')

def split_exercises(lo=EX_FROM, hi=EX_TO):
    """Sections of the exercise half: '<lesson>-EX', '<lesson>-AT<n>', 'BTVN<n>'."""
    heads, lesson = [], None
    for p in range(lo, hi + 1):
        for l in P.get(p, []):
            if l['bold_ratio'] < 0.4: continue
            s = sq(l['text'])
            if len(s) > 30: continue
            m = RE_EX_LESSON.match(s)
            if m:
                if m.group(1): lesson = int(m.group(1))
                elif l['top'] < 200: lesson = None      # number sits in the other column
                heads.append([p, l['top'], 'LESSON', m.group(1)]); continue
            m = RE_EX_AT.match(s)
            if m: heads.append([p, l['top'], 'AT', m.group(1)]); continue
            m = RE_EX_BTVN.match(s)
            if m: heads.append([p, l['top'], 'BTVN', m.group(1)]); continue
    # resolve lesson numbers for split headings, by page order
    LESSON_PAGE = {9: 1, 19: 2, 28: 3, 42: 4, 54: 5, 67: 6, 79: 7, 91: 8}
    keyed, lesson = [], None
    for p, top, kind, num in heads:
        if kind == 'LESSON':
            lesson = int(num) if num else LESSON_PAGE.get(p, lesson)
            keyed.append((p, top, f"L{lesson}-EX"))
        elif kind == 'AT':
            keyed.append((p, top, f"L{lesson}-AT"))
        else:
            keyed.append((p, top, f"BTVN{int(num)}"))
    keyed.sort(key=lambda h: (h[0], h[1]))
    # dedupe consecutive duplicates (a heading split over two lines)
    ded = [k for i, k in enumerate(keyed) if i == 0 or k[2] != keyed[i-1][2]]

    secs, bykey = [], {}
    for p in range(lo, hi + 1):
        for l in P.get(p, []):
            key = None
            for hp, ht, hk in ded:
                if hp < p or (hp == p and ht <= l['top']): key = hk
                else: break
            if key is None: continue
            if key not in bykey:
                bykey[key] = {'key': key, 'lines': []}; secs.append(bykey[key])
            bykey[key]['lines'].append(l)
    return secs
