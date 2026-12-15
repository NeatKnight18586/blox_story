#!/usr/bin/env python3
"""scripts/v2/lf-cast-join.py — THE LAST FLOOR CAST look-dev sheet: review/last-floor/cast-sheet.png (<= 1600 px) + cast-sheet.json + cast.txt.
One row per role (CREST, MOM, DAD, GOLDKID, NEW13): per look a/b/c the hero beside the candidate (full body, front) + the candidate's face close-up + its numbers;
a right column with the HOOK regression (R1a / R2b / R3b: approved farm tile vs this run, max channel diff, must be 0).
Gates per look (all must PASS; a FAIL is drawn red and named, never switched off): asset_loaded (strict build, no missing id), surface (character-surface audit),
face (hat / hair / scarf hide <= 55 % of the brow + eye samples), red (strong-red share of the figure on flat grey <= min(2 %, half the hero's own share = his beanie, the only strong red)),
hero (top dE2000 vs the hero's cream top >= 15), palette (top lightness >= .42, no navy / near-black, measured on the template). Cast-wide: distinct (top dE >= 10
between any two looks of different roles, no shared hair item). Hook: R1a / R2b / R3b match 0.
  python3 scripts/v2/lf-cast-join.py --dir art --raw art/raw-cast.json --cast cast/lastfloor.json --hook renders/lfhookreg/hook-previs-cast.json --out review/last-floor [--run N]
"""
import argparse, json, os, textwrap
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--dir', default='art'); ap.add_argument('--raw', default=None); ap.add_argument('--cast', default='cast/lastfloor.json')
ap.add_argument('--hook', default=None); ap.add_argument('--hookdir', default=None); ap.add_argument('--out', default='review/last-floor'); ap.add_argument('--run', default=''); ap.add_argument('--noscripts', default=None)
ap.add_argument('--sheet', default='cast-sheet.png'); ap.add_argument('--stem', default='cast')   # CAST 2: --sheet cast-sheet-2.png --stem cast2
ap.add_argument('--approved', default='R1a=review/last-floor/hookprevis4-tiles/R1a.png,R2b=review/last-floor/hookprevis4-tiles/R2b.png,R3b=review/last-floor/hookprevis4-tiles/R3b.png')
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
def load(p):
    try: return json.load(open(p))
    except Exception: return None
CAST = load(A.cast) or {'roles': {}, 'items': {}, 'distinct': {'pass': False, 'why': 'cast/lastfloor.json missing'}}
RAW = load(A.raw) if A.raw else None; RAW = RAW or {'looks': {}, 'hero': {'error': 'no render report (the cast shard did not finish)'}}
HOOK = load(A.hook) if A.hook else None
ROLE_NAMES = {'CREST': 'CREST', 'MOM': 'MOM', 'DAD': 'DAD (turnips)', 'GOLDKID': 'THE GOLD KID', 'NEW13': 'NEW 13-YEAR-OLD'}
ORDER = [r for r in ['CREST', 'MOM', 'DAD', 'GOLDKID', 'NEW13'] if r in CAST['roles']]

def gates(role, v, e, L):
    g = {}
    if e.get('missing'): g['asset_loaded'] = {'pass': False, 'why': e['missing']}
    elif not L: g['asset_loaded'] = {'pass': False, 'why': 'not rendered (no shard report)'}
    elif not L.get('rendered'): g['asset_loaded'] = {'pass': False, 'why': L.get('fail')}
    else:
        miss = (L.get('build', {}).get('head') or {}).get('missing') or []; am = (L.get('build', {}).get('assets') or {}).get('missing') or []
        g['asset_loaded'] = {'pass': not miss and not am, 'missing': miss + am}
        au = L.get('audit') or {}; g['surface'] = {'pass': not au.get('bad'), 'bad': (au.get('bad') or [])[:3]}
        f = au.get('face') or {}; g['face'] = {'pass': f.get('note') == 'no head parts' or bool(f.get('pieces_ok')), 'brow': f.get('withPieces', f).get('brow'), 'eye': f.get('withPieces', f).get('eye')}
        c = L.get('colour') or {}; lim = min(.02, .5 * HREF) if HREF else .02; g['red'] = {'pass': c.get('redShare', 1) <= lim, 'share': c.get('redShare'), 'max': round(lim, 4), 'heroShare': HREF}
    m = e.get('measured') or {}
    g['hero'] = {'pass': (m.get('topVsHeroDE') or 0) >= 15, 'topDE': m.get('topVsHeroDE')}
    if L and L.get('rendered'):   # CAST 3 visibility gate: every listed hair / hat / extra / scarf drew pixels in its region (a loaded-but-invisible item = a hard FAIL naming the id)
        V = L.get('visibility')
        g['visible'] = {'pass': bool(V and V.get('pass')), 'fails': (V or {}).get('fails') if V else ['no visibility report'], 'items': [{k: x.get(k) for k in ('role', 'id', 'px', 'regionShare', 'tris', 'pass')} for x in (V or {}).get('items', [])]}
    if e.get('scarf') and L and L.get('rendered'): g['scarf'] = {'pass': (L.get('scarf') or {}).get('tier') == e['scarf'], 'want': e['scarf'], 'got': (L.get('scarf') or {}).get('tier')}   # CAST 2: the tier scarf is on
    return g
