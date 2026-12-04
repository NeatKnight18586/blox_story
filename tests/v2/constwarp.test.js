import test from 'node:test';
import assert from 'node:assert/strict';
import {blurCirc, CONST_BLURS, CONST_W, CONST_MARGIN, SLIDE_MAX_CM_R2C} from '../../engine/rbxclips.js';

test('blurCirc keeps the mean, wraps around and flattens a stance / swing edge', () => {
  const v = Array.from({length: 600}, (_, i) => (i % 300 < 150 ? 9 : 2)), b = blurCirc(v, 18), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(Math.abs(mean(b) - mean(v)) < 1e-9);
  assert.ok(Math.max(...b.map((x, i) => Math.abs(x - b[(i + 1) % b.length]))) < .2);   // no edge left: the step of 7 is spread
  assert.equal(blurCirc(v, 0.4), v);
});
test('the pick order is widest blur first, smallest warp weight first; the margin is under the limit', () => {
  assert.deepEqual([...CONST_BLURS].sort((a, b) => b - a), CONST_BLURS);
  assert.deepEqual([...CONST_W].sort((a, b) => a - b), CONST_W);
  assert.ok(CONST_W[0] === 0 && CONST_W.at(-1) === 1 && CONST_MARGIN < 1 && SLIDE_MAX_CM_R2C === 3);
});
