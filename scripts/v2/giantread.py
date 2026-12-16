#!/usr/bin/env python3
"""scripts/v2/giantread.py — Sunset Giant READ checker (look-dev round 3). Judges one frame against the target
"at 390 px, in 1 second: a mountain that stood up — huge, ancient, cold — and its face is the first thing you see".

  python3 scripts/v2/giantread.py <frame.png> <masks.json>  → JSON on stdout

masks.json (written by scripts/v2/icegiant-lookdev.js --masks, from the renderer): {"size": [w, h] (390 wide),
"png": "<id>.masks.png" (R = giant visible, G = eyes visible, B = sky; > 127 = in), "faceBox": [x0, y0, x1, y1] (px in that size,
brow top → chin, cheek to cheek), "plaza": 0.3 (bottom fraction), "birds": [wingspan px at 390 wide, ...] | null (no birds)}.
The frame is downscaled to the masks' size (390 wide, LANCZOS). Luma = Rec.709 on sRGB values, 0..1.
  M1 FOCUS       RMS luma contrast (std) in the face box >= 1.5 x the frame's global std
  M2 EYES        mean eye luma >= the frame's 99th percentile
  M3 SEPARATION  |mean giant - mean sky in a 20-px ring around the giant| >= .15
  M4 PLAZA       mean plaza luma (bottom 30 %) <= mean of the brightest 25 % of giant pixels (eyes excluded)
  M5 SILHOUETTE  the giant mask's top contour has 5..9 local peaks (prominence >= 3 px); FAIL 'cat ears' when the 2 highest peaks are
                 mirror-symmetric about the face-box centre (|dx1 + dx2| <= 6 % of the giant's width AND |y1 - y2| <= 8 % of its visible height)
  M6 FACE PLANES k-means (k=4) on face-box luma: >= 3 clusters each >= 6 % of the box, neighbouring (sorted) means >= .08 apart
  M7 BIRDS       every bird's wingspan >= 12 px at 390 wide (PASS when birds were removed: birds = null)
Pure numpy + PIL; the metric functions take arrays so tests/v2/test_giantread.py checks them on synthetic images.
"""
import json, os, sys
import numpy as np
from PIL import Image


def luma(rgb):
    a = np.asarray(rgb, dtype=np.float64) / 255.0
    return a[..., 0] * .2126 + a[..., 1] * .7152 + a[..., 2] * .0722


def dilate(mask, r):
    """square dilation by r px (separable running max)"""
    m = mask.copy()
    for ax in (0, 1):
        out = m.copy()
        for s in range(1, r + 1):
            out |= np.roll(m, s, axis=ax) & _valid(m.shape, s, ax)
            out |= np.roll(m, -s, axis=ax) & _valid(m.shape, -s, ax)
        m = out
    return m


def _valid(shape, s, ax):
    v = np.ones(shape, bool)
    if ax == 0:
        if s > 0: v[:s, :] = False
        else: v[s:, :] = False
    else:
        if s > 0: v[:, :s] = False
        else: v[:, s:] = False
    return v


def kmeans1d(x, k=4, iters=40):
    x = np.asarray(x, float).ravel()
    c = np.quantile(x, (np.arange(k) + .5) / k)
    for _ in range(iters):
        lab = np.argmin(np.abs(x[:, None] - c[None, :]), axis=1)
        nc = np.array([x[lab == i].mean() if np.any(lab == i) else c[i] for i in range(k)])
        if np.allclose(nc, c): break
        c = nc
    lab = np.argmin(np.abs(x[:, None] - c[None, :]), axis=1)
    return c, np.array([(lab == i).mean() for i in range(k)])


def m1_focus(L, box):
    x0, y0, x1, y1 = box
    f = L[y0:y1, x0:x1]
    face, glob = float(f.std()), float(L.std())
    return {'face': round(face, 4), 'global': round(glob, 4), 'ratio': round(face / max(glob, 1e-6), 3), 'pass': face >= 1.5 * glob}


def m2_eyes(L, eyes):
    if not eyes.any(): return {'eye': None, 'p99': round(float(np.percentile(L, 99)), 4), 'pass': False, 'note': 'no visible eye pixels'}
    e, p = float(L[eyes].mean()), float(np.percentile(L, 99))
    return {'eye': round(e, 4), 'p99': round(p, 4), 'pass': e >= p}


def m3_separation(L, giant, sky, ring=20):
    rg = dilate(giant, ring) & ~giant & sky
    if not rg.any() or not giant.any(): return {'giant': None, 'ring': None, 'diff': 0, 'pass': False, 'note': 'no sky ring'}
    g, s = float(L[giant].mean()), float(L[rg].mean())
    return {'giant': round(g, 4), 'ring': round(s, 4), 'diff': round(abs(g - s), 4), 'pass': abs(g - s) >= .15}


def m4_plaza(L, giant, eyes, frac=.3):
    h = L.shape[0]
    plaza = float(L[int(round(h * (1 - frac))):, :].mean())
    gv = np.sort(L[giant & ~dilate(eyes, 2)])
    if gv.size == 0: return {'plaza': round(plaza, 4), 'giantLit': None, 'pass': False}
    lit = float(gv[int(len(gv) * .75):].mean())
    return {'plaza': round(plaza, 4), 'giantLit': round(lit, 4), 'ratio': round(plaza / max(lit, 1e-6), 3), 'pass': plaza <= lit}


