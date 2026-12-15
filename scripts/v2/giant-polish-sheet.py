#!/usr/bin/env python3
"""scripts/v2/giant-polish-sheet.py — Sunset Giant POLISH review sheet review/sunset-giant/polish.png (1600 wide).
row 1 = eye close-up BEFORE (LDR path) vs AFTER (frame-C post, bloom), full + eye zoom · row 2 = NEUTRAL / TIRED / KIND close-ups at 390 px
+ guard numbers · row 3 = the 5 named poses in their story cameras · row 4 = skin detail before / after (or DROPPED).
Also copies the tiles to review/sunset-giant/polish/.
  python3 scripts/v2/giant-polish-sheet.py [renders/sunset-giant/polish] [--detail kept|dropped]"""
import json, sys, os, shutil
from PIL import Image, ImageDraw, ImageFont
D = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'renders/sunset-giant/polish'
DET = sys.argv[sys.argv.index('--detail') + 1] if '--detail' in sys.argv else 'dropped'
P, R = json.load(open(f'{D}/pose.json')), json.load(open(f'{D}/polishread.json'))
OUT = 'review/sunset-giant'; os.makedirs(f'{OUT}/polish', exist_ok=True)
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
GREEN, RED, BLACK, GREY = (0, 110, 0), (170, 0, 0), (0, 0, 0), (90, 90, 90)
ok = lambda p: GREEN if p else RED
W = 1600
def tile(p, w): t = Image.open(p).convert('RGB'); return t.resize((w, round(w * t.height / t.width)), Image.LANCZOS)
def text(d, x, y, lines, s=12):
    for i, (t, c, b) in enumerate(lines): d.text((x, y + (s + 3) * i), t, fill=c, font=F(s, b))
g = lambda v: '%s %s' % (v[0], 'PASS' if v[1] else 'FAIL')
rows = []

# ---- row 1: eyes before / after
s1, eP = R['step1'], P['XN']['close']['eyeP']; main = max(range(2), key=lambda i: s1['after']['eyes'][i]['area'] if i < len(s1['after']['eyes']) else 0)
e = eP[main]; cx, cy, rr = e['c'][0], e['c'][1], e['r']; zb = (int(cx - 6 * rr), int(cy - 6 * rr), int(cx + 6 * rr), int(cy + 6 * rr))
r1 = Image.new('RGB', (W, 390 + 80), 'white'); d = ImageDraw.Draw(r1)
for i, (tag, f) in enumerate((('BEFORE (LDR close-up path)', f'{D}/XN-closeLDR.png'), ('AFTER (frame-C post: bloom, gainC %.1f)' % P['XN'].get('eyesGainC', 1.8), f'{D}/XN-close.png'))):
    full = Image.open(f).convert('RGB'); x = 10 + i * 795
    r1.paste(full.resize((390, 390), Image.LANCZOS), (x, 0)); r1.paste(full.crop(zb).resize((390, 390), Image.LANCZOS), (x + 395, 0))
    rd = s1['before' if i == 0 else 'after']
    text(d, x, 394, [(tag + ' · full + eye zoom', BLACK, True), ('halo %s × r (>= 1.5) · core B-R %s (> .10, white %s) · brow top %s (>= .15)' % (rd['HALO'][0], rd['CORE'][0], rd['eyes'][0]['white'] if rd['eyes'] else '-', rd['BROW'][0]), ok(rd['pass']), False),
                     ('step 1 %s' % ('PASS' if rd['pass'] else 'FAIL'), ok(rd['pass']), True)])
rows.append(r1)

# ---- row 2: expressions
s2 = R['step2']; gg = s2['guards']; r2 = Image.new('RGB', (W, 390 + 70), 'white'); d = ImageDraw.Draw(r2)
box = s2['crop390']
for i, (k, n) in enumerate((('XN', 'NEUTRAL'), ('XT', 'TIRED'), ('XK', 'KIND'))):
    t = Image.open(f'{D}/{k}-close.png').convert('RGB').resize((390, 390), Image.LANCZOS); x = 10 + i * 400; r2.paste(t, (x, 0))
    sub = {'XN': 'glow 1.0 pale blue', 'XT': 'eye area %.0f %% · corner %s px · diff %s' % (gg['LIDS'][0] * 100, gg['MOUTH_TIRED'][0], gg['DIFF_TIRED'][0]),
           'XK': 'corner %s px · diff %s · eye area %.0f %%' % (gg['MOUTH_KIND'][0], gg['DIFF_KIND'][0], s2['kindEyeArea'] * 100)}[k]
    text(d, x, 394, [(n + ' (390 px, post)', BLACK, True), (sub, GREY, False)])
text(d, 1215, 10, [('STEP 2 guards @390', BLACK, True)] + [('%s: %s' % (kk, g(v)), ok(v[1]), False) for kk, v in gg.items()] +
     [('', BLACK, False), ('face crop (dashed in NEUTRAL) =', GREY, False), ('NEUTRAL landmarks + 30 %', GREY, False), ('TIRED includes the 8° head pitch', GREY, False)], 12)
