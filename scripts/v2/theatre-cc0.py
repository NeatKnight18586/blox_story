#!/usr/bin/env python3
"""scripts/v2/theatre-cc0.py — GREEK-4 fix round: the theatre's own Poly Haven CC0 picks (farm job; Poly Haven is not reachable from cloud sessions).
Writes renders/cache/theatre/<id>/... + renders/cache/theatre/manifest.json {hdri: {H1, H2, H3}, grass, wood} and a report (ids, names, why), paced, stdlib only.
Kept apart from assets/realism.json on purpose (the shared CC0 list + its cache key belong to every farm job; the GREEK-3 session runs in parallel).
  HDRI  H1..H3: warm late-afternoon skies with a low sun: categories sunrise-sunset + clear / partly cloudy, never night / overcast; pure-sky variants first, then downloads.
  grass: a dry / golden grass ground texture; wood: dark weathered wood planks (the skene doors). 1k jpg maps (Diffuse, nor_gl, Rough); 1k .hdr.
A slot with no match is written as {"error": ...} and the page hard-FAILs on it (LESSONS 4).
  python3 scripts/v2/theatre-cc0.py --out renders/cache/theatre --report review/you-win-again/theatre-cc0.json"""
import argparse, json, math, os, sys, time, urllib.request

API = 'https://api.polyhaven.com'; UA = {'User-Agent': 'blox-story-asset-fetch/1.0'}
def get(url, binary=False, tries=5):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: b = r.read()
            return b if binary else json.loads(b)
        except Exception as e:
            if k == tries - 1: raise
            time.sleep(2 * (k + 1)); print('retry', url, e, file=sys.stderr)
def text(v): return ' '.join([v.get('name', '')] + v.get('tags', []) + v.get('categories', [])).lower()
def pick_hdris(L, n=3):
    rows = []
    for k, v in L.items():
        cats = [c.lower() for c in v.get('categories', [])]; t = text(v) + ' ' + k
        if 'night' in cats or 'overcast' in cats or 'indoor' in cats or 'studio' in cats: continue
        warm = 'sunrise-sunset' in cats or any(w in t for w in ('sunset', 'golden hour', 'late afternoon', 'evening'))
        sky = 'clear' in cats or 'partly cloudy' in cats
        if not (warm and sky): continue
        s = 3 * ('puresky' in k) + 1 * ('skies' in cats) + 1 * ('sunrise-sunset' in cats) + 0.5 * any(w in t for w in ('golden', 'afternoon', 'warm')) + math.log10(1 + v.get('download_count', 0)) / 2
        rows.append((s, k))
    rows.sort(reverse=True); out, stems = [], set()
    for s, k in rows:
        stem = k.replace('_puresky', '').rstrip('0123456789_')
        if stem in stems: continue
        stems.add(stem); out.append((k, round(s, 2)))
        if len(out) == n: break
    return out
def pick_tex(L, must, prefer, avoid=()):
    rows = []
    for k, v in L.items():
        t = text(v) + ' ' + k
        if not all(any(w in t for w in m) for m in must) or any(a in t for a in avoid): continue
        rows.append((sum(w in t for w in prefer) * 2 + math.log10(1 + v.get('download_count', 0)) / 2, k))
    rows.sort(reverse=True); return [(k, round(s, 2)) for s, k in rows[:5]]
def fetch(url, dest):
    if os.path.exists(dest) and os.path.getsize(dest) > 0: return os.path.getsize(dest)
    b = get(url, binary=True)
    if len(b) > 6_000_000: raise SystemExit(f'{url}: {len(b)} bytes > 6 MB')
    open(dest, 'wb').write(b); time.sleep(.3); return len(b)

