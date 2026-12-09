# Paste-only prompt — RIG-3b short fix pass, then LOCK. One phase, one session. Model: Opus.

```
You are the RIG-3b session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't touch other branches or stories/sea-rope.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, stories/last-floor/RIG_SCOUT.md (esp. "RIG-3 DECISIONS"), review/last-floor/rig3-gates.json + rig3-log.txt. Code via CODEMAP.md + grep: parts/giant2.js, scripts/v2/giant.py, parts/beanstalk.js, the rig3 fixture/driver + farm job.

OWNER DECISIONS (do not reopen): body B + face A; the red bear beanie hero; the natural-tangle stalk is APPROVED as-is (do not change its geometry); V1 = guide on look-dev sheets. Clouds, grass and hook framing are NOT this session's job (they belong to the hook previs). No film references or look-alikes.

SCOPE: a SHORT fix pass on the giant only, then lock. Nothing else.
1. VEST: remove the horn-like lumps on the vest (find the cause: bark plates clipping through? stray stitch/patch geometry?) and the jagged white shirt edges at the neck/shoulders/sleeves (shirt poking through the vest, or bad alpha). Report the causes.
2. BEARD GROOM: fewer, bigger, tapered hair-card clumps; root→tip colour fade (darker roots); a soft anisotropic hair highlight; alpha-to-coverage or dithered alpha so the edges stay soft without sorting noise. It must read as one full, heavy beard with strand detail, not a scraggly fringe. Same treatment, lighter, on the side hair.
3. BEARD SPRING BONES: 4–5 bones down the beard, weighted to the cards, driven by damped springs that lag head turns and breathing and add a slight wind sway. Subtle (tip swing ≤ ~8° in a head turn). DETERMINISTIC: re-simulate from the shot start at a fixed step for any frame t, so farm shards match (add a pure test: frame t rendered alone == frame t inside a run). Opt-in in parts/giant2.js; one line in docs/LIBRARY.md.
4. FOG (T10): bring the hand fog back toward the RIG-2 density so the fog gate passes on the FARM sky; don't change the gate.
5. THE SHEET: review/last-floor/rig3b-sheet.png (≤ 1600 px), one farm run, collect ALWAYS commits:
   - F1 face A CU, dressed (row-38 framing).
   - F2 chest-up, dressed (vest + shirt edges clean).
   - F3 a beard close-up.
   - F4 a 6-frame strip of the head turning, showing the beard lag and settle.
   - F5 the hand holding the hero + fog (gate).
   - F6 ROW 19 TEST: a Gold kid's face CU, looking up, with the giant's shadow sweeping across the face and the cloud ceiling (a 3-frame strip: before / mid / after).
6. Before reporting: pull, open the sheet yourself with Read, and judge every tile by eye (not just the gates). Name any defect you see. A failed gate stops the chain: report it, don't switch it off.
7. If every tile is clean, write "RIGS LOCKED (owner-approved design): stalk v3, giant B+A dressed, beard springs" at the top of stories/last-floor/RIG_SCOUT.md with the commit hash, and add the giant + stalk to docs/LIBRARY.md as reusable kits.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
