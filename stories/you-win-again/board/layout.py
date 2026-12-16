# YOU WIN AGAIN — layout board v2 (owner 2026-12-16: a real storyboard, no manga effects).
# Every panel is PROJECTED from an exact camera (scene-local studs) onto simple R6 box blocking, so the
# drawing and the numbers in layout.json are the same thing. Claude Code copies cast marks + cameras.
# Scene-local axes: x east, y up, z north. yaw 0 = facing +z (north), 90 = east, 180 = south, 270 = west.
# Usage: python3 stories/you-win-again/board/layout.py   -> layout.json + layout-p1..4.png
import json, math, os, random
import cairocffi as cairo

HERE = os.path.dirname(os.path.abspath(__file__))
FW, FH = 220, 391          # frame (9:16)
MAPW = 176                 # overhead map + notes column
CAPH = 70
COLS, ROWS = 3, 4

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
def rotx(p, a, piv):  # pitch about local x through pivot
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); x, y, z = sub(p, piv)
    return add((x, y*c - z*s, y*s + z*c), piv)
def rotz(p, a, piv):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); x, y, z = sub(p, piv)
    return add((x*c - y*s, x*s + y*c, z), piv)

class Cam:
    def __init__(self, pos, look, fov, roll=0):
        self.pos, self.fov = pos, fov
        self.f = norm(sub(look, pos)); r = norm(cross(self.f, (0, 1, 0))); u = cross(r, self.f)
        if roll:
            c, s = math.cos(math.radians(roll)), math.sin(math.radians(roll))
            r, u = add(mul(r, c), mul(u, s)), add(mul(u, c), mul(r, -s))
        self.r, self.u = r, u
        self.tv = math.tan(math.radians(fov) / 2); self.th = self.tv * FW / FH
    def proj(self, p):
        d = sub(p, self.pos); z = dot(d, self.f)
        if z < 0.05: return None
        return (FW/2 + dot(d, self.r)/z/self.th*FW/2, FH/2 - dot(d, self.u)/z/self.tv*FH/2, z)

# ---------------- geometry: list of quads (pts, colour, tag) ----------------
def box(c, s, col, yaw=0, origin=(0, 0, 0), tf=None, tag=''):
    hx, hy, hz = s[0]/2, s[1]/2, s[2]/2
    v = [(c[0]+dx*hx, c[1]+dy*hy, c[2]+dz*hz) for dx in (-1, 1) for dy in (-1, 1) for dz in (-1, 1)]
    if tf: v = [tf(p) for p in v]
    v = [add(roty(p, yaw), origin) for p in v]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    shade = [0.86, 0.86, 0.72, 1.0, 0.8, 0.95]
    return [([v[i] for i in f], tuple(min(1, ch*sh) for ch in col), tag) for f, sh in zip(F, shade)]

CHAR = {
  'hero': dict(shirt=(0.93, 0.90, 0.80), pants=(0.20, 0.38, 0.26), skin=(0.95, 0.85, 0.70), hat=(0.86, 0.18, 0.16)),
  'mae': dict(shirt=(0.50, 0.74, 0.94), pants=(0.50, 0.74, 0.94), skin=(0.95, 0.85, 0.70), hair=(0.42, 0.26, 0.15)),
  'mom': dict(shirt=(0.92, 0.88, 0.76), pants=(0.92, 0.88, 0.76), skin=(0.95, 0.85, 0.70), hair=(0.96, 0.96, 0.96)),
  'zeus': dict(shirt=(0.98, 0.98, 0.98), pants=(0.98, 0.98, 0.98), skin=(0.95, 0.85, 0.70), hair=(1, 1, 1), beard=True),
  'medusa': dict(shirt=(0.93, 0.93, 0.89), pants=(0.93, 0.93, 0.89), skin=(0.56, 0.69, 0.50), hair=(0.18, 0.52, 0.20), snakes=True),
  'teacher': dict(shirt=(0.66, 0.62, 0.55), pants=(0.66, 0.62, 0.55), skin=(0.86, 0.72, 0.58), hair=(0.30, 0.22, 0.15)),
  'town': dict(shirt=(0.70, 0.68, 0.62), pants=(0.52, 0.50, 0.47), skin=(0.86, 0.74, 0.60), hair=(0.34, 0.28, 0.22)),
  'mino': dict(shirt=(0.46, 0.31, 0.21), pants=(0.40, 0.27, 0.18), skin=(0.46, 0.31, 0.21), hair=(0.46, 0.31, 0.21), horns=True),
  'statue': dict(shirt=(0.92, 0.92, 0.90), pants=(0.92, 0.92, 0.90), skin=(0.92, 0.92, 0.90), hair=(0.92, 0.92, 0.90)),
}
FACES = []   # (who, head centre, yaw, scale, face kind) for eye drawing after projection

def r6(who, pos, yaw=0, sc=1.0, pose='stand', face='open', hat=None):
    c = CHAR[who]; Q = []; o = pos
    def b(cc, ss, col, tf=None): Q.extend(box(mul(cc, sc), mul(ss, sc), col, yaw, o, (lambda p: tf(p)) if tf else None))
    sit = pose == 'sit'
    if sit:
        b((-0.5, 0.5, 0.9), (1, 1, 2), c['pants']); b((0.5, 0.5, 0.9), (1, 1, 2), c['pants'])
        lift = -1.0
    else:
        b((-0.5, 1, 0), (1, 2, 1), c['pants']); b((0.5, 1, 0), (1, 2, 1), c['pants']); lift = 0
    T = lambda p: (p[0], p[1] + lift*sc, p[2])
    b((0, 3, 0), (2, 2, 1), c['shirt'], tf=lambda p: T(p))
    piv = (0, 4*sc, 0)
    for side in (-1, 1):
        def tf(p, side=side):
            p = T(p); sp = (side*1.5*sc, (4 + lift)*sc, 0)
            if pose == 'handUp' and side == 1: p = rotx(p, -170, sp)
            if pose == 'cover': p = rotx(p, -150, sp); p = (p[0] - side*0.55*sc, p[1], p[2])
            if pose == 'armsOut': p = rotz(p, side*70, sp)
            if pose == 'cross': p = rotx(p, -80, sp); p = (p[0] - side*0.8*sc, p[1], p[2] + 0.1*sc)
            if pose == 'reach' and side == 1: p = rotx(p, -80, sp)
            if pose == 'hug': p = rotx(p, -85, sp); p = (p[0] - side*0.4*sc, p[1], p[2])
            return p
        b((side*1.5, 3, 0), (1, 2, 1), c['skin'] if who != 'hero' else c['shirt'], tf=tf)
    hy = 4.6 + lift
    b((0, hy, 0), (1.2, 1.2, 1.2), c['skin'])
    if who == 'hero':
        b((0, hy + 0.75, 0), (1.4, 0.55, 1.4), c['hat']); b((-0.45, hy + 1.1, 0), (0.35, 0.35, 0.25), c['hat']); b((0.45, hy + 1.1, 0), (0.35, 0.35, 0.25), c['hat'])
    elif c.get('snakes'):
        rr = random.Random(3)
        for i in range(12):
            a = i * 30; px, pz = math.sin(math.radians(a))*0.75, math.cos(math.radians(a))*0.75
            if pz > 0.4 and abs(px) < 0.5: continue
            b((px, hy + 0.5 + rr.random()*0.6, pz*0.9), (0.3, 0.9, 0.3), c['hair'])
    elif c.get('horns'):
        b((-0.8, hy + 0.6, 0), (0.6, 0.3, 0.3), (0.95, 0.92, 0.85)); b((0.8, hy + 0.6, 0), (0.6, 0.3, 0.3), (0.95, 0.92, 0.85))
    else:
        b((0, hy + 0.66, -0.05), (1.3, 0.25, 1.3), c['hair'])
        if who in ('mae', 'mom'): b((0, hy - 0.2, -0.55), (1.3, 1.4, 0.25), c['hair'])
    if c.get('beard'): b((0, hy - 0.55, 0.62), (1.0, 0.8, 0.15), c['hair'])
    FACES.append((who, add(roty(mul((0, hy, 0), sc), yaw), o), yaw, sc, face))
    return Q

