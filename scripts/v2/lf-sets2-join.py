#!/usr/bin/env python3
"""W-SETS 2 sheet (THE LAST FLOOR; stories/last-floor/PROMPT-SETS2.md): review/last-floor/sets-sheet-2.png (<= 1600 px), sets2.json, sets2.txt.
Tiles: per tier the DRONE WIDEs (MIST: the set built from the family; RAIN / WHITE / GOLD: #1..#3, numbered for the owner's pick) + the GROUP view; the LADDER
strip (one camera offset per tier: the mean luma must RISE Mist < Rain < White < Gold, a gate); the deck-tilt strip (Gold edge + Crest's palace at lean 0 / 8 / bend);
the hook regression (R1a / R2b / R3b, match vs HOOK PREVIS 4, max diff 0). Every tile: its gate verdict (a FAIL is drawn red and named, never switched off) +
lookmetrics (V1 = GUIDE). Nothing is pinned.
  python3 scripts/v2/lf-sets2-join.py --dir art --raws art/raw-mist.json,... --cands sets2-candidates.json --hook hook-previs-sets2.json --out review/last-floor --run N
"""
import argparse, json, os, sys
import cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lookmetrics import metrics  # noqa: E402

ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--raws', required=True); ap.add_argument('--cands', required=True); ap.add_argument('--hook', default=None)
ap.add_argument('--out', default='review/last-floor'); ap.add_argument('--run', default=None); ap.add_argument('--sheet', default='sets-sheet-2.png'); ap.add_argument('--stem', default='sets2')
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
V1 = {'luma': (.38, .62), 'rms_contrast': (.17, .26), 'colourfulness': (28, 60)}
TIERS = [('mist', 'MIST'), ('rain', 'RAIN'), ('white', 'WHITE'), ('gold', 'GOLD')]
TILE, PAGES = {}, []
for p in A.raws.split(','):
    if not os.path.exists(p): PAGES.append({'raw': p, 'missing': True}); continue
    r = json.load(open(p)); PAGES.append({'raw': p, 'shard': r.get('shard'), 'loadSeconds': r.get('loadSeconds'), 'fixtureErrors': r.get('fixtureErrors'), 'errors': (r.get('errors') or [])[:10], 'sets': (r.get('info') or {}).get('sets')})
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
OUT = {'run': A.run, 'pages': PAGES, 'candidates': C.get('tiers'), 'dropped': {k: len(v) for k, v in (C.get('dropped') or {}).items()}, 'tiers': {}, 'ladder': {}, 'tilt': [], 'hook': {}}
lines = ['W-SETS 2 sheet%s: islands / light by rank / buildings on the stalk; nothing pinned (LESSONS 19); the owner picks by number' % (' (run %s)' % A.run if A.run else '')]
for tier, NAME in TIERS:
    cands = (C.get('tiers') or {}).get(tier) or []; rows = []
    wides = [(0, cands)] if tier == 'mist' else [(k, cd) for k, cd in enumerate(cands)]
    for k, cd in wides:
        j = judge('%s_W%d' % (NAME, k + 1)); j['label'] = 'set' if tier == 'mist' else '#%d' % (k + 1); j['candidate'] = cd; rows.append(j); g = j['gate']
        ids = '+'.join(str(c.get('id')) for c in cd) if tier == 'mist' else str(cd.get('id')); nm = ' + '.join('%s (%s)' % ((c.get('name') or '')[:30], c.get('creator')) for c in cd) if tier == 'mist' else '%s (%s) size %s' % ((cd.get('name') or '')[:50], cd.get('creator'), cd.get('size'))
        lines.append('%s %s %s %s: %s | stems %s, edge %s / drop %s | luma %s | V1 %s (guide)' % (NAME, j['label'], ids, nm, 'PASS' if j['pass'] else 'FAIL ' + '; '.join(j['fails']), (g.get('stems') or {}).get('share'), (g.get('edge') or {}).get('share'), (g.get('edge') or {}).get('dropShare'), j['look'] and j['look']['luma'], 'in' if j['look'] and j['look']['v1pass'] else 'out'))
    gv = judge(NAME + '_G'); gv['label'] = 'group'
    lines.append('%s group view (kid on the deck, a building close behind): %s' % (NAME, 'PASS' if gv['pass'] else 'FAIL ' + '; '.join(gv['fails'])))
    if not cands: lines.append('%s: NO CANDIDATE passed the shortlist (see the candidates json `dropped`)' % NAME)
    lad = judge('LADDER_' + NAME); OUT['ladder'][tier] = lad
    OUT['tiers'][tier] = {'wides': rows, 'group': gv, 'meanLumaWides': round(sum(j['look']['luma'] for j in rows if j['look']) / max(1, sum(1 for j in rows if j['look'])), 3) if rows else None}
