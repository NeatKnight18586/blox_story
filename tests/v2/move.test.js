// tests/v2/move.test.js — R2b MOVEMENT (pure; no Roblox file needed, D6): rbxclips conversion on a synthetic Motor6D clip, spring shape,
// story-pose restraint, crowd cap (≤ 10 % moving), visemes from cues word timings, R6 joints on every spring pose frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rbxPose, rbxRegistry} from '../../engine/rbxclips.js';
import {springShape, springStep, samplePerformance, POSE_NAMES, restraint, crowdTracks, movingAt} from '../../engine/spring6.js';
import {visemeTrack, minHoldFrames, wordVisemes, VISEMES} from '../../engine/visemes6.js';
import {jointGaps, limbPenetration, JOINT_GAP, JOINT_PEN} from '../../engine/r6.js';

const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], Rz = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
const clip = (tracks, times = [0, 1]) => ({length: times.at(-1), loop: false, times, tracks});
test('rbxclips: Roblox Right Arm Transform Rz(+90°) = the arm forward, on our −X pivot (lS x = −90)', () => {
  const p = rbxPose(clip({'Right Arm': [[0, 0, 0, ...Rz(Math.PI / 2)], [0, 0, 0, ...Rz(Math.PI / 2)]], Torso: [[0, 0, 0, ...I], null]}), .5);
  assert.ok(Math.abs(p.lS[0] + 90) < 1e-6, JSON.stringify(p.lS)); assert.deepEqual(p.rS, [0, 0, 0]); assert.ok(Math.abs(p.lean) < 1e-9);
});
test('rbxclips: Left Leg Rz(+30°) swings our right hip the same way the Right Leg Rz(+30°) swings the left hip, opposite sign', () => {
  const a = rbxPose(clip({'Right Leg': [[0, 0, 0, ...Rz(.5)], null], 'Left Leg': [[0, 0, 0, ...Rz(.5)], null]}), 0);
  assert.ok(Math.abs(a.lH[0] + a.rH[0]) < 1e-9 && Math.abs(a.lH[0]) > 20);
});
test('rbxclips: missing keys are filled and the registry names our clips', () => {
  const c = {length: 1, loop: true, times: [0, .5, 1], tracks: {'Right Arm': [[0, 0, 0, ...I], null, [0, 0, 0, ...Rz(1)]]}};
  const reg = rbxRegistry({tse: {idle: c, wave: c}}, {rbx_idle: {tse: 'idle'}, rbx_wave: {tse: 'wave'}, rbx_x: {tse: 'none'}});
  assert.ok(reg.rbx_idle.loop && reg.rbx_wave && !reg.rbx_x); assert.ok(Math.abs(rbxPose(c, .5).lS[0] + 28.65) < .1);
});
test('spring: reaches the pose in 2–3 frames, overshoots ~10 %, settles by 6–9 frames', () => {
  const s = springShape(); assert.ok(s.reach >= 2 && s.reach <= 3, s.reach); assert.ok(s.peak > 1.08 && s.peak < 1.12, s.peak); assert.ok(s.settle <= 8, s.settle); assert.equal(springStep(9), 1);
});
test('spring poses: R6 joints PASS on every frame of every pose (60 fps snap + hold + release)', () => {
  let gap = 0, pen = 0;
  for (const name of POSE_NAMES) for (let f = 0; f < 90; f++) { const s = samplePerformance({clips: [[0, 'idle']], poses: [[.1, name], [.9, null]]}, f / 60, {seed: 4}).sample;
    gap = Math.max(gap, ...Object.values(jointGaps(s))); pen = Math.max(pen, limbPenetration(s).max); }
  assert.ok(gap <= JOINT_GAP, 'gap ' + gap); assert.ok(pen <= JOINT_PEN, 'pen ' + pen);
});
test('restraint: one pose per line, body mostly holding', () => {
  const cues = {lines: [{line: 1, start: 0, end: 3, words: [{w: 'look', start: .5, end: .8}]}, {line: 2, start: 3, end: 6, words: [{w: 'there', start: 4, end: 4.4}]}]};
  assert.ok(restraint([[{word: 'look'}, 'point'], [{word: 'there'}, 'shrug']], cues).pass);
  assert.ok(!restraint([[.5, 'point'], [1, 'shrug']], cues).pass);
});
test('crowd: idle variety, at most 10 % of 40 moving at any frame over 30 s', () => {
  const tr = crowdTracks(40, 30); let mx = 0, any = 0; for (let f = 0; f < 1800; f++) { const m = movingAt(tr, f / 60); mx = Math.max(mx, m); any += m > 0; }
  assert.ok(mx <= 4, 'moving ' + mx); assert.ok(any > 300, 'the crowd does move sometimes');
});
test('visemes: word timings → ≥ 5 distinct mouths, every mouth held ≥ 4 frames', () => {
  const cues = JSON.parse(readFileSync('stories/99nights/cues.json', 'utf8')), tr = visemeTrack(cues, {lines: [1, 2, 3]});
  assert.ok(new Set(tr.map(x => x[1])).size >= 5); assert.ok(minHoldFrames(tr) >= 4 - 1e-6); assert.ok(VISEMES.length >= 5); assert.deepEqual(wordVisemes('mom'), ['mbp', 'o', 'mbp']);
});
