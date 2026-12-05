#!/usr/bin/env python3
"""SHIP-1b fleet review: the stills as one contact sheet (<= 1600 px, no labels) + the 4 s drift as an mp4.

  python3 scripts/v2/fleet-sheet.py --stills renders/fleet --out review/sea/fleet-sheet.png --grid renders/fleet-grid.png \
      [--flight renders/fleet-flight --mp4 review/sea/fleet-flight.mp4 --fps 30]
Sheet 1170 x 1386 = two rows of 390 x 693 tiles, left to right:
  row 1: F1 dusk (70-degree oblique, fog line at the top) | F1 night (the lanterns trace the spiral) | F1 dusk rendered at PHONE width 390 px (1:1)
  row 2: the hero ship 3/4 close with 10 R6 placeholders on deck | deck eye height across to the side-by-side neighbours | along a ship-to-ship rope
--grid: the same six 1080 x 1920 stills (+ the middle drift frame instead of the phone copy) as a 3 x 2 grid for lookmetrics --tiles 3x2.
"""
import argparse
import glob
import os
import subprocess

from PIL import Image

ROW1 = ["F1_dusk", "F1_night", "F1_dusk_phone", "F1_night_phone"]   # SHIP-1c round 2: the night phone copy too (4 columns, 1560 px)
ROW2 = ["HERO34", "DECK", "ROPE"]
TW, TH = 390, 693


def tile(path):
    im = Image.open(path).convert("RGB")
    return im if im.size == (TW, TH) else im.resize((TW, TH), Image.LANCZOS)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--grid")
    ap.add_argument("--flight")
    ap.add_argument("--mp4")
    ap.add_argument("--fps", type=int, default=30)
    a = ap.parse_args()
    s = Image.new("RGB", (TW * 4, TH * 2), (17, 17, 17))
    for r, row in enumerate([ROW1, ROW2]):
        for c, k in enumerate(row):
            p = os.path.join(a.stills, k + ".png")
            if os.path.exists(p):
                s.paste(tile(p), (c * TW, r * TH))
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    s.save(a.out, optimize=True)
    print("sheet", a.out, s.size)
    if a.grid:
        frames = sorted(glob.glob(os.path.join(a.flight or "", "F*.png"))) if a.flight else []
        mid = [frames[len(frames) // 2]] if frames else [os.path.join(a.stills, "F1_dusk_phone.png")]   # SHIP-1c: no drift this round
        keys = [os.path.join(a.stills, k + ".png") for k in ["F1_dusk", "F1_night"]] + mid + [os.path.join(a.stills, k + ".png") for k in ROW2]
        keys = [k for k in keys if os.path.exists(k)][:6]
        g = Image.new("RGB", (TW * 3, TH * 2), (17, 17, 17))
        for i, k in enumerate(keys):
            g.paste(tile(k), ((i % 3) * TW, (i // 3) * TH))
        g.save(a.grid, optimize=True)
        print("grid", a.grid, len(keys), "tiles")
    if a.flight and a.mp4:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(a.fps), "-i", os.path.join(a.flight, "F%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p",
                        "-crf", "18", "-movflags", "+faststart", a.mp4], check=True)
        print("mp4", a.mp4)


if __name__ == "__main__":
    main()
