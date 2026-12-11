# Paste-only prompt — CAST (store6 port + new cast look-dev). One phase, one session. Model: Opus.

```
You are the CAST session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). You may READ claude/gallant-ptolemy-j8rs30 (sea-rope) with git show and copy FILES from it as listed below; never merge or cherry-pick commits.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, docs/STYLE_LOCK.md, stories/last-floor/PREFLIGHT.md (C-NEW, §3.2 "CREATOR STORE", "HOOK APPROVED"), stories/last-floor/PITCH.md §3, stories/last-floor/PICTURE_LOCK.md (rows that name Crest, Mom, Dad, the Gold kid, the new 13-year-old: 4, 13, 19, 23, 25–26, 28, 43–45, 49), cast/hero-beanie.json. Code via CODEMAP.md + grep.

LOCKED: the hook (R1a, R2b, R3b must still match 0 after the port; re-render them as the regression check), the stalk, giant V3D, the hero, the script.

PART 1 — STORE6 PORT (files only, owner-approved route):
- Copy from sea-rope exactly the files listed in PREFLIGHT §3.2: NEW engine/store6.js, engine/cast5.js, scripts/v2/store-import.js, scripts/v2/noscripts.js, tests/v2/store6.test.js, tests/v2/cast5.test.js; CHANGED scripts/v2/roblox-fetch.js (the store route), data/roblox.json (the store section), engine/roblox.js (the one 'clothing' role line) + the farm cast steps.
- Port changed files as minimal diffs, not wholesale overwrites (keep this branch's own changes).
- Do NOT port cast/hero.json, engine/episode.js, engine/flight.js, engine/plancheck.js or any sea-only file.
- `npm test` green. Request golden:check on the farm and report its result; a golden FAIL stops the chain.

PART 2 — NEW CAST LOOK-DEV (Creator Store avatar items; Mark picks):
- Five roles, 3 candidate looks each, built from free Creator Store avatar items via the store route (shirts/pants/hair/hats/accessories; kid-friendly; no brand text, no Roblox logo; record ids + creators in assets/LICENSES.md), Face Pack faces, R6, the calm crowd palette rules from STYLE_LOCK:
  1. CREST: the top-floor kid, 13, proud and rich: gold scarf, sharp neat look; UNIQUE silhouette (hair/hat); NO strong red (the hero owns red).
  2. MOM: warm, practical, root-town clothes (muted), recognisably the hero's mom (a matching hair tone is fine).
  3. DAD: the turnip seller: apron or work clothes, a cap or bald, friendly.
  4. THE GOLD KID: a Gold-tier girl (rows 19, 43): a gold-tier scarf, distinct from Crest.
  5. THE NEW 13-YEAR-OLD: a root-town girl (row 49): simple clothes, a hopeful look.
- Each must read at a glance next to the hero (different silhouette + colour family), and no two roles may look alike.
- Write each candidate as cast data (cast/lastfloor.json, one entry per role with variants a/b/c), loaded with the same strict path as the hero (a missing asset = a hard FAIL naming the id).
SHEET: review/last-floor/cast-sheet.png (≤ 1600 px), one farm run, collect ALWAYS commits:
- One row per role: 3 full-body front tiles + 1 face CU of each, and the hero standing beside each candidate for scale/contrast.
- Plus the hook regression tiles (R1a/R2b/R3b vs approved, match numbers).
Before reporting: pull, open the sheet yourself with Read, and judge each candidate by eye (reads at a glance? distinct from the hero and the other roles? kid-friendly? Crest not red?). Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report the port (files, diffs, golden:check result), then each role with your pick and one reason. Mark picks.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
