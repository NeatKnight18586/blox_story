# THE SEA TAKES ONE ROPE — storyboard v1 (projected layout; STORYBOARD.md). Tool adapted from stories/you-win-again/board/layout.py.
# Every panel is PROJECTED from an exact camera onto box blocking, so the drawing and layout.json are the same numbers.
# Usage: python3 layout.py            -> layout.json + layout-p1..4.png
#        python3 layout.py 1 2 3      -> test.png strip of those setups
import json, math, os, sys
import cairocffi as cairo
HERE = os.path.dirname(os.path.abspath(__file__))
FW, FH = 220, 391; MAPW = 176; COLS, ROWS = 3, 4
for f in ('_core.py', 'scene.py', 'world.py', '_render.py'): exec(open(os.path.join(HERE, f)).read())

def aim(t, span, az, elev, fov, roll=0, lookdy=0.0):
    d = span / (2 * math.tan(math.radians(fov) / 2)); a, e = math.radians(az), math.radians(elev)
    pos = (t[0] + d*math.sin(a)*math.cos(e), t[1] + d*math.sin(e), t[2] + d*math.cos(a)*math.cos(e))
    return (tuple(round(v, 2) for v in pos), (t[0], round(t[1] + lookdy, 2), t[2]), fov, roll)

TOD = {
 'DK':  dict(sky=[(0.52, 0.60, 0.80), (0.99, 0.76, 0.52)], sea=(0.24, 0.35, 0.42), dark=1.0, tint=(0.04, 0.015, -0.02)),
 'DKN': dict(sky=[(0.04, 0.06, 0.15), (0.15, 0.17, 0.30)], sea=(0.05, 0.08, 0.14), dark=0.74, tint=(0.03, 0.02, 0.06)),
 'DKM': dict(sky=[(0.70, 0.78, 0.88), (0.92, 0.90, 0.86)], sea=(0.42, 0.52, 0.57), dark=0.95, tint=(0, 0, 0.01)),
 'DKD': dict(sky=[(0.58, 0.70, 0.92), (1.0, 0.82, 0.52)], sea=(0.34, 0.46, 0.52), dark=1.0, tint=(0.05, 0.02, 0.0)),
 'UW':  dict(sky=[(0.03, 0.12, 0.16), (0.07, 0.28, 0.32)], sea=(0.05, 0.20, 0.24), dark=0.62, tint=(0, 0.03, 0.04)),
}
# ---------------- marks v2 (REAL decks, world.json) ----------------
FC, WA, AC = LEVEL['fc'], LEVEL['waist'], LEVEL['aft']
H = (30, FC, -3.5)      # HERO at our forecastle rail (y 4.98), facing the sister (yaw 0)
S = (29, -3.5, 10.0)    # MINNOW on her fore deck (engine deck y -3.5, clay check), 8.5 studs below him, facing him (yaw 180), scale 0.85
K = (34.5, FC, -6.5)    # KNOTMASTER on our forecastle
CH, CS = (30, 5.9, -2.3), (29, -2.4, 7.8)          # rope: our forecastle rail cleat -> her rail cleat (8-stud gap)
HH = (30, FC + 4.6, -3.5); SH = (29, 0.4, 10.0)
PANELS = []
def shot(n, vo, scene, cast, cam, size, move='push in', cuts='', note='', extra=(), opts=None, line=True):
    pos, look, fov, roll = cam
    PANELS.append(dict(n=n, vo=vo, scene=scene, cast=cast, cam=dict(pos=pos, look=look, fov=fov), roll=roll, size=size, move=move,
                       cuts=cuts, note=note, extra=list(extra), opts=opts or {}, line=line, fx=''))

def base(p):
    o = p['opts']; sc = p['scene']; night = sc in ('DKN',); lit = night or o.get('lit')
    if sc == 'UW': return underwater(o)
    Q = seaQ(night) + realships() + fleetboxes(lit=lit, tilt_inner=o.get('innerTilt', 0))
    if o.get('whirl'): Q += whirlQ(o['whirl'])
    if not o.get('noRope'): Q += rope(CH, CS, o.get('sag', 0.6), 0.55)
    if night or o.get('stars'): Q += stars(lit=o.get('starsLit', 41))
    return Q
def underwater(o):
    Q = []
    for s in ('hero', 'sister'):
        c = W[s]['centre']; Q += [(f[0], f[1], '') for f in box((c[0], WATER + 2, c[2]), (W[s]['length']*0.9, 12, W[s]['beam']), (0.06, 0.09, 0.10))]
    Q += eye(o.get('eyeAt', (10, -70, 10)), o.get('eyeS', 60))
    Q += arm((30, -70, 20), (4, -8, 6), 8, 6, (0.22, 0.12, 0.20)); Q += arm((-20, -75, -10), (-30, -10, -20), -10, 6, (0.22, 0.12, 0.20))
    return Q

