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
docs/CAMERA.md: the Gneef camera standard (pace mixed by beat, every cut moves, low camera, big people, foreground layer, dutch on hook/tension, face + object, warm light + bloom + depth of field). It replaces the older shot menu / drone wides.

## Process (owner decision 2026-12-16, LESSONS 0)
ONE production line for every episode: script → voice → BRIEF.md → brief2spec (new kits are opt-in presets inside it) → v2:plan → WHOLE low-res reel → owner writes ONE fix list → ONE fix round → final. Owner approves twice (reel, final). No new kit or test sheet before the reel exists. ≤ 45 shots. Farm 20 shards; the session opens its own sheet before reporting.

## Where we are (2026-12-16, CAMERA.md round)
- Branch claude/gallant-ptolemy-j8rs30 (not merged), main merged in (CAMERA.md present). Kit (opt-in `camera: gneef`): engine/camrecipe.js (cuts on stressed words, punch-ins, push-in/out, dutch, tilt/pan cap), fg layer, light pass, low face SETCAMS (HOOK SIS HR HC RAILX FOG3 RT DECKW HANDF). BRIEF = 45 setups / 101 cuts / avg 1.13 s.
- Farm run 49719358763: HARD GATE FAIL (cut S29c3, RT punch 32 %, clearance 0.22 < 0.3); black 0, joint gap 0, seams max 2.30. Faces measured in 46/82 people-cuts (56 %; the metric reads "y" on #21/#45, which show no face). 14 cuts below luma .38.
- SEEN: the foreground rope / lantern renders as a huge sharp tan stick / block over ~40 % of the cuts (the DOF does not blur near layers): turn `fg` off or make it small + blurred. HANDF #21 (inside the coat), #35 and #45 (torso) still miss the face. SIS works (sister's face reads in 3/11/13/31/37). Hook shows hero + rope, but no tentacle/arm and the fleet is barely visible.
- Next: owner fix list on review/sea-rope/reel-sheet.png + animatic.mp4 + reel.txt (per cut). No second run without the owner.