def crowd_rows(rows, x0, x1, seed=5, skip=()):
    rr = random.Random(seed); Q = []; cols = [(0.70, 0.66, 0.60), (0.55, 0.62, 0.70), (0.76, 0.68, 0.55), (0.62, 0.70, 0.60), (0.80, 0.78, 0.72)]
    for (z, y) in rows:
        x = x0
        while x < x1:
            if rr.random() > 0.1 and not any(abs(x - sx) < 1.6 and abs(z - sz) < 1 for sx, sz in skip):
                col = rr.choice(cols)
                Q += box((x, y + 1.0, z), (1.8, 2.0, 1.0), col)
                Q += box((x, y + 2.6, z), (1.2, 1.2, 1.2), (0.88, 0.76, 0.62))
                Q += box((x, y + 3.3, z - 0.05), (1.3, 0.3, 1.3), rr.choice([(0.3, 0.22, 0.15), (0.12, 0.1, 0.1), (0.7, 0.55, 0.3), (0.5, 0.35, 0.2)]))
            x += 2.3 + rr.random()*0.3
    return Q

# ---------------- sets ----------------
STONE, STONE2, DARK, WOOD = (0.90, 0.84, 0.72), (0.84, 0.77, 0.64), (0.30, 0.22, 0.16), (0.52, 0.36, 0.22)
TIERS = [(-15.2 - 2.4*i, -3 + 1.2*i) for i in range(14)]   # (z, seat y) per row, south of the stage
def theatre(people=True, skip=()):
    Q = []
    Q += box((0, -1.5, 6), (34, 3, 16), STONE)                              # stage top y=0, z -2..14
    Q += box((0, 6, 15), (36, 12, 2), STONE2)                               # skene wall
    for dx in (-8, 0, 8): Q += box((dx, 3, 13.95), (3.2, 6, 0.2), DARK)     # doors
    for dx in range(-16, 17, 4): Q += box((dx, 6, 13.6), (0.9, 12, 0.9), (0.96, 0.93, 0.86))
    Q += box((0, -3.5, -8.5), (40, 1, 13), (0.80, 0.72, 0.58))              # orchestra floor
    for i, (z, y) in enumerate(TIERS):
        Q += box((0, (y - 4) / 2 + 0.0, z), (64, y + 4, 2.4), STONE if i % 2 else STONE2)
    for k, x in enumerate((-14, -11.5, -9, 9, 11.5, 14)):                    # statues on plinths at the back of the stage
        Q += box((x, 0.5, 11.5), (1.6, 1, 1.6), (0.82, 0.80, 0.76))
        Q += r6('statue', (x, 1.0, 11.5), 180, 0.62, ['stand', 'handUp', 'cross', 'stand', 'sit', 'stand'][k], 'closed')
    Q += box((-9, 0.4, 11.5 + 0.0), (0.01, 0.01, 0.01), STONE)
    if people: Q += crowd_rows([(z + 0.4, y) for z, y in TIERS[1:12]], -30, 30, skip=skip)
    return Q
def agora():
    Q = []
    Q += box((0, 5, 34), (44, 10, 6), STONE2); Q += box((0, 11, 34), (46, 2, 7), (0.80, 0.45, 0.35))
    for dx in range(-20, 21, 5): Q += box((dx, 5, 30.5), (1.2, 10, 1.2), (0.97, 0.95, 0.9))
    Q += box((0, 1, 28.5), (46, 2, 3), STONE)                                # temple steps
    Q += box((-16, 6.5, 10), (6, 0.8, 22), (0.80, 0.45, 0.35))               # stoa roof
    for dz in range(0, 21, 5): Q += box((-13.5, 3, dz), (0.9, 6, 0.9), (0.97, 0.95, 0.9))
    Q += box((-17, 3, 10), (0.6, 6, 22), STONE2)                             # stoa back wall
    for dz in (3, 8, 13): Q += box((-16, 0.8, dz), (2.2, 0.4, 3.5), WOOD)    # benches
    for dx in (8, 14, 20): Q += box((dx, 1.5, 18), (4, 3, 2.5), (0.85, 0.55, 0.35)); Q += box((dx, 3.4, 18), (4.6, 0.3, 3.2), (0.92, 0.85, 0.70))
    Q += box((0, 0.05, 10), (80, 0.1, 80), (0.80, 0.74, 0.62))
    return Q
def banner(): return box((0, 13, 30.2), (24, 4, 0.2), (0.86, 0.26, 0.22))
def sign(x, z): return box((x, 2, z), (0.3, 4, 0.3), WOOD) + box((x - 1, 3.6, z), (3, 1, 0.25), (0.65, 0.48, 0.30))
def chariot(x, z, yaw=90): return box((x, 1.6, z), (2.6, 1.6, 3.6), WOOD, yaw) + box((x - 1.5, 1.2, z), (0.3, 2.4, 2.4), DARK, yaw) + box((x + 1.5, 1.2, z), (0.3, 2.4, 2.4), DARK, yaw) + box((x, 2.2, z + 4.5), (1.6, 3, 4), (0.55, 0.40, 0.30), yaw)
def house(night=False):
    wall = (0.84, 0.70, 0.52) if not night else (0.46, 0.42, 0.48)
    Q = box((0, -0.1, 0), (22, 0.2, 16), (0.62, 0.48, 0.36) if not night else (0.36, 0.30, 0.30))
    Q += box((0, 5, -7.6), (22, 10, 0.4), wall)                              # back wall (south) — cameras sit north
    Q += box((-3, 5.5, -7.35), (4, 3.5, 0.1), (0.75, 0.88, 0.98) if not night else (0.25, 0.30, 0.50))   # window
    Q += box((-10.8, 5, 0), (0.4, 10, 16), wall)                             # west wall
    Q += box((-5, 0.7, -3), (3.4, 1.4, 6.5), (0.95, 0.95, 0.92)); Q += box((-5, 1.5, -5.6), (3.0, 0.5, 1.2), (0.98, 0.98, 1))   # bed + pillow
    Q += box((3.5, 2.6, -6.6), (2.6, 2.6, 0.2), (0.80, 0.60, 0.28)); Q += box((3.5, 0.65, -6.6), (0.3, 1.3, 0.3), WOOD)          # bronze mirror on stand
    Q += box((0.8, 0.9, -6.6), (0.4, 1.8, 0.4), (0.98, 0.92, 0.70))          # candle
    return Q
