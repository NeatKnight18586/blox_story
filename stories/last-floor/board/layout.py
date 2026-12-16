# THE LAST FLOOR — layout board v1 (owner 2026-12-16: STORYBOARD FIRST, docs/STORYBOARD.md).
# Every panel is PROJECTED from an exact camera onto simple box blocking at REAL scale (studs), so the drawing and the numbers in
# layout.json are the same thing. Claude Code copies cast marks + cameras ("layout" camera mode); it never re-solves them.
# Port of stories/you-win-again/board/layout.py (same maths, same layout.json fields). Drawn with Pillow (cairocffi isn't installed in
# the chat workspace); 2x supersampled.
# AXES (every scene): x east, y up, z north; yaw 0 = facing north (+z), 90 = east, 180 = south, 270 = west.
# ANCHORS (scene-local origin -> world):
#   RT / SK  (Roots / Stalk exterior): origin = the stalk spine axis at ground (world y 0). SOUTH (-z) = the dressed village SQUARE's
#            direction (engine/fixtures/lastfloor/dress.js: sqAz = hookAz + 55, hookAz = sunAz + 35). Exactly: world = axis + x*E + y*UP + z*N with
#            N = -out, E = -tan (dress.js `at()` frame: out = dirAz(sqAz), tan = (out.z, 0, -out.x)); so dress.js at(u, v) = board (-u, ., -235 - v).
#            The hook side (R1a) is board azimuth 125.
#   TI-*     (Mist/Rain/White/Gold decks): origin = the stalk axis at that tier's island floor (world y ~ 240 / 456 / 672 / 888); SOUTH (-z) = that
#            tier's SET azimuth A = sunAz + SETS2.tiers[t].az (sets2.js: Mist/Rain sun+215, White/Gold sun-30), so the set is always in front.
#   LF       (Last Floor): origin = the stalk axis at the Last Floor deck top; SOUTH (-z) = the way the giant FACES (the hug is seen front-side);
#            the giant stands north of the stalk, arms round it.
# Usage: python3 layout.py            -> layout.json + layout-p1..4.png
#        python3 layout.py 1 2 3      -> test strip test.png of those shots
import json, math, os, random, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SS = 2                              # supersample
FW, FH = 220, 391                   # frame (9:16) in output px
MAPW = 176
COLS, ROWS = 3, 4
TIER_Y = {'mist': 240, 'rain': 456, 'white': 672, 'gold': 888, 'last': 1104}

# ---------------- math ----------------
def add(a, b): return (a[0]+b[0], a[1]+b[1], a[2]+b[2])
def sub(a, b): return (a[0]-b[0], a[1]-b[1], a[2]-b[2])
def mul(a, s): return (a[0]*s, a[1]*s, a[2]*s)
def dot(a, b): return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
def cross(a, b): return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])
def norm(a): l = math.sqrt(dot(a, a)) or 1; return (a[0]/l, a[1]/l, a[2]/l)
def roty(p, yaw):
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw)); x, y, z = p
    return (x*c + z*s, y, -x*s + z*c)
def rotx(p, a, piv):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); x, y, z = sub(p, piv)
    return add((x, y*c - z*s, y*s + z*c), piv)
def rotz(p, a, piv):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); x, y, z = sub(p, piv)
    return add((x*c - y*s, x*s + y*c, z), piv)

class Cam:
    def __init__(self, pos, look, fov, roll=0):
        self.pos, self.fov = pos, fov
        self.f = norm(sub(look, pos)); up = (0, 1, 0) if abs(self.f[1]) < 0.995 else (0, 0, 1)
        r = norm(cross(self.f, up)); u = cross(r, self.f)
        if roll:
            c, s = math.cos(math.radians(roll)), math.sin(math.radians(roll))
            r, u = add(mul(r, c), mul(u, s)), add(mul(u, c), mul(r, -s))
        self.r, self.u = r, u
        self.tv = math.tan(math.radians(fov) / 2); self.th = self.tv * FW / FH
    def proj(self, p):
        d = sub(p, self.pos); z = dot(d, self.f)
        if z < 0.05: return None
        return (FW/2 + dot(d, self.r)/z/self.th*FW/2, FH/2 - dot(d, self.u)/z/self.tv*FH/2, z)

