// W-SETS 2 (opt-in): the island deck options (parts/tierdeck.js TIERDECK_ISLAND: limited radius, broken rim, belly, billows, tufts) and the tier haze
// slabs (engine/aerial.js TIERHAZE, slabLen, localHazeMix): pure, deterministic; a pad without .o keeps the W-SETS numbers exactly.
import test from 'node:test';
import assert from 'node:assert/strict';
import {TIERDECK, TIERDECK_ISLAND, padRim, padSurface, standH, walkable, padBelly, billowSpots, wispSpots} from '../../parts/tierdeck.js';
import {TIERHAZE, tierHaze, slabLen, localHazeMix} from '../../engine/aerial.js';

const ISL = {name: 'mist', c: [0, 0], r: 225, floor: 3.6, seed: 7, o: TIERDECK_ISLAND}, OLD = {name: 'gold', c: [40, -120], r: 110, floor: 3, seed: 7};

test('a pad without .o = the W-SETS numbers (TIERDECK passed explicitly gives the same values)', () => {
  for (const [u, v] of [[40, -120], [90, -100], [10, -60], [120, -50]]) { assert.equal(padSurface(OLD, u, v), padSurface(OLD, u, v, TIERDECK)); assert.equal(walkable(OLD, u, v), walkable(OLD, u, v, TIERDECK)); }
  for (let th = 0; th < 6.3; th += .3) assert.equal(padRim(OLD, th), padRim(OLD, th, TIERDECK));
});
test('island: limited radius with a broken rim (lobes + billows: the radius wanders, never a circle), nothing outside it', () => {
  const rs = []; for (let i = 0; i < 360; i++) rs.push(padRim(ISL, i * Math.PI / 180)); const lo = Math.min(...rs), hi = Math.max(...rs);
  assert.ok(hi < ISL.r * 1.35 && lo > ISL.r * .65, `rim within ±35 % (${lo.toFixed(0)}..${hi.toFixed(0)})`); assert.ok(hi - lo > ISL.r * .12, 'the rim wanders (> 12 % of r)');
  let turns = 0; for (let i = 0; i < 360; i++) { const a = rs[(i + 359) % 360], b = rs[i], c = rs[(i + 1) % 360]; if ((b - a) * (c - b) < 0) turns++; } assert.ok(turns >= 8, 'bays and bulges: ' + turns + ' turns');
  assert.equal(padSurface(ISL, hi + 5, 0), null); assert.equal(padSurface(ISL, 0, hi + 5), null);
});
test('island: billowy uneven top (domes of several studs), feet stand on it, the belly hangs below the top everywhere', () => {
  const hs = []; for (let u = -150; u <= 150; u += 7) for (let v = -150; v <= 150; v += 7) { const s = padSurface(ISL, u, v); if (s != null && walkable(ISL, u, v)) { hs.push(s); assert.ok(Math.abs(standH(ISL, u, v) - (s - TIERDECK_ISLAND.sink)) < 1e-12); assert.ok(padBelly(ISL, u, v) < s - 5); } }
  const span = Math.max(...hs) - Math.min(...hs); assert.ok(span > 3 && span < 12, 'top relief ' + span.toFixed(1) + ' studs');
});
test('island: billows ring the rim + hang under the belly; tufts sit at the feet; all deterministic', () => {
  const B = billowSpots(ISL), B2 = billowSpots(ISL); assert.deepEqual(B, B2); assert.ok(B.length > 80 && B.length < 900, 'billows ' + B.length);
  const ring = B.filter(([u, , v]) => Math.hypot(u, v) > ISL.r * .8); assert.ok(ring.length > B.length * .3);
  for (const [u, h, v, r] of ring) assert.ok(h < ISL.floor + r, 'a rim puff tops out as a low lip, never a wall');
  const W = wispSpots(ISL, [[180, 40]]); assert.deepEqual(W, wispSpots(ISL, [[180, 40]])); assert.ok(W.filter(([u, , v]) => Math.hypot(u - 180, v - 40) < 12).length >= 5, 'tufts cluster round the feet');
  for (const [u, h, v] of W) assert.ok(walkable(ISL, u, v) && Math.abs(h - padSurface(ISL, u, v)) < 2);
});
test('tier haze: slab length exact, rank order (Mist thickest + dimmest … Gold none), composited colour moves toward the slab colour', () => {
  assert.equal(slabLen([0, 250, 0], [100, 250, 0], [175, 340]), 100); assert.equal(slabLen([0, 900, 0], [0, 0, 0], [175, 340]), 165); assert.equal(slabLen([0, 900, 0], [0, 800, 0], [175, 340]), 0);
  const lo = {r: .64, g: .69, b: .77}, S = tierHaze(lo); assert.deepEqual(S.map(s => s.name), ['mist', 'rain', 'white']); assert.equal(TIERHAZE.gold.rho, 0);
  assert.ok(TIERHAZE.mist.rho > TIERHAZE.rain.rho && TIERHAZE.rain.rho > TIERHAZE.white.rho); assert.ok(TIERHAZE.mist.k < TIERHAZE.rain.k && TIERHAZE.rain.k <= TIERHAZE.white.k);
  const m = localHazeMix([1, 1, 1], [0, 250, 0], [80, 245, 0], S); assert.ok(m.every(v => v < 1 && v > S[0].col[0])); assert.deepEqual(localHazeMix([.3, .4, .5], [0, 900, 0], [10, 905, 0], S), [.3, .4, .5]);
});