HREF = ((RAW.get('hero') or {}).get('colour') or {}).get('redShare') or 0   # the calibration: the hero's own red (his beanie) on the same measure
looks = {}; lines = ['THE LAST FLOOR - CAST%s look-dev (run %s)' % (' 2' if A.stem == 'cast2' else '', A.run)]
for role in ORDER:
    for v, e in CAST['roles'][role]['variants'].items():
        L = RAW['looks'].get(f'{role}_{v}'); g = gates(role, v, e, L); fails = [k for k, x in g.items() if not x['pass']]
        looks[f'{role}_{v}'] = {'gates': g, 'pass': not fails, 'fails': fails, 'measured': e.get('measured'), 'notes': e.get('notes'), 'colour': (L or {}).get('colour'), 'build': (L or {}).get('build')}
        lines.append('%-10s %s  %s  %s%s' % (role, v, 'PASS' if not fails else 'FAIL ' + ', '.join('%s (%s)' % (k, json.dumps({kk: vv for kk, vv in g[k].items() if kk != 'pass'})[:160]) for k in fails),
                     json.dumps(e.get('measured')), ('  notes: ' + '; '.join(e.get('notes') or [])) if e.get('notes') else ''))
# CAST 2: the ROOTS scarf option (Mom / Dad / the 13-year-old, look a) + the scarf strip (5 tiers on one kid)
opts = {}
for role in ORDER:
    for v, e in CAST['roles'][role]['variants'].items():
        if not e.get('scarfOption'): continue
        L = RAW['looks'].get(f'{role}_{v}_scarf') or {}; ok = bool(L.get('rendered')) and (L.get('scarf') or {}).get('tier') == e['scarfOption']
        V = L.get('visibility'); vis = bool(V and V.get('pass')) if L.get('rendered') else False
        opts[f'{role}_{v}'] = {'tier': e['scarfOption'], 'pass': ok and vis, 'fail': None if ok and vis else (L.get('fail') or ('scarf not on' if not ok else 'INVISIBLE: ' + ', '.join((V or {}).get('fails') or ['no visibility report']))), 'redShare': (L.get('colour') or {}).get('redShare'), 'visibility': V}
        lines.append('%-10s %s + %s scarf  %s' % (role, v, e['scarfOption'], 'PASS' if ok else 'FAIL ' + str(opts[f'{role}_{v}']['fail'])[:200]))
STRIP = RAW.get('scarfStrip') or {'kid': None, 'tiers': {}, 'fail': 'no scarf strip in the shard report'}
strip_pass = bool(STRIP.get('kid')) and all((STRIP['tiers'].get(t) or {}).get('rendered') for t in ('ROOTS', 'MIST', 'RAIN', 'WHITE', 'GOLD'))
lines.append('scarf strip (kid %s): %s' % (STRIP.get('kid'), 'PASS' if strip_pass else 'FAIL ' + str(STRIP.get('fail') or {t: (x or {}).get('fail') for t, x in STRIP['tiers'].items() if not (x or {}).get('rendered')})[:200]))
gaps = {r: [v for v in CAST['roles'][r]['variants'] if not looks[f'{r}_{v}']['gates'].get('asset_loaded', {}).get('pass')] for r in ORDER}
for r, g in gaps.items():
    if g: lines.append('GAP %s: %d of %d looks rendered (missing %s)' % (r, len(CAST['roles'][r]['variants']) - len(g), len(CAST['roles'][r]['variants']), ', '.join(g)))