# ---------------- geometry: polygons (pts, colour, centre-of-solid) ----------------
def poly(pts, col, ctr): return (pts, col, ctr)
def box(c, s, col, yaw=0, origin=(0, 0, 0), tf=None):
    hx, hy, hz = s[0]/2, s[1]/2, s[2]/2
    v = [(c[0]+dx*hx, c[1]+dy*hy, c[2]+dz*hz) for dx in (-1, 1) for dy in (-1, 1) for dz in (-1, 1)]
    if tf: v = [tf(p) for p in v]
    v = [add(roty(p, yaw), origin) for p in v]
    ctr = mul(add(v[0], v[7]), 0.5)
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    shade = [0.86, 0.86, 0.72, 1.0, 0.8, 0.95]
    out = []
    for f, sh in zip(F, shade):                      # big faces are split into tiles so the painter's sort holds next to the stalk
        a, b, c4, d = (v[i] for i in f); cc = tuple(min(1, ch*sh) for ch in col)
        nu = max(1, min(6, int(math.dist(a, b) // 16))); nv = max(1, min(6, int(math.dist(a, d) // 16)))
        L = lambda p, q, t: tuple(p[k] + (q[k]-p[k])*t for k in range(3))
        for i in range(nu):
            for j in range(nv):
                P = lambda u, w: L(L(a, b, u), L(d, c4, u), w)
                out.append(poly([P(i/nu, j/nv), P((i+1)/nu, j/nv), P((i+1)/nu, (j+1)/nv), P(i/nu, (j+1)/nv)], cc, ctr))
    return out

def tube(p0, p1, r0, r1, col, n=10):
    ax = norm(sub(p1, p0)); ref = (0, 1, 0) if abs(ax[1]) < 0.9 else (1, 0, 0)
    e1 = norm(cross(ax, ref)); e2 = cross(ax, e1); ctr = mul(add(p0, p1), 0.5); Q = []
    for i in range(n):
        a0, a1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n
        def ring(p, r, a): return add(p, add(mul(e1, r*math.cos(a)), mul(e2, r*math.sin(a))))
        sh = 0.72 + 0.28*max(0, math.cos(a0 - 0.8))
        Q.append(poly([ring(p0, r0, a0), ring(p0, r0, a1), ring(p1, r1, a1), ring(p1, r1, a0)], tuple(c*sh for c in col), ctr))
    return Q

def annulus(y, r0, r1, thick, top, side, n=36, cx=0, cz=0, a0=0, a1=360):
    Q = []; ctr = (cx, y - thick/2, cz)
    for i in range(n):
        t0, t1 = math.radians(a0 + (a1 - a0)*i/n), math.radians(a0 + (a1 - a0)*(i+1)/n)
        P = lambda r, t, yy: (cx + r*math.sin(t), yy, cz + r*math.cos(t))
        Q.append(poly([P(r0, t0, y), P(r1, t0, y), P(r1, t1, y), P(r0, t1, y)], top, (cx, y - 1, cz)))
        Q.append(poly([P(r1, t0, y), P(r1, t0, y - thick), P(r1, t1, y - thick), P(r1, t1, y)], side, ctr))
        Q.append(poly([P(r0, t0, y - thick), P(r1, t0, y - thick), P(r1, t1, y - thick), P(r0, t1, y - thick)], tuple(c*0.7 for c in side), (cx, y, cz)))
    return Q

# ---------------- the stalk (natural tangle, real scale: L 1200, flare Ø ~330 at the roots, Ø ~210 base, Ø ~70 under the Last Floor) ----------------
def R(y):
    if y < 40: return 165 - (165 - 105) * max(0, y) / 40
    return 105 - (105 - 35) * min(1, (y - 40) / (1104 - 40))
BARK, BARK2, CORE = (0.50, 0.55, 0.36), (0.42, 0.48, 0.30), (0.16, 0.15, 0.10)
_STALK = None
def stalk(y0=-20, y1=1170):
    global _STALK
    if _STALK is None:
        rr = random.Random(7); Q = []; step = 45
        ys = list(range(-20, 1171, step))
        Q += [q for a, b in zip(ys, ys[1:]) for q in tube((0, a, 0), (0, b, 0), R(a) * 0.6, R(b) * 0.6, CORE, 12)]
        for i in range(11):
            th0, tw, rf = rr.random()*360, (rr.random() - 0.5) * 1.6, 0.22 + rr.random()*0.12; rho = 0.92 - rf - rr.random()*0.12
            col = BARK if i % 2 else BARK2
            pts = []
            for y in ys:
                th = math.radians(th0 + tw*360*y/1200 + 18*math.sin(y/140 + i))
                d = rho * R(y); pts.append(((d*math.sin(th), y, d*math.cos(th)), rf * R(y)))
            Q += [q for (a, ra), (b, rb) in zip(pts, pts[1:]) for q in tube(a, b, ra, rb, col, 9)]
        _STALK = Q
    return [q for q in _STALK if y0 - 60 <= q[2][1] <= y1 + 60]

def leaf(y, az, size=1.0, droop=-6):
    t = math.radians(az); rr = R(y); L, W = 70*size, 38*size
    o = (rr*0.9*math.sin(t), y, rr*0.9*math.cos(t)); d = (math.sin(t), 0, math.cos(t)); s = (math.cos(t), 0, -math.sin(t))
    tip = add(add(o, mul(d, L)), (0, droop, 0)); mid = add(o, mul(d, L*0.5))
    col = (0.36, 0.56, 0.26)
    return [poly([o, add(mid, mul(s, W/2)), tip, add(mid, mul(s, -W/2))], col, add(mid, (0, -3, 0)))]

# ---------------- characters (R6 boxes; colours from CAST.md) ----------------
CHAR = {
  'hero':    dict(shirt=(0.93, 0.90, 0.80), pants=(0.20, 0.38, 0.26), skin=(0.95, 0.85, 0.70), hat=(0.86, 0.18, 0.16), hair=(0.82, 0.84, 0.86)),
  'crest':   dict(shirt=(0.58, 0.68, 0.52), pants=(0.25, 0.25, 0.27), skin=(0.95, 0.85, 0.70), hair=(0.93, 0.82, 0.48), tophat=True, scarf=(0.84, 0.62, 0.10)),
  'mom':     dict(shirt=(0.58, 0.78, 0.74), pants=(0.45, 0.32, 0.22), skin=(0.95, 0.85, 0.70), hair=(0.56, 0.48, 0.40)),
  'dad':     dict(shirt=(0.74, 0.66, 0.46), pants=(0.74, 0.66, 0.46), skin=(0.95, 0.85, 0.70), hair=(0.66, 0.36, 0.20), straw=True),
  'goldkid': dict(shirt=(0.90, 0.66, 0.74), pants=(0.90, 0.66, 0.74), skin=(0.80, 0.62, 0.46), hair=(0.40, 0.26, 0.15), scarf=(0.84, 0.62, 0.10)),
  'new13':   dict(shirt=(0.53, 0.58, 0.38), pants=(0.45, 0.42, 0.38), skin=(0.62, 0.44, 0.32), hair=(0.18, 0.12, 0.08)),
  'town':    dict(shirt=(0.70, 0.66, 0.58), pants=(0.50, 0.48, 0.45), skin=(0.86, 0.74, 0.60), hair=(0.34, 0.28, 0.22)),
  'giant':   dict(shirt=(0.48, 0.32, 0.20), pants=(0.30, 0.34, 0.42), skin=(0.66, 0.46, 0.34), hair=(0.62, 0.62, 0.60), beard=True, bark=(0.42, 0.48, 0.30)),
}
FACES = []
def r6(who, pos, yaw=0, sc=1.0, pose='stand', face='open'):
    c = CHAR[who]; Q = []; o = pos
    def b(cc, ss, col, tf=None): Q.extend(box(mul(cc, sc), mul(ss, sc), col, yaw, o, (lambda p: tf(p)) if tf else None))
    crouch = pose == 'crouch'; lift = -1.0 if crouch else 0
    if crouch:
        b((-0.5, 0.5, 0.6), (1, 1, 2), c['pants']); b((0.5, 0.5, 0.6), (1, 1, 2), c['pants'])
    else:
        b((-0.5, 1, 0), (1, 2, 1), c['pants']); b((0.5, 1, 0), (1, 2, 1), c['pants'])
    T = lambda p: (p[0], p[1] + lift*sc, p[2])
    b((0, 3, 0), (2, 2, 1), c['shirt'], tf=T)
    for side in (-1, 1):
        def tf(p, side=side):
            p = T(p); sp = (side*1.5*sc, (4 + lift)*sc, 0)
            if pose in ('handUp', 'point') and side == 1: p = rotx(p, -165, sp)
            if pose == 'wave' and side == 1: p = rotz(rotx(p, -150, sp), 25, sp)
            if pose == 'armsUp': p = rotx(p, -160, sp)
            if pose == 'cross': p = rotx(p, -75, sp); p = (p[0] - side*0.8*sc, p[1] - 0.9*sc, p[2] - 0.2*sc)
            if pose == 'reach' and side == 1: p = rotx(p, -85, sp)
            if pose == 'hug': p = rotx(p, -80, sp); p = (p[0] - side*0.35*sc, p[1], p[2])
            if pose == 'cling': p = rotx(p, -120, sp); p = (p[0] - side*0.2*sc, p[1], p[2])
            if pose == 'climb': p = rotx(p, -150 if side == 1 else -100, sp)
            if pose == 'wring': p = rotx(p, -70, sp); p = (p[0] - side*0.6*sc, p[1], p[2])
            if pose == 'openHand' and side == 1: p = rotx(p, -60, sp)
            return p
        b((side*1.5, 3, 0), (1, 2, 1), c['skin'] if who in ('giant',) else c['shirt'], tf=tf)
        if who == 'giant': b((side*1.5, 3.6, 0), (1.15, 0.9, 1.15), c['bark'], tf=tf)
    hy = 4.6 + lift
    b((0, hy, 0), (1.2, 1.2, 1.2), c['skin'], tf=None)
    if who == 'hero':
        b((0, hy + 0.75, 0), (1.4, 0.55, 1.4), c['hat']); b((-0.45, hy + 1.1, 0), (0.35, 0.35, 0.25), c['hat']); b((0.45, hy + 1.1, 0), (0.35, 0.35, 0.25), c['hat'])
        b((0, hy + 0.1, -0.55), (1.3, 0.7, 0.2), c['hair'])
    elif c.get('tophat'):
        b((0, hy + 0.7, 0), (1.5, 0.12, 1.5), (0.08, 0.08, 0.08)); b((0, hy + 1.2, 0), (1.0, 1.0, 1.0), (0.08, 0.08, 0.08)); b((0, hy - 0.4, -0.55), (1.3, 1.4, 0.25), c['hair'])
    elif c.get('straw'):
        b((0, hy + 0.72, 0), (2.0, 0.12, 2.0), (0.92, 0.84, 0.62)); b((0, hy + 0.95, 0), (1.15, 0.45, 1.15), (0.92, 0.84, 0.62))
    else:
        b((0, hy + 0.66, -0.05), (1.3, 0.25, 1.3), c['hair'])
        if who in ('mom', 'goldkid', 'new13'): b((0, hy - 0.2, -0.55), (1.3, 1.4, 0.25), c['hair'])
    if c.get('scarf'): b((0, 4.05 + lift, 0.05), (2.1, 0.32, 1.12), c['scarf'])
    if c.get('beard'): b((0, hy - 0.75, 0.62), (1.0, 1.2, 0.2), c['hair'])
    FACES.append((who, add(roty(mul((0, hy, 0), sc), yaw), o), yaw, sc, face))
    return Q

def crowd(spots, seed=5, scarf=None):
    rr = random.Random(seed); Q = []; cols = [(0.70, 0.66, 0.60), (0.55, 0.62, 0.70), (0.76, 0.68, 0.55), (0.62, 0.70, 0.60), (0.80, 0.74, 0.66), (0.66, 0.58, 0.70)]
    for (x, y, z, yaw) in spots:
        Q += box((x, y + 1.0, z), (1.8, 2.0, 1.0), rr.choice(cols), yaw)
        Q += box((x, y + 3.0, z), (2.0, 2.0, 1.0), rr.choice(cols), yaw)
        if scarf: Q += box((x, y + 4.05, z), (2.1, 0.3, 1.1), scarf, yaw)
        Q += box((x, y + 4.6, z), (1.2, 1.2, 1.2), rr.choice([(0.95, 0.85, 0.70), (0.80, 0.62, 0.46), (0.62, 0.44, 0.32)]), yaw)
        Q += box((x, y + 5.3, z), (1.3, 0.3, 1.3), rr.choice([(0.3, 0.22, 0.15), (0.12, 0.1, 0.1), (0.7, 0.55, 0.3), (0.5, 0.35, 0.2)]), yaw)
    return Q
def ring_spots(n, r0, r1, a0, a1, y=0, seed=1, face_in=True):
    rr = random.Random(seed); out = []
    for i in range(n):
        a = math.radians(a0 + (a1 - a0) * rr.random()); r = r0 + (r1 - r0) * rr.random()
        x, z = r*math.sin(a), r*math.cos(a); yaw = (math.degrees(a) + 180) % 360 if face_in else rr.random()*360
        out.append((x, y, z, yaw))
    return out

# ---------------- sets ----------------
SCARF = {'roots': (0.48, 0.35, 0.25), 'mist': (0.65, 0.67, 0.68), 'rain': (0.42, 0.52, 0.66), 'white': (0.93, 0.91, 0.87), 'gold': (0.84, 0.62, 0.10)}
def house(x, z, yaw, w=16, h=12, d=12, wall=(0.84, 0.74, 0.58), roof=(0.55, 0.30, 0.22), y=0):
    return box((x, y + h/2, z), (w, h, d), wall, yaw) + box((x, y + h + 2, z), (w + 2, 4, d + 2), roof, yaw) + box((x, y + 3, z), (3, 6, d + 0.2), (0.35, 0.24, 0.16), yaw)
def stall(x, z, yaw, col):
    return box((x, 1.5, z), (8, 3, 5), (0.55, 0.40, 0.26), yaw) + box((x, 6.5, z), (9, 0.6, 6), col, yaw) + box((x - 3.8, 3.5, z), (0.4, 6, 0.4), (0.4, 0.3, 0.2), yaw) + box((x + 3.8, 3.5, z), (0.4, 6, 0.4), (0.4, 0.3, 0.2), yaw)
SQ = (0, 0, -235)                                      # village square centre (dress.js O = out x STALK_R x 1.42)
def at(u, v): return (-u, 0, -235 - v)
def roots(people=True):
    Q = []
    Q += annulus(0.08, 150, 248, 0.1, (0.36, 0.27, 0.18), (0.36, 0.27, 0.18), 44)               # mud (dress.js mud r 1.5 x flare)
    for az0 in (250, 10, 305, 125):                                                              # W1 town copies round the ring (approximate)
        for k in range(7):
            a = math.radians(az0 + (k - 3) * 7); r = 300 + (k % 3) * 34
            Q += house(r*math.sin(a), r*math.cos(a), math.degrees(a) + 180, 18, 12 + (k % 2) * 4, 13)
    for (u, v), col in zip(((-24, 6), (-2, 13), (20, 7)), ((0.86, 0.34, 0.30), (0.92, 0.90, 0.84), (0.40, 0.58, 0.76))): Q += stall(*[at(u, v)[i] for i in (0, 2)], 180, col)
    hx, _, hz = at(-30, -16); Q += box((hx, 2.2, hz), (11, 4.4, 9), (0.81, 0.68, 0.35))          # hay pile
    cx, _, cz = at(12, 22); Q += box((cx, 2, cz), (7, 2.4, 4), (0.55, 0.38, 0.22)) + box((cx, 3.6, cz), (6, 1, 3.4), (0.70, 0.44, 0.52))   # Dad's turnip cart
    wx, _, wz = at(-12, -4); Q += box((wx, 4.4, wz), (17, 6, 0.4), (0.48, 0.35, 0.24))            # photo wall (5 frames, no text), facing out (south)
    for i in range(5): Q += box((wx - 6.2 + i*3.1, 4.4, wz - 0.3), (2.4, 3.0, 0.2), (0.92, 0.88, 0.78))
    Q += box((17, 3.7, -168), (2.2, 7.5, 1.8), (0.66, 0.49, 0.29))                               # stepladder against the bark
    if people:
        rr = random.Random(11); spots = [(SQ[0] + 16*rr.uniform(-1, 1), 0, SQ[2] + 12*rr.uniform(-1, 1), rr.random()*360) for _ in range(22)]
        Q += crowd(spots, 11, SCARF['roots'])
    return Q
SET_AZ_SK = {'mist': 305, 'rain': 305, 'white': 60, 'gold': 60, 'last': 180}   # each tier's set azimuth seen from the Roots frame (sets2.js az vs dress.js sqAz)
RIM = {'mist': 260, 'rain': 240, 'white': 230, 'gold': 210, 'last': 170}
def tier(name, people=True):
    Rr = R(TIER_Y[name]); out = RIM[name]
    top = {'mist': (0.80, 0.82, 0.84), 'rain': (0.70, 0.74, 0.79), 'white': (0.96, 0.96, 0.94), 'gold': (0.97, 0.88, 0.66), 'last': (0.97, 0.97, 0.96)}[name]
    side = {'mist': (0.70, 0.73, 0.76), 'rain': (0.58, 0.62, 0.68), 'white': (0.84, 0.86, 0.88), 'gold': (0.90, 0.80, 0.60), 'last': (0.86, 0.88, 0.90)}[name]
    Q = annulus(0, Rr * 0.92, out, 24, top, side, 40)
    def into(az, w, h, d, wall, roof):                                                           # a building with its back built into the stems at az
        t = math.radians(az); r = Rr + d/2 - 2; return house(r*math.sin(t), r*math.cos(t), az + 180, w, h, d, wall, roof)
    if name == 'mist':
        for az in (154, 180, 206): Q += [(tuple((v[0], v[1] - TIER_Y['mist'], v[2]) for v in q[0]), q[1], (q[2][0], q[2][1] - TIER_Y['mist'], q[2][2])) for q in leaf(TIER_Y['mist'] + 11, az, 0.9, 0)]
        for az in (154, 180, 206): t = math.radians(az); r = Rr + 40; Q += house(r*math.sin(t), r*math.cos(t), az + 180, 11, 8, 9, (0.55, 0.42, 0.30), (0.45, 0.45, 0.47), 11)
        Q += box((0, 16, -Rr - 52), (52, 0.6, 1.6), (0.55, 0.42, 0.28))                         # rope bridge between the leaf tips
    if name == 'rain':
        for az in (160, 180, 200): Q += into(az, 22, 10, 20, (0.66, 0.38, 0.32), (0.36, 0.38, 0.42))
        for k in range(5): Q += box((-30 + k*14, 0.12, -Rr - 40 - (k % 2)*12), (7, 0.05, 5), (0.40, 0.48, 0.58))   # puddles
    if name == 'white':
        for az in (156, 172, 188, 204): Q += into(az, 18, 12, 16, (0.97, 0.97, 0.95), (0.62, 0.66, 0.74))
    if name == 'gold':
        Q += box((0, 30, -78), (93, 60, 50), (0.90, 0.76, 0.48))                                    # the castle = Crest's palace, tinted gold, built into the stem column
        for x in (-46, 46): Q += box((x, 40, -100), (12, 80, 12), (0.88, 0.72, 0.44))
        Q += box((0, 30, -103.6), (12, 4, 1.4), (0.80, 0.66, 0.42))                                # balcony
        for i in range(6): Q += box((-35 + i*14, 48, -103.4), (3, 12, 0.3), (0.84, 0.62, 0.10))   # gold banners on the front
        Q += box((14, 61.5, -78), (14, 3, 10), (0.40, 0.66, 0.86))                                 # Crest's roof TUB
        for a in range(-46, 47, 6): t = math.radians(180 + a); Q += box((out*0.97*math.sin(t), 1.6, out*0.97*math.cos(t)), (14, 0.4, 0.4), (0.82, 0.70, 0.40), 180 + a)   # rope line on the rim
    if people and name != 'last':
        rr = random.Random(3 + len(name)); spots = [(rr.uniform(-60, 60), 0, -Rr - rr.uniform(70, out - Rr - 20), rr.random()*360) for _ in range(16)]
        Q += crowd(spots, 3 + len(name), SCARF.get(name))
    return Q

PROP = {
  'birthday': lambda: [q for k in range(5) for q in box((14 + k*1.2, 9 + (k % 3), -170), (1, 1.2, 1), [(0.9, 0.3, 0.3), (0.3, 0.6, 0.9), (0.95, 0.85, 0.3)][k % 3])],
  'firstleaf': lambda: leaf(7, 172, 0.45, -2),
  'leaves': lambda: [q for y, a in ((240, 150), (456, 210), (672, 160), (888, 200), (300, 190), (560, 170)) for q in leaf(y - 30, a, 1.0)],
  'puddle': lambda: box((-2, 0.12, -196), (8, 0.05, 6), (0.40, 0.48, 0.58)),
  'notches': lambda: [q for k in range(6) for q in box((0, 20 + k*120 + (240 if k == 5 else 0), -R(20 + k*120) * 0.98), (6, 0.8, 1), (0.25, 0.2, 0.14))],
  'hand': lambda: r6('giant', (60, 1004 - 888 - 110, 40), 200, 40, 'openHand', 'calm'),
  'tub': lambda: box((40, 52, -96), (14, 4, 10), (0.40, 0.66, 0.86), 30),
  'bighand': lambda: box((24, -150, -70), (34, 12, 40), (0.66, 0.46, 0.34), 20) + [q for k in range(4) for q in box((10 + k*9, -150, -94), (6, 8, 14), (0.66, 0.46, 0.34), 20)],
  'empty': lambda: [],
}

# ---------------- blocking marks (scene-local studs) ----------------
HERO_RT = (0, 0, -200)           # the hero's square mark: between the photo wall and the stalls, facing north (toward the stalk)
PANELS = []
def shot(n, vo, scene, cast, cam, size, move='push in', note='', props=(), cuts='', grade='', rows=''):
    PANELS.append(dict(n=n, vo=vo, scene=scene, cast=cast, cam=cam, size=size, move=move, note=note, props=list(props), cuts=cuts, grade=grade, rows=rows))

def aim(t, span, az, elev, fov, roll=0, lookdy=0.0):
    d = span / (2 * math.tan(math.radians(fov) / 2)); a, e = math.radians(az), math.radians(elev)
    pos = (t[0] + d*math.sin(a)*math.cos(e), t[1] + d*math.sin(e), t[2] + d*math.cos(a)*math.cos(e))
    return dict(pos=tuple(round(v, 2) for v in pos), look=(round(t[0], 2), round(t[1] + lookdy, 2), round(t[2], 2)), fov=fov, roll=roll)
def C(pos, look, fov, roll=0): return dict(pos=tuple(pos), look=tuple(look), fov=fov, roll=roll)
def P(pos, yaw, pitch, fov, roll=0, dist=100.0):   # camera by heading: yaw = compass heading of the lens (0 north, 90 east), pitch = degrees up (+) / down (-)
    a, e = math.radians(yaw), math.radians(pitch)
    look = (pos[0] + dist*math.sin(a)*math.cos(e), pos[1] + dist*math.sin(e), pos[2] + dist*math.cos(a)*math.cos(e))
    return dict(pos=tuple(round(v, 2) for v in pos), look=tuple(round(v, 2) for v in look), fov=fov, roll=roll)
def polar(r, az, y=0): t = math.radians(az); return (round(r*math.sin(t), 2), y, round(r*math.cos(t), 2))

exec(open(os.path.join(HERE, 'shots.py')).read())

# ---------------- render (Pillow) ----------------
def scene_geo(p):
    sc = p['scene']; Q = []
    if sc in ('RT', 'SK'):
        Q += stalk(-20, 1170) + roots('empty' not in p['props'])
        for name, ty in TIER_Y.items():
            rot = SET_AZ_SK[name] - 180
            Q += [(tuple(add(roty(v, rot), (0, ty, 0)) for v in pts), col, add(roty(c, rot), (0, ty, 0))) for pts, col, c in tier(name, sc == 'SK')]
    elif sc.startswith('TI-'):
        name = sc[3:]; base = TIER_Y[name]
        Q += [(tuple((q[0], q[1] - base, q[2]) for q in pts), col, (c[0], c[1] - base, c[2])) for pts, col, c in stalk(base - 400, base + 400)]
        Q += tier(name)
        for other in ('mist', 'rain', 'white', 'gold', 'last'):
            if other != name and abs(TIER_Y[other] - base) < 450:
                dy = TIER_Y[other] - base; Q += [(tuple((v[0], v[1] + dy, v[2]) for v in pts), col, (c[0], c[1] + dy, c[2])) for pts, col, c in tier(other, False)]
    elif sc == 'LF':
        base = TIER_Y['last']
        Q += [(tuple((q[0], q[1] - base, q[2]) for q in pts), col, (c[0], c[1] - base, c[2])) for pts, col, c in stalk(base - 500, 1170)]
        Q += tier('last')
        dy = TIER_Y['gold'] - base; Q += [(tuple((v[0], v[1] + dy, v[2]) for v in pts), col, (c[0], c[1] + dy, c[2])) for pts, col, c in tier('gold', True)]
    if sc == 'SK': Q += PROP['leaves']()
    return Q

def render_frame(img, dr, p, ox, oy):
    global FACES
    FACES = []
    Q = scene_geo(p)
    for e in p['props']: Q += PROP[e]()
    for (who, pos, yaw, sc, pose, face) in p['cast']: Q += r6(who, pos, yaw, sc, pose, face)
    cam = Cam(tuple(p['cam']['pos']), tuple(p['cam']['look']), p['cam']['fov'], p['cam'].get('roll', 0))
    W, H = FW*SS, FH*SS
    fr = Image.new('RGB', (W, H)); d = ImageDraw.Draw(fr)
    warm = p['scene'] in ('TI-gold', 'LF')
    top, bot = ((0.52, 0.72, 0.94), (0.96, 0.86, 0.68)) if warm else ((0.56, 0.74, 0.94), (0.86, 0.90, 0.92))
    if p['scene'] == 'TI-mist': top, bot = (0.66, 0.72, 0.78), (0.82, 0.84, 0.86)
    if p['scene'] == 'TI-rain': top, bot = (0.56, 0.60, 0.66), (0.72, 0.75, 0.78)
    for yy in range(H):
        t = yy / H; d.line([(0, yy), (W, yy)], fill=tuple(int(255*(top[k]*(1 - t) + bot[k]*t)) for k in range(3)))
    # ground below the horizon (world ground at y = -base for decks)
    base = TIER_Y.get(p['scene'][3:], 0) if p['scene'].startswith('TI-') else (TIER_Y['last'] if p['scene'] == 'LF' else 0)
    fwd = norm((cam.f[0], 0, cam.f[2]) if abs(cam.f[1]) < 0.999 else (0, 0, 1)); hp = cam.proj(add(add(cam.pos, mul(fwd, 60000)), (0, -cam.pos[1] - base, 0)))
    gcol = (0.46, 0.58, 0.36)
    if hp is not None:
        hy = hp[1]*SS
        if hy < H: d.rectangle([0, max(0, hy), W, H], fill=tuple(int(255*c) for c in gcol))
    elif cam.f[1] < -0.5: d.rectangle([0, 0, W, H], fill=tuple(int(255*c) for c in gcol))
    faces = []
    for pts, col, ctr in Q:
        n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))
        if dot(n, n) < 1e-12 and len(pts) > 3: n = cross(sub(pts[2], pts[0]), sub(pts[3], pts[0]))
        cen = mul(add(add(pts[0], pts[1]), add(pts[2], pts[-1])), 0.25)
        if dot(n, sub(cen, ctr)) < 0: n = mul(n, -1)
        if dot(n, sub(cam.pos, cen)) <= 0: continue
        pr = [cam.proj(v) for v in pts]
        if any(q is None for q in pr): continue
        if all(q[0] < -40 or q[0] > FW + 40 for q in pr) or all(q[1] < -40 or q[1] > FH + 40 for q in pr): continue
        faces.append((sum(q[2] for q in pr)/len(pr), pr, col))
    faces.sort(key=lambda t: -t[0])
    haze = (0.86, 0.90, 0.95)
    for z, pr, col in faces:
        k = min(0.55, max(0, (z - 250) / 2400)); col = tuple(c*(1 - k) + h*k for c, h in zip(col, haze))
        d.polygon([(q[0]*SS, q[1]*SS) for q in pr], fill=tuple(int(255*min(1, c)) for c in col), outline=(0, 0, 0) if z < 60 else None)
    for (who, hc, yaw, sc, kind) in FACES:
        fwdv = (math.sin(math.radians(yaw)), 0, math.cos(math.radians(yaw)))
        if dot(fwdv, norm(sub(cam.pos, hc))) < 0.15: continue
        rt = (math.cos(math.radians(yaw)), 0, -math.sin(math.radians(yaw))); fc = add(hc, mul(fwdv, 0.62*sc))
        P = lambda dx, dy: cam.proj(add(add(fc, mul(rt, dx*sc)), (0, dy*sc, 0)))
        le, re = P(-0.24, 0.1), P(0.24, 0.1)
        if not le or not re: continue
        es = max(0.8, abs(re[0] - le[0]) * 0.22) * SS
        for e in (le, re):
            ex, ey = e[0]*SS, e[1]*SS
            if kind == 'closed': d.line([(ex - es, ey), (ex + es, ey)], fill=(20, 20, 20), width=max(1, int(es*0.5)))
            elif kind in ('scared', 'wide', 'yell'): d.ellipse([ex - es*1.25, ey - es*1.25, ex + es*1.25, ey + es*1.25], fill=(255, 255, 255)); d.ellipse([ex - es*0.55, ey - es*0.55, ex + es*0.55, ey + es*0.55], fill=(12, 12, 12))
            else: d.ellipse([ex - es*0.6, ey - es*0.6, ex + es*0.6, ey + es*0.6], fill=(20, 20, 20))
        m = P(0, -0.22)
        if m:
            mx, my = m[0]*SS, m[1]*SS; w = es*1.6
            if kind in ('smile', 'grin', 'smug', 'happy'): d.arc([mx - w, my - w*1.4, mx + w, my + w*0.6], 25, 155, fill=(20, 20, 20), width=max(1, int(es*0.45)))
            elif kind == 'sad': d.arc([mx - w*0.8, my + w*0.1, mx + w*0.8, my + w*1.7], 205, 335, fill=(20, 20, 20), width=max(1, int(es*0.45)))
            elif kind in ('yell', 'scared'): d.ellipse([mx - es*0.7, my - es*0.7, mx + es*0.7, my + es*0.7], fill=(20, 20, 20))
            else: d.line([(mx - w*0.6, my), (mx + w*0.6, my)], fill=(20, 20, 20), width=max(1, int(es*0.45)))
    for k in (1, 2):
        d.line([(W*k/3, 0), (W*k/3, H)], fill=(255, 255, 255), width=1); d.line([(0, H*k/3), (W, H*k/3)], fill=(255, 255, 255), width=1)
    mv = p['move']; Y = (255, 240, 50)
    if 'in' in mv:
        for (x0, y0, x1, y1) in ((6, 6, 22, 22), (FW - 6, 6, FW - 22, 22), (6, FH - 6, 22, FH - 22), (FW - 6, FH - 6, FW - 22, FH - 22)): d.line([(x0*SS, y0*SS), (x1*SS, y1*SS)], fill=Y, width=5)
    elif 'out' in mv:
        for (x0, y0, x1, y1) in ((22, 22, 6, 6), (FW - 22, 22, FW - 6, 6), (22, FH - 22, 6, FH - 6), (FW - 22, FH - 22, FW - 6, FH - 6)): d.line([(x0*SS, y0*SS), (x1*SS, y1*SS)], fill=Y, width=5)
    elif 'tilt' in mv or 'rise' in mv: d.line([(FW*SS - 14*SS, FH*SS - 30*SS), (FW*SS - 14*SS, 30*SS)], fill=Y, width=5)
    fr = fr.resize((FW, FH), Image.LANCZOS); img.paste(fr, (ox, oy))
    ImageDraw.Draw(img).rectangle([ox, oy, ox + FW, oy + FH], outline=(0, 0, 0), width=2)
    return Q, cam

LINES = {'RT': ((-120, -215), (120, -215)), 'SK': None, 'LF': ((-200, 0), (200, 0)), 'TI-gold': ((-120, -150), (120, -150))}
def render_map(img, p, Q, cam, ox, oy):
    S = MAPW; m = Image.new('RGB', (S, S), (247, 247, 242)); d = ImageDraw.Draw(m)
    pts = [p['cam']['pos'], p['cam']['look']] + [c[1] for c in p['cast']]
    cxm = sum(q[0] for q in pts)/len(pts); czm = sum(q[2] for q in pts)/len(pts)
    span = max(40, max(max(abs(q[0] - cxm), abs(q[2] - czm)) for q in pts) * 2.4)
    M = lambda x, z: (S/2 + (x - cxm)/span*S, S/2 - (z - czm)/span*S)
    for pts4, col, ctr in Q[::3]:
        if abs(pts4[0][1] - pts4[2][1]) < 1e-6 and abs(pts4[0][1] - pts4[1][1]) < 1e-6:
            d.polygon([M(v[0], v[2]) for v in pts4], fill=tuple(int(255*(0.75 + 0.25*c)) for c in col))
    ln = LINES.get(p['scene'])
    if ln:
        a, b = M(*ln[0]), M(*ln[1]); n = 14
        for i in range(n):
            if i % 2 == 0: d.line([(a[0] + (b[0]-a[0])*i/n, a[1] + (b[1]-a[1])*i/n), (a[0] + (b[0]-a[0])*(i+1)/n, a[1] + (b[1]-a[1])*(i+1)/n)], fill=(215, 25, 25), width=2)
    COL = {'hero': (220, 46, 40), 'crest': (90, 140, 90), 'mom': (80, 170, 160), 'dad': (170, 150, 100), 'goldkid': (220, 150, 170), 'new13': (120, 140, 80), 'giant': (110, 70, 40)}
    for (who, pos, yaw, sc, pose, face) in p['cast']:
        x, y = M(pos[0], pos[2]); r = 4 + min(6, sc); c = COL.get(who, (100, 100, 100))
        d.ellipse([x - r, y - r, x + r, y + r], fill=c); d.line([(x, y), (x + math.sin(math.radians(yaw))*r*2.4, y - math.cos(math.radians(yaw))*r*2.4)], fill=c, width=2)
    c0 = M(p['cam']['pos'][0], p['cam']['pos'][2]); f = cam.f; dd = norm((f[0], 0, f[2])) if abs(f[1]) < 0.999 else (0, 0, 1)
    ang = math.atan2(-dd[2], dd[0]); hf = math.atan(cam.th)
    d.polygon([c0, (c0[0] + math.cos(ang - hf)*S, c0[1] + math.sin(ang - hf)*S), (c0[0] + math.cos(ang + hf)*S, c0[1] + math.sin(ang + hf)*S)], fill=(255, 214, 80))
    d.ellipse([c0[0] - 4, c0[1] - 4, c0[0] + 4, c0[1] + 4], fill=(20, 20, 20))
    d.text((4, S - 13), f"cam y {p['cam']['pos'][1]:.0f}  {span:.0f} studs", fill=(60, 60, 60), font=FONT_S)
    img.paste(m, (ox, oy)); ImageDraw.Draw(img).rectangle([ox, oy, ox + S, oy + S], outline=(80, 80, 80))

def wrap(t, n):
    out, cur = [], ''
    for w in t.split():
        if len(cur) + len(w) + 1 > n: out.append(cur); cur = w
        else: cur = (cur + ' ' + w).strip()
    return out + ([cur] if cur else [])
FONT_B = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 13)
FONT_T = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
FONT_S = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10)

