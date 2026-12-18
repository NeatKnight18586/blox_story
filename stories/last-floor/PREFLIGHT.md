# PREFLIGHT — "THE LAST FLOOR" (2026-12-10, branch claude/noobified-last-floor, read-only analysis)
LESSONS 6: every MUST SEE vs what THIS branch can show today. Classes: **EXISTS** (file:line) · **SMALL** = small opt-in (≤ ~1 session, existing kit) · **NEW KIT** = STOP, needs Mark's approval.
Locked and unchanged: stalk, giant (plus the RIG-3d tiny fix), script, picture-lock rows. Giant camera rule: never from behind.

## 1. Kit codes (used in the row table)
| Code | What | Status on this branch |
|---|---|---|
| **W-STALK** | stalk + lean / sway / bend / straighten, tiers tilt with the spine | EXISTS parts/beanstalk.js:259, :95 (LOCKED) |
| **W-TIER** | soft cloud tiers (puffs + decks) | EXISTS beanstalk.js:36, :356 · look fix SMALL (RIG-3 T2: grey dotted rings) |
| **W-GRASS** | meadow ground + grass clumps | EXISTS parts/meadow.js:24 · look fix SMALL (dark spike grass) |
| **W-LEAF** | first leaf + one big leaf per tier (platforms) | EXISTS beanstalk.js:125–139 (firstS :38) |
| **W-TOWN** | Roots town (Creator Store models, mud, market) | SMALL + Mark picks models. No town importer anywhere; the route for untouched Creator Store models = `roblox-fetch.js --ships` + parts/shipkit.js:10. Today only plain house stand-ins (meadow.js:52) |
| **W-SETS** | sets ON the tiers: Mist shacks on leaves + rope bridges, Rain balconies, White porches, Gold palace + roof pool, Gold-edge rope line | **NEW KIT** (walkable decks on tilting soft clouds + building sets riding tierFrames, beanstalk.js:122) |
| **W-SKY** | HDRI + one sun (sky_lastfloor = kloofendal partly cloudy) | EXISTS (rig3c log); stormy S6 light = SMALL (sky preset pick, one HDRI per sequence) |
| **C-HERO** | red bear beanie hero + Face Pack | EXISTS cast/hero-beanie.json (fixture rig3c.js:73) |
| **C-CROWD** | calm crowd on the ground (calm14, Roblox hair, Face Pack) | EXISTS engine/crowd5.js:98 |
| **C-DECK** | crowd on tier decks / leaves | SMALL (crowdRows rect → tier frame), after W-SETS |
| **C-STEM** | crowd climbing ON the stems | **NEW KIT** (with V-CLIMB) |
| **C-NEW** | Crest, Mom, Dad, Gold kid, 13-yo girl, birthday kid, Mist kid, Rain kid, servant kid, whisper kids | NEW cast DATA. Genuine Creator Store clothing needs the store6 port (§3.2); without it: SMALL via cand5 (Roblox hair/hat) like hero-beanie |
| **C-GIANT** | giant v2 (GIANT_V3C; V3D = tiny fix) | EXISTS parts/giant2.js:73 (LOCKED) |
| **V-ACT** | point, arms_cross, reach_for, grab, hug, look_around, cheer, comfort_kneel; wave, sit, cower, lookAround | EXISTS engine/acting6.js:308, engine/r6clips.js |
| **V-POSE** | wring sock, hold up turnip, whisper, palm flat on bark, eyes shut | SMALL (pose data) |
| **V-MOUNT** | an R6 kid placed ON a stem / leaf at arc s, facing the stem, hug or climb-clip frame (stills) | SMALL (climb clip EXISTS r6clips.js:45, rbx_climb rbxclips.js:277; mount = tanglePoints beanstalk.js:249) |
| **V-CLIMB** | animated climb up / down a stem following lean + sway, hands and feet on irregular bark | **NEW KIT** (animatic only; previs uses V-MOUNT) |
| **V-GIANT** | hug (giant.js:27), openHand (:26) | EXISTS · wave, trembling fingers, reach out of the cloud, lift away = SMALL (pose data + pure-in-t blend) |
| **V-SMILE** | giant's small smile (row 48) | changes the LOCKED face → **Mark decides** (or play it with no smile) |
| **V-CARRY** | the giant's hand sets a kid down | SMALL adapter: creature6 `carriedBy` (creature6.js:151) does NOT fit (box-rig FK); parent the kid to the giant's hand bone + contact check |
| **K-SHOT** | shot menu, group + anchor framing, deoccluder, moves (rise / push / orbit / drift), sequence rules | NOT here. On claude/gallant-ptolemy-j8rs30 only (§3.1) → port = SMALL |
| **K-GLUE** | last-floor shot glue: subject boxes (stalk, tiers, giant, kids), deoccluder rays, gates, giant-not-from-behind check | SMALL (model: gallant parts/seashot.js) |
| **K-CLOUD** | camera rising THROUGH the soft tiers (clearance ≥ 2 studs vs puffs, no white-out frames) | SMALL, risky (judge on the hook previs) |
| **F-FOG** | giant mist (soft fog) | EXISTS giant2.js (fog) |
| **F-SHADOW** | shadow sweep over a face / cloud (row 19) | SMALL: lives only in a fixture (rig3b.js:168) → move into a kit (LESSONS 7) |
| **F-RING** | puddle rings | SMALL (parts/water.js:17 rippleHeight) |
| **F-SHEET** | water sheeting off the tilting palace roof | **NEW KIT** |
| **F-TREM** | bark tremble / creak, finger tremble | SMALL (pure-in-t noise) |
| **P-…** | props: photo wall (frames show the stalk at lean k), bark notches, hay pile, turnip cart, stepladder, balloons, tier scarves, sock | SMALL each (realistic CC0 / Roblox pick; existing ones are old blocky style: photoFrame2 props6.js:34, hay village/build.js:176, cart props.js:160, scarf props7.js:361). Photo wall = render-to-texture of the stalk at 5 leans. Notches = decals over the bark (stalk untouched) |

