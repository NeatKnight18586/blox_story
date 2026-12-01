// engine/fixtures/flight/make-rail-test.js — writes engine/fixtures/flight/rail-test.json: the format 8 FLIGHT RAIL test scene (no story, troupe
// placeholders, day light) at the wild edge. Shot CAMP: establish high over the forest → descend into the campsite → glide past 4 posed campers
// (staged along the path, path order) → follow a thrown stick into the tree line → crash toward the tree line. Hard cut → shot CAVE: its own
// establish → 2 campers → reveal from behind the mine cart → a camper at the mouth → punch on a stressed word. 60 fps, ~15 s.
//   node engine/fixtures/flight/make-rail-test.js
import {writeFileSync} from 'node:fs';
import {groundY} from '../../../parts/city/plan.js';
const g = (x, z) => +groundY(x, z).toFixed(3), at = (x, z) => [x, g(x, z), z];
const CUT = 7.2, END = 15.0;
// L1-FIX 3 (owner, PRODUCTION §C2): staged on the FLATTEST ground, campers 7–7.5 studs apart ALONG the path in stop order, every subject with open background and a second element behind it.
//   camp: the campsite plateau (flat within 0.4 studs on z = −172.5, x −50…−26). The camera glides west along the plateau's north side and looks SOUTH-west across the chain: behind every subject the
//         ground only runs flat to the plateau edge (z ≈ −167) and then FALLS away to the far lowland and sky; the campers face the camera (north).
//   cave: the flat apron (y = 14, flat within 0.3 studs, x −136…−110, z −116…−104). The camera glides east along the cliff foot and looks SOUTH across the chain, out over the apron's edge to the open plain; the cliff is behind the camera.
//   second elements: one prop per subject on the sight line behind it (SEC, from railreport: camera → subject, 3.2–3.6 studs beyond), mixed so no two neighbours are alike.
const chain = (p0, step, n) => Array.from({length: n}, (_, i) => [+(p0[0] + step[0] * i).toFixed(2), +(p0[1] + step[1] * i).toFixed(2)]);
const campPts = chain([-28.5, -172.5], [-7, 0], 4), campYaw = [172, 188, 176, 184];   // facing north (the camera path)
const camp = Object.fromEntries(['c1', 'c2', 'c3', 'c4'].map((n, i) => [n, [...campPts[i], campYaw[i]]]));
const cavePts = chain([-135.5, -105.5], [7.5, 0], 4), caveYaw = [178, 186, 174, 182];   // Rex, Pip, Jay, Mia in stop order
const cave = Object.fromEntries(['c4', 'c3', 'c2', 'c1'].map((n, i) => [n, [...cavePts[i], caveYaw[i]]]));
const SEC = {};   // id → [x, z] (filled from the solved camera positions, below)
const slot = {c1: 'LEAD', c2: 'SECOND', c3: 'LITTLE', c4: 'RIVAL'};
const cast = Object.fromEntries(Object.keys(slot).map(n => [n, {troupe: slot[n], style: 'v5', faceStyle: 'v6', origin: at(camp[n][0], camp[n][1]), yaw: camp[n][2],
  marks: [[0, {origin: at(camp[n][0], camp[n][1]), yaw: camp[n][2]}], [CUT, {origin: at(cave[n][0], cave[n][1]), yaw: cave[n][2]}]], keys: [[0, 'idle']]}]));
// the stick: held over c4's head, thrown at 5.15 s, lands in the tree line 1.15 s later (parts/props1g.js stick + stickPath)
const LAND = [-49.6, g(-49.6, -192.4) + .25, -192.4], S0 = [camp.c4[0] + .2, g(camp.c4[0], camp.c4[1]) + 4.6, camp.c4[1] - .5];   // the tree-line edge on the hillside north of the plateau
const stick = {id: 'stick', set: 'props1g', prop: 'stick', scale: 1.5, pos: [[0, S0]], visible: [[0, false], [4.4, true], [CUT, false]], animAt: 5.15,
  throw: {to: LAND.map((v, i) => +(v - S0[i]).toFixed(3)), apex: 3.2, dur: 1.15, spins: 2.5}};
// second elements: a small camp prop behind each subject (props1g: plush bunny, donut, watering can, juice cup), visible only in its own shot
const KIND = [['plush', 2.2], ['donut', 2.4], ['wateringCan', 1.8], ['juiceCup', 2.4]];
const gearOf = (scene, n, i) => { const id = `${scene}_${n}`, pt = SEC[id] ?? [(scene === 'camp' ? camp : cave)[n][0], (scene === 'camp' ? camp : cave)[n][1] + 3.5];
  return {id, set: 'props1g', prop: KIND[i % 4][0], scale: KIND[i % 4][1], pos: [[0, at(pt[0], pt[1])]], visible: scene === 'camp' ? [[0, true], [CUT, false]] : [[0, false], [CUT, true]]}; };
