#!/usr/bin/env python3
"""scripts/v2/giant-surface-sheet.py — Sunset Giant SURFACE review sheet (review/sunset-giant/surface.png, 1600 wide) + frame0-final.png.
row 1 = grey-ref S0 vs FINAL, large, + FINAL in grayscale (value test) · row 2 = the ladder S1–S6 at 390 px (2 x 3), each KEPT / DROPPED
+ guards (IoU, stone, M2, read vs grey-ref) · row 3 = F2 close-ups, final surface, neutral / tired / kind · row 4 = the arc HOOK / TWIST /
PAYOFF in frame C, colour. Also writes review/sunset-giant/surface/ladder/<Sk>-vs-grey.png (390 + 390) for every step.
  python3 scripts/v2/giant-surface-sheet.py [renders/sunset-giant/surface] [--final S6]"""
import json, sys, os
from PIL import Image, ImageDraw, ImageFont, ImageOps
D = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'renders/sunset-giant/surface'
FINAL = sys.argv[sys.argv.index('--final') + 1] if '--final' in sys.argv else 'S6'
R, RD = json.load(open(f'{D}/pose.json')), json.load(open(f'{D}/surfaceread.json'))
SU = json.load(open('stories/sunset-game/blockout/surface.json'))
OUT = 'review/sunset-giant'; os.makedirs(f'{OUT}/surface/ladder', exist_ok=True)
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
GREEN, RED, BLACK, GREY = (0, 110, 0), (170, 0, 0), (0, 0, 0), (90, 90, 90)
ok = lambda p: GREEN if p else RED
pf = lambda p: 'PASS' if p else 'FAIL'
W = 1600
def tile(p, w): t = Image.open(p).convert('RGB'); return t.resize((w, round(w * t.height / t.width)), Image.LANCZOS)
def text(d, x, y, lines):
    for i, (t, c, b) in enumerate(lines): d.text((x, y + 15 * i), t, fill=c, font=F(12, b))
# verdicts (owner rule: worse -> revert, ONE alternative, else DROPPED); written by hand from the ladder runs, checked against surfaceread
V = SU.get('verdicts', {})

# ---- frame0-final + ladder pairs
Image.open(f'{D}/{FINAL}-C.png').save(f'{OUT}/frame0-final.png')
for k in ['S1', 'S2', 'S3', 'S4', 'S5', 'S6']:
    a, b = tile(f'{D}/S0-C.png', 390), tile(f'{D}/{k}-C.png', 390); c = Image.new('RGB', (790, a.height), 'white'); c.paste(a, (0, 0)); c.paste(b, (400, 0)); c.save(f'{OUT}/surface/ladder/{k}-vs-grey.png')

rows = []
# row 1
tw = 520; a, b = tile(f'{D}/S0-C.png', tw), tile(f'{D}/{FINAL}-C.png', tw); g = ImageOps.grayscale(b).convert('RGB')
r1 = Image.new('RGB', (W, a.height + 70), 'white'); d = ImageDraw.Draw(r1)
for i, (t, cap) in enumerate([(a, 'GREY-REF S0 (P3, ridge ky .5, d 440, 2x horns)'), (b, 'FINAL (%s): S1 skin DROPPED; beard + horns + pines + value + birds' % FINAL), (g, 'FINAL in grayscale (value test)')]):
    x = 10 + i * (tw + 20); r1.paste(t, (x, 0))
    rr = RD['S0' if i == 0 else FINAL]; s = R['S0' if i == 0 else FINAL]['screen']
    text(d, x, t.height + 4, [(cap, BLACK, True), ('eyes %.1f %% · head top %.1f %% · above ridge %.3f · ridge line %.1f %%' % (s['eyesFromTop'] * 100, s['headTopFrac'] * 100, s['aboveRidge'], s['ridgeLine'] * 100), ok(rr['pass']), False),
                              ('giantread %d/7 · M2 eye %.3f vs p99 %.3f · IoU %s · stone %s' % (rr['READ']['passed'], rr['READ']['M2'][0], rr['READ']['M2'][1], rr['IOU'][0], s.get('stone')), ok(rr['pass']), False)])
