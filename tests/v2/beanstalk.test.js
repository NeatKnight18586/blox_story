// RIG-1 beanstalk kit (parts/beanstalk.js): the kraken arm chain stood upright at stalk scale. Pure maths only (no three).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STALK, stalkSpec, vineSpec, stalkParams, stalkJoints, stalkStill, tierFrames, leafLayout, leafPlace, vineRest, vinePoints, tipOffset, stalkSpine} from '../../parts/beanstalk.js';
import {KRAKEN, armSpec, radiusAt} from '../../parts/kraken.js';

const arm = JSON.parse(readFileSync(new URL('../../parts/kraken-arm.json', import.meta.url))), spec = stalkSpec(arm), vspec = vineSpec(arm);
const boneLens = J => J.slice(1).map((p, i) => Math.hypot(p[0] - J[i][0], p[1] - J[i][1], p[2] - J[i][2]));
const close = (a, b, e = 1e-6) => Math.abs(a - b) <= e, D = Math.PI / 180;

test('one code path: the stalk is the kraken rig chain (17 bones) at stalk scale; the kraken spec is unchanged', () => {
  assert.equal(spec.rigBones, 17); assert.equal(spec.n, 17 * STALK.scale.sub); assert.ok(close(spec.L, 1200, 1e-9)); assert.ok(close(spec.R0, 24, 1e-9));
  const k = armSpec(arm); assert.ok(close(k.L, KRAKEN.scale.lengthK * KRAKEN.scale.deckL, 1e-9)); assert.ok(close(k.R0, KRAKEN.scale.beam / 2, 1e-9));
  assert.equal(KRAKEN.scale.lengthK, 3); assert.equal(KRAKEN.mesh.rings, 720);
});
test('gentle taper: monotone, top ≈ a third of the base, never below tipR', () => {
  let prev = 1e9; for (let s = 0; s <= 1.0001; s += .01) { const r = radiusAt(spec, Math.min(1, s)); assert.ok(r <= prev + 1e-9, 'monotone at ' + s); assert.ok(r >= STALK.scale.tipR - 1e-9); prev = r; }
  const q = radiusAt(spec, .92) / spec.R0; assert.ok(q > .4 && q < .6, 'radius under the Last Floor = ' + q.toFixed(2) + ' × base');
  assert.ok(radiusAt(spec, .5) / spec.R0 > .75, 'no fast pinch in the middle');
});
test('lean 0 / 4 / 8°: vertical, tip offset ≈ L sin(lean), every tier tilts by the lean; bone lengths kept', () => {
  for (const lean of [0, 4, 8]) { const J = stalkJoints(spec, stalkStill({lean}), 0, {anchor: [12, -7], yaw: 30, ground: 2});
    assert.deepEqual(J[0].map(v => +v.toFixed(9)), [12, 2, -7]);
    boneLens(J).forEach((l, i) => assert.ok(close(l, spec.bones[i], 1e-6), 'bone ' + i));
    assert.ok(close(tipOffset(J), spec.L * Math.sin(lean * D), 1e-6), 'tip offset at ' + lean);
    const tf = tierFrames(stalkSpine(spec, J, 240)); assert.equal(tf.length, 5); for (const q of tf) assert.ok(close(q.tiltDeg, lean, .05), q.name + ' tilt ' + q.tiltDeg);
    if (lean) { const d = [J[spec.n][0] - 12, J[spec.n][2] + 7], h = Math.atan2(d[0], d[1]) / D; assert.ok(close(h, 30, 1e-6), 'leans toward yaw'); } }
});
test('bend (load at the top): the top tiers tilt more than the low ones; straighten returns to vertical', () => {
  const seq = [{preset: 'lean', t0: 0, pose: {lean: 4}}, {preset: 'bend', t0: 3}, {preset: 'straighten', t0: 8}];
  const at = t => tierFrames(stalkSpine(spec, stalkJoints(spec, seq, t), 240));
  const b = at(5.5); assert.ok(b[4].tiltDeg > b[0].tiltDeg + 8, 'top tier bows over: ' + b.map(q => q.tiltDeg.toFixed(1)));
  assert.ok(close(at(2.99)[0].tiltDeg, at(3)[0].tiltDeg, .05), 'continuous at the segment start');
  const s = at(20); for (const q of s) assert.ok(q.tiltDeg < .5, 'straight again: ' + q.tiltDeg);
});
test('motion presets are data; pure in t (same t → same joints, any call order); sway = a few studs at the top', () => {
  for (const k of ['rest', 'still', 'lean', 'sway', 'bend', 'straighten']) assert.ok(STALK.motion[k]?.to, k);
  const seq = [{preset: 'sway', t0: -10}], a = stalkJoints(spec, seq, 3.7), _ = stalkJoints(spec, seq, 9.1), b = stalkJoints(spec, seq, 3.7);
  assert.deepEqual(a, b);
  let mx = 0; for (let t = 0; t < 10; t += .25) mx = Math.max(mx, tipOffset(stalkJoints(spec, seq, t))); assert.ok(mx > .5 && mx < 12, 'wind sway at the top = ' + mx.toFixed(2) + ' studs');
  assert.throws(() => stalkParams([{preset: 'nope', t0: 0}], 0), /unknown motion preset nope/);
  assert.equal(stalkParams([{preset: 'lean', t0: 0, pose: {lean: 7}}], 1).lean, 7);
});
test('leaves: the first leaf near the ground, one big leaf just under each tier, small leaves between, on the bark', () => {
  const L = leafLayout(spec); assert.equal(L.filter(l => l.big).length, 1 + STALK.tiers.length); assert.equal(L.length, 1 + STALK.tiers.length * (STALK.leaves.perGap + 1));
  assert.ok(L[0].big && L[0].s * spec.L < 8, 'first leaf barely off the ground');
  for (const q of STALK.tiers) assert.ok(L.some(l => l.big && q.s - l.s > 0 && q.s - l.s < .03), 'big leaf under ' + q.name);
  const J = stalkJoints(spec, stalkStill({lean: 8}), 0), F = stalkSpine(spec, J, 300);
  for (const l of L) { const P = leafPlace(spec, F, l), c = F[Math.round(l.s * 299)].c, d = Math.hypot(...P.p.map((v, i) => v - c[i])); assert.ok(Math.abs(d - radiusAt(spec, l.s)) < radiusAt(spec, l.s) * .12 + .3, 'leaf on the bark at s ' + l.s.toFixed(3));
    assert.ok(P.out[1] > 0, 'blade lifted'); }
});
test('vine: kraken helixJoints round the stalk, 5–12 turns, rides the posed stalk outside the bark', () => {
  const R = vineRest(spec, vspec); let turns = 0; for (let i = 1; i < R.length; i++) { let d = R[i].th - R[i - 1].th; d = (d + 3 * Math.PI) % (2 * Math.PI) - Math.PI; turns += d / (2 * Math.PI); }
  assert.ok(Math.abs(turns) > 5 && Math.abs(turns) < 12, 'turns ' + turns.toFixed(2)); assert.ok(R[R.length - 1].s > .9 && R[R.length - 1].s <= STALK.vine.stopS);
  for (const lean of [0, 8]) { const J = stalkJoints(spec, stalkStill({lean}), 0), F = stalkSpine(spec, J, 300), V = vinePoints(spec, vspec, F, R);
    for (const v of V) { const c = F[Math.round(v.s * 299)].c, d = Math.hypot(...v.p.map((x, i) => x - c[i])), r = radiusAt(spec, v.s); assert.ok(d > r * .9 && d < r * 1.15 + 2, 'vine hugs the bark at s ' + v.s.toFixed(3) + ' lean ' + lean); } }
});
test('frames: defined on a perfectly straight stalk, orthonormal, and the same θ faces the same way at lean 0 and 4°', () => {
  const F0 = stalkSpine(spec, stalkJoints(spec, stalkStill({lean: 0}), 0), 120), F4 = stalkSpine(spec, stalkJoints(spec, stalkStill({lean: 4}), 0), 120);
  for (const f of [...F0, ...F4]) { const l = Math.hypot(...f.n), d = f.n[0] * f.t[0] + f.n[1] * f.t[1] + f.n[2] * f.t[2]; assert.ok(close(l, 1, 1e-9) && Math.abs(d) < 1e-9); }
  for (let i = 0; i < 120; i += 17) assert.ok(F0[i].n[0] * F4[i].n[0] + F0[i].n[1] * F4[i].n[1] + F0[i].n[2] * F4[i].n[2] > .99, 'θ = 0 keeps its heading at ring ' + i);
});
