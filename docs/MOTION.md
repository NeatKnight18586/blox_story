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
Shot level: `light: {fill: 0..1, key?: 'sun'|'front'}`. Episode level: `captions: true` (word-by-word, docs/STORYBOARD.md).

## Where it lives
- Kit: `engine/acts.js` (+ tests in tests/v2/acts.test.js), LIBRARY line "MOTION KIT". Episode adapters (e.g. engine/lflayout.js) only translate their scene coordinates; they never re-implement motion.
- First proof: The Last Floor motion test (review/last-floor/motion-test.mp4). Until that proof is approved by the owner, boards may already carry `act` (the schema above is fixed).

## How another episode turns it on (Claude Code)
1. Board: set `v3: true` (with `v2: true`) on the layout and give cast entries `act: [...]` (schema above; a word = its first occurrence, the same step kind twice on one word = the next, `nth: k` to pick). `at` = seconds from the SHOT start (the shot's first VO word). Optional per shot: `light: {fill, key}`, `expectEnd` (last-frame boxes), `captions: false`; layout `captions: true` burns word-by-word captions into the reel / final (never clay).
2. Spec: the layout adapter copies all of it (`engine/lflayout.js layoutSpecLF` → spec `acts: true`, `lay.v3`, `lay.words`); another episode's driver calls the same kit: per cut `planCast(cast, {words, dur})` once, per frame `sampleActor(plan, t, {plans})` → `applyPoseSample(actor, s.sample, {position, yaw})` + `faceVariant(face, {blink, dart})`; `crowdAlive(T, group).update(t, subject)` for every visible extra group; `fillRig(T, scene).set(cam, subjectHead, shot.light)`. Reference driver: `engine/fixtures/lastfloor/eplayout.js` (setupActs / stepActs / gateActs). Plan errors (a word not spoken, a move that cannot reach its end mark, hands that cannot meet) are HARD in v2:plan, never silent.
3. Handshakes: place the two actors with `handshakeMarks(centre, yaw)` (the right hands line up), turn them with `{t:'turn', yaw, lookAt:'<partner>'}`, then ONE `{t:'gesture', clip:'handshake', with:'<partner>'}` drives both arms.
4. A `town` extra with acts becomes the NEW13-style cast actor (the instanced crowd cannot walk / climb); every other extra stays instanced and gets the crowd idles.
5. Captions: `node scripts/v2/acts-captions.js --spec <spec> --out captions.json` then burn (`scripts/v2/lf-motion-collect.py burn()` is the reference). Proof render: `scripts/v2/lf-motion-test.js` + farm request `lfmotion` (assets/realism.request).
