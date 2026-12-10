#!/usr/bin/env python3
"""scripts/v2/giant-polish2-sheet.py — Sunset Giant POLISH 2 review sheet review/sunset-giant/polish2.png (1600 wide) + the new hook
review/sunset-giant/frame0-final2.png. row 1 = hook BEFORE / AFTER (eyes) + eye close-up BEFORE / AFTER (eye level) · row 2 = NEUTRAL / TIRED / KIND
at eye level, 390 px + guards · row 3 = IT_MARK 4 frames (start · 0.2 s · 0.4 s · hold) · row 4 = HOOK_POWER · LEAN_DOWN · TIRED_HUNCH · IT_MARK ·
KNEEL_SMILE. Tiles are copied to review/sunset-giant/polish2/.
  python3 scripts/v2/giant-polish2-sheet.py [renders/sunset-giant/polish2] [renders/sunset-giant/polish2ref]"""
import json, sys, os, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFont
D = sys.argv[1] if len(sys.argv) > 1 else 'renders/sunset-giant/polish2'
REF = sys.argv[2] if len(sys.argv) > 2 else 'renders/sunset-giant/polish2ref'
P, R = json.load(open(f'{D}/pose.json')), json.load(open(f'{D}/polish2read.json'))
OUT = 'review/sunset-giant'; os.makedirs(f'{OUT}/polish2', exist_ok=True)
shutil.copy(f'{D}/HOOK_POWER-C.png', f'{OUT}/frame0-final2.png')
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
GREEN, RED, BLACK, GREY = (0, 110, 0), (170, 0, 0), (0, 0, 0), (90, 90, 90)
ok = lambda p: GREEN if p else RED
gs = lambda v: '%s %s' % (v[0], 'PASS' if v[1] else 'FAIL')
W = 1600


def text(d, x, y, lines, s=12):
    for i, (t, c, b) in enumerate(lines): d.text((x, y + (s + 3) * i), t, fill=c, font=F(s, b))


def fit(p, w, h=None):
    t = Image.open(p).convert('RGB'); return t.resize((w, h or round(w * t.height / t.width)), Image.LANCZOS)


rows = []
# ---- row 1: eyes
d1 = R['D1']; r1 = Image.new('RGB', (W, 480 + 110), 'white'); d = ImageDraw.Draw(r1)
r1.paste(fit('review/sunset-giant/frame0-final.png', 270, 480), (10, 0)); r1.paste(fit(f'{D}/HOOK_POWER-C.png', 270, 480), (290, 0))
eyeC = np.asarray(Image.open(f'{D}/XN-close.eyes.png').convert('RGB')).astype(int); m = (eyeC[..., 0] > 100); ys, xs = np.where(m); cx, cy = int(xs.mean()), int(ys.mean()); zb = (cx - 70, cy - 70, cx + 70, cy + 70)
for i, f in enumerate((f'{REF}/c0-XN-close.png', f'{D}/XN-close.png')):
    full = Image.open(f).convert('RGB'); x = 580 + i * 505
    r1.paste(full.resize((300, 300), Image.LANCZOS), (x, 0)); r1.paste(full.crop(zb).resize((195, 195), Image.LANCZOS), (x + 305, 0))
h, hb, c, cb = d1['hook'], d1['hookBefore'], d1['close'], d1['closeBefore']
text(d, 10, 484, [('hook BEFORE (frame0-final)', BLACK, True), ('B-R %s · white %s' % (hb['CORE'][0], hb['WHITE'][0]), GREY, False)], 11)
text(d, 290, 484, [('hook AFTER = frame0-final2', BLACK, True), ('core B-R %s (>=.25)' % gs(h['CORE']), ok(h['CORE'][1]), False), ('white %s (<=.15)' % gs(h['WHITE']), ok(h['WHITE'][1]), False),
                   ('M2 eye %s >= p99 %s %s' % (h['M2'][0][0], h['M2'][0][1], 'PASS' if h['M2'][1] else 'FAIL'), ok(h['M2'][1]), False),
                   ('outside eye+bloom ring: %s px %s' % (d1['OUT'][0], 'PASS' if d1['OUT'][1] else 'FAIL'), ok(d1['OUT'][1]), False), ('ring = eye-glow reach; >2/255 within %s eye-r' % d1['ring']['visibleExtentEyeR'], GREY, False)], 11)