def table(): return box((6, 1.6, 2), (6, 0.3, 3.6), WOOD) + box((6, 0.8, 2), (5, 1.6, 0.4), DARK)
def plates(n, extra=False):
    Q = []; spots = [(4.2, 1.4), (7.8, 1.4), (6, 3.2), (6, 0.8)]
    for i in range(n): Q += box((spots[i][0], 1.8, spots[i][1]), (1.1, 0.1, 1.1), (0.97, 0.97, 0.94))
    return Q
def jar(x, y, z, s=1): return box((x, y + 0.8*s, z), (1.2*s, 1.6*s, 1.2*s), (0.78, 0.44, 0.26))
def sundial(): return box((-14, 0.1, -1.0), (3.2, 0.2, 3.2), (0.94, 0.93, 0.90)) + box((-14, 0.9, -1.0), (0.15, 1.6, 1.4), (0.85, 0.85, 0.82))
def pet(x, y, z, yaw=0, s=1): return box((x, y + 0.3*s, z), (1.6*s, 0.6*s, 1.6*s), (0.25, 0.6, 0.3), yaw) + box((x, y + 0.9*s, z + 0.4*s), (0.7*s, 0.7*s, 0.7*s), (0.28, 0.64, 0.32), yaw)

# ---------------- blocking (scene marks, studs) ----------------
MED = ('medusa', (0, 0, 8), 180, 4.0)           # Medusa 4x on the stage, facing the tiers (south)
KID = ('hero', (0, 0, 0), 0, 0.7)               # challenger mark, facing Medusa (north)
MAEKID_SEAT = (-3.0, TIERS[3][1] + 0.0, TIERS[3][0] + 0.4)
HERO_SEAT, MOM_SEAT = (4.5, TIERS[5][1], TIERS[5][0] + 0.4), (7.0, TIERS[5][1], TIERS[5][0] + 0.4)
PANELS = []
def shot(n, vo, scene, cast, cam, move='push in', fov2=None, note='', extra=None, cuts='', roll=0, night=False, fx='', size=''):
    PANELS.append(dict(n=n, vo=vo, scene=scene, cast=cast, cam=cam, move=move, fov2=fov2, note=note, extra=extra or [], cuts=cuts, roll=roll, night=night, fx=fx, size=size))

def C(pos, look, fov): return dict(pos=pos, look=look, fov=fov)
MF = (0, 17.8, 8)     # Medusa face (4x)
# ---- 1–5 FLASHBACK BLINK DAY (theatre; 180° line x=0; cameras WEST, x<0: kid screen-left, Medusa screen-right)
shot(1, 'In this world, lose to MEDUSA, and the whole town forgets you.', 'TH-past',
  [KID + ('stand', 'scared'), MED + ('stand', 'stare'), ('zeus', (-11, 0, 3), 60, 1.0, 'armsOut', 'smile')],
  C((-6.5, 1.6, -7.0), (0.2, 9.5, 5), 74), size='WS', roll=-6,
  note='FRAME 0. Low wide from the kid\'s side: tiny beanie kid big in the lower-left third looking UP; Medusa 4x towers screen-right, her face in the top third; Zeus with the jar at the left edge; the packed tiers behind the camera are seen in 2 (reverse).',
  cuts='push in 12% to "forgets you"')
shot(2, 'We say they BLINKED out.', 'TH-past', [KID + ('stand', 'closed'), MED + ('stand', 'stare')],
  C((-2.2, 2.4, 2.2), (0, 3.15, 0), 40), size='CU', note='Reverse: over Medusa\'s side, the kid\'s face full, the tiers soft behind him. Eyes close ON "blinked".')
shot(3, 'Medusa never BLINKS.', 'TH-past', [MED + ('stand', 'stare'), KID + ('stand', 'scared')],
  C((-2.6, 13.5, 1.2), MF, 32), size='MCU', note='Low angle up at her face from the kid\'s eye-line (just left of his head): full face, eyes open, snakes.')
shot(4, "Snakes don't have EYELIDS.", 'TH-past', [MED + ('stand', 'stare')],
  C((-1.6, 19.6, 4.2), (0.4, 19.6, 7.6), 30), size='ECU', note='Extreme close-up on the snakes of her hair: lidless eyes into the lens (Leone-style ECU, no effects).')
shot(5, 'Beat her, and she gives them all BACK. Nobody ever has.', 'TH-past', [MED + ('stand', 'stare')],
  C((-16.5, 1.4, 6.5), (-9, 1.6, 11.5), 50), size='MS', move='push in', note='The statue wing: marble kid statues on plinths, the beanie statue (x -9) sharp in the middle. Clue C3.',
  cuts='cut on "Nobody": empty jar on its stand (insert)')
# ---- 6–13 AGORA (present day, comedy)
shot(6, 'Friday is BLINK DAY.', 'AG', [('town', (-4, 0, 12), 30, 1, 'stand', 'smile'), ('town', (5, 0, 14), 300, 1, 'stand', 'smile'), ('town', (1, 0, 4), 10, 1, 'stand', 'smile')],
  C((0, 2.2, -8), (0, 9, 26), 62), size='WS', extra=['banner'], note='Low wide up the street: the Blink Day banner across the temple, townsfolk bustling below. Establishes the town.')
shot(7, 'Zeus picks one kid from the jar. "NOBODY loses on Blink Day!"', 'AG', [('zeus', (0, 2, 27), 180, 1.0, 'armsOut', 'smile')],
  C((-1.8, 4.4, 22.5), (0, 6.2, 27), 38), size='MCU', extra=['jarZeus'], cuts='punch 20% on "NOBODY loses"', note='Low, Zeus on the temple steps beaming, jar raised in his right hand; face + jar.')