EXTRA = {
 'hookArm':  lambda: arm((-58, WATER, -44), (-62, 40, -45), -12, 9.0) + rope((-45, 1.0, -40), (-62, 39, -45), 0.0, 0.9) + rope((-62, 39, -45), (-86, 1.0, -50), 0.0, 0.9),
 'sisterAway': lambda: ship(30, 110, 25, (0.50, 0.33, 0.20), lit=True),
 'loose':    lambda: rope((-34, 1.0, -26.4), (-36, WATER, -18), 0.6, 0.34),
 'drifter':  lambda: ship(-150, -130, 35, (0.4, 0.3, 0.22), lit=True),
 'net':      lambda: rope((-12, 3.2, -5.5), (-6, 3.2, -5.5), 1.0, 0.25, (0.85, 0.80, 0.62)) + [(f[0], f[1], '') for f in box((-9, 2.0, -5.5), (2.4, 0.5, 1.4), (0.85, 0.80, 0.62))] + [(f[0], f[1], '') for c in ((-12, 1.7, -5.5), (-6, 1.7, -5.5)) for f in box(c, (0.5, 3.4, 0.5), DARKW)],
 'baby':     lambda: [(f[0], f[1], '') for f in box((-9, 2.6, -5.5), (1.0, 0.7, 0.9), (0.95, 0.85, 0.70))],
 'wedding':  lambda: rope((-14, 1.0, -19.6), (-14, 1.0, -26.4), 0.4, 0.4, (0.95, 0.90, 0.80)),
 'washline': lambda: rope((6, 10, -10), (6, 10, 16), 1.6, 0.12) + [(f[0], f[1], '') for f in box((6, 6.2, 3.0), (1.6, 1.4, 1.6), (0.25, 0.25, 0.28))] + [(f[0], f[1], '') for i, c in enumerate(((0.8, 0.5, 0.6), (0.5, 0.7, 0.85), (0.9, 0.85, 0.5))) for f in box((6, 8.5, -4 + 3*i), (0.2, 2.4, 1.8), c)],
 'knotHand': lambda: [(f[0], f[1], '') for f in box((0, 4.0, -0.2), (0.9, 0.9, 0.9), (0.55, 0.40, 0.22))],
 'bestKnot': lambda: [(f[0], f[1], '') for f in box((0.9, 3.6, 6.6), (0.6, 0.6, 0.6), (0.85, 0.70, 0.42))],
 'fogwall':  lambda: [(f[0], f[1], '') for f in box((0, 20, 180), (900, 60, 4), (0.80, 0.82, 0.86))],
 'gapShip':  lambda: rope((-34, 1.0, -26.4), (-35, WATER, -36), 0.4, 0.34),
 'tentRope': lambda: arm((3, WATER, 3), (0.8, 2.2, 3.2), 2.5, 1.2),
 'tentPull': lambda: arm((4, WATER, 4), (0.8, 2.0, 5.2), 3.0, 1.3),
 'knife':    lambda: [(f[0], f[1], '') for f in box((0.6, 1.3, 0.2), (0.2, 0.2, 1.2), (0.75, 0.75, 0.78))],
 'plank':    lambda: [(f[0], f[1], '') for f in box((-30, 0.3, -23), (2.2, 0.3, 7), WOOD)],
}
CAST = lambda who, pos, yaw, sc, pose, face: (who, pos, yaw, sc, pose, face)
HERO = lambda pose='stand', face='open', yaw=0, pos=H: CAST('hero', pos, yaw, 1.0, pose, face)
SIS = lambda pose='stand', face='open', yaw=180, pos=S: CAST('minnow', pos, yaw, 0.85, pose, face)
exec(open(os.path.join(HERE, 'extra2.py')).read())
KNOT = lambda pose='stand', face='open', yaw=30, pos=K: CAST('knot', pos, yaw, 1.05, pose, face)

exec(open(os.path.join(HERE, 'shots.py')).read())
# composition-solved cameras (solve.py + specs.py -> camov.json) replace the hand cameras of those setups
if os.path.exists(os.path.join(HERE, 'camov.json')):
    for k, v in json.load(open(os.path.join(HERE, 'camov.json'))).items():
        for p in PANELS:
            if p['n'] == int(k): p['cam'] = dict(pos=tuple(v['pos']), look=tuple(v['look']), fov=v['fov']); p['roll'] = v['roll']

def render_all(sel, out):
    CW = FW + MAPW + 24
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, CW*len(sel) + 12, FH + 40); cx = cairo.Context(s); cx.set_source_rgb(1, 1, 1); cx.paint()
    for i, p in enumerate(sel):
        Q, cam = render_frame(cx, p, 6 + i*CW, 30); render_map(cx, p, Q, cam, 6 + i*CW + FW + 8, 30)
        cx.set_source_rgb(0, 0, 0); cx.set_font_size(13); cx.move_to(6 + i*CW, 20); cx.show_text(f"{p['n']} {p['size']}  {p['vo'][:40]}")
    s.write_to_png(os.path.join(HERE, out))
