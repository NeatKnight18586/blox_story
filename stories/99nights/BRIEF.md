# EPISODE BRIEF: 99nights (mechanical conversion of stories/99nights/PICTURE_LOCK.md by stories/99nights/lock2brief.py; the lock is the creative truth)

## META
- slug: 99nights
- title: (from the owner; not in the PICTURE_LOCK)
- pinned comment: (from the owner; not in the PICTURE_LOCK)
- comment question: (from the owner; not in the PICTURE_LOCK)
- length target: 92.2 (VO 91.65 s + 0.5 s, no meme gaps)
- spec flags: format: 8, lengthVariant: long

## PREMISE
- rule line: "Keep your campfire lit, and the Deer can't reach you."
- loved one: Lulu · LITTLE
- clue plants: row 1 (C1) · row 17 (C2)
- twist line: The Deer was never eating us.
- last line: Let it go out... and it carries you home.

## CAST
- HERO (fixed, `cast/hero.json`): outfit unchanged
- lulu → LITTLE
- kevin → SECOND
- mia → SECOND · costume LILA

## WORLD
- setting: wild-edge forest, five sets on one terrain (stories/99nights/world.js)
- world module: stories/99nights/world.js
- locations: n99camp, n99tree, n99cliff, n99wave, n99cave, n99forest
- palette: v3ForestNight, natural, no red except the Deer's eyes
- COLOUR SCRIPT: (not in the PICTURE_LOCK)

## BEATS
Mechanical: one row per PICTURE_LOCK row. size/move/stop type/tpl from the lock Camera (CAMERA table by row); mood from the lock Notes by keyword; verbs/faces/effects are not lock columns (`-` / `none`); notes = stop type, tpl, loc, look, sync word time, lock camera, MUST SEE, clue and lock notes verbatim.

