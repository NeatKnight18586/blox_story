#!/usr/bin/env python3
"""scripts/v2/lf-cast4-join.py — THE LAST FLOOR CAST 4 sheet (owner picks 2026-12-15: look a of every role; b / c retired, not rendered):
review/last-floor/cast-sheet-4.png (<= 1600 px) + cast4-sheet.json + cast4.txt. Farm request word `lfcast4` (.github/workflows/assets.yml lfcastcollect).
One row per role (look a only): the HERO beside the look (full body, front) + the face close-up + the 3/4 full body + its numbers; Mom / Dad / the 13-year-old also
WITH the ROOTS scarf (pair + face). Bottom band: the HOOK regression (R1a / R2b / R3b: approved | now, max channel diff must be 0).
Gates per look (the CAST 3 rules of scripts/v2/lf-cast-join.py, unchanged): asset_loaded, surface, face, red, hero, visible (every listed hair / hat / scarf draws pixels
with its maps loaded), scarf. CAST 4 gates (scripts/v2/lf-cast.js rep.cast4): Dad a's hat red share <= .002 (its own pixels); Mom a's hair ash-grey / light
(own pixels: mean lightness >= .45, saturation <= .25); the 13-year-old's moss tunic vs Crest's sage dE2000 >= 10. Cast-wide: distinct (retired looks excluded),
no_scripts_imported, hero visibility. A FAIL is drawn red and named, never switched off.
  python3 scripts/v2/lf-cast4-join.py --dir art-c --raw art-c/raw-cast.json --cast cast/lastfloor.json --hook renders/lfhookreg/hook-previs-cast2.json \
      --noscripts art-cp/renders/lfcastprep/noscripts.json --out review/last-floor [--sheet cast-sheet-4.png --stem cast4 --run N]
"""
import argparse, json, os, textwrap
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--dir', default='art-c'); ap.add_argument('--raw', default=None); ap.add_argument('--cast', default='cast/lastfloor.json')
ap.add_argument('--hook', default=None); ap.add_argument('--hookdir', default=None); ap.add_argument('--out', default='review/last-floor'); ap.add_argument('--run', default=''); ap.add_argument('--noscripts', default=None)
ap.add_argument('--sheet', default='cast-sheet-4.png'); ap.add_argument('--stem', default='cast4')
ap.add_argument('--approved', default='R1a=review/last-floor/hookprevis4-tiles/R1a.png,R2b=review/last-floor/hookprevis4-tiles/R2b.png,R3b=review/last-floor/hookprevis4-tiles/R3b.png')
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
def load(p):
    try: return json.load(open(p))
    except Exception: return None
CAST = load(A.cast) or {'roles': {}}
RAW = load(A.raw) if A.raw else None; RAW = RAW or {'looks': {}, 'hero': {'error': 'no render report (the cast shard did not finish)'}}
HOOK = load(A.hook) if A.hook else None
ROLE_NAMES = {'CREST': 'CREST', 'MOM': 'MOM', 'DAD': 'DAD (turnips)', 'GOLDKID': 'THE GOLD KID', 'NEW13': 'NEW 13-YEAR-OLD'}
ORDER = [r for r in ['CREST', 'MOM', 'DAD', 'GOLDKID', 'NEW13'] if r in CAST['roles']]
HREF = ((RAW.get('hero') or {}).get('colour') or {}).get('redShare') or 0   # the hero's own red (his beanie) on the same measure

def gates(e, L):   # the CAST 3 per-look gates (scripts/v2/lf-cast-join.py), same thresholds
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
        V = L.get('visibility'); g['visible'] = {'pass': bool(V and V.get('pass')), 'fails': (V or {}).get('fails') if V else ['no visibility report'], 'items': [{k: x.get(k) for k in ('role', 'id', 'px', 'regionShare', 'mapsLoaded', 'pass')} for x in (V or {}).get('items', [])]}
        if e.get('scarf'): g['scarf'] = {'pass': (L.get('scarf') or {}).get('tier') == e['scarf'], 'want': e['scarf'], 'got': (L.get('scarf') or {}).get('tier')}
    m = e.get('measured') or {}; g['hero'] = {'pass': (m.get('topVsHeroDE') or 0) >= 15, 'topDE': m.get('topVsHeroDE')}
    return g

