// tests/v2/ywa-hook.test.js — hook.json: rows 1-12, sync times = cues.json, FAIR-PLAY on every row, shot types exist, variants (row 1 = 3), kid 0.7.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadHook, loadCues, fairPlay, syncCheck, checkSequence} from '../../scripts/v2/ywa-hook-lib.js';
import {SHOT_TYPES} from '../../engine/shotkit.js';
const H = loadHook(), C = loadCues();
test('hook.json = lock rows 1-12 with real shot types and a variant list', () => {
  assert.deepEqual(H.rows.map(r => r.row), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (const r of H.rows) { assert.ok(SHOT_TYPES[r.shot], 'shot ' + r.row); assert.ok(['TH', 'AG'].includes(r.loc)); assert.ok(r.must && r.mustShort && r.fair && r.subjects.length); assert.ok(r.variants.length >= 1); }
  assert.equal(H.rows[0].variants.length, 2);   // v1.1: 1a = MED 2.5x, 1b = MED 4x
});
test('frame time = the SYNC word time of cues.json', () => assert.deepEqual(syncCheck(H, C), []));
test('row 2 frame time = the "blinked" word start + 0.05 s', () => assert.equal(H.rows[1].frame_t, +(H.rows[1].sync.t + .05).toFixed(3)));
test('FAIR-PLAY: nobody but MAE / MEDUSA / PET looks at or touches the hero', () => { for (const r of H.rows) assert.deepEqual(fairPlay(r), []); });
test('fairPlay catches a townsperson looking at the hero', () => assert.equal(fairPlay({row: 99, stage: {actors: [{id: 'folk0', role: 'TOWNSFOLK', looks: 'hero'}]}}).length, 1));
test('sequenceRules input: two same sizes in a row fail', () => assert.equal(checkSequence([{row: 1, shot: 'GROUP'}, {row: 2, shot: 'GROUP'}]).pass, false));
