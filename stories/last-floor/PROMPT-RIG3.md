# Paste-only prompt — RIG-3 look-dev (natural stalk, giant A dressed, beanie hero). One phase, one session. Model: Opus.

```
You are the RIG-3 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't touch other branches or stories/sea-rope.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, docs/STYLE_LOCK.md, stories/last-floor/RIG_SCOUT.md (esp. "RIG-2 DECISIONS", "GIANT DESIGN v2"), review/last-floor/rig2-gates.json. Code via CODEMAP.md + grep: parts/beanstalk.js, parts/giant2.js, scripts/v2/giant.py, the rig2 fixture/driver, the rig1/rig2 jobs in .github/workflows/assets.yml.

OWNER DECISIONS (do not reopen): face A only; the red bear beanie hero for this episode; V1 = guide on look-dev sheets, gate on episode frames; the beanstalk is a NATURAL irregular tangle like the owner's picture. No film references, no film look-alike.

CLAUDE'S OWN REVIEW OF THE RIG-2 SHEET (the session's report missed these; treat them as defects):
- T10–T14: the giant is BARE-CHESTED with lumpy pecs; the tunic only shows in the silhouettes (T6–T9). T14 has floating blue trouser pieces. Find why (clothes hidden/culled/not skinned in the close/hug poses? a wrong mesh visibility? the deleted-skin-under-clothes trick leaving holes?) and report the cause.
- T2/T3/T5: the stalk reads as an ordinary thin tree trunk beside the hero, not colossal and not braided. The cloud tiers read as grey lumps; the ground is bare sand.

0. LOOK-DEV BAND RULE: add an opt-in sheet flag so V1 is shown but never blocks on look-dev sheets (rig1/rig2/rig3). Episode/golden gates unchanged; golden:check behaviour unchanged. One line in docs/LIBRARY.md.
1. HERO: the red bear beanie hero (cast/hero-beanie.json) loaded exactly like the golden hero path, WITH the Face Pack (loadFacePack, --facepack). Fix the grey spiky hair ring if the hair item is the wrong colour vs the sea-rope reference, and report what you changed. Gate: face y ≈ golden (0.49), features readable. Tile vs the RIG-2 D tile.
2. GIANT A, DRESSED: only face A. The patched leather tunic + belt must be visible and skinned in EVERY pose (A-pose, hand, hug, shadow); no bare torso, no floating cloth. Bark plates/vines on the forearms/shoulders kept. Fix body take B (set the macros on the human AFTER create_human, rebuild the key) and show A vs B silhouettes; Mark picks one. Brow scar ACROSS the brow (not a forehead line).
3. BEANSTALK v3, a NATURAL TANGLE (parts/beanstalk.js, opt-in preset, kraken pure functions, spine-driven lean/sway/bend kept):
   - 12–20 stems with big thickness variety (a few very thick, many medium, some thin); noisy, wandering paths, not even helixes. Stems knot, loop out and back in, split and merge; a few hang loose. Deep dark crevices between them; gnarled, mossy bark; leaves on tendrils; small vines dangling.
   - Seeded and pure in t (farm shards match). Real-plant references: strangler fig, wisteria, banyan aerial roots.
   - SCALE: colossal. In the hook-wide tile the stalk fills about 1/3 of the frame width; stand-in boxes at its base, sized like houses (or Creator Store houses if already cached), look small.
   - Pure tests: no stem self-intersects the spine core; all stems follow the spine under lean/bend; the seed is deterministic.
4. CLOUD TIERS + GROUND: tiers as soft, realistic cloud layers (layered soft billboards or volume, lit by the one sun; no grey lumps), riding the spine joints. Ground: grass/meadow instead of bare sand (Poly Haven CC0 via the fetch path). One HDRI + one sun + one exposure (look5), no per-tile hacks.
5. SHADOW + FOG: the shadow tile with a low side sun / profile, so the giant's head and shoulders read in the shadow; fog round the hand visibly soft (still no bright clusters; keep the RIG-2 fog gate).
6. THE SHEET: review/last-floor/rig3-sheet.png (≤ 1600 px), one farm run ≤ 20 shards, collect ALWAYS commits:
   - T1 beanie hero CU.
   - T2 HOOK WIDE: the whole stalk + tiers + house stand-ins + the hero in the foreground.
   - T3 the stalk at lean 8° (side-on, so the lean reads).
   - T4 the bend under load (framed where the bend shows).
   - T5 a tangle close-up with the hero's hand on it.
   - T6–T7 giant A vs B silhouettes.
   - T8 face A CU (dressed shoulders in frame).
   - T9 the giant chest-up, dressed.
   - T10 the hand holding the hero + fog.
   - T11 the hug on the tangle (row 37), the hero tiny in front.
   - T12 the shadow on a tier, the giant readable.
7. Before reporting: pull, open the sheet yourself with Read, and judge EVERY tile by eye against this prompt and RIG_SCOUT (not just the gates). Name any defect you see even if a gate passes; check specifically for bare skin, floating cloth, a thin/plain stalk and lumpy clouds. Report tile by tile with lookmetrics (V1 as a guide). A failed gate stops the chain; report it, don't switch it off.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
