# HERO v2: the recurring main hero (owner-approved design, 2026-12-03)
Reference: docs/hero/ref/hero-v2-concept.png (head + the hoodie look, now library only), hero-v2-sheet.png, and hero-v2-casual.png (the shipped CASUAL outfit: compare the turntable against its "Casual" figure). Match the reference; the owner judges
the turntable side by side with it at 390 px. Differences from the reference (owner): NO star on the hoodie; the FACE is ours
(classic oval eyes + the new dash eyebrows below), not the reference's anime eyes.
**Approved (owner, 2026-12-03): the H1a head at b91a23b is approved AS IS: bowl-cut silver hair, hat brim flaring 30°, hat tilted back 7°, the current hat colours. Hair, hat and propeller are frozen; do not touch them.** (This replaces the 20° brim / tilt numbers in the HEAD section below with the shipped 30° / 7°.)
All parts obey STUDY_VOLZE V10: smooth solid-colour plastic, NO texture/normal/roughness maps, no vertex colours. Form comes from
geometry + light (AO, contact shadows, DOF). Two solid colours on one part are allowed only as separate meshes/material groups.

## Palette (sampled from the reference, then cleaned)
| part | colour |
|---|---|
| skin (head, hands if visible) | #E3B9A2 warm light |
| hair, outer clumps | #F1EDF0 cool silver-white (never pure #FFFFFF) |
| hair, inner base shell | #C9C5CC (darker, so gaps read as depth) |
| hat crown panels | red #F5585A (front centre + back centre), sky blue #6FCDF5 (left front/back), lime #A9E36F (right front/back) |
| hat brim (wide, flared) | butter yellow #F5CB4A |
| propeller blades | green #8CC56A; hub cap red #F5585A |
| bead stack (bottom → top) | yellow #F2C94C, green #7CC25A, blue #4BB3DD |
| CASUAL crewneck sweatshirt (torso + full-length sleeves) | dusty periwinkle #8F98BA as RENDERED (material #808BBB; calibrated, scripts/v2/herocolour.js, ΔE <= 6 in the hero turntable) |
| ribbed collar ring + cuff rings (geometry; collar dips into a shallow V, .25 deep, at the centre front, round at the back) | #7B84A6 rendered (material #6C77A7, same calibration shift) |
| hands | skin #EECEBF |
| pants (straight, normal R6 legs) | stone khaki #CBBDB3 |
| sneakers (plain white, classic leg-bottom proportions) | #F1F0F2, sole line #DAD8DC |
| brows (hero) | warm grey #8A8288 |
| (library only, opt-in `bodyKit 'hero2-hoodie'`: white hoodie #F1ECEB, yellow band #F6CF68, charcoal wide cargo #2E2A2B) | |

## Geometry (classic rigid R6; every piece is a child of its R6 part, so nothing ever detaches)
HEAD (the hard part; build and approve it FIRST)
- Head: classic R6 head silhouette, soft rounded bevel, skin colour; face decal on the front.
- Bucket hat: 6-panel dome crown (panels meet at a small top button), shallow geometry grooves at the seams, a wide brim flaring
  down 30° all round (shipped, approved) (the brim is the silhouette). Hat tilted back 7° (shipped, approved). Hat sits low: brim front edge at eyebrow height, so the hair spills out under it.
- Propeller: short stem, 3 stacked beads, red hub cap, 2 rounded blades. Actor param `propeller: {state: 'idle'|'spin'|'stop', rpm}`:
  idle = slow drift, spin = fast (excitement, figuring out the loophole), stop = dead still (fear).
- Hair (authored ONCE in Blender via a bpy script on the farm, exported as one GLB, ≤ 4k triangles):
  1. a base shell (darker #C9C5CC) that fills the space under the brim around the head, so no skin or gap shows between clumps;
  2. 30–45 outer clumps (#F1EDF0) layered big → medium → small: a thick fringe falling from under the brim to just above the eyes
     (uneven tips, 2 clumps crossing toward the eyes, never covering the eyes); side clumps to cheek height; a back mass that
     spills under the brim to the nape with pointed tips; a few short flicks out at the sides under the brim.
  3. Each clump: tapered, lens-shaped cross-section, slightly curved and twisted, pointed tip, subdivided once, smooth-shaded.
     Clumps overlap so AO darkens the creases (this is what makes white hair read as hair, not foam).
  If Blender authoring fails twice, build the same spec in three.js (tapered tubes along curves) and say so in the report.
BODY (owner H1b review 2026-12-03: the "Casual" outfit of docs/hero/ref/hero-v2-casual.png REPLACES the white hoodie)
- Crewneck sweatshirt #8F98BA: torso + full-length sleeves, a slightly darker ribbed collar ring and cuff rings #7B84A6 as geometry. NO star, no hood,
  no drawstrings, no pocket, no collar buttons. Skin hands #EECEBF.
- Pants: straight stone-khaki #CBBDB3 on NORMAL R6 legs: no flare, no wide leg, no cargo pockets, no folds. RULE from now on: normal straight pants only, for the hero and the whole cast.
- Sneakers: plain white as on classic Roblox characters (the leg bottom in white, not chunky) + a thin darker sole line.
- The hoodie, flared cargo pants and chunky sneakers stay in the library as opt-in `bodyKit: 'hero2-hoodie'` (avatar-style/herobody.js), unused by the hero.

## Face set (hero AND whole cast: add the brows to every face in the library)
Owner H1b review (the first brows read as angry): HERO brows are warm grey #8A8288 (a shade darker than the silver hair, never black), thinner (0.35 × eye width)
and shorter (1.2 × eye width), gap to the eye 0.6 × eye height, drawn on the face decal (no 3D shell). Neutral = inner ends UP 4° (soft, curious), never flat or
down; only `determined` angles them down. The approved hair covers everything above ~.14 studs from the head centre, so the hero's whole face decal sits 0.23 studs
lower (cast `faceDrop`): eyes + brows land in the clear band under the fringe tips (gate: scripts/v2/herobrows.js, no brow or eye sample hidden by hair or hat from any angle).
CROWD brows = each member's hair colour, ×0.78 darker (hairless: dark skin tone), default dash formula below, a separate tinted instance layer.
Our classic face: small tall black oval eyes, small thin mouth. NEW: dash eyebrows (Volze formula, our own drawing).
- Brow = rounded dash, length ≈ 1.6 × eye width, thickness ≈ 0.45 × eye width, solid #1D1D1D.
- Gap between brow and eye ≈ one eye height; brows never touch the eyes.
- Emotion lives in brow tilt first, mouth second:
  neutral (inner ends up 4°, short flat mouth) · worried (inner ends up ~16°, soft frown) · scared (inner ends up ~22° + raised, small
  open mouth) · determined (inner ends down ~16°, flat mouth) · shocked (both raised high, small open O) · smug (one brow raised,
  side smirk). Default = neutral deadpan.

## Review + gates (per session)
- review/hero/head-turntable.png: 8 angles of the head at CU next to the reference crop, 390 px tiles.
- review/hero/hero-turntable.png: full body front / 3⁄4 / side / back next to the Casual figure of docs/hero/ref/hero-v2-casual.png.
- review/hero/faces.png: the 6 expressions on the hero.
- review/hero/find-him.png: G1 + G3 golden wides at 390 px; the hat must be findable at a glance.
- Gates: character surface PASS (hat, hair, clothes included), R6 joints PASS, hair fit (no clump floating > .02 studs off head/hat,
  no skin visible through the hair from any turntable angle, hair never covers the eyes), lookmetrics PASS on the golden re-render,
  framecheck 0 FAIL.
- Crowd rule: no crowd member wears a hat with a propeller, a bucket hat in these colours, or silver-white hair.


## H1d amendment (owner, 2026-12-03, binding): CLOTHING IS PAINT
No clothing geometry on the hero (no collar ring / V, cuff rings, shoe blocks, pockets, folds): smooth R6 blocks wearing classic shirt/pants PAINT (engine/paint5.js, cast/hero.json `paint: 'casual'`). Casual: sweater #808BBB, painted V-neck (#6C77A7 band .08, .25 deep, skin inside), cuffs #6C77A7, pants #CBBDB3 + waistband #B9AC9F, shoe band #F1F0F2 + sole #DAD8DC. The H1b geometry Casual (collar ring + V, cuff rings, sole line) and the hoodie kit stay in avatar-style/herobody.js as opt-in library parts, never on the hero.
