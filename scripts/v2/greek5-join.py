#!/usr/bin/env python3
"""scripts/v2/greek5-join.py — GREEK-5: the numbered sheet review/you-win-again/greek5-sets.png (<= 1600 px) + greek5-gates.json (gate + lookmetrics per tile).
  python3 scripts/v2/greek5-join.py sheet --dir art-ts --out review/you-win-again
Tiles: 1 AG drone wide · 2 AG stoa group · 3 AG bus stop · 4 HO dining · 5 HO bedroom day · 6 HO bedroom night · 7 HO mirror · 8 sundial top-down (3 states a/b/c) · 9 HERO-KID + MAE-KID beside MEDUSA 2.5x (calm a / moved b) · 10 PET blink (open a / closed b).
A missing tile / failed gate -> exit 1 (LESSONS 3); the sheet is built anyway, failures drawn red."""
import argparse, glob, importlib.util, json, os, sys
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('mode', choices=['sheet']); ap.add_argument('--dir', required=True); ap.add_argument('--out', required=True); A = ap.parse_args()
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11)
except OSError: F = FS = ImageFont.load_default()
spec = importlib.util.spec_from_file_location('lookmetrics', os.path.join(os.path.dirname(__file__), 'lookmetrics.py')); LM = importlib.util.module_from_spec(spec); spec.loader.exec_module(LM)
import cv2
KEYS = ['luma', 'rms_contrast', 'colourfulness']
def metrics(path):
    img = cv2.imread(path); m = LM.metrics(img) if img is not None else None
    return {k: round(float(v), 4) for k, v in m.items()} if m else None
def band_ok(m): return all(LM.BANDS[k][0] <= m[k] <= LM.BANDS[k][1] for k in KEYS)
R = {}; META = []
for f in sorted(glob.glob(os.path.join(A.dir, '**', '*.json'), recursive=True)):
    try: j = json.load(open(f))
    except Exception as e: print('bad json', f, e); continue
    for k, v in j.items():
        if k.startswith('_'): META.append({kk: j[kk] for kk in j if kk.startswith('_')})
        else: R[k] = v
def find(name):
    p = glob.glob(os.path.join(A.dir, '**', name), recursive=True); return p[0] if p else None
TILES = [('AG1', '1', 'AG DRONE WIDE'), ('AG2', '2', 'AG STOA group'), ('AG3', '3', 'AG BUS STOP'), ('HO4', '4', 'HO DINING'), ('HO5', '5', 'HO BEDROOM day'), ('HO6', '6', 'HO BEDROOM night'), ('HO7', '7', 'HO MIRROR'),
         ('TH8', '8', 'SUNDIAL top-down'), ('TH9', '9', 'KIDS + MEDUSA 2.5x'), ('PET', '10', 'PET blink'), ('TH11', '11', 'CROWD young mix')]
STATE = {'TH8': ['t=0 line 1', 't=T/2 line 2', 't=T line 3'], 'TH9': ['Medusa calm', 'Medusa moved'], 'PET': ['eyes open', 'eyes closed']}
W, H, LAB = 400, 225, 40
G = {'tiles': {}, 'fails': [], 'build': None, 'info': None}
for meta in META:
    if meta.get('_build') and not G['build']: G['build'] = {k: meta['_build'].get(k) for k in ('materials', 'agora', 'house', 'temple', 'templeNote', 'crowd', 'medusa', 'pet', 'cypress', 'cypressTheatre', 'store', 'tris', 'errors')}; G['info'] = meta.get('_info')
    for k in ('_error', '_pageErrors', '_404'):
        if meta.get(k): G['fails'].append(f'shard {k}: {str(meta[k])[:300]}')
def cell(img, top, bottom, ok):
    c = Image.new('RGB', (W, H + LAB), (22, 22, 22)); c.paste(img.resize((W, H), Image.LANCZOS), (0, 0)); g = ImageDraw.Draw(c)
    g.text((5, H + 2), top, fill=(255, 255, 255), font=F); g.text((5, H + 22), bottom[:78], fill=(120, 220, 120) if ok else (255, 110, 110), font=FS); return c