C4 = RAW.get('cast4') or {}
C4G = {'DAD': ('dadHatNoRed', 'hat no red'), 'MOM': ('momHairAsh', 'hair ash-grey'), 'NEW13': ('new13Moss', 'moss vs sage')}
looks, opts, lines = {}, {}, ['THE LAST FLOOR - CAST 4 look-dev, look a only (run %s)' % A.run]
for role in ORDER:
    for v, e in CAST['roles'][role]['variants'].items():
        if e.get('retired'): lines.append('%-10s %s  retired (data only, not rendered)' % (role, v)); continue
        k = f'{role}_{v}'; L = RAW['looks'].get(k); g = gates(e, L)
        if role in C4G: x = C4.get(C4G[role][0]) or {}; g['cast4'] = {'pass': bool(x.get('pass')), 'what': C4G[role][1], **{kk: x.get(kk) for kk in ('id', 'redShare', 'mean', 'meanLight', 'meanSat', 'px', 'vsHeroDE', 'dE', 'skinDE', 'need') if kk in x}}
        fails = [kk for kk, x in g.items() if not x['pass']]
        looks[k] = {'gates': g, 'pass': not fails, 'fails': fails, 'measured': e.get('measured'), 'colour': (L or {}).get('colour'), 'items': (L or {}).get('items'), 'build': (L or {}).get('build')}
        lines.append('%-10s %s  %s  %s' % (role, v, 'PASS' if not fails else 'FAIL ' + ', '.join('%s (%s)' % (kk, json.dumps({a: b for a, b in g[kk].items() if a != 'pass'})[:200]) for kk in fails), json.dumps(e.get('measured'))))
        if 'cast4' in g: lines.append('  cast4 %s: %s %s' % (g['cast4']['what'], 'PASS' if g['cast4']['pass'] else 'FAIL', json.dumps({a: b for a, b in g['cast4'].items() if a not in ('pass', 'what')})))
        for x in g.get('visible', {}).get('items') or []: lines.append('  visible %-6s %-18s %s regionShare %s mapsLoaded %s' % (x.get('role'), x.get('id'), 'OK' if x.get('pass') else 'INVISIBLE (FAIL)', x.get('regionShare'), x.get('mapsLoaded')))
        if e.get('scarfOption'):
            S_ = RAW['looks'].get(k + '_scarf') or {}; ok = bool(S_.get('rendered')) and (S_.get('scarf') or {}).get('tier') == e['scarfOption']; V = S_.get('visibility'); vis = bool(V and V.get('pass'))
            opts[k] = {'tier': e['scarfOption'], 'pass': ok and vis, 'fail': None if ok and vis else (S_.get('fail') or ('scarf not on' if not ok else 'INVISIBLE: ' + ', '.join((V or {}).get('fails') or ['no visibility report']))), 'visibility': V}
            lines.append('  + %s scarf  %s' % (e['scarfOption'], 'PASS' if opts[k]['pass'] else 'FAIL ' + str(opts[k]['fail'])[:200]))
D = RAW.get('distinct') or {}; lines.append('distinct (look a only): %s  %s' % ('PASS' if D.get('pass') else 'FAIL', json.dumps({k: D.get(k) for k in ('minTopDE', 'sameHair')})[:300]))
APP = dict(x.split('=', 1) for x in A.approved.split(',')); hook = {}
for k, ap_ in APP.items():
    vr = ((HOOK or {}).get('variants') or {}).get(k) or {}; mt = vr.get('match') or {}
    hook[k] = {'maxDiff': mt.get('maxDiff'), 'pass': bool(mt.get('pass')) and mt.get('maxDiff') == 0, 'approved': ap_}
    lines.append('hook %s match %s %s' % (k, mt.get('maxDiff', 'not rendered'), 'PASS' if hook[k]['pass'] else 'FAIL'))
NS = load(A.noscripts) if A.noscripts else None
lines.append('no_scripts_imported: ' + ('PASS' if NS and NS.get('pass') else 'FAIL') + ' ' + json.dumps({k: (NS or {}).get(k) for k in ('files', 'hits')}))
hero = RAW.get('hero') or {}; HV = hero.get('visibility'); hero_vis = bool(HV and HV.get('pass'))
lines.append('hero: %s; visibility %s %s; hair colour %s' % ('FAIL ' + hero['error'] if hero.get('error') else 'built, red share %s' % (hero.get('colour') or {}).get('redShare'), 'PASS' if hero_vis else 'FAIL',
             json.dumps([(x.get('role'), x.get('id'), x.get('regionShare')) for x in (HV or {}).get('items', [])]), json.dumps(hero.get('hairColour'))))
