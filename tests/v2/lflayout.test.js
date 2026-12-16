// tests/v2/lflayout.test.js — the BOARD REEL layout mode (engine/lflayout.js): the rigid board -> engine transform, the cut list from the board + cues (pure)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {toEngine, fromEngine, yawEngine, camAt, punchesOf, layoutSpecLF, matchShots, flatWords} from '../../engine/lflayout.js';
test('board -> engine is a proper rotation + translation (round trip, -z -> az, yaw)', () => {
  const A = {o: [10, 240, -5], az: 145.6};
  for (const p of [[0, 0, -235], [245.75, 0, -172.07], [-3, 7.2, 40]]) assert.deepEqual(fromEngine(A, toEngine(A, p)).map(v => +v.toFixed(3) + 0), p.map(v => +v.toFixed(3) + 0));
  const q = toEngine(A, [0, 0, -100]); assert.ok(Math.abs(Math.atan2(q[0] - 10, q[2] + 5) * 180 / Math.PI - 145.6) < 1e-3);   // board -z points to az
  assert.equal(yawEngine(A, 180), 145.6);   // facing board -z = facing az
  const a = toEngine(A, [1, 0, 0]), b = toEngine(A, [0, 0, 1]), o = A.o, ex = [a[0] - o[0], a[2] - o[2]], nz = [b[0] - o[0], b[2] - o[2]];
  assert.ok(Math.abs(Math.abs(ex[0] * nz[1] - ex[1] * nz[0]) - 1) < 1e-3);   // orthonormal in the ground plane
});
test('punch parsing + camera moves', () => {
  assert.deepEqual(punchesOf('punch 15% on "CLIMB"'), [{word: 'CLIMB', pct: .15}]);
  assert.deepEqual(punchesOf('punch on "TILTED" and "OFF"').map(p => [p.word, +p.pct.toFixed(2)]), [['TILTED', .15], ['OFF', .3]]);
  const c = {pos: [0, 0, 0], look: [0, 0, 100], vfov: 40, roll: 0};
  assert.deepEqual(camAt(c, 'push in', 0).pos, [0, 0, 0]); assert.ok(Math.abs(camAt(c, 'push in', 1).pos[2] - 8) < 1e-9);
  assert.ok(camAt(c, 'static', .5, {fovK: .85}).vfov < 40);
});
test('the board + the real cues -> one spec shot per cut, cuts on their CAPS words', () => {
  const L = JSON.parse(readFileSync('stories/last-floor/board/layout.json', 'utf8')), C = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8'));
  const M = matchShots(L.shots, flatWords(C)); assert.equal(M.filter(m => m.error).length, 0);
  const {spec, errors} = layoutSpecLF(L, C); assert.deepEqual(errors, []);
  assert.equal(new Set(spec.shots.map(s => s.lay.n)).size, 44); assert.equal(spec.camera, 'layout');
  for (let i = 1; i < spec.shots.length; i++) assert.ok(spec.shots[i].at > spec.shots[i - 1].at);
  const climb = spec.shots.find(s => s.id === 'S01b'), w = flatWords(C).find(x => x.n === 'climb'); assert.equal(climb.at, +w.start.toFixed(3));
});
