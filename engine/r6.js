// engine/r6.js — rigid classic R6 rig (opt-in spec `rig: 'r6'`, owner 2026-11-24): AUTHORED R6 key poses (engine/r6keys.js) on acting6 timing,
//   classic R6 cycles, `twos`. Pure (no three, no DOM). retargetR15toR6 below is the 1A automatic retarget, kept as a reference only
//   (straight limbs cannot match R15 elbows / knees: 14/30 verbs over 0.35; the owner's sheet read stiff).
// R6 sample = engine/poses.js shape: {root: {dx, dy, dz, lean, roll, yaw}, pivots: {head, left/rightShoulder, left/rightHip} (XYZ radians), offsets?}.
//   retargetR15toR6(s15, build): head / torso / root rotation copied (the R6 torso takes the waist's rotation); each limb is ONE rigid
//   part aimed along the R15 chord (shoulder → hand tip, hip → sole) with the twist of the R15 upper segment. A leg whose chord is
//   shorter than the limb (sit, kneel, crouch) keeps the limb straight, aims along the thigh and the root sinks (classic R6: sit =
//   legs 90° forward, kneel = one leg back, root lowered). Root height: the lowest R6 point = the lowest R15 point, never below 0.
//   A limb box that would cut into the torso box moves its pivot out (offsets) until the overlap is ≤ 0.05.
import {fk, lowestBody, sampleActing, sampleVerb, timing, VERBS, CYCLES, SEGL, trackChannels, actingProps, PROP_R} from './acting6.js';
import {R6KEYS} from './r6keys.js';
export {R6KEYS};
import {layout6} from '../avatar-style/body6.js';

const D = Math.PI / 180, clamp01 = x => Math.min(1, Math.max(0, x)), smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const MAX_PEN = .05, LOW_TOL = -.02, HEAD_BOX = 1.2;
// ---- tiny 3×3 maths (row-major, three.js conventions) ---------------------------------------------------------------
const Rx = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], Ry = a => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], Rz = a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const mm = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), mv = (A, v) => A.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const tr = A => [0, 1, 2].map(i => [A[0][i], A[1][i], A[2][i]]), add = (a, b) => a.map((x, i) => x + b[i]), sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(x => x / l); };
const EXYZ = ([x, y, z]) => mm(mm(Rx(x), Ry(y)), Rz(z));   // three.js Euler 'XYZ' (pivots)
const toXYZ = m => { const y = Math.asin(Math.max(-1, Math.min(1, m[0][2]))); return Math.abs(m[0][2]) < .9999999 ? [Math.atan2(-m[1][2], m[2][2]), y, Math.atan2(-m[0][1], m[0][0])] : [Math.atan2(m[2][1], m[1][1]), y, 0]; };
const RYXZ = ({yaw, lean, roll}) => mm(mm(Ry(yaw), Rx(lean)), Rz(roll));   // Euler 'YXZ' (root)
const toYXZ = m => { const x = Math.asin(-Math.max(-1, Math.min(1, m[1][2]))); return Math.abs(m[1][2]) < .9999999 ? {lean: x, yaw: Math.atan2(m[0][2], m[2][2]), roll: Math.atan2(m[1][0], m[1][1])} : {lean: x, yaw: Math.atan2(-m[2][0], m[0][0]), roll: 0}; };
const axisAngle = (u, a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = u;
  return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; };
// rotation taking the limb's hanging axis [0, −1, 0] onto the unit vector d (shortest arc)
const aim = d => { const a = [0, -1, 0], c = dot(a, d); if (c < -.999999) return Rx(Math.PI); const v = cross(a, d), k = 1 / (1 + c);
  return [[1 - k * (v[1] ** 2 + v[2] ** 2), -v[2] + k * v[0] * v[1], v[1] + k * v[0] * v[2]], [v[2] + k * v[0] * v[1], 1 - k * (v[0] ** 2 + v[2] ** 2), -v[0] + k * v[1] * v[2]], [-v[1] + k * v[0] * v[2], v[0] + k * v[1] * v[2], 1 - k * (v[0] ** 2 + v[1] ** 2)]]; };
