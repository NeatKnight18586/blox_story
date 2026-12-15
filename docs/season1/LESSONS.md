# LESSONS (owner rule: never repeat a mistake). Read before every session. Each line = a mistake we paid for + the rule.

## Verify (the biggest gap: sessions rendered blind and reported "done")
1. LOOK BEFORE YOU REPORT. After a farm run, `git pull` the results commit, open every review sheet yourself (Read, ≤ 1600 px), and check each tile against its MUST SEE. Report what you SAW, tile by tile. Never report a sheet you did not open.
2. HARD GATES BLOCK: black or empty frames, a missing asset (named by id), a camera inside geometry, detached or floating limbs. Everything else (visibility %, luma, framing numbers) is REPORTED, never blocking. The owner approves twice per episode: the reel and the final. Never switch a gate off or fake an event to pass it.
4. NO SILENT FALLBACKS. A missing asset/texture/model is a hard FAIL naming its id; never a default body, black box or stand-in. (Hero rendered as a bare default head.)
5. REAL ASSETS ON EVERY SHEET. Stand-ins/synthetic meshes are for local code tests only and never reach a farm or review sheet. (Faceless dummies in the animatic.)

## Build
6. PREFLIGHT FIRST: list every MUST SEE vs what the engine can show today; STOP on any gap that needs a new kit. (Kits lived only in a fixture; caught in time.)
7. REUSE, DON'T RE-CREATE: one code path. A kit used in the episode must call the same code as its look-dev fixture; MATCH GATE (same camera, ≤ 2/255). (seawire rebuilt the look: box ships, red kraken.)
8. ROOT CAUSE, NOT HACKS: no per-shot gains, colour grades, camera-attached lights or exposure loops. Light = one HDRI + one sun + one exposure on look5. (Pink then milky wood, 4 wasted rounds.)
10. STATELESS IN t: every animated thing is a pure function of time (shard seams must match ≤ 2/255).
11. ONE PHASE PER SESSION, decoupled: never couple a risky task (golden baseline, catalog search) with the main task. (Golden failure blocked the cast.)

## Process
12. REEL FIRST (tracer bullet): no new kit, look-dev or test sheet before the episode's whole reel exists; new needs go on the fix list. (Months of kits before a single full animatic.)
13. VOLZE CAMERA: each flight group is one continuous move; open each place WIDE AND DENSE (whole scene, characters readable, 3 depth layers); bimodal sizes; sun beside/behind camera; subjects in narration order.
14. SAVE AS YOU GO: commit + push after each part (usage limits stopped sessions mid-work and lost files).
15. FARM: keywords on LINE 1 of assets/farm.request; ≤ 20 shards; collect ALWAYS commits images + gates.json (even on failure); external APIs (Roblox, Poly Haven) paced with backoff + cache (429s).
16. OWNER DECIDES, WITH EVIDENCE: show links/images (asset pages, candidate sheets with numbers) before asking for approval.

## Look + content (owner decisions)
17. Volze contrast: realistic world (Poly Haven CC0 ships/props/skies, look5), genuine Roblox R6 characters from real Creator Store/catalog assets. The hero's red beanie is the only strong red; crew calm.
18. Family-safe: weapons only worn/at rest, never aimed or used on anyone; no blood/injury. No film/TV characters or look-alikes, whatever the store says (IP belongs to the rights holder, not the uploader).
19. COMPOSE WITH SMALL SETS, NOT SOLVERS. Compose with small camera-facing story sets + fixed camera setups relative to the actors + an art-directed light rig per setup; solvers only search, never compose. (Auto-solved marks failed 93/94.)
20. COMPOSE BY CONSTRUCTION. Shots are specified in screen terms (where each face sits, how big) and the camera is solved from them; approved compositions become golden tests. (engine/shotkit.js COMPOSITION + tests/v2/golden-shots.test.js)
21. Prompts state the finished picture with reference images; decisions are made with the owner in chat; the session researches, then chooses the numbers itself and lists its assumptions.
