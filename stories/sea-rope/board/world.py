# board v2: the REAL world (world.json, exported from the engine) as projected boxes. Replaces scene.py's guessed ships.
import json as _j, math as _m
W = _j.load(open(os.path.join(HERE, 'world.json')))
WATER = W['waterY']
LEVEL = dict(fc=4.98, waist=-5.27, aft=12.49, sfore=0.0, swaist=-6.6)   # walkable tops (world.json castle/deck boxes, marks)
COL = {'hull': (0.42, 0.28, 0.17), 'castle': (0.62, 0.47, 0.30), 'props': (0.50, 0.44, 0.38), 'rails': (0.30, 0.20, 0.12),
       'masts': (0.25, 0.17, 0.10), 'yards': (0.25, 0.17, 0.10), 'sails': (0.90, 0.86, 0.76), 'rigging': (0.22, 0.16, 0.10)}
def _shipboxes(ship, kinds=('hull', 'castle', 'props', 'rails', 'masts', 'yards', 'sails', 'rigging'), minsize=0.5):
    Q = []
    for k in kinds:
        for b in W[ship].get(k, []):
            w, h, l = b['size']
            if max(w, h, l) < minsize: continue
            y0, y1 = b.get('y0', b['centre'][1] - h/2), b.get('y1', b['centre'][1] + h/2)
            c = (b['centre'][0], (y0 + y1)/2, b['centre'][2]); s = (l, y1 - y0, w)
            if k == 'sails': s = (min(l, 0.4), y1 - y0, w)          # sails are cloth: draw thin, not as their bounding slab
            fn = tiled if max(l, w) > 14 else None
            col = COL[k] if ship == 'hero' else tuple(min(1, v*1.05 + 0.03) for v in COL[k])
            if fn: Q += fn(c, s, col, 0, (0, 0, 0), None, 8)
            else: Q += [(f[0], f[1], '') for f in box(c, s, col)]
    return Q
_CACHE = {}
def realships(): 
    if 'r' not in _CACHE: _CACHE['r'] = _shipboxes('hero') + _shipboxes('sister')
    return _CACHE['r']
def fleetboxes(lit=False, skip=('hero', 'sister'), tilt_inner=0, sink=0):
    Q = []
    cx, cz = W['spiral']['centre'][0], W['spiral']['centre'][2]
    for s in W['fleet']:
        if s.get('role') in skip: continue
        x, y, z = s['centre']; L, B = s['length'], s['beam']; yaw = s['yaw'] - 90
        inner = _m.hypot(x - cx, z - cz) < 150
        tf = (lambda p, t=tilt_inner: rotx(p, t, (0, 0, 0))) if (inner and tilt_inner) else None
        o = (x, s['deckY'] - (sink if inner else 0), z)
        Q += [(f[0], f[1], '') for f in box((0, -8, 0), (L, 16, B), COL['hull'], yaw, o, tf)]
        Q += [(f[0], f[1], '') for f in box((0, 0.2, 0), (L*0.95, 0.4, B*0.9), COL['castle'], yaw, o, tf)]
        for mx, mh in ((-0.27, 0.8), (0, 1.0), (0.25, 0.8)):
            top = (s['mastTopY'] - s['deckY'])*mh
            Q += [(f[0], f[1], '') for f in box((mx*L, top/2, 0), (1.5, top, 1.5), COL['masts'], yaw, o, tf)]
            Q += [(f[0], f[1], '') for f in box((mx*L, top*0.6, 0), (0.6, top*0.45, B*0.8), COL['sails'], yaw, o, tf)]
        if lit:
            for lx in (-0.35, 0, 0.35):
                Q += [(f[0], f[1], 'glow') for f in box((lx*L, 3, B*0.45), (1.2, 1.6, 1.2), LAMP, yaw, o, tf)]
    return Q
def seaQ(night=False):
    return [(f[0], f[1], 'bg') for f in box((-200, WATER - 0.05, 0), (1600, 0.1, 1600), (0.16, 0.30, 0.36) if not night else (0.05, 0.09, 0.15))]
def whirlQ(r=80, depth=30, rings=7):
    Q = []; cx, cz = W['whirlpool']['centre'][0], W['whirlpool']['centre'][2]
    for i in range(rings):
        rr = r*(1 - i/rings); y = WATER - depth*i/rings
        for a in range(0, 360, 15):
            x, z = cx + rr*_m.cos(_m.radians(a)), cz + rr*_m.sin(_m.radians(a))
            Q += [(f[0], f[1], '') for f in box((x, y, z), (rr*0.27, 0.4, 3.0), (0.08 + 0.03*i, 0.16 + 0.03*i, 0.22 + 0.02*i), a + 90)]
    return Q
def clearance(p):
    """distance from point p to the nearest hero/sister box (negative = inside); returns (dist, id)."""
    best = (1e9, None)
    for ship in ('hero', 'sister'):
        for k in ('hull', 'castle', 'props', 'rails', 'masts', 'yards', 'sails'):
            for b in W[ship].get(k, []):
                w, h, l = b['size']; y0 = b.get('y0', b['centre'][1] - h/2); y1 = b.get('y1', b['centre'][1] + h/2)
                lo = (b['centre'][0] - l/2, y0, b['centre'][2] - w/2); hi = (b['centre'][0] + l/2, y1, b['centre'][2] + w/2)
                d = [max(lo[i] - p[i], 0, p[i] - hi[i]) for i in range(3)]
                out = _m.sqrt(sum(v*v for v in d))
                if out == 0: out = -min(min(p[i] - lo[i], hi[i] - p[i]) for i in range(3))
                if out < best[0]: best = (round(out, 2), f"{ship}:{k}:{b['id']}:{[round(v,1) for v in lo]}..{[round(v,1) for v in hi]}")
    return best
