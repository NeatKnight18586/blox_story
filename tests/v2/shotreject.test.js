// tests/v2/shotreject.test.js — HARD rejects R1–R4 (scripts/v2/shotreject.js) on the REGRESSION fixtures: the picks the owner rejected by eye (2026-12-02),
// measured by scripts/v2/shotpick-fixtures.js from the candidate specs they were rendered from. Pure, node only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadFixture, backAngle, judgeR1, visibleShare, judgeR2, deadBlob, judgeR3, insertRead, judgeR4, REJECT} from '../../scripts/v2/shotreject.js';
import {judge} from '../../scripts/v2/shotpick.js';

const fx = n => loadFixture(readFileSync(new URL(`./fixtures/shotpick/${n}.json.gz`, import.meta.url)));
const run = n => { const f = fx(n); return judge(f.row, f.t, f.mm, f.S0, f.I0, f.P, {cast: f.cast}, false).R; };

test('R1–R4 judges: thresholds and pure measures', () => {
  assert.equal(REJECT.backDeg, 100); assert.equal(REJECT.visible, .85); assert.equal(REJECT.blob, .15); assert.equal(REJECT.insertArea, .2);
  assert.ok(Math.abs(backAngle(0, [0, 0, 0], [0, 0, 5])) < 1e-9); assert.ok(Math.abs(backAngle(0, [0, 0, 0], [0, 0, -5]) - 180) < 1e-9);
  assert.equal(judgeR1(120), false); assert.equal(judgeR1(120, {allowBack: true}), true); assert.equal(judgeR1(150, {ots: true, targetOnScreen: false}), false); assert.equal(judgeR1(150, {ots: true, targetOnScreen: true}), true);
  assert.equal(visibleShare([1, 1, 1, 1], [1, 1, 1, 0]), .75); assert.equal(judgeR2(.75), false);
  const w = 40, h = 40, flat = new Float32Array(w * h).fill(.3), noSky = new Uint8Array(w * h); assert.equal(judgeR3(deadBlob(flat, noSky, w, h)), false);
  assert.equal(judgeR3(deadBlob(flat, new Uint8Array(w * h).fill(1), w, h)), true);   // sky never counts
  const noise = Float32Array.from({length: w * h}, (_, i) => (i * 7919 % 97) / 97); assert.equal(judgeR3(deadBlob(noise, noSky, w, h)), true);
  const m = new Uint8Array(w * h), L = new Float32Array(w * h).fill(.1); for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) { m[y * w + x] = 1; L[y * w + x] = .6; }
  assert.equal(judgeR4(insertRead(m, L, w, h)), true); assert.equal(judgeR4(insertRead(m, new Float32Array(w * h).fill(.6), w, h)), false);   // no contrast with its ring
});
test('REGRESSION: the row 1 crane-start frame (a shoulder in front of the subject) is rejected by R2', () => { const R = run('row01-crane-start'); assert.ok(R.fails.some(f => f.startsWith('R2')), JSON.stringify(R)); });
test('REGRESSION: the row 2 pick (F group, backs to camera) is rejected by R1', () => { const R = run('row02-F-group'); assert.ok(R.fails.some(f => f.startsWith('R1')), JSON.stringify(R)); });
test('REGRESSION: the row 12 and row 14b inserts are rejected by R3 or R4', () => { for (const n of ['row12-insert', 'row14b-insert']) { const R = run(n); assert.ok(R.fails.some(f => f.startsWith('R3') || f.startsWith('R4')), n + ' ' + JSON.stringify(R)); } });