rows.append(r1)
# row 2: ladder 2 x 3 at 390
for half in (['S1', 'S2', 'S3'], ['S4', 'S5', 'S6']):
    ts = [tile(f'{D}/{k}-C.png', 390) for k in half]; r = Image.new('RGB', (W, ts[0].height + 100), 'white'); d = ImageDraw.Draw(r)
    for i, (k, t) in enumerate(zip(half, ts)):
        x = 10 + i * 530; r.paste(t, (x, 0)); rr = RD[k]; vd = V.get(k, ['?', ''])
        text(d, x, t.height + 4, [('%s +%s: %s' % (k, rr['surface']['steps'][-1].upper() if rr['surface'] else '', vd[0]), GREEN if vd[0].startswith('KEPT') else RED, True), (vd[1], BLACK, False),
                                  ('IoU %s %s · stone %s %s · M2 %s (%+.3f)' % (rr['IOU'][0], pf(rr['IOU'][1]), rr['STONE'][0], pf(rr['STONE'][1]), pf(rr['guards']['M2'][1]), rr['READ']['M2'][2]), ok(rr['IOU'][1] and rr['STONE'][1] and rr['guards']['M2'][1]), False),
                                  ('read %d/7 vs grey-ref %d/7 %s · M3 %.3f · peaks %d' % (rr['READ']['passed'], RD['S0']['READ']['passed'], pf(rr['READ']['atLeastRef']), rr['READ']['M3'], rr['READ']['M5peaks']), ok(rr['READ']['atLeastRef']), False),
                                  ('eyes %.1f %% · above ridge %.3f · ridge %.1f %%' % (rr['guards']['eyesFromTop'][0] * 100, rr['guards']['aboveRidge'][0], rr['RIDGE'][0] * 100), ok(rr['guards']['eyesFromTop'][1] and rr['guards']['aboveRidge'][1]), False)])
        # the 390 px read next to the grey-ref (small inset)
    rows.append(r)
# row 3: close-ups
ts = [tile(f'{D}/{k}-close.png', 520) for k in ('SFn', 'SFt', 'SFk')]; r = Image.new('RGB', (W, ts[0].height + 30), 'white'); d = ImageDraw.Draw(r)
for i, (t, n) in enumerate(zip(ts, ['F2 close-up NEUTRAL', 'F2 close-up TIRED', 'F2 close-up KIND'])): r.paste(t, (10 + i * 530, 0)); text(d, 10 + i * 530, t.height + 4, [(n + ' (final surface, LDR close path)', BLACK, True)])
rows.append(r)
# row 4: arc
ts = [tile(f'{D}/{k}-C.png', 390) for k in ('SA1', 'SA2', 'SA3')]; r = Image.new('RGB', (W, ts[0].height + 70), 'white'); d = ImageDraw.Draw(r)
for i, (k, t, n) in enumerate(zip(('SA1', 'SA2', 'SA3'), ts, ['A1 HOOK (= P3)', 'A2 TWIST (V15b hunch, tired)', 'A3 PAYOFF (one knee, kind, gold)'])):
    x = 10 + i * 530; r.paste(t, (x, 0)); rr = RD[k]; s = R[k]['screen']
    text(d, x, t.height + 4, [(n + ', final surface, frame C', BLACK, True), ('eyes %.1f %% · above ridge %.3f · M2 %s · birds min %s px' % (s['eyesFromTop'] * 100, s['aboveRidge'], pf(rr['guards']['M2'][1]), rr['READ']['M7'].get('min')), GREY, False),
                              ('acting poses: the P3 frame guards are reported, not required', GREY, False)])
rows.append(r)
H = sum(x.height + 12 for x in rows) + 40; sh = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(sh)
d.text((10, 8), 'SUNSET GIANT — SURFACE (hook P3, frame C) · ladder S1–S6 · close-ups · arc', fill=BLACK, font=F(16, True)); y = 36
for x in rows: sh.paste(x, (0, y)); y += x.height + 12
sh.save(f'{OUT}/surface.png'); print('wrote', f'{OUT}/surface.png', sh.size)
