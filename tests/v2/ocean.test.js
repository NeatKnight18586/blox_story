// tests/v2/ocean.test.js — SEA-1 ocean kit pure maths (parts/ocean.js): heightAt inverts the vertex displacement, a box hull floats (never clips /
// lifts out), the turning-water flow scales with strength, the flow-map keeps the swirled sea invertible, spray is deterministic, presets are complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import {OCEAN, oceanState, dispAt, heightAt, floatPose, hullPoint, swirlAt, sprayParticles, swirlPhases, underAt, polarRings} from '../../parts/ocean.js';

test('heightAt = the displaced vertex height (calm + swell, swirl on)', () => {
  for (const sea of ['calm', 'swell']) { const o = oceanState({sea, swirl: {at: [5, 5], strength: 1, radius: 90}});
    for (let i = 0; i < 300; i++) { const x = Math.sin(i * 3.1) * 200, z = Math.cos(i * 1.7) * 200, t = i * .41; o.centre = [x, z]; const d = dispAt(o, x, z, t);
      assert.ok(Math.abs(heightAt(o, x + d[0], z + d[2], t) - d[1]) < 1e-3); } }
});
test('a box hull on floatPose never clips or floats (swell, 30 s)', () => {
  const o = oceanState({sea: 'swell'}), sh = {at: [12, -30], yaw: 33, L: 24, B: 8, draft: 1.3, free: 2.2};
  for (let t = 0; t < 30; t += .5) { const p = floatPose(o, sh, t);
    for (const [u, v] of [[12, 4], [12, -4], [-12, 4], [-12, -4], [0, 4], [0, -4], [12, 0], [-12, 0]]) { const b = hullPoint(sh, p, u, v, -sh.draft), d = hullPoint(sh, p, u, v, sh.free);
      assert.ok(heightAt(o, b[0], b[2], t) > b[1], 'bottom out of the water'); assert.ok(heightAt(o, d[0], d[2], t) < d[1], 'water over the deck'); } }
});
test('turning water: flow ∝ strength, zero when off, flow-map weights sum to 1', () => {
  const f = s => Math.hypot(...swirlAt(oceanState({swirl: {at: [0, 0], strength: s, radius: 90}}), 30, 40));
  assert.equal(f(0), 0); assert.ok(Math.abs(f(1) - 2 * f(.5)) < 1e-12);
  const o = oceanState({swirl: {strength: 1}}); for (let t = 0; t < 20; t += .37) { const P = swirlPhases(o, t); assert.ok(Math.abs(P[0][1] + P[1][1] - 1) < 1e-9); assert.ok(Math.abs(P[0][0]) <= OCEAN.swirl.period / 2); }
});
test('spray is deterministic; medium flips across the surface; LOD rings grow', () => {
  const o = oceanState({sea: 'swell'}), ships = [{at: [0, 0], yaw: 0, L: 24, B: 8, draft: 1.3, free: 2.2, speed: 2}];
  assert.deepEqual(sprayParticles(o, ships, 3.3), sprayParticles(o, ships, 3.3));
  const h = heightAt(o, 3, 4, 2); assert.equal(underAt(o, [3, h + 1, 4], 2), 0); assert.equal(underAt(o, [3, h - 1, 4], 2), 1);
  const R = polarRings(); for (let i = 2; i < R.length; i++) assert.ok(R[i] - R[i - 1] > R[i - 1] - R[i - 2]); assert.ok(R.at(-1) > 3000);
});
test('light presets are complete data', () => {
  for (const [k, L] of Object.entries(OCEAN.lights)) for (const f of ['key', 'amb', 'sky', 'fog', 'water', 'under']) assert.ok(L[f], `${k}.${f}`);
  assert.deepEqual(Object.keys(OCEAN.lights).sort(), ['dusk', 'morning', 'night']);
});
