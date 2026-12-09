#!/usr/bin/env python3
"""scripts/v2/cast-join.py — SEA-ROPE CAST join (D16/D17): the shards' PNGs + shard.json -> review/cast/*
  sources.png                 CAST-2: each imported Creator Store model AS-IS (front + 3/4) with its number + store link; the owner's exclusions listed
  searope-lineup.png          hero, sister, THE CAPTAIN (front + 3/4), captain face / lean, phone-390, 12 crew front + 3/4 on the REAL hero deck (<= 1600 x 1600)
  searope-faces.png the 15 face close-ups; searope-phone390.png hero + sister + captain together (390 x 693)
  hero-closeup.png            hero head front / 3/4 / 3/4 (no hair / brow clipping check); gates.json (every gate, failures are listed, never hidden)
usage: cast-join.py --dir renders/cj --out review/cast"""
import re, argparse, json, os, glob, sys
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--out', required=True); ap.add_argument('--cast', default='cast/searope.json'); ap.add_argument('--prep', default='renders/castprep'); A = ap.parse_args()
os.makedirs(A.out, exist_ok=True)
try: F = ImageFont.load_default(size=15); FS = ImageFont.load_default(size=12)
except TypeError: F = FS = ImageFont.load_default()
SLOTS = ['HERO', 'SISTER', 'CREW01', 'CREW02', 'KNOTMASTER'] + [f'CREW{i:02d}' for i in range(3, 13)]
CREW = [f'CREW{i:02d}' for i in range(1, 13)]; PR = ['HERO', 'SISTER', 'KNOTMASTER']
shard = {}
for f in glob.glob(os.path.join(A.dir, '*.json')):
    try: d = json.load(open(f))
    except Exception: continue
    for k, v in d.items():
        if k == '_audit': shard.setdefault('_audit', {}).update(v)
        elif k == '_fixtureErrors': shard.setdefault('_fixtureErrors', []).extend(v)
        else: shard[k] = v
# CAST-5: the phone-390 trio = the best SHOT-KIT candidate (L_GROUP_phone_s<yaw>_<el>) under the GROUP RULE; none passing -> the best one is kept and REPORTED failing
import shutil
cand = {k: v for k, v in shard.items() if k.startswith('L_GROUP_phone_s')}
if cand:
    def rank(kv):
        sh = kv[1].get('shot') or {}; return (0 if sh.get('pass') else 1, len(sh.get('fails') or [9]), -((sh.get('m') or {}).get('sil') or 0))
    bk, bv = sorted(cand.items(), key=rank)[0]; sh = bv.get('shot') or {}; m = dict(sh.get('m') or {})
    if os.path.exists(os.path.join(A.dir, bk + '.png')): shutil.copy(os.path.join(A.dir, bk + '.png'), os.path.join(A.dir, 'L_GROUP_phone.png'))
    shard['L_GROUP_phone'] = {**bv, 'vis': {'pass': bool(sh.get('pass')), 'fails': sh.get('fails'), 'chosen': {**m, 'sil': m.get('sil') or 0, 'unocc': m.get('unocc') or 0, 'clear': m.get('clear') or 0, 'pick': bk, 'cam': sh.get('cam')}, 'candidates': {k: {'pass': (v.get('shot') or {}).get('pass'), 'fails': (v.get('shot') or {}).get('fails')} for k, v in cand.items()}}}
cast = json.load(open(A.cast)) if os.path.exists(A.cast) else {'CAST': {}, 'ITEMS': {}, 'STATS': {}}
def img(name):
    p = os.path.join(A.dir, name + '.png'); return Image.open(p).convert('RGB') if os.path.exists(p) else None
