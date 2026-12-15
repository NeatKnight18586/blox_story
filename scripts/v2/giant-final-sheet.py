#!/usr/bin/env python3
"""scripts/v2/giant-final-sheet.py — Sunset Giant GIANT FINAL FIXES review sheet review/sunset-giant/final.png (2000 wide; the five 390 px tiles of row 1 do not fit 1600).
row 1 = HOOK_POWER (the locked hook frame0-final2.png) · LEAN_DOWN · TIRED_HUNCH · IT_MARK · KNEEL_SMILE at 390 px
row 2 = KNEEL_SMILE before / after · IT_MARK hold before / after · the EYE_ECU
BEFORE tiles are cut from the committed POLISH 2 sheet review/sunset-giant/polish2/row4.png (+ its polish2read.json numbers). Tiles + rows are copied to review/sunset-giant/final/.
  python3 scripts/v2/giant-final-sheet.py [renders/sunset-giant/polish3]"""
import json, sys, os, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFont
D = sys.argv[1] if len(sys.argv) > 1 else 'renders/sunset-giant/polish3'
OUT = 'review/sunset-giant'; os.makedirs(f'{OUT}/final', exist_ok=True)
R, B = json.load(open(f'{D}/polish3read.json')), json.load(open(f'{OUT}/polish2/polish2read.json'))
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
GREEN, RED, BLACK, GREY = (0, 110, 0), (170, 0, 0), (0, 0, 0), (90, 90, 90)
ok = lambda p: GREEN if p else RED
st = lambda v: 'PASS' if v[1] else 'FAIL'
W = 2000


def text(d, x, y, lines, s=12):
    for i, (t, c, b) in enumerate(lines): d.text((x, y + (s + 3) * i), t, fill=c, font=F(s, b))


def fit(p, w, h=None):
    t = p if isinstance(p, Image.Image) else Image.open(p); t = t.convert('RGB'); return t.resize((w, h or round(w * t.height / t.width)), Image.LANCZOS)


hook = f'{OUT}/frame0-final2.png'
# ---- row 1: the five poses at 390
tw, th = 390, 693; r1 = Image.new('RGB', (W, th + 96), 'white'); d = ImageDraw.Draw(r1)
P5 = [('HOOK_POWER', hook, 'the LOCKED hook (frame0-final2), frame C'), ('LEAN_DOWN', f'{D}/LEAN_DOWN-shot.png', 'low over-the-shoulder, leans + peers'), ('TIRED_HUNCH', f'{D}/TIRED_HUNCH-shot.png', 'medium, plaza, slumped + weary'),
      ('IT_MARK', f'{D}/IT_MARK-shot.png', 'medium, plaza, marked "IT" (hold)'), ('KNEEL_SMILE', f'{D}/KNEEL_SMILE-C.png', 'frame C, closed-mouth smile, gold eyes')]
for i, (k, f, n) in enumerate(P5):
    x = 8 + i * (tw + 8); r1.paste(fit(f, tw, th), (x, 0)); ln = [(k, BLACK, True), (n, GREY, False)]
    if k in R.get('poses', {}): ln.append(('limbs %s' % st(R['poses'][k]['LIMBS']), ok(R['poses'][k]['LIMBS'][1]), False))
    if k == 'KNEEL_SMILE': ln.append(('M2 eyes brightest %s vs p99 %s: %s' % (R['D3']['M2'][0][0], R['D3']['M2'][0][1], st(R['D3']['M2'])), ok(R['D3']['M2'][1]), False))
    text(d, x, th + 4, ln, 12)

