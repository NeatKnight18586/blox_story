#!/usr/bin/env python3
"""scripts/v2/lf-colour-lab.py — HOOK PREVIS 4 COLOUR LAB join (THE LAST FLOOR row 3; the driver: scripts/v2/lf-hook-previs.js --lab).
Reads the lab shard reports (raw JSON, tiles carry `lab`: the hook-shots.json `lab` tag) + frames <dir>/R3b@<tag>.png and writes
  review/last-floor/colour-lab.png (<= 1600 px): one tile per lab entry (R3b's view, haze preset x ground look) with its numbers (ground F through the gap, F with
      the haze off, kept, T measured / predicted, the ground's albedo, Lg / La, Koschmieder's kept, the horizon's T); tile tags only in corner badges
  review/last-floor/colour-lab.json: per entry the groundColour gate + the colourDiag block (engine/fixtures/lastfloor/hookworld.js colourDiag) + pass flags
  review/last-floor/colourlab.txt: the four tests (a double haze, b colour space, c haze colour, d distance space) answered from the numbers + the table
  python3 scripts/v2/lf-colour-lab.py --dir art --raw a.json,b.json --out review/last-floor [--run ID]
"""
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--raw', required=True); ap.add_argument('--out', default='review/last-floor')
ap.add_argument('--shots', default='stories/last-floor/hook-shots.json'); ap.add_argument('--run', default=None); A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
HS = json.load(open(A.shots)); LAB = HS.get('lab', [])
tiles, errors = {}, []
for r in [x for x in A.raw.split(',') if x and os.path.exists(x)]:
    R = json.load(open(r)); errors += R.get('errors', [])[:10]
    for t in R.get('tiles', []):
        if t.get('lab'): tiles[t['lab']] = t
def font(s):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/dejavu/DejaVuSans.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f, s)
    return ImageFont.load_default()
F1, F2 = font(13), font(11)
rows, report = [], {'run': A.run, 'entries': [], 'errors': errors}
for e in LAB:
    t = tiles.get(e['tag']); g = (t or {}).get('gate', {}); gc = g.get('groundColour', {}); cd = ((t or {}).get('extra') or {}).get('colourDiag') or {}
    ent = {'tag': e['tag'], 'note': e['note'], 'query': e['q'], 'rendered': bool(t and not t.get('error') and not t.get('skipped')), 'error': (t or {}).get('error') or (t or {}).get('skipped'),
           'F': gc.get('F'), 'hazeOffF': gc.get('hazeOffF'), 'kept': gc.get('kept'), 'groundPass': gc.get('pass'), 'gatePass': g.get('pass'),
           'failing': [k for k, v in g.items() if k != 'pass' and isinstance(v, dict) and v.get('pass') is False], 'diag': cd}
    report['entries'].append(ent)
# the sheet: up to 5 tiles per row, each 300 x 533 + 120 px of numbers
TW, TH, NH, PAD, COLS = 300, 533, 128, 8, 5
n = len(report['entries']); rws = (n + COLS - 1) // COLS; W = COLS * (TW + PAD) + PAD; H = 40 + rws * (TH + NH + PAD)
sheet = Image.new('RGB', (W, H), (24, 24, 28)); d = ImageDraw.Draw(sheet)
d.text((PAD, 10), f"HOOK PREVIS 4 COLOUR LAB: R3b's view (fill on), haze preset x ground look; F = ground colourfulness through the gap (gate >= 20), off = haze off" + (f"  run {A.run}" if A.run else ''), font=F1, fill=(235, 235, 235))
for i, ent in enumerate(report['entries']):
    x, y = PAD + (i % COLS) * (TW + PAD), 40 + (i // COLS) * (TH + NH + PAD); p = os.path.join(A.dir, f"R3b@{ent['tag']}.png")
    if os.path.exists(p): sheet.paste(Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS), (x, y))
    else: d.rectangle([x, y, x + TW, y + TH], outline=(200, 60, 60)); d.text((x + 10, y + 10), 'NOT RENDERED ' + str(ent['error'] or ''), font=F2, fill=(255, 120, 120))
    ok = ent['F'] is not None and ent['F'] >= 20; d.rectangle([x, y, x + 64, y + 20], fill=(30, 140, 60) if ok else (170, 40, 40)); d.text((x + 6, y + 3), ent['tag'], font=F1, fill=(255, 255, 255))
    cd = ent['diag'] or {}; T = cd.get('T', {}); L = cd.get('linear', {}); K = cd.get('kept', {}); ta = cd.get('testA', {})
    lines = [ent['note'][:52], f"F {ent['F']}  off {ent['hazeOffF']}  kept {ent['kept']}  (Kosch {K.get('koschmieder')})",
             f"T meas {T.get('measured')} pred world {T.get('predictedWorld')} view {T.get('predictedView')}", f"linear id err {T.get('linearIdentityMaxErr')}  horizon T {cd.get('horizonT')}",
             f"albedo {L.get('albedo')}  Lg/La {L.get('LgOverLa')}", f"fog removed F {ta.get('FfogRemoved')} = k0 F {ta.get('Fk0')}; decks haze off F {ta.get('FdecksHazeOff')}",
             'gates failing: ' + (', '.join(ent['failing']) or 'none')]
    for k, ln in enumerate(lines): d.text((x + 2, y + TH + 4 + k * 17), ln, font=F2, fill=(225, 225, 225) if k else (255, 220, 120))
