// RIG-1 beanstalk kit (parts/beanstalk.js): the kraken arm chain stood upright at stalk scale. Pure maths only (no three).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STALK, stalkSpec, vineSpec, stalkParams, stalkJoints, stalkStill, tierFrames, leafLayout, leafPlace, vineRest, vinePoints, tipOffset, stalkSpine} from '../../parts/beanstalk.js';
import {KRAKEN, armSpec, radiusAt} from '../../parts/kraken.js';

const arm = JSON.parse(readFileSync(new URL('../../parts/kraken-arm.json', import.meta.url))), spec = stalkSpec(arm), vspec = vineSpec(arm);
const boneLens = J => J.slice(1).map((p, i) => Math.hypot(p[0] - J[i][0], p[1] - J[i][1], p[2] - J[i][2]));
const close = (a, b, e = 1e-6) => Math.abs(a - b) <= e, D = Math.PI / 180;

test('one code path: the stalk is the kraken rig chain (17 bones) at stalk scale; the kraken spec is unchanged', () => {
  assert.equal(spec.rigBones, 17); assert.equal(spec.n, 17 * STALK.scale.sub); assert.ok(close(spec.L, 1200, 1e-9)); assert.ok(close(spec.R0, 24, 1e-9));
  const k = armSpec(arm); assert.ok(close(k.L, KRAKEN.scale.lengthK * KRAKEN.scale.deckL, 1e-9)); assert.ok(close(k.R0, KRAKEN.scale.beam / 2, 1e-9));
  assert.equal(KRAKEN.scale.lengthK, 3); assert.equal(KRAKEN.mesh.rings, 720);
});
test('gentle taper: monotone, top ≈ a third of the base, never below tipR', () => {
  let prev = 1e9; for (let s = 0; s <= 1.0001; s += .01) { const r = radiusAt(spec, Math.min(1, s)); assert.ok(r <= prev + 1e-9, 'monotone at ' + s); assert.ok(r >= STALK.scale.tipR - 1e-9); prev = r; }
  const q = radiusAt(spec, .92) / spec.R0; assert.ok(q > .4 && q < .6, 'radius under the Last Floor = ' + q.toFixed(2) + ' × base');
  assert.ok(radiusAt(spec, .5) / spec.R0 > .75, 'no fast pinch in the middle');
});
test('lean 0 / 4 / 8°: vertical, tip offset ≈ L sin(lean), every tier tilts by the lean; bone lengths kept', () => {
  for (const lean of [0, 4, 8]) { const J = stalkJoints(spec, stalkStill({lean}), 0, {anchor: [12, -7], yaw: 30, ground: 2});
    assert.deepEqual(J[0].map(v => +v.toFixed(9)), [12, 2, -7]);
    boneLens(J).forEach((l, i) => assert.ok(close(l, spec.bones[i], 1e-6), 'bone ' + i));
    assert.ok(close(tipOffset(J), spec.L * Math.sin(lean * D), 1e-6), 'tip offset at ' + lean);
    const tf = tierFrames(stalkSpine(spec, J, 240)); assert.equal(tf.length, 5); for (const q of tf) assert.ok(close(q.tiltDeg, lean, .05), q.name + ' tilt ' + q.tiltDeg);
    if (lean) { const d = [J[spec.n][0] - 12, J[spec.n][2] + 7], h = Math.atan2(d[0], d[1]) / D; assert.ok(close(h, 30, 1e-6), 'leans toward yaw'); } }
});
test('bend (load at the top): the top tiers tilt more than the low ones; straighten returns to vertical', () => {
  const seq = [{preset: 'lean', t0: 0, pose: {lean: 4}}, {preset: 'bend', t0: 3}, {preset: 'straighten', t0: 8}];
  const at = t => tierFrames(stalkSpine(spec, stalkJoints(spec, seq, t), 240));
  const b = at(5.5); assert.ok(b[4].tiltDeg > b[0].tiltDeg + 8, 'top tier bows over: ' + b.map(q => q.tiltDeg.toFixed(1)));
  assert.ok(close(at(2.99)[0].tiltDeg, at(3)[0].tiltDeg, .05), 'continuous at the segment start');
  const s = at(20); for (const q of s) assert.ok(q.tiltDeg < .5, 'straight again: ' + q.tiltDeg);
});
test('motion presets are data; pure in t (same t → same joints, any call order); sway = a few studs at the top', () => {
  for (const k of ['rest', 'still', 'lean', 'sway', 'bend', 'straighten']) assert.ok(STALK.motion[k]?.to, k);
  const seq = [{preset: 'sway', t0: -10}], a = stalkJoints(spec, seq, 3.7), _ = stalkJoints(spec, seq, 9.1), b = stalkJoints(spec, seq, 3.7);
  assert.deepEqual(a, b);
  let mx = 0; for (let t = 0; t < 10; t += .25) mx = Math.max(mx, tipOffset(stalkJoints(spec, seq, t))); assert.ok(mx > .5 && mx < 12, 'wind sway at the top = ' + mx.toFixed(2) + ' studs');
  assert.throws(() => stalkParams([{preset: 'nope', t0: 0}], 0), /unknown motion preset nope/);
  assert.equal(stalkParams([{preset: 'lean', t0: 0, pose: {lean: 7}}], 1).lean, 7);
});
test('leaves: the first leaf near the ground, one big leaf just under each tier, small leaves between, on the bark', () => {
  const L = leafLayout(spec); assert.equal(L.filter(l => l.big).length, 1 + STALK.tiers.length); assert.equal(L.length, 1 + STALK.tiers.length * (STALK.leaves.perGap + 1));
  assert.ok(L[0].big && L[0].s * spec.L < 8, 'first leaf barely off the ground');
  for (const q of STALK.tiers) assert.ok(L.some(l => l.big && q.s - l.s > 0 && q.s - l.s < .03), 'big leaf under ' + q.name);
  const J = stalkJoints(spec, stalkStill({lean: 8}), 0), F = stalkSpine(spec, J, 300);
  for (const l of L) { const P = leafPlace(spec, F, l), c = F[Math.round(l.s * 299)].c, d = Math.hypot(...P.p.map((v, i) => v - c[i])); assert.ok(Math.abs(d - radiusAt(spec, l.s)) < radiusAt(spec, l.s) * .12 + .3, 'leaf on the bark at s ' + l.s.toFixed(3));
    assert.ok(P.out[1] > 0, 'blade lifted'); }
});
test('vine: kraken helixJoints round the stalk, 5–12 turns, rides the posed stalk outside the bark', () => {
  const R = vineRest(spec, vspec); let turns = 0; for (let i = 1; i < R.length; i++) { let d = R[i].th - R[i - 1].th; d = (d + 3 * Math.PI) % (2 * Math.PI) - Math.PI; turns += d / (2 * Math.PI); }
  assert.ok(Math.abs(turns) > 5 && Math.abs(turns) < 12, 'turns ' + turns.toFixed(2)); assert.ok(R[R.length - 1].s > .9 && R[R.length - 1].s <= STALK.vine.stopS);
  for (const lean of [0, 8]) { const J = stalkJoints(spec, stalkStill({lean}), 0), F = stalkSpine(spec, J, 300), V = vinePoints(spec, vspec, F, R);
    for (const v of V) { const c = F[Math.round(v.s * 299)].c, d = Math.hypot(...v.p.map((x, i) => x - c[i])), r = radiusAt(spec, v.s); assert.ok(d > r * .9 && d < r * 1.15 + 2, 'vine hugs the bark at s ' + v.s.toFixed(3) + ' lean ' + lean); } }
});
test('frames: defined on a perfectly straight stalk, orthonormal, and the same θ faces the same way at lean 0 and 4°', () => {
  const F0 = stalkSpine(spec, stalkJoints(spec, stalkStill({lean: 0}), 0), 120), F4 = stalkSpine(spec, stalkJoints(spec, stalkStill({lean: 4}), 0), 120);
  for (const f of [...F0, ...F4]) { const l = Math.hypot(...f.n), d = f.n[0] * f.t[0] + f.n[1] * f.t[1] + f.n[2] * f.t[2]; assert.ok(close(l, 1, 1e-9) && Math.abs(d) < 1e-9); }
  for (let i = 0; i < 120; i += 17) assert.ok(F0[i].n[0] * F4[i].n[0] + F0[i].n[1] * F4[i].n[1] + F0[i].n[2] * F4[i].n[2] > .99, 'θ = 0 keeps its heading at ring ' + i);
});

