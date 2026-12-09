#!/usr/bin/env python3
"""scripts/v2/giant-v15-read.py — Sunset Giant V1.5 guards (pure numpy + PIL; the owner picks by eye, these only guard).
  GAPS          frame C masks (390 wide): sky components (4-connected, B mask) that touch no frame edge and lie inside the Giant's
                bounding box = negative space enclosed by the Giant (+ ridge). Guard: >= 2 gaps, each >= 3 % of the Giant bbox area.
  RECOGNIZABLE  a face close-up downscaled to 390 px wide, Gaussian blur radius 3 px; mean luma in a 4-px disc at each projected
                landmark: browShadow (L+R, under the brow, inner side) · eye (L+R) · muzzle (nose top) · mouth (lip gap).
                PASS = 4 separate zones in the right order: eye - browShadow >= .10 (eyes light in a dark socket) · muzzle - browShadow
                >= .05 and muzzle - mouth >= .05 (a light muzzle between two dark zones) · the brow shadow above the eyes, the muzzle
                below them, the mouth below the muzzle (screen y order).
  python3 scripts/v2/giant-v15-read.py <dir>   → <dir>/v15read.json (+ M2/M5 per C frame via giantread.py)"""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
import importlib.util
_s = importlib.util.spec_from_file_location('giantread', os.path.join(os.path.dirname(__file__), 'giantread.py')); GR = importlib.util.module_from_spec(_s); _s.loader.exec_module(GR)
luma = GR.luma


def components(mask):
    """4-connected labels of a bool mask (iterative flood fill; small images)"""
    h, w = mask.shape; lab = np.zeros((h, w), np.int32); n = 0
    for y0 in range(h):
        for x0 in range(w):
            if not mask[y0, x0] or lab[y0, x0]: continue
            n += 1; st = [(y0, x0)]; lab[y0, x0] = n
            while st:
                y, x = st.pop()
                for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]: lab[yy, xx] = n; st.append((yy, xx))
    return lab, n


def gaps(giant, sky, min_frac=.03):
    ys, xs = np.where(giant)
    if ys.size == 0: return {'n': 0, 'pass': False}
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); area = float((x1 - x0 + 1) * (y1 - y0 + 1))
    lab, n = components(sky); h, w = sky.shape; out = []
    for i in range(1, n + 1):
        yy, xx = np.where(lab == i)
        if yy.min() == 0 or xx.min() == 0 or yy.max() == h - 1 or xx.max() == w - 1: continue
        if xx.min() < x0 or xx.max() > x1 or yy.min() < y0 or yy.max() > y1: continue
        if yy.size < 4: continue
        out.append({'px': int(yy.size), 'frac': round(yy.size / area, 4), 'cx': int(xx.mean()), 'cy': int(yy.mean())})
    out.sort(key=lambda g: -g['px']); big = [g for g in out if g['frac'] >= min_frac]
    return {'bbox': [int(x0), int(y0), int(x1), int(y1)], 'gaps': out[:6], 'big': len(big), 'pass': len(big) >= 2}


def disc(L, p, r=4):
    h, w = L.shape; yy, xx = np.mgrid[0:h, 0:w]; m = (xx - p[0]) ** 2 + (yy - p[1]) ** 2 <= r * r
    return float(L[m].mean())


def recognizable(png, marks, blur=3):
    im = Image.open(png).convert('RGB')
    im = im.resize((390, round(390 * im.height / im.width)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur))
    L = luma(im); z = {k: float(np.mean([disc(L, p) for p in pts])) for k, pts in marks.items()}
    y = {k: float(np.mean([p[1] for p in pts])) for k, pts in marks.items()}
    checks = {'eyes light in dark sockets': z['eye'] - z['browShadow'] >= .10, 'muzzle lighter than brow shadow': z['muzzle'] - z['browShadow'] >= .05,
              'muzzle lighter than mouth': z['muzzle'] - z['mouth'] >= .05, 'order brow > eyes > muzzle > mouth': y['browShadow'] < y['eye'] + 2 and y['eye'] < y['muzzle'] < y['mouth']}
    return im, {'luma': {k: round(v, 3) for k, v in z.items()}, 'checks': checks, 'pass': all(checks.values())}


if __name__ == '__main__':
    D = sys.argv[1] if len(sys.argv) > 1 else 'renders/sunset-giant/v15'
    R = json.load(open(f'{D}/v15.json')); out = {'bodies': {}, 'faces': {}, 'close': {}}
    for kind in ('bodies', 'faces'):
        for k in R[kind]:
            M = json.load(open(f'{D}/{k}.masks.json')); mk = np.asarray(Image.open(f'{D}/{k}.masks.png').convert('RGB'))
            g = gaps(mk[..., 0] > 127, mk[..., 2] > 127); rd = GR.read(f'{D}/{k}-C.png', f'{D}/{k}.masks.json')
            out[kind][k] = {'gaps': g, 'M2': rd['M2'], 'M5': rd['M5'], 'catEars': rd['M5']['catEars']}
    for k, c in R['close'].items():
        im, r = recognizable(f'{D}/{k}.png', c['marks']); im.save(f'{D}/{k}-blur.png'); out['close'][k] = r
    json.dump(out, open(f'{D}/v15read.json', 'w'), indent=1)
    for kind in out:
        for k, r in out[kind].items():
            print(k, json.dumps({x: r[x] for x in r if x != 'M5'}) if kind != 'close' else json.dumps(r))