d.rectangle([10 + box[0], box[1], 10 + box[2], box[3]], outline=(255, 210, 0), width=1)
rows.append(r2)

# ---- row 3: poses
s3 = R['step3']; tw = 304; r3 = Image.new('RGB', (W, round(tw * 16 / 9) + 125), 'white'); d = ImageDraw.Draw(r3)
READ = {'HOOK_POWER': 'towering, grips, glares', 'LEAN_DOWN': 'bends, peers, braces', 'TIRED_HUNCH': 'slumped, weary, resting', 'CHEST_TAP': 'touched, gentle, sincere', 'KNEEL_SMILE': 'kneels, warm, golden'}
CAM = {'HOOK_POWER': 'frame C', 'LEAN_DOWN': 'two-shot, hero shoulder', 'TIRED_HUNCH': 'medium, plaza', 'CHEST_TAP': 'medium, plaza', 'KNEEL_SMILE': 'frame C'}
for i, k in enumerate(('HOOK_POWER', 'LEAN_DOWN', 'TIRED_HUNCH', 'CHEST_TAP', 'KNEEL_SMILE')):
    o = s3[k]; f = f'{D}/{k}-C.png' if P[k].get('screen') else f'{D}/{k}-shot.png'; t = tile(f, tw); x = 8 + i * (tw + 13); r3.paste(t, (x, 0))
    ln = [(k, BLACK, True), (CAM[k] + ' · "' + READ[k] + '"', GREY, False), ('limbs %s' % g(o['LIMBS']), ok(o['LIMBS'][1]), False)]
    if 'ABOVE' in o: ln.append(('above ridge %s' % g(o['ABOVE']), ok(o['ABOVE'][1]), False))
    if 'M2' in o: ln.append(('M2 eyes brightest %s' % ('PASS' if o['M2'][1] else 'FAIL'), ok(o['M2'][1]), False))
    if 'shot' in o: ln.append(('eyes %.0f %% from top · cam clear %s' % (o['shot']['eyesY'] * 100, o['shot']['clearance']), ok(o['EYES_IN'][1] and o['CLEAR'][1]), False))
    if 'EYE_HEIGHT' in o: ln.append(('eyes %.0f studs = %.0f hero-h (spec ~2) FAIL' % (o['shot']['eyeWorldY'], o['EYE_HEIGHT'][0]) if not o['EYE_HEIGHT'][1] else 'eyes %.1f hero-heights PASS' % o['EYE_HEIGHT'][0], ok(o['EYE_HEIGHT'][1]), False))
    ln.append(('birds: %s' % ('yes' if k == 'HOOK_POWER' else 'removed'), GREY, False))
    text(d, x, t.height + 4, ln, 11)
rows.append(r3)

# ---- row 4: skin detail
s4 = R.get('step4'); r4 = Image.new('RGB', (W, 390 + 60), 'white'); d = ImageDraw.Draw(r4)
ims = [(f'{D}/HOOK_POWER-C.png', 'frame C before'), (f'{D}/DET-C.png', 'frame C + frost detail'), (f'{D}/XN-close.png', 'close-up before'), (f'{D}/DETX-close.png', 'close-up + frost detail')]
for i, (f, n) in enumerate(ims):
    im = Image.open(f).convert('RGB')
    if im.width != im.height: im = im.crop((int(im.width * .2), int(im.height * .12), int(im.width * .8), int(im.height * .12 + im.width * .6)))   # the Giant's head + shoulders
    r4.paste(im.resize((390, 390), Image.LANCZOS), (10 + i * 398, 0)); text(d, 10 + i * 398, 394, [(n, BLACK, True)])
verdict = 'KEPT as opt-in surface.detail (not on the locked hook)' if DET == 'kept' else 'DROPPED'
text(d, 10, 412, [('STEP 4 skin detail: %s · Giant luma %s → %s, change %s (<= 3 %%) · M2 %s' % (verdict, s4['luma'][0], s4['luma'][1], g(s4['VALUE']), 'PASS' if s4['M2'][1] else 'FAIL'), ok(s4['pass']) if verdict == 'KEPT' else RED, True)])
rows.append(r4)

H = sum(x.height + 14 for x in rows) + 40; sh = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(sh)
d.text((10, 8), 'SUNSET GIANT — POLISH (acting-ready): eyes · expressions · named poses · skin detail', fill=BLACK, font=F(16, True)); y = 36
for x in rows: sh.paste(x, (0, y)); y += x.height + 14
sh.save(f'{OUT}/polish.png'); print('wrote', f'{OUT}/polish.png', sh.size)
for i, x in enumerate(rows): x.save(f'{OUT}/polish/row{i + 1}.png')
