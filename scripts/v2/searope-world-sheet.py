#!/usr/bin/env python3
"""review/sea-rope/world-sheet.png (<= 1600 px): top-down of world.json (hero + sister decks large, fleet inset, marks + ids) and 3 engine frames
(270x480 board cameras) each next to the same camera drawn from the world.json boxes.   python3 searope-world-sheet.py world.json engine-dir out.png"""
import json, math, sys
from PIL import Image, ImageDraw, ImageFont
W = json.load(open(sys.argv[1])); ENG = sys.argv[2]; OUT = sys.argv[3]
FONT = ImageFont.load_default()
COL = {'yards': (95, 70, 40), 'hull': (92, 70, 52), 'masts': (60, 40, 25), 'sails': (225, 215, 190), 'rails': (150, 110, 70), 'castle': (120, 90, 64), 'props': (170, 150, 110), 'dressing': (200, 170, 60)}

def corners(b):
    cx, cy, cz = b['centre']; w, h, l = b['size']; a = math.radians(b['yaw']); d = (math.sin(a), math.cos(a)); s = (math.cos(a), -math.sin(a))
    out = []
    for ix in (-1, 1):
        for iy in (-1, 1):
            for iz in (-1, 1):
                out.append((cx + s[0] * ix * w / 2 + d[0] * iz * l / 2, cy + iy * h / 2, cz + s[1] * ix * w / 2 + d[1] * iz * l / 2))
    return out

def boxes(ship):
    for cat in ('hull', 'sails', 'masts', 'yards', 'rails', 'castle', 'props', 'dressing'):
        for b in ship.get(cat, []):
            yield cat, b

# ---------------------------------------------------------------- top-down (x right = toward the bow, z up = toward the sister)
def topdown(size):
    ox = [p[0] for sh in (W['hero'], W['sister']) for p in sh['deckOutline']]; oz = [p[1] for sh in (W['hero'], W['sister']) for p in sh['deckOutline']]
    for sh in (W['hero'], W['sister']):
        for cat, b in boxes(sh):
            if cat in ('props', 'dressing'): continue
            for c in corners(b): ox.append(c[0]); oz.append(c[2])
    x0, x1, z0, z1 = min(ox) - 4, max(ox) + 4, min(oz) - 4, max(oz) + 4   # framed on BOTH decks + the gap: nothing cut off
    im = Image.new('RGB', size, (28, 44, 62)); d = ImageDraw.Draw(im)
    s = min(size[0] / (x1 - x0), size[1] / (z1 - z0))
    P = lambda x, z: ((x - x0) * s, size[1] - (z - z0) * s)
    for ship, tint in ((W['hero'], (120, 90, 60)), (W['sister'], (95, 100, 120))):
        o = ship.get('deckOutline')
        if o: d.polygon([P(*p) for p in o], fill=tint, outline=(230, 220, 190))
        for cat, b in boxes(ship):
            if cat in ('hull', 'props', 'dressing'): continue
            c = corners(b); pts = [P(p[0], p[2]) for p in c]; xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
            d.rectangle([min(xs), min(ys), max(xs), max(ys)], outline=COL[cat])
            if cat == 'masts':
                nm = b['id'].split(':')[1].replace('mast', 'M'); d.text((max(xs) + 2, min(ys) - 10), f"{nm} top {b['top']:.0f}", fill=(255, 235, 170), font=FONT)
        d.text(P(ship['centre'][0] - ship['length'] / 2 + 2, max(p[1] for p in ship['deckOutline']) + 3), f"{ship['id']}  deck y {ship['deckY']}  mast {ship['mastTopY']}", fill=(255, 255, 255), font=FONT)
    for m in W['marks']:
        if m['stage'] != 'DECK' and m['stage'] != 'GAP': continue
        px, py = P(m['pos'][0], m['pos'][2]); d.ellipse([px - 3, py - 3, px + 3, py + 3], fill=(255, 80, 80)); d.text((px + 4, py - 4), m['id'], fill=(255, 220, 220), font=FONT)
    for mk in W['castMarksUsed']:
        px, py = P(mk['pos'][0], mk['pos'][2]); d.ellipse([px - 4, py - 4, px + 4, py + 4], outline=(80, 255, 120)); d.text((px + 5, py + 2), mk['id'], fill=(150, 255, 170), font=FONT)
    ex = W['extras']
    for nm, k in (('CLEAT H', 'cleatHero'), ('CLEAT S', 'cleatSister')):
        c = ex[k]; px, py = P(c[0], c[2]); d.rectangle([px - 3, py - 3, px + 3, py + 3], fill=(255, 255, 0)); d.text((px + 5, py - 12), nm, fill=(255, 255, 120), font=FONT)
    g = W.get('gap')
    if g:   # the gap dimension line at board x = 0
        a, b = P(0, g['heroRailZ']), P(0, g['sisterRailZ']); d.line([a, b], fill=(120, 255, 255), width=2); d.text((a[0] + 6, (a[1] + b[1]) / 2 - 5), f"gap {g['width']:.1f}", fill=(160, 255, 255), font=FONT)
        for z in (g['heroRailZ'], g['sisterRailZ']): d.line([P(x0, z), P(x1, z)], fill=(70, 150, 150))
    d.line([P(x0, 0), P(x1, 0)], fill=(90, 90, 90)); d.text((4, 4), 'TOP-DOWN (board x right = toward the bow, z up = across the gap)  frame: boxes = hero / sister masts, yards, sails, rails, castle', fill=(230, 230, 230), font=FONT)
    return im