shot(8, "I'm the best STARER in town. Nobody even DARES look at me.", 'AG', [('hero', (0, 0, 6), 180, 1, 'cross', 'smug'), ('town', (-3.0, 0, 9), 90, 1, 'stand', 'open'), ('town', (3.4, 0, 3.5), 270, 1, 'stand', 'open')],
  C((-1.2, 3.0, -1.5), (0, 4.4, 6), 44), size='MS', cuts='punch 20% on "DARES"', note='Hero arms crossed, smug, face to camera; two townsfolk walk past behind him in profile, NOT looking at him (fair play).')
shot(9, 'The Minotaur never finds the STAGE.', 'AG', [('mino', (9, 0, 8), 230, 1.6, 'stand', 'open')],
  C((3.5, 3.0, 1.0), (9, 6.0, 8), 46), extra=['signMino'], size='MS', note='Minotaur lost at a corner, head turned the wrong way; the signpost in the foreground points the other way.')
shot(10, 'At roll call, the teacher skips my NAME. "EVERYONE\'S here," she says.', 'AG', [('teacher', (-12.5, 0, 9), 90, 1, 'stand', 'smile'), ('hero', (-15.8, 0.8, 4), 30, 1, 'handUp', 'open'), ('town', (-15.8, 0.8, 12.5), 120, 0.75, 'sit', 'open'), ('town', (-15.8, 0.8, 9), 90, 0.75, 'sit', 'open')],
  C((-8.4, 3.6, 13.5), (-13.6, 4.2, 7.2), 48), size='MS', cuts='punch 15% on "EVERYONE\'S"', note='Stoa school: the teacher (near, screen-right) reads the scroll; behind her the hero on the bench, hand up, ignored.')
shot(11, 'Teachers hate CHAMPIONS.', 'AG', [('hero', (-15.8, 0.8, 4), 70, 1, 'stand', 'deadpan')],
  C((-12.2, 5.5, 5.4), (-15.8, 5.4, 4), 30), size='CU', note='THE one look into the lens: deadpan.')
shot(12, "Even the bus won't STOP for me.", 'AG', [('hero', (6, 0, -2), 270, 1, 'stand', 'open')],
  C((10, 1.6, -9), (2, 3.0, -1), 54), size='WS', move='pan', extra=['chariot'], note='Road level: the chariot-bus rushes past in front of him (right to left); his head follows it.')
shot(13, "And Medusa's little snake follows me EVERYWHERE.", 'AG', [('hero', (-15.8, 0.8, 4), 70, 1, 'sit', 'open')],
  C((-13.0, 0.6, 1.0), (-15.6, 0.7, 3.4), 46), size='ECU', extra=['petBench'], note='Floor level: the pet peeks out from under the bench, the hero\'s legs above it. The viewer sees it, he doesn\'t.')
# ---- 14–22 HOUSE (180° line along x at z=-3; cameras NORTH: hero screen-left, Mae screen-right)
shot(14, 'On my PILLOW. She\'s WATCHING me.', 'HO-night', [('hero', (-5, 1.4, -2.2), 180, 1, 'sit', 'scared')],
  C((-3.4, 3.4, -9.6 + 12), (-5, 2.0, -5.4), 44), night=True, extra=['petPillow'], size='CU', note='Bed at night: the pet coiled on the pillow in front, the hero sitting up behind it, eyes on the snake.')
STARE = [('hero', (-3.2, 1.4, -3), 90, 1, 'sit', 'stare'), ('mae', (1.8, 0, -3), 270, 0.92, 'sit', 'stare')]
shot(15, 'Only my big sister, MAE, trains me.', 'HO', STARE[:1] + [('mae', (1.8, 0, -3), 270, 0.92, 'sit', 'smile')],
  C((-1.0, 3.2, 3.5), (1.6, 2.6, -3), 38), size='MS', note='Mae sitting on the floor, smiling up at him; his shoulder soft in the left foreground.')
shot(16, 'Every night, we stare, and Mae blinks FIRST. "You win AGAIN."', 'HO', STARE,
  C((-0.7, 3.0, 4.8), (-0.7, 3.0, -3), 46), size='2-shot', cuts='ECU Mae eyes (she blinks) → CU Mae smile on "AGAIN"', note='Profile two-shot: hero left facing right, Mae right facing left, eye-line across the middle third.')
shot(17, '"One day, I\'ll WIN," she jokes.', 'HO', [('hero', (-3.2, 1.4, -3), 90, 1, 'sit', 'grin'), ('mae', (0.6, 0, -2.6), 270, 0.92, 'reach', 'smile')],
  C((-3.0, 3.4, 2.0), (-1.4, 3.6, -3), 42), size='MS', note='Mae reaches to poke his beanie; he grins.')
shot(18, 'At dinner, Mom sets three plates. Mae quietly sets a FOURTH.', 'HO', [('mom', (6, 0, 5.6), 180, 1, 'stand', 'open'), ('mae', (8.6, 0, 3.6), 270, 0.92, 'reach', 'open')],
  C((3.0, 4.6, 0.0), (6.4, 1.8, 2.4), 40), extra=['table', 'plates4'], size='MS', cuts='insert DETAIL top-down: Mae\'s hand sets the 4th plate on "FOURTH"', note='Mom sets three plates without looking; Mae slips in a fourth. Clue C2.')
shot(19, "So why does a champion's sister always LOSE?", 'HO', [('hero', (4.2, 0.8, -0.2), 0, 1, 'sit', 'puzzled')],
  C((5.0, 4.4, 4.0), (4.2, 4.4, -0.2), 34), extra=['table', 'plates4'], size='CU', note='Hero at the table, puzzled glance off-screen right (toward Mae).')
shot(20, 'Tuesday, I catch Mae at the MIRROR. Not ONE blink.', 'HO', [('mae', (3.5, 0, -4.6), 180, 0.92, 'stand', 'stare'), ('hero', (-1.5, 0, 2.5), 135, 1, 'stand', 'open')],
  C((-2.6, 5.2, 4.2), (3.4, 4.2, -5.6), 40), size='MS', cuts='cut to CU the mirror: Mae\'s wide eyes, the candle burned low', note='Over his shoulder from the doorway: Mae in front of the bronze mirror.')
shot(21, "She's been losing on PURPOSE. So I QUIT training.", 'HO', [('hero', (-1.5, 0, 2.5), 135, 1, 'stand', 'hurt')],
  C((0.2, 4.6, 0.6), (-1.5, 4.6, 2.5), 32), move='push out', size='CU', note='His face falls; he turns away from her on "QUIT". Taboo.')
shot(22, 'That night, nobody says "You win AGAIN."', 'HO-night', [('mae', (1.8, 0, -3), 270, 0.92, 'sit', 'sad')],
  C((-0.5, 3.6, 5.5), (0.2, 1.8, -3), 46), night=True, move='push out', size='MS', note='Mae alone on the floor facing the empty spot by the bed. Lonely.')
