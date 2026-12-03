# NEXT.md — start here (every new session reads this first; every session updates it before it ends)

## What we are building
Channel: "In this town/world…" Roblox-style story Shorts (YouTube, US kids–teens, all ages). Goal: viral on the Shorts algorithm.
Quality bar: Volze / SensBloxx. Blocky R6 Roblox kids in a world that looks rendered in Blender: crisp 3D, real textures, hard satisfying contrast, bizarre spectacle at frame 0 (docs/PRODUCTION.md §E12, §G).
Owner: Mark. He gives the idea and approves every decision; Claude proposes options. Narration is written in chat, never by Claude Code.

## Where we are (update this block every session)
- Last shipped: E2 "99 Nights in the Forest" (2026-12-03). 60 % stayed-to-watch, felt boring → post-mortem in PRODUCTION §G2–G3.
- NOW: look/camera sprint S1–S3 (docs/STUDY_VOLZE.md §9), engine freeze lifted for it. S1 LOOK = revive the three.js realism path, golden set must pass scripts/v2/lookmetrics.py.
- S1 LOOK built (2026-12-03): opt-in `spec.look5` (engine/look5.js; bevelled soft-plastic R6, muted instanced crowd, sculpted DEER bust, AgX punchy) + golden fixture engine/fixtures/golden (farm: `assets/realism.request` line `golden`). Golden set after 2 fix rounds = LOOK FAIL 1/6: detail 353 (≥ 400); luma .405, contrast .192, tonal .586, colour 45.6, sat .363 pass. Low-detail tiles = G2 (smooth plastic face, 271) and G4 (sky + smooth bust, 64). Awaiting owner side-by-side + decision: Blender Cycles spike (D1) or reframe G2/G4. review/golden/. Branch claude/s1-look-exact-spec-s8vbfc (not yet on main).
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