def fleet_inset(size):
    f = W['fleet']; xs = [s['centre'][0] for s in f]; zs = [s['centre'][2] for s in f]; r = W['whirlpool']['radius']; c = W['whirlpool']['centre']
    ext = max(max(abs(x - c[0]) for x in xs), max(abs(z - c[2]) for z in zs)) + 40
    im = Image.new('RGB', size, (20, 34, 50)); d = ImageDraw.Draw(im); s = min(size) / (2 * ext)
    P = lambda x, z: (size[0] / 2 + (x - c[0]) * s, size[1] / 2 - (z - c[2]) * s)
    if r * s < size[0]:
        p = P(c[0], c[2]); d.ellipse([p[0] - r * s, p[1] - r * s, p[0] + r * s, p[1] + r * s], outline=(80, 140, 200))
    for sh in f:
        a = math.radians(sh['yaw']); dd = (math.sin(a), math.cos(a)); ss = (math.cos(a), -math.sin(a)); L = sh['length'] / 2; B = sh['beam'] / 2
        pts = [P(sh['centre'][0] + ss[0] * i * B + dd[0] * j * L, sh['centre'][2] + ss[1] * i * B + dd[1] * j * L) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        d.polygon(pts, fill={'hero': (230, 120, 60), 'sister': (90, 170, 240)}.get(sh['role'], (150, 135, 110)))
    p = P(c[0], c[2]); d.ellipse([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], fill=(255, 255, 0)); d.text((4, 4), f"fleet {len(f)} ships  whirl r={r:.0f}  centre {c[0]:.0f},{c[2]:.0f}", fill=(255, 255, 255), font=FONT)
    return im

# ---------------------------------------------------------------- camera from boxes (pinhole, painter's algorithm)
def look(pos, tgt):
    f = [tgt[i] - pos[i] for i in range(3)]; n = math.sqrt(sum(v * v for v in f)); f = [v / n for v in f]
    r = [f[2], 0, -f[0]]; nr = math.hypot(r[0], r[2]) or 1; r = [r[0] / nr, 0, r[2] / nr]
    u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    return f, r, u

def dist_to_box(p, b):
    cx, cy, cz = b['centre']; w, h, l = b['size']; a = math.radians(b['yaw']); d = (math.sin(a), math.cos(a)); s = (math.cos(a), -math.sin(a))
    v = (p[0] - cx, p[1] - cy, p[2] - cz); lx = v[0] * s[0] + v[2] * s[1]; lz = v[0] * d[0] + v[2] * d[1]
    q = (max(0, abs(lx) - w / 2), max(0, abs(v[1]) - h / 2), max(0, abs(lz) - l / 2)); return math.sqrt(sum(t * t for t in q))

def draw_cam(cam, size=(270, 480)):
    w, h = size; im = Image.new('RGB', size, (40, 60, 85)); d = ImageDraw.Draw(im)
    f, r, u = look(cam['pos'], cam['look']); fy = h / 2 / math.tan(math.radians(cam['vfov']) / 2)
    def proj(p):
        v = [p[i] - cam['pos'][i] for i in range(3)]; z = sum(v[i] * f[i] for i in range(3))
        if z < .2: return None
        x = sum(v[i] * r[i] for i in range(3)); y = sum(v[i] * u[i] for i in range(3))
        return (w / 2 + fx * x / z, h / 2 - fy * y / z, z)
    fx = fy
    # horizon + water plane
    hz = proj((cam['pos'][0] + f[0] * 1e4, cam['pos'][1] + 0, cam['pos'][2] + f[2] * 1e4)) if True else None
    if hz: d.rectangle([0, max(0, hz[1]), w, h], fill=(22, 52, 78))
    faces = []
    def add(cat, b):
        if dist_to_box(cam['pos'], b) < 1.5: return   # the drawing skips boxes closer than 1.5 studs to the camera
        c = corners(b); idx = [(0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5)]
        base = COL[cat]
        for k, q in enumerate(idx):
            pts = [proj(c[i]) for i in q]
            if any(p is None for p in pts): continue
            z = sum(p[2] for p in pts) / 4; shade = (1.0, .6, .85, .7, .9, .75)[k]
            faces.append((z, [(p[0], p[1]) for p in pts], tuple(int(v * shade) for v in base)))
    for ship in (W['hero'], W['sister']):
        # deck slab
        o = ship.get('deckOutline')
        if o:
            ys = ship['deckY']; pts = [proj((p[0], ys, p[1])) for p in o]
            if all(pts): faces.append((sum(p[2] for p in pts) / len(pts) + 5, [(p[0], p[1]) for p in pts], (128, 100, 70)))
        for cat, b in boxes(ship):
            if b['size'][2] < .3 and b['size'][0] < .3: continue
            if cat == 'hull':   # a hull shell box may reach above the deck: draw only what is below the deck line (castles / rails / masts are their own boxes)
                top = min(b['centre'][1] + b['size'][1] / 2, ship['deckY']); bot = b['centre'][1] - b['size'][1] / 2
                if top - bot < .3: continue
                b = {**b, 'centre': [b['centre'][0], (top + bot) / 2, b['centre'][2]], 'size': [b['size'][0], top - bot, b['size'][2]]}
            add(cat, b)
    for sh in W['fleet']:
        if sh['role'] != 'fleet': continue
        add('hull', {'centre': [sh['centre'][0], sh['centre'][1] - 2, sh['centre'][2]], 'size': [sh['beam'], 5, sh['length']], 'yaw': sh['yaw']})
        if sh['mastTopY'] is not None: add('masts', {'centre': [sh['centre'][0], (sh['centre'][1] + sh['mastTopY']) / 2, sh['centre'][2]], 'size': [.8, sh['mastTopY'] - sh['centre'][1], .8], 'yaw': sh['yaw']})
    # cast on the board v1 marks (R6 boxes at the exported heights)
    for mk in W['castMarksUsed']:
        c = W['cast'].get(mk['id']);
        if not c: continue
        y0 = W['sister']['deckY'] if mk['pos'][2] > 3 else 0
        add('dressing', {'centre': [mk['pos'][0], y0 + c['height'] / 2, mk['pos'][2]], 'size': [min(c['width'], 2.2), c['height'], min(c['depth'], 1.4)], 'yaw': mk['yaw']})
    faces.sort(key=lambda q: -q[0])
    for z, pts, col in faces: d.polygon(pts, fill=col, outline=(15, 15, 15))
    return im

tops = topdown((1160, 600))
inset = fleet_inset((420, 420))
FW, FH = 258, 459
sheet = Image.new('RGB', (1600, 600 + 16 + FH + 52), (14, 14, 14)); d = ImageDraw.Draw(sheet)
sheet.paste(tops, (0, 0)); sheet.paste(inset, (1176, 0))
d.text((1180, 430), 'fleet inset (top-down, board x right, z up); hero orange, sister blue', fill=(230, 230, 230), font=FONT)
dk = W.get('dock', {}); d.text((1180, 450), f"dock: {dk.get('params')}", fill=(200, 230, 255), font=FONT)
d.text((1180, 466), f"deck y hero {dk.get('deckYHero')}  sister {dk.get('deckYSister')}  diff {dk.get('deckDifference')}", fill=(200, 230, 255), font=FONT)
d.text((1180, 482), f"hull/castle/mast intersections: {dk.get('intersections')}", fill=(200, 230, 255), font=FONT)
d.text((1180, 498), f"hero masts {len(W['hero']['masts'])} tops {dk.get('mastTops', {}).get('hero')}", fill=(200, 230, 255), font=FONT)
for k, c in enumerate(W['cams3']):
    try: eng = Image.open(f"{ENG}/eng-{c['id']}.png").convert('RGB').resize((FW, FH))
    except Exception as e: eng = Image.new('RGB', (FW, FH), (80, 0, 0))
    dr = draw_cam({'pos': c['pos'], 'look': c['look'], 'vfov': c['vfov']}).resize((FW, FH))
    x = 4 + k * 532; sheet.paste(eng, (x, 616)); sheet.paste(dr, (x + FW + 4, 616))
    d.text((x, 616 + FH + 4), c.get('what', c['id'])[:96], fill=(230, 230, 230), font=FONT)
    d.text((x, 616 + FH + 18), f"pos {c['pos']} look {[round(v, 1) for v in c['look']]} v{c['vfov']}   left ENGINE, right world.json", fill=(190, 190, 190), font=FONT)
sheet.save(OUT); print(OUT, sheet.size)