# ---- 23–28 BLINK DAY, PRESENT (theatre; Mae takes the kid's mark; same WEST camera side)
MAE_M = ('mae', (0, 0, 0), 0, 0.92)
shot(23, 'Friday, the whole town fills the THEATER. "MAE!"', 'TH', [MED + ('stand', 'stare'), ('zeus', (-9, 0, 1.5), 150, 1, 'armsOut', 'smile')],
  C((-4.0, 2.0, -12.5), (0, 4.0, -24), 58), size='WS', cuts='cut on "MAE!": Zeus with the scroll, wide → Mae standing up in the tiers', note='From the orchestra looking UP the packed tiers (reverse of the stage): the whole town.')
shot(24, 'My sister walks down to Medusa. The sun creeps toward the LAST step.', 'TH', [MAE_M + ('stand', 'scared'), MED + ('stand', 'stare')],
  C((-7.0, 2.2, -6.5), (0, 8.0, 3), 62), size='WS', cuts='insert TOP-DOWN on the sundial: the shadow nearly at the last line', note='Mae small on the challenger mark facing the giant; mirror of frame 0.')
shot(25, "Mae's eyes start to WATER.", 'TH', [MAE_M + ('stand', 'scared'), MED + ('stand', 'stare')],
  C((-1.0, 4.6, 1.6), (0, 4.5, 0), 26), size='ECU', cuts='reverse ECU: Medusa\'s eyes (staring) — cuts get faster (standoff rhythm)', note='ECU of Mae\'s eyes, wet. Leone standoff: eyes vs eyes.')
shot(26, 'I yell for HELP. Nobody TURNS.', 'TH', [('hero', HERO_SEAT, 0, 1, 'reach', 'yell'), ('mom', MOM_SEAT, 0, 1, 'sit', 'blank')],
  C((2.0, TIERS[5][1] + 5.0, TIERS[5][0] + 6.5), add(HERO_SEAT, (0, 4.6, 0)), 44), size='MS', cuts='cut on "TURNS": wider, every face in the tiers looks past him to the stage', note='In the tiers: the hero on his feet shouting toward the stage; the crowd seated, facing the stage, nobody turns.')
shot(27, "I grab Mom's SLEEVE. She looks right THROUGH me.", 'TH', [('hero', HERO_SEAT, 70, 1, 'reach', 'yell'), ('mom', MOM_SEAT, 0, 1, 'sit', 'blank')],
  C((8.6, MOM_SEAT[1] + 4.8, MOM_SEAT[2] + 2.6), add(MOM_SEAT, (-0.8, 3.0, 0)), 40), size='MCU', cuts='punch to CU Mom\'s face on "THROUGH" (eyes on the stage, past him)', note='His hand on her sleeve (lower frame), her face above, looking straight at the stage.')
shot(28, 'Mae looks UP. Only at ME.', 'TH', [MAE_M[:2] + (200, 0.92) + ('stand', 'sad'), ('hero', HERO_SEAT, 0, 1, 'stand', 'open')],
  C((-1.6, 3.3, 3.2), (0, 4.4, 0), 34), size='CU', cuts='OTS from behind Mae\'s shoulder up the tiers: the hero the only face looking back at her', note='Her face lit, turned up toward the tiers (toward him).')
# ---- 29–31 FLASHBACK (grade: desaturated; same frame-0 geography)
shot(29, 'Years ago, a little kid stood on this stage. He wore a red BEANIE.', 'TH-past', [KID + ('stand', 'scared'), MED + ('stand', 'stare')],
  C((-12.5, 2.4, -10.5), (0, 8, 3), 66), size='WS', fx='flashback grade (desaturated)', cuts='punch 30% to the kid on "BEANIE"', note='0.7 s silence before. Frame 0 again, wider: now we know who he is.')
shot(30, 'He BLINKED. The whole town FORGOT him.', 'TH-past', [KID + ('stand', 'closed')],
  C((-2.2, 2.4, 2.2), (0, 3.15, 0), 40), size='CU', move='push out', fx='flashback grade', cuts='on "FORGOT": push out to the kid alone on the empty stage', note='Same set-up as 2, now explained.')
shot(31, 'Except one girl, with her hands over her EYES. "You WON," she told him.', 'TH-past', [('mae', MAEKID_SEAT, 0, 0.65, 'cover', 'closed')],
  C((-5.0, MAEKID_SEAT[1] + 3.0, MAEKID_SEAT[2] + 4.4), add(MAEKID_SEAT, (0, 2.6, 0)), 40), size='MS', fx='flashback grade',
  cuts='cut on "WON": little Mae hugs the kid at the stage edge', note='In the crowd, one little girl with both hands over her eyes. Clue C1 paid.')
# ---- 32–36 THE REVEAL TURNS
shot(32, 'Training was the only time she could LOOK at me.', 'HO-night', [('mae', (1.8, 0, -3), 270, 0.92, 'sit', 'smile'), ('hero', (-3.2, 1.4, -3), 90, 1, 'sit', 'open')],
  C((-1.8, 3.6, 1.0), (1.7, 3.2, -3), 32), night=True, size='CU', note='Call-back: Mae\'s face in the bedroom, warm lamp.')
shot(33, 'Now Mae closes her eyes on PURPOSE. "Then you won\'t be ALONE."', 'TH', [MAE_M[:2] + (200, 0.92) + ('stand', 'closed')],
  C((-1.8, 3.6, 2.2), (0, 4.4, 0), 32), size='CU', move='push out', cuts='on "ALONE": eyes open, sad smile up at him', note='On stage, she closes her eyes ON PURPOSE.')
shot(34, 'But Medusa is looking at ME. She can SEE me.', 'TH', [MED + ('stand', 'stare'), ('hero', HERO_SEAT, 0, 1, 'stand', 'open')],
  C((-2.8, 15.0, 3.0), MF, 30), size='MCU', cuts='cut on "SEE": CU the hero in the tiers realising', note='Medusa\'s eyes have left Mae; she is looking up the tiers at HIM.')
shot(35, 'Her statues aren\'t stone kids. She CARVED every kid she beat. She\'s the only one who REMEMBERS us.', 'TH', [MED + ('stand', 'calm')],
  C((-13.4, 2.3, 8.6), (-9, 1.9, 11.5), 34), size='CU', cuts='on "REMEMBERS": wide, Medusa beside her statues, quiet', note='The beanie statue close: it\'s HIM. Clue C3 paid.')
shot(36, 'Her little snake was never SPYING. It was keeping me COMPANY.', 'TH', [('hero', HERO_SEAT, 0, 1, 'reach', 'smile')],
  C((3.8, HERO_SEAT[1] + 4.5, HERO_SEAT[2] + 3.4), add(HERO_SEAT, (0, 4.2, 0)), 38), extra=['petHand'], size='CU', note='He lifts the pet up to his face; it blinks on "COMPANY".')
