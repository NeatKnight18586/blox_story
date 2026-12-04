"""SHIP picks: one sheet per ship, 1080 px wide: dusk tile over daylight tile, a thin label strip (id, name, tris, parts) above each. ≤ 1600 px per side."""
import json, sys
from PIL import Image, ImageDraw, ImageFont
R = json.load(open(sys.argv[1])); out = sys.argv[2]; T = R['tiles']; STRIP = 30
try:
    F = ImageFont.truetype('DejaVuSans.ttf', 15)
except OSError:
    F = ImageFont.load_default()
for k, r in enumerate(R['items']):
    if r.get('missing'):
        print('missing', r['id'], r.get('err')); continue
    a, b = Image.open(f'{T}/{k}-dusk.png').convert('RGB'), Image.open(f'{T}/{k}-day.png').convert('RGB')
    im = Image.new('RGB', (a.width, 2 * (a.height + STRIP)), '#161616'); d = ImageDraw.Draw(im)
    for j, (tile, lab) in enumerate(((a, 'dusk'), (b, 'daylight'))):
        y = j * (a.height + STRIP); d.text((8, y + 6), f"{r['id']} · {r.get('name', '')[:34]} · {lab} · tris {r.get('tris', 0):,} · parts {r.get('parts', r.get('meshCount', '?'))}", fill='#f2f2f2', font=F); im.paste(tile, (0, y + STRIP))
    p = f'{out}/ship-picks-{k + 1}.png'; im.save(p, optimize=True); print(p, im.size)
