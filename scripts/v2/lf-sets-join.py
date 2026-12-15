#!/usr/bin/env python3
"""W-SETS sheet (THE LAST FLOOR; stories/last-floor/PROMPT-SETS.md): review/last-floor/sets-sheet.png (<= 1600 px), sets.json, sets.txt.
Per tier one block: the candidates' DRONE WIDEs (#1..#3, numbered for the owner's pick) + the GROUP-size view (candidate #1); then the deck-tilt strip
(TILT_0 / TILT_8 / TILT_B) and the hook regression tiles (R1a / R2b / R3b, match vs the approved HOOK PREVIS 4 tiles, max diff 0). Every tile carries its
gate verdict (a FAIL is drawn red and named, never switched off) + lookmetrics (V1 = GUIDE on look-dev, as every last-floor sheet). Nothing is pinned.
  python3 scripts/v2/lf-sets-join.py --dir art --raws art/raw-mist.json,... --cands sets-candidates.json --hook renders/lfhookreg/hook-previs-sets.json --out review/last-floor --run N
"""
import argparse, json, os, sys
import cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lookmetrics import metrics  # noqa: E402

ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--raws', required=True); ap.add_argument('--cands', required=True); ap.add_argument('--hook', default=None)
ap.add_argument('--out', default='review/last-floor'); ap.add_argument('--run', default=None); ap.add_argument('--sheet', default='sets-sheet.png'); ap.add_argument('--stem', default='sets')
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
V1 = {'luma': (.38, .62), 'rms_contrast': (.17, .26), 'colourfulness': (28, 60)}
TIERS = [('mist', 'MIST', 'M'), ('rain', 'RAIN', 'R'), ('white', 'WHITE', 'W'), ('gold', 'GOLD', 'G')]
TILE, PAGES = {}, []
for p in A.raws.split(','):
    if not os.path.exists(p): PAGES.append({'raw': p, 'missing': True}); continue
    r = json.load(open(p)); PAGES.append({'raw': p, 'loadSeconds': r.get('loadSeconds'), 'fixtureErrors': r.get('fixtureErrors'), 'errors': (r.get('errors') or [])[:10], 'sets': (r.get('info') or {}).get('sets')})
    for t in r.get('tiles', []): TILE[t['id']] = t
C = json.load(open(A.cands)) if os.path.exists(A.cands) else {'tiers': {}}
HOOK = json.load(open(A.hook)) if A.hook and os.path.exists(A.hook) else None
def png(k): p = os.path.join(A.dir, k + '.png'); return p if os.path.exists(p) else None
def look(f):
    m = metrics(cv2.imread(f)); L = {k: round(float(v), 3) for k, v in m.items()}; L['v1'] = {k: bool(lo <= m[k] <= hi) for k, (lo, hi) in V1.items()}; L['v1pass'] = all(L['v1'].values()); L['v1mode'] = 'guide'; return L
def judge(tid):
    t = TILE.get(tid, {}); f = png(tid); g = t.get('gate') or {}; fails = []
    if not t: fails.append('not in the driver report')
    if not f or t.get('error') or t.get('skipped'): fails.append('not rendered: ' + str(t.get('error') or t.get('skipped') or 'frame missing')[:200])
    for k, x in g.items():
        if isinstance(x, dict) and x.get('pass') is False:
            sub = [n for n, y in x.items() if isinstance(y, dict) and y.get('pass') is False]; fails.append(k + (' (' + ', '.join(sub) + ')' if sub else ''))
    return {'id': tid, 'file': f, 'gate': g, 'extra': t.get('extra'), 'cam': t.get('cam'), 'fov': t.get('fov'), 'seconds': t.get('seconds'), 'look': look(f) if f else None, 'pass': not fails, 'fails': fails}
