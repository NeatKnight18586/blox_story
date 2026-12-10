#!/usr/bin/env python3
"""scripts/v2/giant-polish-read.py — Sunset Giant POLISH guards (pure numpy + PIL; guards only guard, the owner judges by eye).
STEP 1 eyes (XN close-up, BEFORE = <id>-closeLDR.png, AFTER = <id>-close.png through the frame-C post), per visible eye:
   HALO   visible halo radius (luma above the 4-5 r ring baseline by >= .03, eye pixels excluded) >= 1.5 x the eye radius
   CORE   core (<= .3 r) linear B > R + .10 and not white (no channel > .9 on > 20 % of the core)
   BROW   top rim (upper .6-1 r of the visible eye) darker than the core by >= 15 %
STEP 2 expressions at 390 px (XN / XT / XK close-ups, the post path):
   MOUTH  mouth-corner landmark screen shift NEUTRAL→KIND and NEUTRAL→TIRED >= 4 px
   LIDS   TIRED visible eye area (eye id mask, depth-tested) <= 60 % of NEUTRAL
   DIFF   face-crop mean abs pixel difference (0-1, RGB) NEUTRAL→TIRED and NEUTRAL→KIND >= .08
STEP 3 poses: frame-C jobs = giant-pose-read frame guards (KNEEL_SMILE: above-ridge >= .25); every pose: limb clearance (arm vs body SDF,
   legs, other arm, ridge) >= -.02 S; story shots: eyes in frame, camera clearance >= 2 studs, LEAN_DOWN eye height in hero-heights.
STEP 4 skin detail: frame-C mean luma of the visible Giant (mask) DET vs HOOK_POWER changes <= 3 %, M2 holds.
  python3 scripts/v2/giant-polish-read.py [renders/sunset-giant/polish] → <dir>/polishread.json"""
