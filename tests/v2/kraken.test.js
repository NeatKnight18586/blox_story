// KRAKEN-1b tentacle kit (parts/kraken.js): pure maths on the rig arm data (parts/kraken-arm.json from the CC-BY-4.0 Octopus rig by Dirk.z)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {KRAKEN, armSpec, radiusAt, fkJoints, helixJoints, wrapJoints, fabrik, jointsAt, spine, crossings, splashesAt, suckerLayout, eyeState} from '../../parts/kraken.js';

const arm = JSON.parse(readFileSync(new URL('../../parts/kraken-arm.json', import.meta.url))), spec = armSpec(arm);
const boneLens = J => J.slice(1).map((p, i) => Math.hypot(p[0] - J[i][0], p[1] - J[i][1], p[2] - J[i][2]));
const close = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

test('scale: length 3 x deck, base = beam, smooth taper to a fine tip, rig bones', () => {
  assert.equal(spec.rigBones, 17); assert.equal(spec.n, 17 * spec.sub); assert.ok(close(spec.L, 3 * 101.4, 1e-9)); assert.ok(close(spec.cum[spec.n], spec.L, 1e-6));
  assert.ok(close(radiusAt(spec, 0) * 2, 34.13, .01), 'base diameter = the hero beam');
  assert.ok(radiusAt(spec, 1) < .5, 'fine tip'); let prev = 1e9; for (let s = 0; s <= 1.0001; s += .01) { const r = radiusAt(spec, Math.min(1, s)); assert.ok(r <= prev + 1e-9, 'monotone taper at ' + s); prev = r; }
});
test('FK keeps the bone lengths and puts (1 - out) L on the water', () => {
  for (const p of ['idle', 'rise', 'curl', 'sink']) { const o = KRAKEN.motion[p].to, J = fkJoints(spec, o, {anchor: [10, -5], yaw: 30, wl: 2, t: 1.3}), s0 = (1 - o.out) * spec.L;
    boneLens(J).forEach((l, i) => { const W = [10, 2, -5]; if (spec.cum[i] < s0 && spec.cum[i + 1] > s0) l = Math.hypot(...J[i].map((v, c) => v - W[c])) + Math.hypot(...J[i + 1].map((v, c) => v - W[c])); assert.ok(close(l, spec.bones[i], 1e-6), p + ' bone ' + i); }); }
  const J = fkJoints(spec, {out: .5, lean: 0, curl: 0, sway: 0}, {anchor: [0, 0]}); assert.ok(close(J[spec.n][1], spec.L / 2, 1e-6));
});
test('wrap: helix coils never touch, the arm keeps its lengths, tip climbs the mast', () => {
  const tg = {at: [0, 0], y0: 20, r: 1.2, from: [-30, 0]}, {k0, helix} = helixJoints(spec, tg), M = KRAKEN.motion.wrap;
  for (let i = k0; i < spec.n; i++) { const r = radiusAt(spec, spec.cum[i] / spec.L); assert.ok(M.pitchK * 2 * r >= 2 * r * 1.05, 'pitch > the arm diameter'); }
  assert.ok(helix[helix.length - 1][1] > tg.y0 + 10, 'climbs');
  const J = wrapJoints(spec, tg, {anchor: [-30, 0], wl: 0}); assert.equal(J.length, spec.n + 1);
  boneLens(J).slice(k0).forEach((l, i) => assert.ok(close(l, spec.bones[k0 + i], .05 * spec.bones[k0 + i])));
});
test('FABRIK reaches a reachable point with exact bone lengths', () => {
  const J0 = fkJoints(spec, KRAKEN.motion.idle.to, {anchor: [0, 0]}), tgt = [60, 80, 20], J = fabrik(J0, spec.bones, tgt);
  assert.ok(Math.hypot(J[spec.n][0] - 60, J[spec.n][1] - 80, J[spec.n][2] - 20) < .1); boneLens(J).forEach((l, i) => assert.ok(close(l, spec.bones[i], 1e-6)));
});
test('timeline: rise -> curl -> wrap -> sink is continuous (pure in t)', () => {
  const tg = {at: [40, 0], y0: 20, r: 1.2, from: [0, 0]}, seq = [{preset: 'rest', t0: 0}, {preset: 'rise', t0: 0}, {preset: 'curl', t0: 1.5}, {preset: 'wrap', t0: 2.5, target: tg}, {preset: 'sink', t0: 4.5}];
  let prev = jointsAt(spec, seq, 0, {anchor: [0, 0]}), maxJump = 0;
  for (let t = 1 / 60; t < 6; t += 1 / 60) { const J = jointsAt(spec, seq, t, {anchor: [0, 0]}); maxJump = Math.max(maxJump, ...J.map((p, i) => Math.hypot(p[0] - prev[i][0], p[1] - prev[i][1], p[2] - prev[i][2]))); prev = J; }
  assert.ok(maxJump < 25, 'no joint jumps more than 25 studs in a 60 fps frame: ' + maxJump.toFixed(2));
  const a = jointsAt(spec, seq, 3.3, {anchor: [0, 0]}), b = jointsAt(spec, seq, 3.3, {anchor: [0, 0]}); assert.deepEqual(a, b);
});
test('suckers: two rows on the underside, shrinking toward the tip', () => {
  const L = suckerLayout(spec); assert.ok(L.length > 120); for (const row of [0, 1]) { const r = L.filter(q => q.row === row); for (let i = 1; i < r.length; i++) assert.ok(r[i].a <= r[i - 1].a + 1e-9); assert.ok(r.every(q => Math.abs(q.th) < Math.PI / 2)); }
});
test('water: crossings + entry / exit splashes', () => {
  const flat = () => 0, J = fkJoints(spec, {out: .4, lean: 0, curl: 0, sway: 0}, {anchor: [0, 0]}), F = spine(spec, J, 200), c = crossings(F, flat, 0);
  assert.equal(c.length, 1); assert.ok(Math.hypot(c[0].x, c[0].z) < 1);
  const crossAt = tau => tau < 1 ? [] : [{x: 0, z: 0, y: 0, r: 10, s: .6}], ev = splashesAt(crossAt, 1.5);
  assert.ok(ev.some(e => e.kind === 'entry' && close(e.t0, 1, 1e-9)));
  const ev2 = splashesAt(tau => tau < 2 ? [{x: 0, z: 0, y: 0, r: 10, s: .6}] : [], 2.3); assert.ok(ev2.some(e => e.kind === 'exit'));
});
test('eye: blink closes, look-at key switches', () => {
  const k = [{t0: 0, open: 1, look: null}, {t0: 1, open: 1, look: [1, 2, 3]}], b = [{t0: .2, dur: .3}];
  assert.ok(eyeState(k, b, .35).open < .05); assert.equal(eyeState(k, b, .1).open, 1); assert.deepEqual(eyeState(k, b, 2).look, [1, 2, 3]);
});
test('KRAKEN-1d: one continuous taper (no constant-radius sleeve) and an organic coil (tighter on top, loose tip)', () => {
  for (let s = 0; s < .93; s += .02) assert.ok(radiusAt(spec, s + .02) < radiusAt(spec, s) * .995, 'narrows everywhere, s = ' + s.toFixed(2));
  const tg = {at: [0, 0], y0: 20, r: 1.2, from: [-30, 0]}, {k0, helix} = helixJoints(spec, tg), n = helix.length, d = i => Math.hypot(helix[i][0], helix[i][2]);
  assert.ok(d(n - 1) > d(Math.floor(n * .7)) + 4, 'the tip lets go of the mast');
});