// the aimed limb, twisted about its axis so its local x follows the R15 upper segment's x
function aimTwist(d, Ru) {
  let R = aim(d); const a = mv(R, [1, 0, 0]), want = mv(Ru, [1, 0, 0]), b = unit(sub(want, d.map(x => x * dot(want, d))));
  if (len(sub(want, d.map(x => x * dot(want, d)))) < 1e-6) return R;
  return mm(axisAngle(d, Math.atan2(dot(d, cross(a, b)), dot(a, b))), R);
}
// ---- R6 body numbers (unscaled studs) --------------------------------------------------------------------------------
export function r6Layout(build = 'adult_m') {
  const L = layout6(build); return {shX: L.shoulder[0], shY: L.shoulder[1], hipX: L.hipX, bottom: L.bottom, th: L.th, headY: L.top + .01, leg: L.leg};
}
// ---- R6 forward kinematics from a sample (origin frame, before the origin's yaw) ----------------------------------------
export function r6Fk(s, build = 'adult_m') {
  const L = r6Layout(build), r = s.root, c = Math.cos(r.yaw), sn = Math.sin(r.yaw), p0 = [r.dx * c + r.dz * sn, r.dy, -r.dx * sn + r.dz * c], R0 = RYXZ(r);
  const P = s.pivots, off = s.offsets ?? {}, out = {root: {p: p0, R: R0}};
  const piv = (name, local, rot) => { const o = off[name] ?? [0, 0, 0], g = {p: add(p0, mv(R0, add(local, o))), R: mm(R0, EXYZ(rot))}; out[name] = g; return g; };
  for (const side of ['left', 'right']) { const sx = side === 'left' ? -1 : 1;
    const a = piv(side + 'Shoulder', [sx * L.shX, L.shY, 0], P[side + 'Shoulder']); out[side + 'Hand'] = {p: add(a.p, mv(a.R, [0, -2, 0])), R: a.R};
    const l = piv(side + 'Hip', [sx * L.hipX, 2, 0], P[side + 'Hip']); out[side + 'Foot'] = {p: add(l.p, mv(l.R, [0, -2, 0])), R: l.R}; }
  piv('head', [0, L.headY, 0], P.head);
  return out;
}
// oriented boxes {c, R, h: half sizes} of the six parts
export function r6Boxes(s, build = 'adult_m') {
  const f = r6Fk(s, build), L = r6Layout(build), at = (g, o) => add(g.p, mv(g.R, o)), boxes = {};
  boxes.torso = {c: at(f.root, [0, L.bottom + L.th / 2, 0]), R: f.root.R, h: [1, L.th / 2, .5]};
  boxes.head = {c: at(f.head, [0, HEAD_BOX / 2, 0]), R: f.head.R, h: [HEAD_BOX / 2, HEAD_BOX / 2, HEAD_BOX / 2]};
  for (const side of ['left', 'right']) { boxes[side + 'Arm'] = {c: at(f[side + 'Shoulder'], [0, -1, 0]), R: f[side + 'Shoulder'].R, h: [.5, 1, .5]}; boxes[side + 'Leg'] = {c: at(f[side + 'Hip'], [0, -1, 0]), R: f[side + 'Hip'].R, h: [L.leg / 2, 1, .5]}; }
  return boxes;
}
const corners = b => [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => add(b.c, mv(b.R, [x * b.h[0], y * b.h[1], z * b.h[2]])))));
export const lowestR6 = (s, build) => Math.min(...Object.values(r6Boxes(s, build)).flatMap(b => corners(b).map(p => p[1])));
// R2b2 (opt-in channel `root.soft` = w ≥ 0, the smooth-min width in SOFT_K units; w → 0 = the exact plant): a C1 plant for walk cycles. The exact lowest point has corners (the weight-bearing leg
// changes; a stance leg's heel → toe edge at vertical) that kink the root height; here the bottom corners of each leg and then the two
// legs meet in a polynomial smooth min of width SOFT_K studs (never below the exact min: feet stay on / above the floor, ≤ 3k/4 lift).
export const SOFT_K = .07;
const smin = (a, b, k = SOFT_K) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
export function lowestSoftR6(s, build = 'adult_m', k = SOFT_K) {
  const bx = r6Boxes(s, build), leg = n => { const c = corners(bx[n]).filter((_, i) => i % 4 < 2).map(p => p[1]); return smin(smin(c[0], c[1], k), smin(c[2], c[3], k), k); };
  return Math.min(smin(leg('leftLeg'), leg('rightLeg'), k), ...['torso', 'head', 'leftArm', 'rightArm'].flatMap(n => corners(bx[n]).map(p => p[1])));
}
// SAT penetration of two boxes: {depth > 0 when they overlap, n: the unit axis pointing from B toward A}
export function penetration(A, B) {
  const ax = [...[0, 1, 2].map(i => A.R.map(r => r[i])), ...[0, 1, 2].map(i => B.R.map(r => r[i]))], d = sub(A.c, B.c);
  for (const u of [0, 1, 2]) for (const v of [3, 4, 5]) { const c = cross(ax[u], ax[v]); if (len(c) > 1e-6) ax.push(unit(c)); }
  const rad = (b, n) => b.h.reduce((s, h, i) => s + h * Math.abs(dot(n, b.R.map(r => r[i]))), 0); let best = {depth: Infinity, n: [0, 1, 0]};
  for (const n of ax) { const o = rad(A, n) + rad(B, n) - Math.abs(dot(d, n)); if (o <= 0) return {depth: 0, n}; if (o < best.depth) best = {depth: o, n: dot(d, n) < 0 ? n.map(x => -x) : n}; }
  return best;
}
// Limbs out of the torso box: while a limb box cuts more than MAX_PEN into the torso box its pivot moves out along the contact normal
// (sample.offsets, root-local). `aimFn` (optional) re-aims the limbs after each move. Mutates and returns the sample.
export function clearTorso(sample, build = 'adult_m', aimFn = null) {
  sample.offsets ??= {};
  for (let it = 0; it < 16; it++) { const bx = r6Boxes(sample, build), Rt = tr(RYXZ(sample.root)); let moved = false;
    for (const part of ['leftArm', 'rightArm', 'leftLeg', 'rightLeg']) { const pen = penetration(bx[part], bx.torso);
      if (pen.depth > MAX_PEN * .8) { const nm = part.replace('Arm', 'Shoulder').replace('Leg', 'Hip'), push = pen.n.map(x => x * (pen.depth - MAX_PEN * .5));
        sample.offsets[nm] = add(sample.offsets[nm] ?? [0, 0, 0], mv(Rt, push)); moved = true; } }
    if (!moved) break; aimFn?.(sample); }
  return sample;
}
// ---- retarget ---------------------------------------------------------------------------------------------------------
const TIP = {hand: SEGL.hand, foot: SEGL.foot};
// R6 sample from an R15 sample (acting6 `solve().sample`). `info` (optional object) receives the R15 targets and the R6 tips.
export function retargetR15toR6(s15, build = 'adult_m', info = null) {
  const f = fk(s15, build), L = r6Layout(build), lo15 = Math.max(0, lowestBody(s15, build));
  // targets (origin frame): hand tips and sole centres of the R15 rig
  const tgt = {leftHand: add(f.leftWrist.p, mv(f.leftWrist.R, [0, -TIP.hand, 0])), rightHand: add(f.rightWrist.p, mv(f.rightWrist.R, [0, -TIP.hand, 0])),
    leftFoot: add(f.leftAnkle.p, mv(f.leftAnkle.R, [0, -TIP.foot, 0])), rightFoot: add(f.rightAnkle.p, mv(f.rightAnkle.R, [0, -TIP.foot, 0]))};
  const thighDir = side => unit(sub(f[side + 'Knee'].p, f[side + 'Hip'].p));
  // R6 root rotation = the waist's (upper torso) world rotation; reference point = the waist pivot (shoulders and hips share the error)
  const Rw = f.waist.R, waistLocal = [0, (L.bottom + L.shY) / 2, 0];   // the R6 torso's middle, the waist's counterpart
  let root = sub(f.waist.p, mv(Rw, waistLocal));
  const pivots = {}, offsets = {}; let sample = null;
  const build6 = () => {
    const {lean, yaw, roll} = toYXZ(Rw), cy = Math.cos(yaw), sy = Math.sin(yaw);
    return {pivots: {...pivots}, offsets: {...offsets}, root: {dx: root[0] * cy - root[2] * sy, dy: root[1], dz: root[0] * sy + root[2] * cy, lean, roll, yaw}, squash: s15.squash ?? 0}; };
  const aimAll = () => {
    for (const side of ['left', 'right']) { const sx = side === 'left' ? -1 : 1;
      const oa = offsets[side + 'Shoulder'] ?? [0, 0, 0], oh = offsets[side + 'Hip'] ?? [0, 0, 0], pa = add(root, mv(Rw, add([sx * L.shX, L.shY, 0], oa))), ph = add(root, mv(Rw, add([sx * L.hipX, 2, 0], oh)));
      const da = unit(sub(tgt[side + 'Hand'], pa)); pivots[side + 'Shoulder'] = toXYZ(mm(tr(Rw), aimTwist(da, f[side + 'Shoulder'].R)));
      const chord = sub(tgt[side + 'Foot'], ph), c = len(chord), w = smooth((c - 1.3) / .3), dl = unit(add(chord.map(x => x / c * w), thighDir(side).map(x => x * (1 - w))));
      pivots[side + 'Hip'] = toXYZ(mm(tr(Rw), aimTwist(dl, f[side + 'Hip'].R))); }
    pivots.head = [...s15.pivots.head];
  };
  // root height: the one-dimensional search for the least reach error of the four limbs with the lowest point never under the ground
  const cost = y => { root[1] = y; aimAll(); sample = build6(); const f6 = r6Fk(sample, build), lo = lowestR6(sample, build); let c = 0;
    for (const k of ['leftHand', 'rightHand', 'leftFoot', 'rightFoot']) { const a = f6[k.replace('Hand', 'Shoulder').replace('Foot', 'Hip')].p, t = tgt[k], ch = len(sub(t, a));
      if (ch >= 2 - .35) c += len(sub(f6[k].p, t)) ** 2; }
    return c + 40 * Math.max(0, -lo) ** 2 + 40 * Math.max(0, lo - lo15) ** 2 * (lo15 === 0 ? 1 : 0); };
  { const y0 = root[1]; let a = y0 - .9, b = y0 + .9; const g = .618034;
    for (let it = 0; it < 22; it++) { const c1 = b - g * (b - a), c2 = a + g * (b - a); cost(c1) < cost(c2) ? b = c2 : a = c1; } root[1] = (a + b) / 2; }
  // limbs out of the torso box (SAT): move the pivot out along the contact normal, then aim again from the moved pivot
  for (let it = 0; it < 4; it++) { aimAll(); sample = build6(); const bx = r6Boxes(sample, build); let moved = false;
    for (const part of ['leftArm', 'rightArm', 'leftLeg', 'rightLeg']) { const pen = penetration(bx[part], bx.torso);
      if (pen.depth > MAX_PEN * .8) { const nm = part.replace('Arm', 'Shoulder').replace('Leg', 'Hip'), push = pen.n.map(x => x * (pen.depth - MAX_PEN * .5)), o = offsets[nm] ?? [0, 0, 0];
        offsets[nm] = add(o, mv(tr(Rw), push)); moved = true; } }
    if (!moved) break; }
  aimAll(); sample = build6(); sample.offsets = offsets; clearTorso(sample, build);   // last pass without re-aiming: the gate number is the overlap
  const lo = lowestR6(sample, build); if (lo < 0 || lo > lo15 + 1e-6) { root[1] += lo15 - lo; sample = build6(); }
  if (info) { info.targets = tgt; info.tips = Object.fromEntries(['leftHand', 'rightHand', 'leftFoot', 'rightFoot'].map(k => [k, r6Fk(sample, build)[k].p])); info.lo15 = lo15; }
  return sample;
}
// Reach errors of the four limbs (studs). Chord ≥ 2 − 0.35: the tip's distance from the R15 target. A shorter chord (elbow / knee
// bent) cannot be matched by a straight limb: the error is then the target's distance from the limb axis, and `short` lists those limbs.
export function reachErrors(s15, build = 'adult_m') {
  const info = {}, s6 = retargetR15toR6(s15, build, info), f6 = r6Fk(s6, build), err = {}, short = [], over = {};
  for (const k of ['leftHand', 'rightHand', 'leftFoot', 'rightFoot']) { const a = f6[k.replace('Hand', 'Shoulder').replace('Foot', 'Hip')].p, tip = f6[k].p, t = info.targets[k], chord = len(sub(t, a));
    over[k] = Math.max(0, 2 - chord);
    if (chord >= 2 - .35) err[k] = len(sub(tip, t)); else { short.push(k); const u = unit(sub(tip, a)), pr = Math.max(0, Math.min(2, dot(sub(t, a), u))); err[k] = len(sub(t, add(a, u.map(x => x * pr)))); } }
  return {sample: s6, err, short, over, max: Math.max(...Object.values(err))};
}

