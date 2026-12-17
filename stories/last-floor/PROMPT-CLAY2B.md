# Paste-only prompt — CLAY v2b (fixed board setups only). One phase, one session. Model: Opus.

```
You are the CLAY v2b session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first).
READ FIRST, nothing else unless named: docs/season1/LESSONS.md (section 0), docs/STORYBOARD.md, stories/last-floor/board/README.md, review/last-floor/clay-v2-review.md, engine/lflayout.js, scripts/v2/lf-clay.js.
WHY: the chat fixed board v2 from your CLAY v2 sheets (layout2.json, same 45 setups / 82 cuts). Re-check only what changed. Do NOT change cameras or marks; report misses.

1. HIDE-NEAR (opt-in, layout v2 only): dressed extras (the Roots square crowd and the tier crowds) that stand within 6 studs of the camera, or between the camera and a cast member, are hidden for that cut (15 and 38 were blocked by a dressed body). Log what was hidden per cut.
2. HOOK + BOOKEND: shots 1, 2, 3 and 45 COPY the approved hook tiles (hook-shots.json R1a / R2b / R3b; 45 = the R1a set-up with the rise to the waving giant). In clay, render THOSE (not the layout cameras), so the sheet shows what the reel will use.
3. MATCH rows: check a beat that has its own `camera` against boxes projected from THAT camera (not the setup's), so a reverse or insert doesn't read as a miss.
4. CLAY v2b for setups 1, 2, 3, 4, 5, 6, 7, 10, 11, 13, 15, 20, 21, 23, 24, 25, 27, 28, 29, 30, 32, 36, 38, 39, 41, 44, 45 with all their beats: sheets review/last-floor/clay-v2b-p<k>.png (board panel | engine frame, beats after, ≤ 1600 px) + clay-v2b.json. Farm request as before (`lfgeo lfclay2`, with the setup list).
5. Open every sheet with Read. Report one line per setup: OK / OFF (why).
Do NOT render a reel. npm test + golden:check stay green. Commit + push. Report ≤ 12 lines + the per-setup list. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP.
```
