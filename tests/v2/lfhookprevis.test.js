// tests/v2/lfhookprevis.test.js — HOOK PREVIS (THE LAST FLOOR rows 1–3): the pure parts. engine/aerial.js preset lastfloor3c (the clear bubble round a high
// lens, measured by the distance from the camera), parts/farland.js (far fields + forest / hedgerow tree points), stories/last-floor/hook-shots.json (the plan).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AERIAL, aerialT, aerialOD, aerialBubble} from '../../engine/aerial.js';
import {FARLAND, farTreePoints, groundY} from '../../parts/farland.js';

test('lastfloor3c = lastfloor3 EXACTLY for any lens at or below nearY[0] (every row-1 / row-2 camera)', () => {
  const P3 = AERIAL.lastfloor3, Pc = AERIAL.lastfloor3c; let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) { const c = [r() * 1600 - 800, r() * Pc.nearY[0], r() * 1600 - 800], p = [r() * 3e4 - 1.5e4, r() * 2600, r() * 3e4 - 1.5e4];
    assert.equal(aerialOD(c, p, Pc), aerialOD(c, p, P3)); }
  assert.deepEqual(AERIAL.lastfloor3, {rho0: 1.0e-4, rho1: 1.3e-5, ymax: 2400, h: [0, 1300], d0: 600, y0: 200, w: [0, 1]}, 'lastfloor3 (R1a) untouched');
});
test('lastfloor3c at Rain height: no haze within near[0] of the lens (the near stalk solid), full lastfloor3 haze past near[1]', () => {
  const Pc = AERIAL.lastfloor3c, P3 = AERIAL.lastfloor3, c = [300, 420, 0];
  for (const L of [50, 150, 300, 319]) assert.equal(aerialT(c, [300 - L, 420, 0], Pc), 1, 'clear at ' + L);
  assert.ok(aerialT(c, [300 - 300, 420, 0], P3) < .9, 'lastfloor3 hazed the same point (the HW3 R3a defect)');
  for (const p of [[300 - 1500, 420, 0], [4000, 0, 0], [12000, 0, 0], [0, 1800, 2000]]) assert.equal(aerialOD(c, p, Pc), aerialOD(c, p, P3));
  assert.equal(aerialBubble([0, 2.4, 0], 500, Pc), 1); assert.equal(aerialBubble(c, 100, P3), 1);
  assert.ok(aerialT(c, [4000, 0, 0], Pc) < .8 && aerialT(c, [12000, 0, 0], Pc) < .4, 'the far land still fades into haze');
});
test('farland: seeded tree points (forests + hedgerows) only in the far ring, real tree heights, on the ground', () => {
  const a = farTreePoints(FARLAND, undefined, ['fir', 'pine']), b = farTreePoints(FARLAND, undefined, ['fir', 'pine']);
  assert.deepEqual(a.slice(0, 50), b.slice(0, 50)); assert.ok(a.length > 20000 && a.length < 120000, a.length + ' trees');
  for (const p of a) { const r = Math.hypot(p.x, p.z); assert.ok(r >= FARLAND.trees.r0 && r <= FARLAND.trees.r1); assert.ok(p.h >= 55 && p.h <= 95); assert.ok(Math.abs(p.y - (groundY(p.x, p.z) - .5)) < 1e-9); }
  assert.ok(new Set(a.map(p => p.kind)).size === 2);
});