// ---- BEANSTALK v2 (owner 2026-12-09): the BRAIDED stalk, opt-in. Stems = kraken helixJoints round the hidden spine.
import {braidStems, stemRest, stemPoints, stemOffset, stemRadius, braidClearance, braidFrame, tendrilPath} from '../../parts/beanstalk.js';
const stems = braidStems(arm, spec), rests = stems.map(st => stemRest(spec, st)), posed = lean => { const F = stalkSpine(spec, stalkJoints(spec, stalkStill({lean}), 0, {yaw: 90})); return {F, P: stems.map((st, i) => stemPoints(spec, F, st, rests[i]))}; };

test('braid: 8–14 stems, each with its own radius, phase, twist and taper; a few thin stems peel off and rejoin', () => {
  assert.ok(stems.length >= 8 && stems.length <= 14, `${stems.length} stems`);
  for (const k of ['r', 'phase', 'turns', 'taper']) assert.ok(new Set(stems.map(s => s[k])).size >= 4, `${k} varies`);
  const peel = stems.filter(s => s.peel); assert.ok(peel.length >= 2 && peel.every(s => s.thin));
  for (const s of peel) { const mid = (s.peel.s0 + s.peel.s1) / 2, inB = stemOffset(spec, s, s.peel.s0 - .02), out = stemOffset(spec, s, mid), back = stemOffset(spec, s, s.peel.s1 + .02);
    assert.ok(out > inB * 1.4 && Math.abs(back / stemOffset(spec, s, s.peel.s1 + .02 + 1e-6) - 1) < .01 && back < out * .8, 'peels out and rejoins'); }
  for (const [i, s] of stems.entries()) { const R = rests[i], tot = R.reduce((a, q, k) => k ? a + Math.atan2(Math.sin(q.th - R[k - 1].th), Math.cos(q.th - R[k - 1].th)) : 0, 0) / (2 * Math.PI);
    assert.ok(Math.abs(tot) > Math.abs(s.turns) * .6 && Math.abs(tot) < Math.abs(s.turns) * 1.6 && Math.sign(tot) === Math.sign(s.turns), `stem ${i}: ${tot.toFixed(2)} turns vs ${s.turns}`);
    assert.ok(R.at(-1).s > .95, `stem ${i} reaches the top (${R.at(-1).s.toFixed(3)})`); }
});
test('braid: no stem ever cuts the spine (lean 0 / 4 / 8°, bent, swaying)', () => {
  for (const lean of [0, 4, 8]) { const {F, P} = posed(lean), c = braidClearance(F, P); assert.ok(c.min > .5, `lean ${lean}: clearance ${c.min.toFixed(2)} at ${JSON.stringify(c.at)}`); }
  const F = stalkSpine(spec, stalkJoints(spec, [{preset: 'lean', t0: 0, pose: {lean: 4}}, {preset: 'bend', t0: 3}], 6)), c = braidClearance(F, stems.map((st, i) => stemPoints(spec, F, st, rests[i])));
  assert.ok(c.min > .5, `bent: ${c.min.toFixed(2)}`);
});
test('braid: the stems follow the spine under lean (same offset in the spine frame, the bundle tip moves with the spine tip)', () => {
  const a = posed(0), b = posed(8);
  for (const [i] of stems.entries()) for (const k of [5, 40, 90, 150]) { const q0 = a.P[i][k], q1 = b.P[i][k]; if (!q0) continue;
    const off = (F, q) => { const f = braidFrame(F, q.s), v = [q.p[0] - f.c[0], q.p[1] - f.c[1], q.p[2] - f.c[2]]; return [v[0] * f.n[0] + v[1] * f.n[1] + v[2] * f.n[2], v[0] * f.b[0] + v[1] * f.b[1] + v[2] * f.b[2], v[0] * f.t[0] + v[1] * f.t[1] + v[2] * f.t[2]]; };
    const o0 = off(a.F, q0), o1 = off(b.F, q1); for (let j = 0; j < 3; j++) assert.ok(Math.abs(o0[j] - o1[j]) < .05, `stem ${i} ring ${k}: ${o0} vs ${o1}`); }
  const top = (F, P) => { let w = 0, e = 0; for (const p of P) for (const q of p) if (q.s > .88 && q.s < .92) { const f = braidFrame(F, q.s); e += Math.hypot(q.p[0] - f.c[0], q.p[2] - f.c[2]) - q.d; w++; } return Math.abs(e / w); };
  assert.ok(top(b.F, b.P) < .5, `the stems stay at their distance round the leaning spine near the top (${top(b.F, b.P).toFixed(3)})`);
  const cx = (P, s0) => P.flatMap(p => p.filter(q => q.s > s0 && q.s < s0 + .02)).reduce((a, q, _, A) => [a[0] + q.p[0] / A.length, a[1] + q.p[2] / A.length], [0, 0]);
  const mv = [cx(b.P, .88)[0] - cx(a.P, .88)[0], cx(b.P, .88)[1] - cx(a.P, .88)[1]], sv = [braidFrame(b.F, .89).c[0] - braidFrame(a.F, .89).c[0], braidFrame(b.F, .89).c[2] - braidFrame(a.F, .89).c[2]];
  assert.ok(Math.hypot(...sv) > 100 && Math.hypot(mv[0] - sv[0], mv[1] - sv[1]) < 3, `the bundle moves with the spine (${mv} vs ${sv})`);
  assert.ok(tipOffset(stalkJoints(spec, stalkStill({lean: 8}), 0)) > 150, 'the lean still reads (top offset)');
});
test('braid: the stems fill the bundle radius; tendrils start on the bark and go outward', () => {
  for (const s of [.05, .3, .6, .85]) { const mains = stems.filter(x => !x.thin), outer = Math.max(...mains.map(x => stemOffset(spec, x, s) + stemRadius(spec, x, s))); const R = radiusAt(spec, s);
    assert.ok(outer > R * .85 && outer < R * 1.15, `s ${s}: outer ${outer.toFixed(1)} vs R ${R.toFixed(1)}`); }
  const F = posed(0).F, L = leafPlace(spec, F, leafLayout(spec).find(l => !l.big)), P = tendrilPath(L), d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  assert.ok(d(P[0], L.p) < 1e-6 && d(P.at(-1), L.p) > L.len * .5);
});

