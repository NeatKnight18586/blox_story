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

## Where we are (2026-12-09, CAST-4)
- Branch claude/gallant-ptolemy-j8rs30 (NOT merged). Farm runs 48230037893, 48234940286, 48240475998.
- CAST-4 data PASS: sister = #1 locked by id (scale 0.85); crew = catalog bandanas / knit caps / headscarf / sailor cap / hair / 2 plain hats, 12 different heads, striped + work tops (<= 4 striped, 0 vests found), no red / coral; captain = the only skull tricorn + feather, teal coat (pool shirt 169978193), lean dropped. Sheet review/cast/searope-lineup-c.png.
- STILL FAILING: phone-390 trio (visibility, per-subject): 3 full-body R6 side by side need ~12 studs of width; in 9:16 that caps the silhouette at ~15 % (< 25 %), and tighter they overlap. OWNER DECISION needed: stagger allowed (a small overlap), or a group rule for the trio, or a 2-shot.
- SHOT KIT done (engine/shotkit.js + tests; parts/seashot.js in the fleet world). HOOK PREVIS wired (stories/sea-rope/hook-shots.json, scripts/v2/hook-previs*.{js,py}, farm `hookprevis`, chained after a PASSING cast) but NOT rendered: the cast gate stopped the chain.
- PREFLIGHT gaps (rows fail by design until a kit exists): 2 ship drift + slack rope, 3 rope in the hero's hand to her ship, 6 toddler, 7 families cheering, 10 kids (crew are adults), 18 hammock pose.
- NEXT STEP: owner rules on the phone trio + the gaps, then `cast hookprevis force`; animatic only when every row passes.
