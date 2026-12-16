#!/usr/bin/env python3
"""scripts/v2/lf-board-collect.py — the BOARD REEL collect (THE LAST FLOOR, camera: layout). After render.js --link-only (frames at 30/every fps):
  · review/last-floor/reel-board.mp4 : every frame (grey card where a frame was not delivered, listed) ×2 Lanczos + the owner's voice (stories/last-floor/voice.flac)
  · review/last-floor/vs-board-N.png : each CUT's middle frame BESIDE its board panel (cropped from board/layout-pN.png), ≤ 1600 px, 12 cuts a sheet
  · review/last-floor/reel.txt       : one line per cut (shot, start, length, size, move, cut, deviation / stand-in log from plan.json)
  · review/last-floor/reel-board-fixlist.md : stand-ins, deviations, hard / soft gates (Mark writes the ONE fix list)
  python3 scripts/v2/lf-board-collect.py --frames stories/last-floor/build/frames --spec stories/last-floor/episode.json --every 2 [--plan review/last-floor/plan.json] [--run ID]"""
import argparse, json, math, os, subprocess, shutil
from PIL import Image, ImageDraw, ImageFont
p = argparse.ArgumentParser(); p.add_argument('--frames', required=True); p.add_argument('--spec', required=True); p.add_argument('--every', type=int, default=2)
p.add_argument('--plan', default='review/last-floor/plan.json'); p.add_argument('--board', default='stories/last-floor/board'); p.add_argument('--voice', default='stories/last-floor/voice.flac')
p.add_argument('--out', default='review/last-floor'); p.add_argument('--run', default='local'); p.add_argument('--logs', default=None); o = p.parse_args()
spec = json.load(open(o.spec)); fps = spec.get('fps', 30); ev = o.every; rfps = fps // ev
shots = spec['shots']; end = spec['end']; total = round(end * fps)
for i, s in enumerate(shots): s['_start'] = round(s['at'] * fps); s['_end'] = round(shots[i + 1]['at'] * fps) if i + 1 < len(shots) else total
n = math.ceil(total / ev); W, H = 270, 480
name = lambda k: os.path.join(o.frames, f'frame-{k:05d}.png')
os.makedirs(o.frames, exist_ok=True); os.makedirs(o.out, exist_ok=True)
grey = os.path.join(o.frames, '_grey.png'); Image.new('RGB', (W, H), (110, 110, 110)).save(grey)
missing = {}
for k in range(n):
    if not os.path.exists(name(k)):
        f = k * ev; sid = next((s['id'] for s in shots if s['_start'] <= f < s['_end']), '?'); missing.setdefault(sid, []).append(f); shutil.copyfile(grey, name(k))
try: plan = {s['id']: s for s in json.load(open(o.plan)).get('shots', [])}
except Exception: plan = {}
try: planAll = json.load(open(o.plan))
except Exception: planAll = {}
# ---- the reel with the voice ----
mp4 = os.path.join(o.out, 'reel-board.mp4')
for crf in (23, 26, 29, 32):
    cmd = ['ffmpeg', '-y', '-v', 'error', '-framerate', str(rfps), '-i', os.path.join(o.frames, 'frame-%05d.png')] + (['-i', o.voice] if os.path.exists(o.voice) else []) + \
          ['-vf', 'scale=iw*2:ih*2:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', str(crf), '-pix_fmt', 'yuv420p'] + \
          (['-c:a', 'aac', '-b:a', '128k', '-shortest'] if os.path.exists(o.voice) else ['-an']) + ['-movflags', '+faststart', mp4]
    subprocess.run(cmd, check=True); mb = os.path.getsize(mp4) / 1e6
    if mb <= 12: break
