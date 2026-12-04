#!/usr/bin/env python3
"""R2c golden:check — perceptual comparison of the re-rendered golden set against the committed baseline (review/golden/baseline/).

  python3 scripts/v2/goldendiff.py --base review/golden/baseline --new <dir with the same file names> [--json out.json]

Every picture is resized to 270 x 480 (LANCZOS) and compared in CIE Lab: the mean dE76 over the frame, the worst 6 x 6 tile mean (a hero that vanishes,
a crowd that turns navy, a prop that moves), and the dHash Hamming distance (128 bits, structure). Bands (never loosened without the owner):
mean dE <= 2.0, worst tile dE <= 8.0, dHash <= 12. Exit 1 on any FAIL.
"""
import argparse
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image

MEAN_DE, TILE_DE, HASH_MAX = 2.0, 8.0, 12
SIZE = (270, 480)


def load(path):
    return Image.open(path).convert("RGB").resize(SIZE, Image.LANCZOS)


def lab(im):
    return cv2.cvtColor(np.asarray(im, dtype=np.float32) / 255.0, cv2.COLOR_RGB2Lab)


def dhash(im):
    g = np.asarray(im.convert("L").resize((9, 16), Image.LANCZOS), dtype=np.int32)
    return (g[:, 1:] > g[:, :-1]).flatten()


def compare(a, b):
    la, lb = lab(a), lab(b)
    d = np.sqrt(((la - lb) ** 2).sum(axis=2))
    th, tw = SIZE[1] // 6, SIZE[0] // 6
    tiles = [d[y:y + th, x:x + tw].mean() for y in range(0, SIZE[1] - th + 1, th) for x in range(0, SIZE[0] - tw + 1, tw)]
    return {"meanDE": round(float(d.mean()), 3), "worstTileDE": round(float(max(tiles)), 3), "dhash": int((dhash(a) != dhash(b)).sum())}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="review/golden/baseline")
    ap.add_argument("--new", required=True)
    ap.add_argument("--json", default=None)
    a = ap.parse_args()
    names = sorted(f for f in os.listdir(a.base) if f.endswith(".png"))
    if not names:
        print("FAIL perceptual: no baseline pictures in", a.base)
        sys.exit(1)
    out, fails = {}, []
    for n in names:
        p = os.path.join(a.new, n)
        if not os.path.exists(p):
            fails.append(f"{n}: missing in the new render")
            continue
        r = compare(load(os.path.join(a.base, n)), load(p))
        bad = [k for k, ok in (("meanDE", r["meanDE"] <= MEAN_DE), ("worstTileDE", r["worstTileDE"] <= TILE_DE), ("dhash", r["dhash"] <= HASH_MAX)) if not ok]
        r["pass"] = not bad
        out[n] = r
        if bad:
            fails.append(f"{n}: " + ", ".join(f"{k} {r[k]}" for k in bad))
        print(("ok  " if not bad else "FAIL"), n, r)
    res = {"pass": not fails, "bands": {"meanDE": MEAN_DE, "worstTileDE": TILE_DE, "dhash": HASH_MAX}, "pictures": out, "fails": fails}
    if a.json:
        json.dump(res, open(a.json, "w"), indent=1)
    print(("PASS" if res["pass"] else "FAIL") + " perceptual vs the baseline" + ("" if res["pass"] else ": " + "; ".join(fails)))
    sys.exit(0 if res["pass"] else 1)


main()
