# Paste-only prompt — REEL 1 (the WHOLE low-res reel, new production line). One phase, one session. Model: Opus.

```
You are the REEL 1 session for "THE LAST FLOOR" in NeatKnight18586/blox_story. Goal: the WHOLE episode as a low-res reel Mark can watch, through the ONE pipeline: BRIEF.md → brief2spec → v2:plan → render → reel6.py.
Branch: claude/noobified-last-floor. FIRST merge origin/main into it (the process change, LESSONS 0); resolve conflicts keeping main's process docs and this branch's episode files; `npm test` green; push.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md (section 0 + Verify), NEXT.md, CLAUDE.md, docs/LIBRARY.md (grep it before building anything), docs/season1/EPISODE_BRIEF.md, stories/fearbell/BRIEF.md + stories/proof6/ (BRIEF.md, make_cues.js) as format examples, stories/last-floor/{script.txt, PICTURE_LOCK.md, CAST.md, PREFLIGHT.md (decisions only), RIG_SCOUT.md (top lines)}.

LOCKED + REUSED (do not redo or re-look-dev): the stalk (parts/beanstalk.js), giant V3D (parts/giant2.js), the hook frames R1a/R2b/R3b (their camera data in stories/last-floor/hook-shots.json), haze presets lastfloor3/lastfloor3k2, cloud decks (parts/cloudvol.js) + tier decks (parts/tierdeck.js), W1 town, the cast (cast/lastfloor.json), wardrobe, scarf, the shot kit. If the W-SETS 2 session has finished, take its best candidate per tier as YOUR choice (list it as an assumption); no more candidate rounds. If not, use Mist #1 + the closest existing buildings.

RULES (LESSONS 0):
- NO new kit, look-dev or test sheet. A missing piece is shown with the closest existing shot and goes on the FIX LIST.
- ONE PIPELINE: the episode kits plug into brief2spec as OPT-IN presets (locations, a creature, camera templates); the custom lf-hook-previs path is retired as a shot path (keep it as code only).
- HARD gates block (black/empty frames, a missing asset named by id, a camera inside geometry, detached/floating limbs). SOFT gates only report (visibility %, luma, framing).
- No environment/network/permission changes without asking Mark.

1. SCOPE, decided (owner rules ≤ 45 shots, ≤ 4 locations):
   - Shots: the 50 picture-lock rows → 45 by merging 4+5, 8+9 (one tilt White→Gold), 21+22 (hay drop + town gathering in one wide), 42+43, 45+46.
   - Locations (4): ROOTS (W1 town base: hay, market, photo wall, turnip cart, stepladder); STALK (exterior: ladder wides, climbing, the aerial view); TIERS (one tier-deck set with Mist/Rain/White/Gold presets; Gold includes Crest's palace + the edge); LAST FLOOR (the giant).
2. BRIEF.md (stories/last-floor/BRIEF.md): a mechanical conversion of the picture lock in the EPISODE_BRIEF format (META, PREMISE, CAST from CAST.md, WORLD with the 4 locations, BEATS one row per shot: size/move/subject/verb/expression/notes from the lock's MUST SEE + SYNC word). Rows 1–3 point at the approved hook cameras. The script text is NOT changed.
3. CUES: stories/last-floor/voice.flac doesn't exist yet. Make synthetic cues.json from script.txt with the proof6 make_cues.js method (word timing at a natural ~3.3 words/s, sentence pauses), marked SYNTHETIC. The real voice swaps in later via align.py with no other change.
4. WIRE + PLAN: add the opt-in presets brief2spec needs (location resolvers for the 4 locations, the giant as a creature kind, the stalk/tier lean/bend as episode-time params, the hook cameras as fixed setups). `node scripts/v2/brief2spec.js --story last-floor` then `npm run v2:plan -- --story last-floor`; fix only HARD errors; list soft findings.
5. RENDER THE WHOLE REEL: low-res (preview size), all 45 shots, one farm run ≤ 20 shards, collect ALWAYS commits; reel6.py → review/last-floor/reel-1.mp4 (silent or with a placeholder click track) + a contact sheet (one frame per shot, ≤ 1600 px) review/last-floor/reel-1-sheet.png.
6. FIX LIST: review/last-floor/reel-1-fixlist.md: one line per shot that uses a stand-in for a missing piece (e.g. "row 32: climbing → static pose on the stem (no climb cycle)"; "row 31: pool tub doesn't slide yet"; "crowds on the stem"; "giant hand carrying a kid"), and every soft-gate warning. Don't fix them.
Before reporting: pull, open the contact sheet yourself with Read (and spot-check the reel's frames), and report what you SAW per sequence (S1–S8). Report: shots rendered, hard-gate failures (if any, named), the fix-list length, assumptions you made. Mark watches the reel and writes ONE fix list.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
ADDENDUM (W-SETS 2 finished, run 49602971355, sets-sheet-2.png):
- Your tier picks (assumptions, no more rounds): MIST #1 (84549432 + 17811728329), RAIN #1 (100180827708289 brick ranch house), WHITE #3 (138194213064990 small white house), GOLD #1 (11882184982 castle) with Crest's roof tub.
- Fix in this session only if it blocks a shot: the stem lookup miss at az 234°/269° ("no stem at az …") that drops leaves/buildings. It's a bug, not a kit.
- Put these straight onto reel-1-fixlist.md (known, owner judges in the reel): decks read as SNOW (flat tops, snowball puffs); the light doesn't rise with rank (Mist .394, Rain .389, White .411, Gold .420); Rain has no balconies; White is a single small house; Gold is a grey castle, not a golden palace; the tilt-strip tub is too small to read.
```
