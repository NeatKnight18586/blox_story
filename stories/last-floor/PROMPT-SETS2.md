# Paste-only prompt — W-SETS 2 (islands, light by rank, buildings on the stalk). One phase, one session. Model: Opus.

```
You are the W-SETS 2 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md (esp. 16, 17, 19, 20), NEXT.md, CLAUDE.md, stories/last-floor/PICTURE_LOCK.md (header + rows 6–9, 18–19, 23, 25, 31), stories/last-floor/PREFLIGHT.md ("W-SETS DECISIONS"), review/last-floor/sets.txt + sets-candidates.json, stories/last-floor/CAST.md. Code via CODEMAP.md + grep: parts/tierdeck.js, parts/beanstalk.js (tierFrames, leafLayout, leafPlace, stemRest), parts/cloudvol.js, engine/aerial.js, the townkit, engine/store6.js, engine/shotkit.js.

LOCKED: the stalk, giant V3D, the hook (R1a, R2b, R3b; match 0), the cast, the script, the deck attach maths (its 6 tests stay green). MIST style family = Mist #1 (84549432).
RULES: LESSONS 19 (pick by number; describe what each model IS). LESSONS 20 (no environment/network/permission changes without asking). Full `npm test` green.

CLAUDE'S REVIEW OF W-SETS (Mark agreed): every tier read as a SNOWFIELD: an endless flat white plain to the horizon under the same blue sky, buildings specks far away, no tier its own place, a random mix of styles. Bringing the buildings closer alone won't fix it. Apply the three owner-approved rules:
1. ISLANDS, NOT PLAINS (opt-in deck options):
   - Each tier deck is a cloud ring/island around the stalk with a limited radius: billowy, uneven top; soft broken edge; wisps drifting at people's feet.
   - Every tier shot shows the colossal stems rising through the deck, the deck EDGE and the DROP beyond.
   - Never a flat white horizon line.
   - New gates: a stem pixel share > 0 in every tier wide; a deck edge (deck→sky/drop boundary) in frame.
2. LIGHT TELLS THE RANK (same one sun + one HDRI; no per-shot grading):
   - The decks above cast real shadows on the tiers below.
   - Shared per-tier local haze presets: MIST dim, cool, foggy; RAIN grey + wet (a darker cloud layer overhead, puddle sheen, drips as SMALL FX); WHITE clean and brighter; GOLD in full warm sun above everything.
   - Report each tier's mean luma: they must rise Mist < Rain < White < Gold.
3. BUILDINGS GROW ON THE BEANSTALK:
   - Shacks sit on the big leaves.
   - Houses lean against or are built into the stems.
   - Rope bridges hang between stems (in-repo rope props are fine).
   - One style family per tier, from the Creator Store, untouched:
     - MIST = wooden shacks (Mist #1 + 1–2 matching shacks);
     - RAIN = brick/slate houses with balconies (search "balcony", "brick house", "townhouse");
     - WHITE = clean white cottages with porches;
     - GOLD = a golden palace (search "palace", "castle", "golden", "mansion"): Crest's palace with the roof TUB pool + floaties + towel, plus a rope line at the deck edge.
   - 2–3 candidates per family for Rain/White/Gold; Mist shows its set built from #1.
   - Each tier must read richer than the one below.
SHEET: review/last-floor/sets-sheet-2.png (≤ 1600 px), one farm run ≤ 20 shards, collect ALWAYS commits:
- Per tier: a DRONE WIDE (the shot kit; a cast kid as the foreground anchor; stems + edge + drop in frame) per candidate + one GROUP view (a kid on the deck, feet ON it, a building close behind).
- A 4-tile "ladder" strip: the same camera height offset on each tier, showing the light rising Mist→Gold.
- A tilt strip close on Gold's edge + Crest's palace (lean 0° / 8° / bend), the kid visible, the tub visible.
- The hook regression.
lookmetrics on every tile (V1 = guide).
Before reporting: pull, open the sheet yourself with Read, and judge every tile by eye: snow or cloud? Islands with stems, edge and drop? Light rising with rank? Buildings ON the beanstalk? One style per tier? Text/logos? Describe what each candidate IS. Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report per tier with your pick + reason. Mark picks by number; pin nothing.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
