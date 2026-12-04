#!/usr/bin/env python3
"""R2c review/move/cam-curves.png: camera speed and root speed over time, before (R2b2) vs after (R2c). Pure PIL (no matplotlib).
  python3 scripts/v2/camcurves.py [--json review/move/cam-curves.json] [--out review/move/cam-curves.png]   (1500 x 900)"""
import argparse
import json

from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument("--json", default="review/move/cam-curves.json")
ap.add_argument("--out", default="review/move/cam-curves.png")
a = ap.parse_args()
R = json.load(open(a.json))
W, H, M = 1500, 900, 70
im = Image.new("RGB", (W, H), (250, 250, 247))
d = ImageDraw.Draw(im)
fps, dur = R["fps"], R["dur"]
panels = [("ROOT speed (studs / s)", "root"), ("CAMERA speed (studs / s)", "cam")]
ymax = {k: max(max(R["before"][k]), max(R["after"][k])) * 1.1 for _, k in panels}
for pi, (title, key) in enumerate(panels):
    x0, x1, y0, y1 = M, W - 30, 50 + pi * 420, 50 + pi * 420 + 340
    d.rectangle((x0, y0, x1, y1), outline=(150, 150, 150))
    d.text((x0, y0 - 18), title + "    red = before (R2b2: per-step pulses, raw-root follow)    green = after (R2c: constant ground speed, steady proxy)", fill=(30, 30, 30))
    for g in range(0, 11):
        gx = x0 + (x1 - x0) * g / 10
        d.line((gx, y1, gx, y1 + 4), fill=(100, 100, 100))
        d.text((gx - 6, y1 + 6), f"{g}s", fill=(90, 90, 90))
    for g in range(0, 5):
        gy = y1 - (y1 - y0) * g / 4
        d.line((x0 - 4, gy, x1, gy), fill=(225, 225, 225))
        d.text((8, gy - 6), f"{ymax[key] * g / 4:.1f}", fill=(90, 90, 90))
    for name, col in (("before", (200, 50, 50)), ("after", (30, 150, 70))):
        v = R[name][key]
        pts = [(x0 + (x1 - x0) * (i + 1) / (fps * dur), y1 - (y1 - y0) * max(0.0, x) / ymax[key]) for i, x in enumerate(v)]
        d.line(pts, fill=col, width=2)
s = R["summary"]
d.text((M, H - 38), f"root speed deviation over the cruise: before {s['rootCruiseDeviationBefore'] * 100:.1f} %  after {s['rootCruiseDeviationAfter'] * 100:.2f} %   |   max camera acceleration: before {s['maxCamAccelBefore']} after {s['maxCamAccelAfter']} studs/s2", fill=(30, 30, 30))
im.save(a.out, optimize=True)
print(a.out, im.size)
