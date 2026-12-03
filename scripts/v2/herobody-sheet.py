#!/usr/bin/env python3
"""scripts/v2/herobody-sheet.py — HERO v2 BODY review sheets (docs/hero/HERO_V2.md Review). 390 px tiles, captions in the margin.
  hero-turntable.png : front · 3/4 · side · back (ours, full figure) + the owner's concept beside them
  faces.png          : the 6 expressions (head CU, neutral default first)
  find-him.png       : G1 + G3 golden wides at 390 px wide (the hat must be findable at a glance)   [--golden renders/golden]
  python3 scripts/v2/herobody-sheet.py [--dir renders/hero] [--golden renders/golden] [--out review/hero]
"""
import argparse, glob, json, os
from PIL import Image, ImageDraw, ImageFont

T, GAP = 390, 6
BG = '#1b1d22'
FACES = ['neutral', 'worried', 'scared', 'determined', 'shocked', 'smug']

def font(n=14):
    try: return ImageFont.load_default(n)
    except TypeError: return ImageFont.load_default()

def crop_fig(im):
    """tight square-ish crop around the figure so the 390 tile uses its pixels (background = the sky gradient: find the non-background column span)"""
    w, h = im.size
    return im.crop((int(w * .17), int(h * .03), int(w * .83), int(h * .97))).resize((T, int(T * (h * .94) / (w * .66))), Image.LANCZOS)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--dir', default='renders/hero'); ap.add_argument('--golden', default='renders/golden'); ap.add_argument('--out', default='review/hero')
    ap.add_argument('--json', default='review/hero/body.json'); a = ap.parse_args(); f = font(15)
    R = json.load(open(a.json)) if os.path.exists(a.json) else {}
    g = '  '.join(f"{k} {'PASS' if v else 'FAIL'}" for k, v in R.get('gates', {}).items())
    # turntable
    names = [('B000', 'front'), ('B045', '3/4'), ('B090', 'side'), ('B180', 'back')]
    tiles = [crop_fig(Image.open(f'{a.dir}/{n}.png').convert('RGB')) for n, _ in names]
    th = max(t.size[1] for t in tiles)
    sheet = Image.open('docs/hero/ref/hero-v2-casual.png').convert('RGB'); cas = sheet.crop((815, 360, 960, 585)); concept = Image.new('RGB', (T, T), '#7f9bd0'); cas = cas.resize((int(cas.size[0] * T / cas.size[1]), T), Image.LANCZOS); concept.paste(cas, ((T - cas.size[0]) // 2, 0))   # the owner's 'Casual' figure
    W = 3 * T + 4 * GAP; H = 2 * th + 3 * GAP + 24
    S = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(S); d.text((GAP, 4), 'HERO v2 body (H1b): front | 3/4 | side / back | Casual ref   ' + g, fill='#e8e8e8', font=f)
    for i, t in enumerate(tiles[:3]): S.paste(t, (GAP + i * (T + GAP), 24))
    S.paste(tiles[3], (GAP, 24 + th + GAP)); S.paste(concept, (2 * GAP + T, 24 + th + GAP))
    d.text((3 * GAP + 2 * T, 24 + th + GAP + 8), 'left: ours, back view.\nmiddle: owner Casual figure\n(docs/hero/ref/hero-v2-casual.png).\nours: no star, no collar buttons.', fill='#cfcfcf', font=font(13))
    S.save(f'{a.out}/hero-turntable.png'); print('wrote hero-turntable.png', S.size)
    # H1d paint-turntable: the painted hero (hat + hair on) front | 3/4 | side | back at 390 px beside the Casual reference
    ref = sheet.crop((815, 360, 960, 585)); ref = ref.resize((int(ref.size[0] * th / ref.size[1]), th), Image.LANCZOS)
    S = Image.new('RGB', (4 * T + ref.size[0] + 6 * GAP, th + 2 * GAP + 24), BG); d = ImageDraw.Draw(S); d.text((GAP, 4), 'HERO v2 clothing PAINT (H1d): front | 3/4 | side | back | Casual ref   ' + g, fill='#e8e8e8', font=f)
    for i, t in enumerate(tiles): S.paste(t, (GAP + i * (T + GAP), 24))
    S.paste(ref, (GAP + 4 * (T + GAP), 24)); S.save(f'{a.out}/paint-turntable.png'); print('wrote paint-turntable.png', S.size)
    # faces
    fs = [Image.open(f'{a.dir}/F-{n}.png').convert('RGB').resize((T, T), Image.LANCZOS) for n in FACES]
    S = Image.new('RGB', (3 * T + 4 * GAP, 2 * T + 3 * GAP + 24), BG); d = ImageDraw.Draw(S); d.text((GAP, 4), 'HERO v2 faces: neutral | worried | scared / determined | shocked | smug', fill='#e8e8e8', font=f)
    for i, t in enumerate(fs): S.paste(t, (GAP + (i % 3) * (T + GAP), 24 + (i // 3) * (T + GAP)))
    S.save(f'{a.out}/faces.png'); print('wrote faces.png', S.size)
    # find him
    gs = [sorted(glob.glob(f'{a.golden}/{k}*.png')) for k in ('G1', 'G3')]
    if all(gs):
        ims = [Image.open(x[0]).convert('RGB') for x in gs]; ims = [im.resize((T, int(T * im.size[1] / im.size[0])), Image.LANCZOS) for im in ims]
        S = Image.new('RGB', (2 * T + 3 * GAP, max(i.size[1] for i in ims) + 2 * GAP + 20), BG); d = ImageDraw.Draw(S); d.text((GAP, 3), 'find him: G1 super-wide | G3 drone (390 px wide)', fill='#e8e8e8', font=f)
        for i, im in enumerate(ims): S.paste(im, (GAP + i * (T + GAP), 22))
        S.save(f'{a.out}/find-him.png'); print('wrote find-him.png', S.size)
    else: print('no golden stills in', a.golden, '- find-him.png skipped')

main()
