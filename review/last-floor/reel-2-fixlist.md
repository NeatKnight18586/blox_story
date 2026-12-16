# REEL 2 — FIX LIST (THE LAST FLOOR)

The fix round (LESSONS 0): Mark's REEL 1 notes applied + the camera standard (docs/CAMERA.md). What is still missing is listed here, not built.
Cues are SYNTHETIC (stories/last-floor/cues.json).

## 1. Mark's fix list

- **1** done: no repeated setups outside rows 1-3 and the bookends: 45 setups, every recipe (setup + height + size + angle) used by one beat only; punch-ins within a beat are the same setup by design
- **2** done: real cast on screen: Crest, Mom, Dad, the Gold kid and the new 13-year-old are built from cast/lastfloor.json (engine/cast5.js, strict: a missing asset fails the page) and swapped in at the setup's spot; no stand-in actors
- **3** partial: the Roots town is behind the subject (`town` reframes) on rows 4, 11, 12, 13, 14, 16, 17 (first cut), 21, 22, 27, 28, 30, 49; photo wall = five photo frames on a board (no text) on row 17. NOT built: the market, the hay pile, the turnip cart, the stepladder (no such props in the repo; three crates stand in on row 28). Row 15 is a bark insert (no town by design); rows 17b-d stay on the Gold tilt set
- **4** done (stand-in poses): the giant is in his world above the top cloud, hugging the stalk (rig3c &world=1, the locked V3D giant): rows 20, 37, 38, 39, 47, 48; never on the flat floor, never from behind (head cameras 35-85 deg off his front). Row 20 uses the approved open-hand pose (the hug released on that side); rows 47-48 are the hug / head turn, no wave
- **5** partial: the lens is pulled in front of any wall between it and the subject (ray to the aim point, 0.8 stud margin) and the swapped-out actor is hidden; the hard gates (camera inside geometry, black/empty frame) run per cut. Checked on the reel-2 sheets, not proven for every frame
- **6** done: tiers retoned as CLOUD (parts/tierdeck.js CLOUDTONE: darker cool belly, off-white top, never pure white; Gold warm cream with a soft glow) + light rises with rank (TIERLIGHT through the shared post: Mist dim and desaturated, Rain cool, White neutral, Gold warm sun); gold banners (parts/props.js banner) behind the Gold kids. The castle model is untouched
- **7** done: acting: every cut with a person plays an engine/poses.js verb sampled over the cut (cheer, point, wave, kneel, sit, shrug, armsCrossed, pointUp, thinker, lift, climb, flail, raise, holdHands); partners idle or hold hands
- **8** stand-in: row 31 pool tub tipping: the Gold tilt set (the tub rides the deck, no tumble); row 44 crowds climbing down: the hero + two kids on the Roots (no crowdAt climbers on the stalk); row 21 the giant's hand setting a kid in the hay: the Gold kid sitting at the Roots with the hero (no hand, no hay)
- **9** synthetic: no stories/last-floor/voice.flac in the repo: the cues stay SYNTHETIC (stories/last-floor/cues.json, 3.3 words/s); cuts land on the synthetic word onsets and move when the real voice is aligned (align.py)

## 2. Stand-ins (one line per beat; the cuts that carry it)