text(d, 580, 304, [('close-up BEFORE (old core, eye level) + zoom', BLACK, True), ('B-R %s · white %s · brow %s' % (cb['CORE'][0], cb['WHITE'][0], cb['BROW'][0]), GREY, False)], 11)
text(d, 1085, 304, [('close-up AFTER + zoom', BLACK, True), ('core B-R %s' % gs(c['CORE']), ok(c['CORE'][1]), False), ('white %s' % gs(c['WHITE']), ok(c['WHITE'][1]), False),
                    ('brow %s (>= .15; best keeping the hook guard)' % gs(c['BROW']), ok(c['BROW'][1]), False)], 11)
text(d, 580, 400, [('D1: one global eye core {red x.3, cap 2.6}, no per-shot setting.', BLACK, False), ('Brow: eye-material shade / contact AO and brow +.02 S tried;', GREY, False),
                   ('none reached .10 at eye level with M2 + hook guard holding.', GREY, False)], 11)
rows.append(r1)

# ---- row 2: expressions at eye level
d2, d3 = R['D2'], R['D3']; r2 = Image.new('RGB', (W, 390 + 64), 'white'); d = ImageDraw.Draw(r2); box = d2['crop390']
for i, (k, n) in enumerate((('XN', 'NEUTRAL'), ('XT', 'TIRED'), ('XK', 'KIND x1.5'))):
    t = fit(f'{D}/{k}-close.png', 390, 390); x = 10 + i * 400; r2.paste(t, (x, 0)); cam = d3[k]
    sub = {'XN': 'eye level: cam - eye %s S · pitch %s°' % (cam['HEIGHT'][0], cam['PITCH'][0]),
           'XT': 'corner %s px · lids %s · diff %s' % (d2['TIRED']['MOUTH_TIRED'][0], d2['TIRED']['LIDS'][0], d2['TIRED']['DIFF_TIRED'][0]),
           'XK': 'corner %s px · diff %s · mouth warm %s' % (d2['MOUTH_KIND'][0], d2['DIFF_KIND'][0], d2['MOUTH_WARM'][0])}[k]
    text(d, x, 394, [(n + ' (390 px, 3/4 20°, eye level)', BLACK, True), (sub, GREY, False)], 11)
d.rectangle([10 + box[0], box[1], 10 + box[2], box[3]], outline=(255, 210, 0), width=1)
gl = [('D2 KIND x1.5 @390', BLACK, True), ('DIFF_KIND %s (>= .08)' % gs(d2['DIFF_KIND']), ok(d2['DIFF_KIND'][1]), False), ('MOUTH_KIND %s px (>= 6)' % gs(d2['MOUTH_KIND']), ok(d2['MOUTH_KIND'][1]), False),
      ('MOUTH_WARM R-B %s' % gs(d2['MOUTH_WARM']), ok(d2['MOUTH_WARM'][1]), False), ('icicles in mouth removed: %s' % d2['iciclesInMouthRemoved'], GREY, False), ('', BLACK, False),
      ('TIRED (unchanged data, new camera)', BLACK, True)] + [('%s %s' % (k, gs(v)), ok(v[1]), False) for k, v in d2['TIRED'].items()] + [('', BLACK, False), ('D3 camera', BLACK, True)] + \
     [('%s: h %+.3f S · pitch %+.1f° %s' % (k, v['HEIGHT'][0], v['PITCH'][0], 'PASS' if v['HEIGHT'][1] and v['PITCH'][1] else 'FAIL'), ok(v['HEIGHT'][1] and v['PITCH'][1]), False) for k, v in d3.items() if k != 'pass']
text(d, 1215, 4, gl, 12)
rows.append(r2)

# ---- row 3: IT_MARK frames
d4 = R['D4']; tw = 300; th = round(tw * 16 / 9); r3 = Image.new('RGB', (W, th + 120), 'white'); d = ImageDraw.Draw(r3)
for i, (k, n) in enumerate((('IT_t0', 'start (t 0, scale .6)'), ('IT_t02', '0.2 s (overshoot)'), ('IT_t04', '0.4 s (formed)'), ('IT_MARK', 'hold (t 1.0)'))):
    x = 10 + i * (tw + 8); r3.paste(fit(f'{D}/{k}-shot.png', tw, th), (x, 0)); o = d4[k]
    text(d, x, th + 4, [(n, BLACK, True), ('scale %s · glow %s' % (o['it']['scale'], o['it']['glow']), GREY, False), ('cap %s px · OCR "%s"' % (o['CAP'][0], o['OCR'][0]), ok(o['CAP'][1] and o['OCR'][1]), False),
                        ('contrast %s · facing %s°' % (o['CONTRAST'][0], o['FACING'][0]), ok(o['CONTRAST'][1] and o['FACING'][1]), False), ('visible %s · eyes %s vs p99 %s' % (o['VISIBLE'][0], o['EYES'][0][0], o['EYES'][0][1]), ok(o['VISIBLE'][1] and o['EYES'][1]), False)], 11)
