#!/usr/bin/env python3
"""scripts/v2/greek-sheet.py — GREEK-1 contact sheets: one per group (review/you-win-again/greek-<group>.png, more pages -2, -3 when a group has > 48 tiles).
Reads review/you-win-again/greek-candidates.json + the official thumbnails in the farm cache (assets/roblox/thumbs/<id>.png, never committed, D6).
Tile = numbered thumbnail (G#) with its flags underneath: rig (R6 / R15 / model-none / catalog item) and IP-RED / OK. A missing thumbnail is drawn as a red NO THUMB tile and listed (LESSONS 4).
  python3 scripts/v2/greek-sheet.py [--dir review/you-win-again] [--thumbs assets/roblox/thumbs]
"""
import argparse, json, os, sys
from PIL import Image, ImageDraw, ImageFont

W, TH, LAB, COLS, ROWS = 200, 200, 54, 8, 6   # 8 x 200 = 1600 px wide; 6 rows x 254 = 1524 px tall

def font(sz):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(p): return ImageFont.truetype(p, sz)
    return ImageFont.load_default()

def tile(c, thumbs):
    im = Image.new('RGB', (W, TH + LAB), (244, 244, 244)); d = ImageDraw.Draw(im)
    p = os.path.join(thumbs, f"{c['id']}.png")
    if os.path.exists(p):
        t = Image.open(p).convert('RGBA'); bg = Image.new('RGBA', t.size, (255, 255, 255, 255)); bg.alpha_composite(t)
        im.paste(bg.convert('RGB').resize((TH, TH), Image.LANCZOS), (0, 0))
    else:
        d.rectangle([0, 0, W, TH], fill=(200, 40, 40)); d.line([0, 0, W, TH], fill='white', width=4); d.line([0, TH, W, 0], fill='white', width=4); d.text((W // 2, TH // 2), 'NO THUMB', fill='white', font=font(22), anchor='mm')
    rig = c.get('rig') if c['kind'] == 'model' else None
    kind = ('model ' + (rig or '?')) if c['kind'] == 'model' else c.get('cat', 'catalog')
    d.text((4, TH + 2), c['num'], fill=(0, 0, 0), font=font(17))
    d.text((52, TH + 4), kind[:22], fill=(40, 40, 120) if c['kind'] == 'model' else (20, 90, 40), font=font(13))
    red = c.get('ip') == 'IP-RED'
    d.text((4, TH + 21), 'IP-RED' if red else 'OK', fill=(200, 0, 0) if red else (0, 120, 0), font=font(15))
    d.text((70, TH + 23), (c.get('name') or '')[:19], fill=(60, 60, 60), font=font(11))
    if c['kind'] == 'model' and c.get('ok'): d.text((4, TH + 40), f"{c['parts']}p {c['meshes']}m face:{'y' if c['face'] else 'n'}", fill=(60, 60, 60), font=font(11))
    if red: d.rectangle([0, 0, W - 1, TH + LAB - 1], outline=(220, 0, 0), width=4)
    return im

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--dir', default='review/you-win-again'); ap.add_argument('--thumbs', default='assets/roblox/thumbs'); ap.add_argument('--prefix', default='greek'); a = ap.parse_args()
    J = json.load(open(os.path.join(a.dir, f'{a.prefix}-candidates.json'))); miss = []
    for g in J['groups']:
        cs = [c for c in J['candidates'] if c['group'] == g]
        if not cs: print(f'{g}: 0 candidates'); continue
        per = COLS * ROWS
        for pg in range(0, len(cs), per):
            chunk = cs[pg:pg + per]; rows = (len(chunk) + COLS - 1) // COLS
            sheet = Image.new('RGB', (COLS * W, rows * (TH + LAB)), (255, 255, 255))
            for i, c in enumerate(chunk):
                sheet.paste(tile(c, a.thumbs), ((i % COLS) * W, (i // COLS) * (TH + LAB)))
                if not os.path.exists(os.path.join(a.thumbs, f"{c['id']}.png")): miss.append(f"{c['num']} id {c['id']}")
            out = os.path.join(a.dir, f"{a.prefix}-{g}{'' if pg == 0 else '-' + str(pg // per + 1)}.png"); sheet.save(out); print(out, sheet.size, len(chunk), 'tiles')
    if miss: print('MISSING THUMBNAILS (FAIL):', ', '.join(miss))
main()