c4pass = bool(C4.get('pass')); lines.append('cast4 gates: %s' % ('PASS' if c4pass else 'FAIL ' + json.dumps(C4)[:400]))

# ---- the sheet ------------------------------------------------------------------------------------------------------------------------------------------------------------
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 16); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 13)
except Exception: F = FS = FB = ImageFont.load_default()
LW, PW, FW, BW, BHh, IW, SPW, SFW, RH, TOP, HB = 150, 262, 170, 166, 262, 200, 240, 150, 272, 50, 262
W = LW + PW + FW + BW + IW + SPW + SFW + 7 * 6; H = TOP + max(1, len(ORDER)) * RH + HB
S = Image.new('RGB', (W, H), (22, 22, 26)); d = ImageDraw.Draw(S)
d.text((10, 8), 'THE LAST FLOOR - CAST 4 (owner picks: look a). Row: HERO beside the look (front) | face CU | 3/4 body | numbers | + ROOTS scarf', fill=(255, 255, 255), font=FB)
d.text((10, 28), 'Dot: green = every gate PASS, red = FAIL (named). Wardrobe kit clothes; pinned hair / hat ids (cast/lastfloor.json); every map waited for.  run %s' % A.run, fill=(190, 190, 190), font=FS)
def put(f, x, y, w, h):
    if f and os.path.exists(f): im = Image.open(f).convert('RGB'); im.thumbnail((w, h)); S.paste(im, (x + (w - im.width) // 2, y + (h - im.height) // 2)); return True
    d.rectangle([x, y, x + w, y + h], fill=(50, 50, 56)); d.text((x + 6, y + h // 2 - 6), 'NOT RENDERED', fill=(255, 90, 90), font=FS); return False
def dot(x, y, ok): d.ellipse([x, y, x + 13, y + 13], fill=(60, 200, 90) if ok else (230, 60, 60))
for ri, role in enumerate(ORDER):
    y0 = TOP + ri * RH; R = CAST['roles'][role]; v = 'a'; e = R['variants'][v]; k = f'{role}_{v}'; lk = looks.get(k) or {'pass': False, 'fails': ['missing'], 'gates': {}}
    d.rectangle([0, y0, W - 4, y0 + RH - 6], fill=(30, 30, 36)); d.text((8, y0 + 8), ROLE_NAMES.get(role, role), fill=(255, 220, 120), font=FB); dot(LW - 22, y0 + 8, lk['pass'])
    yy = y0 + 30
    for t in textwrap.wrap(R.get('about', ''), 21)[:12]: d.text((8, yy), t, fill=(200, 200, 200), font=FS); yy += 14
    x = LW; put(os.path.join(A.dir, k + '_pair.png'), x, y0 + 4, PW, PW); x += PW + 6
    put(os.path.join(A.dir, k + '_face.png'), x, y0 + 4, FW, FW); d.text((x + 4, y0 + FW + 10), 'face CU', fill=(160, 160, 170), font=FS); x += FW + 6
    put(os.path.join(A.dir, k + '_body34.png'), x, y0 + 4, BW, BHh); x += BW + 6
    m = e.get('measured') or {}; it = lk.get('items') or {}
    info = ['%s + %s' % (e['wardrobe']['top']['g'], e['wardrobe']['bottom']['g']), 'top %s' % e['wardrobe']['top']['c'].get('main'), 'pants %s' % e['wardrobe']['bottom']['c'].get('main'),
            'hair %s' % ((e.get('hair') or {}).get('id') or ('bald' if e.get('bald') else '-')), 'hat %s' % ((e.get('hat') or {}).get('id') or '-'), 'scarf %s' % (e.get('scarf') or ('opt ' + e['scarfOption'] if e.get('scarfOption') else '-')),
            'dE hero %s' % m.get('topVsHeroDE'), 'figure red %s' % ((lk.get('colour') or {}).get('redShare'))]
    if (it.get('hat') or {}).get('built'): info.append('hat red %s %s' % (it['hat'].get('redShare'), it['hat'].get('mean')))
    if (it.get('hair') or {}).get('built'): info.append('hair %s L%s S%s' % (it['hair'].get('mean'), it['hair'].get('meanLight'), it['hair'].get('meanSat')))
    c4 = lk['gates'].get('cast4')
    if c4: info.append('%s: %s' % (c4['what'], 'PASS' if c4['pass'] else 'FAIL'))
    if role == 'NEW13' and c4: info.append('dE vs sage %s' % c4.get('dE'))
    ty = y0 + 6
    for t in info: d.text((x, ty), str(t)[:27], fill=(210, 210, 210) if 'FAIL' not in str(t) else (255, 90, 90), font=FS); ty += 15
    for f_ in lk['fails'][:4]: d.text((x, ty), ('FAIL ' + f_)[:27], fill=(255, 90, 90), font=FB); ty += 15
    for z in ((lk['gates'].get('visible') or {}).get('fails') or [])[:2]: d.text((x, ty), ('INVISIBLE ' + str(z))[:27], fill=(255, 90, 90), font=FB); ty += 15
    x += IW + 6
    if e.get('scarfOption'):
        o = opts.get(k) or {}; put(os.path.join(A.dir, k + '_scarf_pair.png'), x, y0 + 4, SPW, SPW); dot(x + 4, y0 + 8, o.get('pass')); d.text((x + 22, y0 + 6), 'a + ' + e['scarfOption'], fill=(255, 255, 255), font=FB)
        put(os.path.join(A.dir, k + '_scarf_face.png'), x + SPW + 6, y0 + 4, SFW, SFW)
        if not o.get('pass'): d.text((x + 4, y0 + RH - 24), ('FAIL ' + str(o.get('fail')))[:40], fill=(255, 90, 90), font=FS)
    else: d.text((x + 8, y0 + 8), 'scarf %s (own tier, worn above)' % (e.get('scarf') or '-'), fill=(150, 150, 160), font=FS)
by = TOP + max(1, len(ORDER)) * RH; d.rectangle([0, by, W, H], fill=(26, 26, 32))
d.text((10, by + 4), 'HOOK regression (approved | now), match must be 0', fill=(255, 220, 120), font=FB); tw, th = 118, 210
for i, (k, h) in enumerate(hook.items()):
    x = 10 + i * (2 * tw + 30); dot(x, by + 24, h['pass']); d.text((x + 18, by + 22), '%s match %s %s' % (k, h['maxDiff'] if h['maxDiff'] is not None else 'n/a', 'PASS' if h['pass'] else 'FAIL'), fill=(255, 255, 255), font=FB)
    put(h['approved'], x, by + 44, tw, th); put(os.path.join(A.hookdir or A.dir, k + '.png'), x + tw + 4, by + 44, tw, th)
gx = 10 + 3 * (2 * tw + 30) + 10; gy = by + 24
for t, ok in [('distinct (look a): %s, min top dE %s' % ('PASS' if D.get('pass') else 'FAIL', (D.get('minTopDE') or {}).get('topDE')), bool(D.get('pass'))),
              ('no scripts imported: %s' % ('PASS' if NS and NS.get('pass') else 'FAIL'), bool(NS and NS.get('pass'))),
              ('hero visibility: %s' % ('PASS' if hero_vis else 'FAIL'), hero_vis), ('hero red share (beanie): %s' % (hero.get('colour') or {}).get('redShare'), True),
              ('CAST 4 gates (Dad hat no red, Mom hair ash, 13-yo moss): %s' % ('PASS' if c4pass else 'FAIL'), c4pass)]:
    dot(gx, gy, ok); d.text((gx + 20, gy), t, fill=(230, 230, 230), font=FB); gy += 24
if max(S.size) > 1600: S.thumbnail((1600, 1600))
S.save(os.path.join(A.out, A.sheet))
OUT = {'run': A.run, 'looks': looks, 'scarfOptions': opts, 'distinct': D, 'hook': hook, 'hero': {k: hero.get(k) for k in ('error', 'build', 'colour', 'hairColour')}, 'noscripts': NS, 'heroVisible': hero_vis, 'cast4': C4,
       'pass': hero_vis and bool(looks) and all(x['pass'] for x in looks.values()) and bool(D.get('pass')) and all(h['pass'] for h in hook.values()) and bool(NS and NS.get('pass')) and all(o['pass'] for o in opts.values()) and c4pass}
json.dump(OUT, open(os.path.join(A.out, A.stem + '-sheet.json'), 'w'), indent=1); open(os.path.join(A.out, A.stem + '.txt'), 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines)); print('sheet', S.size, 'ALL PASS' if OUT['pass'] else 'SOME FAIL')
