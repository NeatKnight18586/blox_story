# BRIEF — sea-rope "The Sea Takes One Rope" (REEL: 45 shots from the 72 lock rows; no narration edits)

Process (owner 2026-12-16): BRIEF → brief2spec → v2:plan → reel → ONE fix list → one fix round → final. Presets only (engine/seapresets.js): the 5 golden deck cameras, the approved spectacle cameras,
the deck set. A row the presets cannot show exactly is flagged (`flag:`) and goes on the fix list; nothing new is built before the reel exists (LESSONS 12).

## META
- slug: sea-rope
- title: The Sea Takes One Rope
- length target: 113.8 s (voice 113 s + 0.85 s tail)

## PREMISE
- rule line: Every night, the sea takes one rope.
- feeling: awe, then a held breath, then relief
- twist line: The sea never took a ship. It only ever took the rope.

SPEC FLAGS: `sea: reel`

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
Presets (fix round, owner 2026-12-16): golden DS-Ad DS-A2d DS-B DS-C · set cameras RS RD LA LO NETS SOUP KC HANDS (engine/seapresets.js SETCAMS) · fleet H4 F3 · kraken E1 · under B2 · whirl F11. Notes tokens: rope: (taut|slack|tug@t*n|free@t|lift@t=h) · ropeat · hold · holdb · drift · knot: · soup · nets: · tentacle: · blind: · roll: · nbdeck · place:. Verb = `[actor:]clip [@ word]` (acting6 R6 keys first, animlib for wave/laugh/dance).