// ---- classic R6 cycles (opposite arm / leg swing, torso bob, no foot IK) -----------------------------------------------
// amplitudes (degrees): walk 30, run 55, sprint 70, sad_walk 15 + head down, sneak 20 + torso lean 15; leg swing = arm swing.
export const R6CYCLE = {walk: {amp: 30, lean: 3, bob: .03}, sad_walk: {amp: 15, lean: 8, bob: .02, head: 24}, sneak: {amp: 20, lean: 15, bob: .03, head: -6},
  run: {amp: 55, lean: 10, bob: .1}, sprint: {amp: 70, lean: 18, bob: .12}};
export const R6CYCLE_NAMES = Object.keys(R6CYCLE);
export function r6Cycle(name, t, {build = 'adult_m', intensity = 1} = {}) {
  const c = R6CYCLE[name], T = CYCLES[name].T, ph = 2 * Math.PI * t / T, I = Math.min(1.5, Math.max(.5, intensity)), A = c.amp * D * I, sw = Math.sin(ph);
  const pivots = {leftHip: [-A * sw, 0, 0], rightHip: [A * sw, 0, 0], leftShoulder: [A * sw, 0, -.05], rightShoulder: [-A * sw, 0, .05], head: [(c.head ?? 0) * D, 0, 0]};
  const s = {pivots, root: {dx: 0, dy: 0, dz: 0, lean: c.lean * D, roll: 0, yaw: 0}, squash: 0};
  s.offsets = {}; clearTorso(s, build);   // a 70° leg swing would cut into the torso box: the pivot moves out
  s.root.dy = c.bob * (1 + Math.cos(2 * ph)) / 2 - lowestR6(s, build);   // feet touch down: the lowest point sits on 0, the bob rides on top (tiny)
  return s;
}
const mixS = (a, b, w) => ({root: Object.fromEntries(Object.keys(a.root).map(k => [k, a.root[k] + (b.root[k] - a.root[k]) * w])),
  pivots: Object.fromEntries(Object.keys(a.pivots).map(k => [k, a.pivots[k].map((x, i) => x + (b.pivots[k][i] - x) * w)])), offsets: w < 1 ? a.offsets : {}, squash: a.squash ?? 0});
