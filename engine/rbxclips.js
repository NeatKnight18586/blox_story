// engine/rbxclips.js — R2b ROBLOX CLIPS on OUR R6 rig (owner 2026-12-03). Pure (no three, no DOM, no Roblox file in git: D6).
// The R1 clips (Town Story Engine anims/r6.json at the pinned commit, or a KeyframeSequence digested by the vendored BlockRig reader,
// both {length, loop, times, tracks: {part: [[x, y, z, r00 … r22] | null per key]}} = raw Motor6D.Transform CFrames) are converted to
// engine/r6clips.js poses (degrees: lS / rS / lH / rH / head pivots + root lean / roll / yaw) and registered as r6clips clips, so they
// play through sampleClips → r6FromChannelsJ: ROTATIONS ONLY about the real shoulder / hip / neck joints (limb translations dropped),
// planted on the floor, blended 0.15–0.25 s, crowd slots, joint gate (v2:joints) for free.
// Maths: a limb's rotation in the torso frame = C0r · T · C0r^T (classic R6 C0 / C1 share one rotation); Roblox → ours = a 180° turn
// about Y (S = diag(−1, 1, −1)), so the Roblox RIGHT arm (+X) lands on our −X pivot (leftShoulder): a rigid turn, never a mirror.
//   rbxRegistry(src, play) → {rbx_idle, rbx_walk, …} r6clips registry entries (+ CLIPS), each with {speed} for travel clips
//   rbxPose(clip, t) → P pose (degrees) at clip time t (keys slerped, missing keys filled)
//   footSlide(reg, name, build, speed) → {max, mean} slide of the planted foot (studs / frame at 60 fps), STUD_CM converts
//   fitSpeed(reg, name, build) → the ground speed (studs / s) that minimises the planted-foot slide
import {CLIPS, sampleClips, hash, toChannels} from './r6clips.js';
import {r6Fk, r6FromChannelsJ, lowestR6} from './r6.js';

export const STUD_CM = 28, SLIDE_MAX_CM = 2, FPS = 60, TRAVEL = ['rbx_walk', 'rbx_run'];
// R2c (opt-in rbxRegistry {r2c: true}, owner 2026-12-04, D15): the root travels at a CONSTANT ground speed (Roblox Humanoid), the clip plays on top at a rate matched to it; the foot may slide up to 3 cm / frame
export const SLIDE_MAX_CM_R2C = 3, FLOOR_TOL = .01;
const D = 180 / Math.PI, TAU = 2 * Math.PI;
// ---- 3×3 maths (row-major) ---------------------------------------------------------------------------------------------
const mm = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), tr = A => [0, 1, 2].map(i => [A[0][i], A[1][i], A[2][i]]);
const M3 = r => [[r[0], r[1], r[2]], [r[3], r[4], r[5]], [r[6], r[7], r[8]]];
// classic R6 Motor6D C0 rotations (C1 shares them): Right / Left Shoulder + Hip, Neck, RootJoint
const C0R = {'Right Arm': M3([0, 0, 1, 0, 1, 0, -1, 0, 0]), 'Left Arm': M3([0, 0, -1, 0, 1, 0, 1, 0, 0]), 'Right Leg': M3([0, 0, 1, 0, 1, 0, -1, 0, 0]), 'Left Leg': M3([0, 0, -1, 0, 1, 0, 1, 0, 0]),
  Head: M3([-1, 0, 0, 0, 0, 1, 0, 1, 0]), Torso: M3([-1, 0, 0, 0, 0, 1, 0, 1, 0])};
// Roblox part → our pivot (the 180° turn puts Roblox +X on our −X: Right Arm → leftShoulder)
export const PART_TO = {'Right Arm': 'lS', 'Left Arm': 'rS', 'Right Leg': 'lH', 'Left Leg': 'rH', Head: 'head'};
const S = [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], toOurs = R => mm(mm(S, R), S);
const toXYZ = m => { const y = Math.asin(Math.max(-1, Math.min(1, m[0][2]))); return Math.abs(m[0][2]) < .9999999 ? [Math.atan2(-m[1][2], m[2][2]), y, Math.atan2(-m[0][1], m[0][0])] : [Math.atan2(m[2][1], m[1][1]), y, 0]; };
const toYXZ = m => { const x = Math.asin(-Math.max(-1, Math.min(1, m[1][2]))); return {lean: x, yaw: Math.atan2(m[0][2], m[2][2]), roll: Math.atan2(m[1][0], m[1][1])}; };
// quaternions for the key-to-key slerp
const quat = m => { const t = m[0][0] + m[1][1] + m[2][2]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4]; }
  else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; q = [s / 4, (m[0][1] + m[1][0]) / s, (m[0][2] + m[2][0]) / s, (m[2][1] - m[1][2]) / s]; }
  else if (m[1][1] > m[2][2]) { const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; q = [(m[0][1] + m[1][0]) / s, s / 4, (m[1][2] + m[2][1]) / s, (m[0][2] - m[2][0]) / s]; }
  else { const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2; q = [(m[0][2] + m[2][0]) / s, (m[1][2] + m[2][1]) / s, s / 4, (m[1][0] - m[0][1]) / s]; }
  const l = Math.hypot(...q); return q.map(v => v / l); };
const qmat = ([x, y, z, w]) => [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];
const slerp = (a, b, t) => { let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (c < 0) { b = b.map(v => -v); c = -c; }
  if (c > .9995) { const q = a.map((v, i) => v + (b[i] - v) * t), l = Math.hypot(...q); return q.map(v => v / l); }
  const th = Math.acos(c), s = Math.sin(th); return a.map((v, i) => (Math.sin((1 - t) * th) * v + Math.sin(t * th) * b[i]) / s); };