# ---- 37–40 THE STANDOFF (Leone rhythm: wide → medium → close → ECU, cuts accelerate)
HERO_M = ('hero', (0, 0, 0), 0, 1.0)
shot(37, 'So I walk onto the STAGE. You can\'t forget nobody TWICE.', 'TH', [HERO_M + ('stand', 'determined'), ('mae', (-2.5, 0, -0.8), 20, 0.92, 'stand', 'scared'), MED + ('stand', 'stare')],
  C((-9.5, 2.0, -9.0), (0, 7, 3), 60), size='WS', cuts='on "TWICE": MS, he steps in front of Mae', note='WIDE of the standoff: the hero takes the challenger mark, Mae behind him, the giant opposite.')
shot(38, 'I look at MEDUSA. Not SCARED.', 'TH', [HERO_M + ('stand', 'determined'), MED + ('stand', 'stare')],
  C((-1.5, 5.6, -2.6), (0, 13.5, 8), 52), size='OTS', cuts='on "SCARED": CU his calm face', note='Over his shoulder, way up at her face: the scale. Then his face.')
shot(39, 'Nobody has looked at her like that in CENTURIES.', 'TH', [MED + ('stand', 'moved')],
  C((-2.2, 16.4, 4.0), MF, 26), size='CU', note='Her face, eyes softening.')
shot(40, 'And Medusa looks AWAY. That COUNTS.', 'TH', [('medusa', (0, 0, 8), 250, 4.0, 'stand', 'calm')],
  C((-2.2, 16.4, 4.0), MF, 30), size='CU', cuts='on "COUNTS": TOP-DOWN sundial, the shadow stops short of the last line', note='TWIST IMAGE: her head (whole body) turns away 70°. Biggest change in the film. No effects: the move is the impact.')
# ---- 41–45 PAYOFF
shot(41, 'One by one, the town REMEMBERS.', 'TH', [('town', (2.0, TIERS[4][1], TIERS[4][0] + 0.4), 180, 1, 'hug', 'smile'), ('hero', (1.4, TIERS[4][1], TIERS[4][0] - 0.8), 0, 0.7, 'stand', 'smile')],
  C((-2.6, TIERS[4][1] + 4.0, TIERS[4][0] + 6.0), (1.8, TIERS[4][1] + 3.0, TIERS[4][0]), 46), size='MS', note='A parent turns and hugs a kid who just reappeared; others behind.')
shot(42, 'Mom turns AROUND. She SEES me.', 'TH', [('mom', MOM_SEAT, 200, 1, 'stand', 'tears'), ('hero', HERO_SEAT, 90, 1, 'stand', 'smile')],
  C((6.2, MOM_SEAT[1] + 4.6, MOM_SEAT[2] - 4.0), add(MOM_SEAT, (0, 4.6, 0)), 30), size='CU', cuts='hold on "SEES" (brightest frame)', note='PAYOFF: Mom\'s face looking straight at him, hand to mouth. Brightest held frame.')
shot(43, 'Zeus says nobody LOSES on Blink Day. For once, he\'s RIGHT.', 'TH', [('zeus', (-9, 0, 1.5), 150, 1, 'armsOut', 'smile')],
  C((-11.5, 3.0, -3.0), (-9, 4.6, 1.5), 40), size='MS', cuts='on "RIGHT": CU Medusa, a tiny smile, the pet back in her hair', note='Zeus arms wide, triumphant, front. Comedy button.')
shot(44, 'That night, Mae stares at ME. For the first time, I blink FIRST.', 'HO-night', STARE,
  C((-0.7, 3.0, 4.8), (-0.7, 3.0, -3), 46), night=True, size='2-shot', cuts='ECU his eyes: he blinks on purpose', note='The same profile two-shot as 16 (rhyme).')
shot(45, '"You win AGAIN," I tell her.', 'HO-night', [('hero', (-3.2, 1.4, -3), 90, 1, 'sit', 'smile'), ('mae', (1.8, 0, -3), 270, 0.92, 'sit', 'laugh')],
  C((-0.4, 3.1, 2.4), (-0.6, 3.0, -3), 40), night=True, size='2-shot', move='slow push in', note='Final close two-shot: Mae\'s surprised laugh. Ends 0.85 s after "again".')

EXTRA = {
  'banner': banner, 'jarZeus': lambda: jar(1.6, 7.4, 26.4, 0.6), 'signMino': lambda: sign(6.0, 4.5), 'chariot': lambda: chariot(5.5, -6.5, 90),
  'petBench': lambda: pet(-15.4, 0, 2.6, 90, 0.7), 'petPillow': lambda: pet(-5, 1.8, -5.0, 0, 0.8), 'table': table, 'plates4': lambda: plates(4),
  'petHand': lambda: pet(HERO_SEAT[0] + 0.9, HERO_SEAT[1] + 3.5, HERO_SEAT[2] + 0.9, 0, 0.5),
}
SCENE = {'TH': lambda p: theatre(True, skip=[(HERO_SEAT[0], HERO_SEAT[2]), (MOM_SEAT[0], MOM_SEAT[2])]) + sundial(),
         'TH-past': lambda p: theatre(True, skip=[(MAEKID_SEAT[0], MAEKID_SEAT[2])]) + sundial() + jar(-12, 0, 4),
         'AG': lambda p: agora(), 'HO': lambda p: house(False), 'HO-night': lambda p: house(True)}