o = d4['IT_MARK']
text(d, 10 + 4 * (tw + 8), 4, [('D4 IT_MARK (hold) guards', BLACK, True)] + [('%s %s' % (k, gs(v)), ok(v[1]), False) for k, v in o.items() if k.isupper()] +
     [('', BLACK, False), ('itMark({at}) → grow [at, at+.4]', GREY, False), ('scale .6 → 1 + overshoot, glow in,', GREY, False), ('then hold (parts/frostletters.js)', GREY, False),
      ('TIRED_HUNCH body, head level,', GREY, False), ('TIRED face, L3 letters on the', GREY, False), ('beard front, medium from the plaza', GREY, False)], 12)
rows.append(r3)

# ---- row 4: final pose set
d5 = R['D5']; tw = 304; th = round(tw * 16 / 9); r4 = Image.new('RGB', (W, th + 110), 'white'); d = ImageDraw.Draw(r4)
READ = {'HOOK_POWER': 'towering, glaring, ancient', 'LEAN_DOWN': 'leans, peers, curious', 'TIRED_HUNCH': 'slumped, weary, resting', 'IT_MARK': 'marked, tired, resigned', 'KNEEL_SMILE': 'kneels, warm, golden'}
CAM = {'HOOK_POWER': 'frame C', 'LEAN_DOWN': 'low OTS behind the hero', 'TIRED_HUNCH': 'medium, plaza', 'IT_MARK': 'medium, plaza', 'KNEEL_SMILE': 'frame C'}
for i, k in enumerate(('HOOK_POWER', 'LEAN_DOWN', 'TIRED_HUNCH', 'IT_MARK', 'KNEEL_SMILE')):
    f = f'{D}/{k}-C.png' if os.path.exists(f'{D}/{k}-C.png') else f'{D}/{k}-shot.png'; x = 8 + i * (tw + 13); r4.paste(fit(f, tw, th), (x, 0)); o = R['poses'].get(k, {})
    ln = [(k, BLACK, True), (CAM[k] + ' · "' + READ[k] + '"', GREY, False), ('limbs %s' % gs(o['LIMBS']), ok(o['LIMBS'][1]), False)]
    if 'M2' in o: ln.append(('M2 eyes brightest %s' % ('PASS' if o['M2'][1] else 'FAIL'), ok(o['M2'][1]), False))
    if k == 'LEAN_DOWN': ln += [('hero %s · corner %s' % (gs(d5['HERO']), 'PASS' if d5['CORNER'][1] else 'FAIL'), ok(d5['HERO'][1] and d5['CORNER'][1]), False),
                                ('face covered %s · eyes y %s' % (gs(d5['FACE_CLEAR']), d5['EYES_UPPER'][0]), ok(d5['FACE_CLEAR'][1] and d5['EYES_UPPER'][1]), False),
                                ('gaze at hero %s° · cam pitch %s°' % (d5['GAZE'][0], d5['camPitch']), ok(d5['GAZE'][1]), False)]
    if k == 'IT_MARK': ln.append(('OCR "%s" · cap %s px' % (d4['IT_MARK']['OCR'][0], d4['IT_MARK']['CAP'][0]), ok(d4['IT_MARK']['OCR'][1] and d4['IT_MARK']['CAP'][1]), False))
    text(d, x, th + 4, ln, 11)
rows.append(r4)

H = sum(x.height + 14 for x in rows) + 40; sh = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(sh)
d.text((10, 8), 'SUNSET GIANT — POLISH 2: bluer eye core (global) · KIND x1.5 + eye-level close-ups · IT mark · final pose set', fill=BLACK, font=F(16, True)); y = 36
for x in rows: sh.paste(x, (0, y)); y += x.height + 14
sh.save(f'{OUT}/polish2.png'); print('wrote', f'{OUT}/polish2.png', sh.size)
for i, x in enumerate(rows): x.save(f'{OUT}/polish2/row{i + 1}.png')
shutil.copy(f'{D}/polish2read.json', f'{OUT}/polish2/polish2read.json')
