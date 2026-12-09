# Paste-only prompt — RIG-2 look-dev (braided stalk, giant v2, hero fix). One phase, one session. Model: Opus.

```
You are the RIG-2 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull it first). Don't touch other branches or stories/sea-rope.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, docs/STYLE_LOCK.md, stories/last-floor/RIG_SCOUT.md (esp. "GIANT DESIGN v2" and "BEANSTALK v2"), the RIG-1 report in review/last-floor/rig1-gates.json + rig1-log.txt. Code via CODEMAP.md + grep: parts/beanstalk.js, parts/kraken.js (helixJoints, radiusAt, fkJoints), scripts/v2/giant.py, the rig1 job in .github/workflows/assets.yml.

KEEP from RIG-1: the giant's rig, scale (330 studs, palm ≥ 6× kid), the stalk's lean/bend math and its tests. Only the LOOK changes. Kraken behaviour unchanged; npm test stays green.

DESIGN RULE: no film references and no film look-alike. The design is the one written in RIG_SCOUT.md "GIANT DESIGN v2"; judge every tile against it.

0. HERO FIX FIRST (blocks everything): the RIG-1 hero head is broken (beanie with two bumps, grey spiky ring, featureless dark face; cast/hero-beanie.json ported from sea-rope). Use the STYLE-LOCKED hero exactly as docs/STYLE_LOCK.md and the golden path load it. Don't re-port it. Find why the port broke (a missing accessory mesh/texture? the wrong face decal?) and report the cause. Gate: a hero CU tile next to the golden hero still; the face is readable and matches it.
1. BRAIDED BEANSTALK (parts/beanstalk.js, opt-in, data-driven):
   - 8–14 stems, each a kraken-arm sweep on helixJoints around one hidden SPINE chain, with its own radius, phase, twist rate and taper. A few thin stems peel off and rejoin. Small tendrils carry the leaves. Dark crevices between the stems.
   - lean/sway/bend/straighten act on the spine only.
   - Bark: the same Poly Haven CC0 set, stem-scale UVs (no stretching).
   - Pure tests: the stems never intersect the spine, and they follow it under lean.
2. GIANT v2 (scripts/v2/giant.py on the farm, CC0 MakeHuman assets only; every asset in assets/LICENSES.md; any non-CC0 asset is a hard FAIL):
   - Muscular labourer, slightly stooped.
   - Face: weathered old farmer: deep wrinkles, a crooked big nose, one brow scar, sun-browned skin with pores/dirt (CC0 detail normal maps), deep-set kind eyes, asymmetric lids.
   - BEARD + hair as HAIR CARDS (layered alpha strand strips, sorted/alpha-tested so there's no shell look), grey-brown, a few leaf bits caught in it.
   - Outfit: patched leather tunic + belt, plus bark plates/vines grown on the forearms and shoulders (the same bark as the stalk).
   - First make 4 BLACK SILHOUETTE tiles (front + 3/4 for 2 body takes) and include them on the sheet.
   - 3 face variants that differ at a glance (nose, brow, beard shape).
3. MIST AS SOFT FOG: the RIG-1 glowing dots were mist cards catching the sun. Use soft particles (fade near geometry by depth, unlit / no specular, no additive blowout) or a local volume. Gate: no pixel cluster brighter than the sky around the hands.
4. BAND TEST BEFORE ANY LIGHT CHANGE: run lookmetrics on 2 owner-approved golden frames (one close, one with lots of sky). If the golden sky frame also misses V1 RMS/F, report "the bands don't fit wide sky tiles" and do NOT change light. If golden passes and ours fails, report the gap per tile. Either way, do not change the shared look; that's Mark's call (STYLE LOCK).
5. THE SHEET: review/last-floor/rig2-sheet.png (≤ 1600 px), one farm run ≤ 20 shards, collect ALWAYS commits even on failure:
   - T1 hero CU vs golden (fix proof).
   - T2–T3 braided stalk whole at lean 0° and 8° (shot closer so the lean reads), the hero at the Roots.
   - T4 a braided stalk close-up with the hero's hand on it.
   - T5 the bend under load.
   - T6–T9 giant silhouettes.
   - T10–T12 face variants A/B/C (row-38 framing).
   - T13 the hand holding the hero with soft fog.
   - T14 the hug on the braided stalk (row 37), the hero tiny in front.
   - T15 the shadow on a tier, the giant readable.
6. Before reporting: pull, open the sheet yourself with Read, and check each tile against its line above + the design. Report what you SAW, tile by tile, with lookmetrics. A failed gate stops the chain; report it, don't switch it off.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
