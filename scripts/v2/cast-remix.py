#!/usr/bin/env python3
"""scripts/v2/cast-remix.py — CAST-2 E: the SEA-ROPE cast from the imported Creator Store models (scripts/v2/store-import.js digests, farm cache only, D6).
  HERO        cast/hero.json, own outfit (D14), kit store6 + r6genuine (standard R6 sizes: no body model)
  SISTER      9746574539 whole, scale ~0.85 (reads as the little sister), youth build
  KNOTMASTER  THE CAPTAIN (cast/captain.json): 148476815 + a pool sword at rest + engine/captain6.js
  CREW01-12   a remix of the parts pool (hat / bandana / eyepatch, shirt, pants, belt weapons, skin, face) into ordinary deckhands: no two alike, ~85 % neutral garments,
              no captain coats / big hats (the Knotmaster stays unique), the sister's and the captain's own outfit pieces never on the crew.
Writes cast/searope.json (ids only), review/cast/crew-recipes.md (which parts each crew member uses), review/cast/sources.json (the imported models as rows).
A role the pool cannot fill is written as `missing` (no stand-in): the strict build then fails it with asset_loaded, naming the ids.
  python3 -I scripts/v2/cast-remix.py [--cache assets/roblox] [--out cast/searope.json] [--review review/cast]
"""
import argparse, colorsys, json, os, re, sys, hashlib
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser(); ap.add_argument('--cache', default='assets/roblox'); ap.add_argument('--out', default='cast/searope.json'); ap.add_argument('--review', default='review/cast'); ap.add_argument('--manifest', default='data/roblox.json')
A = ap.parse_args(); os.makedirs(A.review, exist_ok=True)
M = json.load(open(A.manifest)); S = M['store']; CAP = json.load(open('cast/captain.json')); HERO = json.load(open('cast/hero.json'))
KNOT, SIS = 148476815, 9746574539
TORSO = (231, 74, 128, 128); LEG = (217, 355, 64, 128)
BIG_HAT = re.compile(r'captain|tricorn|bicorn|admiral|feather|plume|commodore|cavalier|musketeer', re.I)
COAT = re.compile(r'captain|coat|admiral|commodore|tailcoat|frock|jacket', re.I)
HAT_WORDS = re.compile(r'hat|bandana|bandanna|cap|beanie|headband|scarf|kerchief|hood|turban|helmet|beret', re.I)
HAIR_WORDS = re.compile(r'hair|ponytail|braid|bun|dread|curl|mane|afro|bob\b|locks', re.I)
FACE_ACC = re.compile(r'eyepatch|eye patch|patch|beard|mustache|moustache|monocle|glasses|goatee', re.I)
FACES = [('neutral', .45), ('happy', .2), ('determined', .14), ('smug', .1), ('worried', .06), ('sad', .05)]

def HATFIT(face): return {'solve': True, 'faces': [face], 'lifts': [round(i * .05, 3) for i in range(0, 19)], 'tilts': list(range(0, 31, 3))}   # wide store hats need more lift / tilt than the hero's beanie
def H(*a): return int(hashlib.sha1('|'.join(map(str, a)).encode()).hexdigest()[:8], 16)
def tex_path(t):
    if not t: return None
    p = os.path.join(A.cache, t['file']); return p if os.path.exists(p) else None
def measure(tex, box):
    p = tex_path(tex)
    if not p: return None
    im = Image.open(p).convert('RGBA'); x, y, w, h = box; a = np.asarray(im.crop((x, y, x + w, y + h)), dtype=np.float32); op = a[..., 3] > 200
    if op.sum() < 50: return {'hex': None, 'sat': 0, 'light': 0, 'accent': False, 'opaque': float(op.mean())}
    rgb = [float(x) for x in np.median(a[op][:, :3], axis=0)]; h, l, s = colorsys.rgb_to_hls(*[x / 255 for x in rgb]); v = max(rgb) / 255; sv = (max(rgb) - min(rgb)) / max(1, max(rgb))
    return {'hex': '#%02x%02x%02x' % tuple(int(c) for c in rgb), 'sat': round(sv, 3), 'light': round(l, 3), 'accent': bool(sv > .33 and v > .3), 'opaque': round(float(op.mean()), 3)}

# CAST-3 (owner 2026-12-09): skin may be RECOLOURED (BodyColors) for variety: >= 5 natural tones, none invented outside real Roblox skin colours
NATURAL_SKIN = ['#FFCC99', '#F1C27D', '#E0AC69', '#C68642', '#8D5524', '#6B4423']
def is_red(hexs):   # a strong red garment (a red coat / sash) competes with the hero's red beanie: kept off the crew
    if not hexs: return False
    r, g, b = [int(hexs[i:i + 2], 16) / 255 for i in (1, 3, 5)]; h, l, sv = colorsys.rgb_to_hls(r, g, b)
    return sv > .28 and l > .12 and (h < .04 or h > .93)
def red_share(tex):
    """share of the OPAQUE pixels of a whole garment texture that read red / coral / maroon (a red coat's arms and sides, not just the torso median)"""
    p = tex_path(tex)
    if not p: return 0.0
    a = np.asarray(Image.open(p).convert('RGBA'), dtype=np.float32)[..., :4]; op = a[..., 3] > 200
    if op.sum() < 50: return 0.0
    r, g, b = a[op][:, 0] / 255, a[op][:, 1] / 255, a[op][:, 2] / 255; mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b)
    return float(((mx == r) & (r > g * 1.35) & (r > b * 1.25) & (mx - mn > .12) & (mx > .22)).mean())
def weapon_ok(w):
    """a crew weapon must be a real blade / pistol: elongated mesh (CAST-2's 'sword Handle' was a 1 x 2.4 x 1.2 block = the black square on the chest) with a texture or colour that is not black"""
    it = os.path.join(A.cache, 'items', f"{w['key']}.json")
    if not os.path.exists(it): return False, 'item digest missing'
    d = json.load(open(it)); sz = sorted((w.get('rest') or {}).get('size') or w.get('size') or [1, 1, 1])
    if sz[-1] / max(1e-3, sz[-2]) < 2.2: return False, 'not elongated (block-like, %s)' % [round(x, 2) for x in sz]
    t = d.get('tex')
    if t:
        p = tex_path(t)
        if not p: return False, 'texture file missing'
        a = np.asarray(Image.open(p).convert('RGBA'), dtype=np.float32); op = a[..., 3] > 128
        if op.sum() > 20 and float(a[op][:, :3].mean()) / 255 < .06: return False, 'texture black all over'
    elif not d.get('color'): return False, 'no texture and no colour'
    return True, None

