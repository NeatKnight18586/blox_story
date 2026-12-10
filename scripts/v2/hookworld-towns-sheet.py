#!/usr/bin/env python3
"""scripts/v2/hookworld-towns-sheet.py — HOOK-WORLD town discovery contact sheet (≤ 1600 px wide): one row block per digested candidate, views A (high 3/4)
and B (eye level) side by side, the numbers in the margin (number #, Creator Store id, name, creator, free/public-domain flags, size in studs, parts, texty/script
counts). Labels sit in the margin only, never on the models. Several pages if needed: towns-discover-1.png, -2.png …
  python3 scripts/v2/hookworld-towns-sheet.py --dir renders/towns --json review/last-floor/towns-discover.json --out review/last-floor/towns-discover
"""
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--dir'); ap.add_argument('--json'); ap.add_argument('--out'); a = ap.parse_args()
J = json.load(open(a.json)); C = [c for c in J['candidates'] if c.get('ok')]
TW, TXT, COLS, ROWS = 250, 300, 2, 6   # a cell = A + B (250 each) + 300 text = 800; 2 cells per row = 1600 wide; 6 rows × 250 = 1500 tall
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11)
except Exception: font = small = ImageFont.load_default()
per = COLS * ROWS; pages = max(1, (len(C) + per - 1) // per)
for pg in range(pages):
    sheet = Image.new('RGB', (COLS * (2 * TW + TXT), ROWS * TW), (22, 22, 22)); dr = ImageDraw.Draw(sheet)
    for k, c in enumerate(C[pg * per:(pg + 1) * per]):
        n = pg * per + k + 1; x0, y0 = (k % COLS) * (2 * TW + TXT), (k // COLS) * TW
        for j, v in enumerate('AB'):
            f = os.path.join(a.dir, f"{c['id']}-{v}.png")
            if os.path.exists(f): sheet.paste(Image.open(f).convert('RGB').resize((TW, TW), Image.LANCZOS), (x0 + j * TW, y0))
            else: dr.text((x0 + j * TW + 10, y0 + TW // 2), 'no render', fill=(200, 200, 200), font=small)
        tx = x0 + 2 * TW + 8; dr.text((tx, y0 + 6), f"#{n}  {c['id']}", fill=(255, 255, 255), font=font)
        lines = [str(c.get('name', ''))[:40], 'by ' + str(c.get('creator', ''))[:30] + (' (verified)' if c.get('verified') else ''),
                 f"free {not c.get('price')}  forSale {c.get('forSale')}  PD {c.get('publicDomain')}", f"size {c.get('size')}", f"parts {c.get('parts')}  tris {c.get('tris')}  unionBoxes {c.get('unionBoxes')}",
                 f"baseplate {c.get('baseplate')}  ground {c.get('ground')}", f"decal/text/gui {c.get('texty')}  scripts {c.get('scripts')}", f"brand-ish names {c.get('brandy') or '-'}", f"kw: {c.get('keyword')}"]
        lines += [str(c.get('desc', ''))[i:i + 44] for i in range(0, min(132, len(str(c.get('desc', '')))), 44)]
        for i, l in enumerate(lines): dr.text((tx, y0 + 28 + i * 15), l, fill=(210, 210, 210), font=small)
    out = f"{a.out}-{pg + 1}.png"; os.makedirs(os.path.dirname(out), exist_ok=True); sheet.save(out); print('sheet', out, sheet.size)
