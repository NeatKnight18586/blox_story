#!/usr/bin/env python3
"""scripts/v2/rig3d-sheet.py — RIG-3d TINY FIX sheet (THE LAST FLOOR, after the giant LOCK): RIG-3c vs RIG-3d side by side, 1500 x 1400 (<= 1600 px).
Columns: H1 face A CU front (row 38), H4 profile, H6d head turn t=1.5 s. Row 1 = RIG-3c (review/last-floor/rig3c-tiles, the locked giant), row 2 = RIG-3d
(GIANT_V3D: no scalp edge cards round the ears; solid darker shoulder bark). Tile ids in a corner badge only (no labels on people/objects); gate dot per
RIG-3d tile; the shard (H6d alone vs in run) + spring verdicts and the lookmetrics (V1 GUIDE on look-dev sheets) in the footer.
  python3 scripts/v2/rig3d-sheet.py --dir renders/rig3d --gates review/last-floor/rig3d-gates.json --before review/last-floor/rig3c-tiles --out review/last-floor/rig3d-sheet.png
"""
import argparse, json, os, sys
import cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lookmetrics import metrics  # noqa: E402
ap = argparse.ArgumentParser(); ap.add_argument('--dir'); ap.add_argument('--gates'); ap.add_argument('--out'); ap.add_argument('--before', default='review/last-floor/rig3c-tiles'); a = ap.parse_args()
G = json.load(open(a.gates)); by = {t['id']: t for t in G['tiles']}
IDS, TW, TH, FOOT = ['H1', 'H4', 'H6d'], 500, 640, 120
W, H = TW * 3, TH * 2 + FOOT; sheet = Image.new('RGB', (W, H), (24, 24, 24)); dr = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 16); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12)
except Exception: font = small = ImageFont.load_default()
lines = []
for c, tid in enumerate(IDS):
    for r, (src, tag) in enumerate([(os.path.join(a.before, tid + '.png'), 'RIG-3c'), (os.path.join(a.dir, tid + '.png'), 'RIG-3d')]):
        x, y = c * TW, r * TH
        if os.path.exists(src):
            im = Image.open(src).convert('RGB'); s = min(TW / im.width, TH / im.height); w, h = round(im.width * s), round(im.height * s)
            sheet.paste(im.resize((w, h), Image.LANCZOS), (x + (TW - w) // 2, y + (TH - h) // 2))
            m = metrics(cv2.imread(src)); lines.append(f"{tag} {tid}: L{m['luma']:.2f} C{m['rms_contrast']:.2f} F{m['colourfulness']:.0f}")
        else:
            dr.rectangle([x, y, x + TW - 1, y + TH - 1], fill=(60, 60, 60)); lines.append(f'{tag} {tid}: MISSING {src}')
        badge = f'{tag} {tid}'; bw = dr.textlength(badge, font=font) + 10; dr.rectangle([x + 4, y + 4, x + 4 + bw, y + 26], fill=(0, 0, 0)); dr.text((x + 9, y + 6), badge, fill=(255, 255, 255), font=font)
        if r == 1:
            g = by.get(tid, {}); col = (40, 200, 90) if g.get('gate', {}).get('pass') else (220, 50, 40) if tid in by else (140, 140, 140)
            dr.ellipse([x + bw + 12, y + 8, x + bw + 26, y + 22], fill=col)
sh, sp = G.get('shard') or {}, G.get('springs') or {}
foot = [f"RIG-3d tiny fix: {G.get('gatesPass')}/{len(G['tiles'])} gates PASS   shard H6d alone vs in run: max diff {sh.get('maxDiff')}/255 ({'PASS' if sh.get('pass') else 'FAIL'})   springs max tip {sp.get('maxTipDeg')} deg <= {sp.get('limit')} ({'PASS' if sp.get('pass') else 'FAIL'})   ALL {G.get('allPass')}",
        f"scalp edge cards cut round the ears: {((G.get('info') or {}).get('giant') or {}).get('v2', {}).get('solid', {}).get('earCut')}   shoulder bark: {((G.get('info') or {}).get('giant') or {}).get('v2', {}).get('v3w', {}).get('shoulder3d')}",
        '   '.join(lines[:3]), '   '.join(lines[3:])]
for k, t in enumerate(foot): dr.text((10, TH * 2 + 8 + k * 26), t, fill=(230, 230, 230), font=small)
sheet.save(a.out); print('sheet', a.out, sheet.size)
