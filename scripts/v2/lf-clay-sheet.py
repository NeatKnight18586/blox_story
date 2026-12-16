# scripts/v2/lf-clay-sheet.py — the CLAY CHECK sheets (THE LAST FLOOR, BOARD v2 PREP): per board page, board panel | real-engine first frame, <= 1600 px.
# Board panels are cropped from the board's own pages (stories/last-floor/board/layout.py geometry: COLS 3, panel 220 x 391 at (12 + col*420, 40 + row*411), 12 per page),
# or taken from <board dir>/panels/<n>.png when the board writes panels itself.
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--layout'); ap.add_argument('--frames'); ap.add_argument('--json'); ap.add_argument('--out'); a = ap.parse_args()
L = json.load(open(a.layout)); R = {r['shot']: r for r in json.load(open(a.json))['shots']}; BD = os.path.dirname(a.layout)
order = [s['shot'] for s in L['shots']]; done = [n for n in order if n in R]
TW, TH, GAP, COLS = 190, 338, 12, 3
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 14)
except Exception: F = FB = ImageFont.load_default()
def panel(n):
    p = os.path.join(BD, 'panels', f'{n}.png')
    if os.path.exists(p): return Image.open(p).convert('RGB')
    i = order.index(n); pg, k = i // 12 + 1, i % 12; src = os.path.join(BD, f'layout-p{pg}.png')
    if not os.path.exists(src): return None
    ox, oy = 12 + (k % 3) * 420, 40 + (k // 3) * 411; return Image.open(src).convert('RGB').crop((ox, oy, ox + 220, oy + 391))
pages = {}
for n in done: pages.setdefault(order.index(n) // 12 + 1, []).append(n)
for pg, ns in pages.items():
    rows = (len(ns) + COLS - 1) // COLS; W = COLS * (2 * TW + 4 + GAP) + GAP; H = 34 + rows * (TH + 34)
    im = Image.new('RGB', (W, H), (255, 255, 255)); d = ImageDraw.Draw(im)
    d.text((GAP, 9), f"CLAY CHECK · {L.get('version', '')} · page {pg} · left: board panel · right: real engine, first frame (270x480)", fill=(0, 0, 0), font=FB)
    for i, n in enumerate(ns):
        x, y = GAP + (i % COLS) * (2 * TW + 4 + GAP), 34 + (i // COLS) * (TH + 34); r = R[n]
        p = panel(n); f = os.path.join(a.frames, f'S{n:02d}.png')
        if p: im.paste(p.resize((TW, TH)), (x, y))
        if os.path.exists(f): im.paste(Image.open(f).convert('RGB').resize((TW, TH)), (x + TW + 4, y))
        else: d.rectangle([x + TW + 4, y, x + 2 * TW + 4, y + TH], fill=(255, 0, 255))
        hard = r.get('hard') or []; m = r.get('match')
        tag = ('HARD: ' + hard[0][:46]) if hard else ('MATCH ' + ('PASS' if m['pass'] else 'FAIL') if m else 'hard ok · no expect')
        d.text((x, y + TH + 3), f"{n}", fill=(0, 0, 0), font=FB); d.text((x + 26, y + TH + 5), tag, fill=(180, 0, 0) if hard else (0, 90, 0), font=F)
    s = min(1, 1600 / max(W, H)); im = im.resize((int(W * s), int(H * s)), Image.LANCZOS) if s < 1 else im
    out = f"{a.out}-p{pg}.png"; im.save(out); print('sheet', out, im.size)
