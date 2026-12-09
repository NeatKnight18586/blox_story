# Paste-only prompt — RIG-3c hair-only pass, then LOCK the giant. One phase, one session. Model: Opus.

```
You are the RIG-3c session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't touch other branches or stories/sea-rope.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, stories/last-floor/RIG_SCOUT.md (top lines + "RIG-3b DECISIONS"), review/last-floor/rig3b-gates.json. Code via CODEMAP.md + grep: parts/giant2.js (GIANT_V3B groom + springs), scripts/v2/giant.py, the rig3b fixture/driver + farm job.

LOCKED (do not touch): the beanstalk (parts/beanstalk.js), the giant's rig, body B, face A, the vest SHAPE, the spring-bone math. No film references or look-alikes.

SCOPE: hair + vest texture + forehead streak only, then lock.
1. SOLID HAIR BASE + EDGE CARDS (the standard game/film real-time method):
   - Replace the all-cards beard, moustache, side and back hair with a sculpted SOLID base volume for each (beard, moustache, side/back hair), shaped to face A: a full heavy spade beard, a moustache that flows into it, and side/back hair lying close to the head.
   - Shade the base with a strand texture + strand-direction normal map + root→tip colour fade (dark roots, grey-brown tips) + the existing soft anisotropic highlight. Use CC0 textures (record them in assets/LICENSES.md) or textures generated procedurally in the repo.
   - Keep cards ONLY around the silhouette/outline for edge breakup (soft dithered alpha), rooted IN the base so nothing floats. No card stacks visible in any view.
   - The spring bones drive the base and the edge cards together (same weights; the shard-match test stays).
   - Keep the leaf bits (a few, small, dark-green, not grey chips).
2. VEST TEXTURE: patched leather: visible stitch lines, 3–5 patches of slightly different leather tones, worn/darker edges, subtle scuffs (CC0 leather + a procedural patch/stitch mask). The SHAPE is unchanged.
3. FOREHEAD: remove the pale vertical forehead streak; the brow scar must sit ACROSS one eyebrow (a short pale diagonal break in the brow hair). Report the cause of the streak.
4. THE SHEET: review/last-floor/rig3c-sheet.png (≤ 1600 px), one farm run, collect ALWAYS commits:
   - H1 face A CU front (row-38 framing).
   - H2 the same at 3/4 left.
   - H3 at 3/4 right.
   - H4 profile.
   - H5 a beard + moustache close-up.
   - H6 a 6-frame head-turn strip (the lag still ≤ 8°).
   - H7 chest-up showing the vest texture.
   - H8 back of the head.
   Plus RIG-3b F1 alongside as "before".
5. Before reporting: pull, open the sheet yourself with Read, and judge every tile by eye, specifically: card stacks/shingles, floating cards, a stiff moustache band, bright streaks, the scar position, the vest patches visible. Name any defect even if gates pass. A failed gate stops the chain: report it, don't switch it off.
6. If every tile is clean: write "GIANT LOCKED (owner-approved design) at <hash>" under the STALK LOCKED line at the top of stories/last-floor/RIG_SCOUT.md, and add the giant (giant2 + springs + hair) and the stalk to docs/LIBRARY.md as reusable kits. If not clean, don't lock; report.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