D = CAST.get('distinct') or RAW.get('distinct') or {}; lines.append('distinct (cast-wide): %s  %s' % ('PASS' if D.get('pass') else 'FAIL', json.dumps({k: D.get(k) for k in ('minTopDE', 'sameHair')})[:300]))
# hook regression
APP = dict(x.split('=', 1) for x in A.approved.split(',')); hook = {}
for k, ap_ in APP.items():
    vr = ((HOOK or {}).get('variants') or {}).get(k) or {}; mt = vr.get('match') or {}
    hook[k] = {'maxDiff': mt.get('maxDiff'), 'pass': bool(mt.get('pass')) and mt.get('maxDiff') == 0, 'approved': ap_, 'gatePass': vr.get('pass'), 'fails': vr.get('fails')}
    lines.append('hook %s match %s %s' % (k, mt.get('maxDiff', 'not rendered'), 'PASS' if hook[k]['pass'] else 'FAIL'))
NS = load(A.noscripts) if A.noscripts else None
lines.append('no_scripts_imported: ' + ('PASS' if NS and NS.get('pass') else 'FAIL') + ' ' + json.dumps({k: (NS or {}).get(k) for k in ('files', 'hits')}))
hero = RAW.get('hero') or {}; lines.append('hero reference: ' + ('FAIL ' + hero['error'] if hero.get('error') else 'built (hair + Red Bear Beanie, missing %s), red share %s' % ((hero.get('build', {}).get('head') or {}).get('missing'), (hero.get('colour') or {}).get('redShare'))))
HV = hero.get('visibility'); hero_vis = bool(HV and HV.get('pass')) if 'visibility' in hero or A.stem == 'cast3' else True
if 'visibility' in hero or A.stem == 'cast3': lines.append('hero visibility: %s %s' % ('PASS' if hero_vis else 'FAIL', json.dumps([(x.get('role'), x.get('id'), x.get('regionShare')) for x in (HV or {}).get('items', [])])))
# CAST 3: every visibility result in one list (the report names each invisible id)
for k, lk in looks.items():
    for x in (lk['gates'].get('visible') or {}).get('items') or []:
        lines.append('visible %-10s %-6s %-18s %s regionShare %s tris %s' % (k, x.get('role'), x.get('id'), 'OK' if x.get('pass') else 'INVISIBLE (FAIL)', x.get('regionShare'), x.get('tris')))
SW_FILES = sorted(f for f in os.listdir(A.dir) if f.startswith('WARDROBE_') and f.endswith('.png')) if os.path.isdir(A.dir) else []

# ---- the sheet ------------------------------------------------------------------------------------------------------------------------------------------------------------
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 12)
except Exception: F = FS = FB = ImageFont.load_default()
LW, PW, PH, FW, CW, RH, TOP, SW, BH = 150, 250, 250, 120, 384, 286, 44, 210, 300   # CAST 2: SW = the 'a + ROOTS scarf' column; BH = the bottom band (scarf strip + hook)
WB = 190 if A.stem == 'cast3' else 0   # CAST 3: the wardrobe swatch band (each garment flat on the template)
W = LW + 3 * CW + SW; H = TOP + max(1, len(ORDER)) * RH + BH + WB; HW = 0
S = Image.new('RGB', (W, H), (22, 22, 26)); d = ImageDraw.Draw(S)
TAG = {'cast2': ' 2', 'cast3': ' 3'}.get(A.stem, '')
d.text((10, 8), 'THE LAST FLOOR - CAST look-dev%s: per role 3 looks (a/b/c) = the HERO (left) beside the candidate + face close-up; right: look a + ROOTS scarf (Mom / Dad / 13-yo). Dot: green = all gates PASS, red = FAIL.' % TAG, fill=(255, 255, 255), font=FB)
d.text((10, 25), ('CAST 3: clothes = OUR wardrobe kit (parts/wardrobe.js, no text / prints); hair + hats = pinned Creator Store / catalog ids (cast/lastfloor.json); visibility gate on every listed item. ' if A.stem == 'cast3' else 'Free Roblox avatar items (ids + creators: cast/lastfloor.json, assets/LICENSES.md), ') + 'engine/cast5.js strict build, Face Pack.  run %s' % A.run, fill=(190, 190, 190), font=FS)
if not ORDER:   # no looks at all: say why, large (the picker never wrote cast/lastfloor.json, or it is empty)
    d.text((20, TOP + 20), 'CAST FAIL: no looks to show', fill=(255, 90, 90), font=F)
    for i, t in enumerate(['cast/lastfloor.json was not written (' + str(CAST.get('distinct', {}).get('why', 'no roles')) + ').', 'Shard report: ' + str(hero.get('error') or 'hero built'),
                           'See review/last-floor/cast.txt, cast-prep-log.txt, cast-render-log.txt.']):
        d.text((20, TOP + 50 + i * 20), t, fill=(230, 230, 230), font=FB)