# ---- vs-board sheets ----
lay = json.load(open(os.path.join(o.board, 'layout.json'))); order = [s['shot'] for s in lay['shots']]
PW, PH = 220, 391
def panel(nb):
    k = order.index(nb); pg, j = k // 12, k % 12; im = Image.open(os.path.join(o.board, f'layout-p{pg + 1}.png')).convert('RGB')
    ox, oy = 12 + (j % 3) * 420, 40 + (j // 3) * 411; return im.crop((ox, oy, ox + PW, oy + PH))
try: FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 13); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11)
except Exception: FONT = FS = ImageFont.load_default()
cw, ch = 196, 349; per, cols = 12, 3; gap = 12; lab = 34; cellW = cw * 2 + 6; sheets = []
for sh in range(math.ceil(len(shots) / per)):
    part = shots[sh * per:(sh + 1) * per]; rows = math.ceil(len(part) / cols)
    img = Image.new('RGB', (cols * cellW + (cols + 1) * gap, rows * (ch + lab) + (rows + 1) * gap), (24, 24, 24)); d = ImageDraw.Draw(img)
    for q, s in enumerate(part):
        x0, y0 = gap + (q % cols) * (cellW + gap), gap + (q // cols) * (ch + lab + gap); z = s['lay']
        img.paste(panel(z['n']).resize((cw, ch), Image.LANCZOS), (x0, y0 + lab))
        mid = (s['_start'] + (s['_end'] - s['_start']) // 2) // ev; fr = Image.open(name(min(n - 1, mid))).convert('RGB').resize((cw, ch), Image.LANCZOS); img.paste(fr, (x0 + cw + 6, y0 + lab))
        g = s['id'] in missing; pl = plan.get(s['id'], {}); hard = len(pl.get('hard', [])); dev = [m for m in pl.get('log', []) if 'moved' in m]
        d.text((x0, y0), f"{s['id']}  board {z['n']} · {z['size']} · {z['name']}{(' on ' + z['word']) if z.get('word') else ''}", fill=(255, 255, 255), font=FONT)
        d.text((x0, y0 + 17), f"{(s['_end'] - s['_start']) / fps:.2f}s · {s['move']}" + (' · GREY (not delivered)' if g else '') + (f' · HARD {hard}' if hard else '') + (f' · dev {len(dev)}' if dev else ''), fill=(255, 120, 120) if (g or hard) else (200, 200, 200), font=FS)
        if g: d.rectangle([x0 + cw + 6, y0 + lab, x0 + 2 * cw + 6, y0 + lab + ch], outline=(240, 60, 60), width=3)
    fn = os.path.join(o.out, f'vs-board-{sh + 1}.png'); img.save(fn); sheets.append({'file': fn, 'size': img.size})
# ---- reel.txt + fix list ----
L = ['# reel.txt — BOARD REEL (camera: layout = the board copied). One line per CUT: id · board shot · start · length · size · move · cut · deviation / notes (plan.json log)']
fix = [f'# reel-board fix list (THE LAST FLOOR, BOARD REEL, run {o.run}) — what the reel could not copy from the board (stand-ins, deviations, gates). Mark writes the ONE fix list.', '',
       f'- cuts: {len(shots)} (board shots {len(order)}); frames delivered {n - sum(len(v) for v in missing.values())}/{n}; grey cuts: {", ".join(missing) or "none"}', '']
for s in shots:
    z = s['lay']; pl = plan.get(s['id'], {}); lg = [m for m in pl.get('log', []) if not m.startswith('hook tile')]; dev = [m for m in lg if 'moved' in m]
    L.append(f"{s['id']:<5} · shot {z['n']:>2} · {s['at']:7.2f}s · len {(s['_end'] - s['_start']) / fps:4.2f} · {z['size']:<6} · {s['move']:<9} · {z['kind']} {z['name']}{(' on ' + z['word']) if z.get('word') else ''}"
             + (f" · DEVIATION: {' | '.join(dev)}" if dev else ' · deviation none') + (f" · notes: {' | '.join(m for m in lg if m not in dev)}" if [m for m in lg if m not in dev] else '') + (f" · STAND-IN: {z['standin']}" if z.get('standin') else ''))
items = []
for s in shots:
    z = s['lay']; pl = plan.get(s['id'], {})
    for m in pl.get('hard', []): items.append(f"- {s['id']} (board {z['n']}) HARD: {m}")
    if z.get('standin'): items.append(f"- {s['id']} (board {z['n']}) STAND-IN: {z['standin']}")
    for m in pl.get('log', []):
        if 'STAND-IN' in m or 'stand-in' in m or 'OVER the 1.5' in m or 'no fix' in m or 'MISSING' in m or 'off the walkable' in m: items.append(f"- {s['id']} (board {z['n']}): {m}")
    for m in pl.get('soft', [])[:2]: items.append(f"- {s['id']} (board {z['n']}) soft: {m}")
fix += ['## Per cut'] + items + ['', '## Page notes'] + [f"- {k}: {', '.join(v.get('pageErrors', [])[:6]) or 'ok'} (load {v.get('loadS')} s)" for k, v in planAll.get('pages', {}).items()]
open(os.path.join(o.out, 'reel.txt'), 'w').write('\n'.join(L) + '\n'); open(os.path.join(o.out, 'reel-board-fixlist.md'), 'w').write('\n'.join(fix) + '\n')
json.dump({'frames': n, 'missing': {k: len(v) for k, v in missing.items()}, 'sheets': sheets, 'mp4': mp4, 'mb': round(mb, 2), 'crf': crf}, open(os.path.join(o.out, 'reel-board-collect.json'), 'w'), indent=1)
print(json.dumps({'frames': n, 'grey': list(missing), 'sheets': [s['file'] for s in sheets], 'mb': round(mb, 2)}))
