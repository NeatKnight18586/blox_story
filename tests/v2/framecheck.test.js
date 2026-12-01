// L1-FIX: the format 8 measured framing check (scripts/v2/framecheck.js boxJudge) and the subject-box fgleak rows (scripts/v2/fgleak.js leakJudge). Pure.
import test from 'node:test';
import assert from 'node:assert/strict';
import {boxJudge} from '../../scripts/v2/framecheck.js';
import {leakJudge} from '../../scripts/v2/fgleak.js';

test('boxJudge: silhouette height 45–65 %, face in the upper third, headroom ≥ 10 %', () => {
  assert.deepEqual(boxJudge({y0: .15, y1: .75, h: .6}, {y0: .2, y1: .3}), []);
  assert.match(boxJudge({y0: .15, y1: .95, h: .8}, {y0: .2, y1: .3}).join(), /silhouette height 80 %/);
  assert.match(boxJudge({y0: .04, y1: .7, h: .66}, {y0: .2, y1: .3}).join(), /headroom 4 %/);
  assert.match(boxJudge({y0: .15, y1: .75, h: .6}, {y0: .4, y1: .5}).join(), /face centre at 45 %/);
  assert.match(boxJudge(null, null).join(), /not measured/);
});
test('leakJudge: format 8 rows are the subject box only; a declared reveal and establish / crash stops are listed, not failed', () => {
  const rows = leakJudge([{id: 'A', stop: 1, type: 'frame', subject: 'c1', cover: .04, hits: []}, {id: 'A', stop: 2, type: 'frame', subject: 'c2', cover: .24, hits: ['rightArm']},
    {id: 'A', stop: 3, type: 'reveal', subject: 'c3', cover: 0, exempt: 'declared reveal (stop 3)'}, {id: 'A', stop: 0, type: 'establish', cover: 0, skipped: 'establish: no subject box'}]);
  assert.deepEqual(rows.map(r => r.ok), [true, false, true, true]);
  assert.match(rows[1].msg, /occlusion of the subject's box 24.0 %.*ground excluded.*rightArm/); assert.match(rows[2].msg, /EXEMPT declared reveal/); assert.match(rows[3].msg, /skipped/);
});
