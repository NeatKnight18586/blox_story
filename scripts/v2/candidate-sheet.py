#!/usr/bin/env python3
"""scripts/v2/candidate-sheet.py — C1 review sheet review/candidates/beanie-vs-hero.png (390 px tiles, 1600 px wide).
  (1) turntables: hero row / cand_beanie row, front | 3/4 | side | back (same rig, light, grade)
  (2) find him: G1 super-wide + G3 drone, hero shot next to cand_beanie's shot (the same camera solve, only the character differs)
  (3) G2 close-up of each, with the lookmetrics numbers of the G1+G2+G3 set for both
  python3 scripts/v2/candidate-sheet.py [--cand renders/cand] [--golden renders/golden] [--golden-cand renders/golden-cand] [--out review/candidates]
Verdict lines per pair are read from <out>/verdicts.json if present (written by hand after looking at the sheet), else left as 'TBD'."""
import argparse, glob, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
T, GAP, BG = 390, 6, '#1b1d22'
def font(n=14):
    try: return ImageFont.load_default(n)
    except TypeError: return ImageFont.load_default()
def crop_fig(im, h=330):
    w, hh = im.size; c = im.crop((int(w * .17), int(hh * .03), int(w * .83), int(hh * .97))); return c.resize((T, h), Image.LANCZOS)
def tile(path, h=None):
    im = Image.open(path).convert('RGB'); k = T / im.size[0]; im = im.resize((T, int(im.size[1] * k)), Image.LANCZOS); return im if not h else im.crop((0, 0, T, min(h, im.size[1])))
def first(d, k):
    g = sorted(glob.glob(f'{d}/{k}*.png')); return g[0] if g else None
def metrics(dirp, tag, out):
    ims = [first(dirp, k) for k in ('G1', 'G2', 'G3')]
    if not all(ims): return None
    tiles = [Image.open(p).convert('RGB').resize((270, 480), Image.LANCZOS) for p in ims]; S = Image.new('RGB', (810, 480)); [S.paste(t, (i * 270, 0)) for i, t in enumerate(tiles)]
    sp = f'{out}/_look-{tag}.png'; S.save(sp); jp = f'{out}/look-{tag}.json'
    subprocess.run([sys.executable, 'scripts/v2/lookmetrics.py', sp, '--tiles', '3x1', '--json', jp], capture_output=True); os.remove(sp)
    return json.load(open(jp)) if os.path.exists(jp) else None
def lm_line(m):
    if not m: return 'lookmetrics: n/a (no golden stills)'
    d = m['median']; fails = [k for k, (lo, hi) in m['bands'].items() if d[k] < lo or (hi is not None and d[k] > hi)] if 'bands' in m else []
    return f"luma {d['luma']:.3f} contrast {d['rms_contrast']:.3f} tonal {d['tonal_range']:.3f} colour {d['colourfulness']:.1f} sat {d['saturation']:.3f} detail {d['detail']:.0f}  " + ('LOOK PASS' if not fails else 'LOOK FAIL ' + ','.join(fails))
def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--cand', default='renders/cand'); ap.add_argument('--golden', default='renders/golden'); ap.add_argument('--golden-cand', default='renders/golden-cand'); ap.add_argument('--out', default='review/candidates'); a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True); f, fb = font(15), font(13)
    R = json.load(open(f'{a.out}/candidate.json')) if os.path.exists(f'{a.out}/candidate.json') else {}
    V = json.load(open(f'{a.out}/verdicts.json')) if os.path.exists(f'{a.out}/verdicts.json') else {}
    g = '  '.join(f"{k} {'PASS' if v else 'FAIL'}" for k, v in R.get('gates', {}).items())
    mh, mc = metrics(a.golden, 'hero', a.out), metrics(a.golden_cand, 'cand', a.out)
    names = [('B000', 'front'), ('B045', '3/4'), ('B090', 'side'), ('B180', 'back')]
    th = 330; rows = []
    for who in ('hero', 'cand'): rows.append([crop_fig(Image.open(f'{a.cand}/{who}-{n}.png').convert('RGB'), th) for n, _ in names])
    gl = {k: (first(a.golden, k), first(a.golden_cand, k)) for k in ('G1', 'G2', 'G3')}
    ph = 693; W = 4 * T + 5 * GAP; H = 24 + 2 * (th + GAP) + 24 + ph + GAP + 36 + 24 + ph + GAP + 120
    S = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(S); y = 4
    d.text((GAP, y), 'C1 cand_beanie vs the hero: turntable (top row hero, bottom row cand_beanie) · ' + g, fill='#e8e8e8', font=f); y = 24
    for r in rows:
        for i, t in enumerate(r): S.paste(t, (GAP + i * (T + GAP), y))
        y += th + GAP
    d.text((GAP, y), 'find him: G1 super-wide hero | cand_beanie · G3 drone hero | cand_beanie', fill='#e8e8e8', font=f); y += 24
    ts = [gl['G1'][0], gl['G1'][1], gl['G3'][0], gl['G3'][1]]
    for i, p in enumerate(ts):
        if p: S.paste(tile(p, ph), (GAP + i * (T + GAP), y))
        else: d.text((GAP + i * (T + GAP) + 10, y + 10), 'no still (farm golden)', fill='#999', font=fb)
    y += ph + GAP; d.text((GAP, y), 'findability: ' + V.get('findability', 'TBD'), fill='#ffd88a', font=fb); d.text((GAP, y + 18), 'silhouette: ' + V.get('silhouette', 'TBD'), fill='#ffd88a', font=fb); y += 36
    d.text((GAP, y), 'G2 close-up: hero | cand_beanie   (face read: ' + V.get('face', 'TBD') + ')', fill='#e8e8e8', font=f); y += 24
    for i, p in enumerate(gl['G2']):
        if p: S.paste(tile(p, ph), (GAP + i * (T + GAP), y))
    x0 = GAP + 2 * (T + GAP); tx = ['lookmetrics (G1+G2+G3 median)', 'hero:', lm_line(mh), 'cand_beanie:', lm_line(mc), '', 'main character: ' + V.get('main', 'TBD')]
    for i, line in enumerate(tx): d.text((x0, y + i * 20), line[:78], fill='#cfcfcf', font=fb)
    S = S.crop((0, 0, W, y + ph + GAP)); S.save(f'{a.out}/beanie-vs-hero.png'); print('wrote beanie-vs-hero.png', S.size)
    json.dump({'hero': mh, 'cand': mc}, open(f'{a.out}/lookmetrics.json', 'w'), indent=1)
main()
