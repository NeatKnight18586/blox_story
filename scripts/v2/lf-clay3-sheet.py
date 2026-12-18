#!/usr/bin/env python3
# scripts/v2/lf-clay3-sheet.py — CLAY v3 sheets (THE LAST FLOOR): each cut = first | middle | last frame (renders/clay/<ver>/<id>-{0,1,2}.png), numbered with its
# setup + beat word, a one-line gate caption (hard / MATCH first-last / GATE v3); 3 cuts per row, 4 rows per page, <= 1600 px. Out: <out>-p<k>.png
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--frames', required=True); ap.add_argument('--json', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--per', type=int, default=12); a = ap.parse_args()
R = json.load(open(a.json)); rows = R['shots']
TW, TH, G, CAP, COLS = 168, 299, 4, 34, 3
try:
    FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15); F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11)
except Exception:
    FB = F = ImageFont.load_default()
CW = 3 * TW + 2 * G; W = COLS * CW + (COLS + 1) * 14; RH = TH + CAP + 10

def caption(r):
    hard = r.get('hard') or []
    fr = r.get('frames') or []
    mt = [f.get('match') for f in fr if f.get('match')]
    m = 'MATCH ' + ('ok' if mt and all(x.get('pass') for x in mt) else ('x' if mt else '-'))
    g3 = [f.get('gate3') for f in fr if f.get('gate3')]
    g = 'G3 ' + ('ok' if g3 and all(x.get('pass') for x in g3) else ('x' if g3 else '-'))
    return ('hard ok' if not hard else 'HARD ' + hard[0][:60]), f'{m} · {g}'

pages = [rows[i:i + a.per] for i in range(0, len(rows), a.per)]
for k, chunk in enumerate(pages, 1):
    nrow = (len(chunk) + COLS - 1) // COLS
    im = Image.new('RGB', (W, 30 + nrow * RH), (24, 24, 28)); d = ImageDraw.Draw(im)
    d.text((14, 7), f"CLAY {R['ver'].upper()} · {R['board']} · page {k}/{len(pages)} · each cut: first | middle | last (270x480, the reel path: acts on)", fill=(240, 240, 240), font=FB)
    for i, r in enumerate(chunk):
        x0 = 14 + (i % COLS) * (CW + 14); y0 = 30 + (i // COLS) * RH
        for j in range(3):
            p = os.path.join(a.frames, f"{r['id']}-{j}.png")
            if os.path.exists(p): im.paste(Image.open(p).convert('RGB').resize((TW, TH)), (x0 + j * (TW + G), y0))
            else: d.rectangle([x0 + j * (TW + G), y0, x0 + j * (TW + G) + TW, y0 + TH], outline=(255, 0, 255))
        hard = r.get('hard') or []
        lab = f"{r['shot']}{'abcdefgh'[r.get('beat', 0)] if r.get('beat') else ''}" + (f"  {r.get('word') or ''}" if r.get('beat') else '')
        d.text((x0, y0 + TH + 2), lab, fill=(255, 225, 53), font=FB)
        l1, l2 = caption(r)
        d.text((x0 + 3 * TW - 120, y0 + TH + 20), l2, fill=(200, 230, 200) if 'x' not in l2.split() else (255, 150, 150), font=F)
        d.text((x0, y0 + TH + 20), l1[:58], fill=(150, 220, 150) if not hard else (255, 120, 120), font=F)
    im.save(f'{a.out}-p{k}.png')
print(f'sheets: {len(pages)} page(s) -> {a.out}-p1..{len(pages)}.png ({W} px wide)')
