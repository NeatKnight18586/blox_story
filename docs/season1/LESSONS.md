# LESSONS (owner rule: never repeat a mistake). Read before every session. Each line = a mistake we paid for + the rule.

## 0. THE PRODUCTION LINE (owner decision 2026-12-16; overrides anything below that conflicts)
Since late November we built tools instead of episodes: kits polished alone, test sheets, candidate rounds, blocking gates. Nothing reached the end. The old line shipped episodes in ~2 days. So:
- REEL FIRST (Pixar story reel / tracer bullet). Script → voice → BRIEF.md → brief2spec → v2:plan → WHOLE low-res animatic → owner writes ONE fix list → ONE fix round → final. A second fix round only for a real story problem.
- OWNER APPROVES TWICE per episode: the reel and the final. A brand-new spectacle world may get ONE look-dev approval before the reel; nothing else.
- NO NEW KIT, LOOK-DEV OR TEST SHEET before the episode's whole reel exists. Anything missing goes on the fix list, shown with the closest existing shot.
- ONE PIPELINE. New kits plug into brief2spec as opt-in presets (camera templates, locations, verbs); never a parallel shot system.
- PREFLIGHT = grep docs/LIBRARY.md before building anything (the R6 acting library was rebuilt by mistake).
- SCOPE: ≤ 45 setups (cuts ≈ 0.6–0.8 × voice seconds, a cut every ~1.0–1.6 s, see CAMERA.md), ≤ 4 locations; reuse sets and worlds first.
- CAMERA: docs/CAMERA.md (house standard v2: Gneef pace + scale ladder + vertical 9:16 + angles carry meaning) is the camera for every episode; read it before any shot work.
- STORYBOARD FIRST (owner 2026-12-16): docs/STORYBOARD.md. The chat session boards every setup as a projected layout (exact blocking + camera numbers in stories/<slug>/board/layout.json); the owner approves the board; Claude Code renders the reel by COPYING it, never by guessing cameras. The board is drawn ON the real world (world.json export), shown to the owner beside real-engine clay frames, and the render is held to it by a hard MATCH GATE. No manga effects.

## Verify
1. LOOK BEFORE YOU REPORT. After a farm run, `git pull` the results commit, open the review sheet yourself (Read, ≤ 1600 px), and report what you SAW. Never report a sheet you did not open.
2. HARD GATES BLOCK, SOFT GATES REPORT. Hard: black or empty frames, a missing asset (named by id), a camera inside geometry, detached or floating limbs. Soft (report only, the owner judges in the reel): visibility %, luma bands, framing numbers. Never switch a gate off or fake a pass.
3. NO SILENT FALLBACKS. A missing asset is a hard FAIL naming its id; never a default body, black box or stand-in.
4. REAL ASSETS ON EVERY SHEET. Stand-ins are for local code tests only.

## Build
5. REUSE, DON'T RE-CREATE: one code path; a kit in the episode calls the same code as its look-dev (match gate ≤ 2/255).
6. ROOT CAUSE, NOT HACKS: light = one HDRI + one sun + one exposure on look5 (per-shot exposure trim ±0.5 stop allowed); no per-shot colour grades or camera-attached lights.
7. STATELESS IN t: every animated thing is a pure function of time (shard seams ≤ 2/255).
8. COMPOSE WITH SMALL SETS + FIXED SETUPS, NOT SOLVERS; approved compositions become golden tests (engine/shotkit.js, tests/v2/golden-shots.test.js).
9. Candidates only for a decision the owner actually has to make (a new world, a new character); everything else the session decides and lists as assumptions.

## Process
10. ONE PHASE PER SESSION; never couple a risky side task with the main task.
11. SAVE AS YOU GO: commit + push after each part.
12. FARM: keywords on LINE 1 of assets/farm.request; ≤ 20 shards; collect ALWAYS commits images + gates.json; external APIs paced with backoff + cache.
13. Prompts state the finished thing; decisions happen with the owner in chat; the session never interviews, it chooses and lists assumptions.
14. Show the owner links/images before asking him to approve anything.

