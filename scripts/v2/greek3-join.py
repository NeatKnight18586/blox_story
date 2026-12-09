#!/usr/bin/env python3
"""scripts/v2/greek3-join.py — GREEK-3: join the shard frames into review/you-win-again/greek3-cast.png (overview, <= 1600 px: numbered tiles, each = front + 3/4 beside the hero)
+ greek3-cast-1..4.png (4 tiles a sheet, larger, for the close look) + greek3-gates.json (gates, hair numbers, part names). A tile whose asset / hair / weapon failed is drawn WITH its frames and a red FAIL caption (so it can be looked at)
and is listed; the exit code is 1 (LESSONS 3 / 4). Nothing is drawn in place of a missing frame except a labelled FAIL tile.
  python3 scripts/v2/greek3-join.py --dir renders/g3j --out review/you-win-again"""
import argparse, glob, json, os, sys
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--out', required=True); A = ap.parse_args()
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11)
except OSError: F = FS = ImageFont.load_default()
res = {}
for f in sorted(glob.glob(os.path.join(A.dir, '*.json'))):
    try: res.update({k: v for k, v in json.load(open(f)).items() if not k.startswith('_')})
    except Exception as e: print('bad shard json', f, e)
G = json.load(open('cast/greek3.json'))['TILES'] if os.path.exists('cast/greek3.json') else []
order = [t['key'] for t in G] or sorted(res)
meta = {t['key']: t for t in G}
fails = []
def frame(rec, view):
    v = (rec.get('views') or {}).get(view)
    if not v: return None, None
    p = os.path.join(A.dir, v['file']); p = p if os.path.exists(p) else next(iter(glob.glob(os.path.join(A.dir, '**', v['file']), recursive=True)), None)
    return (Image.open(p).convert('RGB') if p else None), v['gate']
def cell(key, tw, pair=True):
    rec = res.get(key) or {'key': key, 'error': 'no shard produced this tile'}; m = meta.get(key, {}); n = m.get('n', rec.get('n', '?')); label = m.get('label') or rec.get('label') or key
    ims = [frame(rec, v) for v in ('front', 'q34')]; th = int(tw * 1.0); W = tw * 2; H = th + 44
    c = Image.new('RGB', (W, H), (24, 24, 24)); d = ImageDraw.Draw(c); ok = True; cov = []
    for i, (im, g) in enumerate(ims):
        if im is None: d.rectangle([i * tw, 0, (i + 1) * tw - 1, th - 1], fill=(70, 20, 20)); d.text((i * tw + 8, 8), 'no frame', fill=(255, 140, 140), font=F); ok = False; continue
        c.paste(im.resize((tw, th), Image.LANCZOS), (i * tw, 0)); cov.append(f"{g['covered']:.0%}/{g['subject']['unoccluded']:.0%}")
        if not g['pass']: ok = False
    if rec.get('error'): ok = False; fails.append(f"{key} {label}: {rec['error'][:400]}")
    elif any(g is not None and not g['pass'] for _, g in ims): fails.append(f"{key} {label}: visibility gate FAIL")
    d.text((6, th + 3), f"#{n} {key} {label}"[:int(W / 7.2)], fill=(255, 255, 255), font=F)
    cap = ('GATE PASS ' if ok else 'FAIL ') + ' '.join(cov) + (' | ' + rec['error'][:90] if rec.get('error') else '')
    d.text((6, th + 24), cap[:int(W / 6)], fill=(120, 220, 120) if ok else (255, 110, 110), font=FS); return c
def sheet(keys, tw, cols, name):
    cells = [cell(k, tw) for k in keys]; cw, ch = cells[0].size; rows = (len(cells) + cols - 1) // cols; S = Image.new('RGB', (cols * cw, rows * ch), (16, 16, 16))
    for i, c in enumerate(cells): S.paste(c, ((i % cols) * cw, (i // cols) * ch))
    k = 1600 / max(S.size)
    if k < 1: S = S.resize((int(S.width * k), int(S.height * k)), Image.LANCZOS)
    S.save(os.path.join(A.out, name)); print('sheet', name, S.size)
os.makedirs(A.out, exist_ok=True)
sheet(order, 260, 4, 'greek3-cast.png')
for i in range(0, len(order), 4): sheet(order[i:i + 4], 400, 2, f'greek3-cast-{i // 4 + 1}.png')
gates = {k: {'label': (meta.get(k) or {}).get('label'), 'error': r.get('error'), 'hair': ((r.get('build') or {}).get('items') or {}).get(k, {}).get('rep', {}).get('hair'), 'fit': ((r.get('build') or {}).get('items') or {}).get(k, {}).get('rep', {}).get('head'),
    'size': (r.get('build') or {}).get('subjectSize'), 'heroSize': (r.get('build') or {}).get('heroSize'), 'hidden': ((r.get('build') or {}).get('items') or {}).get(k, {}).get('hidden'), 'partNames': (r.get('build') or {}).get('partNames'), 'item': ((r.get('build') or {}).get('items') or {}).get(k),
    'views': {v: {'gate': vv['gate'], 'tried': vv['tried'], 'label': vv['label']} for v, vv in (r.get('views') or {}).items()}, 'info': (r.get('info') or {}).get('env')} for k, r in res.items()}
bad = [k for k in order if k not in res]; fails += [f'{k}: no shard produced this tile' for k in bad]
json.dump({'tiles': gates, 'fails': fails}, open(os.path.join(A.out, 'greek3-gates.json'), 'w'), indent=1)
print('tiles', len(res), 'fails', len(fails))
if fails: print('FAIL', *fails, sep='\n  '); sys.exit(1)
