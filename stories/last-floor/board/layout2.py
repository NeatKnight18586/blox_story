# THE LAST FLOOR — layout board v2 (2026-12-16): drawn ON THE REAL WORLD (world.json, exported from the engine by scripts/v2/lf-world-export.js).
# Same camera maths and fields as v1 (layout.py: three.js-identical projection, vfov vertical, 9:16). New in v2:
#  - sets / stalk / decks / crowds come from world.json (scene-local board studs), not from a hand-made toy copy;
#    exception: the Roots square dressing (stalls, cart, photo wall, hay, square crowd) is drawn from the dress.js formulas (v1 roots(),
#    matched 4a on the reel) because the RT export's 400-box cap kept only the town copies;
#  - the giant is drawn from world.json LF.giant boxes (hug / wave);
#  - every shot carries `beats` (one setup -> several cuts: punch / pose / face / angle change on a spoken word) and `expect` boxes
#    (normalized 9:16 screen boxes of the key subjects) computed here by projecting the same figures the engine places.
# Rules: docs/CAMERA.md (Gneef lens: vfov 65-80, 4-8 studs, camera 1.5-3 studs high; dense place behind every person), docs/STORYBOARD.md,
#        stories/last-floor/board/DIRECTING.md.
# Usage: python3 layout2.py            -> layout2.json + layout2-p1..N.png
#        python3 layout2.py 1 2 3      -> test2.png
import json, math, os, random, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
sys.argv_saved = sys.argv; sys.argv = [sys.argv[0]]
import layout as L                                   # v1 maths, figures, roots() dressing, fonts (its main() is not run on import)
sys.argv = sys.argv_saved
from layout import add, sub, mul, dot, cross, norm, roty, box, r6, crowd, roots, Cam, FW, FH, SS, MAPW, FONT_B, FONT_T, FONT_S, wrap

W = json.load(open(os.path.join(HERE, 'world.json')))
SC = W['scenes']
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16)/255 for i in (0, 2, 4))
BARK = (0.42, 0.45, 0.30)

