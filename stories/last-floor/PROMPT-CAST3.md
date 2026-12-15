# Paste-only prompt — CAST 3 (wardrobe kit + full cast look-dev). One phase, one session. Model: Opus.

```
You are the CAST 3 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first). Don't edit other branches.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md, NEXT.md, CLAUDE.md, docs/STYLE_LOCK.md (crowd palette + hero), stories/last-floor/PREFLIGHT.md ("CAST 2 DECISIONS"), stories/last-floor/PROMPT-CAST.md (PART 2 role briefs), review/last-floor/cast2-review.md. Code via CODEMAP.md + grep: engine/cast5.js, engine/store6.js, parts/scarf.js, the cast picker + farm cast steps, how the R6 classic shirt/pants textures are applied (engine/r6.js / engine/roblox.js).

LOCKED: the hook (R1a, R2b, R3b; regression match 0), the stalk, giant V3D, the hero, the script, the store6 port.

1. WARDROBE KIT (owner-approved): an opt-in module (e.g. parts/wardrobe.js + textures generated in-repo by a script, committed as source):
   - Shirts and pants drawn on the standard R6 classic shirt/pants template layout, so they wrap the R6 body exactly like Roblox clothing.
   - A small set of garments as DATA: plain tee, collared shirt, cardigan, work dress/top, apron over a shirt, overalls, tunic, smart waistcoat + collar; pants: plain trousers, work trousers, skirt-look pants.
   - Each takes palette colours; details are seams, buttons, pockets, collars, apron straps, soft fabric noise.
   - NO text, logos, symbols or prints.
   - The colours come from the STYLE_LOCK crowd palette (no navy/near-black tops; not near-white like the hero's cream top; no strong red).
   - Pure tests (template UV layout, palette rules). One line in docs/LIBRARY.md.
2. CAST DATA: in cast/lastfloor.json, wardrobe outfits + Creator Store hair/hats (store6), Face Pack faces, tier scarves. 3 looks per role:
   - CREST: always look c's top hat 116538314513981 + long blond hair 376526888 + scarf GOLD; 3 wardrobe outfits (e.g. a smart waistcoat + collar in cream/ivory, soft green, or slate blue) chosen so the gold scarf STANDS OUT; no red.
   - MOM: warm, practical, muted root-town clothes (cardigan/work dress/apron), a hair tone matching the hero's family; look a also shown + ROOTS scarf.
   - DAD (turnip seller): apron or overalls, a cap or bald, friendly; look a also shown + ROOTS scarf.
   - GOLD KID (a girl): scarf GOLD; a clearly different colour family and hair from Crest; no prints.
   - NEW 13-YEAR-OLD (a root-town girl): a simple tunic/tee, a hopeful look; look a also shown + ROOTS scarf.
   - Every role must read at a glance next to the hero, and no two roles may share a colour family + silhouette.
3. NEW GATE: every listed hair/hat/accessory must be VISIBLE in the render (rendered pixel share > 0 inside its expected region). A loaded-but-invisible item = a hard FAIL naming the id (Crest b's hair 7193386173 drew nothing last time).
4. SCARF POLISH: a slimmer roll (less "neck pillow" in the face CU); RAIN a little bluer so it separates from MIST. The tests are updated honestly.
SHEET: review/last-floor/cast-sheet-3.png (≤ 1600 px), one farm run, collect ALWAYS commits:
- Per role: 3 full-body front tiles with the hero beside each + 1 face CU each + the ROOTS-scarf version where asked.
- The 5-colour scarf strip.
- A wardrobe swatch strip (each garment flat on the template).
- The hook regression tiles.
Before reporting: pull, open the sheet yourself with Read, and judge each candidate by eye (reads at a glance? distinct from the hero and the other roles? kid-friendly? no text/prints? the scarf visible against the outfit? Crest not red?). Name defects even if gates pass. A failed gate stops the chain: report it, don't switch it off. Report the wardrobe, then each role with your pick and one reason. Mark picks.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
