#!/usr/bin/env python3
"""scripts/v2/searope-anim-join.py — joins the Sea-Rope animatic shards (farm job `searopeanim`).
  python3 scripts/v2/searope-anim-join.py --frames renders/saj --rows renders/saj-rows --spec stories/sea-rope/episode.json --cues stories/sea-rope/cues.json --voice stories/sea-rope/voice.flac --out review/sea-rope
Writes previs.png (+ previs-2.png ...; every page <= 1600 px; one frame per lock row with row #, VO line, MUST SEE), animatic.mp4 (540x960, 60 fps, voice.flac, ends 0.85 s after the last word),
pacing.png (shot length per flight piece + row spacing), phone-390.png (390 px wide strip of 6 frames), gates-anim.json (clearance, s/frame, frame counts). Exit 1 when a frame is missing."""
import argparse, glob, json, os, re, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser()
for k in ('frames', 'rows', 'spec', 'cues', 'voice', 'out'): ap.add_argument('--' + k, required=True)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
spec = json.load(open(a.spec)); cues = json.load(open(a.cues)); fps = spec.get('fps', 60); total = round(spec['end'] * fps)
brief = open(os.path.join(os.path.dirname(a.spec), 'BRIEF.md'), encoding='utf8').read()
rows = {}
for l in brief.splitlines():
    m = re.match(r'\|\s*(\d+)\s*\|\s*([\d.]+)[–-]([\d.]+)\s*\|\s*(.*?)\s*\|[^|]*\|[^|]*\|[^|]*\|[^|]*\|[^|]*\|[^|]*\|[^|]*\|\s*(.*)\|\s*$', l)
    if m: n = int(m[1]); must = re.search(r'must:\s*([^·]+?)\s*·', m[5] + ' ·'); rows[n] = {'vo': m[4], 'must': must[1] if must else ''}
try: F = ImageFont.truetype('DejaVuSans.ttf', 13); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 14)
except Exception: F = FB = ImageFont.load_default()
bad = []
# ---- previs.png: one frame per row, 6 per page (3 x 2), long side <= 1600
files = sorted(glob.glob(os.path.join(a.rows, 'R*.png'))); want = sorted(rows)
missing_rows = [n for n in want if not os.path.exists(os.path.join(a.rows, f'R{n:02d}.png'))]
if missing_rows: bad.append(f'rows missing: {missing_rows}')
cw, ch, per = 240, 427, 12   # 4 cols x 3 rows: 960 x 1515 with captions
pages = [want[i:i + per] for i in range(0, len(want), per)]
def wrap(t, w):
    out, cur = [], ''
    for wd in t.split():
        if len(cur) + len(wd) + 1 > w: out.append(cur); cur = wd
        else: cur = (cur + ' ' + wd).strip()
    return out + ([cur] if cur else [])
