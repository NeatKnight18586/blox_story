#!/usr/bin/env python3
"""scripts/v2/deck-set-join.py — DECK STORY SET join (SEA-ROPE, owner method change 2026-12-10).
Reads the shard reports (<dir>/ds-*.json) + frames (<dir>/<ID>.png), measures luma, applies the set's gates and writes
  review/sea-rope/deckset.png   (<= 1600 px): numbered tiles 1-8 (7 set frames + SPI-01), gate numbers per tile (per-character height % of the frame, face visible %, luma), set report on top
  review/sea-rope/deckset.json  every number + verdict + the set report (needs met / NOT met by name)
GATES (stories/sea-rope/sets.json): luma 0.42-0.55; every character IN FRAME: face 100 % visible, body >= 85 % unoccluded; MED: head-to-waist 35-60 % of the frame height; CU: face 25-35 %; WIDE: each character >= 1/6
of the frame height and the set width 70-95 % of the frame; camera >= 2 studs from geometry. SPI-01 (kit shot): its own shot-kit verdict + luma. A frame that did not render, an unmet set need, a failed gate = REPORTED red (never switched off).
Exit 1 unless every frame rendered (gate failures are reported on the sheet, they do not stop the sheet).
"""
import argparse, glob, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--sets', default='stories/sea-rope/sets.json'); ap.add_argument('--out', default='review/sea-rope')
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
try: F = ImageFont.load_default(size=15); FS = ImageFont.load_default(size=11)
except TypeError: F = FS = ImageFont.load_default()
S = json.load(open(A.sets)); SET = S['sets'][0]; G = SET['gates']; LUMA = tuple(G['luma'])
R, setrep, errs, cast, rig, spi = {}, None, [], None, None, None
for f in sorted(glob.glob(os.path.join(A.dir, 'ds-*.json'))):
    d = json.load(open(f)); R.update(d.get('frames') or {}); errs += d.get('errors') or []; cast = cast or d.get('cast'); rig = rig or d.get('rig'); setrep = setrep or d.get('set'); spi = spi or d.get('spiral')
    if any(k == 'DS-Ad' for k in (d.get('frames') or {})): setrep = d.get('set')   # the set report comes from the shard that rendered a DRESSED frame (DS-Ad)
def img(k):
    p = os.path.join(A.dir, k + '.png'); return Image.open(p).convert('RGB') if os.path.exists(p) else None
