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
- Golden shots SAVED (owner-approved, dressed): DS-Ad, DS-A2d, DS-B, DS-C, DS-E2. Run 49435341194 (worldFix): D FAIL luma 0.38, D2 FAIL luma 0.29; edge stacks cover the pair, no lantern/kraken in view (see Later).
- ANIM-1 (this session): animation kit built. engine/animlib.js + data/animlib.json (Roblox R6 Animate/emote clips via farm cache + 6 authored acting poses), player = 0.2 s crossfade, pure in t; scripts/v2/anim-fetch.js; farm keyword `anim` -> review/sea-rope/anim-sheet.png + anim.mp4.
- Farm round 5 PASS: 360/360 video + 19/19 sheet frames, joint gap 0, shard seams exact (cause of earlier fails: camera solved from the previous frame's pose), video luma 0.40-0.43. Official Roblox ids (11 Animate/emote KeyframeSequences) fetched + parsed; same length/keys/loop as the TSE clips we play (review/sea-rope/anim-fetch.json).
- Next: owner looks at anim-sheet.png / anim.mp4; then SHOT KIT + HOOK previs F1-F4 with these clips.