if max(sheet.size) > 1600: s = 1600 / max(sheet.size); sheet = sheet.resize((int(sheet.size[0] * s), int(sheet.size[1] * s)), Image.LANCZOS)
sheet.save(os.path.join(A.out, 'colour-lab.png'))
json.dump(report, open(os.path.join(A.out, 'colour-lab.json'), 'w'), indent=1)
E = {e['tag']: e for e in report['entries']}
def g(tag, *ks):
    v = E.get(tag, {}).get('diag') or {}
    for k in ks: v = (v or {}).get(k) if isinstance(v, dict) else None
    return v
out = [f"HOOK PREVIS 4 COLOUR LAB (run {A.run})", '',
       f"(a) haze applied twice? H0G0: F with scene.fog REMOVED {g('H0G0', 'testA', 'FfogRemoved')} vs haze k=0 {g('H0G0', 'testA', 'Fk0')} (same = no second haze path); decks' own haze off {g('H0G0', 'testA', 'FdecksHazeOff')} vs on {g('H0G0', 'testA', 'Fon')}; T measured {g('H0G0', 'T', 'measured')} vs predicted {g('H0G0', 'T', 'predictedWorld')} (once = equal)",
       f"(b) colour space: linear identity max error {g('H0G0', 'T', 'linearIdentityMaxErr')} (0 = blended in linear HDR); display-space blend (HsG0): F {E.get('HsG0', {}).get('F')} kept {E.get('HsG0', {}).get('kept')}, identity error {g('HsG0', 'T', 'linearIdentityMaxErr')}",
       f"(c) haze colour: lo (horizon band) {g('H0G0', 'haze', 'lo')} vs hi (14-28 deg) {g('H0G0', 'haze', 'hi')}; with hi (HbG0): F {E.get('HbG0', {}).get('F')} kept {E.get('HbG0', {}).get('kept')}",
       f"(d) distance space: T measured {g('H0G0', 'T', 'measured')} = predicted in WORLD space {g('H0G0', 'T', 'predictedWorld')}; a VIEW-space distance / height would give {g('H0G0', 'T', 'predictedView')}",
       f"CAUSE: the veil-to-ground ratio: ground albedo {g('H0G0', 'linear', 'albedo')}, Lg {g('H0G0', 'linear', 'Lg')} vs haze La {g('H0G0', 'haze', 'La')} (Lg/La {g('H0G0', 'linear', 'LgOverLa')}): colour kept by Koschmieder {g('H0G0', 'kept', 'koschmieder')} vs by T {g('H0G0', 'kept', 'byT')}; measured {E.get('H0G0', {}).get('kept')}", '',
       'tag   | F    | off  | kept | T meas | Kosch | albedo                | Lg/La | horizonT | gates failing']
for e in report['entries']:
    cd = e['diag'] or {}; out.append(f"{e['tag']:5} | {e['F']!s:4} | {e['hazeOffF']!s:4} | {e['kept']!s:4} | {cd.get('T', {}).get('measured')!s:6} | {cd.get('kept', {}).get('koschmieder')!s:5} | {cd.get('linear', {}).get('albedo')!s:21} | {cd.get('linear', {}).get('LgOverLa')!s:5} | {cd.get('horizonT')!s:8} | {', '.join(e['failing']) or '-'}")
open(os.path.join(A.out, 'colourlab.txt'), 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
