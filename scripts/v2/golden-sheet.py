#!/usr/bin/env python3
"""S1 LOOK golden sheets (docs/STUDY_VOLZE.md section 9): review/golden/golden-sheet.png = the stills G1..Gn side by side,
each tile 540 x 960 (lookmetrics --tiles nx1 scores it), and review/golden/phone-390.png = the same at phone width (390 px tiles).
S1b: --old <phone sheet of the previous round> also writes --review (old row on top, new row below, 390 px tiles, per shot).
No labels on the pictures (Season 1 rule).
  python3 scripts/v2/golden-sheet.py [--dir renders/golden] [--out review/golden] [--n 3] [--old review/golden/S1-phone-390.png --review S1b-review.png]"""
import argparse
import glob
import os

from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("--dir", default="renders/golden")
ap.add_argument("--out", default="review/golden")
ap.add_argument("--n", type=int, default=4)
ap.add_argument("--old", default=None)
ap.add_argument("--review", default="S1b-review.png")
ap.add_argument("--crop-still", default=None, help="S2b: a still (e.g. G2) whose 1:1 crop is added to the right of the review sheet")
ap.add_argument("--crop-box", default="auto", help="x0,y0,x1,y1 in the 1080x1920 still, or auto = solved from the head bounds in --json (head + torso, never cut)")
ap.add_argument("--json", default="review/golden/golden.json")
a = ap.parse_args()
files = sorted(glob.glob(os.path.join(a.dir, "G*.png")))
if len(files) != a.n:
    raise SystemExit(f"want {a.n} stills G1..G{a.n} in {a.dir}, found {len(files)}")
os.makedirs(a.out, exist_ok=True)
for name, w in (("golden-sheet.png", 540), ("phone-390.png", 390)):
    h = round(w * 16 / 9)
    sheet = Image.new("RGB", (len(files) * w, h), (0, 0, 0))
    for i, f in enumerate(files):
        sheet.paste(Image.open(f).convert("RGB").resize((w, h), Image.LANCZOS), (i * w, 0))
    sheet.save(os.path.join(a.out, name), optimize=True)
    print(name, sheet.size)
if a.old:   # old vs new per shot: the first n tiles of the old phone sheet on top, the new stills below (390 px tiles); S2b: + a 1:1 crop of one still on the right
    w, h = 390, round(390 * 16 / 9)
    old = Image.open(a.old).convert("RGB")
    crop = None
    if a.crop_still:
        f = [f for f in files if os.path.basename(f).startswith(a.crop_still)][0]
        im = Image.open(f).convert("RGB"); W, Hh = im.size
        if a.crop_box == "auto":   # S2c: the head box (fractions of the frame, from the palette measure) padded 10 % of its width / 6 % of its height, + 1.1 head heights of torso
            import json
            sh = [s for s in json.load(open(a.json))["shots"] if s["shot"].startswith(a.crop_still)][0]["palette"]["measure"]["head"]
            hw, hh = (sh["x1"] - sh["x0"]) * W, (sh["y1"] - sh["y0"]) * Hh
            x0, x1 = sh["x0"] * W - .10 * hw, sh["x1"] * W + .10 * hw; y0, y1 = sh["y0"] * Hh - .06 * hh, sh["y1"] * Hh + 1.1 * hh
            x0, y0, x1, y1 = max(0, int(x0)), max(0, int(y0)), min(W, int(x1)), min(Hh, int(y1))
            print("crop box", x0, y0, x1, y1, "head", [round(sh[k], 3) for k in ("x0", "y0", "x1", "y1")])
        else:
            x0, y0, x1, y1 = [int(v) for v in a.crop_box.split(",")]
        crop = im.crop((x0, y0, x1, y1))   # 1:1, no resampling
    cw = crop.size[0] if crop else 0
    H = max(2 * h, crop.size[1] if crop else 0)
    sheet = Image.new("RGB", (len(files) * w + cw, H), (0, 0, 0))
    for i, f in enumerate(files):
        sheet.paste(old.crop((i * w, 0, (i + 1) * w, h)), (i * w, 0))
        sheet.paste(Image.open(f).convert("RGB").resize((w, h), Image.LANCZOS), (i * w, h))
    if crop:
        sheet.paste(crop, (len(files) * w, 0))
    sheet.save(os.path.join(a.out, a.review), optimize=True)
    print(a.review, sheet.size)
