#!/usr/bin/env python3
"""scripts/v2/greek2-join.py — GREEK-2: join the shard frames into the review sheets (each <= 1600 px) + gates.json.
  python3 scripts/v2/greek2-join.py --dir renders/g2j --out review/you-win-again [--rows renders/greek2prep/rows.json]
Sheets: greek2-cast.png (overview, every character front + 3/4, # + id under each tile) + greek2-cast-1..N.png (the same, larger, 4 characters a sheet),
greek2-statue.png (Perseus as one marble material), greek2-sets.png (wide + ground-level per set). Every tile carries its gate state; the per-tile lookmetrics numbers go to gates.json.
A missing frame or a failed asset is written to gates.json and the exit code is 1 (LESSONS 3 / 4): nothing is drawn in its place except a labelled FAIL tile."""
import argparse, glob, importlib.util, json, os, sys
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--out', required=True); ap.add_argument('--rows', default=None); A = ap.parse_args()
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12)
except OSError: F = FS = ImageFont.load_default()
spec = importlib.util.spec_from_file_location('lookmetrics', os.path.join(os.path.dirname(__file__), 'lookmetrics.py'))
try:
    LM = importlib.util.module_from_spec(spec); spec.loader.exec_module(LM)
except Exception as e: LM = None; print('lookmetrics unavailable:', e)

res = {}
for f in sorted(glob.glob(os.path.join(A.dir, '*.json'))):
    try: res.update({k: v for k, v in json.load(open(f)).items() if not k.startswith('_')})
    except Exception as e: print('bad shard json', f, e)
fails = []
def tile(rec, view):
    """(image or None, caption, gate dict or None)"""
    v = (rec.get('views') or {}).get(view)
    if rec.get('error') or not v: fails.append(f"{rec.get('key')} {view}: {rec.get('error') or 'frame missing'}"); return None, f"FAIL {rec.get('error', 'no frame')[:60]}", None
    p = os.path.join(A.dir, v['file']); p = p if os.path.exists(p) else next(iter(glob.glob(os.path.join(A.dir, '**', v['file']), recursive=True)), None)
    if not p: fails.append(f"{rec['key']} {view}: png missing"); return None, 'FAIL png missing', None
    g = v['gate']; return Image.open(p).convert('RGB'), ('GATE PASS' if g['pass'] else 'GATE FAIL') + f" cov {g['covered']:.0%} unocc {g['subject']['unoccluded']:.0%}", g
def label(t, cap, w, num, view, ok=True):
    pad = 40; c = Image.new('RGB', (w, t.height + pad), (24, 24, 24)); c.paste(t, (0, 0)); d = ImageDraw.Draw(c)
    d.text((6, t.height + 3), f"#{num} {view}", fill=(255, 255, 255), font=F); d.text((6, t.height + 21), cap, fill=(120, 220, 120) if ok else (255, 110, 110), font=FS); return c
def grid(cells, cols, W):
    if not cells: return None
    cw, ch = cells[0].size; rows = (len(cells) + cols - 1) // cols; S = Image.new('RGB', (cols * cw, rows * ch), (16, 16, 16))
    for i, c in enumerate(cells): S.paste(c, ((i % cols) * cw, (i // cols) * ch))
    k = W / max(S.width, S.height)
    if k < 1: S = S.resize((int(S.width * k), int(S.height * k)), Image.LANCZOS)   # every side <= 1600 px
    return S
def make(keys, views, tw, cols, name, W=1600):
    cells = []; 
    for k in keys:
        rec = res.get(k) or {'key': k, 'error': 'no shard produced this asset'}
        for v in views:
            im, cap, g = tile(rec, v); th = int(tw * (im.height / im.width)) if im else int(tw * 4 / 3)
            t = im.resize((tw, th), Image.LANCZOS) if im else Image.new('RGB', (tw, th), (60, 20, 20))
            n = rec.get('n', '?'); cells.append(label(t, f"{rec.get('id', '')} {cap}", tw, n, v, bool(g and g['pass'])))
    S = grid(cells, cols, W)
    if S: S.save(os.path.join(A.out, name)); print('sheet', name, S.size)
os.makedirs(A.out, exist_ok=True)
cast = sorted([k for k in res if k[0] in 'CP' or k == 'HERMES'], key=lambda k: (k != 'HERMES', str(res[k].get('n'))))
cast = [k for k in cast if k != 'STATUE']
make(cast, ['front', 'q34'], 192, 8, 'greek2-cast.png')
for i in range(0, len(cast), 4): make(cast[i:i + 4], ['front', 'q34'], 380, 4, f'greek2-cast-{i // 4 + 1}.png')
make(['STATUE'], ['front', 'q34'], 480, 2, 'greek2-statue.png')
sets = sorted([k for k in res if k[0] == 'S' and k != 'STATUE'], key=lambda k: str(res[k].get('n'))); make(sets, ['wide', 'ground'], 640, 2, 'greek2-sets.png')
# look metrics per tile (report, don't chase) -------------------------------------------------------------------------------------------------------------------------
import cv2
look = {}
if LM:
    for k, rec in res.items():
        for v, vv in (rec.get('views') or {}).items():
            p = os.path.join(A.dir, vv['file']); im = cv2.imread(p) if os.path.exists(p) else None
            if im is None: continue
            m = LM.metrics(im); band = {n: bool(LM.BANDS[n][0] <= m[n] <= LM.BANDS[n][1]) for n in LM.BANDS}; look[f'{k}_{v}'] = {'metrics': {n: round(float(x), 3) for n, x in m.items()}, 'inBand': band, 'outOfBand': [n for n, ok in band.items() if not ok]}
gates = {k: {'id': r.get('id'), 'n': r.get('n'), 'label': r.get('label'), 'error': r.get('error'), 'build': r.get('build'), 'info': (r.get('info') or {}).get('env'),
             'views': {v: {'gate': vv['gate'], 'tried': vv['tried'], 'label': vv['label'], 'cam': vv['cam']} for v, vv in (r.get('views') or {}).items()}} for k, r in res.items()}
rows = json.load(open(A.rows)) if A.rows and os.path.exists(A.rows) else None
json.dump({'tiles': gates, 'lookmetrics': look, 'rows': rows, 'fails': fails, 'gatesFailed': [f'{k}_{v}' for k, r in res.items() for v, vv in (r.get('views') or {}).items() if not vv['gate']['pass']]}, open(os.path.join(A.out, 'greek2-gates.json'), 'w'), indent=1)
print('tiles', sum(len(r.get('views') or {}) for r in res.values()), 'gates failed', [f'{k}_{v}' for k, r in res.items() for v, vv in (r.get('views') or {}).items() if not vv['gate']['pass']])
print('look out-of-band tiles:', sum(1 for x in look.values() if x['outOfBand']), 'of', len(look))
if fails: print('FAIL', *fails, sep='\n  '); sys.exit(1)
