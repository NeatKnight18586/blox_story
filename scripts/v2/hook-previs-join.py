#!/usr/bin/env python3
"""scripts/v2/hook-previs-join.py — HOOK PREVIS join (SEA-ROPE rows 1-18 = PICTURE_LOCK F1-F4).
Reads the shard reports (<dir>/hp-*.json) + frames (<dir>/R<row><a|b|c>.png), gates EVERY variant, auto-picks one per row, writes:
  review/sea-rope/hook-previs.png (+ -2, -3: pages <= 1600 px): per row the picked variant large + the 2 alternates small, row #, VO line, MUST SEE, numbers (owner overrides by id)
  review/sea-rope/hook-previs.json: every variant's numbers + verdict, the picks, the sequence rules, the preflight gaps, ok (true only when EVERY row passes)
GATES per variant (LESSONS 2): rendered; shot kit pass (silhouette >= 25 % (>= 8 % spectacle wides, with the anchor >= 1/6 of the frame height + >= 90 % unoccluded), >= 90 % unoccluded,
  camera >= 2 studs from geometry, deoccluder solved); V1 luma 0.38-0.62 (scripts/v2/lookmetrics.py band); no black / empty frame (luma > .06, spread > .03).
ROW passes = its pick passes + its size differs from the previous pick + no PREFLIGHT gap (a MUST SEE the engine cannot show today: hook-shots.json `gap`) + every character >= 1/6 (story beats).
  python3 scripts/v2/hook-previs-join.py --dir renders/hpj --shots stories/sea-rope/hook-shots.json --cues stories/sea-rope/cues.json --out review/sea-rope
"""
import argparse, glob, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--shots', default='stories/sea-rope/hook-shots.json'); ap.add_argument('--cues', default='stories/sea-rope/cues.json'); ap.add_argument('--out', default='review/sea-rope')
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
try: F = ImageFont.load_default(size=15); FS = ImageFont.load_default(size=12)
except TypeError: F = FS = ImageFont.load_default()
HS = json.load(open(A.shots)); CU = json.load(open(A.cues)); VO = {l['line']: l['text'] for l in CU['lines']}
R, cast, errs = {}, [], []
for f in sorted(glob.glob(os.path.join(A.dir, 'hp-*.json'))):
    d = json.load(open(f)); R.update(d.get('frames') or {}); cast.append(d.get('cast')); errs += d.get('errors') or []
LUMA = (.38, .62)
def img(k):
    p = os.path.join(A.dir, k + '.png'); return Image.open(p).convert('RGB') if os.path.exists(p) else None
def size_of(r, v):   # the size class: DRONE_WIDE W, TOPDOWN XW, GROUP M; CLOSE / DETAIL by the measured subject share (>= 30 % of the frame = ECU, else CU)
    t = v['type']
    if t in ('DRONE_WIDE', 'TOPDOWN', 'GROUP'): return {'DRONE_WIDE': 'W', 'TOPDOWN': 'XW', 'GROUP': 'M'}[t]
    sil = (((r or {}).get('shot') or {}).get('m') or {}).get('sil') or 0
    return 'ECU' if sil >= .30 else 'CU'
