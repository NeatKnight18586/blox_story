#!/usr/bin/env python3
"""scripts/v2/icegiant-sheet.py: Sunset Giant GIANT LOOK-DEV round 2 review sheet (one sheet, <= 1600 px wide).

  python3 scripts/v2/icegiant-sheet.py [--src renders/sunset-giant] [--out review/sunset-giant] [--gates review/sunset-giant/gates2.json]
                                       [--preview]   # LOCAL ONLY: allows stand-in tiles (LESSONS 5); never commit a --preview sheet

Reads the tiles rendered by scripts/v2/icegiant-lookdev.js + gates2.json, runs scripts/v2/lookmetrics.py on every tile (--json per
tile, merged into lookmetrics2.json), and writes:
  lookdev2.png      A turntable 4 angles (blue hour) | B 3 face states | C frame 0 | C at 390 px colour + C-gray (390 px grayscale value test)
  lookdev2-390.png  C frame 0 at 390 px wide (colour) beside the same in grayscale
  frame0-2.png      C frame 0 at 1080 x 1920
Captions sit in strips OUTSIDE the images (no labels on people or objects). Refuses stand-in tiles unless --preview.
"""
import argparse, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument('--src', default='renders/sunset-giant'); ap.add_argument('--out', default='review/sunset-giant')
ap.add_argument('--gates', default='review/sunset-giant/gates2.json'); ap.add_argument('--preview', action='store_true')
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
gates = json.load(open(a.gates))
A = ['A1-front', 'A2-34', 'A3-side', 'A4-back']; B = ['B1-neutral', 'B2-tired', 'B3-kind']; C = 'C-frame0'
NAMES = {'A1-front': 'A1 front', 'A2-34': 'A2 3/4', 'A3-side': 'A3 side', 'A4-back': 'A4 back', 'B1-neutral': 'B1 neutral',
         'B2-tired': 'B2 tired', 'B3-kind': 'B3 kind', C: 'C frame 0'}
TILES = A + B + [C]
stand = [t for t in TILES if gates.get(t, {}).get('standIn')]
if stand and not a.preview:
    sys.exit(f'REFUSED: stand-in tiles {stand} (LESSONS 5: stand-ins never reach a review sheet; render on the farm with the CC0 cache)')

lm = {}
for t in TILES:
    p = os.path.join(a.src, t + '.png'); j = os.path.join(a.src, t + '.lm.json')
    r = subprocess.run([sys.executable, 'scripts/v2/lookmetrics.py', p, '--json', j], capture_output=True, text=True)
    try: lm[t] = json.load(open(j))
    except Exception: lm[t] = {'error': (r.stdout + r.stderr)[-300:]}
json.dump(lm, open(os.path.join(a.out, 'lookmetrics2.json'), 'w'), indent=1)

def med(t):
    d = lm[t]; m = d.get('median') or d.get('medians') or d
    def g(k):
        v = m.get(k) if isinstance(m, dict) else None
        return v if isinstance(v, (int, float)) else None
    return g('luma'), g('rms_contrast'), g('colourfulness')

try:
    F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
    FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11)
except Exception: F = FB = FS = ImageFont.load_default()
W, CAP, TOP = 1600, 40, 28
aw, bw, cw, sw = 260, 346, 556, 390            # A 4 x 260 | B 3 x 346 (left 1040) | C 556 (right) | C-390 colour + gray (bottom left)
ah, bh, ch, sh = aw * 16 // 9, bw * 16 // 9, cw * 16 // 9, sw * 16 // 9
yA = TOP; yB = yA + CAP + ah; yS = yB + CAP + bh
H = max(yS + CAP + sh, TOP + CAP + ch) + 8
sheet = Image.new('RGB', (W, H), '#16181d'); d = ImageDraw.Draw(sheet)
d.text((8, 6), 'Sunset Giant LOOK-DEV 2  |  A turntable (blue hour)  |  B faces  |  C frame 0  |  C 390 px + C-gray value test  |  s share u unocc c clear r above-ridge; L luma R RMS C colour',
       font=FB, fill='#e8e8e8')

def ok(t): return all(gates[t]['pass'].values())
def caption(x, y, t, name=None, f=None):
    g = gates[t]; l, r, c = med(t)
    unocc = g['aboveRidge']['unoccluded'] if g.get('aboveRidge') else g['unoccluded']
    d.text((x + 3, y + 2), f"{name or NAMES[t]}  {'PASS' if ok(t) else 'FAIL'}" + (' STAND-IN' if g.get('standIn') else ''), font=FB, fill='#9be29b' if ok(t) else '#ff8a80')
    s = f"s {g['share']:.2f} u {unocc:.2f} c {g['clearance']:.1f}" + (f" r {g['aboveRidge']['share']:.3f}" if g.get('aboveRidge') else '')
    if l is not None: s += f" | L {l:.2f} R {r:.2f} C {c:.0f}"
    d.text((x + 3, y + 20), s, font=f or F, fill='#c8c8c8')

def tile(t): return Image.open(os.path.join(a.src, t + '.png')).convert('RGB')
for i, t in enumerate(A): caption(i * aw, yA, t, f=FS); sheet.paste(tile(t).resize((aw, ah), Image.LANCZOS), (i * aw, yA + CAP))
for i, t in enumerate(B): caption(i * bw, yB, t); sheet.paste(tile(t).resize((bw, bh), Image.LANCZOS), (i * bw, yB + CAP))
c_img = tile(C); cx = W - cw
caption(cx, yA, C); sheet.paste(c_img.resize((cw, ch), Image.LANCZOS), (cx, yA + CAP))
c390 = c_img.resize((sw, sh), Image.LANCZOS); g390 = c390.convert('L').convert('RGB')
d.text((3, yS + 2), 'C at 390 px (colour)', font=FB, fill='#e8e8e8'); sheet.paste(c390, (0, yS + CAP))
d.text((sw + 13, yS + 2), 'C-gray at 390 px (value test)', font=FB, fill='#e8e8e8'); sheet.paste(g390, (sw + 10, yS + CAP))
sheet.save(os.path.join(a.out, 'lookdev2.png'))
c_img.save(os.path.join(a.out, 'frame0-2.png'))
pair = Image.new('RGB', (2 * sw + 10, sh), '#16181d'); pair.paste(c390, (0, 0)); pair.paste(g390, (sw + 10, 0))
pair.save(os.path.join(a.out, 'lookdev2-390.png'))
print('sheet', sheet.size, '->', os.path.join(a.out, 'lookdev2.png'))
for t in TILES: print(t, 'PASS' if ok(t) else 'FAIL', 'lookmetrics', med(t))
