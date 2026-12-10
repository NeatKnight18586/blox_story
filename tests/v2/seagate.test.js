// CAST-3: the visibility gate's pure parts (parts/seagate.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import {verdict, score, pickBest, candidates, openSpotGrid, leanAngle, faceSide, RULE, WIDE_RULE, FACE_FEATURES, featurePoints} from '../../parts/seagate.js';

test('verdict: silhouette >= 25 %, unoccluded >= 90 %, clearance >= 2', () => {
  assert.equal(verdict({sil: .3, unocc: .95, clear: 3}).pass, true);
  assert.deepEqual(verdict({sil: .2, unocc: .95, clear: 3}).fails.length, 1);
  assert.equal(verdict({sil: .3, unocc: .85, clear: 3}).pass, false);
  assert.equal(verdict({sil: .3, unocc: .95, clear: 1.2}).pass, false);   // inside / next to a wall
  assert.equal(verdict({sil: 0, unocc: 0, clear: 0}).fails.length, 3);   // an empty / black frame
  assert.equal(verdict({sil: .1, unocc: .95, clear: 3}, WIDE_RULE).pass, true);
  assert.equal(RULE.sil, .25);
});
test('pickBest: a passing camera beats a failing one with a bigger score; if none pass the best is returned and still FAILS', () => {
  const a = {id: 'a', m: {sil: .5, unocc: .5, clear: 4}}, b = {id: 'b', m: {sil: .28, unocc: .93, clear: 2.5}};
  assert.equal(pickBest([a, b]).id, 'b'); assert.equal(pickBest([a, b]).v.pass, true);
  const c = pickBest([a, {id: 'c', m: {sil: .1, unocc: .4, clear: 1}}]); assert.equal(c.id, 'a'); assert.equal(c.v.pass, false);
  assert.equal(pickBest([]), null); assert.ok(score(b.m) > 0);
});
test('candidates: the first n cameras that pass the quick test, nearest to the asked yaw first', () => {
  const ok = (y) => Math.abs(y - 180) >= 50 || y === 180, c = candidates({yaw: 180, el: 5, dist: 10}, {quickOk: ok, n: 4});
  assert.equal(c.length, 4); assert.equal(c[0].off, 0); assert.ok(c.every(k => k.dist === 10)); assert.deepEqual(c.map(k => k.off), [0, 50, -50, 80]);
  assert.equal(candidates({yaw: 0, el: 5, dist: 10}, {quickOk: () => false}).length, 0);   // no free camera: nothing invented
  const sc = candidates({yaw: 0, el: 5, dist: 10}, {quickOk: (y, e, d) => d < 8, n: 2}); assert.ok(sc[0].dist < 8 && sc[0].scale < 1);
});
test('openSpotGrid: a 3 x 3 stud footprint with nothing above the floor', () => {
  assert.equal(openSpotGrid(() => false, 0, 0, 0), true);
  assert.equal(openSpotGrid((x, z) => Math.hypot(x - 1.5, z) < .1, 0, 0, 0), false);   // a mast on the edge of the footprint
  assert.equal(openSpotGrid((x, z, y0, y1) => y0 > 7, 0, 0, 0), true);                  // something only above 6.5 studs does not count
});
test('lean: the shoulder angle puts the hand tips on the rail top; unreachable heights give null', () => {
  const a = leanAngle(3.8, 3.3, 2.16); assert.ok(a > 70 && a < 80);
  assert.equal(leanAngle(3.8, 9, 2.16), null); assert.equal(faceSide(1), 90); assert.equal(faceSide(-1), -90);
});

test('FACE GATE v2 (owner 2026-12-10): the features are both eyes + the mouth, never the brow / forehead (a hat or hair may cover it)', () => {
  const F = FACE_FEATURES; assert.deepEqual(Object.keys(F).sort(), ['eyeL', 'eyeR', 'mouth']);
  for (const [k, f] of Object.entries(F)) { assert.ok(f.v[0] >= .3, k + ' starts below the brow band (v >= .30)'); assert.ok(f.u[0] >= 0 && f.u[1] <= 1 && f.v[1] <= 1, k + ' inside the decal'); }
  assert.ok(F.eyeL.u[1] < F.eyeR.u[0], 'two separate eyes'); assert.ok(Math.abs((F.eyeL.u[0] + F.eyeL.u[1]) / 2 + (F.eyeR.u[0] + F.eyeR.u[1]) / 2 - 1) < 1e-9, 'the eyes are symmetric'); assert.ok(F.mouth.v[0] > F.eyeL.v[1], 'the mouth is below the eyes');
  const pts = featurePoints(F.mouth); assert.equal(pts.length, 9); assert.ok(pts.every(p => p.u > F.mouth.u[0] && p.u < F.mouth.u[1] && p.v > F.mouth.v[0] && p.v < F.mouth.v[1]));
});
