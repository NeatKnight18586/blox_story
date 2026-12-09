#!/usr/bin/env python3
"""scripts/v2/icegiant-sheet.py: Sunset Giant GIANT LOOK-DEV review sheet (one sheet, <= 1600 px wide).

  python3 scripts/v2/icegiant-sheet.py [--src renders/sunset-giant] [--out review/sunset-giant]

Reads the tiles rendered by scripts/v2/icegiant-lookdev.js + review/sunset-giant/gates.json, runs scripts/v2/lookmetrics.py on every
tile (--json per tile, merged into review/sunset-giant/lookmetrics.json), and writes:
  lookdev.png     A turntable (front, 3/4, side, back) | B faces (neutral, tired, smile) | C frame 0 (right column), gate line per tile
  lookdev-390.png C frame 0 at 390 px wide (the G4 thumbnail test)
  frame0.png      C frame 0 at 1080 x 1920
Captions sit in strips OUTSIDE the images (no labels on people or objects).
"""
import argparse, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--src', default='renders/sunset-giant'); ap.add_argument('--out', default='review/sunset-giant'); a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
gates = json.load(open(os.path.join(a.out, 'gates.json')))
A = ['A1-front', 'A2-34', 'A3-side', 'A4-back']; B = ['B1-neutral', 'B2-tired', 'B3-smile']; C = 'C-frame0'
NAMES = {'A1-front': 'A1 front', 'A2-34': 'A2 3/4', 'A3-side': 'A3 side', 'A4-back': 'A4 back', 'B1-neutral': 'B1 neutral', 'B2-tired': 'B2 tired / sad', 'B3-smile': 'B3 kind smile', C: 'C frame 0'}

lm = {}
for t in A + B + [C]:
    p = os.path.join(a.src, t + '.png'); j = os.path.join(a.src, t + '.lm.json')
    r = subprocess.run([sys.executable, 'scripts/v2/lookmetrics.py', p, '--json', j], capture_output=True, text=True)
    try: lm[t] = json.load(open(j))
    except Exception: lm[t] = {'error': (r.stdout + r.stderr)[-300:]}
json.dump(lm, open(os.path.join(a.out, 'lookmetrics.json'), 'w'), indent=1)

def med(t):
    d = lm[t]; m = d.get('median') or d.get('medians') or d
    def g(k):
        v = m.get(k) if isinstance(m, dict) else None
        return v if isinstance(v, (int, float)) else None
    return g('luma'), g('rms_contrast'), g('colourfulness')

try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
except Exception: F = FB = ImageFont.load_default()
W, CAP = 1600, 40
aw, bw, cw = 260, 346, 556      # A tiles 4 x 260, B tiles 3 x 346 (left 1040), C 556 wide (right)
ah, bh, ch = aw * 16 // 9, bw * 16 // 9, cw * 16 // 9
H = max(28 + CAP + ah + CAP + bh, 28 + CAP + ch) + 8
sheet = Image.new('RGB', (W, H), '#16181d'); d = ImageDraw.Draw(sheet)
d.text((8, 6), 'Sunset Giant GIANT LOOK-DEV  |  A turntable (dusk)  |  B face states  |  C frame 0 (sunsetPlaza dusk)  |  gates: share / unoccluded / clearance; lookmetrics luma / RMS / colourfulness', font=FB, fill='#e8e8e8')

def caption(x, y, w, t):
    g = gates[t]; l, r, c = med(t); ok = all(g['pass'].values())
    unocc = g['aboveRidge']['unoccluded'] if g.get('aboveRidge') else g['unoccluded']
    d.text((x + 3, y + 2), f"{NAMES[t]}  {'PASS' if ok else 'FAIL'}", font=FB, fill='#9be29b' if ok else '#ff8a80')
    s = f"s {g['share']:.2f} u {unocc:.2f} c {g['clearance']:.0f}"
    if l is not None: s += f" | L {l:.2f} R {r:.2f} C {c:.0f}"
    d.text((x + 3, y + 20), s, font=F, fill='#c8c8c8')

y0 = 28
for i, t in enumerate(A):
    x = i * aw; caption(x, y0, aw, t); sheet.paste(Image.open(os.path.join(a.src, t + '.png')).convert('RGB').resize((aw, ah), Image.LANCZOS), (x, y0 + CAP))
y1 = y0 + CAP + ah
for i, t in enumerate(B):
    x = i * bw; caption(x, y1, bw, t); sheet.paste(Image.open(os.path.join(a.src, t + '.png')).convert('RGB').resize((bw, bh), Image.LANCZOS), (x, y1 + CAP))
cx = W - cw; caption(cx, y0, cw, C)
c_img = Image.open(os.path.join(a.src, C + '.png')).convert('RGB')
sheet.paste(c_img.resize((cw, ch), Image.LANCZOS), (cx, y0 + CAP))
sheet.save(os.path.join(a.out, 'lookdev.png'))
c_img.save(os.path.join(a.out, 'frame0.png'))
c_img.resize((390, 390 * 16 // 9), Image.LANCZOS).save(os.path.join(a.out, 'lookdev-390.png'))
print('sheet', sheet.size, '->', os.path.join(a.out, 'lookdev.png'))
for t in A + B + [C]: print(t, 'lookmetrics', med(t))