## 2. Row table (VO = PLACEHOLDER from word count at 3.3 words/s + 0.25 s gaps; real cues after Mark records)
| # | Shot | VO s (PH) | World | Cast | Props | Verbs | Cam | FX | Worst |
|---|---|---|---|---|---|---|---|---|---|
| 1 | DW | 0.0–3.3 | STALK TIER GRASS TOWN | HERO CROWD | — | V-ACT lookUp | K-SHOT anchor | — | SMALL |
| 2 | CU | 3.6–6.0 | STALK LEAF | HERO | — | V-MOUNT hug, eyes shut | K-SHOT | — | SMALL |
| 3 | DW | 6.3–8.4 | STALK TIER | — | — | — | K-SHOT rise, K-CLOUD | — | SMALL |
| 4 | GR | 8.6–12.3 | STALK TOWN GRASS | birthday kid, CROWD | balloons | V-ACT | K-SHOT group | — | SMALL |
| 5 | DE | 12.5–14.6 | LEAF | kid (hand) | scarf | V-POSE | K-SHOT detail | — | SMALL |
| 6 | DW | 14.9–17.3 | TIER **SETS** (Mist) | Mist kid, C-DECK | rope bridge | V-ACT | K-SHOT | F-FOG | **NEW KIT** |
| 7 | DE | 17.6–19.4 | **SETS** (Rain balcony) | Rain kid | sock | V-POSE | K-SHOT | drips SMALL | **NEW KIT** |
| 8 | GR | 19.6–21.1 | **SETS** (White porch) | family (C-NEW) | — | V-ACT | K-SHOT group | — | **NEW KIT** |
| 9 | DW | 21.4–22.9 | **SETS** (Gold palaces) TIER SKY | Gold kid | — | — | K-SHOT anchor | — | **NEW KIT** |
| 10 | TD | 23.2–24.7 | STALK TIER TOWN | — | — | — | K-SHOT topdown | — | SMALL |
| 11 | CU | 24.9–25.5 | TOWN (mud) | HERO | — | wave | K-SHOT | — | SMALL |
| 12 | GR | 25.8–29.1 | LEAF TOWN | HERO CROWD | balloons | V-MOUNT, look down | K-SHOT group | — | SMALL |
| 13 | DW | 29.4–32.4 | STALK TOWN | HERO, Mom, CROWD | stepladder | reach_for | K-SHOT | — | SMALL |
| 14 | CU | 32.6–34.5 | TOWN STALK | HERO | — | lookUp | K-SHOT | — | SMALL |
| 15 | DE | 34.7–36.8 | STALK (bark) | HERO (palm) | — | V-POSE palm | K-SHOT detail | F-TREM | SMALL |
| 16 | GR | 37.1–39.2 | TOWN STALK | HERO, climber | puddles | kneel, V-MOUNT | K-SHOT | F-RING | SMALL |
| 17 | DE | 39.5–44.0 | TOWN wall | — | photo wall | — | K-SHOT push | — | SMALL |
| 18 | DW | 44.3–45.5 | **SETS** (Gold edge) TIER | kids, C-DECK | rope line | — | K-SHOT | — | **NEW KIT** |
| 19 | CU | 45.7–49.0 | **SETS** (Gold deck) TIER | Gold kid | — | lookUp | K-SHOT | F-SHADOW | **NEW KIT** |
| 20 | DW | 49.3–54.1 | STALK TIER | kid on stem, GIANT hands | — | V-MOUNT, V-GIANT reach + hug | K-SHOT (giant front/side) | F-FOG | SMALL |
| 21 | GR | 54.4–58.3 | TOWN | HERO, kid, GIANT fingers | hay pile | sit, V-CARRY lift away | K-SHOT group | — | SMALL |
| 22 | DW | 58.6–61.3 | TOWN | CROWD, kid | hay pile | point | K-SHOT | — | SMALL |
| 23 | CU | 61.6–62.5 | **SETS** (balcony) | **Crest** | gold scarf | arms_cross | K-SHOT | — | **NEW KIT** |
| 24 | DE | 62.7–65.4 | STALK (bark) | — | notches | — | K-SHOT detail | — | SMALL |
| 25 | DW | 65.7–68.4 | **SETS** (palace + roof pool) TIER | servant kid | pool | — | K-SHOT anchor | — | **NEW KIT** |
| 26 | CU | 68.7–71.4 | **SETS** | Crest | — | point up | K-SHOT | — | **NEW KIT** |
| 27 | GR | 71.7–75.3 | TOWN | HERO, 2 kids | — | V-POSE whisper | K-SHOT group | soft shadow (F-SHADOW) | SMALL |
| 28 | CU | 75.5–77.4 | TOWN market | Dad | turnip cart | V-POSE hold up | K-SHOT | — | SMALL |
| 29 | DW | 77.6–80.3 | STALK TIER **SETS** | **C-STEM**, C-DECK, climbing kid | — | V-MOUNT | K-SHOT anchor | — | **NEW KIT** |
| 30 | CU | 80.6–83.6 | TOWN STALK roots | HERO | — | V-POSE palm | K-SHOT | F-TREM, roots shift SMALL | SMALL |
| 31 | DW | 83.9–86.9 | STALK bend, TIER tilt, **SETS** | clinging kid | pool | V-MOUNT | K-SHOT anchor | **F-SHEET** | **NEW KIT** |
| 32 | GR | 87.1–88.7 | STALK | **C-STEM** climbers | — | V-MOUNT (stills) | K-SHOT | — | **NEW KIT** |
| 33 | CU | 88.9–91.9 | STALK | HERO | — | grab bark, V-MOUNT | K-SHOT | — | SMALL |
| 34 | DW | 92.2–94.9 | STALK TIER (Mist, Rain) | HERO on stem | — | V-MOUNT (still) | K-SHOT rise, K-CLOUD | — | SMALL |
| 35 | TD | 95.2–95.8 | STALK TOWN | HERO (sneakers) | — | V-MOUNT | K-SHOT topdown | — | SMALL |
| 36 | CU | 96.0–98.4 | TIER (Last Floor) | HERO | — | V-MOUNT | K-SHOT, K-CLOUD | — | SMALL |
| 37 | DW | 98.7–101.4 | STALK TIER | GIANT, HERO | — | V-GIANT hug (strain) | K-SHOT anchor (front/side) | F-FOG | SMALL |
| 38 | CU | 101.7–103.2 | TIER | GIANT face A | — | — | K-SHOT (RIG-3c H1 framing) | F-FOG | SMALL |
| 39 | DE | 103.4–105.0 | STALK | GIANT fingers | — | V-GIANT tremble | K-SHOT detail | F-TREM | SMALL |
| 40 | TD | 105.2–107.0 | STALK bent, TIER, **SETS** | C-DECK crowds | — | — | K-SHOT topdown | — | **NEW KIT** |
| 41 | CU | 107.3–111.2 | STALK | HERO | — | V-POSE eyes shut → mouth open (Face Pack) | K-SHOT | — | SMALL |
| 42 | GR | 111.5–112.1 | TIER **SETS** | HERO (back), faces on tiers | — | lookUp | K-SHOT | — | **NEW KIT** |
| 43 | CU | 112.3–115.0 | **SETS** (Gold) | Gold kid | — | head_nod, start down | K-SHOT | — | **NEW KIT** |
| 44 | DW | 115.3–117.7 | LADDER WIDE: STALK TIER TOWN **SETS** | **C-STEM** going down, Crest | — | V-MOUNT | K-SHOT anchor | — | **NEW KIT** |
| 45 | GR | 118.0–121.9 | **SETS** (Gold edge) | HERO, Crest | — | reach_for | K-SHOT group | — | **NEW KIT** |
| 46 | DE | 122.2–123.1 | — | HERO + Crest hands | — | grab / clasp | K-SHOT detail | — | SMALL |
| 47 | DW | 123.3–124.2 | STALK straighten, TIER level, **SETS** | people on a tier (C-DECK) | — | — | K-SHOT | — | **NEW KIT** |
| 48 | CU | 124.5–127.2 | TIER | GIANT face + hand | — | V-GIANT wave, **V-SMILE** | K-SHOT | F-FOG | Mark decides |
| 49 | GR | 127.5–129.6 | TOWN STALK | 13-yo girl, HERO, kids | — | V-POSE palm | K-SHOT group | — | SMALL |
| 50 | DW | 129.8–132.6 | LADDER WIDE: STALK TIER TOWN | GIANT silhouette, HERO | — | V-GIANT hug (calm) | K-SHOT rise + anchor | F-FOG | SMALL |