# ---- row 2: before / after + ECU
pw = 300; ph = round(pw * 693 / 390); r2 = Image.new('RGB', (W, ph + 140), 'white'); d = ImageDraw.Draw(r2)
row4 = Image.open(f'{OUT}/polish2/row4.png').convert('RGB'); crop = lambda i: row4.crop((8 + i * 317, 0, 8 + i * 317 + 304, 540))
kb, ib = B['poses']['KNEEL_SMILE'], B['D4']['IT_MARK']; k3, i3 = R['D3'], R['D4']['IT_MARK']
x = 8
tiles = [(crop(4), 'KNEEL_SMILE BEFORE (POLISH 2)', [('M2 eyes %s vs p99 %s: %s' % (kb['M2'][0][0], kb['M2'][0][1], 'PASS' if kb['M2'][1] else 'FAIL'), ok(kb['M2'][1]), False), ('open-mouth KIND, olive-gold eyes', GREY, False)]),
         (f'{D}/KNEEL_SMILE-C.png', 'KNEEL_SMILE AFTER', [('M2 eyes %s vs p99 %s: %s' % (k3['M2'][0][0], k3['M2'][0][1], st(k3['M2'])), ok(k3['M2'][1]), False),
                                                           ('GOLD R/G/B %s: %s' % (k3['GOLD'][0]['mean'], st(k3['GOLD'])), ok(k3['GOLD'][1]), False), ('(bright half %s)' % k3['GOLD'][0]['core'], GREY, False), ('closed-mouth smile, gold #FFC86B x1.3', GREY, False)]),
         (crop(3), 'IT_MARK hold BEFORE (POLISH 2)', [('contrast %s: %s' % (ib['CONTRAST'][0], 'PASS' if ib['CONTRAST'][1] else 'FAIL'), ok(ib['CONTRAST'][1]), False), ('eyes %s vs p99 %s' % (ib['EYES'][0][0], ib['EYES'][0][1]), GREY, False)]),
         (f'{D}/IT_MARK-shot.png', 'IT_MARK hold AFTER', [('contrast %s (>= .25): %s' % (i3['CONTRAST'][0], st(i3['CONTRAST'])), ok(i3['CONTRAST'][1]), False), ('letters %s vs beard %s' % (i3['letterLuma'], i3['ringLuma']), GREY, False),
                                                           ('eyes %s vs p99 %s: %s' % (i3['EYES'][0][0], i3['EYES'][0][1], st(i3['EYES'])), ok(i3['EYES'][1]), False), ('OCR "%s" · cap %s px' % (i3['OCR'][0], i3['CAP'][0]), ok(i3['OCR'][1] and i3['CAP'][1]), False)])]
for im, n, ln in tiles:
    r2.paste(fit(im, pw, ph), (x, 0)); text(d, x, ph + 4, [(n, BLACK, True)] + ln, 11); x += pw + 10
x += 10; e5 = R['D5']; ew = W - x - 8; eh = round(ew * 900 / 1800); r2.paste(fit(f'{D}/EYE_ECU-shot.png', ew, eh), (x, 0))
text(d, x, eh + 6, [('EYE_ECU (new): both eyes + brow, NEUTRAL, frame-C angle / light / post', BLACK, True), ('each eye %s of the frame width (>= .20): %s' % (e5['EYE_FILL'][0], st(e5['EYE_FILL'])), ok(e5['EYE_FILL'][1]), False),
                     ('camera = frame C zoomed (fov %s°), clearance %s studs: %s' % (e5['cam']['fov'], e5['CLEAR'][0], st(e5['CLEAR'])), ok(e5['CLEAR'][1]), False), ('for "The Giant\'s eyes find me again"', GREY, False)], 12)

rows = [r1, r2]; H = sum(x.height + 14 for x in rows) + 40; sh = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(sh)
d.text((10, 8), 'SUNSET GIANT — GIANT FINAL FIXES: locked hook · no tight close-ups · closed-mouth KIND, gold eyes · whiter IT mark · eye ECU', fill=BLACK, font=F(16, True)); y = 36
for x in rows: sh.paste(x, (0, y)); y += x.height + 14
sh.save(f'{OUT}/final.png'); print('wrote', f'{OUT}/final.png', sh.size)
for i, x in enumerate(rows): x.save(f'{OUT}/final/row{i + 1}.png')
for k, f in (('LEAN_DOWN', 'LEAN_DOWN-shot'), ('TIRED_HUNCH', 'TIRED_HUNCH-shot'), ('IT_MARK', 'IT_MARK-shot'), ('KNEEL_SMILE', 'KNEEL_SMILE-C'), ('EYE_ECU', 'EYE_ECU-shot')): fit(f'{D}/{f}.png', 780 if k != 'EYE_ECU' else 1200).save(f'{OUT}/final/{k}.png')
shutil.copy(f'{D}/polish3read.json', f'{OUT}/final/polish3read.json')
