#!/usr/bin/env python3
"""scripts/v2/look3-sheet.py — LOOK V3 owner sheet (≤ 1600 × 1600): review/look3/look-sheet.png from renders/look3/ (scripts/v2/look3-gate.js).
Left: the night campfire close-up at PHONE size (390 px wide), a 100 % DOF crop (no halo), rain + fireOut 3 frames.
Right: look B vs v3 on the same 3 shots · stone head day / firelight + 100 % crops · hook light (sacred) · outline off/on per class · the 8 classic faces.
  python3 scripts/v2/look3-sheet.py [--dof x,y] [--head x,y] [--out review/look3/look-sheet.png]
"""
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont

R = 'renders/look3'
ap = argparse.ArgumentParser()
ap.add_argument('--out', default='review/look3/look-sheet.png')
ap.add_argument('--measures', default='review/look3/look3-measures.json')
ap.add_argument('--dof', default='0.62,0.30', help='DOF crop centre (fraction of the frame) on day f262 (cu)')
ap.add_argument('--dofsrc', default='night/f262')
ap.add_argument('--head', default='0.55,0.3', help='100 %% crop centre on the head close frames (f300)')
ap.add_argument('--strip', default='0.5,0.45', help='outline strip crop centre')
ap.add_argument('--face', default='0.5,0.5', help='face crop centre')
a = ap.parse_args()
fxy = lambda s: tuple(float(v) for v in s.split(','))
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12)
except OSError: F = FS = ImageFont.load_default()
S = Image.new('RGB', (1600, 1600), (18, 19, 24)); D = ImageDraw.Draw(S)
im = lambda p: Image.open(f'{R}/{p}.png').convert('RGB')
def tile(p, x, y, w, label=None):
    i = im(p); h = round(w * i.height / i.width); S.paste(i.resize((w, h), Image.LANCZOS), (x, y))
    if label: D.text((x + 4, y + 3), label, fill=(255, 225, 53), font=FS, stroke_width=2, stroke_fill=(0, 0, 0))
    return h
def crop(p, c, size, x, y, w, label=None):   # a 1:1 (100 %) crop of `size` px around centre c, shown at w px
    i = im(p); cx, cy = round(c[0] * i.width), round(c[1] * i.height); b = (max(0, cx - size // 2), max(0, cy - size // 2)); b = (min(b[0], i.width - size), min(b[1], i.height - size))
    S.paste(i.crop((*b, b[0] + size, b[1] + size)).resize((w, w), Image.NEAREST if w >= size else Image.LANCZOS), (x, y))
    if label: D.text((x + 4, y + 3), label, fill=(255, 225, 53), font=FS, stroke_width=2, stroke_fill=(0, 0, 0))
def head(x, y, t): D.text((x, y), t, fill=(235, 235, 240), font=F)
# left column
head(8, 6, 'NIGHT CAMPFIRE CU @ PHONE 390 px')
h = tile('night/f262', 5, 26, 390, 'night f262 cu (scared)')
y = 26 + h + 8; head(8, y, 'DOF 100 % CROP (no halo)'); crop(a.dofsrc, fxy(a.dof), 300, 5, y + 20, 300, a.dofsrc + ' 1:1')
y += 330; head(8, y, 'RAIN + fireOut (4.2 / 4.6 / 5.0 s)')
for k, f in enumerate([252, 276, 300]): tile(f'rain/f{f}', 5 + k * 130, y + 20, 126, f'{f / 60:.1f}s')
# right block
X = 410
head(X, 6, 'LOOK B  vs  LOOK V3 (same 3 shots: camp establish · camp mcu · Main St, natural palette)')
for k, (b, v) in enumerate([('dayB/f40', 'day/f40'), ('dayB/f190', 'day/f190'), ('townB/f60', 'town/f60')]):
    tile(b, X + k * 392, 26, 190, 'B'); tile(v, X + k * 392 + 196, 26, 190, 'v3')
y = 26 + 338 + 10
head(X, y, 'STONE HEAD (hero: true)  day · firelight · 100 % crops · HOOK LIGHT sacred')
tile('headDay/f150', X, y + 20, 160, 'day'); tile('headFire/f150', X + 166, y + 20, 160, 'fire')
crop('headDay/f300', fxy(a.head), 280, X + 334, y + 20, 280, 'day 1:1'); crop('headFire/f300', fxy(a.head), 280, X + 620, y + 20, 280, 'fire 1:1')
tile('day/f190', X + 906, y + 20, 140, 'story f190'); tile('hook/f190', X + 1050, y + 20, 140, 'hookLight')
y += 20 + 285 + 14
head(X, y, 'OUTLINE per class: off | on  (owner picks which class keeps it)')
for k, (cls, off, on, c) in enumerate([('characters', 'day/f190', 'day/strip-characters', (.5, .22)), ('buildings', 'town/f60', 'town/strip-buildings', (.62, .42)), ('props', 'day/f40', 'day/strip-props', (.5, .58)), ('ground', 'day/f40', 'day/strip-ground', (.5, .6))]):
    crop(off, c, 300, X + k * 296, y + 20, 145, f'{cls} off'); crop(on, c, 300, X + k * 296 + 146, y + 20, 145, 'on')
y += 20 + 145 + 14
head(X, y, 'CLASSIC FACES (8): neutral · smile · frown · shocked · scared · smug · angry · deadpan')
for k, f in enumerate([15, 45, 75, 105, 135, 165, 195, 225]): crop(f'faces/f{f}', fxy(a.face), 720, X + k * 148, y + 20, 144)
y += 20 + 144 + 12
m = json.load(open(a.measures)) if os.path.exists(a.measures) else {'scenes': {}}
tm = {k: v.get('timing', {}).get('secPerFrame') for k, v in m['scenes'].items()}
head(X, y, 's/frame 1080×1920 (blur frames excluded): ' + ' · '.join(f'{k} {v}' for k, v in tm.items() if v))
S.save(a.out, optimize=True); print(a.out, S.size)
