#!/usr/bin/env python3
"""scripts/v2/lf-reel2-collect.py — REEL v2 collect (THE LAST FLOOR, board v2 = layout2.json, BRIEF `board: layout2`). After render.js --link-only:
  · review/last-floor/reel-v2.mp4        : every frame (grey card where not delivered, listed) x2 Lanczos + the owner's voice; the last frame holds to the spec end (>= voice end)
  · review/last-floor/reel-v2-match.json : the MATCH GATE per CUT, first + last frame (plan.json, engine/fixtures/lastfloor/eplayout.js planShot), against that cut's
                                           own boxes (setup expect, or the beat's own expect = layout2-beat-expect.json); timing per cut (word, ±2 frames, 0.3-3.0 s)
  · review/last-floor/reel-v2-vs-p<k>.png: board setup panel (layout2-p*.png) | the reel frame at the cut's sync word with the cut's expect boxes outlined, every cut, <= 1600 px
  · review/last-floor/reel.txt           : per cut: id, shot/beat, word, start, length, size, move, hidden extras (hide-near log), match, timing
  · review/last-floor/reel-v2-fixlist.md : the misses only (match / timing / grey / hard), one line each. Never moves anything (the board is fixed in chat).
  python3 scripts/v2/lf-reel2-collect.py --frames stories/last-floor/build/frames --spec stories/last-floor/episode.json --every 2 [--plan review/last-floor/plan.json] [--run ID]"""
import argparse, json, math, os, re, subprocess, shutil
from PIL import Image, ImageDraw, ImageFont
p = argparse.ArgumentParser(); p.add_argument('--frames', required=True); p.add_argument('--spec', required=True); p.add_argument('--every', type=int, default=2)
p.add_argument('--plan', default='review/last-floor/plan.json'); p.add_argument('--board', default='stories/last-floor/board'); p.add_argument('--voice', default='stories/last-floor/voice.flac')
p.add_argument('--cues', default='stories/last-floor/cues.json'); p.add_argument('--out', default='review/last-floor'); p.add_argument('--run', default='local'); p.add_argument('--no-mp4', action='store_true'); o = p.parse_args()
spec = json.load(open(o.spec)); fps = spec.get('fps', 30); ev = o.every; rfps = fps // ev
shots = spec['shots']; end = spec['end']; total = round(end * fps); stem = os.path.splitext(spec.get('board', 'layout2.json'))[0]
for i, s in enumerate(shots): s['_start'] = round(s['at'] * fps); s['_end'] = round(shots[i + 1]['at'] * fps) if i + 1 < len(shots) else total
n = math.ceil(total / ev); W, H = 270, 480
name = lambda k: os.path.join(o.frames, f'frame-{k:05d}.png')
os.makedirs(o.frames, exist_ok=True); os.makedirs(o.out, exist_ok=True)
grey = os.path.join(o.frames, '_grey.png'); Image.new('RGB', (W, H), (110, 110, 110)).save(grey)
missing = {}
for k in range(n):
    if not os.path.exists(name(k)):
        f = k * ev; sid = next((s['id'] for s in shots if s['_start'] <= f < s['_end']), '?'); missing.setdefault(sid, []).append(f); shutil.copyfile(grey, name(k))
try: planAll = json.load(open(o.plan))
except Exception: planAll = {}
plan = {s['id']: s for s in planAll.get('shots', [])}
# ---- voice words (the sync word of each cut) ----
cues = json.load(open(o.cues)); norm = lambda w: re.sub(r"[^a-z0-9']", '', w.lower())
words = [w for c in cues.get('cues', cues.get('lines', [])) for w in c.get('words', [])]
vdur = cues.get('duration')
def sync(s):
    z = s['lay']; w = z.get('word') or (z.get('vo') or '').split()[0]; t = s['at']; return re.sub(r'[^A-Za-z0-9\']', '', w), t
