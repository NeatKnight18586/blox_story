# ---------------- render ----------------
def render_frame(cx, p, ox, oy):
    global FACES
    FACES = []
    Q = SCENE[p['scene']](p)
    for e in p['extra']: Q += EXTRA[e]()
    for (who, pos, yaw, sc, pose, face) in p['cast']: Q += r6(who, pos, yaw, sc, pose, face)
    cam = Cam(tuple(p['cam']['pos']), tuple(p['cam']['look']), p['cam']['fov'], p['roll'])
    cx.save(); cx.translate(ox, oy); cx.rectangle(0, 0, FW, FH); cx.clip()
    tod = TOD[p['scene']]; night = tod['dark'] < 0.8; past = False
    sky = tod['sky']
    g = cairo.LinearGradient(0, 0, 0, FH); g.add_color_stop_rgb(0, *sky[0]); g.add_color_stop_rgb(1, *sky[1]); cx.set_source(g); cx.paint()
    fwd = norm((cam.f[0], 0, cam.f[2])); hp = cam.proj(add(add(cam.pos, mul(fwd, 2000)), (0, -cam.pos[1], 0)))
    if hp and cam.pos[1] > WATER: cx.set_source_rgb(*tod['sea']); cx.rectangle(0, hp[1], FW, FH); cx.fill()
    faces = []
    for pts, col, tag in Q:
        pr = [cam.proj(v) for v in pts]
        if any(q is None for q in pr): continue
        a = sum((pr[i][0]*pr[(i+1) % 4][1] - pr[(i+1) % 4][0]*pr[i][1]) for i in range(4))
        if a <= 0: continue
        if all(q[0] < -50 or q[0] > FW + 50 for q in pr) or all(q[1] < -50 or q[1] > FH + 50 for q in pr): continue
        faces.append((sum(q[2] for q in pr)/4 + (1e6 if tag == 'bg' else 0), pr, col if tag != 'glow' else col, tag))
    faces.sort(key=lambda t: -t[0])
    for _, pr, col, tag in faces:
        if past: m = sum(col)/3; col = tuple(0.35*c + 0.65*m for c in col)
        if tag != 'glow': col = tuple(min(1, c*tod['dark'] + tod['tint'][i]) for i, c in enumerate(col))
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
            if kind == 'blind':
                cx.set_source_rgb(0.25, 0.2, 0.35); cx.set_line_width(es*3.2); cx.move_to(le[0] - es*3, le[1]); cx.line_to(re[0] + es*3, re[1]); cx.stroke(); break
            if kind in ('closed', 'sleep'):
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
        if abs(pts4[0][1] - pts4[2][1]) < 1e-6 and abs(pts4[0][1] - pts4[1][1]) < 1e-6:  # horizontal faces only
            a = M(pts4[0][0], pts4[0][2]); cx.move_to(*a)
            for v in pts4[1:]: cx.line_to(*M(v[0], v[2]))
            cx.close_path(); cx.fill()
    # 180 line (scene)
    line = ((0, -12), (0, 30)) if p.get('line', True) else None
    if line:
        cx.set_source_rgb(0.85, 0.1, 0.1); cx.set_dash([4, 3]); cx.set_line_width(1.2); cx.move_to(*M(*line[0])); cx.line_to(*M(*line[1])); cx.stroke(); cx.set_dash([])
    for (who, pos, yaw, sc, pose, face) in p['cast']:
        x, y = M(pos[0], pos[2]); col = {'hero': (0.86, 0.18, 0.16), 'minnow': (0.3, 0.6, 0.95), 'knot': (0.1, 0.5, 0.5)}.get(who, (0.4, 0.4, 0.4))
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