Totals: SMALL 31 · NEW KIT 18 (all through W-SETS, C-STEM or F-SHEET) · Mark decides 1 · EXISTS-only 0 (every row needs at least K-SHOT).
VO NOTE: 397 words / 3.3 = 120 s spoken; with 0.25 s between rows ≈ 133 s, over the 2:05 cap. Mark's read needs ~3.6 words/s or tight gaps.

## 3. The known risks, answered
1. **SHOT KIT** — built only on **claude/gallant-ptolemy-j8rs30** (not merged): `engine/shotkit.js` (commit 87f5f046 SHOT KIT B; b504e548 group visibility rule; a779a4e2 faceCamera) + `tests/v2/shotkit.test.js`; sea glue `parts/seashot.js` (28024086) + `parts/seastage.js` (a40c3f3). shotkit.js is pure, imports only engine/cine.js (identical on both branches) → port = SMALL, zero golden risk (new file). Glue must be re-written for last-floor (K-GLUE), not ported.
2. **CREATOR STORE (store6 + r6genuine)** — characters only (no town). A port needs: NEW `engine/store6.js`, `engine/cast5.js`, `scripts/v2/store-import.js`, `scripts/v2/noscripts.js`, `tests/v2/store6.test.js`, `tests/v2/cast5.test.js` (+ optional `engine/captain6.js`, cast-pick/remix .py); CHANGED `scripts/v2/roblox-fetch.js` (+100, store route), `data/roblox.json` (+538, store section), `engine/roblox.js` (+1: role 'clothing'); farm cast steps. Commits: e761beeb, 2c66db3a, 4e84c936, 8a80fc35, d8fde239, 673074b3, 4e731e09, 945f89bc, 58f0e677, 469ae6c1, b4f966b6, 64de95a4, 8f632f28, ac737571, 2c93a3a2, 0373de37 (mixed with sea-only files: port files, not commits). **Golden risk:** gallant also changes `cast/hero.json` (ecd9b696: hero = beanie), `engine/episode.js`, `engine/flight.js`, `engine/plancheck.js` (sea opt-ins) — do NOT port those; then golden:check risk is low (new files + one ROBLOX_ROLES line), but run golden:check on the farm after.
3. **R6 CLIMB** — the clip exists (r6clips.js:45 `climb`, genuine `rbx_climb` rbxclips.js:277; episode.js:479 rises `tr.climb`). Placing a kid ON a stem for stills = SMALL (V-MOUNT). An animated climb that follows lean / sway with hands on bark = **NEW KIT** (needed at the animatic, not for previs).
4. **CROWDS on tiers / stems** — crowd5 places on a ground rect only. Tier decks: SMALL once decks exist (W-SETS). On stems: **NEW KIT** (C-STEM).
5. **GIANT HAND carrying a kid** — creature6 `carriedBy` rides a creature6 box-rig joint (creatureFk), so it does not fit giant2 (skinned MakeHuman bones). SMALL adapter (hand bone + openHand pose + contact check). Row 21 shows only the fingers lifting away.
6. **CLOUDS / GRASS / hero in the hook foreground** — soft tiers (beanstalk.js:36) and meadow grass (meadow.js) exist; RIG-3 T2 defects (grey dotted rings, dark spike grass) are open → SMALL opt-in look pass with a candidate sheet on the hook camera. Hero foreground = K-SHOT anchor framing (on gallant).
7. **Props** — water sheet (row 31): **NEW KIT**. Photo wall, notches, hay, turnip cart, stepladder, balloons, scarves: SMALL each (realistic picks; the existing ones are old blocky style).
8. **CAST** — hero EXISTS (cast/hero-beanie.json). Crest, Mom, Dad, Gold kid, 13-yo: no data anywhere (gallant has sea cast only: cast/searope.json, cast/captain.json). New data; Crest: unique look, no strong red.
9. **VOICE** — placeholder timing in the row table (column VO). PLACEHOLDER only.

