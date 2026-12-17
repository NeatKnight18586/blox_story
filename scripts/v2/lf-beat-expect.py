# scripts/v2/lf-beat-expect.py — CLAY v2b (THE LAST FLOOR, opt-in): the `expect` boxes of every BEAT, projected from THAT beat's own camera + cast
# (a beat `camera` = a reverse / insert; a `punch` = the current camera, vfov narrowed exactly as engine/lflayout.js camAt fovK; cast changes cumulative,
# as engine/lflayout.js beatsOf). Same figures + projection as the board (stories/last-floor/board/layout2.py expect_of), so a beat is held to what
# its own picture should show, not to the setup's boxes. A beat `key: [ids]` keeps only those ids' boxes (opt-in). Writes {"<shot>|<beat>": [expect...]} (beat = 1-based, as the spec's lay.beat).
#   python3 scripts/v2/lf-beat-expect.py --layout stories/last-floor/board/layout2.json --out stories/last-floor/build/clay/beat-expect.json
import argparse, json, math, os, sys
ap = argparse.ArgumentParser(); ap.add_argument('--layout'); ap.add_argument('--out'); a = ap.parse_args(); a.layout, a.out = os.path.abspath(a.layout), os.path.abspath(a.out)
BD = os.path.dirname(a.layout); sys.path.insert(0, BD); os.chdir(BD)
sys.argv = [sys.argv[0], 'none']
import layout2 as L2   # the board's own geometry (its main() is not run on import)
J = json.load(open(a.layout))
P = {p['n']: p for p in L2.PANELS}; out = {}
for s in J['shots']:
    p0 = P.get(s['shot'])
    if not p0 or not s.get('beats'): continue
    cam = dict(pos=tuple(s['camera']['pos']), look=tuple(s['camera']['look']), fov=s['camera']['vfov'], roll=s['camera'].get('roll', 0))
    cast = [(c['who'], tuple(c['pos']), c['yaw'], c['scale'], c['pose'], c['face']) for c in s['cast']]
    held = None   # REEL v2D: the punch in force (a cast-only beat keeps it, a new camera resets it), as engine/lflayout.js beatsOf
    for k, b in enumerate(s['beats']):
        if b.get('camera'):
            c = b['camera']; cam = dict(pos=tuple(c['pos']), look=tuple(c['look']), fov=c.get('vfov', c.get('fov')), roll=c.get('roll', 0)); held = None
        if b.get('punch') is not None: held = float(b['punch'])
        if b.get('cast'):
            cast = [(w, tuple(ch.get('pos', pos)), ch.get('yaw', yaw), sc, ch.get('pose', pose), ch.get('face', face)) if (ch := b['cast'].get(w)) else (w, pos, yaw, sc, pose, face) for (w, pos, yaw, sc, pose, face) in cast]
        c2 = dict(cam)
        if held is not None: c2['fov'] = 2 * math.degrees(math.atan(math.tan(math.radians(cam['fov']) / 2) * (1 - held)))
        p = dict(p0, cam=c2, cast=cast)
        e = L2.expect_of(p)
        if b.get('key') is not None: e = [x for x in e if x['id'] in b['key']]   # REEL v2B (opt-in beat `key: [ids]`): only those ids are gated on that beat (41 FIRST: the hero is only the OTS shoulder)
        out[f"{s['shot']}|{k + 1}"] = e
os.makedirs(os.path.dirname(a.out), exist_ok=True)
json.dump(out, open(a.out, 'w'), indent=1); print(f'beat expect: {len(out)} beats')
