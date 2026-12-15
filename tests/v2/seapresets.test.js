// SEA-ROPE REEL presets (engine/seapresets.js): the 5 golden deck cameras keep their saved numbers, the spectacle cameras + deck location are registered, the verb → clip map is honest.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GOLDEN_IDS, SPECTACLE, DECK, goldenTemplates, presetOf, marksFor, trackFor, clipOf, NO_CLIP, VERB_CLIP, ACT} from '../../engine/seapresets.js';
const golden = JSON.parse(readFileSync('tests/v2/golden-shots.json', 'utf8')), sets = JSON.parse(readFileSync('stories/sea-rope/sets.json', 'utf8')), frames = sets.sets[0].frames;
const T = goldenTemplates(golden, frames);

test('the 5 golden shots are camera templates with their saved numbers', () => {
  assert.deepEqual(Object.keys(T).sort(), [...GOLDEN_IDS].sort());
  for (const id of GOLDEN_IDS) {
    const g = golden.shots.find(s => s.id === id), f = frames.find(q => q.id === id);
    assert.deepEqual(T[id].params, g.spec.params, id + ' params'); assert.equal(T[id].yaw, g.spec.yaw); assert.equal(T[id].setup, g.spec.setup);
    assert.deepEqual(T[id].camera, g.camera, id + ' saved camera');
    // the set frame of the same id carries the SAME screen numbers (the render path composes from them)
    assert.deepEqual(f.spec, g.spec.params, id + ' sets.json frame spec = golden spec'); assert.equal(f.yaw, g.spec.yaw, id + ' yaw');
    assert.equal(T[id].n, g.spec.subjects.length);
  }
});
test('spectacle cameras: fleet H4 F3 D5 R8, kraken D1 M1 E1, dive B2, whirlpool F11', () => {
  for (const n of ['H4', 'F3', 'D5', 'R8', 'D1', 'M1', 'E1', 'B2', 'F11']) assert.ok(SPECTACLE[n], n);
  assert.deepEqual(['H4', 'F3', 'D5', 'R8'].map(n => SPECTACLE[n].world), ['fleet', 'fleet', 'fleet', 'fleet']);
  assert.deepEqual(['D1', 'M1', 'E1'].map(n => SPECTACLE[n].world), ['kraken', 'kraken', 'kraken']);
  assert.equal(SPECTACLE.B2.world, 'under'); assert.equal(SPECTACLE.F11.world, 'whirl');
  assert.equal(presetOf('DS-B', T).kind, 'golden'); assert.equal(presetOf('H4', T).kind, 'spectacle'); assert.equal(presetOf('nope', T), null);
});
test('deck location: actors + marks; marksFor puts the subject on its mark and the others off the patch centre', () => {
  assert.deepEqual(DECK.actors, ['HERO', 'SISTER', 'KNOTMASTER', 'CREW01']);
  const one = marksFor(['SISTER'], T['DS-Ad']); assert.deepEqual(one.SISTER, {a: 0, b: 0, turn: 0}); assert.equal(Object.keys(one).length, 4);
  for (const id of ['HERO', 'KNOTMASTER', 'CREW01']) assert.ok(Math.abs(one[id].a) >= 5, id + ' stands clear of the subject');
  const two = marksFor(['HERO', 'SISTER'], T['DS-B']); assert.deepEqual(two.HERO, {a: -1.65, b: 0, turn: 30}); assert.deepEqual(two.SISTER, {a: 1.65, b: 0.3, turn: -30});
  assert.deepEqual(marksFor(['HERO'], T['DS-C'], {CREW01: {a: 1, b: 2}}).CREW01, {a: 1, b: 2, turn: 0});
});
test('verbs: acting6 names with a clip map to animlib names, the rest are named as missing (never mapped to a look-alike)', () => {
  assert.equal(clipOf('point'), 'rbx_point'); assert.equal(clipOf('tug_pull'), 'pull_rope'); assert.equal(clipOf('wave'), 'rbx_wave');
  for (const v of NO_CLIP) assert.equal(clipOf(v), null, v);
  const lib = JSON.parse(readFileSync('data/animlib.json', 'utf8')), have = new Set([...Object.values(lib.roblox), ...Object.keys(lib.authored)]);
  for (const c of new Set(Object.values(VERB_CLIP))) assert.ok(have.has(c), 'animlib has ' + c);
  const tr = trackFor([{t: 2, clip: 'rbx_wave'}, {t: 0.05, clip: 'rbx_point'}]);
  assert.deepEqual(tr[0], [0, 'rbx_idle']); assert.equal(tr[1][1], 'rbx_point'); assert.ok(tr[1][0] >= .05); assert.equal(tr.at(-1)[1], 'rbx_idle'); assert.equal(tr.at(-1)[0], +(2 - ACT.lead + ACT.hold).toFixed(3));
});
