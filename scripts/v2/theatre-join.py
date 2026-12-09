#!/usr/bin/env python3
"""scripts/v2/theatre-join.py — GREEK-4 fix round: the 3-HDRI comparison + one look-dev sheet per HDRI (each <= 1600 px).
  python3 scripts/v2/theatre-join.py sheet --dir art-ts --out review/you-win-again
      art-ts/theatreshard-h<k>-<group>/ (T*.png + <group>.json) -> theatre-sheet-H1..H3.png (T1 large + T6 phone crop, T2-T5 below),
      theatre-hdri.png (T1 + T4 under each HDRI, lookmetrics + the clock numbers under each) + theatre-gates.json (gate + lookmetrics per tile per HDRI).
      The owner / the session picks the HDRI by picture and copies its sheet to theatre-sheet.png. A missing tile / failed gate -> exit 1 (LESSONS 3)."""
import argparse, glob, importlib.util, json, os, sys
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('mode', choices=['sheet']); ap.add_argument('--dir', required=True); ap.add_argument('--out', required=True)
A = ap.parse_args()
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
def shards(d, pat='**'):
    res = {}
    for f in sorted(glob.glob(os.path.join(d, pat, '*.json'), recursive=True)):
        if os.path.basename(f) in ('pick.json',): continue
        try: j = json.load(open(f))
        except Exception as e: print('bad json', f, e); continue
        for k, v in j.items():
            if k.startswith('_'): res.setdefault('_shards', {})[f] = {kk: j[kk] for kk in j if kk.startswith('_')}
            else: res[k] = v
    return res
def find(d, name, pat='**'):
    p = glob.glob(os.path.join(d, pat, name), recursive=True); return p[0] if p else None
def label(img, top, bottom, ok):
    pad = 42; c = Image.new('RGB', (img.width, img.height + pad), (22, 22, 22)); c.paste(img, (0, 0)); g = ImageDraw.Draw(c)
    g.text((6, img.height + 3), top, fill=(255, 255, 255), font=F); g.text((6, img.height + 23), bottom, fill=(120, 220, 120) if ok else (255, 110, 110), font=FS); return c
