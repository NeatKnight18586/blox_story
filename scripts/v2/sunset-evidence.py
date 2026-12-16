#!/usr/bin/env python3
"""sunset-evidence.py <frames dir> <episode.json> <out dir> [--cuts S01,S07]  (SUNSET GAME fix round, FIX 8 judge evidence)
Per cut: ONE image = its start / sync-word / end frames side by side (each the 540x960 render, scaled to 533x948 so the strip
stays <= 1600 px wide) + cut.json {cut, line, vo, must_see, sync_word}. The judge sees only these files and docs/TASTE.md."""
import json, os, re, sys
from PIL import Image
d, specp, out = sys.argv[1:4]
only = set(sys.argv[sys.argv.index('--cuts') + 1].split(',')) if '--cuts' in sys.argv else None
spec = json.load(open(specp)); fps = spec['fps']; shots = spec['shots']
lock = {}
for ln in open('stories/sunset-game/PICTURE_LOCK.md'):
    m = re.match(r'\|\s*(\d+)\s*\|(.*?)\|(.*?)\|(.*?)\|', ln)
    if m: lock[int(m.group(1))] = {'must_see': m.group(3).strip(), 'sync': m.group(4).strip()}
cuts = json.load(open('stories/sunset-game/cuts.json'))['cuts']
total = len([f for f in os.listdir(d) if f.endswith('.png')])
os.makedirs(out, exist_ok=True); index = []
for i, s in enumerate(shots):
    if only and s['id'] not in only: continue
    a = round(s['at'] * fps); e = (round(shots[i + 1]['at'] * fps) if i + 1 < len(shots) else total) - 1
    m = min(e, a + round((s.get('sync') or 0) * fps) + 2)   # 2 frames after the sync word onset (the pose has landed)
    def flash(f):   # the frostCall impact flash (1 frame, by design) is never the judged frame
        from PIL import ImageStat
        g = Image.open(os.path.join(d, f'frame-{f:05d}.png')).convert('L').resize((54, 96)); st = ImageStat.Stat(g); return st.mean[0] > 190 and st.stddev[0] < 20
    while m < e and flash(m): m += 1
    fr = [min(e, a + 2), m, e]; im = Image.new('RGB', (533 * 3, 948), (0, 0, 0))
    for k, f in enumerate(fr): im.paste(Image.open(os.path.join(d, f'frame-{f:05d}.png')).convert('RGB').resize((533, 948), Image.LANCZOS), (533 * k, 0))
    c = cuts[i]; L = lock[c['line']]; vo = s.get('vo', '')
    im.save(os.path.join(out, f"{s['id']}.png"))
    meta = {'cut': s['id'], 'line': c['line'], 'vo': vo, 'must_see': L['must_see'], 'sync_word': c['sync'], 'frames': ['start', 'sync word', 'end'], 'seconds': round((e - a + 1) / fps, 2)}
    json.dump(meta, open(os.path.join(out, f"{s['id']}.json"), 'w'), indent=1); index.append(meta)
json.dump(index, open(os.path.join(out, 'index.json'), 'w'), indent=1)
print(len(index), 'cuts ->', out)
