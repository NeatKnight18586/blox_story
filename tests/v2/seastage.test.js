// tests/v2/seastage.test.js — STAGES + MARKS (parts/seastage.js pure helpers, stories/sea-rope/stages.json + shotlist.json data checks)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {triComponents, protectedPart, localYaw, keepIndex, checkStages} from '../../parts/seastage.js';

const ST = JSON.parse(readFileSync('stories/sea-rope/stages.json', 'utf8')), SL = JSON.parse(readFileSync('stories/sea-rope/shotlist.json', 'utf8')), CAST = Object.keys(JSON.parse(readFileSync('cast/searope.json', 'utf8')).CAST);
test('triComponents: two separate triangles + a shared-edge quad = 2 parts', () => {
  const {comp, n} = triComponents([0, 1, 2, 3, 4, 5, 3, 5, 6], 7); assert.equal(n, 2); assert.deepEqual([...comp], [0, 1, 1]); });
test('keepIndex drops only the hidden parts', () => { assert.deepEqual(keepIndex([0, 1, 2, 3, 4, 5, 3, 5, 6], Int32Array.from([0, 1, 1]), new Set([1])), [0, 1, 2]); });
test('protectedPart: hull below deck kept, flat deck plank kept, mast (thin + tall) fade-able, sail above deck fade-able', () => {
  const deck = 10; assert.equal(protectedPart({min: [-8, 0, -30], max: [8, 12, 30]}, deck), true);
  assert.equal(protectedPart({min: [-1, 9.8, -1], max: [1, 10.2, 1]}, deck), true);
  assert.equal(protectedPart({min: [-.5, 2, -.5], max: [.5, 40, .5]}, deck), false);
  assert.equal(protectedPart({min: [-6, 14, -1], max: [6, 30, 1]}, deck), false); });
test('localYaw mirrors with the side of the other ship', () => { assert.equal(localYaw(90, 1), 90); assert.equal(localYaw(90, -1), -90); assert.equal(localYaw(-60, -1), 60); });
test('stages.json: valid, every cam on a stage actor, 6-9 stages, 12 cams per marks stage', () => {
  const v = checkStages(ST, {actors: CAST}); assert.ok(v.pass, v.fails.join('\n'));
  assert.ok(ST.stages.length >= 6 && ST.stages.length <= 9); for (const s of ST.stages) if (!s.kitViews) assert.equal(s.cams.length, 12, s.id); });
test('checkStages catches a cam whose actor stands on no mark', () => {
  const bad = {stages: [{id: 'X', actorMarks: [{id: 'A1', actor: 'HERO', ship: 'hero'}], cams: [{id: 'X-01', type: 'CLOSE', subjects: ['SISTER']}]}]};
  assert.equal(checkStages(bad).pass, false); });
test('shotlist.json: all 72 PICTURE_LOCK rows, each on a stage + one of its marks, actors on that stage', () => {
  assert.deepEqual(SL.rows.map(r => r.row), Array.from({length: 72}, (_, i) => i + 1));
  for (const r of SL.rows) { const s = ST.stages.find(q => q.id === r.stage); assert.ok(s, 'row ' + r.row + ' stage ' + r.stage); assert.ok(s.cams.find(c => c.id === r.cam), 'row ' + r.row + ' cam ' + r.cam);
    for (const [i, a] of r.actors.entries()) assert.equal(s.actorMarks.find(m => m.id === r.marks[i])?.actor, a, 'row ' + r.row + ' ' + a);
    assert.ok(r.sync && typeof r.t === 'number', 'row ' + r.row + ' SYNC word'); } });
