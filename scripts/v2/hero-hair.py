# scripts/v2/hero-hair.py — HERO v2 hair (docs/hero/HERO_V2.md HEAD): authored ONCE in Blender by this script (farm: assets.yml
# `herohair`), exported as one GLB to avatar-style/hero/hero-hair.glb. Runs headless:
#   blender -b --factory-startup --python scripts/v2/hero-hair.py -- avatar-style/hero/hero-hair.glb [stats.json]
#   (or any python with the `bpy` wheel:  python scripts/v2/hero-hair.py -- out.glb)
# Coordinates are authored in the engine's head frame (studs, origin = head centre, +y up, +z = face front) and converted to
# Blender Z-up on the way in; the glTF exporter's +Y-up conversion brings them back. The kit (avatar-style/herohead.js) mounts
# the GLB on the head pivot with the HEAD5 scale cancelled, so 1 unit here = 1 stud.
# Two parts, two materials (V10: solid colours, no maps, no vertex colours):
#   hair_shell  #C9C5CC  base shell around the head under the brim (fills the gaps so no skin shows between clumps)
#   hair_clumps #F1EDF0  30–45 tapered, lens-section, curved + twisted, pointed clumps, subdivided once, smooth-shaded
# Deterministic: a fixed seed, no randomness from Blender.
import math, json, sys, random
import bpy, bmesh

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'avatar-style/hero/hero-hair.glb'
STATS = argv[1] if len(argv) > 1 else None

# ---- head (classic R6 lathe head in studs: avatar-style/body.js HEAD × body5 HEAD5) -------------------------------------------
HR, HH, RIM, D = .625, .58, .22, 1.1 / 1.25
S5 = (1.2 / 1.25, 1.2 / 1.16, 1.2 / 1.1)
HAT_Y0, HAT_RB, HAT_TILT = .45, .84, 7   # crown base y, radius, back tilt (deg) — must equal avatar-style/herohead.js HAT (tests/v2/herohead.test.js)

HAT_H, HAT_TAPER, HAT_N = .78, .2, 2.3

def crown_r(y):
    """crown radius at hat-frame height y (avatar-style/herohead.js crownProfile)."""
    if y <= HAT_Y0: return HAT_RB
    if y >= HAT_Y0 + HAT_H: return 0.0
    lo, hi = 0.0, 1.0
    for _ in range(30):
        m = (lo + hi) / 2; s_ = math.sin(m * math.pi / 2) ** (2 / HAT_N)
        if HAT_Y0 + HAT_H * s_ < y: lo = m
        else: hi = m
    c = math.cos(lo * math.pi / 2)
    return HAT_RB * (1 - HAT_TAPER * lo * lo) * c ** (2 / HAT_N)

def to_hat(p):
    t = math.radians(HAT_TILT); return [p[0], p[1] * math.cos(t) - p[2] * math.sin(t), p[1] * math.sin(t) + p[2] * math.cos(t)]
def from_hat(q):
    t = -math.radians(HAT_TILT); return [q[0], q[1] * math.cos(t) - q[2] * math.sin(t), q[1] * math.sin(t) + q[2] * math.cos(t)]

def in_crown(p, margin, band=.12):
    """pull a point above the crown base back inside the crown (radius − margin): hair never pokes through the hat."""
    q = to_hat(p)
    if q[1] < HAT_Y0 - band: return p          # the band just under the base too, so no clump edge cuts the corner at a seam groove
    r = math.hypot(q[0], q[2]); cr = max(.05, crown_r(max(q[1], HAT_Y0)) - margin)
    if r <= cr: return p
    k = cr / r; return from_hat([q[0] * k, q[1], q[2] * k])

def brim_y(ang):
    """height of the brim's outer edge seen at this angle (tilted hat): hair below it shows at eye level."""
    q = [math.sin(math.radians(ang)) * 1.2, HAT_Y0 - (1.2 - HAT_RB) * math.tan(math.radians(30)) - .05, math.cos(math.radians(ang)) * 1.2]
    return from_hat(q)[1]

def base_y(ang):
    """crown base height at this angle once the hat is tilted back (front higher, back lower)."""
    t = math.radians(HAT_TILT); return HAT_Y0 * math.cos(t) + HAT_RB * math.cos(math.radians(ang)) * math.sin(t)
