"""R1 ROBLOX: compose the 390 px tiles of scripts/v2/roblox-sheet.js into review sheets (≤ 1600 px wide, 4 tiles a row, a name line
under each tile; labels live on the review sheet only, never in a render).
    python3 scripts/v2/roblox-sheet.py review/roblox/items.json review/roblox"""
import json
import sys

from PIL import Image, ImageDraw, ImageFont

R, out = json.load(open(sys.argv[1])), sys.argv[2]
S, COLS, LAB = R.get('tile', 390), 4, 40
try:
    F = ImageFont.truetype('DejaVuSans.ttf', 15)
except OSError:
    F = ImageFont.load_default()


def sheet(rows, path, label):
    rows = [r for r in rows if r.get('tile')]
    if not rows:
        return
    n = (len(rows) + COLS - 1) // COLS
    im = Image.new('RGB', (COLS * S, n * (S + LAB)), '#1b1b1b')
    d = ImageDraw.Draw(im)
    for k, r in enumerate(rows):
        x, y = (k % COLS) * S, (k // COLS) * (S + LAB)
        im.paste(Image.open(r['tile']).convert('RGB').resize((S, S)), (x, y))
        a, b = label(r)
        d.text((x + 6, y + S + 3), a[:44], fill='#f2f2f2', font=F)
        d.text((x + 6, y + S + 21), b[:48], fill='#a8a8a8', font=F)
    im.save(path, optimize=True)
    print(path, im.size)


sheet(R['hairs'], out + '/hair-sheet.png', lambda r: (f"{r['name']}", f"id {r['id']} · {r.get('attachment')} · {r.get('tone')}"))
sheet(R['props'], out + '/props.png', lambda r: (f"{r['name']}", f"{r.get('creator') or '?'} · id {r['id']} · {r.get('size', ['?'] * 3)[1]} studs"))
