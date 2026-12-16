# Paste-only prompt — BOARD v2 PREP (real geometry + clay check + match gate). One phase, one session. Model: Opus.

```
You are the BOARD v2 PREP session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first).
READ FIRST, nothing else unless named: docs/season1/LESSONS.md (section 0 + 19-20), docs/CAMERA.md (v2), docs/STORYBOARD.md, stories/last-floor/PREFLIGHT.md ("BOARD REEL VERDICT"), stories/last-floor/board/{README.md, DIRECTING.md}, engine/lflayout.js + scripts/v2/planlf.js, review/last-floor/reel-board-review.md.
WHY: the reel copied board v1, and board v1 was drawn on a toy world (wrong stalk, wrong set positions, too close). The chat re-boards v2 ON the real world; you give it the real world and the tools that make the render obey the board.

1. WORLD EXPORT → stories/last-floor/board/world.json, in BOARD scene-local studs (README anchors, inverse of lflayout.js), per scene RT, SK, TI-mist, TI-rain, TI-white, TI-gold, LF:
   - stalk: r(y) every 4 studs + outer silhouette per 15° azimuth (stems included);
   - decks/islands: top y + outline (≤ 48 pts); cloud layers: bottom/top y;
   - oriented boxes {name, centre, size, yaw, colour} for every building, castle part, stall, cart, photo wall, hay, rope line, leaf, bench, tub (≤ 400 per scene, merge small parts);
   - the giant on the LF page: root pos/yaw/scale + head, beard, hands, arms boxes in hug and wave;
   - ground marks: walkable tops (decks, leaves, square) + the climbable bark surface r(y,az) + 1.2.
   Script: scripts/v2/lf-world-export.js (opt-in, pure read). Self-check: project board-v1 cameras 1, 4, 16, 22, 34, 41 through world.json vs the reel frames; report pixel offsets (must be ≤ 3 % of frame).
2. MISSING PROPS (primitives, opt-in, also in world.json): ladder against the bark (row 11), plank bridge (14), 5 balloons on strings (4), climbing notches in the bark (21), the roof tub that slides (28, setState tubSlide 0..1).
3. FACE MAP: board faces (sad, calm, smile, smug, scared, determined, open, closed) → real face clips per cast member (CAST.md); table in lflayout.js + README. A smile must read at MS.
4. CLOUDS: opt-in per-shot cloud clear radius (~40 studs around the camera and the subject line), so no frame is fog.
5. CLAY CHECK tool: scripts/v2/lf-clay.js — given layout.json, render each shot's FIRST frame in the real engine at 270×480 (local if it runs here, else one farm run), and write review/last-floor/clay-<ver>-<page>.png: board panel | engine frame, ≤ 1600 px. Test it on board v1 shots 1–12 only.
6. MATCH GATE (README "v2 contract"): in lflayout/planlf, read each shot's `expect` boxes; after render measure projected box + ID-buffer visible fraction + fog luma std; write match.json per shot and a HARD gate that fails the shot (never moves it silently). Unit-test the box maths in tests/v2.
Do NOT render a reel. npm test + golden:check stay green. Commit + push everything + review/last-floor/props-faces.png (≤ 1600 px). Open every sheet yourself with Read before reporting. Report in ≤ 12 lines. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP.
```
