# Paste-only prompt — CAST 4 (three fixes, clean re-run, then LOCK). One phase, one session. Model: Sonnet is fine (narrow, well-defined); use Opus if a fix needs a new hair/hat search.

```
You are the CAST 4 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, stories/last-floor/PREFLIGHT.md ("CAST 3 DECISIONS"), review/last-floor/cast3-review.md. Code via CODEMAP.md + grep: cast/lastfloor.json (+ its generator), parts/wardrobe.js, the look-dev fixture (the texture wait + visibility gate), the lfcast3 farm steps, scripts/v2/roblox-fetch.js --pinned.

LOCKED: the hook (R1a, R2b, R3b; regression match 0), the stalk, giant V3D, the hero, the script, the wardrobe kit, the scarf.

SCOPE: the five picked looks only (look a of each role). Drop variants b/c from the render (keep them in the data, marked retired).
1. NEW 13 a: the tunic → MOSS GREEN (from the STYLE_LOCK crowd palette; it must not read as skin and must stay distinct from Crest's sage: report the ΔE between them, ≥ 10).
2. DAD a: replace the straw hat with a similar farmer/straw hat with NO red (pin the new id; record it in assets/LICENSES.md; the hat's red share ≈ 0; the visible gate passes).
3. MOM a: hair → a soft ash-grey / light hair (pin the id; LICENSES; the visible gate passes) so she reads as the silver-haired hero's family.
4. ONE farm run with the texture-race fix (the page waits for every map; a map that never loads = a hard FAIL naming it).
SHEET: review/last-floor/cast-sheet-4.png (≤ 1600 px):
- One row per role (look a only): a full-body front tile with the hero beside it + a face CU + a 3/4 full-body view.
- The ROOTS-scarf versions of Mom/Dad/13 a.
- The hook regression tiles.
Before reporting: pull, open the sheet yourself with Read, and check by eye: NO bald heads, no missing hats, the 13-year-old clearly clothed, no red on Dad, Mom's hair reads as family. Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off.
If every tile is clean: write "CAST LOCKED (owner picks, 2026-12-15) at <hash>" at the top of a new stories/last-floor/CAST.md that lists each role's final items (ids, garments, colours, scarf), and add one line to docs/LIBRARY.md. If not clean, don't lock; report.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
