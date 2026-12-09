#!/usr/bin/env python3
"""Look metrics: score frames against the Volze reference numbers (docs/STUDY_VOLZE.md section 2).

Usage:
  python3 scripts/v2/lookmetrics.py <frames dir | image> [--tiles COLSxROWS] [--crop x0,y0,x1,y1] [--json out.json]

Every frame is resized to 270 px wide and only the top 60 % is scored (the caption band is excluded),
the same way the reference was measured. Prints the median of each metric, the target band and PASS/FAIL.
--tiles splits one contact sheet into COLS x ROWS equal tiles (blank tiles are skipped);
--crop (fractions 0..1) keeps a region of each tile first, e.g. to drop a label strip.
--guide (opt-in, owner RIG-2 decision): LOOK-DEV SHEETS only (rig1 / rig2 / rig3): the bands are printed as a GUIDE and never block
(exit 0, verdict "GUIDE"). Episode frames and the golden gates never pass --guide: there V1 stays a gate (exit 1 on a miss).
"""
import argparse
import glob
import json
import os
import sys

import cv2
import numpy as np

# Medians of 157 frames from 8 Volze Shorts (screen recordings, Dec 2026), measured by this script.
REFERENCE = {"luma": 0.52, "rms_contrast": 0.194, "tonal_range": 0.64, "colourfulness": 39, "saturation": 0.25, "detail": 664}

# Target bands. Detail is resolution sensitive: compare sheets rendered at >= 270 px tile width only.
BANDS = {
    "luma": (0.38, 0.62),
    "rms_contrast": (0.17, 0.26),
    "tonal_range": (0.58, 0.80),
    "colourfulness": (28, 60),
    "saturation": (0.18, 0.38),
    "detail": (400, 99999),
}

# D-OCEAN-NIGHT (docs/STYLE_LOCK.md, owner-approved): night + dusk ocean frames (--night) use a darker band; saturation is unchanged.
NIGHT_BANDS = dict(BANDS, luma=(0.12, 0.40), rms_contrast=(0.06, 0.26), tonal_range=(0.25, 0.80))


def metrics(img):
    w = 270
    img = cv2.resize(img, (w, max(1, int(img.shape[0] * w / img.shape[1]))), interpolation=cv2.INTER_AREA)
    img = img[: int(img.shape[0] * 0.6)]
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(float) / 255
    b, gg, r = [c.astype(float) for c in cv2.split(img)]
    rg = r - gg
    yb = 0.5 * (r + gg) - b
    col = np.sqrt(rg.std() ** 2 + yb.std() ** 2) + 0.3 * np.sqrt(rg.mean() ** 2 + yb.mean() ** 2)
    lap = cv2.Laplacian((g * 255).astype(np.uint8), cv2.CV_64F).var()
    p5, p95 = np.percentile(g, [5, 95])
    sat = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)[..., 1].mean() / 255
    return {"luma": g.mean(), "rms_contrast": g.std(), "tonal_range": p95 - p5,
            "colourfulness": col, "saturation": sat, "detail": lap}


def load(path, tiles, crop):
    files = sorted(glob.glob(os.path.join(path, "*.png")) + glob.glob(os.path.join(path, "*.jpg"))) if os.path.isdir(path) else [path]
    out = []
    for f in files:
        im = cv2.imread(f)
        if im is None:
            continue
        parts = [im]
        if tiles:
            cols, rows = tiles
            h, w = im.shape[:2]
            th, tw = h // rows, w // cols
            parts = [im[r * th:(r + 1) * th, c * tw:(c + 1) * tw] for r in range(rows) for c in range(cols)]
        for p in parts:
            if crop:
                h, w = p.shape[:2]
                x0, y0, x1, y1 = crop
                p = p[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]
            if p.size and p.mean() > 3:
                out.append(p)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("--tiles")
    ap.add_argument("--crop")
    ap.add_argument("--json")
    ap.add_argument("--night", action="store_true", help="D-OCEAN-NIGHT band for night / dusk ocean frames")
    ap.add_argument("--guide", action="store_true", help="look-dev sheets only: show the bands, never block (exit 0)")
    a = ap.parse_args()
    tiles = tuple(int(x) for x in a.tiles.lower().split("x")) if a.tiles else None
    crop = tuple(float(x) for x in a.crop.split(",")) if a.crop else None
    frames = load(a.src, tiles, crop)
    if not frames:
        print("no frames")
        sys.exit(2)
    rows = [metrics(f) for f in frames]
    bands = NIGHT_BANDS if a.night else BANDS
    med = {k: float(np.median([r[k] for r in rows])) for k in BANDS}
    fails = 0
    print(f"lookmetrics  n={len(rows)}  (reference = Volze medians)")
    for k, (lo, hi) in bands.items():
        ok = lo <= med[k] <= hi
        fails += not ok
        print(f"  {k:14s} {med[k]:8.3f}   ref {REFERENCE[k]:8.3f}   band {lo}-{hi if hi < 99999 else 'up'}   {'PASS' if ok else 'FAIL'}")
    print(f"LOOK {'GUIDE' if a.guide else 'PASS' if fails == 0 else 'FAIL'} ({fails} of {len(bands)} out of band{', look-dev guide: never blocks' if a.guide else ''})")
    if a.json:
        with open(a.json, "w") as fh:
            json.dump({"n": len(rows), "median": med, "reference": REFERENCE, "bands": bands, "fails": fails, "mode": "guide" if a.guide else "gate"}, fh, indent=1)
    sys.exit(0 if fails == 0 or a.guide else 1)


if __name__ == "__main__":
    main()
