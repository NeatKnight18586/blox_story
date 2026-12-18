# THE SEA TAKES ONE ROPE — board geometry: characters, ships, fleet, kraken, whirlpool (boxes, studs).
# Scene-local axes (scene "DK", every story shot): origin = HERO MARK side of the hero ship's rail.
#   x east = along the hero ship's keel (bow +x, radially OUTWARD from the spiral centre), y up (deck top y = 0), z north = across the gap
#   to the SISTER'S ship. Hero ship: centre (0, 0, -10), 80 x 20, rail at z = 0. Sister's ship: centre (0, 0, 16), rail at z = 6 (gap 6 studs).
#   Water y = -7. Spiral centre C = (-170, -7, -10) (petal town: r = 170 + 19*phi, ships beam to beam, bows outward).
#   yaw 0 = facing north (+z) = toward the sister; 90 = east; 180 = south; 270 = west.
WATER = -7.0
C0 = (-170.0, -10.0)
CHAR = {
  'hero':   dict(shirt=(0.94, 0.91, 0.82), pants=(0.27, 0.42, 0.28), skin=(0.95, 0.85, 0.70), hat=(0.86, 0.16, 0.14), arms=(0.94, 0.91, 0.82)),
  'minnow': dict(shirt=(0.42, 0.27, 0.16), pants=(0.95, 0.95, 0.95), skin=(0.95, 0.85, 0.70), hair=(0.93, 0.93, 0.96), longhair=True),
  'knot':   dict(shirt=(0.10, 0.44, 0.44), pants=(0.78, 0.70, 0.55), skin=(0.95, 0.85, 0.70), tricorn=(0.08, 0.08, 0.08)),
  'crew':   dict(shirt=(0.62, 0.58, 0.50), pants=(0.30, 0.28, 0.30), skin=(0.86, 0.72, 0.58), hair=(0.25, 0.18, 0.12)),
  'crew2':  dict(shirt=(0.38, 0.45, 0.55), pants=(0.45, 0.38, 0.30), skin=(0.62, 0.46, 0.34), hair=(0.10, 0.08, 0.08)),
  'mom':    dict(shirt=(0.70, 0.55, 0.45), pants=(0.70, 0.55, 0.45), skin=(0.95, 0.85, 0.70), hair=(0.45, 0.30, 0.18), longhair=True),
  'kid':    dict(shirt=(0.55, 0.70, 0.62), pants=(0.35, 0.35, 0.45), skin=(0.86, 0.72, 0.58), hair=(0.20, 0.14, 0.10)),
  'kid2':   dict(shirt=(0.85, 0.70, 0.40), pants=(0.40, 0.30, 0.25), skin=(0.62, 0.46, 0.34), hair=(0.08, 0.06, 0.06)),
}
FACES = []
WOOD, DECK, DARKW, SAIL, ROPE, LAMP = (0.45, 0.30, 0.18), (0.62, 0.46, 0.30), (0.28, 0.19, 0.12), (0.90, 0.86, 0.76), (0.55, 0.42, 0.26), (1.0, 0.82, 0.35)

