# CLAY v3 review — THE LAST FLOOR (board v3, 2026-12-19)

**45 / 45 setups PASS.** Rounds: clay-v3 (run 50424048397), clay-v3d (run 50430424700); a setup's line comes from the latest round that rendered it. Sheets: clay-v3-p<k>.png (each cut first | middle | last).

Earlier rounds: round 1 = clay-v3 first pass (assets 50409858071, golden:check 50409858035), round 2 = clay-v3b (assets 50419476813, golden:check 50419476652); round 3 golden:check 50424048440. All golden:check runs green.

A setup PASSES when every cut has no hard gate (MATCH GATE v3 on first + last frames, GATE v3 marks, camera / actor in geometry, empty frame), the movegate passes for every clip it plays (the real R2c clips, farm), and the DP's visual check of the sheet finds its must-read column visible, no face covered by a body or a foreground object and nobody floating or clipping.

MATCH expects: setups unchanged since round 1 carry the engine's own measured boxes from round 1 (the v2e expectFix precedent: the DP checked those frames by eye; the camera / marks / acts are identical, checked by signature against layout3-r1.json); changed setups use the box model calibrated on round 1 (R6 = 4 studs wide with the arms, rendered height per actor: hero 1.12, dad 1.19, mom 1.05, crest 1.0, goldkid .92, new13 .9 of 5.25 studs; crouch renders standing).

Engine limits met on the way (logged per setup below as CHANGED): the acts idle renders `crouch` / base poses standing; a planned climber is on the bark from its shot's first frame (no stand -> climb or run -> climb inside one cut); no gesture plays on the bark; the instanced crowd cannot walk / climb / laugh (one acting extra per shot = the NEW13 actor); the giant has only the locked hug / wave poses; a Roblox head has no face on its side.

