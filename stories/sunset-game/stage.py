#!/usr/bin/env python3
"""sunset-game PREVIS (adapted from stories/tuft/stage.py): stories/sunset-game/stage.json -> one still spec per PICTURE_LOCK row,
stories/sunset-game/build/previs/spec-NN.json (build/ is ignored). Every spec = frame C (stories/sunset-game/lookdev/frame0.json: the
locked look, world, ridge, post 'cine', grade 'clear') + the row's location, cast, ice blocks and effects.
Shot C (frames 0-23) = frame C's own camera (the Giant kit places every named pose from it); shot R (frames 24-47) = the row's
camera: an engine camera template (shot `tpl`, camera 'cine', solved from the posed cast) or, for {giant | palette | insert}
rows, the camera frames.js solves in the page (the Giant kit's own shots / camtpl palette / camtpl insert). The still = frame 36.
  python3 stories/sunset-game/stage.py [rows]"""
import json, copy, os, sys, re
STAGE = json.load(open('stories/sunset-game/stage.json'))
BASE = json.load(open('stories/sunset-game/lookdev/frame0.json'))
LOC = {'plaza': 'sunsetPlaza', 'class': 'beastClass', 'home': 'homeDining'}
STREET = {k: json.load(open(f'parts/locations/{v}.json'))['anchors']['street']['position'] for k, v in LOC.items()}
FRAME, T_STILL = 36, 1.5
LOCO = ('idle', 'walk', 'run', 'look_react')   # engine/poses.js loco keys; everything else is an acting-6 verb
SPRING = {'look4': 'dawn', 'look': 'dawn'}   # spring rows: the same world + post, morning light, the village unsnowed (its own grass)
OUT = 'stories/sunset-game/build/previs'

def spec_for(n, r):
    s = copy.deepcopy(BASE); loc = r['loc']; st = STREET[loc]; k = r.get('k', .6)
    gcam = 'giant' in r['cam']; frame, tS = (12, .5) if gcam else (FRAME, T_STILL)   # Giant-kit cameras render frame C's own frame 12
    s['slug'] = f'sunset-game-previs-{int(n):02d}'; s['location'] = LOC[loc]; s['camera'] = 'cine'
    s['note'] = f'sunset-game previs row {n} (stage.json)'
    if r.get('look') == 'spring': s.update(SPRING)
    s.pop('worldState', None) if loc != 'plaza' else None
    cast = {}; acts = []
    for a, v in r.get('p', {}).items():
        c = STAGE['cast'][a]; x, z, yaw, pose, face = v[:5]
        loco = pose in LOCO
        e = {'style': 'v5', 'troupe': c['troupe'], 'at': 'street', 'offset': [x, 0, z], 'yaw': yaw, 'keys': [[0, pose if loco else 'idle']], 'face': face}
        if not loco: acts.append({'actor': a, 'verb': pose, 'at': round(max(0, tS - k), 3)})   # acting-6 verbs (R6 keys) = shot actions (shot C starts at 0)
        if c.get('costume'): e['costume'] = c['costume']
        cast[a] = e
    s['cast'] = cast
    g = s['giant']
    if loc != 'plaza':   # interiors: no ridge / grip peaks / birds / avalanche (the Giant mesh is hidden by frames.js)
        s['giant'] = {'fogK': g['fogK'], 'anim': 'idle', 't0': 1.2, 'face': 'neutral', 'scale': 0.01, 'at': [0, -500, 0]}; g = s['giant']
    w = lambda x, z: [round(st[0] + x, 3), 0, round(st[2] + z, 3)]
    blocks = [{'at': w(*r['p'][a][:2]), 'yaw': r['p'][a][2], 'bevel': .15, 'bubbles': 26, 'edge': {'pow': 1.5, 'k': 1}, 'who': a} for a in r.get('ice', [])]
    fr = r.get('frost')
    if fr and fr['mode'] == 'hit' and fr['to'] not in r.get('ice', []): blocks.append({'at': w(*r['p'][fr['to']][:2]), 'yaw': r['p'][fr['to']][2], 'bevel': .15, 'bubbles': 26, 'edge': {'pow': 1.5, 'k': 1}, 'who': fr['to'], 'frost': True})
    blocks += [{'at': w(x, z), 'size': [3.2, .35, 2.6], 'bevel': .3, 'edge': {'pow': 1.5, 'k': 1}, 'who': None} for x, z in r.get('patch', [])]
    g['iceBlocks'] = [{k2: v2 for k2, v2 in b.items() if k2 not in ('who', 'frost')} for b in blocks]
    if loc == 'plaza' and r.get('look') == 'spring': g['iceBlocks'] = []
    c0 = BASE['shots'][0]
    shot = {'id': 'R%02d' % int(n), 'frames': 24, 'duration': 1, 'size': 'ws', 'mood': 'awe', 'move': 'static-drift', 'angle': 'eye', 'from': c0['from'], 'to': c0['to']}
    cam = r['cam']
    if 'tpl' in cam:
        w2 = cam['tpl'].split(); kind = w2[0]
        t = {'kind': kind}
        if kind == 'ots': t['partner'] = w2[1]
        elif kind == 'two': t.update(a=w2[1], b=w2[2])
        elif len(w2) > 1: t['who'] = w2[1]
        shot['tpl'] = t
        if cam.get('subject'): shot['subject'] = cam['subject']
    s['shots'] = [{**copy.deepcopy(c0), 'actions': acts}, shot]
    s['effects'] = [{**{k2: v2 for k2, v2 in e.items() if k2 != 'u'}, 'at': round(tS - e.get('u', .5) * e.get('dur', 1), 3)} for e in r.get('fx', [])]
    s['previs'] = {'row': n, 'street': st, 'frame': frame, 't': tS, 'frostBlock': [b['who'] for b in blocks if b.get('frost')], 'loc': loc, 'giant': r.get('giant'), 'cam': cam, 'ice': [b['who'] for b in blocks], 'frost': r.get('frost'), 'it': r.get('it'),
                   'ph': r.get('ph', []), 'melt': r.get('melt'), 'spring': r.get('look') == 'spring'}
    return s

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    want = sys.argv[1].split(',') if len(sys.argv) > 1 else list(STAGE['rows'])
    for n in want:
        json.dump(spec_for(n, STAGE['rows'][n]), open(f'{OUT}/spec-{int(n):02d}.json', 'w'), indent=1)
    print(len(want), 'specs ->', OUT)