idx = json.load(open(os.path.join(A.cache, 'store', 'index.json')))['models']
D = {}
for r in idx:
    p = os.path.join(A.cache, 'store', f"{r['id']}.json")
    if r.get('ok') and os.path.exists(p): D[r['id']] = json.load(open(p))
src_rows = []
for r in idx:
    d = D.get(r['id']); src_rows.append({**r, 'link': f"https://create.roblox.com/store/asset/{r['id']}", 'colors': (d or {}).get('colors'), 'clothingMeasured': {k: measure(v.get('tex'), TORSO if k != 'pants' else LEG) for k, v in ((d or {}).get('clothing') or {}).items()}})
json.dump({'models': src_rows, 'excluded': S['excluded']}, open(os.path.join(A.review, 'sources.json'), 'w'), indent=1)

def split_head(d):
    hats, hairs, extras = [], [], []
    for a in d.get('accessories', []):
        if not a.get('ok') or a.get('part') != 'head': continue
        n = a['name']; att = a.get('attachment') or ''
        if att == 'HairAttachment' or (HAIR_WORDS.search(n) and not HAT_WORDS.search(n)): hairs.append(a)
        elif FACE_ACC.search(n) or att in ('FaceFrontAttachment', 'FaceCenterAttachment'): extras.append(a)
        else: hats.append(a)
    return hats, hairs, extras
def body_acc(d): return [a for a in d.get('accessories', []) if a.get('ok') and a.get('part') != 'head']
def weapons(d): return [w for w in d.get('weapons', []) if w.get('ok')]
def head_entry(a, **k): return {'id': a['key'], 'name': a['name'], **k} if a else None
def whole(d, preset, mid):
    hats, hairs, extras = split_head(d); hat = hats[0] if hats else None; hair = hairs[0] if hairs else None
    c = d.get('clothing', {}); e = {'kit': 'store6', 'rig': 'r6genuine', 'preset': preset, 'body': {'from': mid}, 'hair': head_entry(hair), 'hat': head_entry(hat, scale=1, lift=0),
         'extras': [{'id': a['key'], 'name': a['name']} for a in hats[1:] + hairs[1:] + extras], 'bodyAcc': [{'key': a['key'], 'part': a['part'], 'name': a['name']} for a in body_acc(d)],
         'weapons': [{'key': w['key'], 'kind': w['weapon'], 'name': w['name'], 'rest': w.get('rest')} for w in weapons(d)],
         'hatFit': HATFIT(preset['face']), 'source': mid}
    for k in ('shirt', 'pants', 'tshirt'):
        if c.get(k, {}).get('ok'): e[k] = c[k]['id']
    if isinstance(d.get('colors', {}).get('head'), str): e['preset'] = {**preset, 'skin': preset.get('skin') or d['colors']['head']}
    return e

CAST, NOTES = {}, []
# HERO: own outfit, genuine R6 (standard sizes)
h = HERO['HERO']; CAST['HERO'] = {'kit': 'store6', 'rig': 'r6genuine', 'hero': True, 'fromHeroJson': True}
# SISTER (CAST-3, owner): NOT a pirate. A normal little girl in everyday clothes like the hero: 6 candidate outfits (classic catalog shirt + pants / skirt + a hair accessory, family-safe, warm but calm colours,
# scale .85) from <cache>/sister.json (roblox-fetch.js --sister); #1 is used until the owner picks (review/cast/sister-candidates.png: number + https://www.roblox.com/catalog/<id> per piece)
def item_digest(i):
    p = os.path.join(A.cache, 'items', f'{i}.json'); return json.load(open(p)) if os.path.exists(p) else None
SIS_ROWS, SIS_C = [], []
sp_ = os.path.join(A.cache, 'sister.json')
if os.path.exists(sp_): SIS_ROWS = [r for r in json.load(open(sp_)).get('items', []) if r.get('ok')]
def calm(i, box, kind):
    d = item_digest(i); m = measure((d or {}).get('tex'), box) if d else None
    if not m or not m.get('hex') or m['opaque'] < .45 or is_red(m['hex']) or m['sat'] > .72 or not (.2 <= m['light'] <= .92): return None
    return {**m, 'warm': 1 if (m['hex'] and (lambda h: h < .17 or h > .72)(colorsys.rgb_to_hls(*[int(m['hex'][j:j + 2], 16) / 255 for j in (1, 3, 5)])[0])) else 0}
sh_ = sorted([(r, c) for r in SIS_ROWS if r['cat'] == 'shirt' for c in [calm(r['id'], TORSO, 'shirt')] if c], key=lambda x: (-x[1]['warm'], abs(x[1]['sat'] - .3)))
pa_ = sorted([(r, c) for r in SIS_ROWS if r['cat'] == 'pants' for c in [calm(r['id'], LEG, 'pants')] if c], key=lambda x: (-x[1]['warm'], abs(x[1]['sat'] - .3)))
hr_ = [r for r in SIS_ROWS if r['cat'] in ('hair-accessory', 'hat') and (r.get('tris') or 0) <= 6000]
SISTER_SKIN = '#F1C27D'
for i in range(min(6, len(sh_))):
    if not pa_ or not hr_: break
    (sr, sc), (pr, pc), hr = sh_[i], pa_[i % len(pa_)], hr_[i % len(hr_)]
    SIS_C.append({'n': i + 1, 'shirt': {'id': sr['id'], 'name': sr['name'], 'hex': sc['hex'], 'link': f"https://www.roblox.com/catalog/{sr['id']}"}, 'pants': {'id': pr['id'], 'name': pr['name'], 'hex': pc['hex'], 'link': f"https://www.roblox.com/catalog/{pr['id']}"},
        'hair': {'id': hr['id'], 'name': hr['name'], 'link': f"https://www.roblox.com/catalog/{hr['id']}"},
        'entry': {'kit': 'store6', 'rig': 'r6genuine', 'preset': {'tier': 'hero', 'body': 'v5', 'build': 'youth', 'age': 11, 'scale': .85, 'skin': SISTER_SKIN, 'face': 'happy', 'faceStyle': 'v6', 'hair': None},
                  'shirt': sr['id'], 'pants': pr['id'], 'hair': {'id': hr['id'], 'name': hr['name']}, 'hat': None, 'extras': [], 'weapons': [], 'bodyAcc': [], 'hatFit': HATFIT('happy')}})