// ---- authored R6 keys (engine/r6keys.js): acting6 timing, R6 poses. `withR6` swaps the verb table's poses for the call only. ---------
export function withR6(fn) {
  const saved = {}; for (const [n, o] of Object.entries(R6KEYS)) if (VERBS[n]) { saved[n] = VERBS[n]; VERBS[n] = {...VERBS[n], ...o}; }
  try { return fn(); } finally { Object.assign(VERBS, saved); }
}
// R6 sample straight from acting6 channels (degrees): head / shoulders / hips copied, waist / elbows / knees / IK ignored (rigid parts).
// Planted: the lowest point sits on the floor, lifted only by a positive root height (jump / land flight, impact bounces). Limbs kept out of the torso.
export const UNPLANTED = new Set(['carried', 'carried_hip', 'leap']);   // fearbell pass 2: leap is airborne   // placed on the carrier by the episode, never on the floor
export function r6FromChannels(ch, build = 'adult_m', {plant = true} = {}) {
  const lean = ch['root.lean'] * D, roll = ch['root.roll'] * D, yaw = ch['root.yaw'] * D, R0 = RYXZ({lean, roll, yaw}), c = [0, ch['root.cy'], ch['root.cz']];
  const p = add([ch['root.dx'], ch['root.dy'], ch['root.dz']], sub(c, mv(R0, c))), cy = Math.cos(yaw), sy = Math.sin(yaw), piv = j => ['x', 'y', 'z'].map(a => (ch[`${j}.${a}`] ?? 0) * D);
  const s = {pivots: Object.fromEntries(['head', 'leftShoulder', 'rightShoulder', 'leftHip', 'rightHip'].map(j => [j, piv(j)])),
    root: {dx: p[0] * cy - p[2] * sy, dy: p[1], dz: p[0] * sy + p[2] * cy, lean, roll, yaw}, offsets: {}, squash: ch['torso.sq'] ?? 0};
  clearTorso(s, build); if (plant) s.root.dy += Math.max(0, ch['root.dy']) - lowestR6(s, build);
  return s;
}
// ---- contact tools: rigid arms aimed by a 2-D search over shoulder x / z (offline: the solutions are stored in r6keys.js) ------------
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export function aimArm(verb, side, target, build = 'adult_m') {
  const out = {};
  for (const ph of ['key', 'settle']) { const K = R6KEYS[verb][ph], cx = side + 'Shoulder.x', cz = side + 'Shoulder.z';
    const err = (x, z) => { const c = {...K, [cx]: x, [cz]: z}, s = r6FromChannels(c, build); return dist3(r6Fk(s, build)[side + 'Hand'].p, target(s)); };
    let b = [Infinity, 0, 0]; for (let x = -180; x <= 60; x += 4) for (let z = -100; z <= 100; z += 4) { const e = err(x, z); if (e < b[0]) b = [e, x, z]; }
    for (const st of [1, .25]) { const [, x0, z0] = b; for (let x = x0 - 4 * st; x <= x0 + 4 * st; x += st) for (let z = z0 - 4 * st; z <= z0 + 4 * st; z += st) { const e = err(x, z); if (e < b[0]) b = [e, x, z]; } }
    K[cx] = b[1]; K[cz] = b[2]; out[ph] = +b[0].toFixed(3); }
  return out;
}
const placeXZ = ([x, z, yaw], p) => { const c = Math.cos(yaw * D), s = Math.sin(yaw * D); return [p[0] * c + p[2] * s + x, p[1], -p[0] * s + p[2] * c + z]; };
export const faceFront = s => { const h = r6Fk(s).head; return add(h.p, mv(h.R, [0, .62, .78])); };
export function comfortTarget() { const pv = r6FromChannels(R6KEYS.comfort_b.key), sh = r6Fk(pv).leftShoulder.p; return placeXZ(VERBS.comfort_kneel.two.place, add(sh, [0, .55, 0])); }
// stored solutions re-checked by tests/r6.js: hand-to-target distance of the authored facepalm / comfort_kneel keys
export function r6Contacts() { const at = (v, side, tgt) => Object.fromEntries(['key', 'settle'].map(ph => { const s = r6FromChannels(R6KEYS[v][ph]); return [ph, +dist3(r6Fk(s)[side + 'Hand'].p, tgt(s)).toFixed(3)]; }));
  const top = comfortTarget(); return {facepalm: at('facepalm', 'right', faceFront), comfort_kneel: at('comfort_kneel', 'right', () => top)}; }
