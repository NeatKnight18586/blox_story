// R2c: steady follow (engine/steadycam.js) + camera smoothness gate (scripts/v2/camgate.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import {steadyProxy, springStep, deadStuds, steadyCtx} from '../../engine/steadycam.js';
import {judgeCam, rootSpeed, velocities} from '../../scripts/v2/camgate.js';
import {sampleCameraSteady, sampleCamera} from '../../engine/camera.js';
import {paletteFollow} from '../../engine/camtpl.js';

// a walker: ramp up 0.25 s, constant 6 studs/s, with a 0.12-stud vertical bob and a 0.1-stud side sway per step
const walker = t => { const ramp = t < .25 ? t * t / (2 * .25) * 6 : 6 * (t - .125); return [ramp + .1 * Math.sin(t * 7), 3 + .12 * Math.abs(Math.sin(t * 3.5)), .1 * Math.sin(t * 3.5)]; };
test('spring step is exact for a critically damped spring', () => { let x = 0, v = 0; for (let i = 0; i < 600; i++) [x, v] = springStep(x, v, 1, 2 / .6, 1 / 60); assert.ok(Math.abs(x - 1) < 1e-6 && Math.abs(v) < 1e-6); });
test('proxy ignores the bob and the sway, tracks the path, stays continuous', () => {
  const px = steadyProxy(walker, 5, {dead: deadStuds(6, 9 / 16)}), ys = [], vs = [];
  for (let i = 0; i <= 300; i++) { const t = i / 60; ys.push(px.at(t)[1]); vs.push(px.vel(t)[0]); }
  assert.ok(Math.max(...ys.slice(200)) - Math.min(...ys.slice(200)) < .04, 'vertical bob < 4 cm');
  const lag = walker(5)[0] - px.at(5)[0]; assert.ok(Math.abs(lag) < 1.2, 'the led proxy sits within 1.2 studs of the walker ' + lag);
  assert.ok(Math.abs(vs[299] - 6) < .9, 'cruise speed matched ' + vs[299]);
});
test('dead zone: an actor that stays inside it does not move the camera', () => {
  const px = steadyProxy(t => [.3 * Math.sin(t * 5), 0, 0], 3, {dead: .5, lead: 0}); for (let i = 0; i <= 180; i++) assert.ok(Math.abs(px.at(i / 60)[0]) < 1e-9);
});
test('camera gate: proxy camera is continuous, the raw-root camera at a stop / start is not', () => {
  const cams = []; const px = steadyProxy(walker, 4, {dead: .3}); for (let i = 0; i <= 240; i++) { const q = px.at(i / 60); cams.push({p: [q[0] + 2, 4.2, q[2] + 19], t: [q[0], 3.2, q[2] - 2]}); }
  const j = judgeCam(cams); assert.ok(j.pass, JSON.stringify([j.pos, j.aim]));
  const bad = []; for (let i = 0; i <= 240; i++) { const x = i < 120 ? 0 : (i - 120) * .1; bad.push({p: [x, 4, 19], t: [x, 3, -2]}); }   // a step in speed at frame 120
  assert.ok(!judgeCam(bad).pass, 'a velocity step must fail');
  assert.equal(velocities(bad).pos.length, 240);
});
test('root speed gate', () => { const xs = Array.from({length: 120}, (_, i) => i * .1); assert.ok(rootSpeed(xs).pass); xs.forEach((_, i) => { if (i % 2) xs[i] += .02; }); assert.ok(!rootSpeed(xs).pass); });
test('camera.js: opt-in steady follow; off = the raw follow', () => {
  const shot = {move: 'track', follow: 'a', duration: 4, from: {position: [0, 1, 18], target: [0, 3, 0], fov: 40}, to: {position: [0, 1, 18], target: [0, 3, 0], fov: 40}, ease: 'linear'};
  const at = (n, t) => walker(t), raw = sampleCamera(shot, 2, {a: walker(2)}), off = sampleCameraSteady(shot, 2, at);
  assert.deepEqual(raw.position, off.position);
  const on = sampleCameraSteady({...shot, steady: true}, 2, at); assert.ok(on.position[0] < raw.position[0], 'the steady camera lags the walker');
});
test('palette follow: default on, steady:false = raw', () => {
  const sceneAt = t => { const p = walker(t); return {subject: {foot: [p[0], 0, p[2]], top: [p[0], 5.2, p[2]], chin: [p[0], 4.2, p[2]], eyes: [p[0], p[1] + 1.2, p[2]], face: [0, 1], headW: 1.5, H: 5}, layers: [], crowd: []}; };
  const a = paletteFollow('ecu', sceneAt, 2), b = paletteFollow('ecu', sceneAt, 2, {steady: false});
  assert.ok(a.steady && !b.steady && a.proxy);
});
test('steadyCtx shifts every subject point to the proxy', () => {
  const ctx = {subjectAt: (n, t) => ({eyes: [t * 6, 4, 0], foot: [t * 6, 0, 0], H: 5, face: [0, 1]}), cacheKey: 'x'}, s = steadyCtx(ctx, 'a', 3), p = s.subjectAt('a', 2);
  assert.ok(p.eyes[0] < 12 && Math.abs(p.eyes[0] - p.foot[0]) < 1e-9 && Math.abs(p.eyes[1] - p.foot[1] - 4) < 1e-9);
});
