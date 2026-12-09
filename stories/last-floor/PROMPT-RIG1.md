# Paste-only prompt — RIG-1 look-dev (beanstalk + cloud giant). One phase, one session.

```
You are the RIG-1 session for the episode "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull it first). Do not touch other branches, the pirate/Gneef/RoStoriez files, or stories/sea-rope.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, stories/last-floor/RIG_SCOUT.md, stories/last-floor/PITCH.md §2–3, stories/last-floor/PICTURE_LOCK.md (header + rows 1, 20, 37, 38, 47). For code, use CODEMAP.md + grep; read parts/kraken.js (KRAKEN, armSpec, radiusAt, fkJoints, helixJoints, poseAt) and scripts/v2/kraken-prep.js.

GOAL: one look-dev sheet (≤ 1600 px) so Mark can approve the two new kits before any episode render. NO episode renders, NO previs, NO animatic in this session.

1. BEANSTALK KIT: a new opt-in file parts/beanstalk.js with a STALK preset. It IMPORTS the kraken pure functions (one code path, LESSONS 7). It must not change kraken.js behaviour; the kraken tests stay green.
   - Shape: the kraken arm chain stood upright at stalk scale (Roots → Last Floor), with a gentle taper and no suckers, eye or kraken skin.
   - Surface: Poly Haven CC0 bark through the existing fetch path (assets/realism.json + scripts/v2/fetch-assets.py); green-brown and realistic under look5.
   - Leaves: instanced along the chain, one big leaf per tier + small leaves between.
   - A thin second vine spirals the stalk using helixJoints.
   - Five cloud-tier discs ride the chain joints, so they tilt with the lean.
   - Motion presets as data, pure in t: lean(deg), sway (wind), bend (load at the top, for the crisis), straighten.
   - Add pure tests in tests/v2/. Add one line to docs/LIBRARY.md.
2. CLOUD GIANT: a Blender script, run ON THE FARM (add an opt-in job to .github/workflows/assets.yml like the herohair step, request word on LINE 1 of assets/realism.request).
   - Install Blender ≥ 4.2 LTS (the apt package may be older; use the official tarball) + the MPFB extension.
   - Generate an ELDERLY giant from CC0 MakeHuman assets only, with a rig including fingers and the face rig. Export ONE GLB with 3 face variants (shape/morph presets) + the skeleton.
   - Record every asset used and its license in assets/LICENSES.md; any non-CC0 asset is a hard FAIL naming it.
   - DESIGN TARGET (owner guardrail): calm, elderly, cloud-pale skin with soft subsurface, soft grey beard and brows, tired patient eyes, mist fading at the silhouette edges (fog cards that are part of the giant kit, not per-shot hacks). NOT any film or TV giant (no Jack the Giant Slayer etc.; no film references): no warts, armour, crown, two heads or snarling.
3. THE SHEET (one farm run, ≤ 20 shards, collect ALWAYS commits review images + gates.json even on failure): review/last-floor/rig1-sheet.png, tiles numbered:
   - T1–T3: the stalk at lean 0°, 4°, 8° (whole stalk, all tiers; one R6 hero at the Roots for scale).
   - T4: the stalk bent under load.
   - T5: a close-up of the bark + a leaf with the hero's hand on it.
   - T6–T11: 6 giant face candidates (the 3 variants × 2 lighting angles), close-up at row-38 framing.
   - T12: the giant's open hand holding the hero R6 (palm ≥ 6× kid height; the kid fully visible).
   - T13: the giant from the chest up, both arms around the stalk (row 37), the hero tiny in the foreground.
   - T14: the giant's shadow across a cloud tier.
   Real assets only: the hero from cast/searope.json via the existing R6 path; a missing item is a hard FAIL naming its id (LESSONS 4, 5). Light: one HDRI + one sun + one exposure on look5; no grades or per-tile hacks (LESSONS 8). lookmetrics on every tile vs the V1 bands; the visibility gate on every tile.
4. BEFORE REPORTING: git pull the farm results, open the sheet yourself with Read, and check each tile against its line above. Report what you SAW, tile by tile, with lookmetrics numbers. A failed gate stops the chain: report it, don't switch it off (LESSONS 1–3).
5. SAVE AS YOU GO: commit + push after each part (kit, tests, farm job, results). Commits keep the Co-Authored-By trailer; end the report with `git log -1 --format='%an <%ae>'`.
STOP after the report. Mark picks the face and approves the stalk; the next session is preflight + HOOK previs (rows 1–3).
```