LOCK = M['sister'].get('locked')
if LOCK:   # CAST-4 (owner): candidate #1 is THE sister, locked by id (no catalog drift); scale from the lock (she reads visibly smaller than the hero)
    have = {r['id'] for r in SIS_ROWS}; miss = [f"{k} {LOCK[k]}" for k in ('shirt', 'pants', 'hair') if LOCK[k] not in have or not item_digest(LOCK[k])]
    if miss: SIS_C = []; CAST['SISTER'] = {'missing': 'locked sister pieces not fetched: ' + ', '.join(miss)}
    else:
        ms, mp = measure(item_digest(LOCK['shirt']).get('tex'), TORSO) or {}, measure(item_digest(LOCK['pants']).get('tex'), LEG) or {}; nm = {r['id']: r.get('name') for r in SIS_ROWS}
        ent = {'kit': 'store6', 'rig': 'r6genuine', 'preset': {'tier': 'hero', 'body': 'v5', 'build': 'youth', 'age': 11, 'scale': LOCK.get('scale', .85), 'skin': SISTER_SKIN, 'face': 'happy', 'faceStyle': 'v6', 'hair': None},
               'shirt': LOCK['shirt'], 'pants': LOCK['pants'], 'hair': {'id': LOCK['hair'], 'name': nm.get(LOCK['hair'])}, 'hat': None, 'extras': [], 'weapons': [], 'bodyAcc': [], 'hatFit': HATFIT('happy')}
        SIS_C = [{'n': LOCK.get('n', 1), 'locked': True, 'shirt': {'id': LOCK['shirt'], 'name': nm.get(LOCK['shirt']), 'hex': ms.get('hex'), 'link': f"https://www.roblox.com/catalog/{LOCK['shirt']}"},
                  'pants': {'id': LOCK['pants'], 'name': nm.get(LOCK['pants']), 'hex': mp.get('hex'), 'link': f"https://www.roblox.com/catalog/{LOCK['pants']}"}, 'hair': {'id': LOCK['hair'], 'name': nm.get(LOCK['hair']), 'link': f"https://www.roblox.com/catalog/{LOCK['hair']}"}, 'entry': ent}]
        CAST['SISTER'] = {**ent, 'candidate': LOCK.get('n', 1), 'locked': True}