def skull(ang, h, off=0.0):
    """Point + normal on the head (studs). ang: 0 = front (+z), 90 = +x; h in [-1, 1] (-1 jaw, 0 top of side, .5 rim end, 1 crown)."""
    a = math.radians(ang); s, c = math.sin(a), math.cos(a)
    if h <= 0: r, y, nr, ny = HR, (HH - RIM) + h * (2 * HH - RIM), 1.0, 0.0
    elif h <= .5:
        t = h / .5 * math.pi / 2; r = HR - RIM + RIM * math.cos(t); y = HH - RIM + RIM * math.sin(t); nr, ny = math.cos(t), math.sin(t)
    else:
        t = (h - .5) / .5; r = (HR - RIM) * (1 - t); y = HH; nr, ny = 0.0, 1.0
    p = [s * r * S5[0], y * S5[1], c * r * D * S5[2]]
    n = norm([s * nr / S5[0], ny / S5[1], c * nr / (D * S5[2])])
    return add(p, mul(n, off)), n

def h_at_y(y):
    """skull h for a head height y (studs) on the vertical side / rim."""
    yu = y / S5[1]
    if yu <= HH - RIM: return (yu - (HH - RIM)) / (2 * HH - RIM)
    return min(.5, math.asin(max(-1, min(1, (yu - (HH - RIM)) / RIM))) / (math.pi / 2) * .5)

# ---- tiny vector helpers --------------------------------------------------------------------------------------------------------
def add(a, b): return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
def sub(a, b): return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
def mul(a, k): return [a[0] * k, a[1] * k, a[2] * k]
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def norm(a):
    l = math.sqrt(dot(a, a)) or 1.0; return [a[0] / l, a[1] / l, a[2] / l]
def lerp(a, b, t): return [a[i] + (b[i] - a[i]) * t for i in range(3)]
def bez(p0, p1, p2, p3, t):
    u = 1 - t; return [u ** 3 * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t ** 3 * p3[i] for i in range(3)]
def B(p): return (p[0], -p[2], p[1])     # engine (y-up, +z front) → Blender (z-up, -y front)

# ---- base shell -----------------------------------------------------------------------------------------------------------------
# a puffed helmet: hugs the skull at its lower edge, swells out to just inside the crown under the brim (the mop's volume)
def shell_bottom(ang):
    """lowest y of the shell at this angle: under the fringe at the front, over the temples, cheek at the sides, nape at the back."""
    a = abs(((ang + 180) % 360) - 180)
    if a <= 22: return .26
    if a <= 80: t = (a - 22) / 58; return .26 + (-.14 - .26) * min(1, t * 2.3)
    t = (a - 80) / 24; return -.14 + (-.31 + .14) * min(1, t)

def puff(ang, y):
    """outward offset of the hair volume at this angle / height (0 at the shell's lower edge → near the crown radius at the brim)."""
    a = abs(((ang + 180) % 360) - 180) / 180          # 0 front … 1 back
    yb = shell_bottom(ang); t = max(0, min(1, (y - yb) / max(.05, base_y(ang) - .02 - yb)))
    top = .16 + .14 * min(1, a * 2.2)                  # front: a flatter fringe base; sides / back: the big mop
    return .03 + top * (t * t * (3 - 2 * t)) ** .8

def shell_pt(ang, y, extra=0.0):
    h = h_at_y(min(y, .55)); p, n = skull(ang, h, 0)
    if y > .55: p[1] = y
    return add(p, mul(n, puff(ang, y) + extra)), n

def build_shell(bm):
    NA, NV = 16, 8
    rows = []
    for j in range(NV + 1):
        row = []
        for i in range(NA):
            ang = i * 360 / NA; yb = shell_bottom(ang)
            y = yb + (base_y(ang) + .12 - yb) * (j / NV) ** .9
            row.append(bm.verts.new(B(in_crown(shell_pt(ang, y)[0], .2, .0))))   # leaves room for the clumps under the crown
        rows.append(row)
    top = bm.verts.new(B([0, HAT_Y0 + .22, 0]))
    for j in range(NV):
        for i in range(NA):
            bm.faces.new((rows[j][i], rows[j][(i + 1) % NA], rows[j + 1][(i + 1) % NA], rows[j + 1][i]))
    for i in range(NA): bm.faces.new((rows[NV][i], rows[NV][(i + 1) % NA], top))

