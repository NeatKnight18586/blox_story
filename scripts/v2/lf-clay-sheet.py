# scripts/v2/lf-clay-sheet.py — the CLAY CHECK sheets (THE LAST FLOOR, BOARD v2 PREP): per board page, board panel | real-engine first frame, <= 1600 px.
# Board panels are cropped from the board's own pages (stories/last-floor/board/layout.py geometry: COLS 3, panel 220 x 391 at (12 + col*420, 40 + row*411), 12 per page),
# or taken from <board dir>/panels/<n>.png when the board writes panels itself.
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--layout'); ap.add_argument('--frames'); ap.add_argument('--json'); ap.add_argument('--out'); ap.add_argument('--v2', action='store_true'); a = ap.parse_args()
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
if a.v2:   # LAYOUT v2 (opt-in): panels from <layout stem>-p<k>.png (layout2.py geometry: panel 220 x 391 at (12 + col*420, 40 + row*415)); setup = board | engine, its beats right after (engine frame only, label "12b")
    import sys
    rows_all = json.load(open(a.json))['shots']; stem = os.path.splitext(os.path.basename(a.layout))[0]
    def panel2(n):
        i = order.index(n); pg, k = i // 12 + 1, i % 12; src = os.path.join(BD, f'{stem}-p{pg}.png')
        if not os.path.exists(src): return None
        ox, oy = 12 + (k % 3) * 420, 40 + (k // 3) * 415; return Image.open(src).convert('RGB').crop((ox, oy, ox + 220, oy + 391))
    try: FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10)
    except Exception: FS = F
    TW, TH, G, CAP, PER = 150, 267, 6, 40, 8
    def cap(r):
        hard = r.get('hard') or []; m = r.get('match'); l1 = ('HARD ' + hard[0][:28]) if hard else 'hard ok'
        if m and m.get('rows'): l2 = ' '.join(f"{q['id'][:6]} {'ok' if q['pass'] else 'x'} v{q.get('visible', 0):.2f}" for q in m['rows'][:2])
        else: l2 = 'no expect'
        l2 = (f"[{r['hook']}] " if r.get('hook') else '') + l2 + (f" hid{len(r['hidden'])}" if r.get('hidden') else '')
        return l1, l2 + (f" fog{r['fogStd']:.2f}" if r.get('fogStd') is not None else ''), (180, 0, 0) if hard else (0, 90, 0)
    for pg in sorted({order.index(n) // 12 + 1 for n in done}):
        items = []   # (kind, row)
        for n in [x for x in order if x in R and order.index(x) // 12 + 1 == pg]:
            for r in [q for q in rows_all if q['shot'] == n]: items.append(r)
        lines, curl, w = [], [], 0
        for r in items:
            need = 2 if not r.get('beat') else 1
            if w + need > PER: lines.append(curl); curl, w = [], 0
            curl.append(r); w += need
        if curl: lines.append(curl)
        W = PER * (TW + G) + G; H = 30 + len(lines) * (TH + CAP + 8)
        im = Image.new('RGB', (W, H), (255, 255, 255)); d = ImageDraw.Draw(im)
        d.text((G, 8), f"{os.path.basename(a.out).upper().replace('CLAY-', 'CLAY ')} · {L.get('version', '')} · page {pg} · setup = board panel | engine first frame (270x480) · beat = engine frame (12b)", fill=(0, 0, 0), font=FB)
        for li, line in enumerate(lines):
            x, y = G, 30 + li * (TH + CAP + 8)
            for r in line:
                n, b = r['shot'], r.get('beat') or 0; tag = f"{n}{'abcdefgh'[b] if b else ''}"; f = os.path.join(a.frames, f"S{n:02d}{'abcdefgh'[b] if b else ''}.png")
                if not b:
                    p = panel2(n)
                    if p: im.paste(p.resize((TW, TH)), (x, y))
                    d.rectangle([x, y, x + TW - 1, y + TH - 1], outline=(0, 0, 0)); x += TW + G
                if os.path.exists(f): im.paste(Image.open(f).convert('RGB').resize((TW, TH)), (x, y))
                else: d.rectangle([x, y, x + TW, y + TH], fill=(255, 0, 255))
                d.rectangle([x, y, x + TW - 1, y + TH - 1], outline=(0, 0, 200) if b else (0, 0, 0), width=2 if b else 1)
                l1, l2, col = cap(r); bx = x - (TW + G if not b else 0)
                d.text((bx, y + TH + 2), tag, fill=(0, 0, 0), font=FB)
                d.text((bx + 34, y + TH + 4), (f"{r.get('word') or ''} {r.get('kind') or ''}  " if b else '') + l1, fill=col, font=FS)
                d.text((bx, y + TH + 21), l2, fill=(60, 60, 60), font=FS)
                x += TW + G
        s = min(1, 1600 / max(W, H)); im = im.resize((int(W * s), int(H * s)), Image.LANCZOS) if s < 1 else im
        out = f"{a.out}-p{pg}.png"; im.save(out); print('sheet', out, im.size)
    sys.exit(0)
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
