#!/usr/bin/env python3
"""scripts/v2/giant-polish2-read.py — Sunset Giant POLISH 2 guards (owner D1-D5; numpy + PIL + tesseract). Guards only guard; the owner judges by eye.
D1 EYES (global core {red .3, cap 2.6}): hook frame C + eye-level XN close-up via giant-eye-read.py (CORE linear B-R >= .25, WHITE <= 15 %,
   [BROW >= 15 % close-up: RETIRED by owner, POLISH 3], M2 frame C); OUT = hook pixels changed vs frame0-final OUTSIDE the eye mask + its bloom ring (owner option A: the ring =
   every pixel the eye core's bloom reaches = where the eyes-off render differs from BEFORE or AFTER), must be 0; + the visible extent (> 2/255).
D2 KIND x1.5: DIFF_KIND >= .08 (face crop = NEUTRAL landmarks + 30 %, 390 px), MOUTH_KIND corner shift >= 6 px @390, mouth interior warm dark
   (mean R > B in the open-mouth pixels) + icicles removed from the mouth; TIRED re-measured (MOUTH_TIRED >= 4, LIDS <= .6, DIFF_TIRED >= .08).
D3 close-up camera: height - eye height within ±.05 S, pitch within ±5°, yaw 20°.
D4 IT_MARK: cap >= 28 px @390, OCR on the flat letter mask == "IT", letter-vs-background luma contrast >= .25 (letters vs a 6 px ring), facing
   <= 15°, fully visible (visible / flat letter pixels >= .98), eyes brightest (mean eye luma >= the frame's 99th percentile, the shot @390).
D5 LEAN_DOWN: hero share <= 25 % and in a bottom corner (centroid y >= .66, x <= .33 or >= .67), nothing in front of the face (face box brow ->
   mouth occluded <= 1 %), eyes in the upper third, gaze at the hero <= 10°.
  python3 scripts/v2/giant-polish2-read.py [renders/sunset-giant/polish2] [renders/sunset-giant/polish2ref] → <dir>/polish2read.json"""
