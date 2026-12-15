#!/usr/bin/env python3
"""scripts/v2/giant-pose-read.py — Sunset Giant POSE guards (pure numpy + PIL; guards only guard, the owner picks by eye).
Frame C (per job): HEAD   the whole head (cranium + face, + horns when present) inside the frame, top >= 6 % of H from the top
                   EYES   both eye centres inside the frame; eyes 24–32 % from the top
                   RIDGE  above-ridge share (visible Giant pixels / frame) >= .30
                   GAPS   both side sky gaps (arm / torso) >= 3 % of the Giant bbox, required only for arms still on screen
                          (an arm with > 15 % of its vertices off frame may lose its gap)
                   M2     eyes brightest (giantread)   M5 no cat ears (giantread)
Close-ups (EYES FIX): per eye, from the eye id mask: CORE = eye pixels within 0.3 r of the projected centre, EDGE = eye pixels at
                   0.75–1.0 r. DROP = 1 - luma(EDGE) / luma(CORE) >= .30; BLUE = core mean (linear) B - R > .10; NOT WHITE.
  python3 scripts/v2/giant-pose-read.py [renders/sunset-giant/pose]  → <dir>/poseread.json"""
import json, os, sys, importlib.util
import numpy as np
from PIL import Image
H0 = os.path.dirname(__file__)
def _load(n, f):
    s = importlib.util.spec_from_file_location(n, os.path.join(H0, f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
GR, V15 = _load('giantread', 'giantread.py'), _load('giantv15read', 'giant-v15-read.py')
luma = GR.luma
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)


def frame_guards(D, k, r):
    s = r['screen']; W, H = s['W'], s['H']
    hb = s['head']; hx0, hy0, hx1, hy1 = hb
    if s.get('horns'): hx0, hy0, hx1, hy1 = min(hx0, s['horns'][0]), min(hy0, s['horns'][1]), max(hx1, s['horns'][2]), max(hy1, s['horns'][3])
    head_in = hx0 >= 0 and hx1 <= W and hy1 <= H and hy0 >= .06 * H
    eyes_in = all(0 <= e[0] <= W and .06 * H <= e[1] <= H for e in s['eyes'])
    ef = s['eyesFromTop']
    M = np.asarray(Image.open(f'{D}/{k}.masks.png').convert('RGB')); g = V15.gaps(M[..., 0] > 127, M[..., 2] > 127)
    x0, y0, x1, y1 = g['bbox']; cx = (x0 + x1) / 2
    side = {'L': [], 'R': []}
    for q in g['gaps']:
        if abs(q['cx'] - cx) > .15 * (x1 - x0) and q['frac'] >= .03: side['R' if q['cx'] > cx else 'L'].append(q['frac'])
    # arm order in the data: arm 0 = side L of the data = screen right (+x); arm 1 = screen left
    on = {'R': s['armOffFrame'][0] <= .15, 'L': s['armOffFrame'][1] <= .15}
    gaps_ok = all(side[sd] or not on[sd] for sd in 'LR')
    rd = GR.read(f'{D}/{k}-C.png', f'{D}/{k}.masks.json')
    out = {'headTop': [round(hy0 / H, 4), head_in, 'whole head%s in frame, top >= 6 %%' % (' + horns' if s.get('horns') else '')],
           'eyesIn': [s['eyes'], eyes_in, 'both eyes in frame'],
           'eyesFromTop': [ef, .24 <= ef <= .32, 'eyes 24–32 % from the top'],
           'aboveRidge': [s['aboveRidge'], s['aboveRidge'] >= .30, 'above-ridge share >= .30'],
           'gaps': [{sd: [round(x * 100, 1) for x in side[sd]] for sd in 'LR'} | {'armOff': s['armOffFrame']}, gaps_ok, 'side sky gaps (arms on screen)'],
           'M2': [[rd['M2']['eye'], rd['M2']['p99']], rd['M2']['pass'], 'eyes brightest'],
           'catEars': [rd['M5']['catEars'], not rd['M5']['catEars'], 'no cat ears (M5)']}
    return out


def eye_guards(D, k, c):
    im = np.asarray(Image.open(f'{D}/{k}-close.png').convert('RGB')).astype(np.float64) / 255
    m = np.asarray(Image.open(f'{D}/{k}-close.eyes.png').convert('RGB')).astype(int)   # eye 0 = red-dominant, eye 1 = green-dominant (the engine tints flat colours)
    L = luma(im * 255); h, w = L.shape; yy, xx = np.mgrid[0:h, 0:w]; res = []
    for i, e in enumerate(c['eyeP']):
        mask = (m[..., i] > m[..., 1 - i] + 60) & (m[..., i] > 100)
        if mask.sum() < 20: res.append({'visible': False}); continue
        d = np.hypot(xx - e['c'][0], yy - e['c'][1]) / e['r']
        core, edge = mask & (d <= .3), mask & (d >= .75) & (d <= 1.0)
        if core.sum() < 3:   # the brow / lid hides the projected centre (head tipped down): the core = the middle of the visible glow
            ys, xs = np.where(mask); dc = np.hypot(xx - xs.mean(), yy - ys.mean()) / e['r']; core = mask & (dc <= .3)
        if core.sum() < 3 or edge.sum() < 3: res.append({'visible': False}); continue
        lc, le = float(L[core].mean()), float(L[edge].mean()); cl = lin(im[core]).mean(0)
        top, bot = mask & (d >= .6) & (yy < e['c'][1] - .4 * e['r']), mask & (d >= .6) & (yy > e['c'][1] + .4 * e['r'])
        res.append({'core': round(lc, 3), 'edge': round(le, 3), 'drop': round(1 - le / lc, 3), 'coreLin': [round(x, 3) for x in cl], 'bMinusR': round(float(cl[2] - cl[0]), 3),
                    'topRim': round(float(L[top].mean()), 3) if top.sum() else None, 'bottomRim': round(float(L[bot].mean()), 3) if bot.sum() else None})
    vis = [x for x in res if x.get('core') is not None]
    drop_ok = bool(vis) and all(x['drop'] >= .30 for x in vis); blue_ok = bool(vis) and all(x['bMinusR'] > .10 for x in vis)
    white = any(min(x['coreLin']) > .9 for x in vis)
    return {'eyes': res, 'drop': [min([x['drop'] for x in vis] or [0]), drop_ok, 'centre-to-edge luma drop >= 30 %'],
            'blue': [min([x['bMinusR'] for x in vis] or [0]), blue_ok and not white, 'core pale blue: B > R + .10 (linear), not white'],
            'pass': drop_ok and blue_ok and not white}


if __name__ == '__main__':
    D = sys.argv[1] if len(sys.argv) > 1 else 'renders/sunset-giant/pose'
    R = json.load(open(f'{D}/pose.json')); out = {}
    for k, r in R.items():
        o = {}
        if r.get('screen'): o['frame'] = frame_guards(D, k, r)
        if r.get('close'): o['close'] = eye_guards(D, k, r['close'])
        out[k] = o; print(k, json.dumps(o))
    json.dump(out, open(f'{D}/poseread.json', 'w'), indent=1)
