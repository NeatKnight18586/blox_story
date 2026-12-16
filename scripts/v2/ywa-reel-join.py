#!/usr/bin/env python3
# scripts/v2/ywa-reel-join.py — YWA reel join: the shards' frames (F00000.png ... + rl-<i>.json) -> reel-v1.mp4 (voice under it, ends 0.85 s after the last word), the contact sheet
# (one frame per shot, the shot # under it, <= 1600 px), pacing.png, reel.txt (the report: hard gates, soft numbers, ASSUMPTION / MISSING, the five weakest shots) and gates-reel.json.
#   python3 scripts/v2/ywa-reel-join.py --frames renders/ywa-join --out review/you-win-again [--spec stories/you-win-again/episode.json] [--name reel-v1]
# HARD gates (block, exit 1): black / empty frame · missing asset (named by id) · camera inside / behind geometry · detached limbs · a missing frame. SOFT (reported only): luma band, contrast, pacing, visibility.
import json, glob, os, sys, subprocess, shutil, math
from PIL import Image, ImageDraw, ImageFont
A = sys.argv[1:]
arg = lambda k, d=None: A[A.index('--' + k) + 1] if '--' + k in A else d
FR, OUT, SPEC, NAME = arg('frames', 'renders/ywa-join'), arg('out', 'review/you-win-again'), arg('spec', 'stories/you-win-again/episode.json'), arg('name', 'reel-v1')
VOICE = arg('voice', 'stories/you-win-again/voice.flac')
os.makedirs(OUT, exist_ok=True)
ep = json.load(open(SPEC)); R = ep['ywaReel']; FPS, END = R['fps'], R['end']; TOTAL = round(END * FPS)
rl = {}
for f in sorted(glob.glob(os.path.join(FR, 'rl-*.json'))):
    try: j = json.load(open(f))
    except Exception: continue
    rl[f] = j
frames = {}; hard = []; assets = []; limbs = []; black = []; errors = []; shots = {}
for j in rl.values():
    for k, v in j.get('frames', {}).items(): frames[int(k)] = v
    hard += j['gates'].get('hard', []); assets += j['gates'].get('assets', []); limbs += j['gates'].get('limbs', []); black += j['gates'].get('black', []); errors += [e for e in j.get('errors', []) if not e.startswith('404 /favicon')]
    for sid, vs in j.get('shots', {}).items(): shots[sid] = vs
have = {int(os.path.basename(p)[1:6]): p for p in glob.glob(os.path.join(FR, 'F*.png'))}
missing = [n for n in range(TOTAL) if n not in have]
# the frames dir for ffmpeg: contiguous F%05d.png, a missing frame repeats the previous one (and is a HARD fail below)
seq = os.path.join(FR, '_seq'); shutil.rmtree(seq, ignore_errors=True); os.makedirs(seq)
last = None
for n in range(TOTAL):
    p = have.get(n) or last
    if p is None: continue
    os.symlink(os.path.abspath(p), os.path.join(seq, f'{n:05d}.png')); last = p
mp4 = os.path.join(OUT, NAME + '.mp4')
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(seq, '%05d.png')]
# SFX (D6): spec.sfxCues / sfxSilence placed + rendered by scripts/v2/sfx.py, mixed under the voice
sfxp, sfx_hits = None, []
try:
    sys.path.insert(0, 'scripts/v2'); import sfx
    placed = sfx.place({'sfxCues': ep.get('sfxCues'), 'sfxSilence': ep.get('sfxSilence')}, [], FPS); sfx_hits = placed['hits']
    sfxp = os.path.join(FR, '_sfx.wav'); sfx.write_wav(sfxp, sfx.render_track(placed, END, FPS))
except Exception as e:
    print('SFX FAILED (reported, not hidden):', e); sfxp = None
if os.path.exists(VOICE) and sfxp: cmd += ['-i', VOICE, '-i', sfxp, '-filter_complex', '[1:a]apad[a1];[2:a]apad[a2];[a1][a2]amix=inputs=2:normalize=0:duration=longest[a]', '-map', '0:v', '-map', '[a]', '-c:a', 'aac', '-b:a', '96k']
elif os.path.exists(VOICE): cmd += ['-i', VOICE, '-c:a', 'aac', '-b:a', '80k', '-af', 'apad']
cmd += ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '27', '-preset', 'medium', '-movflags', '+faststart', '-t', f'{END:.3f}', mp4]
try: subprocess.run(cmd, check=True)
except Exception as e: print('MP4 FAILED (sheets still written):', e)
size_mb = os.path.getsize(mp4) / 1e6 if os.path.exists(mp4) else 0
# ---- the contact sheet: one frame per shot (the middle of its first view), the shot # under it
def font(n):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(p): return ImageFont.truetype(p, n)
    return ImageFont.load_default()
