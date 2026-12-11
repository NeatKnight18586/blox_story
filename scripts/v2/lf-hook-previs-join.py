#!/usr/bin/env python3
"""scripts/v2/lf-hook-previs-join.py — HOOK PREVIS join (THE LAST FLOOR, PICTURE_LOCK rows 1-3; the sea-rope previs format: scripts/v2/hook-previs-join.py).
Reads the driver report (scripts/v2/lf-hook-previs.js --json) + the frames (<dir>/<id>.png at the SYNC frame, <dir>/<id>_m0|1|2.png = the motion strip u 0 / .5 / 1),
gates EVERY variant and writes:
  review/last-floor/hook-previs.png (<= 1600 px): one band per picture-lock row: the variants a/b/c (sync frame) + the motion strip of every variant that moves,
      labelled with row #, shot type, SYNC word, placeholder time, the gate dot (green PASS / red FAIL) and the numbers; tile ids only in corner badges (no labels on people)
  review/last-floor/hook-previs.json: per variant the gates + numbers + lookmetrics (V1 = GUIDE), the strips, the R1a MATCH gate, the sequence rule, ok
  review/last-floor/hookprevis.txt: PASS / FAIL lines per variant and per row (like sea-rope)
VARIANT passes = rendered + every fixture gate (tile: vis / clear / kcloud / kit / white + row-1 hero / top / haze / lens, row-2 face / hero, row-3 townTiny / nearStalk / drop)
  + every strip frame's gates (clearance, K-CLOUD, white-out, the hero's head in frame on rows 1-2) + (R1a) MATCH vs the HOOK-WORLD-3 farm tile (max channel diff <= 2/255).
ROW passes = at least one variant passes and its size class differs from the previous row's (DRONE WIDE W, CLOSE CU).
  python3 scripts/v2/lf-hook-previs-join.py --dir renders/lfhp --raw review/last-floor/hook-previs-raw.json --match review/last-floor/hookworld3-tiles/R1a.png --out review/last-floor
HOOK PREVIS 2 (sharded farm): --raw a,b,c (one raw JSON per shard; merged) --log a,b,c (a shard whose raw JSON is missing is rebuilt from its own log) --name 2
  (writes hook-previs-2.png / .json + hookprevis-2.txt). A strip frame's dot is green only when the frame's own gates pass AND its variant passes every gate
  (the PREVIS 1 sheet showed green strips under failed variants). Row-2 insert gates: placement (the planned stem id), groundBelow; row-3 v2: townTiny (W1 out of
  frame or <= .06), cloudShadow, nearStalk, drop. lookmetrics on every tile (strip frames included; V1 = guide).
"""
import argparse, json, os, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lookmetrics import metrics  # noqa: E402

ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--raw', required=True); ap.add_argument('--shots', default='stories/last-floor/hook-shots.json')
ap.add_argument('--match', default='review/last-floor/hookworld3-tiles/R1a.png'); ap.add_argument('--out', default='review/last-floor'); ap.add_argument('--log', default=None)
ap.add_argument('--name', default=''); ap.add_argument('--run', default=None)
# PREVIS 4: --only = the variants on this sheet (the rest of the plan's variants are not shown or judged: rows 1-2 are approved, only R1a + R2b re-render);
# --matches id=frame,... = REGRESSION matches (each variant's frame vs its approved farm tile, max channel diff <= --matchMax); --ab tagA=file,tagB=file,... = the
# colour A/B strip (before / after at the same view, the colour lab's tiles) drawn under row 3 with each tile's ground F from --abjson (the lab's colour-lab.json)
ap.add_argument('--only', default=None); ap.add_argument('--matches', default=None); ap.add_argument('--matchMax', type=int, default=2); ap.add_argument('--ab', default=None); ap.add_argument('--abjson', default=None)
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True); SUF = '-' + A.name if A.name else ''
V1 = {'luma': (.38, .62), 'rms_contrast': (.17, .26), 'colourfulness': (28, 60)}
def from_log(path):   # a run cut off by the job timeout writes no raw JSON: rebuild it from the driver's log lines (the gate objects are whole; extras may be cut)
    import re; raw = {'tiles': [], 'strips': [], 'pages': [], 'fromLog': path}; dec = json.JSONDecoder()
    for ln in open(path):
        m = re.match(r'^(R\d\w|FREF) gate (PASS|FAIL) (.*)', ln)
        if m:
            s = m.group(3); g, j = dec.raw_decode(s, s.index('"gate":') + 7); t = {'id': m.group(1), 'gate': g}
            try: t['extra'] = dec.raw_decode(s, s.index('"extra":', j) + 8)[0]
            except Exception: t['extra'] = {'cut': 'log line truncated'}
            raw['tiles'].append(t); continue
        m = re.match(r'^ (R\d\w) strip u=([\d.]+) (PASS|FAIL)(.*)', ln)
        if m:
            u = float(m.group(2)); u = int(u) if u in (0, 1) else u
            try: g = json.loads(m.group(4).strip()) if m.group(3) == 'FAIL' else {'log': {'pass': True}}
            except Exception: g = {'log': {'pass': m.group(3) == 'PASS'}}
            raw['strips'].append({'id': m.group(1), 'u': u, 'gate': g})
    return raw
