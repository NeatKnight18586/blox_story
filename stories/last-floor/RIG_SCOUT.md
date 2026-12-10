> **STALK LOCKED (Mark, 2026-12-10, at 68ccfce):** the natural-tangle beanstalk v3 (parts/beanstalk.js: geometry, scale, lean/sway/bend). Do not change it; clouds/grass/framing belong to the previs.
> **GIANT LOCKED (Mark, 2026-12-10, at af1065f):** giant v2 (parts/giant2.js + scripts/v2/giant.py): rig, body B, face A, dressed patched-leather vest, solid hair base + edge cards (RIG-3c), beard spring bones. Accepted as-is ("build to camera").
> **CAMERA RULE (giant):** never film the giant from behind; the widest allowed angle is a side profile. The back hair cap (H8) is never on screen. Every picture-lock row with the giant is front/side already (20, 37, 38, 39, 48, 50).
> **ADOPTED (Mark, 2026-12-10): GIANT_V3D is the locked giant.** TINY FIX DONE (RIG-3d, farm run 48436553687, 8/8 gates, shard 0/255, springs 5.02°):** GIANT_V3D = GIANT_V3C + no scalp edge cards round the ears (161 cut) + solid darker shoulder bark. Sheet review/last-floor/rig3d-sheet.png.
> (Done above.) **TINY FIX (do first in the next session):** remove the spiky edge-card tufts at both ears; tone down the white "broken tile" look of the shoulder bark where it shows in profile. No other giant changes.
> (Superseded by GIANT LOCKED above.) **RIG-3c status (2026-12-10, farm run 48430363656, 13/13 gates, shard 0/255, springs 5.0°): not locked at report time.** Fixed: beard ledges/dent/dark oval, moustache rope + profile horn, scar now across the brow, vest matte (no lavender side). Still open (by eye): back/side hair = a smooth dark CAP with a straight saw-tooth hem (H8), spiky dark card tufts at both ears (H1, H8), side patch not visible in profile (H4). Owner decides: one more scalp-only pass, or accept.

# THE LAST FLOOR — rig scout (2026-12-09)
Goal: reusable rigs for the beanstalk and the cloud giant, under the locked look (realistic creature/spectacle, look5, one HDRI + one sun). Nothing is built yet. This note is for Mark to pick from, then a look-dev session renders candidates (LESSONS 9, 16).

## Pitch decisions recorded (Mark, 2026-12-09)
Rule line approved · tyrant = **Crest** · tiers = clouds (Roots / Mist / Rain / White / Gold / Last Floor) · title = #1 "Beanstalk World… but I'm Scared of Heights" (Claude's pick; no title had been marked as recommended, so Mark can swap).

## APPROVED (Mark, 2026-12-09): A (kraken arm rig → beanstalk) and B (MakeHuman CC0 old man → cloud giant).
GUARDRAIL (owner IP rule, LESSONS 18): the giant must NOT look like the giants of any Jack and the Beanstalk film (e.g. Jack the Giant Slayer, 2013) or any other film/TV giant. Do not use film stills or film designs as references. The design target is our own: one calm, elderly, cloud-pale giant with a soft grey beard, tired, patient eyes and mist at the edges. No warts, rotten teeth, armour, crown, two heads or snarling. The look-dev sheet is judged against this line, not against any movie.

## GIANT DESIGN v2 (Mark, 2026-12-09, after RIG-1): replaces the "cloud-pale" target
Mark asked for the Jack the Giant Slayer giants. Claude declined to copy or mix them (IP + owner rule), and Mark let Claude decide the face and outfit. Our own design:
- BODY: a muscular labourer, heavy-shouldered and slightly stooped (centuries of holding the stalk). Big worker's hands.
- FACE: a weathered old farmer. Deep wrinkles, a big crooked nose (broken long ago), one old scar across the brow, sun-browned skin with visible pores and dirt in the creases. A thick tangled grey-brown beard with bits of leaf caught in it (hair CARDS, not a shell). Deep-set, kind eyes. Asymmetric: one eyelid a little lower.
- SCARINESS 5/10: rough and imposing from far away, gentle up close. No snarl, bared teeth, warts or gore.
- OUTFIT (tougher): a patched leather tunic + wide belt, stitched many times. Bark plates and vines have GROWN onto his forearms and shoulders from holding the beanstalk, so he is partly grown into it (the signature silhouette; same bark as the stalk).
- 3 face variants must differ at a glance in a SILHOUETTE test (nose, brow, beard shape), not just in tiny morphs.
- ANIMATION FEEL: slow in/out, a delay before beard, belly and cloth follow (secondary motion), a breathing idle; never quick moves (fast = small).
- Still no film references, no film look-alike, no "mix of film characters".

