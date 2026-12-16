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