- **S04** (row 4+5, R1a/knee/ms/town; cuts S04a S04b S04c S04d S04e): the birthday kid (the new 13-year-old) at the Roots with Mom and Dad, the town behind: no balloons, no ring of townsfolk watching, no hand-on-leaf / wrist-scarf insert (merged 4+5)
- **S05** (row 6, MIST_W1/chest/ms/az20; cuts S05a S05b): no rope-bridge kids (one Mist kid only)
- **S06** (row 7, RAIN_G/chest/mcu/az-25; cuts S06a S06b): no sock wringing (arms-up lift pose), no dripping balcony (Rain has no balconies)
- **S07** (row 8+9, GOLD_W1/chest/ms/az-20, WHITE_W1/chest/ms/az15; cuts S07a S07b): tilt White→Gold = a cut between the two tier wides at "Gold", no family on a porch (one kid)
- **S08** (row 10, R3a; cuts S08): TOP-DOWN from Gold to the muddy Roots: the approved high view across (not straight down)
- **S09** (row 11, FREF/knee/mcu/town/az-20; cuts S09): hero CU on the meadow (no mud at his feet in frame)
- **S10** (row 12, R2a/eye/ms/town/az20; cuts S10a S10b): first leaf from the hook set: no birthday crowd below, no look-down move
- **S11** (row 13, R1a/knee/ms/town/az-40; cuts S11a S11b S11c): Mom in the ladder wide: no stepladder, the hero not up on the stalk, no town watching
- **S13** (row 15, R2c; cuts S13a S13b): palm flat on the bark DETAIL: the first-leaf hug CU (no palm insert, no tremble)
- **S14** (row 16, R1a/knee/mcu/town/az60; cuts S14a S14b): no puddle, no rings, no climber on the stalk behind
- **S15** (row 17, FREF/chest/ms/town/az-30, TILT_8; cuts S15a S15b S15c S15d): photo wall = five photo frames on a board beside the hero (no text), the town behind; the lean shown on the Gold deck (lean 0 → 8°) for the rest of the beat
- **S16** (row 18, GOLD_W1/chest/ms/az30; cuts S16): one Gold kid at the rope line (not kids), the stalk into the ceiling above not framed
- **S17** (row 19, GOLD_G/knee/mcu; cuts S17a S17b S17c): no giant shadow sweep across her face / the ceiling
- **S18** (row 20, G20; cuts S18a S18b S18c S18d): the giant in his world above the clouds, the open-hand pose (the hug released on that side): no hand reaching out of the cloud beside a kid, no kid above Gold
- **S19** (row 21+22, R1a/knee/ms/town/az20; cuts S19a S19b S19c S19d S19e S19f): the kid set down at the base: no hay pile, no fingers lifting away, no town gathered round (merged 21+22)
- **S20** (row 23, GOLD_G/chest/mcu/az-30; cuts S20): Crest on the Gold deck (no balcony)
- **S21** (row 24, R2c/eye/cu/az90; cuts S21a S21b): no climbing notches in the bark (bark close shot of the first-leaf set)
- **S22** (row 25, TILT_0; cuts S22a S22b): grey castle (not a golden palace), the roof tub too small to read, no servant kid in the foreground
- **S24** (row 27, FREF/knee/ms/town/az-60; cuts S24a S24b S24c): no two whispering kids beside him, no soft shadow from above
- **S25** (row 28, R1a/knee/mcu/town/az-30; cuts S25a S25b): Dad CU on the meadow: no turnip cart, no turnip in his hand
- **S26** (row 29, LADDER_MIST; cuts S26a S26b S26c S26d): crowds on the stem / every tier: none (empty tiers), no climbing kid in the foreground
- **S27** (row 30, R2a/knee/mcu/town/az-50; cuts S27a S27b S27c S27d): hero pressed to the stem (first-leaf set): no empty Roots, no roots shifting in the mud
- **S28** (row 31, TILT_8/chest/ms/az-40; cuts S28a S28b S28c S28d S28e): the stalk bend as a cut lean 8° → bend, Crest's pool tub doesn't slide off yet, no floaties / towel, no clinging kid
- **S29** (row 32, RAIN_G/knee/ms/az40; cuts S29a S29b S29c): climbers scrambling up the stem: one kid in a climb pose on the deck (no climb cycle, no crowd on the stem)
- **S30** (row 33, R2b/eye/mcu/az-30; cuts S30a S30b S30c S30d): hero CU = the approved first-leaf hug (no determined grab, no climb cycle)
- **S31** (row 34, LADDER_RAIN; cuts S31a S31b): rise with the hero through Mist → Rain: a cut between the two ladder frames, the hero not on the stem (no climb cycle)
- **S32** (row 35, R3c; cuts S32): TOP-DOWN past his sneakers: the high view across (no sneakers, not straight down)
- **S33** (row 36, WHITE_G/chest/mcu/az20; cuts S33): the hero on a deck (White tier set), not rising out of the top cloud
- **S34** (row 37, G37; cuts S34a S34b): the giant hugging the stalk in his world, the hero tiny on the top deck: no straining (a still hug)
- **S36** (row 39, G39; cuts S36): the giant's wrist round the stalk (hug close-up): no tremble
- **S37** (row 40, TILT_B/eye/ms/az70; cuts S37a S37b): straight down the BENT stalk with crowds on every tier: the straight stalk high view, no crowds
- **S38** (row 41, GOLD_G/chest/mcu/az60; cuts S38a S38b S38c S38d S38e): palm on the stalk / eyes closed → eyes open: one pose (cheer) on the Gold deck
- **S39** (row 42+43, LADDER_GOLD; cuts S39a S39b S39c S39d S39e): from behind the hero at the top: the Gold ladder frame (no hero, no faces on the tiers turning up), the Gold kid waves (no nod, no starting down) (merged 42+43)
- **S40** (row 44, R1a; cuts S40): THE LADDER WIDE reversed: no town streaming down the stalk, no Crest on a balcony
- **S41** (row 45+46, GOLD_G/chest/ms/az-70; cuts S41a S41b S41c): Crest and the hero on the Gold deck holding hands: no hand held out first (merged 45+46)
- **S42** (row 47, G4; cuts S42): the giant hugging the straight stalk above the top cloud (G4): no continuous straighten, no tiers levelling, no people on a tier in the foreground
- **S43** (row 48, G6; cuts S43a S43b): the giant's head turn strip: no wave of one hand, no small smile (approved as an expression, not built)
- **S44** (row 49, FREF/knee/ms/town/az100; cuts S44): the new 13-year-old with the hero at the Roots, the town behind: no palm on the bark, no other kids
- **S45** (row 50, R1a; cuts S45a S45b): the bookend: the ladder wide held (no rise up the straight stalk to the giant's calm silhouette)

## 3. Camera standard (report only)

- cuts 109 · setups 45 · average 1.11 s (min 0.36, max 2.44)
- fg layer on 84 cuts · dutch on 34 · push-out 7 · tilt/pan 2 · low reframes 70
- per cut: review/last-floor/reel.txt
- not met: rows 10 / 35 / 40 top-downs are the approved high views (not straight down); row 3 wide has no character in the foreground; the giant tiles (rows 20, 37-39, 47-48) keep their approved framing (no low reframe); the tilt/pan is a slow camera move inside the cut (no whip)
