# BRIEF — sea-rope "The Sea Takes One Rope" (REEL copied from the owner-approved storyboard stories/sea-rope/board/layout.json: 45 setups; docs/STORYBOARD.md; 72 lock rows; no narration edits)

Process (owner 2026-12-16): BRIEF → brief2spec → v2:plan → reel → ONE fix list → one fix round → final. A ROW = a SETUP (camera position); brief2spec cuts it on the stressed words
(docs/CAMERA.md, engine/camrecipe.js: calm 1.7 s / story 1.0 s / action 0.3–0.9 s, punch-ins 0 → 15 → 32 %, push-in default, push-out on `out`, dutch on `hook` + tension, `fg:` foreground layer, light pass).
A row the presets cannot show exactly keeps the closest cut and is flagged (`flag:`).

## META
- slug: sea-rope
- title: The Sea Takes One Rope
- length target: 113.8 s (voice 113 s + 0.85 s tail)

## PREMISE
- rule line: Every night, the sea takes one rope.
- feeling: awe, then a held breath, then relief
- twist line: The sea never took a ship. It only ever took the rope.

SPEC FLAGS: `sea: reel` · `camera: layout`

## WORLD
- setting: the open sea, a spiral fleet; the deck set (stories/sea-rope/sets.json DECKSET) with the golden cameras
- palette: muted sea + dusk / night light; lanterns and the hero's red beanie carry the colour
- colour script: dusk hook, night ritual, midnight crisis, lantern bloom
- world module: stories/sea-rope/world.js

## CAST
- hero: HERO (red bear beanie)
- sister: SISTER (Minnow)
- captain: KNOTMASTER (the captain)
- crew: CREW01

## BEATS
Set cameras (CAMERA.md round, low, faces to camera; engine/seapresets.js SETCAMS): HOOK SIS HR HC RAILX FOG3 RT DECKW HANDF + NETS SOUP KC HANDS · golden DS-Ad DS-B DS-C · views F3 E1 B2 F11 F11b.
Notes tokens (new): `cuts: <words>|<n>` · `moves: push out tilt pan …` (per cut; the move column = all cuts) · `hook` · `dutch: deg` · `beat: action` · `fg: rope|rail|lantern [left]` · `rigk: k`. Old tokens unchanged (rope ropeat hold holdb drift knot soup nets tentacle blind roll nbdeck place).

