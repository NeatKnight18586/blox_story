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

## Where we are (2026-12-09)
- main: ocean, realistic fleet, kraken kit, underwater + whirlpool, LESSONS.md, this brief.
- sea-rope episode branch claude/gallant-ptolemy-j8rs30 (NOT merged): CAST-3 fix, then SHOT KIT + HOOK previs F1-F4.
- You Win Again branch claude/rostoriez-you-win-again: GREEK-2 imports; GREEK-4 theatre kit (parts/locations/theatre.js) + look-dev sheet review/you-win-again/theatre-sheet.png (run 48290772679).
- GREEK-4 result: T1-T5 gates PASS, T6 phone crop FAIL (medusa + hero cover 7 % < 8 %); look under the Volze bands on every tile (rms 0.12-0.20, colourfulness 13-21 on the stone tiles). Stone pick C1 rock_wall_08 (score 1.001), dark grey, not limestone.
- Owner decisions taken: crowd = the 3 GREEK-2 townsfolk (GREEK-3 remixes never ran); Medusa total height 12.5; stage depth 6 -> 11 (her hair clears the skene) needs owner OK.
- GREEK-3 cast (run 48426004213): review/you-win-again/greek3-cast.png, 16/16 tiles gate PASS (Medusa G2 wig 1x/2.5x, Mae M-A/B/C, Mom A/B, Zeus, Minotaur axe REMOVED by colour, pet, T1-T6); G38 importer hard-FAIL + G14 IP-RED done. Owner picks Mae + Mom.
- NEXT STEP: owner review of the theatre sheet; fix T6 crop (centre on medusa + hero), a lighter CC0 limestone, crowd palette (gold G245 = a third of the crowd); then GREEK-3 remixes.
- main: ocean, realistic fleet (look5 re-base), kraken kit, underwater + whirlpool (SEA-2b), LESSONS.md, this brief.
- Episode branch claude/gallant-ptolemy-j8rs30 (NOT merged): voice + cues, PREFLIGHT.md, wiring (parts/seawire.js, match gate 0/255), knots + props kit, Creator Store importer + r6genuine (engine/store6.js), cast data (cast/searope.json, cast/captain.json).
- Last result: CAST-2 lineup failed (cameras inside walls/behind the wheel, black squares on crew chests, red coats compete with the hero, 6 crew faces covered).
- NEXT STEP: CAST-3 fix (visibility gate, sister candidates, captain visible). THEN: SHOT KIT (shot menu + group framing + deoccluder) + HOOK previs F1–F4.
- store6 transplanted to main (PR #60); farm --store wiring + HERO v3 swap pending (arrive with the pirate merge or own phase).
- Episode plan rules: the kids-format plan rules (pan cap, moving-shot cap, hero-first) do not fit this episode; use an episode rule profile approved by the owner, never switch rules off silently.
