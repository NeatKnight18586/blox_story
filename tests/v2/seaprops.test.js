// tests/v2/seaprops.test.js — SEA-ROPE small props (parts/seaprops.js, avatar-style/extras-sea.js): build headless, stateless anim, gangplank sags with the gap.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SEAPROPS} from '../../parts/seaprops.js';
import {ACCESSORIES_SEA, HEAD_SEA} from '../../avatar-style/extras-sea.js';
const snap = g => { const a = []; g.traverse(o => { if (o.isMesh) { a.push(...o.position.toArray(), ...o.scale.toArray(), ...o.quaternion.toArray()); const p = o.geometry.attributes?.position; if (p && p.count < 400) a.push(...p.array); } }); return a; };
test('every prop builds and its anim is stateless in t (two shards give the same frame)', () => {
  for (const [name, f] of Object.entries(SEAPROPS)) { const a = f({}), b = f({}); a.userData.anim(1.7); const A = snap(a); for (const t of [0, .4, 3.1, 2.2]) b.userData.anim(t); b.userData.anim(1.7); assert.deepEqual(snap(b), A, name); assert.ok(A.every(Number.isFinite), name); } });
test('soup pot slides along the washing line (from → to) and hangs below it', () => {
  const p = SEAPROPS.soupPot({line: {a: [-10, 6, 0], b: [10, 6, 0], slack: 1, sag: 1}, run: {t0: 1, t1: 3, from: .1, to: .9}}), x = t => p.userData.pointAt(0, t)[0];
  assert.ok(x(0) < x(2) && x(2) < x(4), 'moves along'); assert.ok(Math.abs(x(0) - x(1)) < 1e-9 && Math.abs(x(3) - x(9)) < 1e-9, 'holds at both ends'); assert.ok(p.userData.pointAt(0, 2)[1] < 6, 'hangs under the line'); });
test('gangplank sags with the gap (wider gap, deeper sag) and follows both ship rails', () => {
  const g = SEAPROPS.gangplank({}), mid = o => g.userData.pointAt(.5, 0, o), flat = [0, 3, 0];
  const narrow = mid({a: [-3, 3, 0], b: [3, 3, 0]}), wide = mid({a: [-6, 3, 0], b: [6, 3, 0]}); assert.ok(3 - wide[1] > 3 - narrow[1] + .1); assert.deepEqual(g.userData.pointAt(0, 0, {a: [-6, 3, 0], b: [6, 3, 0]}).map(Math.round), [-6, 3, 0]); void flat; });
test('blindfold: head accessory (cloth band + knot + 2 tails), registered as a head item', () => { assert.ok(HEAD_SEA.includes('blindfold')); const g = ACCESSORIES_SEA.blindfold({}); let n = 0; g.traverse(o => o.isMesh && n++); assert.equal(n, 4); });
