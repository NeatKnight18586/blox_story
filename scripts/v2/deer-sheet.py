#!/usr/bin/env python3
"""scripts/v2/deer-sheet.py — THE DEER sheet (E2-A1d final design) from renders/deer/*.png (scripts/v2/deer-sheet.js) → review/99nights/deer-sheet.png (≤ 1600 px).
Row 1: solid-black silhouettes at 390 px (front, 3/4, side; whole creature, 10 % margin above the antlers).
Row 2: NIGHT staged at kid eye height (3.2) with a 24 mm lens: (a) wide 32 studs out, Lulu foreground · (b) headLower: the skull 3 studs
from Lulu's face · (c) eyes only in the dark · (d) gold eyes, head tilted, carrying Lulu.
Row 3: day turntable front / 3/4 / side / back + stalkWalk 4 frames.
  python3 scripts/v2/deer-sheet.py [--out review/99nights/deer-sheet.png]"""
import json, sys
from PIL import Image, ImageDraw, ImageChops, ImageFilter

R = 'renders/deer'
P = json.load(open('engine/fixtures/deer/panels.json'))
out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'review/99nights/deer-sheet.png'
F = {sc: {lab: f for lab, f in P[sc]} for sc in P}
img = lambda sc, lab: Image.open(f'{R}/{sc}-{F[sc][lab]}.png').convert('RGB')
W, GAP, LAB, BG = 1600, 6, 16, (24, 24, 28)

def fitw(im, w):
    return im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)

def mask(shown, hidden):
    a, b = img('day', shown), img('day', hidden)
    dark = a.convert('L').point(lambda v: 255 if v < 14 else 0)   # the unlit body is pure black; its ground shadow is not
    d = ImageChops.multiply(ImageChops.difference(a, b).convert('L').point(lambda v: 255 if v > 18 else 0), dark)
    d = ImageChops.lighter(d, ImageChops.difference(a, b).convert('L').point(lambda v: 255 if v > 120 else 0)).filter(ImageFilter.MedianFilter(3))   # + the glowing eyes
    return d.crop(d.getbbox())

def silhouette(m, h=390):
    mt, ms = round(m.height * .10), round(m.height * .06)   # 10 % margin above the antlers, a little at the sides / feet
    s = Image.new('RGB', (m.width + 2 * ms, m.height + mt + ms // 2), (255, 255, 255)); s.paste((0, 0, 0), (ms, mt), mask=m)
    return s.resize((max(1, round(s.width * h / s.height)), h), Image.LANCZOS)

n2 = (W - 3 * GAP) // 4
n3 = (W - 7 * GAP) // 8
rows = [
    [(f'silhouette {v} (390 px)', silhouette(mask(f'sil {v}', f'sil {v} hidden'))) for v in ['front', '3/4', 'side']],
    [(lab, fitw(img('night', key), n2)) for lab, key in [('(a) wide, 32 studs, lens 3.2 high', '(a) wide 32 studs'), ('(b) headLower: skull 3 studs from Lulu', '(b) headLower'),
                                                         ('(c) eyes only (dark)', '(c) eyes only (dark)'), ('(d) gold eyes, tilt, carrying Lulu', '(d) gold eyes, carrying Lulu')]],
    [(f'day {v}', fitw(img('day', f'day {v}'), n3)) for v in ['front', '3/4', 'side', 'back']] + [(f'stalkWalk {i}', fitw(img('day', f'stalkWalk {i}'), n3)) for i in range(1, 5)],
]
H = sum(LAB + max(im.height for _, im in r) + GAP for r in rows)
sheet = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(sheet); y = 0
for r in rows:
    x = 0
    for lab, im in r:
        d.text((x + 3, y + 2), lab, fill=(220, 220, 220)); sheet.paste(im, (x, y + LAB)); x += im.width + GAP
    y += LAB + max(im.height for _, im in r) + GAP
sheet.save(out); print(out, sheet.size)
