# Paste-only prompt — W-SETS look-dev (walkable tier decks + the four tier sets). One phase, one session. Model: Opus.

```
You are the W-SETS session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md (esp. 6, 16, 17, 19, 20), NEXT.md, CLAUDE.md, stories/last-floor/PICTURE_LOCK.md (header + rows 6–9, 18–19, 23, 25–26, 31, 45), stories/last-floor/PREFLIGHT.md (W-SETS, C-DECK, "OWNER DECISIONS" row 31 = no water kit, "HOOK APPROVED"), stories/last-floor/PITCH.md §2, stories/last-floor/CAST.md. Code via CODEMAP.md + grep: parts/beanstalk.js (tierFrames:127, leafLayout, leafPlace), parts/cloudvol.js (decks), the townkit (untouched Creator Store placement), engine/store6.js, engine/cast5.js, engine/shotkit.js, engine/aerial.js.

LOCKED: the stalk, giant V3D, the hook (R1a, R2b, R3b; regression match 0), the cast (CAST.md), the script, the picture lock. First run the FULL `npm test` (CAST 6 ran only the related suites).
RULES: LESSONS 19: no store model is pinned until Mark has seen it on a sheet. LESSONS 20: no environment/network/permission changes without asking Mark first.

1. WALKABLE TIER DECKS (the approved new kit, opt-in, e.g. parts/tierdeck.js):
   - For each tier, a walkable floor riding tierFrames() (it tilts with the stalk's lean/bend; pure in t, so farm shards match).
   - The floor's surface reads as soft cloud people stand ON: feet sink slightly into a soft top layer; no hard grey slab edge; consistent with the approved cloudvol look.
   - Sets and characters attach to the deck frame, so everything tilts together (row 31 later).
   - Pure tests: attach transform under lean 0/8°/bend; characters stay on the deck.
2. FOUR TIER SETS, each with 2–3 candidates from free Creator Store models placed UNTOUCHED (the W1 town route; kid-friendly; no logos/brand text; ids + creators in assets/LICENSES.md), plus in-repo props only where no model fits:
   - MIST: shacks on big leaves/the deck + ROPE BRIDGES between them (rows 6); grey mist look.
   - RAIN: wet balconies/rooftop terraces (row 7: a kid wringing a sock), drips/puddles as SMALL FX only.
   - WHITE: clean real houses with porches (row 8).
   - GOLD: sunlit palaces (row 9) + CREST'S PALACE with a ROOF POOL as a solid tub/basin that can later tip and slide whole (row 31: NO water-sheet kit; floaties + a towel as props) + a GOLD-EDGE ROPE LINE (row 18).
   - Each tier must read as richer than the one below (shabby → wet → clean → sunlit gold).
3. SHEET: review/last-floor/sets-sheet.png (≤ 1600 px), one farm run ≤ 20 shards, collect ALWAYS commits:
   - Per tier: the candidates as a DRONE WIDE of that tier (the shot kit, a cast kid as the foreground anchor) + one GROUP-size view with a cast kid standing on the deck (feet visibly ON it).
   - A deck-tilt strip: the Gold deck + Crest's palace at lean 0° / 8° / bend.
   - The hook regression tiles.
   lookmetrics on every tile (V1 = guide).
4. Before reporting: pull, open the sheet yourself with Read, and judge every tile by eye: does each tier read as its own place, richer going up? Do people stand ON the cloud (no floating, no sinking to the knees)? Does everything tilt together? Any text/logos? Describe what each candidate actually IS (LESSONS 19), not its store name. Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report per tier with your pick and one reason. Mark picks by number; pin nothing until then.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
