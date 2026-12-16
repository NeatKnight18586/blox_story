# Paste-only prompt — WORLD DRESSING (make the 4 places real, filmable scenes). One phase, one session. Model: Opus. Can run while Mark records the voice.

```
You are the WORLD DRESSING session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md (section 0 + 1–4 + 19, 20), CLAUDE.md, docs/LIBRARY.md (grep BEFORE building: crowds (story6 crowdAt, spring6 crowdTracks), cast5/store6, townkit, props, parts/locations), stories/last-floor/PREFLIGHT.md ("REEL 2 VERDICT + DECISIONS", "W-SETS DECISIONS"), stories/last-floor/{PICTURE_LOCK.md, CAST.md}, review/last-floor/reel-2-fixlist.md. Look at review/last-floor/reel-2-sheet.png + reel-2-sheet-2.png yourself first.

WHY: in Reel 2 every place was a look-dev page: one stalk, one deck, one building, empty sky. A wider camera showed emptiness, so the reel hid the world. Make each place a REAL, LIVED-IN scene you can film wide from any side.
LOCKED: the stalk, giant V3D (look), the cast, wardrobe, scarf, the script. Existing kits and Creator Store models (untouched) only; no new kit, no look-dev candidate rounds (LESSONS 9: you choose and list assumptions). Mark-approved exceptions are listed below.

DRESS THE 4 PLACES (as location data/presets the reel pipeline already loads; one code path):
1. ROOTS (the W1 village at the stalk base):
   - Houses ringing the stalk BESIDE it; muddy ground near the roots, grass beyond.
   - A small market (2–4 stalls from the Creator Store), a hay pile, a turnip cart (Dad's), a stepladder, the photo wall (in-repo frames showing the stalk leaning more each year; no text).
   - 15–30 townsfolk with ROOTS scarves (calm palette, cast5/crowd system), idling/wandering.
2. STALK (exterior):
   - Big leaves at each tier height.
   - A few kids/people on lower leaves (static poses OK).
   - The tier decks visible as layers above.
3. TIERS (one set per tier on the tier decks; each an island ring around the stalk, deck EDGE + DROP visible):
   - MIST: 3–5 wooden shacks (Mist #1 family) on leaves/the deck, rope bridges between stems; dim, cool, foggy.
   - RAIN: 3–5 houses (Rain #1 family), puddles, drips, grey and wet.
   - WHITE: 3–5 clean cottages (White #3 family), porches, brighter.
   - GOLD: the castle with gold banners/trims (in-repo props; the model untouched), Crest's palace with the roof TUB pool + floaties + towel, the rope line at the edge; full warm sun.
   - 15–30 people per tier wearing that tier's scarf.
   - FIX the Reel-2 defects: no grey studio walls anywhere (every background is world/sky/stalk), decks must not read as sand or snow (soft off-white cloud tops, cool grey undersides, no puffball rim), light rises by rank.
4. LAST FLOOR (the giant): FIX THE HUG: his arms clearly around the stalk, seen front-side, the stalk passing through his arms (no dark pole), waist-deep in the top cloud, the hero tiny in front; never from behind.

PROOF (verification, not a candidate sheet): render the 5 ESTABLISH frames Reel 3 will open each place with (ROOTS, STALK, one TIER wide showing 2+ tiers, GOLD, LAST FLOOR hug), one farm run, collect ALWAYS commits → review/last-floor/dress-establish.png (≤ 1600 px). Hard gates block; soft gates report.
Before reporting: pull, open it yourself with Read, and judge harshly: is each a full, lived-in place you'd want to see wide? Any empty sky where a place should be, grey walls, sand/snow decks, puffballs, a pole instead of the stalk? Name defects; list every model/prop id you placed (assets/LICENSES.md) and your assumptions.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
