#!/usr/bin/env python3
"""scripts/v2/lf-movement.py — REEL v2D (THE LAST FLOOR): the honest MOVEMENT table of the reel, per setup (board v2 = layout2.json as rendered by
engine/fixtures/lastfloor/eplayout.js). What moves inside a cut: every named cast member stays on its board mark (no walk / climb translation: the
layout driver applies the clip with position + yaw fixed) and plays its pose clip sampled in time (engine/poses.js: swing measured by
scripts tmp clip probe: climb .70 rad, wave .35, cheer .20, shiver .10 = a GESTURE; idle .035, eggHold .035, lookUp .018 = breathing only;
point / kneel / armsCrossed / pointUp 0 = frozen). Town extras are the dressed crowd (instanced, one held pose each). The giant = the locked staged pose.
The camera move is the board's (push in / tilt / static). A setup is HELD when nobody gestures (breathing or frozen bodies under a camera move).
  python3 scripts/v2/lf-movement.py [--layout stories/last-floor/board/layout2.json] [--spec stories/last-floor/episode.json] [--out review/last-floor/reel-v2-movement.md]"""
import argparse, json
p = argparse.ArgumentParser(); p.add_argument('--layout', default='stories/last-floor/board/layout2.json'); p.add_argument('--spec', default='stories/last-floor/episode.json')
p.add_argument('--out', default='review/last-floor/reel-v2-movement.md'); o = p.parse_args()
POSE = {'stand': 'idle', 'climb': 'climb', 'cling': 'climb', 'reach': 'point', 'wave': 'wave', 'crouch': 'kneel', 'armsUp': 'cheer', 'wring': 'shiver', 'cross': 'armsCrossed', 'point': 'point', 'handUp': 'pointUp', 'hug': 'eggHold', 'lookUp': 'lookUp'}   # engine/lflayout.js POSE
SWING = {'climb': .70, 'wave': .35, 'cheer': .20, 'shiver': .10, 'idle': .035, 'eggHold': .035, 'lookUp': .018, 'point': 0, 'kneel': 0, 'armsCrossed': 0, 'pointUp': 0}
L = json.load(open(o.layout)); spec = json.load(open(o.spec)); HOOK = {s['lay']['n'] for s in spec['shots'] if s['lay'].get('hook')}
cutsOf = lambda s: 1 + sum(1 for b in s.get('beats', []) if 'punch' in b or 'camera' in b)
rows, held_setups, held_cuts, tot = [], 0, 0, 0
for s in L['shots']:
    n = s['shot']; nc = cutsOf(s); tot += nc
    if n in HOOK:
        rows.append((n, nc, s['move'], 'hook tile (approved hook render, its own motion)', 'TILE')); continue
    casts = [s['cast']] ; cur = s['cast']
    for b in s.get('beats', []):
        if b.get('cast'): cur = [dict(c, **{k: v for k, v in b['cast'].get(c['who'], {}).items() if k in ('pose', 'face', 'yaw', 'pos')}) for c in cur]; casts.append(cur)
    who, gest = [], False
    for c in {(c['who'], c['pose']) for cs in casts for c in cs}:
        w, pz = c
        if w == 'town': who.append(f'town extras {pz} (held)'); continue
        if w == 'giant': who.append('giant (locked pose)'); continue
        clip = POSE.get(pz, 'idle'); sw = SWING.get(clip, 0); g = sw >= .1; gest |= g
        who.append(f"{w} {pz}={clip} ({'gesture' if g else 'breathing' if sw > 0 else 'frozen'})")
    faces = sum(1 for b in s.get('beats', []) if b.get('cast'))
    kind = 'MOVES (gesture in place)' if gest else 'HELD pose under the camera' + ('' if s['move'] not in ('static', 'hold') else ' (static camera)')
    if not gest: held_setups += 1; held_cuts += nc
    rows.append((n, nc, s['move'], '; '.join(sorted(who)) or 'no cast (place only)', kind + (f' + {faces} acting change(s) on beats' if faces else '')))
moving = [r for r in rows if r[4].startswith('MOVES')]
out = ['# REEL v2D movement (THE LAST FLOOR): per setup, does anyone move during the cut?', '',
       f'Nobody walks or climbs (no mark moves inside a cut: the driver holds each actor on its board mark). Moving = a pose clip that swings (climb in place, wave, cheer, shiver).',
       f'**Held-pose setups {held_setups}/{len(rows) - len(HOOK)} (+{len(HOOK)} hook tiles); held-pose cuts {held_cuts}/{tot}.** Moving setups: {len(moving)} ({", ".join(str(r[0]) for r in moving)}).', '',
       '| setup | cuts | camera | who (pose = clip) | verdict |', '|---|---|---|---|---|']
out += [f'| {n} | {nc} | {mv} | {w} | {k} |' for n, nc, mv, w, k in rows]
open(o.out, 'w').write('\n'.join(out) + '\n'); print(out[3])