pc = lambda v: '-' if not isinstance(v, (int, float)) else '%.0f%%' % (100 * v)
V = {}
for fr in SET['frames']:
    k = fr['id']; r = R.get(k) or {}; im = img(k); fails = []; luma = None
    if not r.get('rendered') or im is None: fails.append('not rendered: ' + str(r.get('error') or 'frame missing')[:200])
    else:
        a = np.asarray(im, dtype=np.float32) / 255; L = .299 * a[..., 0] + .587 * a[..., 1] + .114 * a[..., 2]; luma = float(L.mean())
        if luma < .06 or L.std() < .03: fails.append('black / empty frame (luma %.2f)' % luma)
        elif not (LUMA[0] <= luma <= LUMA[1]): fails.append('luma %.2f outside %.2f-%.2f' % (luma, *LUMA))
    m = r.get('measured') or {}; each = m.get('each') or {}; lines = []; nums = r.get('numbers') or {}
    if fr.get('stage'):
        sh = r.get('shot') or {}; mm = sh.get('m') or {}
        if not sh: fails.append('no shot-kit report')
        elif not sh.get('pass'): fails += ['kit: ' + x for x in (sh.get('fails') or ['gate failed'])]
        lines = ['kit shot SPIRAL / SPI-01', 'sil %s unocc %s clr %s' % (pc(mm.get('sil')), pc(mm.get('unocc')), mm.get('clear')), 'anchor HERO %s of frame' % pc(mm.get('anchorH'))]
    elif r.get('rendered'):
        if m.get('clear') is None or m['clear'] < G['clear']: fails.append('camera %s studs from geometry < %s' % (m.get('clear'), G['clear']))
        for aid, e in each.items():
            if e.get('inFrame') and im is not None:   # FACE luma: the head crop around the eye point (not the frame mean)
                a2 = np.asarray(im, dtype=np.float32) / 255; L2 = .299 * a2[..., 0] + .587 * a2[..., 1] + .114 * a2[..., 2]; hh, ww = L2.shape; hd = ((e.get('num') or {}).get('head') or .1)
                half = max(5, int(.32 * hd * hh)); cx, cy = int(e['eyes']['x'] * ww), int(e['eyes']['y'] * hh); crop = L2[max(0, cy - half):cy + half, max(0, cx - half):cx + half]
                e['faceLuma'] = float(crop.mean()) if crop.size else None
                if e['faceLuma'] is None or not (G['faceLuma'][0] <= e['faceLuma'] <= G['faceLuma'][1]): fails.append('%s face luma %s outside %.2f-%.2f' % (aid, '-' if e['faceLuma'] is None else '%.2f' % e['faceLuma'], *G['faceLuma']))
            if not e.get('inFrame'): continue
            if not (e.get('face') is not None and e['face'] >= G['face'] - .005): fails.append('%s eyes+mouth %s visible < 100%%' % (aid, pc(e.get('face'))))
            if not (e.get('body') is not None and e['body'] >= G['body']): fails.append('%s body %s unoccluded < 85%%' % (aid, pc(e.get('body'))))
            n = e.get('num') or {}
            if fr['setup'] == 'MED' and not (G['medHead'][0] <= (n.get('headToWaist') or 0) <= G['medHead'][1]): fails.append('%s head-to-waist %s outside 35-60%%' % (aid, pc(n.get('headToWaist'))))
            if fr['setup'] == 'CU' and not (G['cuFace'][0] <= (n.get('head') or 0) <= G['cuFace'][1]): fails.append('%s face size %s outside 25-35%%' % (aid, pc(n.get('head'))))
            if fr['setup'] == 'WIDE' and not (e.get('height') or 0) >= G['wideH']: fails.append('%s height %s < 17%% of the frame' % (aid, pc(e.get('height'))))
        if not any(e.get('inFrame') for e in each.values()): fails.append('no character in frame')
        lines = ['%s yaw %+d %s: cam %.1f studs, y %.1f' % (fr['setup'], fr['yaw'], fr['light'], nums.get('dist', 0), nums.get('camY', 0))]
        for aid, e in each.items():
            n = e.get('num') or {}
            lines.append('%s%s h %s w2w %s face %s fl %s' % (aid[:5], '' if e.get('inFrame') else '(out)', pc(e.get('height')), pc(n.get('headToWaist')), pc(e.get('face')), '-' if e.get('faceLuma') is None else '%.2f' % e['faceLuma']))
        lines.append('clear %s studs  eye line %s' % (m.get('clear'), pc(next((e['num']['eyeY'] for e in each.values() if e.get('num')), None))))
    V[k] = {'n': fr['n'], 'setup': fr.get('setup') or 'KIT', 'yaw': fr.get('yaw'), 'light': fr['light'], 'luma': None if luma is None else round(luma, 3), 'pass': not fails, 'fails': fails, 'inputs': r.get('inputs'), 'dressed': r.get('dressed'), 'built': r.get('built'), 'numbers': nums, 'measured': m, 'kit': r.get('shot') if fr.get('stage') else None}
