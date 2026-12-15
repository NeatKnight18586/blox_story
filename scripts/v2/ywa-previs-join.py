#!/usr/bin/env python3
# scripts/v2/ywa-previs-join.py — YWA-PREVIS-1: assembles the HOOK previs sheet from the COMMITTED shard tiles (review/you-win-again/hook-tiles/R<row><v>.png + *.json): the join only reads the repo (LESSONS NN).
#   python3 scripts/v2/ywa-previs-join.py --dir review/you-win-again/hook-tiles --out review/you-win-again [--pick1 b]
# hook-previs.png (<= 1600 px): one tile per row = frame + row # + sync time + VO line + MUST SEE + gate verdict; row 1 shows its 2 scales 1a (MED 2.5x) / 1b (MED 4x).
# hook-previs-phone.png: rows 1-3 at 390 px wide (the phone read test; row 1 = the picked candidate). hook-gates.json = every tile's gate (+ the picked set for the sequence rules).
import json, glob, os, sys, textwrap
from PIL import Image, ImageDraw, ImageFont
A = sys.argv[1:]
arg = lambda k, d=None: A[A.index('--' + k) + 1] if '--' + k in A else d
D, OUT, PICK1 = arg('dir', 'review/you-win-again/hook-tiles'), arg('out', 'review/you-win-again'), arg('pick1')
hook = json.load(open('stories/you-win-again/hook.json'))
gates = {}
for f in sorted(glob.glob(os.path.join(D, '*.json'))):
    try: j = json.load(open(f))
    except Exception: continue
    for k, v in j.items():
        if not k.startswith('_') and isinstance(v, dict): gates[k] = v
def font(n):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/dejavu/DejaVuSans.ttf'):
        if os.path.exists(p): return ImageFont.truetype(p, n)
    return ImageFont.load_default()
F, FB = font(10), font(11)
TW, TH, CAP, COLS = 228, 405, 126, 6
tiles = []   # (row, variant, label)
for r in hook['rows']:
    for v in r['variants']: tiles.append((r, v['k']))
def pick(r):
    if r['row'] == 1 and PICK1: return PICK1
    ok = [v['k'] for v in r['variants'] if gates.get(f"{r['row']}{v['k']}", {}).get('pass')]
    return (ok or [r['variants'][0]['k']])[0]
n = len(tiles); rows_n = (n + COLS - 1) // COLS
S = Image.new('RGB', (COLS * TW, rows_n * (TH + CAP)), (24, 24, 28)); d = ImageDraw.Draw(S)
for i, (r, vk) in enumerate(tiles):
    x, y = (i % COLS) * TW, (i // COLS) * (TH + CAP); id_ = f"{r['row']}{vk}"; g = gates.get(id_, {}); png = os.path.join(D, f"R{r['row']:02d}{vk}.png")
    if os.path.exists(png): S.paste(Image.open(png).convert('RGB').resize((TW - 2, TH)), (x + 1, y))
    else: d.rectangle([x + 1, y, x + TW - 2, y + TH], fill=(70, 20, 20)); d.text((x + 8, y + 8), 'NO FRAME ' + (g.get('error') or ''), font=FB, fill=(255, 200, 200))
    ok = g.get('pass'); col = (90, 200, 120) if ok else (235, 90, 90)
    head = f"{id_}  {r['shot'][:5]} {r['loc']}  t={r.get('frame_t', r['sync']['t']):.2f}s  {'PASS' if ok else 'FAIL'}"
    d.rectangle([x + 1, y + TH, x + TW - 2, y + TH + 14], fill=(40, 40, 46)); d.text((x + 4, y + TH + 2), head, font=FB, fill=col)
    ty = y + TH + 17
    for line in textwrap.wrap('VO: ' + r['vo'].replace('*', ''), 40)[:2] + textwrap.wrap('SEE: ' + r['mustShort'], 40)[:2]:
        d.text((x + 4, ty), line, font=F, fill=(225, 225, 230)); ty += 12
    for line in textwrap.wrap('; '.join(g.get('fails', []))[:150] if g.get('fails') else (g.get('error') or ''), 44)[:3]:
        d.text((x + 4, ty), line, font=F, fill=(240, 170, 120)); ty += 12
if S.width > 1600 or S.height > 1600: k = 1600 / max(S.width, S.height); S = S.resize((int(S.width * k), int(S.height * k)))
os.makedirs(OUT, exist_ok=True); S.save(os.path.join(OUT, 'hook-previs.png'))
ph = Image.new('RGB', (390 * 3 + 20, 693), (20, 20, 24))
for i, rn in enumerate((1, 2, 3)):
    r = hook['rows'][rn - 1]; vk = pick(r); png = os.path.join(D, f"R{rn:02d}{vk}.png")
    if os.path.exists(png): ph.paste(Image.open(png).convert('RGB').resize((390, 693)), (i * 400, 0))
ph.save(os.path.join(OUT, 'hook-previs-phone.png'))
picks = {r['row']: pick(r) for r in hook['rows']}
json.dump({'picks': picks, 'tiles': gates}, open(os.path.join(OUT, 'hook-gates.json'), 'w'), indent=1)
print('sheet', S.size, 'phone', ph.size, 'tiles', n, 'with a frame', sum(os.path.exists(os.path.join(D, f"R{r['row']:02d}{v}.png")) for r, v in tiles), 'pass', sum(1 for r, v in tiles if gates.get(f"{r['row']}{v}", {}).get('pass')))
