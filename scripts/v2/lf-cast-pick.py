#!/usr/bin/env python3
"""scripts/v2/lf-cast-pick.py — THE LAST FLOOR CAST look-dev: 5 roles x 3 looks (a/b/c) from FREE avatar items (farm cache only, D6; ids + names only leave it).
Sources (both fetched on the farm by scripts/v2/roblox-fetch.js):
  catalog  --catalog lastfloorCast      free catalog shirts / pants / hair / hats / neck scarves  -> <cache>/lastfloorCast.json (+ items/<id>.json, tex/<id>.png)
  store    --storeDiscover lastfloorStore --store   free Creator Store character models (store-import.js digests) -> <cache>/store/index.json, store/<id>.json;
           their Shirt / Pants templates (items/<templateId>.json) and HEAD accessories (items/s<model>_<k>.json) join the pools
Every template / accessory is MEASURED (mean colour of the opaque torso-front / leg-front template pixels, accessory texture or part colour), then each role look
is assembled by rules (docs/STYLE_LOCK.md calm palette: tops light / mid, no navy / near-black, no red anywhere (the hero's beanie is the only strong red),
hair calm black / brown / blonde; each look distinct from the hero (cream top, forest-green pants) and from every other role). A slot no free item can fill is
written as `missing` (no stand-in): the strict build then FAILS that look naming the slot.
CAST 2 (owner 2026-12-11): shirts ONLY from the imported store NPC models; Crest + the Gold kid wear OUR tier scarf (entry scarf: 'GOLD', parts/scarf.js) instead of a catalog
scarf; Mom / Dad / the 13-year-old look a carry scarfOption: 'ROOTS' (rendered with and without; Mark decides).
Writes cast/lastfloor.json (roles -> variants a/b/c, ids only), review/last-floor/cast-candidates.json (pools, measures, picks, rule notes) and the LICENSES rows.
  python3 -I scripts/v2/lf-cast-pick.py [--cache assets/roblox] [--out cast/lastfloor.json] [--review review/last-floor] [--licenses assets/LICENSES.md]
"""
import argparse, colorsys, json, math, os, re
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser(); ap.add_argument('--cache', default='assets/roblox'); ap.add_argument('--out', default='cast/lastfloor.json'); ap.add_argument('--review', default='review/last-floor')
ap.add_argument('--licenses', default='assets/LICENSES.md'); ap.add_argument('--run', default='')
A = ap.parse_args(); os.makedirs(A.review, exist_ok=True)
TORSO = (231, 74, 128, 128); LEG = (217, 355, 64, 128)
HERO = {'top': '#EFE6D6', 'pants': '#2E3F35', 'hair': '#3a2c24'}
NOTES = []

# ---- colour ------------------------------------------------------------------------------------------------------------------------------------------------------------
def hex2rgb(h): h = h.lstrip('#'); return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def rgb2hex(c): return '#%02x%02x%02x' % tuple(int(round(max(0, min(255, v)))) for v in c)
def lab(rgb):
    c = [v / 255 for v in rgb]; c = [((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c]
    x = (c[0] * .4124 + c[1] * .3576 + c[2] * .1805) / .95047; y = c[0] * .2126 + c[1] * .7152 + c[2] * .0722; z = (c[0] * .0193 + c[1] * .1192 + c[2] * .9505) / 1.08883
    f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116
    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))
def de2000(h1, h2):
    L1, a1, b1 = lab(hex2rgb(h1) if isinstance(h1, str) else h1); L2, a2, b2 = lab(hex2rgb(h2) if isinstance(h2, str) else h2)
    C1, C2 = math.hypot(a1, b1), math.hypot(a2, b2); Cb = (C1 + C2) / 2; G = .5 * (1 - math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)))
    a1p, a2p = a1 * (1 + G), a2 * (1 + G); C1p, C2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % 360; h2p = math.degrees(math.atan2(b2, a2p)) % 360
    dL, dC = L2 - L1, C2p - C1p; dh = h2p - h1p
    if C1p * C2p == 0: dh = 0
    elif dh > 180: dh -= 360
    elif dh < -180: dh += 360
    dH = 2 * math.sqrt(C1p * C2p) * math.sin(math.radians(dh / 2)); Lb = (L1 + L2) / 2; Cbp = (C1p + C2p) / 2
    hb = (h1p + h2p) / 2 if abs(h1p - h2p) <= 180 else (h1p + h2p + 360) / 2
    if C1p * C2p == 0: hb = h1p + h2p
    Tt = 1 - .17 * math.cos(math.radians(hb - 30)) + .24 * math.cos(math.radians(2 * hb)) + .32 * math.cos(math.radians(3 * hb + 6)) - .2 * math.cos(math.radians(4 * hb - 63))
    dth = 30 * math.exp(-((hb - 275) / 25) ** 2); Rc = 2 * math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7)); Sl = 1 + .015 * (Lb - 50) ** 2 / math.sqrt(20 + (Lb - 50) ** 2)
    Sc = 1 + .045 * Cbp; Sh = 1 + .015 * Cbp * Tt; Rt = -math.sin(math.radians(2 * dth)) * Rc
    return math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh))