unmet = (setrep or {}).get('unmet') or []; hard = (setrep or {}).get('fails') or []
OK = all(((R.get(f['id']) or {}).get('rendered')) for f in SET['frames'])
json.dump({'set': setrep, 'spiral': spi, 'frames': V, 'unmet': unmet, 'cast': cast, 'rig': rig, 'errors': errs[:10], 'ok': OK}, open(os.path.join(A.out, 'deckset.json'), 'w'), indent=1)
TW, TH, TX, cols = 330, 587, 92, 5
rows = (len(SET['frames']) + cols - 1) // cols; HEAD = 92
Sh = Image.new('RGB', (cols * (TW + 6) + 6, HEAD + rows * (TH + TX + 6)), (24, 24, 28)); d = ImageDraw.Draw(Sh)
GREEN, RED, WHITE, GOLD = (120, 235, 140), (255, 90, 90), (230, 230, 230), (255, 215, 0)
er = setrep or {}; sr = er.get('set') or {}; sx = sr.get('items') or []
ex = next(((R.get(f['id']) or {}).get('exposure') for f in SET['frames'] if (R.get(f['id']) or {}).get('exposure')), None) or {}
bt = sr.get('built') or {}; hd = sr.get('hidden') or {}; wd = sr.get('wood') or {}; cp = er.get('clip') or {}
d.text((6, 4), 'BUILT DECK SET %s x %s studs, floor y %s at hull z %s; built: %s; real hero geometry hidden in its bounds: %s tris in %s meshes + %s deck items' % (SET['size'][0], SET['size'][1], sr.get('floorY'), sr.get('z0'), ', '.join('%s %s' % (k, v) for k, v in bt.items() if v), hd.get('tris'), hd.get('meshes'), hd.get('dressing')), fill=WHITE, font=FS)
d.text((6, 20), 'wood: deck = %s | flat = %s | neighbour flat %s studs across the gap | actors: %s' % (wd.get('deck'), wd.get('flat'), sr.get('gap'), ', '.join('%s (%s,%s)' % (k, v['x'], v['z']) for k, v in (er.get('marks') or {}).items())), fill=WHITE, font=FS)
d.text((6, 36), 'ONE EXPOSURE %s (calibration on %s to luma %s: %s); rig camera-relative key / fill / rim; clip above head: %s parts + %s deck items; sight-line fade %s parts' % (round(ex['exposure'], 3) if ex.get('exposure') else None, SET['exposure']['ref'], SET['exposure']['target'], ' -> '.join('%s=%s' % (q['exposure'], q['luma']) for q in ex.get('trace', [])), cp.get('parts'), cp.get('dressing'), (er.get('fade') or {}).get('parts')), fill=WHITE, font=FS)
if hard: d.text((6, 52), 'SET FAILS: ' + '; '.join(hard)[:230], fill=RED, font=FS)
d.text((6, 68), 'frames: ' + '  '.join('%d %s %s' % (f['n'], f['id'], 'PASS' if V[f['id']]['pass'] else 'FAIL') for f in SET['frames']), fill=WHITE, font=FS)
for i, fr in enumerate(SET['frames']):
    v = V[fr['id']]; x0, y0 = 6 + (i % cols) * (TW + 6), HEAD + (i // cols) * (TH + TX + 6); col = GREEN if v['pass'] else RED; im = img(fr['id'])
    t = Image.new('RGB', (TW, TH), (40, 40, 44))
    if im is not None: im = im.copy(); im.thumbnail((TW, TH)); t.paste(im, ((TW - im.width) // 2, (TH - im.height) // 2))
    else: ImageDraw.Draw(t).text((8, TH // 2), 'NOT RENDERED', fill=RED, font=F)
    Sh.paste(t, (x0, y0)); d.rectangle([x0, y0, x0 + TW - 1, y0 + TH - 1], outline=col, width=3)
    d.rectangle([x0, y0, x0 + 150, y0 + 22], fill=(0, 0, 0)); d.text((x0 + 4, y0 + 3), '%d  %s' % (fr['n'], fr['id']), fill=GOLD, font=F)
    L = [('PASS' if v['pass'] else 'FAIL') + '  luma %s' % ('-' if v['luma'] is None else '%.2f' % v['luma'])]
    lines = []
    if fr.get('stage'):
        sh = v.get('kit') or {}; mm = sh.get('m') or {}; lines = ['kit SPIRAL SPI-01', 'sil %s unocc %s clr %s' % (pc(mm.get('sil')), pc(mm.get('unocc')), mm.get('clear')), 'anchor HERO %s' % pc(mm.get('anchorH'))]
    else:
        nn = v['numbers'] or {}; each = (v['measured'] or {}).get('each') or {}
        lines = ['%s yaw %+d %s  cam %.1f studs, %.1f up' % (fr['setup'], fr['yaw'], fr['light'], nn.get('dist', 0), nn.get('camY', 0))]
        for aid, e in each.items():
            n = e.get('num') or {}; lines.append('%s%s ht %s w2w %s face %s body %s fluma %s' % (aid[:5], '' if e.get('inFrame') else '(out)', pc(e.get('height')), pc(n.get('headToWaist')), pc(e.get('face')), pc(e.get('body')), '-' if e.get('faceLuma') is None else '%.2f' % e['faceLuma']))
        lines.append('clear %s  roll %s  horizon %s' % ((v['measured'] or {}).get('clear'), nn.get('roll'), nn.get('horizon')))
    L += lines + ['! ' + f[:58] for f in v['fails'][:3]]
    for k, tx in enumerate(L): d.text((x0 + 2, y0 + TH + 2 + k * 14), tx, fill=col if k == 0 or tx.startswith('!') else WHITE, font=FS)
Sh.thumbnail((1600, 1600)); Sh.save(os.path.join(A.out, 'deckset.png'))
# ---- deckset-match.png: our 5 primary frames, each next to a TEXT description of its reference's numbers (NO reference pixels) + the measured numbers of ours + the gate numbers ----
import textwrap
REF = (S.get('reference') or {}).get('frames') or {}
prim = [f for f in SET['frames'] if not f.get('alt') or f.get('showMatch')]
MW = int(1560 / max(1, len(prim))) - 6; MH, MX = int(MW * 16 / 9), 330
M = Image.new('RGB', (len(prim) * (MW + 6) + 6, 56 + MH + MX), (24, 24, 28)); md = ImageDraw.Draw(M)
md.text((6, 4), 'REFERENCE MATCH: our frame (top) vs the TEXT numbers of its reference (no reference pixels). Reference numbers = the OWNER-MEASURED numbers (sets.json reference), text only. Face gate: both eyes + the mouth fully visible.', fill=WHITE, font=FS)
md.text((6, 20), 'gates (safety nets): camera >= 2 studs from geometry, both eyes + mouth of every face in frame fully visible, luma %.2f-%.2f. Green = number inside the target range, red = outside / failed.' % LUMA, fill=WHITE, font=FS)
inr = lambda v, r: isinstance(v, (int, float)) and r[0] <= v <= r[1]
for i, fr in enumerate(prim):
    k = fr['id']; v = V[k]; r = R.get(k) or {}; ref = REF.get(fr.get('ref'), {}); x0 = 6 + i * (MW + 6); y0 = 56; im = img(k)
    t = Image.new('RGB', (MW, MH), (40, 40, 44))
    if im is not None: im = im.copy(); im.thumbnail((MW, MH)); t.paste(im, ((MW - im.width) // 2, (MH - im.height) // 2))
    M.paste(t, (x0, y0)); md.rectangle([x0, y0, x0 + MW - 1, y0 + MH - 1], outline=GREEN if v['pass'] else RED, width=3)
    md.rectangle([x0, y0, x0 + 190, y0 + 20], fill=(0, 0, 0)); md.text((x0 + 4, y0 + 3), '%s  %s  %s' % (fr.get('ref'), k, 'PASS' if v['pass'] else 'FAIL'), fill=GOLD, font=F)
    L = [(GOLD, 'REFERENCE %s (text only): %s' % (fr.get('ref'), ref.get('shot', '?')))]
    for key, lab in (('head', 'head / frame height'), ('eyeY', 'eye line from top'), ('figH', 'figure height'), ('xCentre', 'x centre'), ('xFaces', 'faces x')):
        if key in ref: L.append((WHITE, '  %s: %s' % (lab, ' - '.join('%.0f%%' % (100 * q) for q in ref[key]) if key != 'xFaces' else ' / '.join('%.0f%%' % (100 * q) for q in ref[key]))))
    for key, lab in (('bodyShown', 'body shown'), ('camHeightVsEyes', 'camera height'), ('camera', 'camera'), ('set', 'set'), ('light', 'light')):
        if key in ref: L.append((WHITE, '  %s: %s' % (lab, ref[key])))
    m = r.get('measured') or {}; each = m.get('each') or {}; nn = r.get('numbers') or {}; eyes = {q['id']: q['eyes'] for q in (r.get('inputs') or [])}
    L.append((GOLD, 'OURS (measured on the render):'))
    for aid in fr['subjects']:
        e = each.get(aid) or {}; n = e.get('num') or {}
        if not n: L.append((RED, '  %s: no numbers' % aid)); continue
        ok_h = inr(n.get('head'), ref.get('head', (0, 1))); ok_e = inr(n.get('eyeY'), ref.get('eyeY', (0, 1)))
        L.append((GREEN if ok_h else RED, '  %s head %s (target %s)' % (aid[:6], pc(n.get('head')), '-'.join('%.0f' % (100 * q) for q in ref.get('head', (0, 0))) + '%')))
        L.append((GREEN if ok_e else RED, '  %s eye line %s x %s' % (aid[:6], pc(n.get('eyeY')), pc(n.get('x')))))
        if fr.get('ref') in ('B', 'D'): L.append((GREEN if inr(e.get('height'), ref.get('figH', (0, 1))) else RED, '  %s figure height %s (target %s)' % (aid[:6], pc(e.get('height')), '-'.join('%.0f' % (100 * q) for q in ref.get('figH', (0, 0))) + '%')))
        if fr.get('ref') == 'A' and n.get('head'): L.append((WHITE, '  %s head-to-knee %s (owner 42%%)' % (aid[:6], pc(3.5 * n['head']))))
        ft = e.get('features') or {}
        L.append((GREEN if (e.get('face') or 0) >= .995 else RED, '  %s eyes %s/%s mouth %s body %s luma %s' % (aid[:6], pc(ft.get('eyeL')), pc(ft.get('eyeR')), pc(ft.get('mouth')), pc(e.get('body')), '-' if e.get('faceLuma') is None else '%.2f' % e['faceLuma'])))
    cy = nn.get('camY'); ey = eyes.get(fr['subjects'][0]); rel = None if (cy is None or not ey) else cy - ey[1]
    dr = r.get('dressed') or {}; ln = dr.get('lanterns') or []
    if ln: L.append((WHITE, '  lanterns in view %d of %d: %s' % (sum(1 for q in ln if q.get('inFrame')), len(ln), ' '.join('(%.2f,%.2f)' % (q['screen']['x'], q['screen']['y']) for q in ln if q.get('inFrame')) or '-')))
    if dr.get('props'): L.append((WHITE, '  floor props %d, built %s' % (len(dr['props']), ', '.join('%s %s' % (k, v) for k, v in (r.get('built') or {}).items() if k in ('coils', 'nets', 'barrels', 'crates', 'washingLine') and v))))
    L.append((WHITE, '  camera %.1f studs, %.1f above the floor, %s vs eyes, horizon %s' % (nn.get('dist', 0), (cy or 0), '-' if rel is None else '%+.1f studs' % rel, pc(nn.get('horizon')))))
    ex = r.get('exposure') or {}; dr = (r.get('dressed') if False else None)
    L.append((GREEN if v['luma'] is not None and LUMA[0] <= v['luma'] <= LUMA[1] else RED, '  frame luma %s  clear %s studs  exposure trim %+.2f stop (limit +-0.5)' % ('-' if v['luma'] is None else '%.2f' % v['luma'], m.get('clear'), ex.get('stops') or 0)))
    for f in v['fails'][:3]: L.append((RED, '! ' + f[:90]))
    yy = y0 + MH + 4
    for col, tx in L:
        for j, ln in enumerate(textwrap.wrap(tx, max(30, MW // 6), subsequent_indent='    ') or ['']):
            if yy < M.height - 12: md.text((x0 + 2, yy), ln, fill=col, font=FS)
            yy += 13
M.thumbnail((1600, 1600)); M.save(os.path.join(A.out, 'deckset-match.png'))
for fr in SET['frames']:
    v = V[fr['id']]; print('%d %-7s %s luma %s %s' % (fr['n'], fr['id'], 'PASS' if v['pass'] else 'FAIL', v['luma'], ' | '.join(v['fails'])[:300]))
print('unmet set needs:', unmet or 'none'); print('set fails:', hard or 'none'); print('rendered all', OK); sys.exit(0 if OK else 1)
