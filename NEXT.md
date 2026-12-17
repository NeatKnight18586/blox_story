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
docs/CAMERA.md v2 (2026-12-16): Gneef pace + every cut moves, the Gneef lens (wide lens, low camera, whole figures big, a dense specific place behind every person) + the SCALE LADDER (each place shown in its first 1–2 cuts; close-ups only on key beats), a cut every ~1.0–1.6 s (≈ 0.6–0.8 × voice seconds), the vertical 9:16 frame (top = above, bottom = below, Shorts safe zone), angles carry meaning. docs/STORYBOARD.md: board on the real world (world.json), clay check, MATCH GATE. These replace the older shot menu / drone wides / "big people".

## Process (owner decision 2026-12-16, LESSONS 0)
ONE production line for every episode: script → voice → BRIEF.md → brief2spec (new kits are opt-in presets inside it) → v2:plan → WHOLE low-res reel → owner writes ONE fix list → ONE fix round → final. Owner approves twice (reel, final). No new kit or test sheet before the reel exists. ≤ 45 shots. Farm 20 shards; the session opens its own sheet before reporting.

## Where we are (2026-12-17) — CLAY CHECK of storyboard v2 (sea-rope, 45 setups)
- DONE (farm `clay`, run 50071471645): every board camera rendered FIRST frame 270x480 in the real engine (docked world, real cast, board camera exact, nothing moved): review/sea-rope/clay-1..4.png (board panel | engine frame + flags), clay.json, clay.txt. Matching their panel 16/45; 36 flagged; 0 cameras inside geometry; 15 below luma 0.38 (night: 23, 27 darkest).
- BIGGEST GAPS (chat fixes the BOARD, no engine change): Minnow's bow marks sit 3.3-3.9 studs too high (real deck there is lower: #2 #5 #6 #13 #14; her mark (29,0,10) has no engine ground = "floating": 3 4 10 11 12 21 25 29-31 36 37); the hook arm (#1) and the eye (#23) are not in frame (the real kraken arm/eye is pinned to a world spot, not the board's); #16 crowd hidden (9/2/6 % visible); hero off 0.13-0.24 in #3 #4 #33 #42.
- Not drawn (listed, no new kits): drifter, baby/net, washline, classKnots, knotHand/bestKnot/knife, fogwall, sisterAway; kneel/sit = idle. Wedding + loose rope use the v2 board numbers.
- NEXT STEP: the chat re-boards the flagged setups, re-run `clay` (about 50 min with a cold castprep), then the owner approves real frames, then the reel.