def hsl(hx): r, g, b = [v / 255 for v in hex2rgb(hx)]; h, l, s = colorsys.rgb_to_hls(r, g, b); return h * 360, s, l
def is_red(hx): h, s, l = hsl(hx); return (h <= 20 or h >= 340) and s > .45 and .2 < l < .85
def is_blue(hx): h, s, l = hsl(hx); return 190 <= h <= 255 and s > .18

def tex_file(tid=None, file=None):
    for f in ([os.path.join(A.cache, file)] if file else []) + ([os.path.join(A.cache, 'tex', f'{tid}.{e}') for e in ('png', 'jpg')] if tid else []):
        if os.path.exists(f): return f
    return None
def measure(f, box):
    if not f: return None
    try: im = Image.open(f).convert('RGBA')
    except Exception: return None
    if im.size != (585, 559): im = im.resize((585, 559))
    x, y, w, h = box; a = np.asarray(im.crop((x, y, x + w, y + h)), dtype=np.float32); op = a[..., 3] > 200
    if op.mean() < .2: return {'opaque': round(float(op.mean()), 3)}
    rgb = a[..., :3][op]; mean = rgb.mean(0); q = (rgb // 24).astype(int); key = q[:, 0] * 4096 + q[:, 1] * 64 + q[:, 2]
    _, n = np.unique(key, return_counts=True); colours = int((n / n.sum() > .04).sum())
    # busy print / text: the share of strong edges (a plain garment is mostly smooth)
    g = rgb.mean(1); edge = 0.0
    try: L = np.asarray(im.convert('L').crop((x, y, x + w, y + h)), dtype=np.float32); edge = float(((np.abs(np.diff(L, axis=0)) > 40).mean() + (np.abs(np.diff(L, axis=1)) > 40).mean()) / 2)
    except Exception: pass
    hx = rgb2hex(mean); h, s, l = hsl(hx)
    return {'opaque': round(float(op.mean()), 3), 'hex': hx, 'h': round(h), 's': round(s, 3), 'l': round(l, 3), 'colours': colours, 'edge': round(edge, 4), 'redShare': round(float(np.mean([is_red(rgb2hex(p)) for p in rgb[::max(1, len(rgb) // 400)]])), 3)}
def acc_colour(d):
    t = d.get('tex'); f = tex_file(t.get('id') if isinstance(t, dict) else t, t.get('file') if isinstance(t, dict) else None) if t else None
    if f:
        try: a = np.asarray(Image.open(f).convert('RGBA'), dtype=np.float32); op = a[..., 3] > 128; rgb = a[..., :3][op] if op.any() else a[..., :3].reshape(-1, 3); m = rgb.mean(0)
        except Exception: m = None
        if m is not None:
            c = d.get('color') or [1, 1, 1]; return rgb2hex([m[i] * (c[i] if isinstance(c, list) and len(c) == 3 else 1) for i in range(3)])
    c = d.get('color')
    if isinstance(c, list) and len(c) == 3: return rgb2hex([v * 255 for v in c])
    return d.get('colorHex')
def load(p):
    try: return json.load(open(p))
    except Exception: return None

# ---- pools ---------------------------------------------------------------------------------------------------------------------------------------------------------------
INJURY = re.compile(r'blood|bloody|injur|wound|gore|zombie|corpse|dead|\bscar\b|gash|bandage|stab|weapon|gun|knife|sword', re.I)
BRAND = re.compile(r'roblox|logo|nike|adidas|gucci|supreme|puma|jordan|vans|chanel|louis|prada|versace|balenciaga|brand|\bbacon\b', re.I)
IP = re.compile(r'naruto|pokemon|sonic|mario|disney|frozen|elsa|marvel|batman|spider|anime|goku|harry potter|minecraft|fortnite|among us|squid', re.I)
pool = {'shirt': [], 'pants': [], 'hair': [], 'hat': [], 'neck': []}; rejected = []
def add(kind, r):
    nm = r.get('name') or ''
    for rx, why in ((INJURY, 'injury / weapon word'), (BRAND, 'brand / logo word'), (IP, 'film / TV / game IP word')):
        if rx.search(nm): rejected.append({**{k: r.get(k) for k in ('id', 'name', 'source')}, 'why': why}); return
    pool[kind].append(r)

C = load(os.path.join(A.cache, 'lastfloorCast.json')) or {'items': []}
for r in C['items']:
    if not r.get('ok'): continue
    base = {'id': r['id'], 'name': r.get('name'), 'creator': r.get('creator'), 'creatorType': r.get('creatorType'), 'source': 'catalog', 'price': r.get('price'), 'kw': r.get('kw'), 'url': f"https://www.roblox.com/catalog/{r['id']}"}
    if r['kind'] in ('shirt', 'pants'):
        m = measure(tex_file(r.get('tex'), r.get('texFile')), TORSO if r['kind'] == 'shirt' else LEG)
        if m and m.get('hex'): add(r['kind'], {**base, 'm': m})
        else: rejected.append({**base, 'why': 'template not measurable (opaque %s)' % ((m or {}).get('opaque'))})
    elif r['kind'] == 'accessory':
        d = load(os.path.join(A.cache, 'items', f"{r['id']}.json")) or {}; col = acc_colour(d)
        kind = {'hair-accessory': 'hair', 'hat': 'hat', 'neck-accessory': 'neck'}.get(r.get('cat'))
        if kind: add(kind, {**base, 'colour': col, 'attachment': r.get('attachment'), 'tris': r.get('tris')})
S = load(os.path.join(A.cache, 'store', 'index.json')) or {'models': []}
SD = load(os.path.join(A.cache, 'lastfloorStore.json')) or {'models': []}; SMETA = {m['id']: m for m in SD.get('models', [])}
HAIRW = re.compile(r'hair|ponytail|braid|bun|pigtail|curl|fringe|bob\b|locks|mane|afro', re.I); HATW = re.compile(r'hat|cap\b|beanie|beret|fedora|helmet|bandan|hood|crown|boater', re.I)
for row in S.get('models', []):
    if not row.get('ok'): continue
    d = load(os.path.join(A.cache, 'store', f"{row['id']}.json")) or {}; meta = SMETA.get(row['id'], {})
    src = {'source': 'store model %s' % row['id'], 'model': row['id'], 'modelName': row.get('name'), 'creator': meta.get('creator') or row.get('creator'), 'creatorType': meta.get('creatorType'), 'price': meta.get('price', 0), 'url': f"https://create.roblox.com/store/asset/{row['id']}"}
    for kind in ('shirt', 'pants'):
        c = (d.get('clothing') or {}).get(kind)
        if not (c and c.get('ok')): continue
        t = c.get('tex') or {}; m = measure(tex_file(t.get('id'), t.get('file')), TORSO if kind == 'shirt' else LEG)
        if m and m.get('hex'): add(kind, {'id': c['id'], 'name': c.get('name') or kind, **src, 'm': m})
    for a in d.get('accessories') or []:
        if not a.get('ok') or a.get('part') != 'head': continue
        it = load(os.path.join(A.cache, 'items', f"{a['key']}.json")) or {}; nm = a.get('name') or ''
        kind = 'hair' if (a.get('attachment') == 'HairAttachment' or HAIRW.search(nm)) and not HATW.search(nm) else 'hat' if HATW.search(nm) or a.get('attachment') == 'HatAttachment' else None
        if kind: add(kind, {'id': a['key'], 'name': nm, **src, 'colour': acc_colour(it) or a.get('colorHex'), 'attachment': a.get('attachment'), 'tris': a.get('tris')})
# dedupe by id
for k in pool: pool[k] = list({str(r['id']): r for r in pool[k]}.values())
# CAST 2 (owner 2026-12-11): shirts come ONLY from the imported Creator Store NPC models (run 48712931739: 0 free classic catalog shirts exist)
_cat_shirts = [r for r in pool['shirt'] if r.get('source') == 'catalog']; pool['shirt'] = [r for r in pool['shirt'] if str(r.get('source', '')).startswith('store model')]
for r in _cat_shirts: rejected.append({**{k: r.get(k) for k in ('id', 'name', 'source')}, 'why': 'CAST 2: shirts only from the imported NPC models'})

# ---- rules -----------------------------------------------------------------------------------------------------------------------------------------------------------------
def top_ok(m, allow_blue=True):
    if not m or not m.get('hex'): return False
    return m['l'] >= .42 and not is_red(m['hex']) and m.get('redShare', 0) <= .03 and (allow_blue or not is_blue(m['hex'])) and m['opaque'] >= .55
def pants_ok(m): return m and m.get('hex') and not is_red(m['hex']) and m.get('redShare', 0) <= .03 and m['l'] >= .16
def hair_tone(hx):
    if not hx: return 'unknown'
    h, s, l = hsl(hx)
    if l < .2: return 'black'
    if (h <= 25 or h >= 340) and s > .35 and l < .7: return 'red'
    if s < .1 and .35 < l: return 'grey'
    if 25 <= h <= 60 and l >= .45: return 'blonde'
    if h > 60 and s > .25 and l > .25: return 'odd'   # green / blue / purple dyed hair
    return 'brown'
CALM_HAIR = ('black', 'brown', 'blonde')
NAME = lambda r: (r.get('name') or '').lower()
used = {}; chosen = {}   # used: item id -> the role that wears it; chosen: role -> variant -> picks
CUR = {'role': None, 'relax': False}
def taken(r): o = used.get(str(r['id'])); return o is not None and (o != CUR['role'] or not CUR['relax'])   # never across roles; within a role only on the relaxed pass
def take(r):
    if r: used[str(r['id'])] = CUR['role']
    return r
def best2(lst, cost, notes, what):   # strict pass (an item nobody wears yet), then the relaxed pass (an item this role already wears in another look: reported)
    r = best(lst, cost)
    if r: return r
    CUR['relax'] = True; r = best(lst, cost); CUR['relax'] = False
    if r: notes.append(what + ' repeats from another look of this role (no other free item passes)')
    return r
def others_tops(role):
    return [p['shirt']['m']['hex'] for ro, vs in chosen.items() if ro != role for p in vs.values() if p.get('shirt')]
def best(lst, cost):
    c = [(cost(r), r) for r in lst if not taken(r)]; c = [x for x in c if x[0] is not None]
    return min(c, key=lambda x: x[0])[1] if c else None

ROLES = {
 'CREST': {'rows': [23, 25, 26, 44, 45], 'about': 'the top-floor kid, 13, proud and rich: gold scarf, sharp neat look, unique hair / hat silhouette, no strong red',
   'preset': {'build': 'adult_m', 'scale': 1.0, 'face': 'smug'}, 'skins': ['#F0CDB4', '#EBC4A8', '#D9A98B'],
   'tops': ['#8FA6C9', '#9C8AB8', '#6FA3A0'], 'pants': ['#D8D2C4', '#9A9388', '#C9BFA9'], 'shirtW': r'vest|blazer|suit|polo|button|collar|formal|prince|rich|neat|uniform|sweater',
   'hair': (r'slick|swept|quiff|pompadour|spik|side.?part|comb|fringe|flow|wave', ('blonde', 'brown', 'black')), 'scarf': 'GOLD', 'hat': r'top hat|fedora|boater|beret|newsboy'},
 'MOM': {'rows': [13], 'about': "warm, practical, root-town clothes (muted), recognisably the hero's mom (matching hair tone)",
   'preset': {'build': 'adult_m', 'scale': 1.12, 'face': 'happy'}, 'skins': ['#E3B9A2', '#E3B9A2', '#E3B9A2'],
   'tops': ['#B79C82', '#9DAA8A', '#C4A88E'], 'pants': ['#6E6258', '#5F6E7A', '#7A6A55'], 'shirtW': r'cardigan|sweater|blouse|apron|dress|knit|mom|jumper',
   'hair': (r'long|bun|ponytail|pony|braid|updo|bob|wavy|curl', ('brown', 'black')), 'hairNear': HERO['hair'], 'muted': .32},
 'DAD': {'rows': [28], 'about': 'the turnip seller: apron or work clothes, a cap or bald, friendly',
   'preset': {'build': 'adult_m', 'scale': 1.12, 'face': 'happy'}, 'skins': ['#D9A98B', '#C99A7C', '#E3B9A2'],
   'tops': ['#8C7A62', '#7E8C93', '#A39377'], 'pants': ['#5A5048', '#4F5A60', '#6B5D4A'], 'shirtW': r'apron|overall|flannel|work|farmer|plaid|vest|denim|shop',
   'hair': (r'short|buzz|crew|messy|cut|hair', ('brown', 'black')), 'cap': r'cap\b|flat cap|newsboy|straw|farmer|trucker|baseball', 'bald': 'c', 'muted': .32},
 'GOLDKID': {'rows': [19, 43], 'about': 'a Gold-tier girl: a gold-tier scarf, distinct from Crest',
   'preset': {'build': 'adult_m', 'scale': .96, 'face': 'neutral'}, 'skins': ['#C99A7C', '#8D5F45', '#B07D5B'],
   'tops': ['#F0E2A8', '#C9DDE8', '#E8D3E6'], 'pants': ['#E8E0D0', '#D9CBB5', '#C8C2D6'], 'shirtW': r'dress|blouse|pastel|cute|sweater|girl',
   'hair': (r'pigtail|braid|bun|pony|long|curl|wavy|bob', ('blonde', 'brown', 'black')), 'scarf': 'GOLD'},
 'NEW13': {'rows': [49], 'about': 'a root-town girl, 13: simple clothes, a hopeful look',
   'preset': {'build': 'adult_m', 'scale': .98, 'face': 'happy'}, 'skins': ['#8D5F45', '#6F4A36', '#A56F4E'],
   'tops': ['#A7B59A', '#C2AA8A', '#9FB4C4'], 'pants': ['#4F5D73', '#6B5A48', '#5E6658'], 'shirtW': r'tshirt|t-shirt|tee|plain|simple|basic|shirt|top',
   'hair': (r'pony|braid|short|bob|bun|pigtail|long|curl', ('brown', 'black', 'blonde')), 'simple': True, 'muted': .38},
}
ORDER = ['CREST', 'GOLDKID', 'DAD', 'MOM', 'NEW13']   # the most constrained first
scarves_used = {}
for role in ORDER:
    R = ROLES[role]; chosen[role] = {}; CUR['role'] = role
    for vi, v in enumerate('abc'):
        p = {}; notes = []
        tgt, ptgt = R['tops'][vi], R['pants'][vi]
        def shirt_cost(r, strict=True):
            m = r['m']
            if not top_ok(m, allow_blue=(role != 'CREST' or vi == 0)): return None
            if de2000(m['hex'], HERO['top']) < 15: return None                      # distinct from the hero's cream top
            near = min([de2000(m['hex'], o) for o in others_tops(role)] or [99])
            if strict and near < 10: return None                                       # no two roles alike
            if R.get('muted') and m['s'] > R['muted']: return None                    # root-town / work clothes: muted
            hh, ss, ll = hsl(m['hex']); reddish = (hh <= 22 or hh >= 335) and ss > .2                    # near the hero's red: avoided (Crest: never)
            if reddish and role == 'CREST': return None
            c = (15 if reddish else 0) + de2000(m['hex'], tgt) + (0 if re.search(R['shirtW'], NAME(r)) else 6) + max(0, m['colours'] - (4 if R.get('simple') else 7)) * 3 + m.get('edge', 0) * 120
            return c - min(near, 30) * .2
        p['shirt'] = take(best(pool['shirt'], shirt_cost) or best(pool['shirt'], lambda r: shirt_cost(r, False)))
        if p['shirt'] and min([de2000(p['shirt']['m']['hex'], o) for o in others_tops(role)] or [99]) < 10: notes.append('top close to another role (top dE < 10)')
        if not p['shirt']: notes.append('no free classic shirt passes the palette rules')
        def pants_cost(r):
            m = r['m']
            if not pants_ok(m) or de2000(m['hex'], HERO['pants']) < 10: return None
            return de2000(m['hex'], ptgt) + max(0, m['colours'] - 6) * 3 + m.get('edge', 0) * 80
        p['pants'] = take(best2(pool['pants'], pants_cost, notes, 'pants'))
        if not p['pants']: notes.append('no free classic pants pass the palette rules')
        # hair (calm tones; the role's shapes first; Mom near the hero's hair tone; never another role's hair)
        if not (role == 'DAD' and v == R.get('bald')):
            rx, tones = R['hair']
            def hair_cost(r):
                t = hair_tone(r.get('colour'))
                if t not in tones: return None
                c = (0 if re.search(rx, NAME(r)) else 8) + (de2000(r['colour'], R['hairNear']) * .5 if R.get('hairNear') and r.get('colour') else 0) + (r.get('tris') or 0) / 2000
                if role == 'CREST': c += {'blonde': 0, 'brown': 3, 'black': 4}.get(t, 9) + vi * 0   # golden-boy blond first
                return c
            p['hair'] = take(best2(pool['hair'], hair_cost, notes, 'hair'))
            if not p['hair']: notes.append('no free calm-tone hair')
        # CAST 2 (owner option d): Crest and the Gold kid wear OUR tier scarf (parts/scarf.js), GOLD; catalog scarves are no longer used (unreadable meshes)
        if R.get('scarf'): p['scarfTier'] = R['scarf']
        if role == 'CREST' and v == 'c':
            p['hat'] = take(best(pool['hat'], lambda r: (0 if re.search(R['hat'], NAME(r)) else None) if not is_red(r.get('colour') or '#808080') else None))
            if not p['hat']: notes.append('no free top hat / fedora / boater / beret: look c keeps a hair silhouette')
        if role == 'DAD' and v in ('a', 'b'):
            p['hat'] = take(best(pool['hat'], lambda r: ((0 if re.search(R['cap'], NAME(r)) else None) if not is_red(r.get('colour') or '#808080') and hair_tone(r.get('colour')) != 'odd' else None)))
            if not p['hat']: notes.append('no free work cap / flat cap / straw hat')
        p['notes'] = notes; chosen[role][v] = p

# ---- cast/lastfloor.json -------------------------------------------------------------------------------------------------------------------------------------------------
ITEMS = {}
def ref(r, kind):
    if not r: return None
    ITEMS[str(r['id'])] = {k: r.get(k) for k in ('name', 'creator', 'creatorType', 'source', 'price', 'url', 'kw', 'modelName')} | {'kind': kind, 'colour': (r.get('m') or {}).get('hex') or r.get('colour')}
    return r['id']
CAST = {}
for role, R in ROLES.items():
    vs = {}
    for vi, v in enumerate('abc'):
        p = chosen[role][v]; face = R['preset']['face']
        e = {'preset': {'tier': 'hero', 'body': 'v5', 'hair': None, 'faceStyle': 'v6', 'build': R['preset']['build'], 'scale': R['preset']['scale'], 'skin': R['skins'][vi], 'face': face},
             'shirt': ref(p.get('shirt'), 'shirt'), 'pants': ref(p.get('pants'), 'pants'),
             'hair': {'id': ref(p['hair'], 'hair'), 'name': p['hair'].get('name')} if p.get('hair') else None,
             'hat': {'id': ref(p['hat'], 'hat'), 'name': p['hat'].get('name')} if p.get('hat') else None,
             'extras': [],
             **({'scarf': p['scarfTier']} if p.get('scarfTier') else {}),
             **({'scarfOption': 'ROOTS'} if role in ('MOM', 'DAD', 'NEW13') and v == 'a' else {}),   # CAST 2: shown with AND without a ROOTS scarf (Mark decides)
             'hatFit': {'solve': True, 'faces': [face]}}
        need = ['shirt', 'pants'] + ([] if (role == 'DAD' and v == 'c') else ['hair'])
        miss = [k for k in need if not p.get(k)]
        if miss: e['missing'] = 'no free item passes the rules for: ' + ', '.join(miss)
        if role == 'DAD' and v == 'c': e['bald'] = True
        e['measured'] = {'top': (p.get('shirt') or {}).get('m', {}).get('hex'), 'pants': (p.get('pants') or {}).get('m', {}).get('hex'), 'hair': (p.get('hair') or {}).get('colour'),
                         'scarf': p.get('scarfTier'), 'topVsHeroDE': round(de2000(p['shirt']['m']['hex'], HERO['top']), 1) if p.get('shirt') else None}
        e['notes'] = p['notes']; vs[v] = e
    CAST[role] = {'about': R['about'], 'rows': R['rows'], 'variants': vs}
# distinctness across roles (every pair of looks of two different roles): top ΔE2000 + the same hair item
pairs = []
for r1 in CAST:
    for r2 in CAST:
        if r1 >= r2: continue
        for v1, e1 in CAST[r1]['variants'].items():
            for v2, e2 in CAST[r2]['variants'].items():
                t1, t2 = e1['measured']['top'], e2['measured']['top']
                if t1 and t2: pairs.append({'a': r1 + v1, 'b': r2 + v2, 'topDE': round(de2000(t1, t2), 1), 'sameHair': bool(e1.get('hair') and e2.get('hair') and e1['hair']['id'] == e2['hair']['id'])})
mn = min(pairs, key=lambda x: x['topDE']) if pairs else None
distinct = {'minTopDE': mn, 'need': 'top ΔE2000 >= 10 between any two looks of different roles, no shared hair item', 'sameHair': [p for p in pairs if p['sameHair']],
            'pass': bool(pairs) and mn['topDE'] >= 10 and not any(p['sameHair'] for p in pairs)}
OUT = {'_doc': 'THE LAST FLOOR cast look-dev (CAST session, owner picks one look per role): 5 roles x 3 looks from FREE avatar items (catalog + Creator Store models), built by '
       'engine/cast5.js buildCastActor STRICT (a missing asset = AssetMissing naming its id). Written by scripts/v2/lf-cast-pick.py on the farm; ids + names only (D6). '
       'Hero = cast/hero-beanie.json (unchanged).', 'run': A.run, 'hero': 'cast/hero-beanie.json', 'roles': CAST, 'items': ITEMS, 'distinct': distinct}
json.dump(OUT, open(A.out, 'w'), indent=1)
json.dump({'pools': {k: [{x: r.get(x) for x in ('id', 'name', 'creator', 'source', 'price', 'm', 'colour', 'kw')} for r in v] for k, v in pool.items()}, 'counts': {k: len(v) for k, v in pool.items()},
           'rejected': rejected, 'distinct': distinct}, open(os.path.join(A.review, 'cast-candidates.json'), 'w'), indent=1)
print('pools', {k: len(v) for k, v in pool.items()}, 'rejected', len(rejected))
for role, c in CAST.items():
    for v, e in c['variants'].items(): print(role, v, 'MISSING ' + e['missing'] if e.get('missing') else 'ok', json.dumps(e['measured']), '; '.join(e['notes']))
print('distinct', json.dumps(distinct)[:400])

# ---- LICENSES rows (ids, names, creators; replaces this section on every run) ---------------------------------------------------------------------------------------------
if os.path.exists(A.licenses):
    L = open(A.licenses).read(); H = '## THE LAST FLOOR cast look-dev (free Roblox avatar items, CAST session)'
    rows = [H, 'Free catalog avatar items and free Creator Store character models (their classic clothing templates and head accessories), fetched by the farm key route into the',
            'cache only (D6, never committed), used under the Roblox Terms of Use, unmodified. Ids, names and creators as the store lists them; only the looks on review/last-floor/cast-sheet-2.png.', '',
            '| id | name | kind | creator | source | price |', '|---|---|---|---|---|---|']
    for i, it in sorted(ITEMS.items(), key=lambda x: x[0]): rows.append('| %s | %s | %s | %s | %s | %s |' % (i, (it.get('name') or '').replace('|', '/'), it['kind'], it.get('creator') or 'n/a', it.get('source'), 'free' if not it.get('price') else it.get('price')))
    sec = '\n'.join(rows) + '\n'
    L = re.sub(re.escape(H) + r'.*?(?=\n## |\Z)', sec.rstrip('\n'), L, flags=re.S) if H in L else L.rstrip('\n') + '\n\n' + sec
    open(A.licenses, 'w').write(L)
