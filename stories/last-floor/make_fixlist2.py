#!/usr/bin/env python3
"""stories/last-floor/make_fixlist2.py: REEL 2 fix list (review/last-floor/reel-2-fixlist.md). It only LISTS (LESSONS 0).
  python3 stories/last-floor/make_fixlist2.py [--run <farm run id>]
1. Mark's fix list (REEL 1 notes 1-9): done / partial, with what is still a stand-in;
2. stand-ins, one line per beat (episode.json `standin`, the cuts that carry it);
3. the camera standard (docs/CAMERA.md), report only: counts from the spec + the measured luma / share from plan.json;
4. every soft-gate line from review/last-floor/plan.json (only when it is the plan of THIS spec) and the frames the farm did not deliver."""
import argparse, json, os

STATUS = [
    ('1', 'done', 'no repeated setups outside rows 1-3 and the bookends: 45 setups, every recipe (setup + height + size + angle) used by one beat only; punch-ins within a beat are the same setup by design'),
    ('2', 'done', 'real cast on screen: Crest, Mom, Dad, the Gold kid and the new 13-year-old are built from cast/lastfloor.json (engine/cast5.js, strict: a missing asset fails the page) and swapped in at the setup\'s spot; no stand-in actors'),
    ('3', 'partial', 'the Roots town is behind the subject (`town` reframes) on rows 4, 11, 12, 13, 14, 16, 17 (first cut), 21, 22, 27, 28, 30, 49; photo wall = five photo frames on a board (no text) on row 17. NOT built: the market, the hay pile, the turnip cart, the stepladder (no such props in the repo; three crates stand in on row 28). Row 15 is a bark insert (no town by design); rows 17b-d stay on the Gold tilt set; row 24 is now Crest at Gold (no bark notches)'),
    ('4', 'done (stand-in poses)', 'the giant is in his world, waist-deep in the top cloud with the stalk top in his arms (rig3c &world=1, the locked V3D giant; chest just below the stalk top): rows 20, 37, 38, 39, 47, 48; never on the flat floor, never from behind (head cameras 35-85 deg off his front). Row 20 uses the approved open-hand pose (the hug released on that side); rows 47-48 are the hug / head turn, no wave'),
    ('5', 'partial', 'the lens is pulled in front of any wall between it and the subject (never nearer than 2.4 studs to the aim point) and must keep .6 stud of air round it, else the next angle is tried (± 35 / 70 / 180°); a subject facing away is turned to the lens; the swapped-out actor stays hidden for the whole cut; the fg element is self-lit (no black leaf silhouettes); a cut under luma .41 gets one exposure lift. The hard gates (camera inside geometry, black/empty frame) run per cut; checked on the sheets, not proven for every frame'),
    ('6', 'done', 'tiers retoned as CLOUD (parts/tierdeck.js CLOUDTONE: darker cool belly, off-white top, never pure white; Gold warm cream with a soft glow) + light rises with rank (TIERLIGHT through the shared post: Mist dim and desaturated, Rain cool, White neutral, Gold warm sun); gold banners (parts/props.js banner) behind the Gold kids. The castle model is untouched'),
    ('7', 'done', 'acting: every cut with a person plays an engine/poses.js verb sampled over the cut (cheer, point, wave, kneel, sit, shrug, armsCrossed, pointUp, thinker, lift, climb, flail, raise, holdHands); partners idle or hold hands'),
    ('8', 'stand-in', 'row 31 pool tub tipping: the Gold tilt set (the tub rides the deck, no tumble); row 44 crowds climbing down: the hero + two kids on the Roots (no crowdAt climbers on the stalk); row 21 the giant\'s hand setting a kid in the hay: the Gold kid sitting at the Roots with the hero (no hand, no hay)'),
    ('9', 'synthetic', 'no stories/last-floor/voice.flac in the repo: the cues stay SYNTHETIC (stories/last-floor/cues.json, 3.3 words/s); cuts land on the synthetic word onsets and move when the real voice is aligned (align.py)'),
]

