"""SHIP-1a: compose the dusk tiles of scripts/v2/ship-sheet.js into one sheet (≤ 1600 px wide): per candidate a margin block (id, name, tris, parts, textures /
meshes, reusable parts) + the 3/4 tile + the 70° oblique F1 tile; two candidates a row. Labels live on the sheet margin only, never in the render."""
import json, sys
from PIL import Image, ImageDraw, ImageFont

R = json.load(open(sys.argv[1])); out = sys.argv[2]; W, H, T = R['W'], R['H'], R['tiles']
LAB, COLS, PAD = 200, 2, 4
try:
    F = ImageFont.truetype('DejaVuSans.ttf', 13); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 14)
except OSError:
    F = FB = ImageFont.load_default()
rows = R['items']; n = (len(rows) + COLS - 1) // COLS; cw = LAB + 2 * W + PAD
im = Image.new('RGB', (COLS * cw, n * (H + PAD)), '#161616'); d = ImageDraw.Draw(im)
for k, r in enumerate(rows):
    x, y = (k % COLS) * cw, (k // COLS) * (H + PAD)
    d.rectangle([x, y, x + LAB - 1, y + H - 1], fill='#232323')
    if r.get('missing'):
        d.text((x + 8, y + 8), f"{r['id']}", fill='#f2f2f2', font=FB); d.text((x + 8, y + 28), 'not loaded ' + (r.get('err') or ''), fill='#c77', font=F); continue
    for j, kind in enumerate(('q', 'f1')):
        im.paste(Image.open(f'{T}/{k}-{kind}.png').convert('RGB'), (x + LAB + j * W, y))
    ru = r.get('reuse', {}); by = r.get('reuseBy', {})
    got = [f"{key}{'' if ru.get(key, 0) < 2 else ' x' + str(ru[key])}{'' if by.get(key) == 'name' else '~'}" for key in ('bow', 'stern', 'masts', 'sails') if ru.get(key)]
    lines = [(str(r['id']), FB, '#f2f2f2'), (r['name'][:26], F, '#f2f2f2'), (f"{r.get('licence') or 'Creator Store'}", F, '#8fb08f'), (f"tris {r.get('tris', '?'):,}", F, '#cfcfcf'),
             (f"parts {r.get('parts', r.get('meshCount', '?'))} (meshes {r.get('meshParts', r.get('meshCount', '?'))})", F, '#cfcfcf'), (f"textures {r.get('texMeshes', 0)} / meshes {r.get('meshCount', '?')}", F, '#cfcfcf'),
             ('reuse: ' + (', '.join(got) or 'none found'), F, '#e8c27a'), ('(~ = by shape, not name)' if any(by.get(key) == 'geom' for key in by) else '', F, '#777')]
    for i, (t, f, c) in enumerate(lines):
        d.text((x + 8, y + 8 + i * 20), t, fill=c, font=f)
im.save(out, optimize=True); print(out, im.size)