// ---- BEANSTALK v3 (RIG-3): the NATURAL TANGLE, opt-in (`createStalk(T, {tangle: true})`). Seeded, pure; posed by the spine frame.
import {tangleStems, tangleRest, tanglePoints, tangleClearance} from '../../parts/beanstalk.js';
const TGs = stalkSpec(arm, STALK.tangle.scale), tStems = tangleStems(), tRests = tangleRest(TGs, tStems);
const tPosed = seq => { const F = stalkSpine(TGs, stalkJoints(TGs, seq, seq.length > 1 ? 6 : 0, {yaw: 90})); return {F, P: tanglePoints(F, tRests)}; };
const main = tStems.filter(s => ['big', 'med', 'thin'].includes(s.kind));

test('tangle: 12–20 main stems with big thickness variety (a few very thick, many medium, some thin) + loose aerial roots and dangling vines', () => {
  assert.ok(main.length >= 12 && main.length <= 20, `${main.length} main stems`);
  const n = k => tStems.filter(s => s.kind === k).length; assert.ok(n('big') >= 2 && n('big') <= 4 && n('med') > n('big') && n('thin') >= 3, `big ${n('big')} med ${n('med')} thin ${n('thin')}`);
  const rOf = i => tRests[i].reduce((a, q) => a + q.r, 0) / tRests[i].length, rk = k => tStems.map((s, i) => [s.kind, rOf(i)]).filter(([q]) => q === k).map(([, r]) => r);
  assert.ok(Math.min(...rk('big')) > Math.max(...rk('thin')) * 2.5, 'very thick vs thin');
  assert.ok(n('hang') >= 3 && n('dangle') >= 6, 'loose aerial roots + small dangling vines');
});
test('tangle: wandering, not an even helix (radius in the bundle wanders; some stems loop out and back, split and merge)', () => {
  for (const [i, s] of tStems.entries()) { if (!['big', 'med'].includes(s.kind)) continue; const rho = tRests[i].map(q => Math.hypot(q.x, q.y) / radiusAt(TGs, q.s)); assert.ok(Math.max(...rho) - Math.min(...rho) > .1, `stem ${i} wanders (${(Math.max(...rho) - Math.min(...rho)).toFixed(2)})`); }
  assert.ok(main.filter(s => s.loops?.length).length >= 3, 'loops out and back in'); assert.ok(main.some(s => s.from != null) && main.some(s => s.into != null), 'splits and merges');
});
test('tangle: no stem ever cuts the spine core (lean 0 / 4 / 8°, bent)', () => {
  for (const lean of [0, 4, 8]) { const {F, P} = tPosed(stalkStill({lean})), c = tangleClearance(TGs, F, P); assert.ok(c.min >= -1e-6, `lean ${lean}: clearance ${c.min.toFixed(3)} at ${JSON.stringify(c.at)}`); }
  const {F, P} = tPosed([{preset: 'lean', t0: 0, pose: {lean: 4}}, {preset: 'bend', t0: 3}]), c = tangleClearance(TGs, F, P); assert.ok(c.min >= -1e-6, `bent: ${c.min.toFixed(3)}`);
});
test('tangle: every stem follows the spine under lean and bend (the same offset in the spine frame)', () => {
  const a = tPosed(stalkStill({lean: 0})), off = (F, q) => { const f = braidFrame(F, q.s), v = [0, 1, 2].map(j => q.p[j] - f.c[j]); return [0, 1, 2].map(j => v[0] * [f.n, f.b, f.t][j][0] + v[1] * [f.n, f.b, f.t][j][1] + v[2] * [f.n, f.b, f.t][j][2]); };
  for (const b of [tPosed(stalkStill({lean: 8})), tPosed([{preset: 'lean', t0: 0, pose: {lean: 4}}, {preset: 'bend', t0: 3}])])
    for (const [i] of tStems.entries()) for (const k of [0, 7, 30, 80]) { const q0 = a.P[i][k], q1 = b.P[i][k]; if (!q0) continue; const o0 = off(a.F, q0), o1 = off(b.F, q1); for (let j = 0; j < 3; j++) assert.ok(Math.abs(o0[j] - o1[j]) < .05, `stem ${i} sample ${k}: ${o0} vs ${o1}`); }
});
test('tangle: seeded (the same seed → the same tangle, call after call: farm shards match); another seed → another tangle', () => {
  assert.deepEqual(tangleRest(TGs, tangleStems()), tRests); assert.deepEqual(tangleStems(), tStems);
  const other = tangleStems({...STALK.tangle, seed: 8}); assert.notDeepEqual(other.map(s => s.r), tStems.map(s => s.r));
  const {P: p1} = tPosed(stalkStill({lean: 3})), {P: p2} = tPosed(stalkStill({lean: 3})); assert.deepEqual(p1, p2);
});
