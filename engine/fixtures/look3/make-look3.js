// engine/fixtures/look3/make-look3.js — LOOK V3 test scenes (owner 2026-12-02): the wild-edge CAMPSITE deep in the forest, town NOT visible.
// Four campers stand on the NORTH arc of the fire ring facing it (south), so every flight-rail camera (L1 flight stops, engine/flight.js) looks
// NORTH across the fire into the tents and the forest. Writes engine/fixtures/look3/*.json:
//   look3-day     (a) v3Day, the fire burning in daylight
//   look3-night   (b) v3ForestNight, one campfire (practical light on the faces), 4 classic-faced campers
//   look3-rain    (c) night + rain (streaks + wet ground + the fire dims) + fireOut at 4.3 s
//   look3-head-day / look3-head-fire  (d) the mossy stone giant's head (hero: true) by day and by firelight
//   look3-dayB    look B twin of (a) (cityDay2, outline classic, v6 faces, the old camp fire) for the B-vs-v3 sheet
//   node engine/fixtures/look3/make-look3.js
import {writeFileSync} from 'node:fs';
import {groundY} from '../../../parts/city/plan.js';
import {PLAN, anchor} from '../../../parts/city/plan.js';
const MS = anchor('mainSt');
const g = (x, z) => +groundY(x, z).toFixed(3), at = (x, z, dy = 0) => [x, +(g(x, z) + dy).toFixed(3), z], D2R = Math.PI / 180;
const OUT = 'engine/fixtures/look3/';
const [FX, FZ] = PLAN.wild.camp.fire, FIRE = at(FX, FZ, .04);
// campers on the north side of the fire facing it (ARC only orders the faces sheet camera)
const ARC = {c1: -54, c2: -18, c3: 18, c4: 54}, FACE = {c1: 'smile', c2: 'shock', c3: 'terrified', c4: 'smirk'};
const slot = {c1: 'LEAD', c2: 'SECOND', c3: 'LITTLE', c4: 'RIVAL'};
const ROW = {c1: -4.6, c2: -1.55, c3: 1.55, c4: 4.6}, ROWZ = 2.7;   // a row on the NORTH side of the fire, 3 studs apart (an arc puts the 7-stud lens next to other faces)
const posOf = n => [+(FX + ROW[n]).toFixed(2), +(FZ - ROWZ).toFixed(2)];
const cast = Object.fromEntries(Object.keys(slot).map(n => { const [x, z] = posOf(n), yaw = +(Math.atan2(FX - x, FZ - z) / D2R * .5).toFixed(1);   // half-turned toward the fire
  return [n, {troupe: slot[n], style: 'v5', faceStyle: 'v6', origin: at(x, z), yaw, keys: [[0, 'idle']], faces: [[0, FACE[n]]]}]; }));
const END = 6.4;
const cues = {note: 'nominal words (no voice)', duration: END, lines: [{line: 1, text: 'campfire Mia Jay Pip Rex', words: [['campfire', .6], ['Mia', 1.8], ['Jay', 2.9], ['Pip', 4.0], ['Rex', 5.1]].map(([w, s]) => ({w, start: s, end: s + .35}))}]};
writeFileSync(OUT + 'look3-cues.json', JSON.stringify(cues, null, 1));
const campShot = {id: 'CAMP', at: 0, move: 'flight', size: 'medium', mood: 'fun', why: 'look v3 test: establish the camp (looking north, no town), glide across the fire to each camper',
  see: ['c1', 'c2', 'c3', 'c4'], actions: [{actor: 'c1', verb: 'cheer', at: 1.3}, {actor: 'c4', verb: 'point', at: 4.9}],
  flight: {stops: [
    {type: 'establish', t: .6, word: 'campfire', yaw: 0, place: {at: [FX, FIRE[1], FZ - 3], r: 9}},
    {t: 1.8, word: 'Mia', subject: 'c1', tpl: 'ms', side: 1, dist: 8.4, swing: 0},
    {t: 2.9, word: 'Jay', subject: 'c2', tpl: 'mcu', side: 1, dist: 7.6, swing: 0},
    {t: 4.0, word: 'Pip', subject: 'c3', tpl: 'cu', side: -1, dist: 7, swing: 0},
    {t: 5.1, word: 'Rex', subject: 'c4', tpl: 'ms', side: -1, dist: 8.4, swing: 0}]}};
