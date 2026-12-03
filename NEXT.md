# NEXT.md — start here (every new session reads this first; every session updates it before it ends)

## What we are building
Channel: "In this town/world…" Roblox-style story Shorts (YouTube, US kids–teens, all ages). Goal: viral on the Shorts algorithm.
Quality bar: Volze / SensBloxx. Blocky R6 Roblox kids in a world that looks rendered in Blender: crisp 3D, real textures, hard satisfying contrast, bizarre spectacle at frame 0 (docs/PRODUCTION.md §E12, §G).
Owner: Mark. He gives the idea and approves every decision; Claude proposes options. Narration is written in chat, never by Claude Code.

## Where we are (update this block every session)
- Last shipped: E2 "99 Nights in the Forest" (2026-12-03). 60 % stayed-to-watch, felt boring → post-mortem in PRODUCTION §G2–G3.
- NOW: look/camera sprint S1–S3 (docs/STUDY_VOLZE.md §9), engine freeze lifted for it. S1 LOOK + S1b done; S2 CAMERA built (below); next S3 DENSITY + HOOK.
- S1 LOOK built (2026-12-03): opt-in `spec.look5` (engine/look5.js) + golden fixture engine/fixtures/golden (farm: `assets/realism.request` line `golden`). S1 = LOOK FAIL; owner review: confetti crowd, sock-puppet creature.
- S1b (2026-12-03, merged to main with owner approval): crowd kit engine/crowd5.js (rows facing the Hall, ≥ 1.2-stud gaps, hair4 meshes, 12 fabric outfits, look5 shoulder-joint fix), G1 kid-eye super-wide / G2 Volze CU in the cast outfit / G3 drone 65°, G4 dropped, gentler AgX look (opt-in), plaza ground bug fixed (cobble never rendered in S1). Farm: LOOK PASS 6/6 (luma .409, contrast .195, tonal .620, colour 35.4, sat .304, detail 2397). review/golden/S1b-review.png = old vs new. Next: owner side-by-side vs a matched Volze frame (PRODUCTION H3), then S2 CAMERA.
- S2 CAMERA (2026-12-03, branch claude/friendly-gates-yv7yqw, farm run 47054905418): shot palette in engine/camtpl.js (volzeCU · ecu · highDrone · topDown · dronePass · throughObject · superWide · whip, solved from positions), lowWide gates → WARN, framecheck FAILs face cut + blob > 15 % (`v2:framecheck -- --golden`), crowd mode (0.3-stud gap, 404 people), look5 default grade = gentle AgX. Golden re-shot G1 superWide / G2 volzeCU / G3 highDrone + G5 6 s 60 fps flight. LOOK PASS 6/6, framecheck 0 FAIL. Review: review/golden/S2-review.png + S2-flight.mp4. Awaiting owner review + approval to merge to main; then S3 DENSITY + HOOK.
- S2b (2026-12-03, owner review of S2: characters looked uncanny): V10 characters = smooth solid-colour plastic, zero texture (fabric5 / vinyl5 / crowd fabrics now opt-in flags; plastic .55–.60, specular .3, bevel .08, classic crowd colours sat .35–.70, hair one solid colour); blob gate judges the world only (actor id mask); new FAIL "character surface"; G2 re-solved at face 37 %. Farm run 47060583480: LOOK PASS 6/6, framecheck 0 FAIL, character surface PASS; review/golden/S2b-review.png. Awaiting owner approval to merge the whole branch (S2 + S2b) to main.
- S2c (2026-12-03, last round before the style lock): crowd palette = Volze calm (~89 % neutrals, ≤ 15 % red / yellow / green, none within 20 studs of the hero, varied skin, no yellow heads); the hero's blue strip is the purest colour; 1:1 crop solved from the head bounds. Farm run 47070221076: LOOK PASS 6/6 (colourfulness 41.6), framecheck 0 FAIL, character surface PASS; review/golden/S2c-review.png. Awaiting owner approval before pushing to main.
- H1a HERO HEAD (2026-12-03, branch claude/sleepy-dijkstra-8puasp): HERO v2 head kit (docs/hero/HERO_V2.md HEAD) = skin #E3B9A2, 6-panel bucket hat (seam grooves, wide brim flaring 30°, tilted back 7°), propeller + bead stack + `propeller` actor param, silver hair GLB authored in Blender (scripts/v2/hero-hair.py, 35 clumps, 3,896 tris). Opt-in `cast/hero-v2.json` (`headKit: 'hero2'`); cast/hero.json still the shipped hero. Gates PASS (surface, hair fit, GLB, R6 joints); look vs reference: hat close, hair still reads as layered petals, not the soft mop. Review: review/hero/head-turntable.png. Awaiting owner review (≤ 2 rounds), then H1b brow face set, then BODY.
- H1b HERO BODY + FACES (2026-12-03, branch claude/sleepy-dijkstra-8puasp): owner APPROVED the H1a head as is (docs/hero/HERO_V2.md "Approved"). Body kit `avatar-style/herobody.js` (white hoodie, hood roll + drape, drawstrings, kangaroo pocket, no star; 3-band arms; flared charcoal cargo pants with pockets + 3 folds; chunky sneakers), dash brows on every face (`setDashBrows6`, faces6.js; crowd `brows`), 6 hero expressions, brow shell (brows lifted over the hair fringe), `cast/hero.json` = HERO v2 (old hero = cast/hero-v1.json), crowd rule `crowdRuleViolations`. Gates: `node scripts/v2/herobody.js` + `python3 scripts/v2/herobody-sheet.py`; farm: request line `golden herobody`. Review: review/hero/hero-turntable.png, faces.png, find-him.png. Awaiting owner review (<= 2 fix rounds); main NOT pushed (ask the owner first).
- Then E3, built around the plot of "Fool Night" (Netflix anime, Nov 2026). Stage: IDEA (chat).
- Open debt: plan gate support for `fixed` flight stops (then remove stories/99nights/planwaive.js + render.yml waiver); add the frame-0 thumbnail test to episode intake.

## Pipeline (one stage per session, ≤2 review rounds per stage)
1. IDEA → pitch → script → PICTURE_LOCK.md (chat). Frame-0 thumbnail test passes. Owner voices the script (ElevenLabs).
2. Creature/asset design (if new): refs → 6 silhouette thumbnails → pick (PRODUCTION F3).
3. PREVIS: smoke-render every lock row with existing assets.
4. Picker: shots chosen from rendered candidates (scripts/v2/shotpick.js), staging before cameras (E11).
5. ANIMATIC → owner review → FINAL on the farm (60 fps, 1440×2560). Owner downloads the artifact by hand.
6. Owner uploads, sends 48 h numbers + retention graph → docs/RESULTS.md, lessons → PRODUCTION.md.

## Rules for every session
Read: this file → RULEBOOK.md → docs/PRODUCTION.md §A–H → docs/STUDY_VOLZE.md §0 + §8 → last 3 rows of docs/RESULTS.md → only the files the task names.
Before ending: update "Where we are" above and add any new lesson as one numbered line in PRODUCTION.md. Commit and push to main.
