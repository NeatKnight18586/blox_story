# brute-force composition: camera pos + look so named points land at screen targets (fractions of the 9:16 frame). Coarse grid, then refine.
import math, itertools
def _score(pos, aaz, el, pts, targets, fov, roll, face):
    a, e = math.radians(aaz), math.radians(el)
    look = (pos[0] + 50*math.sin(a)*math.cos(e), pos[1] + 50*math.sin(e), pos[2] + 50*math.cos(a)*math.cos(e))
    c = Cam(pos, look, fov, roll); err = 0
    for k, q in pts.items():
        r = c.proj(q)
        if not r: return 99, look
        tx, ty = targets[k]; err += (r[0]/FW - tx)**2 + (r[1]/FH - ty)**2
    if face:
        yaw, hp = face; fwd = (math.sin(math.radians(yaw)), 0, math.cos(math.radians(yaw)))
        if dot(fwd, norm(sub(pos, hp))) < 0.3: err += 1
    return err, look
def compose(pts, targets, pivot, azs, dists, heights, fov, roll=0, face=None):
    best = (1e9,)
    for az, d, h in itertools.product(azs, dists, heights):
        pos = (pivot[0] + d*math.sin(math.radians(az)), h, pivot[2] + d*math.cos(math.radians(az)))
        base = math.degrees(math.atan2(pivot[0] - pos[0], pivot[2] - pos[2]))
        for daz in range(-40, 41, 2):
            for el in range(-20, 40, 2):
                err, look = _score(pos, base + daz, el, pts, targets, fov, roll, face)
                if err < best[0]: best = (err, pos, base + daz, el)
    err, pos, aaz, el = best
    for it in range(3):
        for dx, dy, dz in itertools.product((-0.8, 0, 0.8), (-0.4, 0, 0.4), (-0.8, 0, 0.8)):
            p2 = (pos[0] + dx, pos[1] + dy, pos[2] + dz)
            for da in (-1.5, -0.5, 0, 0.5, 1.5):
                for de in (-1.5, -0.5, 0, 0.5, 1.5):
                    e2, _ = _score(p2, aaz + da, el + de, pts, targets, fov, roll, face)
                    if e2 < err: err, pos, aaz, el = e2, p2, aaz + da, el + de
    _, look = _score(pos, aaz, el, pts, targets, fov, roll, face)
    return err, tuple(round(v, 2) for v in pos), tuple(round(v, 2) for v in look)
