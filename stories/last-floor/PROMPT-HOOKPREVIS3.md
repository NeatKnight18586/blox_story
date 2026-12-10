# Paste-only prompt — HOOK PREVIS 3 (row 2 hug + calibrated face gate, row 3 gap). One phase, one session. Model: Opus.

```
You are the HOOK PREVIS 3 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, stories/last-floor/PICTURE_LOCK.md (header + rows 1–3), stories/last-floor/PREFLIGHT.md ("HOOK PREVIS 2 DECISIONS"), review/last-floor/hookprevis-2.txt + hook-previs-2.json. Code via CODEMAP.md + grep: scripts/v2/lf-hook-previs.js + its join, stories/last-floor/hook-shots.json, the face gate code, the R6 pose/joint API (engine/r6.js), engine/aerial.js, parts/cloudvol.js, engine/shotkit.js.

LOCKED: the stalk, giant V3D, the script, W1, ROW 1 = R1a (re-render once as a regression check; match must be 0), the row-2 placement (stem2-big).

FARM: the same shard split as HOOK PREVIS 2 (rows 1+2 in one shard, row 3 in its own). Collect ALWAYS commits.

1. FACE GATE CALIBRATION (owner-approved; the gate stays ON):
   - Render the approved red-bear-beanie hero (same hat + hair + Face Pack) in a frontal CU, in neutral light, with the SAME face-gate code.
   - Record that unoccluded value as the reference.
   - The new pass line = reference minus a small margin (state it, e.g. 0.05, and why).
   - Store the reference + margin in hook-shots.json; report the reference tile and its numbers on the sheet.
   - Never compute the reference from the failing frames themselves.
2. ROW 2 HUG POSE (data only, through the R6 joint API; no new kit):
   - The body faces the stem, pressed to the bark.
   - Both arms wrapped forward around the stem (shoulders rotated forward/inward, hands at or behind the stem's sides).
   - The head turned back over the shoulder toward the camera, scared Face Pack face.
   - Feet on the leaf.
   - The camera SIDE-ON (profile of the hug + his face readable), a bit LOWER, so the ground shows just below the leaf.
   - Variants a/b/c = three camera angles around that (e.g. side-on, 3/4 front-side, slightly low).
   - Gates: CU subject ≥ 25 %; the calibrated face gate; clearance ≥ 2; ground in the lower third ≥ 0.05; no arm intersecting the bark visibly (report the minimum hand/arm-to-bark distance; ≤ 0 is a FAIL).
3. ROW 3 FROM R3c (Gold height):
   - Open a big GAP in the deck below/ahead of the camera (local deck coverage, opt-in data in hook-shots.json, not a per-frame hack), so the view drops straight through to GREEN fields far below.
   - Haze grows toward the horizon only; the ground below keeps its colour.
   - No ghost stem shapes through the cloud (no person-like pale silhouettes).
   - Gates as HOOK PREVIS 2 row 3 + a new gate: colourfulness F of the ground region seen through the gap ≥ 20.
   - Variants a/b/c = gap size or azimuth; motion = a slow drift/rise.
4. SHEET: review/last-floor/hook-previs-3.png (≤ 1600 px), the same layout (variants + motion strips per row, labelled, placeholder times), + the face reference tile, + hook-previs-3.json + hookprevis-3.txt. lookmetrics on every tile (V1 = guide).
5. Before reporting: pull, open the sheet yourself with Read, and judge EVERY tile by eye:
   - Row 2: does he clearly HUG the stalk, scared, looking back, just above the ground?
   - Row 3: green land far below through a gap, haze only far away, no ghost shapes; does it feel HIGH?
   Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report tile by tile + your pick per row (one reason each). Mark approves the hook.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
