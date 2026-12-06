#!/usr/bin/env python3
# scripts/v2/sea2-sheet.py — SEA-2 join: review sheets (<= 1600 px), mp4s (1080x1920 60 fps) and gates from the `sea2` shard outputs.
#   python3 scripts/v2/sea2-sheet.py --views renders/s2v --dive renders/s2d --whirl renders/s2w --json renders/s2j --out review/sea
# SEA-2b gates add: dive clearance, rim tilt. Gates: frames rendered; dive luma ratio <= 1.3x frame to frame; underwater stills luma >= .30; whirl ships float (sea - hull plane <= .5 studs, 15 samples,
# every frame) and circle in the fleet spiral's sense; foam arms stateless (DUP_H#### = H#### from another shard, identical pixels). lookmetrics on every still.
import argparse, glob, json, os, subprocess
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
for k in ('views', 'dive', 'whirl', 'json', 'out'): ap.add_argument('--' + k, required=True)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
luma = lambda im: float((np.asarray(im.convert('RGB'), dtype=np.float32) / 255 @ np.array([.299, .587, .114], np.float32)).mean())
rep, ok = {'gates': {}}, True
def gate(name, passed, **kw):
    global ok
    rep['gates'][name] = {'pass': bool(passed), **kw}; ok = ok and bool(passed); print(('PASS ' if passed else 'FAIL ') + name, json.dumps(kw)[:300])
shards = [json.load(open(f)) for f in sorted(glob.glob(os.path.join(a.json, '*.json')))]
views = {v['id']: v for s in shards for v in s.get('views', [])}
dper = sorted([p for s in shards for p in s.get('dive', {}).get('per', [])], key=lambda p: p['n'])
wper = sorted([p for s in shards for p in s.get('whirl', {}).get('per', []) if not p['file'].startswith('DUP_')], key=lambda p: p['n'])
dfr, wfr, vfr = sorted(glob.glob(os.path.join(a.dive, 'D*.png'))), sorted(glob.glob(os.path.join(a.whirl, 'H*.png'))), sorted(glob.glob(os.path.join(a.views, '*.png')))
rep['frames'] = {'views': len(vfr), 'dive': len(dfr), 'whirl': len(wfr), 'shardsReported': sum(s.get('framesRendered', 0) for s in shards)}
gate('frames rendered', len(vfr) >= 10 and len(dfr) == 360 and len(wfr) == 360, **rep['frames'])

def tile(files, h, labels=None):
    ims = [Image.open(f).convert('RGB') for f in files]; ims = [im.resize((round(im.width * h / im.height), h), Image.LANCZOS) for im in ims]
    out = Image.new('RGB', (sum(i.width for i in ims) + 8 * (len(ims) - 1), h), (18, 18, 18)); x = 0
    for im in ims: out.paste(im, (x, 0)); x += im.width + 8
    if out.width > 1600: out = out.resize((1600, round(out.height * 1600 / out.width)), Image.LANCZOS)
    return out
V = lambda i: os.path.join(a.views, i + '.png')
under = [i for i in ('A_SURF', 'A_SPLIT', 'B1', 'B2', 'B3', 'B2_phone') if os.path.exists(V(i))]
if under: tile([V(i) for i in under], 640).save(os.path.join(a.out, 'under-sheet-b.png'))
wl = [i for i in ('W0', 'W2', 'W4', 'W5', 'WDECK') if os.path.exists(V(i))]
if wl: tile([V(i) for i in wl], 700).save(os.path.join(a.out, 'whirl-sheet-b.png'))
# lookmetrics on every still (reported; the look gate is the owner's review)
rep['lookmetrics'] = {}
for f in vfr:
    if os.path.basename(f).startswith('DUP_'): continue
    r = subprocess.run(['python3', 'scripts/v2/lookmetrics.py', f, '--json', '/tmp/sea2-lm.json'], capture_output=True, text=True)
    try: rep['lookmetrics'][os.path.basename(f)] = json.load(open('/tmp/sea2-lm.json'))
    except Exception: rep['lookmetrics'][os.path.basename(f)] = {'error': (r.stderr or r.stdout)[-300:]}
