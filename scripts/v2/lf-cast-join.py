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
ap.add_argument('--approved', default='R1a=review/last-floor/hookprevis4-tiles/R1a.png,R2b=review/last-floor/hookprevis4-tiles/R2b.png,R3b=review/last-floor/hookprevis4-tiles/R3b.png')
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
def load(p):
    try: return json.load(open(p))
    except Exception: return None
CAST = load(A.cast) or {'roles': {}, 'items': {}, 'distinct': {'pass': False, 'why': 'cast/lastfloor.json missing'}}
RAW = load(A.raw) if A.raw else None; RAW = RAW or {'looks': {}, 'hero': {'error': 'no render report (the cast shard did not finish)'}}
HOOK = load(A.hook) if A.hook else None
ROLE_NAMES = {'CREST': 'CREST (the top-floor kid)', 'MOM': 'MOM', 'DAD': 'DAD (turnip seller)', 'GOLDKID': 'THE GOLD KID', 'NEW13': 'THE NEW 13-YEAR-OLD'}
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
    return g
HREF = ((RAW.get('hero') or {}).get('colour') or {}).get('redShare') or 0   # the calibration: the hero's own red (his beanie) on the same measure
looks = {}; lines = ['THE LAST FLOOR - CAST look-dev (run %s)' % A.run]
for role in ORDER:
    for v, e in CAST['roles'][role]['variants'].items():
        L = RAW['looks'].get(f'{role}_{v}'); g = gates(role, v, e, L); fails = [k for k, x in g.items() if not x['pass']]
        looks[f'{role}_{v}'] = {'gates': g, 'pass': not fails, 'fails': fails, 'measured': e.get('measured'), 'notes': e.get('notes'), 'colour': (L or {}).get('colour'), 'build': (L or {}).get('build')}
        lines.append('%-10s %s  %s  %s%s' % (role, v, 'PASS' if not fails else 'FAIL ' + ', '.join('%s (%s)' % (k, json.dumps({kk: vv for kk, vv in g[k].items() if kk != 'pass'})[:160]) for k in fails),
                     json.dumps(e.get('measured')), ('  notes: ' + '; '.join(e.get('notes') or [])) if e.get('notes') else ''))
D = CAST.get('distinct') or {}; lines.append('distinct (cast-wide): %s  %s' % ('PASS' if D.get('pass') else 'FAIL', json.dumps({k: D.get(k) for k in ('minTopDE', 'sameHair')})[:300]))
# hook regression
APP = dict(x.split('=', 1) for x in A.approved.split(',')); hook = {}
for k, ap_ in APP.items():
    vr = ((HOOK or {}).get('variants') or {}).get(k) or {}; mt = vr.get('match') or {}
    hook[k] = {'maxDiff': mt.get('maxDiff'), 'pass': bool(mt.get('pass')) and mt.get('maxDiff') == 0, 'approved': ap_, 'gatePass': vr.get('pass'), 'fails': vr.get('fails')}
    lines.append('hook %s match %s %s' % (k, mt.get('maxDiff', 'not rendered'), 'PASS' if hook[k]['pass'] else 'FAIL'))
NS = load(A.noscripts) if A.noscripts else None
lines.append('no_scripts_imported: ' + ('PASS' if NS and NS.get('pass') else 'FAIL') + ' ' + json.dumps({k: (NS or {}).get(k) for k in ('files', 'hits')}))
hero = RAW.get('hero') or {}; lines.append('hero reference: ' + ('FAIL ' + hero['error'] if hero.get('error') else 'built (hair + Red Bear Beanie, missing %s), red share %s' % ((hero.get('build', {}).get('head') or {}).get('missing'), (hero.get('colour') or {}).get('redShare'))))