HS = json.load(open(A.shots))
def load_raws():   # one or more shard reports (comma-separated); a shard with no raw JSON (cut off) is rebuilt from its log when its log is given
    raws = [r for r in (A.raw or '').split(',') if r and r != 'none']; logs = [l for l in (A.log or '').split(',') if l]; out = {'tiles': [], 'strips': [], 'pages': [], 'errors': [], 'shards': []}
    for r in raws:
        if os.path.exists(r): R = json.load(open(r)); out['shards'].append({'raw': r})
        else: continue
        for k in ('tiles', 'strips', 'pages', 'errors'): out[k] += R.get(k, [])
    have = {os.path.basename(r).replace('raw-', '').replace('.json', '') for r in raws if os.path.exists(r)}
    for l in logs:
        tag = os.path.basename(l).replace('log-', '').replace('.txt', '')
        if (tag in have or (len(raws) == 1 and os.path.exists(raws[0]))) or not os.path.exists(l): continue
        R = from_log(l); out['shards'].append({'fromLog': l}); out['fromLog'] = (out.get('fromLog') + ',' if out.get('fromLog') else '') + l
        for k in ('tiles', 'strips'): out[k] += R[k]
    return out
RAW = load_raws(); TILE = {t['id']: t for t in RAW['tiles']}; STRIP = {}
for s in RAW['strips']: STRIP.setdefault(s['id'], {})[s['u']] = s
SIZE = {'DRONE_WIDE': 'W', 'CLOSE': 'CU', 'GROUP': 'M', 'DETAIL': 'ECU', 'TOPDOWN': 'XW'}
def png(k): p = os.path.join(A.dir, k + '.png'); return p if os.path.exists(p) else None
def look(f):
    m = metrics(cv2.imread(f)); L = {k: round(float(v), 3) for k, v in m.items()}; L['v1'] = {k: bool(lo <= m[k] <= hi) for k, (lo, hi) in V1.items()}; L['v1pass'] = all(L['v1'].values()); L['v1mode'] = 'guide'; return L
ONLY = A.only.split(',') if A.only else None
MATCHES = dict(x.split('=', 1) for x in A.matches.split(',')) if A.matches else {'R1a': A.match}
if ONLY:
    for row in HS['rows']: row['variants'] = [v for v in row['variants'] if v['id'] in ONLY]
def match(a, b):
    if not a or not b or not os.path.exists(b): return {'pass': False, 'why': 'missing frame ' + str(b if a else a)}
    x = np.asarray(Image.open(a).convert('RGB')).astype(int); y = np.asarray(Image.open(b).convert('RGB')).astype(int)
    if x.shape != y.shape: return {'pass': False, 'why': 'size %s vs %s' % (x.shape, y.shape)}
    d = np.abs(x - y); return {'against': b, 'maxDiff': int(d.max()), 'meanDiff': round(float(d.mean()), 4), 'over2': int((d > 2).sum()), 'max': A.matchMax, 'pass': bool(d.max() <= A.matchMax)}
