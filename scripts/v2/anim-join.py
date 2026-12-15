#!/usr/bin/env python3
"""scripts/v2/anim-join.py — ANIMATION REVIEW join (SEA-ROPE, keyword `anim`).
Reads the shard reports (<dir>/anim-*.json) + frames (S-XX.png sheet frames, V-NNNN.png video frames, SEAM-NNNN.png re-renders) and writes
  review/sea-rope/anim-sheet.png  (<= 1600 px): 6 columns x up to 4 rows: hero idle x3 | hero walk cycle x4 | sister wave x3 | captain point x3 | crew cheer x3 | hero pull-rope x3 (DS-Ad composition of each subject)
  review/sea-rope/anim.mp4        6 s, 60 fps, 540x960 (the hero walks in, stops to idle, waves), ffmpeg libx264
  review/sea-rope/anim.json       every number + verdict
GATES (hard): every frame rendered (19 sheet + 360 video) | joint gaps = 0 (pure maths over every library clip at 3 builds + every posed frame) | every library clip has a source
(a Roblox clip with neither a fetched KeyframeSequence nor a TSE clip is MISSING, named by id) | stateless: every shard seam frame re-rendered by the next shard matches (mean <= 1/255, <= 0.1 % of pixels differ by > 2/255)
(reported on the sheet, not hard): sheet-frame luma 0.38-0.62, subject height >= 25 % of the frame, body >= 85 % unoccluded.
Exit 1 when a hard gate fails (the sheet is written anyway).
"""
import argparse, glob, json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--out', default='review/sea-rope'); ap.add_argument('--shards', type=int, default=20)
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
try: F = ImageFont.load_default(size=14); FS = ImageFont.load_default(size=11)
except TypeError: F = FS = ImageFont.load_default()
R, errs, lib, gaprep, vids, cast, expo = {}, [], None, None, [], None, {}
for f in sorted(glob.glob(os.path.join(A.dir, 'anim-*.json'))):
    d = json.load(open(f)); res = d.get('res') or {}; errs += ['%s: %s' % (d.get('shard'), e) for e in d.get('errors') or []]; lib = lib or d.get('lib'); cast = cast or d.get('cast')
    for k, v in res.items():
        if k == 'video': vids.append(v)
        elif k == 'gapReport': gaprep = v
        elif k == 'exposure': expo[d.get('shard')] = {'k0': v.get('k0'), 'sheet': (v.get('sheet') or {}).get('k'), 'video': (v.get('video') or {}).get('k'), 'videoLuma': (v.get('video') or {}).get('luma')}
        elif k.startswith('S-'): R[k] = v
img = lambda n: Image.open(os.path.join(A.dir, n + '.png')).convert('RGB') if os.path.exists(os.path.join(A.dir, n + '.png')) else None
fails, notes = [], []
# --- frames rendered ---
S_IDS = ['S-%02d' % i for i in range(19)]; ROWS = [('hero idle', 0, 3), ('hero walk cycle', 3, 7), ('sister wave', 7, 10), ('captain point', 10, 13), ('crew cheer', 13, 16), ('hero pull rope', 16, 19)]
miss_s = [k for k in S_IDS if img(k) is None]; miss_v = [n for n in range(360) if img('V-%04d' % n) is None]
if miss_s: fails.append('sheet frames missing: ' + ', '.join(miss_s))
if miss_v: fails.append('video frames missing: %d (first %s)' % (len(miss_v), miss_v[:6]))
# --- library ---
if lib:
    if lib.get('missing'): fails.append('library clips MISSING (no Roblox clip / authored source): ' + ', '.join('%s (id %s)' % (n, (lib.get('ids') or {}).get(n, 'authored')) for n in lib['missing']))
else: fails.append('no library report')
# --- joint gaps ---
gmax = 0.0
if gaprep: gmax = max(gmax, gaprep.get('max', 0)); notes.append('library gap sweep: %d clips x 3 builds, max gap %.2e studs' % (len(gaprep.get('clips', {})), gaprep.get('max', 0)))
else: fails.append('no library gap sweep (shard 0)')
for v in vids:
    for fr in v.get('frames') or []: gmax = max(gmax, fr[1])
for k, r in R.items(): gmax = max(gmax, r.get('gap') or 0)
for d in glob.glob(os.path.join(A.dir, 'anim-*.json')):
    for g in (json.load(open(d)).get('res', {}).get('gaps') or {}).values(): gmax = max(gmax, g)
