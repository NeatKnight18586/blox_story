// engine/fixtures/flight/make-rail-test.js — writes engine/fixtures/flight/rail-test.json: the format 8 FLIGHT RAIL test scene (no story, troupe
// placeholders, day light) at the wild edge. Shot CAMP: establish high over the forest → descend into the campsite → glide past 4 posed campers
// (staged along the path, path order) → follow a thrown stick into the tree line → crash toward the tree line. Hard cut → shot CAVE: its own
// establish → 2 campers → reveal from behind the mine cart → a camper at the mouth → punch on a stressed word. 60 fps, ~15 s.
//   node engine/fixtures/flight/make-rail-test.js
import {writeFileSync} from 'node:fs';
import {groundY} from '../../../parts/city/plan.js';
const g = (x, z) => +groundY(x, z).toFixed(3), at = (x, z) => [x, g(x, z), z];
const CUT = 7.2, END = 15.0;
// camp: travel heads north-west (SE → NW); campers stand west of the path facing the incoming camera (yaw 70), the fire further west
const camp = {c1: [-33.5, -170.5, 70], c2: [-36.4, -175.5, 70], c3: [-39.3, -181, 70], c4: [-42.2, -186.5, -130]};   // c4 faces the tree line (the thrower)
const cave = {c4: [-125.5, -104.0, 90], c3: [-127.8, -108.5, 90], c2: [-130.0, -114.5, 35], c1: [-131.0, -119.5, 110]};   // west of the mine-cart track, facing the camera gliding up its east side
const slot = {c1: 'LEAD', c2: 'SECOND', c3: 'LITTLE', c4: 'RIVAL'};
const cast = Object.fromEntries(Object.keys(slot).map(n => [n, {troupe: slot[n], style: 'v5', faceStyle: 'v6', origin: at(camp[n][0], camp[n][1]), yaw: camp[n][2],
  marks: [[0, {origin: at(camp[n][0], camp[n][1]), yaw: camp[n][2]}], [CUT, {origin: at(cave[n][0], cave[n][1]), yaw: cave[n][2]}]], keys: [[0, 'idle']]}]));
// the stick: held over c4's head, thrown at 5.15 s, lands in the tree line 1.15 s later (parts/props1g.js stick + stickPath)
const S0 = [-42.0, 62.89 + 4.6, -187.0], LAND = [-49.6, g(-49.6, -192.4) + .25, -192.4];   // the tree-line edge
const stick = {id: 'stick', set: 'props1g', prop: 'stick', scale: 1.5, pos: [[0, S0]], visible: [[0, false], [4.4, true], [CUT, false]], animAt: 5.15,
  throw: {to: LAND.map((v, i) => +(v - S0[i]).toFixed(3)), apex: 3.2, dur: 1.15, spins: 2.5}};
