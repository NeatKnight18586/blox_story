#!/usr/bin/env python3
"""sunset-game PREVIS (adapted from stories/tuft/lock.py): parse PICTURE_LOCK.md and build the VO-sheets from the row stills.
No voice yet: one still per row (stories/sunset-game/previs/row-NN.png, frames.js), no word timing.
  lock.py sheet <page 1..6> [out.png]   -> review/sunset-game/vo-sheet-<page>.png: 12 rows per page, tile = frame + row # + VO + MUST SEE +
                                           the verdict from stories/sunset-game/previs.json (MATCH / MISS + reason); ≤ 1600 px.
  lock.py rows                           -> prints the rows as JSON"""
import json, re, sys, os
from PIL import Image, ImageDraw, ImageFont
LOCK, PREVIS, FR = 'stories/sunset-game/PICTURE_LOCK.md', 'stories/sunset-game/previs.json', 'stories/sunset-game/previs'
PER = 12
def rows():
    R = {}
    for ln in open(LOCK):
        m = re.match(r'^\| (\d+) \| (.*) \| (.*) \| (.*) \| (.*) \| (.*) \|$', ln.rstrip())
        if m: R[m.group(1)] = dict(vo=m.group(2), must=m.group(3), sync=m.group(4), shot=m.group(5), loc=m.group(6))
    return R
def wrap(t, n):
    o, c = [], ''
    for w in t.split():
        if len(c) + len(w) + 1 > n: o.append(c); c = w
        else: c = (c + ' ' + w).strip()
    return o + [c]
def font(sz, bold=False):
    p = '/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if bold else '')
    return ImageFont.truetype(p, sz) if os.path.exists(p) else ImageFont.load_default()
def sheet(page, out):
    R = rows(); V = json.load(open(PREVIS))['rows'] if os.path.exists(PREVIS) else {}
    ks = [k for k in R if (page - 1) * PER < int(k) <= page * PER]
    cols, W, H, TH, G = 6, 254, 452, 250, 6   # 6 x 2 tiles: 1560 x 1424
    S = Image.new('RGB', (cols * (W + G) + G, 2 * (H + TH + G) + G), (14, 14, 18)); d = ImageDraw.Draw(S)
    f, fb, fv = font(12), font(15, True), font(17, True)
    for i, k in enumerate(ks):
        x, y = G + (i % cols) * (W + G), G + (i // cols) * (H + TH + G)
        p = f'{FR}/row-{int(k):02d}.png'
        im = Image.open(p).convert('RGB').resize((W, H)) if os.path.exists(p) else Image.new('RGB', (W, H), (90, 0, 0))
        S.paste(im, (x, y)); r = R[k]; v = V.get(k, {}); verdict = v.get('verdict', '?')
        col = (90, 210, 120) if verdict == 'MATCH' else (240, 90, 80) if verdict == 'MISS' else (200, 200, 200)
        d.rectangle([x, y + H, x + W, y + H + TH], fill=(24, 24, 30))
        d.text((x + 4, y + H + 4), f'#{k}  {r["shot"][:22]}', fill=(255, 255, 255), font=fb)
        d.text((x + W - 4 - d.textlength(verdict, font=fv), y + H + 3), verdict, fill=col, font=fv)
        yy = y + H + 24
        for t in wrap('VO: ' + r['vo'], 38)[:3]: d.text((x + 4, yy), t, fill=(255, 236, 170), font=f); yy += 14
        for t in wrap('SEE: ' + r['must'], 38)[:8]: d.text((x + 4, yy), t, fill=(200, 212, 232), font=f); yy += 14
        note = v.get('reason') if verdict == 'MISS' else v.get('note', '')
        for t in wrap(('MISS: ' if verdict == 'MISS' else '') + (note or ''), 38)[:3]: d.text((x + 4, yy), t, fill=col if verdict == 'MISS' else (170, 170, 180), font=f); yy += 14
    S.save(out); print(out, S.size)
if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'rows': print(json.dumps(rows(), indent=1))
    elif cmd == 'sheet':
        pg = int(sys.argv[2]); os.makedirs('review/sunset-game', exist_ok=True)
        sheet(pg, sys.argv[3] if len(sys.argv) > 3 else f'review/sunset-game/vo-sheet-{pg}.png')
