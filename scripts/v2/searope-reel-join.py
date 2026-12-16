#!/usr/bin/env python3
"""SEA-ROPE REEL join (farm keyword `reel`): the shards' frames (F00000.png ..., SEAM*.png, rl-<i>.json) -> review/sea-rope/animatic.mp4 (60 fps, voice, ends 0.85 s after the last word),
reel-sheet.png (1 frame per shot: shot #, VO words, camera, verb, soft flags; <= 1600 px), reel.txt (every shot + every gate) and gates-reel.json.
HARD gates (block): black / empty frame, missing asset or clip (named by id), camera inside geometry, detached limbs, missing frames. Everything else is REPORTED (luma, head size, face, seams)."""
import argparse, glob, json, os, subprocess, sys, textwrap
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser()
ap.add_argument('--frames', required=True); ap.add_argument('--spec', default='stories/sea-rope/episode.json'); ap.add_argument('--cues', default='stories/sea-rope/cues.json')
ap.add_argument('--voice', default='stories/sea-rope/voice.flac'); ap.add_argument('--out', default='review/sea-rope'); ap.add_argument('--plan', default=None)
a = ap.parse_args()
spec = json.load(open(a.spec)); cues = json.load(open(a.cues)); shots = spec['seaReel']['shots']; fps = spec.get('fps', 60); total = round(spec['end'] * fps)
os.makedirs(a.out, exist_ok=True)
try: F = ImageFont.truetype('DejaVuSans.ttf', 9); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 10); FH = ImageFont.truetype('DejaVuSans-Bold.ttf', 13)
except Exception: F = FB = FH = ImageFont.load_default()
# ---- shard reports
rl = [json.load(open(p)) for p in sorted(glob.glob(os.path.join(a.frames, 'rl-*.json')))]
fr = {}; cutInfo = {}; errs = []; black = []; assets = []; clearFails = []; gaps = 0.0; clearMin = None; shotInfo = {}; spf = []; exposure = None
for r in rl:
    for k, v in r.get('frames', {}).items(): fr[int(k)] = v
    errs += r.get('errors', []); black += r['gates']['black']; assets += r['gates']['assets']; clearFails += r['gates']['clearFails']; gaps = max(gaps, r['gates'].get('gaps', 0) or 0)
    cm = r['gates'].get('clearMin'); clearMin = cm if clearMin is None or (cm is not None and cm < clearMin) else clearMin
    for k, v in r.get('shots', {}).items(): shotInfo.setdefault(k, v)
    for k, v in r.get('cuts', {}).items(): cutInfo.setdefault(k, v)
    if r.get('spf'): spf.append(r['spf'])
    exposure = exposure or r.get('exposure')
have = {n for n in range(total) if os.path.exists(os.path.join(a.frames, 'F%05d.png' % n))}; miss = sorted(set(range(total)) - have)
# ---- seams: SEAMnnnnn.png (shard i re-renders the frame before its range) vs F(nnnnn).png of the previous shard (soft: reported, a deck-set seam is a pose / light difference)
def diff(p, q):
    A = Image.open(p).convert('RGB'); B = Image.open(q).convert('RGB'); s = 0; n = 0
    for x, y in zip(A.getdata(), B.getdata()):
        s += abs(x[0] - y[0]) + abs(x[1] - y[1]) + abs(x[2] - y[2]); n += 3
    return s / n
seams = []
for p in sorted(glob.glob(os.path.join(a.frames, 'SEAM*.png'))):
    n = int(os.path.basename(p)[4:9]); q = os.path.join(a.frames, 'F%05d.png' % n)
    if os.path.exists(q): seams.append({'frame': n, 'meanAbs': round(diff(p, q), 3)})
# ---- the hard gates
hard = []
if miss: hard.append(f'{len(miss)} frames missing (first {miss[0]})')
if black: hard.append(f'{len(black)} black / empty frames (first {black[0]["frame"]} shot {black[0]["shot"]})')
if assets: hard.append('missing assets: ' + '; '.join(sorted(set(assets))[:6]))
if clearFails: hard.append('camera inside geometry: ' + ', '.join(f'{c["shot"]} {c["clear"]}' for c in clearFails[:6]))
if gaps > .01: hard.append(f'detached limbs: joint gap {gaps:.3f} studs')
g = {'pass': not hard, 'hard': hard, 'frames': len(have), 'expected': total, 'black': len(black), 'clearMin': clearMin, 'clearFails': clearFails, 'gap': round(gaps, 5), 'assets': sorted(set(assets)),
     'seams': {'n': len(seams), 'maxMeanAbs': max([s['meanAbs'] for s in seams], default=None), 'over2': [s for s in seams if s['meanAbs'] > 2]}, 'spfMean': round(sum(spf) / len(spf), 2) if spf else None, 'exposure': exposure, 'errors': errs[:8]}
