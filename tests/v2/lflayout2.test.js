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
test('REEL v2D: a cast-only beat keeps the punch in force (no cut, no zoom-out); a new camera resets it', () => {
  const m = {words: 'So wherever you stop that is you for life'.split(' ').map((w, i) => ({w, n: w.toLowerCase().replace(/[^a-z]/g, ''), t: i}))};
  const B = beatsOf(shot(1, '', [{word: 'wherever', punch: .45, cast: {hero: {face: 'scared'}}}, {word: 'stop', cast: {hero: {face: 'sad'}}}, {word: 'that', camera: {pos: [1, 1, 1], look: [0, 0, 0], fov: 50}}, {word: 'for', cast: {hero: {face: 'smile'}}}, {word: 'life', punch: .2}]), m);
  assert.deepEqual(B.map(b => [b.word, b.cut, +b.fovK.toFixed(2)]), [['WHEREVER', true, .55], ['STOP', false, .55], ['THAT', true, 1], ['FOR', false, 1], ['LIFE', true, .8]]);
  assert.equal(B[1].cast[0].face, 'sad'); assert.equal(B[1].cam.vfov, B[0].cam.vfov);
});
test('v1 boards are unchanged (no v2 flag: no beats, the v1 cut list)', () => {
  const v1 = JSON.parse(readFileSync('stories/last-floor/board/layout.json', 'utf8')), c = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8'));
  const {spec, errors} = layoutSpecLF(v1, c); assert.deepEqual(errors, []); assert.equal(spec.shots.length, 56); assert.ok(!spec.shots.some(s => s.lay.beat));
});
test('board v2 (layout2.json): 45 setups -> 86 clay frames, every beat word spoken', () => {
  const v2 = JSON.parse(readFileSync('stories/last-floor/board/layout2.json', 'utf8')), c = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8'));
  const {spec, errors} = layoutSpecLF(v2, c, {clay: true}); assert.deepEqual(errors, []); assert.equal(spec.shots.length, 86); assert.equal(new Set(spec.shots.map(s => s.lay.n)).size, 45);
});
// CLAY v2b (opt-in): clayHooks = clay renders the hook tiles 1-3 + the v2 bookend 45 (R1a); hideNear rides on every cut; v1 / default clay unchanged
test('clayHooks: hook shots + the v2 bookend use the approved tiles on their pages; hideNear is opt-in', async () => {
  const {hookOf, HOOK_V2} = await import('../../engine/lflayout.js');
  assert.equal(hookOf(45, false), null); assert.equal(hookOf(45, true).tile, 'R1a'); assert.equal(hookOf(2, false).tile, 'R2b'); assert.equal(HOOK_V2[45].loc, 'lfbBase');
  const c2 = {duration: 20, lines: [{words: 'one two three four five six seven eight nine ten'.split(' ').map((w, i) => ({w, start: i, end: i + .8}))}]};
  const lay = {v2: true, shots: [shot(1, 'one two', [{word: 'two', punch: .15}]), shot(2, 'three four', [{word: 'four', camera: {pos: [1, 2, -6], look: [0, 2, 0], fov: 60}}]), shot(45, 'five six', [])]};
  const off = layoutSpecLF(lay, c2, {clay: true}).spec, on = layoutSpecLF(lay, c2, {clay: true, clayHooks: true, hideNear: 6}).spec;
  assert.ok(off.shots.every(s => !s.lay.hook && s.lay.hideNear == null));
  assert.deepEqual(on.shots.map(s => [s.id, s.loc, s.lay.hook, !!s.lay.bookend]), [['S01a', 'lfbBase', 'R1a', false], ['S01b', 'lfbBase', 'R1a', false], ['S02a', 'lfbBase', 'R2b', false], ['S02b', 'lfbBase', null, false], ['S45', 'lfbBase', 'R1a', true]]);
  assert.ok(on.shots.every(s => s.lay.hideNear === 6));
  const reel1 = layoutSpecLF({shots: lay.shots}, c2, {}).spec; assert.ok(!reel1.shots.some(s => s.lay.bookend));   // v1 boards: no bookend mapping
});
// REEL v2 (opt-in BRIEF flags `board: layout2`, `hideNear: 6`): brief2spec reads board/layout2.json, hide-near on every cut, each beat held to its own boxes
test('brief2spec board: layout2 = 86 spec shots = 83 cuts + 3 cast-only beats, hideNear 6, beat expects from layout2-beat-expect.json; default stays layout.json', async () => {
  const {briefToSpec} = await import('../../scripts/v2/brief2spec.js');
  const c = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8')), BE = JSON.parse(readFileSync('stories/last-floor/board/layout2-beat-expect.json', 'utf8'));
  const r = briefToSpec({flags: {preset: 'lastfloor', camera: 'layout', board: 'layout2', hideNear: 6}}, c, {}, {slug: 'last-floor'});
  assert.deepEqual(r.errors, []); assert.equal(r.spec.shots.length, 86); assert.equal(r.spec.shots.filter(s => s.lay.cut !== false).length, 83); assert.ok(r.spec.shots.every(s => s.lay.hideNear === 6 && s.lay.clear === 40));
  const b = r.spec.shots.find(s => s.id === 'S04c'); assert.equal(b.lay.expectFrom, 'beat'); assert.deepEqual(b.lay.expect, BE['4|2']);
  const v1 = briefToSpec({flags: {preset: 'lastfloor', camera: 'layout'}}, c, {}, {slug: 'last-floor'}); assert.ok(v1.spec.shots.length > 0 && !v1.spec.board); assert.ok(v1.spec.shots.every(s => s.lay.hideNear == null));
});
// REEL v2B (opt-in): BRIEF `townFaces` -> lay.townFaces on every cut; a beat `key` keeps only those ids' boxes (41 FIRST: Crest only)
test('townFaces flag + beat key in layout2-beat-expect.json', async () => {
  const {briefToSpec} = await import('../../scripts/v2/brief2spec.js');
  const c = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8')), BE = JSON.parse(readFileSync('stories/last-floor/board/layout2-beat-expect.json', 'utf8'));
  const on = briefToSpec({flags: {preset: 'lastfloor', camera: 'layout', board: 'layout2', townFaces: 'true'}}, c, {}, {slug: 'last-floor'}).spec; assert.ok(on.shots.every(s => s.lay.townFaces === true));
  const off = briefToSpec({flags: {preset: 'lastfloor', camera: 'layout', board: 'layout2'}}, c, {}, {slug: 'last-floor'}).spec; assert.ok(off.shots.every(s => s.lay.townFaces == null));
  assert.deepEqual(BE['41|1'].map(e => e.id), ['hero', 'crest']); assert.deepEqual(BE['41|2'].map(e => e.id), ['hero', 'crest']);   // REEL v2D: 41 FIRST / TOOK = punches on the two-shot (no key)
});
// REEL v2C (opt-in): layout expectFix moves the named cut's box (S05a, S05b, S06b); a beat `key: []` gates no id (4 WHEREVER / LIFE)
test('expectFix boxes + empty beat key', async () => {
  const {briefToSpec} = await import('../../scripts/v2/brief2spec.js');
  const c = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8')), L = JSON.parse(readFileSync('stories/last-floor/board/layout2.json', 'utf8')), BE = JSON.parse(readFileSync('stories/last-floor/board/layout2-beat-expect.json', 'utf8'));
  const sp = briefToSpec({flags: {preset: 'lastfloor', camera: 'layout', board: 'layout2', hideNear: 6}}, c, {}, {slug: 'last-floor'}).spec;
  for (const id of ['S05a', 'S05b', 'S06b']) { const s = sp.shots.find(q => q.id === id), e = s.lay.expect.find(x => x.id === 'town'); assert.deepEqual(e.box, L.expectFix[id].town); assert.equal(e.fixed, 'expectFix'); }
  assert.ok(sp.shots.find(q => q.id === 'S06a').lay.expect.every(x => !x.fixed));
  assert.deepEqual(BE['4|4'].map(e => e.id), ['new13']); assert.deepEqual(BE['4|5'], BE['4|4']); assert.equal(sp.shots.find(q => q.id === 'S04f').lay.cut, false);   // REEL v2D: WHEREVER = 45 % punch on the kid; LIFE = cast only, the punch held
});
