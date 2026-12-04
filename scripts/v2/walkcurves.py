"""scripts/v2/walkcurves.py — draws review/move/walk-curves.png (≤ 1600 px) from walk-curves.json (scripts/v2/walkcurves.js).
Small multiples, one shared time axis per panel: before (R2b, orange) vs after (R2b2, blue); hips ±45° guide, root ±4° band.
    python3 scripts/v2/walkcurves.py walk-curves.json walk-curves.png"""
import json
import sys
from PIL import Image, ImageDraw, ImageFont

BEFORE, AFTER = (244, 114, 48), (37, 125, 224)
BG, INK, INK2, GRID = (255, 255, 255), (30, 30, 30), (110, 110, 110), (228, 228, 228)


def font(size):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/dejavu/DejaVuSans.ttf'):
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            pass
    return ImageFont.load_default()


def panel(d, box, title, series, lo, hi, guides=(), band=None, unit='°', xmax=None):
    x0, y0, x1, y1 = box
    f, fs = font(17), font(13)
    d.text((x0, y0 - 26), title, fill=INK, font=f)
    px0, py0, px1, py1 = x0 + 44, y0, x1 - 8, y1 - 22
    xmax = xmax or max(r[0] for s in series for r in s[1])
    X = lambda t: px0 + (px1 - px0) * t / xmax
    Y = lambda v: py1 - (py1 - py0) * (min(hi, max(lo, v)) - lo) / (hi - lo)
    if band:
        d.rectangle([px0, Y(band), px1, Y(-band)], fill=(238, 244, 252))
    step = (hi - lo) / 4
    for k in range(5):
        v = lo + k * step
        d.line([px0, Y(v), px1, Y(v)], fill=GRID, width=1)
        d.text((x0, Y(v) - 8), f'{v:.0f}{unit}', fill=INK2, font=fs)
    for g in guides:
        d.line([px0, Y(g), px1, Y(g)], fill=(150, 150, 150), width=1)
    for k in range(int(xmax / .25) + 1):
        t = k * .25
        d.text((X(t) - 10, py1 + 4), f'{t:.2f}', fill=INK2, font=fs)
    for color, rows in series:
        d.line([(X(t), Y(v)) for t, v in rows], fill=color, width=3, joint='curve')


def main(src, out):
    R = json.load(open(src))
    W, H = 1600, 1180
    im = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((24, 16), 'Walk joint curves, 2 cycles at 60 fps (degrees; hip / shoulder x > 0 = back)', fill=INK, font=font(22))
    lx = 24
    for color, name in ((BEFORE, 'before: R2b (source clip, weight 1)'), (AFTER, f"after: R2b2 (weight {R['after']['weight']:.2f}, C2 keys, C1 plant)")):
        d.rectangle([lx, 54, lx + 22, 62], fill=color)
        d.text((lx + 30, 48), name, fill=INK, font=font(16))
        lx += 520
    b, a = R['before']['cycle'], R['after']['cycle']
    col = lambda rows, k: [(r['t'], r[k]) for r in rows]
    cw, ch = (W - 72) // 2, 190
    specs = [('Left hip swing', 'lH', -90, 90, (45, -45), None), ('Right hip swing', 'rH', -90, 90, (45, -45), None),
             ('Left shoulder swing', 'lS', -90, 90, (), None), ('Right shoulder swing', 'rS', -90, 90, (), None),
             ('Root lean (gate ±4°, shaded)', 'lean', -8, 8, (), 4), ('Root yaw (gate ±4°, shaded)', 'yaw', -8, 8, (), 4)]
    for i, (title, k, lo, hi, g, band) in enumerate(specs):
        cx, cy = 24 + (i % 2) * (cw + 24), 120 + (i // 2) * (ch + 56)
        panel(d, (cx, cy, cx + cw, cy + ch), title, [(BEFORE, col(b, k)), (AFTER, col(a, k))], lo, hi, g, band)
    cy = 120 + 3 * (ch + 56)
    sb = [(r['t'], r['v']) for r in R['before']['speed']]
    sa = [(r['t'], r['v']) for r in R['after']['speed']]
    top = max(v for _, v in sb + sa) * 1.1
    panel(d, (24, cy, W - 24, cy + ch), 'Move-test walk: root ground speed (studs / s) over time (s): before = dead stop at 2.0 s; after = ramp up, stop on a foot plant',
          [(BEFORE, sb), (AFTER, sa)], 0, top, unit='', xmax=3.0)
    im.save(out)
    print('wrote', out, im.size)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