lum = [(t, (OUT['ladder'][t]['look'] or {}).get('luma')) for t, _ in TIERS]; rising = all(a is not None for _, a in lum) and all(lum[i][1] < lum[i + 1][1] for i in range(3))
OUT['ladderGate'] = {'luma': dict(lum), 'rule': 'mean luma rises Mist < Rain < White < Gold (same camera offset, one sun / HDRI / exposure)', 'pass': rising}
lines.append('LIGHT LADDER mean luma: ' + ' < '.join('%s %s' % (t.upper(), v) for t, v in lum) + ' -> ' + ('PASS (rising)' if rising else 'FAIL (not rising)'))
lines.append('wides mean luma per tier: ' + ', '.join('%s %s' % (t.upper(), OUT['tiers'][t]['meanLumaWides']) for t, _ in TIERS))
for t, _ in TIERS:
    j = OUT['ladder'][t]; lines.append('LADDER %s: %s' % (t.upper(), 'PASS' if j['pass'] else 'FAIL ' + '; '.join(j['fails'])))
for tid in ('TILT_0', 'TILT_8', 'TILT_B'):
    j = judge(tid); OUT['tilt'].append(j); g = j['gate']; lines.append('%s (%s, deck tilt %s deg): %s | tub cover %s, kid cover %s' % (tid, (j['extra'] or {}).get('pose'), (j['extra'] or {}).get('deckTiltDeg'), 'PASS' if j['pass'] else 'FAIL ' + '; '.join(j['fails']), (g.get('tub') or {}).get('coverage'), (g.get('kid') or {}).get('coverage')))
for vid in ('R1a', 'R2b', 'R3b'):
    v = ((HOOK or {}).get('variants') or {}).get(vid) or {}; mt = v.get('match') or {}; f = png(vid)
    OUT['hook'][vid] = {'file': f, 'match': mt, 'pass': bool(v.get('pass')) and bool(mt.get('pass')), 'look': look(f) if f else None}
    lines.append('hook %s regression: match maxDiff %s (max 0) -> %s' % (vid, mt.get('maxDiff'), 'PASS' if OUT['hook'][vid]['pass'] else 'FAIL ' + str(mt.get('why') or v.get('fails'))[:200]))
alltiles = [j for t in OUT['tiers'].values() for j in t['wides'] + [t['group']]] + list(OUT['ladder'].values()) + OUT['tilt']
OUT['gatesPass'] = all(j['pass'] for j in alltiles) and all(h['pass'] for h in OUT['hook'].values()) and rising; OUT['tiles'] = len(alltiles)
lines.append('ALL GATES %s (%d set tiles + ladder rise + 3 hook)' % ('PASS' if OUT['gatesPass'] else 'FAIL', len(alltiles)))
# ---- the sheet: 3 rows x 9 tiles (170 x 302), <= 1600 px
TW, TH, LB = 170, 302, 46; COLS = 9; W = COLS * (TW + 4) + 4
try: F = ImageFont.truetype('DejaVuSans.ttf', 11); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 12)
except Exception: F = FB = ImageFont.load_default()
cells = []
def wide_cells(tier):
    NAME = tier.upper(); T = OUT['tiers'][tier]; out = []
    for j in T['wides']:
        cd = j['candidate']; idl = '+'.join(str(c.get('id')) for c in cd) if tier == 'mist' else str(cd.get('id'))
        out.append((j['file'], '%s %s  %s' % (NAME, j['label'], 'PASS' if j['pass'] else 'FAIL'), [idl, ('FAIL: ' + ', '.join(j['fails'])) if j['fails'] else 'stems %s edge %s' % ((j['gate'].get('stems') or {}).get('share'), (j['gate'].get('edge') or {}).get('share'))], j['pass'], j['look']))
    for _ in range((1 if tier == 'mist' else 3) - len(T['wides'])): out.append((None, NAME + ' (no candidate)', ['shortlist empty'], False, None))
    g = T['group']; out.append((g['file'], NAME + ' group  ' + ('PASS' if g['pass'] else 'FAIL'), ['kid on the deck', ('FAIL: ' + ', '.join(g['fails'])) if g['fails'] else 'a building close behind'], g['pass'], g['look'])); return out
