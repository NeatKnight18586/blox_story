# numeric check per setup: head x,y (0..1 of frame), head height %, face toward camera (dot), camera clearance info
import sys, math
__file__ = __import__('os').path.abspath('layout.py')
exec(open(__file__).read().split("if __name__")[0])
POI = {1: [('armTip', (70, 34, 50)), ('armBase', (76, -17, 54))], 25: [('tentTip', (29.5, 3.6, 3.0))], 23: [('eye', (29.5, -20.2, 2.7))], 24: [('eye', (10, -70, 10)), ('heroHull', (0, -9.5, -10))]}
sel = [int(a) for a in sys.argv[1:]] or [p['n'] for p in PANELS]
for p in PANELS:
    if p['n'] not in sel: continue
    c = Cam(tuple(p['cam']['pos']), tuple(p['cam']['look']), p['cam']['fov'], p['roll'])
    out = []
    for (who, pos, yaw, sc, pose, face) in p['cast']:
        hy = (4.6 - (1 if pose in ('sit', 'kneel') else 0))*sc
        h = add(pos, (0, hy, 0)); a = c.proj(add(h, (0, 0.6*sc, 0))); b = c.proj(add(h, (0, -0.6*sc, 0)))
        if not a or not b: out.append(f"{who}:BEHIND"); continue
        fx, fy = (a[0] + b[0])/2/FW, (a[1] + b[1])/2/FH; hh = (b[1] - a[1])/FH
        fwd = (math.sin(math.radians(yaw)), 0, math.cos(math.radians(yaw))); tc = norm(sub(c.pos, h)); fd = dot(fwd, tc)
        inside = 0 <= fx <= 1 and 0 <= fy <= 1
        out.append(f"{who}:({fx:.2f},{fy:.2f}) head {hh*100:.0f}% face {fd:+.2f}{'' if inside else ' OUT'}")
    for name, q in POI.get(p['n'], []):
        r = c.proj(q); out.append(f"{name}:" + (f"({r[0]/FW:.2f},{r[1]/FH:.2f})" if r else "BEHIND"))
    print(p['n'], p['size'], ' | '.join(out))