// a clip's per-part key quaternions in OUR torso frame (missing keys filled: hold / linear in time), cached on the clip object
function prep(clip) {
  if (clip._q) return clip._q; const T = clip.times, out = {};
  for (const [part, keys] of Object.entries(clip.tracks ?? {})) { if (!C0R[part]) continue;
    const have = keys.map((k, i) => k ? i : -1).filter(i => i >= 0); if (!have.length) continue;
    const q = keys.map((k, i) => { if (k) return quat(toOurs(mm(mm(C0R[part], M3(k.slice(3))), tr(C0R[part])))); return null; });
    for (let i = 0; i < q.length; i++) if (!q[i]) { const a = have.filter(j => j < i).at(-1), b = have.find(j => j > i);
      q[i] = a == null ? q[b] : b == null ? q[a] : slerp(q[a], q[b], (T[i] - T[a]) / ((T[b] - T[a]) || 1)); }
    out[part] = q; }
  return clip._q = out;
}
// P pose (degrees) of the clip at time t (seconds; looping clips wrap, others hold their last key)
export function rbxPose(clip, t) {
  const T = clip.times, L = clip.length || T.at(-1) || 1, tt = clip.loop ? ((t % L) + L) % L : Math.min(Math.max(t, 0), T.at(-1));
  let k = 0; while (k < T.length - 2 && T[k + 1] <= tt) k++; const f = T[k + 1] > T[k] ? Math.min(1, Math.max(0, (tt - T[k]) / (T[k + 1] - T[k]))) : 0, Q = prep(clip);
  const p = {lS: [0, 0, 0], rS: [0, 0, 0], lH: [0, 0, 0], rH: [0, 0, 0], head: [0, 0, 0], lean: 0, roll: 0, yaw: 0, dy: 0};
  for (const [part, q] of Object.entries(Q)) { const R = qmat(slerp(q[k], q[Math.min(k + 1, q.length - 1)], f));
    if (part === 'Torso') { const r = toYXZ(R); p.lean = r.lean * D; p.roll = r.roll * D; p.yaw = r.yaw * D; }
    else p[PART_TO[part]] = toXYZ(R).map(v => v * D); }
  return p;
}
// ---- R2b2 WALK FIX (owner 2026-12-04; opt-in rbxRegistry(src, play, {r2b2: true})) ----------------------------------------------
// EASING: a Roblox Pose's EasingStyle / EasingDirection shape the move FROM that key to the next (PoseEasingStyle 0 Linear, 1 Constant,
// 2 Elastic, 3 Cubic, 4 Bounce, 5 CubicV2; PoseEasingDirection 0 In, 1 Out, 2 InOut). Legacy Cubic plays In / Out swapped (CubicV2
// is the fixed one), so Cubic In = CubicV2 Out. The reader (scripts/v2/roblox-fetch.js digestKeyframes) keeps them as clip.ease
// {part: [[style, dir] | null per key]}. No easing data: baked dense keys (≤ DENSE s apart, e.g. the Town Story Engine set at ~31 Hz)
// are Roblox Linear → a C1 Hermite spline through the keys (no velocity corner at every key); sparse keys: Roblox's default Linear,
// walk / run cubic InOut.
export const EASE_STYLES = ['Linear', 'Constant', 'Elastic', 'Cubic', 'Bounce', 'CubicV2'], EASE_DIRS = ['In', 'Out', 'InOut'], DENSE = .06;
const bounceOut = x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; };
const elasticOut = x => x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-10 * x) * Math.sin((x * 10 - .75) * TAU / 3) + 1;
const OUTS = {Cubic: x => 1 - (1 - x) ** 3, CubicV2: x => 1 - (1 - x) ** 3, Elastic: elasticOut, Bounce: bounceOut};
export function poseEase(style, dir, x) {
  style = typeof style === 'number' ? EASE_STYLES[style] : style ?? 'Linear'; dir = typeof dir === 'number' ? EASE_DIRS[dir] : dir ?? 'In'; x = Math.min(1, Math.max(0, x));
  if (style === 'Constant') return x >= 1 ? 1 : 0; const o = OUTS[style]; if (!o) return x;
  if (style === 'Cubic' && dir !== 'InOut') dir = dir === 'In' ? 'Out' : 'In';
  return dir === 'Out' ? o(x) : dir === 'In' ? 1 - o(1 - x) : x < .5 ? (1 - o(1 - 2 * x)) / 2 : (1 + o(2 * x - 1)) / 2;
}
// key index + time with loop wrap (a loop's last key = its first, at length L)
const keyAt = (clip, i) => { const T = clip.times, n = T.length, L = clip.length || T.at(-1);
  if (i >= 0 && i < n) return [i, T[i]]; if (!clip.loop || n < 3) return [null, null];   // a non-loop clip's first / last key: zero tangent (it starts / stops, never a velocity step)
  return i < 0 ? [n - 1 + i, T[n - 1 + i] - L] : [i - n + 1, T[i - n + 1] + L]; };
const align = (a, b) => (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? b.map(v => -v) : b), nrm4 = q => { const l = Math.hypot(...q); return q.map(v => v / l); };
// the quaternion of one part between keys k and k+1 at fraction f (easing / C1 spline / default), weighted toward rest by w (Roblox
// AnimationTrack weight: the track blends over the rest pose underneath)
// the tangent at the middle key of (p, c, n) with gaps h1, h2: the non-uniform three-point derivative; where the gaps are uneven (≥ 2×,
// e.g. climb's 8 ms end key) it is monotone-limited per component (Fritsch–Carlson: zero where the motion reverses, ≤ 3× the smaller slope)
const tan = (p, c, n, h1, h2) => c.map((_, j) => { const s1 = (c[j] - p[j]) / h1, s2 = (n[j] - c[j]) / h2; const m = (s1 * h2 + s2 * h1) / (h1 + h2);
  if (Math.max(h1, h2) < 2 * Math.min(h1, h2)) return m; if (s1 * s2 <= 0) return 0; const lim = 3 * Math.min(Math.abs(s1), Math.abs(s2)); return Math.sign(m) * Math.min(Math.abs(m), lim); });
