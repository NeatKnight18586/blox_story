#!/usr/bin/env python3
"""scripts/v2/stage-marks-join.py — STAGES + MARKS join (SEA-ROPE, owner method 2026-12-10).
Reads the shard reports (<dir>/sm-*.json) + frames (<dir>/<CAMID>.png), gates EVERY candidate camera mark, suggests the 6 best per stage, writes:
  review/sea-rope/marks-<STAGE>.png (<= 1600 px): the stage's candidates numbered (e.g. DECK-07), gate numbers green / red, the 6 suggestions starred
  review/sea-rope/marks.json: every candidate's numbers + verdict, the stage reports (actor marks, fade list, rig), the suggestions
GATES per candidate (LESSONS 2 + stages.json gates): rendered; no black / empty frame; V1 luma 0.38-0.62 (scripts/v2/lookmetrics.py band); the shot kit gate (single: silhouette >= 25 %
  / spectacle >= 8 % with an anchor >= 1/6 of the frame height + >= 90 % unoccluded; group rule: faces 100 %, bodies >= 85 %, nobody cut, staggered; camera >= 2 studs from geometry; every
  character >= 1/6 of the frame height on story GROUP marks); camera 6-20 studs from the nearest actor (story marks with actors); kit views: no character anchor = FAIL (reported, not hidden).
SUGGESTION = the 6 best by (pass, score), at most 2 of one type while others remain. Exit 1 unless every stage has >= 6 passing marks (a failed gate is reported, never switched off).
"""
import argparse, glob, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--stages', default='stories/sea-rope/stages.json'); ap.add_argument('--out', default='review/sea-rope')
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
try: F = ImageFont.load_default(size=16); FS = ImageFont.load_default(size=12)
except TypeError: F = FS = ImageFont.load_default()
ST = json.load(open(A.stages)); G = ST.get('gates', {}); LUMA = tuple(G.get('luma', [.38, .62])); DIST = tuple(G.get('camDist', [6, 20]))
R, rep, errs, rig, cast = {}, {}, [], None, None
for f in sorted(glob.glob(os.path.join(A.dir, 'sm-*.json'))):
    d = json.load(open(f)); R.update(d.get('frames') or {}); errs += d.get('errors') or []; rig = rig or d.get('rig'); cast = cast or d.get('cast')
    for k, v in (d.get('stages') or {}).items(): rep.setdefault(k, v)
def img(k):
    p = os.path.join(A.dir, k + '.png'); return Image.open(p).convert('RGB') if os.path.exists(p) else None
V = {}
for s in ST['stages']:
    for c in s['cams']:
        cid = c['id']; r = R.get(cid) or {}; sh = r.get('shot') or {}; m = sh.get('m') or {}; fails = []; im = img(cid); luma = spread = None
        if not r.get('rendered') or im is None: fails.append('not rendered: ' + str(r.get('error') or 'frame missing')[:160])
        else:
            a = np.asarray(im, dtype=np.float32) / 255; L = .299 * a[..., 0] + .587 * a[..., 1] + .114 * a[..., 2]; luma, spread = float(L.mean()), float(L.std())
            if luma < .06 or spread < .03: fails.append('black / empty frame (luma %.2f)' % luma)
            elif not (LUMA[0] <= luma <= LUMA[1]): fails.append('V1 luma %.2f outside %.2f-%.2f' % (luma, *LUMA))
        if c.get('view'): fails.append('kit view: no character anchor (spectacle needs one >= 1/6)')
        elif not sh: fails.append('no shot-kit report')
        elif not sh.get('pass'): fails += sh.get('fails') or ['shot gate failed']
        actors = [n for n in c.get('subjects', []) + ([c['anchor']] if c.get('anchor') else []) if n[:1].isupper()]
        if not c.get('view') and c.get('beat', 'story') == 'story' and actors and isinstance(r.get('dist'), (int, float)) and not (DIST[0] <= r['dist'] <= DIST[1]):
            fails.append('camera %.1f studs from the nearest actor (story marks %d-%d)' % (r['dist'], *DIST))
        sc = (sh.get('score') or 0) + (0 if luma is None else .1 * (1 - min(1, abs(luma - .5) / .12)))
        V[cid] = {'stage': s['id'], 'type': c.get('type') or 'KIT', 'view': c.get('view'), 'subjects': c.get('subjects', []), 'anchor': c.get('anchor'), 'yaw': c.get('yaw'), 'el': c.get('el'), 'beat': c.get('beat', 'story'), 'why': c.get('why', ''),
                  'luma': None if luma is None else round(luma, 3), 'sil': m.get('sil'), 'unocc': m.get('unocc'), 'clear': m.get('clear'), 'anchorH': m.get('anchorH'), 'chars': m.get('chars'), 'dist': r.get('dist'),
                  'cam': sh.get('cam'), 'slide': (sh.get('solve') or {}).get('slide'), 'group': [{'id': e['id'], 'face': e.get('face'), 'body': e.get('unocc'), 'cut': e.get('cut')} for e in (m.get('each') or [])] if sh.get('group') else None,
                  'pass': not fails, 'fails': fails, 'score': round(sc, 4)}
