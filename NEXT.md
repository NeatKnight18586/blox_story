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
BRIEF → brief2spec → plan → reel → one fix list → one fix round → final. Max ~45 shots per episode. HARD gates only block (LESSONS 2); the owner approves the reel and the final. REEL FIRST (LESSONS 12). One phase per session; save as you go; farm = 20 shards, keywords on LINE 1 of assets/farm.request; the session opens its own sheets before reporting (LESSONS 1).

## Later (queued, not now)
- D/D2 group shot: solve inside the hook previs (not by more set tweaking).
- Lanterns visible in frame (they read as none on the deck set).
- Kraken arm in E.

## Where we are (2026-12-15)
- REEL DONE (run 49595208676): stories/sea-rope animatic through the old line: BRIEF.md (45 shots, 72 lock rows each covered once) -> brief2spec (sea: reel) -> plan -> 20-shard farm render. HARD GATES PASS (6830/6830 frames, 0 black, clearance min 1.97, joint gap 0).
- Owner: watch review/sea-rope/animatic.mp4 (540x960, 60 fps, voice, 113.8 s), sheet review/sea-rope/reel-sheet.png, notes review/sea-rope/reel.txt. Write ONE fix list.
- Fix-list seeds: 33 shots carry `flag:` (no fitting preset; see BRIEF.md MERGES); deck shots have a frozen ocean (t=20); luma soft flags on view shots; deck face/body visibility reads 0.00 (metric not wired for reel); seam jump at frame 3755.
- Presets: engine/seapresets.js (golden + spectacle + deck marks + verbs); reel2spec.js; searope-reel.js. Next: owner fix list -> one fix round -> final.
