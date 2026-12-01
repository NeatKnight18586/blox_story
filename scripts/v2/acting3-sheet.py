#!/usr/bin/env python3
"""scripts/v2/acting3-sheet.py — L3 acting proof sheet (≤ 1600 px): review/look3/acting-sheet.png from renders/acting3/ (scripts/v2/acting3-sheet.js).
Row 1: look v3 night campfire — establish + the four campers on their clips (idle, crouchTendFire, carryLog, cower), 60 fps frame numbers.
Row 2: the arms-up cheer close-up, a 100 % crop on its shoulder joint, and the v2:joints numbers (review/look3/joints.json).
  python3 scripts/v2/acting3-sheet.py [--crop x0,y0] [--out review/look3/acting-sheet.png]
"""
import argparse, json
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--out', default='review/look3/acting-sheet.png'); ap.add_argument('--crop', default='60,420'); ap.add_argument('--fps', type=float, default=60)
a = ap.parse_args(); R = 'renders/acting3'
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 16); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
except OSError: F = FS = ImageFont.load_default()
S = Image.new('RGB', (1600, 1200), (18, 19, 24)); D = ImageDraw.Draw(S)
lab = lambda x, y, t: D.text((x + 5, y + 4), t, fill=(255, 225, 53), font=FS, stroke_width=2, stroke_fill=(0, 0, 0))
im = lambda f: Image.open(f'{R}/f{f}.png').convert('RGB')
row1 = [(70, 'establish'), (117, 'idle (blue, back)'), (183, 'crouchTendFire'), (249, 'carryLog'), (315, 'cower')]
D.text((12, 8), 'L3 acting proof · look v3 night campfire · R6 joint fix + movement library · 60 fps', fill=(235, 235, 235), font=F)
for i, (f, t) in enumerate(row1):
    x, y = 12 + i * 317, 34; S.paste(im(f).resize((305, 542), Image.LANCZOS), (x, y)); lab(x, y, f'f{f} · {f / a.fps:.2f} s · {t}')
y2 = 600; S.paste(im(430).resize((305, 542), Image.LANCZOS), (12, y2)); lab(12, y2, f'f430 · {430 / a.fps:.2f} s · cheer (arms up)')
cx, cy = map(int, a.crop.split(',')); S.paste(im(430).crop((cx, cy, cx + 560, cy + 560)), (329, y2)); lab(329, y2, '100 % crop: shoulder joint, arm raised (f430)')
try: J = json.load(open('review/look3/joints.json'))
except OSError: J = None
x3, ty = 905, y2 + 4
lines = ['v2:joints (every key, clip, variant, cycle; every 5th frame @60 fps; 4 builds)']
if J: lines += [f"{'PASS' if J['pass'] else 'FAIL'} · {J['samples']} samples",
    f"max gap {J['maxGap']} studs (≤ {J['limits']['gap']})", f"max penetration {J['maxPen']} studs (≤ {J['limits']['pen']})",
    f"max switch pop {J['maxPopDeg']}°/frame (≤ {J['limits']['popDeg']})", f"pre-fix rig (pivot at arm top-centre): gap {J['legacyMaxGap']} studs",
    '', 'worst penetration per clip:'] + [f"  {k}: {v}" for k, v in sorted(J['perClip'].items(), key=lambda kv: -kv[1])[:8]]
for i, t in enumerate(lines): D.text((x3, ty + i * 22), t, fill=(230, 230, 230) if i else (255, 225, 53), font=FS)
S = S.crop((0, 0, 1600, y2 + 572)); S.save(a.out); print(a.out, S.size)
