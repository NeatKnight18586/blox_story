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

## Where we are (2026-12-17) — ONE WORLD (owner decision 2026-12-17)
- sea-rope: the REAL sister's ship docks beside ours (opt-in `fleet.dock {gap: 8, lockDeck: true}` in stories/sea-rope/staging.json -> spec.fleet -> engine/fixtures/fleet/world.js DOCK): parallel (same yaw), beam to beam on her old side, u = 0 abeam, rail-to-rail 8 studs, her deck top locked to ours; fleet ships the move touches are pushed out (listed in the world export). The 6-stud neighbour-flat set cheat is OFF for sea-rope (`sets.json nbFlat: false`, opt-in).
- The DS-* goldens / deck-set matches (review/sea-rope/deckset*) describe the OLD set (flat 6 studs away): history, not the target. Other episodes and tests/v2/golden-shots are untouched.
- world.json re-exported on the farm (keyword `world`): same board frame, `gap`, every hero mast / yard / sail (`spars`), `dock` checks (hull / castle / mast intersections, deck-height difference), cleat numbers for the docked world (engine/sealayout.js CLEAT_S still holds the old 6.2: the reel must read world.json extras). Sheet: review/sea-rope/world-sheet.png.
- NEXT STEP: owner reviews the sheet; the chat re-boards the cameras on the docked world; then the reel.