# ---- the sheet ------------------------------------------------------------------------------------------------------------------------------------------------------------
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 12)
except Exception: F = FS = FB = ImageFont.load_default()
LW, PW, PH, FW, CW, RH, TOP, HW = 150, 250, 250, 120, 384, 286, 44, 300
W = LW + 3 * CW + HW; H = max(TOP + len(ORDER) * RH + 8, TOP + 22 + 3 * (210 + 30) + 80)   # never shorter than the hook column
S = Image.new('RGB', (W, H), (22, 22, 26)); d = ImageDraw.Draw(S)
d.text((10, 8), 'THE LAST FLOOR - CAST look-dev: per role 3 looks (a/b/c) = the HERO (left) beside the candidate + face close-up. Dot: green = every gate PASS, red = FAIL (named).', fill=(255, 255, 255), font=FB)
d.text((10, 25), 'Free Roblox avatar items (ids + creators: cast/lastfloor.json, assets/LICENSES.md), engine/cast5.js strict build, Face Pack.  run %s' % A.run, fill=(190, 190, 190), font=FS)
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
    for vi, (v, e) in enumerate(R['variants'].items()):
        x0 = LW + vi * CW; k = f'{role}_{v}'; lk = looks[k]
        put(os.path.join(A.dir, k + '_pair.png'), x0, y0 + 4, PW, PH); put(os.path.join(A.dir, k + '_face.png'), x0 + PW + 6, y0 + 4, FW, FW)
        dot(x0 + 4, y0 + 8, lk['pass']); d.text((x0 + 20, y0 + 6), v, fill=(255, 255, 255), font=F)
        tx, ty = x0 + PW + 6, y0 + FW + 10; m = e.get('measured') or {}
        info = ['top %s' % (m.get('top') or '-'), 'pants %s' % (m.get('pants') or '-'), 'hair %s' % ((e.get('hair') or {}).get('id') or ('bald' if e.get('bald') else '-')),
                'hat %s' % ((e.get('hat') or {}).get('id') or '-')] + (['scarf %s' % (e['extras'][0]['id'] if e.get('extras') else '-')] if role in ('CREST', 'GOLDKID') else []) + ['dE hero %s' % m.get('topVsHeroDE'), 'red %s' % ((lk.get('colour') or {}).get('redShare'))]
        for t in info: d.text((tx, ty), str(t)[:20], fill=(210, 210, 210), font=FS); ty += 13
        for f_ in lk['fails'][:3]: d.text((tx, ty), ('FAIL ' + f_)[:20], fill=(255, 90, 90), font=FS); ty += 13
        if e.get('missing'): d.text((x0 + 6, y0 + PH - 30), e['missing'][:44], fill=(255, 90, 90), font=FS)
# hook column
hx = W - HW + 4; d.text((hx, TOP + 2), 'HOOK regression (approved | now)', fill=(255, 220, 120), font=FB); hy = TOP + 22; tw, th = 118, 210
for k, h in hook.items():
    dot(hx, hy + 2, h['pass']); d.text((hx + 16, hy), '%s  match %s %s' % (k, h['maxDiff'] if h['maxDiff'] is not None else 'n/a', 'PASS' if h['pass'] else 'FAIL'), fill=(255, 255, 255), font=FB)
    put(h['approved'], hx, hy + 18, tw, th); put(os.path.join(A.hookdir or A.dir, k + '.png'), hx + tw + 8, hy + 18, tw, th); hy += th + 30
d.text((hx, hy), 'distinct: %s (min top dE %s)' % ('PASS' if D.get('pass') else 'FAIL', (D.get('minTopDE') or {}).get('topDE')), fill=(60, 200, 90) if D.get('pass') else (255, 90, 90), font=FB)
d.text((hx, hy + 18), 'no scripts imported: %s' % ('PASS' if NS and NS.get('pass') else 'FAIL'), fill=(60, 200, 90) if NS and NS.get('pass') else (255, 90, 90), font=FB)
d.text((hx, hy + 36), 'hero red share (beanie): %s' % (((RAW.get('hero') or {}).get('colour') or {}).get('redShare')), fill=(200, 200, 200), font=FS)
if max(S.size) > 1600: S.thumbnail((1600, 1600))
S.save(os.path.join(A.out, 'cast-sheet.png'))
OUT = {'run': A.run, 'looks': looks, 'distinct': D, 'hook': hook, 'hero': {k: hero.get(k) for k in ('error', 'build', 'colour')}, 'noscripts': NS, 'pass': all(x['pass'] for x in looks.values()) and bool(D.get('pass')) and all(h['pass'] for h in hook.values()) and bool(NS and NS.get('pass'))}
json.dump(OUT, open(os.path.join(A.out, 'cast-sheet.json'), 'w'), indent=1); open(os.path.join(A.out, 'cast.txt'), 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines)); print('sheet', S.size, 'ALL PASS' if OUT['pass'] else 'SOME FAIL')
