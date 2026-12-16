# Paste-only prompt — GEOMETRY EXPORT for board v2. One phase, one session. Model: Opus.

```
You are the GEOMETRY EXPORT session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first).
READ FIRST, nothing else unless named: docs/season1/LESSONS.md (section 0), stories/last-floor/PREFLIGHT.md ("BOARD REEL VERDICT"), stories/last-floor/board/README.md, engine/lflayout.js + scripts/v2/planlf.js (your last session's layout mode), review/last-floor/reel-board-review.md.
WHY: the chat session re-boards v2 in Python (stories/last-floor/board/layout.py) and needs the REAL world, not its toy copy. You export it; the chat draws on it.

1. EXPORT stories/last-floor/board/world.json, in BOARD scene-local studs (the same anchors as README / lflayout.js, inverse transform), per scene RT, SK, TI-mist, TI-rain, TI-white, TI-gold, LF:
   - stalk: radius profile r(y) every 4 studs AND the outer silhouette per 15° azimuth (the real bundle, stems included) for the y range each scene sees;
   - decks/islands: top height + outline polygon (≤ 48 points), cloud layer bottom/top heights;
   - every building, castle part, stall, cart, photo wall, hay, rope line, leaf, ladder spot: oriented box {name, centre, size, yaw, colour} (merge small parts; ≤ 400 boxes per scene);
   - the giant on the LF page: root position/yaw/scale + head, hands, beard boxes in his hug and wave poses;
   - valid ground marks: where a standing actor's feet land (deck tops, leaves, square) and the bark surface for climbers (r(y,az) + 1.2).
   Add scripts/v2/lf-world-export.js (opt-in, pure read of the existing sets; nothing existing changes). Check it: re-project 6 board cameras (1, 4, 16, 22, 34, 41) through world.json boxes vs the reel frames; report pixel offsets.
2. MISSING PROPS (small, primitives, parts/props style, opt-in): a wooden ladder against the bark (row 11), a plank bridge (14), 5 balloons on strings (4), climbing notches cut in the bark (21), the roof tub that slides (28: a setState tubSlide 0..1). Put each in world.json too.
3. FACE MAP: map the board faces (sad, calm, smile, smug, scared, determined, open, closed) to the real face clips per cast member (CAST.md); write the table into lflayout.js and README. A smile must READ as a smile at MS.
4. CLOUDS: an opt-in per-shot cloud clear radius (cameras inside or just above a cloud layer see through it within ~40 studs), so no frame is fog.
Do NOT render a reel. Commit + push world.json, the export script, props, face map, a 1-page sheet review/last-floor/props-faces.png (≤ 1600 px). Open it yourself with Read before reporting. Report in ≤ 12 lines. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP.
```
