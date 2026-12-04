// tests/v2/fleet.test.js — SEA-1d fleet layout presets (parts/fleet.js) + the ocean FFT grouping helper (parts/ocean.js groups8): the F1 spiral has
// ~45 hulls, 1.5–2 turns, even gaps, no overlapping hulls, 3+ ropes per ship, one lantern per ship, bows along the inward spiral; every hull floats.
import test from 'node:test';
import assert from 'node:assert/strict';
import {FLEET, spiralLayout, spiralStats} from '../../parts/fleet.js';
import {oceanState, floatPose, hullPoint, heightAt, groups8} from '../../parts/ocean.js';

test('F1 spiral preset: count, turns, even gaps, spacing, ropes, lanterns', () => {
  const L = spiralLayout('spiralF1'), S = spiralStats(L), P = FLEET.spiralF1;
  assert.ok(S.n >= 40 && S.n <= 50); assert.ok(S.turns >= 1.5 && S.turns <= 2);
  assert.ok(Math.abs(S.gapMax - S.gapMin) < 1e-9 && Math.abs(S.gapMin - P.spacing) < 1e-9);
  assert.ok(S.minCentreDist > P.B * 2, 'hulls never overlap'); assert.ok(S.ropesMin >= 3); assert.equal(L.lanterns.length, S.n);
});
test('bows follow the spiral inward (forward = −d/dθ), radius grows with index', () => {
  const L = spiralLayout({...FLEET.spiralF1, yawJitter: 0});
  for (let i = 1; i < L.ships.length; i++) { const a = L.ships[i], b = L.ships[i - 1], y = a.yaw * Math.PI / 180, f = [Math.sin(y), Math.cos(y)], d = [b.at[0] - a.at[0], b.at[1] - a.at[1]], n = Math.hypot(...d);
    assert.ok((f[0] * d[0] + f[1] * d[1]) / n > .95, `ship ${i} bow toward the previous (inner) hull`); assert.ok(a.r > b.r); }
});
test('every F1 hull floats (no clip, no lift) on the calm sea for 20 s', () => {
  const o = oceanState({sea: 'calm'}), L = spiralLayout('spiralF1'), P = FLEET.spiralF1;
  for (let t = 0; t < 20; t += 2.5) for (const s of L.ships) { o.centre = s.at; const sh = {at: s.at, yaw: s.yaw, L: P.L, B: P.B}, p = floatPose(o, sh, t);
    for (const [u, v] of [[12, 4], [-12, -4], [0, 4], [12, 0]]) { const b = hullPoint(sh, p, u, v, -P.draft), d = hullPoint(sh, p, u, v, P.freeboard);
      assert.ok(heightAt(o, b[0], b[2], t) > b[1]); assert.ok(d[1] > heightAt(o, d[0], d[2], t)); } }
});
test('groups8: every item once, groups of ≤ 8, each circle covers its members + reach', () => {
  const items = Array.from({length: 45}, (_, i) => ({p: [Math.cos(i) * (40 + i * 3), Math.sin(i) * (40 + i * 3)]})), G = groups8(items, it => it.p, () => 5);
  assert.equal(new Set(G.order).size, 45); assert.equal(G.groups.length, 6);
  G.groups.forEach((g, gi) => { assert.ok(g[3] <= 8); G.order.slice(gi * 8, gi * 8 + 8).forEach(it => assert.ok(Math.hypot(it.p[0] - g[0], it.p[1] - g[1]) + 5 <= g[2] + 1e-9)); });
});