# ---------------- render ----------------
def render_frame(cx, p, ox, oy):
    global FACES
    FACES = []
    Q = SCENE[p['scene']](p)
    for e in p['extra']: Q += EXTRA[e]()
    for (who, pos, yaw, sc, pose, face) in p['cast']: Q += r6(who, pos, yaw, sc, pose, face)
    cam = Cam(tuple(p['cam']['pos']), tuple(p['cam']['look']), p['cam']['fov'], p['roll'])
    cx.save(); cx.translate(ox, oy); cx.rectangle(0, 0, FW, FH); cx.clip()
    night = p['scene'] == 'HO-night'; past = p['scene'] == 'TH-past'
    sky = [(0.62, 0.80, 0.96), (0.95, 0.88, 0.74)] if not night else [(0.10, 0.12, 0.25), (0.30, 0.26, 0.32)]
    g = cairo.LinearGradient(0, 0, 0, FH); g.add_color_stop_rgb(0, *sky[0]); g.add_color_stop_rgb(1, *sky[1]); cx.set_source(g); cx.paint()
    fwd = norm((cam.f[0], 0, cam.f[2])); hp = cam.proj(add(add(cam.pos, mul(fwd, 2000)), (0, -cam.pos[1], 0)))
    if hp: cx.set_source_rgb(*((0.78, 0.72, 0.60) if not night else (0.25, 0.22, 0.24))); cx.rectangle(0, hp[1], FW, FH); cx.fill()
    faces = []
    for pts, col, tag in Q:
        pr = [cam.proj(v) for v in pts]
        if any(q is None for q in pr): continue
        nn = len(pr); a = sum((pr[i][0]*pr[(i+1) % nn][1] - pr[(i+1) % nn][0]*pr[i][1]) for i in range(nn))
        if a <= 0 and tag != 'kit': continue
        if all(q[0] < -50 or q[0] > FW + 50 for q in pr) or all(q[1] < -50 or q[1] > FH + 50 for q in pr): continue
        faces.append((sum(q[2] for q in pr)/len(pr), pr, col))
    faces.sort(key=lambda t: -t[0])
    for _, pr, col in faces:
        if past: m = sum(col)/3; col = tuple(0.35*c + 0.65*m for c in col)
        if night: col = tuple(c*0.62 for c in col)
        cx.set_source_rgb(*col); cx.move_to(pr[0][0], pr[0][1])
        for q in pr[1:]: cx.line_to(q[0], q[1])
        cx.close_path(); cx.fill_preserve(); cx.set_source_rgba(0, 0, 0, 0.18); cx.set_line_width(0.6); cx.stroke()
    # faces (eyes/mouth) on visible fronts
    for (who, hc, yaw, sc, kind) in FACES:
        fwdv = (math.sin(math.radians(yaw)), 0, math.cos(math.radians(yaw)))
        if dot(fwdv, norm(sub(cam.pos, hc))) < 0.15: continue
        rt = (math.cos(math.radians(yaw)), 0, -math.sin(math.radians(yaw)))
        fc = add(hc, mul(fwdv, 0.62*sc))
        P = lambda dx, dy: cam.proj(add(add(fc, mul(rt, dx*sc)), (0, dy*sc, 0)))
        le, re = P(-0.24, 0.1), P(0.24, 0.1)
        if not le or not re: continue
        es = max(0.8, abs(re[0] - le[0]) * 0.22)
        for e in (le, re):
            if kind in ('closed',):
                cx.set_source_rgb(0.1, 0.1, 0.1); cx.set_line_width(max(0.8, es*0.5)); cx.move_to(e[0] - es, e[1]); cx.line_to(e[0] + es, e[1]); cx.stroke()
            elif kind in ('stare', 'scared', 'yell'):
                cx.set_source_rgb(1, 1, 1); cx.arc(e[0], e[1], es*1.25, 0, 7); cx.fill(); cx.set_source_rgb(0.05, 0.05, 0.05); cx.arc(e[0], e[1], es*0.55, 0, 7); cx.fill()
            else:
                cx.set_source_rgb(0.08, 0.08, 0.08); cx.arc(e[0], e[1], es*0.6, 0, 7); cx.fill()
        m = P(0, -0.22)
        if m:
            cx.set_source_rgb(0.1, 0.1, 0.1); cx.set_line_width(max(0.7, es*0.45)); w = es*1.6
            if kind in ('smile', 'grin', 'laugh', 'smug', 'tears'): cx.arc(m[0], m[1] - w*0.4, w, 0.4, 2.7); cx.stroke()
            elif kind in ('sad', 'hurt', 'moved'): cx.arc(m[0], m[1] + w*0.9, w*0.8, 3.6, 5.8); cx.stroke()
            elif kind in ('yell', 'scared'): cx.arc(m[0], m[1], es*0.7, 0, 7); cx.fill()
            else: cx.move_to(m[0] - w*0.6, m[1]); cx.line_to(m[0] + w*0.6, m[1]); cx.stroke()
    # thirds grid
    cx.set_source_rgba(1, 1, 1, 0.22); cx.set_line_width(0.6)
    for k in (1, 2): cx.move_to(FW*k/3, 0); cx.line_to(FW*k/3, FH); cx.move_to(0, FH*k/3); cx.line_to(FW, FH*k/3)
    cx.stroke()
    # camera move arrow (frame edge)
    mv = p['move']; cx.set_source_rgba(1, 0.95, 0.2, 0.95); cx.set_line_width(2.4)
    if 'in' in mv:
        for (x0, y0, x1, y1) in ((6, 6, 22, 22), (FW - 6, 6, FW - 22, 22), (6, FH - 6, 22, FH - 22), (FW - 6, FH - 6, FW - 22, FH - 22)): cx.move_to(x0, y0); cx.line_to(x1, y1)
    elif 'out' in mv:
        for (x0, y0, x1, y1) in ((22, 22, 6, 6), (FW - 22, 22, FW - 6, 6), (22, FH - 22, 6, FH - 6), (FW - 22, FH - 22, FW - 6, FH - 6)): cx.move_to(x0, y0); cx.line_to(x1, y1)
    elif 'pan' in mv:
        cx.move_to(FW - 20, FH - 14); cx.line_to(20, FH - 14)
    cx.stroke()
    cx.restore()
    cx.set_source_rgb(0, 0, 0); cx.set_line_width(2); cx.rectangle(ox, oy, FW, FH); cx.stroke()
    return Q, cam

def render_map(cx, p, Q, cam, ox, oy):
    S = MAPW; cx.save(); cx.translate(ox, oy); cx.rectangle(0, 0, S, S); cx.clip()
    cx.set_source_rgb(0.97, 0.97, 0.95); cx.paint()
    pts = [p['cam']['pos'], p['cam']['look']] + [c[1] for c in p['cast']]
    cxm = sum(q[0] for q in pts)/len(pts); czm = sum(q[2] for q in pts)/len(pts)
    span = max(12, max(max(abs(q[0] - cxm), abs(q[2] - czm)) for q in pts) * 2.4)
    M = lambda x, z: (S/2 + (x - cxm)/span*S, S/2 - (z - czm)/span*S)
    for pts4, col, tag in Q[::6]:
        xs = [v[0] for v in pts4]; zs = [v[2] for v in pts4]
    # set outlines (light)
    cx.set_source_rgba(0.6, 0.55, 0.45, 0.25)
    for pts4, col, tag in Q:
        ys = [v[1] for v in pts4]
        if max(ys) - min(ys) < 0.05 and (len(pts4) == 4 or (tag == 'kit' and min(ys) > 0.5)):  # horizontal faces only
            a = M(pts4[0][0], pts4[0][2]); cx.move_to(*a)
            for v in pts4[1:]: cx.line_to(*M(v[0], v[2]))
            cx.close_path(); cx.fill()
    # 180 line (scene)
    line = p.get('line') or {'TH': ((0, -40), (0, 30)), 'TH-past': ((0, -40), (0, 30)), 'HO': ((-12, -3), (12, -3)), 'HO-night': ((-12, -3), (12, -3))}.get(p['scene'])
    if line:
        cx.set_source_rgb(0.85, 0.1, 0.1); cx.set_dash([4, 3]); cx.set_line_width(1.2); cx.move_to(*M(*line[0])); cx.line_to(*M(*line[1])); cx.stroke(); cx.set_dash([])
    for (who, pos, yaw, sc, pose, face) in p['cast']:
        x, y = M(pos[0], pos[2]); col = {'hero': (0.86, 0.18, 0.16), 'mae': (0.3, 0.6, 0.95), 'medusa': (0.2, 0.55, 0.2), 'mom': (0.7, 0.6, 0.4), 'zeus': (0.5, 0.5, 0.5)}.get(who, (0.4, 0.4, 0.4))
        r = 3 + 2*sc; cx.set_source_rgb(*col); cx.arc(x, y, r, 0, 7); cx.fill()
        cx.set_line_width(1.4); cx.move_to(x, y); cx.line_to(x + math.sin(math.radians(yaw))*r*2.4, y - math.cos(math.radians(yaw))*r*2.4); cx.stroke()
    c0 = M(p['cam']['pos'][0], p['cam']['pos'][2]); d = norm((cam.f[0], 0, cam.f[2])); ang = math.atan2(-d[2], d[0]); hf = math.atan(cam.th)
    cx.set_source_rgba(1, 0.8, 0.1, 0.35); cx.move_to(*c0); cx.line_to(c0[0] + math.cos(ang - hf)*S, c0[1] + math.sin(ang - hf)*S); cx.line_to(c0[0] + math.cos(ang + hf)*S, c0[1] + math.sin(ang + hf)*S); cx.close_path(); cx.fill()
    cx.set_source_rgb(0.1, 0.1, 0.1); cx.arc(c0[0], c0[1], 4, 0, 7); cx.fill()
    cx.restore(); cx.set_source_rgb(0.3, 0.3, 0.3); cx.set_line_width(1); cx.rectangle(ox, oy, S, S); cx.stroke()

