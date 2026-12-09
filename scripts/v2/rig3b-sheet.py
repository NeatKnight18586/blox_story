#!/usr/bin/env python3
"""scripts/v2/rig3b-sheet.py — RIG-3b fix-pass sheet (THE LAST FLOOR): 1500 × 1510 (≤ 1600 px).
Row 1: F1 face A CU, F2 chest-up, F3 beard close-up (300 × 533) + the numbers panel. Row 2: the F4 head-turn strip, six frames F4a–F4f (250 × 444).
Row 3: F5 the hand + fog, F6a–F6c the row-19 strip (before / mid / after) (300 × 533) + the legend.
Tile ids (and the F4 frame time) only in a corner badge (no labels on people / objects); a gate dot (green = every gate PASS, red = FAILED, grey = not rendered).
lookmetrics per tile (V1 as a GUIDE on look-dev sheets, owner RIG-2), measured, never tuned per tile (LESSONS 8).
  python3 scripts/v2/rig3b-sheet.py --dir renders/rig3b --gates review/last-floor/rig3b-gates.json --out review/last-floor/rig3b-sheet.png --v1 guide
"""
import argparse, json, os, sys
import cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lookmetrics import metrics  # noqa: E402
V1 = {'luma': (.38, .62), 'rms_contrast': (.17, .26), 'colourfulness': (28, 60)}
ap = argparse.ArgumentParser(); ap.add_argument('--dir'); ap.add_argument('--gates'); ap.add_argument('--out'); ap.add_argument('--v1', choices=['gate', 'guide'], default='guide'); a = ap.parse_args()
G = json.load(open(a.gates)); by = {t['id']: t for t in G['tiles']}
W, H = 1500, 1510; sheet = Image.new('RGB', (W, H), (24, 24, 24)); dr = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 16); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10)
except Exception: font = small = ImageFont.load_default()

def look(f):
    m = metrics(cv2.imread(f)); L = {k: round(float(v), 3) for k, v in m.items()}
    L['v1'] = {k: bool(lo <= m[k] <= hi) for k, (lo, hi) in V1.items()}; L['v1pass'] = bool(all(L['v1'].values())); L['v1mode'] = a.v1; return L

def tile(tid, x, y, tw, th, badge=None):
    t = by.get(tid, {}); f = os.path.join(a.dir, tid + '.png')
    if os.path.exists(f):
        im = Image.open(f).convert('RGB'); s = min(tw / im.width, th / im.height); w, h = round(im.width * s), round(im.height * s)
        sheet.paste(im.resize((w, h), Image.LANCZOS), (x + (tw - w) // 2, y + (th - h) // 2)); t['look'] = look(f); col = (40, 200, 90) if t.get('gate', {}).get('pass') else (220, 50, 40)
    else:
        col = (130, 130, 130); dr.text((x + 10, y + th // 2), (t.get('skipped') or t.get('error') or 'not rendered')[:40], fill=(230, 230, 230), font=small)
    txt = badge or tid; bw = 12 + 10 * len(txt); dr.rectangle([x + 4, y + 4, x + 4 + bw, y + 26], fill=(0, 0, 0)); dr.text((x + 9, y + 6), txt, fill=(255, 255, 255), font=font)
    dr.ellipse([x + 9 + bw, y + 9, x + 23 + bw, y + 23], fill=col); return t

lines = []
def line(tid, t):
    g = t.get('gate', {}); L = t.get('look', {}); e = ''
    if 'fog' in g: e += f" fog {g['fog']['worstCluster']:.0f}/{g['fog']['skyRef']:.0f}{' ok' if g['fog']['pass'] else ' HOT'}"
    if 'faceShadow' in g: e += f" face-sh {g['faceShadow']['face']} ceil {g['faceShadow']['ceiling']} ({g['faceShadow']['want']})"
    if g.get('dressed', {}).get('inFrame'): e += ' dr %.2f' % g['dressed']['clothShare']
    sp = (t.get('extra') or {}).get('springs')
    if sp: e += f" tip {sp['tipSideDeg']:+.1f}°"
    lines.append(f"{tid} {'PASS' if g.get('pass') else 'FAIL' if g else '----'} cov {g.get('vis', {}).get('coverage', '-')} un {g.get('vis', {}).get('unoccluded', '-')}{e}"
                 f"  L{L.get('luma', 0):.2f} C{L.get('rms_contrast', 0):.2f} F{L.get('colourfulness', 0):.0f}{'' if L.get('v1pass') or not L else ' V1 guide'}")

for k, tid in enumerate(['F1', 'F2', 'F3']): line(tid, tile(tid, k * 300, 0, 300, 533))
F4 = ['F4a', 'F4b', 'F4c', 'F4d', 'F4e', 'F4f']
for k, tid in enumerate(F4):
    tt = by.get(tid, {}).get('extra', {}).get('springs', {}) or {}; line(tid, tile(tid, k * 250, 533, 250, 444, badge=f"F4 {tt.get('t', '?')}s"))
for k, tid in enumerate(['F5', 'F6a', 'F6b', 'F6c']): line(tid, tile(tid, k * 300, 977, 300, 533, badge={'F6a': 'F6 before', 'F6b': 'F6 mid', 'F6c': 'F6 after'}.get(tid)))
x0, y0 = 900, 0; dr.rectangle([x0, y0, W, 533], fill=(16, 16, 16))
sh = G.get('shard', {}); sp = G.get('springs', {}); gv = G.get('info', {}).get('giant', {}).get('v2', {})
head = [f"RIG-3b  tiles {G.get('gatesPass')}/{len(G['tiles'])} gates PASS  ALL {G.get('allPass')}",
        f"shard F4d alone vs in run: max diff {sh.get('maxDiff')} /255 ({'PASS' if sh.get('pass') else 'FAIL'})",
        f"springs: tip {sp.get('tips')}  max {sp.get('maxTipDeg')}° ≤ {sp.get('limit')}° ({'PASS' if sp.get('pass') else 'FAIL'})",
        f"vest: islands {gv.get('v3b', {}).get('islands')} dropped {gv.get('v3b', {}).get('dropped')} ({gv.get('v3b', {}).get('droppedVerts')} verts), edge {gv.get('v3b', {}).get('edgeSmoothed')}",
        f"groom: cards {gv.get('cards')}", f"springs rig: {gv.get('springs')}", '']
for i, l in enumerate(head + lines): dr.text((x0 + 6, y0 + 6 + i * 14), l, fill=(220, 220, 220), font=small)
x1, y1 = 1200, 977; dr.rectangle([x1, y1, W, H], fill=(16, 16, 16))
for i, l in enumerate(['F1 face A CU (row 38)', 'F2 chest-up: vest + shirt edges', 'F3 beard close-up', 'F4 head turn 0→30° (0.2–1.2 s): beard lag + settle',
                       'F5 hand + hero + fog (fog gate)', 'F6 row 19: Gold kid, the giant\'s', '   shadow sweeps (before/mid/after)', '', f"V1: {a.v1} (look-dev: shown, never blocks)",
                       'gate: cov/unocc/clear/dressed/fog/face-shadow', 'look: luma / RMS / colourfulness']):
    dr.text((x1 + 6, y1 + 8 + i * 15), l, fill=(170, 170, 170), font=small)
os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out)
G['look'] = {'v1Bands': V1, 'tilesV1Pass': sum(1 for t in G['tiles'] if t.get('look', {}).get('v1pass')), 'tilesMeasured': sum(1 for t in G['tiles'] if 'look' in t)}
json.dump(G, open(a.gates, 'w'), indent=1); print('sheet', a.out, sheet.size); print('\n'.join(head + lines))
