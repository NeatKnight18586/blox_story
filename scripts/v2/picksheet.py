#!/usr/bin/env python3
"""scripts/v2/picksheet.py — SHOT PICKER review pages (director pass, PRODUCTION F6), ≤ 1600 px: picks-1..N.png, 7 lock rows per page, EVERY SURVIVING
candidate per row (A wide · B ¾ MS · C low hero · D OTS · F group · G reaction · E1–E7 insert framings), each labelled with its WARNINGS
(R3 blob, subject luminance < 0.40); the hard-reject count per row at the left. No pre-pick: the director picks by eye.
  python3 scripts/v2/picksheet.py --rows stories/<slug>/build/pick-rows.json [--per 7]   (reads <review>/candidates.json)"""
import argparse, json, os, textwrap
from PIL import Image, ImageDraw, ImageFont
a = argparse.ArgumentParser(); a.add_argument('--rows', required=True); a.add_argument('--per', type=int, default=7); a.add_argument('--only', default=''); a.add_argument('--tag', default=''); o = a.parse_args()
TAG = ('-' + o.tag) if o.tag else ''
cfg = json.load(open(o.rows)); OUT, REV = cfg['out'], cfg['review']; C = json.load(open(f'{REV}/candidates{TAG}.json'))
TW, TH, GAP, LW, SH, HEAD = 96, 171, 4, 250, 34, 30; RH = TH + SH + 6
NAMES = {'A': 'wide', 'B': '3/4 MS', 'C': 'low hero', 'D': 'OTS', 'F': 'group', 'G': 'reaction'}
f11, f12, f13, f15 = (ImageFont.load_default(size=s) for s in (11, 12, 13, 15)); rows = [r for r in cfg['rows'] if not o.only or r['row'] in {int(x) for x in o.only.split(',')}]; n = 0
name = lambda k: f'picks{TAG}.png' if TAG and k == 1 else f'picks{TAG}-{k}.png'
if not TAG:
    for p in [f for f in os.listdir(REV) if f.startswith('picks-') and f[6:7].isdigit() and f.endswith('.png')]: os.remove(f'{REV}/{p}')
short = lambda w: w.replace('R3 blob ', 'blob ')
for k in range(0, len(rows), o.per):
    chunk = rows[k:k + o.per]; W = LW + 13 * (TW + GAP) + GAP; H = HEAD + len(chunk) * RH + 4
    im = Image.new('RGB', (W, H), '#14161c'); d = ImageDraw.Draw(im)
    d.text((8, 7), f"99 NIGHTS - SHOT CANDIDATES (survivors of the hard rejects) - rows {chunk[0]['row']}-{chunk[-1]['row']} - orange = warning (blob / luminance); pick by eye", fill='#ffd84a', font=f15)
    for j, r in enumerate(chunk):
        y = HEAD + j * RH; c = C['rows'].get(str(r['row']), {'survivors': [], 'rejected': []}); S = c['survivors']; S = sorted(S, key=lambda x: (len(x['warnings']), not x['key'].startswith('X')))
        d.text((6, y + 2), f"ROW {r['row']}  {r['t']:.2f}s  [{r['place']}]", fill='#ffd84a', font=f15); yy = y + 22
        for l in textwrap.wrap('VO: ' + r['vo'], 36)[:3]: d.text((6, yy), l, fill='#ffffff', font=f12); yy += 14
        for l in textwrap.wrap('MUST SEE: ' + r['must'].replace('→', '->'), 36)[:max(1, (TH - (yy - y)) // 14)]: d.text((6, yy), l, fill='#9fe39f', font=f12); yy += 14
        d.text((6, y + TH + 4), f"{len(S)} survive, {len(c['rejected'])} rejected", fill='#ff7a6a' if len(S) < 2 else '#bbbbbb', font=f13)
        for i, s in enumerate(S[:13]):
            x = LW + GAP + i * (TW + GAP); fp = f"{OUT}/cands/r{r['row']:02d}-{s['key']}.png"
            if os.path.exists(fp): im.paste(Image.open(fp).convert('RGB').resize((TW, TH), Image.LANCZOS), (x, y + 2))
            lab = (s.get('label') or NAMES.get(s['key'], 'insert'))[:11]
            d.text((x + 1, y + TH + 4), f"{s['key']} {lab}", fill='#ffffff', font=f11)
            if s['warnings']: d.text((x + 1, y + TH + 18), ' '.join(short(w) for w in s['warnings'])[:17], fill='#ffa64a', font=f11)
            else: d.text((x + 1, y + TH + 18), 'ok', fill='#7ee07e', font=f11)
        if not S: d.text((LW + 10, y + TH // 2), 'NOTHING SURVIVED: ' + ' | '.join(c['rejected'][:2])[:160], fill='#ff7a6a', font=f12)
    n += 1; im.save(f'{REV}/{name(n)}'); print(f'{REV}/{name(n)}', im.size)
