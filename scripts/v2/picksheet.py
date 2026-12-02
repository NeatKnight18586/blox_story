#!/usr/bin/env python3
"""scripts/v2/picksheet.py — SHOT PICKER review sheets (scripts/v2/shotpick.js output), full-size pages (PRODUCTION F6), ≤ 1600 px:
picks-1..N.png: 7 lock rows per page, 7 candidates per row (A wide · B ¾ MS · C low hero · D OTS · E insert · F group · G reaction), score under each,
HARD-rejected candidates crossed in red with the rule (R1 back · R2 blocked · R3 blob · R4 insert), the pick outlined, row # + VO + MUST SEE.
picks-only.png: the 42 chosen frames, 7 × 6 grid, row numbers on the border.
  python3 scripts/v2/picksheet.py --rows stories/<slug>/build/pick-rows.json [--per 7]"""
import argparse, json, os, textwrap
from PIL import Image, ImageDraw, ImageFont
a = argparse.ArgumentParser(); a.add_argument('--rows', required=True); a.add_argument('--per', type=int, default=7); o = a.parse_args()
cfg = json.load(open(o.rows)); OUT, REV = cfg['out'], cfg['review']; scores = json.load(open(f'{OUT}/scores.json')); picks = json.load(open(f'{REV}/picks.json'))['picks']
TW, TH, GAP, LW, SH, HEAD = 106, 188, 5, 330, 30, 34; RH = TH + SH + 4; TYPES = 'ABCDEFG'; NAMES = {'A': 'wide', 'B': '3/4 MS', 'C': 'low hero', 'D': 'OTS', 'E': 'insert', 'F': 'group', 'G': 'reaction'}
f12, f13, f15, f17 = (ImageFont.load_default(size=s) for s in (12, 13, 15, 17)); rows = cfg['rows']; os.makedirs(REV, exist_ok=True); n = 0
cell = lambda r, t: f"{OUT}/cands/r{r:02d}-{t}.png"
for k in range(0, len(rows), o.per):
    chunk = rows[k:k + o.per]; W = LW + 7 * (TW + GAP) + GAP; H = HEAD + len(chunk) * RH + 4
    im = Image.new('RGB', (W, H), '#14161c'); d = ImageDraw.Draw(im)
    d.text((8, 8), f"99 NIGHTS - SHOT PICKER - rows {chunk[0]['row']}-{chunk[-1]['row']} - outlined = pick, red X = HARD reject (R1 back, R2 blocked, R3 blob, R4 insert)", fill='#ffd84a', font=f15)
    for j, r in enumerate(chunk):
        y = HEAD + j * RH; s = scores.get(str(r['row']), {}); p = picks.get(str(r['row']), {})
        d.text((8, y + 2), f"ROW {r['row']}  {r['t']:.2f}s  [{r['place']}]", fill='#ffd84a', font=f17); yy = y + 24
        for l in textwrap.wrap('VO: ' + r['vo'], 44)[:4]: d.text((8, yy), l, fill='#ffffff', font=f13); yy += 16
        for l in textwrap.wrap('MUST SEE: ' + r['must'].replace('→', '->'), 44)[:max(1, (TH - (yy - y)) // 16)]: d.text((8, yy), l, fill='#9fe39f', font=f13); yy += 16
        if p:
            lab = (s.get(p['pick'], {}).get('pose') or {}).get('label') or NAMES[p['pick']]
            d.text((8, y + TH + 2), f"pick {p.get('stops') or p['pick']} ({lab}) {p['score']}"[:52], fill='#ffd84a', font=f13)
            if p.get('failed') or p.get('rejected'): d.text((8, y + TH + 16), ('FAIL: ' + (p.get('failed') or '') + ' ' + ' '.join(p.get('rejected') or []))[:52], fill='#ff7a6a', font=f12)
        for i, t in enumerate(TYPES):
            x = LW + GAP + i * (TW + GAP); c = s.get(t, {}); rej = c.get('rejected') or []
            if os.path.exists(cell(r['row'], t)) and c: im.paste(Image.open(cell(r['row'], t)).convert('RGB').resize((TW, TH), Image.LANCZOS), (x, y + 2))
            else: d.rectangle([x, y + 2, x + TW, y + TH + 2], fill='#22252e'); d.text((x + 6, y + TH // 2), 'no candidate', fill='#777', font=f12)
            if rej: d.line([x, y + 2, x + TW, y + TH + 2], fill='#ff4a3a', width=2); d.line([x + TW, y + 2, x, y + TH + 2], fill='#ff4a3a', width=2)
            sc = c.get('score', 0); col = '#ff7a6a' if rej else '#7ee07e' if sc >= 8 else '#ffd84a' if sc >= 6 else '#ff7a6a'
            lab = ((c.get('pose') or {}).get('label') or NAMES[t])[:12]
            d.text((x + 2, y + TH + 4), f"{t} {lab}", fill=col, font=f12)
            d.text((x + 2, y + TH + 17), (' '.join(sorted({f.split(' ')[0] for f in rej})) + ' X') if rej else f"{sc}", fill=col, font=f12)
            if p.get('pick') == t or t in (p.get('stops') or '').split('→'): d.rectangle([x - 3, y, x + TW + 2, y + TH + SH + 1], outline='#ffd84a', width=3)
    n += 1; im.save(f'{REV}/picks-{n}.png'); print(f'{REV}/picks-{n}.png', im.size)
# picks-only: 7 columns × 6 rows, row numbers on the border
CW, CH, B = 135, 240, 22; G = Image.new('RGB', (7 * CW + 8 * 4, 6 * (CH + B) + 4), '#0d0f14'); d = ImageDraw.Draw(G)
for i, r in enumerate(rows):
    p = picks.get(str(r['row']), {}); t = p.get('pick'); x = 4 + (i % 7) * (CW + 4); y = 2 + (i // 7) * (CH + B)
    if t and os.path.exists(cell(r['row'], t)): G.paste(Image.open(cell(r['row'], t)).convert('RGB').resize((CW, CH), Image.LANCZOS), (x, y + B))
    bad = p.get('failed') or p.get('rejected'); d.text((x + 2, y + 3), f"{r['row']}  {p.get('stops') or t}{'  FAIL' if bad else ''}", fill='#ff7a6a' if bad else '#ffd84a', font=f15)
G.save(f'{REV}/picks-only.png'); print(f'{REV}/picks-only.png', G.size)
