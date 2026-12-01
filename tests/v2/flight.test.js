// tests/v2/flight.test.js — CAMERA V2 flight rail (engine/flight.js), brief2spec format 8 grouping, plancheck6 arrivals. Pure, node only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildFlight, sampleFlight, clearMemo, screenSpeed, blurOn, blurSubframes, punchK, FLIGHT, crPoint} from '../../engine/flight.js';
import {flightGroups} from '../../scripts/v2/brief2spec.js';
import {noveltyEvents} from '../../engine/plancheck6.js';

const actors = {a: [0, 0, -10], b: [3, 0, -16], c: [6, 0, -22], d: [9, 0, -28]};
const subjectAt = n => { const p = actors[n]; return p ? {eyes: [p[0], 4.6, p[2]], headH: 1.2, H: 5.3, foot: p, face: [-.6, .8]} : null; };
const propAt = (n, t) => n === 'ball' ? {centre: [9 + 2 * Math.max(0, t - 6), 2 + 3 * Math.max(0, t - 6), -28 - 8 * Math.max(0, t - 6)], H: .3} : null;
const base = (o = {}) => ({fps: 60, aspect: 9 / 16, duration: 9, subjectAt, propAt, groundAt: () => 0, names: Object.keys(actors), ...o});
const FL = {stops: [{type: 'establish', t: .6, place: {at: [4, 0, -19], r: 14}}, {t: 2, subject: 'a', side: -1}, {t: 3, subject: 'b', side: -1}, {t: 4, subject: 'c', side: -1},
  {t: 5, subject: 'd', side: -1}, {type: 'follow', t: 6.3, subject: 'ball'}, {type: 'crash', t: 7.6, subject: 'ball', point: [14, 3, -42]}]};
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('arrivals land 0.10 s before the word, on the solved stop pose', () => {
  clearMemo(); const R = buildFlight(FL, {...base(), cacheKey: 'a1'});
  assert.deepEqual(R.arrivals, FL.stops.map(s => +(s.t - .1).toFixed(3)));
  R.arrivals.forEach((t, i) => assert.ok(D(R.sample(t).position, R.poses[i].position) < 1e-6, `stop ${i}`));
});
test('it never fully stops; frame stops are low (1.5–2.5) and wide (18–24 mm)', () => {
  clearMemo(); const R = buildFlight(FL, base());
  for (let f = 1; f < 9 * 60 - 1; f++) assert.ok(R.speedAt(f / 60) > 1e-3, `stopped at frame ${f}`);
  for (const s of R.report.stops.filter(s => s.type === 'frame')) { assert.ok(s.camY >= 1.5 - 1e-9 && s.camY <= 2.5 + 1e-9, `camY ${s.camY}`); assert.ok(s.fov >= 83 && s.fov <= 100, `fov ${s.fov}`); }
  for (const [i, s] of R.report.stops.entries()) if (s.type === 'frame') assert.ok(s.drift >= FLIGHT.drift.min, `drift stop ${i} ${s.drift}`);
});
test('pure + seek-safe: any order, any rebuild, same camera', () => {
  clearMemo(); const ts = [8.2, .3, 4.4, 2.05, 6.9, 0, 9]; const a = ts.map(t => buildFlight(FL, base()).sample(t));
  clearMemo(); const b = [...ts].reverse().map(t => buildFlight(FL, base()).sample(t)).reverse();
  a.forEach((c, i) => { assert.deepEqual(c.position, b[i].position); assert.deepEqual(c.target, b[i].target); assert.equal(c.fov, b[i].fov); });
});
test('establish opens high and wide, then descends', () => {
  clearMemo(); const R = buildFlight(FL, base());
  assert.ok(R.poses[0].position[1] > 15, 'high'); assert.ok(R.sample(1.2).position[1] < R.sample(.5).position[1], 'descends');
});
test('crash: accelerating dolly + fov narrowing into the target', () => {
  clearMemo(); const R = buildFlight(FL, base()), T = R.arrivals.at(-1), f0 = R.sample(T - 1.2).fov, f1 = R.sample(T).fov;
  assert.ok(f1 < f0 * .6, `fov ${f0} → ${f1}`); assert.ok(R.speedAt(T - .05) > R.speedAt(T - .8), 'accelerates');
});
test('path check warns on > 120° turns, backtracks and > 2× speed jumps', () => {
  clearMemo(); const zig = {stops: [{t: 1, subject: 'a', side: -1}, {t: 2, subject: 'd', side: -1}, {t: 2.4, subject: 'a', side: -1}, {t: 5, subject: 'b', side: -1}]};
  const W = buildFlight(zig, base({duration: 6})).warnings.join('\n');
  assert.match(W, /turn \d+°/); assert.match(W, /backtrack/); assert.match(W, /speed ×/);
});
test('clearance: a segment through an obstacle is arced and logged', () => {
  clearMemo(); const R0 = buildFlight(FL, base()), mid = R0.position((R0.arrivals[2] + R0.arrivals[3]) / 2);
  clearMemo(); const R = buildFlight(FL, base({clearance: p => Math.min(3, D(p, mid) - .8)}));
  assert.ok(R.log.some(l => /clearance .* arced/.test(l)), R.log.join('\n'));
  const g = R.segs.find(s => s.bump); for (let j = 1; j < 30; j++) assert.ok(D(R.position(g.t0 + (g.t1 - g.t0) * j / 30), mid) - .8 >= FLIGHT.clearance - 1e-6);
});
test('people are pass-bys: the rail never goes through an actor', () => {
  clearMemo(); const R = buildFlight(FL, base({clearance: () => 3}));
  for (let f = 0; f < 540; f++) { const p = R.position(f / 60); for (const q of Object.values(actors)) { const y = Math.min(Math.max(p[1], 0), 5.3); assert.ok(Math.hypot(p[0] - q[0], p[1] - y, p[2] - q[2]) - FLIGHT.bodyR >= FLIGHT.clearance - 1e-6, `frame ${f}`); } }
});
test('motion blur only above 2 % of the frame width per frame; 8 centred sub-frames', () => {
  const a = {position: [0, 2, 0], target: [0, 2, -10], fov: 60}, b = {position: [.05, 2, 0], target: [.05, 2, -10], fov: 60}, c = {position: [1, 2, 0], target: [1, 2, -10], fov: 60};
  assert.ok(!blurOn(screenSpeed(a, b))); assert.ok(blurOn(screenSpeed(a, c)));
  const s = blurSubframes(); assert.equal(s.length, 8); assert.ok(Math.abs(s.reduce((x, y) => x + y, 0)) < 1e-9);
});
test('punch: −12 % in 0.10 s, settled by 0.5 s, skipped outside a slow drift', () => {
  assert.ok(Math.abs(punchK([1], 1.1) - (1 - FLIGHT.punch.k)) < 1e-9); assert.equal(punchK([1], 1.55), 1); assert.equal(punchK([1], .9), 1); assert.equal(punchK([1], 1.1, () => false), 1);
});
test('lowDutch: 1.2 studs, roll 8–15°, fov 80–90', () => {
  clearMemo(); const R = buildFlight({stops: [{t: 1, subject: 'a', dutch: {}}]}, base({duration: 3})), p = R.poses[0];
  assert.ok(Math.abs(p.position[1] - 1.2) < 1e-6); assert.ok(Math.abs(p.roll) >= 8 && Math.abs(p.roll) <= 15); assert.ok(p.fov >= 80 && p.fov <= 90);
});
test('centripetal Catmull-Rom passes through its points', () => {
  const P = [[0, 0, 0], [5, 1, 0], [6, 0, 9], [20, 3, 9]]; for (let i = 0; i < 3; i++) { assert.ok(D(crPoint(P, i, 0), P[i]) < 1e-9); assert.ok(D(crPoint(P, i, 1), P[i + 1]) < 1e-6); }
});
test('sampleFlight: a whip-in (place change marked whip) swings in and is always blurred', () => {
  clearMemo(); const shot = {id: 'W', duration: 3, flight: {whipIn: .2, stops: [{t: .5, subject: 'a'}, {t: 2, subject: 'b'}]}}, c0 = sampleFlight(shot, 0, base({duration: 3})), c1 = sampleFlight(shot, .25, base({duration: 3}));
  assert.ok(c0.blur); assert.ok(D(c0.target, c1.target) > 1);
});
// brief2spec format 8: rows → flights
const sh = (id, at, loc, o = {}) => ({id, at, loc, cue: [at, at + 1], vo: 'word ' + id, size: 'medium', move: 'push', subject: 'hero', see: ['hero'], from: {target: [1, 2, 3]}, ...o});
const row = (n, notes = '') => ({'#': String(n), notes});
test('format 8: consecutive rows in one place = one flight; a new place cuts (establish first); whip / cut', () => {
  const shots = [sh('S01', 0, 'camp'), sh('S02', 1.1, 'camp', {actions: [{actor: 'hero', verb: 'cheer', at: .2}]}), sh('S03', 2.3, 'camp', {move: 'crashZoom'}), sh('S04', 3.4, 'cave'), sh('S05', 4.6, 'cave'), sh('S06', 5.8, 'cave'), sh('S07', 7, 'camp')];
  const rows = [row(1), row(2), row(3), row(4, 'whip'), row(5), row(6, 'cut'), row(7)], em = [{word: 'big', t: 1.3, shot: 'S02'}];
  const {shots: out, idOf} = flightGroups(shots, rows, em);
  assert.deepEqual(out.map(f => f.id), ['S01', 'S04', 'S06', 'S07']);
  assert.deepEqual(out[0].flight.stops.map(s => s.type), ['establish', 'frame', 'crash']);
  assert.equal(out[0].flight.stops[1].t, 1.3); assert.equal(out[0].actions[0].at, 1.3);
  assert.equal(out[1].flight.whipIn, .2); assert.equal(out[1].at, 3.2); assert.equal(out[1].flight.stops[0].type, 'establish');
  assert.equal(out[2].flight.stops[0].type, 'frame', 'a cut in the same place is not an establish'); assert.equal(out[3].flight.stops[0].type, 'establish');
  assert.equal(idOf.S02, 'S01'); assert.deepEqual(out[0].arrivals, out[0].flight.stops.map(s => +Math.max(0, s.t - .1).toFixed(3)));
});
test('plancheck6: a flight arrival is a novelty event', () => {
  const ev = noveltyEvents({shots: [{id: 'F', start: 0, frames: 600, move: 'flight', arrivals: [.5, 1.4, 2.3]}], cues: {lines: []}, spec: {}, fps: 60});
  assert.deepEqual(ev.filter(e => e.type === 'arrive').map(e => e.t), [.5, 1.4, 2.3]);
});