OUT = {'plan': A.shots, 'fromLog': RAW.get('fromLog'), 'pages': [{k: p.get(k) for k in ('rows', 'query', 'loadSeconds', 'fixtureErrors')} | {'aerial': (p.get('info') or {}).get('aerial'), 'farland': (p.get('info') or {}).get('farland'), 'leaf1': (p.get('info') or {}).get('leaf1'), 'hdri': (p.get('info') or {}).get('hdri')} for p in RAW['pages']],
       'errors': RAW.get('errors', [])[:12], 'variants': {}, 'rows': []}
lines, prev = [], None
for row in HS['rows']:
    vs = []
    for v in row['variants']:
        t = TILE.get(v['id'], {}); f = png(v['id']); g = t.get('gate') or {}; fails = []
        if not t: fails.append('not in the driver report (a frame on disk alone is never a pass)')
        elif not g: fails.append('no gates in the driver report')
        if not f or t.get('error') or t.get('skipped'): fails.append('not rendered: ' + str(t.get('error') or t.get('skipped') or 'frame missing')[:200])
        fails += [k for k, x in g.items() if isinstance(x, dict) and x.get('pass') is False]
        strip = None
        if v['move']['kind'] != 'static':
            strip = []
            for k, u in enumerate([0, .5, 1]):
                s = (STRIP.get(v['id']) or {}).get(u) or {}; sf = png('%s_m%d' % (v['id'], k)); sg = s.get('gate') or {}
                sl = look(sf) if sf else None; bad = [n for n, x in sg.items() if isinstance(x, dict) and x.get('pass') is False]
                if not sf: bad.append('not rendered')
                elif not sg: bad.append('no gates in the driver report')
                strip.append({'u': u, 'file': sf, 'gate': sg, 'fails': bad, 'look': sl, 'cam': s.get('cam'), 'fov': s.get('fov')}); fails += ['strip u=%s: %s' % (u, b) for b in bad]
            for sfr in strip: sfr['dotPass'] = not sfr['fails']   # set again below, once the variant's own verdict is known
        mt = match(f, MATCHES[v['id']]) if v['id'] in MATCHES else None
        if mt is not None and not mt['pass']: fails.append('MATCH vs the approved %s: %s' % (v['id'], mt.get('maxDiff', mt.get('why'))))
        rec = {'row': row['row'], 'type': row['type'], 'size': SIZE[row['type']], 'move': v['move'], 'note': v['note'], 'u': t.get('u'), 'gate': g, 'extra': t.get('extra'), 'cam': t.get('cam'), 'fov': t.get('fov'),
               'look': look(f) if f else None, 'strip': strip, 'match': mt, 'pass': not fails, 'fails': fails, 'seconds': t.get('seconds')}
        if strip:
            for sfr in strip: sfr['dotPass'] = rec['pass'] and not sfr['fails']   # the strip shows the VARIANT's verdict (+ its own frame gates)
        OUT['variants'][v['id']] = rec; vs.append((v['id'], rec))
        lines.append('%s %s row %d %s %s %s' % ('PASS' if rec['pass'] else 'FAIL', v['id'], row['row'], rec['size'], v['move']['kind'], '; '.join(fails)))
    ok = [i for i, r in vs if r['pass']]; size = SIZE[row['type']]; why = []
    if not ok: why.append('no variant passes')
    if size == prev: why.append('same size %s as the previous row' % size)
    OUT['rows'].append({'row': row['row'], 'type': row['type'], 'size': size, 'sync': row['sync'], 'vo': row['vo'], 'passing': ok, 'pass': not why, 'why': why}); prev = size
    lines.append('%s ROW %d %s (%s) passing: %s %s' % ('PASS' if not why else 'FAIL', row['row'], row['type'], size, ','.join(ok) or '-', '; '.join(why)))