def tile(im, w, h, crop=None):
    t = Image.new('RGB', (w, h), (40, 40, 44))
    if im is None: ImageDraw.Draw(t).text((8, h // 2), 'MISSING', fill=(255, 90, 90), font=F); return t
    if crop: im = im.crop(crop)
    im = im.copy(); im.thumbnail((w, h)); t.paste(im, ((w - im.width) // 2, (h - im.height) // 2)); return t
def nums(slot):
    c = cast['CAST'].get(slot) or {}; n = c.get('numbers') or {}
    s = ' '.join(f"{k[0]}#{v}" for k, v in n.items() if v not in (None, 'manifest')); return s or ('hero kit' if slot == 'HERO' else '-')
def vis(name):
    v = (shard.get(name) or {}).get('vis'); c = (v or {}).get('chosen')
    if not v or not c: return 'NO GATE DATA', (255, 90, 90)
    return ('sil %d%% unocc %d%% clr %.1f%s' % (round(100 * c['sil']), round(100 * c['unocc']), c['clear'], '' if v.get('pass') else '  FAIL'), (120, 235, 140) if v.get('pass') else (255, 90, 90))
def stamp(canvas, d, name, x, y):
    t, col = vis(name); d.rectangle([x, y, x + 8 + 6 * len(t), y + 14], fill=(0, 0, 0)); d.text((x + 3, y + 1), t, fill=col, font=FS)
# ---- A) SOURCES: every imported Creator Store model AS-IS (front + 3/4), its number + store link; excluded / not imported models listed with the reason ------------------------------------
SRC = json.load(open(os.path.join(A.out, 'sources.json'))) if os.path.exists(os.path.join(A.out, 'sources.json')) else {'models': [], 'excluded': []}
rows = SRC.get('models', []); TW, TH = 196, 262; per_row = 4
SH = Image.new('RGB', (1600, 34 + ((len(rows) + per_row - 1) // per_row) * (TH + 54) + 22 * (len(SRC.get('excluded', [])) + 2)), (24, 24, 28)); d = ImageDraw.Draw(SH)
d.text((8, 6), 'CAST-2 SOURCES: each imported Creator Store model AS-IS (front | 3/4), scripts + effects dropped, weapons at rest  (number = recipe #)', fill=(255, 255, 255), font=F)
for i, r in enumerate(rows):
    x, y = (i % per_row) * 400, 34 + (i // per_row) * (TH + 54); n = r.get('n')
    for j, t in enumerate(('f', 'q')): SH.paste(tile(img('S_%02d_%s' % (n, t)) if r.get('ok') else None, TW, TH), (x + j * 198, y))
    d.rectangle([x + 2, y + 2, x + 40, y + 24], fill=(0, 0, 0)); d.text((x + 6, y + 5), '#%s' % n, fill=(255, 220, 90), font=F)
    d.text((x + 4, y + TH + 4), (str(r.get('name') or '') + ('' if r.get('ok') else '  NOT IMPORTED'))[:52], fill=(235, 235, 235) if r.get('ok') else (255, 110, 110), font=FS)
    d.text((x + 4, y + TH + 19), r.get('link', ''), fill=(150, 190, 255), font=FS)
    extra = ('pool: NO - ' + str(r.get('poolWhy'))[:60]) if r.get('poolOk') is False else (r.get('why') or '')[:62]
    d.text((x + 4, y + TH + 34), extra or ('weapons %d  acc %d  %s' % (len(r.get('weapons') or []), len(r.get('accessories') or []), r.get('body') or '')), fill=(170, 170, 180), font=FS)
y = 34 + ((len(rows) + per_row - 1) // per_row) * (TH + 54)
d.text((8, y), 'EXCLUDED by the owner (never fetched):', fill=(255, 160, 120), font=FS)
for k, e in enumerate(SRC.get('excluded', [])): d.text((20, y + 18 * (k + 1)), f"{e['id']}  {e['why']}", fill=(200, 200, 200), font=FS)
SH.save(os.path.join(A.out, 'sources.png'))
# ---- B) LINEUP-C (CAST-4): hero | sister | THE CAPTAIN front (+ captain 3/4) + the phone-390 trio, then the 12 crew front (head + top kind under each), all on the REAL hero deck (dusk, look5) ----------
C4 = (cast.get('STATS') or {}).get('crew4') or {}
L = Image.new('RGB', (1600, 1430), (24, 24, 28)); d = ImageDraw.Draw(L)
d.text((8, 4), 'SEA-ROPE CAST-4: hero | sister (#1, locked, scale 0.85) | THE CAPTAIN (the only skull tricorn, teal coat) front + 3/4 | phone-390 trio  /  crew x12 front: a crew, not 12 captains', fill=(255, 255, 255), font=FS); y = 22
for i, (nm_, lab) in enumerate([('L_HERO_front', 'HERO'), ('L_SISTER_front', 'SISTER'), ('L_KNOTMASTER_front', 'THE CAPTAIN'), ('L_KNOTMASTER_q34', 'THE CAPTAIN 3/4')]):
    L.paste(tile(img(nm_), 300, 540, (0, 60, 540, 960)), (i * 304, y)); stamp(L, d, nm_, i * 304 + 2, y + 524); d.text((i * 304 + 4, y + 2), lab, fill=(255, 220, 90), font=FS)
L.paste(tile(img('L_GROUP_phone'), 380, 540), (1216, y)); stamp(L, d, 'L_GROUP_phone', 1218, y + 524); d.text((1220, y + 2), 'phone-390: hero + sister + captain', fill=(255, 220, 90), font=FS)
y += 548
for i, s_ in enumerate(CREW):
    x, yy = (i % 6) * 266, y + (i // 6) * 430; L.paste(tile(img(f'L_{s_}_front'), 264, 400, (0, 80, 540, 900)), (x, yy + 16)); stamp(L, d, f'L_{s_}_front', x + 2, yy + 400)
    d.text((x + 4, yy + 1), '%s  %s / %s' % (s_, (C4.get('heads') or {}).get(s_) or 'MISSING', (C4.get('tops') or {}).get(s_) or 'MISSING'), fill=(255, 220, 90), font=FS)
L.save(os.path.join(A.out, 'searope-lineup-c.png'))
Fc = Image.new('RGB', (1500, 3 * 330), (24, 24, 28)); d = ImageDraw.Draw(Fc)
for i, s_ in enumerate(SLOTS):
    x, yy = (i % 5) * 300, (i // 5) * 330; Fc.paste(tile(img(f'L_{s_}_face'), 298, 306, (0, 200, 540, 760)), (x, yy + 22)); d.text((x + 4, yy + 4), s_, fill=(255, 220, 90), font=FS)
Fc.save(os.path.join(A.out, 'searope-faces.png'))
ph = img('L_GROUP_phone')
if ph: ph.save(os.path.join(A.out, 'searope-phone390.png'))
EX = ['TODDLER', 'KID01', 'KID02', 'KID03']   # CAST-5 hook cast sheet: the toddler (R6 .55) + 3 kids (R6 .8) front | face, the same real deck
Kd = Image.new('RGB', (1600, 600), (24, 24, 28)); d = ImageDraw.Draw(Kd); d.text((8, 4), 'SEA-ROPE CAST-5 hook cast: TODDLER (R6 child x0.55) + KID01-03 (child-scale crew x0.8), catalog pieces, front (top) / face (bottom)', fill=(255, 255, 255), font=FS)
for i, s_ in enumerate(EX):
    e_ = cast['CAST'].get(s_) or {}; x = i * 400; Kd.paste(tile(img(f'L_{s_}_front'), 396, 340, (0, 40, 540, 900)), (x + 2, 22)); Kd.paste(tile(img(f'L_{s_}_face'), 396, 200, (0, 200, 540, 760)), (x + 2, 366)); stamp(Kd, d, f'L_{s_}_front', x + 4, 346)
    d.text((x + 4, 570), '%s x%s %s / %s' % (s_, (e_.get('preset') or {}).get('scale'), e_.get('head') or 'MISSING', e_.get('top') or 'MISSING'), fill=(255, 220, 90), font=FS)
Kd.save(os.path.join(A.out, 'searope-kids.png'))
hc = [img(n) for n in ('hero_head_front', 'hero_head_q34', 'hero_head_q34b')]
if all(h is not None for h in hc):
    Hh = Image.new('RGB', (1500, 500), (24, 24, 28)); [Hh.paste(h.resize((500, 500)), (i * 500, 0)) for i, h in enumerate(hc)]; Hh.save(os.path.join(A.out, 'hero-closeup.png'))
# ---- B2) SISTER candidates (owner: NOT a pirate; a normal little girl in everyday clothes): 6 outfits on an R6, number + catalog links ----------------------------------------------------------------
SC_ = cast.get('SISTER_CANDIDATES') or []
SS = Image.new('RGB', (1600, 34 + 2 * 520), (24, 24, 28)); d = ImageDraw.Draw(SS)
d.text((8, 6), 'SISTER candidates (owner picks a number; #1 is in the lineup until then). classic catalog items, scale 0.85, everyday clothes. Link = https://www.roblox.com/catalog/<id>', fill=(255, 255, 255), font=F)
for i in range(6):
    x, y = (i % 3) * 533, 34 + (i // 3) * 520; c = SC_[i] if i < len(SC_) else None
    SS.paste(tile(img(f'C_SISTER_{i + 1}'), 260, 340), (x + 4, y)); d.rectangle([x + 6, y + 2, x + 46, y + 24], fill=(0, 0, 0)); d.text((x + 10, y + 5), '#%d' % (i + 1), fill=(255, 220, 90), font=F)
    if not c: d.text((x + 280, y + 20), 'NOT FOUND (catalog search)', fill=(255, 110, 110), font=FS); continue
    for j, (lab, o) in enumerate((('shirt', c['shirt']), ('pants', c['pants']), ('hair', c['hair']))):
        yy = y + 346 + j * 50; d.text((x + 6, yy), '%s: %s %s' % (lab, (o.get('name') or '')[:34], o.get('hex') or ''), fill=(235, 235, 235), font=FS); d.text((x + 6, yy + 16), o['link'], fill=(150, 190, 255), font=FS)
    d.rectangle([x + 280, y + 40, x + 330, y + 60], fill=(c['shirt']['hex'] or '#888')); d.rectangle([x + 332, y + 40, x + 382, y + 60], fill=(c['pants']['hex'] or '#888'))
SS.save(os.path.join(A.out, 'sister-candidates.png'))
# ---- C) gates (hard unless marked report) -----------------------------------------------------------------------------------------------------------------------------------
AU = shard.get('_audit', {}); G = {}
fr = [k for k in shard if k.startswith('L_')]; need = [f'L_{s_}_{k}' for s_ in SLOTS for k in ('front', 'q34', 'face')] + [f'L_{s_}_front' for s_ in ('TODDLER', 'KID01', 'KID02', 'KID03')] + ['L_ALL_wide']   # CAST-6: the phone-390 trio is a REVIEW crop, report-only (owner decision, LESSONS 11): never in the hard frame / visibility gates
srcneed = ['S_%02d_%s' % (r['n'], t) for r in rows if r.get('ok') for t in ('f', 'q')]
G['frames_rendered'] = {'pass': all(shard.get(k, {}).get('rendered') for k in need + srcneed), 'missing': [k for k in need + srcneed if not shard.get(k, {}).get('rendered')], 'count': len(fr) + len([k for k in shard if k.startswith('S_')])}
# asset_loaded: the hero fetch list, every store model, every strict build (deck frames, sources, audits): a missing id FAILS and is listed
CP = {}
for f in glob.glob(os.path.join(A.prep, '*.json')):
    try: CP[os.path.basename(f)] = json.load(open(f))
    except Exception: pass
al = {}
hero_al = (CP.get('fetch.json') or {}).get('assetLoaded')
if not hero_al or not hero_al.get('pass'): al['hero_fetch'] = (hero_al or {}).get('missing') or 'no hero fetch report'
for r in rows:
    if not r.get('ok'): al['store #%s %s' % (r.get('n'), r.get('id'))] = r.get('why')
for k, v in shard.items():
    if k.startswith('L_') and (v.get('cast') or {}).get('assetFails'): al[k] = v['cast']['assetFails']
    if k.startswith('S_') and 'asset_loaded' in str(v.get('error', '')): al[k] = v['error'][:200]
for k, v in AU.items():
    if 'asset_loaded' in str(v.get('error', '')): al['audit ' + k] = v['error'][:200]
    if isinstance(v, dict) and (v.get('assets') or {}).get('missing'): al['audit ' + k] = v['assets']['missing']
for s_, e in cast['CAST'].items():
    if isinstance(e, dict) and e.get('missing'): al['cast ' + s_] = e['missing']
G['asset_loaded'] = {'pass': not al, 'missing': al}
fv = {}
for s_ in SLOTS:
    a_ = (AU.get(s_) or {}).get('audit') or {}; f_ = a_.get('face'); fv[s_] = f_ if f_ else ((AU.get(s_) or {}).get('error') or 'no audit')[:160]
G['face_visible'] = {'pass': all(isinstance(v, dict) and v['brow'][0] == 0 and v['eye'][0] == 0 and v.get('pieces_ok', True) for v in fv.values()), 'hidden_by_slot': fv, 'note': 'brow / eye samples hidden by hat + hair from a fan of cameras (first number = hidden): none allowed; a face piece (eyepatch / beard) may cover <= 55 % (one eye + its brow)'}
sat = {s_: (AU.get(s_) or {}).get('sat') for s_ in SLOTS}; ok_ = {k: v for k, v in sat.items() if v}
hero = ok_.get('HERO'); others = {k: v for k, v in ok_.items() if k != 'HERO'}
G['hero_most_saturated'] = {'report': True, 'pass': bool(hero) and all(hero['mean'] > v['mean'] and hero['strongShare'] >= v['strongShare'] for v in others.values()), 'hero': hero, 'top_other': max(others.items(), key=lambda kv: kv[1]['mean']) if others else None, 'note': 'REPORT: the owner decides if it fails'}
ha = (AU.get('HERO') or {}).get('audit') or {}; hf = ha.get('hatFit') or {}
G['hero_no_clipping'] = {'pass': bool(hf.get('pass')) and (ha.get('face') or {}).get('brow', [1])[0] == 0, 'hatFit': {k: hf.get(k) for k in ('pass', 'lift', 'tilt', 'hidden', 'poked', 'hairFront')}, 'crop': 'review/cast/hero-closeup.png'}
wr = {}
for s_ in SLOTS:
    w = (AU.get(s_) or {}).get('audit', {}).get('weaponsRest') if isinstance((AU.get(s_) or {}).get('audit'), dict) else None
    if w and not w.get('pass'): wr['audit ' + s_] = w
for k, v in shard.items():
    for slot, r in (((v.get('cast') or {}).get('report')) or {}).items() if k.startswith('L_') else []:
        w = (r or {}).get('weaponsRest')
        if w and not w.get('pass'): wr[k + ' ' + slot] = w
    w = ((v.get('audit') or {}) if k.startswith('S_') else {}).get('weaponsRest')
    if w and not w.get('pass'): wr[k] = w
G['weapons_rest'] = {'pass': not wr, 'fails': wr, 'rule': 'every sword / pistol / dagger rides the torso (never an arm), tip within 40 deg of straight down, in every pose (deck frames incl. captain stand / hat tip, sources, audits)'}
ns = CP.get('noscripts.json') or {}
G['no_scripts_imported'] = {'pass': bool(ns) and ns.get('pass') is True, **({k: ns.get(k) for k in ('files', 'hits', 'dropped')} if ns else {'why': 'no scan report'})}
G['surface_gate'] = {'pass': bool(AU) and all(not ((v.get('audit') or {}).get('bad')) for v in AU.values() if isinstance(v, dict) and 'audit' in v), 'bad': {k: v['audit']['bad'] for k, v in AU.items() if isinstance(v, dict) and (v.get('audit') or {}).get('bad')}}
r6 = {k: (v.get('r6') or {}).get('gaps') for k, v in AU.items() if k.endswith('_rep') and isinstance(v, dict)}
G['r6_genuine_joints'] = {'pass': bool(r6) and all(g and g.get('pass') for g in r6.values()), 'gaps': r6}
cerr = {k: v['cast']['errors'] for k, v in shard.items() if k.startswith('L_') and (v.get('cast') or {}).get('errors')}
G['deck_placement'] = {'pass': not cerr, 'errors': cerr}
st = cast.get('STATS') or {}
G['crew_palette'] = {'pass': st.get('crew_accent_share', 1) <= .15 + 1e-9 and st.get('crew_skin_tones', 0) >= 5, 'accent_share': st.get('crew_accent_share'), 'skin_tones': st.get('crew_skin_tones'), 'rule': '~85 % neutral garments (<= 15 % accent), varied skin'}
G['crew_no_two_alike'] = {'pass': st.get('crew_unique') == 12, 'unique': st.get('crew_unique')}
# CAST-3 gates: visibility on EVERY lineup frame (LESSONS 2), the captain's hands on a real rail, the six sister candidates
vf = {}
for k in need:
    v = (shard.get(k) or {}).get('vis')
    if not v or not v.get('chosen'): vf[k] = 'no gate data: ' + str((v or {}).get('fails') or 'frame missing')[:160]
    elif not v.get('pass'): vf[k] = {'fails': v.get('fails'), 'chosen': v.get('chosen'), 'occluders': v['chosen'].get('occluders')}
G['visibility'] = {'pass': not vf, 'fails': vf, 'rule': 'single subject: silhouette >= 25 % of the frame (>= 8 % for the whole-cast wide), >= 90 % unoccluded, camera >= 2 studs from geometry; GROUP (phone-390 trio, owner 2026-12-09): combined silhouette >= 25 %, every FACE 100 % visible, each body >= 85 % unoccluded, nobody cut by the frame edge, staggered in depth (front / middle / back); best of up to 24 candidate cameras per view'}
pt = (shard.get('L_GROUP_phone') or {}).get('vis') or {}; ptc = pt.get('chosen') or {}
G['phone_trio'] = {'pass': bool(pt.get('pass')), 'report': True, 'rendered': bool((shard.get('L_GROUP_phone') or {}).get('rendered')), 'fails': pt.get('fails'), 'numbers': {k: ptc.get(k) for k in ('sil', 'unocc', 'clear', 'pick')},
    'rule': 'REPORT-ONLY cast review crop (owner CAST-6, LESSONS 11): sister front-centre, hero + captain one step behind, all faces visible; shown on the cast sheet with its numbers, never blocks the chain'}
# CAST-4: the lean pose was DROPPED by the owner (no lean frame, so no rail gate); the sister is LOCKED (#1); the crew is a crew; the captain is unique
SIS = cast['CAST'].get('SISTER') or {}
G['sister_locked'] = {'pass': bool(SIS.get('locked')) and (SIS.get('preset') or {}).get('scale', 1) <= .85 + 1e-9 and bool(shard.get('C_SISTER_1', {}).get('rendered')), 'candidate': SIS.get('candidate'), 'scale': (SIS.get('preset') or {}).get('scale'), 'rule': 'owner pick #1 locked by id, scale 0.85'}
hk = [v for v in (C4.get('heads') or {}).values()]
G['crew_heads'] = {'pass': C4.get('captain_hats_on_crew') == 0 and C4.get('heads_distinct') == 12 and C4.get('plain_hats', 9) <= 2 and C4.get('bare_heads', 9) <= 4 and C4.get('head_kinds', 0) >= 4 and all(hk) and len(hk) == 12, 'heads': C4.get('heads'), 'found': C4.get('found'),
    'distinct': C4.get('heads_distinct'), 'plain_hats': C4.get('plain_hats'), 'kinds': C4.get('head_kinds'), 'bare_heads': C4.get('bare_heads'), 'pool_hat_heads': C4.get('pool_hat_heads'), 'rule': 'no skull tricorn / captain hat on the crew, 12 different heads, >= 4 kinds (bandana, headscarf, knit cap, tied cloth, sailor cap, messy hair), <= 2 small plain hats, <= 4 bare heads (CAST-6)'}
G['crew_tops'] = {'pass': C4.get('coats', 9) <= 3 and len({v for v in (C4.get('tops') or {}).values() if v}) >= 2 and all((C4.get('tops') or {}).values()), 'tops': C4.get('tops'), 'coats': C4.get('coats'), 'rule': 'vests, striped / plain work shirts; <= 3 coats'}
G['crew_no_red'] = {'pass': not C4.get('red_garments') and bool(C4), 'red': C4.get('red_garments'), 'rule': 'no red / coral garment on the crew (the hero beanie is the only strong red)'}
# CAST-5 (owner 2026-12-09): the crew are DECKHANDS: owner exclusions enforced upstream (cast-remix.py: name + pixel tests) and ASSERTED here on the final recipes; the pirate models' own parts are counted (report)
BAD = re.compile(r'\btie\b|necktie|button|dress|formal|suit|office|logo|goggle|\bcat\b|\bears?\b|neon|anime|baseball|snapback|trucker|uniform|polo', re.I)
badr = {s_: [f"{k}: {v}" for k, v in (e.get('recipe') or {}).items() if k in ('shirt', 'hat', 'hair', 'extra') and v and BAD.search(str(v))] for s_, e in cast['CAST'].items() if s_.startswith('CREW')}; badr = {k: v for k, v in badr.items() if v}
G['crew_deckhands'] = {'pass': not badr and bool(C4) and not C4.get('plain_hats'), 'bad_by_name': badr, 'plain_hats': C4.get('plain_hats'), 'excluded_by_owner': (C4.get('excluded_by_owner') or [])[:40], 'rule': 'no tie / button-down / dress shirt / logo / modern cap / goggles / neon hair / cat ears / bright yellow / red belt band on any crew recipe (name + pixel tests in cast-remix.py), no plain / modern caps'}
G['crew_pirate_parts'] = {'pass': True, 'report': True, 'pool_tops': C4.get('pool_tops'), 'pool_hair_heads': C4.get('pool_heads'), 'pool_pants': C4.get('pool_pants'), 'rule': "report: how many crew wear the imported pirate models' OWN shirt / hair / pants (the owner asked for mainly pirate parts; a model's red belt band is rejected by the waist-band test)"}
KC = {k: cast['CAST'].get(k) or {} for k in ('TODDLER', 'KID01', 'KID02', 'KID03')}
G['hook_cast'] = {'pass': all('preset' in e and not e.get('missing') for e in KC.values()) and abs(((KC['TODDLER'].get('preset') or {}).get('scale') or 0) - .55) < .01 and all(abs(((KC[k].get('preset') or {}).get('scale') or 0) - .8) < .01 for k in ('KID01', 'KID02', 'KID03')) and all(shard.get(f'L_{k}_front', {}).get('rendered') for k in KC),
    'missing': {k: e.get('missing') for k, e in KC.items() if e.get('missing') or 'preset' not in e}, 'rule': 'TODDLER = R6 child x0.55, KID01-03 = child-scale crew x0.8, real catalog pieces, strict, rendered on the real deck'}
KM = cast['CAST'].get('KNOTMASTER') or {}
G['captain_unique'] = {'pass': bool(KM.get('hat')) and KM.get('shirt') == KM.get('captain', {}).get('coatFrom', KM.get('shirt')) and bool(KM.get('coatFrom')) and not C4.get('captain_coat_on_crew') and any(w.get('kind') == 'sword' and not str(w.get('key')).startswith('MISSING') for w in KM.get('weapons') or []),
    'hat': (KM.get('hat') or {}).get('name'), 'coat': KM.get('shirt'), 'coat_on_crew': C4.get('captain_coat_on_crew'), 'rule': 'the only skull tricorn + feather, long teal coat from the pool (never on the crew), sword at rest'}
hard = {k: g for k, g in G.items() if not g.get('report')}
json.dump({'gates': G, 'ok': all(g['pass'] for g in hard.values())}, open(os.path.join(A.out, 'gates.json'), 'w'), indent=1, default=str)
for k, g in G.items(): print(('PASS ' if g['pass'] else ('REPORT-FAIL ' if g.get('report') else 'FAIL ')) + k, '' if g['pass'] else json.dumps({a_: b_ for a_, b_ in g.items() if a_ != 'pass'}, default=str)[:500])
sys.exit(0 if all(g['pass'] for g in hard.values()) else 1)
