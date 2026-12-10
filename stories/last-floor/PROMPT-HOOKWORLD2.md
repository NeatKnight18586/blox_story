# Paste-only prompt — HOOK-WORLD 2 (the row-1 ladder wide that FEELS colossal). One phase, one session. Model: Opus.

```
You are the HOOK-WORLD-2 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, stories/last-floor/PICTURE_LOCK.md (header "THE LADDER WIDE (v2" + rows 1–3), stories/last-floor/PREFLIGHT.md ("HOOK-WORLD DECISIONS"), review/last-floor/hookworld-gates.json. Code via CODEMAP.md + grep: the hookworld fixture/driver, parts/cloudvol.js, parts/meadow.js, the townkit, engine/shotkit.js, parts/beanstalk.js (tier frames only).

LOCKED: the stalk geometry, giant V3D, the script, the picture lock. Town = W1 farm village (89668928964280), untouched.

CLAUDE'S REVIEW OF HOOK-WORLD (the main defect your predecessor missed): the stalk does NOT feel colossal. Its whole outline is visible, so it reads as a big tree wrapped in one cumulus pile, ~4× the hero's height. Everything is equally sharp (no haze), the ground ends in a hard baseplate edge against the sky, and the 80° lens shrinks the stalk. Fix the SHOT, using the five scale rules (owner-approved):
1. NEVER SHOW THE TOP: the stalk exits the top of the frame. Gate: the stalk's silhouette touches the top frame edge; no stalk tip and no tier stack top visible in row 1.
2. AERIAL PERSPECTIVE: distance- and height-based haze (one fog/haze model in the shared look, opt-in preset, the same for every shot of the episode, not per tile): far and high things go paler/bluer and lower in contrast. Gate: the mean luma contrast of the top third of the stalk < that of the bottom third.
3. A REAL HORIZON: distant hills/fields/forest fading into haze (CC0 terrain/HDRI ground/distant cards); no visible baseplate edge, no hard green/sky line.
4. CLOUD LAYERS, NOT A PILE: each tier is a WIDE, THIN deck (stratocumulus-like) reaching far beyond the stalk (several stalk-widths) with CLEAR SKY between tiers; each higher deck smaller on screen, paler, hazier. The Mist deck must not read as a hard flat bar edge-on: soft broken edges, thickness variation. No dark dots where stem tips poke through (hide or bury the tips in the deck).
5. CAMERA: a low camera behind/beside the hero, looking UP; a longer lens (no 80° clamp; try 35–50° vertical FOV) via the shot kit (DRONE WIDE + foreground anchor). The hero big in the lower foreground, looking up at the stalk (3/4 back is fine; his face side readable). The stalk ~1/3 of the frame width.
TOWN: W1 placed so its houses ring the stalk BESIDE the base, never in front of it (the visibility gate must pass without lowering it); small on screen (town height ≤ .15).
GRASS/MUD: grass readable at distance (larger clumps or a grass-texture ground with blade detail + clumps near the camera); mud reads as wet dark-brown mud round the base.

SHEET: review/last-floor/hookworld2-sheet.png (≤ 1600 px), one farm run ≤ 20 shards, collect ALWAYS commits:
- H1–H3: row 1 at 3 lens/camera takes (e.g. 35°, 42°, 50°), all five rules applied.
- H4: the H2 take WITHOUT haze (proof of what rule 2 does).
- H5: the row-3 rise mid-frame: camera UNDER the Mist deck looking UP through it at the next decks (the shot W7 failed to be); clearance ≥ 2 studs, no white-out.
- H6: a ground-level feet CU of the hero on grass by the mud (fix W8: the shot kit must find a clear camera, e.g. a lower, wider stand-off).
- H7: HOOK-WORLD W1 as "before".
lookmetrics on every tile (V1 = guide).

Before reporting: pull, open the sheet yourself with Read, and judge EVERY tile by eye against the five rules: does it FEEL colossal? Is the top hidden? Is there haze? A real horizon? Separate wide layers? Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report tile by tile + your pick of H1–H3 with one reason. Mark picks.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