elif SIS_C: CAST['SISTER'] = {**SIS_C[0]['entry'], 'candidate': 1}
else: CAST['SISTER'] = {'missing': f"sister catalog search found shirts {len(sh_)} / pants {len(pa_)} / hair {len(hr_)} usable (need >= 1 of each): the everyday-clothes search returned too little (asset_loaded fails it, no pirate stand-in)"}
if len(SIS_C) < 6 and not LOCK: NOTES.append(f'sister: only {len(SIS_C)} of 6 candidate outfits found')
json.dump({'candidates': [{k: v for k, v in c.items() if k != 'entry'} for c in SIS_C]}, open(os.path.join(A.review, 'sister-candidates.json'), 'w'), indent=1)
# KNOTMASTER = THE CAPTAIN
# SKIN: genuine BodyColors only (head + arms of every pool model, NOT a colour list of ours): crew skin tones are CHOSEN from what the imported characters wear, never invented
SKIN_POOL = []
for r_ in idx:
    d_ = D.get(r_['id']) or {}
    if r_.get('role') == 'pool' and r_.get('poolOk', True):
        for k_ in ('head', 'leftArm', 'rightArm'):
            c_ = (d_.get('colors') or {}).get(k_)
            if isinstance(c_, str) and c_.startswith('#') and c_.upper() not in SKIN_POOL:
                rr, gg, bb = [int(c_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
                if colorsys.rgb_to_hls(rr, gg, bb)[1] <= .93: SKIN_POOL.append(c_.upper())   # CHOOSING among the genuine colours: a pure-white head (a ghost / skeleton rig) is not a deckhand
SKIN_POOL = list(NATURAL_SKIN)   # CAST-3: recolouring allowed by the owner (BodyColors), natural tones only
pool_ids = [r['id'] for r in idx if r.get('role') == 'pool' and r['id'] in D and r.get('poolOk', True)]
swords = [(mid, w) for mid in pool_ids + [KNOT, SIS] if mid in D for w in weapons(D[mid]) if w['weapon'] == 'sword' and weapon_ok(w)[0]]   # CAST-3: a sword must be a real elongated blade with a non-black texture
if KNOT in D:
    k = whole(D[KNOT], {**CAP['preset']}, KNOT); k['captain'] = CAP['captain']; k['id'] = 'CAPTAIN'
    if k.get('hat'): k['hat']['roll'] = CAP['captain'].get('hatRoll', 9)
    if CAP.get('coatFrom'):   # CAST-4: the long teal coat = a pool shirt (the captain model has none), recoloured teal + coat tails by engine/captain6.js; the crew never wears it
        cf = CAP['coatFrom']; src_ = next((mid for mid in pool_ids if ((D[mid].get('clothing') or {}).get('shirt') or {}).get('id') == cf and D[mid]['clothing']['shirt'].get('ok')), None)
        if src_ is None: k['missing'] = f'captain coat shirt {cf} not in the imported pool'
        else: k['shirt'] = cf; k['coatFrom'] = src_   # worn at an angle, kept through the hat-fit solve
    own = [w for w in k['weapons'] if w['kind'] == 'sword']
    if not own:
        if swords: mid, w = swords[0]; k['weapons'] = [x for x in k['weapons'] if x['kind'] != 'sword'] + [{'key': w['key'], 'kind': 'sword', 'name': w['name'], 'rest': w.get('rest'), 'from': mid}]
        else: k['weapons'].append({'key': 'MISSING:sword', 'kind': 'sword', 'name': 'no sword in the imported pool'}); NOTES.append('captain: no sword imported in the pool (asset_loaded fails it)')
    CAST['KNOTMASTER'] = k
else: CAST['KNOTMASTER'] = {'missing': f'store model {KNOT} not imported'}

def red_or_coral(h, l, sv):   # CAST-4: red / maroon (hue < 15 deg or > 335 deg) or coral / salmon (hue 15-25 deg, light + saturated); browns (dark, hue ~25-35 deg) are NOT red
    return ((h < .042) | (h > .93)) & (sv > .28) & (l > .12) | ((h >= .042) & (h < .07) & (sv > .45) & (l > .35))
# CAST-5 (owner 2026-12-09: crew = DECKHANDS, not office workers): pixel + name exclusions on top of CAST-4's. EXCLUDE: ties, button-down dress shirts, logos, modern caps, goggles, neon / anime hair, cat ears, bright yellow,
# red belt bands. Crew clothes come mainly from the imported pirate models' own pieces (pool shirts, pants, sashes) + striped / plain shirts.
EXCL_TOP_NAME = re.compile(r'\btie\b|necktie|button|dress|formal|suit|office|business|polo|collar|logo|brand|supreme|nike|adidas|uniform|hoodie|jersey', re.I)
PLAIN_OK = re.compile(r'plain|basic|simple|\btee\b|t-?shirt|solid|linen|rolled|canvas|sleeve', re.I)   # a catalog 'work' shirt is only crew if its name says plain / basic / linen ...
EXCL_HEAD_NAME = re.compile(r'goggle|\bcat\b|ears?\b|neon|anime|kawaii|logo|baseball|snapback|trucker|hip ?hop|supreme|nike|adidas|visor|headphone|rainbow|glow|bunny|blinged|flat ?brim|fitted|\bcap with', re.I)
def px(tex):
    p = tex_path(tex)
    if not p: return None
    a = np.asarray(Image.open(p).convert('RGBA'), dtype=np.float32); op = a[..., 3] > 200
    return a, op
def hls_arrays(rgb):
    mx, mn = rgb.max(1), rgb.min(1); d = np.maximum(mx - mn, 1e-6); l = (mx + mn) / 2; sv = np.where(l < .5, d / np.maximum(mx + mn, 1e-6), d / np.maximum(2 - mx - mn, 1e-6))
    r, g, b = rgb[:, 0], rgb[:, 1], rgb[:, 2]; h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return h, l, sv, mx - mn
def yellow_share(tex):   # CAST-5: bright yellow (hue 45-65 deg, saturated, light) share of the opaque pixels
    q = px(tex)
    if not q or q[1].sum() < 50: return 0.0
    h, l, sv, c = hls_arrays(q[0][q[1]][:, :3] / 255); return float(((h > .125) & (h < .18) & (sv > .5) & (l > .45) & (c > .25)).mean())
def neon_share(tex):     # CAST-5: neon / anime hair = saturated pixels whose hue is NOT a natural hair colour (black, brown, blond, ginger, grey, white): purple / pink / blue / green / cyan
    q = px(tex)
    if not q or q[1].sum() < 50: return 0.0
    h, l, sv, c = hls_arrays(q[0][q[1]][:, :3] / 255); return float((((h > .26) & (h < .93)) & (sv > .35) & (c > .15) & (l > .12) & (l < .9)).mean())
def tie_like(tex, box=TORSO):   # CAST-5: a dark / contrasting vertical band down the chest centre (a tie or a placket stripe) vs the chest sides, upper 65 % rows
    q = px(tex)
    if not q: return 0.0
    x, y, w, h = box; a = q[0][y:y + int(h * .65), x:x + w, :3] / 255; L = .299 * a[..., 0] + .587 * a[..., 1] + .114 * a[..., 2]
    cx = L[:, int(w * .44):int(w * .56)].mean(); side = np.concatenate([L[:, int(w * .12):int(w * .3)], L[:, int(w * .7):int(w * .88)]], 1).mean(); return float(abs(cx - side))
def waist_red(tex, box=TORSO):   # CAST-5: a red / coral belt band = the bottom 20 % of the torso template
    q = px(tex)
    if not q: return 0.0
    x, y, w, h = box; a = q[0][y + int(h * .8):y + h, x:x + w]; op = a[..., 3] > 200
    if op.sum() < 20: return 0.0
    hh, l, sv, c = hls_arrays(a[op][:, :3] / 255); return float((red_or_coral(hh, l, sv) & (c > .08)).mean())
# CREW pool (the sister's + the captain's own pieces never used)
hatsP, hairP, extraP, shirtP, pantsP, weapP, bodyP = [], [], [], [], [], [], []
for mid in pool_ids:
    d = D[mid]; hats, hairs, extras = split_head(d)
    for a in hats:
        if a.get('attachment') == 'welded': continue   # loose welded pieces (belts, body parts) are not crew hats
        big = BIG_HAT.search(a['name']) or (a.get('size') and max(a['size'][0], a['size'][2]) > 2.6)
        (NOTES.append(f"crew: big / captain hat {a['key']} {a['name']} kept off the crew") if big else hatsP.append((mid, a)))
    hairP += [(mid, a) for a in hairs]; extraP += [(mid, a) for a in extras]
    for kk, P in (('shirt', shirtP), ('pants', pantsP)):
        c = d.get('clothing', {}).get(kk)
        if c and c.get('ok'):
            m = measure(c.get('tex'), TORSO if kk == 'shirt' else LEG)
            if kk == 'shirt' and COAT.search(c.get('name') or ''): NOTES.append(f"crew: coat shirt {c['id']} ({c.get('name')}) kept off the crew"); continue
            rs_ = red_share(c.get('tex'))
            if kk == 'shirt' and (tie_like(c.get('tex')) > .3 or waist_red(c.get('tex')) > .2 or yellow_share(c.get('tex')) > .2):
                NOTES.append(f"crew: pool shirt {c['id']} ({c.get('name')}) kept off (a tie / chest stripe, a red belt band or bright yellow: tie {tie_like(c.get('tex')):.2f}, red band {waist_red(c.get('tex')):.2f})"); continue
            if rs_ > .12 or (m and is_red(m.get('hex'))): NOTES.append(f"crew: red {kk} {c['id']} ({c.get('name')}, {m['hex']}) kept off the crew (the hero's red beanie is the only strong red; red share {rs_:.0%})"); continue
            P.append((mid, c, m))
    for w in weapons(d):
        if w['weapon'] not in ('sword', 'pistol', 'dagger'): continue
        ok_, why_ = weapon_ok(w)
        if ok_: weapP.append((mid, w))
        else: NOTES.append(f"crew: weapon {w['key']} ({w['name']}) kept off: {why_}")
    bodyP += [(mid, a) for a in body_acc(d) if not COAT.search(a['name'])]
def pick(P, i, salt): return P[H(salt, i) % len(P)] if P else None
# ---- CAST-4 CREW (owner 2026-12-09: "a crew, not 12 captains") -------------------------------------------------------------------------------------------------------------------
# heads: bandanas, headscarves, knit caps, a sailor cap, bare heads with messy hair, <= 2 small plain hats, NO skull tricorn / captain hat (the captain is the only one), no two heads alike;
# tops: vests, striped / plain work shirts, rolled sleeves (catalog `crewwear`, roblox-fetch.js --crewwear) + the calm non-coat pool shirts, <= 3 coats; no red / coral garment; 6 skin tones; faces visible.
# A head or top the catalog search did not deliver is written `missing` (asset_loaded FAILS it, naming the slot): never a pirate-hat stand-in.
KIND = [('bandana', re.compile(r'bandan+a|kerchief|do-?rag|du-?rag', re.I)), ('headscarf', re.compile(r'head ?scarf|head ?wrap|turban|hijab|scarf', re.I)),
        ('knitcap', re.compile(r'knit|beanie|toque|wool|watch cap|winter hat', re.I)), ('sailorcap', re.compile(r'sailor|navy cap|deck cap|captain-less', re.I))]
NOT_CREW_HEAD = re.compile(r'skull|tricorn|tricorne|bicorn|captain|admiral|pirate hat|piratehat|feather|plume|crown|horn', re.I)
CREW_COAT = re.compile(r'captain|admiral|commodore|tailcoat|frock|overcoat|trench|(?<!waist)coat|jacket', re.I)   # CAST-5: a waistcoat / vest is deckhand wear (CAST-4 rejected every one as 'coat')
TOP_KIND = [('vest', re.compile(r'vest|waistcoat', re.I)), ('striped', re.compile(r'strip|sailor|breton|marin', re.I)), ('work', re.compile(r'work|flannel|plain|rolled|sleeve|shirt|button|linen|tee', re.I))]
def is_red_crew(hexs):   # the hero's red beanie is the only strong red: red AND coral off the crew
    if not hexs: return False
    r, g, b = [int(hexs[i:i + 2], 16) / 255 for i in (1, 3, 5)]; h, l, sv = colorsys.rgb_to_hls(r, g, b)
    return bool(red_or_coral(h, l, sv))
def red_share_crew(tex):
    """share of the opaque texture pixels that read red / coral by HUE (CAST-3's channel-ratio test also counted brown hair and leather as red)"""
    p = tex_path(tex)
    if not p: return 0.0
    a = np.asarray(Image.open(p).convert('RGBA'), dtype=np.float32); op = a[..., 3] > 200
    if op.sum() < 50: return 0.0
    rgb = a[op][:, :3] / 255; mx, mn = rgb.max(1), rgb.min(1); d = np.maximum(mx - mn, 1e-6); l = (mx + mn) / 2; sv = np.where(l < .5, d / np.maximum(mx + mn, 1e-6), d / np.maximum(2 - mx - mn, 1e-6))
    r, g, b = rgb[:, 0], rgb[:, 1], rgb[:, 2]; h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return float((red_or_coral(h, l, sv) & (mx - mn > .08)).mean())
def acc_size(d):
    m = (d or {}).get('mesh'); pos = (m or {}).get('pos') or []
    if not pos: return None
    return [max(pos[k::3]) - min(pos[k::3]) for k in range(3)]
CW = []
cwp = os.path.join(A.cache, 'crewwear.json')
if os.path.exists(cwp): CW = [r for r in json.load(open(cwp)).get('items', []) if r.get('ok')]
else: NOTES.append('crew: no crewwear catalog search in the cache (roblox-fetch.js --crewwear): every crew head / top is MISSING')
HEADS, TOPS, REJ = {k: [] for k in ('bandana', 'headscarf', 'knitcap', 'sailorcap', 'tiedcloth', 'hair', 'plainhat')}, {'vest': [], 'striped': [], 'work': []}, []
CWX = {x['id']: x['why'] for x in M.get('crewwear', {}).get('exclude', [])}; RS_MAX = M.get('crewwear', {}).get('accentRedShare', .12)   # owner-sheet evidence (ids + why) and the small-accent red limit
for r in CW:
    d = item_digest(r['id']); nm = r.get('name') or ''
    if r['id'] in CWX: REJ.append((r['id'], nm, 'excluded: ' + CWX[r['id']])); continue
    if not d: REJ.append((r['id'], nm, 'no digest')); continue
    if r['cat'] in ('hat', 'hair-accessory'):
        if NOT_CREW_HEAD.search(nm) or BIG_HAT.search(nm): REJ.append((r['id'], nm, 'captain / skull / big hat (the captain is the only one)')); continue
        if EXCL_HEAD_NAME.search(nm): REJ.append((r['id'], nm, 'owner exclusion by name (goggles / cat ears / modern cap / logo / neon)')); continue
        rs = red_share_crew(d.get('tex'))
        if rs > RS_MAX: REJ.append((r['id'], nm, 'red / coral %.0f%%' % (100 * rs))); continue
        ys, ns = yellow_share(d.get('tex')), neon_share(d.get('tex'))
        if ys > .2: REJ.append((r['id'], nm, 'bright yellow %.0f%% (owner: no bright yellow)' % (100 * ys))); continue
        if ns > .2: REJ.append((r['id'], nm, 'neon / anime colour %.0f%% (owner: natural hair only)' % (100 * ns))); continue
        sz = acc_size(d); kind = next((k for k, rx in KIND if rx.search(nm)), None)
        if kind is None: kind = 'hair' if (r['cat'] == 'hair-accessory' or HAIR_WORDS.search(nm)) and not HAT_WORDS.search(nm) else 'plainhat'
        if kind == 'plainhat': REJ.append((r['id'], nm, 'owner: heads are bandanas / headscarves / knit caps / a sailor cap / bare natural hair (no modern or plain caps)')); continue
        HEADS[kind].append({'id': r['id'], 'name': nm, 'kind': kind, 'n': r.get('n')})
    elif r['cat'] == 'shirt':
        if CREW_COAT.search(nm): REJ.append((r['id'], nm, 'coat')); continue
        if EXCL_TOP_NAME.search(nm): REJ.append((r['id'], nm, 'owner exclusion by name (tie / button-down / dress / logo / uniform)')); continue
        m = measure(d.get('tex'), TORSO); rs = red_share_crew(d.get('tex'))
        if not m or not m.get('hex') or m['opaque'] < .45: REJ.append((r['id'], nm, 'template not opaque on the torso')); continue
        if rs > RS_MAX or is_red_crew(m['hex']): REJ.append((r['id'], nm, 'red / coral (%s, %.0f%%)' % (m['hex'], 100 * rs))); continue
        if m['sat'] > .6: REJ.append((r['id'], nm, 'too saturated %.2f (calm palette)' % m['sat'])); continue
        tl, wr, ysh = tie_like(d.get('tex')), waist_red(d.get('tex')), yellow_share(d.get('tex'))
        if tl > .3: REJ.append((r['id'], nm, 'a tie / chest stripe (centre vs sides %.2f)' % tl)); continue
        if wr > .2: REJ.append((r['id'], nm, 'a red belt band (%.0f%% of the waist band)' % (100 * wr))); continue
        if ysh > .2: REJ.append((r['id'], nm, 'bright yellow %.0f%%' % (100 * ysh))); continue
        kind = next((k for k, rx in TOP_KIND if rx.search(nm)), 'work')
        if kind == 'vest': REJ.append((r['id'], nm, 'owner: dress waistcoat with a shirt collar / tie (office look, CAST-5 lineup)')); continue
        if kind == 'work' and not PLAIN_OK.search(nm): REJ.append((r['id'], nm, 'office-style work shirt (not striped / vest / plain)')); continue
        TOPS[kind].append({'id': r['id'], 'name': nm, 'kind': kind, 'hex': m['hex'], 'n': r.get('n'), 'src': 'catalog'})
for mid, a in hairP:   # the pirate models' own hair first (owner: crew mainly from the imported models' own parts); natural colours only
    d_ = item_digest(a['key']); ns_ = neon_share((d_ or {}).get('tex')) if d_ else 0
    if ns_ > .2: NOTES.append(f"crew: pool hair {a['key']} kept off (neon / anime colour {ns_:.0%})"); continue
    HEADS['hair'].insert(0, {'id': a['key'], 'name': a['name'], 'kind': 'hair', 'n': None, 'from': mid})
# CAST-6 (owner): more headwear variety from the 13 pirate models' OWN small hats (hatsP, already minus captain / big hats): classified by name, tied cloth = any other soft cloth wrap; natural palette, no red / neon / yellow
for mid, a in hatsP:
    nm_ = a['name']; d_ = item_digest(a['key'])
    if NOT_CREW_HEAD.search(nm_) or EXCL_HEAD_NAME.search(nm_): NOTES.append(f"crew: pool hat {a['key']} {nm_} kept off (captain / excluded by name)"); continue
    if d_ and (red_share_crew(d_.get('tex')) > RS_MAX or yellow_share(d_.get('tex')) > .2 or neon_share(d_.get('tex')) > .2): NOTES.append(f"crew: pool hat {a['key']} {nm_} kept off (red / yellow / neon)"); continue
    kind_ = next((k for k, rx in KIND if rx.search(nm_)), 'tiedcloth' if re.search(r'cloth|wrap|rag|tie|knot|band|hood|cowl', nm_, re.I) else None)
    if kind_ is None: NOTES.append(f"crew: pool hat {a['key']} {nm_} kept off (not a soft deckhand head piece)"); continue
    HEADS[kind_].insert(0, {'id': a['key'], 'name': nm_, 'kind': kind_, 'n': None, 'from': mid})
CAP_COAT = CAP.get('coatFrom')
for mid, c, m in shirtP:   # the calm pool shirts that are not the captain's coat (the captain stays unique)
    if c['id'] == CAP_COAT or not m or is_red_crew(m.get('hex')): continue
    TOPS['work'].append({'id': c['id'], 'name': c.get('name') or 'pool shirt', 'kind': 'work', 'hex': m.get('hex'), 'n': None, 'from': mid, 'src': 'pool'})
for nm_, why_ in [(f"{i} {n}", w) for i, n, w in REJ]: NOTES.append(f'crew head/top kept off: {nm_} ({why_})')
PLAN = ['bandana', 'knitcap', 'hair', 'headscarf', 'tiedcloth', 'sailorcap', 'hair', 'knitcap', 'hair', 'tiedcloth', 'bandana', 'hair']   # CAST-6: 8 head pieces (>= 5 kinds), at most 4 bare heads   # CAST-5: no plain / modern caps at all
REFILL = ['bandana', 'headscarf', 'knitcap', 'tiedcloth', 'sailorcap', 'hair']
heads_used, head_of = set(), {}
take = lambda k: next((h for h in HEADS[k] if h['id'] not in heads_used), None)
for i, k in enumerate(PLAN):
    h = take(k)
    bare = sum(1 for x in head_of.values() if x and x['kind'] == 'hair')
    if h is None and k != 'plainhat': h = next((x for kk in REFILL if kk != 'hair' or bare < 4 for x in [take(kk)] if x), None)   # CAST-6: at most 4 bare heads
    if h and h['kind'] == 'hair' and bare >= 4: h = next((x for kk in REFILL if kk != 'hair' for x in [take(kk)] if x), None)
    if h is None and k == 'plainhat': h = next((x for kk in REFILL for x in [take(kk)] if x), None)   # a missing plain hat is replaced by a non-hat head, never a third plain hat
    if h: heads_used.add(h['id'])
    head_of[i] = h
TPLAN = ['work', 'vest', 'striped', 'work', 'vest', 'work'] * 2; MAX_STRIPED = M.get('crewwear', {}).get('maxStriped', 4)
tops_n, top_of = {}, {}
for i, k in enumerate(TPLAN):
    order = [k] + [x for x in ('vest', 'striped', 'work') if x != k]
    cand_ = [t for kk in order for t in TOPS[kk] if kk != 'striped' or sum(1 for q in top_of.values() if q and q['kind'] == 'striped') < MAX_STRIPED]; cand_.sort(key=lambda t: (tops_n.get(t['id'], 0), 0 if t.get('src') == 'pool' else 1, order.index(t['kind'])))   # CAST-5: the pirate models' own shirts first
    t = cand_[0] if cand_ and tops_n.get(cand_[0]['id'], 0) < 2 else None
    if t: tops_n[t['id']] = tops_n.get(t['id'], 0) + 1
    top_of[i] = t
BODYACC = re.compile(r'sash|belt|strap|waist|bandolier|apron|vest|satchel|pouch', re.I)
bodyP2 = []
for mid, a in bodyP:   # CAST-5: the pirate models' own sashes / belts / straps, only calm ones (no red belt band, no yellow); a model's piece rides its part exactly as worn in the model
    d_ = item_digest(a['key']); rs_ = red_share_crew((d_ or {}).get('tex')) if d_ else 1
    if not BODYACC.search(a['name']): NOTES.append(f"crew: pool body piece {a['key']} {a['name']} kept off (not a sash / belt / strap)"); continue
    if rs_ > .04 or (d_ and yellow_share(d_.get('tex')) > .2): NOTES.append(f"crew: pool body piece {a['key']} {a['name']} kept off (red {rs_:.0%} / yellow: no red belt bands)"); continue
    bodyP2.append((mid, a))
pants = [p for p in sorted(pantsP, key=lambda x: (x[2] or {}).get('accent', False)) if not (p[2] and is_red_crew(p[2].get('hex')))]
FACEPIECE_OK = ('CREW05',)   # CAST-4: faces visible: one eyepatch at most
crew, used, acc_g, garments = {}, set(), 0, 0
for i in range(12):
    slot = f'CREW{i + 1:02d}'; h, tp = head_of.get(i), top_of.get(i)
    miss = ([] if h else [f'head ({PLAN[i]}: the crewwear catalog search found no unused one)']) + ([] if tp else ['top (no calm vest / striped / work shirt left)']) + ([] if pants else ['pants (no calm pool pants)'])
    if miss: crew[slot] = {'missing': slot + ': ' + '; '.join(miss)}; continue
    pa = pants[(i * 5) % len(pants)]; skin = SKIN_POOL[(i * 5) % len(SKIN_POOL)]; ex = pick(extraP, i, 'extra') if slot in FACEPIECE_OK and extraP else None
    face = FACES[H('face', i) % len(FACES)][0] if i % 3 else 'neutral'
    hat = {'id': h['id'], 'name': h['name'], 'scale': 1, 'lift': 0} if h['kind'] != 'hair' else None; hair = {'id': h['id'], 'name': h['name']} if h['kind'] == 'hair' else None
    src = lambda o: (f"#{o['from']}" if o.get('from') else f"catalog {o['id']} (crewwear n{o.get('n')})")
    e = {'kit': 'store6', 'rig': 'r6genuine', 'preset': {'tier': 'hero', 'body': 'v5', 'build': 'adult_m', 'scale': round(.95 + (H('sc', i) % 9) / 100, 2), 'skin': skin, 'face': face, 'faceStyle': 'v6', 'hair': None},
         'shirt': tp['id'], 'pants': pa[1]['id'], 'hat': hat, 'hair': hair, 'extras': [{'id': ex[1]['key'], 'name': ex[1]['name']}] if ex else [], 'weapons': [], 'bodyAcc': ([{'key': bodyP2[i % len(bodyP2)][1]['key'], 'part': bodyP2[i % len(bodyP2)][1]['part'], 'name': bodyP2[i % len(bodyP2)][1]['name']}] if bodyP2 and i % 2 == 0 else []), 'hatFit': HATFIT(face), 'head': h['kind'], 'top': tp['kind'],
         'recipe': {'shirt': f"{tp['kind']}: {tp['name'][:28]} {src(tp)}", 'pants': f"{pa[1]['id']} from #{pa[0]}", 'hat': f"{h['kind']}: {h['name'][:28]} {src(h)}" if hat else None, 'hair': f"{h['name'][:28]} {src(h)}" if hair else None,
                    'extra': f"{ex[1]['name']} from #{ex[0]}" if ex else None, 'weapon': None, 'skin': skin, 'face': face, 'colors': {'shirt': tp.get('hex'), 'pants': (pa[2] or {}).get('hex')}}}
    garments += 2; crew[slot] = e
# ---- CAST-5 hook cast: TODDLER (R6 child scaled ~0.55) + KID01-03 (child-scale crew ~0.8, the blindfolded kids / the families) from the same catalog pieces (leftover heads / tops, calm), no skull / no red -------------
KIDS = {'TODDLER': {'scale': .55, 'face': 'happy', 'heads': ['hair', 'knitcap'], 'si': 1}, 'KID01': {'scale': .8, 'face': 'happy', 'heads': ['hair', 'bandana'], 'si': 3}, 'KID02': {'scale': .8, 'face': 'neutral', 'heads': ['hair', 'knitcap'], 'si': 5},
        'KID03': {'scale': .8, 'face': 'determined', 'heads': ['hair', 'headscarf', 'bandana'], 'si': 0}}
for j, (slot, K) in enumerate(KIDS.items()):
    h2 = next((x for kk in K['heads'] + REFILL for x in [take(kk)] if x), None)
    if h2: heads_used.add(h2['id'])
    order = ['work', 'vest', 'striped']; cand_ = [t for kk in order for t in TOPS[kk] if kk != 'striped' or sum(1 for q in top_of.values() if q and q['kind'] == 'striped') < MAX_STRIPED]; cand_.sort(key=lambda t: (tops_n.get(t['id'], 0), order.index(t['kind'])))
    t2 = cand_[0] if cand_ else None
    if t2: tops_n[t2['id']] = tops_n.get(t2['id'], 0) + 1
    miss = ([] if h2 else ['head']) + ([] if t2 else ['top']) + ([] if pants else ['pants'])
    if miss: CAST[slot] = {'missing': slot + ': ' + ', '.join(miss) + ' (the catalog search found none unused)'}; continue
    pa = pants[(j * 3 + 1) % len(pants)]; hat = {'id': h2['id'], 'name': h2['name'], 'scale': 1, 'lift': 0} if h2['kind'] != 'hair' else None; hair = {'id': h2['id'], 'name': h2['name']} if h2['kind'] == 'hair' else None
    CAST[slot] = {'kit': 'store6', 'rig': 'r6genuine', 'child': True, 'preset': {'tier': 'hero', 'body': 'v5', 'build': 'adult_m', 'scale': K['scale'], 'skin': SKIN_POOL[K['si']], 'face': K['face'], 'faceStyle': 'v6', 'hair': None},
        'shirt': t2['id'], 'pants': pa[1]['id'], 'hat': hat, 'hair': hair, 'extras': [], 'weapons': [], 'bodyAcc': [], 'hatFit': HATFIT(K['face']), 'head': h2['kind'], 'top': t2['kind'],
        'recipe': {'shirt': f"{t2['kind']}: {t2['name'][:28]} catalog {t2['id']}", 'pants': f"{pa[1]['id']} from #{pa[0]}", 'hat': f"{h2['kind']}: {h2['name'][:28]} {h2['id']}" if hat else None, 'hair': f"{h2['name'][:28]} {h2['id']}" if hair else None, 'skin': SKIN_POOL[K['si']], 'face': K['face'], 'scale': K['scale'], 'colors': {'shirt': t2.get('hex'), 'pants': (pa[2] or {}).get('hex')}}}
CREW4 = {'heads': {s: (e.get('head') if 'preset' in e else None) for s, e in crew.items()}, 'tops': {s: (e.get('top') if 'preset' in e else None) for s, e in crew.items()},
         'found': {'heads': {k: len(v) for k, v in HEADS.items()}, 'tops': {k: len(v) for k, v in TOPS.items()}, 'rejected': len(REJ)}}
CREW4['bare_heads'] = sum(1 for v in CREW4['heads'].values() if v == 'hair'); CREW4['pool_hat_heads'] = sum(1 for e in crew.values() if 'preset' in e and (e.get('hat') or {}).get('id') and any(h_.get('from') and h_['id'] == e['hat']['id'] for k_ in HEADS for h_ in HEADS[k_]))
CREW4['plain_hats'] = sum(1 for v in CREW4['heads'].values() if v == 'plainhat'); CREW4['coats'] = sum(1 for e in crew.values() if 'preset' in e and CREW_COAT.search(str(e['recipe'].get('shirt'))))
CREW4['captain_hats_on_crew'] = sum(1 for e in crew.values() if 'preset' in e and NOT_CREW_HEAD.search(str((e.get('hat') or {}).get('name') or '')))
CREW4['heads_distinct'] = len({json.dumps([(e.get('hat') or {}).get('id'), (e.get('hair') or {}).get('id')]) for e in crew.values() if 'preset' in e})
CREW4['head_kinds'] = len({v for v in CREW4['heads'].values() if v})
CREW4['red_garments'] = {s: [k for k in ('shirt', 'pants') if is_red_crew(e['recipe']['colors'].get(k))] for s, e in crew.items() if 'preset' in e}; CREW4['red_garments'] = {k: v for k, v in CREW4['red_garments'].items() if v}
CREW4['pool_tops'] = sum(1 for e in crew.values() if 'preset' in e and any(t.get('src') == 'pool' and t['id'] == e.get('shirt') for t in TOPS['work'] + TOPS['vest'] + TOPS['striped']))
CREW4['pool_heads'] = sum(1 for e in crew.values() if 'preset' in e and (e.get('hair') or {}).get('id') and any(h_.get('from') and h_['id'] == e['hair']['id'] for h_ in HEADS['hair']))
CREW4['pool_pants'] = len(pants); CREW4['excluded_by_owner'] = [f"{i} {n[:30]}: {w}" for i, n, w in REJ if 'owner' in w or 'tie' in w or 'belt band' in w or 'yellow' in w or 'neon' in w]
CREW4['captain_coat_on_crew'] = [s for s, e in crew.items() if 'preset' in e and e.get('shirt') == CAP.get('coatFrom')]
CAST.update(crew)
num = {r['id']: r['n'] for r in idx}
for e in CAST.values():
    if isinstance(e.get('recipe'), dict):
        for k, v in list(e['recipe'].items()):
            if isinstance(v, str): e['recipe'][k] = re.sub(r'#(\d{5,})', lambda m: '#%s' % num.get(int(m.group(1)), m.group(1)), v)
skins = len({e['preset']['skin'] for k, e in crew.items() if 'preset' in e})
uniq = len({json.dumps([e.get('shirt'), e.get('pants'), (e.get('hat') or {}).get('id'), (e.get('hair') or {}).get('id'), [x['id'] for x in e.get('extras', [])]]) for e in crew.values() if 'preset' in e})
STATS = {'models_ok': len(D), 'pool_models': len(pool_ids), 'hats': len(hatsP), 'hairs': len(hairP), 'extras': len(extraP), 'shirts': len(shirtP), 'pants': len(pantsP), 'weapons': len(weapP),
         'crew_garments': garments, 'crew_accent_garments': acc_g, 'crew_accent_share': round(acc_g / max(1, garments), 3), 'crew_skin_tones': skins, 'skin_pool': SKIN_POOL, 'crew_unique': uniq, 'crew4': CREW4, 'notes': NOTES}
SOURCES = {}
for r in idx:
    if r['id'] in D: SOURCES[str(r['n'])] = {**whole(D[r['id']], {'tier': 'hero', 'body': 'v5', 'build': 'adult_m', 'scale': 1, 'face': 'neutral', 'faceStyle': 'v6', 'hair': None}, r['id']), 'n': r['n'], 'id': r['id'], 'name': r.get('name')}
json.dump({'SISTER_CANDIDATES': SIS_C, '_doc': 'CAST-2 (owner 2026-12-08): the SEA-ROPE cast on GENUINE R6 from imported Creator Store models (ids only, D6; scripts/v2/cast-remix.py on the farm). HERO = cast/hero.json; KNOTMASTER = THE CAPTAIN (cast/captain.json).', 'CAST': CAST, 'SOURCES': SOURCES, 'STATS': STATS}, open(A.out, 'w'), indent=1)
L = ['# SEA-ROPE crew recipes (CAST-4: a crew, not 12 captains)', '', 'Model numbers = review/cast/sources.png (link: https://create.roblox.com/store/asset/<id>). Weapons are worn at rest only (sheathed / belted / holstered).', '',
     f"Pool: {STATS['pool_models']} models, {STATS['shirts']} shirts, {STATS['pants']} pants, {STATS['hats']} hats, {STATS['hairs']} hairs, {STATS['extras']} face pieces, {STATS['weapons']} weapons. Accent garments {acc_g}/{garments} ({STATS['crew_accent_share']:.0%}), {skins} skin tones, {uniq}/12 unique recipes.", '',
     '| crew | top | pants | hat | hair | face piece | weapon (rest) | skin | face |', '|---|---|---|---|---|---|---|---|---|']
for s, e in crew.items():
    r = e.get('recipe') or {}; L.append(f"| {s} | " + ' | '.join(str(r.get(k) or ('MISSING: ' + e['missing'] if k == 'shirt' and e.get('missing') else '-')) for k in ('shirt', 'pants', 'hat', 'hair', 'extra', 'weapon', 'skin', 'face')) + ' |')
L += ['', 'Notes: ' + ('; '.join(NOTES) if NOTES else 'none')]
open(os.path.join(A.review, 'crew-recipes.md'), 'w').write('\n'.join(L) + '\n')
print(json.dumps(STATS)); print('\n'.join(L[6:]))