# ---- clumps ---------------------------------------------------------------------------------------------------------------------
# one clump = a lens section (4 verts: two sharp side edges, a round back and front once subdivided) swept along a spine that
# FOLLOWS the hair volume (shell_pt): root sunk inside the shell under the crown, lifting off it by half its thickness + `bulge`
# through the middle (layered on top of the shell, never swallowed), then down to the tip (+ out_tip outward, dx_tip sideways);
# wide through the middle, tapering late to a pointed tip, slightly twisted.
def clump(bm, spine, W, TH, twist=0.0, segs=3):
    rings, prev_side = [], None
    for k in range(segs + 1):
        t = k / (segs + .7)
        c, nrm0 = spine(t); c2, _ = spine(min(1, t + .03)); c1, _ = spine(max(0, t - .03))
        tang = norm(sub(c2, c1))
        nrm = norm(sub(nrm0, mul(tang, dot(nrm0, tang))))
        side = norm(cross(tang, nrm))
        if prev_side is not None and dot(side, prev_side) < 0: side = mul(side, -1)
        prev_side = side
        tw = math.radians(twist) * t
        sd = add(mul(side, math.cos(tw)), mul(nrm, math.sin(tw)))
        nd = add(mul(nrm, math.cos(tw)), mul(side, -math.sin(tw)))
        w = W * .5 * ((.7 + .3 * t / .55) if t < .55 else (1 - (t - .55) / .45) ** .6)   # widest where it shows (below the brim), then a late point
        th = TH * .5 * (1 - .5 * t)
        ring = [in_crown(q, .04) for q in (add(c, mul(sd, w)), add(c, mul(nd, th)), add(c, mul(sd, -w)), add(c, mul(nd, -th * .6)))]
        rings.append([bm.verts.new(B(p)) for p in ring])
    tv = bm.verts.new(B(spine(1)[0]))
    for k in range(segs):
        for i in range(4):
            a, b = rings[k][i], rings[k][(i + 1) % 4]; c, d = rings[k + 1][(i + 1) % 4], rings[k + 1][i]
            bm.faces.new((a, b, c, d))
    for i in range(4): bm.faces.new((rings[segs][i], rings[segs][(i + 1) % 4], tv))

R = random.Random(41)
def jit(a): return (R.random() * 2 - 1) * a

CLUMPS = []   # (group, kwargs)
def add_clump(group, ang, y_root, y_tip, W, TH, sink=.04, dx_tip=0.0, out_tip=0.0, bulge=.05, twist=0.0, segs=3):
    """y_root is relative to the crown base at this angle (0 = at the base, < 0 below it); y_tip absolute (studs)."""
    yr = base_y(ang) + y_root; dang = math.degrees(dx_tip / .62)
    def spine(t):
        y = yr + (y_tip - yr) * t; a = ang + dang * t ** 1.4
        off = -sink * (1 - t) ** 2 + (TH * .45 + bulge) * math.sin(math.pi * min(1, t * 1.15)) ** .7 * (1 - .4 * t) + out_tip * t * t
        p, n = shell_pt(a, max(-.55, y), off)
        if y < -.55: p[1] = y
        return in_crown(p, TH * .5 + .02), n
    CLUMPS.append((group, dict(spine=spine, W=W, TH=TH, twist=twist, segs=segs)))