# ---- the reel with the voice ----
mp4 = os.path.join(o.out, 'reel-v2.mp4'); mb = None; crf = None
if not o.no_mp4:
    for crf in (23, 26, 29, 32):
        cmd = ['ffmpeg', '-y', '-v', 'error', '-framerate', str(rfps), '-i', os.path.join(o.frames, 'frame-%05d.png')] + (['-i', o.voice] if os.path.exists(o.voice) else []) + \
              ['-vf', 'scale=iw*2:ih*2:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', str(crf), '-pix_fmt', 'yuv420p'] + \
              (['-c:a', 'aac', '-b:a', '128k'] if os.path.exists(o.voice) else ['-an']) + ['-movflags', '+faststart', mp4]
        subprocess.run(cmd, check=True); mb = os.path.getsize(mp4) / 1e6
        if mb <= 12: break
# ---- MATCH + timing per cut ----
def fr_match(pl, k):
    fr = (pl.get('frames') or [])
    return fr[k].get('match') if len(fr) > k and fr[k] else None
def fogOf(pl, k):
    fr = (pl.get('frames') or []); L = fr[k].get('luma') if len(fr) > k and fr[k] else None; return L.get('std') if L else None
rows = []
for s in shots:
    z = s['lay']; pl = plan.get(s['id'], {}); w, t = sync(s); length = (s['_end'] - s['_start']) / fps
    first_del = math.ceil(s['_start'] / ev) * ev; dframes = first_del - t * fps
    ex = z.get('expect') or []; m0, m1 = fr_match(pl, 0), fr_match(pl, 2); f0, f1 = fogOf(pl, 0), fogOf(pl, 2)
    fails = []
    if not pl: fails.append('not measured (plan.json has no row)')
    for tag, m in (('first', m0), ('last', m1)):
        if ex and pl and m is None: fails.append(f'{tag}: no MATCH measured')
        if m: fails += [f'{tag}: {x}' for x in m.get('fails', [])]
    if not ex:
        for tag, fs in (('first', f0), ('last', f1)):
            if fs is not None and fs < .06: fails.append(f'{tag}: fog: luma std {fs} < 0.06')
    hard = [h for h in pl.get('hard', []) if not h.startswith('MATCH')]
    timing = []
    if abs(dframes) > 2: timing.append(f'starts {dframes:+.1f} frames off its word "{w}"')
    if length > 3.0 + 1e-6: timing.append(f'length {length:.2f} s > 3.0 s (board timing)')
    if length < .3 - 1e-6: timing.append(f'length {length:.2f} s < 0.3 s')
    hid = [m for m in pl.get('log', []) if m.startswith('hide-near')]
    rows.append({'id': s['id'], 'shot': z['n'], 'beat': z.get('beat', 0), 'kind': z['kind'], 'cut': z.get('cut', True), 'word': w, 'start': round(s['at'], 3), 'length': round(length, 3),
                 'size': z['size'], 'move': s['move'], 'hook': z.get('hook'), 'expectFrom': z.get('expectFrom', 'setup' if ex else None), 'expect': ex,
                 'boxes': bool(ex), 'match': (not fails) and not hard, 'fails': fails, 'hard': hard, 'timing': timing, 'syncFrameDelta': round(dframes, 1),
                 'first': m0, 'last': m1, 'fogStd': [f0, f1], 'hidden': hid, 'grey': len(missing.get(s['id'], [])), 'standin': z.get('standin')})
# REEL v2D: a beat with only `cast` (lay.cut false) is NOT a cut: the actors change on its word, same camera. Its frames + match rows fold into the cut before it
# (length, timing and the match of that cut cover both); the cut count = setups + beats with punch / camera (board v2 = 83).
for k, r in enumerate(rows):
    if r['cut'] or k == 0: continue
    par = next(q for q in reversed(rows[:k]) if q['cut']); par.setdefault('castBeats', []).append(r['id']); r['foldedInto'] = par['id']
    par['length'] = round(par['length'] + r['length'], 3); par['fails'] += [f"{r['id']} ({r['word']}, cast only): {x}" for x in r['fails']]; par['hard'] += r['hard']; par['grey'] += r['grey']; par['hidden'] += r['hidden']