OUT = {'run': A.run, 'pages': PAGES, 'candidates': C.get('tiers'), 'dropped': {k: len(v) for k, v in (C.get('dropped') or {}).items()}, 'tiers': {}, 'tilt': [], 'hook': {}}
lines = ['W-SETS sheet%s: nothing pinned (LESSONS 19); the owner picks by number' % (' (run %s)' % A.run if A.run else '')]
for tier, NAME, L in TIERS:
    cands = (C.get('tiers') or {}).get(tier) or []; rows = []
    for k, cd in enumerate(cands):
        j = judge('%s_W%d' % (NAME, k + 1)); j['label'] = '%s%d' % (L, k + 1); j['candidate'] = cd; rows.append(j)
        lines.append('%s #%d %s %s (%s) size %s: %s%s' % (NAME, k + 1, cd.get('id'), (cd.get('name') or '')[:50], cd.get('creator'), cd.get('size'), 'PASS' if j['pass'] else 'FAIL ' + '; '.join(j['fails']), ' | V1 ' + ('in' if j['look'] and j['look']['v1pass'] else 'out') + ' (guide)'))
    g = judge(NAME + '_G'); g['label'] = '%s group' % L
    lines.append('%s group view (kid on the deck, candidate #1): %s' % (NAME, 'PASS' if g['pass'] else 'FAIL ' + '; '.join(g['fails'])))
    if not cands: lines.append('%s: NO CANDIDATE passed the shortlist (see the candidates json `dropped`)' % NAME)
    OUT['tiers'][tier] = {'wides': rows, 'group': g}
for tid in ('TILT_0', 'TILT_8', 'TILT_B'):
    j = judge(tid); OUT['tilt'].append(j); lines.append('%s (%s, deck tilt %s deg): %s' % (tid, (j['extra'] or {}).get('pose'), (j['extra'] or {}).get('deckTiltDeg'), 'PASS' if j['pass'] else 'FAIL ' + '; '.join(j['fails'])))
for vid in ('R1a', 'R2b', 'R3b'):
    v = ((HOOK or {}).get('variants') or {}).get(vid) or {}; mt = v.get('match') or {}; f = png(vid)
    OUT['hook'][vid] = {'file': f, 'match': mt, 'pass': bool(v.get('pass')) and bool(mt.get('pass')), 'look': look(f) if f else None}
    lines.append('hook %s regression: match maxDiff %s (max 0) -> %s' % (vid, mt.get('maxDiff'), 'PASS' if OUT['hook'][vid]['pass'] else 'FAIL ' + str(mt.get('why') or v.get('fails'))[:200]))
alltiles = [j for t in OUT['tiers'].values() for j in t['wides'] + [t['group']]] + OUT['tilt']
OUT['gatesPass'] = all(j['pass'] for j in alltiles) and all(h['pass'] for h in OUT['hook'].values()); OUT['tiles'] = len(alltiles)
lines.append('ALL GATES %s (%d set tiles + 3 hook)' % ('PASS' if OUT['gatesPass'] else 'FAIL', len(alltiles)))
# ---- the sheet: two tier blocks per row (4 tiles each: #1 #2 #3 group), then tilt (3) + hook (3); 200 x 356 per tile, <= 1600 px
TW, TH, LB = 195, 347, 46; COLS = 8; W = COLS * (TW + 4) + 4
try: F = ImageFont.truetype('DejaVuSans.ttf', 12); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 14)
except Exception: F = FB = ImageFont.load_default()
rows = [[('tier', 'mist'), ('tier', 'rain')], [('tier', 'white'), ('tier', 'gold')], [('tilt', None), ('hook', None)]]
H = 30 + len(rows) * (TH + LB + 26) + 4; S = Image.new('RGB', (W, H), (24, 24, 28)); d = ImageDraw.Draw(S)
d.text((8, 8), 'THE LAST FLOOR  W-SETS  tier decks + set candidates (nothing pinned: pick by number)' + ('   run %s' % A.run if A.run else ''), fill=(240, 240, 240), font=FB)
def put(cell, x, y, title, sub, ok, look_):
    if cell and os.path.exists(cell): im = Image.open(cell).convert('RGB').resize((TW, TH)); S.paste(im, (x, y + 18))
    else: d.rectangle([x, y + 18, x + TW, y + 18 + TH], fill=(60, 20, 20)); d.text((x + 6, y + 40), 'NOT RENDERED', fill=(255, 120, 120), font=F)
    d.rectangle([x, y, x + TW, y + 17], fill=(30, 110, 50) if ok else (150, 30, 30)); d.text((x + 4, y + 2), title, fill=(255, 255, 255), font=FB)
    yy = y + 20 + TH
    for s_ in sub[:2]: d.text((x + 2, yy), s_[:34], fill=(220, 220, 220), font=F); yy += 13
    if look_: d.text((x + 2, yy), 'L%.2f C%.2f c%.0f %s' % (look_['luma'], look_['rms_contrast'], look_['colourfulness'], 'V1 in' if look_['v1pass'] else 'V1 out (guide)'), fill=(170, 200, 255) if look_['v1pass'] else (255, 200, 120), font=F)
