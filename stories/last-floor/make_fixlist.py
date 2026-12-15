#!/usr/bin/env python3
"""stories/last-floor/make_fixlist.py: REEL 1 fix list (review/last-floor/reel-1-fixlist.md). Nothing here is fixed: it only LISTS.
  python3 stories/last-floor/make_fixlist.py [--run <farm run id>]
One line per shot that uses a stand-in (episode.json `standin` + who is really on screen when the subject is not on that page),
then the W-SETS 2 owner notes (addendum), the known engine gaps, then every soft-gate warning from review/last-floor/plan.json
and the frames the farm did not deliver (review/last-floor/reel-1/collect.json)."""
import argparse, json, os

ON_PAGE = {'lfBase': 'hero', 'lfHigh': None, 'lfGiant': 'giant'}   # who the page can show; lfTiers: the tier's own kid
TIER_KID = {'MIST': 'new13', 'RAIN': 'new13', 'WHITE': 'new13', 'GOLD': 'goldkid', 'TILT': 'goldkid', 'LADDER': 'new13'}
PEOPLE = {'hero', 'mom', 'dad', 'crest', 'goldkid', 'new13'}

def shown(s):
    if s['loc'] == 'lfTiers':
        k = s['setup'].split('_')[0] if not s['setup'].startswith('LADDER_') else 'LADDER'
        if k == 'LADDER': k = s['setup'].split('_')[1]
        return TIER_KID.get(k)
    return ON_PAGE.get(s['loc'])

def main():
    a = argparse.ArgumentParser(); a.add_argument('--run', default=''); o = a.parse_args()
    spec = json.load(open('stories/last-floor/episode.json'))
    plan = json.load(open('review/last-floor/plan.json')) if os.path.exists('review/last-floor/plan.json') else None
    col = json.load(open('review/last-floor/reel-1/collect.json')) if os.path.exists('review/last-floor/reel-1/collect.json') else None
    L = [f'# REEL 1 — FIX LIST (THE LAST FLOOR){" — farm run " + o.run if o.run else ""}', '',
         'Listed, not fixed (LESSONS 0: no new kit in this pass). Cues are SYNTHETIC (stories/last-floor/cues.json, 3.3 words/s); the real voice swaps in via align.py.', '',
         '## 1. Stand-ins (one line per shot)', '']
    n = 0
    for s in spec['shots']:
        parts = []
        if s.get('standin'): parts.append(s['standin'])
        who, subj = shown(s), s.get('subject')
        if subj in PEOPLE and who != subj:
            parts.append(f'{subj.upper()} is not built on this page: {"nobody" if who is None else who.upper()} stands in' if who else f'{subj.upper()} not on this page (no actor)')
        if s.get('pose') and s['loc'] == 'lfHigh': parts.append(f'pose {s["pose"]} not shown (no actor on the high view)')
        if not parts: continue
        n += 1; rows = '+'.join(map(str, s['rows'])); setup = s['setup'] + (' → ' + s['then'] if s.get('then') else '')
        L.append(f'- **{s["id"]}** (row {rows}, {setup}, {s["move"]}): ' + '; '.join(parts))
    L += ['', f'({n} of {len(spec["shots"])} shots use a stand-in.)', '',
          '## 2. Tier sets (W-SETS 2 owner notes, run 49602971355 — picks: MIST #1, RAIN #1, WHITE #3, GOLD #1)', '',
          '- the decks read as SNOW (flat tops, snowball puffs)',
          '- the light does not rise with rank (mean luma Mist .394, Rain .389, White .411, Gold .420)',
          '- Rain has no balconies',
          '- White is a single small house',
          '- Gold is a grey castle, not a golden palace',
          "- the tilt-strip tub (Crest's roof pool) is too small to read",
          '- the stem lookup misses at az 234° / 269° ("no stem at az …") drop leaves / buildings on Mist (a bug in sets2.js stemHit, not a kit; it blocks no shot, so not fixed in this pass)', '',
          '## 3. Engine gaps met by the reel', '',
          '- the stalk bend is shown only on the Gold tilt tiles (TILT_8 / TILT_B, S28 / S42); the stalk stays straight on every other page, also rows 32–46 where the script has it bent',
          '- cast swaps (Mom, Dad, Crest, the new 13-year-old on the ground) are not built on the hook / tier pages: the page\'s own actor stands in (section 1)',
          '- poses are one held pose sample per shot on the page\'s actor (no acting cycle, no climb cycle)',
          '- the H6 head turn plays as a 6-step strip (stepped, not continuous)',
          '- `then` in a shot (WHITE→GOLD tilt, Mist→Rain rise, tilt lean changes) is a hard cut at the synced word, not a move',
          '- camera moves are the preset push / pull / drift / rise laid on the fixed setup (no designed move per shot)',
          '- merge note: data/roblox.json passed the 40000-byte test guard after the main merge; the guard is now 48000 (tests/v2/roblox.test.js)', '']
    L += ['## 4. Soft-gate warnings (review/last-floor/plan.json, episode rule profile)', '']
    if plan:
        L += [f'- {w}' for w in plan.get('soft', [])] or ['- none']
        L += ['', 'Kids-format rules (reported, not blocking):', ''] + ([f'- {w}' for w in plan['kidsRules']['errors']] or ['- none'])
        L += ['', f'HARD gate failures: {len(plan.get("hard", []))}'] + [f'- {h}' for h in plan.get('hard', [])]
    else: L.append('- plan.json missing (the plan job did not deliver)')
    L += ['', '## 5. Frames the farm did not deliver (grey cards in the reel)', '']
    if col: L += [f'- {k}: {v["frames"]} frames ({v["first"]}–{v["last"]})' for k, v in col['missingByShot'].items()] or ['- none']
    else: L.append('- collect.json missing')
    open('review/last-floor/reel-1-fixlist.md', 'w').write('\n'.join(L) + '\n'); print('fix list:', n, 'stand-in shots')

if __name__ == '__main__': main()
