# Paste-only prompt — PREFLIGHT (+ tiny giant fix). One phase, one session. Model: Opus.

```
You are the PREFLIGHT session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches; you may READ other branches with git show/log, but do not merge or cherry-pick anything in this session.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, stories/last-floor/RIG_SCOUT.md (top lines only), stories/last-floor/PICTURE_LOCK.md (all), stories/last-floor/PITCH.md §2–3, stories/last-floor/script.txt. For code: CODEMAP.md (`npm run codemap`), docs/LIBRARY.md, grep.

LOCKED (do not change): the stalk, the giant (except the tiny fix below), the script, the picture lock rows. Giant camera rule: never from behind.

PART A — TINY GIANT FIX (first; nothing else on the giant):
- Remove the spiky edge-card tufts at both ears.
- Tone down the white "broken tile" look of the shoulder bark where it shows in profile.
- Proof: one farm run re-rendering RIG-3c H1 + H4 + H6d side by side with the RIG-3c tiles (review/last-floor/rig3d-sheet.png ≤ 1600 px).
- The shard match and spring gates still pass. Open the sheet yourself and report what you see.

PART B — PREFLIGHT (read-only analysis; build nothing):
For EVERY picture-lock row (1–50), list what the frame needs and whether it exists on THIS branch:
- world pieces;
- cast;
- props;
- animation verbs;
- camera/shot-menu support;
- FX.
Classify each: EXISTS (file:line) · SMALL OPT-IN (≤ ~1 session, existing kit) · NEW KIT (STOP: needs Mark's approval, per LESSONS 6).
Check these known risks explicitly:
1. SHOT KIT: is the shot menu (DRONE WIDE / GROUP / CLOSE-UP / DETAIL / TOP-DOWN) + group framing + deoccluder built anywhere? (NEXT.md says it was the next step after sea-rope.) Where, and on which branch?
2. CREATOR STORE TOWN: engine/store6.js + r6genuine exist only on branch claude/gallant-ptolemy-j8rs30 (sea-rope, not merged). List exactly which commits/files a port would need, its tests, and its risk to golden:check. Don't port.
3. R6 CLIMB on a vertical stem (rows 2, 12, 32–36, 44): does any climb verb/cycle exist? If not, this is a NEW KIT.
4. CROWDS ON THE STALK AND TIERS (rows 29, 40, 44): can the crowd system place actors on tier discs / stems?
5. THE GIANT'S HAND CARRYING A KID (row 21): does creature6 `carriedBy` (or similar) fit the giant2 hand?
6. CLOUD TIERS, GRASS, the hero in the foreground of the hook wide: what exists for realistic soft cloud layers and grass under look5 (RIG-3 T2 showed grey dotted rings + dark spike grass)?
7. WATER SHEET off the palace roof (row 31), the photo wall (row 17), bark notches (row 24), hay pile, turnip cart, stepladder, balloons, scarves: existing props?
8. CAST: Crest (new; unique look, no strong red), Mom, Dad, the Gold kid, the new 13-year-old: what cast data exists, and what is new?
9. VOICE: stories/last-floor/voice.flac doesn't exist yet. Write placeholder timing per row from the word counts (~3.3 words/s), marked PLACEHOLDER, so previs can start; real cues come after Mark records.

OUTPUT: stories/last-floor/PREFLIGHT.md with:
- the row table;
- a GAP LIST sorted by blocking order (what blocks the HOOK rows 1–3 first);
- every NEW KIT flagged for Mark;
- a proposed SESSION ORDER up to "HOOK previs approved", with a model per session (Opus for new kits/visual judgement; Sonnet for narrow, well-defined jobs).
Keep it short enough to read on an iPad (tables; no essays).

Before reporting, open your PART A sheet yourself with Read. Report Part A by what you SAW, then Part B's top gaps + the NEW KIT list + the session order.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
