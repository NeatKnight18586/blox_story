#!/usr/bin/env python3
"""stories/99nights/vosheet.py — captions each vo-sheet frame (row + tag, time, VO, MUST SEE from build/see.json) into build/vocells/frame-NNNNN.png
and writes build/shots.json labels; then: python3 scripts/v2/sheet.py stories/99nights/build/vocells --every-sec 0.0001 --fps 1 --labels stories/99nights/build/shots.json --max 6 --out review/99nights/vo-sheet.png"""
import json, os, textwrap
from PIL import Image, ImageDraw, ImageFont
D = 'stories/99nights/build'; os.makedirs(f'{D}/vocells', exist_ok=True)
see = json.load(open(f'{D}/see.json')); font, fb = ImageFont.load_default(size=17), ImageFont.load_default(size=22); cells, labels = [], []
for i, s in enumerate(see):
    im = Image.open(f"{D}/vo/r{s['row']:02d}{s['tag']}.png").convert('RGB'); w, h = im.size
    vo, ms = textwrap.wrap('VO: ' + s['vo'], 34), textwrap.wrap('MUST SEE: ' + s['see'], 34)[:8]
    c = Image.new('RGB', (w, h + 36 + 21 * (len(vo) + len(ms))), '#111'); c.paste(im, (0, 0)); d = ImageDraw.Draw(c); y = h + 4
    d.text((6, y), f"ROW {s['row']}{s['tag']}  {s['t']:.2f}s  [{s['set']}]", fill='#ffd84a', font=fb); y += 28
    for l in vo: d.text((6, y), l, fill='#ffffff', font=font); y += 21
    for l in ms: d.text((6, y), l, fill='#9fe39f', font=font); y += 21
    cells.append(c); labels.append({'id': f"r{s['row']:02d}{s['tag']}", 'start': i, 'frames': 1})
H = max(c.size[1] for c in cells)
for i, c in enumerate(cells): z = Image.new('RGB', (c.size[0], H), '#111'); z.paste(c, (0, 0)); z.save(f'{D}/vocells/frame-{i:05d}.png')
json.dump(labels, open(f'{D}/shots.json', 'w')); print(len(cells), 'cells')
