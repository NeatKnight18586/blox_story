#!/usr/bin/env python3
"""scripts/v2/rig3-sheet.py — RIG-3 look-dev sheet (THE LAST FLOOR): 5 × 3 tiles of 300 × 533 = 1500 × 1599 (≤ 1600 px).
Slot 1 = the owner-approved golden hero still (review/golden/baseline/G2_volzeCU.png), slot 2 = the RIG-2 D tile (review/last-floor/rig2-tiles/D.png,
the hero without the Face Pack) right before T1 (the beanie hero CU WITH the Face Pack); T1–T12 = scripts/v2/rig3.js; slot 15 = the numbers panel.
Tile ids only in a corner badge (no labels on people / objects), a gate dot (green = every gate PASS, red = a gate FAILED, grey = not rendered).
lookmetrics (scripts/v2/lookmetrics.py `metrics`, V1 bands luma .38–.62, RMS .17–.26, colourfulness 28–60) on EVERY tile and on the golden still,
written into the gates json (`look` per tile, `goldenLook`) — measured, never tuned per tile (LESSONS 8).
  python3 scripts/v2/rig3-sheet.py --dir renders/rig3 --gates review/last-floor/rig3-gates.json --golden review/golden/baseline/G2_volzeCU.png --prev review/last-floor/rig2-tiles/D.png --out review/last-floor/rig3-sheet.png --v1 guide
"""
import argparse, json, os, sys
import cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lookmetrics import metrics  # noqa: E402
V1 = {'luma': (.38, .62), 'rms_contrast': (.17, .26), 'colourfulness': (28, 60)}

ap = argparse.ArgumentParser(); ap.add_argument('--dir'); ap.add_argument('--gates'); ap.add_argument('--golden'); ap.add_argument('--prev'); ap.add_argument('--out'); ap.add_argument('--v1', choices=['gate', 'guide'], default='gate', help='guide = look-dev sheet: V1 shown, never blocks (lookmetrics --guide)'); a = ap.parse_args()
G = json.load(open(a.gates)); TW, TH, C, R = 300, 533, 5, 3
sheet = Image.new('RGB', (TW * C, TH * R), (24, 24, 24)); dr = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10)
except Exception: font = small = ImageFont.load_default()

def look(f):
    m = metrics(cv2.imread(f)); L = {k: round(float(v), 3) for k, v in m.items()}
    L['v1'] = {k: bool(lo <= m[k] <= hi) for k, (lo, hi) in V1.items()}; L['v1pass'] = bool(all(L['v1'].values())); L['v1mode'] = a.v1; return L
V1X = ' V1 guide' if a.v1 == 'guide' else ' V1x'   # guide: the miss is shown as a note, never as a failure

def badge(x, y, txt, col):
    w = 14 + 11 * len(txt); dr.rectangle([x + 5, y + 5, x + 5 + w, y + 30], fill=(0, 0, 0)); dr.text((x + 10, y + 7), txt, fill=(255, 255, 255), font=font)
    if col: dr.ellipse([x + 10 + w, y + 10, x + 26 + w, y + 26], fill=col)

def paste(f, k):
    x, y = (k % C) * TW, (k // C) * TH; im = Image.open(f).convert('RGB'); s = min(TW / im.width, TH / im.height); w, h = round(im.width * s), round(im.height * s)
    sheet.paste(im.resize((w, h), Image.LANCZOS), (x + (TW - w) // 2, y + (TH - h) // 2)); return x, y

by = {t['id']: t for t in G['tiles']}; lines = []
if a.golden and os.path.exists(a.golden):
    x, y = paste(a.golden, 0); badge(x, y, 'G2', None); G['goldenLook'] = look(a.golden); L = G['goldenLook']
    lines.append(f"G2 golden  L{L['luma']:.2f} C{L['rms_contrast']:.2f} F{L['colourfulness']:.0f}{'' if L['v1pass'] else V1X}")
else: x, y = 0, 0; dr.text((x + 20, y + TH // 2), 'golden G2 missing', fill=(230, 230, 230), font=small)
if a.prev and os.path.exists(a.prev):
    x, y = paste(a.prev, 1); badge(x, y, 'R2 D', None); L = look(a.prev); lines.append(f"R2 D (no pack)  L{L['luma']:.2f} C{L['rms_contrast']:.2f} F{L['colourfulness']:.0f}")
for k, tid in enumerate([f'T{i}' for i in range(1, 13)]):
    k += 1
    t = by.get(tid, {}); f = os.path.join(a.dir, tid + '.png')
    if os.path.exists(f):
        x, y = paste(f, k + 1); t['look'] = look(f); ok = t.get('gate', {}).get('pass'); col = (40, 200, 90) if ok else (220, 50, 40)
    else:
        x, y = ((k + 1) % C) * TW, ((k + 1) // C) * TH; col = (130, 130, 130); dr.text((x + 16, y + TH // 2), (t.get('skipped') or t.get('error') or 'not rendered')[:38], fill=(230, 230, 230), font=small)
    badge(x, y, tid, col); g = t.get('gate', {}); L = t.get('look', {})
    extra = (' fog ' + ('ok' if g['fog']['pass'] else 'HOT')) if 'fog' in g else (' sh %.2f' % g['shadow']['share']) if 'shadow' in g else ''
    extra += (' dr %.2f' % g['dressed']['clothShare']) if g.get('dressed', {}).get('inFrame') else ''
    extra += (' w %.2f' % g['wide']['stalkW']) if 'wide' in g else ''
    lines.append(f"{tid} {'PASS' if g.get('pass') else 'FAIL' if g else '----'} cov {g.get('vis', {}).get('coverage', '-')} un {g.get('vis', {}).get('unoccluded', '-')}{extra} "
                 f"L{L.get('luma', 0):.2f} C{L.get('rms_contrast', 0):.2f} F{L.get('colourfulness', 0):.0f}{'' if L.get('v1pass') else V1X if L else ''}")
x, y = 4 * TW, 2 * TH; dr.rectangle([x, y, x + TW, y + TH], fill=(16, 16, 16))
for i, l in enumerate(lines): dr.text((x + 5, y + 6 + i * 15), l, fill=(220, 220, 220), font=small)
hf = G.get('info', {}).get('heroFace', {}); gv = G.get('info', {}).get('giant', {}).get('v2', {})
foot = [f"hero {hf.get('cast')}: pack {hf.get('packActive')} faceY {hf.get('faceY')}", f"V1: {a.v1} (look-dev: shown, never blocks)",
        'gate: cov/unocc/clear/whole/wide/dressed/shadow/fog', 'look: luma / RMS / colourfulness (V1)']
for i, l in enumerate(foot): dr.text((x + 5, y + 6 + (len(lines) + 1 + i) * 15), l, fill=(150, 150, 150), font=small)
os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out)
G['look'] = {'v1Bands': V1, 'tilesV1Pass': sum(1 for t in G['tiles'] if t.get('look', {}).get('v1pass')), 'tilesMeasured': sum(1 for t in G['tiles'] if 'look' in t)}
json.dump(G, open(a.gates, 'w'), indent=1); print('sheet', a.out, sheet.size, 'V1 pass', G['look']['tilesV1Pass'], '/', G['look']['tilesMeasured']); print('\n'.join(lines))
