#!/usr/bin/env python3
"""SEA-1d ocean top-down realism gates (pure numpy on PNG frames). Exit 1 on FAIL.

SPECTRUM  what the eye reads as "static" is what MOVES: the mean 2D power spectrum (Hann window) of consecutive-frame luma differences over the hold,
          open-water region, at 540 x 960 (box-downsampled, the owner's measuring size). Its share at radial frequency 0.15-0.5 cycles/px (the finest
          band) must be <= 0.295 = half the SEA-1c value (0.59 on its dive hold; the owner's SEA-1d rule). The still frame's finest band <= 15 %.
STRIPE    no single regular wave may dominate: among the spectral bins at r 0.02-0.5 c/px holding >= 0.1 % of the energy, the strongest is <= 8 x the
          mean of its annulus in the MOTION spectrum (SEA-1c: 12.3 x at 19 px = the owner's moving stripe) and <= 25 x in the still spectrum; the x-t slice
          profile (column-mean std / row-mean std, the owner's 15 / 2.4 measure) is reported.
SHIMMER   open water, consecutive hold frames: mean |dY| (0-255 luma, 540 x 960) <= 0.380 (D-OCEAN-WATER, SEA-1d: farm run 47389403131 measured 0.380, accepted; was 0.3725).
TILE      (--tile PNG, an open-water still): no visible repeat of the baked tile: the normalised autocorrelation of the high-passed luma (minus a sigma 20 px
          blur) has no peak > 0.35 beyond 64 px from the origin (scale B repeats at ~150 px on F1, A at ~400 px).
Regions: OPEN WATER of the F1 hold = the bands above and below the fleet (--region x0,y0,x1,y1 as fractions; the farm runs both).
Usage: python3 scripts/v2/oceanspec.py --frames DIR [--hold 180] [--region x0,y0,x1,y1 (fractions)] [--json out.json] [--label old]
"""
import argparse
import glob
import json
import os
import sys

import numpy as np
from PIL import Image

LIM = {"fine": 0.295, "fineStill": 0.15, "line": 8.0, "lineStill": 25.0, "lineMinShare": 0.001, "shimmer": 0.380, "tile": 0.35}


def luma(path, size=None, region=(0, 0, 1, 1)):
    im = Image.open(path).convert("RGB")
    if size:
        im = im.resize(size, Image.BOX)
    a = np.asarray(im, dtype=np.float64)
    y = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    h, w = y.shape
    x0, y0, x1, y1 = region
    return y[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]


def power(y):
    y = y - y.mean()
    h, w = y.shape
    win = np.outer(np.hanning(h), np.hanning(w))
    p = np.abs(np.fft.fft2(y * win)) ** 2
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(w)[None, :]
    return p, np.sqrt(fx ** 2 + fy ** 2)


def shares(p, r):
    p = p.copy()
    p[0, 0] = 0
    tot = p.sum() or 1.0
    ring = np.floor(r / 0.005).astype(int)
    m = (r >= 0.02) & (r <= 0.5)
    sig = m & (p >= LIM["lineMinShare"] * tot)
    rs = np.bincount(ring[m], p[m], minlength=ring.max() + 1) / np.maximum(np.bincount(ring[m], minlength=ring.max() + 1), 1)
    q = np.where(sig, p / np.maximum(rs[ring], 1e-12), 0)
    i = np.unravel_index(np.argmax(q), q.shape)
    return {"fine": round(float(p[(r >= 0.15) & (r <= 0.5)].sum() / tot), 4), "line": round(float(q[i]), 1), "linePeriodPx": round(float(1 / max(r[i], 1e-9)), 1),
            "bands": {f"{a}-{b}": round(float(p[(r >= a) & (r < b)].sum() / tot), 4) for a, b in [(0, .01), (.01, .03), (.03, .08), (.08, .15), (.15, .5)]}}


def spectrum(y):
    y = y - y.mean()
    h, w = y.shape
    win = np.outer(np.hanning(h), np.hanning(w))
    p = np.abs(np.fft.fft2(y * win)) ** 2
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(w)[None, :]
    r = np.sqrt(fx ** 2 + fy ** 2)
    p[0, 0] = 0
    tot = p.sum() or 1.0
    fine = p[(r >= 0.15) & (r <= 0.5)].sum() / tot
    q = p.copy()
    q[r < 0.01] = 0
    i = np.unravel_index(np.argmax(q), q.shape)
    per = 1 / max(r[i], 1e-9)
    col, row = y.mean(axis=0), y.mean(axis=1)
    return {"fine": round(float(fine), 4), "peak": round(float(q[i] / tot), 4), "peakPeriodPx": round(float(per), 1),
            "colStd": round(float(col.std()), 2), "rowStd": round(float(row.std()), 2),
            "profile": round(float(max(col.std(), row.std()) / max(min(col.std(), row.std()), 1e-6)), 2),
            "bands": {f"{a}-{b}": round(float(p[(r >= a) & (r < b)].sum() / tot), 4) for a, b in [(0, .01), (.01, .03), (.03, .08), (.08, .15), (.15, .5)]}}