| # | cue | vo | mood | size | move | subject | verb | expression | effect | notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.00–1.95 | Every night, the sea takes one *rope*. | awe | wide | - | hero | hero:look_around @ night | - | none | preset: HOOK; hook; light: dusk; rows: 1; place: hero -0.55 4.2 turn 10; rope: taut, lift@0.5=3.2; ropeat: 0.6; tentacle: f=.7 t0=0.1 wraps=1.5 dur=1.2; cuts: rope; fg: rope |
| 2 | 2.50–4.06 | Whoever's on the other end is *gone*. | awe | wide | out | - | - | - | none | preset: RT; light: dusk; rows: 2; rope: slack; ropeat: 0; drift: 9 0 2.2; fg: rail |
| 3 | 4.55–6.18 | Tonight, it's my little *sister's* rope. | emotion | close | - | sister | sister:tug_pull @ rope | - | none | preset: SIS; light: dusk; rows: 3; place: sister 1.5 13.5; rope: taut, tug@rope*1; ropeat: 1.5; holdb: sister right; fg: rail |
| 4 | 6.63–9.15 | Our whole town is *ships*, roped together in a *spiral*. | awe | wide | - | - | - | - | none | preset: F3; light: dusk; rows: 4; cuts: roped |
| 5 | 9.56–12.22 | Babies sleep in *nets*. Their first word is "*tight*." | fun | close | - | - | kid1:tug_pull @ tight; toddler:look_around @ nets | - | none | preset: NETS; light: dusk; rows: 5-6; place: toddler -1.3 1.0; place: kid1 1.5 1.1; nets: -4.2 -0.6, 0.6 4.2; fg: rope |
| 6 | 12.60–14.63 | A wedding is two families tying their ships *together*. | fun | medium | - | hero+sister | hero:tug_pull @ together; sister:tug_pull @ together | - | none | preset: HR; light: dusk; rows: 7; place: hero -0.2 3.6 turn 25; place: sister -0.9 13.3; rope: taut; ropeat: -0.6; hold: hero right; holdb: sister left; fg: rope |
| 7 | 14.97–16.71 | Dinner comes ship to ship on the washing *line*. | fun | close | - | hero | hero:look_around @ line | - | none | preset: SOUP; light: dusk; rows: 8; place: hero 0.8 -0.5; soup |
| 8 | 17.08–20.69 | School is knot *class*. Every kid ties perfect knots *blindfolded*. | fun | close | - | - | kid1:tug_pull @ class; kid2:tug_pull @ blindfolded; kid3:tug_pull @ perfect; toddler:tug_pull @ knots | - | none | preset: KC; light: dusk; rows: 9-10; place: toddler -3.3 0; place: kid1 -1.1 0; place: kid2 1.1 0; place: kid3 3.3 0; blind: toddler kid1 kid2 kid3; fg: rope |
| 9 | 21.04–24.06 | I tie the *worst* knot on the whole sea. Mine always *slips*. | comedy | ecu | - | hero | hero:tug_pull @ worst | - | none | preset: HANDS; light: dusk; rows: 11-12; knot: lumpy reef hero both @0-slips; knot: slip overhand hero both @slips-99 |
| 10 | 24.36–26.56 | My little sister ties the *best* one. We call her *Minnow*. | comedy | close | - | sister | sister:tug_pull @ best | - | none | preset: HANDF; light: dusk; rows: 13-14; knot: perfect reef sister both scale=.3 |
| 11 | 26.93–28.66 | Every night, she tugs our rope *twice*. | emotion | close | - | sister | sister:tug_pull @ twice | - | none | preset: SIS; light: night; rows: 15; place: sister 1.5 13.5; rope: taut, tug@twice*2; ropeat: 1.5; holdb: sister right; fg: rail |
| 12 | 28.93–31.26 | "Still *here*?" I tug back *twice*. "Still *tied*." | emotion | medium | - | hero+sister | sister:wave @ here; hero:tug_pull @ twice | - | none | preset: HR; light: night; rows: 16-18; place: hero -0.2 3.6 turn 25; place: sister -0.9 13.3; rope: taut, tug@twice*2; ropeat: -0.6; hold: hero right; fg: rope |
| 13 | 31.60–32.63 | Minnow has one *wish*. | emotion | close | - | sister | sister:look_around @ wish | - | none | preset: SIS; light: night; rows: 19; place: sister 1.5 13.5; fg: rail |
| 14 | 32.93–34.20 | To see what's past the *fog*. | emotion | medium | out | hero+sister | sister:look_around @ fog; hero:look_around @ fog | - | none | preset: FOG3; light: dusk; rows: 20; place: sister 2.8 3.3 turn 135; place: hero 0.4 3.6 turn 135; fg: lantern |
| 15 | 34.53–38.54 | Every dusk, the Knotmaster checks every *knot*. "Tight knots, *safe* ships," he says. | tension | medium | - | captain | captain:point @ knot; captain:arms_cross @ safe | - | none | preset: DS-Ad; light: dusk; rows: 21-22; fg: rope |
| 16 | 38.84–40.08 | Nobody looks over the *side* at night. | tension | medium | - | - | crew:head_nod @ side; hero:shrug @ nobody; captain:arms_cross @ side | - | none | preset: DECKW; light: dusk; rows: 23; place: hero -0.7 1.8 turn 5; place: crew 0.8 2.2 turn -5; place: captain -1.6 3.2 turn 10; fg: rope |
| 17 | 40.41–41.96 | Some mornings, one rope hangs *loose*. | emotion | wide | out | - | - | - | none | preset: RT; light: dusk; rows: 24; rope: slack; ropeat: 0; drift: 1.5 0 1.5; fg: rail |
| 18 | 41.96–44.22 | A ship is *gone*. We say it *sailed* on. | emotion | medium | out | hero+crew | crew:wave @ sailed; hero:wave @ sailed | - | none | preset: FOG3; light: dusk; rows: 25-26; place: crew 2.8 3.3 turn 135; place: hero 0.4 3.6 turn 135; fg: lantern |
| 19 | 44.61–47.78 | On clear nights, a new star *blinks* on the horizon. Nobody *counts* them. | emotion | medium | - | hero+captain | hero:point @ blinks; captain:look_around @ counts | - | none | preset: RAILX; light: night; rows: 27-28; place: hero -0.9 3.3 turn 180; place: captain 0.9 3.3 turn 180; fg: rope |
| 20 | 48.12–49.97 | I *do*. One star for every *ship*. | emotion | close | - | hero | hero:point @ do | - | none | preset: HC; light: night; rows: 29-30; place: hero -2.3 3.0; fg: lantern |
| 21 | 50.32–53.48 | This morning, Minnow's knot was picked half *open*. The Knotmaster tied it *tighter*. | tension | close | - | captain | captain:tug_pull @ tighter | - | none | preset: HANDF; light: dusk; rows: 31-32; knot: open overhand captain both @0-tighter; knot: perfect reef captain both @tighter-99 |
| 22 | 53.78–56.85 | So tonight, I do the one thing *nobody* does. I look over the *side*. | tension | close | - | hero | hero:look_around @ side | - | none | preset: HC; light: night; rows: 33-34; place: hero -2.3 3.0; fg: lantern |
| 23 | 56.85–58.08 | An *eye* looks back. | awe | wide | - | - | - | - | none | preset: E1; light: dusk; rows: 35; flag: no kraken-eye close-up preset: E1 is the arm / eye wide |
| 24 | 58.39–59.62 | It's bigger than our whole *town*. | awe | wide | - | - | - | - | none | preset: B2; light: dusk; rows: 36 |
| 25 | 59.95–63.39 | A tentacle curls around Minnow's *rope*. It isn't *pulling*. It's *untying*. | awe | medium | - | hero+sister | hero:look_around @ rope; sister:tug_pull @ pulling | - | none | preset: HR; light: dusk; rows: 37-39; place: hero -0.2 3.6 turn 25; place: sister -0.9 13.3; rope: taut, tug@pulling*1; ropeat: -0.6; holdb: sister left; tentacle: f=.55 t0=0.2 wraps=3 dur=1.8; fg: rope |
| 26 | 63.77–67.53 | Under us, the water is *turning*. At midnight, the middle of our spiral starts to *sink*. | awe | wide | - | - | - | - | none | preset: F11; light: dusk; rows: 40-41 |
| 27 | 67.84–71.47 | A whirlpool *opens* under the oldest ships. We circle down, *rope* by *rope*. | awe | wide | - | - | - | - | none | preset: F11b; light: dusk; rows: 42-43; beat: action; flag: ropes snapping taut not shown (whirlpool view) |
| 28 | 71.75–73.11 | "*Tighter*!" the Knotmaster shouts. | tension | close | - | captain | captain:point @ tighter | - | none | preset: DS-Ad; light: night; rows: 44; beat: action; fg: rope |
| 29 | 73.37–75.49 | The tentacle *tugs* at Minnow's knot. It won't *open*. | tension | close | - | - | - | - | none | preset: RT; light: dusk; rows: 45-46; beat: action; rope: taut, tug@tugs*3; ropeat: 0; tentacle: f=.55 t0=0 wraps=1.2 dur=1.0; fg: rail |
| 30 | 75.77–77.19 | She ties the *best* knot on the sea. | tension | close | - | sister | sister:tug_pull @ best | - | none | preset: HANDF; light: night; rows: 47; knot: perfect reef sister both scale=.3 |
| 31 | 77.19–78.59 | Her ship tips toward the *middle*. | tension | close | - | sister | sister:look_around @ middle | - | none | preset: SIS; light: dusk; rows: 48; place: sister 1.5 13.5; roll: 0 8; fg: rail |
| 32 | 78.92–80.19 | I count the *stars* one more time. | awe | close | - | hero | hero:look_around @ stars | - | none | preset: DS-C; light: night; rows: 49 |
| 33 | 80.55–82.83 | *Forty-one*. Forty-one ships. All *lit*. | awe | medium | tilt | hero+captain | hero:point @ lit; captain:look_around @ lit | - | none | preset: FOG3; light: night; rows: 50-51; place: captain 2.8 3.3 turn 135; place: hero 0.4 3.6 turn 135; fg: lantern |
| 34 | 83.14–85.51 | The sea never took a *ship*. It only ever took the *rope*. | awe | medium | - | hero+sister | hero:look_around @ ship | - | none | preset: HR; light: dusk; rows: 52-53; place: hero -0.2 3.6 turn 25; place: sister -0.9 13.3; rope: taut, free@rope; ropeat: -0.6; drift: 2.2 0.2 1.4; tentacle: f=.85 t0=0 wraps=1 dur=1.2; fg: rope |
| 35 | 85.85–89.59 | I *cut* Minnow's knot. I tie *mine* instead. The *worst* knot on the whole sea. | tension | close | - | hero | hero:tug_pull @ mine | - | none | preset: HANDF; light: dusk; rows: 54-56; knot: cut reef hero both @0-mine; knot: lumpy reef hero both @mine-99 |
| 36 | 89.92–90.28 | "*Pull*!" | tension | medium | - | hero+sister | hero:point @ pull | - | none | preset: HR; light: dusk; rows: 57; beat: action; place: hero -0.2 3.6 turn 25; place: sister -0.9 13.3; rope: taut; ropeat: -0.6; hold: hero right; fg: rope |
| 37 | 90.60–91.65 | She *pulls*. It *slips*. | tension | close | - | sister | sister:tug_pull @ pulls | - | none | preset: SIS; light: dusk; rows: 58-59; beat: action; place: sister 1.5 13.5; rope: taut, tug@pulls*1, free@slips; ropeat: 1.5; holdb: sister right; fg: rail |
| 38 | 91.65–94.75 | Her ship spins free, past the whirlpool, into the *fog*. | tension | medium | out | hero | hero:wave @ fog | - | none | preset: FOG3; light: dusk; rows: 60; place: hero 0.4 3.6 turn 135; place: sister 1.5 13.5; nbdeck; drift: 14 0 3.2; roll: 3 6; fg: lantern; flag: her ship is the stand-in flat drifting off (no spin past the whirlpool) |
| 39 | 95.04–96.73 | Two *tugs*. Then the rope goes *slack*. | tension | ecu | - | hero | hero:tug_pull @ tugs | - | none | preset: HANDS; light: dusk; rows: 61-62; rope: taut, tug@tugs*2, slack@slack; ropeat: 0; hold: hero both |
| 40 | 97.01–99.25 | I run ship to ship, tying my knot on every *rope*. | comedy | medium | - | hero | hero:tug_pull @ rope | - | none | preset: HR; light: dusk; rows: 63; place: hero -0.2 3.6 turn 25; rope: taut; ropeat: -0.6; hold: hero right; fg: rope; flag: no running-across-gangplanks preset: the hero ties at the rail |
| 41 | 99.51–101.29 | "*Pull*!" The whole town lets *go*. | comedy | medium | - | hero+crew | crew:tug_pull @ pull; hero:cheer @ go; captain:tug_pull @ pull | - | none | preset: RAILX; light: dusk; rows: 64-65; beat: action; place: crew -0.9 3.3 turn 180; place: hero 0.9 3.3 turn 180; place: captain 2.4 1.6 turn 180; rope: taut, free@go; ropeat: 0; fg: rope |
| 42 | 101.63–105.40 | *Except* the Knotmaster. His knot is too *good*. I tie him a *bad* one. | comedy | close | - | hero+captain | captain:pull_rope @ good; hero:laugh @ bad | - | none | preset: DS-B; light: dusk; rows: 66-68; fg: rope |
| 43 | 105.80–107.31 | Our spiral opens like a *flower*. | payoff | wide | out | - | - | - | none | preset: F3; light: dusk; rows: 69 |
| 44 | 107.73–109.13 | The whirlpool *closes* behind us. | payoff | medium | - | - | hero:cheer @ closes; crew:wave @ closes; sister:cheer @ closes; captain:wave @ closes | - | none | preset: DECKW; light: dusk; rows: 70; place: hero -0.7 -0.5 turn 10; place: sister 0.8 -0.2 turn -10; place: captain -1.7 1.4 turn 15; place: crew 1.7 1.6 turn -15; fg: rope |
| 45 | 109.51–112.99 | Every night, the sea took one *rope*. Tonight, we gave it all of *them*. | payoff | close | - | hero | hero:look_around @ them | - | none | preset: HANDF; light: dusk; rows: 71-72; rope: taut, free@0.8; ropeat: 0; hold: hero right; rigk: 1.6 |

## CHANGES from the 45-shot fix-round reel (lock rows → setups)
- Hook 1–3: HOOK (hero big at the rail, rope lifted by the tentacle, the fleet behind, punch-in on the rope) → RT slack rope + the drifting ship → SIS the sister on HER ship, face to camera.
- Killed the mast-figurehead cuts (old #16 #19 #28 #34 #41, preset LA): now DECKW (16), RAILX (19, 41), F11b (28 → 27), FOG3 (34 → 33): crew at the rails with faces, lanterns, the fog side.
- Hand inserts: old #22 #36 #45 → HANDF (the knot / rope end in the hands + the face in one frame); #9 and #39 keep HANDS (the target).
- Sister faces: old #3 #12 #37 (RD, face 0.00) → SIS (3, 11, 13, 31, 37) and HR (6, 12, 25, 34, 36) with the sister facing the camera on her ship.
- Old #20 + #21 merged (HC), old #37 split into 36 ("Pull!", HR) + 37 (SIS), old #24/#25 views kept, old #40 H4 → HR (flag: no running).

## CHECKS
- [ ] hero on screen by 0:05
- [ ] every narrated sentence has a picture (flagged ones approximate it)
- [ ] last shot is the hero with the empty rope end