# PREVIS 3: the FACE REFERENCE tile (hook-shots.json faceGate): the calibration of the row-2 face gate; a failed / missing reference fails row 2 (the gate stays ON)
FG = HS.get('faceGate'); FREF = None
if FG:
    fid = FG['ref']['tile']; t = TILE.get(fid, {}); f = png(fid); g = t.get('gate') or {}; fails = [k for k, x in g.items() if isinstance(x, dict) and x.get('pass') is False]
    if not t or not f: fails.append('not rendered')
    fr = g.get('faceRef') or {}
    FREF = {'id': fid, 'file': f, 'gate': g, 'extra': t.get('extra'), 'cam': t.get('cam'), 'fov': t.get('fov'), 'look': look(f) if f else None, 'reference': fr.get('stored', fr.get('unoccluded')), 'live': fr.get('unoccluded'),
            'margin': FG['margin'], 'line': fr.get('line'), 'spread': fr.get('spread'), 'stored': FG.get('reference'), 'pass': not fails, 'fails': fails}
    OUT['faceRef'] = FREF
    lines.insert(0, '%s %s face reference: unoccluded %s (with torso %s), off-lens %s deg, spread %s-%s; margin %s -> row-2 pass line %s%s' % ('PASS' if FREF['pass'] else 'FAIL', fid, fr.get('unoccluded'), fr.get('unoccludedWithTorso'), fr.get('offLensDeg'),
                 (fr.get('spread') or {}).get('min'), (fr.get('spread') or {}).get('max'), FG['margin'], fr.get('line'), ('' if FREF['pass'] else ' ; ' + '; '.join(fails))))
    for R in OUT['rows']:
        if R['row'] == 2 and not FREF['pass']: R['why'].append('face reference %s failed' % fid); R['pass'] = False
