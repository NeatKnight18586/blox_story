# sea-rope PREFLIGHT (2026-12-06): can the episode engine show each row's MUST SEE today?
W = wiring only (kit exists, lives in engine/fixtures/fleet) · N = NEW kit needed (nothing in docs/LIBRARY.md, parts/ or the fixture) · ok = engine has it.

| Flight | Rows | Verdict | Gap |
|---|---|---|---|
| F1 | 1-4 | W | fleet, kraken tentacle (rise/lift), tod dusk, fog, oblique XW: fixture only |
| F2 | 5-10 | **N** | 5/7 hammock + families: W. 8 soup pot on the washing line, 10 blindfolds, 9-10 knot class + perfect knots in hands: no kit |
| F3 | 11-14 | **N** | 11-13 lumpy / perfect knot, it slips: no knot kit (fixture sea2.js has only a rope-knot point) |
| F4 | 15-18 | **N** | 15/17 rope twitching twice (fixture has sag + tension, no twitch), night lantern faces: W |
| F5, F7, F8, F13, F16 | 19-20, 24-30, 49-53, 69-72 | W | gap in the spiral, rope into water (under), lights, whirl close, bloom: all fixture-only |
| F6 | 21-23 | **N** | Knotmaster walking gangplanks (no gangplank prop or walker), yanking a knot |
| F9 | 31-34 | **N** | picked-open knot with suction marks, yanked tight: knot kit |
| F10 | 35-39 | W + N | eye, kraken under fleet, tentacle on rope: W (kraken.js, sea2.js, under mode). 39 tentacle picks a knot: needs knot kit |
| F11 | 40-43 | W | whirlpool: fixture only (spec.whirl) |
| F12 | 44-48 | W + N | 45-46 tentacle tugs a knot that holds: knot kit |
| F14 | 54-62 | **N** | cut a rope, tie lumpy knot, it slips, hold it up: knot + rope-cut + slip kit |
| F15 | 63-68 | **N** | hero running gangplanks tying knots; "bad knot" gag: gangplank + knot kit |
Camera: flight rail (engine/flight.js) frames actors and story props only; ships / tentacle / eye / rope points need a subject provider (wiring), "lens travels along the rope" has no stop type (small new option).
Rows that cannot show their MUST SEE without a new kit: 8-13, 15, 17, 21-22, 31-32, 39, 45-46, 54-56, 59, 61-62, 63, 65-68 (about 27 of 72; Build list item 4 "Props" is still BUILD).
Pipeline: PICTURE_LOCK.md is a flight table; lock2brief needs a per-row table (# / Line / MUST SEE / Sync word), and format 8 fails its clue gate (first clue is row 30, not in the first 10 s): owner decision.
Hero: no red-bear-beanie cast file found in cast/ (stand-in with red top).
