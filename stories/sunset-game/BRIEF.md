# EPISODE BRIEF: sunset-game ("The Sunset Game"). Reel from stories/sunset-game/PICTURE_LOCK.md (68 rows -> 45 shots); staging from the previs (stage.json, MATCHED rows)

SPEC FLAGS (all opt-in, set on this episode): `format: 6`, `acting: 6`, `rig: 'r6'`, `twos: false`, `post: 'cine'`, `camera: 'cine'`, `grade: 'clear'`, `moodLight: 'neutral'`, `ruleProfile: 'reel'`.

## META
- slug: sunset-game
- title: In This World, If The Giant Says Your Name, You FREEZE 🥶 #shorts #roblox
- pinned comment: Who would you pick? 👇 Did you find the loophole before me?
- comment question: Who would you pick for your freeze tag team?
- clear: close insert ecu
- length target: voice 110.78 s (owner recording 109.78 s + 1.0 s pre-twist silence) -> end 111.63 s (last word + 0.85)

## PREMISE
- feeling: the loneliest kid in the game is the reason it never ends
- rule line: "In this world, if the Giant says your *name*, you freeze." (the Brief keeps the script's own words)
- hero weakness: nobody can freeze him, so the game never ends (he is the winter)
- loved one: Milo · LEAD (the only kid who ever picks him)
- loophole: "Nobody's left." (his own name ends the game)
- clue plants: 22.4 s Grandma "The Giant can't see you in here." (the comforting lie) · 76 s "Every night. For twelve years."
- twist line: "The winter… is me."
- last line: "Mine melted the whole world." (≠ first line)

## CAST
- HERO (fixed, `cast/hero.json`, HERO v2 with the propeller hat; owner decision for this episode)
- milo → LEAD · costume ROCCO (orange tee, goggles)
- grandma → ADULT_F · costume BUSLADY (elder)
- teacher → ADULT_F · costume TEACHER
- ka → LEAD
- kb → LITTLE
- kc → DUMMY · costume STUDENT_A
- kd → DUMMY · costume STUDENT_B
- ke → DUMMY · costume STUDENT_C
- kf → SECOND · costume KIRA
- kg → LITTLE · costume JUNI
- kh → SECOND · costume KID
- ki → LITTLE · costume LULU
- kk → RIVAL · costume DAX
- kl → SECOND · costume LILA
- dad → ELDER · costume DAD_FB
- mom → ADULT_F · costume MOM
- mail → ELDER · costume MAILMAN

## WORLD
- world module: stories/sunset-game/world.js
- village world: yes
- look4: blueHour
- variants: sunsetPlazaSpring = sunsetPlaza : dawn
- note: sunsetPlazaSpring is the same plaza page at look4 dawn (the village unsnowed, its own grass), no Giant, no ice
- locations: sunsetPlaza, beastClass, homeDining, sunsetPlazaSpring
- setting: a snowbound hillside town at the winter sunset; the ICE GIANT (parts/icegiant.js world + the named Giant poses of scripts/v2/giant-build.js) rises behind the mountain ridge; school (beastClass) and home (homeDining) are the village sets with winter dressing missing (FIXLIST)
- palette: blue hour (frame C look: cold Giant, warm lanterns and windows), spring dawn gold at the end
- COLOUR SCRIPT: act 1 (0-37 s) cold blue hour with warm windows · act 2 (37-83 s) the Giant, saturated ice blue + lantern amber · twist (83 s) silence, hero alone, snow · payoff (84-111 s) dawn gold: grass, petals, the brightest held frame

## PAYOFF SHOT
- shows: HERO + MILO two-shot in the spring grass, held
- hold length: ends 0.85 s after the last word
- light: dawn, the brightest of the episode

## CHECKS
- [x] hero on screen by 0:05 (frame 0)
- [x] loved one named and on screen by 0:40 (Milo in the hook, named at ~19 s)
- [x] clue shown twice (second wider)
- [x] final shot not wide (two-shot, medium)
- [x] last line ≠ first line

## BEATS
Cue times are the first word onset of the shot's first line and the last word end of its last line (cues.json, v2:align on the owner voice). The VO words are the script's own.

| # | cue start–end (s) | VO words | mood | size | move | subject | action verb | expression + word it lands on | effect | notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.00–2.80 | In this world, if the Giant says your name, you *freeze*. | awe | wide | push | hero | - | - | none | loc: sunsetPlaza; place: hero 0.83 -32.23 yaw -90; place: milo 4.2 -25.5 yaw 125; pose: milo run; place: grandma 66 -60 yaw 0; place: teacher 69 -60 yaw 0; place: ka 11.8 -26.19 yaw 116.2; pose: ka run; place: kb 8.87 -30.59 yaw 119.8; pose: kb run; place: kc 7.73 -20.97 yaw 154; pose: kc run; place: kd 81 -60 yaw 0; place: ke 84 -60 yaw 0; place: kf 87 -60 yaw 0; place: kg 90 -60 yaw 0; place: kh 93 -60 yaw 0; place: ki 96 -60 yaw 0; place: kk 99 -60 yaw 0; place: kl 102 -60 yaw 0; place: dad 105 -60 yaw 0; place: mom 108 -60 yaw 0; place: mail 111 -60 yaw 0; face: hero neutral; face: milo panic; face: ka shock; face: kb shock; face: kc shock; push: .92; giant: HOOK_POWER; gcam: frameC; ice: ka kb kc; HOOK frame 0 = HOOK_POWER (frame C  locked look) |
| 2 | 3.13–5.76 | Until *spring*. Tonight, it calls my best friend. | tension | wide | static-drift | milo | - | - | none | place: hero 60 -60 yaw 0; place: milo 19.5 -36.5 yaw -60; pose: milo look_react; place: ka 11 -30 yaw 120; place: kb 75 -60 yaw 0; pose: kb idle; place: kc 78 -60 yaw 0; pose: kc idle; place: kd 8 -26 yaw 130; pose: kd run; face: milo shock; face: ka panic; face: kd panic; giant: HOOK_POWER; gcam: shoulder milo; unice: ka kb kc; Milo stops and looks back  the Giant behind the roofs |
| 3 | 6.23–7.07 | My name is *Nobody*. | emotion | close | push | hero | - | - | none | place: hero 2 -31 yaw 120; place: milo 63 -60 yaw 0; pose: milo idle; place: ka 72 -60 yaw 0; pose: ka idle; place: kd 81 -60 yaw 0; pose: kd idle; tpl: mcu hero; deadpan to camera  breath fog |
| 4 | 7.44–8.97 | I'm the only kid the Giant can't freeze. | tension | medium | static-drift | hero | - | - | none | place: hero 0.83 -32.23 yaw 120; giant: HOOK_POWER; gcam: shoulder hero; frost: NOBODY hero crumble @ can't; letters fly past the hero and fall apart |
| 5 | 9.37–10.34 | I've also never been *picked*. | comedy | wide | static-drift | kc | ka:cheer; kf:point; kk:point | - | none | place: hero 11 -36.5 yaw 120; place: ka 1.5 -31 yaw 120; place: kc 3.3 -32 yaw 120; place: kd 5.1 -33 yaw 120; place: ke 6.9 -34 yaw 120; place: kf 3 -26 yaw -60; place: kk 5 -27.5 yaw -60; face: ka grin; face: kc smile; face: kd smile; face: ke smile; face: kf smirk; face: kk smirk; tpl: establish kc; team pick line-up  hero last |
| 6 | 10.70–13.47 | Every winter sunset, our town plays freeze tag with the Giant. | fun | wide | drone | kc | dad:arms_cross | - | none | place: hero 60 -60 yaw 0; place: milo 6 -33 yaw 140; pose: milo run; place: ka 11 -24 yaw 100; pose: ka run; place: kb 5 -23 yaw 150; pose: kb run; place: kc 8 -27 yaw 120; pose: kc run; place: kd 12 -31 yaw 130; pose: kd run; place: ke 3 -29 yaw 110; pose: ke run; place: kf 87 -60 yaw 0; place: kk 99 -60 yaw 0; place: dad -4 -22 yaw 120; place: mom -6 -24 yaw 120; place: mail 16 -20 yaw 150; face: milo grin; face: kb laugh; face: kc grin; face: kd panic; face: ke grin; face: dad neutral; face: mom smile; face: mail smile; tpl: establish kc; giant: HOOK_POWER; gcam: frameC; whole town at sunset |
| 7 | 13.84–17.65 | Frozen at the whistle? You *sleep in* till spring. The game only ends when nobody's *left*. | tension | medium | static-drift | kb | mom:reach_for | - | none | place: milo 63 -60 yaw 0; pose: milo idle; place: ka 72 -60 yaw 0; pose: ka idle; place: kb 8.87 -30.59 yaw 120; pose: kb idle; place: kc 78 -60 yaw 0; pose: kc idle; place: kd 81 -60 yaw 0; pose: kd idle; place: ke 84 -60 yaw 0; pose: ke idle; place: dad 105 -60 yaw 0; place: mom 10.8 -30 yaw -110; place: mail 111 -60 yaw 0; face: kb sleepy; face: mom warm; tpl: wide kb; ice: kb; kid in a block - banner pictogram missing (FIXLIST) |
| 8 | 18.02–19.38 | At school, the teacher calls roll. | comedy | medium | static-drift | teacher | - | - | none | loc: beastClass; place: hero 7 -3.8 yaw 180; place: teacher -2 -8.2 yaw -45; place: kb 75 -60 yaw 0; place: ke -5 -3.8 yaw 180; place: kf 1 -3.8 yaw 180; place: mom 108 -60 yaw 0; face: teacher neutral; face: ke neutral; face: kf neutral; tpl: ms teacher; unice: kb; roll call |
| 9 | 19.74–22.30 | "Nobody?" "Nobody's *here*." Even the teacher laughs. | comedy | medium | push | teacher | look_around | - | none | place: hero 1 -3.8 yaw 180; place: teacher -2 -8.2 yaw -15; place: kc -5 -3.8 yaw 180; place: kd 7 -3.8 yaw 180; place: ke 84 -60 yaw 0; place: kf 87 -60 yaw 0; face: hero determined; face: kc neutral; face: kd neutral; tpl: ots hero; teacher scans past the raised hand - the class laughs |
| 10 | 22.63–26.15 | My birthday cake says *twelve winters*. It's been winter since the day I was born. | emotion | wide | push | hero | grandma:reach_for | - | none | loc: homeDining; place: hero -5 -5.2 yaw 0; place: grandma -2.4 -5 yaw 0; place: teacher 69 -60 yaw 0; place: kc 78 -60 yaw 0; place: kd 81 -60 yaw 0; face: hero neutral; face: grandma warm; tpl: wide hero; cake + window missing props (FIXLIST) |
| 11 | 26.52–30.82 | Only one kid ever picks me. Milo. "I pick Nobody." "Nobody picks Milo." | emotion | medium | push | milo | point | - | none | loc: sunsetPlaza; place: hero 1.6 -29.8 yaw 30; place: milo 3 -27 yaw -150; place: grandma 66 -60 yaw 0; place: kd 6 -25.5 yaw -160; place: ke 0 -25 yaw -160; tpl: two milo hero; Milo picks Nobody - Nobody picks Milo |
| 12 | 31.11–33.51 | His team groans. "So we have… *nobody*?" | comedy | wide | static-drift | kd | kc:shrug; facepalm; ke:facepalm | - | none | place: hero 60 -60 yaw 0; place: milo 63 -60 yaw 0; place: kc 3 -29.74 yaw 120; place: kd 4 -28 yaw 120; place: ke 5 -26.26 yaw 120; face: kc sad_soft; face: kd disgust; face: ke nervous_laugh; tpl: wide kd; teammates groan |
| 13 | 33.52–37.14 | Milo has never seen grass. He wants to roll in it. Just *once*. | emotion | wide | static-drift | milo | comfort_kneel | - | none | place: milo 4 -28 yaw 160; place: kc 78 -60 yaw 0; place: kd 81 -60 yaw 0; place: ke 84 -60 yaw 0; face: milo thinking; tpl: wide milo; no lie-on-back pose (FIXLIST) |
| 14 | 37.47–40.74 | At sunset, Grandma pulls me inside. "The Giant can't see you in here." | emotion | medium | push | grandma | tug_pull | - | none | loc: homeDining; place: hero 8.2 0.5 yaw -90; pose: hero walk; place: milo 63 -60 yaw 0; place: grandma 6 0.5 yaw -90; face: hero shock; face: grandma determined; tpl: two grandma hero; Grandma pulls him in |
| 15 | 41.07–44.33 | Milo waves from the square. "I pick Nobody." "Nobody picks Milo." | emotion | close | push | hero | reach_for | - | none | place: hero 7 -0.5 yaw 60; pose: hero idle; place: grandma 66 -60 yaw 0; face: hero sad_soft; tpl: mcu hero; low window missing (FIXLIST) |
| 16 | 44.67–45.69 | I pull free from Grandma. | tension | medium | static-drift | hero | grandma:reach_for | - | none | place: hero 7.5 0.5 yaw 90; pose: hero run; place: grandma 4.5 0.5 yaw 90; face: hero determined; face: grandma shock; tpl: two hero grandma; slips out of her grip |
| 17 | 45.97–47.75 | For the first time, I play at *sunset*. | awe | wide | push | hero | - | - | none | loc: sunsetPlaza; place: hero 2 -29 yaw 120; place: grandma 66 -60 yaw 0; tpl: wide hero; first time at sunset |
| 18 | 48.04–50.40 | Then the ground shakes. The Giant walks out of the mountain. | awe | wide | push | hero | milo:gasp_step_back; ka:gasp_step_back; kc:flinch | - | none | place: hero 0.83 -32.23 yaw -60; pose: hero idle; place: milo 4.2 -25.5 yaw -60; place: ka 11.8 -26.19 yaw -60; place: kb 8.87 -30.59 yaw -60; place: kc 7.73 -20.97 yaw -60; face: hero neutral; face: milo shock; face: ka terrified; face: kb shock; face: kc shock; push: .94; giant: HOOK_POWER; gcam: frameC; fx: shake @ shakes; the ground shakes - the Giant rises |
| 19 | 50.70–52.68 | Glowing eyes. A beard made of *ice*. | awe | ecu | static-drift | hero | - | - | none | place: hero 0.83 -32.23 yaw -60; place: milo 63 -60 yaw 0; place: ka 72 -60 yaw 0; place: kb 75 -60 yaw 0; place: kc 78 -60 yaw 0; face: hero awe_small; giant: EYE_ECU; gcam: ecu; EYE_ECU glowing eyes |
| 20 | 53.00–55.43 | It says a name. *Crack.* That kid is ice. | tension | wide | static-drift | kg | - | - | impact | place: hero 60 -60 yaw 0; place: kd 5 -24 yaw 140; pose: kd run; place: kg 8 -27 yaw 120; pose: kg run; face: kd panic; face: kg panic; tpl: wide kg; giant: HOOK_POWER; gcam: frameC; frost: JUNI kg hit @ Crack; frostCall hit |
| 21 | 55.73–56.95 | It turns to me and roars. | tension | medium | static-drift | hero | - | - | none | place: hero 0.83 -32.23 yaw -60; place: kd 81 -60 yaw 0; pose: kd idle; place: kg 90 -60 yaw 0; pose: kg idle; face: hero determined; giant: HOOK_POWER; gcam: shoulder hero; turns and roars |
| 22 | 57.15–57.82 | "*NOBODY!*" | tension | medium | crashZoom | hero | - | - | crash | place: hero 0.83 -32.23 yaw -60; giant: HOOK_POWER; gcam: mouth; frost: NOBODY hero crumble @ NOBODY; crash-zoom on the roar - letters leave the mouth |
| 23 | 58.11–59.46 | The letters fly at me and fall apart. | tension | medium | static-drift | hero | kd:flinch | - | none | place: hero 0.83 -32.23 yaw 120; place: kd 5 -29 yaw -60; face: hero neutral; face: kd shock; giant: HOOK_POWER; gcam: shoulder hero; letters fall apart round the hero (the event of the previous row) |
| 24 | 59.76–62.70 | Everyone says it means nobody escapes. The sun touches the mountain. | tension | wide | static-drift | hero | kc:shrug; ke:shrug | - | none | place: hero 2 -31 yaw 120; place: kc 4.3 -30 yaw 100; place: kd 81 -60 yaw 0; place: ke -0.3 -30 yaw 140; place: kf 3.4 -28.5 yaw 120; face: kc nervous_laugh; face: ke thinking; face: kf thinking; tpl: wide hero; kids whisper - the sun touches the mountain (no sun in blue hour  FIXLIST) |
| 25 | 62.96–64.20 | Milo is the last kid running. | tension | wide | track | milo | - | - | none | place: hero 60 -60 yaw 0; place: milo 5 -29 yaw 120; pose: milo run; place: ka 9 -26 yaw 116; pose: ka run; place: kb 2 -33 yaw 120; pose: kb run; place: kc 8 -32 yaw 150; pose: kc run; place: kd 2.5 -25 yaw 100; pose: kd run; place: ke 84 -60 yaw 0; place: kf 87 -60 yaw 0; face: milo panic; face: ka shock; face: kc shock; tpl: wide milo; giant: HOOK_POWER; gcam: frameC; ice: ka kb kc kd; Milo the last kid running |
| 26 | 64.42–64.97 | "*MILO!*" | tension | medium | crashZoom | hero | - | - | crash | place: milo 5 -29 yaw 120; place: ka 72 -60 yaw 0; pose: ka idle; place: kb 75 -60 yaw 0; pose: kb idle; place: kc 78 -60 yaw 0; pose: kc idle; place: kd 81 -60 yaw 0; pose: kd idle; giant: HOOK_POWER; gcam: mouth; unice: ka kb kc kd; crash-zoom: MILO - the letters fly in the next shot |
| 27 | 65.21–66.53 | The letters hit his back. *Crack.* | tension | wide | static-drift | milo | reach_for | - | freeze | place: hero 1 -32 yaw -60; place: milo 5 -29 yaw 120; pose: milo idle; face: hero shock; face: milo shock; tpl: wide milo; giant: HOOK_POWER; gcam: frameC; frost: MILO milo hit @ Crack; letters hit his back (the event of the previous row) |
| 28 | 66.79–69.30 | The whistle is seconds away. And spring never comes. | emotion | medium | push | hero | reach_for; milo:reach_for | - | none | place: hero 7.6 -31 yaw -60; place: milo 5 -29 yaw 120; face: hero sad_soft; tpl: ots milo; ice: milo; whistle prop missing - hand on Milo's block (FIXLIST) |
| 29 | 69.60–70.93 | The Giant's eyes find me again. | tension | ecu | push | hero | - | - | none | place: hero 0.83 -32.23 yaw -60; place: milo 63 -60 yaw 0; face: hero awe_small; giant: EYE_ECU; gcam: ecu; unice: milo; the Giant's eyes find me again |
| 30 | 71.22–73.75 | "*NOBODY!*" It isn't a threat. It's calling *me*. | emotion | medium | push | hero | - | - | none | place: hero 0.83 -32.23 yaw -60; giant: LEAN_DOWN; gcam: shoulder hero; frost: NOBODY hero crumble @ NOBODY; LEAN_DOWN: a softer NOBODY - "it's calling me" |
| 31 | 74.09–75.72 | Every night. For twelve years. | emotion | medium | static-drift | hero | - | - | none | loc: homeDining; place: hero 7 -0.5 yaw 90; face: hero shock; tpl: ms hero; flashback triptych needs three sizes (FIXLIST) |
| 32 | 76.02–77.06 | The Giant isn't hunting us. | emotion | wide | static-drift | hero | - | - | none | loc: sunsetPlaza; place: hero 0.83 -32.23 yaw -60; place: ka 11.8 -26.19 yaw 116.2; pose: ka run; place: kb 8.87 -30.59 yaw 119.8; pose: kb run; place: kc 7.73 -20.97 yaw 154; pose: kc run; face: hero sad_soft; giant: TIRED_HUNCH; gcam: plaza; ice: ka kb kc; TIRED_HUNCH over the town |
| 33 | 77.31–78.31 | It's stuck being *It*. | emotion | wide | push | hero | - | - | none | place: hero 0.83 -32.23 yaw -60; place: ka 72 -60 yaw 0; pose: ka idle; place: kb 75 -60 yaw 0; pose: kb idle; place: kc 78 -60 yaw 0; pose: kc idle; face: hero awe_small; giant: IT_MARK; gcam: plaza; itmark @ It; unice: ka kb kc; IT_MARK: frost letters IT |
| 34 | 78.63–80.63 | The game can't end while one kid can't freeze. | awe | wide | topDown | hero | milo:reach_for | - | none | place: hero 4 -28 yaw 120; place: milo 2 -29.5 yaw 120; place: ka 9 -26 yaw 116; pose: ka run; place: kb 0 -33 yaw 120; pose: kb run; place: kc 8 -32 yaw 150; pose: kc run; place: kd -1 -24 yaw 100; pose: kd run; place: ke 12 -30 yaw 120; pose: ke run; place: kf 4 -21 yaw 140; pose: kf run; place: kg -3 -29 yaw 110; pose: kg run; place: kh 5 -35 yaw 130; pose: kh run; place: ki 13 -23 yaw 120; pose: ki run; place: kk -4 -35 yaw 100; pose: kk run; face: hero neutral; face: ke shock; face: kf shock; face: kg shock; face: kh shock; face: ki shock; face: kk shock; ice: ka kb kc kd ke kf kg kh ki kk kl milo; top-down: ice blocks  one standing figure |
| 35 | 80.96–83.10 | The winter… is *me*. | emotion | close | push | hero | - | - | none | place: hero 2 -31 yaw 120; place: milo 63 -60 yaw 0; place: ka 72 -60 yaw 0; pose: ka idle; place: kb 75 -60 yaw 0; pose: kb idle; place: kc 78 -60 yaw 0; pose: kc idle; place: kd 81 -60 yaw 0; pose: kd idle; place: ke 84 -60 yaw 0; pose: ke idle; place: kf 87 -60 yaw 0; pose: kf idle; place: kg 90 -60 yaw 0; pose: kg idle; place: kh 93 -60 yaw 0; pose: kh idle; place: ki 96 -60 yaw 0; pose: ki idle; place: kk 99 -60 yaw 0; pose: kk idle; face: hero sad_soft; tpl: mcu hero; unice: ka kb kc kd ke kf kg kh ki kk kl milo; fx: snow @ winter; silence 1.0 s - "is me" — the face drops |
| 36 | 83.50–86.70 | Not my fault. Just my name. The game ends when nobody's left. | emotion | close | static-drift | hero | knees_collapse | - | none | place: hero 2 -31 yaw 120; tpl: mcu hero; maypole banner rhyme missing (FIXLIST) |
| 37 | 87.00–89.08 | Every kid is frozen. Only I'm standing. | awe | wide | static-drift | hero | milo:reach_for | - | none | place: hero 4 -28 yaw 120; place: milo 2 -29.5 yaw 120; place: ka 9 -26 yaw 116; pose: ka run; place: kb 0 -33 yaw 120; pose: kb run; place: kc 8 -32 yaw 150; pose: kc run; place: kd -1 -24 yaw 100; pose: kd run; place: ke 12 -30 yaw 120; pose: ke run; face: hero determined; tpl: wide hero; giant: HOOK_POWER; gcam: frameC; ice: ka kb kc kd ke milo; everyone frozen  only the hero standing |
| 38 | 89.39–90.98 | So I stay. "*Nobody's* left." | tension | medium | push | hero | arms_cross; milo:reach_for | - | none | place: hero 0.83 -32.23 yaw -60; place: milo 5 -29 yaw 120; place: ka 72 -60 yaw 0; pose: ka idle; place: kb 75 -60 yaw 0; pose: kb idle; place: kc 78 -60 yaw 0; pose: kc idle; place: kd 81 -60 yaw 0; pose: kd idle; place: ke 84 -60 yaw 0; pose: ke idle; giant: HOOK_POWER; gcam: shoulder hero; unice: ka kb kc kd ke; I stay - "Nobody's left" |
| 39 | 91.29–93.83 | The whistle blows. Every ice block *bursts* into petals. | awe | wide | crane | hero | milo:reach_for | - | none | place: hero 4 -28 yaw 120; place: milo 2 -29.5 yaw 120; place: ka 9 -26 yaw 116; pose: ka run; place: kb 0 -33 yaw 120; pose: kb run; place: kc 8 -32 yaw 150; pose: kc run; place: kd -1 -24 yaw 100; pose: kd run; place: ke 12 -30 yaw 120; pose: ke run; face: hero awe_small; tpl: establish hero; ice: ka kb kc kd ke; thaw @ bursts; fx: ring @ blows; fx: shockwave @ bursts; fx: petals @ bursts; THAW WAVE: melt + petals + shockwave (B5 not built  FIXLIST) |
| 40 | 94.09–97.21 | The Giant kneels. It smiles. Then it blows home as snow. | payoff | wide | static-drift | hero | ka:cheer | - | none | place: hero 0.83 -32.23 yaw -60; place: milo 4.2 -25.5 yaw -60; place: ka 11.8 -26.19 yaw -60; pose: ka idle; place: kb 8.87 -30.59 yaw -60; pose: kb idle; place: kc 7.73 -20.97 yaw -60; pose: kc idle; place: kd 81 -60 yaw 0; pose: kd idle; place: ke 84 -60 yaw 0; pose: ke idle; face: hero smile; face: milo awe_small; face: ka awe_small; face: kb awe_small; face: kc smile; giant: KNEEL_SMILE; gcam: frameC; unice: ka kb kc kd ke milo; fx: snow @ snow; KNEEL_SMILE - the Giant blows home as snow (particles) |
| 41 | 97.56–100.90 | Milo falls face-first into the grass. He just lies there, laughing. | comedy | wide | static-drift | milo | trip_fall | - | none | loc: sunsetPlazaSpring; place: hero 1 -31 yaw 60; place: milo 4 -28 yaw 120; place: ka 72 -60 yaw 0; place: kb 75 -60 yaw 0; place: kc 78 -60 yaw 0; face: hero grin; face: milo laugh; tpl: wide milo; Milo falls face-first into the grass - rolls laughing (no lie-on-back pose  FIXLIST) |
| 42 | 100.90–103.24 | "I pick Nobody." "Nobody picks you *back*." | payoff | medium | push | hero | comfort_kneel; milo:trip_fall | - | none | place: hero 10.6 -29.6 yaw 120; place: milo 8.87 -30.59 yaw 120; tpl: two hero milo; "I pick Nobody." / "Nobody picks you back." |
| 43 | 103.46–105.96 | Grandma watches from the door. She doesn't look surprised. | emotion | wide | push | grandma | arms_cross | - | none | loc: homeDining; place: hero 60 -60 yaw 0; place: milo 63 -60 yaw 0; place: grandma 9 0.5 yaw -90; face: grandma warm; tpl: wide grandma; fx: petals @ door; Grandma in the doorway  petals - she is not surprised |
| 44 | 106.29–108.92 | In this world, if the Giant says your name, you freeze. | awe | wide | push | hero | - | - | none | loc: sunsetPlazaSpring; place: hero 0.83 -32.23 yaw -90; place: milo 4.2 -25.5 yaw 125; pose: milo run; place: grandma 66 -60 yaw 0; place: ka 11.8 -26.19 yaw 116.2; pose: ka run; place: kb 8.87 -30.59 yaw 119.8; pose: kb run; place: kc 7.73 -20.97 yaw 154; pose: kc run; face: ka laugh; face: kb grin; face: kc laugh; push: .94; gcam: frameC; fx: petals @ freeze; visual rhyme of frame 0 in spring: same angle  no Giant |
| 45 | 109.27–110.78 | Mine melted the *whole world*. | payoff | medium | heroLow | hero | - | - | none | place: hero 9.87 -28.85 yaw 120; place: milo 8.87 -30.59 yaw 120; pose: milo idle; place: ka 72 -60 yaw 0; pose: ka idle; place: kb 75 -60 yaw 0; pose: kb idle; place: kc 78 -60 yaw 0; pose: kc idle; tpl: two hero milo; FINAL: HERO + MILO two-shot in the grass  brightest  held |
