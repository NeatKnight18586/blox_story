#!/usr/bin/env python3
"""W-SETS shortlist (THE LAST FLOOR; stories/last-floor/PROMPT-SETS.md). NUMBERS ONLY: it never pins anything (LESSONS 19: the owner picks by number
from the sheet). Reads the per-tier discovery reports written by `roblox-fetch.js --towns-discover --section <key>` (assets/roblox/<key>.json: toolbox
order, details, digest numbers) and keeps, per tier, the first 3 candidates (toolbox relevance order) that:
  - are a model (type 10), downloaded and digested (ok), free (the toolbox Creator Store model route; the details row says not for sale / price none or 0);
  - fit one tier set at native scale: the larger footprint side within the section's `size` [lo, hi] studs, height <= 1.3 x hi (one building, not a map);
  - carry no baseplate (a grass slab would sit on the cloud) and no brand / IP / scary word in the name or parts (`brandy` from the digest = Roblox / logo / brand);
  - have <= 400 k triangles.
Writes --out (the candidates the farm renders, the reasons every other row was dropped) and prints one line per tier.
  python3 scripts/v2/lf-sets-pick.py --cache assets/roblox --out renders/lfsetsprep/sets-candidates.json
"""
import argparse, json, os, re

ap = argparse.ArgumentParser(); ap.add_argument('--cache', default='assets/roblox'); ap.add_argument('--manifest', default='data/roblox.json'); ap.add_argument('--out', required=True); ap.add_argument('--n', type=int, default=3)
A = ap.parse_args()
M = json.load(open(A.manifest))
SECTIONS = {'mist': 'setsMist', 'rain': 'setsRain', 'white': 'setsWhite', 'gold': 'setsGold'}
BAD = re.compile(r'roblox|logo|brand|zombie|horror|scary|creepy|haunted|blood|gun|war\b|army|prison|jail|fnaf|freddy|backrooms|abandoned|ruin|dead|grave|skull|demon|devil|hell|sus|among us|minecraft|fortnite|disney|pokemon|mario|white house', re.I)
out = {'tiers': {}, 'dropped': {}, 'tries': {}}
for tier, key in SECTIONS.items():
    p = os.path.join(A.cache, key + '.json'); S = M.get(key, {}); lo, hi = S.get('size', [8, 200]); keep, drop = [], []
    if not os.path.exists(p): out['tiers'][tier] = []; out['dropped'][tier] = [{'why': 'no discovery report ' + p}]; print(tier, 'NO REPORT', p); continue
    R = json.load(open(p)); out['tries'][tier] = R.get('tries')
    for c in R.get('candidates', []):
        why = None; size = c.get('size') or [0, 0, 0]; foot = max(size[0], size[2]) if size else 0
        if c.get('skipped'): why = c['skipped']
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
        if why or len(keep) >= A.n: drop.append({**row, 'why': why or 'shortlist full'}); continue
        keep.append(row)
    out['tiers'][tier] = keep; out['dropped'][tier] = drop
    print(tier, len(keep), 'candidates:', ', '.join('%s %s (%s) %s' % (k['id'], (k['name'] or '')[:40], k['creator'], k['size']) for k in keep))
os.makedirs(os.path.dirname(A.out) or '.', exist_ok=True); json.dump(out, open(A.out, 'w'), indent=1)
