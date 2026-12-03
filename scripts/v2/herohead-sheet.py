#!/usr/bin/env python3
"""scripts/v2/herohead-sheet.py — HERO v2 HEAD review sheet (docs/hero/HERO_V2.md): 8 turntable angles at CU, each 390 px tile
placed NEXT TO the nearest crop of the owner's reference (docs/hero/ref/*; 'mirrored' = the reference only shows the other side).
Captions sit in the margin, never on the character.
  python3 scripts/v2/herohead-sheet.py [--dir renders/hero] [--json review/hero/head.json] [--out review/hero/head-turntable.png]
"""
import argparse, json
from PIL import Image, ImageDraw, ImageFont, ImageOps

REF = {'concept': 'docs/hero/ref/hero-v2-concept.png', 'sheet': 'docs/hero/ref/hero-v2-sheet.png'}
CROPS = {'front': ('concept', (700, 25, 970, 290)), 'threeq': ('sheet', (735, 135, 895, 285)), 'sideback': ('concept', (765, 588, 905, 705)),
         'back': ('concept', (745, 315, 925, 470)), 'backalt': ('sheet', (735, 505, 895, 640))}
PAIR = {0: ('front', False), 45: ('threeq', True), 90: ('sideback', False), 135: ('backalt', False), 180: ('back', False),
        225: ('backalt', True), 270: ('sideback', True), 315: ('threeq', False)}
NAME = {0: 'front', 45: '3/4 left', 90: 'left side', 135: '3/4 back-left', 180: 'back', 225: '3/4 back-right', 270: 'right side', 315: '3/4 right'}
T, CAP = 390, 20

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--dir', default='renders/hero'); ap.add_argument('--json', default='review/hero/head.json')
    ap.add_argument('--out', default='review/hero/head-turntable.png'); a = ap.parse_args()
    R = json.load(open(a.json)) if a.json else {}
    refs = {k: Image.open(p).convert('RGB') for k, p in REF.items()}
    font = ImageFont.load_default(16) if hasattr(ImageFont, 'load_default') else None
    cols, gap = 2, 6                                   # 2 pairs per row (ours | ref) → 4 rows; ≤ 1600 × 1600 (the caption sits in the ref tile's bottom strip)
    W = cols * (2 * T + gap) + gap; H = 4 * T + 3 * gap + 22
    sheet = Image.new('RGB', (W, H), '#1b1d22'); d = ImageDraw.Draw(sheet)
    g = R.get('gates', {})
    d.text((gap, 3), 'HERO v2 head (H1a) - ours | reference   ·   ' + '  '.join(f"{k} {'PASS' if v else 'FAIL'}" for k, v in g.items()) +
           (f"   ·   hair {R['glb']['triangles']} tris" if 'glb' in R else ''), fill='#e8e8e8', font=font)
    for i, ang in enumerate(sorted(PAIR)):
        x0 = gap + (i % cols) * (2 * T + gap); y0 = 22 + (i // cols) * (T + gap)
        ours = Image.open(f'{a.dir}/A{ang:03d}.png').convert('RGB').resize((T, T), Image.LANCZOS)
        key, mir = PAIR[ang]; src, box = CROPS[key]; ref = refs[src].crop(box)
        if mir: ref = ImageOps.mirror(ref)
        ref = ImageOps.pad(ref, (T, T - CAP), Image.LANCZOS, color='#1b1d22')
        sheet.paste(ours, (x0, y0)); sheet.paste(ref, (x0 + T, y0))
        ag = next((x for x in R.get('angles', []) if x['angle'] == ang), None)
        cap = f"{ang}° {NAME[ang]}" + (f"  · skin px {ag['skinCovered']} · eyes hidden {ag['eyesCovered']}/{ag['eyesFacing']}" if ag else '') + f"   | ref: {src} {key}{' (mirrored)' if mir else ''}"
        d.text((x0 + T + 4, y0 + T - CAP + 2), cap.split('   | ')[0], fill='#cfcfcf', font=ImageFont.load_default(13))
    sheet.save(a.out); print('wrote', a.out, sheet.size)

main()