| # | cue | vo | mood | size | move | subject | verb | expression | effect | notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.00–1.95 | Every night, the sea takes one *rope*. | awe | wide | - | - | - | - | none | preset: RS; light: dusk; rows: 1; rope: taut, lift@0.5=3.2; ropeat: 0; tentacle: f=.7 t0=0.1 wraps=1.5 dur=1.2 |
| 2 | 2.50–4.06 | Whoever's on the other end is *gone*. | awe | wide | - | - | - | - | none | preset: LO; light: dusk; rows: 2; rope: slack; ropeat: 1.5; drift: 9 0 2.2 |
| 3 | 4.55–6.18 | Tonight, it's my little sister's *rope*. | awe | close | - | hero+sister | hero:pull_rope @ rope | - | none | preset: RD; light: dusk; rows: 3; place: hero -3.4 1.9 turn -25; place: sister 1.6 13.1; rope: taut, tug@rope; ropeat: -1.4 |
| 4 | 6.63–9.15 | Our whole town is ships, roped together in a *spiral*. | awe | wide | - | - | - | - | none | preset: F3; light: dusk; rows: 4 |
| 5 | 9.56–12.22 | Babies sleep in *nets*. Their first word is "*tight*." | fun | close | - | - | kid1:tug_pull @ tight; toddler:look_around @ nets | - | none | preset: NETS; light: dusk; rows: 5-6; place: toddler -1.3 1.0; place: kid1 1.5 1.1; nets: -4.2 -0.6, 0.6 4.2 |
| 6 | 12.60–14.63 | A wedding is two families tying their ships *together*. | fun | wide | - | - | hero:tug_pull @ together; sister:tug_pull @ together; kid1:tug_pull @ ships | - | none | preset: RD; light: dusk; rows: 7; place: hero -3.4 1.9 turn -25; place: kid1 -5.6 1.7 turn -10; place: sister 1.6 13.1; place: captain -0.8 13.1; nbdeck; rope: taut; ropeat: -1.4; hold: hero right; holdb: sister left |
| 7 | 14.97–16.71 | Dinner comes ship to ship on the washing *line*. | fun | close | - | hero | hero:look_around @ line | - | none | preset: SOUP; light: dusk; rows: 8; place: hero 0.8 -0.5; soup |
| 8 | 17.08–20.69 | School is knot *class*. Every kid ties perfect knots *blindfolded*. | fun | close | - | - | kid1:tug_pull @ class; kid2:tug_pull @ blindfolded; kid3:tug_pull @ perfect; toddler:tug_pull @ knots | - | none | preset: KC; light: dusk; rows: 9-10; place: toddler -3.3 0; place: kid1 -1.1 0; place: kid2 1.1 0; place: kid3 3.3 0; blind: toddler kid1 kid2 kid3 |
| 9 | 21.04–24.06 | I tie the *worst* knot on the whole sea. Mine always *slips*. | comedy | ecu | - | hero | hero:tug_pull @ worst | - | none | preset: HANDS; light: dusk; rows: 11-12; knot: lumpy reef hero both @0-slips; knot: slip overhand hero both @slips-99 |
| 10 | 24.36–26.56 | My little sister ties the *best* one. We call her *Minnow*. | comedy | ecu | - | sister | sister:tug_pull @ best | - | none | preset: DS-Ad; light: dusk; rows: 13-14; knot: perfect reef sister both scale=.4 |
| 11 | 26.93–28.66 | Every night, she tugs our rope *twice*. | emotion | ecu | - | - | - | - | none | preset: RS; light: dusk; rows: 15; rope: taut, tug@0.9*2; ropeat: 0 |
| 12 | 28.93–31.26 | "Still *here*?" I tug back *twice*. "Still *tied*." | emotion | close | - | hero+sister | sister:wave @ here; hero:pull_rope @ twice | - | none | preset: RD; light: night; rows: 16-18; place: hero -3.4 1.9 turn -25; place: sister 1.6 13.1; rope: taut, tug@twice*2; ropeat: -1.4; hold: hero right |
| 13 | 31.60–32.63 | Minnow has one *wish*. | emotion | close | - | sister | sister:look_around @ wish | - | none | preset: DS-A2d; light: night; rows: 19 |
| 14 | 32.93–34.20 | To see what's past the *fog*. | emotion | wide | - | - | hero:look_around @ fog | - | none | preset: LO; light: dusk; rows: 20; place: hero -1.4 1.5 turn 180; place: crew 1.8 1.5 turn 180 |
| 15 | 34.53–38.54 | Every dusk, the Knotmaster checks every *knot*. "Tight knots, *safe* ships," he says. | tension | wide | - | captain | captain:point @ knot; captain:arms_cross @ safe | - | none | preset: DS-Ad; light: dusk; rows: 21-22 |
| 16 | 38.84–40.08 | Nobody looks over the *side* at night. | tension | wide | - | - | crew:head_nod @ side; hero:shrug @ nobody | - | none | preset: LA; light: dusk; rows: 23; place: hero -6.4 3.4; place: crew -2.2 3.4; place: captain 2.2 3.4 |
| 17 | 40.41–41.96 | Some mornings, one rope hangs *loose*. | emotion | close | - | - | - | - | none | preset: RS; light: dusk; rows: 24; rope: slack; ropeat: 0; drift: 1.5 0 1.5 |
| 18 | 41.96–44.22 | A ship is *gone*. We say it *sailed* on. | emotion | wide | - | - | crew:wave @ sailed; hero:wave @ sailed | - | none | preset: LO; light: dusk; rows: 25-26; place: crew -1.8 1.9 turn 180; place: hero 1.2 1.9 turn 180 |
| 19 | 44.61–47.78 | On clear nights, a new star *blinks* on the horizon. Nobody *counts* them. | emotion | wide | - | - | hero:point @ blinks; captain:look_around @ counts | - | none | preset: LA; light: night; rows: 27-28; place: hero -5.5 2.2 turn 180; place: captain -1.5 2.2 turn 180 |
| 20 | 48.12–48.38 | I *do*. | emotion | close | - | hero | hero:point @ do | - | none | preset: DS-C; light: night; rows: 29 |
| 21 | 48.73–49.97 | One star for every *ship*. | emotion | wide | - | - | hero:point @ ship; crew:look_around @ star | - | none | preset: LO; light: night; rows: 30; place: hero -1.4 1.9 turn 180; place: crew 1.8 1.9 turn 180 |
| 22 | 50.32–53.48 | This morning, Minnow's knot was picked half *open*. The Knotmaster tied it *tighter*. | tension | ecu | - | captain | captain:pull_rope @ tighter | - | none | preset: HANDS; light: dusk; rows: 31-32; knot: open overhand captain both @0-tighter; knot: perfect reef captain both @tighter-99 |
| 23 | 53.78–56.85 | So tonight, I do the one thing *nobody* does. I look over the *side*. | tension | close | - | hero | hero:look_around @ side | - | none | preset: DS-A2d; light: night; rows: 33-34 |
| 24 | 56.85–58.08 | An *eye* looks back. | awe | ecu | - | - | - | - | none | preset: E1; light: dusk; rows: 35; flag: no kraken-eye preset registered: E1 is the arm / eye wide |
| 25 | 58.39–59.62 | It's bigger than our whole *town*. | awe | wide | - | - | - | - | none | preset: B2; light: dusk; rows: 36 |
| 26 | 59.95–63.39 | A tentacle curls around Minnow's *rope*. It isn't *pulling*. It's *untying*. | awe | close | - | - | - | - | none | preset: RS; light: dusk; rows: 37-39; rope: taut, tug@isn't*1; ropeat: 0; tentacle: f=.55 t0=0.2 wraps=3 dur=1.8 |
| 27 | 63.77–67.53 | Under us, the water is *turning*. At midnight, the middle of our spiral starts to *sink*. | awe | wide | - | - | - | - | none | preset: F11; light: dusk; rows: 40-41 |
| 28 | 67.84–71.47 | A whirlpool *opens* under the oldest ships. We circle down, *rope* by *rope*. | awe | wide | - | - | crew:tug_pull @ rope; hero:tug_pull @ rope | - | none | preset: LA; light: dusk; rows: 42-43; place: hero -4.6 2.6 turn 180; place: crew -0.6 2.6 turn 180; rope: slack, taut@opens, tug@rope*2; ropeat: 3 |
| 29 | 71.75–73.11 | "*Tighter*!" the Knotmaster shouts. | tension | close | - | captain | captain:point @ tighter | - | none | preset: DS-Ad; light: night; rows: 44 |
| 30 | 73.37–75.49 | The tentacle *tugs* at Minnow's knot. It won't *open*. | tension | ecu | - | - | - | - | none | preset: RS; light: dusk; rows: 45-46; rope: taut, tug@tugs*3; ropeat: 0; tentacle: f=.55 t0=0 wraps=1.2 dur=1.0 |
| 31 | 75.77–77.19 | She ties the *best* knot on the sea. | tension | close | - | sister | sister:tug_pull @ best | - | none | preset: HANDS; light: night; rows: 47; knot: perfect reef sister both |
| 32 | 77.19–78.59 | Her ship tips toward the *middle*. | tension | wide | - | - | hero:look_around @ middle | - | none | preset: LO; light: dusk; rows: 48; place: hero -1.6 1.9 turn 180; place: sister 2.4 13.1; nbdeck; roll: 0 8 |
| 33 | 78.92–80.19 | I count the *stars* one more time. | awe | close | - | hero | hero:look_around @ stars | - | none | preset: DS-C; light: night; rows: 49 |
| 34 | 80.55–82.83 | *Forty-one*. Forty-one ships. All *lit*. | awe | wide | - | - | hero:point @ lit; crew:cheer @ lit | - | none | preset: LA; light: night; rows: 50-51; place: hero -5.2 2.4 turn 180; place: crew -1.0 2.4 turn 180 |
| 35 | 83.14–85.51 | The sea never took a *ship*. It only ever took the *rope*. | awe | wide | - | - | - | - | none | preset: RS; light: dusk; rows: 52-53; rope: taut, free@rope; ropeat: 0; drift: 2.2 0.2 1.4; tentacle: f=.85 t0=0 wraps=1 dur=1.2 |
| 36 | 85.85–89.59 | I *cut* Minnow's knot. I tie *mine* instead. The *worst* knot on the whole sea. | tension | ecu | - | hero | hero:tug_pull @ mine | - | none | preset: HANDS; light: dusk; rows: 54-56; knot: cut reef hero both @0-mine; knot: lumpy reef hero both @mine-99 |
| 37 | 89.92–91.65 | "*Pull*!" She *pulls*. It *slips*. | tension | close | - | hero+sister | hero:point @ pull; sister:tug_pull @ pulls | - | none | preset: RD; light: dusk; rows: 57-59; place: hero -3.4 1.9 turn -25; place: sister 1.6 13.1; rope: taut, tug@pulls*1, free@slips; ropeat: -1.4 |
| 38 | 91.65–94.75 | Her ship spins free, past the whirlpool, into the *fog*. | tension | wide | - | - | hero:wave @ fog | - | none | preset: LO; light: dusk; rows: 60; place: hero -1.8 1.9 turn 180; place: sister 0.8 13.1; nbdeck; drift: 14 0 3.2; roll: 3 6 |
| 39 | 95.04–96.73 | Two *tugs*. Then the rope goes *slack*. | tension | ecu | - | hero | hero:tug_pull @ tugs | - | none | preset: HANDS; light: dusk; rows: 61-62; rope: taut, tug@tugs*2, slack@slack; ropeat: 0; hold: hero both |
| 40 | 97.01–99.25 | I run ship to ship, tying my knot on every *rope*. | comedy | wide | - | - | - | - | none | preset: H4; light: dusk; rows: 63; flag: no running-gangplanks preset; the closest shot is the two-ship H4 |
| 41 | 99.51–101.29 | "*Pull*!" The whole town lets *go*. | comedy | wide | - | - | crew:tug_pull @ pull; hero:cheer @ go | - | none | preset: LA; light: dusk; rows: 64-65; place: hero -5.4 3.0 turn 180; place: crew -1.6 3.0 turn 180; rope: taut, free@go; ropeat: 3.5 |
| 42 | 101.63–105.40 | *Except* the Knotmaster. His knot is too *good*. I tie him a *bad* one. | comedy | close | - | hero+captain | captain:pull_rope @ good; hero:laugh @ bad | - | none | preset: DS-B; light: dusk; rows: 66-68 |
| 43 | 105.80–107.31 | Our spiral opens like a *flower*. | payoff | wide | - | - | - | - | none | preset: F3; light: dusk; rows: 69 |
| 44 | 107.73–109.13 | The whirlpool *closes* behind us. | payoff | wide | - | - | hero:cheer @ closes; crew:wave @ closes | - | none | preset: LO; light: dusk; rows: 70; place: hero -1.6 1.9 turn 180; place: crew 1.6 1.9 turn 180; roll: 6 0 |
| 45 | 109.51–112.99 | Every night, the sea took one *rope*. Tonight, we gave it all of *them*. | payoff | close | - | hero | hero:look_around @ them | - | none | preset: HANDS; light: dusk; rows: 71-72; rope: taut, free@0.8; ropeat: 0; hold: hero right |

