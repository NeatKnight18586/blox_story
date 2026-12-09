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
if SIS_C: CAST['SISTER'] = {**SIS_C[0]['entry'], 'candidate': 1}
else: CAST['SISTER'] = {'missing': f"sister catalog search found shirts {len(sh_)} / pants {len(pa_)} / hair {len(hr_)} usable (need >= 1 of each): the everyday-clothes search returned too little (asset_loaded fails it, no pirate stand-in)"}
if len(SIS_C) < 6: NOTES.append(f'sister: only {len(SIS_C)} of 6 candidate outfits found')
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
    if k.get('hat'): k['hat']['roll'] = CAP['captain'].get('hatRoll', 9)   # worn at an angle, kept through the hat-fit solve
    own = [w for w in k['weapons'] if w['kind'] == 'sword']
    if not own:
        if swords: mid, w = swords[0]; k['weapons'] = [x for x in k['weapons'] if x['kind'] != 'sword'] + [{'key': w['key'], 'kind': 'sword', 'name': w['name'], 'rest': w.get('rest'), 'from': mid}]
        else: k['weapons'].append({'key': 'MISSING:sword', 'kind': 'sword', 'name': 'no sword in the imported pool'}); NOTES.append('captain: no sword imported in the pool (asset_loaded fails it)')
    CAST['KNOTMASTER'] = k
else: CAST['KNOTMASTER'] = {'missing': f'store model {KNOT} not imported'}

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
            if rs_ > .12 or (m and is_red(m.get('hex'))): NOTES.append(f"crew: red {kk} {c['id']} ({c.get('name')}, {m['hex']}) kept off the crew (the hero's red beanie is the only strong red; red share {rs_:.0%})"); continue
            P.append((mid, c, m))
    for w in weapons(d):
        if w['weapon'] not in ('sword', 'pistol', 'dagger'): continue
        ok_, why_ = weapon_ok(w)
        if ok_: weapP.append((mid, w))
        else: NOTES.append(f"crew: weapon {w['key']} ({w['name']}) kept off: {why_}")
    bodyP += [(mid, a) for a in body_acc(d) if not COAT.search(a['name'])]
