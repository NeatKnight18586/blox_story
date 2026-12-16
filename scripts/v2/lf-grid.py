# scripts/v2/lf-grid.py — a labelled tile grid (THE LAST FLOOR BOARD v2 PREP proofs): tiles.json [{shot, row, col, label}] + <frames>/S<shot>.png -> one sheet <= 1600 px.
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--frames'); ap.add_argument('--tiles'); ap.add_argument('--out'); ap.add_argument('--title', default=''); a = ap.parse_args()
T = json.load(open(a.tiles)); R, C = max(t['row'] for t in T) + 1, max(t['col'] for t in T) + 1; TW, TH, LH, G = 150, 267, 24, 4
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 13)
except Exception: F = FB = ImageFont.load_default()
W, H = C * (TW + G) + G, 26 + R * (TH + LH + G); im = Image.new('RGB', (W, H), (255, 255, 255)); d = ImageDraw.Draw(im); d.text((G, 6), a.title, fill=(0, 0, 0), font=FB)
for t in T:
    x, y = G + t['col'] * (TW + G), 26 + t['row'] * (TH + LH + G); f = os.path.join(a.frames, f"S{t['shot']}.png")
    if os.path.exists(f): im.paste(Image.open(f).convert('RGB').resize((TW, TH), Image.LANCZOS), (x, y))
    else: d.rectangle([x, y, x + TW, y + TH], fill=(255, 0, 255))
    words = t['label'].split(' '); l1, l2 = '', ''
    for w in words: (l1 := l1 + (' ' if l1 else '') + w) if len(l1 + w) < 26 and not l2 else (l2 := l2 + (' ' if l2 else '') + w)
    d.text((x, y + TH + 1), l1, fill=(0, 0, 0), font=F); d.text((x, y + TH + 12), l2, fill=(0, 0, 0), font=F)
s = min(1, 1600 / max(W, H)); im = im.resize((int(W * s), int(H * s)), Image.LANCZOS) if s < 1 else im; im.save(a.out); print('sheet', a.out, im.size)