SUG = {}
for s in ST['stages']:
    cs = sorted([dict(V[c['id']], id=c['id']) for c in s['cams']], key=lambda x: (not x['pass'], -x['score'])); pick, per = [], {}
    for x in cs:
        if len(pick) >= 6: break
        if per.get(x['type'], 0) < 2 or not any(per.get(y['type'], 0) < 2 for y in cs if y['id'] not in [p['id'] for p in pick] and y['pass'] == x['pass']): pick.append(x); per[x['type']] = per.get(x['type'], 0) + 1
    for x in cs:
        if len(pick) >= min(6, len(cs)): break
        if x['id'] not in [p['id'] for p in pick]: pick.append(x)
    SUG[s['id']] = {'suggest': [p['id'] for p in pick], 'passing': sum(V[c['id']]['pass'] for c in s['cams']), 'of': len(s['cams'])}
OK = all(v['passing'] >= min(6, v['of']) for v in SUG.values())
json.dump({'candidates': V, 'suggest': SUG, 'stages': rep, 'rig': rig, 'cast': cast, 'errors': errs[:10], 'ok': OK}, open(os.path.join(A.out, 'marks.json'), 'w'), indent=1)
def tile(im, w, h):
    t = Image.new('RGB', (w, h), (40, 40, 44))
    if im is None: ImageDraw.Draw(t).text((6, h // 2), 'NOT RENDERED', fill=(255, 90, 90), font=FS); return t
    im = im.copy(); im.thumbnail((w, h)); t.paste(im, ((w - im.width) // 2, (h - im.height) // 2)); return t
GREEN, RED, WHITE = (120, 235, 140), (255, 90, 90), (230, 230, 230)
pc = lambda v: '-' if not isinstance(v, (int, float)) else '%.0f%%' % (100 * v)
for s in ST['stages']:
    cams = s['cams']; cols = 6; rows = (len(cams) + cols - 1) // cols; TW, TH, TX = 256, 455, 112
    S = Image.new('RGB', (cols * (TW + 8) + 8, 48 + rows * (TH + TX + 8)), (24, 24, 28)); d = ImageDraw.Draw(S); rp = rep.get(s['id']) or {}
    d.text((8, 4), 'STAGE %s (%s) - %s light, t %.2f s - %d / %d marks pass; * = suggested (6). Actor marks: %s' % (s['id'], s['name'], s['light'], s['t'], SUG[s['id']]['passing'], len(cams),
           ', '.join('%s %s' % (k, v['actor']) for k, v in (rp.get('marks') or {}).items()) or '-'), fill=WHITE, font=FS)
    RG = (rig or {}).get('rig') or {}; FA = rp.get('fade') or {}
    d.text((8, 22), 'dressing: %s parts + %s deck items hidden for this stage; rig key %s fill %s rim %s; dusk sun raised to %s deg. %s' % (FA.get('parts', '-'), FA.get('dressing', '-'), RG.get('key'), RG.get('fill'), RG.get('rim'),
           (rig or {}).get('raiseTo'), ('STAGE FAILS: ' + '; '.join(rp.get('fails') or []))[:150] if rp.get('fails') else ''), fill=RED if rp.get('fails') else WHITE, font=FS)
    for i, c in enumerate(cams):
        v = V[c['id']]; x0, y0 = 8 + (i % cols) * (TW + 8), 48 + (i // cols) * (TH + TX + 8); col = GREEN if v['pass'] else RED; star = c['id'] in SUG[s['id']]['suggest']
        S.paste(tile(img(c['id']), TW, TH), (x0, y0)); d.rectangle([x0, y0, x0 + TW - 1, y0 + TH - 1], outline=(255, 215, 0) if star else col, width=5 if star else 2)
        d.rectangle([x0, y0, x0 + 118, y0 + 22], fill=(0, 0, 0)); d.text((x0 + 4, y0 + 3), ('* ' if star else '') + c['id'], fill=(255, 215, 0) if star else col, font=F)
        L = ['%s %s %s' % (v['type'], v['view'] or '', 'PASS' if v['pass'] else 'FAIL'), ('subj ' + ','.join(v['subjects']))[:40] + ((' @' + v['anchor']) if v['anchor'] else ''),
             'sil %s unocc %s clr %s' % (pc(v['sil']), pc(v['unocc']), v['clear']), 'luma %s dist %s %s' % (v['luma'], v['dist'], ('anc ' + pc(v['anchorH'])) if v['anchorH'] is not None else '')]
        L += ['! ' + f[:44] for f in v['fails'][:3]]
        for k, t in enumerate(L): d.text((x0 + 2, y0 + TH + 2 + k * 15), t, fill=col if k == 0 or t.startswith('!') else WHITE, font=FS)
    S.save(os.path.join(A.out, 'marks-%s.png' % s['id']))
for k, v in SUG.items(): print('%-7s %2d / %2d pass; suggest %s' % (k, v['passing'], v['of'], ' '.join(v['suggest'])))
for k, r in rep.items():
    if r.get('fails'): print('STAGE %s fails: %s' % (k, '; '.join(r['fails'])[:400]))
print('ok', OK); sys.exit(0 if OK else 1)
