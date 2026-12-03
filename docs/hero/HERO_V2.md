# HERO v2: the recurring main hero (owner-approved design, 2026-12-03)
Reference: docs/hero/ref/hero-v2-concept.png (front + back + side) and hero-v2-sheet.png. Match the reference; the owner judges
the turntable side by side with it at 390 px. Differences from the reference (owner): NO star on the hoodie; the FACE is ours
(classic oval eyes + the new dash eyebrows below), not the reference's anime eyes.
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
| hoodie body, hood, upper sleeves, cuffs | white #F1ECEB |
| sleeve band (lower half of each arm) | butter yellow #F6CF68 |
| drawstrings + aglets | #EAE4E3 strings, #D9D3D2 tips |
| pants (wide-leg cargo) | charcoal-black #2E2A2B |
| sneakers | #F1F0F2 upper, #DAD8DC sole line |

## Geometry (classic rigid R6; every piece is a child of its R6 part, so nothing ever detaches)
HEAD (the hard part; build and approve it FIRST)
- Head: classic R6 head silhouette, soft rounded bevel, skin colour; face decal on the front.
- Bucket hat: 6-panel dome crown (panels meet at a small top button), shallow geometry grooves at the seams, a wide brim flaring
  down ~20° all round (the brim is the silhouette). Hat sits low: brim front edge at eyebrow height, so the hair spills out under it.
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
BODY
- Hoodie torso: white block with soft bevel; hood as a rounded roll around the back of the neck and down the back (visible in
  side and back views); 2 drawstrings hanging from the neck opening with aglet tips; a kangaroo pocket as a raised panel with a
  groove outline on the lower front. NO star.
- Arms: upper half white, lower half butter yellow band, a white cuff ring at the wrist (3 colour bands as separate meshes on
  the arm block). Hands = white cuff end, as in the reference.
- Pants: wide-leg cargo, black-charcoal; each leg slightly wider than the R6 leg, slight flare at the hem, hem covering the top of
  the shoe; a side cargo pocket block with a flap on each outer thigh; 2–3 large soft folds modelled as geometry near the knee and
  hem (geometry only, no maps).
- Sneakers: chunky white blocks, rounded toe, a slightly darker sole line, peeking out under the hem.

## Face set (hero AND whole cast: add the brows to every face in the library)
Our classic face: small tall black oval eyes, small thin mouth. NEW: dash eyebrows (Volze formula, our own drawing).
- Brow = rounded dash, length ≈ 1.6 × eye width, thickness ≈ 0.45 × eye width, solid #1D1D1D.
- Gap between brow and eye ≈ one eye height; brows never touch the eyes.
- Emotion lives in brow tilt first, mouth second:
  neutral (flat brows, short flat mouth) · worried (inner ends up ~16°, soft frown) · scared (inner ends up ~22° + raised, small
  open mouth) · determined (inner ends down ~16°, flat mouth) · shocked (both raised high, small open O) · smug (one brow raised,
  side smirk). Default = neutral deadpan.

## Review + gates (per session)
- review/hero/head-turntable.png: 8 angles of the head at CU next to the reference crop, 390 px tiles.
- review/hero/hero-turntable.png: full body front / 3⁄4 / side / back next to docs/hero/ref/hero-v2-concept.png.
- review/hero/faces.png: the 6 expressions on the hero.
- review/hero/find-him.png: G1 + G3 golden wides at 390 px; the hat must be findable at a glance.
- Gates: character surface PASS (hat, hair, clothes included), R6 joints PASS, hair fit (no clump floating > .02 studs off head/hat,
  no skin visible through the hair from any turntable angle, hair never covers the eyes), lookmetrics PASS on the golden re-render,
  framecheck 0 FAIL.
- Crowd rule: no crowd member wears a hat with a propeller, a bucket hat in these colours, or silver-white hair.


## H1d amendment (owner, 2026-12-03, binding): CLOTHING IS PAINT
No clothing geometry on the hero (no collar ring / V, cuff rings, shoe blocks, pockets, folds): smooth R6 blocks wearing classic shirt/pants PAINT (engine/paint5.js, cast/hero-casual.json). Casual: sweater #808BBB, painted V-neck (#6C77A7 band .08, .25 deep, skin inside), cuffs #6C77A7, pants #CBBDB3 + waistband #B9AC9F, shoe band #F1F0F2 + sole #DAD8DC. Geometry parts stay in the library, opt-in, never on the hero.