## BEANSTALK v2 (Mark, 2026-12-09): a BRAIDED stalk
Many thick stems twisted around each other (owner picture; references are real plants: strangler fig, wisteria trunks, braided ficus, NOT the film frame). Build:
- 8–14 stems, each a kraken-arm sweep (radiusAt) on helixJoints around one hidden SPINE chain, with its own radius, phase, twist rate and taper.
- A few thin stems peel off and rejoin; small tendrils carry the leaves. Gaps between stems show depth (dark crevices).
- lean / sway / bend / straighten act on the SPINE only, so every stem follows (clues C1, C3 unchanged).

## RIG-2 DECISIONS (Mark, 2026-12-09)
- FACE: **A** (broad nose, spade beard; T10). B and C retired.
- HERO: the **red bear beanie** hero for this episode (owner-approved exception to the style-locked hero), loaded through the golden hero path WITH the Face Pack (`loadFacePack`, `--facepack`). Same face system as the locked hero; only the hat/hair items differ.
- V1 BANDS: on look-dev sheets V1 is a GUIDE (numbers shown, never blocks); on episode frames it stays a GATE. Reason: golden G1/G2 also miss V1 on sky-heavy tiles (RIG-2 part 4).
- BEANSTALK v3: "exactly like my picture": a NATURAL, IRREGULAR tangle of many thick stems, NOT a neat braid. Stems vary a lot in thickness, wander, knot, loop out and back in, split and merge, some hang loose; gnarled, mossy, dark crevices, leaves on tendrils. In the hook wide it fills about 1/3 of the frame width, with stems clearly separate. Scale: colossal (Roots town at its base looks small). References: real strangler figs, wisteria, banyan aerial roots; the owner's picture as mood only (no film frame matching).
- STILL OPEN from RIG-2 (to fix in RIG-3): tunic missing in close/hug poses (bare torso; floating blue trouser pieces), body take B = A, shadow tile, faint fog, grey cloud tiers look like lumps, bare sand ground.

