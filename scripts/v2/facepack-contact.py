#!/usr/bin/env python3
"""R2a D11: contact sheets of the Face Pack decals for the OWNER-SIDE mapping (farm only; the sheets go to a short-lived workflow artifact, NEVER to git, D6).
Groups = the pack's folders (review/faces/facepack-tree.json, ids + names only). Every cell is the decal on the hero skin colour with its group index.
  python3 -I scripts/v2/facepack-contact.py [--cache assets/roblox] [--out renders/faces-contact] [--cols 10] [--cell 150] [--rows 8]"""
import json, os, sys
from PIL import Image, ImageDraw
a = sys.argv[1:]
arg = lambda k, d: a[a.index(k) + 1] if k in a else d
CACHE, OUT, COLS, CELL, ROWS = arg('--cache', 'assets/roblox'), arg('--out', 'renders/faces-contact'), int(arg('--cols', 10)), int(arg('--cell', 150)), int(arg('--rows', 8))
os.makedirs(OUT, exist_ok=True)
tree = json.load(open('review/faces/facepack-tree.json'))['tree']
groups = {}
for x in tree:
    if not x['d']: continue
    groups.setdefault('/'.join(x['p'].split('/')[:-1]), []).append((x['d'][0]['id'], x['p'].split('/')[-1], x['d'][0].get('n') or ''))
index = {}
def tex(i):
    for e in ('png', 'jpg'):
        p = f'{CACHE}/tex/{i}.{e}'
        if os.path.exists(p): return Image.open(p).convert('RGBA')
for g, items in groups.items():
    safe = g.replace('/', '_').replace(' ', '').replace("'", '').replace('[', '').replace(']', '').replace('-', '')[-60:]
    for pg in range(0, len(items), COLS * ROWS):
        chunk = items[pg:pg + COLS * ROWS]; rows = (len(chunk) + COLS - 1) // COLS
        sheet = Image.new('RGB', (COLS * CELL, rows * CELL + 18), (60, 60, 60)); d = ImageDraw.Draw(sheet); d.text((4, 3), f'{g} [{pg}..{pg + len(chunk) - 1}]', fill=(255, 255, 255))
        for k, (i, nm, dn) in enumerate(chunk):
            x, y = (k % COLS) * CELL, 18 + (k // COLS) * CELL; im = tex(i)
            cell = Image.new('RGB', (CELL, CELL), (227, 185, 162))
            if im: im = im.resize((CELL, CELL), Image.LANCZOS); cell.paste(im, (0, 0), im)
            sheet.paste(cell, (x, y)); d.text((x + 3, y + 2), str(pg + k), fill=(0, 0, 0)); d.text((x + 3, y + CELL - 12), (dn or nm)[:14], fill=(0, 0, 0))
            index[f'{safe}:{pg + k}'] = i
        sheet.save(f'{OUT}/{safe}_{pg:03d}.png')
json.dump(index, open(f'{OUT}/index.json', 'w'))
print(len(groups), 'groups', len(index), 'cells')