| # | result | round (cuts) | notes / changed intent |
|---|---|---|---|
| 1 | PASS | clay-v3 (S01a S01b) | the hook: the whole stalk through the cloud tiers, town at its foot; 1b the bark rising into Mist |
| 2 | PASS | clay-v3 (S02) | he renders standing on the leaf (crouch is not applied by the acts idle); the drop to the square reads |
| 3 | PASS | clay-v3 (S03a S03b) | the stalk rising through the stacked cloud decks |
| 4 | PASS | clay-v3 (S04a S04b S04c S04d S04e) |  |
| 5 | PASS | clay-v3 (S05a S05b) | CHANGED: the Mist kid stays a dressed extra (crowd idles + sad board face, the push-in): the only extra that can walk / gesture is the NEW13 actor, who is the birthday kid, so she cannot double as a Mist kid. |
| 6 | PASS | clay-v3 (S06a S06b) | CHANGED: the Rain kid stays a dressed extra (crowd idles, sad face): no puddle step / foot shake (the acting extra = the birthday kid, see 5). |
| 7 | PASS | clay-v3 (S07) | CHANGED: the White kid stays a dressed extra (crowd idles, smile, the push-in): no walk toward camera (the acting extra = the birthday kid, see 5). |
| 8 | PASS | clay-v3 (S08a S08b) |  |
| 9 | PASS | clay-v3 (S09a S09b) | CHANGED: the boot pulled from the mud = a look down at his boots + a sad face on MUD (no boot-pull clip). |
| 10 | PASS | clay-v3 (S10a S10b) | CHANGED: DOWN = a front close-up just under his eye line (his scared face over the leaf edge); the v2 top-down beat showed only his hat. |
| 11 | PASS | clay-v3 (S11a S11b) | hero on the leaf, mom on the ladder, the kids pointing at its foot |
| 12 | PASS | clay-v3 (S12a S12b) | CHANGED: the ear to the ground = a crouch + a long look down (no ear-press clip). |
| 13 | PASS | clay-v3 (S13a S13b) | CHANGED: the lens re-aimed on him (round 1: his face sat on the right edge, in the Shorts UI zone). |
| 14 | PASS | clay-v3 (S14) | the climber is small, high on the bark; the hero front-left looking down |
| 15 | PASS | clay-v3 (S15a S15b) | the background extra's face clears his head (camera moved in round 3) |
| 16 | PASS | clay-v3 (S16) |  |
| 17 | PASS | clay-v3 (S17a S17b) | GIANT = the cloud overhead (the giant stays hidden in it) |
| 18 | PASS | clay-v3 (S18a S18b) | CHANGED: the hand does not slide round the stalk: the giant on the Last Floor page has the locked hug / wave poses only (no reach clip); the barn-sized hand reads in the hug + the BARN punch. |
| 19 | PASS | clay-v3 (S19a S19b S19c) | CHANGED: the pointing kids are dressed extras (point pose + crowd idles; no laugh clip on the instanced crowd). |
| 20 | PASS | clay-v3 (S20a S20b) | CHANGED: the hat adjust = a chin-up nod on CREST (no hat clip). |
| 21 | PASS | clay-v3 (S21a S21b) | CHANGED: Crest does not climb over the rim (rbx_climb plays on the bark only): he strides up to the rim and throws his arms up (rbx_cheer) on HUNDRED. |
| 22 | PASS | clay-v3 (S22a S22b) |  |
| 23 | PASS | clay-v3 (S23a S23b) | CHANGED: rbx_point points ahead, not up: he points on FLOOR and lifts his chin to the sky on SKY. |
| 24 | PASS | clay-v3 (S24a S24b) | CHANGED: the teasing kids are dressed extras (point pose + idles): no laugh clip on the instanced crowd. |
| 25 | PASS | clay-v3 (S25a S25b) | CHANGED: the turnip held up = a reach (arm out) on TURNIPS (no openHand clip in the acts kit). |
| 26 | PASS | clay-v3 (S26a S26b) | many small climbers on the bark (3 cast on rbx_climb + dressed extras) |
| 27 | PASS | clay-v3 (S27a S27b) | CHANGED: no hand on the bark: the empty-square frame is shot from the bark side (the bark is behind the lens); he looks up at the stalk, then startles (a small jump, face wide) on GROANING: the step back cannot finish inside the 2.4 s shot with the real walk clip. |
| 28 | PASS | clay-v3 (S28a S28b S28c) | CHANGED: the banner grab = a reach (no banner prop on the palace). |
| 29 | PASS | clay-v3 (S29) | CHANGED: no run -> climb in one cut: a planned climber is on the bark from its first frame (engine/acts.js samples the climb clip for the whole shot), so the gold kid is already on the bark and scrambles up on EVERYBODY; closer than v2c 29 (from 100 studs she was a speck); she faces the bark (round 1 had her yaw 180 off the climb stance). |
| 30 | PASS | clay-v3 (S30a S30b) | CHANGED: setting the beanie = a breath (spring6 nod); on CLIMBED he reaches up to the bark under the low angle, and the climb itself plays in 31: a planned climber is on the bark from the first frame of its shot (acts.js), so stand -> climb cannot play inside one cut. The setup is turned 15 deg round the stalk to a vertical bark face. |
| 31 | PASS | clay-v3 (S31a S31b) |  |
| 32 | PASS | clay-v3 (S32) | CHANGED: no glance down: a gesture cannot play on the bark (the climb clip owns the body); his face goes scared on OKAY, then he climbs on. |
| 33 | PASS | clay-v3 (S33) | the hero is a partial head at the lower left, the giant looming (as clay 33) |
| 34 | PASS | clay-v3 (S34a S34b) | CHANGED: the giant does not tremble (no giant motion on the page beyond the locked hug); SHAKING = the punch + the hero's scared face. |
| 35 | PASS | clay-v3 (S35) | CHANGED: no giant blink (the giant face has no blink rig): the push-in on his tired face. |
| 36 | PASS | clay-v3 (S36a S36b) | CHANGED: the hands do not tighten (locked hug pose): the HEAVIER punch on the hands. |
| 37 | PASS | clay-v3 (S37a S37b) | 37a side-on at the bark: his closed eyes barely read (a Roblox head has no face on its side); 37b the yell under the giant reads |
| 38 | PASS | clay-v3 (S38a S38b) | CHANGED: the kids starting toward the bark are dressed extras (they cannot walk); the rally reads in her smile + nod. |
| 39 | PASS | clay-v3 (S39) | many small climbers on the bark going down |
| 40 | PASS | clay-v3 (S40) | CHANGED: no arms-crossed start: the acts idle owns the arms; he looks down, alone. |
| 41 | PASS | clay-v3 (S41a S41b S41c) | CHANGED: the two-shot camera 2.5 studs further back on a 39 deg lens (same framing): round 1 pushed the lens into the set on TOOK. |
| 42 | PASS | clay-v3 (S42) |  |
| 43 | PASS | clay-v3 (S43a S43b) | 43a: the back of his head in the foreground, looking up at the giant (as clay 43) |
| 44 | PASS | clay-v3d (S44a S44b) | the birthday kid at the bark beside the hero, nobody covered |
| 45 | PASS | clay-v3 (S45) | CHANGED: no hook tile: a board camera low in front of him at the roots, tilting up the stalk into the Mist cloud (the engine rise is 6 % of the lens distance). |