## RIG-3 DECISIONS (Mark, 2026-12-09)
- BODY: **B** (broader chest and belly; T7). A retired.
- APPROVED + LOCKED after one short fix pass (RIG-3b): the natural-tangle stalk (geometry, scale, lean/bend) and giant B + face A dressed. No more full rig rounds.
- Clouds, grass, the hero's size in frame and hook framing are solved in the HOOK PREVIS (rows 1–3), shot by shot, not on look-dev sheets.
- SHADOW: test what row 19 shows (a shadow sweeping over a Gold kid's face), not a giant-shaped shadow on the clouds.
- BEARD: smoother groom (fewer, bigger tapered clumps, root→tip colour fade, soft anisotropic hair highlight) + subtle SPRING BONES (4–5 beard bones, damped springs, lag behind head/breath, slight wind), deterministic: re-simulated from shot start at a fixed step, so farm shards match.

## RIG-3b DECISIONS (Mark, 2026-12-10)
- Stalk LOCKED (see top).
- Giant: one hair-only pass (RIG-3c), then lock. The method changes from "all cards" to a SOLID HAIR BASE + EDGE CARDS (sculpted beard/hair volume with a strand texture + normal map, cards only on the silhouette for breakup), so the 3/4 view has no shingles, no floating crown cards and no stiff moustache band. Spring bones are kept (they drive the base too). Plus: a patched-leather vest texture (stitches, patches, worn edges), and the pale forehead streak fixed (the brow scar sits ACROSS the brow).

## A. Beanstalk → REUSE THE KRAKEN ARM RIG (recommended)
- **What:** stand one kraken tentacle up and dress it as a plant. `parts/kraken.js` already sweeps a cross-section along the 17-bone chain from "Octopus rig" by Dirk.z (CC-BY-4.0, already in `assets/creatures/octopus_rig`, already credited). The kraken itself is not reused: no suckers, no eye, no skin.
- **Why it fits the story:** the kit's motion params are the story's clues.
  - `lean` (deg from vertical) = the stalk leans more each year (C1). Birthday photos = the same pose at lean 2°, 4°, 7°…
  - `idle` sway + `swayHz` = wind; a bigger sway on climbing days = the shake the root kid feels (C3).
  - `curl` / `bias` toward the tip = the stalk bending under Crest's palace (crisis), then back to straight (payoff).
  - `wrap` helix = a second thinner vine spiralling the main stalk (reads as "bean plant", not "tentacle").
  - All pure in t, so farm shards match (LESSONS 10).
- **Dressing:**
  - **Bark:** Poly Haven CC0 bark set through the existing fetch-assets path.
  - **Leaves:** instanced along the chain, one per cloud tier plus small ones between. Candidate: "Leaf Scan" photoscan (CC-BY, sketchfab.com/3d-models/leaf-scan-e064c474d7fc4717bb116abad90ae4ea), decimated, or a CC0 Poly Haven plant if one fits.
  - **Cloud layers:** ring "floors" that ride the chain joints, so they tilt when the stalk leans.
- **Rules:** this is a new opt-in preset next to KRAKEN (e.g. `STALK` in a new `parts/beanstalk.js` that imports the kraken pure functions). It must not change the kraken's behaviour, and the episode must use the same code as its look-dev fixture (match gate ≤ 2/255).
- **Checked and rejected:**
  - "The Beanstalk" on Sketchfab: 1.4M triangles, not rigged.
  - CGTrader animated beanstalk: paid, Blender geometry-nodes only.
  - Rigged vine/tentacle models: paid, or no rig, or low-poly cartoon.

## B. Cloud giant → MakeHuman / MPFB old man, CC0 (recommended)
- **What:** generate an elderly giant in MPFB (MakeHuman for Blender) and export it once to GLB on the farm, like `scripts/v2/hero-hair.py`.
  - **License:** official MakeHuman exports are CC0, so there's no credit line and no NC risk.
  - **Rig:** a full skeleton with finger bones (the hand that plucks kids, and the both-arms hug of the stalk) plus a face-bone expression rig (the ONE face reveal: tired, patient eyes, slow blink, small smile).
- **One rig, three shots:** shadow (the same mesh, camera-hidden, casting onto the cloud layers), hands (the same mesh, framed close), face (the same mesh). One code path (LESSONS 7).
- **Look:** realistic skin made pale and cloud-like: soft subsurface, a slight mist fade at the silhouette edges (fog cards rendered with the giant, not a per-shot hack), and a calm grey-white beard and brows. Not a stone golem and not a cartoon glove.
- **Watch-outs:**
  - Use only MakeHuman assets that are themselves CC0. Some community skins/clothes are CC-BY; list each in LICENSES.md or avoid it.
  - MPFB needs Blender ≥ 4.2 on the farm.
  - Kids at the giant's scale: hands ≥ 6× a kid's height. Check scale against the hero in the look-dev sheet.
- **Fallbacks:**
  - Hands only: "Hands Rigged" by SparrowHawk, CC0, BlendSwap 22269 (both hands, per-finger control bones; no textures, so it would need our skin).
  - A rigged CC0 stone golem with viseme shape keys exists on OpenGameArt (node 124106, Invertub pack). I couldn't open the page to verify it, and its stone look fights "cloud giant", so it's only a backup.
- **Not reused:** `parts/landform.js` (low-poly rock mountain giant; wrong look) and `giantHand` in `parts/props.js` (cartoon white glove; wrong look). The kraken is a template only.

## C. Proposed next session (one phase): RIG-1 look-dev
1. Farm fetch: the MPFB export script (an old man, 2–3 face variants, CC0 assets only) + bark/leaf candidates. Request keywords on LINE 1 of assets/farm.request.
2. `parts/beanstalk.js` (opt-in STALK preset on the kraken pure functions) + a look-dev fixture.
3. One sheet ≤ 1600 px: stalk at lean 0/4/8° + bent under load; 4–6 giant face candidates; hand holding the hero R6 (scale check); a shadow on the cloud layer. lookmetrics vs Volze bands on every tile.
4. The session opens the sheet itself and reports tile by tile (LESSONS 1). Mark picks, then the episode moves on to the script.
