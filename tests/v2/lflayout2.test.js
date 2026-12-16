// npm run v2:test — LAYOUT v2 (THE LAST FLOOR, CLAY v2): the board's beats -> cuts (engine/lflayout.js beatsOf / layoutSpecLF, pure, opt-in by layout.v2 + beats)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {layoutSpecLF, beatsOf, applyCast, camOf} from '../../engine/lflayout.js';

const cues = {duration: 10, lines: [{words: 'The whole town climbed down. Everyone but Crest.'.split(' ').map((w, i) => ({w, start: i, end: i + .8}))}]};
const cam = {pos: [0, 2, -10], look: [0, 2, 0], vfov: 70, roll: 0}, cast = [{who: 'hero', pos: [0, 0, 0], yaw: 0, scale: 1, pose: 'stand', face: 'open'}, {who: 'crest', pos: [2, 0, 0], yaw: 180, scale: 1, pose: 'stand', face: 'sad'}];
const shot = (n, vo, beats, extra = {}) => ({shot: n, scene: 'RT', size: 'WS', move: 'push in', vo, cast, props: [], camera: cam, beats, cuts: '', note: '', ...extra});
test('board shots covering PART of a line match by contiguous words; beats cut on their words', () => {
  const lay = {v2: true, shots: [shot(39, 'The whole town climbed down.', [{word: 'climbed', punch: .2}]), shot(40, 'Everyone but Crest.', [{word: 'crest', camera: {pos: [1, 2, -6], look: [2, 2, 0], fov: 60}, cast: {crest: {face: 'smile', yaw: 90}}}], {giant: 'wave'})]};
  const {spec, errors} = layoutSpecLF(lay, cues, {clay: true}); assert.deepEqual(errors, []);
  assert.deepEqual(spec.shots.map(s => [s.id, s.at]), [['S39a', 0], ['S39b', 3], ['S40a', 5], ['S40b', 7]]);
  const b = spec.shots[1].lay; assert.equal(b.kind, 'punch'); assert.equal(b.fovK, .8); assert.deepEqual(b.cam, camOf(cam));
  const c = spec.shots[3].lay; assert.equal(c.kind, 'cam'); assert.equal(c.cam.vfov, 60); assert.equal(c.cast.find(x => x.who === 'crest').face, 'smile'); assert.equal(c.cast.find(x => x.who === 'crest').yaw, 90); assert.equal(c.giant, 'wave');
  assert.equal(spec.shots[2].lay.cast.find(x => x.who === 'crest').face, 'sad');   // the base cut keeps the board cast
});
test('cast changes are cumulative; a cast-only beat is not a camera cut; a punch narrows the CURRENT camera', () => {
  const m = {words: 'The whole town climbed down.'.split(' ').map((w, i) => ({w, n: w.toLowerCase().replace(/[^a-z]/g, ''), t: i}))};
  const B = beatsOf(shot(1, '', [{word: 'whole', cast: {hero: {face: 'smile'}}}, {word: 'town', camera: {pos: [1, 1, 1], look: [0, 0, 0], fov: 50}}, {word: 'down', punch: .15, cast: {hero: {pose: 'wave'}}}]), m);
  assert.deepEqual(B.map(b => [b.kind, b.cut]), [['pose', false], ['cam', true], ['punch', true]]);
  assert.equal(B[2].cam.vfov, 50); assert.equal(B[2].fovK, .85); assert.equal(B[2].cast[0].face, 'smile'); assert.equal(B[2].cast[0].pose, 'wave');
  const err = []; beatsOf(shot(1, '', [{word: 'nope'}]), m, err); assert.equal(err.length, 1);
  assert.deepEqual(applyCast(cast, null), cast);
});
test('v1 boards are unchanged (no v2 flag: no beats, the v1 cut list)', () => {
  const v1 = JSON.parse(readFileSync('stories/last-floor/board/layout.json', 'utf8')), c = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8'));
  const {spec, errors} = layoutSpecLF(v1, c); assert.deepEqual(errors, []); assert.equal(spec.shots.length, 56); assert.ok(!spec.shots.some(s => s.lay.beat));
});
test('board v2 (layout2.json): 45 setups -> 82 clay frames, every beat word spoken', () => {
  const v2 = JSON.parse(readFileSync('stories/last-floor/board/layout2.json', 'utf8')), c = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8'));
  const {spec, errors} = layoutSpecLF(v2, c, {clay: true}); assert.deepEqual(errors, []); assert.equal(spec.shots.length, 82); assert.equal(new Set(spec.shots.map(s => s.lay.n)).size, 45);
});