## Look + content (owner decisions)
15. Volze contrast: realistic world (Poly Haven CC0, look5) + genuine Roblox R6 characters from real Creator Store/catalog assets. The hero's red beanie is the only strong red.
16. Family-safe: weapons only worn/at rest, never aimed or used on anyone; no blood/injury. No film/TV characters or look-alikes, whatever the store says (IP belongs to the rights holder, not the uploader); no Roblox logo.
17. SEE BEFORE YOU PIN: never pin a catalog/store asset by its name, keyword or thumbnail colour alone; render it on a candidate sheet (with a face CU for anything on the head) and let the owner pick (CAST 4: a "straw hat" was a cat head in a watermelon).
18. NO SETTINGS CHANGES WITHOUT THE OWNER: never change environment, network allowlist, permission or account settings on your own; stop and ask (CAST 4 added a host without asking; owner kept it, 2026-12-15).
19. TOO CLOSE TELLS NO STORY (The Last Floor board reel, 2026-12-16, owner: "too close, faulty, lacking"): long lenses on empty backgrounds (bark, sky, fog) hid every place and the story's height. Gneef is close too, but with a WIDE lens, a LOW camera and a DENSE place behind every person. Board with the scale ladder + the Gneef lens (CAMERA.md) and use the tall 9:16 frame for height.
20. BOARD ON THE REAL WORLD (same reel, matched 26/44): the board was drawn on a toy copy of the sets, so the render could not match it. Export world.json from the engine first, draw over it, clay-check every camera before the owner approves, and enforce the MATCH GATE; a miss is fixed in the board, never by silently moving actors or cameras.
21. COPY ≠ FREEZE (The Last Floor reel v2, 2026-12-18, owner: "why are they static?"): the board gave poses on marks and the reel was told to copy them exactly, so 62 of 83 cuts were statues. Board actions (walk/climb/turn/react) per cut, keep everyone alive, gate only the first and last frames (docs/STORYBOARD.md, docs/MOTION.md; the shared kit is engine/acts.js, never an episode-only copy).
22. HEAVY LOOK (The Last Floor reel v2, 2026-12-18, owner: "sad, boring, heavy"; measured mean saturation 0.29, brightness 0.46, 30 % of frames near grey). Causes: photo-real textures (bark scan, grey gravel, photoreal giant) next to plastic toy characters; flat grey light with no rim light or warm/cool contrast; haze and dark leaf/bark ceilings filling frames; sad/neutral faces dominating. NOT changed in The Last Floor (owner). For the NEXT look review (STYLE_LOCK window): a bright, saturated, toon-clean world that matches the plastic cast (target mean saturation >= 0.40, brightness >= 0.55), a strong sun with rim light on every character, haze only for far depth, never let a dark texture own more than a third of a frame. Manga effects stay banned; energy comes from story, acting and camera.
23. SHONEN = THE PLOT, not effects (owner 2026-12-18): bright and lively starts in the script. Write every episode on the shonen spine in docs/STORY_CRAFT.md (underdog with a stated dream, a rival, a public humiliation, the trial, the turn where will beats rank, friends/crowd rally, rival becomes ally, a hype payoff). Check the script against it BEFORE recording the voice.
24. REBUILT WHAT WE HAD (2026-12-19): the MOTION KIT session wrote new motion on poses.js while the approved, style-locked movement (rbxclips R2c real Roblox clips + spring6 + crowdTracks + visemes, proven in engine/fixtures/move) sat unused; the proof showed detached-looking arms and a flailing climb. Before ANY engine work: grep docs/LIBRARY.md + docs/STYLE_LOCK.md and wire the locked piece; new code only for what is truly missing.
25. THE EYE SETS THE CAMERA (2026-12-19): after five clay rounds that each missed by a little, camera numbers move to the session that sees the real frames; the chat writes intent (docs/STORYBOARD.md "Who sets the camera numbers"). Same lesson as 24 for captions: the motion test invented white captions while the locked pop-shorts-v7 existed — the chat's prompt asked for them without checking. Prompts name the locked piece, never describe a new one.
