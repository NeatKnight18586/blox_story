#!/usr/bin/env python3
"""R2c owner review sheet (review/golden/R2c-review.png, long side <= 1600 px): BEFORE (the committed R2a / R2b2 renders, copied aside by the workflow before the
re-render) over AFTER, G1 G2 G3 + G5 at 0.9 / 2.9 / 5.4 s (260 x 462 tiles), then the move test every second (before = the R2b2 clip, after = the R2c clip, 156 x 277).
  python3 scripts/v2/r2c-review.py --before renders/before --stills renders/golden --flight renders/golden-flight --move renders/move-clip --out review/golden/R2c-review.png
No labels on the pictures; a thin margin strip names the rows."""
import argparse
import os
import subprocess
import tempfile

from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument("--before", default="renders/before")
ap.add_argument("--stills", default="renders/golden")
ap.add_argument("--flight", default="renders/golden-flight")
ap.add_argument("--move", default="renders/move-clip")
ap.add_argument("--out", default="review/golden/R2c-review.png")
a = ap.parse_args()
TW, TH, MW, MH, STRIP = 260, 462, 156, 277, 18


def frame_of(video, t, tmp):
    p = os.path.join(tmp, f"v{abs(hash((video, t)))}.png")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{t:.3f}", "-i", video, "-vframes", "1", p], check=True)
    return Image.open(p).convert("RGB")


def fit(im, w, h):
    return im.resize((w, h), Image.LANCZOS)


tmp = tempfile.mkdtemp()
gs = Image.open(os.path.join(a.before, "golden-sheet.png")).convert("RGB")   # three 540 x 960 tiles
before = [gs.crop((i * 540, 0, (i + 1) * 540, 960)) for i in range(3)]
times = [0.9, 2.9, 5.4]
old_flight = os.path.join(a.before, "S2-flight.mp4")
before += [frame_of(old_flight, t, tmp) if os.path.exists(old_flight) else Image.new("RGB", (270, 480), (40, 40, 40)) for t in times]
names = ["G1_superwide", "G2_volzeCU", "G3_highDrone"]
after = [Image.open(os.path.join(a.stills, n + ".png")).convert("RGB") for n in names]
after += [Image.open(os.path.join(a.flight, f"F{int(round(t * 60)):04d}.png")).convert("RGB") for t in times]
mv_old = os.path.join(a.before, "move-test.mp4")
mv_before = [frame_of(mv_old, s + .5, tmp) if os.path.exists(mv_old) else Image.new("RGB", (540, 960), (40, 40, 40)) for s in range(10)]
mv_after = [Image.open(os.path.join(a.move, f"F{s * 60 + 30:04d}.png")).convert("RGB") for s in range(10)]
W = 6 * TW
H = STRIP + 2 * TH + STRIP + 2 * MH
sheet = Image.new("RGB", (max(W, 10 * MW), H), (20, 22, 26))
d = ImageDraw.Draw(sheet)
d.text((4, 3), "G1 G2 G3 | G5 0.9 / 2.9 / 5.4 s     top: before (R2a)   bottom: after (R2c)", fill=(230, 230, 230))
for i in range(6):
    sheet.paste(fit(before[i], TW, TH), (i * TW, STRIP))
    sheet.paste(fit(after[i], TW, TH), (i * TW, STRIP + TH))
y = STRIP + 2 * TH
d.text((4, y + 3), "move test every second     top: before (R2b2)   bottom: after (R2c, steady camera, constant walk)", fill=(230, 230, 230))
for i in range(10):
    sheet.paste(fit(mv_before[i], MW, MH), (i * MW, y + STRIP))
    sheet.paste(fit(mv_after[i], MW, MH), (i * MW, y + STRIP + MH))
sheet.save(a.out, optimize=True)
print(a.out, sheet.size)
