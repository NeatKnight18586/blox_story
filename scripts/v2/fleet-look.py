#!/usr/bin/env python3
"""SHIP-2 review: BEFORE (top row, ?old) vs AFTER (bottom row) for F3 dusk, F3 night, H4, D5, R8 (<= 1600 px, no labels), F3 night at 390 px (before | after, 1:1)
and the 4 s H4 life clip (60 fps mp4).
  python3 scripts/v2/fleet-look.py --before renders/fleet-old --after renders/fleet --out review/sea/fleet-look.png --phone review/sea/fleet-look-390.png [--life renders/fleet-life --mp4 review/sea/fleet-life.mp4]"""
import argparse, os, subprocess
from PIL import Image
IDS = ["F1_dusk", "F1_night", "HERO34", "DECK", "ROPE"]   # = F3 dusk, F3 night, H4, D5, R8


def main():
    ap = argparse.ArgumentParser()
    for k in ("--before", "--after", "--out", "--phone", "--life", "--mp4"):
        ap.add_argument(k)
    a = ap.parse_args()
    tw = 1600 // len(IDS); th = round(tw * 16 / 9)
    sheet = Image.new("RGB", (tw * len(IDS), th * 2), (17, 17, 17))
    for r, d in enumerate((a.before, a.after)):
        for c, k in enumerate(IDS):
            p = os.path.join(d, k + ".png")
            if os.path.exists(p):
                sheet.paste(Image.open(p).convert("RGB").resize((tw, th), Image.LANCZOS), (c * tw, r * th))
    sheet.save(a.out); print("sheet", sheet.size)
    if a.phone:
        ims = [Image.open(os.path.join(d, "F1_night_phone.png")).convert("RGB") for d in (a.before, a.after) if os.path.exists(os.path.join(d, "F1_night_phone.png"))]
        if ims:
            w = sum(i.width for i in ims); o = Image.new("RGB", (w, ims[0].height)); x = 0
            for i in ims: o.paste(i, (x, 0)); x += i.width
            o.save(a.phone); print("phone", o.size)
    if a.life and a.mp4:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "60", "-i", os.path.join(a.life, "L%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", a.mp4], check=True)


main()
