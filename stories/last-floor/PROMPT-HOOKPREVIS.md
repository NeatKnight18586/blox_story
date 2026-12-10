# Paste-only prompt — HOOK PREVIS (rows 1–3). One phase, one session. Model: Opus.

```
You are the HOOK PREVIS session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches; you may READ claude/gallant-ptolemy-j8rs30 (sea-rope) with git show for its previs FORMAT only: scripts/v2/hook-previs.js, scripts/v2/hook-previs-join.py, review/sea-rope/hook-previs.json.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, stories/last-floor/PICTURE_LOCK.md (header + rows 1–3), stories/last-floor/PREFLIGHT.md (the row table for rows 1–3 incl. PLACEHOLDER timing, + "HOOK-WORLD-3 DECISIONS"), review/last-floor/hookworld3-review.md, stories/last-floor/RIG_SCOUT.md (top lines). Code via CODEMAP.md + grep: the hookworld fixture (hw3), engine/aerial.js (lastfloor3), parts/cloudvol.js, parts/beanstalk.js, the townkit, engine/shotkit.js.

LOCKED: the stalk, giant V3D, the script, the picture lock, W1, ROW 1 = R1a (reproduce it exactly as the row-1 base). No film references or look-alikes.

STEP 0: the giant-vest test in tests/v2 fails (pre-existing). Find the cause (most likely the RIG-3d change vs a test expecting RIG-3c numbers) and fix the CODE or the TEST honestly (say which and why; never delete or loosen a check to make it pass). Full `npm test` green before anything else.

BUILD an episode-scoped hook previs (stories/last-floor/hook-shots.json + scripts/v2/lf-hook-previs.js modelled on the sea-rope previs format, rendering through the same page/fixture path as HOOK-WORLD-3). For each row: 2–3 camera variants (a/b/c) via the shot kit + the row's MUST SEE, SYNC word and shot type from PICTURE_LOCK; the PLACEHOLDER time from PREFLIGHT; and a 3-frame MOTION STRIP (start / mid / end of the planned camera move).
- ROW 1 (DRONE WIDE, worm's-eye): variant a = R1a exactly. b/c = small move options (a slow tilt up along the stalk; a slow push in). Gates as HW3 row 1.
- ROW 2 (CLOSE-UP): the hero hugging the stalk on the FIRST LEAF, barely off the ground (a few studs; the ground visible below), eyes squeezed shut / scared (the nearest Face Pack expression; name the one used). A static pose is fine (no climb kit yet). The leaf must be a real leaf of the locked stalk (or a leaf instance in the stalk's leaf style) he can stand on, the near stalk solid, no haze on him. Gates: CU subject ≥ 25 %, face visible, clearance ≥ 2, not the same size as row 1 (CU vs DW).
- ROW 3 (DRONE WIDE, high view across, PICTURE_LOCK row 3 v3): fix the HW3 R3a defects:
  - haze measured by DISTANCE FROM THE CAMERA, so the stalk right beside the camera stays solid at Rain height (a new opt-in mode/preset in engine/aerial.js; lastfloor3 unchanged for row 1);
  - W1 far below and TINY (town height ≤ .06 of the frame);
  - a REAL distant landscape (CC0 terrain/hills/forest cards fading into haze; no flat grey strips, no flat olive plain edge);
  - the drop reads through a gap in the decks below;
  - motion = a slow rise or drift.
  Gates as HW3 row 3 + the town-size gate + a near-stalk contrast gate (stalk within 300 studs of the camera keeps ≥ 85 % of its haze-off RMS).
SHEET: review/last-floor/hook-previs.png (≤ 1600 px): one row of tiles per picture-lock row (variants + the motion strip, labelled with row #, shot type, SYNC word, placeholder time). Plus review/last-floor/hook-previs.json (per variant: gates, numbers) and hookprevis.txt (PASS/FAIL lines like sea-rope). One farm run ≤ 20 shards; collect ALWAYS commits even on failure. lookmetrics on every tile (V1 = guide).

Before reporting: pull, open the sheet yourself with Read, and judge EVERY tile by eye:
- Row 1: does it still match R1a?
- Row 2: does he read as scared, hugging the stalk just off the ground?
- Row 3: is the near stalk solid, the town tiny, the land far below hazy, the drop readable?
- Do the motion strips show a calm, readable move?
Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report tile by tile + your pick per row (one reason each). Mark approves the hook.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