def r6(who, pos, yaw=0, sc=1.0, pose='stand', face='open'):
    c = CHAR[who]; Q = []; o = pos
    def b(cc, ss, col, tf=None, tag=''):
        for f in box(mul(cc, sc), mul(ss, sc), col, yaw, o, (lambda p: tf(p)) if tf else None): Q.append((f[0], f[1], tag))
    sit = pose in ('sit', 'kneel')
    if sit: b((-0.5, 0.5, 0.9), (1, 1, 2), c['pants']); b((0.5, 0.5, 0.9), (1, 1, 2), c['pants']); lift = -1.0
    else: b((-0.5, 1, 0), (1, 2, 1), c['pants']); b((0.5, 1, 0), (1, 2, 1), c['pants']); lift = 0
    T = lambda p: (p[0], p[1] + lift*sc, p[2])
    lean = 25 if pose == 'lean' else 0
    L = (lambda p: rotx(T(p), lean, (0, 2*sc, 0))) if lean else T
    b((0, 3, 0), (2, 2, 1), c['shirt'], tf=L)
    for side in (-1, 1):
        def tf(p, side=side):
            p = T(p); sp = (side*1.5*sc, (4 + lift)*sc, 0)
            if pose in ('handUp', 'point') and side == 1: p = rotx(p, -165 if pose == 'handUp' else -120, sp)
            if pose == 'cover': p = rotx(p, -150, sp); p = (p[0] - side*0.55*sc, p[1], p[2])
            if pose == 'cheer': p = rotz(p, side*150, sp)
            if pose in ('reach', 'lean') and side == 1: p = rotx(p, -80, sp)
            if pose in ('pull', 'tie', 'hold'): p = rotx(p, -70 if pose != 'hold' else -55, sp); p = (p[0] - side*0.45*sc, p[1], p[2])
            if pose == 'cross': p = rotx(p, -80, sp); p = (p[0] - side*0.8*sc, p[1], p[2] + 0.1*sc)
            if lean: p = rotx(p, lean, (0, 2*sc, 0))
            return p
        b((side*1.5, 3, 0), (1, 2, 1), c.get('arms', c['skin']), tf=tf)
    hy = 4.6 + lift
    H = (lambda p: rotx(p, lean, (0, 2*sc, 0))) if lean else None
    b((0, hy, 0), (1.2, 1.2, 1.2), c['skin'], tf=H)
    if who == 'hero':
        b((0, hy + 0.75, 0), (1.4, 0.55, 1.4), c['hat'], tf=H); b((-0.45, hy + 1.1, 0), (0.35, 0.35, 0.25), c['hat'], tf=H); b((0.45, hy + 1.1, 0), (0.35, 0.35, 0.25), c['hat'], tf=H)
    elif who == 'knot':
        b((0, hy + 0.72, 0), (1.9, 0.35, 1.9), c['tricorn'], tf=H); b((0, hy + 1.0, 0), (1.3, 0.5, 1.3), c['tricorn'], tf=H)
    else:
        b((0, hy + 0.66, -0.05), (1.3, 0.25, 1.3), c['hair'], tf=H)
        if c.get('longhair'): b((0, hy - 0.2, -0.55), (1.3, 1.4, 0.25), c['hair'], tf=H)
    hc = (0, hy, 0)
    if lean: hc = rotx(hc, lean, (0, 2*sc, 0))
    FACES.append((who, add(roty(mul(hc, sc), yaw), o), yaw, sc, face))
    return Q

