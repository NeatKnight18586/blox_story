# Paste-only prompt — HOOK-WORLD 3 (row 1 worm's-eye + row 3 high view). One phase, one session. Model: Opus.

```
You are the HOOK-WORLD-3 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, stories/last-floor/PICTURE_LOCK.md (header + rows 1–3), stories/last-floor/PREFLIGHT.md ("HOOK-WORLD-2 DECISIONS"), review/last-floor/hookworld2-review.md. Code via CODEMAP.md + grep: the hookworld fixture/driver (hw2 mode), engine/aerial.js, parts/cloudvol.js (decks), parts/meadow.js, the townkit, engine/shotkit.js.

LOCKED: the stalk geometry, giant V3D, the script, W1 town. Reuse the HOOK-WORLD-2 code; change the shots and the haze curve, not the kits' behaviour (new opt-in options only).

WHY HW2 FAILED (Claude's review, Mark agreed): H1–H3 were a LEVEL camera (horizon mid-frame) with the stalk far away, so the haze turned it into a pale distant ghost and the decks were seen edge-on as flat paper strips. H4 (no haze) looked best. H5 was white mush. H6 is dropped.

1. HAZE CURVE: the near stalk must look SOLID like HW2 H4. Haze grows with distance AND height only: ~0 within the first few hundred studs of the camera and below the Mist deck; strong on the far landscape and the high decks. One shared opt-in preset for the episode (no per-tile values). Gate: the bottom-third stalk RMS contrast with haze ≥ 85 % of the same value with haze off; the top-third ratio clearly lower.
2. SKY: pick a clearer-sky CC0 HDRI (few/no clouds of its own, same sun direction family) so our decks are the clouds. Record it in assets/LICENSES.md. One HDRI + one sun + one exposure for the hook.
3. ROW 1, WORM'S-EYE (PICTURE_LOCK row 1 v3):
   - The camera low at grass height, near the stalk base (the hero standing a few studs from the roots), pitched UP steeply (try 30°, 40°, 50° up; the horizon at or below the bottom of the frame or just a sliver).
   - The stalk close: wide at the bottom of the frame, converging upward, exiting the top.
   - The decks overhead seen from BELOW: broken soft ceilings with sky gaps, grey-shaded undersides, sunlit edges.
   - The hero big in the lower foreground, looking up, his face side readable (3/4, not straight from behind).
   - W1 small at the base where it's in frame (it may sit out of frame; don't force it in).
   - Keep the HW2 gates that apply (top hidden, hero ≥ 1/6, unoccluded, clearance, white share) and drop the "stalk 1/3 width" gate for this shot (owner change: a close stalk is wider at the bottom).
4. ROW 3, HIGH VIEW ACROSS (PICTURE_LOCK row 3 v3):
   - The camera at Rain-tier height, a stalk-width or two out from the stems, looking across and slightly down.
   - The stalk massive in the foreground/side of the frame; the decks around it at different heights.
   - Far below: the meadow, W1 tiny, and the landscape fading into haze toward the horizon (aerial perspective is the star here).
   - Clearance ≥ 2 studs from stems and decks; no white-out.
5. SHEET: review/last-floor/hookworld3-sheet.png (≤ 1600 px), one farm run ≤ 20 shards, collect ALWAYS commits:
   - R1a/R1b/R1c: row 1 at three pitch/lens takes.
   - R1n: R1b with haze OFF (proof the near stalk now matches).
   - R3a/R3b: row 3 at two heights/angles.
   - HW2 H3 as "before".
   lookmetrics on every tile (V1 = guide).
6. Before reporting: pull, open the sheet yourself with Read, and judge EVERY tile by eye:
   - Does row 1 FEEL like looking up at something enormous?
   - Is the near stalk solid?
   - Do the decks read as ceilings with gaps, not strips?
   - Is the hero's face side readable?
   - Does row 3 show the long drop with hazy land far below?
   Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report tile by tile + your pick for row 1 and row 3 with one reason each. Mark picks.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