if gmax > 1e-6: fails.append('joint gap %.4f studs (must be 0)' % gmax)
rigg = {k: v for k, v in ((cast or {}).get('gaps') or {}).items() if v}
for k, v in rigg.items():
    if not v.get('pass', True): fails.append('rig %s: limb gap at rest %s' % (k, v.get('gaps')))
# --- statelessness: shard seams ---
seams = []
for n in range(0, 360):
    a = img('SEAM-%04d' % n); b = img('V-%04d' % n)
    if a is None or b is None: continue
    x = np.asarray(a, dtype=np.int16); y = np.asarray(b, dtype=np.int16); dlt = np.abs(x - y).max(axis=2); seams.append({'frame': n, 'mean': float(dlt.mean() / 255), 'over2': float((dlt > 2).mean())})
for s in seams:
    if s['mean'] > 1 / 255 or s['over2'] > .001: fails.append('seam %d not stateless: mean %.2f/255, %.2f%% pixels > 2/255' % (s['frame'], s['mean'] * 255, s['over2'] * 100))
if len(seams) < A.shards - 1: fails.append('seam frames: %d of %d compared' % (len(seams), A.shards - 1))
# --- seam forensics: state fingerprints (camera, exposure, lights, ship matrix, actors) of V n vs SEAM n, and a diff montage of the 3 worst seams ---
fps_ = {}
for v in vids: fps_.update(v.get('fp') or {})
forensic = {}
for s in seams:
    a, b = fps_.get('SEAM%d' % s['frame']), fps_.get('V%d' % s['frame'])
    if not (a and b): continue
    dif = {}
    for k in a:
        if a[k] != b[k]:
            if isinstance(a[k], list) and a[k] and isinstance(a[k][0], list): dif[k] = [(x, y) for x, y in zip(a[k], b[k]) if x != y][:3]
            elif isinstance(a[k], dict): dif[k] = {kk: (a[k][kk], b[k][kk]) for kk in a[k] if a[k][kk] != b[k][kk]}
            else: dif[k] = (a[k], b[k])
    if dif: forensic[s['frame']] = dif
worst = sorted([s for s in seams if s['mean'] > 1 / 255], key=lambda s: -s['mean'])[:3]
if worst:
    from PIL import ImageChops
    W_ = Image.new('RGB', (270 * 3, 480 * len(worst)))
    for r_, s in enumerate(worst):
        a, b = img('SEAM-%04d' % s['frame']), img('V-%04d' % s['frame']); d_ = ImageChops.difference(a, b).point(lambda x: min(255, x * 6))
        for c_, im_ in enumerate((a, b, d_)): W_.paste(im_.resize((270, 480)), (c_ * 270, r_ * 480))
    W_.save(os.path.join(A.out, 'anim-seams.png'))
# --- video luma: constant exposure -> no step at a shard boundary (hard) and inside the V1 band (reported) ---
vl = []
for n in range(360):
    im = img('V-%04d' % n)
    if im is None: vl.append(None); continue
    a = np.asarray(im, dtype=np.float32) / 255; vl.append(float((.299 * a[..., 0] + .587 * a[..., 1] + .114 * a[..., 2]).mean()))
steps = [(n, abs(vl[n] - vl[n - 1])) for n in range(1, 360) if vl[n] is not None and vl[n - 1] is not None and n % 18 == 0]
for n, d_ in steps:
    if d_ > .004: fails.append('video luma step %.3f at the shard boundary of frame %d (exposure not constant)' % (d_, n))
vv = [x for x in vl if x is not None]
if vv and not (.38 <= min(vv) and max(vv) <= .62): notes.append('video luma %.3f-%.3f (V1 band 0.38-0.62)' % (min(vv), max(vv)))
# --- per-frame measurements (reported) ---
warn = []
luma = {}
for k in S_IDS:
    im = img(k); r = R.get(k) or {}
    if im is None: continue
    a = np.asarray(im, dtype=np.float32) / 255; L = .299 * a[..., 0] + .587 * a[..., 1] + .114 * a[..., 2]; luma[k] = float(L.mean()); m = r.get('measured') or {}
    if not (.38 <= luma[k] <= .62): warn.append('%s luma %.2f outside 0.38-0.62' % (k, luma[k]))
    if isinstance(m.get('height'), (int, float)) and m['height'] < .25: warn.append('%s subject height %.0f%% < 25%%' % (k, 100 * m['height']))
    if isinstance(m.get('body'), (int, float)) and m['body'] < .85: warn.append('%s body unoccluded %.0f%% < 85%%' % (k, 100 * m['body']))
    if r.get('error'): fails.append('%s: %s' % (k, r['error']))