V = {}
for row in HS['rows']:
    for k, v in enumerate(row['variants']):
        vid = 'R%02d%s' % (row['row'], 'abc'[k]); r = R.get(vid) or {}; sh = r.get('shot') or {}; m = sh.get('m') or {}; fails = []
        im = img(vid); luma = spread = None
        if not r.get('rendered') or im is None: fails.append('not rendered: ' + str(r.get('error') or 'frame missing')[:160])
        else:
            a = np.asarray(im, dtype=np.float32) / 255; L = .299 * a[..., 0] + .587 * a[..., 1] + .114 * a[..., 2]; luma, spread = float(L.mean()), float(L.std())
            if luma < .06 or spread < .03: fails.append('black / empty frame (luma %.2f, spread %.2f)' % (luma, spread))
            elif not (LUMA[0] <= luma <= LUMA[1]): fails.append('V1 luma %.2f outside %.2f-%.2f' % (luma, *LUMA))
        pe = ((r.get('pieceRep') or {}).get('errors')) or []
        if pe: fails += ['hook piece: ' + e_ for e_ in pe]   # a piece that could not be built is a FAIL naming it (never a stand-in)
        if not sh: fails.append('no shot-kit report')
        elif not sh.get('pass'): fails += sh.get('fails') or ['shot gate failed']
        V[vid] = {'row': row['row'], 'v': 'abc'[k], 'type': v['type'], 'subjects': v['subjects'], 'anchor': v.get('anchor'), 'angle': v.get('angle'), 'move': (v.get('move') or {}).get('kind'), 'beat': v.get('beat'),
                  'size': size_of(r, v), 'luma': None if luma is None else round(luma, 3), 'sil': m.get('sil'), 'unocc': m.get('unocc'), 'clear': m.get('clear'), 'anchorH': m.get('anchorH'), 'chars': m.get('chars'),
                  'slide': (sh.get('solve') or {}).get('slide'), 'group': ([{'id': e_['id'], 'face': e_.get('face'), 'body': e_.get('unocc'), 'cut': e_.get('cut')} for e_ in (m.get('each') or [])] if sh.get('group') else None), 'depths': m.get('depths') if sh.get('group') else None, 'pieces': r.get('pieces'), 'pieceReport': (r.get('pieceRep') or {}).get('report'), 'pass': not fails, 'fails': fails, 'score': (sh.get('score') or 0) + (1 if not fails else 0)}
# auto-pick (the same rule as engine/shotkit.js pickVariants): the best passing variant whose size differs from the previous pick
picks, prev = [], None
for row in HS['rows']:
    vs = [V['R%02d%s' % (row['row'], c)] | {'id': 'R%02d%s' % (row['row'], c)} for c in 'abc'[:len(row['variants'])]]
    ok = [x for x in vs if x['pass']]; pool = [x for x in ok if x['size'] != prev] or ok or vs; best = max(pool, key=lambda x: x['score'])
    why = []
    if not best['pass']: why += best['fails']
    if best['size'] == prev: why.append('same size %s as the previous row' % prev)
    if row.get('gap'): why.append('PREFLIGHT gap: ' + row['gap'])
    picks.append({'row': row['row'], 'pick': best['id'], 'size': best['size'], 'pass': not why, 'why': why}); prev = best['size']
G = {'variants': V, 'picks': picks, 'cast': cast[0] if cast else None, 'errors': errs[:10], 'gaps': {r['row']: r['gap'] for r in HS['rows'] if r.get('gap')},
     'rows_pass': sum(p['pass'] for p in picks), 'rows': len(picks), 'ok': all(p['pass'] for p in picks) and len(picks) == 18}