const base = {fps: 60, format: 8, world: 'parts/city/world.js', location: 'city', rig: 'r6', faceStyle: 'v6', acting: 6, labels: false, hero: 'c1', end: END, cues: OUT + 'look3-cues.json', cast};
const fire = (o = {}) => ({kind: 'campfire', id: 'campfire', at: FIRE, seed: 3, replaceCamp: true, ...o});
const v3 = (name, o) => ({slug: '_' + name, note: `LOOK V3 test scene ${name} (engine/fixtures/look3/make-look3.js)`, ...base, lookV3: true, ...o});
const scenes = {
  'look3-day': v3('look3-day', {look4: 'v3Day', fx3: [fire()], outlineStrip: true, shots: [campShot]}),
  'look3-hook': v3('look3-hook', {look4: 'v3Day', fx3: [fire()], shots: [{...campShot, hookLight: true}]}),
  'look3-night': v3('look3-night', {look4: 'v3ForestNight', fx3: [fire()], shots: [campShot]}),
  'look3-rain': v3('look3-rain', {look4: 'v3ForestNight', fx3: [fire({out: {at: 4.3, dur: .6}})], rain: {at: 0, dur: .01, level: 1},
    effects: [{type: 'particles', preset: 'rain', at: 0, dur: END, origin: [FX, FIRE[1] + 6, FZ + 2], area: [40, 14, 40], count: 900}, {type: 'weather', kind: 'rain', at: 0, dur: END, density: .8}], shots: [campShot]}),
  'look3-dayB': {slug: '_look3-dayB', note: 'look B twin of look3-day (cityDay2 + outline classic + faces v6 + the old cone fire)', ...base, look4: 'cityDay2', shots: [campShot]},
};
// (d) the stone head: static push shots solved from its own data (face direction = its yaw), one camper for scale, a campfire in front by night
const S7 = PLAN.landmarks['7'], HX = (S7.at[0] - PLAN.origin[0]) * PLAN.scale, HZ = (S7.at[1] - PLAN.origin[1]) * PLAN.scale, H = PLAN.wild.head, HY = g(HX, HZ) - H.sink + H.r * 1.08 - H.sink * .2;
const fd = [Math.sin(H.yaw * D2R), Math.cos(H.yaw * D2R)], side = [fd[1], -fd[0]];
const P = (k, s = 0, up = 0) => [+(HX + fd[0] * k + side[0] * s).toFixed(2), 0, +(HZ + fd[1] * k + side[1] * s).toFixed(2)];
const ground = p => [p[0], g(p[0], p[2]), p[2]];
const headFire = ground(P(H.r * .95 + 5.5, -2)), cam0 = ground(P(H.r + 17, 4)), cam1 = ground(P(H.r + 13, 2.5));
cam0[1] += 5; cam1[1] += 4; const tgt = [HX + fd[0] * H.r * .6, +(HY + H.r * .05).toFixed(2), HZ + fd[1] * H.r * .6];
const camper = ground(P(H.r * .95 + 7.5, 3.5)), cYaw = +(Math.atan2(HX - camper[0], HZ - camper[2]) / D2R).toFixed(1);
const headShots = [{id: 'HEAD', at: 0, move: 'push', size: 'wide', from: {position: cam0, target: tgt, fov: 72}, to: {position: cam1, target: tgt, fov: 70}, see: ['c1']},
  {id: 'HEADCU', at: 3, move: 'push', size: 'medium', from: {position: cam1, target: [tgt[0] - side[0] * 3, tgt[1] + 3, tgt[2] - side[1] * 3], fov: 34}, to: {position: [cam1[0] - fd[0] * 1.5, cam1[1], cam1[2] - fd[1] * 1.5], target: [tgt[0] - side[0] * 3, tgt[1] + 3, tgt[2] - side[1] * 3], fov: 32}, see: []}];
const headCast = {c1: {troupe: 'LEAD', style: 'v5', faceStyle: 'v6', origin: camper, yaw: cYaw, keys: [[0, 'idle']], faces: [[0, 'shock']]}};
const headBase = {...base, cast: headCast, end: 6, cues: undefined, heroAssets: [{name: 'slot:7:skull', hero: true, wet: .6}]};
delete headBase.cues;
scenes['look3-head-day'] = v3('look3-head-day', {...headBase, look4: 'v3Day', shots: headShots});
scenes['look3-head-fire'] = v3('look3-head-fire', {...headBase, look4: 'v3ForestNight', fx3: [{kind: 'campfire', id: 'headfire', at: [headFire[0], headFire[1] + .04, headFire[2]], scale: 1.7, seed: 5, logs: true, light: {i: 9, range: 14}}], shots: headShots});
// the 8 classic faces on one camper (day, a fixed close-up, a new face every 0.5 s)
{ const [x, z] = posOf('c2'), yaw = cast.c2.yaw, f = [Math.sin(yaw * D2R), Math.cos(yaw * D2R)], foot = at(x, z), head = [x, +(foot[1] + 3.7).toFixed(2), z];
  const cam = [+(x + f[0] * 5.2).toFixed(2), +(foot[1] + 3.8).toFixed(2), +(z + f[1] * 5.2).toFixed(2)], names = ['neutral', 'smile', 'sad_soft', 'shock', 'terrified', 'smirk', 'rage', 'deadpan'];
  scenes['look3-faces'] = v3('look3-faces', {look4: 'v3Day', end: 4, cues: undefined, cast: {c2: {...cast.c2, faces: names.map((n, i) => [i * .5, n])}}, fx3: [fire()],
    shots: [{id: 'FACES', at: 0, move: 'push', size: 'cu', from: {position: cam, target: head, fov: 30}, to: {position: cam, target: head, fov: 30}, see: ['c2']}]}); delete scenes['look3-faces'].cues; }
// the town (natural kit palette + the buildings outline class): Main Street key-art anchor, look v3 day vs look B
{ const t = {...base, end: 2, cast: {}, hero: undefined, cues: undefined, shots: [{id: 'TOWN', at: 0, move: 'push', size: 'wide', from: {position: MS.position, target: MS.target, fov: MS.fov}, to: {position: MS.position.map((v, i) => v + (MS.target[i] - v) * .04), target: MS.target, fov: MS.fov}, see: []}]}; delete t.cues; delete t.hero; delete t.cast;
  scenes['look3-town'] = v3('look3-town', {...t, look4: 'v3Day', outlineStrip: true}); delete scenes['look3-town'].cues; delete scenes['look3-town'].hero; delete scenes['look3-town'].cast;
  scenes['look3-townB'] = {slug: '_look3-townB', note: 'look B twin of look3-town', ...t, look4: 'cityDay2'}; }
for (const [k, v] of Object.entries(scenes)) writeFileSync(OUT + k + '.json', JSON.stringify(v, null, 1));
console.log(Object.keys(scenes).join(' '), {fire: FIRE, head: [HX, HY, HZ], cam0, camper});
