# Paste-only prompt — CAST 2 (tier scarf + cast look-dev re-run + mesh diagnosis). One phase, one session. Model: Opus.

```
You are the CAST 2 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, docs/STYLE_LOCK.md, stories/last-floor/PREFLIGHT.md ("CAST DECISIONS" + C-NEW), stories/last-floor/PROMPT-CAST.md (PART 2 = the role briefs, unchanged), the CAST session's log/notes in review/last-floor/. Code via CODEMAP.md + grep: engine/store6.js, engine/cast5.js, scripts/v2/store-import.js, scripts/v2/roblox-fetch.js (store route), the cast picker, the farm cast steps, the R6 attach points (engine/r6.js).

LOCKED: the hook (R1a, R2b, R3b; re-render as the regression check, match 0), the stalk, giant V3D, the hero, the script, the store6 port (no further changes unless a bug; say so).

1. TIER SCARF (owner-approved, option d):
   - One small opt-in prop (e.g. parts/scarf.js): a soft knitted-looking scarf wrapped round the R6 neck/upper torso with one short hanging end, attached to the torso so it follows poses, shading under the shared look (no glow, no text/logos).
   - Recolour presets per tier: ROOTS brown, MIST grey, RAIN blue-grey, WHITE, GOLD (gold reads as warm yellow-gold, not orange or red).
   - Cast data can say scarf: "<tier>".
   - Pure tests (attach transform, presets). One line in docs/LIBRARY.md.
2. MESH DIAGNOSIS (no new dependency): take ONE accessory that failed with "mesh … missing" (a scarf if possible). Report its mesh asset's actual format/version (header bytes, e.g. "version 7.00" / Draco / CoreMesh) and exactly where our reader rejects it (file:line). One short paragraph + the evidence; build nothing for it.
3. CAST LOOK-DEV RE-RUN: the same 5 roles and briefs as PROMPT-CAST PART 2, with these changes:
   - Crest wears scarf: GOLD.
   - The Gold kid wears scarf: GOLD.
   - Mom, Dad and the 13-year-old wear scarf: ROOTS only if it suits (Mark decides; show each of them with and without it in one variant).
   - Shirts come from the 36 imported NPC models (no free classic shirts exist).
   - The fixes from CAST (the picker without -I, the loud prep failure, the 120-min prep limit) stay.
   - If any single role can't get 3 looks, render what exists and name the gap on the sheet (no stand-in bodies).
SHEET: review/last-floor/cast-sheet-2.png (≤ 1600 px), one farm run, collect ALWAYS commits:
- One row per role: 3 full-body front tiles + 1 face CU each, the hero beside each candidate.
- A scarf strip: the 5 tier colours on one kid.
- The hook regression tiles.
Before reporting: pull, open the sheet yourself with Read, and judge each candidate by eye (reads at a glance? distinct from the hero and the other roles? kid-friendly? Crest not red? does the scarf read as a scarf and the gold as gold?). Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report the scarf, the mesh diagnosis, then each role with your pick and one reason. Mark picks.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