ap = argparse.ArgumentParser(); ap.add_argument('--out', default='renders/cache/theatre'); ap.add_argument('--report', default=None); A = ap.parse_args()
os.makedirs(A.out, exist_ok=True); man = {'source': 'https://polyhaven.com (CC0)', 'hdri': {}}; rep = {'hdriRanked': None, 'grassRanked': None, 'woodRanked': None}
H = get(f'{API}/assets?t=hdris'); time.sleep(.3); TX = get(f'{API}/assets?t=textures')
hd = pick_hdris(H); rep['hdriRanked'] = hd
for i, (k, s) in enumerate(hd):
    try:
        f = get(f'{API}/files/{k}')['hdri']['1k']['hdr']; d = os.path.join(A.out, k); os.makedirs(d, exist_ok=True); name = os.path.basename(f['url'])
        n = fetch(f['url'], os.path.join(d, name)); v = H[k]
        man['hdri'][f'H{i + 1}'] = {'id': k, 'file': name, 'bytes': n, 'name': v.get('name'), 'categories': v.get('categories'), 'tags': v.get('tags'), 'score': s, 'url': f'https://polyhaven.com/a/{k}', 'dir': 'renders/cache/theatre'}
    except Exception as e: man['hdri'][f'H{i + 1}'] = {'id': k, 'error': str(e)[:200]}
for i in range(len(hd), 3): man['hdri'][f'H{i + 1}'] = {'error': 'no warm low-sun clear / partly cloudy sky on Poly Haven matched'}
def tex(slot, ranked):
    rep[slot + 'Ranked'] = ranked
    for k, s in ranked:
        try:
            files = get(f'{API}/files/{k}'); d = os.path.join(A.out, k); os.makedirs(d, exist_ok=True); maps = {}
            for key, ph in {'albedo': 'Diffuse', 'normal': 'nor_gl', 'rough': 'Rough'}.items():
                f = files.get(ph, {}).get('1k', {}).get('jpg')
                if f: name = os.path.basename(f['url']); fetch(f['url'], os.path.join(d, name)); maps[key] = name
            if 'albedo' not in maps: continue
            v = TX[k]; man[slot] = {'id': k, 'maps': maps, 'name': v.get('name'), 'tags': v.get('tags'), 'categories': v.get('categories'), 'score': s, 'url': f'https://polyhaven.com/a/{k}', 'dir': 'renders/cache/theatre'}; return
        except Exception as e: print(slot, k, e, file=sys.stderr)
    man[slot] = {'error': f'no {slot} texture on Poly Haven matched'}
# final round: 3 explicit ground candidates (owner: warm earth / dry grass / grass + rock), picked by picture on the local sheet; the fixture's ?ground=G# chooses
GROUND = {'G1': 'gravelly_sand', 'G2': 'grass_ground', 'G3': 'rocky_terrain_02'}
for g, k in GROUND.items():
    try:
        files = get(f'{API}/files/{k}'); d = os.path.join(A.out, k); os.makedirs(d, exist_ok=True); maps = {}
        for key, ph in {'albedo': 'Diffuse', 'normal': 'nor_gl', 'rough': 'Rough'}.items():
            f = files.get(ph, {}).get('1k', {}).get('jpg')
            if f: name = os.path.basename(f['url']); fetch(f['url'], os.path.join(d, name)); maps[key] = name
        v = TX.get(k, {}); man.setdefault('ground', {})[g] = {'id': k, 'maps': maps, 'name': v.get('name'), 'tags': v.get('tags'), 'url': f'https://polyhaven.com/a/{k}', 'dir': 'renders/cache/theatre'} if 'albedo' in maps else {'id': k, 'error': 'no 1k Diffuse jpg'}
    except Exception as e: man.setdefault('ground', {})[g] = {'id': k, 'error': str(e)[:200]}
tex('grass', pick_tex(TX, [('grass', 'meadow', 'field')], ['dry', 'yellow', 'golden', 'autumn', 'wild', 'savanna', 'hay', 'brown'], avoid=('artificial', 'turf', 'synthetic', 'aerial')))
tex('wood', pick_tex(TX, [('wood',), ('plank', 'board', 'door')], ['dark', 'weathered', 'old', 'brown', 'worn'], avoid=('floor', 'parquet', 'painted', 'white', 'laminate', 'bark')))
json.dump(man, open(os.path.join(A.out, 'manifest.json'), 'w'), indent=1)
if A.report: json.dump({'manifest': man, **rep}, open(A.report, 'w'), indent=1)
print(json.dumps({k: (v.get('id') if isinstance(v, dict) and 'id' in v else v) for k, v in {**man['hdri'], 'grass': man.get('grass'), 'wood': man.get('wood')}.items()}))
print('ranked', json.dumps(rep))
