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
import {CLIPS, sampleClips, hash} from './r6clips.js';
import {r6Fk} from './r6.js';

export const STUD_CM = 28, SLIDE_MAX_CM = 2, FPS = 60, TRAVEL = ['rbx_walk', 'rbx_run'];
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
// ---- the registry: our names → r6clips entries ------------------------------------------------------------------------
// src = {tse: r6.json object, byId: {id: digested clip}}; play = data/roblox.json animations.play
const addP = (p, d) => { const o = {...p}; for (const k of ['lS', 'rS', 'lH', 'rH', 'head']) if (d[k]) o[k] = p[k].map((v, i) => v + d[k][i]); for (const k of ['lean', 'roll', 'yaw', 'dy']) if (d[k]) o[k] = p[k] + d[k]; return o; };
export const SWAY = {T: 3.8, roll: 1.1, head: 1.6};   // the slight idle sway layered on rbx_idle (period seconds, degrees)
export const JUMP = {h: 2.2, t0: .08, t1: .82, dur: .95};
export function rbxRegistry(src, play) {
  const reg = {...CLIPS}, got = {};
  for (const [name, e] of Object.entries(play ?? {})) { if (name.startsWith('_')) continue;
    const c = (e.tse && src.tse?.[e.tse]) || (e.id && src.byId?.[e.id]); if (!c?.times?.length) continue;
    const L = c.length || c.times.at(-1), source = src.tse?.[e.tse] === c ? 'tse ' + e.tse : 'id ' + e.id; got[name] = source;
    if (name === 'rbx_idle') reg[name] = {loop: true, T: SWAY.T, rbx: source, fn: u => addP(rbxPose(c, u * SWAY.T), {roll: SWAY.roll * Math.sin(TAU * u), head: [0, SWAY.head * Math.sin(TAU * (u + .25)), 0]})};
    else if (name === 'rbx_jump') reg[name] = {dur: JUMP.dur, rbx: source, fn: t => { const a = Math.min(1, Math.max(0, (t - JUMP.t0) / (JUMP.t1 - JUMP.t0))); return {...rbxPose(c, Math.min(t, L)), dy: JUMP.h * 4 * a * (1 - a)}; }};
    else if (TRAVEL.includes(name) && c.loop) { reg[name] = {loop: true, T: L, rbx: source, fn: u => rbxPose(c, u * L)}; const w = strideTravel(reg, name, L); Object.assign(reg[name], {speed: w.speed, travel: w.travel}); }
    else if (c.loop) reg[name] = {loop: true, T: L, rbx: source, fn: u => rbxPose(c, u * L)};
    else reg[name] = {dur: L, rbx: source, fn: t => rbxPose(c, t)}; }
  reg._sources = got; return reg;
}
// STRIDE TRAVEL (travel clips): the clip keeps its Roblox timing; the ROOT travels exactly as far as the weight-bearing (lowest) foot
// moves backward in the root frame, so that foot stays put on the floor. While the lowest foot swings forward (rigid R6 legs: the swing
// foot brushes the floor as it passes under the hips) the root keeps a floor speed (TRAVEL_FLOOR × the stride mean).
// → {speed (mean studs / s), travel(lt) → studs travelled since the clip started}. The scene moves the actor along its path by travel(lt).
export const TRAVEL_FLOOR = .5, SHARE = .07;   // SHARE: both feet within .07 studs (2 cm) of the floor point = double support (the planted one is the one that stays)
function strideTravel(reg, name, L, N = 600) {
  const z = [], dt = L / N;
  for (let i = 0; i <= N; i++) { const s = sampleClips([[0, name]], i * dt, {seed: 3, clips: reg, variant: 0, phase: 0}).sample, k = r6Fk(s); z.push({L: k.leftFoot.p, R: k.rightFoot.p}); }
  const v = []; for (let i = 0; i < N; i++) { const a = z[i], b = z[i + 1], lo = Math.min(a.L[1], a.R[1]); v.push(Math.max(0, ...['L', 'R'].filter(k => a[k][1] - lo <= SHARE && b[k][1] - Math.min(b.L[1], b.R[1]) <= SHARE).map(k => -(b[k][2] - a[k][2]) / dt))); }
  const mean = v.reduce((x, y) => x + y, 0) / N, g = [0]; for (let i = 0; i < N; i++) g.push(g[i] + Math.max(v[i], TRAVEL_FLOOR * mean) * dt);
  const G = g[N], travel = lt => { const n = Math.floor(lt / L), u = (lt - n * L) / dt, i = Math.min(N - 1, Math.floor(u)); return n * G + g[i] + (g[i + 1] - g[i]) * (u - i); };
  return {speed: G / L, travel};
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
export function fitSpeed(reg, name, build = 'adult_m') {
  let best = [Infinity, 0]; for (let v = 0; v <= 30; v += .25) { const m = footSlide(reg, name, build, v).max; if (m < best[0]) best = [m, v]; }
  for (let v = best[1] - .25; v <= best[1] + .25; v += .02) { const m = footSlide(reg, name, build, v).max; if (m < best[0]) best = [m, v]; }
  return +best[1].toFixed(2);
}
// travel speeds of a registry for a build (studs / s), stored on the entries as `speed`
export const rbxHash = hash;