def fail(top, why):
    c = Image.new('RGB', (W, H + LAB), (60, 20, 20)); g = ImageDraw.Draw(c); g.text((6, 70), 'FAIL ' + why[:60], fill=(255, 170, 170), font=FS); g.text((5, H + 2), top, fill=(255, 255, 255), font=F); return c
cells = []
for key, num, name in TILES:
    r = R.get(key) or {}
    paths = [find(f) for f in r['files']] if r.get('files') else [find(r.get('file') or key + '.png')] if r else [None]
    if r.get('error') or not r or not all(paths):
        why = r.get('error', 'tile missing'); G['fails'].append(f'{num} {name}: {why}'); G['tiles'][key] = {'error': why}
        for i in range(len(STATE.get(key, [0]))): cells.append(fail(f'{num} {name}', why)); continue
        continue
    g = r['gate']; looks = [metrics(p) for p in paths]; G['tiles'][key] = {'gate': g, 'cam': r.get('cam'), 'states': r.get('states'), 'look': looks, 'lookInBand': [band_ok(m) for m in looks if m], 'sec': r.get('sec')}
    if not g['pass']: G['fails'].append(f"{num} {name}: gate FAIL cov {g['covered']} unocc {g['unoccluded']} clear {g['clearance']} px {g.get('pixels')}")
    un = ' '.join(f"{k} {v:.0%}" for k, v in (g.get('unoccluded') or {}).items())
    for i, p in enumerate(paths):
        m = looks[i]; lab = f'{num}{"abc"[i] if len(paths) > 1 else ""} {name}' + (f' | {STATE[key][i]}' if key in STATE else '')
        cells.append(cell(Image.open(p).convert('RGB'), lab, f"{'PASS' if g['pass'] else 'FAIL'} cov {g['covered']:.0%} {un} clr {g['clearance']} | L {m['luma']:.2f} rms {m['rms_contrast']:.2f} C {m['colourfulness']:.0f}", g['pass']))
COLS = 4; rows = (len(cells) + 1 + COLS - 1) // COLS; S = Image.new('RGB', (COLS * W, rows * (H + LAB)), (16, 16, 16))
for i, c in enumerate(cells): S.paste(c, ((i % COLS) * W, (i // COLS) * (H + LAB)))
b = G['build'] or {}; env = (G['info'] or {}).get('env') or {}; cr = b.get('crowd') or {}; d = ImageDraw.Draw(S); x0, y0 = (len(cells) % COLS) * W + 8, (len(cells) // COLS) * (H + LAB) + 6
for j, line in enumerate([f"HDRI {env.get('id')} sun el {env.get('sunEl')} exp {env.get('exposure')} (one HDRI + one sun + one exposure)", f"materials {b.get('materials')}", f"crowd n {cr.get('n')} variants {cr.get('variants')} kids {cr.get('kids')} young share {cr.get('youngShare')} bushy {cr.get('bushy')}",
                          f"store used {[(x['id'], x['role']) for x in (b.get('store') or {}).get('used', [])]} missing {(b.get('store') or {}).get('missing')}", f"temple {b.get('temple') or b.get('templeNote')}", f"cypress {b.get('cypress')} pet {b.get('pet')}", f"FAILS: {len(G['fails'])}" + (' ' + '; '.join(G['fails'])[:200] if G['fails'] else ' (none)')]):
    d.text((x0, y0 + j * 14), line[:int((W * 1.9) / 6.2)], fill=(230, 230, 230), font=FS)
if max(S.size) > 1600: k = 1600 / max(S.size); S = S.resize((int(S.width * k), int(S.height * k)), Image.LANCZOS)
os.makedirs(A.out, exist_ok=True); S.save(os.path.join(A.out, 'greek5-sets.png')); json.dump(G, open(os.path.join(A.out, 'greek5-gates.json'), 'w'), indent=1)
for k, t in G['tiles'].items(): print(k, 'ERROR ' + t['error'] if 'error' in t else ('PASS' if t['gate']['pass'] else 'FAIL'), t.get('look'))
print('FAILS', G['fails']) if G['fails'] else print('ALL TILES PASS'); print('sheet', S.size)
sys.exit(1 if G['fails'] else 0)