def caption(img, p, ox, oy):
    d = ImageDraw.Draw(img)
    d.text((ox, oy), f"{p['n']}  {p['size']} · {p['cam']['fov']}° · {p['move']}" + (f" · roll {p['cam']['roll']}°" if p['cam'].get('roll') else ''), fill=(0, 0, 0), font=FONT_B)
    lines = wrap('"' + p['vo'] + '"', 34) + wrap(p['note'], 34) + (wrap('CUT: ' + p['cuts'], 34) if p['cuts'] else [])
    for k, l in enumerate(lines[:15]): d.text((ox, oy + 16 + k*11.5), l, fill=(0, 0, 0), font=FONT_S)

def test(ns, out='test.png'):
    sel = [p for p in PANELS if p['n'] in ns]; CW = FW + MAPW + 24
    img = Image.new('RGB', (CW * len(sel) + 12, FH + 40 + 180), (255, 255, 255))
    for i, p in enumerate(sel):
        Q, cam = render_frame(img, ImageDraw.Draw(img), p, 6 + i*CW, 30); render_map(img, p, Q, cam, 6 + i*CW + FW + 8, 30)
        caption(img, p, 6 + i*CW + FW + 8, 30 + MAPW + 6); ImageDraw.Draw(img).text((6 + i*CW, 8), str(p['n']), fill=(0, 0, 0), font=FONT_T)
    img.save(os.path.join(HERE, out))

