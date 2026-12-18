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

## The camera (owner decision 2026-12-16)
docs/STORYBOARD.md (owner 2026-12-16): storyboard first — the chat session boards every setup as a projected layout (stories/<slug>/board/layout.json), the owner approves it, Claude Code renders by copying it.
docs/MOTION.md (2026-12-18): every cut carries an ACTION, everyone ALIVE, eyelines, the shared motion kit engine/acts.js. docs/CAMERA.md v2 (2026-12-16): Gneef pace + every cut moves, the Gneef lens (wide lens, low camera, whole figures big, a dense specific place behind every person) + the SCALE LADDER (each place shown in its first 1–2 cuts; close-ups only on key beats), a cut every ~1.0–1.6 s (≈ 0.6–0.8 × voice seconds), the vertical 9:16 frame (top = above, bottom = below, Shorts safe zone), angles carry meaning. docs/STORYBOARD.md: board on the real world (world.json), clay check, MATCH GATE. These replace the older shot menu / drone wides / "big people".

## Process (owner decision 2026-12-16, LESSONS 0)
ONE production line for every episode: script → voice → BRIEF.md → brief2spec (new kits are opt-in presets inside it) → v2:plan → WHOLE low-res reel → owner writes ONE fix list → ONE fix round → final. Owner approves twice (reel, final). No new kit or test sheet before the reel exists. ≤ 45 shots. Farm 20 shards; the session opens its own sheet before reporting.

## Where we are (2026-12-18) — CLAY CHECK 2 of storyboard v2.1 (sea-rope, 45 setups; farm run 50125759595)
- DONE: 45/45 first frames with the board's story pieces in frame (opt-in only, docs/LIBRARY.md "CLAY CHECK 2"): kraken eye (#23 full size x1.25) / arm staging, hook rope, net+baby, washline, knots in hands, sisterAway, fog wall, held poses (sit/kneel/lean/handUp), night lanterns as PointLights. Matching their panel 12/45 (was 16); luma < 0.38: 5 (26, 27, 33, + 2 dusk: 2, 10).
- ONE night lantern multiplier x3 (owner cap) is TOO HOT in close-ups: #16 19 20 28-30 32 34 35 37 39 42 burn to white (luma .6-.9). Next: x1.5-2 is probably the single value; owner/chat decides, then re-render DKN only.
- NOT IN FRAME: #1 hook arm + rope, #24 eye + 2 arms (no kraken visible; the staging log is in review/sea-rope/clay.txt); #25 arm reads as a pink glow, #5 camera inside geometry (0.28), #12/#36 Minnow hidden (0 / 4 %), #16 crowd hidden.
- Missing, no preset: drifter ship (#2), washline cloths (#7), knife blade (#35).
- NEXT STEP: chat re-boards the flagged setups; fix kraken #1/#24 visibility; owner approves real frames; then the reel.
