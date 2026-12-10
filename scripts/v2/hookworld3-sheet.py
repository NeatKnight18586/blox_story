#!/usr/bin/env python3
"""scripts/v2/hookworld3-sheet.py — HOOK-WORLD-3 sheet (THE LAST FLOOR, PICTURE_LOCK rows 1 + 3 v3): 5 × 2 tiles of 300 × 533 = 1500 × 1066 (≤ 1600 px).
R1a–R1c = row 1, the worm's-eye at three pitch / lens takes (30° / 60, 40° / 66, 50° / 56), R1n = R1b with the haze OFF (the near-stalk proof), R3a / R3b =
row 3, the high view across (under / over the Rain deck), H3 = HOOK-WORLD-2 H3 (review/last-floor/hookworld2-tiles/H3.png: the before), slots 8–10 = the numbers. Tile ids only in a corner badge (no labels on people / objects); a gate dot
(green = every gate PASS, red = a gate FAILED, grey = not rendered). lookmetrics (V1 bands) on every tile as a GUIDE.
  python3 scripts/v2/hookworld3-sheet.py --dir renders/hookworld3 --gates review/last-floor/hookworld3-gates.json --before review/last-floor/hookworld2-tiles/H3.png --out review/last-floor/hookworld3-sheet.png
"""
import argparse, json, os, sys
import cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lookmetrics import metrics  # noqa: E402
V1 = {'luma': (.38, .62), 'rms_contrast': (.17, .26), 'colourfulness': (28, 60)}
ap = argparse.ArgumentParser(); ap.add_argument('--dir'); ap.add_argument('--gates'); ap.add_argument('--before'); ap.add_argument('--out'); a = ap.parse_args()
G = json.load(open(a.gates)); TW, TH, C, R = 300, 533, 5, 2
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
for k, tid in enumerate(['R1a', 'R1b', 'R1c', 'R1n', 'R3a', 'R3b']):
    t = by.get(tid, {}); f = os.path.join(a.dir, tid + '.png')
    if os.path.exists(f): x, y = paste(f, k); t['look'] = look(f); col = (40, 200, 90) if t.get('gate', {}).get('pass') else (220, 50, 40)
    else: x, y = (k % C) * TW, (k // C) * TH; col = (130, 130, 130); dr.text((x + 12, y + TH // 2), (t.get('skipped') or t.get('error') or 'not rendered')[:46], fill=(230, 230, 230), font=small)
    badge(x, y, tid, col); g = t.get('gate', {}); L = t.get('look', {}); e = t.get('extra', {})
    fails = [n for n, v in g.items() if isinstance(v, dict) and v.get('pass') is False]
    s = f"{tid} {'PASS' if g.get('pass') else 'FAIL ' + ','.join(fails) if g else '----'}"
    if t.get('fov'): s += f" fov{t['fov']:.0f}"
    kit = e.get('kit', {})
    if 'pitch' in kit: s += f" p{kit['pitch']:+.0f}"
    if 'hero' in g: s += f" hero{g['hero']['screenH']:.2f} un{g['hero']['unoccluded']:.2f}{'' if g['hero']['headInFrame'] else ' HEAD-OUT'} turn{e.get('heroFaceTurn')}"
    if 'vis' in g: s += f" stalk{g['vis']['coverage']:.2f}/{g['vis']['unoccluded']:.2f}"
    if 'top' in g: s += f" tip{g['top']['tipY']:.1f} deck{g['top']['topDeckY']:.1f}"
    hz = g.get('haze') or e.get('hazeOff')
    if hz and 'bottomRatio' in hz: s += f" haze bot{hz['bottomRatio']:.2f} top{hz['topRatio']:.2f}{'' if 'haze' in g else ' (off tile)'}"
    if 'camY' in e: s += f" cam y{e['camY']} r{e.get('camR')}"
    if 'kcloud' in g and 'clear' in g['kcloud']: s += f" cc{g['kcloud']['clear']}"
    if 'clear' in g: s += f" cl{g['clear']['min']}"
    if 'white' in g: s += f" wh{g['white']['share']:.2f}"
    if L: s += f"  L{L['luma']:.2f} C{L['rms_contrast']:.2f} F{L['colourfulness']:.0f}{'' if L['v1pass'] else ' V1 guide'}"
    lines.append(s)
if a.before and os.path.exists(a.before):
    x, y = paste(a.before, 6); badge(x, y, 'H3', None); L = look(a.before); G['beforeLook'] = L
    lines.append(f"H3 = HOOK-WORLD-2 H3 (before)  L{L['luma']:.2f} C{L['rms_contrast']:.2f} F{L['colourfulness']:.0f}")
x, y = 2 * TW, TH; dr.rectangle([x, y, x + 3 * TW, y + TH], fill=(16, 16, 16))
info = G.get('info', {}); ae = info.get('aerial', {})
foot = [f"town W1 {((info.get('towns') or [{}])[0] or {}).get('id')} at the base (townkit side {by.get('R1b', {}).get('extra', {}).get('town', {}).get('side')}deg; in frame only where it falls)  clouds {info.get('clouds')}",
        f"aerial {ae.get('preset')} rho0 {ae.get('rho0')} rho1 {ae.get('rho1')} d0 {ae.get('d0')} y0 {ae.get('y0')} w {ae.get('w')}",
        f"lo {ae.get('lo')} hi {ae.get('hi')}  hdri {info.get('hdri', {}).get('id')} sun el {info.get('hdri', {}).get('sunEl')}",
        'gates R1: vis (stalk cov >= .08, unocc >= .90), hero (screen H >= 1/6, unocc >= .90, head in frame), clear >= 2, kcloud,',
        '  top (stalk out of the top edge; tip + top deck above the frame), haze (bottom-third RMS on/off >= .85; top ratio <= bottom - .10),',
        '  white <= .30, kit. R3: vis, clear >= 2, kcloud >= 2, white <= .30, kit. V1 = guide. turn = hero facing vs lens (0 front, 180 back).']
for i, l in enumerate(lines): dr.text((x + 8, y + 8 + i * 15), l, fill=(225, 225, 225), font=small)
for i, l in enumerate(foot): dr.text((x + 8, y + 8 + (len(lines) + 1 + i) * 15), l, fill=(160, 160, 160), font=small)
os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out)
G['look'] = {'v1Bands': V1, 'mode': 'guide', 'tilesV1Pass': sum(1 for t in G['tiles'] if t.get('look', {}).get('v1pass')), 'tilesMeasured': sum(1 for t in G['tiles'] if 'look' in t)}
json.dump(G, open(a.gates, 'w'), indent=1); print('sheet', a.out, sheet.size); print('\n'.join(lines))