def main():
    per = COLS * ROWS; CW = FW + MAPW + 24; CH = FH + 20
    for page in range(0, len(PANELS), per):
        img = Image.new('RGB', (COLS*CW + 16, ROWS*CH + 44), (255, 255, 255)); d = ImageDraw.Draw(img)
        d.text((14, 12), f"THE LAST FLOOR — storyboard v1 (projected layout) · page {page//per + 1}/{math.ceil(len(PANELS)/per)} · map: dot = actor + facing, black = camera, red dashes = 180° line", fill=(0, 0, 0), font=FONT_T)
        for i, p in enumerate(PANELS[page:page + per]):
            ox, oy = 12 + (i % COLS)*CW, 40 + (i // COLS)*CH
            Q, cam = render_frame(img, d, p, ox, oy); render_map(img, p, Q, cam, ox + FW + 8, oy); caption(img, p, ox + FW + 8, oy + MAPW + 6)
        img.save(os.path.join(HERE, f'layout-p{page//per + 1}.png'))
    out = {'title': 'THE LAST FLOOR', 'version': 'board v1 (2026-12-16)', 'units': 'studs, scene-local (x east, y up, z north; yaw 0 = facing north)',
           'anchors': {'RT': 'stalk spine axis at ground (world y 0); south (-z) = the approved R1a hook side (market + W1 village)', 'SK': 'same as RT (stalk exterior, any height)',
                       'TI-mist': 'stalk axis at the Mist deck top (world y 240)', 'TI-rain': 'stalk axis at the Rain deck top (world y 456)', 'TI-white': 'stalk axis at the White deck top (world y 672)',
                       'TI-gold': 'stalk axis at the Gold deck top (world y 888)', 'LF': 'stalk axis at the Last Floor deck top (world y 1104)'},
           'scale': {'hero': 5, 'giant': 'r6 x40 (~220 studs, dressed page scale)', 'stalkR': 'R(y): 165 at y 0 (flare) -> 105 at y 40 -> 35 at y 1104'},
           'shots': []}
    for p in PANELS:
        out['shots'].append(dict(shot=p['n'], rows=p['rows'], vo=p['vo'], size=p['size'], scene=p['scene'],
            cast=[dict(who=c[0], pos=[round(v, 2) for v in c[1]], yaw=c[2], scale=c[3], pose=c[4], face=c[5]) for c in p['cast']],
            props=p['props'], camera=dict(pos=list(p['cam']['pos']), look=list(p['cam']['look']), vfov=p['cam']['fov'], roll=p['cam'].get('roll', 0)),
            move=p['move'], cuts=p['cuts'], grade=p['grade'], note=p['note']))
    json.dump(out, open(os.path.join(HERE, 'layout.json'), 'w'), indent=1)

if __name__ == '__main__':
    if len(sys.argv) > 1: test([int(a) for a in sys.argv[1:]])
    else: main()