export function sampleVerbR6(name, t, opts = {}) { const b = withR6(() => sampleVerb(name, t, opts)); return {...b, sample: r6FromChannels(b.ch, opts.build, {plant: !UNPLANTED.has(name)})}; }
// An acting track (engine/acting6.js compileActing) sampled on R6: authored R6 keys on acting6 timing, cycles classic.
export function sampleActingR6(tr, t, {seed = 1, build = 'adult_m'} = {}) {
  const base = withR6(() => sampleActing(tr, t, {seed, build})), it = tr.items.findLast(x => x.start <= t); let s = r6FromChannels(base.ch, build, {plant: !UNPLANTED.has(it?.verb)});
  let i = -1; for (let k = 0; k < tr.items.length; k++) if (tr.items[k].start <= t) i = k;
  const cy = tr.cycles.find(c => t >= c.start && t < c.until && (i < 0 || tr.items[i].start < c.start));
  if (cy && R6CYCLE[cy.name]) s = mixS(s, {...r6Cycle(cy.name, t - cy.start, {build}), offsets: {}}, smooth((t - cy.start) / .15));
  const at = tt => { const b = withR6(() => trackChannels(tr, tt, {seed, build})), k = tr.items.findLast(x => x.start <= tt); return r6FromChannels(b, build, {plant: !UNPLANTED.has(k?.verb)}); };
  return {...base, sample: s, props: tr.props.length ? withR6(() => actingProps(tr, t, s, {seed, build, hand: (x, side) => r6Hand(x, side, build), sampleAt: at})) : base.props};   // 1B: props in the R6 hands
}
// R6 hand for props (1B): the r6Fk arm tip with handAt's offsets; 'both' = midpoint of the tips in the root frame (carry).
export function r6Hand(s, side, build = 'adult_m') {
  const f = r6Fk(s, build);
  if (side === 'both') return {p: f.leftHand.p.map((x, i) => (x + f.rightHand.p[i]) / 2), R: f.root.R};
  const h = f[side + 'Hand']; return {p: add(h.p, mv(h.R, [0, -.12 - PROP_R * .5, .2])), R: h.R};
}
// ---- twos (spec `twos: true`, 24 fps): actor poses and face swaps hold each pose 2 frames; camera, FX, light stay on ones ---------
export const twosFrame = n => n - (n % 2);
export const twosTime = (t, fps = 24) => twosFrame(Math.floor(t * fps + 1e-6)) / fps;