for t, _ in TIERS: cells += wide_cells(t)
for t, _ in TIERS: j = OUT['ladder'][t]; cells.append((j['file'], 'ladder %s  %s' % (t.upper(), 'PASS' if j['pass'] and rising else 'FAIL'), ['same camera offset', ('FAIL: ' + ', '.join(j['fails'])) if j['fails'] else 'mean luma %s' % ((j['look'] or {}).get('luma'))], j['pass'] and rising, j['look']))
for j in OUT['tilt']: cells.append((j['file'], '%s  %s' % ((j['extra'] or {}).get('pose') or j['id'], 'PASS' if j['pass'] else 'FAIL'), ['deck tilt %s deg' % (j['extra'] or {}).get('deckTiltDeg'), ('FAIL: ' + ', '.join(j['fails'])) if j['fails'] else 'tub + kid ride the deck'], j['pass'], j['look']))
for vid, h in OUT['hook'].items(): cells.append((h['file'], 'hook %s  %s' % (vid, 'PASS' if h['pass'] else 'FAIL'), ['match maxDiff %s (max 0)' % (h['match'] or {}).get('maxDiff')], h['pass'], h['look']))
NR = (len(cells) + COLS - 1) // COLS; H = 30 + NR * (TH + LB + 24) + 4; S = Image.new('RGB', (W, H), (24, 24, 28)); d = ImageDraw.Draw(S)
d.text((8, 8), 'THE LAST FLOOR  W-SETS 2  islands / light by rank / buildings on the stalk (nothing pinned: pick by number)' + ('   run %s' % A.run if A.run else ''), fill=(240, 240, 240), font=FB)
for i, (f, title, sub, ok, lk) in enumerate(cells):
    x = 4 + (i % COLS) * (TW + 4); y = 30 + (i // COLS) * (TH + LB + 24)
    if f and os.path.exists(f): S.paste(Image.open(f).convert('RGB').resize((TW, TH)), (x, y + 17))
    else: d.rectangle([x, y + 17, x + TW, y + 17 + TH], fill=(60, 20, 20)); d.text((x + 6, y + 40), 'NOT RENDERED', fill=(255, 120, 120), font=F)
    d.rectangle([x, y, x + TW, y + 16], fill=(30, 110, 50) if ok else (150, 30, 30)); d.text((x + 3, y + 2), title[:28], fill=(255, 255, 255), font=FB)
    yy = y + 19 + TH
    for s_ in sub[:2]: d.text((x + 2, yy), s_[:31], fill=(220, 220, 220), font=F); yy += 13
    if lk: d.text((x + 2, yy), 'L%.2f C%.2f c%.0f %s' % (lk['luma'], lk['rms_contrast'], lk['colourfulness'], 'V1 in' if lk['v1pass'] else 'V1 out'), fill=(170, 200, 255) if lk['v1pass'] else (255, 200, 120), font=F)
assert S.size[0] <= 1600 and S.size[1] <= 1600, S.size
S.save(os.path.join(A.out, A.sheet)); json.dump(OUT, open(os.path.join(A.out, A.stem + '.json'), 'w'), indent=1); open(os.path.join(A.out, A.stem + '.txt'), 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines)); print('sheet', S.size)
# ---- assets/LICENSES.md: the shown candidates (ids + creators), as CANDIDATES (nothing pinned); the section between the markers is rewritten on every run
LIC = os.environ.get('SETS_LICENSES')
if LIC and os.path.exists(LIC):
    B, E = '<!-- W-SETS 2 candidates: begin -->', '<!-- W-SETS 2 candidates: end -->'; txt = open(LIC).read()
    rows = ['### W-SETS 2 tier set CANDIDATES (THE LAST FLOOR; NOT pinned: shown on review/last-floor/sets-sheet-2.png for the owner\'s pick, LESSONS 19)',
            'Free Creator Store models found by `roblox-fetch.js --towns-discover --section setsMist2|setsRain2|setsWhite2|setsGold2`%s, digested UNTOUCHED (native studs, no recolour /' % (' (run %s)' % A.run if A.run else ''),
            'kitbash; decals, text and GUIs are never drawn, scripts never run). Licence = the Roblox Terms of Use for free Creator Store models; the store page is the record.', '',
            '| tier | # | id | name | creator | notes |', '|---|---|---|---|---|---|']
    for tier, NAME in TIERS:
        for k, cd in enumerate((C.get('tiers') or {}).get(tier) or []):
            rows.append('| %s | %d | %s | %s | %s | free%s; %s texty dropped, %s scripts never run |' % (NAME, k + 1, cd.get('id'), (cd.get('name') or '').replace('|', '/'), (cd.get('creator') or '?').replace('|', '/'), ' + PD flag' if cd.get('publicDomain') else '', cd.get('texty'), cd.get('scripts')))
    block = B + '\n' + '\n'.join(rows) + '\n' + E
    txt = (txt[:txt.index(B)] + block + txt[txt.index(E) + len(E):]) if B in txt and E in txt else txt.rstrip('\n') + '\n\n' + block + '\n'
    open(LIC, 'w').write(txt); print('LICENSES: W-SETS 2 candidate rows written')