def put(f, x, y, w, h):
    if f and os.path.exists(f): im = Image.open(f).convert('RGB'); im.thumbnail((w, h)); S.paste(im, (x + (w - im.width) // 2, y + (h - im.height) // 2)); return True
    d.rectangle([x, y, x + w, y + h], fill=(50, 50, 56)); d.text((x + 6, y + h // 2 - 6), 'NOT RENDERED', fill=(255, 90, 90), font=FS); return False
def dot(x, y, ok): d.ellipse([x, y, x + 12, y + 12], fill=(60, 200, 90) if ok else (230, 60, 60))
for ri, role in enumerate(ORDER):
    y0 = TOP + ri * RH; R = CAST['roles'][role]
    d.rectangle([0, y0, W - HW - 4, y0 + RH - 6], fill=(30, 30, 36))
    d.text((8, y0 + 8), ROLE_NAMES.get(role, role), fill=(255, 220, 120), font=FB)
    ab = R.get('about', ''); yy = y0 + 28
    for t in textwrap.wrap(ab, 23)[:9]: d.text((8, yy), t, fill=(200, 200, 200), font=FS); yy += 13
    d.text((8, yy + 4), 'rows ' + ', '.join(str(x) for x in R.get('rows', [])), fill=(160, 160, 170), font=FS)
    if R['variants'] and any(e.get('scarf') for e in R['variants'].values()): d.text((8, yy + 20), 'scarf: ' + '/'.join(sorted({e['scarf'] for e in R['variants'].values() if e.get('scarf')})), fill=(240, 200, 90), font=FB)
    if gaps.get(role): d.text((8, yy + 38), 'GAP: %d of %d looks' % (len(R['variants']) - len(gaps[role]), len(R['variants'])), fill=(255, 90, 90), font=FB)
    for v, e in R['variants'].items():
        if not e.get('scarfOption'): continue
        x0 = LW + 3 * CW; o = opts.get(f'{role}_{v}') or {}
        put(os.path.join(A.dir, f'{role}_{v}_scarf_pair.png'), x0 + 4, y0 + 4, SW - 12, SW - 12); dot(x0 + 8, y0 + 8, o.get('pass'))
        d.text((x0 + 24, y0 + 6), v + ' + ' + e['scarfOption'], fill=(255, 255, 255), font=FB)
        put(os.path.join(A.dir, f'{role}_{v}_scarf_face.png'), x0 + (SW - FW) // 2, y0 + SW - 4, FW - 50, FW - 50)
        if not o.get('pass'): d.text((x0 + 6, y0 + RH - 24), ('FAIL ' + str(o.get('fail')))[:30], fill=(255, 90, 90), font=FS)
    for vi, (v, e) in enumerate(R['variants'].items()):
        x0 = LW + vi * CW; k = f'{role}_{v}'; lk = looks[k]
        put(os.path.join(A.dir, k + '_pair.png'), x0, y0 + 4, PW, PH); put(os.path.join(A.dir, k + '_face.png'), x0 + PW + 6, y0 + 4, FW, FW)
        dot(x0 + 4, y0 + 8, lk['pass']); d.text((x0 + 20, y0 + 6), v, fill=(255, 255, 255), font=F)
        tx, ty = x0 + PW + 6, y0 + FW + 10; m = e.get('measured') or {}
        info = ([('%s + %s' % (e['wardrobe']['top']['g'], e['wardrobe']['bottom']['g']))] if e.get('wardrobe') else []) + ['top %s' % (m.get('top') or '-'), 'pants %s' % (m.get('pants') or '-'), 'hair %s' % ((e.get('hair') or {}).get('id') or ('bald' if e.get('bald') else '-')),
                'hat %s' % ((e.get('hat') or {}).get('id') or '-')] + (['scarf %s' % e['scarf']] if e.get('scarf') else []) + ['dE hero %s' % m.get('topVsHeroDE'), 'red %s' % ((lk.get('colour') or {}).get('redShare'))]
        for t in info: d.text((tx, ty), str(t)[:20], fill=(210, 210, 210), font=FS); ty += 13
        for f_ in lk['fails'][:3]: d.text((tx, ty), ('FAIL ' + f_)[:20], fill=(255, 90, 90), font=FS); ty += 13
        for x in ((lk['gates'].get('visible') or {}).get('fails') or [])[:2]: d.text((x0 + 6, y0 + PH - 16), ('INVISIBLE ' + str(x))[:44], fill=(255, 90, 90), font=FB)
        if e.get('missing'): d.text((x0 + 6, y0 + PH - 30), e['missing'][:44], fill=(255, 90, 90), font=FS)
# bottom band: the scarf strip (5 tiers on one kid) + the HOOK regression (approved | now)
by = TOP + max(1, len(ORDER)) * RH; d.rectangle([0, by, W, H], fill=(26, 26, 32))
d.text((10, by + 4), 'SCARF STRIP: the 5 tier colours on one kid (%s)' % (STRIP.get('kid') or 'none rendered'), fill=(255, 220, 120), font=FB); dot(W // 2 - 140, by + 6, strip_pass)
for i, t in enumerate(('ROOTS', 'MIST', 'RAIN', 'WHITE', 'GOLD')):
    x = 10 + i * 152; put(os.path.join(A.dir, f'SCARF_{t}.png'), x, by + 24, 146, 146); d.text((x + 4, by + 174), t, fill=(255, 255, 255), font=FB)
    if not (STRIP['tiers'].get(t) or {}).get('rendered'): d.text((x + 4, by + 190), 'FAIL', fill=(255, 90, 90), font=FS)
if STRIP.get('fail'): d.text((10, by + 210), str(STRIP['fail'])[:90], fill=(255, 90, 90), font=FS)
hx = 10 + 5 * 152 + 20; d.text((hx, by + 4), 'HOOK regression (approved | now)', fill=(255, 220, 120), font=FB); tw, th = 112, 196
for i, (k, h) in enumerate(hook.items()):
    x = hx + i * (2 * tw + 22); dot(x, by + 24, h['pass']); d.text((x + 16, by + 22), '%s match %s %s' % (k, h['maxDiff'] if h['maxDiff'] is not None else 'n/a', 'PASS' if h['pass'] else 'FAIL'), fill=(255, 255, 255), font=FB)
    put(h['approved'], x, by + 42, tw, th); put(os.path.join(A.hookdir or A.dir, k + '.png'), x + tw + 4, by + 42, tw, th)
if WB:   # CAST 3: the wardrobe swatch strip (each garment flat on the classic template, demo colours; the cast's own outfits are in review/last-floor/wardrobe/)
    wy = by + BH - 30; d.rectangle([0, wy, W, wy + WB], fill=(30, 30, 36)); d.text((10, wy + 4), 'WARDROBE KIT: each garment flat on the classic R6 shirt / pants template (parts/wardrobe.js; checker = transparent = skin / no cloth)', fill=(255, 220, 120), font=FB)
    sw = (W - 20) // max(1, len(SW_FILES) or 11)
    for i, f in enumerate(SW_FILES):
        x = 10 + i * sw; put(os.path.join(A.dir, f), x, wy + 22, sw - 6, WB - 50); d.text((x + 4, wy + WB - 24), f[len('WARDROBE_'):-4], fill=(255, 255, 255), font=FB)
    if not SW_FILES: d.text((20, wy + 60), 'NO SWATCHES (wardrobe-swatch.js did not run)', fill=(255, 90, 90), font=F)
d.text((10, H - 40 - (0 if not WB else 0)), 'distinct: %s (min top dE %s)   no scripts imported: %s   hero red share (beanie): %s' % ('PASS' if D.get('pass') else 'FAIL', (D.get('minTopDE') or {}).get('topDE'), 'PASS' if NS and NS.get('pass') else 'FAIL',
       ((RAW.get('hero') or {}).get('colour') or {}).get('redShare')), fill=(60, 200, 90) if D.get('pass') and NS and NS.get('pass') else (255, 90, 90), font=FB)
if max(S.size) > 1600: S.thumbnail((1600, 1600))
S.save(os.path.join(A.out, A.sheet))
OUT = {'run': A.run, 'looks': looks, 'scarfOptions': opts, 'scarfStrip': STRIP, 'gaps': gaps, 'distinct': D, 'hook': hook, 'hero': {k: hero.get(k) for k in ('error', 'build', 'colour')}, 'noscripts': NS, 'heroVisible': hero_vis, 'pass': hero_vis and all(x['pass'] for x in looks.values()) and bool(D.get('pass')) and all(h['pass'] for h in hook.values()) and bool(NS and NS.get('pass')) and all(o['pass'] for o in opts.values()) and strip_pass}
json.dump(OUT, open(os.path.join(A.out, A.stem + '-sheet.json'), 'w'), indent=1); open(os.path.join(A.out, A.stem + '.txt'), 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines)); print('sheet', S.size, 'ALL PASS' if OUT['pass'] else 'SOME FAIL')
