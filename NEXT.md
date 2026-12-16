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

## Where we are (2026-12-16, STORYBOARD round)
- Branch claude/gallant-ptolemy-j8rs30 (not merged), main merged in. The reel is now COPIED from the owner-approved board stories/sea-rope/board/layout.json (BRIEF `camera: layout`): engine/sealayout.js (board studs -> the real hero hull frame by ONE anchor: x = keel toward the bow, z = across the gap, y = deck), parts/seastage.js enterLayout / layoutDress (cast on the board marks, each on the real ship under its mark; occlusion-fade dressing keeps the camera exact), scripts/v2/searope-reel.js `layout` shots (camera pos/look/vfov/roll, push = dolly 8 %, punch-ins 15 % on the CAPS cue words, inserts / reverses as listed), vs-board pages in the join.
- Rough panels 23 24 26 27 43 keep the closest real view (eye, dive, whirlpool, fleet from above); props with no kit (drifter, fogwall, knife, plank, sisterAway) are not drawn; the sister's ship cannot be removed on 38+.
- Farm run 49780889913 (animatic.mp4, vs-board-1..8, reel.txt): setups matched 36/45; nudged on a hard gate 2, 14, 19, 37; rough 23 24 26 27 43; faces in 56 % of people cuts. HARD GATES FAIL: 13 black frames (S19 from frame 2788), camera inside geometry S33c1/c2, S35c3, S37c2; many actors "floating" (no deck found under the mark). Weakest seen: #2 #5 #18 #19 #20 #22.
- Next: owner fix list on vs-board pages + animatic (likely: deck lookup under marks, clearance on 2/19/33/35/37). No second run without the owner.
