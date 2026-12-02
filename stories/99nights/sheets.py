#!/usr/bin/env python3
"""99 Nights E2-A2 sheets (<= 1600 px): python3 stories/99nights/sheets.py <sets frames dir> <props frames dir> [fire-before.png fire-after.png]
-> review/99nights/sets-sheet.png (10 panels + fire before/after at 390 px) and review/99nights/props-sheet.png"""
import json, sys, os
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = 'review/99nights'; os.makedirs(OUT, exist_ok=True)
def load(d, f): return Image.open(os.path.join(d, 'frames', 'frame-%05d.png' % (f + 1 if False else f)))
def label(im, text):
    d = ImageDraw.Draw(im); d.rectangle([0, 0, im.width, 15], fill=(0, 0, 0)); d.text((3, 2), text, fill=(255, 255, 255)); return im
def tile(img, w, text):
    img = img.convert('RGB'); h = round(img.height * w / img.width); return label(img.resize((w, h), Image.LANCZOS), text)
def sheet(d, panels, cols, w, extra=(), name='x'):
    tiles = [tile(load(d, f), w, l) for l, f in panels]
    rows = [tiles[i:i + cols] for i in range(0, len(tiles), cols)]
    H = sum(max(t.height for t in r) for r in rows); ex_h = max([t.height for t in extra], default=0)
    W = max(cols * w, sum(t.width for t in extra)); S = Image.new('RGB', (W, H + ex_h), (12, 12, 16)); y = 0
    for r in rows:
        for i, t in enumerate(r): S.paste(t, (i * w, y))
        y += max(t.height for t in r)
    x = 0
    for t in extra: S.paste(t, (x, y)); x += t.width
    S.save(os.path.join(OUT, name)); print(name, S.size)
if __name__ == '__main__':
    sd, pd = sys.argv[1], sys.argv[2]
    ex = [label(Image.open(p).convert('RGB'), t) for p, t in zip(sys.argv[3:5], ['fire BEFORE (390 px)', 'fire AFTER (390 px)'])]
    sheet(sd, json.load(open(os.path.join(HERE, 'fixtures/panels-night.json'))), 6, 250, ex, 'sets-sheet.png')
    sheet(pd, json.load(open(os.path.join(HERE, 'fixtures/panels-props.json'))), 4, 390, (), 'props-sheet.png')
