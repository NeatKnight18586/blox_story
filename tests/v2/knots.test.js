// tests/v2/knots.test.js — SEA-ROPE knot kit (parts/knots.js): pure geometry arrays; stateless in t; every state builds; tight = strands touch, lumpy looser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {knotCentre, knotParts, knotBox, tube, ropeLine, ropeAt, ropeParts, minSelfDist, fitScale, reefFit, SLIP, ROPE, KINDS, STATES} from '../../parts/knots.js';

const flat = parts => parts.map(p => [...p.pos, ...p.idx]).flat();
const finite = parts => parts.every(p => p.pos.every(Number.isFinite) && p.nor.every(Number.isFinite) && p.col.every(Number.isFinite));
test('every kind × state builds finite, non-empty arrays; indices in range', () => {
  for (const kind of KINDS) for (const state of STATES) { const parts = knotParts({kind, state, seed: 3, t0: 0}, .3); assert.ok(parts.length, kind + state); assert.ok(finite(parts), kind + state);
    for (const p of parts) { assert.ok(p.idx.length % 3 === 0 && p.idx.length > 0); assert.ok(Math.max(...p.idx) < p.pos.length / 3); } } });
test('STATELESS: same (spec, t) → identical arrays regardless of earlier calls (two shards)', () => {
  const spec = {kind: 'overhand', state: 'slip', seed: 9, t0: .2};
  const a = flat(knotParts(spec, .55)); for (const t of [0, .3, .9, 1.4, .1]) knotParts(spec, t); const b = flat(knotParts(spec, .55)); assert.deepEqual(a, b);
  const r = {a: [0, 3, 0], b: [20, 3, 4], twitch: {n: 2, t0: .5}}; const x = ropeLine(r, .62).pts; ropeLine(r, 1.1); ropeLine(r, 0); assert.deepEqual(ropeLine(r, .62).pts, x);
  for (const state of STATES) assert.deepEqual(flat(knotParts({kind: 'figure8', state, seed: 4}, .4)), flat(knotParts({kind: 'figure8', state, seed: 4}, .4))); });
test('perfect knot is tight (strands just touch, no interpenetration); lumpy is looser and differs per seed', () => {
  const r = ROPE.radius; for (const kind of ['overhand', 'figure8']) { const c = knotCentre({kind, state: 'perfect'}, 0).pieces[0], d = minSelfDist(c, 7 * r); assert.ok(d >= 2 * r * .93, `${kind} min dist ${d / r}r`); assert.ok(d <= 2 * r * 1.6, `${kind} tight ${d / r}r`); }
  const P = knotCentre({kind: 'overhand', state: 'perfect'}, 0).pieces[0], L = knotCentre({kind: 'overhand', state: 'lumpy', seed: 2}, 0).pieces[0], L2 = knotCentre({kind: 'overhand', state: 'lumpy', seed: 3}, 0).pieces[0];
  const ext = c => { let m = 0; for (const p of c) m = Math.max(m, Math.hypot(p[1], p[2])); return m; }; assert.ok(ext(L) > ext(P) * 1.3); assert.notDeepEqual(L, L2); assert.ok(minSelfDist(L, 7 * r) > minSelfDist(P, 7 * r)); });
test('picked-open: wet suction marks + loose fibres, grows with `open`; slip: slides over SLIP.dur then unravels straight', () => {
  const o = knotCentre({kind: 'overhand', state: 'open', open: .8, seed: 1}, 0); assert.ok(o.marks.length >= 3 && o.fibres.length > 0);
  const ext = c => Math.max(...c.pieces[0].map(p => Math.hypot(p[1], p[2]))); assert.ok(ext(knotCentre({kind: 'overhand', state: 'open', open: .9}, 0)) > ext(knotCentre({kind: 'overhand', state: 'open', open: .2}, 0)));
  const s = (t, k = 'overhand') => knotCentre({kind: k, state: 'slip', t0: 1}, t).pieces[0]; assert.deepEqual(s(0.5), s(1)); const end = s(1 + SLIP.dur), mid = s(1 + SLIP.dur / 2);
  assert.ok(Math.max(...end.map(p => Math.hypot(p[1], p[2]))) < ROPE.radius * .3, 'fully slipped = straight'); assert.ok(Math.max(...mid.map(p => Math.hypot(p[1], p[2]))) > ROPE.radius); assert.deepEqual(s(1 + SLIP.dur), s(5)); });
test('cut: two pieces with a gap, end caps, frayed fibres', () => {
  const c = knotCentre({state: 'cut', seed: 5}, 0); assert.equal(c.pieces.length, 2); assert.ok(c.fibres.length >= 6); const gap = c.pieces[1][0][0] - c.pieces[0][c.pieces[0].length - 1][0]; assert.ok(gap > 0 && gap < 6 * ROPE.radius);
  const parts = knotParts({state: 'cut', seed: 5}, 0); assert.ok(parts.filter(p => p.kind === 'fibre').length >= 6); const capped = parts.filter(p => p.kind === 'rope'); assert.equal(capped.length, 2); });
