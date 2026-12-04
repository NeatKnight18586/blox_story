#!/usr/bin/env python3
"""SEA-1/1b ocean review: the stills as one contact sheet (<= 1600 px, no labels) and the dive as an mp4.

Usage:
  python3 scripts/v2/ocean-sheet.py --stills renders/ocean --out review/sea/ocean-sheet.png
  python3 scripts/v2/ocean-sheet.py --flight renders/ocean-flight --mp4 review/sea/ocean-flight.mp4 [--size 540x960] [--fps 60]
SEA-1b sheet (1290 x 1599): a 3 x 3 grid of 300 x 533 tiles (left to right, top to bottom) = top-down dusk at three heights (fleet-high like F1,
mid, near a hull), the same at night, a box hull dropped into calm night water (rings bend the lantern streaks), a tentacle stand-in lifting out with
drip rings, a dusk wide; right column = the F1 frame (fleet-high top-down) at PHONE size, 390 x 693 at 1:1, dusk above, night below.
--grid writes the 3 x 3 grid alone (lookmetrics --tiles 3x3: every tile >= 270 px).
SEA-1d sheet (1590 x 711, --f1 with --waterbig): F1 dusk | F1 night | a 2x crop of F1 open water (native pixels below the fleet, the water-only
render) | F1 dusk at phone width 390 px. The 3 x 3 grid is still written by --grid for lookmetrics.
"""
import argparse
import glob
import os
import subprocess

from PIL import Image

ORDER = ["T1_duskHigh", "T2_duskMid", "T3_duskNear", "T4_nightHigh", "T5_nightMid", "T6_nightNear", "T7_nightDrop", "T8_duskTentacle", "T9_duskWide"]
PHONE = ["T1_duskHigh", "T4_nightHigh"]


def phone(path, w=390):
    im = Image.open(path).convert("RGB")
    return im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)


def sheet(stills, out, tile_w=300, cols=3, grid=None):
    ims = [Image.open(os.path.join(stills, k + ".png")).convert("RGB") for k in ORDER if os.path.exists(os.path.join(stills, k + ".png"))]
    th = round(tile_w * 16 / 9)
    rows = (len(ims) + cols - 1) // cols
    g = Image.new("RGB", (tile_w * cols, th * rows), (17, 17, 17))
    for i, im in enumerate(ims):
        g.paste(im.resize((tile_w, th), Image.LANCZOS), ((i % cols) * tile_w, (i // cols) * th))
    if grid:
        g.save(grid, optimize=True)
    ph = [phone(os.path.join(stills, k + ".png")) for k in PHONE if os.path.exists(os.path.join(stills, k + ".png"))]
    s = Image.new("RGB", (g.width + (390 if ph else 0), max(g.height, sum(p.height for p in ph))), (17, 17, 17))
    s.paste(g, (0, 0))
    y = 0
    for p in ph:
        s.paste(p, (g.width, y))
        y += p.height
    assert max(s.size) <= 1600, s.size
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    s.save(out, optimize=True)
    print("sheet", out, s.size)


def sheet_f1(stills, waterbig, out, tile_w=400):
    th = round(tile_w * 16 / 9)
    d = Image.open(os.path.join(stills, "T1_duskHigh.png")).convert("RGB")
    n = Image.open(os.path.join(stills, "T4_nightHigh.png")).convert("RGB")
    w = Image.open(os.path.join(waterbig, "T1_duskHigh.png")).convert("RGB")
    cw = tile_w // 2   # native pixels, shown at 2x
    ch = round(cw * 16 / 9)
    x0, y0 = (w.width - cw) // 2, round(w.height * .80)
    crop = w.crop((x0, y0, x0 + cw, y0 + ch)).resize((tile_w, th), Image.NEAREST)
    ph = phone(os.path.join(stills, "T1_duskHigh.png"))
    s = Image.new("RGB", (tile_w * 3 + ph.width, max(th, ph.height)), (17, 17, 17))
    for i, im in enumerate([d.resize((tile_w, th), Image.LANCZOS), n.resize((tile_w, th), Image.LANCZOS), crop]):
        s.paste(im, (i * tile_w, 0))
    s.paste(ph, (tile_w * 3, 0))
    assert max(s.size) <= 1600, s.size
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    s.save(out, optimize=True)
    print("sheet", out, s.size)


def mp4(flight, out, size, fps):   # SEA-1d: the farm encodes at 1080x1920 (--size 1080x1920)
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
    ap.add_argument("--grid")
    ap.add_argument("--f1", action="store_true")
    ap.add_argument("--waterbig", default="renders/ocean-waterbig")
    ap.add_argument("--flight")
    ap.add_argument("--mp4", default="review/sea/ocean-flight.mp4")
    ap.add_argument("--size", default="540x960")
    ap.add_argument("--fps", type=int, default=60)
    a = ap.parse_args()
    if a.stills:
        if a.f1:
            sheet_f1(a.stills, a.waterbig, a.out)
            if a.grid:
                sheet(a.stills, os.path.splitext(a.grid)[0] + "-sheet9.png", grid=a.grid)
        else:
            sheet(a.stills, a.out, grid=a.grid)
    if a.flight:
        mp4(a.flight, a.mp4, a.size, a.fps)
