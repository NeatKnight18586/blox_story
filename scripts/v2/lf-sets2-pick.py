#!/usr/bin/env python3
"""W-SETS 2 shortlist (THE LAST FLOOR; stories/last-floor/PROMPT-SETS2.md). NUMBERS ONLY: it never pins anything (LESSONS 19: the owner picks by number from
the sheet). Same rules as scripts/v2/lf-sets-pick.py (model, digested, free, fits one tier set at native scale, no baseplate, no brand / IP / scary word,
<= 400 k tris), read from the W-SETS 2 sections (setsMist2 / setsRain2 / setsWhite2 / setsGold2, roblox-fetch --towns-discover --section). Per tier:
  mist  = the owner's family BY ID (section `ids`, in that order: #1 + the matching shack), each still checked by the same rules (a failing id is reported);
  rain / white / gold = the first 3 passing candidates in toolbox relevance order (one style family per tier: 2-3 candidates for the owner to pick from).
  python3 scripts/v2/lf-sets2-pick.py --cache assets/roblox --out renders/lfsets2prep/sets2-candidates.json
"""
import argparse, json, os, re

ap = argparse.ArgumentParser(); ap.add_argument('--cache', default='assets/roblox'); ap.add_argument('--manifest', default='data/roblox.json'); ap.add_argument('--out', required=True); ap.add_argument('--n', type=int, default=3)
A = ap.parse_args()
M = json.load(open(A.manifest))
SECTIONS = {'mist': 'setsMist2', 'rain': 'setsRain2', 'white': 'setsWhite2', 'gold': 'setsGold2'}
BAD = re.compile(r'roblox|logo|brand|zombie|horror|scary|creepy|haunted|blood|gun|war\b|army|prison|jail|fnaf|freddy|backrooms|abandoned|ruin|dead|grave|skull|demon|devil|hell|sus|among us|minecraft|fortnite|disney|pokemon|mario|white house|beach shack', re.I)
out = {'tiers': {}, 'dropped': {}, 'tries': {}}
for tier, key in SECTIONS.items():
    p = os.path.join(A.cache, key + '.json'); S = M.get(key, {}); lo, hi = S.get('size', [8, 200]); keep, drop = [], []; fam = [int(i) for i in S.get('ids', [])]
    if not os.path.exists(p): out['tiers'][tier] = []; out['dropped'][tier] = [{'why': 'no discovery report ' + p}]; print(tier, 'NO REPORT', p); continue
    R = json.load(open(p)); out['tries'][tier] = R.get('tries'); n = len(fam) if fam else A.n
    for c in R.get('candidates', []):
        why = None; size = c.get('size') or [0, 0, 0]; foot = max(size[0], size[2]) if size else 0
        if fam and int(c.get('id') or 0) not in fam: why = 'not in the owner family ids'
        elif c.get('skipped'): why = c['skipped']
        elif not c.get('ok'): why = c.get('why') or 'not digested'
        elif c.get('type') not in (None, 10): why = 'not a model'
        elif c.get('price') not in (None, 0): why = 'not free (price %s)' % c.get('price')
        elif not (lo <= foot <= hi): why = 'footprint %.0f studs outside [%d, %d]' % (foot, lo, hi)
        elif size[1] > 1.3 * hi: why = 'too tall (%.0f studs)' % size[1]
        elif c.get('baseplate'): why = 'baseplate (a ground slab would sit on the cloud)'
        elif BAD.search(c.get('name') or '') or BAD.search(c.get('desc') or ''): why = 'name / description word (brand / IP / not kid-friendly)'
        elif c.get('brandy'): why = 'brand-named parts: ' + ', '.join(c['brandy'][:3])
        elif (c.get('tris') or 0) > 400000: why = 'too heavy (%s tris)' % c.get('tris')
        row = {k: c.get(k) for k in ('id', 'name', 'creator', 'creatorType', 'keyword', 'publicDomain', 'size', 'tris', 'parts', 'texty', 'scripts', 'ground', 'baseplate')}
        if why or len(keep) >= n: drop.append({**row, 'why': why or 'shortlist full'}); continue
        keep.append(row)
    if fam: keep.sort(key=lambda r: fam.index(int(r['id'])))
    out['tiers'][tier] = keep; out['dropped'][tier] = drop
    print(tier, len(keep), 'candidates:', ', '.join('%s %s (%s) %s' % (k['id'], (k['name'] or '')[:40], k['creator'], k['size']) for k in keep))
os.makedirs(os.path.dirname(A.out) or '.', exist_ok=True); json.dump(out, open(A.out, 'w'), indent=1)