OUT['ok'] = all(r['pass'] for r in OUT['rows']); lines.append('rows passing %d / %d; ok %s' % (sum(r['pass'] for r in OUT['rows']), len(OUT['rows']), OUT['ok']))
OUT['run'] = A.run; OUT['shards'] = RAW.get('shards')
json.dump(OUT, open(os.path.join(A.out, 'hook-previs%s.json' % SUF), 'w'), indent=1); open(os.path.join(A.out, 'hookprevis%s.txt' % SUF), 'w').write('\n'.join(lines) + '\n')
# ---- the sheet: 1600 wide, one band per row: variants 200 x 356, strip frames 100 x 178 ------------------------------------------------------------------------
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 14); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10)
except Exception: F = FS = ImageFont.load_default()
VW, VH, SW, SH, BH = 200, 356, 100, 178, 476
AB = [x.split('=', 1) for x in A.ab.split(',')] if A.ab else []; ABH = 300 if AB else 0
S = Image.new('RGB', (1600, 34 + BH * len(HS['rows']) + ABH), (22, 22, 26)); d = ImageDraw.Draw(S)
d.text((8, 8), 'THE LAST FLOOR - HOOK PREVIS%s rows 1-3: variants at the SYNC frame (large) + motion strips u 0/.5/1 (small). Dot: green = every gate PASS, red = FAIL. Times = PLACEHOLDER VO.' % (' ' + A.name if A.name else '') + ('  [some gates rebuilt from a farm log: shard cut off]' if RAW.get('fromLog') else '') + ('  run %s' % A.run if A.run else ''), fill=(255, 255, 255), font=F)
def put(f, x, y, w, h, badge, col):
    if f: im = Image.open(f).convert('RGB'); im.thumbnail((w, h)); S.paste(im, (x + (w - im.width) // 2, y + (h - im.height) // 2))
    else: d.rectangle([x, y, x + w, y + h], fill=(50, 50, 56)); d.text((x + 6, y + h // 2), 'NOT RENDERED', fill=(255, 90, 90), font=FS)
    d.rectangle([x + 3, y + 3, x + 7 + 7 * len(badge), y + 17], fill=(0, 0, 0)); d.text((x + 5, y + 4), badge, fill=(255, 255, 255), font=FS)
    if col: d.ellipse([x + w - 16, y + 4, x + w - 4, y + 16], fill=col)
def num(r):
    g, e = r['gate'], r.get('extra') or {}; s = []
    if 'vis' in g: s.append('cov %.2f un %.2f' % (g['vis']['coverage'], g['vis']['unoccluded']))
    if 'hero' in g: s.append('hero H %.2f' % g['hero']['screenH'])
    if 'face' in g: s.append('face %s off %s un %s/%s' % ('ok' if g['face'].get('pass') else 'NO', g['face'].get('offLensDeg'), g['face'].get('unoccluded'), g['face'].get('unoccludedWithTorso')))
    if 'face' in g and g['face'].get('line') is not None: s[-1] = 'face %s %s>=%s off%s' % ('ok' if g['face'].get('pass') else 'NO', g['face'].get('unoccluded'), g['face'].get('line'), g['face'].get('offLensDeg'))   # (ref + margin on the FREF tile)
    if 'armBark' in g: s.append('arm-bark min %s %s' % (g['armBark'].get('armsMin'), 'ok' if g['armBark'].get('pass') else 'NO'))
    if 'groundColour' in g: s.append('ground F %s (>= %s) %s' % (g['groundColour'].get('F'), g['groundColour'].get('min'), 'ok' if g['groundColour'].get('pass') else 'NO'))
    if 'gap' in g: s.append('gap %s decks %s' % (g['gap'].get('decks'), 'ok' if g['gap'].get('pass') else 'NO'))
    if 'placement' in g: s.append('stem %s %s' % (g['placement'].get('got'), 'ok' if g['placement'].get('pass') else 'NO (plan ' + str(g['placement'].get('want')) + ')'))
    if 'groundBelow' in g: s.append('ground low3 %s' % g['groundBelow'].get('lowerThird'))
    if 'cloudShadow' in g: s.append('cloud shadow %s' % g['cloudShadow'].get('shadowShare'))
    if 'haze' in g and 'bottomRatio' in g['haze']: s.append('haze b%.2f t%.2f' % (g['haze']['bottomRatio'], g['haze']['topRatio']))
    if 'townTiny' in g: s.append('town ' + ('out of frame' if g['townTiny'].get('out') else '%.3f' % g['townTiny']['screenH']))
    if 'nearStalk' in g: s.append('near %s' % g['nearStalk'].get('ratio'))
    if 'drop' in g: s.append('drop %.2f' % g['drop']['throughGaps'])
    if 'clear' in g: s.append('cl %s' % g['clear']['min'])
    if r.get('match'): s.append('match %s' % r['match'].get('maxDiff'))
    L = r.get('look')
    if L: s.append('L%.2f C%.2f F%.0f' % (L['luma'], L['rms_contrast'], L['colourfulness']))
    return s
for bi, row in enumerate(HS['rows']):
    y0 = 34 + bi * BH; RR = OUT['rows'][bi]
    d.text((8, y0), 'ROW %d  %s  SYNC "%s"  VO %.1f-%.1f s (placeholder)  %s' % (row['row'], row['type'].replace('_', ' '), row['sync'], row['vo'][0], row['vo'][1], 'PASS' if RR['pass'] else 'FAIL: ' + '; '.join(RR['why'])),
           fill=(120, 235, 140) if RR['pass'] else (255, 110, 110), font=F)
    x = 8
    for v in row['variants']:
        r = OUT['variants'][v['id']]; put(png(v['id']), x, y0 + 20, VW, VH, v['id'] + ' ' + v['move']['kind'], (40, 200, 90) if r['pass'] else (220, 50, 40))
        for i, l in enumerate(num(r)[:8]): d.text((x + 2, y0 + 22 + VH + i * 11), l, fill=(210, 210, 210), font=FS)
        x += VW + 5
    x += 6
    for v in row['variants']:
        r = OUT['variants'][v['id']]
        if not r['strip']: continue
        if x + 3 * SW > 1600: break
        d.text((x, y0 + 20), '%s %s strip' % (v['id'], v['move']['kind']), fill=(200, 200, 200), font=FS)
        for k, s in enumerate(r['strip']):
            put(s['file'], x + k * SW, y0 + 34, SW - 2, SH, 'u%s' % s['u'], (40, 200, 90) if s['dotPass'] else (220, 50, 40)); L = s.get('look')
            if L: d.text((x + k * SW + 2, y0 + 36 + SH), 'L%.2f C%.2f F%.0f' % (L['luma'], L['rms_contrast'], L['colourfulness']), fill=(210, 210, 210), font=FS)
        x += 3 * SW + 4
        if x + 3 * SW > 1600: x = 8 + 3 * (VW + 5) + 6; y0 += SH + 30   # wrap the strips to a second line under the first
if FREF:   # the face reference tile: in row 2's band, right of the strips
    bi = [r['row'] for r in HS['rows']].index(2); y0 = 34 + bi * BH; x = 1600 - VW - 8
    put(FREF['file'], x, y0 + 20, VW, VH, FREF['id'] + ' face ref', (40, 200, 90) if FREF['pass'] else (220, 50, 40)); fr = FREF['gate'].get('faceRef') or {}; L = FREF.get('look')
    for i, l in enumerate(['FACE REFERENCE (frontal CU)', 'unoccluded %s (stored %s)' % (fr.get('unoccluded'), (FREF.get('stored') or {}).get('unoccluded') if FREF.get('stored') else '-'),
                           'off-lens %s  cov %s' % (fr.get('offLensDeg'), fr.get('coverage')), 'spread %s-%s' % ((fr.get('spread') or {}).get('min'), (fr.get('spread') or {}).get('max')),
                           'margin %s -> line %s' % (FREF['margin'], fr.get('line'))] + (['L%.2f C%.2f F%.0f' % (L['luma'], L['rms_contrast'], L['colourfulness'])] if L else [])):
        d.text((x + 2, y0 + 22 + VH + i * 11), l, fill=(210, 210, 210), font=FS)
if AB:   # PREVIS 4: the colour A/B strip (the colour lab's R3b tiles: the same view, haze preset x ground look), under the rows
    LJ = {e['tag']: e for e in json.load(open(A.abjson))['entries']} if A.abjson and os.path.exists(A.abjson) else {}; y0 = 34 + BH * len(HS['rows'])
    d.text((8, y0), 'COLOUR A/B (R3b view, colour lab): BEFORE = lastfloor3h + the old ground  ->  AFTER = the fix; ground F through the gap (gate >= 20), F with the haze off, kept', fill=(255, 220, 120), font=F)
    x = 8
    for tag, f in AB:
        e = LJ.get(tag, {})
        if tag.startswith('final:'):   # the PREVIS frame itself: its own groundColour gate (not in the lab json)
            gc = (OUT['variants'].get(tag[6:], {}).get('gate') or {}).get('groundColour') or {}; e = {'F': gc.get('F'), 'hazeOffF': gc.get('hazeOffF'), 'kept': gc.get('kept'), 'note': 'AFTER: the PREVIS 4 frame'}; LJ[tag] = e
        put(f if os.path.exists(f) else None, x, y0 + 20, 140, 249, tag, (40, 200, 90) if (e.get('F') or 0) >= 20 else (220, 50, 40))
        d.text((x + 2, y0 + 272), 'F %s off %s kept %s' % (e.get('F'), e.get('hazeOffF'), e.get('kept')), fill=(210, 210, 210), font=FS); d.text((x + 2, y0 + 284), (e.get('note') or '')[:30], fill=(170, 170, 170), font=FS); x += 150
    OUT['ab'] = [{'tag': t, 'file': f, **{k: LJ.get(t, {}).get(k) for k in ('F', 'hazeOffF', 'kept', 'note')}} for t, f in AB]
    json.dump(OUT, open(os.path.join(A.out, 'hook-previs%s.json' % SUF), 'w'), indent=1)
if max(S.size) > 1600: S.thumbnail((1600, 1600), Image.LANCZOS)   # the sheet stays <= 1600 px (the A/B band makes it taller)
S.save(os.path.join(A.out, 'hook-previs%s.png' % SUF)); print('\n'.join(lines)); print('sheet', S.size)