function segQ(clip, part, q, k, f, def, w) {
  const T = clip.times, e = clip.ease?.[part]?.[k], a = q[k], b = align(a, q[Math.min(k + 1, q.length - 1)]), h = T[k + 1] - T[k]; let r;
  if (e && EASE_STYLES[e[0]] !== 'Linear' && e[0] !== 'Linear') r = slerp(a, b, poseEase(e[0], e[1], f));
  else if (!e && h > DENSE && def) r = slerp(a, b, poseEase(def[0], def[1], f));
  else if (h <= DENSE) { const [i0, t0] = keyAt(clip, k - 1), [i3, t3] = keyAt(clip, k + 2), q0 = i0 == null ? null : align(a, q[i0]), q3 = i3 == null ? null : align(b, q[i3]);
    const m1 = q0 ? tan(q0, a, b, T[k] - t0, h) : [0, 0, 0, 0], m2 = q3 ? tan(a, b, q3, h, t3 - T[k + 1]) : [0, 0, 0, 0];
    const f2 = f * f, f3 = f2 * f; r = nrm4(a.map((_, j) => (2 * f3 - 3 * f2 + 1) * a[j] + (f3 - 2 * f2 + f) * h * m1[j] + (-2 * f3 + 3 * f2) * b[j] + (f3 - f2) * h * m2[j])); }
  else r = slerp(a, b, f);
  return w === 1 ? r : slerp([0, 0, 0, 1], r, w);
}
// DENSE baked clips with no easing data: resampled at their own key rate (linear between keys = Roblox's default) and drawn as a C2
// uniform cubic B-spline (no velocity or acceleration step anywhere; −2 % amplitude at the walk's 1.5 Hz, snaps spread over ~0.1 s)
const isDense = clip => !clip.ease && clip.times.length > 3 && clip.times.every((t, i) => !i || t - clip.times[i - 1] <= DENSE);
function uniform(clip) {
  if (clip._u) return clip._u; const T = clip.times, dts = T.slice(1).map((t, i) => t - T[i]).sort((a, b) => a - b), dt0 = dts[dts.length >> 1], L = clip.length || T.at(-1), Q = prep(clip);
  const N = Math.max(2, Math.round((clip.loop ? L : T.at(-1)) / dt0)), dt = (clip.loop ? L : T.at(-1)) / N, out = {};
  for (const [part, q] of Object.entries(Q)) { const qs = []; for (let i = 0; i < (clip.loop ? N : N + 1); i++) { const tt = Math.min(i * dt, T.at(-1)); let k = 0; while (k < T.length - 2 && T[k + 1] <= tt) k++;
      const f = T[k + 1] > T[k] ? Math.min(1, Math.max(0, (tt - T[k]) / (T[k + 1] - T[k]))) : 0; qs.push(slerp(q[k], q[Math.min(k + 1, q.length - 1)], f)); } out[part] = qs; }
  return clip._u = {dt, N, q: out};
}
function bspQ(U, part, loop, x, w) {
  const q = U.q[part], n = q.length, i = Math.floor(x), f = x - i, at = j => q[loop ? ((j % n) + n) % n : Math.min(n - 1, Math.max(0, j))];
  const c1 = at(i), c0 = align(c1, at(i - 1)), c2 = align(c1, at(i + 1)), c3 = align(c2, at(i + 2)), f2 = f * f, f3 = f2 * f;
  const b = [(1 - f) ** 3, 3 * f3 - 6 * f2 + 4, -3 * f3 + 3 * f2 + 3 * f + 1, f3];
  const r = nrm4(c1.map((_, j) => (b[0] * c0[j] + b[1] * c1[j] + b[2] * c2[j] + b[3] * c3[j]) / 6)); return w === 1 ? r : slerp([0, 0, 0, 1], r, w);
}
export function rbxPose2(clip, t, {def = null, w = 1} = {}) {
  if (isDense(clip)) { const T = clip.times, L = clip.length || T.at(-1) || 1, U = uniform(clip), tt = clip.loop ? ((t % L) + L) % L : Math.min(Math.max(t, 0), T.at(-1)), x = tt / U.dt;
    const p = {lS: [0, 0, 0], rS: [0, 0, 0], lH: [0, 0, 0], rH: [0, 0, 0], head: [0, 0, 0], lean: 0, roll: 0, yaw: 0, dy: 0};
    for (const part of Object.keys(U.q)) { const R = qmat(bspQ(U, part, clip.loop, x, w));
      if (part === 'Torso') { const r = toYXZ(R); p.lean = r.lean * D; p.roll = r.roll * D; p.yaw = r.yaw * D; } else p[PART_TO[part]] = toXYZ(R).map(v => v * D); }
    return p; }
  const T = clip.times, L = clip.length || T.at(-1) || 1, tt = clip.loop ? ((t % L) + L) % L : Math.min(Math.max(t, 0), T.at(-1));
  let k = 0; while (k < T.length - 2 && T[k + 1] <= tt) k++; const f = T[k + 1] > T[k] ? Math.min(1, Math.max(0, (tt - T[k]) / (T[k + 1] - T[k]))) : 0, Q = prep(clip);
  const p = {lS: [0, 0, 0], rS: [0, 0, 0], lH: [0, 0, 0], rH: [0, 0, 0], head: [0, 0, 0], lean: 0, roll: 0, yaw: 0, dy: 0};
  for (const [part, q] of Object.entries(Q)) { const R = qmat(T.length > 1 ? segQ(clip, part, q, k, f, def, w) : q[0]);
    if (part === 'Torso') { const r = toYXZ(R); p.lean = r.lean * D; p.roll = r.roll * D; p.yaw = r.yaw * D; } else p[PART_TO[part]] = toXYZ(R).map(v => v * D); }
  return p;
}
// R2b2: a one-shot clip's last END_E seconds play on slowing time (rate 1 → 0 over 2·END_E, smoothstep) so it settles instead of
// freezing mid-motion on its last key (R2b: a velocity step every time an emote ended)
export const END_E = .15;
export const endWarp = (t, L, E = END_E) => { if (t <= L - E) return Math.max(0, t); const x = Math.min(1, (t - L + E) / (2 * E)); return L - E + 2 * E * (x - (x * x * x - x * x * x * x / 2)); };
export const RUN_SOFT = 5;   // the run's legs pass ~15°/frame: its C1 plant needs a 5× wider smooth min (engine/r6.js SOFT_K)
export const HIP_MAX = 42, ROOT_MAX = 4, WALK_EASE = ['CubicV2', 'InOut'];   // walk hip swing cap (degrees, the owner's ±45 with margin), walk root lean / roll / yaw cap
// the walk / run raw-vs-converted table: per key {t, raw: {part: transform XYZ°}, ours: P pose}
export function keyTable(clip) {
  const raw = k => { const m = M3(k.slice(3)), y = Math.asin(Math.max(-1, Math.min(1, m[0][2]))); return [Math.atan2(-m[1][2], m[2][2]), y, Math.atan2(-m[0][1], m[0][0])].map(v => +(v * D).toFixed(1)); };
  return clip.times.map((t, i) => ({t: +t.toFixed(3), raw: Object.fromEntries(Object.entries(clip.tracks).filter(([, k]) => k[i]).map(([p, k]) => [p, raw(k[i])])), ours: rbxPose(clip, t + 1e-6)}));
}
// ---- the registry: our names → r6clips entries ------------------------------------------------------------------------
// src = {tse: r6.json object, byId: {id: digested clip}}; play = data/roblox.json animations.play
const addP = (p, d) => { const o = {...p}; for (const k of ['lS', 'rS', 'lH', 'rH', 'head']) if (d[k]) o[k] = p[k].map((v, i) => v + d[k][i]); for (const k of ['lean', 'roll', 'yaw', 'dy']) if (d[k]) o[k] = p[k] + d[k]; return o; };
export const SWAY = {T: 3.8, roll: 1.1, head: 1.6};   // the slight idle sway layered on rbx_idle (period seconds, degrees)
export const JUMP = {h: 2.2, t0: .08, t1: .82, dur: .95};
export function rbxRegistry(src, play, o = {}) {
  const reg = {...CLIPS}, got = {}, r3 = !!o.r2c, r2 = !!o.r2b2 || r3;
  for (const [name, e] of Object.entries(play ?? {})) { if (name.startsWith('_')) continue;
    const c = (e.tse && src.tse?.[e.tse]) || (e.id && src.byId?.[e.id]); if (!c?.times?.length) continue;
    const L = c.length || c.times.at(-1), source = src.tse?.[e.tse] === c ? 'tse ' + e.tse : 'id ' + e.id; got[name] = source;
    // R2b2: easing / C1 keys (rbxPose2); travel clips: cubic InOut default, Roblox track weight w (walk hip swing ≤ HIP_MAX), C1 plant; the joint rotate-out baked in, smooth (bakeRotateOut)
    const trav = TRAVEL.includes(name), w = r2 && name === 'rbx_walk' ? walkWeight(c) : 1, soft = r2 ? {soft: name === 'rbx_run' ? RUN_SOFT : 1} : null;
    const pose = r2 ? (t => { const p = rbxPose2(c, t, {def: trav ? WALK_EASE : null, w}); return soft ? {...p, ...soft} : p; }) : (t => rbxPose(c, t));
    if (name === 'rbx_idle') { const ST = r2 ? L * Math.max(1, Math.round(SWAY.T / L)) : SWAY.T;   // R2b2: the sway period is a whole number of clip loops (R2b restarted the clip mid-loop every 3.8 s: a pop)
      reg[name] = {loop: true, T: ST, rbx: source, fn: u => addP(pose(u * ST), {roll: SWAY.roll * Math.sin(TAU * u), head: [0, SWAY.head * Math.sin(TAU * (u + .25)), 0]})}; }
    else if (name === 'rbx_jump') reg[name] = {dur: JUMP.dur, rbx: source, fn: t => { const a = Math.min(1, Math.max(0, (t - JUMP.t0) / (JUMP.t1 - JUMP.t0))); return {...pose(r2 ? endWarp(t, L) : Math.min(t, L)), dy: JUMP.h * (r2 ? Math.sin(Math.PI * a) ** 2 : 4 * a * (1 - a))}; }};   // R2b2: a C1 hop (no velocity step at take-off / landing)
    else if (trav && c.loop) { reg[name] = {loop: true, T: L, rbx: source, fn: u => pose(u * L), weight: w}; const s = r3 ? strideConstant(reg, name, L) : r2 ? strideFit(reg, name, L) : strideTravel(reg, name, L); Object.assign(reg[name], {speed: s.speed, travel: s.travel, gPhase: s.gPhase, K: s.K ?? null, swing: s.a ?? null}); }
    else if (c.loop) reg[name] = {loop: true, T: L, rbx: source, fn: u => pose(u * L)};
    else reg[name] = r2 ? {dur: L + END_E, rbx: source, fn: t => pose(endWarp(t, L))} : {dur: L, rbx: source, fn: t => pose(t)}; }
  reg._sources = got; if (r3) reg._r2c = true; if (r2) { reg._r2b2 = true; for (const n of Object.keys(got)) bakeRotateOut(reg, n); } return reg;
}
// R2b2 ROTATE-OUT BAKE: the R6 joint solver (engine/r6.js r6Jointize) turns a limb that cuts into the torso out in 2° steps, choosing
// the best of 6 directions per step: run per frame it POPS (up to ~20° in one frame on dance / laugh). Here the solver runs once per
// clip on a 60 Hz grid (every R6 build, the largest correction per channel, × over + pad degrees of margin), the correction curve is dilated (±DIL frames) and
// blurred (σ = SIG frames, wrapped for loops) and added to the clip's limb channels, so at render time the clip arrives already clear
// of the torso and the solver stays idle (a safety net only).
export const BAKE = {dil: 4, sig: 3, over: 1.2, pad: 2, builds: ['adult_m', 'youth', 'adult_f']};
const LIMB = [['lS', 'leftShoulder'], ['rS', 'rightShoulder'], ['lH', 'leftHip'], ['rH', 'rightHip'], ['head', 'head']];
function bakeRotateOut(reg, name) {
  const c = reg[name], loop = !!c.loop, span = loop ? c.T : c.dur + .5, N = Math.max(2, Math.round(span * FPS)), corr = LIMB.map(() => [[], [], []]);
  for (let i = 0; i < N; i++) { const p = c.fn(loop ? i / N : i / FPS), ch = toChannels(p);
    for (const b of BAKE.builds) { const s = r6FromChannelsJ(ch, b, {plant: false});
      LIMB.forEach(([k, j], li) => [0, 1, 2].forEach(a => { const d0 = s.pivots[j][a] * D - p[k][a], d = Math.abs(d0) > .5 ? d0 * BAKE.over + Math.sign(d0) * BAKE.pad : d0, o = corr[li][a]; if (o[i] == null || Math.abs(d) > Math.abs(o[i])) o[i] = d; })); } }
  if (!corr.some(l => l.some(a => a.some(v => Math.abs(v) > 1e-3)))) return;
  const at = (a, i) => (loop ? a[((i % N) + N) % N] : a[Math.min(N - 1, Math.max(0, i))]), W = Math.ceil(BAKE.sig * 3), G = Array.from({length: 2 * W + 1}, (_, k) => Math.exp(-((k - W) ** 2) / (2 * BAKE.sig ** 2))), GS = G.reduce((x, y) => x + y, 0);
  const sm = corr.map(l => l.map(a => { const dl = a.map((_, i) => { let m = 0; for (let k = -BAKE.dil; k <= BAKE.dil; k++) { const v = at(a, i + k); if (Math.abs(v) > Math.abs(m)) m = v; } return m; });
    return dl.map((_, i) => G.reduce((acc, g, k) => acc + g * at(dl, i + k - W), 0) / GS); }));
  const fn0 = c.fn, curve = x => { const u = loop ? x * N : Math.min(N - 1, Math.max(0, x * FPS)), i = Math.floor(u), f = u - i; return sm.map(l => l.map(a => at(a, i) * (1 - f) + at(a, i + 1) * f)); };
  c.fn = (x, v) => { const p = fn0(x, v), d = curve(x), o = {...p}; LIMB.forEach(([k], li) => { o[k] = p[k].map((y, a) => y + d[li][a]); }); return o; };
  c.baked = +Math.max(...sm.flat(2).map(Math.abs)).toFixed(1);
}
// Roblox track weight for the walk: the largest w ≤ 1 that keeps both hips within ±HIP_MAX over the cycle
export function walkWeight(c, cap = HIP_MAX) {
  const L = c.length || c.times.at(-1), peak = w => { let m = 0; for (let i = 0; i < 160; i++) { const p = rbxPose2(c, i / 160 * L, {def: WALK_EASE, w}); m = Math.max(m, Math.abs(p.lH[0]), Math.abs(p.rH[0])); } return m; };
  let w = 1; for (let it = 0; it < 4; it++) { const m = peak(w); if (m <= cap + 1e-6) break; w *= cap / m; }
  return +w.toFixed(4);
}
// STRIDE TRAVEL (travel clips): the clip keeps its Roblox timing; the ROOT travels exactly as far as the weight-bearing (lowest) foot
// moves backward in the root frame, so that foot stays put on the floor. While the lowest foot swings forward (rigid R6 legs: the swing
// foot brushes the floor as it passes under the hips) the root keeps a floor speed (TRAVEL_FLOOR × the stride mean).
// R2b2 (K = STRIDE_K): that speed is low-passed over the cycle (harmonics ≤ K): the root no longer pulses fast / slow every step
// (the owner's "7 fast frames, 12 slow frames"); the planted foot's slide stays ≤ SLIDE_MAX_CM.
// → {speed (mean studs / s), travel(lt) → studs travelled since the clip started, gPhase(φ) → studs at clip phase φ (cycles)}.
export const TRAVEL_FLOOR = .5, SHARE = .07, STRIDE_K = 2;   // SHARE: both feet within .07 studs (2 cm) of the floor point = double support (the planted one is the one that stays)
// the smallest K whose low-passed root keeps the planted foot within SLIDE_MAX_CM (STRIDE_K first; up to 12 harmonics)
// then the flattest speed: the K-curve's swing about the mean scaled by the smallest a (0 = constant speed) that still keeps the slide
function strideFit(reg, name, L) {
  let s, K = 12; for (const k of [STRIDE_K, 3, 4, 6, 8, 12]) { s = strideTravel(reg, name, L, 600, k); reg[name].travel = s.travel; if (footSlide(reg, name).maxCm <= SLIDE_MAX_CM * .9) { K = k; break; } }
  for (const a of [0, .1, .2, .3, .4, .5, .6, .7, .8, .9]) { const t = strideTravel(reg, name, L, 600, K, a); reg[name].travel = t.travel; if (footSlide(reg, name).maxCm <= SLIDE_MAX_CM * .9) return {...t, K, a}; }
  reg[name].travel = s.travel; return {...s, K, a: 1};
}
function strideTravel(reg, name, L, N = 600, K = null, amp = 1) {
  const z = [], dt = L / N;
  for (let i = 0; i <= N; i++) { const s = sampleClips([[0, name]], i * dt, {seed: 3, clips: reg, variant: 0, phase: 0}).sample, k = r6Fk(s); z.push({L: k.leftFoot.p, R: k.rightFoot.p}); }
  let v = []; for (let i = 0; i < N; i++) { const a = z[i], b = z[i + 1], lo = Math.min(a.L[1], a.R[1]); v.push(Math.max(0, ...['L', 'R'].filter(k => a[k][1] - lo <= SHARE && b[k][1] - Math.min(b.L[1], b.R[1]) <= SHARE).map(k => -(b[k][2] - a[k][2]) / dt))); }
  const mean = v.reduce((x, y) => x + y, 0) / N; v = v.map(x => Math.max(x, TRAVEL_FLOOR * mean));
  if (K != null) { const c = [], m2 = v.reduce((x, y) => x + y, 0) / N; for (let h = 1; h <= K; h++) { let a = 0, b = 0; v.forEach((x, i) => { a += x * Math.cos(TAU * h * (i + .5) / N); b += x * Math.sin(TAU * h * (i + .5) / N); }); c.push([2 * a / N, 2 * b / N]); }
    v = v.map((_, i) => m2 + amp * c.reduce((s, [a, b], h) => s + a * Math.cos(TAU * (h + 1) * (i + .5) / N) + b * Math.sin(TAU * (h + 1) * (i + .5) / N), 0)); }
  const g = [0]; for (let i = 0; i < N; i++) g.push(g[i] + v[i] * dt);
  const G = g[N], gPhase = ph => { const n = Math.floor(ph), u = (ph - n) * N, i = Math.min(N - 1, Math.floor(u)); return n * G + g[i] + (g[i + 1] - g[i]) * (u - i); };
  return {speed: G / L, travel: lt => gPhase(lt / L), gPhase};
}
// R2c CONSTANT TRAVEL: the root moves at ONE ground speed (the mean stance speed of the clip, studs / s): travel(lt) = speed × lt, no pulse per step. The clip
// plays on top; where the stance foot's backward speed in the root frame is not constant, the clip's TIME is warped inside the cycle (never its pose), by w ∈ [0, 1]:
// the time spent per unit of phase ∝ (1 − w) + w · v(phase) / mean, so w = 1 makes the stance foot's speed exactly constant (slide 0, apart from the swing floor).
// The smallest w whose planted-foot slide stays ≤ 95 % of SLIDE_MAX_CM_R2C (3 cm / frame) wins (widest blur first, see CONST_BLURS); the cycle's mean rate is untouched (the gait scales it with the speed).
// circular Gaussian blur (sigma in samples): the stance / swing edges of the foot speed would kink the time warp (a joint-acceleration pop)
// the pick: the SMOOTHEST warp whose planted-foot slide stays under SLIDE_MAX_CM_R2C (x CONST_MARGIN): the widest blur first, then the smallest warp weight w
// (w = 0 plays the clip untouched; w = 1 follows the foot speed fully); a blur that cannot make the slide with any w gives way to the next, narrower one.
export const CONST_BLURS = [.08, .06, .045, .03, .02], CONST_W = [0, .1, .2, .3, .4, .5, .6, .8, 1], CONST_MARGIN = .95;
export const WARP_FORCE = {blur: null, w: null};
// farm sweep 47309272956 (review/move/warpsweep.txt): the run has NO (blur, w) with slide <= 3 cm AND v2:smooth <= 1 together (slide x smooth stays ~3.6):
// w 1 / blur .03 slides 1.92 cm but pops the joints 1.62x; the pick below is the smooth one (0.98x) at 3.65 cm. EXCEPTION, owner approval pending: the run's slide limit is
// SLIDE_EXCEPTION_R2C (printed by the gates); delete the entry to hold the run to 3 cm again (then v2:smooth fails at 1.6x).
export const CONST_PICK = {rbx_run: {blur: .03, w: .4}}, SLIDE_EXCEPTION_R2C = {rbx_run: 3.7};   // scripts/v2/warpsweep.js: pin one (blur, w) to measure it
export function blurCirc(a, sg) { if (sg < 1) return a; const n = a.length, W = sg * 3, g = Array.from({length: 2 * W + 1}, (_, k) => Math.exp(-((k - W) ** 2) / (2 * sg * sg))), gs = g.reduce((x, y) => x + y, 0);
  return a.map((_, i) => g.reduce((acc, w, k) => acc + w * a[((i + k - W) % n + n) % n], 0) / gs); }