// ---- L3 JOINT FIX (owner rule PRODUCTION §B1, opt-in `joints: true`; format 8 R6 episodes turn it on) ---------------------------
// Real R6 Motor6D joints: shoulder = Torso C0 (±1, 0.5, 0) / Arm C1 (∓0.5, 0.5, 0) → on the torso's side face, 0.5 below the top, at
// the arm's inner face (a raised arm stays flush against the torso side, never floats above it); hip = the leg's top centre at the
// torso bottom; neck = the torso top centre. A limb ROTATES about its joint and never translates: the actor rig keeps its pivot
// groups at the old top-centre points, so `offsets` = (R − I)(P − J) re-centres the rotation on J (pure rotation about J, no slide).
// The legacy clearTorso pivot push (a translation) is never used in joint mode; a limb that would cut into the torso rotates out.
export const JOINT_PEN = .10, JOINT_GAP = .02, HINGE_R = .55;   // gates (studs); HINGE_R = the rounded joint cap (R6 parts overlap there by design)
export function r6Joints(build = 'adult_m') {
  const L = r6Layout(build), out = {};
  for (const side of ['left', 'right']) { const sx = side === 'left' ? -1 : 1;
    out[side + 'Shoulder'] = {P: [sx * L.shX, L.shY, 0], J: [sx * (L.shX - .5), L.shY - .5, 0], part: side + 'Arm'};
    out[side + 'Hip'] = {P: [sx * L.hipX, 2, 0], J: [sx * L.hipX, 2, 0], part: side + 'Leg'}; }
  out.head = {P: [0, L.headY, 0], J: [0, L.headY, 0], part: 'head'};
  return out;
}
// offsets that turn the rig's pivot rotation into a rotation about the real joint (root-local, unscaled)
export function setJointOffsets(s, build = 'adult_m') {
  const JT = r6Joints(build); s.offsets = {};
  for (const [name, {P, J}] of Object.entries(JT)) { if (P.every((v, i) => v === J[i])) continue;
    const R = EXYZ(s.pivots[name]), d = sub(P, J); s.offsets[name] = sub(mv(R, d), d); }
  return s;
}
// the joint's attachment point measured on the LIMB (its frame + the joint's local point) vs the socket on the TORSO (root frame)
export function jointGaps(s, build = 'adult_m') {
  const f = r6Fk(s, build), JT = r6Joints(build), out = {};
  for (const [name, {P, J}] of Object.entries(JT)) { const g = f[name], onLimb = add(g.p, mv(g.R, sub(J, P))), socket = add(f.root.p, mv(f.root.R, J)); out[name] = len(sub(onLimb, socket)); }
  return out;
}
// penetration of each limb into the torso box: the deepest limb SURFACE point (7×7×7 lattice) outside the joint's hinge slab (points
// within HINGE_R of the joint ALONG the limb's long axis = the rounded joint end, which overlaps the torso in real R6 by design)
const inside = (b, p) => { const q = mv(tr(b.R), sub(p, b.c)); return Math.min(...q.map((v, i) => b.h[i] - Math.abs(v))); };
export function limbPenetration(s, build = 'adult_m', only = null) {
  const bx = r6Boxes(s, build), f = r6Fk(s, build), JT = r6Joints(build), parts = {}; let max = 0, at = '';
  for (const [name, {P, J}] of Object.entries(JT)) { const part = JT[name].part; if (only && part !== only) continue;
    const b = bx[part], jy = (J[1] - P[1]) - (name === 'head' ? HEAD_BOX / 2 : -1); let d = 0;   // the joint's height in the box frame
    for (let i = 0; i <= 6; i++) for (let k = 0; k <= 6; k++) for (let m = 0; m <= 6; m++) { if (![i, k, m].some(v => v === 0 || v === 6)) continue;
      const y = (k / 3 - 1) * b.h[1]; if (Math.abs(y - jy) <= HINGE_R) continue;
      const dep = inside(bx.torso, add(b.c, mv(b.R, [(i / 3 - 1) * b.h[0], y, (m / 3 - 1) * b.h[2]]))); if (dep > d) d = dep; }
    parts[part] = d; if (d > max) { max = d; at = part; } }
  return {max, at, parts};
}
// joint mode: offsets from the joints; a limb that cuts > 0.8 × JOINT_PEN into the torso ROTATES out (arms: outward about their own
// z, legs / head: eased toward rest), never slides. Mutates and returns the sample.
export function r6Jointize(s, build = 'adult_m') {
  setJointOffsets(s, build); let pen = limbPenetration(s, build);
  for (let it = 0; it < 120 && pen.max > JOINT_PEN * .8; it++) {
    const part = pen.at, nm = part === 'head' ? 'head' : part.replace('Arm', 'Shoulder').replace('Leg', 'Hip'), p0 = s.pivots[nm]; let best = null;
    for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { s.pivots[nm] = p0.map((v, i) => i === ax ? v + sg * 2 * D : v); setJointOffsets(s, build);
      const d = limbPenetration(s, build, part).parts[part]; if (!best || d < best.d) best = {d, piv: s.pivots[nm]}; }
    s.pivots[nm] = best.piv; setJointOffsets(s, build); pen = limbPenetration(s, build); }
  return s;
}
// joint-mode channel sample (acting6 / r6clips channels, degrees): rotation about the real joints, planted on the floor
export function r6FromChannelsJ(ch, build = 'adult_m', {plant = true} = {}) {
  const lean = ch['root.lean'] * D, roll = ch['root.roll'] * D, yaw = ch['root.yaw'] * D, R0 = RYXZ({lean, roll, yaw}), c = [0, ch['root.cy'] ?? 0, ch['root.cz'] ?? 0];
  const p = add([ch['root.dx'] ?? 0, ch['root.dy'] ?? 0, ch['root.dz'] ?? 0], sub(c, mv(R0, c))), cy = Math.cos(yaw), sy = Math.sin(yaw), piv = j => ['x', 'y', 'z'].map(a => (ch[`${j}.${a}`] ?? 0) * D);
  const s = {pivots: Object.fromEntries(['head', 'leftShoulder', 'rightShoulder', 'leftHip', 'rightHip'].map(j => [j, piv(j)])),
    root: {dx: p[0] * cy - p[2] * sy, dy: p[1], dz: p[0] * sy + p[2] * cy, lean, roll, yaw}, offsets: {}, squash: ch['torso.sq'] ?? 0};
  r6Jointize(s, build); if (plant) { const w = ch['root.soft'] ?? 0, lo = w > 1e-4 ? lowestSoftR6(s, build, SOFT_K * w) : lowestR6(s, build); s.root.dy += Math.max(0, ch['root.dy'] ?? 0) - lo; }
  return s;
}
// joint-mode versions of the verb / track samplers (format 8): the same acting6 timing and R6 keys, joints instead of the pivot push
export function sampleVerbR6J(name, t, opts = {}) { const b = withR6(() => sampleVerb(name, t, opts)); return {...b, sample: r6FromChannelsJ(b.ch, opts.build, {plant: !UNPLANTED.has(name)})}; }
export function sampleActingR6J(tr, t, {seed = 1, build = 'adult_m'} = {}) {
  const base = withR6(() => sampleActing(tr, t, {seed, build})), it = tr.items.findLast(x => x.start <= t); let s = r6FromChannelsJ(base.ch, build, {plant: !UNPLANTED.has(it?.verb)});
  let i = -1; for (let k = 0; k < tr.items.length; k++) if (tr.items[k].start <= t) i = k;
  const cy = tr.cycles.find(c => t >= c.start && t < c.until && (i < 0 || tr.items[i].start < c.start));
  if (cy && R6CYCLE[cy.name]) { const cyc = r6CycleJ(cy.name, t - cy.start, {build}); s = mixS(s, {...cyc, offsets: {}}, smooth((t - cy.start) / .15)); s.offsets = {}; const dy = s.root.dy; r6Jointize(s, build); s.root.dy = dy; }
  const at = tt => { const b = withR6(() => trackChannels(tr, tt, {seed, build})), k = tr.items.findLast(x => x.start <= tt); return r6FromChannelsJ(b, build, {plant: !UNPLANTED.has(k?.verb)}); };
  return {...base, sample: s, props: tr.props.length ? withR6(() => actingProps(tr, t, s, {seed, build, hand: (x, side) => r6Hand(x, side, build), sampleAt: at})) : base.props};
}
export function r6CycleJ(name, t, {build = 'adult_m', intensity = 1} = {}) {
  const c = R6CYCLE[name], T = CYCLES[name].T, ph = 2 * Math.PI * t / T, I = Math.min(1.5, Math.max(.5, intensity)), A = c.amp * D * I, sw = Math.sin(ph);
  const s = {pivots: {leftHip: [-A * sw, 0, 0], rightHip: [A * sw, 0, 0], leftShoulder: [A * sw, 0, -.05], rightShoulder: [-A * sw, 0, .05], head: [(c.head ?? 0) * D, 0, 0]},
    root: {dx: 0, dy: 0, dz: 0, lean: c.lean * D, roll: 0, yaw: 0}, squash: 0};
  r6Jointize(s, build); s.root.dy = c.bob * (1 + Math.cos(2 * ph)) / 2 - lowestR6(s, build);
  return s;
}
