#!/usr/bin/env python3
"""S1 LOOK golden sheets (docs/STUDY_VOLZE.md section 9): review/golden/golden-sheet.png = the four stills G1..G4 side by side,
each tile 540 x 960 (lookmetrics --tiles 4x1 scores it), and review/golden/phone-390.png = the same at phone width (390 px tiles).
No labels on the pictures (Season 1 rule).
  python3 scripts/v2/golden-sheet.py [--dir renders/golden] [--out review/golden]"""
import argparse
import glob
import os

from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("--dir", default="renders/golden")
ap.add_argument("--out", default="review/golden")
a = ap.parse_args()
files = sorted(glob.glob(os.path.join(a.dir, "G*.png")))
if len(files) != 4:
    raise SystemExit(f"want 4 stills G1..G4 in {a.dir}, found {len(files)}")
os.makedirs(a.out, exist_ok=True)
for name, w in (("golden-sheet.png", 540), ("phone-390.png", 390)):
    h = round(w * 16 / 9)
    sheet = Image.new("RGB", (4 * w, h), (0, 0, 0))
    for i, f in enumerate(files):
        sheet.paste(Image.open(f).convert("RGB").resize((w, h), Image.LANCZOS), (i * w, 0))
    sheet.save(os.path.join(a.out, name), optimize=True)
    print(name, sheet.size)
