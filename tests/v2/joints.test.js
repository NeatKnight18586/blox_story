// L3: R6 joint fix + movement library (engine/r6.js joint mode, engine/r6clips.js) — pure checks; the full sweep is `npm run v2:joints`.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../engine/r6.js';
import {CLIPS, CLIP_NAMES, sampleClips, clipFaces, crowdSlots, crowdDistinct, stressBounce, STRESS, SNAP, BLEND} from '../../engine/r6clips.js';
import {R6KEYS} from '../../engine/r6keys.js';

test('joint mode: arms-up cheer stays on its shoulder socket (the pre-fix rig gaps > 1 stud)', () => {
  const old = R.sampleVerbR6('cheer', 1.2).sample, fix = R.sampleVerbR6J('cheer', 1.2).sample;
  assert.ok(Math.max(...Object.values(R.jointGaps(old))) > 1);
  assert.ok(Math.max(...Object.values(R.jointGaps(fix))) <= R.JOINT_GAP);
  assert.ok(R.limbPenetration(fix).max <= R.JOINT_PEN);
});
test('joint mode never translates hips / neck and moves shoulders only by (R − I)(P − J)', () => {
  const s = R.r6FromChannelsJ({...R6KEYS.point.key});
  assert.deepEqual(Object.keys(s.offsets).sort(), ['leftShoulder', 'rightShoulder']);
  const z = R.setJointOffsets({pivots: {head: [0, 0, 0], leftShoulder: [0, 0, 0], rightShoulder: [0, 0, 0], leftHip: [0, 0, 0], rightHip: [0, 0, 0]}});
  assert.ok(Object.values(z.offsets).every(o => o.every(v => Math.abs(v) < 1e-12)));   // rest pose: no offset
});
test('every clip samples on the joint rig with gap ≤ 0.02 and penetration ≤ 0.10 (every 10th frame, youth build)', () => {
  for (const n of CLIP_NAMES) { const c = CLIPS[n], span = c.loop ? c.T : c.dur + .3;
    for (let f = 0; f <= span * 60; f += 10) { const s = sampleClips([[0, n]], f / 60, {build: 'youth', seed: 3}).sample;
      assert.ok(Math.max(...Object.values(R.jointGaps(s, 'youth'))) <= R.JOINT_GAP, `${n} f${f} gap`); assert.ok(R.limbPenetration(s, 'youth').max <= R.JOINT_PEN, `${n} f${f} pen`); } }
});
test('crowd rule: 8 actors in one clip at one instant never share a pose', () => {
  for (const clip of ['idle', 'walk', 'sit', 'carryLog', 'cheer']) { const sl = crowdSlots(8), chs = sl.map((x, k) => sampleClips([[0, clip]], 2.37, {seed: k + 1, ...x}).ch);
    assert.ok(crowdDistinct(chs) >= 1.5, `${clip}: ${crowdDistinct(chs)}`); }
});
test('stress bounce: 0.3 studs peak, back-ease overshoot, gone after 0.2 s', () => {
  let pk = 0; for (let f = 0; f <= 12; f++) pk = Math.max(pk, stressBounce(1 + f / 60, [1]));
  assert.ok(Math.abs(pk - STRESS.h) < .005, `peak ${pk}`); assert.equal(stressBounce(1.2, [1]), 0); assert.equal(stressBounce(.99, [1]), 0);
});
test('shock snaps in 0.10 s; other clips blend over 0.15–0.25 s', () => {
  const tr = [[0, 'idle'], [1, 'shock']], at = t => sampleClips(tr, t, {seed: 2}).ch['leftShoulder.z'], full = CLIPS.shock.fn(0).lS[2];
  assert.ok(Math.abs(at(1 + SNAP) - full) < 3, `${at(1 + SNAP)} vs ${full}`);
  const tw = [[0, 'idle'], [1, 'wave']], w = t => sampleClips(tw, t, {seed: 2}).ch['rightShoulder.z'];
  assert.ok(w(1 + BLEND[0] * .5) < 120 && w(1 + .25) > 120);
});
test('face swaps land on the frame the pose change starts', () => {
  assert.deepEqual(clipFaces([[0, 'idle'], [2.5, 'shock', {face: 'shock'}]]), [[2.5, 'shock']]);
  assert.equal(sampleClips([[0, 'idle'], [2.5, 'shock', {face: 'shock'}]], 2.5).face, 'shock');
});
