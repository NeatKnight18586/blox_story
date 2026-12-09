#!/usr/bin/env python3
"""scripts/v2/theatre-join.py — GREEK-4 theatre: material pick + the look-dev sheet (each <= 1600 px).
  python3 scripts/v2/theatre-join.py pick  --dir renders/theatre-mat --out review/you-win-again --pick renders/theatre-mat/pick.json
      4 stone candidates (mat-C1..C4.png) -> theatre-materials.png (numbered, the lookmetrics numbers under each) + pick.json: the candidate closest to the Volze bands (LESSONS 9).
      score = sum over luma / rms_contrast / colourfulness of the distance outside the band (in band widths) + 0.1 x the distance to the reference median (in band widths).
  python3 scripts/v2/theatre-join.py sheet --dir renders/theatre-tiles --out review/you-win-again --mat renders/theatre-mat
      T1..T6 -> theatre-sheet.png (T1 large + T6 phone crop, T2-T5 below) + theatre-gates.json (gate + lookmetrics per tile). A missing tile / failed gate -> exit 1 (LESSONS 3)."""
import argparse, glob, importlib.util, json, os, sys
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('mode', choices=['pick', 'sheet']); ap.add_argument('--dir', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--pick', default=None); ap.add_argument('--mat', default=None); A = ap.parse_args()
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 16); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12)
except OSError: F = FS = ImageFont.load_default()
spec = importlib.util.spec_from_file_location('lookmetrics', os.path.join(os.path.dirname(__file__), 'lookmetrics.py')); LM = importlib.util.module_from_spec(spec); spec.loader.exec_module(LM)
import cv2, numpy as np
KEYS = ['luma', 'rms_contrast', 'colourfulness']
def metrics(path):
    img = cv2.imread(path)
    if img is None: return None
    m = LM.metrics(img); return {k: round(float(v), 4) for k, v in m.items()}
def score(m):
    s = 0.0
    for k in KEYS:
        lo, hi = LM.BANDS[k]; w = hi - lo; v = m[k]
        s += (max(0, lo - v) + max(0, v - hi)) / w + 0.1 * abs(v - LM.REFERENCE[k]) / w
    return round(s, 4)
def band_ok(m): return all(LM.BANDS[k][0] <= m[k] <= LM.BANDS[k][1] for k in KEYS)
def shards(d):
    res = {}
    for f in sorted(glob.glob(os.path.join(d, '**', '*.json'), recursive=True)):
        if os.path.basename(f) in ('pick.json',): continue
        try: j = json.load(open(f))
        except Exception as e: print('bad json', f, e); continue
        for k, v in j.items():
            if k.startswith('_'): res.setdefault('_shards', {})[f] = {kk: j[kk] for kk in j if kk.startswith('_')}
            else: res[k] = v
    return res
def find(d, name):
    p = glob.glob(os.path.join(d, '**', name), recursive=True); return p[0] if p else None
def label(img, top, bottom, ok):
    pad = 42; c = Image.new('RGB', (img.width, img.height + pad), (22, 22, 22)); c.paste(img, (0, 0)); g = ImageDraw.Draw(c)
    g.text((6, img.height + 3), top, fill=(255, 255, 255), font=F); g.text((6, img.height + 23), bottom, fill=(120, 220, 120) if ok else (255, 110, 110), font=FS); return c
