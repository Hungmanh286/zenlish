"""Assemble parsed pieces into the app dataset + image assets."""
import os, sys, re, json, shutil, xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parse import (P, AK_FROM, AK_TO, clean, sq, RE_QNUM,
                   split_sections, split_exercises, parse_p12,
                   parse_transcripts, parse_stems)

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("LC_WORK", os.path.join(HERE, "work"))
REPO    = os.path.dirname(os.path.dirname(HERE))
IMGDIR  = f"{REPO}/data-build/lc"   # không để trong public/: ảnh giáo trình chỉ phát qua /media sau khi đăng nhập

# ---------------------------------------------------------------- images
def load_images():
    root = ET.parse(f'{WORK}/imgs/doc.xml').getroot()
    out = {}
    for page in root.findall('page'):
        p = int(page.get('number'))
        for im in page.findall('image'):
            w, h = int(im.get('width')), int(im.get('height'))
            t, l = int(im.get('top')), int(im.get('left'))
            if w >= 150 and h >= 100 and 50 < t < 1160:
                out.setdefault(p, []).append({'top': t, 'left': l, 'w': w, 'h': h,
                                              'src': im.get('src')})
    for p in out: out[p].sort(key=lambda i: (i['top'], i['left']))
    return out
IMAGES = load_images()

def copy_img(src, name):
    os.makedirs(IMGDIR, exist_ok=True)
    ext = os.path.splitext(src)[1] or '.jpg'
    dst = f"{name}{ext}"
    shutil.copyfile(f"{WORK}/{src}", f"{IMGDIR}/{dst}")
    return f"/lc/{dst}"

# ---------------------------------------------------------------- set tables
# Part 1 & 2: answer-key section  ->  photo pages of the matching exercise
P12_SETS = [
    ('L1',    1, 'Lesson 1 – Actual Test',  'actual-test', [11, 12, 13]),
    ('BTVN2', 1, 'BTVN 2',                  'homework',    [15, 16, 17]),
    ('L2',    2, 'Lesson 2 – Actual Test',  'actual-test', [19, 20, 21]),
    ('BTVN6', 2, 'BTVN 6',                  'homework',    [23, 24, 25]),
    ('BTVN1', 1, 'BTVN 1',                  'homework',    []),
    ('BTVN3', 1, 'BTVN 3',                  'homework',    []),
    ('BTVN4', 1, 'BTVN 4',                  'homework',    []),
    ('BTVN5', 1, 'BTVN 5',                  'homework',    []),
    ('BTVN7', 2, 'BTVN 7',                  'homework',    []),
    ('BTVN8', 2, 'BTVN 8',                  'homework',    []),
    ('BTVN9', 2, 'BTVN 9',                  'homework',    []),
]

# Part 3 & 4: exercise section key -> (lesson, title, kind, answer-key section)
P34_SETS = [
    ('L3-EX',  3, 'Lesson 3 – Luyện đề Part 3 (1)', 'practice',    'L3'),
    ('L3-AT',  3, 'Lesson 3 – Actual Test 1',       'actual-test', None),
    ('BTVN10', 3, 'BTVN 10',                        'homework',    'BTVN10'),
    ('BTVN11', 3, 'BTVN 11',                        'homework',    'BTVN11'),
    ('BTVN12', 3, 'BTVN 12',                        'homework',    'BTVN12'),
    ('L4-EX',  4, 'Lesson 4 – Luyện đề Part 3 (2)', 'practice',    'L4'),
    ('L4-AT',  4, 'Lesson 4 – Actual Test 2',       'actual-test', None),
    ('BTVN14', 4, 'BTVN 14',                        'homework',    'BTVN14'),
    ('BTVN15', 4, 'BTVN 15',                        'homework',    'BTVN15'),
    ('L5-EX',  5, 'Lesson 5 – Luyện đề Part 3 (3)', 'practice',    'L5'),
    ('L5-AT',  5, 'Lesson 5 – Actual Test 3',       'actual-test', None),
    ('BTVN18', 5, 'BTVN 18',                        'homework',    'BTVN18'),
    ('BTVN19', 5, 'BTVN 19',                        'homework',    'BTVN19'),
    ('L6-EX',  6, 'Lesson 6 – Luyện đề Part 4 (1)', 'practice',    'L6'),
    ('L6-AT',  6, 'Lesson 6 – Actual Test 1',       'actual-test', None),
    ('BTVN22', 6, 'BTVN 22',                        'homework',    'BTVN22'),
    ('BTVN23', 6, 'BTVN 23',                        'homework',    'BTVN23'),
    ('BTVN25', 6, 'BTVN 25',                        'homework',    'BTVN25'),
    ('L7-EX',  7, 'Lesson 7 – Luyện đề Part 4 (2)', 'practice',    'L7'),
    ('L7-AT',  7, 'Lesson 7 – Actual Test 2',       'actual-test', None),
    ('BTVN26', 7, 'BTVN 26',                        'homework',    'BTVN26'),
    ('BTVN27', 7, 'BTVN 27',                        'homework',    'BTVN27'),
    ('BTVN29', 7, 'BTVN 29',                        'homework',    'BTVN29'),
    ('L8-EX',  8, 'Lesson 8 – Luyện đề Part 4 (3)', 'practice',    'L8'),
    ('L8-AT',  8, 'Lesson 8 – Actual Test 3',       'actual-test', None),
    ('BTVN30', 8, 'BTVN 30',                        'homework',    'BTVN30'),
    ('BTVN31', 8, 'BTVN 31',                        'homework',    'BTVN31'),
    ('BTVN33', 8, 'BTVN 33',                        'homework',    'BTVN33'),
]

