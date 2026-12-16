#!/usr/bin/env python3
"""sunset-reelcheck.py <frames dir> <episode.json> <out json> [pacing.png]  (SUNSET GAME fix round)
Every rendered frame: black frame (mean luma < 10), empty/flat frame (luma std < 4), static holds (consecutive frames whose
mean absolute difference at 90x160 stays under 0.35 / 255 for longer than 1.2 s, cuts reset the run), and pacing:
cuts per 10 s per phase of the owner's targets (FIX 7), drawn with scripts/v2/pacing.py."""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
d, specp, outp = sys.argv[1:4]; png = sys.argv[4] if len(sys.argv) > 4 else None
spec = json.load(open(specp)); fps = spec['fps']; shots = spec['shots']
files = sorted(f for f in os.listdir(d) if f.endswith('.png'))
starts = [round(s['at'] * fps) for s in shots]
cut_at = set(starts)
black, flat, holds = [], [], []; prev = None; run0 = 0
for k, f in enumerate(files):
    n = int(''.join(ch for ch in f if ch.isdigit()))
    a = np.asarray(Image.open(os.path.join(d, f)).convert('L').resize((90, 160), Image.BILINEAR), dtype=np.float32)
    if a.mean() < 10: black.append(n)
    if a.std() < 4: flat.append(n)
    if prev is None or n in cut_at or np.abs(a - prev).mean() >= .35:
        if prev is not None and (n - run0) > 1.2 * fps: holds.append([round(run0 / fps, 2), round(n / fps, 2)])
        run0 = n
    prev = a
if prev is not None and (n + 1 - run0) > 1.2 * fps: holds.append([round(run0 / fps, 2), round((n + 1) / fps, 2)])
# pacing by phase (owner FIX 7 targets, cuts per 10 s); phase edges from the script lines
L = {l: None for l in range(1, 69)}
lines = json.load(open('stories/sunset-game/cues.json'))['lines']; t = lambda i: lines[i - 1]['start']
end = spec.get('end', lines[-1]['words'][-1]['end'] + .85)
PH = [('opening', 0, t(10), (5, 7)), ('montage', t(10), t(28), (5, 7)), ('chase', t(28), t(44), (6, 8)), ('twist', t(44), t(55), (2, 4)),
      ('climax', t(55), t(61), (6, 8)), ('payoff', t(61), end, (2, 3))]
cuts_t = [s['at'] for s in shots]
bins = []
for name, a0, a1, tg in PH:
    c = sum(1 for x in cuts_t if a0 <= x < a1); r = round(c / (a1 - a0) * 10, 1)
    bins.append({'phase': name, 'from': round(a0, 1), 'to': round(a1, 1), 'cuts': r, 'n': c, 'target': list(tg), 'ok': tg[0] <= r <= tg[1]})
res = {'frames': len(files), 'black': black, 'flat': flat, 'holds_over_1_2s': holds, 'pacing': bins}
json.dump(res, open(outp, 'w'), indent=1)
if png:
    import pacing
    pacing.COL.update({'montage': (90, 160, 255), 'chase': (255, 120, 60), 'twist': (240, 120, 170)})
    pacing.draw(bins, png, 'sunset-game reel 2 — cuts per 10 s by phase vs the owner targets (box)')
print(json.dumps({k: (v if k != 'pacing' else [(b['phase'], b['cuts'], b['target'], b['ok']) for b in v]) for k, v in res.items() if k != 'black' or v}, indent=None)[:1500])
