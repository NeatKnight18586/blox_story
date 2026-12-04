// tests/v2/ocean.test.js — SEA-1 ocean kit pure maths (parts/ocean.js): heightAt inverts the vertex displacement, a box hull floats (never clips /
// lifts out), the turning-water flow scales with strength, the flow-map keeps the swirled sea invertible, spray is deterministic, presets are complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import {OCEAN, oceanState, dispAt, heightAt, floatPose, hullPoint, swirlAt, sprayParticles, swirlPhases, underAt, polarRings, ringSlope, autoSplashes, splashEvents, calmK, detailBake} from '../../parts/ocean.js';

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
test('SEA-1b ripples are stateless: a frame computed alone = the same frame after a sequence (bit-identical)', () => {
  const ships = [{at: [10, -4], yaw: 30, L: 24, B: 8}, {at: [-40, 20], yaw: 200, L: 20, B: 8, speed: 3}], mk = () => oceanState({splashes: [{at: [0, 0], t0: 1, strength: 2}]});
  const probe = (o, t) => { const ev = splashEvents(o, ships, t); return [JSON.stringify(ev), ...[[1, 2], [5, -3], [12, 9], [-38, 22]].flatMap(([x, z]) => ringSlope(ev, x, z, t))]; };
  const seq = mk(); let last = null; for (let n = 0; n <= 240; n++) last = probe(seq, n / 60);
  assert.deepEqual(probe(mk(), 4), last); assert.deepEqual(autoSplashes(ships, 3.3), autoSplashes(ships, 3.3));
  assert.deepEqual(ringSlope([{x: 0, z: 0, t0: 2, strength: 1}], 1, 1, 1.9), [0, 0]);
});
test('SEA-1b calm zone keeps the inverse exact; detail field tiles', () => {
  const o = oceanState({calm: {at: [0, 0], radius: 30, k: .3}}); assert.equal(calmK(o, 0, 0), .3); assert.equal(calmK(o, 50, 0), 1);
  for (let i = 0; i < 200; i++) { const x = Math.sin(i) * 40, z = Math.cos(i * 1.3) * 40, t = i * .3; o.centre = [x, z]; const d = dispAt(o, x, z, t); assert.ok(Math.abs(heightAt(o, x + d[0], z + d[2], t) - d[1]) < 1e-3); }
  const D = detailBake(32, 24); assert.ok(D.var > 0 && D.var < 1); assert.ok(D.lace.every(v => v >= 0 && v <= 1));
});
