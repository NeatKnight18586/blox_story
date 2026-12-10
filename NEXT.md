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

## Where we are (2026-12-10)
- DECK SET v2 (built set, film-style) pushed on claude/gallant-ptolemy-j8rs30; farm run 48499993963 (earlier run's join crashed, fixed). All 8 frames RENDERED, set BUILT (planks 10, rails 3, posts 20, barrels 3, crate 1, mast 1, hammock, washing line, flat strakes 11; 2160 real tris hidden). ALL 8 FAIL their gates. Sheet review/sea-rope/deckset.png.
- Exposure: ONE value 1.308 (calibrated on DS-01 to luma .485; trace .428>.447>.459>.467>.473). Frame luma: DS-01 .47, DS-02 .44, DS-07 night .43 pass; DS-03 .59, DS-04 .57 too bright; DS-05 .23, DS-06 .31, SPI-01 .37 too dark. Face luma .57-.69 on MED/CU (lit).
- MED/CU: framing wrong. Camera 4-7 studs from the group but the built deck/rails/neighbour flat are NOT visible; backdrop is the real fleet; a large flat cream block (torso) fills the lower frame; mast/hammock sit between camera and the actors (DS-02: HERO face 23%, captain body 11-17% unoccluded); clearance .35-.48 studs < 2.
- WIDE (DS-05/06): characters ~11-19% high, tiny on a real boat; the built deck is not what the camera sees, 0-11% face visible, dark.
- NEXT (owner decides): verify camera/set coordinates (set space vs ship space; camera aimed at wrong deck?), move the mast/hammock out of the sight-line, lift the WIDE exposure only via light rig (one exposure stays).