def design():
    under = lambda ang, dy=.05: brim_y(ang) + dy - base_y(ang)        # y_root (relative) just behind the brim edge
    # 1. back: 4 long wide locks from inside the crown to the nape (the volume), then the visible layer: 6 wide locks rooted
    #    just behind the brim edge, pointed tips flaring a little
    for i, ang in enumerate((128, 162, 198, 232)):
        add_clump('back', ang + jit(4), 0, -.38 + jit(.03), .72, .2, out_tip=.06, bulge=.03, twist=jit(25))
    for i, ang in enumerate(range(115, 246, 26)):
        add_clump('back', ang + jit(5), under(ang, .1), -.30 + jit(.03) - (.05 if i % 2 else 0), .50, .16, sink=.03, out_tip=.12, bulge=.07, twist=jit(30), segs=2)
    # 2. sides: 2 long wings to the jaw, 2 face-framing locks over the temples, 3 wide under-brim locks flaring out
    for s in (-1, 1):
        for ang, yt in ((76, -.22), (100, -.27)):
            add_clump('side', s * (ang + jit(3)), 0, yt + jit(.03), .64, .2, out_tip=.16, bulge=.04, twist=s * jit(20))
        add_clump('side', s * 44, 0, -.10, .44, .17, out_tip=.06, bulge=.04, twist=s * 12)
        add_clump('side', s * 57, 0, -.17, .46, .17, out_tip=.09, bulge=.04, twist=s * -10)
        for ang, yt in ((70, -.10), (88, -.16), (106, -.20)):
            add_clump('side', s * (ang + jit(4)), under(ang), yt + jit(.03), .46, .15, sink=.03, out_tip=.2, bulge=.08, twist=s * (15 + jit(15)), segs=2)
    # 3. fringe: thick locks from under the brim to just above the eyes (eye top y .125 → tips y ≥ .13), uneven; a short layer
    #    under the brim edge; two locks crossing toward the centre, their tips between the eyes (x ≈ 0), never over them
    for ang, yt, w in ((-31, .07, .48), (-14, .135, .48), (2, .14, .48), (18, .145, .48), (32, .08, .46)):
        add_clump('fringe', ang + jit(2), 0, yt + jit(.008), w, .17, out_tip=.03, bulge=.04, twist=jit(15))
    for ang, yt, w in ((-23, .19, .38), (9, .20, .38)):
        add_clump('fringe', ang + jit(2), under(ang, .03), yt, w, .13, sink=.03, out_tip=.07, bulge=.06, twist=jit(20), segs=2)
    add_clump('fringe', -16, under(-16, .03), .11, .26, .11, sink=.03, out_tip=.06, dx_tip=.15, bulge=.06, twist=25, segs=2)    # crossing: tip between the eyes
    add_clump('fringe', 13, under(13, .03), .14, .26, .10, sink=.03, out_tip=.07, dx_tip=-.12, bulge=.06, twist=-25, segs=2)
    # 4. short flicks out at the sides under the brim
    for s in (-1, 1):
        add_clump('flick', s * (128 + jit(3)), under(128), -.12, .28, .1, sink=.03, out_tip=.26, bulge=.10, twist=s * 30, segs=2)

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    design()
    def mesh_obj(name, fill, colour, subsurf):
        bm = bmesh.new(); fill(bm)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = True
        ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
        mat = bpy.data.materials.new(name); mat.diffuse_color = (*srgb_lin(colour), 1); mat.roughness = .58; mat.metallic = 0
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        if bsdf: bsdf.inputs['Base Color'].default_value = (*srgb_lin(colour), 1); bsdf.inputs['Roughness'].default_value = .58; bsdf.inputs['Metallic'].default_value = 0
        me.materials.append(mat)
        if subsurf:
            m = ob.modifiers.new('subsurf', 'SUBSURF'); m.levels = 1; m.render_levels = 1
        return ob
    shell = mesh_obj('hair_shell', build_shell, '#C9C5CC', False)
    shell.data.materials[0].use_backface_culling = False
    def fill_clumps(bm):
        for _, kw in CLUMPS: clump(bm, **kw)
    clumps = mesh_obj('hair_clumps', fill_clumps, '#F1EDF0', True)
    # apply the subdivision so the GLB carries the final mesh (and the triangle count is measured on it)
    dg = bpy.context.evaluated_depsgraph_get(); tris = {}
    for ob in (shell, clumps):
        ev = ob.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev)
        ob.modifiers.clear(); old = ob.data; ob.data = me; me.materials.clear(); me.materials.append(old.materials[0])
        me.calc_loop_triangles(); tris[ob.name] = len(me.loop_triangles)
    for ob in bpy.context.scene.objects: ob.select_set(ob.name in ('hair_shell', 'hair_clumps'))
    kw = dict(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_texcoords=False, export_materials='EXPORT')
    try: bpy.ops.export_scene.gltf(**kw)
    except TypeError: kw.pop('export_texcoords'); bpy.ops.export_scene.gltf(**kw)
    groups = {}
    for g, _ in CLUMPS: groups[g] = groups.get(g, 0) + 1
    st = {'blender': bpy.app.version_string, 'clumps': len(CLUMPS), 'groups': groups, 'triangles': tris, 'total': sum(tris.values()), 'out': OUT}
    print('hero-hair', json.dumps(st))
    if STATS: json.dump(st, open(STATS, 'w'), indent=1)

def srgb_lin(hexs):
    v = [int(hexs[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in v)

main()
