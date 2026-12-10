#!/usr/bin/env python3
"""scripts/v2/hookworld-sheet.py — HOOK-WORLD look-dev sheet (THE LAST FLOOR): 5 × 3 tiles of 300 × 533 = 1500 × 1599 (≤ 1600 px).
W1–W6 = the row-1 ladder wide with Roots town candidates 1–6 (same shot-kit camera, the new volume clouds + real grass + mud), W7 = the row-3 rise mid-shot
(just below the Mist tier), W8 = the ground-level detail at the hero's feet, W9 = the RIG-3 T2 camera with the new look, slot 10 = the RIG-3 T2 still itself
(review/last-floor/rig3-tiles/T2.png: the before), slots 11–15 = the numbers. Tile ids only in a corner badge (no labels on people / objects); a gate dot
(green = every gate PASS, red = a gate FAILED, grey = not rendered). lookmetrics (V1 bands) on every tile as a GUIDE on this look-dev sheet (owner RIG-2).
  python3 scripts/v2/hookworld-sheet.py --dir renders/hookworld --gates review/last-floor/hookworld-gates.json --before review/last-floor/rig3-tiles/T2.png --out review/last-floor/hookworld-sheet.png
"""
import argparse, json, os, sys
import cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lookmetrics import metrics  # noqa: E402
V1 = {'luma': (.38, .62), 'rms_contrast': (.17, .26), 'colourfulness': (28, 60)}
ap = argparse.ArgumentParser(); ap.add_argument('--dir'); ap.add_argument('--gates'); ap.add_argument('--before'); ap.add_argument('--out'); a = ap.parse_args()
G = json.load(open(a.gates)); TW, TH, C, R = 300, 533, 5, 3
sheet = Image.new('RGB', (TW * C, TH * R), (24, 24, 24)); dr = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10)
except Exception: font = small = ImageFont.load_default()
def look(f):
    m = metrics(cv2.imread(f)); L = {k: round(float(v), 3) for k, v in m.items()}
    L['v1'] = {k: bool(lo <= m[k] <= hi) for k, (lo, hi) in V1.items()}; L['v1pass'] = bool(all(L['v1'].values())); L['v1mode'] = 'guide'; return L
def badge(x, y, txt, col):
    w = 14 + 11 * len(txt); dr.rectangle([x + 5, y + 5, x + 5 + w, y + 30], fill=(0, 0, 0)); dr.text((x + 10, y + 7), txt, fill=(255, 255, 255), font=font)
    if col: dr.ellipse([x + 10 + w, y + 10, x + 26 + w, y + 26], fill=col)
def paste(f, k):
    x, y = (k % C) * TW, (k // C) * TH; im = Image.open(f).convert('RGB'); s = min(TW / im.width, TH / im.height); w, h = round(im.width * s), round(im.height * s)
    sheet.paste(im.resize((w, h), Image.LANCZOS), (x + (TW - w) // 2, y + (TH - h) // 2)); return x, y
by = {t['id']: t for t in G['tiles']}; lines = []
for k, tid in enumerate([f'W{i}' for i in range(1, 10)]):
    t = by.get(tid, {}); f = os.path.join(a.dir, tid + '.png')
    if os.path.exists(f): x, y = paste(f, k); t['look'] = look(f); col = (40, 200, 90) if t.get('gate', {}).get('pass') else (220, 50, 40)
    else: x, y = (k % C) * TW, (k // C) * TH; col = (130, 130, 130); dr.text((x + 12, y + TH // 2), (t.get('skipped') or t.get('error') or 'not rendered')[:46], fill=(230, 230, 230), font=small)
    badge(x, y, tid, col); g = t.get('gate', {}); L = t.get('look', {}); e = t.get('extra', {})
    fails = [n for n, v in g.items() if isinstance(v, dict) and v.get('pass') is False]
    s = f"{tid} {'PASS' if g.get('pass') else 'FAIL ' + ','.join(fails) if g else '----'}"
    if 'wide' in g: s += f" w{g['wide']['stalkW']:.2f} hero{g['wide']['heroH']:.2f}"
    if 'town' in g: s += f" townH{g['town']['screenH']:.2f}"
    if 'kcloud' in g and 'clear' in g['kcloud']: s += f" cc{g['kcloud']['clear']}"
    if 'white' in g: s += f" wh{g['white']['share']:.2f}"
    if L: s += f"  L{L['luma']:.2f} C{L['rms_contrast']:.2f} F{L['colourfulness']:.0f}{'' if L['v1pass'] else ' V1 guide'}"
    lines.append(s)
if a.before and os.path.exists(a.before):
    x, y = paste(a.before, 9); badge(x, y, 'RIG3 T2', None); L = look(a.before); G['beforeLook'] = L
    lines.append(f"RIG-3 T2 (before)  L{L['luma']:.2f} C{L['rms_contrast']:.2f} F{L['colourfulness']:.0f}")
x, y = 0, 2 * TH; dr.rectangle([x, y, x + 5 * TW, y + TH], fill=(16, 16, 16))
info = G.get('info', {}); towns = info.get('towns') or []
foot = ['W1–W6 town candidates (Creator Store, untouched, native studs):'] + [f"  W{i + 1}: {t['id']} {str(t.get('name', ''))[:44]}  {t['size']}" if t else f'  W{i + 1}: missing' for i, t in enumerate(towns)]
foot += ['', f"clouds {info.get('clouds')} (parts/cloudvol.js)  grass {json.dumps(info.get('grass'))[:70]}  ground {info.get('lastfloor_meadow_real')}  mud {info.get('lastfloor_mud')}",
         f"hdri {info.get('hdri', {}).get('id')}  sky ambient {info.get('skyAmb', {}).get('top')}  hero pack {info.get('heroFace', {}).get('packActive')}",
         'gates: vis (subject cov / unocc), clear >= 2, whole hero in frame, wide (stalk width .25-.45, hero >= 1/6), town (screen height <= .15),',
         '       kcloud (camera >= 2 studs outside every cloud envelope), white (near-white share <= .30), kit (shot-kit solve + deoccluder). V1 = guide.']
for i, l in enumerate(lines): dr.text((x + 8, y + 8 + i * 15), l, fill=(225, 225, 225), font=small)
for i, l in enumerate(foot): dr.text((x + 8, y + 8 + (len(lines) + 1 + i) * 15), l, fill=(160, 160, 160), font=small)
os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out)
G['look'] = {'v1Bands': V1, 'mode': 'guide', 'tilesV1Pass': sum(1 for t in G['tiles'] if t.get('look', {}).get('v1pass')), 'tilesMeasured': sum(1 for t in G['tiles'] if 'look' in t)}
json.dump(G, open(a.gates, 'w'), indent=1); print('sheet', a.out, sheet.size); print('\n'.join(lines))
