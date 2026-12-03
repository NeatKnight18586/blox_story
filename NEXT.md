# NEXT.md — start here (every new session reads this first; every session updates it before it ends)

## What we are building
Channel: "In this town/world…" Roblox-style story Shorts (YouTube, US kids–teens, all ages). Goal: viral on the Shorts algorithm.
Quality bar: Volze / SensBloxx. Blocky R6 Roblox kids in a world that looks rendered in Blender: crisp 3D, real textures, hard satisfying contrast, bizarre spectacle at frame 0 (docs/PRODUCTION.md §E12, §G).
Owner: Mark. He gives the idea and approves every decision; Claude proposes options. Narration is written in chat, never by Claude Code.

## Where we are (update this block every session)
- Last shipped: E2 "99 Nights in the Forest" (2026-12-03). 60 % stayed-to-watch, felt boring → post-mortem in PRODUCTION §G2–G3.
- NOW: look/camera sprint S1–S3 (docs/STUDY_VOLZE.md §9), engine freeze lifted for it. S1 LOOK = revive the three.js realism path, golden set must pass scripts/v2/lookmetrics.py.
- S1 LOOK built (2026-12-03): opt-in `spec.look5` (engine/look5.js) + golden fixture engine/fixtures/golden (farm: `assets/realism.request` line `golden`). S1 = LOOK FAIL; owner review: confetti crowd, sock-puppet creature.
- S1b (2026-12-03, branch claude/s1-look-exact-spec-s8vbfc, NOT on main): crowd kit engine/crowd5.js (rows facing the Hall, ≥ 1.2-stud gaps, hair4 meshes, 12 fabric outfits, look5 shoulder-joint fix), G1 kid-eye super-wide / G2 Volze CU in the cast outfit / G3 drone 65°, G4 dropped, gentler AgX look (opt-in), plaza ground bug fixed (cobble never rendered in S1). Farm: LOOK PASS 6/6 (luma .409, contrast .195, tonal .620, colour 35.4, sat .304, detail 2397). review/golden/S1b-review.png = old vs new. Awaiting owner side-by-side vs a matched Volze frame (PRODUCTION H3) + approval to merge to main.
- Then E3, built around the plot of "Fool Night" (Netflix anime, Nov 2026). Stage: IDEA (chat).
- Open debt: plan gate support for `fixed` flight stops (then remove stories/99nights/planwaive.js + render.yml waiver); add the frame-0 thumbnail test to episode intake.

## Pipeline (one stage per session, ≤2 review rounds per stage)
1. IDEA → pitch → script → PICTURE_LOCK.md (chat). Frame-0 thumbnail test passes. Owner voices the script (ElevenLabs).
2. Creature/asset design (if new): refs → 6 silhouette thumbnails → pick (PRODUCTION F3).
3. PREVIS: smoke-render every lock row with existing assets.
4. Picker: shots chosen from rendered candidates (scripts/v2/shotpick.js), staging before cameras (E11).
5. ANIMATIC → owner review → FINAL on the farm (60 fps, 1440×2560). Owner downloads the artifact by hand.
6. Owner uploads, sends 48 h numbers + retention graph → docs/RESULTS.md, lessons → PRODUCTION.md.

## Rules for every session
Read: this file → RULEBOOK.md → docs/PRODUCTION.md §A–H → docs/STUDY_VOLZE.md §0 + §8 → last 3 rows of docs/RESULTS.md → only the files the task names.
Before ending: update "Where we are" above and add any new lesson as one numbered line in PRODUCTION.md. Commit and push to main.