## 4. GAP LIST (blocking order)
| # | Gap | Blocks | Class |
|---|---|---|---|
| 1 | K-SHOT port (shotkit.js + test) | every row; HOOK 1–3 | SMALL (port; Mark OK to port) |
| 2 | K-GLUE last-floor (boxes, deocc rays, gates, giant-front check) | every row; HOOK | SMALL |
| 3 | W-TIER + W-GRASS look pass (no dotted rings, no spike grass) | HOOK 1, 3 | SMALL |
| 4 | W-TOWN: Roots town models (candidates → Mark picks) | HOOK 1; S2–S3 | SMALL + owner pick |
| 5 | V-MOUNT (first leaf hug, stem mount for stills) | HOOK 2; 12, 16, 20, 33–36 | SMALL |
| 6 | K-CLOUD (rise through tiers) | HOOK 3; 34, 36 | SMALL (risky) |
| 7 | C-NEW cast data (+ store6 port decision) | S2 onward (4, 8, 13, 23, 28, 49) | SMALL / port |
| 8 | **W-SETS tier decks + sets** | 6–9, 18–19, 23, 25–26, 29, 31, 40, 42–45, 47 | **NEW KIT** |
| 9 | **C-STEM** climbing crowds | 29, 32, 44 | **NEW KIT** |
| 10 | **F-SHEET** water off the roof | 31 | **NEW KIT** |
| 11 | **V-CLIMB** animated climb | animatic of 2, 12, 32–36, 44 | **NEW KIT** |
| 12 | V-SMILE on the locked giant | 48 | Mark decides |
| 13 | props, V-POSE, V-GIANT poses, V-CARRY, F-SHADOW/RING/TREM | various | SMALL |

## 5. NEW KITS for Mark (STOP until approved)
1. **W-SETS** — walkable decks + building sets riding the tilting cloud tiers (Mist shacks on leaves, Rain balconies, White porches, Gold palace + roof pool). Biggest gap: 19 rows.
2. **C-STEM** — crowds climbing on the stalk (rows 29, 32, 44).
3. **F-SHEET** — water sheeting off the palace roof (row 31).
4. **V-CLIMB** — animated R6 climb on the stems following lean / sway (animatic only).
Plus one decision: **V-SMILE** (row 48) touches the locked giant face.

## 6. Session order to "HOOK previs approved"
| # | Session | Model | Output |
|---|---|---|---|
| 0 | Mark: approve this list; OK to port shotkit.js; record VO (optional for hook) | — | decisions |
| 1 | PORT-SHOT: copy engine/shotkit.js + tests/v2/shotkit.test.js from gallant (files only), npm test | Sonnet | K-SHOT here |
| 2 | TOWN-PICK: 4–6 Roots town candidates (Creator Store via the --ships route, untouched) on one sheet | Opus | Mark picks |
| 3 | HOOK-LOOK: tier clouds + grass opt-in pass, candidates on the row-1 camera | Opus | Mark picks |
| 4 | HOOK-GLUE: K-GLUE + V-MOUNT (first leaf) + K-CLOUD clearance, tests | Sonnet | glue + gates |
| 5 | HOOK PREVIS: rows 1–3 stills (row 3 = 3 stills of the rise), farm, gates, sheet | Opus | Mark approves the HOOK |
After the hook: store6 port decision + C-NEW (Opus), then the approved NEW KITs, one per session (Opus).

## OWNER DECISIONS (Mark, 2026-12-10)
- GIANT_V3D (RIG-3d tiny fix) is the LOCKED giant.
- K-SHOT port APPROVED and DONE: engine/shotkit.js + tests/v2/shotkit.test.js copied as files only from claude/gallant-ptolemy-j8rs30 (no other sea-rope files). shotkit tests 13/13 pass. Full `npm test` could not run in the chat workspace (no `three` installed, installs blocked there; it fails the same on the unchanged branch): the next session must run the full `npm test` on its side.
- NEW KITS APPROVED: W-SETS (tier sets), crowds climbing the stalk (rows 29, 32, 44), animated climbing. NOT approved: the water-sheet kit (row 31).
- ROW 31 WITHOUT A WATER KIT: Crest's pool is a solid tub/basin that tips and SLIDES OFF the tilting Gold cloud whole, with floaties and a towel flying (props only); no water sheet. The line "Crest's pool slid off" stays true.
- ROW 48 SMILE: approved as an EXPRESSION only (face-bone pose on the locked face A); the design doesn't change.
- VOICE: Mark records at a natural pace (the 133 s placeholder includes 50 × ¼-second row gaps; 397 words read naturally ≈ 2:00). Trim only if the real recording runs over 2:05.

## HOOK-WORLD DECISIONS (Mark, 2026-12-10)
- Roots town = **W1 farm village** (asset 89668928964280), re-placed so the houses ring the stalk BESIDE it, not in front of the base.
- Row-1 ladder wide rebuilt with the FIVE SCALE RULES: (1) never show the stalk's top; (2) aerial perspective/haze with distance and height; (3) a real far horizon of hills/fields in haze, no baseplate edge; (4) tiers = wide thin layers far beyond the stalk with clear sky between; (5) a low camera looking up + a longer lens. PICTURE_LOCK row 1 + the ladder-wide header updated.