def failtile(w, h, why):
    c = Image.new('RGB', (w, h), (60, 20, 20)); ImageDraw.Draw(c).text((10, h // 2 - 8), 'FAIL ' + why[:80], fill=(255, 160, 160), font=FS); return c
os.makedirs(A.out, exist_ok=True)

NAMES = {'T1': 'DRONE WIDE', 'T2': 'MEDUSA POV', 'T3': 'HERO POV (top tier)', 'T4': 'GROUP', 'T5': 'DETAIL statues', 'T6': 'phone-390 crop of T1'}
ALL = {'hdri': {}, 'fails': []}
def one(h):
    pat = f'theatreshard-{h.lower()}-*'; R = shards(A.dir, pat); G = {'tiles': {}, 'fails': [], 'build': None, 'info': None}
    for meta in (R.get('_shards') or {}).values():
        if meta.get('_build') and not G['build']: G['build'] = {k: meta['_build'].get(k) for k in ('materials', 'kit', 'trees', 'medusa', 'crowd', 'statues', 'statueCheck', 'clock', 'tris', 'errors')}; G['info'] = meta.get('_info')
        for k in ('_error', '_pageErrors', '_404'):
            if meta.get(k): G['fails'].append(f"{h} shard {k}: {str(meta[k])[:300]}")
    def get(n, size):
        r = R.get(n) or {}; p = find(A.dir, r.get('file', n + '.png'), pat)
        if r.get('error') or not p:
            why = r.get('error', 'frame missing'); G['fails'].append(f"{h} {n}: {why}"); G['tiles'][n] = {'error': why}; return label(failtile(*size, why), f"{h} {n} {NAMES[n]}", 'FAIL', False), None
        g = r['gate']; m = metrics(p); G['tiles'][n] = {'gate': g, 'cam': r.get('cam'), 'look': m, 'lookInBand': band_ok(m), 'sec': r.get('sec')}
        if not g['pass']: G['fails'].append(f"{h} {n}: gate FAIL cov {g['covered']} unocc {g['unoccluded']} clear {g['clearance']}")
        img = Image.open(p).convert('RGB'); img = img.resize(size, Image.LANCZOS) if img.size != size else img
        un = ' '.join(f"{k} {v:.0%}" for k, v in (g.get('unoccluded') or {}).items()); extra = f" beanie {g['beanieHeightPx']}px" if 'beanieHeightPx' in g else ''
        sa = (r.get('cam') or {}).get('sunAngle'); extra += f" sun {sa:.0f}deg" if isinstance(sa, (int, float)) else ''
        return label(img, f"{h} {n} {NAMES[n]}", f"{'GATE PASS' if g['pass'] else 'GATE FAIL'} cov {g['covered']:.0%} {un} clr {g['clearance']} | L {m['luma']:.2f} rms {m['rms_contrast']:.2f} C {m['colourfulness']:.0f}{extra}", g['pass']), p
    t1, p1 = get('T1', (1120, 630)); t6, _ = get('T6', (354, 630)); sm = [get(n, (520, 292)) for n in ('T2', 'T3', 'T4', 'T5')]; small = [c for c, _ in sm]
    W = 1600; S = Image.new('RGB', (W, t1.height + 2 * small[0].height), (16, 16, 16)); S.paste(t1, (0, 0)); S.paste(t6, (1140, 0))
    for i, c in enumerate(small): S.paste(c, ((i % 3) * 533 if i < 3 else 0, t1.height + (i // 3) * c.height))
    env = (G['info'] or {}).get('env') or {}; ck = (G['build'] or {}).get('clock') or {}; sc = (G['build'] or {}).get('statueCheck') or {}
    g = ImageDraw.Draw(S); y0 = t1.height + small[0].height + 8
    for j, line in enumerate([f"{h}: {env.get('id')} ({env.get('name')})  sun el {env.get('sunEl')}  exposure {env.get('exposure')}",
                              f"clock: skene shadow {ck.get('skeneShadowLen')} studs; orchestra in shade {ck.get('orchestraShade')}, lower rows {ck.get('lowerRowsShade')}",
                              f"statues: {sc.get('n')} on {sc.get('plinths')} plinths, min plinth gap {sc.get('minPlinthGap')}, min box gap {sc.get('minBoxGap')}, hits {sc.get('boxHits')}, overhang {sc.get('overhang')}",
                              f"materials: {(G['build'] or {}).get('materials')}", f"trees: {(G['build'] or {}).get('trees')}"]):
        g.text((540, y0 + j * 20), line[:150], fill=(230, 230, 230), font=FS)
    if max(S.size) > 1600: k = 1600 / max(S.size); S = S.resize((int(S.width * k), int(S.height * k)), Image.LANCZOS)
    S.save(os.path.join(A.out, f'theatre-sheet-{h}.png')); ALL['hdri'][h] = G; ALL['fails'] += G['fails']
    t4p = find(A.dir, 'T4.png', pat)
    return p1, t4p, env, ck
cols = []
for h in ('H1', 'H2', 'H3'): cols.append((h, *one(h)))
# the 3-HDRI comparison: T1 (top) + T4 (below) per sky, 533 px columns
cw = 530; ch = int(cw * 9 / 16); C = Image.new('RGB', (3 * (cw + 5), 2 * (ch + 42) + 60), (16, 16, 16)); g = ImageDraw.Draw(C)
for i, (h, p1, p4, env, ck) in enumerate(cols):
    for j, (p, n) in enumerate(((p1, 'T1'), (p4, 'T4'))):
        if not p: c = label(failtile(cw, ch, 'frame missing'), f'{h} {n}', 'FAIL', False)
        else:
            m = metrics(p); c = label(Image.open(p).convert('RGB').resize((cw, ch), Image.LANCZOS), f"{h} {n} {str(env.get('id'))[:28]}", f"L {m['luma']:.2f} rms {m['rms_contrast']:.2f} C {m['colourfulness']:.0f}  (bands L .38-.62 rms .17-.26 C 28-60)", band_ok(m))
        C.paste(c, (i * (cw + 5), j * (ch + 42)))
    g.text((i * (cw + 5) + 6, 2 * (ch + 42) + 6), f"{h} sun el {env.get('sunEl')}  shadow {ck.get('skeneShadowLen')} st", fill=(230, 230, 230), font=FS)
    g.text((i * (cw + 5) + 6, 2 * (ch + 42) + 26), f"shade: orchestra {ck.get('orchestraShade')} lower rows {ck.get('lowerRowsShade')}", fill=(230, 230, 230), font=FS)
C.save(os.path.join(A.out, 'theatre-hdri.png'))
json.dump(ALL, open(os.path.join(A.out, 'theatre-gates.json'), 'w'), indent=1)
for h, G in ALL['hdri'].items():
    for n, t in G['tiles'].items(): print(h, n, 'ERROR ' + t['error'] if 'error' in t else ('PASS' if t['gate']['pass'] else 'FAIL'), t.get('look'))
    print(h, 'clock', (G['build'] or {}).get('clock'), 'statues', (G['build'] or {}).get('statueCheck'))
print('FAILS', ALL['fails']) if ALL['fails'] else print('ALL TILES PASS')
sys.exit(1 if ALL['fails'] else 0)
