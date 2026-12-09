# NEXT.md — the one-page brief (read with docs/season1/LESSONS.md; nothing else unless your prompt names it)
Rules for this file: keep it under 700 words. Each session rewrites only "Where we are" (≤ 10 lines) and appends its full notes to docs/archive/NEXT-log-2026-12.md (the old long log lives there).

## What we are building
"In this town/world…" Roblox-style story Shorts (YouTube, US kids–teens, all ages). Owner: Mark; he approves every decision, Claude proposes options with evidence (links, numbered candidate sheets). Narration is written in chat, never by Claude Code.
Current episode: stories/sea-rope ("The Sea Takes One Rope"): script.txt + voice.flac (owner VO, 113 s) + cues.json + PICTURE_LOCK.md (72 rows, 16 flight groups F1–F16).

## The look (owner-approved, frozen)
- Volze contrast: a REALISTIC world (Poly Haven CC0 ships, props, skies; look5; one HDRI + one sun + one exposure; no per-shot hacks) with genuine Roblox R6 characters (Creator Store models + catalog items, real textures).
- Sky presets: dusk = syferfontein_6d_clear_puresky, night = qwantani_moonrise_puresky; rotate the sun beside/behind the camera on hero shots.
- Volze V1 bands per frame (scripts/v2/lookmetrics.py): luma 0.38–0.62, RMS 0.17–0.26, colourfulness 28–60.
- Hero = red bear beanie (his own cream/green outfit); the beanie is the only strong red. Sister = a normal little girl in everyday clothes (not a pirate). Knotmaster = THE CAPTAIN (original rogue captain, teal coat, cast/captain.json). Crew = remixed Creator Store pirates, calm palette, faces visible, weapons at rest only.

## The camera (owner decisions 2026-12-09)
- SHOT MENU, not hand-made cameras. Every PICTURE_LOCK row picks one: DRONE WIDE (high 3/4, whole ship + people), GROUP (2–4 characters, waist up), CLOSE-UP (one face), DETAIL (knot, hands), TOP-DOWN (spiral, whirlpool).
- GROUP FRAMING (stolen from Unity Cinemachine Target Group, math only): list the row's subjects; the engine fits all of them in frame from the chosen angle at a framing size, then a deoccluder pulls the camera out of any wall/mast/hull. The whole scene is in frame by construction.
- MOTION: slow moves + cuts (push in, rise, orbit, drift); no long continuous flights.
- SCALE, mixed by beat (owner: varied and creative): story beats readable (characters ≥ 1/6 of frame height); spectacle beats epic (fleet, kraken, whirlpool) WITH a readable foreground anchor (hero or sister close to camera) so scale and emotion read together; vary sizes shot to shot (never two of the same size in a row), wide → close for emotion, close → wide for reveals.
- Gates on every shot: visibility (subject ≥ 25 % of frame, ≥ 8 % for epic wides; ≥ 90 % unoccluded), clearance ≥ 2 studs, no black/empty frames, V1 bands.

## Process
Previs before animatic, sequence by sequence, owner approves each: HOOK (F1–F4) → MIDDLE → CLIMAX + PAYOFF → FINAL render. One phase per session; save as you go; the farm (20 shards, keywords on LINE 1 of assets/farm.request) always commits review images; the session opens its own sheets before reporting (LESSONS 1).

## Where we are (2026-12-09, CAST-5 + HOOK PIECES; branch claude/gallant-ptolemy-j8rs30, NOT merged)
- BUILT + unit-tested (npm test green except the pre-existing roblox R1 test): deckhand crew remix (cast-remix.py, 4 gates pass: crew_deckhands/heads/tops/no_red), GROUP RULE (engine/shotkit.js groupRule + seagate measureGroup), 6 hook pieces (parts/seapieces.js, LIBRARY.md lines), kids TODDLER/KID01-03, hook-shots.json rows with pieces, hook-previs.js/-join.py.
- STOPPED (LESSONS 3): farm run r8 cast job FAILS gate `visibility` on the phone-390 trio (best: silhouette 27 % ok, but SISTER face 0 % / body 13 % unoccluded behind hero+captain, HERO body 57 %, KNOTMASTER face 97 %; deoccluder found no clear slide). The hookprevis chain therefore did NOT run: rows 1-18 previs, hook-previs.png and the animatic are NOT produced. Pieces are unverified in the real world.
- Gate NOT loosened. 8 farm retries: full-body 3 people on a 390x693 frame with 25 % silhouette and 100 % faces is at the edge; staggering puts the small sister behind. OWNER DECISION needed: (a) sister at front-centre with hero/captain flanking and behind (needs a spot choice in seashot groupOffsets), (b) allow 2-person phone shots, (c) relax body >=85 % to ~70 %.

