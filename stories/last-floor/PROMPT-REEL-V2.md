# Paste-only prompt — REEL v2 FROM THE APPROVED BOARD. One phase, one session. Model: Opus.

```
You are the REEL v2 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first).
READ FIRST, nothing else unless named: docs/season1/LESSONS.md (section 0 + 19-20), docs/CAMERA.md, docs/STORYBOARD.md, stories/last-floor/PREFLIGHT.md (from "STORYBOARD v2 APPROVED"), stories/last-floor/board/{README.md, layout2.json}, review/last-floor/clay-v2b-review.md, engine/lflayout.js, scripts/v2/planlf.js, scripts/v2/lf-clay.js.
APPROVED + LOCKED: board v2 (layout2.json: 45 setups, 86 cuts), the voice (cues.json), cast, sets, giant (subtle smile), hook tiles R1a/R2b/R3b.
OWNER CONDITION: the final mp4 must FULFIL the storyboard. COPY, DON'T SOLVE: no camera, mark, pose, face or timing invented or moved. Anything that can't match is REPORTED.

0. CLAY GATE: clay-check setups 4 (4c), 5, 6, 7, 10, 29, 32, 39, 41 (41c) with their beats (review/last-floor/clay-v2c-p*.png, ≤ 1600 px). Open them. If ANY is OFF: commit the sheets, report one line each, and STOP (no reel).
1. REEL: render the whole reel from layout2.json in layout v2 mode (beats on their words, hide-near 6, clear 40, empty / giant / tubSlide per shot; 1, 2, 3, 45 = the hook tiles), WITH the voice, low-res 9:16, one farm run ≤ 20 shards, collect ALWAYS commits → review/last-floor/reel-v2.mp4.
2. MATCH GATE on EVERY cut (first + last frame, against that cut's own boxes): centre ≤ 0.05, height ±20 %, visible ≥ minVisible, fog std ≥ 0.06 → review/last-floor/reel-v2-match.json + vs-board sheets reel-v2-vs-p*.png (board panel | reel frame at its sync word, every cut, ≤ 1600 px) + reel.txt (per cut: shot/beat, word, start, length, size, move, hidden extras).
3. Timing: each cut starts on its board word (±2 frames); no cut > 3.0 s, none < 0.3 s; the last frame holds to the voice end.
4. Open every vs-board sheet yourself. Report "matches X/86", each miss in one line (cut, what differs), cut count, total length vs voice. Write review/last-floor/reel-v2-fixlist.md (the misses only).
npm test + golden:check stay green. Commit + push. Report ≤ 15 lines. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP: Mark writes ONE fix list; then ONE fix round; then the final 1080x1920 is this reel re-rendered at full size, nothing re-staged.
```
