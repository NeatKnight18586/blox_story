// R2b2 WALK FIX — pure logic (no Roblox file needed: a synthetic R6 KeyframeSequence-shaped walk, D6)
import test from 'node:test';
import assert from 'node:assert/strict';
import {poseEase, endWarp, rbxRegistry, rbxPose, rbxPose2, gait, HIP_MAX, keyTable} from '../../engine/rbxclips.js';
import {continuity, framesOf, judge} from '../../scripts/v2/smoothgate.js';
import {lowestR6, lowestSoftR6, r6FromChannelsJ} from '../../engine/r6.js';
import {sampleClips, CLIPS} from '../../engine/r6clips.js';

const rotZ = deg => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [0, 0, 0, c, -s, 0, s, c, 0, 0, 0, 1]; };
// a 0.8 s loop, 31.25 Hz keys: hips ±70° (classic Roblox legs swing about the joint z), arms opposite ±50°
function synthWalk(A = 70) { const n = 25, L = .8, times = [], tr = {'Left Leg': [], 'Right Leg': [], 'Left Arm': [], 'Right Arm': [], Torso: [], Head: []};
  for (let i = 0; i <= n; i++) { const t = i * L / n, s = Math.sin(2 * Math.PI * t / L); times.push(t);
    tr['Left Leg'].push(rotZ(A * s)); tr['Right Leg'].push(rotZ(A * s)); tr['Left Arm'].push(rotZ(-50 * s)); tr['Right Arm'].push(rotZ(-50 * s)); tr.Torso.push(rotZ(0)); tr.Head.push(rotZ(0)); }
  return {length: L, loop: true, times, tracks: tr}; }
const idleClip = () => ({length: 1, loop: true, times: [0, .5, 1], tracks: {Torso: [rotZ(0), rotZ(0), rotZ(0)]}});
const PLAY = {rbx_idle: {tse: 'idle'}, rbx_walk: {tse: 'walk'}};
const src = () => ({tse: {walk: synthWalk(), idle: idleClip()}});

test('poseEase: endpoints, Constant holds, legacy Cubic In = CubicV2 Out', () => {
  for (const st of ['Linear', 'Cubic', 'CubicV2', 'Elastic', 'Bounce']) for (const d of ['In', 'Out', 'InOut']) { assert.ok(Math.abs(poseEase(st, d, 0)) < 1e-9); assert.ok(Math.abs(poseEase(st, d, 1) - 1) < 1e-9); }
  assert.equal(poseEase('Constant', 'In', .99), 0); assert.equal(poseEase(1, 0, 1), 1);
  assert.ok(Math.abs(poseEase('Cubic', 'In', .3) - poseEase('CubicV2', 'Out', .3)) < 1e-12);
  assert.ok(poseEase(5, 0, .3) < .3 && poseEase(5, 1, .3) > .3);   // enum numbers: CubicV2 In slow start, Out fast start
});
test('endWarp: continuous, slows to a stop on the last key', () => {
  const L = 1, e = 1e-4; assert.equal(endWarp(.5, L), .5); assert.ok(Math.abs(endWarp(L + 1, L) - L) < 1e-12);
  const v = t => (endWarp(t + e, L) - endWarp(t - e, L)) / (2 * e); assert.ok(Math.abs(v(.85) - 1) < 1e-3); assert.ok(v(1.149) < .01);
});
test('continuity: a sine passes, a pop and a dead stop fail', () => {
  const sine = Array.from({length: 120}, (_, i) => [10 * Math.cos(i / 6), 0, 0]); assert.ok(continuity(sine, .35).worst <= 1);
  const pop = sine.map((v, i) => (i === 60 ? [v[0] + 8, 0, 0] : v)); assert.ok(continuity(pop, .35).worst > 1);
  const stop = Array.from({length: 120}, (_, i) => [i < 60 ? 5 : 0, 0, 0]); assert.ok(continuity(stop, .35).worst > 1);
});
test('C1 plant: never below the exact lowest point, lifts at most 3k/4', () => {
  for (const x of [-60, -20, 0, 25, 70]) { const s = r6FromChannelsJ({'root.lean': 0, 'root.roll': 0, 'root.yaw': 0, 'root.dy': 0, 'root.cy': 2, 'leftHip.x': x, 'rightHip.x': -x}, 'adult_m', {plant: false});
    assert.ok(lowestSoftR6(s) <= lowestR6(s) + 1e-12); assert.ok(lowestR6(s) - lowestSoftR6(s) <= .75 * .07 + 1e-9); }
});
test('the default registry is unchanged (R2b2 is opt-in)', () => {
  const a = rbxRegistry(src(), PLAY), c = synthWalk();
  assert.equal(a._r2b2, undefined); assert.deepEqual(a.rbx_walk.fn(.3), rbxPose(c, .3 * c.length));
  const s = sampleClips([[0, 'idle'], [.3, 'walk']], .5, {seed: 2}).sample; assert.ok(s.root && !('soft' in s));
});
test('R2b2 walk: root mapping table, hips capped at HIP_MAX by the track weight, smooth gait with a stop on a foot plant', () => {
  const reg = rbxRegistry(src(), PLAY, {r2b2: true}), w = reg.rbx_walk;
  assert.ok(keyTable(synthWalk()).every(r => Math.abs(r.ours.lean) < 1e-6 && Math.abs(r.ours.yaw) < 1e-6));   // a still RootJoint converts to an upright root
  assert.ok(w.weight < 1); let hip = 0; for (let i = 0; i < 80; i++) { const p = w.fn(i / 80); hip = Math.max(hip, Math.abs(p.lH[0]), Math.abs(p.rH[0])); } assert.ok(hip <= HIP_MAX + .5, 'hip ' + hip);
  const g = gait(reg, 'rbx_walk', {t0: .2, t1: 2}); assert.ok(g.Td > .2 && g.Td < .46 && g.tStop > 1.6 && g.tStop < 2.4);
  const e = 1e-3; assert.ok(Math.abs(g.phase(g.tStop - e) - g.phase(g.tStop)) < 1e-4);   // phase speed → 0 at the stop (no dead stop)
  const fr = framesOf(reg, [[0, 'rbx_idle'], ...g.items], g.tStop + .8, g.travel), j = judge(fr); assert.ok(j.pass, JSON.stringify({worst: j.worst, root: j.rootVel}));
  assert.ok(j.rootMaxDeg <= 4); assert.ok(j.belowCm >= -.5);
  assert.ok(Math.abs(rbxPose2(synthWalk(), .1).lH[0]) > 0);
});
