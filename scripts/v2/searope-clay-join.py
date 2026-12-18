#!/usr/bin/env python3
"""scripts/v2/searope-clay-join.py — SEA-ROPE CLAY CHECK join (farm keyword `clay`).
Joins the shards (renders/clayj/C<NN>.png + clay-<i>.json) into review/sea-rope/clay-1..4.png (<= 1600 px): per setup the BOARD panel
(stories/sea-rope/board/layout-p<k>.png crop) next to the ENGINE frame, with the setup #, size, light, VO words and the per-setup flags;
clay.json (every number) and clay.txt (matches X/45, flagged setups, y changes, placement notes). Reports, blocks nothing except a missing frame.
  python3 scripts/v2/searope-clay-join.py --frames renders/clayj --out review/sea-rope
"""
import argparse, glob, json, os, re, sys, textwrap
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--frames', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--board', default='stories/sea-rope/board'); a = ap.parse_args()
FW, FH, MAPW, COLS, ROWS = 220, 391, 176, 3, 4; CW = FW + MAPW + 24; CH = FH + 20   # the board pages (layout.py)
TW, TH, CAP, PAD = 176, 313, 96, 6                                                   # one half-tile: panel / frame size; caption height
def font(n, bold=False):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if bold else ''),):
        if os.path.exists(p): return ImageFont.truetype(p, n)
    return ImageFont.load_default()
F9, F10, F12 = font(9), font(10, True), font(13, True)

L = json.load(open(os.path.join(a.board, 'layout.json')))['shots']
S = {}; errs = []
for f in sorted(glob.glob(os.path.join(a.frames, 'clay-*.json'))):
    j = json.load(open(f)); errs += j.get('errors', [])
    for k, v in j.get('setups', {}).items():
        if int(k) < 100: S[int(k)] = v   # 101+ = the location scout frames (searope-walk-sheets.py)