def wrap(t, n):
    out, cur = [], ''
    for w in t.split():
        if len(cur) + len(w) + 1 > n: out.append(cur); cur = w
        else: cur = (cur + ' ' + w).strip()
    return out + ([cur] if cur else [])

CAMOV = {}   # shot -> (pos, look, fov[, roll]) camera tuning pass (applied before render/export)
def apply_overrides():
    for p in PANELS:
        if p['n'] in CAMOV:
            v = CAMOV[p['n']]; p['cam'] = dict(pos=v[0], look=v[1], fov=v[2])
            if len(v) > 3: p['roll'] = v[3]
def test(ns, out='test.png'):
    globals()['apply_overrides'](); sel = [p for p in PANELS if p['n'] in ns]
    CW = FW + MAPW + 24; s = cairo.ImageSurface(cairo.FORMAT_RGB24, CW * len(sel) + 12, FH + 40); cx = cairo.Context(s); cx.set_source_rgb(1, 1, 1); cx.paint()
    for i, p in enumerate(sel):
        Q, cam = render_frame(cx, p, 6 + i * CW, 30); render_map(cx, p, Q, cam, 6 + i * CW + FW + 8, 30)
        cx.set_source_rgb(0, 0, 0); cx.set_font_size(14); cx.move_to(6 + i * CW, 20); cx.show_text(str(p['n']))
    s.write_to_png(os.path.join(HERE, out))
def main():
    globals()['apply_overrides']()
    per = COLS * ROWS; CW = FW + MAPW + 24; CH = FH + 20
    for page in range(0, len(PANELS), per):
        PW, PH = COLS * CW + 16, ROWS * CH + 44
        s = cairo.ImageSurface(cairo.FORMAT_RGB24, PW, PH); cx = cairo.Context(s); cx.set_source_rgb(1, 1, 1); cx.paint()
        cx.set_source_rgb(0, 0, 0); cx.select_font_face('DejaVu Sans', 0, 1); cx.set_font_size(17); cx.move_to(14, 28)
        cx.show_text(f"YOU WIN AGAIN — storyboard v3 (REAL sets, wider framing) · page {page // per + 1}/{math.ceil(len(PANELS)/per)} · map: dot = actor + facing, black = camera, red dashes = 180° line")
        for i, p in enumerate(PANELS[page:page + per]):
            ox, oy = 12 + (i % COLS) * CW, 40 + (i // COLS) * CH
            Q, cam = render_frame(cx, p, ox, oy)
            render_map(cx, p, Q, cam, ox + FW + 8, oy)
            cx.set_source_rgb(0, 0, 0); cx.select_font_face('DejaVu Sans', 0, 1); cx.set_font_size(13); cx.move_to(ox + FW + 8, oy + MAPW + 16)
            cx.show_text(f"{p['n']}  {p['size']} · {p['cam']['fov']}° · {p['move']}")
            cx.select_font_face('DejaVu Sans', 0, 0); cx.set_font_size(9.6)
            lines = wrap('"' + p['vo'] + '"', 34) + wrap(p['note'], 34)
            if p['cuts']: lines += wrap('CUT: ' + p['cuts'], 34)
            for k, l in enumerate(lines[:14]): cx.move_to(ox + FW + 8, oy + MAPW + 30 + k * 11.5); cx.show_text(l)
        s.write_to_png(os.path.join(HERE, f'layout-p{page // per + 1}.png'))
    out = []
    for p in PANELS:
        out.append(dict(shot=p['n'], vo=p['vo'], size=p['size'], scene=p['scene'], night=p['night'],
            cast=[dict(who=c[0], pos=list(c[1]), yaw=c[2], scale=c[3], pose=c[4], face=c[5]) for c in p['cast']],
            props=p['extra'], camera=dict(pos=list(p['cam']['pos']), look=list(p['cam']['look']), vfov=p['cam']['fov'], roll=p['roll']),
            move=p['move'], cuts=p['cuts'], grade=p['fx'], note=p['note']))
    json.dump(dict(units='studs, scene-local (x east, y up, z north); yaw 0 = facing north (+z), 90 = east', vfov='vertical field of view, degrees, 9:16 frame',
                   anchors={'TH': 'origin = theatre challenger stageMark at stage-top height; Medusa mark = (0,0,8); tiers = rows south (z<0)', 'AG': 'origin = agora street centre; temple steps north at z≈28', 'HO': 'origin = bedroom centre; back wall south (z=-7.6); cameras on the north (camera-side walls hidden)'},
                   shots=out), open(os.path.join(HERE, 'layout.json'), 'w'), indent=1)
    print(len(PANELS), 'shots')

import sys
exec(open(os.path.join(HERE, 'camtune.py')).read()) if __name__ == '__main__' else None
from math import tan
def aim(t, span, az, elev, fov, roll=0, lookdy=0.0):
    d = span / (2 * math.tan(math.radians(fov) / 2)); a, e = math.radians(az), math.radians(elev)
    pos = (t[0] + d * math.sin(a) * math.cos(e), t[1] + d * math.sin(e), t[2] + d * math.cos(a) * math.cos(e))
    return (tuple(round(v, 2) for v in pos), (t[0], t[1] + lookdy, t[2]), fov, roll)
if __name__ == '__main__':
    if len(sys.argv) > 1: test([int(a) for a in sys.argv[1:]])
    else: main()
