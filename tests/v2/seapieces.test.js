// tests/v2/seapieces.test.js — the PURE half of parts/seapieces.js (hook pieces): drift / slack are pure in t, poses keep the R6 joint set intact, the lie pose is one rigid root pitch
import test from 'node:test';
import assert from 'node:assert/strict';
import {driftK, driftOffset, dropK, ropeSlackAt, cheerPose, tugPose, holdPose, tiePose, liePose, PRESETS} from '../../parts/seapieces.js';

const D = {t0: 1, dur: 6, dist: 170, release: .3};
test('drift: starts at rest, ends at the full distance, monotone, pure in t', () => {
  assert.equal(driftK(0, D), 0); assert.equal(driftK(1, D), 0); assert.ok(Math.abs(driftK(7, D) - 1) < 1e-9);
  let prev = -1; for (let t = 0; t <= 8; t += .25) { const k = driftK(t, D); assert.ok(k >= prev - 1e-12); prev = k; assert.equal(driftK(t, D), driftK(t, D)); }
  const o = driftOffset(7, D, [0, 1]); assert.deepEqual(o.map(x => +x.toFixed(6)), [0, 0, 170]);
});
test('slack: the tie holds taut until `release`, then goes fully slack', () => {
  assert.equal(ropeSlackAt(1, D), 0); assert.equal(dropK(1.5, D), 0); assert.ok(ropeSlackAt(7, D) > .99); assert.ok(dropK(4, D) > 0 && dropK(4, D) < 1);
});
const JOINTS = ['head', 'leftShoulder', 'rightShoulder', 'leftHip', 'rightHip'];
test('poses: every pose carries exactly the R6 joint set (no joint dropped, finite numbers), pure in t', () => {
  for (const f of [t => cheerPose(t, .3), tugPose, holdPose, t => tiePose(t, .2), liePose]) for (const t of [0, .4, 1.7, 9.1]) { const s = f(t); assert.deepEqual(Object.keys(s.pivots).sort(), [...JOINTS].sort());
    for (const j of JOINTS) assert.ok(s.pivots[j].length === 3 && s.pivots[j].every(Number.isFinite)); assert.deepEqual(f(t), f(t)); }
});
test('cheer: arms up, small jumps (dy >= 0, <= .6), phases differ per actor', () => {
  for (let t = 0; t < 3; t += .1) { const s = cheerPose(t, .2); assert.ok(s.root.dy >= 0 && s.root.dy <= .6); assert.ok(s.pivots.leftShoulder[0] < -2.4 && s.pivots.rightShoulder[0] < -2.4, 'arms above the head'); }
  assert.notDeepEqual(cheerPose(.3, 0).root, cheerPose(.3, .3).root);
});
test('lie: ONE rigid root pitch of -90° (joints untouched = small relaxed angles only)', () => {
  const s = liePose(0); assert.ok(Math.abs(s.root.lean + Math.PI / 2) < 1e-9); assert.equal(s.root.roll, 0); for (const j of JOINTS) assert.ok(s.pivots[j].every(a => Math.abs(a) < .5), j + ' stays within a relaxed angle');
});
test('presets: every hook piece has a data preset', () => { for (const k of ['drift', 'handRope', 'toddler', 'cheer', 'blind', 'hammock']) assert.ok(PRESETS[k], k); });