def tile_check(path):
    y = luma(path)
    from PIL import ImageFilter
    b = np.asarray(Image.fromarray(np.clip(y, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(20)), dtype=np.float64)
    d = y - b
    d -= d.mean()
    f = np.fft.fft2(d, s=(2 * d.shape[0], 2 * d.shape[1]))
    ac = np.fft.ifft2(np.abs(f) ** 2).real
    ac /= ac[0, 0] or 1
    h, w = ac.shape
    yy, xx = np.meshgrid(np.minimum(np.arange(h), h - np.arange(h)), np.minimum(np.arange(w), w - np.arange(w)), indexing="ij")
    rr = np.hypot(yy, xx)
    m = (rr > 64) & (yy < d.shape[0] / 2) & (xx < d.shape[1] / 2)
    i = np.unravel_index(np.argmax(np.where(m, ac, -1)), ac.shape)
    return {"peak": round(float(ac[i]), 3), "lagPx": [int(yy[i]), int(xx[i])], "pass": bool(ac[i] <= LIM["tile"])}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tile")
    ap.add_argument("--frames")
    ap.add_argument("--hold", type=int, default=180)
    ap.add_argument("--region", default="0,0,1,1")
    ap.add_argument("--json")
    ap.add_argument("--label", default="")
    a = ap.parse_args()
    if a.tile:
        t = tile_check(a.tile)
        print(f"tile repeat {a.tile}: autocorrelation peak {t['peak']} at lag {t['lagPx']} px (limit {LIM['tile']}) {'PASS' if t['pass'] else 'FAIL'}")
        if a.json:
            json.dump({"tile": t}, open(a.json, "w"), indent=1)
        sys.exit(0 if t["pass"] else 1)
    reg = tuple(float(v) for v in a.region.split(","))
    files = sorted(glob.glob(os.path.join(a.frames, "*.png")))[:a.hold]
    mid = files[len(files) // 2]
    s540 = spectrum(luma(mid, (540, 960), reg))
    sNat = spectrum(luma(mid, None, reg))
    still = shares(*power(luma(mid, (540, 960), reg)))
    prev, diffs, acc, rows = None, [], None, []
    for k, f in enumerate(files):
        y = luma(f, (540, 960), reg)
        rows.append(y[y.shape[0] // 2])
        if prev is not None:
            diffs.append(float(np.abs(y - prev).mean()))
            if k % 3 == 0:
                p, r = power(y - prev)
                acc = p if acc is None else acc + p
        prev = y
    motion = shares(acc, r) if acc is not None else None
    xt = np.array(rows)
    xtp = {"colStd": round(float(xt.mean(axis=0).std()), 2), "rowStd": round(float(xt.mean(axis=1).std()), 2)}
    sh = {"frames": len(files), "meanAbsDiff": round(float(np.mean(diffs)), 3) if diffs else None, "max": round(float(np.max(diffs)), 3) if diffs else None}
    fails = []
    if motion and motion["fine"] > LIM["fine"]:
        fails.append(f"motion spectrum fine {motion['fine']:.3f} > {LIM['fine']}")
    if still["fine"] > LIM["fineStill"]:
        fails.append(f"still spectrum fine {still['fine']:.3f} > {LIM['fineStill']}")
    for k, v, lim in (("motion", motion, LIM["line"]), ("still", still, LIM["lineStill"])):
        if v and v["line"] > lim:
            fails.append(f"stripe {k} line {v['line']}x at {v['linePeriodPx']} px > {lim}x")
    if sh["meanAbsDiff"] is not None and sh["meanAbsDiff"] > LIM["shimmer"]:
        fails.append(f"shimmer {sh['meanAbsDiff']} > {LIM['shimmer']}")
    out = {"label": a.label, "frames": a.frames, "region": reg, "limits": LIM, "motion": motion, "still": still, "xtSlice": xtp, "spectrum540": s540, "spectrumNative": sNat, "shimmer": sh, "fails": fails, "pass": not fails}
    print(f"{a.label:6} motion fine {motion['fine']:.3f} line {motion['line']}x@{motion['linePeriodPx']}px | still fine {still['fine']:.3f} line {still['line']}x@{still['linePeriodPx']}px"
          f" | x-t col/row std {xtp['colStd']}/{xtp['rowStd']} | shimmer {sh['meanAbsDiff']} | {'PASS' if not fails else 'FAIL ' + '; '.join(fails)}")
    if a.json:
        os.makedirs(os.path.dirname(a.json) or ".", exist_ok=True)
        json.dump(out, open(a.json, "w"), indent=1)
    sys.exit(0 if not fails else 1)


if __name__ == "__main__":
    main()
