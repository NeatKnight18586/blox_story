#!/usr/bin/env python3
"""scripts/v2/giant-surface-read.py — SURFACE ladder guards (pure numpy + PIL; guards only guard, the owner picks by eye).
Per frame-C job (S0 = grey-ref): the pose guards of giant-pose-read.py (head top >= 6 %, eyes in frame, above-ridge >= .30, M2, no cat ears)
with the eye window narrowed to 24-30 % (brief), plus
  IOU     body mask (Giant without pines / powder / birds) vs S0's body mask >= .95 (SILHOUETTE LOCK)
  STONE   exposed granite share of the visible Giant body <= .20 (from the renderer's stone mask)
  RIDGE   ridge line 55-60 % down the frame (median top of the ridge meshes, centre 60 % of columns)
  READ    the full giantread M1-M7 at 390 px (birds = wingspans when S6 is on); READ >= S0: M2 still passes and the giantread pass count
          is not lower than S0's
  python3 scripts/v2/giant-surface-read.py [renders/sunset-giant/surface] → <dir>/surfaceread.json"""
import json, os, sys, importlib.util
import numpy as np
from PIL import Image
H0 = os.path.dirname(__file__)
def _load(n, f):
    s = importlib.util.spec_from_file_location(n, os.path.join(H0, f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
PR, GR = _load('giantposeread', 'giant-pose-read.py'), _load('giantread', 'giantread.py')

def body(D, k): return np.asarray(Image.open(f'{D}/{k}.body.png').convert('L')) > 127

if __name__ == '__main__':
    D = sys.argv[1] if len(sys.argv) > 1 else 'renders/sunset-giant/surface'
    R = json.load(open(f'{D}/pose.json')); out = {}; ref = body(D, 'S0') if os.path.exists(f'{D}/S0.body.png') else None
    base = None
    for k in ['S0'] + sorted(x for x in R if x != 'S0'):
        r = R.get(k)
        if not r or not r.get('screen'): continue
        g = PR.frame_guards(D, k, r); ef = r['screen']['eyesFromTop']; g['eyesFromTop'] = [ef, .24 <= ef <= .30, 'eyes 24–30 % from the top']
        gr = GR.read(f'{D}/{k}-C.png', f'{D}/{k}.masks.json'); passed = sum(1 for m in ('M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7') if gr[m]['pass'])
        if k == 'S0': base = passed
        b = body(D, k); iou = float((b & ref).sum() / max(1, (b | ref).sum())) if ref is not None else None
        st = r['screen'].get('stone'); rl = r['screen'].get('ridgeLine')
        o = {'guards': g, 'IOU': [round(iou, 4) if iou is not None else None, iou is None or iou >= .95, 'body mask IoU vs grey-ref >= .95'],
             'STONE': [st, st is None or st <= .20, 'exposed stone <= 20 % of the visible Giant'],
             'RIDGE': [rl, rl is not None and .55 <= rl <= .60, 'ridge line 55–60 % down'],
             'READ': {'passed': passed, 'M2': [gr['M2']['eye'], gr['M2']['p99'], round((gr['M2']['eye'] or 0) - gr['M2']['p99'], 4)], 'M3': gr['M3']['diff'], 'M1': gr['M1']['ratio'], 'M5peaks': gr['M5']['peaks'], 'M7': gr['M7'],
                      'atLeastRef': bool(gr['M2']['pass'] and passed >= (base or 0))},
             'surface': r.get('surface')}
        o['pass'] = all(v[1] for v in g.values()) and o['IOU'][1] and o['STONE'][1] and o['READ']['atLeastRef']
        out[k] = o; print(k, 'pass' if o['pass'] else 'FAIL', json.dumps({'IOU': o['IOU'][0], 'STONE': st, 'RIDGE': rl, 'READ': o['READ'], 'eyes': ef, 'above': r['screen']['aboveRidge'],
                                                              'fails': [n for n, v in g.items() if not v[1]]}))
    json.dump(out, open(f'{D}/surfaceread.json', 'w'), indent=1)