import json, os, sys, subprocess, tempfile, importlib.util
import numpy as np
from PIL import Image, ImageOps
H0 = os.path.dirname(os.path.abspath(__file__))
def _load(n, f):
    s = importlib.util.spec_from_file_location(n, os.path.join(H0, f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
ER, GR = _load('eyeread', 'giant-eye-read.py'), _load('giantread', 'giantread.py')
D = sys.argv[1] if len(sys.argv) > 1 else 'renders/sunset-giant/polish2'
REF = sys.argv[2] if len(sys.argv) > 2 else 'renders/sunset-giant/polish2ref'
BEFORE = 'review/sunset-giant/frame0-final.png'
P = json.load(open(f'{D}/pose.json'))
rgb = lambda p: np.asarray(Image.open(p).convert('RGB')).astype(int)
g = lambda v, ok, note: [v, bool(ok), note]
res = {}


def eyeguards(mode, *a):
    out = subprocess.run([sys.executable, os.path.join(H0, 'giant-eye-read.py'), mode, *a], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


# ---- D1
hook = eyeguards('C', f'{D}/HOOK_POWER-C.png', f'{D}/HOOK_POWER-E.png', f'{D}/HOOK_POWER.masks.json')
B, A, OFF = rgb(BEFORE), rgb(f'{D}/HOOK_POWER-C.png'), rgb(f'{REF}/c1-HOOK_POWER-C.png')
eye = np.asarray(Image.open(f'{D}/HOOK_POWER-E.png').convert('L')) > 127
dil = eye.copy()
for dy in (-1, 0, 1):
    for dx in (-1, 0, 1): dil |= np.roll(np.roll(eye, dy, 0), dx, 1)
ring = (np.abs(OFF - B).max(2) > 0) | (np.abs(OFF - A).max(2) > 0)
ch = np.abs(A - B).max(2); out = int(((ch > 0) & ~dil & ~ring).sum())
ys, xs = np.where(eye); h, w = eye.shape; yy, xx = np.mgrid[0:h, 0:w]; mid = (xs.min() + xs.max()) / 2; dist = np.full((h, w), 1e9)
for sel in (xs < mid, xs >= mid):
    cx, cy, r = xs[sel].mean(), ys[sel].mean(), np.sqrt(sel.sum() / np.pi); dist = np.minimum(dist, (np.hypot(xx - cx, yy - cy) - r) / r)
vis = float(dist[ch > 2].max()) if (ch > 2).any() else 0
close = eyeguards('close', f'{D}/XN-close.png', f'{D}/XN-close.eyes.png')
closeB = eyeguards('close', f'{REF}/c0-XN-close.png', f'{REF}/c0-XN-close.eyes.png')
hookB = eyeguards('C', BEFORE, f'{D}/HOOK_POWER-E.png', f'{D}/HOOK_POWER.masks.json')
res['D1'] = {'hook': {k: v for k, v in hook.items() if k.isupper()}, 'hookBefore': {k: v for k, v in hookB.items() if k.isupper()},
             'OUT': g(out, out == 0, 'hook pixels changed outside eye mask + bloom ring = 0'), 'ring': {'share': round(float(ring.mean()), 4), 'changedPx': int((ch > 0).sum()), 'visibleExtentEyeR': round(vis, 1)},
             'close': {k: v for k, v in close.items() if k.isupper()}, 'closeBefore': {k: v for k, v in closeB.items() if k.isupper()}}
res['D1']['pass'] = hook['CORE'][1] and hook['WHITE'][1] and hook['M2'][1] and out == 0 and close['CORE'][1] and close['WHITE'][1]   # BROW (close-up brow shadow) retired by owner (POLISH 3 D2: no tight close-ups of the Giant's face), code kept; not in the pass

# ---- D2 + D3 (close-ups at eye level, through the post)
S = {k: P[k]['close'] for k in ('XN', 'XT', 'XK')}; sc = 390 / S['XN']['size']
im = {k: np.asarray(Image.open(f'{D}/{k}-close.png').convert('RGB').resize((390, 390), Image.LANCZOS)).astype(np.float64) / 255 for k in S}
mc = {k: np.array(S[k]['marks']['mouthCorner'][0]) * sc for k in S}
pts = np.array([p for ps in S['XN']['marks'].values() for p in ps]) * sc; x0, y0 = pts.min(0); x1, y1 = pts.max(0); px, py = (x1 - x0) * .3, (y1 - y0) * .3
box = [int(max(0, x0 - px)), int(max(0, y0 - py)), int(min(390, x1 + px)), int(min(390, y1 + py))]
crop = lambda a: a[box[1]:box[3], box[0]:box[2]]
diff = {k: round(float(np.abs(crop(im[k]) - crop(im['XN'])).mean()), 4) for k in ('XT', 'XK')}
shift = {k: round(float(np.hypot(*(mc[k] - mc['XN']))), 1) for k in ('XT', 'XK')}
area = {k: int(sum(m.sum() for m in ER.comps(f'{D}/{k}-close.eyes.png'))) for k in S}
# mouth interior: pixels inside the KIND mouth (between the two mouth-corner landmarks, around the mouth mark) that are darker than the NEUTRAL ones
mk = S['XK']['marks']; m0 = np.array(mk['mouth'][0]) * sc; cs = np.array(mk['mouthCorner']) * sc; half = max(6, abs(cs[:, 0].max() - cs[:, 0].min()) / 2 * .6)
mx0, mx1, my0, my1 = int(m0[0] - half), int(m0[0] + half), int(m0[1] - 5), int(m0[1] + 6)
reg = im['XK'][my0:my1, mx0:mx1].reshape(-1, 3); L = reg @ np.array([.2126, .7152, .0722]); dark = reg[L < np.percentile(L, 35)]
warm = float(dark[:, 0].mean() - dark[:, 2].mean()) if len(dark) else None
ic = {k: P[k].get('surface', {}) for k in ('XN', 'XK')}
res['D2'] = {'DIFF_KIND': g(diff['XK'], diff['XK'] >= .08, 'face-crop mean abs diff NEUTRAL→KIND >= 8 %'), 'MOUTH_KIND': g(shift['XK'], shift['XK'] >= 6, 'mouth-corner shift NEUTRAL→KIND >= 6 px @390'),
             'MOUTH_WARM': g(round(warm, 3) if warm is not None else None, True, 'RETIRED by owner (closed-mouth KIND); open-mouth darkest third mean R-B'),
             'iciclesInMouthRemoved': ic['XK'].get('iciclesInMouth'), 'icicles': [ic['XN'].get('icicles'), ic['XK'].get('icicles')], 'mouthBox390': [mx0, my0, mx1, my1],
             'TIRED': {'MOUTH_TIRED': g(shift['XT'], shift['XT'] >= 4, '>= 4 px'), 'LIDS': g(round(area['XT'] / max(1, area['XN']), 3), area['XT'] / max(1, area['XN']) <= .6, 'TIRED eye area <= 60 % of NEUTRAL'),
                       'DIFF_TIRED': g(diff['XT'], True, 'RETIRED by owner (POLISH 3 D2); measured %.3f, was >= .08' % diff['XT'])}, 'kindEyeArea': round(area['XK'] / max(1, area['XN']), 3), 'crop390': box}
res['D2']['pass'] = res['D2']['DIFF_KIND'][1] and res['D2']['MOUTH_KIND'][1]   # POLISH 3 (owner D2/D3): MOUTH_WARM retired (KIND mouth is closed, no cavity), DIFF_TIRED retired (no tight close-ups); both kept as data, not in the pass
cams = {k: S[k]['cam'] for k in S}
res['D3'] = {k: {'HEIGHT': g(c['heightMinusEyeS'], abs(c['heightMinusEyeS']) <= .05, 'camera - eye height within ±.05 S'), 'PITCH': g(c['pitchDeg'], abs(c['pitchDeg']) <= 5, '|pitch| <= 5°'), 'yaw': c['yawDeg'], 'fov': c['fov']} for k, c in cams.items()}
res['D3']['pass'] = all(v['HEIGHT'][1] and v['PITCH'][1] for k, v in res['D3'].items() if k != 'pass')


# ---- D4
def ocr(png):
    m = Image.open(png).convert('L'); bb = m.point(lambda x: 255 if x > 127 else 0).getbbox()
    if not bb: return ''
    c = m.crop((max(0, bb[0] - 12), max(0, bb[1] - 12), bb[2] + 12, bb[3] + 12)); c = ImageOps.invert(c); s = 220 / c.height; c = c.resize((max(1, int(c.width * s)), 220), Image.LANCZOS)
    with tempfile.NamedTemporaryFile(suffix='.png') as f:
        c.save(f.name); return subprocess.run(['tesseract', f.name, '-', '--psm', '7', '-c', 'tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ'], capture_output=True, text=True).stdout.strip()


def itread(k):
    s = P[k]['shot']; w = s['word']; base = f'{D}/{k}-shot'
    vis = np.asarray(Image.open(base + '.word.png').convert('L')) > 127; flat = np.asarray(Image.open(base + '.wordflat.png').convert('L')) > 127
    frame = np.asarray(Image.open(base + '.png').convert('RGB').resize(vis.shape[::-1], Image.LANCZOS)).astype(np.float64); Lf = GR.luma(frame)
    M = np.asarray(Image.open(base + '.masks.png').convert('RGB')); eyes = (M[..., 1] > 127) & (M[..., 0] < 128)
    rr = vis.copy()
    for _ in range(6): rr = rr | np.roll(rr, 1, 0) | np.roll(rr, -1, 0) | np.roll(rr, 1, 1) | np.roll(rr, -1, 1)
    ringm = rr & ~vis & ~flat
    con = float(Lf[vis].mean() - Lf[ringm].mean()) if vis.any() and ringm.any() else 0
    e, p99 = (float(Lf[eyes].mean()) if eyes.any() else 0), float(np.percentile(Lf, 99)); txt = ocr(base + '.wordflat.png'); vf = float(vis.sum() / max(1, flat.sum()))
    return {'CAP': g(min(w['capPx390']), min(w['capPx390']) >= 28, 'cap height >= 28 px @390'), 'OCR': g(txt, txt == 'IT', 'tesseract on the flat letter mask == IT'),
            'CONTRAST': g(round(abs(con), 3), abs(con) >= .25, 'letters vs 6 px ring, |luma diff| >= .25'), 'FACING': g(w['faceDeg'], w['faceDeg'] <= 15, 'letters face the camera within 15°'),
            'VISIBLE': g(round(vf, 3), vf >= .98, 'visible / flat letter pixels >= .98'), 'EYES': g([round(e, 3), round(p99, 3)], e >= p99, 'mean eye luma >= p99 of the shot'), 'it': w['it'], 'letterLuma': round(float(Lf[vis].mean()), 3) if vis.any() else None}


res['D4'] = {k: itread(k) for k in ('IT_MARK', 'IT_t0', 'IT_t02', 'IT_t04')}
res['D4']['pass'] = all(v[1] for k, v in res['D4']['IT_MARK'].items() if k.isupper())

# ---- D5
s = P['LEAN_DOWN']['shot']; M = np.asarray(Image.open(f'{D}/LEAN_DOWN-shot.masks.png').convert('RGB')); hero = M[..., 2] > 127; hs = float(hero.mean())
ys, xs = np.where(hero); hc = (float(xs.mean() / M.shape[1]), float(ys.mean() / M.shape[0])) if len(xs) else (None, None)
corner = hc[0] is not None and hc[1] >= .66 and (hc[0] <= .33 or hc[0] >= .67); ey = sum(e[1] for e in s['eyes']) / 2 / s['H']
res['D5'] = {'HERO': g(round(hs, 3), hs <= .25, 'hero share <= 25 %'), 'CORNER': g([round(x, 2) for x in hc], corner, 'hero centroid in a bottom corner'),
             'FACE_CLEAR': g(s['face']['occluded'], s['face']['occluded'] <= .01, 'face box (brow → mouth) covered by anything else <= 1 %'),
             'EYES_UPPER': g(round(ey, 3), ey <= 1 / 3, 'eyes in the upper third'), 'GAZE': g(s['gaze']['deg'], s['gaze']['deg'] <= 10, 'head forward vs eyes → hero <= 10°'),
             'CLEAR': g(s['clearance'], s['clearance'] is None or s['clearance'] >= 2, 'camera >= 2 studs from geometry'), 'cam': s['cam'], 'camPitch': s['camPitch'], 'name': s.get('name')}
res['D5']['pass'] = all(v[1] for k, v in res['D5'].items() if k.isupper())

# ---- the other poses: limbs + frame C guards (as round 1)
PR = _load('giantposeread', 'giant-pose-read.py')
for k in ('HOOK_POWER', 'KNEEL_SMILE'):
    rd = GR.read(f'{D}/{k}-C.png', f'{D}/{k}.masks.json'); res.setdefault('poses', {})[k] = {'M2': g([rd['M2']['eye'], rd['M2']['p99']], rd['M2']['pass'], 'eyes brightest'), 'above': P[k]['screen']['aboveRidge']}
for k in ('HOOK_POWER', 'LEAN_DOWN', 'TIRED_HUNCH', 'IT_MARK', 'KNEEL_SMILE'):
    ls = P[k].get('limbs') or []; wv = min([min(x for x in (l['body'], l['leg'], l['otherArm'], l['ridge'] if l['ridge'] is not None else 9)) for l in ls] or [9])
    res.setdefault('poses', {}).setdefault(k, {})['LIMBS'] = g(round(wv, 4), wv >= -.02, 'arm clearance >= -.02 S')
json.dump(res, open(f'{D}/polish2read.json', 'w'), indent=1)
for k, v in res.items(): print(k, json.dumps(v)[:900])