json.dump(g, open(os.path.join(a.out, 'gates-reel.json'), 'w'), indent=1)
# ---- animatic.mp4: 60 fps, voice, ends 0.85 s after the last word (rendered even when a hard gate failed, so the owner can still see what is there)
seq = a.frames
if not miss:
    end = cues['duration'] + 0.85
    r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', os.path.join(seq, 'F%05d.png'), '-i', a.voice, '-t', f'{end:.3f}', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30',
                        '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', os.path.join(a.out, 'animatic.mp4')])
    if r.returncode: hard.append('ffmpeg failed')
# ---- per shot: the frame to show, the soft flags
def frame_of(s):
    t = s['wordT'] + .15; n = round(min(s['t1'] - .05, max(s['t0'] + .05, t)) * fps); return max(0, min(total - 1, n))
def soft_of(s):
    fl = list(s.get('flags') or []); info = shotInfo.get(s['id'], {}); f = fr.get(frame_of(s), {}); L = f.get('luma')
    if L is not None and not (.38 <= L <= .62): fl.append(f'luma {L:.2f} (V1 .38-.62)')
    for k, v in (info.get('measured') or {}).items():
        if k in (s.get('subjects') or []):
            if v.get('face') is not None and v['face'] < 1: fl.append(f'{k} face {v["face"]:.2f}')
            if v.get('body') is not None and v['body'] < .85: fl.append(f'{k} body {v["body"]:.2f}')
            if v.get('inFrame') is False: fl.append(f'{k} out of frame')
    if s['dur'] > 4.2 and not s.get('cuts'): fl.append(f'hold {s["dur"]:.1f} s')
    return fl
def verbs(s):
    out = []
    for k, ac in (s.get('acts') or {}).items():
        for x in ac: out.append(f'{k.lower()}:{x["verb"]}@{x["t"]:.1f}')
    return '; '.join(out) or '-'
