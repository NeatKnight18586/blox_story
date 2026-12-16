// tests/v2/sealayout.test.js — engine/sealayout.js (layout camera mode: board studs -> hull frame, cuts on the CAPS words, role assignment, extras). Pure, no browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {frameOf, toHull, yawHull, rollOf, assignRoles, SCALES, cutsOf, poseAt, layoutSpec, DOLLY} from '../../engine/sealayout.js';
const LY = JSON.parse(readFileSync(new URL('../../stories/sea-rope/board/layout.json', import.meta.url), 'utf8')).shots;
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
test('the anchor: a proper rotation when the sister lies to starboard (side -1, bow +z), else a mirror + flip', () => {
  const R = frameOf({side: -1, B: 20, zA: 3, bowSign: 1}); assert.equal(R.flip, false);
  assert.deepEqual(toHull(R, [10, 2, 5]), [-15, 2, 13]);              // x = bow -> +z, z = across -> side * (B/2 + z)
  near(yawHull(R, 0), -90); near(yawHull(R, 90), 0);                   // facing the sister = side * 90 deg, facing the bow = +z = 0
  const M = frameOf({side: 1, B: 20, zA: 0, bowSign: 1}); assert.equal(M.flip, true); assert.equal(rollOf(M, 10), -10);
  // handedness: the board's x cross y = z must survive the transform (proper) -> det of (dx, dy, dz) images = +1
  const e = p => toHull(R, p), o = e([0, 0, 0]), a = e([1, 0, 0]).map((v, i) => v - o[i]), b = e([0, 1, 0]).map((v, i) => v - o[i]), c = e([0, 0, 1]).map((v, i) => v - o[i]);
  const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); near(det, 1);
});
test('45 board shots; every cast maps to distinct actors, kids and adults by height', () => {
  assert.equal(LY.length, 45);
  for (const L of LY) { const r = assignRoles(L.cast, SCALES), ids = r.map(x => x.id); assert.ok(ids.every(Boolean), 'shot ' + L.shot); assert.equal(new Set(ids).size, ids.length, 'shot ' + L.shot + ' duplicate actor'); assert.ok(!ids.includes('HERO') || L.cast.some(c => c.who === 'hero')); }
  const r = assignRoles(LY.find(s => s.shot === 41).cast, SCALES); assert.deepEqual(r.map(x => x.who), ['crew', 'crew2', 'kid', 'mom']);
});
test('cuts: punch-ins 15 % on the CAPS words, inserts, continuous cover of the shot', () => {
  const L = LY[0], cu = cutsOf(L, {t0: 0, t1: 2.5}, w => (w === 'rope' ? 1.76 : null));
  assert.equal(cu.length, 2); assert.equal(cu[1].kind, 'punch'); near(cu[1].t0, 1.76); near(cu[1].pct, .15); assert.equal(cu[0].t0, 0); assert.equal(cu.at(-1).t1, 2.5);
  const L8 = LY.find(s => s.shot === 8), c8 = cutsOf(L8, {t0: 17, t1: 21}, w => ({perfect: 19.4, blindfolded: 20.6})[w] ?? null);
  for (let k = 1; k < c8.length; k++) near(c8[k].t0, c8[k - 1].t1); assert.ok(c8.some(c => c.kind === 'ins') && c8.some(c => c.kind === 'punch'));
  for (const L of LY) { const w = () => null, c = cutsOf(L, {t0: 10, t1: 13}, w); assert.ok(c.length >= 1); near(c[0].t0, 10); near(c.at(-1).t1, 13); }
});
test('moves + pose: push in = dolly along the view ray, a punch = fov x .85', () => {
  near(DOLLY('push in'), .08); near(DOLLY('push out'), -.08); near(DOLLY('slow push in'), .04);
  const cam = {p: [0, 0, 0], t: [0, 0, 10], fov: 40, roll: 3}, P1 = poseAt(cam, {dolly: .1, pct: .15}, 1); near(P1.p[2], 1); near(P1.fov, 34); assert.equal(P1.roll, 3); assert.deepEqual(poseAt(cam, {dolly: .1, pct: 0}, 0).p, [0, 0, 0]);
});
test('layoutSpec: rope hero cleat -> minnow cleat with hands, knots only for actors on the board, none for sisterGone', () => {
  const s11 = layoutSpec(LY.find(s => s.shot === 11), {t0: 0, t1: 2}, () => null, {}); assert.equal(s11.extras.ropes[0].holdB.actor, 'SISTER');
  const s38 = layoutSpec(LY.find(s => s.shot === 38), {t0: 0, t1: 3}, () => null, {}); assert.equal(s38.extras.ropes, undefined);
  const s9 = layoutSpec(LY.find(s => s.shot === 9), {t0: 0, t1: 3}, () => null, {knots: [{actor: 'HERO'}, {actor: 'SISTER'}]}); assert.deepEqual(s9.extras.knots, [{actor: 'HERO'}]);
});
