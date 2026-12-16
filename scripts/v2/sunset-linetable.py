#!/usr/bin/env python3
"""sunset-linetable.py <measure probe.json> <episode.json> <out.md> [out.json]  (SUNSET GAME fix round, FIX 1)
Per script line (68): its cut(s), the MUST-SEE primary subject (the cut's first `see` name) measured at the cut's start / sync / end
frames: share of the frame it covers and its unoccluded share. PASS = every sampled frame of every cut of the line has
area >= 8 % and unoccluded >= 70 %. `prim: all` = the union of the cut's `see` list. The Giant as the primary subject stands
behind the mountain ridge by design (picture lock: it rises from behind the ridge): it is listed as GIANT* when its visible area
is >= 8 % and >= 35 % of its in-frame silhouette is unoccluded (the strict count is reported too)."""
import json, sys
rows = [r for r in json.load(open(sys.argv[1])) if 'frame' in r]
spec = json.load(open(sys.argv[2])); shots = {s['id']: s for s in spec['shots']}
cuts = json.load(open('stories/sunset-game/cuts.json'))['cuts']
by = {}
for r in rows: by.setdefault(r['shot'], []).append(r)
out, res = ['| line | cut(s) | MUST-SEE (primary) | area % (start/sync/end) | unoccluded % | result |', '|---|---|---|---|---|---|'], []
for line in range(1, 69):
    cs = [c for c in cuts if c['line'] == line]; ok = True; strict = True; cells_a, cells_u, ids = [], [], []
    for c in cs:
        sid = f"S{c['n']:02d}"; ids.append(sid); prim = c.get('prim', c['see'][0]); giant = prim.isupper()
        for r in sorted(by.get(sid, []), key=lambda x: x['frame']):
            a, u = [r['area'], r['unocc']] if prim == 'all' else r.get('each', {}).get(prim, [r['area'], r['unocc']]); cells_a.append(f'{a * 100:.0f}'); cells_u.append(f'{u * 100:.0f}')
            if a < .08 or u < .70: strict = False
            if a < .08 or u < (.35 if giant else .70): ok = False
        if not by.get(sid): ok = False
    prims = ', '.join(sorted({c.get('prim', c['see'][0]) for c in cs}))
    out.append(f"| {line} | {' '.join(ids)} | {prims} | {'/'.join(cells_a)} | {'/'.join(cells_u)} | {('PASS' if strict else 'GIANT*') if ok else 'FAIL'} |"); res.append({'line': line, 'cuts': ids, 'pass': ok, 'strict': strict})
n = sum(r['pass'] for r in res); ns = sum(r['strict'] for r in res)
open(sys.argv[3], 'w').write(f'# sunset-game reel 2: MUST-SEE per line — {n}/68 PASS ({ns} strict + {n - ns} GIANT* behind the ridge) (area >= 8 %, unoccluded >= 70 %, at each cut start / sync / end)\n\n' + '\n'.join(out) + '\n')
if len(sys.argv) > 4: json.dump(res, open(sys.argv[4], 'w'), indent=1)
print(n, '/68 PASS,', ns, 'strict; FAIL lines:', [r['line'] for r in res if not r['pass']])
