#!/usr/bin/env python3
"""scripts/v2/icegiant-sheet3.py — Sunset Giant LOOK-DEV 3 review sheet (1560 wide, every tile 390 px wide = the read size).
  python3 scripts/v2/icegiant-sheet3.py --ladder <dir with C0..C5/ C-frame0.png> --tiles <dir with A*/B*/C-frame0.png> --read review/sunset-giant/read3.json --out review/sunset-giant/lookdev3.png
Row 1 (two lines of 4): C0 baseline, C1..C5 (each labelled KEPT/DROPPED + M1..M7 PASS/FAIL), C-final colour, C-final GRAYSCALE.
Row 2: B1..B3 (M6 per tile). Row 3: A1..A4 (share per tile)."""
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont, ImageOps

TW, TH, LH = 390, 693, 46
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'


def font(sz):
    try: return ImageFont.truetype(F, sz)
    except OSError: return ImageFont.load_default()


def tile(path, l1, l2, gray=False):
    im = Image.open(path).convert('RGB').resize((TW, TH), Image.LANCZOS)
    if gray: im = ImageOps.grayscale(im).convert('RGB')
    c = Image.new('RGB', (TW, TH + LH), (16, 18, 24)); c.paste(im, (0, LH))
    d = ImageDraw.Draw(c); d.text((6, 3), l1, fill=(240, 240, 240), font=font(15)); d.text((6, 24), l2, fill=(200, 210, 225), font=font(12))
    return c


def mline(r):
    return ' '.join(f"{m}{'P' if r[m]['pass'] else 'F'}" for m in ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7'])


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--ladder'); ap.add_argument('--tiles'); ap.add_argument('--read'); ap.add_argument('--out')
    ap.add_argument('--c0', default='review/sunset-giant/frame0-2.png'); a = ap.parse_args()
    R = json.load(open(a.read)); S = R['steps']; rows = []
    r1 = [tile(a.c0, 'C0 BASELINE (round 2)', mline(S['C0']['read']))]
    for k in ['C1', 'C2', 'C3', 'C4', 'C5']:
        r1.append(tile(os.path.join(a.ladder, k, 'C-frame0.png'), f"{k} {S[k]['name']} — {S[k]['decision']}", mline(S[k]['read'])))
    fin = os.path.join(a.tiles, 'C-frame0.png')
    r1.append(tile(fin, 'C-final (all kept + step 3)', mline(S['C-final']['read'])))
    r1.append(tile(fin, 'C-final GRAYSCALE', 'value read only', gray=True))
    rows += [r1[:4], r1[4:]]
    rows.append([tile(os.path.join(a.tiles, t + '.png'), t, f"M6 {'PASS' if R['B'][t]['M6']['pass'] else 'FAIL'} (gap {R['B'][t]['M6']['minGap']})") for t in ['B1-neutral', 'B2-tired', 'B3-kind']])
    rows.append([tile(os.path.join(a.tiles, t + '.png'), t, f"share {R['gates'][t]['share']:.3f} (gate .25)") for t in ['A1-front', 'A2-34', 'A3-side', 'A4-back']])
    W = 4 * TW; out = Image.new('RGB', (W, len(rows) * (TH + LH)), (10, 11, 14))
    for j, row in enumerate(rows):
        for i, t in enumerate(row): out.paste(t, (i * TW, j * (TH + LH)))
    out.save(a.out); print(a.out, out.size)


if __name__ == '__main__':
    main()
