# Paste-only prompt — HOOK PREVIS 2 (rows 2 + 3 fixed). One phase, one session. Model: Opus.

```
You are the HOOK PREVIS 2 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, stories/last-floor/PICTURE_LOCK.md (header + rows 1–3), stories/last-floor/PREFLIGHT.md ("HOOK PREVIS DECISIONS"), review/last-floor/hookprevis.txt + hook-previs.json. Code via CODEMAP.md + grep: scripts/v2/lf-hook-previs.js, its join, stories/last-floor/hook-shots.json, engine/aerial.js, parts/beanstalk.js, parts/cloudvol.js, the townkit, engine/shotkit.js.

LOCKED: the stalk, giant V3D, the script, W1 (its position too), ROW 1 = R1a (already approved; re-render it once as a regression check, nothing else on row 1).

FARM: split the work so no job can hit the 60-min timeout: row 1 + row 2 in one shard, row 3 in its own shard(s) (≈ 3 min per row-3 variant). Collect ALWAYS commits even on failure.

1. ROW 2: INSERT SET ("cheat the shot", owner-approved). Choose the CAMERA FIRST:
   - Search the outer faces of the outermost big stems near the ground for a spot with open air outside it: clearance ≥ 2 studs for the CU camera; the ground a few studs below the hero in frame; the meadow (and W1 if it falls there) behind him; the near stalk solid, no haze on him.
   - Then place an extra first leaf there (the stalk's leaf geometry + material, attached to that stem's surface) and the hero on it, hugging the stem: body pressed to the bark, arms reaching round the stem (not straight out in front), the scared Face Pack face.
   - Make the placement data (stem id, surface point, normal) in hook-shots.json so it is the SAME on the farm as locally (the last run drifted from stem9-med to stem0-big). Assert it: a hard FAIL if the stem id differs.
   - Variants a/b/c = three camera spots/angles around that placement.
   - Gates as before: CU subject ≥ 25 %, face visible (report both face numbers as before), clearance ≥ 2, the ground visible below him (a new gate: ground pixels in the lower third > 0).
2. ROW 3: GOLD-HEIGHT VIEW AWAY FROM THE TOWN (owner-approved; W1 does not move):
   - The camera at White/Gold tier height, beside the stalk (the near-stalk contrast gate kept), looking out over the fields AWAY from W1; W1 out of frame or a speck at the edge (town ≤ .06 gate kept).
   - The decks below must read as FLOATING clouds, not snow on the ground: a soft cloud shadow on the ground under them (from the one sun, not a per-shot hack), haze between the decks and the ground, and soft broken edges.
   - The drop and the far landscape fading into haze are the star.
   - Variants a/b/c = height (White / between / Gold) or azimuth; motion = a slow drift or rise.
3. SHEET: review/last-floor/hook-previs-2.png (≤ 1600 px), the same layout as hook-previs.png (variants + 3-frame motion strips per row, labelled, with the placeholder times), + hook-previs-2.json + hookprevis-2.txt. Strip dots must reflect the variant's own gates (in the last sheet the strips of failed variants showed green; fix that in the join). lookmetrics on every tile (V1 = guide).
4. Before reporting: pull, open the sheet yourself with Read, and judge EVERY tile by eye:
   - Row 2: is he clearly on a leaf, hugging the stalk, scared, just off the ground?
   - Row 3: is the near stalk solid, the town tiny or gone, the decks floating, the land far below hazy?
   Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report tile by tile + your pick per row (one reason each). Mark approves the hook.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
