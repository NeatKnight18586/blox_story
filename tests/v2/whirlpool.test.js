// tests/v2/whirlpool.test.js — SEA-2 pure maths: the WHIRL preset on the ocean funnel (parts/whirlpool.js + ocean funnel shape 'vortex' + floatPose ride),
// the underwater sun direction (parts/underwater.js). Stateless (pure in t), same sense as the fleet spiral, opens progressively, hulls float on the funnel.
import test from 'node:test';
import assert from 'node:assert/strict';
import {WHIRL, whirlAt, orbit, openAt, openInt, ropeTaut, rimSpray, rimSplashes, armsAt, spinAngle} from '../../parts/whirlpool.js';
import {oceanState, heightAt, floatPose, funnelH} from '../../parts/ocean.js';
import {petalShip} from '../../parts/shipkit.js';
import {sunUnder} from '../../parts/underwater.js';

const C = [0, 0];
test('default funnel unchanged (Gaussian); bowl = depth·(1-u)^pow, soft round bottom, flat rim, ~15-20° walls near the rim', () => {
  const g = oceanState({funnel: {at: [0, 0], radius: 20, depth: 3}}); assert.ok(Math.abs(funnelH(g, 10, 0) - 3 * Math.exp(-.25)) < 1e-12);
  const w = whirlAt(WHIRL, C, 99).funnel, o = oceanState({funnel: w}); assert.equal(w.shape, 'bowl');
  assert.ok(Math.abs(funnelH(o, 0, 0) - WHIRL.depth) < 1e-9); assert.equal(funnelH(o, WHIRL.radius + 1, 0), 0);
  let prev = 1e9; for (let r = 0; r <= WHIRL.radius; r += 5) { const h = funnelH(o, r, 0); assert.ok(h <= prev + 1e-9); prev = h; }
  assert.ok(Math.abs(funnelH(o, 1, 0) - funnelH(o, 0, 0)) < .05);   // round bottom (zero slope)
  const sl = r => Math.atan((funnelH(o, r - 1, 0) - funnelH(o, r + 1, 0)) / 2) * 180 / Math.PI; assert.ok(sl(300) > 12 && sl(300) < 22);
});
test('opens progressively over ~4 s; the spin integral matches the open curve', () => {
  let prev = -1; for (let t = 0; t <= 8; t += .05) { const o = openAt(WHIRL, t); assert.ok(o >= prev - 1e-12); prev = o; }
  assert.equal(openAt(WHIRL, WHIRL.open.t0), 0); assert.equal(openAt(WHIRL, WHIRL.open.t0 + WHIRL.open.dur), 1);
  let s = 0; const dt = 1e-3; for (let t = 0; t < 7; t += dt) s += openAt(WHIRL, t + dt / 2) * dt; assert.ok(Math.abs(s - openInt(WHIRL, 7)) < 1e-4);
});
test('stateless: every field is a pure function of t (same t → identical, any order)', () => {
  const ts = [3.3, .7, 5.1, 3.3]; const run = () => ts.map(t => JSON.stringify([whirlAt(WHIRL, C, t), rimSplashes(WHIRL, C, t), rimSpray(WHIRL, C, t, () => 0), armsAt(WHIRL, C, 40, 70, t)]));
  const a = run(), b = run().reverse().reverse(); assert.deepEqual(a, b); assert.equal(a[0], a[3]);
});
test('turns the SAME way as the fleet spiral (θ from +x toward +z); ships circle that way; the arms slide inward', () => {
  const P = {r0: 70, at: [0, 0]}, a = petalShip(P, 23.6, 1, {L: 125}), b = petalShip(P, 23.6, 1.3, {L: 125}), fleet = Math.sign(a.at[0] * b.at[1] - a.at[1] * b.at[0]);
  assert.equal(fleet, 1); assert.equal(WHIRL.dir, fleet);
  const sh = {at: [150, 0], yaw: 90}, o = orbit(WHIRL, C, sh, 6); assert.ok(Math.sign(Math.atan2(o.at[1], o.at[0])) === fleet && o.turn > 0);
  assert.ok(Math.abs(o.yaw - (sh.yaw - o.turn * 180 / Math.PI)) < 1e-9);
  // arms: the crest at angle 0 moves to a smaller radius as t grows
  const crest = t => { let best = 0, br = 0; for (let r = 60; r < 160; r += .25) { const v = armsAt(WHIRL, C, r, 0, t); if (v > best) { best = v; br = r; } } return br; };
  assert.ok(spinAngle(WHIRL, 5) > spinAngle(WHIRL, 4)); assert.notEqual(crest(4), crest(4.2));
});
test('ropes go taut inner first; hulls ride the funnel (no footprint sample under the sea)', () => {
  assert.ok(ropeTaut(WHIRL, 0, .3) > ropeTaut(WHIRL, 10, .3)); assert.ok(ropeTaut(WHIRL, 40, 9) > .9);
  const P = {r0: 70, at: [0, 0]};
  for (const t of [2, 4, 6]) { const o = oceanState({sea: 'calm', funnel: whirlAt(WHIRL, C, t).funnel});
    for (let k = 0; k < 12; k++) { const s = petalShip(P, 23.6, k * .55, {L: 125}), sh = {...orbit(WHIRL, C, s, t), L: 101, B: 28, ride: true}, p = floatPose(o, sh, 6 + t), y = sh.yaw * Math.PI / 180;
      for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const u = i / 2 * sh.L / 2, v = j * sh.B / 2, x = sh.at[0] + Math.sin(y) * u + Math.cos(y) * v, z = sh.at[1] + Math.cos(y) * u - Math.sin(y) * v;
        assert.ok(heightAt(o, x, z, 6 + t) - (p.y + u * Math.tan(p.pitch) + v * Math.tan(p.roll)) < 1e-6); } } }
});
test('underwater sun: refracted inside the Snell window (≥ 41.4° elevation), straight up for a zenith sun', () => {
  const up = sunUnder([0, 1, 0]); assert.ok(Math.abs(up[1] - 1) < 1e-9);
  for (const el of [2, 10, 30, 60]) { const e = el * Math.PI / 180, s = sunUnder([Math.cos(e), Math.sin(e), 0]); assert.ok(Math.asin(s[1]) * 180 / Math.PI >= 41.4 - 1e-6); assert.ok(s[0] > 0); }
});
