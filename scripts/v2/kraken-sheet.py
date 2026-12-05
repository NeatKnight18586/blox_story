#!/usr/bin/env python3
"""KRAKEN-1a contact sheet (<= 1600 px): each shortlisted candidate = its 3/4 view (kraken + hero ship for scale) over its close-up, with a margin label strip:
id, name, tris, parts, separate tentacles (count), eye part.   python3 scripts/v2/kraken-sheet.py --shots renders/kraken --list review/sea/kraken-shortlist.json --out review/sea/kraken-candidates.png"""
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
for k in ("--shots", "--list", "--out"): ap.add_argument(k, required=True)
a = ap.parse_args()
rows = json.load(open(a.list))["shortlist"]
COLS = 4; CW = 390; H34 = 300; HCL = 190; LAB = 86; GAP = 4; CELL_H = H34 + HCL + LAB
nrow = (len(rows) + COLS - 1) // COLS
sheet = Image.new("RGB", (COLS * CW + (COLS + 1) * GAP, nrow * CELL_H + (nrow + 1) * GAP), (16, 18, 22))
d = ImageDraw.Draw(sheet)
try: F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 12); FB = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", 13)
except Exception: F = FB = ImageFont.load_default()
for i, r in enumerate(rows):
    x = GAP + (i % COLS) * (CW + GAP); y = GAP + (i // COLS) * (CELL_H + GAP)
    for kind, h, dy in (("34", H34, 0), ("close", HCL, H34)):
        p = os.path.join(a.shots, f"{r['id']}_{kind}.png")
        im = Image.open(p).convert("RGB").resize((CW, h), Image.LANCZOS) if os.path.exists(p) else Image.new("RGB", (CW, h), (60, 20, 20))
        sheet.paste(im, (x, y + dy))
    ty = y + H34 + HCL + 4
    tent = f"yes ({r['tentacleParts']})" if r["separateTentacles"] else f"no ({r['tentacleParts']})"
    eye = (r["eye"]["name"] + ("" if r["eye"]["byName"] else " [neon]")) if r.get("eye") else "none"
    d.text((x + 4, ty), f"#{i + 1}  {r['id']}", font=FB, fill=(255, 220, 140))
    d.text((x + 4, ty + 16), str(r["name"])[:46], font=F, fill=(230, 230, 230))
    d.text((x + 4, ty + 32), f"tris {r['tris']:,}   parts {r['parts']}", font=F, fill=(200, 200, 210))
    d.text((x + 4, ty + 47), f"separate tentacles: {tent}", font=F, fill=(200, 200, 210))
    d.text((x + 4, ty + 62), f"eye part: {eye}"[:52], font=F, fill=(200, 200, 210))
assert sheet.width <= 1600 and sheet.height <= 1600, sheet.size
os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out); print("sheet", a.out, sheet.size)
