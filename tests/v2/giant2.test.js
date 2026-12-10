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

// ---- RIG-3b: beard spring bones (stateless in t) + the vest island filter
import {BEARD_SPRINGS, beardSim, beardRunner, headTurn, smallIslandMask, GIANT_V3B} from '../../parts/giant2.js';

test('giant v3b springs: frame t rendered ALONE == frame t inside a run (bitwise), forwards, backwards and on odd times', () => {
  const S = BEARD_SPRINGS, m = headTurn(30, .2, 1.2), run = beardRunner(S, m), times = [];
  for (let k = 0; k <= 96; k++) times.push(k / 24);                 // a 24 fps run, 4 s
  for (const t of times) assert.deepEqual(run.at(t), beardSim(S, m, t), 't=' + t);
  for (const t of [3.3, .5, 1.37, 2.0001, 0]) assert.deepEqual(run.at(t), beardSim(S, m, t), 'jump to t=' + t);   // a shard starting anywhere
  assert.deepEqual(beardSim(S, m, 1.5), beardSim(S, m, 1.5));
});

test('giant v3b springs: subtle (tip ≤ 8° in a 30° head turn), the beard lags the turn and settles', () => {
  const S = BEARD_SPRINGS, m = headTurn(30, .2, 1.2), tip = t => beardSim(S, m, t)[S.K - 1].absSide / (Math.PI / 180);
  let mx = 0, late = 0; for (let t = 0; t <= 6; t += 1 / 30) { mx = Math.max(mx, Math.abs(tip(t))); if (t > 3.5) late = Math.max(late, Math.abs(tip(t))); }
  assert.ok(mx <= S.maxTipDeg, 'tip swing ' + mx.toFixed(2) + '° ≤ 8°');
  assert.ok(mx >= 2, 'the beard visibly moves (' + mx.toFixed(2) + '°)');
  assert.ok(late < 1.5, 'it settles (only breath + wind after 3.5 s: ' + late.toFixed(2) + '°)');
  assert.ok(Math.abs(tip(0)) < 1e-9, 'at the shot start the beard is at rest');
  const still = () => ({yaw: 0}); let w = 0; for (let t = 0; t <= 6; t += 1 / 15) w = Math.max(w, Math.abs(beardSim(S, still, t)[S.K - 1].absSide / (Math.PI / 180)));
  assert.ok(w > .05 && w < 1.5, 'a slight wind sway without head motion (' + w.toFixed(2) + '°)');
  assert.equal(S.K >= 4 && S.K <= 5, true);
});

test('giant v3b vest: small mesh islands (pockets, straps, rivets) are found and dropped; the big ones kept', () => {
  const quad = (o) => [o, o + 1, o + 2, o + 1, o + 3, o + 2], big = [], n = 400;   // a 100-quad strip (400 verts) + two 4-vert islands
  for (let k = 0; k < 100; k++) big.push(...quad(k * 4), ...(k < 99 ? [k * 4 + 2, k * 4 + 3, k * 4 + 4] : []));
  const idx = [...big, ...quad(n), ...quad(n + 4)], r = smallIslandMask(idx, n + 8, .08);
  assert.equal(r.islands, 3); assert.equal(r.dropped, 2); assert.equal(r.droppedVerts, 8);
  assert.equal(r.mask[0], 0); assert.equal(r.mask[n], 1); assert.equal(r.mask[n + 7], 1);
  assert.equal(GIANT_V3B.outfit.v3b, true); assert.ok(GIANT_V3B.hair.groom.beardCards <= GIANT_V3B.hair.beardCards / 2.5 && GIANT_V3B.hair.groom.beardW >= 1.7 * GIANT_V3B.hair.beardW, 'fewer, bigger clumps');
  // RIG-3b (8f1852dd, T10): the fog DENSITY is back to RIG-2 (every field equal) and only its light factor is .36 (was .55):
  // at .55 the RIG-2 fog read brighter than the farm sky (fog gate). The giant is locked at that value (GIANT_V3D), so it is pinned here.
  const {light: l3b, ...dens3b} = GIANT_V3B.fog, {light: l2, ...dens2} = GIANT_V2.fog;
  assert.deepEqual(dens3b, dens2, 'RIG-3b fog = the RIG-2 density');
  assert.equal(l2, .55); assert.equal(l3b, .36, 'RIG-3b fog light factor .36 (fog never brighter than the sky)');
});
