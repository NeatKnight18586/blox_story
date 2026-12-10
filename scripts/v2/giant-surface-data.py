#!/usr/bin/env python3
"""scripts/v2/giant-surface-data.py — writes the SURFACE job files (stories/sunset-game/blockout/S0..S6.json, SF*.json, SA1..SA3.json) from the
hook P3 (+ its frame-C ridge / place) and stories/sunset-game/blockout/surface.json. S0 = grey-ref (P3, no surface); Sk = the cumulative
ladder up to step k, minus the steps given with --drop; SFn / SFt / SFk = the final surface, close-up in 3 expressions; SA1..SA3 = the
acting arc A1..A3 with the final surface (frame C).
  python3 scripts/v2/giant-surface-data.py [--drop pines,birds]"""
import json, copy, sys
B = 'stories/sunset-game/blockout/'
J = lambda k: json.load(open(B + k + '.json'))
W = lambda v: json.dump(v, open(B + v['id'] + '.json', 'w'), indent=1)
drop = set(sys.argv[sys.argv.index('--drop') + 1].split(',')) if '--drop' in sys.argv else set()
SU = J('surface'); P3 = J('P3'); par = {k: v for k, v in SU.items() if k not in ('note', 'ladder')}
s0 = copy.deepcopy(P3); s0.update(id='S0', name='S0 GREY-REF (P3, lowered ridge, 2x horns)'); s0.pop('surface', None); W(s0)
steps = []
for sid, step in SU['ladder']:
    steps.append(step); kept = [x for x in steps if x not in drop or x == step]
    s = copy.deepcopy(P3); s.update(id=sid, name='%s +%s' % (sid, step.upper()), surface={'steps': kept, **par}); W(s)
final = [x for x in steps if x not in drop]
for k, ex in (('n', 'neutral'), ('t', 'tired'), ('k', 'kind')):
    s = copy.deepcopy(P3); s.update(id='SF' + k, name='FINAL close-up %s' % ex, expr=ex, surface={'steps': final, **par}); W(s)
for a in ('A1', 'A2', 'A3'):
    s = J(a); s.update(id='S' + a, name='%s + FINAL surface' % s['name'], surface={'steps': final, **par}); W(s)
print('final steps:', final)