def opts(d):
    return [{'id': k, 'text': v} for k, v in sorted(d.items())]

def build():
    aks = {s['key']: s for s in split_sections(AK_FROM, AK_TO)}
    exs = {s['key']: s for s in split_exercises()}
    sets, warn = [], []

    # ---- Part 1 & 2 -------------------------------------------------
    for key, lesson, title, kind, photo_pages in P12_SETS:
        items = parse_p12(aks[key]['lines'])
        photos = [im for p in photo_pages for im in IMAGES.get(p, [])]
        qs = []
        for n, b in sorted(items[1].items()):
            img = None
            if photos:
                if n - 1 < len(photos):
                    img = copy_img(photos[n - 1]['src'], f"{key}-p1-{n}")
                else:
                    warn.append(f"{key} P1#{n}: no photo")
            qs.append({'id': f"{key}-p1-{n}", 'num': n, 'part': 1, 'options': opts(b['options']),
                       'correct': b['correct'], 'image': img})
        for n, b in sorted(items[2].items()):
            qs.append({'id': f"{key}-p2-{n}", 'num': n, 'part': 2, 'stem': b['stem'],
                       'options': opts(b['options']), 'correct': b['correct']})
        sets.append({'id': key, 'lesson': lesson, 'title': title, 'kind': kind,
                     'parts': [1, 2], 'hasAnswers': True, 'hasPhotos': bool(photos),
                     'questions': qs, 'groups': []})

    # ---- Part 3 & 4 -------------------------------------------------
    for exkey, lesson, title, kind, akkey in P34_SETS:
        stems = parse_stems(exs[exkey]['lines'])
        part = 3 if lesson <= 5 else 4
        groups = parse_transcripts(aks[akkey]['lines']) if akkey else []
        ansmap = {}
        for gi, g in enumerate(groups):
            for i, n in enumerate(range(g['qFrom'], g['qTo'] + 1)):
                ansmap[n] = (gi, g['answers'][i] if i < len(g['answers']) else None)
        # graphics: match a 'Look at the graphic' stem to the image above it
        gfx = {}
        for l in exs[exkey]['lines']:
            t = clean(l['text']); m = RE_QNUM.match(t)
            if not (m and re.search(r'Look at the graphic', t, re.I)): continue
            n = int(m.group(1))
            cands = [im for im in IMAGES.get(l['page'], []) if im['top'] < l['top']]
            if not cands:
                warn.append(f"{exkey} Q{n}: graphic not found"); continue
            side = [im for im in cands if abs(im['left'] - l['left']) < 200] or cands
            gfx[n] = copy_img(side[-1]['src'], f"{exkey}-g{n}")
        qs = []
        for n, q in sorted(stems.items()):
            gi, corr = ansmap.get(n, (None, None))
            qs.append({'id': f"{exkey}-{n}", 'num': n, 'part': part, 'stem': q['stem'],
                       'options': opts(q['options']), 'correct': corr,
                       'group': gi, 'image': gfx.get(n)})
        sets.append({'id': exkey, 'lesson': lesson, 'title': title, 'kind': kind,
                     'parts': [part], 'hasAnswers': bool(groups), 'hasPhotos': False,
                     'questions': qs,
                     'groups': [{'qFrom': g['qFrom'], 'qTo': g['qTo'], 'answers': g['answers'],
                                 'turns': g['turns']} for g in groups]})

    # ---- Lesson 1 warm-up (printed in the lesson body, no marked answers)
    for key, pgs, title in (('L1-WARM', (9, 10), 'Lesson 1 – Examination (khởi động)'),):
        lns = [l for p in pgs for l in P[p]]
        items = parse_p12(lns)
        qs = []
        photos = IMAGES.get(9, [])
        for n, b in sorted(items[1].items()):
            img = copy_img(photos[n - 1]['src'], f"{key}-p1-{n}") if n - 1 < len(photos) else None
            qs.append({'id': f"{key}-p1-{n}", 'num': n, 'part': 1, 'options': opts(b['options']),
                       'correct': None, 'image': img})
        for n, b in sorted(items[2].items()):
            qs.append({'id': f"{key}-p2-{n}", 'num': n, 'part': 2, 'stem': b['stem'],
                       'options': opts(b['options']), 'correct': None})
        sets.insert(0, {'id': key, 'lesson': 1, 'title': title, 'kind': 'warmup',
                        'parts': [1, 2], 'hasAnswers': False, 'hasPhotos': True,
                        'questions': qs, 'groups': []})
    return sets, warn

if __name__ == '__main__':
    sets, warn = build()
    os.makedirs(f"{REPO}/src/data", exist_ok=True)
    with open(f"{REPO}/src/data/lcBook.json", 'w', encoding='utf-8') as f:
        json.dump({'sets': sets}, f, ensure_ascii=False, separators=(',', ':'))
    nq = sum(len(s['questions']) for s in sets)
    ng = sum(len(s['groups']) for s in sets)
    print(f"sets={len(sets)} questions={nq} talkGroups={ng}")
    print(f"images -> {IMGDIR}: {len(os.listdir(IMGDIR))}")
    for w in warn: print("WARN:", w)