const gears = [...['c1', 'c2', 'c3'].map((n, i) => gearOf('camp', n, i)), ...['c4', 'c3', 'c2', 'c1'].map((n, i) => gearOf('cave', n, i + 1))];
const TREELINE = [LAND[0] - .4, LAND[1] + 4.8, LAND[2] - .4];   // the crash ends in the dark tree line (4.8 studs over the ground), declared below as a dark area ≥ 6 studs deep
const shots = [
  {id: 'CAMP', at: 0, move: 'flight', size: 'wide', mood: 'fun', openHit: true, why: 'flight: establish the camp, glide past the campers, follow the stick, crash into the tree line', see: ['c1', 'c2', 'c3', 'c4', 'stick'], impact: 6.3,
    actions: [{actor: 'c1', verb: 'cheer', at: 1.2}, {actor: 'c2', verb: 'point', at: 2.9}, {actor: 'c3', verb: 'shrug', at: 3.85}, {actor: 'c4', verb: 'throw', at: 4.95}],
    flight: {stops: [
      {type: 'establish', t: .6, word: 'campsite', yaw: 90, place: {at: [-38, 62.9, -176], r: 14}},
      {t: 2.0, word: 'Mia', subject: 'c1', tpl: 'ms', side: -1, dist: 7.5, second: 'camp_c1', xn: -.12},
      {t: 2.95, word: 'Jay', subject: 'c2', tpl: 'ms', side: -1, dist: 7.5, second: 'camp_c2', xn: -.12},
      {t: 3.9, word: 'Pip', subject: 'c3', tpl: 'ms', side: -1, dist: 6.2, second: 'camp_c3', xn: -.12},
      {t: 4.85, word: 'Rex', subject: 'c4', tpl: 'ms', side: -1, dist: 7.5, second: 'stick', xn: -.12},
      {type: 'follow', t: 6.05, word: 'stick', subject: 'stick', side: 1},
      {type: 'crash', t: 6.9, word: 'trees', dark: {at: TREELINE, depth: 8, label: 'the tree line'}, close: 4}]}},
  {id: 'CAVE', at: CUT, move: 'flight', size: 'medium', mood: 'fun', why: 'flight: establish the cave mouth, two campers, reveal from behind the cart, the camper at the mouth', see: ['c1', 'c2', 'c3', 'c4'],
    actions: [{actor: 'c4', verb: 'cheer', at: 1.2}, {actor: 'c2', verb: 'point', at: 6.4}],
    flight: {punch: [6.0], stops: [
      {type: 'establish', t: .6, word: 'cave', yaw: -90, place: {at: [-124, 14.5, -108], r: 15}},
      {t: 1.7, word: 'Rex', subject: 'c4', tpl: 'ms', side: -1, dist: 7.5, second: 'cave_c4', xn: -.12},
      {t: 2.6, word: 'Pip', subject: 'c3', tpl: 'ms', side: -1, dist: 6.2, second: 'cave_c3', xn: -.12},
      {type: 'reveal', t: 4.1, word: 'Jay', subject: 'c2', tpl: 'ms', side: -1, dist: 7.5, second: 'cave_c2', fg: [-126.5, g(-126.5, -112) + .9, -112], revealDur: 1.0},
      {t: 5.05, word: 'Mia', subject: 'c1', tpl: 'ms', side: -1, dist: 7.5, second: 'cave_c1', xn: -.12}]}},
];
// nominal cues (no voice): every stop word at its time, so the plan / pace gates can run (stop.t = the word onset, shot-local)
const words = [...shots.flatMap(sh => sh.flight.stops.map(st => ({w: st.word, start: +(sh.at + st.t).toFixed(3), end: +(sh.at + st.t + .35).toFixed(3)}))), {w: 'then', start: CUT, end: CUT + .3}].sort((a, b) => a.start - b.start);   // 'then': the cut lands on a word
writeFileSync(new URL('./rail-test-cues.json', import.meta.url), JSON.stringify({note: 'nominal words for the gates (no voice)', duration: END - .5, lines: [{line: 1, text: words.map(w => w.w).join(' '), words}]}, null, 1) + '\n');
for (const sh of shots) sh.arrivals = [...sh.flight.stops.map(st => +Math.max(0, st.t - .1).toFixed(3)), ...sh.flight.stops.filter(st => st.type === 'reveal').map(st => +(st.t - .1 - .9).toFixed(3))].sort((a, b) => a - b);   // + each reveal's start (the cart sweeps away: a novelty event)   // plancheck6: each arrival is a novelty event
const spec = {slug: '_railtest', cues: 'engine/fixtures/flight/rail-test-cues.json', fps: 60, format: 8, moods: true, world: 'parts/city/world.js', look4: 'cityDay2', location: 'city', rig: 'r6', faceStyle: 'v6', acting: 6, labels: false, hero: 'c1', end: END,
  note: 'CAMERA V2 flight rail test (engine/fixtures/flight/make-rail-test.js). No story: placeholder troupe, nominal words (stop.word) at stop.t.', cast, props: [stick, ...gears], shots};
writeFileSync(new URL('./rail-test.json', import.meta.url), JSON.stringify(spec, null, 1) + '\n');
console.log('wrote engine/fixtures/flight/rail-test.json', shots.length, 'shots', END, 's');
