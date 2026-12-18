# Paste-only prompt — MOTION KIT for board v3 (no reel). One phase, one session. Model: Opus.

```
You are the MOTION KIT session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first).
READ FIRST, nothing else unless named: docs/season1/LESSONS.md (section 0 + 21), docs/STORYBOARD.md (the "Every cut carries an ACTION" section), stories/last-floor/PREFLIGHT.md ("REEL v2 VERDICT + DECISIONS"), review/last-floor/reel-v2-movement.md, engine/lflayout.js, engine/eplayout.js (driver), engine/r6.js, engine/acting6.js, engine/lipflap.js, docs/LIBRARY.md (grep before building: reuse gaits, gesture clips, crowd idles that exist).
WHY: reel v2 froze 62 of 83 cuts because layout mode holds every actor on a mark. Mark approved real actions as NEW OPT-IN options (layout `v3: true`); look, hero, faces, camera kit stay locked; v1/v2 boards unchanged; golden:check stays green.

1. ACTS (layout v3): a cast entry may carry `act: [...]`, each step keyed to a spoken word (or `at` seconds from the cut start):
   - {t:'walk', to:[x,y,z], word, gait:'walk'|'run'} feet planted, turns to face the way it walks, stops on `to`;
   - {t:'climb', dy, word} climbs UP (or down if dy < 0) the bark from its bark mark at a believable speed, hands alternating;
   - {t:'turn', yaw | lookAt:[x,y,z] | lookAt:'<who>', word} body + head turn (head leads), eyelines between cast work;
   - {t:'gesture', clip, word} clips: wave, point, cheer (arms up in a natural V, never arms straight out), nod, shake, shrug, reach, handshake (two actors' hands meet at the midpoint and clasp), hug-stalk, sit, stand-up, fall-in-hay, look-down, look-up;
   - {t:'face', face, word}.
2. ALIVE layer (on by default in v3): breathing, blinks (2-5 s), small eye darts, weight shifts, head micro-turns for every cast member AND every dressed / 'town' extra; crowds get 4+ idle variants with random phase, some talk to a neighbour, some look toward the action (lookAt the shot's main subject). Never two identical neighbours in sync.
3. LIGHT: per-shot opt-in `light: {fill: 0..1, key?: 'sun'|'front'}` so a face under a leaf / in shade reads (11 ladder was lost in the dark).
4. CAPTIONS (opt-in `captions: true` at the episode level): word-by-word from cues.json, 1-3 words on screen, big bold white with a dark outline, centred horizontally, in the band 58-70 % of frame height, auto-nudged off a face's box; the stressed word (CAPS on the board) pops slightly bigger. Burned into the reel/final only (not into clay).
5. MATCH GATE v3: the FIRST frame against the start marks, the LAST frame against the end marks (end = after all acts); motion in between is free. A walk/climb that can't reach its end mark is a hard report, never a silent stop.
6. MOTION TEST (proof, not the episode): build stories/last-floor/board/motion-test.json (6 tiny shots in the real sets): A the hero walks 4 studs across the Roots square toward the camera; B a town kid climbs 4 studs up the bark at the Roots; C the hero and Crest turn to face each other on the Gold deck and SHAKE HANDS; D the Gold crowd idles (alive layer) while the gold kid cheers; E the hero under the first leaf with `light.fill` 0.6; F captions over shot A. Render it on the farm as review/last-floor/motion-test.mp4 (9:16, low-res, ~12 s) + motion-test-sheet.png (3 frames per shot: first/middle/last, ≤ 1600 px). Open the sheet yourself and judge harshly: does it look ALIVE, do feet slide, do hands meet, do the captions read and stay clear of faces?
Do NOT render the episode. npm test + golden:check stay green. Docs: README acts schema + LIBRARY lines. Commit + push. Report ≤ 15 lines. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP.
```
