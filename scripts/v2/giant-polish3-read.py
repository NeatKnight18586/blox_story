#!/usr/bin/env python3
"""scripts/v2/giant-polish3-read.py — Sunset Giant GIANT FINAL FIXES guards (owner D3 / D4 / D5; numpy + PIL + tesseract). Guards only guard; the owner judges by eye.
D3 KNEEL_SMILE (frame C): M2 eyes brightest (mean eye luma >= the frame's p99, giantread) + GOLD (in the eye pixels, mean sRGB R > G > B and R - B >= .25).
   The KIND mouth is closed (F2.expr.kind.mouth.dr = 0: no cavity) — no guard, it is data.
D4 IT_MARK hold: letter-vs-beard luma contrast >= .25 (letters vs a 6 px ring), cap >= 28 px @390, OCR == "IT", facing <= 15°, fully visible, eyes brightest.
D5 EYE_ECU: each eye >= 20 % of the frame width, NEUTRAL, camera >= 2 studs from geometry, both eyes in frame.
RETIRED by owner (POLISH 3 D2, no tight close-ups of the Giant's face): the close-up BROW shadow guard and DIFF_TIRED (code kept in giant-polish2-read.py).
  python3 scripts/v2/giant-polish3-read.py [renders/sunset-giant/polish3] → <dir>/polish3read.json"""
