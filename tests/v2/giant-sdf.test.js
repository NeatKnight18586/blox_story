// node --test tests/v2/giant-sdf.test.js — Sunset Giant V1.5 smooth-sculpt kit (scripts/v2/giant-sdf.js), pure.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {smin, ssub, sdEllipsoid, sdRoundCone, expandFace, faceMarks, buildForm, sdForm, browOver, pitchPt, fillField} from '../../scripts/v2/giant-sdf.js';
const J = f => JSON.parse(readFileSync(`stories/sunset-game/blockout/${f}.json`, 'utf8'));

test('smooth min / subtraction', () => {
  assert.equal(smin(1, 3, .5), 1); assert.ok(smin(1, 1, .5) < 1); assert.equal(smin(1, 2, 0), 1);
  assert.ok(ssub(-1, 2, .1) === -1 && ssub(-1, -2, .1) > 0);
});
test('primitive distances', () => {
  const e = {c: [0, 0, 0], r: [2, 1, 1]}; assert.ok(Math.abs(sdEllipsoid(3, 0, 0, e) - 1) < 1e-9); assert.ok(sdEllipsoid(0, 0, 0, e) < 0);
  const c = {a: [0, 0, 0], b: [0, 2, 0], ra: .5, rb: .5}; assert.ok(Math.abs(sdRoundCone(1, 1, 0, c) - .5) < 1e-9); assert.ok(Math.abs(sdRoundCone(0, 3, 0, c) - .5) < 1e-9);
});
test('mirror, expressions, pitch', () => {
  const f = {blobs: [{n: 'a', op: 'u', t: 'e', c: [.1, 0, 0], r: [.1, .1, .1], mirror: true}], expr: {up: {a: {dc: [0, .2, 0]}}}};
  const n = expandFace(f), u = expandFace(f, 'up', [0, 1, 0]);
  assert.deepEqual(n.map(b => b.c[0]), [.1, -.1]); assert.deepEqual(u.map(b => b.c[1]), [1.2, 1.2]);
  assert.throws(() => expandFace(f, 'nope'));
  const p = pitchPt([0, 0, 1], 90); assert.ok(Math.abs(p[1] + 1) < 1e-9 && Math.abs(p[2]) < 1e-9);   // + pitch tips the face DOWN
});
test('faces: smooth forms only, eyes within the guards, brow overhang >= 0.06 S, expressions change the form', () => {
  const v = J('V15b');
  for (const id of ['F1', 'F2', 'F3']) {
    const f = J(id); assert.ok(f.blobs.every(b => b.t === 'e' || b.t === 'c'), id + ': no boxes');
    assert.ok(f.eyes.r * 2 <= .04 && f.eyes.c[0] * 2 >= .10, id + ' eyes'); assert.ok(browOver(v, f) >= .06, id + ' brow');
    for (const e of ['tired', 'kind']) { const a = buildForm(v, f), b = buildForm(v, f, e); assert.ok(a.some((x, i) => JSON.stringify(x) !== JSON.stringify(b[i])), id + ' ' + e); }
    assert.deepEqual(Object.keys(faceMarks(f)).sort(), ['browShadow', 'eye', 'mouth', 'muzzle'].concat(f.marks.mouthCorner ? ['mouthCorner'] : []).sort());
    const hc = v.head.c; assert.ok(sdForm(buildForm(v, f), hc[0], hc[1], hc[2]) < 0, id + ' head is solid');
  }
});
test('fillField: inside positive, carve removes the box', () => {
  const blobs = [{op: 'u', t: 'e', c: [0, 0, 0], r: [.5, .5, .5], k: 0}], n = 8, fld = new Float32Array(n ** 3);
  fillField(fld, n, [0, 0, 0], [1, 1, 1], blobs); const mid = n / 2 + n / 2 * n + n / 2 * n * n; assert.ok(fld[mid] > 0); assert.ok(fld[0] < 0);
  fillField(fld, n, [0, 0, 0], [1, 1, 1], blobs, {c: [0, 0, 0], h: [.3, .3, .3]}); assert.ok(fld[mid] < 0);
});