pages = {}
def panel(n):
    k = (n - 1) // 12 + 1; i = (n - 1) % 12
    if k not in pages: pages[k] = Image.open(os.path.join(a.board, 'layout-p%d.png' % k)).convert('RGB')
    ox, oy = 12 + (i % COLS) * CW, 40 + (i // COLS) * CH
    return pages[k].crop((ox, oy, ox + FW, oy + FH)).resize((TW, TH), Image.LANCZOS)

MATCH_KEYS = ('inside geometry', 'visible', 'centre off', 'not in frame', 'NOT RENDERED')
def matches(R): return R is not None and 'error' not in R and not any(any(m in f for m in MATCH_KEYS) for f in R.get('flags', []))
def short(f):
    f = re.sub(r'camera inside geometry \(clearance ([\-\d.]+) studs\)', r'CAM IN GEOMETRY \1', f)
    f = re.sub(r'(\w+) visible (\d+)% < (\d+)% \(ID buffer\)', r'\1 visible \2%<\3%', f); f = re.sub(r'(\w+) centre off by ([\d.]+) .*', r'\1 off \2', f)
    f = re.sub(r'y changed ([+\-\d.]+) studs: (\w+) .*', r'y \1 \2', f); return f

TX, TY = 2 * TW + 3 * PAD, TH + CAP + PAD
nsheet = 0
for sh in range(4):
    nums = list(range(sh * 12 + 1, min(45, sh * 12 + 12) + 1))
    if not nums: continue
    cols = 4; rows = (len(nums) + cols - 1) // cols
    img = Image.new('RGB', (cols * TX + PAD, rows * TY + 34), (245, 245, 245)); d = ImageDraw.Draw(img)
    d.text((8, 8), 'THE SEA TAKES ONE ROPE - CLAY CHECK %d/4 - setups %d-%d: board panel (left) | real engine first frame 270x480 (right); red = flagged' % (sh + 1, nums[0], nums[-1]), fill=(0, 0, 0), font=F12)
    for k, n in enumerate(nums):
        R = S.get(n); Lj = next((x for x in L if x['shot'] == n), {}); x0 = PAD + (k % cols) * TX; y0 = 34 + (k // cols) * TY
        img.paste(panel(n), (x0, y0))
        fp = os.path.join(a.frames, 'C%02d.png' % n)
        if os.path.exists(fp): img.paste(Image.open(fp).convert('RGB').resize((TW, TH), Image.LANCZOS), (x0 + TW + PAD, y0))
        else: d.rectangle((x0 + TW + PAD, y0, x0 + 2 * TW + PAD, y0 + TH), fill=(60, 0, 0)); d.text((x0 + TW + PAD + 14, y0 + TH // 2), 'NOT RENDERED', fill=(255, 255, 255), font=F10)
        flags = (R or {}).get('flags', ['NOT RENDERED: no result']) if R is not None else ['NOT RENDERED: no result']
        bad = any(any(m in f for m in MATCH_KEYS) for f in flags)
        if flags: d.rectangle((x0 - 2, y0 - 2, x0 + 2 * TW + PAD + 2, y0 + TH + CAP + 2), outline=(200, 0, 0) if bad else (220, 140, 0), width=2)
        d.rectangle((x0, y0, x0 + 24, y0 + 14), fill=(0, 0, 0)); d.text((x0 + 3, y0 + 1), str(n), fill=(255, 255, 255), font=F10)
        head = '%s %s · %s' % (Lj.get('size', ''), (R or {}).get('light', Lj.get('scene', '')), ('luma %.2f' % R['luma']) if R and 'luma' in R else '')
        d.text((x0 + 28, y0 + TH + 2), head, fill=(0, 0, 0), font=F10)
        yy = y0 + TH + 15
        for ln in textwrap.wrap('"%s"' % Lj.get('vo', ''), 62)[:2]: d.text((x0, yy), ln, fill=(40, 40, 40), font=F9); yy += 10
        for f in flags[:5]:
            for ln in textwrap.wrap('! ' + short(f), 62)[:1]: d.text((x0, yy), ln, fill=(190, 0, 0), font=F9); yy += 10
        if len(flags) > 5: d.text((x0, yy), '! +%d more (clay.txt)' % (len(flags) - 5), fill=(190, 0, 0), font=F9)
    if max(img.size) > 1600: img.thumbnail((1600, 1600), Image.LANCZOS)
    img.save(os.path.join(a.out, 'clay-%d.png' % (sh + 1))); nsheet += 1

done = [n for n in range(1, 46) if os.path.exists(os.path.join(a.frames, 'C%02d.png' % n))]
okm = [n for n in range(1, 46) if matches(S.get(n))]; fl = {n: S[n]['flags'] for n in sorted(S) if S[n].get('flags')}
low = [n for n in sorted(S) if S[n].get('luma') is not None and S[n]['luma'] < .38]
ych = [(n, id_, v.get('dy') if v.get('dy') is not None and abs(v['dy']) > .5 else v['engineDy']) for n in sorted(S) for id_, v in (S[n].get('snap') or {}).items() if (v.get('dy') is not None and abs(v['dy']) > .5) or (v.get('engineDy') is not None and abs(v['engineDy']) > .5)]
lines = ['CLAY CHECK (sea-rope, layout.json, real engine, 270x480 first frames): rendered %d/45, matching their panel %d/45 (no camera-inside-geometry / visibility / centre / not-in-frame flag), luma < 0.38: %d' % (len(done), len(okm), len(low)), '']
lines.append('FLAGGED SETUPS:')
for n, fs in fl.items(): lines.append('  %2d %-9s ' % (n, S[n].get('scene', '')) + ' | '.join(short(f) for f in fs))
lines += ['', 'Y CHANGED > 0.5 stud (board y -> the real floor under the mark): ' + (', '.join('#%d %s %+.2f' % t for t in ych) or 'none')]
lines += ['', 'PLACEMENT NOTES (not flags): marks with no engine ground / no mesh floor within 1 stud (the board y is kept):']
for n in sorted(S):
    if S[n].get('notes'): lines.append('  %2d %s' % (n, '; '.join(S[n]['notes'])))
lines += ['', 'PROPS NOT DRAWN / SUBSTITUTED:']
for n in sorted(S):
    nd = S[n].get('props', {}).get('notDrawn', []); dr = [x for x in S[n].get('props', {}).get('drawn', []) if 'NOT at' in x or 'tentacle' in x]; pn = S[n].get('poseNotes', [])
    if nd or pn: lines.append('  %2d %s' % (n, '; '.join(['not drawn: ' + x for x in nd] + pn)))
lines += ['', 'STORY PIECES DRAWN AT THE BOARD NUMBERS (clay check 2):']
for n in sorted(S):
    dr = S[n].get('props', {}).get('drawn', [])
    if dr: lines.append('  %2d %s' % (n, '; '.join(dr)))
lines += ['', 'KRAKEN STAGING / SISTER AWAY (world numbers, errors):']
for n in sorted(S):
    if S[n].get('kraken') or S[n].get('away'): lines.append('  %2d %s' % (n, json.dumps({'kraken': S[n].get('kraken'), 'away': S[n].get('away')})[:300]))
lines += ['', 'NIGHT LIGHT (lamp x, exposure trim, rig x, luma): lanterns first, trim <= x1.41 (+0.5 stop), then the rig']
for n in sorted(S):
    if S[n].get('light') == 'night' and S[n].get('luma') is not None: lines.append('  %2d lamp x%s trim x%s rig x%s luma %.2f' % (n, S[n].get('lampK'), S[n].get('trim'), S[n].get('rigK'), S[n]['luma']))
if errs: lines += ['', 'ERRORS:'] + ['  ' + e for e in errs[:20]]
open(os.path.join(a.out, 'clay.txt'), 'w').write('\n'.join(lines) + '\n'); print('\n'.join(lines))
json.dump({'rendered': done, 'matching': okm, 'lowLuma': low, 'yChanged': ych, 'setups': {str(k): v for k, v in sorted(S.items())}, 'errors': errs}, open(os.path.join(a.out, 'clay.json'), 'w'), indent=1)
sys.exit(0 if len(done) == 45 else 1)