json.dump(G, open(os.path.join(A.out, 'hook-previs.json'), 'w'), indent=1)
# ---- sheet: 2 columns x 3 rows of row blocks per page (1600 x 1500): picked 270 x 480 + 2 alternates 135 x 240 + text -------------------------------------------------------------
def tile(im, w, h):
    t = Image.new('RGB', (w, h), (40, 40, 44))
    if im is None: ImageDraw.Draw(t).text((6, h // 2), 'NOT RENDERED', fill=(255, 90, 90), font=FS); return t
    im = im.copy(); im.thumbnail((w, h)); t.paste(im, ((w - im.width) // 2, (h - im.height) // 2)); return t
def wrap(s, n):
    out, line = [], ''
    for w in str(s).split():
        if len(line) + len(w) + 1 > n: out.append(line); line = w
        else: line = (line + ' ' + w).strip()
    return out + ([line] if line else [])
pages = [picks[i:i + 6] for i in range(0, len(picks), 6)]
for pi, pg in enumerate(pages):
    S = Image.new('RGB', (1600, 1500), (24, 24, 28)); d = ImageDraw.Draw(S)
    d.text((8, 4), 'SEA-ROPE HOOK PREVIS (F1-F4, rows %d-%d): picked variant large + alternates small; override by id (e.g. R04b). Green = pass, red = fail. Shot kit + real cast, dusk / night.' % (pg[0]['row'], pg[-1]['row']), fill=(255, 255, 255), font=FS)
    for bi, p in enumerate(pg):
        x0, y0 = (bi % 2) * 800, 22 + (bi // 2) * 492; row = next(r for r in HS['rows'] if r['row'] == p['row']); col = (120, 235, 140) if p['pass'] else (255, 90, 90)
        S.paste(tile(img(p['pick']), 270, 480), (x0 + 4, y0)); d.rectangle([x0 + 4, y0, x0 + 274, y0 + 480], outline=col, width=3)
        alts = [c for c in 'abc' if 'R%02d%s' % (p['row'], c) != p['pick']]
        for j, c in enumerate(alts):
            vid = 'R%02d%s' % (p['row'], c); v = V[vid]; S.paste(tile(img(vid), 120, 213), (x0 + 280 + j * 124, y0)); d.rectangle([x0 + 280 + j * 124, y0 + 196, x0 + 400 + j * 124, y0 + 213], fill=(0, 0, 0))
            d.text((x0 + 283 + j * 124, y0 + 198), '%s %s %s' % (vid, v['size'], 'ok' if v['pass'] else 'FAIL'), fill=(120, 235, 140) if v['pass'] else (255, 90, 90), font=FS)
        v = V[p['pick']]; tx, ty = x0 + 280, y0 + 220
        lines = ['ROW %d  pick %s  %s %s  %s' % (p['row'], p['pick'], v['type'], v['size'], 'PASS' if p['pass'] else 'FAIL'), 'subjects: ' + ', '.join(v['subjects']) + (('  anchor ' + v['anchor']) if v['anchor'] else ''),
                 'move %s  yaw %s el %s' % (v['move'], (v['angle'] or {}).get('yaw'), (v['angle'] or {}).get('el')),
                 'sil %s  unocc %s  clear %s  luma %s' % (*(('%.0f%%' % (100 * v[k])) if isinstance(v[k], (int, float)) else '-' for k in ('sil', 'unocc')), v['clear'], v['luma']),
                 ('GROUP RULE: ' + ' '.join('%s face %.0f%% body %.0f%%%s' % (e_['id'], 100 * (e_['face'] or 0), 100 * (e_['body'] or 0), ' CUT' if e_['cut'] else '') for e_ in v['group']) + ' depth ' + str(v['depths'])) if v['group'] else 'piece: ' + str(v['pieces']),
                 ('anchor %.0f%% of height' % (100 * v['anchorH'])) if isinstance(v['anchorH'], (int, float)) else ('chars ' + ', '.join('%s %.0f%%' % (n, 100 * h) for n, h in (v['chars'] or {}).items()))]
        lines += ['VO: ' + s for s in wrap(VO.get(p['row'], ''), 70)][:2] + ['MUST SEE: ' + s for s in wrap(row['must'], 62)][:3] + ['! ' + s for w in p['why'] for s in wrap(w, 70)][:5]
        for k, s in enumerate(lines): d.text((tx, ty + k * 16), s, fill=col if k == 0 or s.startswith('!') else (230, 230, 230), font=FS)
    S.save(os.path.join(A.out, 'hook-previs.png' if pi == 0 else 'hook-previs-%d.png' % (pi + 1)))
for p in picks: print(('PASS ' if p['pass'] else 'FAIL ') + 'row %d %s %s' % (p['row'], p['pick'], p['size']), '; '.join(p['why'])[:300])
print('rows passing %d / %d; ok %s' % (G['rows_pass'], G['rows'], G['ok']))
sys.exit(0 if G['ok'] else 1)