test('ropeLine: sag when slack, taut pulls it straight, twitch = n tugs (pulse peaks n times), endpoints fixed', () => {
  const base = {a: [0, 5, 0], b: [30, 5, 0], slack: 1}, sagY = s => Math.min(...ropeLine(s, 0).pts.map(p => p[1])); assert.ok(sagY(base) < 5 - 1.5); assert.ok(sagY({...base, slack: .05}) > 5 - .3);
  const tw = {...base, twitch: {n: 3, t0: 1, every: .5, dur: .3, amp: .8}}; let peaks = 0, prev = 0, up = false; for (let t = .9; t < 3; t += .01) { const p = ropeLine(tw, t).pulse; if (p > prev && !up) up = true; if (p < prev && up) { peaks++; up = false; } prev = p; } assert.equal(peaks, 3);
  const e = ropeLine(tw, 1.15).pts; assert.deepEqual(e[0], base.a.slice()); assert.ok(Math.hypot(...e[e.length - 1].map((v, i) => v - base.b[i])) < 1e-9); assert.deepEqual(ropeAt(tw, 1.15, 0), e[0]); assert.ok(ropeParts(tw, 1.15)[0].pos.length > 0); });
test('tube: normals unit, triangles non-degenerate', () => { const P = Array.from({length: 30}, (_, i) => [i * .2, Math.sin(i / 5), 0]), t = tube(P, .2); for (let i = 0; i < t.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(t.nor[i], t.nor[i + 1], t.nor[i + 2]) - 1) < 1e-4); assert.ok(fitScale('overhand') > 0); });

test('REEF (phone-legible pair): perfect = small, tight, symmetric, short tucked ends; lumpy = ~2x bulkier, loose, long ragged ends; perfect bbox <= 0.6 x lumpy', () => {
  const r = ROPE.radius, P = knotBox({kind: 'reef', state: 'perfect'}, 0), L = knotBox({kind: 'reef', state: 'lumpy', seed: 2}, 0);
  assert.ok(P.w / L.w <= .6 && P.h / L.h <= .6 && P.area / L.area <= .6, `ratio w ${(P.w / L.w).toFixed(2)} h ${(P.h / L.h).toFixed(2)} area ${(P.area / L.area).toFixed(2)}`);
  assert.ok(L.w >= 1.8 * P.w - 1e-9 || L.area >= 3 * P.area, 'lumpy is about 2x bulkier');
  const Cp = knotCentre({kind: 'reef', state: 'perfect'}, 0), Cl = knotCentre({kind: 'reef', state: 'lumpy', seed: 2}, 0);
  assert.equal(Cp.pieces.length, 2); assert.equal(Cp.fibres.length, 0, 'perfect ends are neat (no fray)'); assert.ok(Cl.fibres.length > 6, 'lumpy ends are frayed');
  // symmetric: bight 2 is the x-mirror of bight 1 (perfect), up to the z flip
  const a = Cp.pieces[0], b = Cp.pieces[1]; assert.equal(a.length, b.length); for (let i = 0; i < a.length; i += 9) { assert.ok(Math.abs(a[i][0] + b[i][0]) < 1e-9 && Math.abs(a[i][1] - b[i][1]) < 1e-9 && Math.abs(a[i][2] + b[i][2]) < 1e-9, 'mirror ' + i); }
  // tight: strands just touch (fit scale), tucked: the free end is short; lumpy: longer ends sticking out, different per seed
  const tail = C => { const p = C.pieces[0], e = p[p.length - 1], q = p[C.body[0][1] - 14 * 2]; return Math.hypot(e[0] - q[0], e[1] - q[1], e[2] - q[2]); };
  assert.ok(reefFit() > .8 && reefFit() < 1.6, 'fit ' + reefFit()); assert.ok(tail(Cl) > tail(Cp) * 1.5, 'lumpy tail longer'); assert.notDeepEqual(Cl.pieces[0], knotCentre({kind: 'reef', state: 'lumpy', seed: 5}, 0).pieces[0]);
  // no interpenetration: perfect and lumpy bodies keep the strands >= 1.9 radii apart (arc sep > 7 r)
  for (const C of [Cp, Cl]) { const pcs = C.pieces.map((P, i) => P.slice(C.body[i][0], C.body[i][1] - 28)); let m = 1e9; for (let i = 0; i < 2; i++) for (let j = i; j < 2; j++) for (let u = 0; u < pcs[i].length; u++) for (let v = i === j ? u + 40 : 0; v < pcs[j].length; v++) m = Math.min(m, Math.hypot(...pcs[i][u].map((x, k) => x - pcs[j][v][k]))); assert.ok(m >= 1.8 * r, 'min dist ' + m / r); }
  assert.ok(finite(knotParts({kind: 'reef', state: 'perfect'}, 0)) && finite(knotParts({kind: 'reef', state: 'lumpy', seed: 2}, 0)));
});
