#!/usr/bin/env python3
"""scripts/v2/deer-sheet.py — THE DEER sheet (E2-A1g wendigo-style redesign) from renders/deer/*.png (scripts/v2/deer-sheet.js) → review/99nights/deer-sheet.png (≤ 1600 px).
Row 1: solid-black silhouettes at 390 px (front, 3/4, side; whole creature, 10 % margin above the antlers).
Row 2: NIGHT: (a) wide at the firelight edge, Lulu for scale · (b) the skull fills the frame, red eyes, firelit from below · (c) eyes only
in the dark · (d) gold eyes carrying Lulu (centred two-shot). Row 3: day turntable front / 3/4 / side / back. Labels on the border only.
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
    cr, _, cb = a.split(); hot = ImageChops.subtract(cr, cb).point(lambda v: 255 if v > 40 else 0)   # the red glow + its halo (red-dominant, changed)
    box = d.getbbox(); hot = ImageChops.multiply(hot, ImageChops.difference(a, b).convert('L').point(lambda v: 255 if v > 8 else 0)); keep = Image.new('L', d.size, 0); keep.paste(255, box)
    d = ImageChops.lighter(d, ImageChops.multiply(hot, keep))   # only inside the body's own box (never the campfire flicker)
    d = d.crop(d.getbbox()); p = Image.new('L', (d.width + 2, d.height + 2), 0); p.paste(d, (1, 1)); ImageDraw.floodfill(p, (0, 0), 128)
    lim = d.width * d.height * .004   # only SMALL interior holes (the glowing sockets) are body; real gaps (between the legs) stay open
    while True:
        bb = p.point(lambda v: 255 if v == 0 else 0).getbbox()
        if not bb: break
        q = next((x, y) for y in range(bb[1], bb[3]) for x in range(bb[0], bb[2]) if p.getpixel((x, y)) == 0)
        n0 = p.histogram()[60]; ImageDraw.floodfill(p, q, 60); area = p.histogram()[60] - n0
        if area < lim: ImageDraw.floodfill(p, q, 255)
        else: ImageDraw.floodfill(p, q, 128)
    return p.point(lambda v: 0 if v == 128 else 255).crop((1, 1, d.width + 1, d.height + 1))

def silhouette(m, h=390):
    mt, ms = round(m.height * .10), round(m.height * .06)   # 10 % margin above the antlers, a little at the sides / feet
    s = Image.new('RGB', (m.width + 2 * ms, m.height + mt + ms // 2), (255, 255, 255)); s.paste((0, 0, 0), (ms, mt), mask=m)
    return s.resize((max(1, round(s.width * h / s.height)), h), Image.LANCZOS)

n2 = n3 = 316   # 9:16 panels; keeps the sheet ≤ 1600 px tall
rows = [
    [(f'silhouette {v} (390 px)', silhouette(mask(f'sil {v}', f'sil {v} hidden'))) for v in ['front', '3/4', 'side']],
    [(lab, fitw(img('night', key), n2)) for lab, key in [('(a) wide, firelight edge, Lulu', '(a) wide 32 studs'), ('(b) skull fills frame, firelit', '(b) skull ECU'),
                                                         ('(c) eyes only (dark)', '(c) eyes only (dark)'), ('(d) gold eyes, carrying Lulu', '(d) gold eyes, carrying Lulu')]],
    [(f'day {v}', fitw(img('day', f'day {v}'), n3)) for v in ['front', '3/4', 'side', 'back']],
]
H = sum(LAB + max(im.height for _, im in r) + GAP for r in rows)
sheet = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(sheet); y = 0
for r in rows:
    x = 0
    for lab, im in r:
        d.text((x + 3, y + 2), lab, fill=(220, 220, 220)); sheet.paste(im, (x, y + LAB)); x += im.width + GAP
    y += LAB + max(im.height for _, im in r) + GAP
assert sheet.width <= 1600 and sheet.height <= 1600, sheet.size
sheet.save(out); print(out, sheet.size)
