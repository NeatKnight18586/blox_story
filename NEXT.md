# NEXT.md — the one-page brief (read with docs/season1/LESSONS.md; nothing else unless your prompt names it)
Rules for this file: keep it under 700 words. Each session rewrites only "Where we are" (≤ 10 lines) and appends its full notes to docs/archive/NEXT-log-2026-12.md (the old long log lives there).

## What we are building
"In this town/world…" Roblox-style story Shorts (YouTube, US kids–teens, all ages). Owner: Mark; he approves the reel and the final; sessions decide the rest and list assumptions. Narration is written in chat, never by Claude Code.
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
- Gates: HARD (block) = black/empty frames, missing asset, camera inside geometry, detached limbs. SOFT (report only) = visibility %, V1 bands, framing numbers (LESSONS 2).

## Process (owner decision 2026-12-16, LESSONS 0)
ONE production line for every episode: script → voice → BRIEF.md → brief2spec (new kits are opt-in presets inside it) → v2:plan → WHOLE low-res reel → owner writes ONE fix list → ONE fix round → final. Owner approves twice (reel, final). No new kit or test sheet before the reel exists. ≤ 45 shots. Farm 20 shards; the session opens its own sheet before reporting.

## Where we are (2026-12-16)
- YWA-REEL-3 done: reel-v3 rendered FROM THE PANEL BOARD (review/you-win-again/reel-v3.mp4, reel-v3-vs-board*.png) via the `ywareel` farm job; panel camera solver = engine/panelcam.js + engine/ywapanel.js, manga fx = engine/mangafx.js.
- Self-judged vs board: 15/45 match. Hard gates FAIL: camera-in/behind-geometry (S10, S15, S17, S20, S23, S28, S42) + faceless cuts (S10, S12, S17, S21, S23, S24, S29, S37, S43).
- Weak: 4-8, 10, 12-20, 22-24, 27, 28, 31-33, 36-38, 41, 42, 45 (wall/box/prop fills, face cropped or off panel position).
- Missing touches: tear, "?", confetti, sweat drop, fg snake blur, lidless eyes; poses: hug, hand-on-sleeve, plate-setting.
- Owner reviews v3; no fix round without the owner's go.
- YWA-REEL-4 done: reel-v4 rendered FROM THE LAYOUT (review/you-win-again/reel-v4.mp4, reel-v4-vs-board*.png): `camera: layout` (engine/ywalayout.js, greek5 `layoutView`), exact board camera + cast, punches on CAPS words, inserts from live heads, no manga fx. 28/45 match the board; hard gates FAIL on 4 shots (listed face blocked: 10, 16, 20, 42). Main gap: the board's toy sets (bedroom, street, tiers) differ from the real kits (see reel.txt, docs/LIBRARY.md YWA-REEL-4).