SCENE = {k: base for k in TOD}
def expect(p):
    c = Cam(tuple(p['cam']['pos']), tuple(p['cam']['look']), p['cam']['fov'], p['roll']); out = []
    for (who, pos, yaw, sc, pose, face) in p['cast']:
        top = 5.8*sc - (1 if pose in ('sit', 'kneel') else 0)*sc
        pts = [c.proj(add(pos, (dx*sc, y, dz*sc))) for dx in (-1, 1) for dz in (-0.5, 0.5) for y in (0, top)]
        if any(q is None for q in pts): continue
        xs = [q[0]/FW for q in pts]; ys = [q[1]/FH for q in pts]
        x0, x1, y0, y1 = max(0, min(xs)), min(1, max(xs)), max(0, min(ys)), min(1, max(ys))
        if x1 <= x0 or y1 <= y0: continue
        out.append(dict(id=who, box=[round(x0, 3), round(y0, 3), round(x1 - x0, 3), round(y1 - y0, 3)], minVisible=0.3 if (x1 - x0) > 0.6 else 0.6))
    return out
def main():
    per = COLS*ROWS; CW = FW + MAPW + 24; CH = FH + 20
    for page in range(0, len(PANELS), per):
        PW, PH = COLS*CW + 16, ROWS*CH + 44
        s = cairo.ImageSurface(cairo.FORMAT_RGB24, PW, PH); cx = cairo.Context(s); cx.set_source_rgb(1, 1, 1); cx.paint()
        cx.set_source_rgb(0, 0, 0); cx.select_font_face('DejaVu Sans', 0, 1); cx.set_font_size(17); cx.move_to(14, 28)
        cx.show_text(f"THE SEA TAKES ONE ROPE — storyboard v1 (projected layout) · page {page//per + 1}/{math.ceil(len(PANELS)/per)} · map: dot = actor + facing, black = camera, red dashes = 180° line")
        for i, p in enumerate(PANELS[page:page + per]):
            ox, oy = 12 + (i % COLS)*CW, 40 + (i // COLS)*CH
            Q, cam = render_frame(cx, p, ox, oy); render_map(cx, p, Q, cam, ox + FW + 8, oy)
            cx.set_source_rgb(0, 0, 0); cx.select_font_face('DejaVu Sans', 0, 1); cx.set_font_size(13); cx.move_to(ox + FW + 8, oy + MAPW + 16)
            cx.show_text(f"{p['n']}  {p['size']} · {p['cam']['fov']}° · {p['move']}")
            cx.select_font_face('DejaVu Sans', 0, 0); cx.set_font_size(9.6)
            lines = wrap('"' + p['vo'] + '"', 34) + wrap(p['note'], 34)
            if p['cuts']: lines += wrap('CUT: ' + p['cuts'], 34)
            for k, l in enumerate(lines[:15]): cx.move_to(ox + FW + 8, oy + MAPW + 30 + k*11.5); cx.show_text(l)
        s.write_to_png(os.path.join(HERE, f'layout-p{page//per + 1}.png'))
    out = [dict(shot=p['n'], vo=p['vo'], size=p['size'], scene=p['scene'], opts=p['opts'],
               cast=[dict(who=c[0], pos=list(c[1]), yaw=c[2], scale=c[3], pose=c[4], face=c[5]) for c in p['cast']],
               props=p['extra'], camera=dict(pos=list(p['cam']['pos']), look=list(p['cam']['look']), vfov=p['cam']['fov'], roll=p['roll']),
               move=p['move'], cuts=p['cuts'], ncuts=p['opts'].get('nc', 2), note=p['note'], expect=expect(p)) for p in PANELS]
    json.dump(dict(units='studs, scene-local (x east = hero keel, bow +x, radially outward; y up, deck top 0; z north = across the gap to the sister); yaw 0 = facing north (+z)',
                   vfov='vertical field of view, degrees, 9:16 frame',
                   anchors={'DK*': 'origin = hero ship rail point abeam the HERO mark (hero ship centre (0,0,-10), 80x20, rail z=0); sister ship centre (0,0,16), rail z=6 (gap 6); water y=-7; spiral centre (-170,-7,-10)',
                            'times': 'DK dusk, DKN night (lanterns lit), DKM morning, DKD dawn (golden payoff), UW underwater'},
                   cuts_rule='punch-ins 15 % on the CAPS words of each VO line (cue times from cues.json); inserts/reverses as listed in cuts',
                   shots=out), open(os.path.join(HERE, 'layout.json'), 'w'), indent=1)
    print(len(PANELS), 'setups')
if __name__ == '__main__':
    if len(sys.argv) > 1: render_all([p for p in PANELS if p['n'] in [int(a) for a in sys.argv[1:]]], 'test.png')
    else: main()
