#!/usr/bin/env python3
"""SEA-1 ocean review: the 6 stills as one 3 x 2 contact sheet (<= 1600 px, no labels) and the dive as an mp4.

Usage:
  python3 scripts/v2/ocean-sheet.py --stills renders/ocean --out review/sea/ocean-sheet.png
  python3 scripts/v2/ocean-sheet.py --flight renders/ocean-flight --mp4 review/sea/ocean-flight.mp4 [--size 540x960] [--fps 60]
Tile order (left to right, top to bottom): S1 dusk XW, S2 night XW (lantern reflections), S3 morning CU of the waterline,
S4 underwater XW looking up, S5 the transition frame through the surface, S6 the turning water top-down.
"""
import argparse
import glob
import os
import subprocess

from PIL import Image

ORDER = ["S1_duskXW", "S2_nightXW", "S3_morningCU", "S4_underXW", "S5_transition", "S6_turnTop"]


def sheet(stills, out, tile_w=440, cols=3):
    ims = [Image.open(os.path.join(stills, k + ".png")).convert("RGB") for k in ORDER if os.path.exists(os.path.join(stills, k + ".png"))]
    th = round(tile_w * 16 / 9)
    rows = (len(ims) + cols - 1) // cols
    s = Image.new("RGB", (tile_w * cols, th * rows), (17, 17, 17))
    for i, im in enumerate(ims):
        s.paste(im.resize((tile_w, th), Image.LANCZOS), ((i % cols) * tile_w, (i // cols) * th))
    assert max(s.size) <= 1600, s.size
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    s.save(out, optimize=True)
    print("sheet", out, s.size)


def mp4(flight, out, size, fps):
    n = len(glob.glob(os.path.join(flight, "F*.png")))
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    w, h = size.split("x")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", os.path.join(flight, "F%04d.png"), "-vf", f"scale={w}:{h}:flags=lanczos",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", out], check=True)
    print("mp4", out, n, "frames", fps, "fps")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills")
    ap.add_argument("--out", default="review/sea/ocean-sheet.png")
    ap.add_argument("--flight")
    ap.add_argument("--mp4", default="review/sea/ocean-flight.mp4")
    ap.add_argument("--size", default="540x960")
    ap.add_argument("--fps", type=int, default=60)
    a = ap.parse_args()
    if a.stills:
        sheet(a.stills, a.out)
    if a.flight:
        mp4(a.flight, a.mp4, a.size, a.fps)