y = 30
for row in rows:
    x = 4
    for kind, tier in row:
        if kind == 'tier':
            T = OUT['tiers'][tier]; NAME = tier.upper()
            for j in T['wides']:
                cd = j['candidate']; put(j['file'], x, y, '%s #%s  %s' % (NAME, j['label'][1:], 'PASS' if j['pass'] else 'FAIL'), [str(cd.get('id')), ('FAIL: ' + ', '.join(j['fails'])) if j['fails'] else '%s' % (cd.get('size'),)], j['pass'], j['look']); x += TW + 4
            for _ in range(3 - len(T['wides'])): put(None, x, y, NAME + ' (no candidate)', ['shortlist empty'], False, None); x += TW + 4
            g = T['group']; put(g['file'], x, y, NAME + ' group  ' + ('PASS' if g['pass'] else 'FAIL'), ['kid on the deck (#1)', ('FAIL: ' + ', '.join(g['fails'])) if g['fails'] else 'feet in the soft top'], g['pass'], g['look']); x += TW + 4
        elif kind == 'tilt':
            for j in OUT['tilt']: put(j['file'], x, y, '%s  %s' % ((j['extra'] or {}).get('pose') or j['id'], 'PASS' if j['pass'] else 'FAIL'), ['deck tilt %s deg' % (j['extra'] or {}).get('deckTiltDeg'), ('FAIL: ' + ', '.join(j['fails'])) if j['fails'] else 'rides: local delta %s' % (((j['gate'] or {}).get('placement') or {}).get('rides') or {}).get('maxLocalDelta')], j['pass'], j['look']); x += TW + 4
        else:
            for vid, h in OUT['hook'].items(): put(h['file'], x, y, 'hook %s  %s' % (vid, 'PASS' if h['pass'] else 'FAIL'), ['match maxDiff %s (max 0)' % (h['match'] or {}).get('maxDiff')], h['pass'], h['look']); x += TW + 4
    y += TH + LB + 26
S.save(os.path.join(A.out, A.sheet)); json.dump(OUT, open(os.path.join(A.out, A.stem + '.json'), 'w'), indent=1); open(os.path.join(A.out, A.stem + '.txt'), 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines)); print('sheet', S.size)
# ---- assets/LICENSES.md: the shown candidates (ids + creators), as CANDIDATES (nothing pinned); the section between the markers is rewritten on every run
LIC = os.environ.get('SETS_LICENSES')
if LIC and os.path.exists(LIC):
    B, E = '<!-- W-SETS candidates: begin -->', '<!-- W-SETS candidates: end -->'; txt = open(LIC).read()
    rows = ['### W-SETS tier set CANDIDATES (THE LAST FLOOR; NOT pinned: shown on review/last-floor/sets-sheet.png for the owner\'s pick, LESSONS 19)',
            'Free Creator Store models found by `roblox-fetch.js --towns-discover --section setsMist|setsRain|setsWhite|setsGold`%s, digested UNTOUCHED (native studs, no recolour /' % (' (run %s)' % A.run if A.run else ''),
            'kitbash; decals, text and GUIs are never drawn, scripts never run). Licence = the Roblox Terms of Use for free Creator Store models; the store page is the record.', '',
            '| tier | # | id | name | creator | notes |', '|---|---|---|---|---|---|']
    for tier, NAME, L in TIERS:
        for k, cd in enumerate((C.get('tiers') or {}).get(tier) or []):
            rows.append('| %s | %d | %s | %s | %s | free%s; %s texty dropped, %s scripts never run |' % (NAME, k + 1, cd.get('id'), (cd.get('name') or '').replace('|', '/'), (cd.get('creator') or '?').replace('|', '/'), ' + PD flag' if cd.get('publicDomain') else '', cd.get('texty'), cd.get('scripts')))
    block = B + '\n' + '\n'.join(rows) + '\n' + E
    txt = (txt[:txt.index(B)] + block + txt[txt.index(E) + len(E):]) if B in txt and E in txt else txt.rstrip('\n') + '\n\n' + block + '\n'
    open(LIC, 'w').write(txt); print('LICENSES: W-SETS candidate rows written')
