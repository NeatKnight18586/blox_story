#!/usr/bin/env python3
"""scripts/v2/deer-sheet.py — THE DEER sheet (E2-A1) from renders/deer/*.png (scripts/v2/deer-sheet.js) → review/99nights/deer-sheet.png (≤ 1600 px).
Rows: turntable day + night (front / 3/4 / side / back) · solid-black silhouette at 390 px + eyes ECU red → 3 transition frames → gold ·
scale lineup (Deer, hero, Lulu, Kevin) + carry with Lulu + eyes only in the dark + stalkWalk 4-frame strip.
  python3 scripts/v2/deer-sheet.py [--out review/99nights/deer-sheet.png]"""
import json, sys
from PIL import Image, ImageDraw, ImageChops, ImageFilter

R = 'renders/deer'
P = json.load(open('engine/fixtures/deer/panels.json'))
out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'review/99nights/deer-sheet.png'
F = {sc: {lab: f for lab, f in P[sc]} for sc in P}
img = lambda sc, lab: Image.open(f'{R}/{sc}-{F[sc][lab]}.png').convert('RGB')
W, GAP, LAB, BG = 1600, 6, 16, (24, 24, 28)

def fit(im, h, crop=None):
    if crop:  # crop = (x0, y0, x1, y1) fractions
        w0, h0 = im.size; im = im.crop((int(crop[0] * w0), int(crop[1] * h0), int(crop[2] * w0), int(crop[3] * h0)))
    return im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS)

def silhouette(h=390):
    a, b = img('day', 'sil shown'), img('day', 'sil hidden')
    dark = a.convert('L').point(lambda v: 255 if v < 14 else 0)   # the unlit body is pure black; its ground shadow is not
    d = ImageChops.multiply(ImageChops.difference(a, b).convert('L').point(lambda v: 255 if v > 18 else 0), dark)
    d = ImageChops.lighter(d, ImageChops.difference(a, b).convert('L').point(lambda v: 255 if v > 120 else 0)).filter(ImageFilter.MedianFilter(3))   # + the glowing eyes
    box = d.getbbox(); m = d.crop(box)
    s = Image.new('RGB', m.size, (255, 255, 255)); s.paste((0, 0, 0), mask=m)
    s = s.resize((max(1, round(s.width * h / s.height)), h), Image.NEAREST)
    pad = Image.new('RGB', (s.width + 24, h), (255, 255, 255)); pad.paste(s, (12, 0)); return pad

rows = [
    [('day front', fit(img('day', 'day front'), 340)), ('day 3/4', fit(img('day', 'day threeQ'), 340)), ('day side', fit(img('day', 'day side'), 340)), ('day back', fit(img('day', 'day back'), 340)),
     ('night front', fit(img('night', 'night front'), 340)), ('night 3/4', fit(img('night', 'night threeQ'), 340)), ('night side', fit(img('night', 'night side'), 340)), ('night back', fit(img('night', 'night back'), 340))],
    [('silhouette 390 px', silhouette(390))] + [(lab, fit(img('night', lab), 390, (.08, .12, .92, .62))) for lab in ['eyes red', 'eyes 0.5 s', 'eyes 1.0 s', 'eyes 1.5 s', 'eyes gold']],
    [('scale: Deer, hero, Lulu, Kevin', fit(img('day', 'scale lineup'), 400, (0, .12, 1, .95))), ('carry Lulu', fit(img('night', 'carry Lulu'), 400, (.1, .05, .9, .85))),
     ('eyes only (unlit)', fit(img('night', 'eyes only (unlit)'), 400, (.1, .02, .9, .92)))] + [(f'stalkWalk {i}', fit(img('day', f'stalkWalk {i}'), 400, (.36, .0, 1.0, .92))) for i in range(1, 5)],
]
# scale each row to the sheet width
laid = []
for row in rows:
    tw = sum(im.width for _, im in row) + GAP * (len(row) - 1)
    k = min(1.0, (W - 2 * GAP) / tw)
    laid.append([(lab, im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)) for lab, im in row])
H = sum(max(im.height for _, im in row) + LAB + GAP for row in laid) + GAP + 22
sheet = Image.new('RGB', (W, H), BG); dr = ImageDraw.Draw(sheet)
dr.text((GAP, 4), 'THE DEER (creature6, E2-A1) - turntable day/night - silhouette - eyes red -> gold (2.0 s) - scale - carry - eyes only - stalkWalk', fill=(235, 235, 235))
y = 22
for row in laid:
    x = GAP
    for lab, im in row:
        dr.text((x + 2, y), lab, fill=(220, 220, 220)); sheet.paste(im, (x, y + LAB)); x += im.width + GAP
    y += max(im.height for _, im in row) + LAB + GAP
sheet.save(out)
print(out, sheet.size)