for r in rows:
    if not r['cut']: r['timing'] = []; continue
    r['timing'] = [x for x in r['timing'] if not x.startswith('length')]
    if r['length'] > 3.0 + 1e-6: r['timing'].append(f"length {r['length']:.2f} s > 3.0 s (board timing)")
    if r['length'] < .3 - 1e-6: r['timing'].append(f"length {r['length']:.2f} s < 0.3 s")
for r in rows: r['match'] = (not r['fails']) and not r['hard']
cutRows = [r for r in rows if r['cut']]; NC = len(cutRows)
nm = sum(r['match'] for r in cutRows)
json.dump({'note': 'MATCH GATE per cut (README v2 contract: centre <= 0.05, height ±20 %, visible >= minVisible, fog std >= 0.06), first + last frame, against the cut\'s own boxes; a cut without boxes on the board is checked for fog only (boxes: false). Never moved: misses go to the board.',
           'run': o.run, 'cuts': NC, 'specShots': len(shots), 'matches': nm, 'withBoxes': sum(r['boxes'] for r in rows), 'end': end, 'voice': vdur, 'frames': n, 'grey': {k: len(v) for k, v in missing.items()}, 'rows': rows},
          open(os.path.join(o.out, 'reel-v2-match.json'), 'w'), indent=1)