# ---- reel-sheet.png (<= 1600 px): 9 x 5 tiles
COLS = 9; TW, TH = 140, 249; CW, CH = 158, 312; ROWS = (len(shots) + COLS - 1) // COLS; HEAD = 26
sheet = Image.new('RGB', (COLS * CW, HEAD + ROWS * CH), (22, 24, 30)); d = ImageDraw.Draw(sheet)
d.text((8, 6), f'REEL sea-rope: {len(shots)} shots · 1 frame per shot at its SYNC word · hard gates {"PASS" if not hard else "FAIL: " + "; ".join(hard)[:150]}', fill=(235, 235, 240), font=FH)
for i, s in enumerate(shots):
    x = (i % COLS) * CW + 9; y = HEAD + (i // COLS) * CH; p = os.path.join(seq, 'F%05d.png' % frame_of(s))
    if os.path.exists(p): sheet.paste(Image.open(p).convert('RGB').resize((TW, TH)), (x, y))
    else: d.rectangle([x, y, x + TW, y + TH], outline=(200, 60, 60))
    d.text((x, y + TH + 2), f'#{s["n"]}  {s["camera"]}  {s["t0"]:.1f}s +{s["dur"]:.1f}' + (f' {len(s["cuts"])}c' if s.get('cuts') else ''), fill=(255, 210, 120), font=FB)
    lines = textwrap.wrap(s['vo'], 28)[:2]; ty = y + TH + 15
    for l in lines: d.text((x, ty), l, fill=(225, 225, 230), font=F); ty += 11
    d.text((x, ty), 'verb: ' + textwrap.shorten(verbs(s), 24, placeholder='…'), fill=(150, 200, 255), font=F); ty += 11
    sf = soft_of(s)
    for l in textwrap.wrap('! ' + '; '.join(sf), 30)[:3] if sf else []:
        d.text((x, ty), l, fill=(255, 150, 130), font=F); ty += 11
sheet.save(os.path.join(a.out, 'reel-sheet.png'))
# ---- reel.txt
lines = [f'REEL sea-rope: {len(shots)} shots, {total} frames at {fps} fps, end {spec["end"]} s; lock rows covered {sum(len(s["rows"]) for s in shots)}', f'HARD GATES: {"PASS" if not hard else "FAIL"}'] + [f'  HARD {h}' for h in hard]
lines += [f'frames {len(have)}/{total}; black {len(black)}; clearance min {clearMin}; joint gap max {gaps:.5f}; seams {len(seams)} (max mean abs {g["seams"]["maxMeanAbs"]}); s/frame {g["spfMean"]}; exposure {exposure}', '']
for s in shots:
    f = fr.get(frame_of(s), {}); sf = soft_of(s)
    xs = ','.join(sorted((s.get('extras') or {}).keys())); tr = (shotInfo.get(s['id'], {}) or {}).get('trim')
    lines.append(f'#{s["n"]:>2} {s["t0"]:7.2f} +{s["dur"]:4.1f}s rows {s["rows"][0]}-{s["rows"][-1]} {s["camera"]:<7} {s["kind"]:<4} light {s["light"]:<5} verbs {verbs(s)} | {s["vo"]} | luma {f.get("luma")}' + (f' | extras {xs}' if xs else '') + (f' | trim x{tr}' if tr and abs(tr - 1) > .005 else ''))
    for x in sf: lines.append(f'      soft: {x}')
    for c in s.get('cuts') or []:   # CAMERA.md: one line per cut (length, move + amount, height, roll, subject size %, face y/n, foreground y/n, soft flags)
        ci = cutInfo.get(c['id'], {}); amt = f'{c["amount"]:.0f}deg' if c['move'] in ('tilt', 'pan') else f'{c["amount"] * 100:+.0f}%' if c['move'] == 'push-in' else f'{-c["amount"] * 100:+.0f}%'
        face = '-' if ci.get('face') is None else 'y' if ci['face'] else 'n'; L = ci.get('luma'); cf = []
        if L is not None and L < .38: cf.append(f'luma {L:.2f}')
        if face == 'n': cf.append('no face: ' + ','.join(f'{m["id"]}:{m.get("face")}' for m in (ci.get('measured') or [])[:3] if isinstance(m, dict)))
        lim = {'calm': 3.0, 'story': 1.8, 'action': .9}[c['beat']]
        if c['dur'] > lim + .6: cf.append(f'{c["dur"]:.1f} s long for {c["beat"]}')
        lines.append(f'    {c["id"]:<8} {c["t0"]:7.2f} {c["dur"]:4.2f}s {c["beat"]:<6} {c["move"]:<9} {amt:>6} punch {c["punch"] * 100:2.0f}% height {ci.get("height", "-")} pitch {ci.get("pitch", "-")} roll {c["roll"]:+.0f} size {ci.get("size", "-")}% face {face} fg {"y" if ci.get("fg") else "n"} luma {L}' + (' | soft: ' + '; '.join(cf) if cf else ''))
        if cf: lines.append(f'      soft: {c["id"]} ' + '; '.join(cf))
nflags = sum(1 for l in lines if l.startswith('      soft:'))
lines.insert(2, f'SOFT FLAGS: {nflags} (shots with a flag: {sum(1 for s in shots if soft_of(s))}/{len(shots)})')
allc = [c for s in shots for c in (s.get('cuts') or [])]
if allc:
    withp = [c for c in allc if cutInfo.get(c['id'], {}).get('face') is not None]; yes = [c for c in withp if cutInfo[c['id']]['face']]
    fgc = [c for c in allc if cutInfo.get(c['id'], {}).get('fg')]; low = [c for c in allc if (cutInfo.get(c['id'], {}).get('luma') or 1) < .38]
    lines.insert(3, f'CAMERA.md: {len(shots)} setups, {len(allc)} cuts, average cut {sum(c["dur"] for c in allc) / len(allc):.2f} s; faces in {len(yes)}/{len(withp)} cuts with people ({100 * len(yes) / max(1, len(withp)):.0f} %); foreground {len(fgc)}/{len(allc)}; cuts below luma .38: {len(low)}; moves ' + ', '.join(f'{m} {sum(1 for c in allc if c["move"] == m)}' for m in ('push-in', 'push-out', 'tilt', 'pan')) + f'; dutch {sum(1 for c in allc if c["roll"])}')
# ---- STORYBOARD (layout mode): vs-board pages (the board panel next to the rendered frame at its sync word), the layout numbers (setups matched, deviations, rough panels) -> reel.txt
LAY = [s for s in shots if s.get('layout')]; ROUGH = [s for s in shots if s.get('rough')]
if LAY or ROUGH:
    bd = os.path.join(os.path.dirname(a.spec), 'board'); PG = {}
    def board_crop(n):
        pg = (n - 1) // 12 + 1; i = (n - 1) % 12; f = os.path.join(bd, 'layout-p%d.png' % pg)
        if not os.path.exists(f): return None
        if pg not in PG: PG[pg] = Image.open(f).convert('RGB')
        ox, oy = 12 + (i % 3) * 420, 40 + (i // 3) * 411; return PG[pg].crop((ox, oy, ox + 220, oy + 391))
    PER = 6; FW2, FH2 = 220, 391; CELL = 2 * FW2 + 30; npages = (len(shots) + PER - 1) // PER
    for pg in range(npages):
        part = shots[pg * PER:(pg + 1) * PER]; im = Image.new('RGB', (3 * CELL + 10, 2 * (FH2 + 48) + 28), (22, 24, 30)); d = ImageDraw.Draw(im)
        d.text((8, 6), f'VS-BOARD {pg + 1}/{npages}: left = the owner-approved board panel, right = the render at the sync word (+0.15 s)', fill=(235, 235, 240), font=FH)
        for j, s in enumerate(part):
            x = 6 + (j % 3) * CELL; y = 26 + (j // 3) * (FH2 + 48); bc = board_crop(s['n']); p2 = os.path.join(seq, 'F%05d.png' % frame_of(s))
            if bc is not None: im.paste(bc, (x, y + 16))
            if os.path.exists(p2): im.paste(Image.open(p2).convert('RGB').resize((FW2, FH2)), (x + FW2 + 8, y + 16))
            tag = 'ROUGH (closest real view)' if s.get('rough') else (s.get('camera') or '')
            d.text((x, y), f'#{s["n"]} {tag} · {s["t0"]:.1f}s · {textwrap.shorten(s["vo"], 40, placeholder="…")}', fill=(255, 210, 120), font=FB)
            li = (shotInfo.get(s['id'], {}) or {}).get('layout'); nm = ', '.join(f'{k}:{v["kind"]}' for k, v in (li or {}).get('placed', {}).items())
            d.text((x, y + FH2 + 18), textwrap.shorten(nm or 'real asset view', 62, placeholder='…') + (' · NUDGED ' + str(li['nudges']) if li and li.get('nudges') else ''), fill=(150, 200, 255), font=F)
        im.save(os.path.join(a.out, 'vs-board-%d.png' % (pg + 1)))
    nudged = {}; miss = []
    for s in LAY:
        li = (shotInfo.get(s['id'], {}) or {}).get('layout') or {}
        if li.get('nudges'): nudged[s['n']] = li['nudges']
        if li.get('miss'): miss.append((s['n'], li['miss']))
        if s['id'] not in shotInfo: miss.append((s['n'], ['no render info']))
    matched = [s['n'] for s in LAY if s['n'] not in nudged and not any(m[0] == s['n'] for m in miss)]
    lines.insert(3, f'STORYBOARD (docs/STORYBOARD.md): setups matched {len(matched)}/{len(shots)} (camera + cast exactly the board\'s); nudged on a HARD gate (<= 1.5 studs, logged): {sorted(nudged)}; rough panels on the closest real view: {[s["n"] for s in ROUGH]}; insert cameras missing: {miss}')
    for n, nd in sorted(nudged.items()): lines.append(f'NUDGE #{n}: ' + json.dumps(nd))
    for s in LAY:
        li = (shotInfo.get(s['id'], {}) or {}).get('layout')
        if li: lines.append(f'LAYOUT #{s["n"]}: flip {li.get("flip")} fade {li.get("fade")} placed ' + '; '.join(f'{k}={v["kind"]}@{v["host"]} dy {v.get("dy")}' for k, v in li.get('placed', {}).items()))
    for s in ROUGH: lines.append(f'ROUGH #{s["n"]}: {s["rough"]}')
if g['seams']['over2']: lines += ['', 'SEAMS over 2/255 (soft): ' + json.dumps(g['seams']['over2'][:10])]
if errs: lines += ['', 'PAGE ERRORS:'] + ['  ' + e for e in errs[:12]]
if a.plan and os.path.exists(a.plan): lines += ['', 'v2:plan (every check, reported):'] + ['  ' + l.rstrip() for l in open(a.plan).read().splitlines()[:80]]
open(os.path.join(a.out, 'reel.txt'), 'w').write('\n'.join(lines) + '\n'); print('\n'.join(lines[:6])); print(json.dumps({k: g[k] for k in ('pass', 'frames', 'expected', 'black', 'clearMin', 'gap')}))
sys.exit(0 if not hard else 1)
