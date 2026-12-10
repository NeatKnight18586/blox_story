# Paste-only prompt — HOOK-WORLD look-dev (Roots town + clouds + grass on the row-1 camera). One phase, one session. Model: Opus.

```
You are the HOOK-WORLD session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, stories/last-floor/RIG_SCOUT.md (top lines), stories/last-floor/PREFLIGHT.md (W-TOWN, W-TIER, W-GRASS, W-SKY, K-SHOT, K-CLOUD + "OWNER DECISIONS"), stories/last-floor/PICTURE_LOCK.md (header + rows 1–3), stories/last-floor/PITCH.md §2. Code via CODEMAP.md + grep: parts/beanstalk.js (tiers), parts/meadow.js, scripts/v2/roblox-fetch.js (--ships route), parts/shipkit.js, engine/shotkit.js (just ported).

LOCKED: the stalk geometry, giant V3D, the script, the picture lock. No film references or look-alikes.

STEP 0: run the FULL `npm test` (the chat workspace couldn't: no `three`). engine/shotkit.js + tests/v2/shotkit.test.js were ported from sea-rope as files only. If anything fails, report it and stop.

GOAL: one sheet so Mark can (a) pick the Roots town and (b) approve the cloud + grass look, all seen from the ROW-1 camera (THE LADDER WIDE) built with the shot kit (DRONE WIDE + foreground anchor = the beanie hero). No previs, no animatic, no tier sets (W-SETS is a later session).

1. ROOTS TOWN CANDIDATES: find 4–6 Creator Store town/village models (free, allowed for reuse, kid-friendly, no Roblox logo, no brand text), fetched through the existing untouched-Creator-Store route (roblox-fetch --ships style + shipkit placement; models stay untouched). Write the asset ids, creators and licence notes in assets/LICENSES.md. Each candidate is placed at the stalk's base so the stalk fills ~1/3 of the frame width and the houses look small (PICTURE_LOCK row 1). Mud/market feel at the Roots: a muddy ground patch round the base (CC0 Poly Haven).
2. CLOUD TIERS LOOK (W-TIER, look fix only, no geometry change to the stalk): replace the grey dotted rings with soft, realistic cloud layers: a few large soft billboard puffs or a single soft volume layer per tier, lit by the one sun, with soft depth-faded edges where they meet the stems; white/sunlit tops, soft grey undersides; no hard edges, no "dotted smoke", no grey lumps. Opt-in preset; the RIG-3 look stays reachable.
3. GRASS (W-GRASS, look fix): real grass cards/clumps (CC0) with colour variation and soft tips, plus a meadow ground texture; no dark spikes, no yellow balls. Opt-in.
4. THE SHEET: review/last-floor/hookworld-sheet.png (≤ 1600 px), one farm run ≤ 20 shards, collect ALWAYS commits:
   - W1–W6: the row-1 ladder wide with town candidates 1–6 (same camera, same new clouds + grass).
   - W7: the row-3 rise mid-frame (camera just below the Mist tier, looking up the stalk through the next tiers), to judge the clouds up close (K-CLOUD: clearance ≥ 2 studs, no white-out).
   - W8: a ground-level CU of the grass + mud at the hero's feet.
   - W9: the RIG-3 T2 frame for before/after.
   lookmetrics on each tile (V1 = guide on look-dev sheets).
5. Before reporting: pull, open the sheet yourself with Read, and judge every tile by eye against this prompt (dotted clouds? grey lumps? spike grass? the town reading small? the stalk ~1/3 of the frame? the hero readable in the foreground?). Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off.
6. Report: tile by tile what you SAW, the 4–6 town candidates in a short table (id, creator, licence, one-line look), and your pick with one reason. Mark picks.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