// camp gear: a plush backpack mascot west of the campers (camp) and by the cave mouth (cave): the second element behind a subject (stop `second`)
const gear = (id, x, z, vis) => ({id, set: 'props1g', prop: 'plush', scale: 2.2, pos: [[0, at(x, z)]], visible: vis});
const gear1 = gear('gear1', -46.5, -180.5, [[0, true], [CUT, false]]), gear2 = gear('gear2', -134.5, -121.5, [[0, false], [CUT, true]]);
const TREELINE = [LAND[0] - .4, LAND[1] + 2.95, LAND[2] - .4];   // the crash ends in the dark tree line (3.2 studs over the ground), declared below as a dark area ≥ 6 studs deep
const shots = [
  {id: 'CAMP', at: 0, move: 'flight', size: 'wide', mood: 'fun', openHit: true, why: 'flight: establish the camp, glide past the campers, follow the stick, crash into the tree line', see: ['c1', 'c2', 'c3', 'c4', 'stick'], impact: 6.3,
    actions: [{actor: 'c1', verb: 'cheer', at: 1.2}, {actor: 'c2', verb: 'point', at: 2.55}, {actor: 'c3', verb: 'shrug', at: 3.45}, {actor: 'c4', verb: 'throw', at: 4.85}],
    flight: {stops: [
      {type: 'establish', t: .6, word: 'campsite', place: {at: [-38, 62.9, -179], r: 15}},
      {t: 2.0, word: 'Mia', subject: 'c1', tpl: 'ms', side: -1, xn: -.12},
      {t: 2.9, word: 'Jay', subject: 'c2', tpl: 'ms', side: -1, xn: -.12},
      {t: 3.8, word: 'Pip', subject: 'c3', tpl: 'ms', side: -1, second: 'gear1', xn: -.12},
      {t: 4.7, word: 'Rex', subject: 'c4', tpl: 'ms', side: -1, behind: true, second: 'stick', xn: .1},
      {type: 'follow', t: 5.7, word: 'stick', subject: 'stick', side: 1},
      {type: 'crash', t: 6.9, word: 'trees', dark: {at: TREELINE, depth: 8, label: 'the tree line'}, close: 4}]}},
  {id: 'CAVE', at: CUT, move: 'flight', size: 'medium', mood: 'fun', why: 'flight: establish the cave mouth, two campers, reveal from behind the cart, the camper at the mouth', see: ['c1', 'c2', 'c3', 'c4'],
    actions: [{actor: 'c4', verb: 'cheer', at: 1.2}, {actor: 'c2', verb: 'point', at: 6.4}],
    flight: {punch: [5.5], stops: [
      {type: 'establish', t: .6, word: 'cave', place: {at: [-126, 14.5, -114], r: 12}},
      {t: 1.7, word: 'Rex', subject: 'c4', tpl: 'ms', side: -1, xn: -.12},
      {t: 2.6, word: 'Pip', subject: 'c3', tpl: 'ms', side: -1, xn: -.12},
      {type: 'reveal', t: 3.6, word: 'Jay', subject: 'c2', tpl: 'ms', side: -1, fg: [-126.5, g(-126.5, -112) + .9, -112], revealDur: .8},
      {t: 4.6, word: 'Mia', subject: 'c1', tpl: 'ms', side: -1, second: 'gear2', xn: -.12}]}},
];
// nominal cues (no voice): every stop word at its time, so the plan / pace gates can run (stop.t = the word onset, shot-local)
const words = [...shots.flatMap(sh => sh.flight.stops.map(st => ({w: st.word, start: +(sh.at + st.t).toFixed(3), end: +(sh.at + st.t + .35).toFixed(3)}))), {w: 'then', start: CUT, end: CUT + .3}].sort((a, b) => a.start - b.start);   // 'then': the cut lands on a word
writeFileSync(new URL('./rail-test-cues.json', import.meta.url), JSON.stringify({note: 'nominal words for the gates (no voice)', duration: END - .5, lines: [{line: 1, text: words.map(w => w.w).join(' '), words}]}, null, 1) + '\n');
for (const sh of shots) sh.arrivals = sh.flight.stops.map(st => +Math.max(0, st.t - .1).toFixed(3));   // plancheck6: each arrival is a novelty event
const spec = {slug: '_railtest', cues: 'engine/fixtures/flight/rail-test-cues.json', fps: 60, format: 8, moods: true, world: 'parts/city/world.js', look4: 'cityDay2', location: 'city', rig: 'r6', faceStyle: 'v6', acting: 6, labels: false, hero: 'c1', end: END,
  note: 'CAMERA V2 flight rail test (engine/fixtures/flight/make-rail-test.js). No story: placeholder troupe, nominal words (stop.word) at stop.t.', cast, props: [stick, gear1, gear2], shots};
writeFileSync(new URL('./rail-test.json', import.meta.url), JSON.stringify(spec, null, 1) + '\n');
console.log('wrote engine/fixtures/flight/rail-test.json', shots.length, 'shots', END, 's');