def main():
    a = argparse.ArgumentParser(); a.add_argument('--run', default=''); o = a.parse_args()
    spec = json.load(open('stories/last-floor/episode.json')); shots = spec['shots']; end = spec['end']
    ids = {s['id'] for s in shots}
    plan = json.load(open('review/last-floor/plan.json')) if os.path.exists('review/last-floor/plan.json') else None
    if plan and not {r['id'] for r in plan.get('shots', [])} <= ids: plan = None   # the plan of an older spec (REEL 1): not this reel's
    col = json.load(open('review/last-floor/reel-2/collect.json')) if os.path.exists('review/last-floor/reel-2/collect.json') else None
    L = [f'# REEL 2 — FIX LIST (THE LAST FLOOR){" — farm run " + o.run if o.run else ""}', '',
         'The fix round (LESSONS 0): Mark\'s REEL 1 notes applied + the camera standard (docs/CAMERA.md). What is still missing is listed here, not built.',
         f'Cues are {"SYNTHETIC" if spec.get("synthetic") else "ALIGNED"} (stories/last-floor/cues.json).', '', '## 1. Mark\'s fix list', '']
    L += [f'- **{k}** {st}: {txt}' for k, st, txt in STATUS]
    L += ['', '## 2. Stand-ins (one line per beat; the cuts that carry it)', '']
    beats = {}
    for s in shots: beats.setdefault(s['beat'], []).append(s)
    for b, ss in beats.items():
        s = ss[0]
        if s.get('standin'): L.append(f'- **{b}** (row {"+".join(map(str, s["rows"]))}, {", ".join(sorted({x["setupKey"] for x in ss}))}; cuts {" ".join(x["id"] for x in ss)}): {s["standin"]}')
    lens = [((shots[i + 1]['at'] if i + 1 < len(shots) else end) - s['at']) for i, s in enumerate(shots)]
    L += ['', '## 3. Camera standard (report only)', '',
          f'- cuts {len(shots)} · setups {len({s["setupKey"] for s in shots})} · average {sum(lens) / len(lens):.2f} s (min {min(lens):.2f}, max {max(lens):.2f})',
          f'- fg layer on {sum(1 for s in shots if s["cam"].get("fg"))} cuts · dutch on {sum(1 for s in shots if s["cam"].get("roll"))} · push-out {sum(1 for s in shots if s["cam"]["move"] == "pull")} · tilt/pan {sum(1 for s in shots if s["cam"]["move"] in ("tilt", "pan"))} · low reframes {sum(1 for s in shots if s.get("frame"))}',
          '- per cut: review/last-floor/reel.txt',
          '- not met: rows 10 / 35 / 40 top-downs are the approved high views (not straight down); row 3 wide has no character in the foreground; the giant tiles (rows 20, 37-39, 47-48) keep their approved framing (no low reframe); the tilt/pan is a slow camera move inside the cut (no whip)']
    if plan:
        lum = []
        for r in plan['shots']:
            m = min((f.get('luma', {}).get('mean', 1) for f in r.get('frames', [])), default=1)
            if m < .38: lum.append(f'{r["id"]} {m:.2f}')
        L.append(f'- luma below .38: {", ".join(lum) if lum else "none"}')
        L += ['', '## 4. Plan soft gates (review/last-floor/plan.json)', ''] + [f'- {x}' for x in plan.get('soft', [])] + ['', 'Hard: ' + ('; '.join(plan.get('hard', [])) or 'none')]
    if col:
        L += ['', '## 5. Frames the farm did not deliver (grey cards in the reel)', '']
        L += [f'- {k}: {v["frames"]} frames ({v["first"]}-{v["last"]})' for k, v in col.get('missingByShot', {}).items()] or ['- none']
    open('review/last-floor/reel-2-fixlist.md', 'w').write('\n'.join(L) + '\n'); print('reel-2-fixlist.md:', len(L), 'lines')

if __name__ == '__main__': main()