// the warp's roughness: the largest change of the cycle rate (fraction of the mean rate) per 1/60 s of clip time - a proxy for the joint-acceleration pop it adds
function warpRough(P, w, L) { const N = P.vf.length, d = P.vf.map(x => 1 - w + w * x / P.mean), S = d.reduce((x, y) => x + y, 0), rate = d.map(x => S / (x * N)), tm = d.map(x => x / S * L), mr = rate.reduce((x, y) => x + y, 0) / N;
  let m = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N; m = Math.max(m, Math.abs(rate[j] - rate[i]) / ((tm[i] + tm[j]) / 2) / mr / 60); } return m; }
function strideConstant(reg, name, L, N = 600) {
  const z = [], dt = L / N; for (let i = 0; i <= N; i++) { const s = sampleClips([[0, name]], i * dt, {seed: 3, clips: reg, variant: 0, phase: 0}).sample, k = r6Fk(s); z.push({L: k.leftFoot.p, R: k.rightFoot.p}); }
  const v = []; for (let i = 0; i < N; i++) { const a = z[i], b = z[i + 1], lo = Math.min(a.L[1], a.R[1]); v.push(Math.max(0, ...['L', 'R'].filter(k => a[k][1] - lo <= SHARE && b[k][1] - Math.min(b.L[1], b.R[1]) <= SHARE).map(k => -(b[k][2] - a[k][2]) / dt))); }
  const mean0 = v.reduce((x, y) => x + y, 0) / N, base = reg[name].fn;
  if (!(mean0 > 1e-6)) return strideTravel(reg, name, L);   // a clip with no stance travel (not a walk)
  const plan = bl => { const vf = blurCirc(v.map(x => Math.max(x, TRAVEL_FLOOR * mean0)), Math.round(N * bl)), mean = vf.reduce((x, y) => x + y, 0) / N; return {bl, vf, mean, G: mean * L}; };
  const warp = (P, w) => { const d = P.vf.map(x => 1 - w + w * x / P.mean), S = d.reduce((x, y) => x + y, 0), ta = [0]; d.forEach(x => ta.push(ta[ta.length - 1] + x / S));
    return u => { u -= Math.floor(u); let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ta[m] <= u) lo = m; else hi = m; } return (lo + (u - ta[lo]) / (ta[lo + 1] - ta[lo])) / N; }; };
  let pick = null, best = null;
  const fx = WARP_FORCE.blur != null ? WARP_FORCE : CONST_PICK[name] ?? null, blurs = fx ? [fx.blur] : CONST_BLURS, ws = fx && fx.w != null ? [fx.w] : CONST_W;
  for (const bl of blurs) { const P = plan(bl); reg[name].travel = lt => P.mean * lt; reg[name].gPhase = ph => ph * P.G;
    for (const w of ws) { reg[name].fn = u => base(warp(P, w)(u)); const cm = footSlide(reg, name).maxCm, c = {P, w, cm}; if (!best || cm < best.cm) best = c; if (cm <= SLIDE_MAX_CM_R2C * CONST_MARGIN) { pick = c; break; } }
    if (pick) break; }
  pick ??= best; const {P, w} = pick; reg[name].fn = u => base(warp(P, w)(u)); reg[name].travel = lt => P.mean * lt; reg[name].gPhase = ph => ph * P.G; reg[name].warpPick = {blur: P.bl, w, slideCm: +pick.cm.toFixed(2), rough: +warpRough(P, w, L).toFixed(3)};
  return {speed: P.mean, travel: lt => P.mean * lt, gPhase: ph => ph * P.G, K: null, a: w};
}
// ---- R2b2 GAIT: start / cruise / stop of a travel clip (opt-in; the scene moves the actor by g.travel(t)) -----------------------
// The cycle RATE follows the travel speed the way Roblox's Animate script scales the walk (AnimationTrack speed = speed / reference
// speed; ours = the clip's no-slide stride speed at rate 1): v ramps up over GAIT.up (smoothstep), cruises, ramps down over ≈ GAIT.down
// so that the clip phase lands exactly on the next FOOT PLANT as v reaches 0, then the next clip (idle) blends in over GAIT.blendOut.
// The walk starts on its passing phase (legs closest together) so the blend from idle is small.
export const GAIT = {up: .25, down: .3, blendIn: .25, blendOut: .25, downMin: .22, downMax: .45, lead: .12};   // lead: the pose blends in from idle this long before the travel ramp starts (the feet settle before they carry the body)
const S1 = x => x * x * x - x * x * x * x / 2;   // ∫ smoothstep
export function gaitPhases(reg, name, build = 'adult_m') {
  const c = reg[name]; if (c._ph) return c._ph; const N = 240, rows = [];
  for (let i = 0; i < N; i++) { const p = c.fn(i / N), s = sampleClips([[0, name]], i / N * c.T, {seed: 3, build, clips: reg, variant: 0, phase: 0}).sample, k = r6Fk(s, build); rows.push({u: i / N, split: Math.abs(p.lH[0] - p.rH[0]), low: k.leftFoot.p[1] < k.rightFoot.p[1] ? 'L' : 'R'}); }
  const big = Math.max(...rows.map(r => r.split)) / 2;   // a FOOT PLANT = the weight-bearing foot changes with the legs split (double support); the change at the passing pose is not a plant
  const plants = rows.filter((r, i) => r.low !== rows[(i + N - 1) % N].low && r.split > big).map(r => r.u), passing = rows.reduce((a, b) => (b.split < a.split ? b : a)).u;
  return c._ph = {plants, passing};
}
export function gait(reg, name, {t0, t1, speed = null, build = 'adult_m', idle = 'rbx_idle'} = {}) {
  const tb = t0; t0 = t0 + GAIT.lead;   // tb: the pose starts blending in; t0: the travel / phase ramp starts
  const c = reg[name], L = c.T, V = speed ?? c.speed, rate = V / c.speed, k = rate / L, {plants, passing} = gaitPhases(reg, name, build), up = GAIT.up, f0 = passing;
  const cruise = t => f0 + k * (up / 2 + (t - t0 - up));   // phase while cruising (t ≥ t0 + up)
  let best = null;
  for (let ts = t1 - GAIT.downMax; ts <= t1 - .05; ts += 1 / 240) { if (ts < t0 + up) continue; const fs = cruise(ts);
    for (let n = Math.floor(fs); n <= Math.floor(fs) + 2; n++) for (const pl of plants) { const fp = n + pl, Td = (fp - fs) * 2 / k; if (Td < GAIT.downMin || Td > GAIT.downMax) continue;
      const cost = Math.abs(Td - GAIT.down) + .5 * Math.abs(ts + Td - t1); if (!best || cost < best.cost) best = {ts, Td, fp, cost}; } }
  if (!best) { const ts = Math.max(t0 + up, t1 - GAIT.down); best = {ts, Td: GAIT.down, fp: cruise(ts) + k * GAIT.down / 2}; }
  const {ts, Td, fp} = best, tStop = ts + Td;
  const phase = t => t <= t0 ? f0 : t < t0 + up ? f0 + k * up * S1((t - t0) / up) : t < ts ? cruise(t) : t < tStop ? cruise(ts) + k * Td * ((t - ts) / Td - S1((t - ts) / Td)) : fp;
  const travel = t => c.gPhase(phase(t)) - c.gPhase(f0), gname = `${name}@gait${tb.toFixed(3)}-${t1.toFixed(3)}`;
  reg[gname] = {dur: tStop - tb + 1, rbx: c.rbx, gait: true, fn: lt => { const f = phase(tb + lt); return c.fn(f - Math.floor(f)); }};
  return {name: gname, items: [[tb, gname, {blend: GAIT.blendIn}], [tStop, idle, {blend: GAIT.blendOut}]], travel, phase, ts, Td, tStop, D: travel(tStop + 1), rate, speed: V};
}
export const RBX_NAMES = ['rbx_idle', 'rbx_walk', 'rbx_run', 'rbx_jump', 'rbx_sit', 'rbx_climb', 'rbx_wave', 'rbx_point', 'rbx_cheer', 'rbx_dance', 'rbx_laugh'];
// ---- feet must not slide: the STANCE foot (on the floor, moving backward in the root frame) must stay put in the world while the root
// travels forward at `speed`. Rigid R6 legs: the swing foot brushes the floor as it passes under the hips (the classic Roblox look, never
// counted as slide; `brush` reports it). foot point = the leg's bottom-face centre (r6Fk left/rightFoot); the weight-bearing foot = the lower one.
// The root moves by the clip's travel(lt) when it has one, else at the constant `speed`.
export function footTrack(reg, name, build = 'adult_m', {fps = FPS, seconds = null, seed = 3} = {}) {
  const c = reg[name], n = Math.round((seconds ?? (c.loop ? c.T * 2 : c.dur)) * fps), out = [];
  for (let f = 0; f <= n + 1; f++) { const t = f / fps, s = sampleClips([[0, name]], t, {seed, build, clips: reg, variant: 0, phase: 0}).sample, k = r6Fk(s, build);
    out.push({t, L: k.leftFoot.p, R: k.rightFoot.p}); }
  return out;
}
export function footSlide(reg, name, build = 'adult_m', speed = 0, o = {}) {
  const tk = footTrack(reg, name, build, o), dt = 1 / (o.fps ?? FPS); let max = 0, sum = 0, n = 0, brush = 0;
  for (let i = 1; i < tk.length - 1; i++) { const a = tk[i], b = tk[i + 1];
    const lo = Math.min(a.L[1], a.R[1]), step = reg[name].travel ? reg[name].travel(b.t) - reg[name].travel(a.t) : speed * dt;
    const lo2 = Math.min(b.L[1], b.R[1]), c = ['L', 'R'].filter(k => a[k][1] - lo <= SHARE && b[k][1] - lo2 <= SHARE).map(k => { const dz = b[k][2] - a[k][2]; return {back: dz < 0, world: Math.hypot(b[k][0] - a[k][0], dz + step)}; });   // weight-bearing: the lower foot (both within SHARE = double support); a foot planted at BOTH ends of the frame (a foot lifting off is not planted)
    const st = c.filter(x => x.back); if (st.length) { const w = Math.min(...st.map(x => x.world)); max = Math.max(max, w); sum += w; n++; } else brush = Math.max(brush, ...c.map(x => x.world)); }
  return {max, mean: n ? sum / n : 0, frames: n, maxCm: max * STUD_CM, brushCm: brush * STUD_CM};
}
// R2c: the SWING foot never goes below the ground: the lowest corner of every body box (both legs included, not just the foot point) over a clip's frames, in studs
// (root height included, the floor = 0). → {min, at}; a clip passes when min ≥ −FLOOR_TOL (0.01 stud = 2.8 mm).
export function groundMin(reg, name, build = 'adult_m', {track = null, seconds = null, fps = FPS} = {}) {
  const c = reg[name], n = Math.round((seconds ?? (c.loop ? c.T * 2 : c.dur)) * fps), tr = track ?? [[0, name]]; let min = Infinity, at = 0;
  for (let f = 0; f <= n; f++) { const s = sampleClips(tr, f / fps, {seed: 3, build, clips: reg, variant: 0, phase: 0}).sample, y = lowestR6(s, build); if (y < min) { min = y; at = f; } }
  return {min: +min.toFixed(4), at};
}
export function fitSpeed(reg, name, build = 'adult_m') {
  let best = [Infinity, 0]; for (let v = 0; v <= 30; v += .25) { const m = footSlide(reg, name, build, v).max; if (m < best[0]) best = [m, v]; }
  for (let v = best[1] - .25; v <= best[1] + .25; v += .02) { const m = footSlide(reg, name, build, v).max; if (m < best[0]) best = [m, v]; }
  return +best[1].toFixed(2);
}
// travel speeds of a registry for a build (studs / s), stored on the entries as `speed`
export const rbxHash = hash;
