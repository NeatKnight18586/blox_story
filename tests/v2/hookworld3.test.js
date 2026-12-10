// tests/v2/hookworld3.test.js — HOOK-WORLD-3 (THE LAST FLOOR, rows 1 + 3 v3): the near-clear haze preset `lastfloor3` (engine/aerial.js): clear near the lens
// and below the Mist deck, strong far away and high up; the HW2 preset's numbers unchanged (the opt-in fields default to the HW2 model).
import test from 'node:test';
import assert from 'node:assert/strict';
import {AERIAL, aerialT, aerialOD} from '../../engine/aerial.js';

const P = AERIAL.lastfloor3, haze = (c, p) => 1 - aerialT(c, p, P);
test('lastfloor3: the near stalk is solid (worm\'s-eye), haze grows with distance and height only', () => {
  const c = [0, 2.4, 200];   // the worm's-eye lens a few studs off the root flare
  assert.ok(haze(c, [0, 20, 60]) < .01, 'the stalk foot: ~0 % ' + haze(c, [0, 20, 60]).toFixed(3));
  assert.ok(haze(c, [0, 180, 80]) < .03, 'below the Mist deck: ~0 % ' + haze(c, [0, 180, 80]).toFixed(3));
  const up = haze(c, [0, 450, 60]); assert.ok(up > .1 && up < .4, 'the stalk above the Mist deck ~20 %: ' + up.toFixed(2));
  assert.ok(haze(c, [0, 888, 0]) > .7, 'the Gold deck from the ground: mostly haze ' + haze(c, [0, 888, 0]).toFixed(2));
  const hi = [300, 400, 0];   // row 3: the lens at Rain height
  assert.ok(haze(hi, [200, 400, 0]) < .03, 'row 3: the stalk beside the lens is solid (~2 %)');
  const f4 = haze(hi, [4000, 0, 0]), f17 = haze(hi, [17000, 0, 0]); assert.ok(f4 > .2 && f4 < .5 && f17 > .75 && f17 > f4, `row 3: the land fades toward the horizon (${f4.toFixed(2)} → ${f17.toFixed(2)})`);
  assert.ok(haze(hi, [300, 0, 150]) < .1, 'row 3: the ground right under the lens stays clear (the camera height does not fog it)');
});
test('the HW2 preset: unchanged numbers (the opt-in fields default to the path-average model)', () => {
  const Q = AERIAL.lastfloor, c = [10, 2, 1500], p = [0, 700, 0], L = Math.hypot(10, 698, 1500);
  assert.ok(Math.abs(aerialOD(c, p, Q) - L * (Q.rho0 + Q.rho1 * .5 * (2 + 700))) < 1e-12);
});
