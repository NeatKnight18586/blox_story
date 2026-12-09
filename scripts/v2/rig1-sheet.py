#!/usr/bin/env python3
"""scripts/v2/rig1-sheet.py — RIG-1 look-dev sheet (THE LAST FLOOR): the 14 tiles of scripts/v2/rig1.js on one sheet ≤ 1600 px (5 × 3, 300 × 533 tiles),
tile numbers only in a corner badge (no labels on people / objects), a gate dot (green = every gate PASS, red = a gate FAILED, grey = not rendered),
and slot 15 = the numbers panel. lookmetrics (scripts/v2/lookmetrics.py `metrics`, the Volze V1 bands: luma .38–.62, RMS .17–.26, colourfulness 28–60)
on EVERY tile is written into the gates json (`look` per tile) — measured, never tuned per tile (LESSONS 8).
  python3 scripts/v2/rig1-sheet.py --dir renders/rig1 --gates review/last-floor/rig1-gates.json --out review/last-floor/rig1-sheet.png
"""
import argparse, json, os, sys
import cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lookmetrics import metrics  # noqa: E402
V1 = {'luma': (.38, .62), 'rms_contrast': (.17, .26), 'colourfulness': (28, 60)}

ap = argparse.ArgumentParser(); ap.add_argument('--dir'); ap.add_argument('--gates'); ap.add_argument('--out'); a = ap.parse_args()
G = json.load(open(a.gates)); TW, TH, C, R = 300, 533, 5, 3
sheet = Image.new('RGB', (TW * C, TH * R), (24, 24, 24)); dr = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
except Exception: font = small = ImageFont.load_default()
ids = [f'T{i}' for i in range(1, 15)]; by = {t['id']: t for t in G['tiles']}; lines = []
for k, tid in enumerate(ids):
    x, y = (k % C) * TW, (k // C) * TH; t = by.get(tid, {}); f = os.path.join(a.dir, tid + '.png')
    if os.path.exists(f):
        im = Image.open(f).convert('RGB'); sheet.paste(im.resize((TW, TH), Image.LANCZOS), (x, y))
        m = metrics(cv2.imread(f)); t['look'] = {k2: round(float(v), 3) for k2, v in m.items()}
        t['look']['v1'] = {k2: bool(lo <= m[k2] <= hi) for k2, (lo, hi) in V1.items()}; t['look']['v1pass'] = bool(all(t['look']['v1'].values()))
        ok = t.get('gate', {}).get('pass'); col = (40, 200, 90) if ok else (220, 50, 40)
    else: col = (130, 130, 130); dr.text((x + 20, y + TH // 2), (t.get('skipped') or t.get('error') or 'not rendered')[:40], fill=(230, 230, 230), font=small)
    dr.rectangle([x + 6, y + 6, x + 58, y + 34], fill=(0, 0, 0)); dr.text((x + 11, y + 8), tid, fill=(255, 255, 255), font=font); dr.ellipse([x + 64, y + 12, x + 80, y + 28], fill=col)
    g = t.get('gate', {}); L = t.get('look', {})
    lines.append(f"{tid} {'PASS' if g.get('pass') else 'FAIL' if g else '----'} cov {g.get('vis', {}).get('coverage', '-')} un {g.get('vis', {}).get('unoccluded', '-')} L{L.get('luma', 0):.2f} C{L.get('rms_contrast', 0):.2f} F{L.get('colourfulness', 0):.0f}{'' if L.get('v1pass') else ' V1x' if L else ''}")
x, y = 4 * TW, 2 * TH; dr.rectangle([x, y, x + TW, y + TH], fill=(16, 16, 16))
for i, l in enumerate(lines): dr.text((x + 6, y + 8 + i * 17), l, fill=(220, 220, 220), font=small)
dr.text((x + 6, y + 8 + 15 * 17), 'gate: cov/unocc/clear/whole/shadow', fill=(150, 150, 150), font=small); dr.text((x + 6, y + 8 + 16 * 17), 'look: luma / RMS / colourfulness (V1)', fill=(150, 150, 150), font=small)
os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out)
G['look'] = {'v1Bands': V1, 'tilesV1Pass': sum(1 for t in G['tiles'] if t.get('look', {}).get('v1pass')), 'tilesMeasured': sum(1 for t in G['tiles'] if 'look' in t)}
json.dump(G, open(a.gates, 'w'), indent=1); print('sheet', a.out, sheet.size, 'V1 pass', G['look']['tilesV1Pass'], '/', G['look']['tilesMeasured']); print('\n'.join(lines))