def stalk_geo(s, y0, y1):
    st = s['stalk']; az = st['az']; rows = [r for r in st['rows'] if y0 - 8 <= r['y'] <= y1 + 8]; Q = []
    n = len(az)
    for ra, rb in zip(rows, rows[1:]):
        ctr = (ra['c'][0], (ra['y'] + rb['y'])/2, ra['c'][1])
        for i in range(n):
            j = (i + 1) % n
            P = lambda r, k: (r['out'][k]*math.sin(math.radians(az[k])), r['y'], r['out'][k]*math.cos(math.radians(az[k])))
            sh = 0.78 + 0.22*math.cos(math.radians(az[i] - 200))
            col = tuple(c*sh*(0.92 if (i + int(ra['y']//8)) % 3 == 0 else 1) for c in BARK)
            Q.append((([P(ra, i), P(ra, j), P(rb, j), P(rb, i)]), col, ctr))
    if rows and rows[-1]['y'] >= y1 - 8 and rows[-1]['y'] < 1200 and s is SC.get('LF'):
        pass
    return Q

def deck_geo(d, col=(0.93, 0.90, 0.82)):
    out = d['outline']; cx = sum(p[0] for p in out)/len(out); cz = sum(p[1] for p in out)/len(out)
    top, bot = d['top'], d['bottom']; Q = []; ctr = (cx, (top + bot)/2, cz)
    for a, b in zip(out, out[1:] + out[:1]):
        Q.append(([(cx, top, cz), (a[0], top, a[1]), (b[0], top, b[1])], col, (cx, top - 1, cz)))
        Q.append(([(a[0], top, a[1]), (a[0], top - 6, a[1]), (b[0], top - 6, b[1]), (b[0], top, b[1])], tuple(c*0.85 for c in col), ctr))
    return Q

def person_geo(b, seed):
    rr = random.Random(seed); y = b['c'][1] - b['s'][1]/2; yaw = b['yaw']
    return crowd([(b['c'][0], y, b['c'][2], yaw)], seed)

def giant_geo(pose):
    g = SC['LF']['giant']; P = g['poses'][pose]; Q = []
    skin, coat, hair, sleeve = (0.66, 0.46, 0.34), (0.40, 0.30, 0.20), (0.70, 0.70, 0.68), (0.42, 0.48, 0.30)
    hd = P['head']['c']
    Q += box((0, 0, 0), (46, 70, 30), coat, 0, (hd[0], hd[1] - 52, hd[2] + 14))         # torso (approx: behind the arms, under the head)
    Q += box((0, 0, 0), (40, 80, 26), (0.30, 0.34, 0.42), 0, (hd[0], hd[1] - 128, hd[2] + 16))  # legs down into the cloud
    for k, col in (('armL', sleeve), ('armR', sleeve), ('handL', skin), ('handR', skin), ('head', skin), ('beard', hair)):
        b = P[k]; Q += box((0, 0, 0), b['s'], col, 0, tuple(b['c']))
    return Q

def scene_geo(p):
    sc = p['scene']; s = SC[sc]; cy = p['cam']['pos'][1]; Q = []
    y0, y1 = cy - 420, cy + 420
    Q += stalk_geo(s, y0, y1)
    for d in s['decks']:
        if y0 - 60 < d['top'] < y1 + 60: Q += deck_geo(d)
    rr = 0
    for b in s['boxes'] + s['leaves']:
        if not (y0 - 80 < b['c'][1] < y1 + 80): continue
        if math.dist(b['c'], p['cam']['pos']) > 900: continue
        if b['kind'] in ('crowd', 'person'):
            if b['kind'] == 'person': continue
            rr += 1; Q += person_geo(b, rr); continue
        col = hexc(b.get('colour', '#888888'))
        if b['kind'] == 'leaf': col = (0.36, 0.55, 0.24)
        if sc == 'TI-gold' and b['name'].startswith('roblox-prop:11882184982'): col = (0.86, 0.72, 0.42)
        Q += box((0, 0, 0), b['s'], col, b.get('yaw', 0), tuple(b['c']))
    if sc in ('RT', 'SK') and cy < 120: Q += roots('empty' not in p['props'])
    if sc == 'LF':
        Q += L.annulus(0.0, 0, 170, 0.5, (0.97, 0.97, 0.99), (0.9, 0.9, 0.94), 40)          # the Last Floor cloud top (hero marks stand at y 0, as v1 / reel 41)
        Q += giant_geo(p.get('giant', 'hug'))
    for pr in p['props']:
        if isinstance(pr, dict): Q += PROPGEO.get(pr['kind'], lambda q: [])(pr)
    return Q

def _ladder(pr):
    x, y, z = pr['pos']; yaw = pr.get('yaw', 0); Q = []
    for sx in (-0.85, 0.85): Q += box((sx, 7, 0), (0.28, 14, 0.28), (0.54, 0.42, 0.27), yaw, (x, y, z))
    for k in range(12): Q += box((0, 0.8 + k*1.1, 0), (1.9, 0.2, 0.2), (0.54, 0.42, 0.27), yaw, (x, y, z))
    return Q
PROPGEO = {'ladder': _ladder,
           'plank': lambda pr: box((0, 0, 0), (2.2, 0.35, 12), (0.31, 0.50, 0.70), pr.get('yaw', 0), tuple(pr['pos'])),
           'balloons': lambda pr: [q for k in range(5) for q in box((0, 0, 0), (1.7, 1.9, 1.7), hexc(['#f2c94c', '#6fb7e8', '#8fd3a8', '#b9a3e3', '#f4a261'][k]), 0, add(tuple(pr['pos']), ((k - 2)*1.1, 6.5 + (k % 2)*0.9, 0)))],
           'notches': lambda pr: [q for k in range(9) for q in box((0, 0, 0), (1.1, 0.42, 0.5), (0.23, 0.16, 0.11), pr.get('yaw', 0), add(tuple(pr['pos']), ((k % 2 - 0.5)*0.7, k*1.5, 0)))],
           'tub': lambda pr: []}

SKY = {'RT': ((0.58, 0.76, 0.95), (0.95, 0.88, 0.72)), 'SK': ((0.50, 0.70, 0.94), (0.92, 0.90, 0.84)), 'TI-mist': ((0.70, 0.75, 0.80), (0.86, 0.87, 0.88)),
       'TI-rain': ((0.58, 0.62, 0.68), (0.76, 0.78, 0.80)), 'TI-white': ((0.56, 0.74, 0.95), (0.92, 0.93, 0.95)), 'TI-gold': ((0.52, 0.70, 0.94), (0.98, 0.86, 0.62)),
       'LF': ((0.40, 0.62, 0.92), (0.98, 0.90, 0.72))}
GROUND = {'RT': (0.46, 0.56, 0.34), 'SK': (0.46, 0.56, 0.34)}

def figure_pts(who, pos, yaw, sc, pose):
    Q = r6(who, pos, yaw, sc, pose, 'open'); return [v for pts, _, _ in Q for v in pts]

def render(img, p, ox, oy):
    L.FACES = []
    Q = scene_geo(p)
    for c in p['cast']: Q += r6(c[0], c[1], c[2], c[3], c[4], c[5])
    cam = Cam(tuple(p['cam']['pos']), tuple(p['cam']['look']), p['cam']['fov'], p['cam'].get('roll', 0))
    Wd, Hd = FW*SS, FH*SS; fr = Image.new('RGB', (Wd, Hd)); d = ImageDraw.Draw(fr)
    top, bot = SKY[p['scene']]
    for yy in range(Hd):
        t = yy/Hd; d.line([(0, yy), (Wd, yy)], fill=tuple(int(255*(top[k]*(1 - t) + bot[k]*t)) for k in range(3)))
    if p['scene'] in GROUND:
        fwd = norm((cam.f[0], 0, cam.f[2])) if abs(cam.f[1]) < 0.999 else (0, 0, 1); hp = cam.proj(add(add(cam.pos, mul(fwd, 60000)), (0, -cam.pos[1], 0)))
        g = tuple(int(255*c) for c in GROUND[p['scene']])
        if hp is not None and hp[1]*SS < Hd: d.rectangle([0, max(0, hp[1]*SS), Wd, Hd], fill=g)
        elif hp is None and cam.f[1] < -0.3: d.rectangle([0, 0, Wd, Hd], fill=g)
    faces = []
    for pts, col, ctr in Q:
        if len(pts) < 3: continue
        n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))
        if dot(n, n) < 1e-12 and len(pts) > 3: n = cross(sub(pts[2], pts[0]), sub(pts[3], pts[0]))
        cen = tuple(sum(v[k] for v in pts)/len(pts) for k in range(3))
        if dot(n, sub(cen, ctr)) < 0: n = mul(n, -1)
        if dot(n, sub(cam.pos, cen)) <= 0: continue
        pr = [cam.proj(v) for v in pts]
        if any(q is None for q in pr): continue
        if all(q[0] < -60 or q[0] > FW + 60 for q in pr) or all(q[1] < -60 or q[1] > FH + 60 for q in pr): continue
        faces.append((min(q[2] for q in pr)*0.35 + sum(q[2] for q in pr)/len(pr)*0.65, pr, col))
    faces.sort(key=lambda t: -t[0])
    haze = (0.86, 0.90, 0.95)
    for z, pr, col in faces:
        k = min(0.5, max(0, (z - 300)/2600)); col = tuple(c*(1 - k) + h*k for c, h in zip(col, haze))
        d.polygon([(q[0]*SS, q[1]*SS) for q in pr], fill=tuple(int(255*min(1, c)) for c in col), outline=(0, 0, 0) if z < 40 else None)
    # faces (eyes + mouth) as v1
    for (who, hc, yaw, sc, kind) in L.FACES:
        fwdv = (math.sin(math.radians(yaw)), 0, math.cos(math.radians(yaw)))
        if dot(fwdv, norm(sub(cam.pos, hc))) < 0.15: continue
        rt = (math.cos(math.radians(yaw)), 0, -math.sin(math.radians(yaw))); fc = add(hc, mul(fwdv, 0.62*sc))
        Pp = lambda dx, dy: cam.proj(add(add(fc, mul(rt, dx*sc)), (0, dy*sc, 0)))
        le, re = Pp(-0.24, 0.1), Pp(0.24, 0.1)
        if not le or not re: continue
        es = max(0.8, abs(re[0] - le[0])*0.22)*SS
        for e in (le, re):
            ex, ey = e[0]*SS, e[1]*SS
            if kind == 'closed': d.line([(ex - es, ey), (ex + es, ey)], fill=(20, 20, 20), width=max(1, int(es*0.5)))
            elif kind in ('scared', 'wide', 'yell'): d.ellipse([ex - es*1.25, ey - es*1.25, ex + es*1.25, ey + es*1.25], fill=(255, 255, 255)); d.ellipse([ex - es*0.55, ey - es*0.55, ex + es*0.55, ey + es*0.55], fill=(12, 12, 12))
            else: d.ellipse([ex - es*0.6, ey - es*0.6, ex + es*0.6, ey + es*0.6], fill=(20, 20, 20))
        m = Pp(0, -0.22)
        if m:
            mx, my = m[0]*SS, m[1]*SS; w = es*1.6
            if kind in ('smile', 'happy', 'smug', 'calm'): d.arc([mx - w, my - w*1.4, mx + w, my + w*0.6], 25, 155, fill=(20, 20, 20), width=max(1, int(es*0.45)))
            elif kind == 'sad': d.arc([mx - w*0.8, my + w*0.1, mx + w*0.8, my + w*1.7], 205, 335, fill=(20, 20, 20), width=max(1, int(es*0.45)))
            elif kind in ('yell', 'scared', 'wide'): d.ellipse([mx - es*0.7, my - es*0.7, mx + es*0.7, my + es*0.7], fill=(20, 20, 20))
            else: d.line([(mx - w*0.6, my), (mx + w*0.6, my)], fill=(20, 20, 20), width=max(1, int(es*0.45)))
    # Shorts UI safe zone (bottom 20 %, right 15 %) as a faint mask + thirds
    ov = Image.new('RGBA', (Wd, Hd), (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
    od.rectangle([0, int(Hd*0.8), Wd, Hd], fill=(0, 0, 0, 38)); od.rectangle([int(Wd*0.85), 0, Wd, int(Hd*0.8)], fill=(0, 0, 0, 28))
    fr = Image.alpha_composite(fr.convert('RGBA'), ov).convert('RGB'); d = ImageDraw.Draw(fr)
    for k in (1, 2):
        d.line([(Wd*k/3, 0), (Wd*k/3, Hd)], fill=(255, 255, 255), width=1); d.line([(0, Hd*k/3), (Wd, Hd*k/3)], fill=(255, 255, 255), width=1)
    for e in p.get('expect', []):
        x, y, w, h = e['box']; d.rectangle([x*Wd, y*Hd, (x + w)*Wd, (y + h)*Hd], outline=(255, 210, 0), width=3)
    fr = fr.resize((FW, FH), Image.LANCZOS); img.paste(fr, (ox, oy))
    ImageDraw.Draw(img).rectangle([ox, oy, ox + FW, oy + FH], outline=(0, 0, 0), width=2)
    return cam

# ---------------- expect boxes (normalized screen boxes of the key subjects) ----------------
def expect_of(p):
    cam = Cam(tuple(p['cam']['pos']), tuple(p['cam']['look']), p['cam']['fov'], p['cam'].get('roll', 0)); out = []
    def boxof(pts, id_, mv=0.6):
        pr = [cam.proj(v) for v in pts]; pr = [q for q in pr if q]
        if not pr: return
        x0, x1 = max(0, min(q[0] for q in pr)), min(FW, max(q[0] for q in pr)); y0, y1 = max(0, min(q[1] for q in pr)), min(FH, max(q[1] for q in pr))
        if x1 - x0 < 2 or y1 - y0 < 2: return
        out.append(dict(id=id_, box=[round(x0/FW, 3), round(y0/FH, 3), round((x1 - x0)/FW, 3), round((y1 - y0)/FH, 3)], minVisible=mv))
    for c in p['cast']:
        if c[0] in p.get('key', [c[0] for c in p['cast'] if c[0] != 'town']):
            boxof(figure_pts(c[0], c[1], c[2], c[3], c[4]), c[0], p.get('minVis', {}).get(c[0], 0.6))
    if p['scene'] == 'LF' and 'giant' in p.get('key', []):
        g = SC['LF']['giant']['poses'][p.get('giant', 'hug')]
        for part, id_ in (('head', 'giant.head'),):
            b = g[part]; pts = [(b['c'][0] + dx*b['s'][0]/2, b['c'][1] + dy*b['s'][1]/2, b['c'][2] + dz*b['s'][2]/2) for dx in (-1, 1) for dy in (-1, 1) for dz in (-1, 1)]
            boxof(pts, id_, 0.5)
    return out

# ---------------- camera helpers ----------------
def aim(t, dist, az, elev, fov, roll=0, lookdy=0.0):
    a, e = math.radians(az), math.radians(elev)
    pos = (t[0] + dist*math.sin(a)*math.cos(e), t[1] + dist*math.sin(e), t[2] + dist*math.cos(a)*math.cos(e))
    return dict(pos=tuple(round(v, 2) for v in pos), look=(round(t[0], 2), round(t[1] + lookdy, 2), round(t[2], 2)), fov=fov, roll=roll)
def C(pos, look, fov, roll=0): return dict(pos=tuple(round(v, 2) for v in pos), look=tuple(round(v, 2) for v in look), fov=fov, roll=roll)
def polar(r, az, y=0): t = math.radians(az); return (round(r*math.sin(t), 2), y, round(r*math.cos(t), 2))
def bark(scene, y, az, off=1.2):
    st = SC[scene]['stalk']; rows = st['rows']; r = min(rows, key=lambda q: abs(q['y'] - y)); azs = st['az']
    i = int((az % 360)//15); j = (i + 1) % 24; t = (az % 360 - azs[i])/15; o = r['out'][i]*(1 - t) + r['out'][j]*t + off
    return polar(o, az, y)
def faceaz(frm, to): return round(math.degrees(math.atan2(to[0] - frm[0], to[2] - frm[2])) % 360, 1)

PANELS = []
def shot(n, rows, vo, scene, cast, cam, size, move='push in', beats=(), note='', props=(), key=None, giant='hug', clear=40, state=None, minVis=None):
    def fy(c):                                   # yaw 'cam' / 'cam+25' / 'cam-25' = face the camera (3/4 by the offset)
        if isinstance(c[2], str):
            off = float(c[2][3:] or 0); c = (c[0], c[1], round((faceaz(c[1], cam['pos']) + off) % 360, 1)) + tuple(c[3:])
        return tuple(c)
    cast = [fy(c) for c in cast]
    PANELS.append(dict(n=n, rows=rows, vo=vo, scene=scene, cast=[tuple(c) for c in cast], cam=cam, size=size, move=move, beats=list(beats), note=note,
                       props=list(props), key=key if key is not None else [c[0] for c in cast if c[0] != 'town'], giant=giant, clear=clear, state=state, minVis=minVis or {}))

exec(open(os.path.join(HERE, 'shots2.py')).read())

def caption(img, p, ox, oy):
    d = ImageDraw.Draw(img)
    d.text((ox, oy), f"{p['n']}  {p['size']} · {p['cam']['fov']}° · {p['move']}" + (f" · roll {p['cam']['roll']}°" if p['cam'].get('roll') else ''), fill=(0, 0, 0), font=FONT_B)
    bl = ' / '.join(f"{b['word'].upper()}: {b['do']}" for b in p['beats'])
    lines = wrap('"' + p['vo'] + '"', 34) + wrap(p['note'], 34) + (wrap('BEATS ' + bl, 34) if bl else [])
    for k, l in enumerate(lines[:17]): d.text((ox, oy + 16 + k*11.5), l, fill=(0, 0, 0), font=FONT_S)

def render_map(img, p, cam, ox, oy):
    S = MAPW; m = Image.new('RGB', (S, S), (247, 247, 242)); d = ImageDraw.Draw(m)
    pts = [p['cam']['pos'], p['cam']['look']] + [c[1] for c in p['cast']]
    cxm = sum(q[0] for q in pts)/len(pts); czm = sum(q[2] for q in pts)/len(pts)
    span = max(140, max(max(abs(q[0] - cxm), abs(q[2] - czm)) for q in pts)*2.6)
    M = lambda x, z: (S/2 + (x - cxm)/span*S, S/2 - (z - czm)/span*S)
    s = SC[p['scene']]; cy = p['cam']['pos'][1]
    for b in s['boxes'] + s['leaves']:
        if abs(b['c'][1] - cy) > 60: continue
        cx_, cz_ = b['c'][0], b['c'][2]; hx, hz = b['s'][0]/2, b['s'][2]/2; a = math.radians(b.get('yaw', 0))
        cs = [(cx_ + x*math.cos(a) + z*math.sin(a), cz_ - x*math.sin(a) + z*math.cos(a)) for x, z in ((-hx, -hz), (hx, -hz), (hx, hz), (-hx, hz))]
        d.polygon([M(*q) for q in cs], fill={'crowd': (230, 120, 120), 'leaf': (150, 200, 120)}.get(b['kind'], (190, 180, 165)))
    rows = s['stalk']['rows']; r = min(rows, key=lambda q: abs(q['y'] - cy)); az = s['stalk']['az']
    d.polygon([M(o*math.sin(math.radians(a)), o*math.cos(math.radians(a))) for o, a in zip(r['out'], az)], fill=(90, 120, 70))
    COL = {'hero': (220, 46, 40), 'crest': (90, 140, 90), 'mom': (80, 170, 160), 'dad': (170, 150, 100), 'goldkid': (220, 150, 170), 'new13': (120, 140, 80), 'town': (120, 120, 120)}
    for (who, pos, yaw, sc, pose, face) in p['cast']:
        x, y = M(pos[0], pos[2]); rr = 4; c = COL.get(who, (100, 100, 100))
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=c); d.line([(x, y), (x + math.sin(math.radians(yaw))*10, y - math.cos(math.radians(yaw))*10)], fill=c, width=2)
    c0 = M(p['cam']['pos'][0], p['cam']['pos'][2]); f = cam.f; dd = norm((f[0], 0, f[2])) if abs(f[1]) < 0.999 else (0, 0, 1)
    ang = math.atan2(-dd[2], dd[0]); hf = math.atan(cam.th)
    d.polygon([c0, (c0[0] + math.cos(ang - hf)*S, c0[1] + math.sin(ang - hf)*S), (c0[0] + math.cos(ang + hf)*S, c0[1] + math.sin(ang + hf)*S)], fill=(255, 214, 80))
    d.ellipse([c0[0] - 4, c0[1] - 4, c0[0] + 4, c0[1] + 4], fill=(20, 20, 20))
    d.text((4, S - 13), f"cam y {p['cam']['pos'][1]:.0f}  map {span:.0f} studs", fill=(60, 60, 60), font=FONT_S)
    img.paste(m, (ox, oy)); ImageDraw.Draw(img).rectangle([ox, oy, ox + S, oy + S], outline=(80, 80, 80))

def strip(sel, out):
    CW = FW + MAPW + 24
    img = Image.new('RGB', (CW*len(sel) + 12, FH + 40 + 210), (255, 255, 255))
    for i, p in enumerate(sel):
        p['expect'] = expect_of(p); cam = render(img, p, 6 + i*CW, 30); render_map(img, p, cam, 6 + i*CW + FW + 8, 30)
        caption(img, p, 6 + i*CW + FW + 8, 30 + MAPW + 6); ImageDraw.Draw(img).text((6 + i*CW, 8), str(p['n']), fill=(0, 0, 0), font=FONT_T)
    img.save(os.path.join(HERE, out))

def main():
    COLS, ROWS = 3, 4; per = COLS*ROWS; CW = FW + MAPW + 24; CH = FH + 24
    for p in PANELS: p['expect'] = expect_of(p)
    npg = math.ceil(len(PANELS)/per)
    for page in range(0, len(PANELS), per):
        img = Image.new('RGB', (COLS*CW + 16, ROWS*CH + 44), (255, 255, 255)); d = ImageDraw.Draw(img)
        d.text((14, 12), f"THE LAST FLOOR — storyboard v2 (on the real world) · page {page//per + 1}/{npg} · yellow = expect box · grey = Shorts UI zone", fill=(0, 0, 0), font=FONT_T)
        for i, p in enumerate(PANELS[page:page + per]):
            ox, oy = 12 + (i % COLS)*CW, 40 + (i//COLS)*CH
            cam = render(img, p, ox, oy); render_map(img, p, cam, ox + FW + 8, oy); caption(img, p, ox + FW + 8, oy + MAPW + 6)
        img.save(os.path.join(HERE, f'layout2-p{page//per + 1}.png'))
    out = {'title': 'THE LAST FLOOR', 'version': 'board v2 (2026-12-16, drawn on world.json)', 'v2': True, 'clear': 40,
           'units': 'studs, BOARD scene-local (world.json units; yaw 0 = facing +z, three Ry)',
           'anchors': 'world.json scenes[*].anchor (the same as v1 / engine/lflayout.js)',
           'beatsSchema': 'beats[k] = {word (spoken, case-insensitive), do (human note), punch (0..0.3, same camera, fov narrowed), camera (optional NEW camera on the same marks), cast (optional {who: {pose, face}} changes from that word)}; the shot camera = the cut on the shot\'s first VO word',
           'expectFix': {'note': 'chat looked at clay v2d: these frames read as the board (full-figure sad kid, place behind); the board drawing was off by a hair, so the board takes the engine box (camera unchanged)',
                         'S05a': {'town': [0, 0.2458, 0.7407, 0.5292]}, 'S05b': {'town': [0, 0.2, 0.7778, 0.6208]}, 'S06b': {'town': [0, 0.1042, 0.7926, 0.6833]}},
           'shots': []}
    for p in PANELS:
        out['shots'].append(dict(shot=p['n'], rows=p['rows'], vo=p['vo'], size=p['size'], scene=p['scene'],
            cast=[dict(who=c[0], pos=[round(v, 2) for v in c[1]], yaw=c[2], scale=c[3], pose=c[4], face=c[5]) for c in p['cast']],
            props=p['props'], camera=dict(pos=list(p['cam']['pos']), look=list(p['cam']['look']), vfov=p['cam']['fov'], roll=p['cam'].get('roll', 0)),
            move=p['move'], beats=p['beats'], cuts='', note=p['note'], expect=p['expect'], clear=p['clear'],
            **({'giant': p['giant']} if p['scene'] == 'LF' else {}), **({'state': p['state']} if p['state'] else {})))
    json.dump(out, open(os.path.join(HERE, 'layout2.json'), 'w'), indent=1)
    print(len(PANELS), 'setups,', sum(1 + sum(1 for b in p['beats'] if 'punch' in b or 'camera' in b) for p in PANELS), 'cuts')

def check():
    for p in PANELS:
        for c in p['cast']:
            if c[0] in p['key']:
                a = faceaz(c[1], p['cam']['pos']); d = (a - c[2] + 540) % 360 - 180
                if abs(d) > 75: print(p['n'], c[0], 'yaw', c[2], 'to-cam', a, 'off', round(d), 'BACK' if abs(d) > 100 else 'side')
if __name__ == '__main__':
    if sys.argv[1:] == ['check']: check()
    elif len(sys.argv) > 1: strip([p for p in PANELS if p['n'] in [int(a) for a in sys.argv[1:]]], 'test2.png')
    else: main()
