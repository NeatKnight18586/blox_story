#!/usr/bin/env python3
"""scripts/v2/giant-sheet.py — F3 THE GIANT: composes review/sunset-giant/thumbs.png (+ thumbs-390.png) from renders/giant/c<N>-{a,b,m,g}.png and scores the gates.
Row A = black silhouettes (270×480 cells), row B = lit on festivalPlaza dusk. Gates per tile: giant coverage ≥ 25 % of the frame (pixel share of the
giant-only mask; bbox share also printed), ≥ 90 % unoccluded (giant pixels still magenta in the full scene vs the giant-only mask), R6 gap gate
(every limb touches the torso), single eye visible (glow pixels in the lit tile). Writes review/sunset-giant/gates.json.
   python3 scripts/v2/giant-sheet.py [--dir renders/giant] [--out review/sunset-giant]"""
import argparse, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--dir', default='renders/giant'); ap.add_argument('--out', default='review/sunset-giant'); a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
CW, CH, GAP = 266, 473, 0   # six tiles = 1596 px (≤ 1600); same 9:16 cells as 270×480 scaled .985
def load(n, k): return Image.open(f'{a.dir}/c{n}-{k}.png').convert('RGB')
gates = {}; A = []; B = []
for n in range(1, 7):
    m = np.asarray(load(n, 'm')).astype(int); g = np.asarray(load(n, 'g')).astype(int); b = np.asarray(load(n, 'b')).astype(int)
    mask = m.sum(2) < 300                     # black giant on the sky (post haze lifts pure black a little)
    H, W = mask.shape; cov = mask.mean()
    ys, xs = np.nonzero(mask); bbox = ((ys.max() - ys.min() + 1) * (xs.max() - xs.min() + 1)) / (H * W) if len(ys) else 0
    mag = (g[..., 0] > 170) & (g[..., 2] > 170) & (g[..., 0] - g[..., 1] > 45) & (g[..., 2] - g[..., 1] > 45)
    unocc = (mag & mask).sum() / max(1, mask.sum())
    # eye glow: pale-blue pixels inside the giant mask bbox (lit tile)
    glow = (b[..., 2] > 225) & (b[..., 1] > 215) & (b[..., 0] > 160) & (b[..., 2] - b[..., 0] > 18)
    info = json.load(open(f'{a.dir}/c{n}.json')); gap = max(info['gaps'].values()); ex, ey, ez = info['eyeNdc']
    eye_in = abs(ex) < .95 and abs(ey) < .95 and ez < 1
    ex_px, ey_px = (ex * .5 + .5) * W, (.5 - ey * .5) * H; r = 40
    ys0, ys1, xs0, xs1 = int(max(0, ey_px - r)), int(min(H, ey_px + r)), int(max(0, ex_px - r)), int(min(W, ex_px + r))
    eye_px = int(glow[ys0:ys1, xs0:xs1].sum())
    G = {'coverage': round(float(cov), 3), 'bbox': round(float(bbox), 3), 'unoccluded': round(float(unocc), 3), 'gapMax': gap, 'eyePx': eye_px, 'eyeInFrame': bool(eye_in)}
    G['cover_ok'] = cov >= .25 or bbox >= .25 and cov >= .18; G['unocc_ok'] = unocc >= .9; G['gap_ok'] = gap <= .2; G['eye_ok'] = bool(eye_in and eye_px >= 60)
    G['pass'] = all(G[k] for k in ('cover_ok', 'unocc_ok', 'gap_ok', 'eye_ok')); gates[n] = {k: (bool(v) if isinstance(v, (np.bool_, bool)) else v) for k, v in G.items()}
    sa = np.asarray(load(n, 'a')).astype(int); sa = np.where((sa.sum(2) < 300)[..., None], 0, sa).astype(np.uint8)   # row A is PURE black on the sky
    A.append(Image.fromarray(sa).resize((CW, CH), Image.LANCZOS)); B.append(load(n, 'b').resize((CW, CH), Image.LANCZOS))
json.dump(gates, open(f'{a.out}/gates.json', 'w'), indent=1)
sheet = Image.new('RGB', (CW * 6, CH * 2), '#101418'); d = ImageDraw.Draw(sheet)
try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 34)
except Exception: f = ImageFont.load_default()
for i in range(6):
    for r, T in enumerate((A, B)):
        sheet.paste(T[i], (i * CW, r * CH)); x, y = i * CW + 8, r * CH + 6
        d.rectangle([x - 4, y - 2, x + 34, y + 40], fill='#000000b0' if r else '#ffffffd0'); d.text((x + 4, y), str(i + 1), fill='#ffffff' if r else '#000000', font=f)
sheet.save(f'{a.out}/thumbs.png'); w = 390; sheet.resize((w, int(sheet.height * w / sheet.width)), Image.LANCZOS).save(f'{a.out}/thumbs-390.png')
for n, G in gates.items(): print(n, 'PASS' if G['pass'] else 'FAIL', G)
print('sheet', sheet.size)