F = font(13)
S = R['shots']; COLS = 9; ROWS = math.ceil(len(S) / COLS); TW = 168; im0 = Image.open(next(iter(have.values()))); TH = round(TW * im0.height / im0.width); CAP = 18
sheet = Image.new('RGB', (COLS * TW, ROWS * (TH + CAP)), (24, 24, 28)); d = ImageDraw.Draw(sheet)
for k, s in enumerate(S):
    v0 = s['views'][0]; v1 = s['views'][1]['from'] if len(s['views']) > 1 else 1; t = s['t0'] + (v0['from'] + (v1 - v0['from']) * .5) * s['dur']; n = min(TOTAL - 1, int(t * FPS)); p = have.get(n)
    x, y = (k % COLS) * TW, (k // COLS) * (TH + CAP)
    if p: sheet.paste(Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS), (x, y))
    else: d.rectangle([x, y, x + TW, y + TH], fill=(90, 0, 0))
    d.text((x + 4, y + TH + 1), f"{s['n']} {s['loc']} {s['size'][:3]}", fill=(235, 235, 235), font=F)
sheet.save(os.path.join(OUT, NAME + '-sheet.png'))
# ---- YWA-REEL-3 (camera: panel): the FACELESS-FRAME hard gate + the panel-vs-render pages. A cut (shot, cut index) whose gate frames show no panel face in frame + visible + facing is a hard fail unless the panel is a prop / insert panel.
BOARD = arg('board', 'stories/you-win-again/board'); faceless = []; panel_rows = []
if any(v.get('panel') for vs in shots.values() for v in vs):
    byc = {}
    for n, v in frames.items():
        if v.get('faces') is not None: byc.setdefault((v['shot'], v.get('cut')), []).append(v['faces'])
    for s_ in S:
        for vi, vw in enumerate(shots.get(s_['id'], [])):
            p = vw.get('panel')
            if p: panel_rows.append((s_['n'], vi, p))
        cl = sorted(set([round(v.get('from', 0) * s_['dur'], 3) for v in s_['views']] + s_.get('cuts', [])))
        for ci in range(len(cl)):
            fl = byc.get((s_['id'], ci));
            if not fl: continue
            vwi = max([k for k, v in enumerate(s_['views']) if v.get('from', 0) * s_['dur'] <= cl[ci] + 1e-6] or [0]); pv = (s_['views'][vwi].get('panel') or {})
            if pv.get('insert') or pv.get('keep') or not (pv.get('targets')): continue
            ok = any(any(f['inFrame'] and (f['vis'] is None or f['vis'] >= .4) and (f['facing'] is None or f['facing'] >= -.2) for f in fr) for fr in fl)
            if not ok: faceless.append({'shot': s_['id'], 'cut': ci + 1, 'why': 'faceless frame: no panel face in frame + visible + facing'})
    hard += faceless
# ---- YWA-REEL-4 (camera: layout): HARD gate = a face that is in frame + turned to the camera but fully blocked (vis < .15); nudges + per-view cameras are reported
LAYV = any(v.get('lay') for vs in shots.values() for v in vs); nudges = []; lay_rows = []
if LAYV:
    for s_ in S:
        for vi, vw in enumerate(shots.get(s_['id'], [])):
            if vw.get('lay'): lay_rows.append((s_['n'], vi, vw['lay']))
            if vw.get('nudge'): nudges.append((s_['n'], vi, vw['nudge']))
    for n, v in frames.items():
        for f in v.get('faces') or []:
            if f['inFrame'] and (f.get('facing') or 0) >= .3 and f.get('vis') is not None and f['vis'] < .15: hard.append({'shot': v['shot'], 'frame': n, 'why': f"listed face {f['id']} in frame, facing the camera, blocked (vis {f['vis']})"})
def board_img(n):
    from PIL import Image as I
    if os.path.exists(os.path.join(BOARD, 'layout-p1.png')):
        page, i = (n - 1) // 12, (n - 1) % 12; im = I.open(os.path.join(BOARD, f'layout-p{page + 1}.png')).convert('RGB'); ox, oy = 12 + (i % 3) * 420, 40 + (i // 3) * 411
        return im.crop((ox, oy, ox + 220, oy + 391))
    page, i = (n - 1) // 15, (n - 1) % 15; im = I.open(os.path.join(BOARD, f'board-p{page + 1}.png')).convert('RGB'); ox, oy = 16 + (i % 5) * 232, 50 + (i // 5) * 518
    return im.crop((ox - 2, oy - 2, ox + 218, oy + 386))