import json, os, sys, subprocess, tempfile, importlib.util
import numpy as np
from PIL import Image, ImageOps
H0 = os.path.dirname(os.path.abspath(__file__))
def _load(n, f):
    s = importlib.util.spec_from_file_location(n, os.path.join(H0, f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
GR = _load('giantread', 'giantread.py')
D = sys.argv[1] if len(sys.argv) > 1 else 'renders/sunset-giant/polish3'
P = json.load(open(f'{D}/pose.json'))
g = lambda v, ok, note: [v, bool(ok), note]
res = {}


def ocr(png):
    m = Image.open(png).convert('L'); bb = m.point(lambda x: 255 if x > 127 else 0).getbbox()
    if not bb: return ''
    c = m.crop((max(0, bb[0] - 12), max(0, bb[1] - 12), bb[2] + 12, bb[3] + 12)); c = ImageOps.invert(c); s = 220 / c.height; c = c.resize((max(1, int(c.width * s)), 220), Image.LANCZOS)
    with tempfile.NamedTemporaryFile(suffix='.png') as f:
        c.save(f.name); return subprocess.run(['tesseract', f.name, '-', '--psm', '7', '-c', 'tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ'], capture_output=True, text=True).stdout.strip()


# ---- D3 KNEEL_SMILE: M2 + gold eyes (frame C at 390, eye mask from the masks png)
rd = GR.read(f'{D}/KNEEL_SMILE-C.png', f'{D}/KNEEL_SMILE.masks.json')
fr = np.asarray(Image.open(f'{D}/KNEEL_SMILE-C.png').convert('RGB').resize((390, round(390 * 1920 / 1080)), Image.LANCZOS)).astype(np.float64) / 255
M = np.asarray(Image.open(f'{D}/KNEEL_SMILE.masks.png').convert('RGB')); eyes = M[..., 1] > 127
px = fr[eyes]; mean = px.mean(0); L = px @ np.array([.2126, .7152, .0722]); core = px[L >= np.percentile(L, 50)].mean(0)   # all eye pixels + the brighter half (the lit core)
rgb = lambda a: [round(float(x), 3) for x in a]
ok_gold = lambda a: bool(a[0] > a[1] > a[2] and a[0] - a[2] >= .25)
res['D3'] = {'M2': g([round(rd['M2']['eye'], 3), round(rd['M2']['p99'], 3)], rd['M2']['pass'], 'mean eye luma >= frame p99'),
             'GOLD': g({'mean': rgb(mean), 'core': rgb(core), 'eyePx': int(eyes.sum())}, ok_gold(mean) and ok_gold(core), 'eye pixels: R > G > B and R - B >= .25 (mean of all eye pixels AND of the brighter half)')}
res['D3']['pass'] = res['D3']['M2'][1] and res['D3']['GOLD'][1]


# ---- D4 IT_MARK hold
def itread(k):
    s = P[k]['shot']; w = s['word']; base = f'{D}/{k}-shot'
    vis = np.asarray(Image.open(base + '.word.png').convert('L')) > 127; flat = np.asarray(Image.open(base + '.wordflat.png').convert('L')) > 127
    frame = np.asarray(Image.open(base + '.png').convert('RGB').resize(vis.shape[::-1], Image.LANCZOS)).astype(np.float64); Lf = GR.luma(frame)
    Mk = np.asarray(Image.open(base + '.masks.png').convert('RGB')); ey = (Mk[..., 1] > 127) & (Mk[..., 0] < 128)
    rr = vis.copy()
    for _ in range(6): rr = rr | np.roll(rr, 1, 0) | np.roll(rr, -1, 0) | np.roll(rr, 1, 1) | np.roll(rr, -1, 1)
    ringm = rr & ~vis & ~flat
    con = float(Lf[vis].mean() - Lf[ringm].mean()) if vis.any() and ringm.any() else 0
    e, p99 = (float(Lf[ey].mean()) if ey.any() else 0), float(np.percentile(Lf, 99)); txt = ocr(base + '.wordflat.png'); vf = float(vis.sum() / max(1, flat.sum()))
    return {'CAP': g(min(w['capPx390']), min(w['capPx390']) >= 28, 'cap height >= 28 px @390'), 'OCR': g(txt, txt == 'IT', 'tesseract on the flat letter mask == IT'),
            'CONTRAST': g(round(con, 3), con >= .25, 'letters brighter than the 6 px ring (beard), luma diff >= .25'), 'FACING': g(w['faceDeg'], w['faceDeg'] <= 15, 'letters face the camera within 15°'),
            'VISIBLE': g(round(vf, 3), vf >= .98, 'visible / flat letter pixels >= .98'), 'EYES': g([round(e, 3), round(p99, 3)], e >= p99, 'mean eye luma >= p99 of the shot'), 'it': w['it'],
            'letterLuma': round(float(Lf[vis].mean()), 3), 'ringLuma': round(float(Lf[ringm].mean()), 3)}


res['D4'] = {'IT_MARK': itread('IT_MARK')}
res['D4']['pass'] = all(v[1] for k, v in res['D4']['IT_MARK'].items() if k.isupper())

# ---- D5 EYE_ECU
e = P['EYE_ECU']; s = e['shot']; fw = s['ecu']['eyeWidthFrac']
res['D5'] = {'EYE_FILL': g(fw, min(fw) >= .20, 'each eye >= 20 % of the frame width'), 'EXPR': g(e.get('expr', 'neutral'), e.get('expr', 'neutral') == 'neutral', 'NEUTRAL'),
             'CLEAR': g(s['clearance'], s['clearance'] is None or s['clearance'] >= 2, 'camera >= 2 studs from geometry'),
             'IN_FRAME': g([[round(x / s['W'], 2), round(y / s['H'], 2)] for x, y in s['eyes']], all(0 < x < s['W'] and 0 < y < s['H'] for x, y in s['eyes']), 'both eye centres in frame'), 'size': s['ecu']['size'], 'cam': s['cam']}
res['D5']['pass'] = all(v[1] for k, v in res['D5'].items() if k.isupper())

# ---- the 5 poses: limbs (as round 2)
for k in ('HOOK_POWER', 'LEAN_DOWN', 'TIRED_HUNCH', 'IT_MARK', 'KNEEL_SMILE'):
    if k not in P: continue
    ls = P[k].get('limbs') or []; wv = min([min(x for x in (l['body'], l['leg'], l['otherArm'], l['ridge'] if l['ridge'] is not None else 9)) for l in ls] or [9])
    res.setdefault('poses', {})[k] = {'LIMBS': g(round(wv, 4), wv >= -.02, 'arm clearance >= -.02 S')}
json.dump(res, open(f'{D}/polish3read.json', 'w'), indent=1)
for k, v in res.items(): print(k, json.dumps(v)[:700])
