// tests/v2/flight.test.js — CAMERA V2 flight rail (engine/flight.js), brief2spec format 8 grouping, plancheck6 arrivals. Pure, node only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildFlight, sampleFlight, clearMemo, screenSpeed, blurOn, blurSubframes, punchK, FLIGHT, crPoint, framing, frameJudge, establishJudge, crashJudge, framedPan, exemptWindows, stopShots} from '../../engine/flight.js';
import {flightGroups} from '../../scripts/v2/brief2spec.js';
import {noveltyEvents} from '../../engine/plancheck6.js';

const actors = {a: [0, 0, -10], b: [3, 0, -16], c: [6, 0, -22], d: [9, 0, -28]};
const subjectAt = n => { const p = actors[n]; return p ? {eyes: [p[0], 4.6, p[2]], headH: 1.2, H: 5.3, foot: p, face: [-.6, .8]} : null; };
const propAt = (n, t) => n === 'ball' ? {centre: [9 + 2 * Math.max(0, t - 6), 2 + 3 * Math.max(0, t - 6), -28 - 8 * Math.max(0, t - 6)], H: .3} : null;
const base = (o = {}) => ({fps: 60, aspect: 9 / 16, duration: 9, subjectAt, propAt, groundAt: () => 0, names: Object.keys(actors), ...o});
const FL = {stops: [{type: 'establish', t: .6, place: {at: [4, 0, -19], r: 14}}, {t: 2, subject: 'a', side: -1}, {t: 3, subject: 'b', side: -1}, {t: 4, subject: 'c', side: -1},
  {t: 5, subject: 'd', side: -1}, {type: 'follow', t: 6.3, subject: 'ball'}, {type: 'crash', t: 7.6, dark: {at: [14, 3.5, -42], depth: 8}}]};
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('arrivals land 0.10 s before the word, on the solved stop pose', () => {
  clearMemo(); const R = buildFlight(FL, {...base(), cacheKey: 'a1'});
  assert.deepEqual(R.arrivals, FL.stops.map(s => +(s.t - .1).toFixed(3)));
  R.arrivals.forEach((t, i) => assert.ok(D(R.sample(t).position, R.poses[i].position) < 1e-6, `stop ${i}`));
});
test('it never fully stops; the lens of a frame stop is 0.60–0.75 x the subject height', () => {
  clearMemo(); const R = buildFlight(FL, base());
  for (let f = 1; f < 9 * 60 - 1; f++) assert.ok(R.speedAt(f / 60) > 1e-3, `stopped at frame ${f}`);
  for (const s of R.report.stops.filter(s => s.type === 'frame')) { assert.ok(s.camY >= .6 * 5.3 - 1e-6 && s.camY <= .75 * 5.3 + 1e-6, `camY ${s.camY}`); assert.ok(s.fov >= 40 && s.fov <= 95, `fov ${s.fov}`); }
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

// ---- L1-FIX: flight-rail framing + format 8 gates ------------------------------------------------------------------------------------------
const aroundCtx = base({names: ['a', 'b', 'c', 'd']});
test('lowWide: subject 5–8 studs, lens 0.60–0.75 × the subject height, pitch −10…+10°, subject 45–65 %, face in the upper third, headroom ≥ 10 %, a second element behind', () => {
  clearMemo(); const R = buildFlight(FL, aroundCtx);
  for (const m of R.measure.filter(m => m?.kind === 'frame').slice(0, 3)) {   // the last of a line has nobody behind it
    assert.deepEqual(m.fails, [], JSON.stringify(m)); assert.ok(m.dist >= 5 && m.dist <= 8 && m.camK >= .6 && m.camK <= .75); assert.ok(m.pitch >= -10 && m.pitch <= 10);
    assert.ok(m.h >= .45 && m.h <= .65 && m.faceY <= 1 / 3 && m.headroom >= .10 && m.second); }
});
test('frameJudge: every target is judged, with its number', () => {
  const ok = {dist: 6.5, camH: 3.5, camK: .66, pitch: 1, h: .55, faceY: .25, headroom: .15, second: 'b', faceNear: 0};
  assert.deepEqual(frameJudge(ok), []);
  for (const [k, v, re] of [['dist', 4.2, /distance 4.2/], ['camK', .5, /0.50 × the subject/], ['pitch', -11, /pitch -11.0/], ['h', .7, /subject height 70 %/], ['faceY', .45, /face at 45 %/], ['headroom', .05, /headroom 5 %/], ['second', null, /no second element/], ['faceNear', 2.5, /2.5 studs from a face/]])
    assert.match(frameJudge({...ok, [k]: v}).join(), re);
});
test('lens never within 4 studs of a face', () => {
  clearMemo(); const R = buildFlight(FL, aroundCtx);
  for (const [i, s] of FL.stops.entries()) if (s.subject && !s.type) for (const n of Object.keys(actors)) assert.ok(D(R.poses[i].position, subjectAt(n).eyes) >= 4 - 1e-6, `stop ${i} ${n}`);
});
test('establish: 12–22 studs up, 20–35° down, horizon in the top 15–30 %, the whole place in frame; the descent eases into the first glide (≥ 0.6)', () => {
  clearMemo(); const R = buildFlight(FL, aroundCtx), m = R.measure[0];
  assert.equal(m.kind, 'establish'); assert.deepEqual(m.fails, [], JSON.stringify(m)); assert.ok(m.alt >= 12 && m.alt <= 22 && m.pitch >= 20 && m.pitch <= 35 && m.horizonTop >= .15 && m.horizonTop <= .30 && m.placeInside);
  assert.ok(R.descent.ratio >= FLIGHT.establish.easeMin, JSON.stringify(R.descent)); assert.ok(!R.warnings.some(w => /descent/.test(w)), R.warnings.join());
  assert.match(establishJudge({alt: 30, pitch: 50, horizonTop: .05, placeInside: false}).join(), /altitude 30.0.*pitch 50.0.*horizon at 5 %.*place/);
});
test('crash: a named subject or a declared dark area ≥ 6 studs deep; the last frame is centred on it, never on the ground', () => {
  clearMemo(); const R = buildFlight(FL, aroundCtx), m = R.measure.at(-1);
  assert.equal(m.kind, 'crash'); assert.deepEqual(m.fails, [], JSON.stringify(m)); assert.ok(m.centreErr < .05 && m.targetUp >= 2.5 && m.groundShare <= .10);
  const bare = {stops: [...FL.stops.slice(0, 2), {type: 'crash', t: 4, point: [14, 3.5, -42]}]};
  assert.throws(() => buildFlight(bare, base({cacheKey: 'x1'})), /named subject or a declared dark area/);
  assert.throws(() => buildFlight({stops: [...FL.stops.slice(0, 2), {type: 'crash', t: 4, dark: {at: [14, 3.5, -42], depth: 4}}]}, base({cacheKey: 'x2'})), /depth ≥ 6/);
  assert.throws(() => buildFlight({stops: [...FL.stops.slice(0, 2), {type: 'crash', t: 4, dark: {at: [14, .5, -42], depth: 8}}]}, base({cacheKey: 'x3'})), /never the ground plane/);
  assert.match(crashJudge({centreErr: .2, targetUp: 1, groundShare: .4}).join(), /off the frame centre.*over the ground.*ground fills/);
});
test('format 8 pan gate: measured only while a subject is framed; whip / follow / crash / establish-descent segments are exempt and listed', () => {
  clearMemo(); const shot = {id: 'S', flight: FL, duration: 9}, ctx = {...aroundCtx, cacheKey: 'pan', duration: 9}, P = framedPan(shot, ctx);
  assert.ok(P.framedFrames > 30, `framed ${P.framedFrames}`); assert.ok(Number.isFinite(P.peak) && P.peak >= 0);
  const why = P.exempt.map(w => w.why); for (const w of ['establish-descent', 'follow', 'crash']) assert.ok(why.includes(w), `${w} in ${why}`);
  assert.ok(P.exemptFrames > 100);
  const R = buildFlight(FL, ctx); assert.deepEqual(exemptWindows(R, FL), P.exempt);
});
test('format 8 length rules apply per STOP: the flight is judged as one virtual shot per stop', () => {
  const sh = {id: 'F', start: 120, frames: 540, move: 'flight', mood: 'fun', openHit: true, flight: FL, arrivals: [1]}, parts = stopShots(sh, 60);
  assert.equal(parts.length, FL.stops.length); assert.equal(parts.reduce((a, p) => a + p.frames, 0), 540); assert.equal(parts[0].start, 120); assert.ok(parts[0].openHit && !parts[1].openHit);
  for (let i = 1; i < parts.length; i++) assert.equal(parts[i].start, parts[i - 1].start + parts[i - 1].frames);
  assert.ok(Math.max(...parts.map(p => p.frames / 60)) < 3.3, 'every stop is a 1–2 s shot');
  assert.equal(stopShots({id: 'N', start: 0, frames: 60}, 60).length, 1);
});

// ---- L1-FIX 2 --------------------------------------------------------------------------------------------------------------------------------
test('owner A: the lens is 0.60–0.75 × the subject height, for a tall and a short subject', () => {
  const kids = {k: [0, 0, -10], t: [4, 0, -16]}, S = n => { const H = n === 'k' ? 3.3 : 5.3; return {eyes: [kids[n][0], H * .86, kids[n][2]], H, foot: kids[n], face: [-.6, .8]}; };
  clearMemo(); const R = buildFlight({stops: [{t: 1, subject: 'k', side: -1}, {t: 2, subject: 't', side: -1}]}, {...base(), duration: 4, subjectAt: S, names: ['k', 't']});
  for (const [i, H] of [[0, 3.3], [1, 5.3]]) { const m = R.measure[i]; assert.ok(m.camK >= .6 - 1e-6 && m.camK <= .75 + 1e-6, `camK ${m.camK}`); assert.ok(Math.abs(m.camH / H - m.camK) < 1e-6); }
});
test('owner B: pan = the subject drift while framed; only frames from the arrival to the look release count', () => {
  clearMemo(); const P = framedPan({id: 'S', flight: FL, duration: 9}, {...aroundCtx, cacheKey: 'panB', duration: 9});
  assert.ok(P.framedFrames > 0); const n = FL.stops.filter(s => !s.type).length; assert.ok(P.framedFrames <= n * Math.round(FLIGHT.framedWin[1] * 60) + n, `framed ${P.framedFrames}`);
  assert.ok(P.perStop.filter(p => p.frames).length >= 3);
});
test('no dead ending: the last stop keeps drifting and the camera never holds still over 0.5 s', () => {
  clearMemo(); const R = buildFlight({stops: FL.stops.slice(0, 4)}, base({duration: 9, cacheKey: 'dead'}));
  assert.ok(R.hold.min >= FLIGHT.hold.min, `hold ${JSON.stringify(R.hold)}`); assert.ok(!R.warnings.some(w => /holds still/.test(w)));
  const t0 = R.arrivals.at(-1) + 1, a = R.sample(t0), b = R.sample(9); assert.ok(D(a.position, b.position) > .15 * D(a.position, a.target), 'the tail slides');
});
test('owner C: a crash-ending stop skips the mood-length rule', async () => {
  const {checkMoods} = await import('../../engine/plancheck6.js'), mk = (type, frames) => [{id: 'A.0', start: 0, frames: 60, move: 'flight', mood: 'fun', stopType: 'frame'}, {id: 'A.1', start: 60, frames, move: 'flight', mood: 'fun', stopType: type}];
  const a = checkMoods({shots: mk('crash', 24), lenShots: mk('crash', 24), cues: {lines: []}, spec: {format: 8, fps: 60}, fps: 60}), b = checkMoods({shots: mk('frame', 24), lenShots: mk('frame', 24), cues: {lines: []}, spec: {format: 8, fps: 60}, fps: 60});
  assert.ok(!a.errors.some(e => /A\.1: length/.test(e)), a.errors.join()); assert.ok(b.errors.some(e => /A\.1: length/.test(e)), b.errors.join());
});
test('pass-by scan: a body nearer than the subject that covers > 35 % or touches the face is flagged', () => {
  clearMemo(); const ctx = {...aroundCtx, cacheKey: 'pb'}, R = buildFlight(FL, ctx), ev = R.passbys; assert.ok(Array.isArray(ev));
  for (const e of ev) assert.equal(e.bad, e.maxShare > .35 + 1e-6 || e.dur > .35 + 1e-6 || e.face);
});

test('SEA-ROPE stop type "rope": the lens travels along a rope (ctx.ropeAt), behind + above the point, looking along it; unknown rope throws', () => {
  const ropeAt = (n, f) => n === 'line' ? {p: [f * 40, 5 - 2 * Math.sin(Math.PI * f), -20], dir: [1, 0, 0]} : null;
  const F = {stops: [{type: 'rope', t: 1.2, rope: 'line', f: .1}, {type: 'rope', t: 2.6, rope: 'line', f: .5}, {type: 'rope', t: 4, rope: 'line', f: .9}]};
  clearMemo(); const R = buildFlight(F, {...base(), ropeAt, cacheKey: 'rope1'});
  assert.ok(R.poses[0].position[0] < R.poses[1].position[0] && R.poses[1].position[0] < R.poses[2].position[0], 'moves along the rope');
  assert.ok(Math.abs(R.poses[1].position[0] - (20 - 2.2)) < 1e-6 && R.poses[1].position[1] > 3, 'behind and above the point');
  assert.ok(R.poses[1].target[0] > R.poses[1].position[0], 'looks along it'); for (let f = 1; f < 4 * 60; f++) assert.ok(R.speedAt(f / 60) > 1e-3);
  clearMemo(); assert.throws(() => buildFlight({stops: [{type: 'rope', t: 1, rope: 'nope'}]}, {...base(), ropeAt, cacheKey: 'rope2'}), /rope "nope" not found/);
});
