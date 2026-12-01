#!/usr/bin/env python3
"""scripts/v2/deer-sheet.py — THE DEER sheet (E2-A1b) from renders/deer/*.png (scripts/v2/deer-sheet.js) → review/99nights/deer-sheet.png (≤ 1600 px).
Rows: turntable day + night (front / 3/4 / side / back) · silhouettes at 390 px (v1 vs v2 at 3/4, v2 side) + eyes ECU red → 3 transition frames → gold ·
scale lineup (Deer, hero, Lulu, Kevin) + carry with Lulu + hero POV (kid eye height) + eyes only in the dark + stalkWalk 4-frame strip.
v1's silhouette mask is review/99nights/deer-v1-mask.png (kept from the E2-A1 sheet).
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

def mask(shown, hidden):
    a, b = img('day', shown), img('day', hidden)
    dark = a.convert('L').point(lambda v: 255 if v < 14 else 0)   # the unlit body is pure black; its ground shadow is not
    d = ImageChops.multiply(ImageChops.difference(a, b).convert('L').point(lambda v: 255 if v > 18 else 0), dark)
    d = ImageChops.lighter(d, ImageChops.difference(a, b).convert('L').point(lambda v: 255 if v > 120 else 0)).filter(ImageFilter.MedianFilter(3))   # + the glowing eyes
    return d.crop(d.getbbox())

def silhouette(m, h=390):
    s = Image.new('RGB', m.size, (255, 255, 255)); s.paste((0, 0, 0), mask=m)
    s = s.resize((max(1, round(s.width * h / s.height)), h), Image.NEAREST)
    pad = Image.new('RGB', (s.width + 16, h), (255, 255, 255)); pad.paste(s, (8, 0)); return pad

v1 = Image.open('review/99nights/deer-v1-mask.png').convert('L')
rows = [
    [(f'{sc} {nm}', fit(img(sc, f'{sc} {key}'), 340)) for sc in ['day', 'night'] for nm, key in [('front', 'front'), ('3/4', 'threeQ'), ('side', 'side'), ('back', 'back')]],
    [('v1 3/4 (390 px)', silhouette(v1)), ('v2 3/4 (390 px)', silhouette(mask('sil shown', 'sil hidden'))), ('v2 side (390 px)', silhouette(mask('sil side', 'sil side hidden')))]
    + [(lab, fit(img('night', lab), 390, (.3, .1, 1.0, .62))) for lab in ['eyes red', 'eyes 0.5 s', 'eyes 1.0 s', 'eyes 1.5 s', 'eyes gold']],
    [('scale: Deer, hero, Lulu, Kevin', fit(img('day', 'scale lineup'), 420, (0, .04, 1, 1))), ('carry Lulu', fit(img('night', 'carry Lulu'), 420, (.05, 0, .95, 1))),
     ('hero POV (kid eye height)', fit(img('night', 'hero POV (kid eye height)'), 420)), ('eyes only (unlit)', fit(img('night', 'eyes only (unlit)'), 420, (.05, 0, .95, 1)))]
    + [(f'stalkWalk {i}', fit(img('day', f'stalkWalk {i}'), 420, (.12, .0, .88, 1))) for i in range(1, 5)],
]
laid = []
for row in rows:
    tw = sum(im.width for _, im in row) + GAP * (len(row) - 1)
    k = min(1.0, (W - 2 * GAP) / tw)
    laid.append([(lab, im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)) for lab, im in row])
H = sum(max(im.height for _, im in row) + LAB + GAP for row in laid) + GAP + 22
sheet = Image.new('RGB', (W, H), BG); dr = ImageDraw.Draw(sheet)
dr.text((GAP, 4), 'THE DEER v2 (creature6, E2-A1b) - 4x hero - turntable day/night - silhouettes v1 vs v2 - eyes red -> gold (2.0 s) - scale - carry - hero POV - eyes only - stalkWalk', fill=(235, 235, 235))
y = 22
for row in laid:
    x = GAP
    for lab, im in row:
        dr.text((x + 2, y), lab, fill=(220, 220, 220)); sheet.paste(im, (x, y + LAB)); x += im.width + GAP
    y += max(im.height for _, im in row) + LAB + GAP
sheet.save(out)
print(out, sheet.size)