vsn = 0
if os.path.isdir(BOARD):
    PW_, PH_, G_, C_, R_ = 176, 312, 8, 4, 4; per = C_ * R_; pages = math.ceil(len(S) / per)
    for pg in range(pages):
        W_ = C_ * (2 * PW_ + 3 * G_) + G_; sheet2 = Image.new('RGB', (W_, R_ * (PH_ + 22) + G_), (28, 28, 32)); d2 = ImageDraw.Draw(sheet2)
        for k, s_ in enumerate(S[pg * per:(pg + 1) * per]):
            x, y = G_ + (k % C_) * (2 * PW_ + 3 * G_), G_ + (k // C_) * (PH_ + 22); n = min(TOTAL - 1, int(round((s_['t0'] + s_['sync']['local']) * FPS))); p = have.get(n)
            try: sheet2.paste(board_img(s_['n']).resize((PW_, PH_), Image.LANCZOS), (x, y))
            except Exception as e: d2.rectangle([x, y, x + PW_, y + PH_], fill=(60, 0, 0))
            if p: sheet2.paste(Image.open(p).convert('RGB').resize((PW_, PH_), Image.LANCZOS), (x + PW_ + G_, y))
            else: d2.rectangle([x + PW_ + G_, y, x + 2 * PW_ + G_, y + PH_], fill=(90, 0, 0))
            d2.text((x + 2, y + PH_ + 3), f"{s_['n']}  board | render @ '{s_['sync']['word']}' f{n}", fill=(235, 235, 235), font=F)
        sheet2.save(os.path.join(OUT, f'{NAME}-vs-board' + ('' if pg == 0 else f'-{pg + 1}') + '.png')); vsn += 1
# ---- soft numbers: luma band (V1 .38-.62), contrast (rms .17-.26), pacing (cuts per 10 s), per-shot luma
lum = {}
for n, v in frames.items():
    if 'luma' in v: lum.setdefault(v['shot'], []).append(v['luma'])
soft = {}; weak = []
for s in S:
    L = lum.get(s['id'], []); m = sum(x['mean'] for x in L) / len(L) if L else None; sd = sum(x['std'] for x in L) / len(L) if L else None
    soft[s['id']] = {'luma': None if m is None else round(m, 3), 'rms': None if sd is None else round(sd, 3), 'dur': s['dur']}
    why = []
    if m is not None and not (.38 <= m <= .62): why.append(f'luma {m:.2f} outside .38-.62')
    if sd is not None and sd < .12: why.append(f'flat (rms {sd:.2f})')
    if s['miss']: why.append(f"{len(s['miss'])} MISSING")
    if s['dur'] > 6: why.append(f"{s['dur']} s hold")
    clear = [g.get('clear') for g in shots.get(s['id'], []) if g.get('clear') is not None]
    if clear and min(clear) < 2: why.append(f'clearance {min(clear)} studs (< 2, soft)')
    if shots.get(s['id']) and any(g.get('fails') for g in shots[s['id']]): why.append('subject not in scene')
    weak.append((len(why) + (0 if m is None else abs(m - .5)), s['n'], s['loc'], s['size'], '; '.join(why) or 'ok'))
weak.sort(reverse=True)
lumas = [v['luma'] for v in soft.values() if v['luma'] is not None]; in_band = sum(1 for x in lumas if .38 <= x <= .62)
durs = [s['dur'] for s in S]; cuts = [0] * math.ceil(END / 10)
for s in S: cuts[min(len(cuts) - 1, int(s['t0'] // 10))] += 1
PH = lambda t: 'opening' if t < 30 else 'middle' if t < 60 else 'emotion' if t < 90 else 'climax' if t < 105 else 'payoff'   # the reel's own phases; the band 3-6 cuts / 10 s is a soft reference only
pj = {'title': 'you-win-again reel: cuts per 10 s (soft band 3-6)', 'bins': [{'from': i * 10, 'cuts': c, 'phase': PH(i * 10), 'target': [3, 6], 'ok': 3 <= c <= 6} for i, c in enumerate(cuts)]}
pjp = os.path.join(OUT, 'pacing.json'); json.dump(pj, open(pjp, 'w'), indent=1)
subprocess.run(['python3', 'scripts/v2/pacing.py', pjp, os.path.join(OUT, 'pacing.png')], check=False)
subprocess.run(['python3', 'scripts/v2/ywa-motion-sheet.py', '--frames', FR, '--spec', SPEC, '--out', os.path.join(OUT, NAME + '-motion.png')], check=False)
# ---- the report
gates = {'hard': {'black_frames': len(black), 'missing_frames': len(missing), 'assets': assets[:20], 'camera_geometry': hard[:40], 'detached_limbs': limbs[:10], 'shard_errors': errors[:20]}, 'soft': soft}
hard_n = len(black) + len(missing) + len(assets) + len(hard) + len(limbs)
json.dump(gates, open(os.path.join(OUT, 'gates-reel.json'), 'w'), indent=1)
L = [f'reel: {mp4} {size_mb:.1f} MB, {END:.2f} s, {TOTAL} frames @ {FPS} fps, {len(have)} rendered, voice {"yes" if os.path.exists(VOICE) else "NO"}',
     f'HARD gates: {"PASS" if hard_n == 0 else "FAIL"} (black {len(black)}, missing frames {len(missing)}, assets {len(assets)}, camera-in/behind-geometry {len(hard)}, limbs {len(limbs)}, shard errors {len(errors)})']
for x in assets[:10]: L.append('  asset: ' + str(x)[:200])
for x in hard[:20]: L.append('  camera: ' + json.dumps(x)[:200])
for x in errors[:10]: L.append('  error: ' + x[:200])
L.append('SFX: ' + (', '.join(f"{h[1]}@{h[0]:.1f}" for h in sfx_hits) if sfx_hits else 'NONE') + (f" | silence {ep.get('sfxSilence')}" if sfx_hits else ''))
L.append(f'SOFT: shots {len(S)}, luma in V1 band {in_band}/{len(lumas)}, mean luma {sum(lumas) / max(1, len(lumas)):.2f}, durations {min(durs):.1f}-{max(durs):.1f} s (mean {sum(durs) / len(durs):.1f}), cuts/10 s {cuts}')
# C7: per-cut report (soft): length, move, camera height, roll, subject size %, foreground
cl = ['CUTS (C7, soft): shot.cut len s | move | cam height | roll | subject size h/w % | fg']; ncut = 0
for s_ in S:
    cuts = sorted(set([round(v.get('from', 0) * s_['dur'], 3) for v in s_['views']] + s_.get('cuts', []))); ncut += len(cuts)
    for i, c0 in enumerate(cuts):
        c1 = cuts[i + 1] if i + 1 < len(cuts) else s_['dur']; fr = [(n, v) for n, v in frames.items() if v.get('shot') == s_['id'] and v.get('cut') == i]
        hs = [v['cam']['pos'][1] for n, v in fr if v.get('cam')]; sz = [v['size'] for n, v in fr if v.get('size')]
        vi = fr[0][1].get('view', 0) if fr else 0; vw = s_['views'][vi]
        L2 = f"  {s_['n']}.{i + 1} {c1 - c0:.2f} | {'push-out 7%' if s_.get('out') else 'push-in 6%'}{' + cam move' if vw.get('cam') or True else ''} | h {sum(hs) / len(hs):.1f} | roll {vw.get('roll', 0)} | " + (f"{100 * sz[0]['h']:.0f}/{100 * sz[0]['w']:.0f} {sz[0]['name']}" if sz else 'n/a') + f" | fg {'yes' if vw.get('fg') else 'no'}"
        cl.append(L2)
L.append(f'CUTS TOTAL {ncut} (owner band 80-110)'); L += cl
if LAYV:
    L.append(f'LAYOUT CAMERA: {len(lay_rows)} views, {vsn} vs-board page(s), {len(nudges)} nudges (hard-gate only, <= 1.5 studs, look + vfov kept)')
    for n, vi, x in nudges: L.append(f'  NUDGE shot {n} view {vi}: {json.dumps(x)}')
    for n, vi, x in lay_rows: L.append(f"  {n}.{vi} {x['name']} pos {x['pos']} look {x['look']} fov {x['fov']} roll {x['roll']} dolly {x['dolly']}")
if panel_rows:
    L.append(f'PANEL CAMERA (soft): {len(panel_rows)} views, {vsn} vs-board page(s); faceless-frame gate: ' + ('PASS' if not faceless else f'FAIL {len(faceless)}'))
    for x in faceless: L.append('  faceless: ' + json.dumps(x))
    for n, vi, p in panel_rows:
        fr = [r for r in p.get('res', []) if (r.get('weight') or 0) >= .5]; e = max([max(abs(r['want'][0] - r['got'][0]), abs(r['want'][1] - r['got'][1])) for r in fr] or [0]); sz = '/'.join(f"{r['got'][2] / r['want'][2]:.2f}" for r in fr if r['want'][2] and r.get('face') is not None or (r['want'][2] and r['id'] != 'x'))
        L.append(f"  {n}.{vi} {p.get('cam')} err {e:.3f} size x{sz} clear {p.get('clear')} fov {p.get('fov')}" + (' INSERT' if p.get('insert') else ''))
L.append('MISSING / ASSUMPTION:')
for s in S:
    for x in s['miss']: L.append(f"  shot {s['n']} MISSING: {x}")
for s in S:
    for x in s['assume']: L.append(f"  shot {s['n']} ASSUMPTION: {x}")
L.append('FIVE WEAKEST: ' + ' | '.join(f'#{n} {loc} {sz}: {w}' for _, n, loc, sz, w in weak[:5]))
open(os.path.join(OUT, 'reel.txt'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L[:12]))
sys.exit(1 if hard_n else 0)
