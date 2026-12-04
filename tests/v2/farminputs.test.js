import test from 'node:test';
import assert from 'node:assert/strict';
import {plan, trackedFiles, hashFiles, JOBS} from '../../scripts/v2/farminputs.js';

const files = ['engine/a.js', 'engine/b.js', 'docs/x.md', 'review/golden/.inputs-golden', 'scripts/v2/golden.js', 'scripts/v2/other.js', 'review/golden/baseline/G1.png'];
test('the tracked set holds only the job inputs and never the stamps', () => {
  const g = trackedFiles(JOBS.golden.files, files), l = trackedFiles(JOBS.lock.files, files);
  assert.deepEqual(g, ['engine/a.js', 'engine/b.js', 'scripts/v2/golden.js']);
  assert.ok(l.includes('review/golden/baseline/G1.png') && !l.includes('review/golden/.inputs-golden') && !l.includes('docs/x.md'));
});
test('the hash follows the bytes and the path', () => {
  const rd = m => f => Buffer.from(m[f] ?? ''), a = hashFiles(['x', 'y'], rd({x: '1', y: '2'}));
  assert.equal(a, hashFiles(['x', 'y'], rd({x: '1', y: '2'})));
  assert.notEqual(a, hashFiles(['x', 'y'], rd({x: '1', y: '3'})));
  assert.notEqual(hashFiles(['x'], rd({x: 'ab'})), hashFiles(['x', 'y'], rd({x: 'a', y: 'b'})));
});
test('the plan runs a wanted job only when its inputs changed (or force / no earlier result)', () => {
  const now = {golden: 'g1', move: 'm1', lock: 'l1'};
  let p = plan('roblox golden movesheet r2c', now, {golden: 'g1', move: 'mOLD', lock: null});
  assert.deepEqual(p.run, {golden: false, move: true, lock: true}); assert.equal(p.gates, true); assert.equal(p.flight, false);
  assert.match(p.why.golden, /unchanged/); assert.match(p.why.move, /changed/); assert.match(p.why.lock, /no earlier/);
  p = plan('golden movesheet lock force', now, {golden: 'g1', move: 'm1', lock: 'l1'}); assert.deepEqual(p.run, {golden: true, move: true, lock: true});
  p = plan('city1b', now, {}); assert.equal(p.gates, false); assert.equal(p.collect, false); assert.deepEqual(p.run, {golden: false, move: false, lock: false});
  p = plan('goldencheck', now, {}); assert.deepEqual(p.run, {golden: false, move: false, lock: true});
  p = plan('gates sweep', now, {}); assert.deepEqual(p.run, {golden: false, move: false, lock: false}); assert.equal(p.gates, true); assert.equal(p.collect, true);
});