# --- the sheet (6 columns x 4 rows of 215 x 382 tiles, 4 px gaps; <= 1600 px) ---
TW, TH, G, CAP = 215, 382, 4, 22; cols = len(ROWS); rows = 4
sh = Image.new('RGB', (cols * (TW + G) + G, rows * (TH + G) + G + CAP), (24, 24, 28)); dr = ImageDraw.Draw(sh)
for c, (name, a0, a1) in enumerate(ROWS):
    for j, i in enumerate(range(a0, a1)):
        k = S_IDS[i]; im = img(k); x, y = G + c * (TW + G), G + j * (TH + G)
        if im is None: dr.rectangle([x, y, x + TW, y + TH], fill=(90, 20, 20)); dr.text((x + 8, y + 8), k + ' NOT RENDERED', fill=(255, 255, 255), font=FS); continue
        sh.paste(im.resize((TW, TH), Image.LANCZOS), (x, y)); r = R.get(k) or {}; dr.text((x + 5, y + 4), '%s %.2fs' % (r.get('clip', ''), r.get('t', 0)), fill=(255, 255, 255), font=FS)
    dr.text((G + c * (TW + G) + 3, rows * (TH + G) + G + 3), name, fill=(235, 235, 235), font=F)
sh.save(os.path.join(A.out, 'anim-sheet.png'), optimize=True); print('anim-sheet.png', sh.size)
# --- the mp4 ---
mp4 = os.path.join(A.out, 'anim.mp4'); info = {}
if not miss_v:
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '60', '-i', os.path.join(A.dir, 'V-%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-r', '60', mp4], check=False)
    try:
        pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,width,height,r_frame_rate,duration', '-of', 'json', mp4], capture_output=True, text=True).stdout)['streams'][0]
        info = {'frames': int(pr['nb_read_frames']), 'w': pr['width'], 'h': pr['height'], 'fps': pr['r_frame_rate'], 'duration': pr['duration']}
        if info['frames'] != 360 or (info['w'], info['h']) != (540, 960): fails.append('mp4 is %s' % info)
    except Exception as e: fails.append('mp4 not readable: %s' % e)
else: fails.append('mp4 not written (frames missing)')
vclips = {}; walk = None; vmeas = {}
for v in vids:
    for c, n in (v.get('clips') or {}).items(): vclips[c] = vclips.get(c, 0) + n
    walk = walk or v.get('walk'); vmeas.update(v.get('measure') or {})
for n, m in sorted(vmeas.items(), key=lambda x: int(x[0])):
    if m and isinstance(m.get('height'), (int, float)) and m['height'] < .25 and int(n) >= 200: warn.append('video frame %s hero height %.0f%%' % (n, 100 * m['height']))
rep = {'pass': not fails, 'fails': fails, 'warnings': warn, 'notes': notes, 'library': lib, 'jointGapMax': gmax, 'gapSweep': gaprep, 'seams': {'compared': len(seams), 'worstMean255': max([s['mean'] for s in seams] or [0]) * 255}, 'mp4': info, 'videoClips': vclips, 'walk': walk, 'luma': luma, 'sheet': {k: {kk: vv for kk, vv in v.items() if kk != 'cam'} for k, v in R.items()}, 'videoMeasure': vmeas, 'exposure': expo, 'seamForensics': forensic, 'errors': errs[:20], 'frames': {'sheet': 19 - len(miss_s), 'video': 360 - len(miss_v)}}
json.dump(rep, open(os.path.join(A.out, 'anim.json'), 'w'), indent=1)
print('frames rendered: sheet %d/19, video %d/360 | joint gap max %.2e | seams %d compared | mp4 %s' % (19 - len(miss_s), 360 - len(miss_v), gmax, len(seams), info))
for w in warn: print('WARN', w)
for f in fails: print('FAIL', f)
print('PASS' if not fails else 'FAIL (%d)' % len(fails)); sys.exit(1 if fails else 0)
