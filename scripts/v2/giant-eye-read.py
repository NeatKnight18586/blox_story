#!/usr/bin/env python3
"""scripts/v2/giant-eye-read.py — POLISH 2 (owner D1) eye-core guards (numpy + PIL). Per image + eye mask (white / R-G id = eye pixels):
   CORE   core (<= .3 r of each eye component, r = sqrt(area / pi)) mean LINEAR B - R >= .25
   WHITE  share of eye pixels with all three display (sRGB) channels > .95 <= 15 %
   BROW   (close-up) top rim (d >= .6 r, above the centre) >= 15 % darker in luma than the core
   M2     (frame C) giantread M2: mean eye luma >= the frame's 99th percentile (eyes stay brightest)
   OUT    (hook) pixels changed vs the BEFORE frame outside the eye mask (dilated 1 px for the anti-aliased rim) = 0
  python3 scripts/v2/giant-eye-read.py C <frame.png> <eyemask.png> <masks.json> [before.png]   → JSON
  python3 scripts/v2/giant-eye-read.py close <close.png> <close.eyes.png>"""
import json, sys, os, importlib.util
import numpy as np
from PIL import Image
H0 = os.path.dirname(os.path.abspath(__file__))
def _load(n, f):
    s = importlib.util.spec_from_file_location(n, os.path.join(H0, f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
GR = _load('giantread', 'giantread.py')
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
img = lambda p: np.asarray(Image.open(p).convert('RGB')).astype(np.float64) / 255


def comps(m):
    """eye components: id mask (R / G) when coloured, else split a white mask by x (two eyes)"""
    a = np.asarray(Image.open(m).convert('RGB')).astype(int)
    if (a[..., 0] - a[..., 1]).max() > 60: return [(a[..., i] > a[..., 1 - i] + 60) & (a[..., i] > 100) for i in (0, 1)]
    w = a[..., 0] > 127; ys, xs = np.where(w)
    if not len(xs): return []
    mid = (xs.min() + xs.max()) / 2; xx = np.arange(w.shape[1])[None, :]
    return [w & (xx < mid), w & (xx >= mid)]


def read(im, masks, brow=False):
    h, w, _ = im.shape; yy, xx = np.mgrid[0:h, 0:w]; L = GR.luma(im * 255); out = []
    for m in masks:
        if m.sum() < 8: continue
        ys, xs = np.where(m); cx, cy, r = xs.mean(), ys.mean(), max(1.0, np.sqrt(m.sum() / np.pi)); d = np.hypot(xx - cx, yy - cy) / r
        core = m & (d <= .3)
        if core.sum() < 3: core = m & (d <= .5)
        cl = lin(im[core]).mean(0); white = float((im[m] > .95).all(1).mean())
        e = {'area': int(m.sum()), 'r': round(float(r), 1), 'coreLin': [round(float(x), 3) for x in cl], 'bMinusR': round(float(cl[2] - cl[0]), 3), 'white': round(white, 3), 'core': round(float(L[core].mean()), 3)}
        if brow:
            top = m & (d >= .6) & (yy < cy - .3 * r); e['browDark'] = round(1 - float(L[top].mean()) / e['core'], 3) if top.sum() >= 3 else None
        out.append(e)
    allm = np.zeros((h, w), bool)
    for m in masks: allm |= m
    return out, allm


def guards(ev, allm, im, brow):
    main = max(ev, key=lambda e: e['area']); bmr = min(e['bMinusR'] for e in ev); wh = float((im[allm] > .95).all(1).mean())
    g = {'CORE': [bmr, bmr >= .25, 'core linear B-R >= .25 (both eyes, min)'], 'WHITE': [round(wh, 3), wh <= .15, 'white (all sRGB > .95) share of eye pixels <= 15 %']}
    if brow: g['BROW'] = [main.get('browDark'), (main.get('browDark') or 0) >= .15, 'top edge >= 15 % darker than the core (main eye)']
    return g


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'C':
        f, em, mj = sys.argv[2:5]; im = img(f); masks = comps(em); ev, allm = read(im, masks); g = guards(ev, allm, im, False)
        rd = GR.read(f, mj); g['M2'] = [[rd['M2']['eye'], rd['M2']['p99']], rd['M2']['pass'], 'eyes brightest (mean eye luma >= p99)']
        if len(sys.argv) > 5:
            b = np.asarray(Image.open(sys.argv[5]).convert('RGB')).astype(int); a = np.asarray(Image.open(f).convert('RGB')).astype(int); ch = np.abs(a - b).max(2) > 0
            dil = allm.copy()
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1): dil |= np.roll(np.roll(allm, dy, 0), dx, 1)
            n = int((ch & ~dil).sum()); g['OUT'] = [n, n == 0, 'pixels changed outside the eye masks (1 px rim) = 0']; g['_changedInEyes'] = int((ch & dil).sum())
    else:
        f, em = sys.argv[2:4]; im = img(f); ev, allm = read(im, comps(em), True); g = guards(ev, allm, im, True)
    g['pass'] = all(v[1] for k, v in g.items() if not k.startswith('_')); g['eyes'] = ev
    print(json.dumps(g))
