// RIG-2 giant v2 kit (parts/giant2.js): pure parts only (beard shape, fog layout, the fog gate).
import test from 'node:test';
import assert from 'node:assert/strict';
import {GIANT_V2, beardLen, beardDir, fogLayout, fogGate} from '../../parts/giant2.js';

const B = GIANT_V2.beards;

test('giant v2: the three beards differ at a glance (chin length, jaw length, fork)', () => {
  const chin = v => beardLen(B[v], 0, -.5), jaw = v => beardLen(B[v], .9, -.5);
  assert.ok(chin('faceB') > 1.5 * chin('faceA'), 'B long pointed vs A spade');
  assert.ok(chin('faceA') > 1.3 * chin('faceC'), 'A full vs C short');
  assert.ok(jaw('faceB') / chin('faceB') < .6, 'B tapers to a point');
  assert.ok(jaw('faceC') / chin('faceC') > .9, 'C is wide: the jaw corners as long as the chin');
  assert.ok(beardLen(B.faceC, .25, -.5) > beardLen(B.faceC, 0, -.5), 'C forks: the centre line shorter than beside it');
  for (const v of GIANT_V2.variants) { assert.ok(beardLen(B[v], 0, .1) < beardLen(B[v], 0, -.5), v + ': the moustache hangs short'); assert.ok(beardLen(B[v], 2, -.5) >= .12); }
});

test('giant v2: beard cards hang down; a pointed beard pulls in, a spread beard flares out', () => {
  for (const v of GIANT_V2.variants) for (const s of [-.8, 0, .8]) assert.equal(beardDir(B[v], s, -.5)[1], -1);
  assert.ok(beardDir(B.faceB, .8, -.5)[0] < 0 && beardDir(B.faceB, -.8, -.5)[0] > 0, 'B points in');
  assert.ok(beardDir(B.faceC, .8, -.5)[0] > 0 && beardDir(B.faceC, -.8, -.5)[0] < 0, 'C flares out');
});

test('giant v2: fog puffs are deterministic, on the arms/body anchors, within their radius', () => {
  const a = fogLayout(), b = fogLayout();
  assert.deepEqual(a, b);
  const n = GIANT_V2.fog.anchors.reduce((s, x) => s + x[1], 0); assert.equal(a.length, n);
  const R = Object.fromEntries(GIANT_V2.fog.anchors.map(([bone, , r]) => [bone, r]));
  for (const p of a) { assert.ok(p.bone in R); assert.ok(Math.hypot(p.off[0], p.off[1], p.off[2]) <= R[p.bone] + 1e-9); assert.ok(p.size >= GIANT_V2.fog.size[0] && p.size <= GIANT_V2.fog.size[1]); }
  assert.equal(GIANT_V2.mist.anchors.length, 0, 'the old additive mist cards are off in v2');
});

test('giant v2: the fog gate fails a bright cluster above the sky and passes soft fog', () => {
  const w = 60, h = 60, sky = new Uint8Array(w * h), L = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x < 30) { sky[i] = 1; L[i] = 180; } else L[i] = 120; }
  const soft = Float32Array.from(L); for (let y = 20; y < 40; y++) for (let x = 25; x < 45; x++) soft[y * w + x] = Math.min(178, soft[y * w + x] + 40);
  const r1 = fogGate(soft, sky, w, h, [10, 10, 50, 50]); assert.equal(r1.pass, true); assert.equal(r1.skyRef, 180);
  const hot = Float32Array.from(L); for (let y = 30; y < 36; y++) for (let x = 35; x < 41; x++) hot[y * w + x] = 240;
  const r2 = fogGate(hot, sky, w, h, [10, 10, 50, 50]); assert.equal(r2.pass, false); assert.equal(r2.worstCluster, 240);
  const speck = Float32Array.from(L); speck[33 * w + 38] = 255;   // one hot pixel is not a cluster
  assert.equal(fogGate(speck, sky, w, h, [10, 10, 50, 50]).pass, true);
});

test('giant v2: the fog gate takes its sky reference from the frame without fog', () => {
  const w = 40, h = 40, sky = new Uint8Array(w * h).fill(1), L0 = new Float32Array(w * h).fill(150), L = new Float32Array(w * h);
  for (let y = 10; y < 20; y++) for (let x = 10; x < 20; x++) L[y * w + x] = 175;   // fog raised these over a sky of 150
  assert.equal(fogGate(L, sky, w, h, [0, 0, 40, 40], L0).pass, false);
  const soft = new Float32Array(w * h); for (let y = 10; y < 20; y++) for (let x = 10; x < 20; x++) soft[y * w + x] = 140;
  assert.equal(fogGate(soft, sky, w, h, [0, 0, 40, 40], L0).pass, true);
});