def tiled(c, s, col, yaw, o, tf, tile=10, tag=''):
    """a big box split into tiles so the painter's sort works (decks, hulls)."""
    nx, nz = max(1, int(s[0]//tile)), max(1, int(s[2]//tile)); Q = []
    for i in range(nx):
        for j in range(nz):
            cc = (c[0] - s[0]/2 + (i + .5)*s[0]/nx, c[1], c[2] - s[2]/2 + (j + .5)*s[2]/nz)
            Q += [(f[0], f[1], tag) for f in box(cc, (s[0]/nx, s[1], s[2]/nz), col, yaw, o, tf)]
    return Q

def ship(cx, cz, yaw=0, hull=WOOD, tilt=0, lit=False, masts=True, rails=True):
    """80 x 20 hull (local x = keel, bow +x), deck top y 0, 3 masts + sails; tilt = roll in degrees (toward local -z)."""
    o = (cx, 0, cz); Q = []
    tf = (lambda p: rotz2(p, tilt)) if tilt else None
    def b(c, s, col, tag=''): Q.extend([(f[0], f[1], tag) for f in box(c, s, col, yaw, o, tf)])
    Q.extend(tiled((0, -4.5, 0), (80, 9, 20), hull, yaw, o, tf, 10))     # hull
    Q.extend(tiled((0, -0.1, 0), (78, 0.2, 18.6), DECK, yaw, o, tf, 6))  # deck
    b((41, -1.5, 0), (4, 3, 10), hull); b((-41, 1.5, 0), (4, 6, 20), hull)   # bow / stern castle
    if rails:
        for zz in (-9.6, 9.6): b((0, 0.6, zz), (78, 1.2, 0.4), DARKW)
    if masts:
        for mx, mh in ((-22, 30), (6, 36), (28, 28)):
            b((mx, mh/2, 0), (0.9, mh, 0.9), DARKW)
            b((mx + 0.6, mh*0.62, 0), (0.3, mh*0.42, 15), SAIL)
    if lit:
        for lx in (-36, -12, 12, 36):
            for zz in (-9.6, 9.6): b((lx, 1.8, zz), (0.7, 0.9, 0.7), LAMP, 'glow')
    return Q

import math as _m
def rotz2(p, a):  # roll about the keel axis (local x) through the waterline
    return rotx(p, a, (0, WATER, 0))

def fleet(skip=(0, 1), lit=False, sink=0.0, tilt_inner=0.0):
    """Petal spiral: ship k at phi_k (radians) with r = 170 + 19 phi, beam to beam (26 studs apart along the arm). k=0 hero ship, k=1 sister's ship."""
    Q = []; out = []
    phi, k = 0.0, 0
    for direction in (1, -1):
        phi, k = 0.0, 0
        while True:
            r = 170 + 19*phi
            if r < 70 or r > 260: break
            if k not in skip and not (direction == -1 and k == 0):
                x, z = C0[0] + r*_m.cos(phi), C0[1] + r*_m.sin(phi)
                inner = r < 120
                Q += ship(x, z, -_m.degrees(phi), WOOD, tilt=(tilt_inner if inner else 0), lit=lit)
                out.append((k*direction, x, z, -_m.degrees(phi)))
            phi += direction*26.0/r; k += 1
    return Q

def rope(a, b, sag=0.5, th=0.28, col=ROPE, n=14, tag=''):
    Q = []
    for i in range(n):
        t0, t1 = i/n, (i + 1)/n; tm = (t0 + t1)/2
        p = lambda t: (a[0] + (b[0] - a[0])*t, a[1] + (b[1] - a[1])*t - sag*4*t*(1 - t), a[2] + (b[2] - a[2])*t)
        P0, P1 = p(t0), p(t1); c = mul(add(P0, P1), 0.5); d = sub(P1, P0); L = _m.sqrt(dot(d, d))
        yaw = _m.degrees(_m.atan2(d[0], d[2])); pitch = _m.degrees(_m.asin(max(-1, min(1, d[1]/max(L, 1e-6)))))
        Q += [(f[0], f[1], tag) for f in box((0, 0, 0), (th, th, L*1.05), col, 0, (0, 0, 0), lambda q, pitch=pitch, yaw=yaw, c=c: add(roty(rotx(q, -pitch, (0, 0, 0)), yaw), c))]
    return Q

def arm(base, top, curl=6, th=2.6, col=(0.36, 0.18, 0.30), n=10):
    """Kraken arm: tapering boxes from base (in the water) to top, bending sideways by curl."""
    Q = []
    for i in range(n):
        t = i/n; t1 = (i + 1)/n
        P = lambda t: (base[0] + (top[0] - base[0])*t + curl*_m.sin(t*_m.pi), base[1] + (top[1] - base[1])*t, base[2] + (top[2] - base[2])*t)
        a, b = P(t), P(t1); c = mul(add(a, b), 0.5); d = sub(b, a); L = _m.sqrt(dot(d, d)); w = th*(1 - 0.75*t)
        yaw = _m.degrees(_m.atan2(d[0], d[2])); pitch = _m.degrees(_m.asin(max(-1, min(1, d[1]/L))))
        Q += [(f[0], f[1], '') for f in box((0, 0, 0), (w, w, L*1.08), col, 0, (0, 0, 0), lambda q, pitch=pitch, yaw=yaw, c=c: add(roty(rotx(q, -pitch, (0, 0, 0)), yaw), c))]
    return Q

def sea_patch(night=False):
    return [(f[0], f[1], 'bg') for f in box((-60, WATER - 0.05, 0), (700, 0.1, 700), (0.16, 0.30, 0.36) if not night else (0.05, 0.09, 0.15))]

def whirl(r=46, depth=10, rings=6, col=(0.08, 0.16, 0.20)):
    Q = []
    for i in range(rings):
        rr = r*(1 - i/rings); y = WATER - depth*i/rings
        for a in range(0, 360, 20):
            x, z = C0[0] + rr*_m.cos(_m.radians(a)), C0[1] + rr*_m.sin(_m.radians(a))
            Q += [(f[0], f[1], '') for f in box((x, y, z), (rr*0.36, 0.3, 2.0), tuple(min(1, c + 0.05*i) for c in col), a + 90)]
    return Q

def stars(n=41, lit=41, seed=4):
    import random; rr = random.Random(seed); Q = []
    for i in range(n):
        a = _m.radians(rr.uniform(-20, 200)); d = 900; y = rr.uniform(40, 260)
        Q += [(f[0], f[1], 'glow') for f in box((d*_m.sin(a), y, d*_m.cos(a)), (4, 4, 4), (1, 0.97, 0.8) if i < lit else (0.5, 0.5, 0.55))]
    return Q

def eye(c, s=40):
    """the kraken eye, facing UP (looking at the town): golden disc + a vertical slit pupil."""
    Q = [(f[0], f[1], '') for f in box(c, (s, s*0.12, s*0.6), (0.80, 0.66, 0.22))]
    Q += [(f[0], f[1], '') for f in box(add(c, (0, s*0.07, 0)), (s*0.12, s*0.03, s*0.5), (0.03, 0.03, 0.03))]
    Q += [(f[0], f[1], '') for f in box(add(c, (0, -s*0.2, 0)), (s*1.6, s*0.3, s*1.1), (0.20, 0.10, 0.18))]
    return Q
