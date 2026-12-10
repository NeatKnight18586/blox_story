# Paste-only prompt — HOOK PREVIS 4 (row 3 only: colour bug, green ground, no ghosts). One phase, one session. Model: Opus.

```
You are the HOOK PREVIS 4 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, stories/last-floor/PICTURE_LOCK.md (header + row 3), stories/last-floor/PREFLIGHT.md ("HOOK PREVIS 3 DECISIONS"), review/last-floor/hookprevis-3.txt + hook-previs-3.json. Code via CODEMAP.md + grep: engine/aerial.js (lastfloor3h), the scene fog setup in the hookworld fixture/episode page, parts/cloudvol.js (gap), parts/meadow.js / the ground material, scripts/v2/lf-hook-previs.js + join, stories/last-floor/hook-shots.json.

APPROVED + LOCKED: ROW 1 = R1a, ROW 2 = R2b (both untouched; re-render once as regression checks, match must be 0). The stalk, giant, W1, the script. SCOPE: ROW 3 ONLY, from R3b.

1. FIND THE COLOUR BUG FIRST (diagnosis before any tuning):
   - lastfloor3h removes ~2/3 of the ground's colourfulness straight down, more than its own maths predicts.
   - Check, with a measured A/B for each: (a) the haze applied twice (three.js scene.fog + the aerial shader, or aerial on both the ground and a post pass); (b) haze blended in the wrong colour space (sRGB vs linear); (c) the haze colour itself grey/desaturated rather than sky-blue from the HDRI band; (d) distance measured in the wrong space (view vs world), inflating it straight down.
   - Report the cause with numbers: the predicted transmittance vs the measured colour loss.
   - Fix it as a correction inside the opt-in row-3 preset (and lastfloor3 only if it has the same bug AND R1a still matches 0; otherwise leave lastfloor3 alone and say so).
2. GREENER GROUND: the plain reads olive-khaki (F 18–20 even with no haze). Use a greener CC0 ground (fields/forest aerial-scale texture or a colour/roughness correction on the current one) under one shared sun; record it in assets/LICENSES.md. Target: ground F ≥ 25 with haze off at that view.
3. NO GHOSTS: remove the pale person-like silhouettes in the lower-left cloud (Gold collar mounds / lower stems seen through the deck). Use local deck density or a collar change scoped to this shot's data, not a per-frame paint.
4. Variants a/b/c around R3b (small azimuth/height changes); motion = a slow drift/rise. Gates as HOOK PREVIS 3 row 3, incl. the ground F through the gap ≥ 20 (unchanged).
5. SHEET: review/last-floor/hook-previs-4.png (≤ 1600 px): the full hook (R1a, R2b, row-3 variants + strips), + a small A/B strip proving the colour fix (before/after at the same view), + hook-previs-4.json + hookprevis-4.txt. Farm: row 3 in its own shard; collect ALWAYS commits.
6. Before reporting: pull, open the sheet yourself with Read, and judge row 3 by eye: GREEN land far below, haze only toward the horizon, no ghost shapes, does it feel HIGH? Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report the cause of the colour bug, tile by tile, and your row-3 pick. Mark approves the hook.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