def top_contour(giant):
    h, w = giant.shape
    any_ = giant.any(axis=0)
    top = np.where(any_, np.argmax(giant, axis=0), h).astype(float)
    return top, any_


def peaks(top, any_, prom=3.0, smooth=3):
    """local peaks of the top contour (smaller y = higher) with topographic prominence >= prom px"""
    xs = np.where(any_)[0]
    if xs.size < 3: return []
    y = top[xs[0]:xs[-1] + 1].copy()
    y[np.isinf(y)] = y[~np.isinf(y)].max() if np.any(~np.isinf(y)) else 0
    hgt = -y
    if smooth > 1:
        k = np.ones(smooth) / smooth
        hgt = np.convolve(np.pad(hgt, smooth // 2, mode='edge'), k, mode='valid')[:len(y)]
    out = []
    n = len(hgt)
    i = 0
    while i < n:   # plateaus: a run of equal values counts once, at its middle
        j = i
        while j + 1 < n and hgt[j + 1] == hgt[i]: j += 1
        left = hgt[i - 1] if i > 0 else -np.inf
        right = hgt[j + 1] if j + 1 < n else -np.inf
        if hgt[i] > left and hgt[i] > right:
            p = hgt[i]
            # prominence: drop to the higher of the two lowest points before a higher peak on each side
            lmin = p
            for a in range(i - 1, -1, -1):
                if hgt[a] > p: break
                lmin = min(lmin, hgt[a])
            rmin = p
            for b in range(j + 1, n):
                if hgt[b] > p: break
                rmin = min(rmin, hgt[b])
            pr = p - max(lmin, rmin)
            if pr >= prom: out.append({'x': int(xs[0] + (i + j) // 2), 'h': float(p), 'prom': round(float(pr), 1)})
        i = j + 1
    return out


def m5_silhouette(giant, cx=None):
    top, any_ = top_contour(giant)
    pk = peaks(top, any_)
    xs = np.where(any_)[0]
    if xs.size == 0: return {'peaks': 0, 'pass': False, 'catEars': False}
    width = float(xs[-1] - xs[0] + 1)
    ys = np.where(giant.any(axis=1))[0]
    vis_h = float(ys[-1] - ys[0] + 1)
    cx = float(cx) if cx is not None else float(xs.mean())
    cat = False
    two = sorted(pk, key=lambda p: -p['h'])[:2]
    if len(two) == 2:
        dx = abs((two[0]['x'] - cx) + (two[1]['x'] - cx))
        dy = abs(two[0]['h'] - two[1]['h'])
        opposite = (two[0]['x'] - cx) * (two[1]['x'] - cx) < 0
        cat = bool(opposite and dx <= .06 * width and dy <= .08 * vis_h)
    n = len(pk)
    return {'peaks': n, 'top2': [[p['x'], round(-p['h'], 1)] for p in two], 'centre': round(cx, 1), 'catEars': cat, 'pass': (5 <= n <= 9) and not cat}


def m6_planes(L, box):
    x0, y0, x1, y1 = box
    f = L[y0:y1, x0:x1]
    c, share = kmeans1d(f, 4)
    order = np.argsort(c)
    big = [(float(c[i]), float(share[i])) for i in order if share[i] >= .06]
    gaps = [b[0] - a[0] for a, b in zip(big, big[1:])]
    ok = len(big) >= 3 and all(g >= .08 for g in gaps)
    return {'clusters': [[round(m, 3), round(s, 3)] for m, s in ((float(c[i]), float(share[i])) for i in order)], 'big': len(big),
            'minGap': round(min(gaps), 3) if gaps else 0, 'pass': ok}


def m7_birds(spans):
    if spans is None: return {'birds': 0, 'pass': True, 'note': 'no birds'}
    if not spans: return {'birds': 0, 'pass': True, 'note': 'no birds on screen'}
    return {'birds': len(spans), 'min': round(min(spans), 1), 'pass': min(spans) >= 12}


def read(frame_path, masks_path):
    M = json.load(open(masks_path))
    w, h = M['size']
    img = Image.open(frame_path).convert('RGB')
    if img.size != (w, h): img = img.resize((w, h), Image.LANCZOS)
    L = luma(img)
    mk = np.asarray(Image.open(os.path.join(os.path.dirname(masks_path), M['png'])).convert('RGB'))
    giant, eyes, sky = mk[..., 0] > 127, mk[..., 1] > 127, mk[..., 2] > 127
    return evaluate(L, giant, eyes, sky, M['faceBox'], M.get('birds'), M.get('plaza', .3))


def evaluate(L, giant, eyes, sky, box, birds=None, plaza=.3):
    box = [int(round(v)) for v in box]
    h, w = L.shape
    box = [max(0, box[0]), max(0, box[1]), min(w, box[2]), min(h, box[3])]
    r = {'M1': m1_focus(L, box), 'M2': m2_eyes(L, eyes), 'M3': m3_separation(L, giant & ~eyes, sky), 'M4': m4_plaza(L, giant, eyes, plaza),
         'M5': m5_silhouette(giant, (box[0] + box[2]) / 2), 'M6': m6_planes(L, box), 'M7': m7_birds(birds)}
    r['passed'] = sum(1 for k in r if r[k]['pass'])
    return r


if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    print(json.dumps(read(sys.argv[1], sys.argv[2]), indent=1))