for pi, pg in enumerate(pages):
    cap = 78; W = 4 * cw; H = 3 * (ch + cap); im = Image.new('RGB', (W, H), (22, 24, 30)); d = ImageDraw.Draw(im)
    for k, n in enumerate(pg):
        x, y = (k % 4) * cw, (k // 4) * (ch + cap); p = os.path.join(a.rows, f'R{n:02d}.png')
        if os.path.exists(p): im.paste(Image.open(p).convert('RGB').resize((cw, ch)), (x, y))
        d.text((x + 6, y + ch + 3), f'#{n}', fill=(255, 200, 80), font=FB)
        for j, ln in enumerate(wrap(rows[n]['vo'].replace('*', ''), 30)[:2]): d.text((x + 34, y + ch + 3 + j * 15), ln, fill=(235, 235, 240), font=F)
        for j, ln in enumerate(wrap('SEE: ' + rows[n]['must'], 34)[:2]): d.text((x + 6, y + ch + 36 + j * 15), ln, fill=(120, 210, 150), font=F)
    im.save(os.path.join(a.out, 'previs.png' if pi == 0 else f'previs-{pi + 1}.png'))
# ---- frames: complete?
have = {int(re.search(r'F(\d+)', os.path.basename(p))[1]) for p in glob.glob(os.path.join(a.frames, 'F*.png'))}
miss = [n for n in range(total) if n not in have]
if miss: bad.append(f'{len(miss)} animatic frames missing (first {miss[:5]})')
# ---- gates-anim.json: clearance, s/frame
clear, spf, errs = [], [], []
for jf in glob.glob(os.path.join(a.frames, 'anim-*.json')) + glob.glob(os.path.join(a.rows, 'rows-*.json')):
    j = json.load(open(jf)); spf.append(j.get('spf', 0)); errs += j.get('errors', [])
    for n, r in j['frames'].items():
        if r.get('clear') is not None: clear.append((r['clear'], int(n)))
g = {'frames': len(have), 'expected': total, 'minClear': min(clear)[0] if clear else None, 'minClearFrame': min(clear)[1] if clear else None, 'clearFails': sum(1 for c, _ in clear if c < 2.0), 'clearSamples': len(clear),
     'spfMean': round(sum(spf) / len(spf), 2) if spf else None, 'spfMax': max(spf) if spf else None, 'pageErrors': errs[:5], 'rowsMissing': missing_rows, 'framesMissing': len(miss)}
json.dump(g, open(os.path.join(a.out, 'gates-anim.json'), 'w'), indent=1); print(json.dumps(g))
# ---- animatic.mp4: 60 fps, voice, ends 0.85 s after the last word
if not miss:
    seqdir = a.frames; end = cues['duration'] + 0.85
    r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', os.path.join(seqdir, 'F%05d.png'), '-i', a.voice, '-t', f'{end:.3f}', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', os.path.join(a.out, 'animatic.mp4')])
    if r.returncode: bad.append('ffmpeg failed')
# ---- pacing.png: one bar per row = its length; colour = flight; vertical ticks at the SYNC words
sz = {'wide': (90, 160, 255), 'close': (235, 150, 70), 'ecu': (240, 90, 90)}
W, H = 1500, 380; im = Image.new('RGB', (W, H), (22, 24, 30)); d = ImageDraw.Draw(im); L = 40; pw = (W - 2 * L) / spec['end']
d.text((L, 8), 'pacing: one bar per lock row (width = seconds); colour = size (blue XW, orange CU, red ECU); tick = SYNC word', fill=(235, 235, 240), font=F)
for f in spec['seaFlights']:
    for i, s in enumerate(f['stops']):
        nx = f['stops'][i + 1]['t'] if i + 1 < len(f['stops']) else f['t1']; x0 = L + (s['t'] - 0.1) * pw; x1 = L + max(nx - 0.1, s['t']) * pw
        c = sz.get((s.get('size') or 'XW').lower().replace('xw', 'wide').replace('cu', 'close'), (150, 150, 160)); y = 40 + (int(re.sub(r'\D', '', f['id']) or 0) % 2) * 120
        d.rectangle([x0, y, x1 - 1, y + 90], fill=c, outline=(22, 24, 30)); d.line([L + s['t'] * pw] * 2 + [y - 8, y], fill=(255, 255, 255))
    d.text((L + f['t0'] * pw, 40 + (int(re.sub(r'\D', '', f['id']) or 0) % 2) * 120 + 94), f['id'], fill=(170, 175, 190), font=F)
im.save(os.path.join(a.out, 'pacing.png'))
# ---- phone-390.png: 6 frames at 390 px wide (one strip, 3 x 2, long side <= 1600)
pick = [round(total * q) for q in (.03, .2, .38, .55, .75, .97)]; pw3 = 390 // 2 * 2; cells = []
for n in pick:
    p = os.path.join(a.frames, f'F{min(n, total - 1):05d}.png')
    if os.path.exists(p): cells.append(Image.open(p).convert('RGB'))
if cells:
    tw = 390 // 1; sheet = Image.new('RGB', (390 * 3, 693 * 2), (22, 24, 30))
    for k, c in enumerate(cells[:6]): sheet.paste(c.resize((390, 693)), ((k % 3) * 390, (k // 3) * 693))
    sheet.save(os.path.join(a.out, 'phone-390.png'))
if bad: print('FAIL: ' + '; '.join(bad)); sys.exit(1)
