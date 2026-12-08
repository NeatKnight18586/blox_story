#!/usr/bin/env python3
"""scripts/v2/cast-pick.py — SEA-ROPE CAST (owner D17): pick the cast from the numbered pirate catalog (assets/roblox/pirates.json, written by roblox-fetch.js --pirates).
Reads the digests + template images from the Roblox cache (never committed, D6), measures every shirt / pants, and writes
  cast/searope.json                 the cast as presets (ids + numbers; the owner swaps an item by its number)
  review/cast/pirate-candidates.json / .md   number, name, asset id, catalog link, kind, measured colour (ids and names only: no pixels)
Rules (docs/STYLE_LOCK.md crowd + S2c): crew = Volze calm palette, ~85 % neutrals, <= 15 % accent garments, varied skin and hair, faces from the Face Pack.
A role the catalog cannot fill is REPORTED as missing (no stand-in, no placeholder): the entry carries `missing` and the gates fail.
  python3 -I scripts/v2/cast-pick.py [--cache assets/roblox] [--out cast/searope.json] [--review review/cast] [--manifest data/roblox.json]
"""
import argparse, colorsys, json, os, re, sys
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--cache', default='assets/roblox'); ap.add_argument('--out', default='cast/searope.json'); ap.add_argument('--review', default='review/cast'); ap.add_argument('--manifest', default='data/roblox.json')
A = ap.parse_args()
M = json.load(open(A.manifest))
P = json.load(open(os.path.join(A.cache, 'pirates.json')))['items']
OK = [r for r in P if r.get('ok')]
TORSO = (231, 74, 128, 128); LEG = (217, 355, 64, 128); ARM = (217, 355, 64, 128)

def hsl(rgb):
    r, g, b = [v / 255 for v in rgb]; h, l, s = colorsys.rgb_to_hls(r, g, b); return h * 360, s, l
def hexof(rgb): return '#%02x%02x%02x' % tuple(int(round(v)) for v in rgb)
def region(im, box):
    x, y, w, h = box; a = np.asarray(im.crop((x, y, x + w, y + h)).convert('RGBA'), dtype=np.float32); op = a[..., 3] > 200
    return a, op
