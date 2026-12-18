# MOTION.md — the house motion standard (owner 2026-12-18; every episode, every session)
Why: The Last Floor reel v2 copied a board of poses on marks, so 62 of 83 cuts were statues ("why are they static?"). A frozen character reads as dead on screen; even a character doing nothing keeps moving a little (breathing, blinks, eye darts, head support). This doc is the rule. The MOVEMENT itself already exists and is style-locked (docs/STYLE_LOCK.md "Movement", proven in engine/fixtures/move + scripts/v2/movegate.js): real Roblox R6 clips `engine/rbxclips.js rbxRegistry({r2c: true})` (walk / run / jump / sit / climb / wave / point / cheer / emotes, Humanoid-style travel via `gait`), spring story poses + crowd idles `engine/spring6.js` (`samplePerformance`, `crowdTracks`: ≤ 10 % of a crowd moving at once), r6clips `IDLE_VARIANTS`, mouth flaps `engine/visemes6.js`, steady follow `engine/steadycam.js`. Every episode driver USES that stack; `engine/acts.js` is only the board-schema → clip-track compiler (no motion maths of its own).

## Rules for every board (chat) and every render (Claude Code)
1. Every cut carries an ACTION for its main subject: walk (from → to), climb (dy), turn / look-at, a gesture on a spoken word, or a reaction (face + body). A held pose is allowed only as a deliberate beat (≤ 1 in 5 cuts), and even then the ALIVE layer runs.
2. ALIVE layer is always on: breathing, blinks (2-5 s), eye darts, weight shifts, head micro-turns — for the cast AND every extra. Crowds: 4+ idle variants, random phase, some talk to a neighbour, some look at the action. Never two neighbours in sync.
3. Eyelines: characters who interact face EACH OTHER (turn / lookAt), not the lens. Cheat toward camera by ≤ 30°, never a line-up facing the lens.
4. No stiff poses: cheers are arms up in a natural V, pointing has a lead-in, nobody holds arms straight out for a whole cut.
5. Light every face that matters (`light.fill`); no subject lost in shade.
6. MATCH GATE v3 checks the FIRST frame against the start marks and the LAST frame against the end marks; motion in between is free. "Copy the board" = copy marks, cameras, timing and ACTIONS — never freeze.

## Acts schema (board → engine)
cast entry `act: [...]`, each step keyed to a spoken `word` (or `at` seconds from the cut start):
- {t:'walk', to:[x,y,z], word, gait:'walk'|'run'} · {t:'climb', dy, word} · {t:'turn', yaw | lookAt:[x,y,z] | lookAt:'<who>', word}
- {t:'gesture', clip, word}: wave, point, cheer, nod, shake, shrug, reach, handshake (two actors), hug, sit, stand-up, fall, look-down, look-up
- {t:'face', face, word}
Shot level: `light: {fill: 0..1, key?: 'sun'|'front'}`. Episode level: `captions: true` = the LOCKED pop-shorts-v7 style via scripts/v2/captions.py + assemble.py (docs/STORYBOARD.md); never a new caption renderer.

## Where it lives
- Kit: `engine/acts.js` (+ tests in tests/v2/acts.test.js), LIBRARY line "MOTION KIT". Episode adapters (e.g. engine/lflayout.js) only translate their scene coordinates; they never re-implement motion.
- First proof: The Last Floor motion test (review/last-floor/motion-test.mp4). Until that proof is approved by the owner, boards may already carry `act` (the schema above is fixed).