import json, os, sys, importlib.util
import numpy as np
from PIL import Image
H0 = os.path.dirname(__file__)
def _load(n, f):
    s = importlib.util.spec_from_file_location(n, os.path.join(H0, f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
PR, GR = _load('giantposeread', 'giant-pose-read.py'), _load('giantread', 'giantread.py')
luma, lin = GR.luma, PR.lin
img = lambda p: np.asarray(Image.open(p).convert('RGB')).astype(np.float64) / 255


def eye_masks(D, k):
    m = np.asarray(Image.open(f'{D}/{k}-close.eyes.png').convert('RGB')).astype(int)
    return [(m[..., i] > m[..., 1 - i] + 60) & (m[..., i] > 100) for i in (0, 1)]


def eye_read(im, masks, eyeP):
    L = luma(im * 255); h, w = L.shape; yy, xx = np.mgrid[0:h, 0:w]; anyeye = masks[0] | masks[1]; out = []
    for mask, e in zip(masks, eyeP):
        if mask.sum() < 30: out.append(None); continue
        cx, cy, r = e['c'][0], e['c'][1], e['r']; d = np.hypot(xx - cx, yy - cy) / r
        core = mask & (d <= .3)
        if core.sum() < 3: ys, xs = np.where(mask); core = mask & (np.hypot(xx - xs.mean(), yy - ys.mean()) / r <= .3)
        base = float(np.median(L[(d >= 4) & (d <= 5) & ~anyeye])); halo = 1.0
        for rho in np.arange(1.1, 4.01, .1):
            ring = (d > rho - .1) & (d <= rho) & ~anyeye
            if ring.sum() < 5: continue
            if float(L[ring].mean()) - base >= .03: halo = float(rho)
            else: break
        cl = lin(im[core]); cm = cl.mean(0); white = float((cl.max(1) > .9).mean())
        top = mask & (d >= .6) & (yy < cy - .3 * r); lc = float(L[core].mean())
        tr = float(L[top].mean()) if top.sum() >= 3 else None
        out.append({'area': int(mask.sum()), 'r': r, 'haloR': round(halo, 2), 'base': round(base, 3), 'core': round(lc, 3), 'coreLin': [round(x, 3) for x in cm],
                    'bMinusR': round(float(cm[2] - cm[0]), 3), 'white': round(white, 3), 'topRim': None if tr is None else round(tr, 3), 'browDark': None if tr is None else round(1 - tr / lc, 3)})
    return out


def step1(D, k='XN'):
    R = json.load(open(f'{D}/pose.json'))[k]['close']; masks = eye_masks(D, k); res = {}
    for tag, f in (('before', f'{D}/{k}-closeLDR.png'), ('after', f'{D}/{k}-close.png')):
        ev = [x for x in eye_read(img(f), masks, R['eyeP']) if x]; main = max(ev, key=lambda x: x['area'])
        res[tag] = {'eyes': ev, 'HALO': [main['haloR'], main['haloR'] >= 1.5, 'halo radius >= 1.5 x eye radius (main eye)'],
                    'CORE': [main['bMinusR'], main['bMinusR'] > .10 and main['white'] <= .2, 'core B > R + .10, no white disc'],
                    'BROW': [main['browDark'], main['browDark'] is not None and main['browDark'] >= .15, 'top rim >= 15 % darker than the core']}
        res[tag]['pass'] = all(res[tag][g][1] for g in ('HALO', 'CORE', 'BROW'))
    return res


def step2(D):
    P = json.load(open(f'{D}/pose.json')); S = {k: P[k]['close'] for k in ('XN', 'XT', 'XK')}; sc = 390 / S['XN']['size']
    im = {k: np.asarray(Image.open(f'{D}/{k}-close.png').convert('RGB').resize((390, 390), Image.LANCZOS)).astype(np.float64) / 255 for k in S}
    area = {k: int(sum(m.sum() for m in eye_masks(D, k))) for k in S}
    mc = {k: np.array(S[k]['marks']['mouthCorner'][0]) * sc for k in S}
    # face crop: the NEUTRAL landmarks (brow shadow, eyes, muzzle, mouth, corners) bbox, padded 30 %, at 390 px; same crop for all three
    pts = np.array([p for kk, ps in S['XN']['marks'].items() for p in ps]) * sc; x0, y0 = pts.min(0); x1, y1 = pts.max(0); px, py = (x1 - x0) * .3, (y1 - y0) * .3
    box = [int(max(0, x0 - px)), int(max(0, y0 - py)), int(min(390, x1 + px)), int(min(390, y1 + py))]
    crop = lambda a: a[box[1]:box[3], box[0]:box[2]]
    diff = {k: round(float(np.abs(crop(im[k]) - crop(im['XN'])).mean()), 4) for k in ('XT', 'XK')}
    shift = {k: round(float(np.hypot(*(mc[k] - mc['XN']))), 1) for k in ('XT', 'XK')}
    lids = round(area['XT'] / max(1, area['XN']), 3)
    g = {'MOUTH_KIND': [shift['XK'], shift['XK'] >= 4, 'mouth-corner shift NEUTRAL→KIND >= 4 px @390'],
         'MOUTH_TIRED': [shift['XT'], shift['XT'] >= 4, 'mouth-corner shift NEUTRAL→TIRED >= 4 px @390'],
         'LIDS': [lids, lids <= .6, 'TIRED eye area <= 60 % of NEUTRAL'],
         'DIFF_TIRED': [diff['XT'], diff['XT'] >= .08, 'face-crop mean abs diff NEUTRAL→TIRED >= 8 %'],
         'DIFF_KIND': [diff['XK'], diff['XK'] >= .08, 'face-crop mean abs diff NEUTRAL→KIND >= 8 %']}
    return {'guards': g, 'eyeArea': area, 'kindEyeArea': round(area['XK'] / max(1, area['XN']), 3), 'crop390': box, 'mouthCorner390': {k: [round(x, 1) for x in mc[k]] for k in mc},
            'eyes': {k: eye_read(img(f'{D}/{k}-close.png'), eye_masks(D, k), S[k]['eyeP']) for k in S}, 'pass': all(v[1] for v in g.values())}


def giant_luma(D, k):
    M = np.asarray(Image.open(f'{D}/{k}.masks.png').convert('RGB')); g = (M[..., 0] > 127) & (M[..., 1] < 128)
    L = luma(np.asarray(Image.open(f'{D}/{k}-C.png').convert('RGB').resize((M.shape[1], M.shape[0]), Image.LANCZOS)).astype(np.float64))
    return float(L[g].mean())


def limbs_ok(r):
    ls = r.get('limbs') or []; worst = min([min(x for x in (l['body'], l['leg'], l['otherArm'], l['ridge'] if l['ridge'] is not None else 9) ) for l in ls] or [9])
    return [round(worst, 4), worst >= -.02, 'arm clearance vs body / legs / other arm / ridge >= -.02 S'], ls


def step3(D):
    P = json.load(open(f'{D}/pose.json')); out = {}
    for k in ('HOOK_POWER', 'LEAN_DOWN', 'TIRED_HUNCH', 'CHEST_TAP', 'KNEEL_SMILE'):
        r = P.get(k)
        if not r: continue
        o = {}; o['LIMBS'], o['limbs'] = limbs_ok(r)
        if r.get('screen'):
            fg = PR.frame_guards(D, k, r); o['frame'] = fg
            if k == 'KNEEL_SMILE': o['ABOVE'] = [r['screen']['aboveRidge'], r['screen']['aboveRidge'] >= .25, 'above-ridge share >= .25']
            if k == 'HOOK_POWER': o['ABOVE'] = fg['aboveRidge']
            o['M2'] = fg['M2']
        if r.get('shot'):
            s = r['shot']; W, H = s['W'], s['H']; ein = all(0 <= e[0] <= W and 0 <= e[1] <= H for e in s['eyes'])
            M = np.asarray(Image.open(f'{D}/{k}-shot.masks.png').convert('RGB')); gs = float((M[..., 0] > 127).mean()); hs = float((M[..., 2] > 127).mean())
            o['shot'] = {'cam': s['cam'], 'eyes': s['eyes'], 'eyesY': round(sum(e[1] for e in s['eyes']) / 2 / H, 3), 'giantShare': round(gs, 3), 'heroShare': round(hs, 3), 'clearance': s['clearance'],
                         'eyeWorldY': s['eyeWorldY'], 'heroH': s['heroH'], 'eyesHeroHeights': s['eyesHeroHeights']}
            o['EYES_IN'] = [s['eyes'], ein, 'both eyes in frame']; o['CLEAR'] = [s['clearance'], s['clearance'] is None or s['clearance'] >= 2, 'camera >= 2 studs from geometry']
            if k == 'LEAN_DOWN': o['EYE_HEIGHT'] = [s['eyesHeroHeights'], 1.5 <= s['eyesHeroHeights'] <= 2.5, 'eyes ~2 hero-heights above the plaza (world)']
        o['pass'] = all(v[1] for kk, v in o.items() if kk.isupper())
        out[k] = o
    return out


if __name__ == '__main__':
    D = sys.argv[1] if len(sys.argv) > 1 else 'renders/sunset-giant/polish'
    P = json.load(open(f'{D}/pose.json')); res = {}
    if 'XN' in P and os.path.exists(f'{D}/XN-closeLDR.png'): res['step1'] = step1(D)
    if all(k in P for k in ('XN', 'XT', 'XK')): res['step2'] = step2(D)
    res['step3'] = step3(D)
    if 'DET' in P and 'HOOK_POWER' in P:
        a, b = giant_luma(D, 'HOOK_POWER'), giant_luma(D, 'DET'); ch = abs(b - a) / a; rd = GR.read(f'{D}/DET-C.png', f'{D}/DET.masks.json')
        res['step4'] = {'luma': [round(a, 4), round(b, 4)], 'VALUE': [round(ch, 4), ch <= .03, 'Giant mean luma change <= 3 %'], 'M2': [[rd['M2']['eye'], rd['M2']['p99']], rd['M2']['pass'], 'eyes brightest'],
                        'pass': ch <= .03 and rd['M2']['pass']}
    json.dump(res, open(f'{D}/polishread.json', 'w'), indent=1)
    for k, v in res.items(): print(k, json.dumps(v)[:1500])
