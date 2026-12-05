#!/usr/bin/env python3
"""SHIP-1c camera candidates: one numbered contact sheet (<= 1600 px) for the owner's picks.

  python3 scripts/v2/cam-sheet.py --cands renders/fleet-cands --json review/sea/cams.json --out review/sea/cam-candidates.png
Rows (9:16 tiles 177 x 315): HERO34 1-9 | DECK 1-9 | ROPE 1-9 | F1 1-3 (dusk, town ~70 % of the width).
Each tile carries its number in the corner (sheet numbering, not a label on a person or object); the border is green when the candidate
passes the gate (>= 3 studs from any mesh, not inside a hull, subject >= 25 % of the frame) and red when it fails.
"""
import argparse
import json
import os

from PIL import Image, ImageDraw, ImageFont

ROWS = ["HERO34", "DECK", "ROPE", "F1"]
TW, TH = 177, 315


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cands", required=True)
    ap.add_argument("--json", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    gates = {(g["kind"], g["k"]): g for g in json.load(open(a.json))}
    rows = [k for k in ROWS if any(g[0] == k for g in gates)]   # only the kinds rendered this run
    s = Image.new("RGB", (TW * 9, TH * len(rows)), (17, 17, 17))
    d = ImageDraw.Draw(s)
    try:
        font = ImageFont.truetype("DejaVuSans-Bold.ttf", 22)
    except OSError:
        font = ImageFont.load_default()
    for r, kind in enumerate(rows):
        for k in range(1, 10):
            p = os.path.join(a.cands, f"{kind}_{k}.png")
            if not os.path.exists(p):
                continue
            x, y = (k - 1) * TW, r * TH
            s.paste(Image.open(p).convert("RGB").resize((TW, TH), Image.LANCZOS), (x, y))
            g = gates.get((kind, k), {})
            col = (60, 200, 90) if g.get("pass") else (220, 50, 50)
            d.rectangle([x + 1, y + 1, x + TW - 2, y + TH - 2], outline=col, width=3)
            tag = f"{kind[0] if kind != 'F1' else 'F'}{k}"
            d.rectangle([x + 4, y + 4, x + 46, y + 30], fill=(0, 0, 0))
            d.text((x + 7, y + 5), tag, fill=(255, 255, 255), font=font)
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    s.save(a.out, optimize=True)
    print("sheet", a.out, s.size)


if __name__ == "__main__":
    main()
