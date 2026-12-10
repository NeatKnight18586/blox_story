// tests/v2/cloudvol.test.js — HOOK-WORLD volume cloud tiers (parts/cloudvol.js) + the Roots mud mask (parts/roots.js): the pure density field the shader draws,
// the K-CLOUD clearance, determinism (an integer hash, no Math.random), and the mud's soft rim.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pcg3d, vnoise3, cloudEnvelope, cloudDensity, cloudClearance, CLOUDVOL} from '../../parts/cloudvol.js';
import {mudAlpha} from '../../parts/roots.js';

const P = {rIn: 59, R1: 300, H: CLOUDVOL.H, seed: 3};
const base = CLOUDVOL.base * P.H;

test('noise: 32-bit integer hash, deterministic, in [0, 1), negative lattice ok', () => {
  assert.equal(pcg3d(1, 2, 3), pcg3d(1, 2, 3)); assert.notEqual(pcg3d(1, 2, 3), pcg3d(1, 2, 4)); assert.ok(pcg3d(-5, -1, 7) >>> 0 === pcg3d(-5, -1, 7));
  for (let i = 0; i < 200; i++) { const v = vnoise3(i * .37 - 40, i * .11, -i * .23); assert.ok(v >= 0 && v < 1, 'noise ' + v); }
});

test('the field: empty outside the ring and the slab, a real layer inside (a deck, not a column)', () => {
  assert.equal(cloudEnvelope([0, 10, 0], P), 0, 'inside the stalk core: no cloud');
  assert.equal(cloudEnvelope([P.R1 + 5, 10, 0], P), 0, 'beyond the rim');
  assert.equal(cloudEnvelope([150, base - 1, 0], P), 0, 'below the base');
  assert.equal(cloudEnvelope([150, base + P.H * 1.05, 0], P), 0, 'above the top');
  let inside = 0, n = 0; for (let a = 0; a < 64; a++) for (const r of [100, 150, 200]) { n++; if (cloudDensity([Math.cos(a) * r, base + .3 * P.H, Math.sin(a) * r], P) > .05) inside++; }
  assert.ok(inside / n > .3, `the deck is mostly cloud at a third of its height (${inside}/${n})`);
  let gaps = 0; for (let a = 0; a < 64; a++) if (cloudDensity([Math.cos(a) * 150, base + .6 * P.H, Math.sin(a) * 150], P) < .02) gaps++;
  assert.ok(gaps > 8, 'the tops are bumpy (gaps between domes near the top): ' + gaps);
  for (let i = 0; i < 50; i++) { const p = [i * 5 - 120, base + i, 60 - i]; assert.equal(cloudDensity(p, P), cloudDensity(p, P)); assert.ok(cloudDensity(p, P) <= Math.max(0, cloudEnvelope(p, P) * 1.45 - CLOUDVOL.erode) * 2.4 + 1e-9); }
});

test('K-CLOUD clearance: 0 inside, >= 2 studs well under the base, monotone toward the deck', () => {
  assert.equal(cloudClearance([150, base + .2 * P.H, 0], P), 0);
  assert.ok(cloudClearance([280, base - 18, 0], P) >= 2);
  assert.ok(cloudClearance([150, base - .5, 0], P) < 2, 'half a stud under the base is too close');
});

test('mud: 1 at the core, 0 outside, a soft wandering rim', () => {
  const o = {r0: 250, r1: 450, seed: 3};
  assert.equal(mudAlpha(0, 0, o), 1); assert.equal(mudAlpha(2000, 0, o), 0);
  const rims = []; for (let a = 0; a < 32; a++) { let r = 200; while (mudAlpha(Math.cos(a) * r, Math.sin(a) * r, o) > .5 && r < 800) r += 2; rims.push(r); }
  assert.ok(Math.max(...rims) - Math.min(...rims) > 40, 'the rim wanders (not a circle): ' + Math.min(...rims) + '–' + Math.max(...rims));
  let mid = 0; for (let r = 200; r < 700; r += 5) { const v = mudAlpha(r, 0, o); if (v > .05 && v < .95) mid++; } assert.ok(mid >= 10, 'a soft fade, not a hard edge');
});
