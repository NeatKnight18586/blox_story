// tests/v2/ywalayout.test.js — YWA-REEL-4 layout camera mode: pure mapping + cuts
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {xform, toEngine, layoutViews} from '../../engine/ywalayout.js';
import {SHOTS} from '../../engine/ywapresets.js';
const LAY = JSON.parse(readFileSync('stories/you-win-again/board/layout.json', 'utf8'));
test('TH origin: challenger at the stage lip, Medusa 8 studs behind on the stage', () => {
  const L = LAY.shots[0], xf = xform(L); assert.deepEqual(toEngine(xf, [0, 0, 0]), [0, 3, -14.4]); assert.deepEqual(toEngine(xf, [0, 0, 8]), [0, 3, -22.4]);
});
test('every shot yields views whose first camera is the board camera (rigid transform, same fov / roll)', () => {
  for (const L of LAY.shots) { const r = layoutViews(L, SHOTS[L.shot], {dur: 6, word: () => 2}), v0 = r.views[0].layout.cam; assert.equal(v0.fov, L.camera.vfov); assert.equal(v0.roll ?? 0, L.camera.roll ?? 0); assert.equal(r.views[0].from, 0); }
});
test('a punch is a cut on the word, same camera, fov x (1 - pct)', () => {
  const L = LAY.shots[1], r = layoutViews(L, SHOTS[2], {dur: 5, word: () => 2.5}); assert.equal(r.views.length, 2); assert.equal(r.views[1].t, 2.5); assert.ok(Math.abs(r.views[1].layout.fovK - .85) < 1e-9); assert.deepEqual(r.views[1].layout.cam, r.views[0].layout.cam);
});
test('no manga fx on any layout view except the flashback grade of 29-31', () => {
  for (const L of LAY.shots) { const r = layoutViews(L, SHOTS[L.shot], {dur: 6, word: () => 2}); for (const v of r.views) assert.ok(!v.fx || (L.shot >= 29 && L.shot <= 31 && v.fx.every(f => f.type === 'desat')), 'shot ' + L.shot); }
});