def pick(P, i, salt): return P[H(salt, i) % len(P)] if P else None
crew, used, acc_g, garments = {}, set(), 0, 0
FACEPIECE_OK = ('CREW05', 'CREW12'); FACEFIX = ('CREW03', 'CREW04', 'CREW06', 'CREW08', 'CREW09', 'CREW10')
shirts = sorted(shirtP, key=lambda x: (x[2] or {}).get('accent', False)); pants = sorted(pantsP, key=lambda x: (x[2] or {}).get('accent', False))
for i in range(12):
    slot = f'CREW{i + 1:02d}'
    if not shirts and not pants: crew[slot] = {'missing': 'no shirts / pants in the imported pool'}; continue
    for t in range(400):
        sh = pick(shirts, i * 7 + t, 'shirt'); pa = pick(pants, i * 5 + t * 3, 'pants'); ht = pick(hatsP + [None] * max(1, len(hatsP) // 2), i + t * 11, 'hat'); hr = pick(hairP + [None] * (2 * len(hairP) + 2), i + t * 13, 'hair')
        ex = pick(extraP + [None] * (2 * len(extraP) + 2), i + t * 17, 'extra'); wp = pick(weapP + [None] * len(weapP), i + t * 19, 'weap'); skin = SKIN_POOL[(i * 5 + t) % len(SKIN_POOL)] if SKIN_POOL else None
        if slot not in FACEPIECE_OK: ex = None                      # CAST-3: brows + eyes must show: face pieces (eyepatch / beard) only on two crew
        if slot in FACEFIX and ht is None: ht = pick(hatsP, i + t * 11, 'hat2')   # CREW03/04/06/08/09/10 (owner): a different hat so the brows and eyes read
        acc = sum(1 for g in (sh, pa) if g and (g[2] or {}).get('accent'))
        key = (sh and sh[1]['id'], pa and pa[1]['id'], ht and ht[1]['key'], ex and ex[1]['key'])
        if key in used or (acc and (acc_g + acc) / (garments + 2) > .15): continue
        break
    used.add(key); acc_g += acc; garments += 2
    face = FACES[H('face', i) % len(FACES)][0] if i % 3 else 'neutral'
    e = {'kit': 'store6', 'rig': 'r6genuine', 'preset': {'tier': 'hero', 'body': 'v5', 'build': 'adult_m', 'scale': round(.95 + (H('sc', i) % 9) / 100, 2), 'skin': skin, 'face': face, 'faceStyle': 'v6', 'hair': None},
         'shirt': sh[1]['id'] if sh else None, 'pants': pa[1]['id'] if pa else None, 'hat': head_entry(ht[1], scale=1, lift=0) if ht else None, 'hair': head_entry(hr[1]) if hr else None,
         'extras': [{'id': ex[1]['key'], 'name': ex[1]['name']}] if ex else [], 'weapons': [{'key': wp[1]['key'], 'kind': wp[1]['weapon'], 'name': wp[1]['name'], 'rest': wp[1].get('rest')}] if wp else [],
         'bodyAcc': [], 'hatFit': HATFIT(face),
         'recipe': {'shirt': f"{sh[1]['id']} from #{sh[0]}" if sh else None, 'pants': f"{pa[1]['id']} from #{pa[0]}" if pa else None, 'hat': f"{ht[1]['name']} from #{ht[0]}" if ht else None, 'hair': f"{hr[1]['name']} from #{hr[0]}" if hr else None,
                    'extra': f"{ex[1]['name']} from #{ex[0]}" if ex else None, 'weapon': f"{wp[1]['weapon']} {wp[1]['name']} from #{wp[0]} (at rest)" if wp else None, 'skin': skin, 'face': face,
                    'colors': {'shirt': (sh[2] or {}).get('hex') if sh else None, 'pants': (pa[2] or {}).get('hex') if pa else None}}}
    crew[slot] = e
CAST.update(crew)
num = {r['id']: r['n'] for r in idx}
for e in CAST.values():
    if isinstance(e.get('recipe'), dict):
        for k, v in list(e['recipe'].items()):
            if isinstance(v, str): e['recipe'][k] = re.sub(r'#(\d{5,})', lambda m: '#%s' % num.get(int(m.group(1)), m.group(1)), v)
skins = len({e['preset']['skin'] for k, e in crew.items() if 'preset' in e})
uniq = len({json.dumps([e.get('shirt'), e.get('pants'), (e.get('hat') or {}).get('id'), [x['id'] for x in e.get('extras', [])]]) for e in crew.values() if 'preset' in e})
STATS = {'models_ok': len(D), 'pool_models': len(pool_ids), 'hats': len(hatsP), 'hairs': len(hairP), 'extras': len(extraP), 'shirts': len(shirtP), 'pants': len(pantsP), 'weapons': len(weapP),
         'crew_garments': garments, 'crew_accent_garments': acc_g, 'crew_accent_share': round(acc_g / max(1, garments), 3), 'crew_skin_tones': skins, 'skin_pool': SKIN_POOL, 'crew_unique': uniq, 'notes': NOTES}
SOURCES = {}
for r in idx:
    if r['id'] in D: SOURCES[str(r['n'])] = {**whole(D[r['id']], {'tier': 'hero', 'body': 'v5', 'build': 'adult_m', 'scale': 1, 'face': 'neutral', 'faceStyle': 'v6', 'hair': None}, r['id']), 'n': r['n'], 'id': r['id'], 'name': r.get('name')}
json.dump({'SISTER_CANDIDATES': SIS_C, '_doc': 'CAST-2 (owner 2026-12-08): the SEA-ROPE cast on GENUINE R6 from imported Creator Store models (ids only, D6; scripts/v2/cast-remix.py on the farm). HERO = cast/hero.json; KNOTMASTER = THE CAPTAIN (cast/captain.json).', 'CAST': CAST, 'SOURCES': SOURCES, 'STATS': STATS}, open(A.out, 'w'), indent=1)
L = ['# SEA-ROPE crew recipes (CAST-2)', '', 'Model numbers = review/cast/sources.png (link: https://create.roblox.com/store/asset/<id>). Weapons are worn at rest only (sheathed / belted / holstered).', '',
     f"Pool: {STATS['pool_models']} models, {STATS['shirts']} shirts, {STATS['pants']} pants, {STATS['hats']} hats, {STATS['hairs']} hairs, {STATS['extras']} face pieces, {STATS['weapons']} weapons. Accent garments {acc_g}/{garments} ({STATS['crew_accent_share']:.0%}), {skins} skin tones, {uniq}/12 unique recipes.", '',
     '| crew | shirt | pants | hat | hair | face piece | weapon (rest) | skin | face |', '|---|---|---|---|---|---|---|---|---|']
for s, e in crew.items():
    r = e.get('recipe') or {}; L.append(f"| {s} | " + ' | '.join(str(r.get(k) or ('MISSING: ' + e['missing'] if k == 'shirt' and e.get('missing') else '-')) for k in ('shirt', 'pants', 'hat', 'hair', 'extra', 'weapon', 'skin', 'face')) + ' |')
L += ['', 'Notes: ' + ('; '.join(NOTES) if NOTES else 'none')]
open(os.path.join(A.review, 'crew-recipes.md'), 'w').write('\n'.join(L) + '\n')
print(json.dumps(STATS)); print('\n'.join(L[6:]))