| # | cue start–end (s) | VO words | mood | size | move | subject | action verb | expression + word it lands on | effect | notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.00–3.75 | In this town, every kid spends 99 nights in the forest. | fun | medium | static-drift | hero | - | - | none | tpl: ms · loc: n99camp · look: night · sync: forest @ 3.00 · lock camera: F1 `frame` glide, hookLight off (night) · MUST SEE: FRAME 0 mid-action: low glide past uneasy firelit kids around a campfire, night; tents behind · clue: C1: faint orange glow far behind the treeline · lock notes: no setup shot |
| 2 | 3.75–6.38 | Keep your campfire lit, and the Deer can't reach you. | fun | wide | static-drift | hero | - | - | none | reveal · tpl: wide · loc: n99camp · look: night · sync: reach @ 5.56 · lock camera: F1 `reveal` past a tent edge · MUST SEE: The Deer's silhouette steps to the edge of the firelight, RED eyes; it stops exactly where the light ends · clue: C1 still in frame · lock notes: the rule made visible: light = wall |
| 3 | 6.38–8.81 | Let it go out... and you're gone by morning. | fun | wide | static-drift | hero | - | - | none | establish · cut · tpl: establish · loc: n99camp · look: dawn · sync: gone @ 7.56 · lock camera: hard cut (time) → `establish` slow push · MUST SEE: Dawn: an empty tent, flap blowing; sleeping bag; a half-toasted marshmallow on a stick, still smoking · lock notes: strange concrete object |
| 4 | 8.81–10.88 | Every year, some kids vanish. | fun | medium | tiltUp | hero | - | - | none | tpl: ms · loc: n99tree · look: night · sync: vanish @ 10.04 · lock camera: glide up the trunk · MUST SEE: A tree trunk covered in hand-drawn MISSING flyers (kid doodle portraits) · lock notes: readable sign = rewind bait |
| 5 | 10.88–13.00 | Everyone says the Deer eats them. | fun | medium | static-drift | hero | - | - | none | tpl: ms · loc: n99camp · look: night · sync: eats @ 12.00 · lock camera: F2 glide · MUST SEE: Kids whispering around the fire, one mimes big chomping hands; Lulu clings to the hero |
| 6 | 13.00–14.95 | Kevin swears he heard chewing. | fun | close | static-drift | kevin | - | - | none | tpl: mcu · loc: n99camp · look: night · sync: chewing @ 14.16 · lock camera: `frame` mcu · MUST SEE: KEVIN deadpan, eyes wide, nodding slowly · clue: fair clue 2 |
| 7 | 14.95–16.31 | I'm not scared of the Deer. | fun | medium | static-drift | hero | - | - | none | tpl: ms · loc: n99camp · look: night · sync: scared @ 15.16 · lock camera: `frame` · MUST SEE: HERO calm, arms crossed, by his fire · lock notes: hero on screen by ~9 s |
| 8 | 16.31–18.90 | I'm only scared of cheeseburgers. Long story. | fun | close | push | hero | - | - | none | tpl: cu · loc: n99camp · look: night · sync: cheeseburgers @ 16.92 · lock camera: push-in cu · MUST SEE: Hero looks INTO THE LENS, deadpan (the one 4th-wall beat) · lock notes: Fear Bell callback |
| 9 | 18.90–21.46 | My little sister, Lulu, is scared of everything else. | tension | medium | static-drift | lulu | - | - | none | tpl: ms · loc: n99camp · look: night · sync: scared @ 19.96 · lock camera: `frame` · MUST SEE: Lulu hiding under a sleeping bag, one eye peeking; an owl hoots, she dives deeper · lock notes: stakes set |
| 10 | 21.46–24.30 | Night ten. Mia's fire died in the wind. | fun | medium | track | mia | - | - | none | follow · cut · tpl: ms · loc: n99camp · look: night · sync: died @ 23.12 · lock camera: hard cut (board) → `follow` the smoke · MUST SEE: Tally NIGHT 10 → gust; Mia's small fire shrinks to smoke (fireOut) |
| 11 | 24.30–26.06 | Red eyes came out of the trees. | fun | wide | push | mia | - | - | none | tpl: wide · loc: n99camp · look: night · sync: eyes @ 24.44 · lock camera: slow push into the dark · MUST SEE: Two red eyes open in the black treeline beyond Mia's tent · lock notes: never show contact |
| 12 | 26.06–28.24 | By sunrise, her tent was empty. | fun | wide | static-drift | mia | - | - | none | establish · tpl: establish · loc: n99camp · look: dawn · sync: empty @ 27.36 · lock camera: `establish` dawn · MUST SEE: Dawn: Mia's tent empty; a neat line of LARGE hoofprints leading away (no mess, no damage) · clue: fair: gentle prints |
| 13 | 28.24–31.05 | Night thirty. Kevin fell asleep on log duty. | fun | medium | static-drift | kevin | - | - | none | cut · tpl: ms · loc: n99camp · look: night · sync: asleep @ 29.60 · lock camera: hard cut → glide · MUST SEE: NIGHT 30 → Kevin asleep sitting on the log pile, axe on his lap, fire low |
| 14 | 31.05–33.49 | His last words were, "five more minutes." | comedy | medium | static-drift | kevin | - | - | none | tpl: ms · loc: n99camp · look: night · sync: minutes @ 32.64 · lock camera: `frame` → match-cut empty · MUST SEE: Kevin mumbling in his sleep, hand flopping; then cut to his empty spot, axe left behind · lock notes: comic misdirection |
| 15 | 33.49–36.07 | Night fifty. Three more empty tents. | tension | wide | static-drift | hero | - | - | none | tpl: wide · loc: n99camp · look: night · sync: three @ 34.49 · lock camera: lateral glide past the 3 · MUST SEE: NIGHT 50 → three empty tents in a row, flaps moving · lock notes: escalation |
| 16 | 36.07–38.91 | But every night, I saw something nobody else noticed. | fun | medium | static-drift | hero | - | - | none | tpl: ms · loc: n99camp · look: night · sync: noticed @ 38.08 · lock camera: `frame` · MUST SEE: Hero alone, awake, looking out while everyone sleeps · lock notes: the turn of attention |
| 17 | 38.91–41.64 | Far away in the forest... there was another fire. | fun | wide | static-drift | hero | - | - | none | establish · tpl: establish · loc: n99cliff · look: night · sync: fire @ 40.88 · lock camera: `establish` high, horizon in frame · MUST SEE: From the cliff lookout: the forest at night, a single big orange glow deep inside it · clue: C2 (wide) · lock notes: slow, the breath before the turn |
| 18 | 41.64–43.24 | Night ninety-eight, it rained. | fun | medium | push | hero | - | - | none | cut · tpl: ms · loc: n99camp · look: storm · sync: rained @ 42.56 · lock camera: hard cut → rain push · MUST SEE: NIGHT 98 → rain begins, hiss |
| 19 | 43.24–45.16 | Every fire in the forest hissed out. | awe | wide | static-drift | hero | - | - | none | establish · tpl: establish · loc: n99wave · look: night · sync: out @ 44.68 · lock camera: `establish` high, darkness wave · MUST SEE: Wide: campfires across the forest going out one after another, a wave of darkness · lock notes: SET PIECE 1 |
| 20 | 45.16–46.07 | Ours too. | fun | close | static-drift | lulu | - | - | none | tpl: cu · loc: n99camp · look: night · sync: Ours @ 45.16 · lock camera: cu · MUST SEE: Their own fire dies; Lulu's terrified face in the last glow |
| 21 | 46.07–48.25 | And two red eyes stepped into our camp. | awe | wide | static-drift | hero | - | - | none | reveal · dutch · tpl: wide · loc: n99camp · look: storm · sync: stepped @ 46.96 · lock camera: `lowDutch` · MUST SEE: The Deer steps fully into camp (first full reveal), RED eyes, rain on its bark · lock notes: spectacle |
| 22 | 48.25–50.16 | It picked Lulu up like she weighed nothing. | fun | medium | static-drift | lulu | - | - | none | tpl: two · loc: n99camp · look: storm · sync: picked @ 48.28 · lock camera: `frame` two-shot · MUST SEE: It lifts Lulu GENTLY, cradled in both arms (carry), she's stunned not hurt · clue: fair |
| 23 | 50.16–51.63 | And walked back into the dark. | fun | wide | static-drift | lulu | - | - | none | tpl: wide · loc: n99camp · look: storm · sync: dark @ 51.04 · lock camera: hold-drift as it leaves · MUST SEE: Its back, Lulu over its shoulder, red glow fading between trees |
| 24 | 51.63–53.11 | Everyone ran for the trees. | fun | wide | whip | hero | - | - | none | tpl: wide · loc: n99camp · look: storm · sync: ran @ 51.96 · lock camera: whip · MUST SEE: Campers scattering in every direction |
| 25 | 53.11–54.43 | I ran after the red eyes. | fun | medium | track | hero | - | - | none | follow · tpl: ms · loc: n99forest · look: storm · sync: after @ 53.40 · lock camera: `follow` behind the hero · MUST SEE: Hero running INTO the dark toward the eyes |
| 26 | 54.43–56.25 | They led me to that faraway fire. | fun | medium | track | hero | - | - | none | follow · tpl: ms · loc: n99forest · look: night · sync: fire @ 55.60 · lock camera: `follow` → reveal · MUST SEE: Through trees, the orange glow grows bigger ahead · clue: C2 payoff |
| 27 | 56.25–58.66 | A cave, with a fire as big as a house. | awe | wide | static-drift | hero | - | - | none | reveal · tpl: wide · loc: n99cave · look: night · sync: house @ 58.12 · lock camera: `reveal` past the rock edge → establish · MUST SEE: Cave mouth opens into a huge chamber; a bonfire taller than a house · lock notes: SET PIECE 2 |
| 28 | 58.66–60.92 | And around it... every missing kid. | fun | medium | static-drift | hero | - | - | none | tpl: ms · loc: n99cave · look: night · sync: kid @ 60.24 · lock camera: glide around the circle · MUST SEE: Mia + the 3 tent kids + others sitting around it, warm, cozy |
| 29 | 60.92–63.34 | Warm. Safe. Toasting marshmallows. | fun | medium | static-drift | lulu | - | - | none | tpl: ms · loc: n99cave · look: night · sync: Safe @ 61.66 · lock camera: glide · MUST SEE: Kids toasting marshmallows, smiling; Lulu set down among them |
| 30 | 63.34–65.15 | Kevin was on his third. | fun | close | static-drift | kevin | - | - | none | tpl: mcu · loc: n99cave · look: night · sync: third @ 64.40 · lock camera: `frame` mcu · MUST SEE: Kevin chewing, cheeks full, marshmallow stick in each hand · clue: pays off row 6 |
| 31 | 65.15–66.94 | The Deer was never eating us. | fun | medium | push | hero | - | - | none | tpl: ms · loc: n99cave · look: night · sync: never @ 65.76 · lock camera: slow push · MUST SEE: The Deer sitting quietly behind the kids at the fire |
| 32 | 66.94–70.20 | It carried cold kids to the one fire that never dies. | fun | medium | track | hero | - | - | none | follow · tpl: ms · loc: n99forest · look: night · sync: carried @ 67.00 · lock camera: `follow` · MUST SEE: Flash-back image: the Deer carrying a shivering kid through the cold, dark forest · clue: fair: all shots agree |
| 33 | 70.20–71.92 | But a Deer can't swing an axe. | comedy | medium | static-drift | hero | - | - | none | tpl: ms · loc: n99cave · look: night · sync: axe @ 71.36 · lock camera: `frame` · MUST SEE: The Deer fumbling an axe with its long fingers; it drops it · lock notes: gentle comedy |
| 34 | 71.92–73.99 | Its fire was down to the last log. | tension | medium | push | hero | - | - | none | tpl: ms · loc: n99cave · look: night · sync: last @ 72.96 · lock camera: push-in · MUST SEE: The giant fire shrinking; one log left on the pile · lock notes: crisis 2 |
| 35 | 73.99–76.23 | So for once, we fed the fire for it. | fun | medium | static-drift | hero | - | - | none | tpl: ms · loc: n99cave · look: night · sync: fed @ 74.88 · lock camera: glide along the line · MUST SEE: Hero leads; kids form a line passing logs · lock notes: help each other |
| 36 | 76.23–79.56 | Every kid. One Deer. Every log in the forest. | fun | wide | crane | hero | - | - | none | tpl: wide · loc: n99cave · look: night · sync: log @ 78.20 · lock camera: crane up · MUST SEE: The bonfire ROARS back, sparks rise to the cave roof |
| 37 | 79.56–81.27 | Its red eyes turned gold. | emotion | ecu | crashZoom | hero | - | - | none | crash · tpl: ecu · loc: n99cave · look: night · sync: gold @ 80.56 · lock camera: `crash` slow into the eyes · MUST SEE: ECU: the Deer's eyes fade RED → GOLD · lock notes: emotional turn as one image |
| 38 | 81.27–83.57 | On night ninety-nine, we all came home. | fun | wide | static-drift | hero | - | - | none | establish · tpl: establish · loc: n99forest · look: day · sync: home @ 82.96 · lock camera: `establish` · MUST SEE: NIGHT 99 → morning, kids walk out of the forest together |
| 39 | 83.57–85.92 | And that night, footsteps stopped at our fire. | fun | insert | static-drift | hero | - | - | none | tpl: insert · loc: n99camp · look: night · sync: footsteps @ 84.35 · lock camera: low glide to the hooves · MUST SEE: Night, camp; big hooves stop at the edge of the firelight |
| 40 | 85.92–87.10 | We'd saved it a seat. | fun | medium | static-drift | hero | - | - | none | tpl: two · loc: n99camp · look: night · sync: seat @ 86.52 · lock camera: `frame` two/three-shot · MUST SEE: An empty log seat by the fire between hero and Lulu; the Deer sits down, GOLD eyes |
| 41 | 87.10–89.64 | Keep your campfire lit, and the Deer can't reach you. | fun | medium | static-drift | hero | - | - | none | tpl: ms · loc: n99camp · look: night · sync: lit @ 87.84 · lock camera: slow drift · MUST SEE: Hero, Lulu, Deer warm by the fire; Kevin offers it a marshmallow |
| 42 | 89.64–91.39 | Let it go out... and it carries you home. | fun | close | static-drift | hero | - | - | none | tpl: two · loc: n99camp · look: night · sync: home @ 91.20 · lock camera: cu two-shot, held · MUST SEE: Final close two-shot: hero + Deer, gold eyes, fire glow · lock notes: end 0.5 s after "home." |

## AUDIO
- VO plays straight through: no meme gaps, no stingers, no ducking (owner 2026-12-02).

## PAYOFF SHOT
- shows: row 42 — final close two-shot: hero + Deer, gold eyes, fire glow
- light: fire glow

## CHECKS
- [ ] hero on screen ≤ 10 s (row 7)
- [ ] loved one named and on screen by 0:40 (row 9)
- [ ] clue shown twice (rows 1, 17)
- [ ] final shot not wide (row 42 CU)