- HOOK-WORLD-2 build (2026-12-10): the five rules as opt-ins — (1) shot kit `framing.lookUp` (fixed lens, no 80° widening; gate `top`: the stalk touches the top edge, tip + top deck above the frame); (2) `engine/aerial.js` preset `lastfloor` (one haze model, colours measured from the one HDRI; gate `haze`: top-third RMS < bottom-third on the stalk, decks not drawn for the measure, the with-decks number reported too); (3) `parts/horizon.js` hill ring 3.6–17 k studs under the same haze; (4) `clouds: 'decks'` (wide thin broken decks, back reach away from the ladder-wide side, stalk collar); (5) the ladder wide at fov 35 / 42 / 50, hero .3 of the frame height at x −.5, stalk ~1/3 width. Town W1 `placeTown({side})` 75–135° to screen-right; wet mud `ROOTS_WET`; bigger grass clumps beside the lens → hero sight line (a short lawn on it). Sheet `review/last-floor/hookworld2-sheet.png`.

## HOOK-WORLD-2 DECISIONS (Mark, 2026-12-10)
- None of H1–H3 picked: all were a LEVEL camera with the stalk far away, so haze made it a distant ghost and the decks read edge-on as paper strips.
- ROW 1 = a true worm's-eye view: a low camera at the grass near the base, a steep tilt up; the stalk close and converging upward; the decks seen from below as broken ceilings with sky gaps; the near stalk solid like H4 (no haze); haze ONLY with height/distance; a clearer-sky HDRI so its own clouds don't compete.
- ROW 3 = the high view across from Rain-tier height (the owner's reference mood): the landscape + village tiny and hazy far below. Replaces the under-the-Mist rise (H5 was white mush).
- The feet-CU test (W8/H6) is dropped: no picture-lock row needs it.
- HOOK-WORLD-3 build (2026-12-10): haze preset `lastfloor3` (clear within ~600 studs and below y 200, height term on the point: near stalk solid, high decks + far land hazy); HDRI slot `sky_lastfloor_clear` = kloofendal_43d_clear_puresky; tiles R1a (30°/60), R1b (40°/66), R1c (35°/74 wide lens), R1n (R1b haze off), R3a (25 under the Rain deck), R3b (30 over it). Geometry found: the root flare is ~171 studs radius, so 'a few studs from the roots' puts the lens in a wall of stems; the hero's distance is solved on the mask (stalk ~65 % of the bottom band) and capped so the tip + top deck stay above the frame (lens 310–420 studs from the axis). 45°/50° pitch cannot keep the hero's face in frame with the tip hidden (kit lookUp fit). Haze gate measured per row inside each third (whole-third numbers reported).

## HOOK-WORLD-3 DECISIONS (Mark, 2026-12-10)
- ROW 1 APPROVED: **R1a** (30° up, fov 60; haze preset lastfloor3; HDRI kloofendal_43d_clear_puresky). Farm run 48486275168.
- Row 3 is fixed INSIDE the hook previs: haze by DISTANCE FROM THE CAMERA (the near stalk solid at any height), W1 far below and tiny, a real distant landscape instead of flat grey strips.
- Next session = HOOK PREVIS rows 1–3 (house format: per-row stills with 2–3 camera variants + gates + a 3-frame motion strip per row). The failing giant-vest test in tests/v2 (pre-existing since RIG-3d or earlier) is fixed first.

## HOOK PREVIS DECISIONS (Mark, 2026-12-10)
- ROW 1 APPROVED as previs: R1a (static).
- ROW 2 = an INSERT SET ("cheat the shot"): choose a clear camera spot first (the outer face of an outermost big stem with open air outside it: the ground just below, the meadow/W1 behind), then place an extra first leaf (stalk geometry + material) and the hero there; the camera looks back at him. The stalk itself is unchanged.
- ROW 3: the camera rises to WHITE/GOLD tier height (not Rain) and looks AWAY from W1, out over the fields (W1 a speck at the frame edge or out of frame); W1 stays where it is; keep the near-stalk contrast gate and the town ≤ .06 gate. The decks below must read as FLOATING (a soft shadow under them, haze between them and the ground), not as snow on the ground.
- Farm: split rows 1–2 and row 3 into separate shards (row-3 variants take ~3 min each; the last run hit the 60-min job timeout).

## HOOK PREVIS 2 DECISIONS (Mark, 2026-12-11)
- FACE GATE (row 2 and all later hero CUs in this episode): calibrate to the real hero. Measure the approved red-bear-beanie hero (same hat + hair, Face Pack, frontal CU, the same gate code); the pass line = that frontal value minus a small documented margin. The gate stays ON; record the reference value + margin in hook-shots.json and the report.
- ROW 2 POSE: a real HUG: the body pressed to the stem, facing it; both arms wrapped forward around it; the head turned back over the shoulder toward the camera, scared face. The camera SIDE-ON (profile hug + face), a bit lower, so the ground shows just below the leaf. The placement stays pinned (stem2-big).
- ROW 3: build on R3c (Gold height): a big GAP in the deck right below/ahead of the camera so you look down at GREEN fields far below; haze grows toward the horizon only (the near ground keeps colour); no ghost stem shapes through the cloud.

## HOOK PREVIS 3 DECISIONS (Mark, 2026-12-11)
- ROW 1 APPROVED: R1a. ROW 2 APPROVED: **R2b** (70° over the shoulder, push; face 0.774 ≥ 0.753 calibrated line). A true wrap is impossible on stem2-big at hero scale; "pressed to the bark, too scared to move" is accepted as the read.
- ROW 3: one last row-3-only fix from R3b: find why the lastfloor3h haze removes ~2/3 of the ground colour straight down (more than its own maths predicts: likely a double application, e.g. scene fog + aerial, or haze applied in the wrong colour space), use a greener CC0 ground, remove the ghost stem silhouettes. Nothing else changes.


## HOOK PREVIS 4 RESULT (2026-12-11, farm runs 48681710979 colour lab + 48686609380 hook sheet) — awaiting Mark
- Rows 1–2 regression: R1a match 0, R2b match 0 (vs the approved farm tiles), FREF 0.803 = stored.
- COLOUR BUG (lab at R3b's view, real assets): (a) not doubled: F fog-removed 19.1 = k0 19.1, T measured .83 = predicted .83; (b) linear HDR blend (identity error 0; a display-space blend would keep .68); (c) haze colour not the cause (the 14–28° sky band keeps .32 vs .34); (d) world space (view space would predict .97). CAUSE: the in-scattered haze (La .68) is ~7× the sunlit ground (Lg .10, albedo .10/.11/.03 = CC0 map × olive vertex colour, albedo²): colour kept follows Koschmieder T·Lg/(T·Lg+(1−T)·La) = .42 (measured .34), not T = .83 as the 3h note assumed.
- FIX (opt-in, row-3 page only): haze `lastfloor3k2` (low layer 2e-4, rho0 1.2e-4, d0 4000: T .94 at 45° down, horizon T .13) + ground `green4` (parts/groundgreen.js: the CC0 map as detail, green palettes, finer macro). lastfloor3 untouched (no such bug in the row-1 view; R1a match 0).
- Ghosts: a negative silhouette (gaps between stems buried in the White deck, seen through Gold's gap); fixed by the local collar FILL on White + Rain (shot data `fill`).
- Row 3: R3a F 24.0, R3b F 25.2 (haze off 32.0, kept .79), R3c F 22.2; all gates PASS. Pick R3b. Visible defects: the gap meadow is one flat lawn-bright green with a fine repeating texture (reads as turf, not fields far below); pale-blue far patches read as lakes; a hard meadow/forest edge; rows 1–2 keep the old (khaki) meadow, so the ground colour changes between row 1 and row 3.

## HOOK APPROVED (Mark, 2026-12-11)
- THE HOOK IS APPROVED: rows 1–3 = **R1a, R2b, R3b** (HOOK PREVIS 4, run 48686609380). Row 3 uses lastfloor3k2 + green4.
- Deferred to the animatic stage (owner-visible later, not now): ONE ground palette across the whole episode (row 1 still shows the old khaki meadow), meadow variety in the row-3 gap, the meadow/forest hard edge.
- NEXT: CAST (Creator Store avatar items, picked on a sheet, 3 looks each) → needs the store6 port (files only, per §3.2; NOT cast/hero.json, engine/episode.js, engine/flight.js, engine/plancheck.js) + golden:check on the farm. Then W-SETS (approved new kit), then S2 previs (rows 4–12).


## CAST RESULT (2026-12-11, farm runs 48709898710 golden:check + 48712931739 lfcast) — awaiting Mark
- PORT DONE (files only, §3.2): golden:check PASS (G1-G3 + G5 dE 0); hook regression R1a / R2b / R3b match 0 after the port.
- LOOK-DEV FAILED, chain stopped: the picker crashed (`python3 -I` hid numpy) -> no cast/lastfloor.json -> the cast shard failed (strict, no stand-in). Fixed in assets.yml, not re-run.
- Catalog facts: no free classic shirts at all (shirts must come from free Creator Store NPC models: 36 digested); 119 / 188 free accessories unreadable ("mesh missing", likely Draco-compressed v7 meshes; the blockrig reader needs a Draco decoder), incl. all 11 free scarves -> the gold-scarf slots (Crest, Gold kid) cannot be filled by free readable items today.
- Decision for Mark: (a) re-run as is (scarf looks FAIL named), (b) approve a Draco decoder for v7 meshes (new dependency in the fetch tool), or (c) allow paid catalog scarves (licence note).

## CAST DECISIONS (Mark, 2026-12-11)
- store6 port ACCEPTED (golden:check PASS, run 48709898710; hook matches 0).
- SCARVES = OUR OWN RECOLOURABLE TIER SCARF (option d): one scarf mesh (a small opt-in prop attached to the R6 torso/neck, shading under the shared look), recoloured per tier: Roots brown, Mist grey, Rain blue-grey, White, Gold. No text or logos. Crest, the Gold kid and every crowd kid use it (PICTURE_LOCK rows 5, 19, 23, 43…). It replaces catalog scarves for the whole episode.
- DIAGNOSE (no new dependency): check ONE failing catalog accessory's mesh header/version and report whether the "compressed (Draco, v7) mesh" guess is right. Decide on a decoder later.

## CAST 2 DECISIONS (Mark, 2026-12-15)
- CLOTHES = OUR OWN WARDROBE KIT: simple R6 classic shirt/pants designs (textures on the standard R6 shirt/pants templates, drawn in-repo) in the episode palette, with seams/buttons/pockets/collars/aprons but NO text, logos or symbols. Hair + hats still from the Creator Store (store6). The Draco decoder is NOT approved now (it can't fix shirts anyway; decide after this episode).
- CREST: keep look c's TOP HAT (116538314513981) + LONG BLOND HAIR (376526888); replace the gold floral suit with a wardrobe outfit so the GOLD scarf stands out (e.g. a smart cream/ivory or soft-green waistcoat + collar; no red).
- GOLD KID: redo from the wardrobe, clearly distinct from Crest (different colour family + hair); no "$" or other prints.
- NEW GATE: every listed hair/hat/accessory must be VISIBLE in the render (Crest b's hair loaded with no error but did not draw).
- Scarf polish (small): a slimmer roll (less "neck pillow"); push RAIN a bit bluer so it separates from MIST.

## CAST 3 DECISIONS (Mark, 2026-12-15)
- PICKS: look **a** for all five roles: CREST a (sage waistcoat, charcoal trousers, top hat 116538314513981, long blond hair 376526888, GOLD scarf), MOM a (sea-glass cardigan, brown skirt), DAD a (khaki overalls), GOLD KID a (rose dress, brown braids, GOLD scarf), NEW 13 a (tunic, high pigtails).
- FIXES before locking: NEW 13's tunic → MOSS GREEN (apricot read as bare skin); DAD's hat → a similar farmer/straw hat with NO red (pinned id, visible-gate checked); MOM's hair → soft ash-grey / light, to read as the silver-haired hero's family.
- Then one lfcast3 re-run WITH the texture-race fix (the page waits for every map); if clean, the CAST is LOCKED.

## CAST 4 DECISIONS (Mark, 2026-12-15)
- Crest a, Gold kid a, New 13 a (moss #879360): APPROVED as rendered in cast-sheet-4.
- DAD: pick the hat FROM PICTURES: 3–4 farmer/straw hat candidates (no red, no animals/food/novelty), each on Dad a with a face CU; Mark picks. 84675967666946 (cat/watermelon) is retired.
- MOM: show 2–3 darker ash options (mid ash-grey, light ash-brown) next to the current 16358815092, with a face CU each; Mark picks (the current near-white reads as a grandma).
- The network host productionresultssa11.blob.core.windows.net added by CAST 4: KEPT by the owner; future settings changes must be asked first (LESSONS 20).

## CAST 5 PICKS (Mark, 2026-12-15)
- DAD hat = **#5** (s79287746635594_1, a worn wide-brim straw hat; red 0.0018).
- MOM hair = **#3** (101540524155223, a soft ash-brown bob).
- Next: pin both, one lfcast4 re-run (all five look a), and if clean write CAST.md "CAST LOCKED" + the LIBRARY line.

## W-SETS DECISIONS (Mark, 2026-12-16)
- golden:check after the deck kit: PASS (run 49536547408; G1–G3 + G5 ΔE 0).
- MIST style family = **Mist #1** (84549432, a broken-down wooden hut with a grey roof + red roof panels). Mist #2 is out (text "BEACH SHACK"). No pick yet for Rain/White/Gold.
- THREE SET RULES (owner-approved):
  1. ISLANDS, NOT PLAINS: each tier is a cloud RING/ISLAND around the stalk, not an endless white plain. The colossal stems rise through every tier shot; the deck EDGE and the DROP are visible; billowy uneven tops + wisps at the feet; never a flat white horizon (it reads as snow).
  2. LIGHT TELLS THE RANK (same one sun + one HDRI, physically): lower tiers sit in the SHADOW of the decks above: Mist dim, cool, foggy; Rain grey, wet (darker cloud overhead, puddles, drips); White clean, brighter; Gold above everything in full warm sun. Done with deck shadows + local haze per tier in shared presets, not per-shot grading.
  3. BUILDINGS GROW ON THE BEANSTALK: shacks on the big leaves, houses leaning against/built into the stems, rope bridges between stems; ONE style family per tier (Creator Store, untouched, picked by number per LESSONS 19): Mist = wooden shacks (Mist #1's family); Rain = brick/slate houses with balconies; White = clean white cottages with porches; Gold = a golden palace (search "palace", "castle", "golden"), Crest's palace with the roof tub pool + floaties + towel, and a rope line at the edge.


## PROCESS CHANGE (owner, 2026-12-16, LESSONS 0): REEL FIRST
- Dropped: further candidate/look-dev rounds (W-SETS 2 is the last; its best pick per tier is taken by the session), the custom lf-hook-previs shot path (code kept), soft gates as blockers, the climb/crowd-on-stem/pool-slide/hand-carry kits before the reel (fix list).
- Kept: script, picture lock (50 rows → 45 shots by merging 4+5, 8+9, 21+22, 42+43, 45+46), hook frames, stalk, giant, decks, cast, wardrobe, scarf.
- Locations (4): ROOTS, STALK, TIERS (Mist/Rain/White/Gold presets), LAST FLOOR.
- Next: REEL 1 (PROMPT-REEL1.md): merge main, BRIEF.md, synthetic cues until Mark records the voice, brief2spec presets, v2:plan, the whole low-res reel + fix list.

## REEL 2 VERDICT + DECISIONS (Mark + Claude, 2026-12-16)
- Verdict (Claude, harsh; Mark agreed): REEL 2 is worse as a film than REEL 1. Almost every cut is a waist-up blocky character against sky / grey wall / rope; the world (stalk, tiers, town) disappeared, so height (the story) can't be seen. 109 cuts from 45 setups = runs of 4–6 near-identical punch-ins. R6 boxes don't survive close-ups. Still broken: grey studio walls, sand-coloured decks, puffball rims, a grey castle, the giant holding a dark pole. Root cause: the 4 "locations" are look-dev pages (one stalk, one deck, one building, empty sky), not dressed places, so a wider camera shows emptiness.
- No voice: Mark records script.txt in ElevenLabs BEFORE Reel 3 (his step; no session can).
- CAMERA EXCEPTION for this episode (Mark): "the world is the star". Not CAMERA.md's "big people": per scene ESTABLISH (whole place, a character visible) → WIDE/low wide (RULEBOOK Format 8: subject 45–65 % with people/props behind) → CLOSE only for emotion. Mix ≈ 40 % wides / 35 % mediums / 25 % close-ups. ~60–70 cuts in ~2 min; wides 2–3 s; quick cuts only in the crisis (rows 29–33). Never two punch-ins in a row; consecutive cuts change size or angle. CAMERA.md stays for other episodes.
- KEEP (Claude decided, Mark delegated): the giant in the clouds; warm golden light where it means rank (Gold warm, lower tiers cooler); the real cast; gentle push-ins. Dutch ONLY on rows 1–2 + 29–33. DROP the blurred fg leaves (dark blobs); a real near leaf/rope allowed on ≤ 3 shots.
- WORLD-DRESSING PASS approved (one session, existing kits only): 15–30 people per place, calm palette, tier scarves.
- GIANT HUG: his arms clearly around the stalk, seen front-side, the stalk passing through his arms, the hero tiny in front.

## WORLD DRESSING VERDICT (Mark + Claude, 2026-12-16; run 49740349478)
- ROOTS good (market + crowd under the roots; houses missing, grass too dark). STALK ok (tier decks read as wisps). TIERS fail (milky white soup). GOLD fail (grey castle on snow = ice fortress). LAST FLOOR hug: big win, approved.
- Quick fixes fold INTO the Reel 3 session (no extra dressing round): tier haze ≈ 1/3 on wides; Roots camera with a town copy filling the background, the cart + photo wall toward the camera, warmer grass; Gold deck top warm (not snow), gold trims.
- OWNER EXCEPTION: the Gold castle model 11882184982 may be TINTED warm sandstone/gold (material colour only; geometry untouched). Everything else from the Creator Store stays untouched.
- The 3 market stalls (15147571772, 121199146595376, 184596492) were auto-picked; seen and accepted on the establish sheet.

## STORYBOARD v1 APPROVED (owner, 2026-12-16 18:06)
Mark approved board v1 (stories/last-floor/board/, commit f676dcb): 44 setups, layout.json = the contract. Next = ONE whole-reel render by COPYING the board (PROMPT-REEL-BOARD.md), then ONE fix list, ONE fix round, final. PROMPT-REEL3.md is superseded (its dressing fixes + voice alignment are folded into REEL-BOARD).

## BOARD REEL VERDICT (owner + chat, 2026-12-16 19:46)
Mark: "very poor, faulty, lacking, too close." Chat verdict: the reel copied the board faithfully; the BOARD is the fault.
1. Board drawn on a toy world, not the real one: real stalk is much fatter (climbers land inside bark: 14, 26, 29, 31, 32), tier sets/castle/houses sit elsewhere (5, 6, 15, 18, 28, 40), the giant's page puts him ~26 studs off (34–36).
2. Too close: most setups MCU/MS at ~4–10 studs; places never shown whole.
3. Cloud layers swallow cameras (7, 26, 36b, 38, 41).
4. Small props missing (ladder, plank, balloons, notches, sliding tub) and board faces not mapped (6, 37, 42).
Assets are NOT the problem (Roots market, Gold castle, giant, cast read well: 4a, 16, 19, 22, 34, 41).
DECISION: no fix round on this reel. GEOMETRY EXPORT (real proxies + missing props + face map + thinner cloud near cameras) → chat re-boards v2 ON the real proxies with cameras backed up (default WS/MWS, CU only on the 6 key beats) → reel copy again.

## GIANT SMILE (owner, 2026-12-16 23:52)
Mark agreed: keep the v2 giant smile subtle (a stronger pose tears the beard). Sell shot 43 with the wave + the hero waving back in the same frame.

## STORYBOARD v2 APPROVED (owner, 2026-12-17 13:18)
Mark approved board v2 (board/layout2.json, commit 2efe906: 45 setups, 83 cuts, real-engine clay v2 + v2b) on ONE condition: "the storyboard will be fulfilled by the final mp4". So: the 9 setups fixed after clay v2b (4c, 5, 6, 7, 10, 29, 32, 39, 41c) are clay-checked first (STOP if any is OFF); every reel cut passes the MATCH GATE against its board frame (target 83/83); a cut that misses is reported and fixed in the board, never silently changed; the final 1080x1920 is the approved reel re-rendered, nothing re-staged.

## REEL v2 VERDICT + DECISIONS (owner, 2026-12-18 09:33)
Reel v2: 83 cuts, matches 59/83; story reads but plays like a slideshow (62/83 cuts frozen poses). 4-council verdict (chat): story 6, camera/staging 5, animation 2, audience/Shorts 3.
Mark decided:
- MOTION: real actions — walk / climb / turn / react inside cuts on key beats, plus everyone alive (breathing, blinks, eye darts, head turns, crowd idle variety). Owner approves these as NEW OPT-IN engine options (style-lock exception for movement; look, hero, faces, camera kit unchanged; golden:check stays green).
- HOOK: open on the BEANSTALK SHOWCASE; the chat decides the most striking, curious camera (replaces R1a/R2b/R3b as the opening).
- SOUND: voice only (no music, no SFX).
- CAPTIONS: word-by-word, burned in (allowed: captions are not labels).
Plan: MOTION KIT session (engine opt-ins + a motion test) → chat boards v3 (actions per cut, eyelines, restaging, new hook) → clay v3 (first/mid/last frames) → reel v3 → ONE fix list → ONE fix round → final 1080x1920.

## LOOK / ENERGY DECISIONS (owner, 2026-12-18 09:41)
- Look: NOT changed in this episode; the "heavy look" findings go into the repo for future episodes (LESSONS 22).
- Manga effects: ban stays.
- "Shonen" = adapt the PLOT shape (LESSONS 23, docs/STORY_CRAFT.md shonen spine). The script + voice are locked here, so in THE LAST FLOOR the shonen energy comes from staging the existing lines on the spine (rival power shots, the public humiliation with laughing kids, the climb as the trial, the yell as the turn, the crowd rally, the handshake).
- Sound: voice only. Faces: as boarded.

## MOTION TEST 2 VERDICT + BOARD v3 PROCESS (owner, 2026-12-19 06:32)
Motion test 2 (locked R2c stack wired): walk, handshake, blinks, captions-mechanics PASS; climb (B), crowd occlusion (D) and the leaf framing (E) fail on camera/framing, not on motion. Ground flicker fixed.
Captions: the test's white captions were NOT the locked style (the chat's MOTION prompt asked for them — chat's mistake). Owner: keep the locked pop-shorts-v7.
Mark decided: Claude Code sets board v3 camera numbers IN-ENGINE from the chat's INTENT (board/INTENT-v3.md); up to 4 farm rounds on its own; Mark approves the clay v3 sheet (first/middle/last per setup), then the reel.
