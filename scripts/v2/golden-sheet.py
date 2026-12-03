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
if a.old:   # old vs new per shot: the first n tiles of the old phone sheet on top, the new stills below (390 px tiles)
    w, h = 390, round(390 * 16 / 9)
    old = Image.open(a.old).convert("RGB")
    sheet = Image.new("RGB", (len(files) * w, 2 * h), (0, 0, 0))
    for i, f in enumerate(files):
        sheet.paste(old.crop((i * w, 0, (i + 1) * w, h)), (i * w, 0))
        sheet.paste(Image.open(f).convert("RGB").resize((w, h), Image.LANCZOS), (i * w, h))
    sheet.save(os.path.join(a.out, a.review), optimize=True)
    print(a.review, sheet.size)
