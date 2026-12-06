#!/usr/bin/env python3
"""SEA-ROPE props sheet join: scripts/v2/searope-sheet.py --dir renders/sr --out review/sea-rope/props-sheet.png  (<= 1600 px; frames from scripts/v2/searope-sheet.js).
Rows: knot states ECU (perfect, lumpy, picked-open, slip x3, cut, figure-8) · rope twitch x3 · each prop in context on the stand-in fleet deck at dusk · one frame per wired spec key;
right: the phone-390 crop of the lumpy vs perfect pair. Also checks the stateless duplicate frames (DUP_*.png within 2/255 of their original) when present."""
import argparse, glob, json, os, sys
from PIL import Image, ImageDraw
ap = argparse.ArgumentParser(); ap.add_argument('--dir', default='renders/sr'); ap.add_argument('--out', default='review/sea-rope/props-sheet.png'); a = ap.parse_args()
order = ['k_perfect', 'k_lumpy', 'k_open', 'k_slip0', 'k_slip1', 'k_slip2', 'k_cut', 'k_fig8', 'tw0', 'tw1', 'tw2', 'p_pot', 'p_plank', 'p_hammock', 'p_net', 'p_line',
         's_tod', 's_fleet', 's_kraken', 's_under', 's_whirl', 's_clue']
lab = {'k_perfect': 'perfect', 'k_lumpy': 'lumpy', 'k_open': 'picked-open', 'k_slip0': 'slip 0.0s', 'k_slip1': 'slip 0.4s', 'k_slip2': 'slip 0.8s', 'k_cut': 'cut + frayed', 'k_fig8': 'figure-8', 'tw0': 'twitch rest', 'tw1': 'twitch 1', 'tw2': 'twitch 2',
       'p_pot': 'soup pot on line', 'p_plank': 'gangplank', 'p_hammock': 'hammock', 'p_net': 'net + baby', 'p_line': 'washing line', 's_tod': 'spec.tod night', 's_fleet': 'spec.fleet', 's_kraken': 'spec.kraken', 's_under': 'spec.under', 's_whirl': 'spec.whirl', 's_clue': 'spec.clue f0 (+wide)'}
TW, TH, COLS = 150, 267, 8
rows = (len(order) + COLS - 1) // COLS; W = TW * COLS + 390; Hh = max(rows * (TH + 12), 693 + 14)
sheet = Image.new('RGB', (W, Hh), (14, 14, 18)); d = ImageDraw.Draw(sheet); miss = []
for i, k in enumerate(order):
    f = os.path.join(a.dir, k + '.png')
    if not os.path.exists(f): miss.append(k); continue
    x, y = (i % COLS) * TW, (i // COLS) * (TH + 12); sheet.paste(Image.open(f).convert('RGB').resize((TW, TH), Image.LANCZOS), (x, y + 12)); d.text((x + 3, y + 1), lab[k], fill=(235, 235, 235))
pf = os.path.join(a.dir, 'pair.png')
if os.path.exists(pf): im = Image.open(pf).convert('RGB'); im = im.resize((390, round(im.height * 390 / im.width)), Image.LANCZOS); sheet.paste(im, (TW * COLS, 14)); d.text((TW * COLS + 3, 1), 'phone 390: lumpy (right) vs perfect (left)', fill=(235, 235, 235))
else: miss.append('pair')
os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out); print(a.out, sheet.size, 'missing:', miss)
dup = []
for f in glob.glob(os.path.join(a.dir, 'DUP_*.png')):
    o = os.path.join(a.dir, os.path.basename(f)[4:])   # same frame rendered after a seek elsewhere: pixel max |diff| <= 2/255 (renderer noise floor; the knot / prop geometry itself is bit-identical, tests/v2/knots.test.js)
    mx = 99
    if os.path.exists(o): from PIL import ImageChops; mx = max(ImageChops.difference(Image.open(f).convert('RGB'), Image.open(o).convert('RGB')).getextrema(), key=lambda e: e[1])[1]
    dup.append((os.path.basename(f), mx <= 2, mx))
n = len(glob.glob(os.path.join(a.dir, '*.png'))); print('frames rendered:', n, 'stateless dup:', dup)
sys.exit(0 if not miss and all(ok for _, ok, _m in dup) and n >= len(order) else 1)