def measure(r, box):
    f = os.path.join(A.cache, 'tex', f"{r['tex']}.png")
    if not os.path.exists(f): f = os.path.join(A.cache, 'tex', f"{r['tex']}.jpg")
    if not os.path.exists(f): return None
    im = Image.open(f); a, op = region(im, box)
    if op.mean() < .02: return {'opaque': float(op.mean())}
    rgb = a[..., :3][op]; mean = rgb.mean(0); q = (rgb // 16).astype(int); key = q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2]
    _, counts = np.unique(key, return_counts=True); colours = int((counts / counts.sum() > .03).sum())
    h, s, l = hsl(mean); return {'opaque': float(op.mean()), 'hex': hexof(mean), 'h': h, 's': s, 'l': l, 'colours': colours, 'size': list(im.size)}
for r in OK:
    if r['kind'] == 'shirt': r['m'] = measure(r, TORSO)
    elif r['kind'] == 'pants': r['m'] = measure(r, LEG)
    elif r['kind'] == 'tshirt': r['m'] = None
shirts = [r for r in OK if r['kind'] == 'shirt' and r.get('m') and r['m'].get('opaque', 0) >= .55 and r['m'].get('size', [0])[0] >= 128]
pants = [r for r in OK if r['kind'] == 'pants' and r.get('m') and r['m'].get('opaque', 0) >= .2]
heads = [r for r in OK if r['kind'] == 'accessory' and r.get('attachment') in ('HatAttachment', 'HairAttachment', 'legacy', 'FaceFrontAttachment', 'FaceCenterAttachment')]

def width_of(r):
    try: d = json.load(open(os.path.join(A.cache, 'items', f"{r['id']}.json"))); p = d['mesh']['pos']; xs = p[0::3]; zs = p[2::3]; return max(max(xs) - min(xs), max(zs) - min(zs))
    except Exception: return 0
for r in heads: r['w'] = width_of(r)
NAME = lambda r: (r.get('name') or '').lower()
KM_HAT = re.compile(r'tricorn|tri-?corn|three.?corner|bicorn|captain|admiral|pirate hat|pirate captain')
EYEPATCH = re.compile(r'eye ?patch|monocle')
CREW_HEAD = re.compile(r'bandan|head ?wrap|head ?scarf|scarf|cap\b|beanie|sailor|bucket|hat|kerchief|do-?rag|headband')
KM_COAT = re.compile(r'captain|coat|jacket|admiral|officer|commodore|uniform')
def d_color(h, s, l, th, ts, tl): dh = min(abs(h - th), 360 - abs(h - th)) / 180; return dh * 1.2 + abs(s - ts) + abs(l - tl)
neutral = lambda m: m['s'] <= .30 or m['l'] <= .22 or m['l'] >= .86
accent = lambda m: m['s'] > .45 and .2 < m['l'] < .85

used = set(); notes = []
def take(r): used.add(r['id']); return r
def pick(lst, key, ex=True):
    c = [r for r in lst if not (ex and r['id'] in used)]
    return min(c, key=key) if c else None

# ---- Knotmaster: dark coat, tricorn ----------------------------------------------------------------------------------------------------------------
km_sh = pick(shirts, lambda r: (0 if KM_COAT.search(NAME(r)) else 1, r['m']['l'] + (0 if r['m']['s'] < .5 else .3)))
if km_sh and km_sh['m']['l'] > .34: notes.append(f"Knotmaster coat: the darkest classic shirt found is L {km_sh['m']['l']:.2f} (not dark enough)")
km_pa = pick(pants, lambda r: r['m']['l'])
km_hat = pick([r for r in heads if KM_HAT.search(NAME(r)) and not EYEPATCH.search(NAME(r))], lambda r: -r['w']) or None
if km_sh: take(km_sh)
if km_pa: take(km_pa)
if km_hat: take(km_hat)
# ---- Sister: warm, calm, readable from far (a dusty coral / peach / soft mustard) ------------------------------------------------------------------
sis_sh = pick([r for r in shirts if .45 <= r['m']['l'] <= .85 and r['m']['s'] <= .62 and r['m']['colours'] <= 9], lambda r: d_color(r['m']['h'], r['m']['s'], r['m']['l'], 20, .45, .68))
sis_pa = pick([r for r in pants if r['m']['s'] <= .45], lambda r: d_color(r['m']['h'], r['m']['s'], r['m']['l'], 30, .3, .42))
if sis_sh: take(sis_sh)
if sis_pa: take(sis_pa)
# ---- Crew x 12: neutrals first, varied lightness, at most 3 accent garments over the whole cast crew ---------------------------------------------
cs_pool = [r for r in shirts if r['id'] not in used and r['m']['colours'] <= 12]
neu = [r for r in cs_pool if neutral(r['m'])]; acc = [r for r in cs_pool if accent(r['m']) and not neutral(r['m'])]
neu.sort(key=lambda r: (r['m']['l'], r['id'])); crew_sh = []
if neu:   # spread over the lightness range: pick evenly spaced entries of the sorted list
    n = min(12, len(neu)); crew_sh = [neu[round(i * (len(neu) - 1) / max(1, n - 1))] for i in range(n)]
    crew_sh = list({r['id']: r for r in crew_sh}.values())
    for r in neu:
        if len(crew_sh) >= 12: break
        if r['id'] not in {x['id'] for x in crew_sh}: crew_sh.append(r)
acc_budget = 1
for r in acc[:acc_budget]:
    if len(crew_sh) >= 12: crew_sh[5] = r
    else: crew_sh.append(r)
for r in crew_sh: used.add(r['id'])
pa_pool = [r for r in pants if r['id'] not in used and r['m']['s'] <= .38]; pa_pool.sort(key=lambda r: (r['m']['l'], r['id']))
crew_pa = [pa_pool[round(i * (len(pa_pool) - 1) / max(1, min(12, len(pa_pool)) - 1))] for i in range(min(12, len(pa_pool)))] if pa_pool else []
crew_hd = [r for r in heads if r['id'] not in used and CREW_HEAD.search(NAME(r)) and not KM_HAT.search(NAME(r)) and not EYEPATCH.search(NAME(r)) and r['w'] <= 3.2]
crew_hd.sort(key=lambda r: (r['kind'], r['id']))

# ---- hair, skins, faces ------------------------------------------------------------------------------------------------------------------------------
HAIR = [h for h in M['hair'] if h.get('use')]
def hair_of(i, pat=None):
    c = [h for h in HAIR if pat and re.search(pat, h['name'].lower())] or HAIR
    return c[i % len(c)]
SKINS = ['#E3B9A2', '#C99A7C', '#8D5F45', '#F0CDB4', '#B07D5B', '#6F4A36', '#D9A98B', '#A56F4E', '#EBC4A8', '#9C6B4B', '#7A5239', '#D2A07E']
FACES = ['neutral', 'happy', 'neutral', 'smug', 'neutral', 'worried', 'neutral', 'determined', 'neutral', 'happy', 'neutral', 'neutral']
HATFIT = lambda f: {'solve': True, 'faces': [f]}
ITEMS = {}
def ref(r):
    if not r: return None
    ITEMS[r['n']] = {'id': r['id'], 'name': r['name'], 'kind': r['kind'] if r['kind'] != 'accessory' else r['cat'], 'creator': r.get('creator'), 'url': f"https://www.roblox.com/catalog/{r['id']}"}
    return r['n']
CAST = {}
def miss(role, why): CAST.setdefault(role, {})['missing'] = why
# Knotmaster
CAST['KNOTMASTER'] = {'preset': {'tier': 'hero', 'body': 'v5', 'build': 'adult_m', 'scale': 1.1, 'skin': '#B07D5B', 'face': 'determined', 'faceStyle': 'v6', 'hair': None},
  'hair': {'id': hair_of(1, r'black|short|buzz|crop|slick|messy')['id'], 'name': hair_of(1, r'black|short|buzz|crop|slick|messy')['name']}, 'hat': ({'id': km_hat['id'], 'name': km_hat['name'], 'scale': 1.0, 'lift': 0} if km_hat else None),
  'shirt': km_sh['id'] if km_sh else None, 'pants': km_pa['id'] if km_pa else None, 'hatFit': HATFIT('determined'),
  'numbers': {'shirt': ref(km_sh), 'pants': ref(km_pa), 'hat': ref(km_hat), 'hair': 'manifest'}}
if not km_hat: CAST['KNOTMASTER']['missing'] = 'no tricorn / captain hat in the downloaded catalog'
if not km_sh: CAST['KNOTMASTER']['missing'] = 'no classic shirt downloaded'
# Sister
sh = hair_of(0, r'pigtail|braid|bun|pony|long|curly|bob')
CAST['SISTER'] = {'preset': {'tier': 'hero', 'body': 'v5', 'build': 'youth', 'age': 11, 'scale': 0.8, 'skin': '#E3B9A2', 'face': 'happy', 'faceStyle': 'v6', 'hair': None},
  'hair': {'id': sh['id'], 'name': sh['name']}, 'hat': None, 'shirt': sis_sh['id'] if sis_sh else None, 'pants': sis_pa['id'] if sis_pa else None, 'hatFit': HATFIT('happy'),
  'numbers': {'shirt': ref(sis_sh), 'pants': ref(sis_pa), 'hair': 'manifest'}}
if not sis_sh: CAST['SISTER']['missing'] = 'no warm classic shirt downloaded'
# Crew
hat_i = 0
for i in range(12):
    k = f'CREW{i + 1:02d}'; sh_ = crew_sh[i % len(crew_sh)] if crew_sh else None; pa_ = crew_pa[i % len(crew_pa)] if crew_pa else None
    hd = None
    if crew_hd and i % 2 == 1: hd = crew_hd[hat_i % len(crew_hd)]; hat_i += 1
    hr = hair_of(i * 5 + 2); face = FACES[i]
    CAST[k] = {'preset': {'tier': 'hero', 'body': 'v5', 'build': 'adult_m', 'scale': round(.97 + (i * 7 % 5) * .015, 3), 'skin': SKINS[i % len(SKINS)], 'face': face, 'faceStyle': 'v6', 'hair': None},
      'hair': {'id': hr['id'], 'name': hr['name']}, 'hat': ({'id': hd['id'], 'name': hd['name'], 'scale': 1.0, 'lift': 0} if hd else None), 'shirt': sh_['id'] if sh_ else None, 'pants': pa_['id'] if pa_ else None, 'hatFit': HATFIT(face),
      'numbers': {'shirt': ref(sh_), 'pants': ref(pa_), 'hat': ref(hd), 'hair': 'manifest'}}
    if not sh_: CAST[k]['missing'] = 'no classic shirt downloaded'
# accent share over the crew garments
def acc_of(r): return bool(r and r.get('m') and accent(r['m']) and not neutral(r['m']))
crew_items = []
for i in range(12):
    c = CAST[f'CREW{i + 1:02d}']
    for kk in ('shirt', 'pants', 'hat'):
        v = c.get(kk); v = v['id'] if isinstance(v, dict) else v
        if v: crew_items.append(next((r for r in OK if r['id'] == v), None))
accent_n = sum(1 for r in crew_items if r and (acc_of(r) or (r['kind'] == 'accessory' and False)))
stats = {'catalog_ok': len(OK), 'shirts': len(shirts), 'pants': len(pants), 'heads': len(heads), 'crew_garments': len(crew_items), 'crew_accent_garments': accent_n,
         'crew_accent_share': round(accent_n / max(1, len(crew_items)), 3), 'crew_skin_tones': len({CAST[f'CREW{i + 1:02d}']['preset']['skin'] for i in range(12)}), 'notes': notes}
out = {'_doc': "SEA-ROPE CAST (owner D17, picked by scripts/v2/cast-pick.py from review/cast/pirate-candidates.md; the owner swaps an item by its NUMBER: change numbers.<slot> + the id here). Ids only (D6): the files live in the farm cache. "
       "HERO = cast/hero.json (D16; keeps his own outfit so he stands out among pirates, D14). Hair = data/roblox.json `hair` ids (the R1 curated set). Faces = the AltiWyre Face Pack by name. `missing` = the catalog could not fill the slot: reported, never replaced by a stand-in.",
       'CAST': CAST, 'ITEMS': {str(k): v for k, v in sorted(ITEMS.items())}, 'STATS': stats}
os.makedirs(os.path.dirname(A.out) or '.', exist_ok=True); json.dump(out, open(A.out, 'w'), indent=1, ensure_ascii=False)
# ---- the owner's list -------------------------------------------------------------------------------------------------------------------------------------
os.makedirs(A.review, exist_ok=True)
rows = []
for r in OK:
    m = r.get('m') or {}; rows.append({'n': r['n'], 'name': r['name'], 'id': r['id'], 'kind': r['kind'] if r['kind'] != 'accessory' else r['cat'], 'keyword': r['kw'], 'creator': r.get('creator'), 'url': f"https://www.roblox.com/catalog/{r['id']}", 'colour': m.get('hex'), 'tris': r.get('tris'),
                 'used_by': [k for k, c in CAST.items() if r['n'] in (c.get('numbers') or {}).values()]})
json.dump({'items': rows, 'notUsable': [{k: r[k] for k in ('id', 'name', 'cat', 'kw', 'why')} for r in P if not r.get('ok')], 'stats': stats}, open(os.path.join(A.review, 'pirate-candidates.json'), 'w'), indent=1, ensure_ascii=False)
with open(os.path.join(A.review, 'pirate-candidates.md'), 'w') as f:
    f.write('# Pirate candidates (owner D17)\n\nClassic-looking items only (classic shirts / pants + simple head accessories; no layered clothing, no hyper-realistic UGC). The number is the number on `review/cast/pirate-candidates*.png`; swap an item in `cast/searope.json` by number.\n\n')
    f.write('| # | Name | Asset id | Link | Kind | Keyword | Used by |\n|---|---|---|---|---|---|---|\n')
    for r in rows: f.write(f"| {r['n']} | {str(r['name']).replace('|', '/')} | {r['id']} | {r['url']} | {r['kind']} | {r['keyword']} | {', '.join(r['used_by']) or ''} |\n")
    bad = [r for r in P if not r.get('ok')]
    if bad:
        f.write(f'\n## Found but not usable ({len(bad)})\n\n| Name | Asset id | Link | Why |\n|---|---|---|---|\n')
        for r in bad: f.write(f"| {str(r['name']).replace('|', '/')} | {r['id']} | https://www.roblox.com/catalog/{r['id']} | {str(r.get('why')).replace('|', '/')} |\n")
print(json.dumps(stats)); print('missing:', {k: c['missing'] for k, c in CAST.items() if c.get('missing')})
sys.exit(0)