# underwater stills luma >= .30 (Volze V6: never murky)
ul = {i: round(luma(Image.open(V(i))), 4) for i in ('A_SURF', 'B1', 'B2', 'B3') if os.path.exists(V(i))}
gate('underwater stills luma >= .30', len(ul) == 4 and min(ul.values()) >= .30, luma=ul)
# dive: luma ratio between consecutive frames <= 1.3x
if dfr:
    L = [luma(Image.open(f).resize((108, 192))) for f in dfr]; R = [max(x, y) / max(min(x, y), 1e-4) for x, y in zip(L, L[1:])]; k = int(np.argmax(R)) if R else 0
    rep['diveLuma'] = [round(x, 4) for x in L]; gate('dive luma ratio <= 1.3x frame to frame', bool(R) and max(R) <= 1.3, maxRatio=round(max(R), 3) if R else None, at=k, lumaRange=[round(min(L), 3), round(max(L), 3)])
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '60', '-i', os.path.join(a.dive, 'D%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', os.path.join(a.out, 'dive.mp4')])
if wfr:
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '60', '-i', os.path.join(a.whirl, 'H%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', os.path.join(a.out, 'whirl.mp4')])
# SEA-2b: dive camera >= 2 studs from every hull + tentacle surface at every frame
cl = [p['clear']['min'] for p in dper if p.get('clear')]
gate('dive camera >= 2 studs from every hull + tentacle (every frame)', len(cl) == 360 and min(cl) >= 2.0, minClear=min(cl) if cl else None, frames=len(cl), worstFrame=int(np.argmin(cl)) if cl else None, plan=[p.get('plan') for p in dper if p.get('plan')][:1])
# SEA-2b: ships near the rim lean 12-20 deg into the funnel (fully open stills + frames)
rim = [v['rim'] for k, v in views.items() if k in ('W5', 'WDECK') and v.get('rim')] + [p['rim'] for p in wper if p.get('rim') and p['n'] >= 300]
gate('rim ships tilt 12-20 deg toward the centre', bool(rim) and all(12 <= r['mean'] <= 20 for r in rim), rim=[(r['n'], r['mean'], r['min'], r['max']) for r in rim][:4])
# whirl gates: float + direction (every whirl frame + the W / WDECK stills)
fl = [p['float']['under'] for p in wper if p.get('float')] + [v['float']['under'] for v in views.values() if v.get('float')]
gate('ships float on the funnel (sea - hull plane <= .5 studs)', bool(fl) and max(fl) <= .5, worst=round(max(fl), 3) if fl else None, frames=len(fl))
sense = {p.get('fleetSense') for p in wper} | {v.get('fleetSense') for v in views.values() if v.get('fleetSense') is not None}
turns = [p['turn'] for p in wper]; mono = all(y >= x - 1e-6 for x, y in zip(turns, turns[1:]))
gate('ships circle in the fleet spiral sense', len(sense) == 1 and bool(turns) and np.sign(turns[-1]) == list(sense)[0] and mono, fleetSense=list(sense), finalTurn=turns[-1] if turns else None, monotone=mono)
dups = sorted(glob.glob(os.path.join(a.whirl, 'DUP_H*.png')))
same = [(os.path.basename(d), bool(np.array_equal(np.asarray(Image.open(d)), np.asarray(Image.open(d.replace('DUP_', '')))))) for d in dups if os.path.exists(d.replace('DUP_', ''))]
gate('foam arms stateless (same frame in two shards identical)', bool(same) and all(s for _, s in same), pairs=same)
rep['views'] = {k: {q: v.get(q) for q in ('look', 'float', 'tilt', 'turn', 'sunAz', 'camDepth', 'rays', 'ms')} for k, v in views.items()}
rep['pass'] = ok; json.dump(rep, open(os.path.join(a.out, 'sea2.json'), 'w'), indent=1)
with open(os.path.join(a.out, 'sea2.txt'), 'w') as f:
    for k, g in rep['gates'].items(): f.write(('PASS ' if g['pass'] else 'FAIL ') + k + '  ' + json.dumps({q: w for q, w in g.items() if q != 'pass'})[:400] + '\n')
raise SystemExit(0 if ok else 1)