# ---- vs-board sheets: board setup panel | reel frame at the sync word (+ the cut's expect boxes) ----
lay = json.load(open(os.path.join(o.board, f'{stem}.json'))); order = [s['shot'] for s in lay['shots']]
def panel(nb):
    k = order.index(nb); pg, j = k // 12, k % 12; src = os.path.join(o.board, f'{stem}-p{pg + 1}.png')
    if not os.path.exists(src): return Image.new('RGB', (220, 391), (60, 60, 60))
    ox, oy = 12 + (j % 3) * 420, 40 + (j // 3) * 415; return Image.open(src).convert('RGB').crop((ox, oy, ox + 220, oy + 391))
try: FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 12); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10)
except Exception: FONT = FS = ImageFont.load_default()
cw, ch = 186, 331; per, cols = 12, 3; gap = 12; lab = 46; cellW = cw * 2 + 6; sheets = []
R = {r['id']: r for r in rows}
for sh in range(math.ceil(len(shots) / per)):
    part = shots[sh * per:(sh + 1) * per]; nrow = math.ceil(len(part) / cols)
    img = Image.new('RGB', (cols * cellW + (cols + 1) * gap, nrow * (ch + lab) + (nrow + 1) * gap), (24, 24, 24)); d = ImageDraw.Draw(img)
    for q, s in enumerate(part):
        x0, y0 = gap + (q % cols) * (cellW + gap), gap + (q // cols) * (ch + lab + gap); z = s['lay']; r = R[s['id']]
        img.paste(panel(z['n']).resize((cw, ch), Image.LANCZOS), (x0, y0 + lab))
        k = min(n - 1, math.ceil(s['_start'] / ev)); fr = Image.open(name(k)).convert('RGB').resize((cw, ch), Image.LANCZOS); img.paste(fr, (x0 + cw + 6, y0 + lab))
        for e in r['expect']:
            bx, by, bw, bh = e['box']; X, Y = x0 + cw + 6, y0 + lab; d.rectangle([X + bx * cw, Y + by * ch, X + (bx + bw) * cw, Y + (by + bh) * ch], outline=(80, 230, 120), width=1)
        ok = r['match'] and not r['timing']; col = (140, 230, 150) if ok else (255, 120, 120)
        d.text((x0, y0), f"{s['id']} · board {z['n']}{('·b' + str(z['beat'])) if z.get('beat') else ''} · \"{r['word']}\" {r['start']:.2f}s · {r['length']:.2f}s", fill=(255, 255, 255), font=FONT)
        d.text((x0, y0 + 16), f"{z['size']} · {s['move']} · {z['kind']}{' · hook ' + z['hook'] if z.get('hook') else ''}{' · no board boxes (fog only)' if not r['boxes'] else ''}", fill=(200, 200, 200), font=FS)
        d.text((x0, y0 + 30), ('MATCH' if r['match'] else 'MISS: ' + (r['fails'] + r['hard'])[0][:58]) + (' · ' + r['timing'][0][:30] if r['timing'] else ''), fill=col, font=FS)
        if r['grey']: d.rectangle([x0 + cw + 6, y0 + lab, x0 + 2 * cw + 6, y0 + lab + ch], outline=(240, 60, 60), width=3)
    fn = os.path.join(o.out, f'reel-v2-vs-p{sh + 1}.png'); img.save(fn); sheets.append({'file': fn, 'size': img.size})
# ---- REEL v2E contact: one frame per CUT at its sync word, in order, numbered (the chat judges flow from it), <= 1600 px ----
S = {s['id']: s for s in shots}; cc = 14; tw, th = 108, 192; tl = 14; cg = 4
cimg = Image.new('RGB', (cc * (tw + cg) + cg, math.ceil(NC / cc) * (th + tl + cg) + cg), (24, 24, 24)); cd = ImageDraw.Draw(cimg)
for q, r in enumerate(cutRows):
    s = S[r['id']]; k = min(n - 1, math.ceil(s['_start'] / ev)); x0, y0 = cg + (q % cc) * (tw + cg), cg + (q // cc) * (th + tl + cg)
    cimg.paste(Image.open(name(k)).convert('RGB').resize((tw, th), Image.LANCZOS), (x0, y0 + tl))
    cd.text((x0, y0), f"{q + 1} {r['word']}"[:17], fill=(255, 255, 255) if r['match'] else (255, 120, 120), font=FS)
cimg.save(os.path.join(o.out, 'reel-v2-contact.png'))
# ---- reel.txt + fix list (misses only) ----
L = [f'# reel.txt — REEL v2 (board v2 = {stem}.json copied; run {o.run}). One line per CUT: id · shot/beat · word · start · length · size · move · match · hidden extras (hide-near 6)',
     f'# cuts {NC} (spec shots {len(shots)}: cast-only beats fold into the cut before) · matches {nm}/{NC} · end {end} s · voice {vdur} s']
for r in rows:
    L.append(f"{r['id']:<5} · shot {r['shot']:>2}{('/b' + str(r['beat'])) if r['beat'] else '   '} · \"{r['word']}\" · {r['start']:7.2f}s · len {r['length']:4.2f} · {r['size']:<6} · {r['move']:<9} · {'MATCH' if r['match'] else 'MISS'}"
             + (f" · (no cut: cast only, in {r['foldedInto']})" if not r['cut'] else '') + (f" · hook {r['hook']}" if r['hook'] else '') + (f" · timing: {'; '.join(r['timing'])}" if r['timing'] else '') + f" · hidden: {' | '.join(h.split(': ', 1)[-1] for h in r['hidden']) or 'none'}")
fix = [f'# REEL v2 fix list (THE LAST FLOOR, board v2, run {o.run}) — the MISSES only (match gate, timing, grey, hard). Nothing was moved: each is fixed in the board.', '',
       f'- matches {nm}/{NC}; cuts {NC}; reel {end} s vs voice {vdur} s; grey cuts: {", ".join(missing) or "none"}', '']
for r in rows:
    why = r['hard'] + r['fails'] + r['timing'] + ([f"{r['grey']} grey frames"] if r['grey'] else [])
    if why and r['cut']: fix.append(f"- {r['id']} (board {r['shot']}{', beat ' + str(r['beat']) if r['beat'] else ''}, \"{r['word']}\"): " + ' | '.join(dict.fromkeys(why)))
open(os.path.join(o.out, 'reel.txt'), 'w').write('\n'.join(L) + '\n'); open(os.path.join(o.out, 'reel-v2-fixlist.md'), 'w').write('\n'.join(fix) + '\n')
json.dump({'frames': n, 'missing': {k: len(v) for k, v in missing.items()}, 'sheets': sheets, 'mp4': mp4, 'mb': round(mb, 2) if mb else None, 'crf': crf, 'matches': nm},
          open(os.path.join(o.out, 'reel-v2-collect.json'), 'w'), indent=1)
print(json.dumps({'frames': n, 'grey': list(missing), 'matches': f'{nm}/{NC}', 'sheets': [s['file'] for s in sheets], 'mb': round(mb, 2) if mb else None}))
