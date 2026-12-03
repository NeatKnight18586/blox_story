#!/usr/bin/env python3
"""R2a D11 (farm log only, NEVER committed): a coarse text rendering (36 x 10 characters per decal, cropped to its own ink box) of the face-part decals the mapping
needs, so the owner-side mapping can be done without moving a single pixel into git (D6). '#' dark ink, 'o' light ink (teeth / eye whites), ':' faint. The header gives
the group, the index (as in facepack-contact.py), the decal id and the ink box in 1000-px units (x0 y0 x1 y1).
  python3 scripts/v2/facepack-ascii.py [--cache assets/roblox] [--only substring,substring]"""
import json, os, sys
from PIL import Image
a = sys.argv[1:]; arg = lambda k, d: a[a.index(k) + 1] if k in a else d
CACHE, ONLY = arg('--cache', 'assets/roblox'), [s for s in arg('--only', '-EYES-/Decals,-EYEBROWS-/Decals,-STILLS-/Decals,-SPEECH-/Decals,-ADDITIONAL-').split(',') if s]
tree = json.load(open('review/faces/facepack-tree.json'))['tree']
groups = {}
for x in tree:
    if x['d']: groups.setdefault('/'.join(x['p'].split('/')[:-1]), []).append(x)
W, H = 36, 10
for g, items in groups.items():
    if not any(o in g for o in ONLY): continue
    print(f'=== {g} ({len(items)})')
    for k, x in enumerate(items):
        i = x['d'][0]['id']; im = None
        for e in ('png', 'jpg'):
            p = f'{CACHE}/tex/{i}.{e}'
            if os.path.exists(p): im = Image.open(p).convert('RGBA'); break
        if im is None: print(f'--- {k} {i} missing'); continue
        im = im.resize((250, 250), Image.BILINEAR); al = im.split()[3].point(lambda v: 255 if v > 60 else 0); bb = al.getbbox()
        if not bb: print(f'--- {k} {i} empty'); continue
        crop = im.crop(bb); cw, ch = crop.size; sc = min(W / cw, H * 2 / ch); nw, nh = max(1, round(cw * sc)), max(1, round(ch * sc / 2))
        sm = crop.resize((nw, nh), Image.BILINEAR); px = sm.load(); rows = []
        for yy in range(nh):
            row = ''
            for xx in range(nw):
                r, gg, b, al_ = px[xx, yy]; lum = (r + gg + b) / 3
                row += ' ' if al_ < 70 else (':' if al_ < 150 else ('#' if lum < 110 else ('o' if lum > 170 else '+')))
            rows.append(row.rstrip())
        print(f'--- {k} id={i} box={[v * 4 for v in bb]} {x["p"].split("/")[-1]} {x["d"][0].get("n") or ""}'); print('\n'.join(rows))
