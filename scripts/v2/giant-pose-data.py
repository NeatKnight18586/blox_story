#!/usr/bin/env python3
"""scripts/v2/giant-pose-data.py — writes the pose DATA files (stories/sunset-game/blockout/P1..P4.json, A1..A3.json) from V15b + P1.json
(P1 = the hand-authored upright power pose; the rest are deltas of it, so the shared body stays one source).
  python3 scripts/v2/giant-pose-data.py [--hook P1]"""
import json, copy, sys
B = 'stories/sunset-game/blockout/'
J = lambda k: json.load(open(B + k + '.json'))
W = lambda v: json.dump(v, open(B + v['id'] + '.json', 'w'), indent=1)
hook = sys.argv[sys.argv.index('--hook') + 1] if '--hook' in sys.argv else 'P1'
p1 = J('P1'); p1['want'] = {'upright': True, 'pitch': [-2, 2]}; W(p1)
HORNS = {'turns': .8, 'psi0': 90, 'tipFlare': .05, 'dia': .16, 'width': .55}
p2 = copy.deepcopy(p1); p2.update(id='P2', name='P2 UPRIGHT, GAZE DOWN', headRot={'pitch': 12, 'roll': 0}, want={'upright': True, 'pitch': [10, 15]},
  read='as P1, the head tipped 12° down: the eyes look at the plaza / camera (looming), the brow shadows the eyes'); W(p2)
# owner 2026-12-10 (SURFACE brief): the hook P3 gets horns TWICE as thick and bigger (thin horns at giant scale = wire springs), and frame C's
# ridge is lowered (ridge.ky: the ridge / location mountain / grip peaks scaled in height about their base; camera, plaza, kids, hero unchanged)
HORNS2 = {'turns': .8, 'psi0': 90, 'tipFlare': .05, 'dia': .22, 'width': .66, 'r0': .0482, 'rTip': .022, 'rings': 14, 'ringH': .14, 'root': [.1, .02, .04],
          'target': {'dia': .22, 'root': .11, 'notUp': .16}}
RIDGE = json.load(open(B + 'ridgeC.json'))
p3 = copy.deepcopy(p1); p3.update(id='P3', name='P3 UPRIGHT + RAM HORNS', horns=HORNS2, ridge=RIDGE['ridge'], place={**p1['place'], **RIDGE.get('place', {})},
  read='P1 + ram horns (2x thick, curl 0.22 S): rise above the brow, sweep back, curl down round the ear, tips forward beside the cheeks'); W(p3)
p4 = copy.deepcopy(p2); p4.update(id='P4', name='P4 GAZE DOWN + RAM HORNS', horns=HORNS, read='P2 + the same ram horns'); W(p4)
h = J(hook); a1 = copy.deepcopy(h); a1.update(id='A1', name='A1 HOOK = ' + hook, read='the power pose %s, neutral face, eyes neutral glow' % hook); W(a1)
# TWIST: the V15b hunch at the hook's scale: V15b torso + head + legs, head low, shoulders forward, arms hanging; tired face, glow dimmer
v = J('V15b'); a2 = copy.deepcopy(h)
a2.update(id='A2', name='A2 TWIST (V15b hunch, tired)', parts=v['parts'], head=v['head'], legs=v['legs'], headRot={'pitch': 8, 'roll': 0}, expr='tired', want={},
  read='the V15b hunch: hump up, head low, shoulders forward, arms hanging off the ridge; tired face (brow inner corners up, lids half), glow dimmer')
a2['eyes'] = {**h['eyes'], 'gain': .85, 'halo': .4}
for a, sx in zip(a2['arms'], [1, -1]): a.update(shoulder=[.44 * sx, .87, .08], to={'p': [.62 * sx, .12, .42]}, hang=True, pole=[sx, -.2, .6])
W(a2)
# PAYOFF: one knee down behind the ridge (body lower), chest still upright, head tilted, kind face, glow warmed to gold
a3 = copy.deepcopy(h); a3.update(id='A3', name='A3 PAYOFF (one knee, kind, gold)', headRot={'pitch': 6, 'roll': 8}, expr='kind', want={'upright': True},
  read='kneeling on one knee behind the ridge (body 0.2 S lower), chest upright, head tilted 8°, kind face (cheeks up, corners up), glow warmed to gold')
a3['place'] = {**h['place'], 'topElev': h['place']['topElev'] - 2.5}
a3['legs'] = [{'hip': [.2, .46, -.1], 'knee': [.3, .52, .3], 'ankle': [.3, .1, .32], 'r': [.12, .1]},          # front leg: knee up
              {'hip': [-.2, .46, -.1], 'knee': [-.26, .06, .08], 'ankle': [-.26, .1, -.34], 'r': [.12, .1]}]     # back leg: knee down
a3['eyes'] = {**h['eyes'], 'tint': [1.6, .95, .3], 'gain': .9}
for a, sx in zip(a3['arms'], [1, -1]): a.update(to={'peak': 'ridge5' if sx > 0 else 'ridge2'}, pole=[sx, .3, -.3])
W(a3)
print('wrote P1-P4, A1-A3 (hook = %s)' % hook)
