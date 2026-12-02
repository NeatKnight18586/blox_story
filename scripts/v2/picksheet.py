#!/usr/bin/env python3
"""scripts/v2/picksheet.py — SHOT PICKER review sheets (scripts/v2/shotpick.js output): 7 lock rows per sheet, 6 candidates per row (A wide · B front ¾ MS ·
C low hero · D OTS · E insert · F group), the auto-score under each, the pre-pick outlined, row # + VO + MUST SEE at the left. Sheets ≤ 1600 px.
  python3 scripts/v2/picksheet.py --rows stories/<slug>/build/pick-rows.json [--per 7]   → <review>/picks-1..N.png"""
import argparse, json, os, textwrap
from PIL import Image, ImageDraw, ImageFont
a = argparse.ArgumentParser(); a.add_argument('--rows', required=True); a.add_argument('--per', type=int, default=7); o = a.parse_args()
cfg = json.load(open(o.rows)); OUT, REV = cfg['out'], cfg['review']; scores = json.load(open(f'{OUT}/scores.json')); picks = json.load(open(f'{REV}/picks.json'))['picks']
TW, TH, GAP, LW, SH, HEAD = 110, 196, 6, 400, 18, 34; RH = TH + SH + 8; TYPES = 'ABCDEF'; NAMES = {'A': 'wide', 'B': '3/4 MS', 'C': 'low hero', 'D': 'OTS', 'E': 'insert', 'F': 'group'}
f13, f15, f17 = (ImageFont.load_default(size=s) for s in (13, 15, 17)); rows = cfg['rows']; os.makedirs(REV, exist_ok=True); n = 0
for k in range(0, len(rows), o.per):
    chunk = rows[k:k + o.per]; W = LW + 6 * (TW + GAP) + GAP; H = HEAD + len(chunk) * RH + 6
    im = Image.new('RGB', (W, H), '#14161c'); d = ImageDraw.Draw(im)
    d.text((8, 8), f"99 NIGHTS · SHOT PICKER · rows {chunk[0]['row']}-{chunk[-1]['row']} · outlined = pre-pick (A wide, B 3/4 MS, C low hero, D OTS, E insert, F group)", fill='#ffd84a', font=f15)
    for j, r in enumerate(chunk):
        y = HEAD + j * RH; s = scores.get(str(r['row']), {}); p = picks.get(str(r['row']), {})
        d.text((8, y + 2), f"ROW {r['row']}  {r['t']:.2f}s  [{r['place']}]", fill='#ffd84a', font=f17); yy = y + 24
        for l in textwrap.wrap('VO: ' + r['vo'], 52)[:4]: d.text((8, yy), l, fill='#ffffff', font=f13); yy += 16
        for l in textwrap.wrap('MUST SEE: ' + r['must'].replace('→', '->'), 52)[:max(1, (TH + SH - (yy - y)) // 16 - 1)]: d.text((8, yy), l, fill='#9fe39f', font=f13); yy += 16
        if p: lab = s.get(p['pick'], {}).get('pose', {}).get('label') or NAMES[p['pick']]; d.text((8, y + TH + SH - 14), f"pick {p.get('stops') or p['pick']} ({lab}) {p['score']}{' FORCED' if p.get('forced') else ''}", fill='#ffd84a', font=f13)
        for i, t in enumerate(TYPES):
            x = LW + GAP + i * (TW + GAP); fp = f"{OUT}/cands/r{r['row']:02d}-{t}.png"
            if os.path.exists(fp): im.paste(Image.open(fp).convert('RGB').resize((TW, TH), Image.LANCZOS), (x, y + 2))
            c = s.get(t, {}); sc = c.get('score', 0); col = '#7ee07e' if sc >= 8 else '#ffd84a' if sc >= 6 else '#ff7a6a'
            d.text((x + 2, y + TH + 4), f"{t} {(c.get('pose') or {}).get('label') or NAMES[t]}"[:17] + f" {sc}", fill=col, font=f13)
            if p.get('pick') == t or t in (p.get('stops') or '').split('→'): d.rectangle([x - 3, y - 1, x + TW + 2, y + TH + SH + 3], outline='#ffd84a', width=3)
    n += 1; im.save(f'{REV}/picks-{n}.png'); print(f'{REV}/picks-{n}.png', im.size)