## MERGES (old lock rows → new shot)
| lock rows | shot | preset | rows merged | why | soft flag (fix list) |
|---|---|---|---|---|---|
| 1 | 1 | D1 | 1 | hook: tentacle | no still of the arm lifting ONE taut rope: D1 shows the arm among the fleet |
| 2 | 2 | R8 | 1 | hook: gone | no drift / slack-rope preset: the ship does not drift off |
| 3 | 3 | DS-B | 1 | hook: hero + sister rope | sister stands on the same deck set (her ship is not built) |
| 4 | 4 | F3 | 1 | hook: the spiral fleet |  |
| 5-6 | 5 | D5 | 2 | life | no baby-net / toddler preset: D5 shows the crewed deck |
| 7 | 6 | H4 | 1 | life | no two-families-tying preset: H4 shows the two ships |
| 8 | 7 | DS-E2 | 1 | life | no soup-pot-on-the-line preset |
| 9-10 | 8 | D5 | 2 | life | no knot-class / blindfolded-kids preset |
| 11-12 | 9 | DS-C | 2 | knots | no lumpy-knot / slipping-knot close-up preset (knots kit exists, not a preset) |
| 13-14 | 10 | DS-Ad | 2 | knots | no perfect-knot close-up preset |
| 15 | 11 | R8 | 1 | ritual | rope twitch not animated |
| 16-18 | 12 | DS-B | 3 | ritual: the two answer |  |
| 19 | 13 | DS-A2d | 1 | wish |  |
| 20 | 14 | F3 | 1 | wish | no horizon / fog-wall preset: F3 has the fog line on top |
| 21-22 | 15 | DS-Ad | 2 | knotmaster |  |
| 23 | 16 | D5 | 1 | knotmaster | backs-to-the-rail not staged |
| 24 | 17 | R8 | 1 | morning | no waterline / morning preset: dusk R8 rope |
| 25-26 | 18 | H4 | 2 | morning | no gap-in-the-spiral / waving-families preset |
| 27-28 | 19 | F3 | 2 | stars | no horizon-light preset; F3 dusk shown |
| 29 | 20 | DS-C | 1 | stars: I count |  |
| 30 | 21 | F3 | 1 | stars | no night F3 registered |
| 31-32 | 22 | DS-C | 2 | taboo: clue | no picked-knot close-up preset |
| 33-34 | 23 | DS-A2d | 2 | taboo: over the side |  |
| 35 | 24 | E1 | 1 | under: eye | no kraken-eye preset registered: E1 is the arm wrapping a mast |
| 36 | 25 | B2 | 1 | under: kraken under the town |  |
| 37-39 | 26 | M1 | 3 | under: clue | tentacle on HER rope not shown: M1 wraps a neighbour mast |
| 40-41 | 27 | F11 | 2 | whirlpool |  |
| 42-43 | 28 | F11b | 2 | whirlpool | ropes snapping taut not shown |
| 44 | 29 | DS-Ad | 1 | crisis |  |
| 45-46 | 30 | D1 | 2 | crisis | tentacle tugging HER knot not shown |
| 47 | 31 | DS-A2d | 1 | crisis: sister |  |
| 48 | 32 | F11 | 1 | crisis | no tipping-ship preset |
| 49 | 33 | DS-C | 1 | twist: HELD close-up |  |
| 50-51 | 34 | F3 | 2 | twist: clue 1 wider | forty-one lanterns not counted (no night F3 / clue preset) |
| 52-53 | 35 | E1 | 2 | twist | no tentacle-nudges-ship / sinking-rope preset |
| 54-56 | 36 | DS-C | 3 | rescue | no cut-knot / held-up-knot close-up preset |
| 57-59 | 37 | DS-B | 3 | rescue: pull + slip |  |
| 60 | 38 | F11b | 1 | rescue | no ship-spins-into-fog preset |
| 61-62 | 39 | DS-C | 2 | rescue | no slack-rope-in-hands close-up |
| 63 | 40 | H4 | 1 | let go | no running-gangplanks preset |
| 64-65 | 41 | F3 | 2 | let go | no whole-fleet-pulls / ropes-slip preset |
| 66-68 | 42 | DS-B | 3 | let go: Knotmaster's knot | comedy two-shot; no bad-knot close-up |
| 69 | 43 | F3 | 1 | payoff: flower | no top-down mirror / bloom-outward preset |
| 70 | 44 | F11b | 1 | payoff | no funnel-closes / kraken-sinks preset |
| 71-72 | 45 | DS-C | 2 | payoff: hero close-up | no empty-rope / blinking-lantern close-up |

Kept as their own shots: the hook (1-4), the twist (52-53 as one shot with its clue, 49-51 before it), the clue shots (27-30 stars, 31-32 picked knot, 50-51 forty-one, 52-53), the payoff close-up (71-72).
Every lock row is covered exactly once (72 rows → 45 shots).

## CHECKS
- [ ] hero on screen by 0:05
- [ ] every narrated sentence has a picture (flagged ones approximate it)
- [ ] last shot is the hero close-up

