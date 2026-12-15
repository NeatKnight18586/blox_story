#!/usr/bin/env python3
"""scripts/v2/icegiant-sheet4.py — Sunset Giant look-dev 4 (GIANT PROPORTIONS) review sheet, <= 1600 wide.
row 1: A1 front BEFORE (round 3) vs AFTER, head-unit ruler on both · row 2: ladder C at 390 (C3-final, R1..R5, each KEPT/DROPPED +
P/M pass counts) + C-final GRAYSCALE · row 3: B x3 · row 4: A x4 with the ruler. Ruler = horizontal lines every head unit h from the
floor (model sheet), labelled 1..N; the dashed line = standing height H (rest pose) with H/h.
  python3 scripts/v2/icegiant-sheet4.py --before <dir> --final <dir> --ladder review/sunset-giant/ladder4 --out review/sunset-giant
"""
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont, ImageOps

ap = argparse.ArgumentParser()
for k in ('--before', '--final', '--ladder', '--out'): ap.add_argument(k, required=True)
ap.add_argument('--gates-before', default=None); ap.add_argument('--gates', default='review/sunset-giant/gates4.json')
a = ap.parse_args()
W = 1600
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
except OSError: F = FB = ImageFont.load_default()
G = json.load(open(a.gates)); GB = json.load(open(a.gates_before or os.path.join(a.before, 'g.json')))
P = json.load(open('review/sunset-giant/prop4.json'))['steps']; R = json.load(open('review/sunset-giant/read4.json'))['steps']


def ruled(img, ruler, w):
    s = w / img.width; im = img.resize((w, round(img.height * s)), Image.LANCZOS).convert('RGB'); d = ImageDraw.Draw(im)
    for e in ruler:
        if e[0] == 'H':
            y = e[1] * s
            for x in range(0, w, 14): d.line([(x, y), (x + 7, y)], fill=(255, 210, 60), width=2)
            d.text((w - 118, y - 19), f'H = {e[2]} h', fill=(255, 210, 60), font=F); continue
        k, y = e[0], e[1] * s
        d.line([(0, y), (w, y)], fill=(255, 255, 255), width=1)
        if k: d.text((4, y + 1), str(k), fill=(255, 255, 255), font=F)
    return im


def fit(path, w):
    im = Image.open(path).convert('RGB'); return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def mcount(step): r = R[step]['read']; return sum(1 for k in r if k.startswith('M') and r[k]['pass'])


rows = []
# row 1
w1 = 420; b = ruled(Image.open(os.path.join(a.before, 'A1-front.png')), GB['A1-front']['ruler'], w1); f = ruled(Image.open(os.path.join(a.final, 'A1-front.png')), G['A1-front']['ruler'], w1)
r1 = Image.new('RGB', (W, b.height + 30), (24, 26, 30)); d = ImageDraw.Draw(r1)
x0 = (W - 2 * w1 - 40) // 2; r1.paste(b, (x0, 30)); r1.paste(f, (x0 + w1 + 40, 30))
pb, pf = P['BASELINE'], P['R3']
d.text((x0, 6), f"A1 BEFORE (round 3): {pb['P1']['headsTall']} heads · P {pb['passed']}/7", fill=(240, 240, 240), font=FB)
d.text((x0 + w1 + 40, 6), f"A1 AFTER (round 4): {pf['P1']['headsTall']} heads · P {pf['passed']}/7", fill=(240, 240, 240), font=FB)
rows.append(r1)
# row 2: ladder
lad = [('C3-final', 'C3-final.png', 'BASE', 'BASELINE'), ('R1 head', 'R1.png', 'KEPT*', 'R1'), ('R2 top-heavy', 'R2.png', 'KEPT', 'R2'), ('R3 hands+feet', 'R3.png', 'KEPT~', 'R3'),
       ('R4 legs', 'R4-dropped.png', 'DROPPED', 'R4-attempt2'), ('R5 tilt +3', 'R5-dropped.png', 'DROPPED', 'R5-attempt1')]
tw = W // 7; tiles = []
for name, fn, dec, ps in lad:
    im = fit(os.path.join(a.ladder, fn), tw - 6); step = {'BASELINE': 'C3-final'}.get(ps, ps)
    pt = P.get(ps, {}) if ps else {}; pp = pt.get('passed'); p1 = pt.get('P1', {}).get('headsTall')
    tiles.append((im, name, dec, f"P {pp if pp is not None else '-'}/7 · P1 {p1 if p1 else '-'}", f"M {mcount(step)}/7"))
gray = ImageOps.grayscale(fit(os.path.join(a.final, 'C-frame0.png'), tw - 6)).convert('RGB'); tiles.append((gray, 'C-final gray', '', f"P {pf['passed']}/7", f"M {mcount('R3')}/7"))
h2 = max(t[0].height for t in tiles) + 62; r2 = Image.new('RGB', (W, h2), (24, 26, 30)); d = ImageDraw.Draw(r2)
for i, (im, name, dec, l1, l2) in enumerate(tiles):
    x = i * tw + 3; r2.paste(im, (x, 0)); col = (120, 220, 120) if dec.startswith('KEPT') else (240, 110, 100) if dec == 'DROPPED' else (220, 220, 220)
    d.text((x, im.height + 2), f'{name} {dec}', fill=col, font=F); d.text((x, im.height + 21), l1, fill=(220, 220, 220), font=F); d.text((x, im.height + 40), l2, fill=(220, 220, 220), font=F)
rows.append(r2)
# row 3: B
bw = 360; Bs = [fit(os.path.join(a.final, f'{n}.png'), bw) for n in ('B1-neutral', 'B2-tired', 'B3-kind')]
r3 = Image.new('RGB', (W, Bs[0].height + 26), (24, 26, 30)); d = ImageDraw.Draw(r3); x0 = (W - 3 * bw - 40) // 2
for i, (im, n) in enumerate(zip(Bs, ('B1-neutral', 'B2-tired', 'B3-kind'))):
    rr = json.load(open(os.path.join(a.final, f'{n}.read.json'))); r3.paste(im, (x0 + i * (bw + 20), 0))
    d.text((x0 + i * (bw + 20), im.height + 4), f"{n} · M6 {'PASS' if rr['M6']['pass'] else 'FAIL'} (gap {rr['M6']['minGap']})", fill=(220, 220, 220), font=F)
rows.append(r3)
# row 4: A x4 + ruler
aw = W // 4 - 6; As = [ruled(Image.open(os.path.join(a.final, f'{n}.png')), G[n]['ruler'], aw) for n in ('A1-front', 'A2-34', 'A3-side', 'A4-back')]
r4 = Image.new('RGB', (W, As[0].height), (24, 26, 30))
for i, im in enumerate(As): r4.paste(im, (i * (aw + 6) + 3, 0))
rows.append(r4)
H = sum(r.height for r in rows) + 8 * (len(rows) - 1); sheet = Image.new('RGB', (W, H), (12, 12, 14)); y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height + 8
sheet.save(os.path.join(a.out, 'lookdev4.png')); print('lookdev4.png', sheet.size)