def failtile(w, h, why):
    c = Image.new('RGB', (w, h), (60, 20, 20)); ImageDraw.Draw(c).text((10, h // 2 - 8), 'FAIL ' + why[:80], fill=(255, 160, 160), font=FS); return c
os.makedirs(A.out, exist_ok=True)

if A.mode == 'pick':
    R = shards(A.dir); rows = []; cells = []
    for k in ['C1', 'C2', 'C3', 'C4']:
        r = R.get(k) or {}; p = find(A.dir, r.get('file', f'mat-{k}.png'))
        if r.get('error') or not p:
            rows.append({'cand': k, 'slot': r.get('slot'), 'error': r.get('error', 'frame missing')}); cells.append(label(failtile(640, 360, r.get('error', 'frame missing')), f"{k} {r.get('slot')}", 'FAIL', False)); continue
        m = metrics(p); s = score(m); rows.append({'cand': k, 'slot': r['slot'], 'id': r.get('id'), 'metrics': m, 'score': s, 'inBand': band_ok(m)})
        cells.append(label(Image.open(p).convert('RGB'), f"{k} {r.get('id')}", f"luma {m['luma']:.3f} rms {m['rms_contrast']:.3f} colour {m['colourfulness']:.1f} score {s:.3f}", band_ok(m)))
    W = 2 * 640; S = Image.new('RGB', (W, 2 * cells[0].height), (16, 16, 16))
    for i, c in enumerate(cells): S.paste(c, ((i % 2) * 640, (i // 2) * c.height))
    S.save(os.path.join(A.out, 'theatre-materials.png'))
    ok = [r for r in rows if 'score' in r]
    if not ok: json.dump({'error': 'no candidate rendered', 'rows': rows}, open(A.pick, 'w'), indent=1); print('PICK FAIL: no candidate'); sys.exit(1)
    best = min(ok, key=lambda r: r['score']); out = {'cand': best['cand'], 'slot': best['slot'], 'id': best['id'], 'rule': 'min score (band distance + 0.1 x reference distance, luma / rms / colourfulness)', 'rows': rows, 'bands': {k: LM.BANDS[k] for k in KEYS}, 'reference': {k: LM.REFERENCE[k] for k in KEYS}, 'T1cam': R.get('T1cam'), 'shards': R.get('_shards')}
    json.dump(out, open(A.pick, 'w'), indent=1); json.dump(out, open(os.path.join(A.out, 'theatre-materials.json'), 'w'), indent=1)
    for r in rows: print(r.get('cand'), r.get('slot'), r.get('id'), r.get('metrics'), r.get('score'), r.get('error', ''))
    print('PICK', best['cand'], best['slot'], best['id'], best['score']); sys.exit(0)

# ---- sheet ----
R = shards(A.dir); gates = {'tiles': {}, 'fails': [], 'build': None, 'pick': None}
if A.mat and os.path.exists(os.path.join(A.mat, 'pick.json')): gates['pick'] = json.load(open(os.path.join(A.mat, 'pick.json')))
for meta in (R.get('_shards') or {}).values():
    if meta.get('_build') and not gates['build']: gates['build'] = {k: meta['_build'].get(k) for k in ('materials', 'kit', 'trees', 'medusa', 'crowd', 'statues', 'tris', 'errors')}; gates['info'] = meta.get('_info')
    for k in ('_error', '_pageErrors', '_404'):
        if meta.get(k): gates['fails'].append(f"shard {k}: {str(meta[k])[:300]}")
NAMES = {'T1': 'DRONE WIDE', 'T2': 'MEDUSA POV', 'T3': 'HERO POV (top tier)', 'T4': 'GROUP', 'T5': 'DETAIL statues', 'T6': 'phone-390 crop of T1'}
def get(n, size):
    r = R.get(n) or {}; p = find(A.dir, r.get('file', n + '.png'))
    if r.get('error') or not p:
        gates['fails'].append(f"{n}: {r.get('error', 'frame missing')}"); gates['tiles'][n] = {'error': r.get('error', 'frame missing')}; return label(failtile(*size, r.get('error', 'frame missing')), f"{n} {NAMES[n]}", 'FAIL', False)
    g = r['gate']; m = metrics(p); gates['tiles'][n] = {'gate': g, 'cam': r.get('cam'), 'look': m, 'lookInBand': band_ok(m), 'sec': r.get('sec')}
    if not g['pass']: gates['fails'].append(f"{n}: gate FAIL cov {g['covered']} unocc {g['unoccluded']} clear {g['clearance']}")
    img = Image.open(p).convert('RGB'); img = img.resize(size, Image.LANCZOS) if img.size != size else img
    un = ' '.join(f"{k} {v:.0%}" for k, v in (g.get('unoccluded') or {}).items())
    extra = f" beanie {g['beanieHeightPx']}px" if 'beanieHeightPx' in g else ''
    return label(img, f"{n} {NAMES[n]}", f"{'GATE PASS' if g['pass'] else 'GATE FAIL'} cov {g['covered']:.0%} {un} clr {g['clearance']} | L {m['luma']:.2f} rms {m['rms_contrast']:.2f} C {m['colourfulness']:.0f}{extra}", g['pass'])
t1 = get('T1', (1120, 630)); t6 = get('T6', (354, 630)); small = [get(n, (520, 292)) for n in ('T2', 'T3', 'T4', 'T5')]
W = 1600; H = t1.height + 2 * small[0].height; S = Image.new('RGB', (W, H), (16, 16, 16)); S.paste(t1, (0, 0)); S.paste(t6, (1140, 0))
for i, c in enumerate(small): S.paste(c, ((i % 3) * 533 if i < 3 else 0, t1.height + (i // 3) * c.height))
# the last row: T5 + the material candidates strip (if the mat sheet exists)
mp = os.path.join(A.out, 'theatre-materials.png')
if os.path.exists(mp):
    mm = Image.open(mp).convert('RGB'); k = (W - 540) / mm.width; mm = mm.resize((int(mm.width * k), int(mm.height * k)), Image.LANCZOS); mm = mm.crop((0, 0, mm.width, min(mm.height, small[0].height))); S.paste(mm, (540, t1.height + small[0].height))
if max(S.size) > 1600: k = 1600 / max(S.size); S = S.resize((int(S.width * k), int(S.height * k)), Image.LANCZOS)
S.save(os.path.join(A.out, 'theatre-sheet.png'))
json.dump(gates, open(os.path.join(A.out, 'theatre-gates.json'), 'w'), indent=1)
for n, t in gates['tiles'].items(): print(n, 'ERROR ' + t['error'] if 'error' in t else ('PASS' if t['gate']['pass'] else 'FAIL'), t.get('look'))
print('FAILS', gates['fails']) if gates['fails'] else print('ALL TILES PASS')
sys.exit(1 if gates['fails'] else 0)
