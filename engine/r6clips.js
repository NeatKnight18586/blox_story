// engine/r6clips.js — L3 ROBLOX MOVEMENT LIBRARY (owner 2026-12-02, PRODUCTION §B2–B4). Pure data clips on the JOINT-FIXED R6 rig
// (engine/r6.js r6FromChannelsJ: every limb rotates only about its real shoulder / hip / neck joint), sampled at any t (60 fps).
// Real Roblox R6 feel: rigid limbs swung from the joints, no bends, no foot IK. Clips are in place (travel = the cast mark path).
// Conventions (degrees, as engine/r6keys.js): shoulder / hip x < 0 = forward / up; left z < 0 / right z > 0 = outward; head x > 0 = nod
// down, y = turn; lean > 0 = forward; dy = root height above the planted floor (jump / bounce only).
//   sampleClips(track, t, {seed, build, variant, phase, stress}) → {sample, ch, clip, face}; track = [[t0, clip, {face, blend}?], …]
//   - idle sway seeded per actor (period, phase, variant) so crowds never sync; held poses breathe with the same sway at half size
//   - clips cross-blend over 0.15–0.25 s (default 0.2, smoothstep); the shock SNAP reaches its held reaction in 0.10 s (the only pop)
//   - a STRESSED word (opts.stress = [t, …]) = a 0.3-stud root bounce, back-ease, 0.2 s
//   - faces land on the item's start frame (the frame the pose change starts): clipFaces(track)
//   - crowd rule: crowdSlots(n) → distinct {variant, phase} per actor; crowdDistinct() measures it
import {r6FromChannelsJ} from './r6.js';

const TAU = 2 * Math.PI, smoother = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (6 * x - 15) + 10); }, smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, frac = x => x - Math.floor(x);
const P = (o = {}) => ({lS: [0, 0, 0], rS: [0, 0, 0], lH: [0, 0, 0], rH: [0, 0, 0], head: [0, 0, 0], lean: 0, roll: 0, yaw: 0, dy: 0, ...o});
const LIMBS = ['lS', 'rS', 'lH', 'rH', 'head'], SCAL = ['lean', 'roll', 'yaw', 'dy'], OPT = ['soft'];   // OPT (opt-in R2b2): scalars mixed only when a pose carries them
// XLIMBS (opt-in, creature6 JSON clips only: elbows / knees / antlers): mixed only when a pose carries them, so R6 poses are untouched
const XLIMBS = ['lE', 'rE', 'lK', 'rK', 'lHk', 'rHk', 'neck', 'antl'], Z3 = [0, 0, 0];
const mix = (a, b, w) => { const o = {}; for (const k of LIMBS) o[k] = a[k].map((v, i) => v + (b[k][i] - v) * w); for (const k of SCAL) o[k] = a[k] + (b[k] - a[k]) * w;
  for (const k of XLIMBS) if (a[k] || b[k]) o[k] = (a[k] ?? Z3).map((v, i) => v + ((b[k] ?? Z3)[i] - v) * w); for (const k of OPT) if (a[k] != null || b[k] != null) o[k] = (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * w; return o; };
const addP = (a, d) => { const o = {...a}; for (const k of LIMBS) if (d[k]) o[k] = a[k].map((v, i) => v + d[k][i]); for (const k of SCAL) if (d[k]) o[k] = a[k] + d[k]; return o; };
// keyframed (non-loop) clips: [[t, pose], …] eased (smoothstep) between keys, held after the last key
export const keyed = (keys, t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [t0, a] = keys[i - 1], [t1, b] = keys[i]; return mix(a, b, smooth((t - t0) / (t1 - t0))); } return keys.at(-1)[1]; };
export const hash = (n, k = 0) => { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(k + 1, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; return (x >>> 0) / 4294967296; };

// ---- idle pose variants (crowd rule: no two actors in one frame share a pose) -------------------------------------------------
export const IDLE_VARIANTS = [
  P({lS: [2, 0, -4], rS: [1, 0, 4]}),                                                                  // relaxed, arms hanging
  P({lS: [-6, 0, -3], rS: [5, 0, 6], lH: [-5, 0, -2], rH: [3, 0, 3], roll: -1.5, head: [0, 10, 0]}),      // weight on one leg, looks left
  P({lS: [3, 0, -11], rS: [3, 0, 11], head: [5, -8, 2], lean: 2}),                                      // arms a little out, looks down-right
  P({lS: [-14, 0, -2], rS: [-12, 0, 2], lH: [0, 0, -5], rH: [0, 0, 5], head: [-4, 0, 0], lean: -1}),      // hands in front, wide stance
  P({lS: [8, 0, -5], rS: [-10, 0, 3], lH: [4, 0, -2], rH: [-6, 0, 2], head: [2, -14, -3], roll: 1.5}),     // one foot forward, looks right
  P({lS: [4, 0, -16], rS: [-4, 0, 7], head: [-6, 5, 4], lean: -2, roll: -1}),                           // elbow-out lean back, chin up
];
// ---- the clips: loop (period T) or keyed (duration dur); `held` = a reaction / gesture held after its keys ----------------------
const sw = (u, a) => a * Math.sin(TAU * u);
export const CLIPS = {
  idle: {loop: true, T: 3.8, fn: (u, v) => IDLE_VARIANTS[v % IDLE_VARIANTS.length]},
  walk: {loop: true, T: .8, fn: u => { const s = Math.sin(TAU * u), A = 40; return P({lS: [A * s, 0, -3], rS: [-A * s, 0, 3], lH: [-A * s, 0, 0], rH: [A * s, 0, 0], lean: 3, dy: .06 * (1 - Math.cos(2 * TAU * u)) / 2}); }},
  run: {loop: true, T: .5, fn: u => { const s = Math.sin(TAU * u), A = 70; return P({lS: [A * s, 0, -6], rS: [-A * s, 0, 6], lH: [-A * s * .9, 0, 0], rH: [A * s * .9, 0, 0], lean: 9, head: [-6, 0, 0], dy: .12 * (1 - Math.cos(2 * TAU * u)) / 2}); }},
  jump: {dur: 1.0, fn: t => { const up = P({lS: [-172, 0, -8], rS: [-172, 0, 8], lH: [-6, 0, -6], rH: [4, 0, 6], head: [-8, 0, 0]});
    const p = keyed([[0, P()], [.12, P({lS: [22, 0, -6], rS: [22, 0, 6], lH: [-14, 0, 0], rH: [-14, 0, 0], lean: 10})], [.22, up], [.86, up], [1, P({lS: [-20, 0, -10], rS: [-20, 0, 10], lean: 4})]], t);
    const a = Math.min(1, Math.max(0, (t - .16) / .72)); return {...p, dy: 2.2 * 4 * a * (1 - a)}; }},
  fall: {loop: true, T: .45, fn: u => P({lS: [-158 + sw(u, 8), 0, -26], rS: [-158 - sw(u, 8), 0, 26], lH: [-10 + sw(u, 10), 0, -9], rH: [-10 - sw(u, 10), 0, 9], lean: -6, head: [-10, 0, 0], dy: 0})},
  climb: {loop: true, T: .7, fn: u => { const s = Math.sin(TAU * u); return P({lS: [-150 + 34 * s, 0, -4], rS: [-150 - 34 * s, 0, 4], lH: [-32 - 30 * s, 0, -3], rH: [-32 + 30 * s, 0, 3], head: [-12, 0, 0], dy: .35 + .12 * s}); }},
  sit: {loop: true, T: 4.2, fn: (u, v) => { const k = v % 6, A = [[-24, -20], [-40, -8], [-8, -34], [-30, -30], [4, -46], [-52, -18]][k], H = [[0, 0], [0, 12], [6, -14], [-6, 6], [4, 20], [8, -6]][k];
    return P({lS: [A[0], 0, -4 - k], rS: [A[1], 0, 5 + k], lH: [-90 + 3 * (k % 3), 0, -5 - k], rH: [-86 - 2 * (k % 2), 0, 4 + k], lean: -4 + k % 3 * 3, head: [H[0], H[1], 0]}); }},
  sleep: {loop: true, T: 4.6, fn: (u, v) => P({lS: [0, 0, -8 - sw(u, 1)], rS: [0, 0, 8 + sw(u, 1)], lH: [0, 0, -3], rH: [0, 0, 3], lean: -90, head: [0, v % 2 ? 22 : -22, 0]})},
  crouchTendFire: {loop: true, T: 1.6, fn: u => P({lS: [-58 + sw(u + .3, 4), 0, -6], rS: [-72 + sw(u, 14), 0, 4], lH: [-74, 0, -22], rH: [-70, 0, 22], lean: 24, head: [18, 0, 0]})},
  carryLog: {loop: true, T: 3.8, fn: (u, v) => P({lS: [-88, 0, 6], rS: [-88, 0, -6], lH: [-4, 0, -4], rH: [2, 0, 4], lean: -6, head: [8, 0, 0]})},   // a log held in both arms (standing)
  carryLogWalk: {loop: true, T: .9, fn: u => { const s = Math.sin(TAU * u), A = 22; return P({lS: [-88, 0, 6], rS: [-88, 0, -6], lH: [-A * s, 0, 0], rH: [A * s, 0, 0], lean: -5, head: [6, 0, 0], dy: .04 * (1 - Math.cos(2 * TAU * u)) / 2}); }},
  throw: {dur: 1.1, fn: t => keyed([[0, P()], [.3, P({rS: [58, 0, 8], lS: [-42, 0, -6], lH: [-14, 0, 0], rH: [10, 0, 0], lean: -6, yaw: -14, head: [-4, 10, 0]})],
    [.44, P({rS: [-150, 0, 6], lS: [16, 0, -8], lH: [8, 0, 0], rH: [-16, 0, 0], lean: 10, yaw: 12, head: [-6, -6, 0]})], [.7, P({rS: [-70, 0, 6], lS: [6, 0, -6], lean: 6, yaw: 6})], [1.1, P({rS: [-6, 0, 4], lS: [2, 0, -4]})]], t)},
  wave: {loop: true, T: .55, fn: u => P({rS: [-8, 0, 146 + sw(u, 20)], lS: [2, 0, -4], head: [-2, -6, 6]})},
  point: {dur: .4, held: true, fn: t => P({rS: [-92, 0, 8], lS: [4, 0, -6], head: [-4, 10, 0], yaw: 8, lean: 3})},
  cheer: {loop: true, T: .5, fn: u => P({lS: [-166 + sw(u, 10), 0, -12], rS: [-166 + sw(u, 10), 0, 12], head: [-14, 0, 0], lean: -4, dy: .12 * Math.abs(Math.sin(Math.PI * u * 2))})},
  cower: {loop: true, T: .12, fn: u => P({lS: [-138 + sw(u, 1.5), 0, 24], rS: [-138 - sw(u, 1.5), 0, -24], lH: [-50, 0, -18], rH: [-46, 0, 18], lean: 18, head: [26, 0, 0], roll: sw(u, 1.2)})},
  shrug: {dur: .3, held: true, fn: t => P({lS: [-28, 0, -50], rS: [-28, 0, 50], head: [0, 0, 12], roll: -2})},
  lookAround: {loop: true, T: 3.4, fn: (u, v) => P({...IDLE_VARIANTS[v % IDLE_VARIANTS.length], head: [-4, 42 * Math.sin(TAU * u), 0], yaw: 10 * Math.sin(TAU * u - .6)})},
  hug: {dur: .3, held: true, fn: t => P({lS: [-88, 0, 24], rS: [-88, 0, -24], lean: 6, head: [6, 0, 0]})},
  shock: {dur: .1, held: true, snap: true, fn: t => P({lS: [-40, 0, -62], rS: [-40, 0, 62], lH: [-10, 0, -4], rH: [10, 0, 4], lean: -10, head: [-12, 0, 0]})},
};
export const CLIP_NAMES = Object.keys(CLIPS);
export const HEAD_V = [3, -7, 11, -15, 19, -5];   // per-variant head turn (degrees) layered on every non-idle clip; mirrored slots flip it
export const BLEND = [.15, .25], SNAP = .10, STRESS = {h: .3, dur: .2};
// period / variant / phase of an actor (seeded: crowds never sync)
export const slotOf = (seed, {variant = null, phase = null, mirror = false} = {}) => ({variant: variant ?? Math.floor(hash(seed, 1) * IDLE_VARIANTS.length), phase: phase ?? hash(seed, 2), mirror, tk: .88 + .24 * hash(seed, 3)});
// left ↔ right mirror of a pose (z / y / roll / yaw flip sign)
const mirrorP = p => { const m = v => [v[0], -v[1], -v[2]], o = {...p, lS: m(p.rS), rS: m(p.lS), lH: m(p.rH), rH: m(p.lH), head: m(p.head), roll: -p.roll, yaw: -p.yaw};
  if (p.lE || p.rE) { o.lE = m(p.rE ?? Z3); o.rE = m(p.lE ?? Z3); } if (p.lK || p.rK) { o.lK = m(p.rK ?? Z3); o.rK = m(p.lK ?? Z3); } if (p.lHk || p.rHk) { o.lHk = m(p.rHk ?? Z3); o.rHk = m(p.lHk ?? Z3); } if (p.neck) o.neck = m(p.neck); if (p.antl) o.antl = m(p.antl); return o; };
// the bare clip pose at local time lt (seconds since the clip started), with the idle sway layered on
export function clipPose(name, lt, slot, reg = CLIPS) {   // reg (opt-in): a clip registry (creature6: CLIPS + JSON clips)
  const c = reg[name] ?? reg.idle ?? CLIPS.idle, v = slot.variant;
  let p;
  if (c.loop) { const T = c.T * (['idle', 'lookAround', 'sit', 'sleep', 'carryLog'].includes(name) ? slot.tk : 1); p = c.fn(frac(lt / T + slot.phase), v); }
  else p = c.fn(Math.min(lt, c.dur + .5), v);
  if (!['idle', 'sit', 'lookAround'].includes(name)) p = {...p, head: [p.head[0], p.head[1] + HEAD_V[v % HEAD_V.length], p.head[2]]};   // crowd rule: each variant looks its own way
  const k = name === 'idle' ? 1 : c.held || (!c.loop && lt > c.dur) || ['sit', 'lookAround', 'carryLog', 'crouchTendFire'].includes(name) ? .5 : 0;   // natural held poses breathe
  const kk = reg._r2b2 && !c.held && !c.loop && k === .5 && !['sit', 'lookAround', 'carryLog', 'crouchTendFire'].includes(name) ? .5 * smooth((lt - c.dur) / .4) : k;   // R2b2 (opt-in registry): the breathing after a clip's end fades in (R2b: popped in on one frame)
  if (kk) { const T = 3.8 * slot.tk, u = lt / T + slot.phase; p = addP(p, {roll: kk * 1.1 * Math.sin(TAU * u), lS: [kk * 2.2 * Math.sin(TAU * (u * 1.3 + .2)), 0, -kk * 1.2 * Math.sin(TAU * u * 1.3)],
    rS: [kk * 2 * Math.sin(TAU * (u * 1.3 + .55)), 0, kk * 1.2 * Math.sin(TAU * (u * 1.3 + .4))], head: [kk * 1.5 * Math.sin(TAU * (u * .7 + .1)), kk * 3.5 * Math.sin(TAU * (u * .45 + .3)), 0]}); }
  return slot.mirror ? mirrorP(p) : p;
}
const norm = track => track.map(x => Array.isArray(x) ? {t: x[0], clip: x[1], ...(x[2] ?? {})} : x).sort((a, b) => a.t - b.t);
const blendOf = it => it.clip === 'shock' ? SNAP : Math.min(BLEND[1], Math.max(BLEND[0], it.blend ?? .2));
// the blended pose of item i at time t (a previous item still blending in is sampled recursively)
function poseAt(items, i, t, slot, reg = CLIPS) {
  const it = items[i], p = clipPose(it.clip, t - it.t, slot, reg); if (i === 0) return p;
  const B = blendOf(it), u = (t - it.t) / B; if (u >= 1) return p;
  const w = it.clip === 'shock' ? 1 - (1 - Math.min(1, u)) ** 3 : reg._r2b2 ? smoother(u) : smooth(u);   // R2b2 (opt-in registry): C2 smootherstep (no acceleration step at the blend ends)   // the shock SNAP: ease-out cubic in 0.10 s
  return mix(poseAt(items, i - 1, t, slot, reg), p, w);
}
// stressed-word bounce: back-ease up (overshoot), ease down; peak = STRESS.h
const backOut = x => { const c = 1.70158; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; }, BACK_PEAK = 1.0998;
export function stressBounce(t, stress = []) {
  let h = 0; for (const s of stress) { const u = (t - s) / STRESS.dur; if (u < 0 || u >= 1) continue;
    h = Math.max(h, STRESS.h / BACK_PEAK * (u < .45 ? backOut(u / .45) : 1 - smooth((u - .45) / .55))); }
  return h;
}
export function toChannels(p) {
  const ch = {'root.lean': p.lean, 'root.roll': p.roll, 'root.yaw': p.yaw, 'root.dx': 0, 'root.dy': p.dy, 'root.dz': 0, 'root.cy': 2, 'root.cz': 0, 'torso.sq': 0};
  if (p.soft != null) ch['root.soft'] = p.soft;   // R2b2 opt-in: C1 plant weight (engine/r6.js lowestSoftR6)
  for (const [k, j] of [['lS', 'leftShoulder'], ['rS', 'rightShoulder'], ['lH', 'leftHip'], ['rH', 'rightHip'], ['head', 'head']]) ['x', 'y', 'z'].forEach((a, i) => { ch[`${j}.${a}`] = p[k][i]; });
  for (const [k, j] of [['lE', 'leftElbow'], ['rE', 'rightElbow'], ['lK', 'leftKnee'], ['rK', 'rightKnee'], ['lHk', 'leftHock'], ['rHk', 'rightHock'], ['neck', 'neck'], ['antl', 'antlers']]) if (p[k]) ['x', 'y', 'z'].forEach((a, i) => { ch[`${j}.${a}`] = p[k][i]; });   // creature6 only
  return ch;
}
// the track's sample at t: blended clip pose → joint-fixed R6 sample (planted; jump / climb / bounce ride on dy)
// opt-in (creature6): `clips` = a registry instead of CLIPS, `solve(ch)` = the body solver instead of the R6 joint rig
// R2b2 (opt-in registry, reg._r2b2): near a clip BLEND the mixed pose can sweep a limb through the torso, where the R6 joint solver
// rotates it out in 2° steps and pops. There the rotate-out correction is taken over the neighbouring frames (60 Hz), dilated ±dil and
// blurred (σ frames) — the same treatment engine/rbxclips.js bakes into each clip — and added to the channels before the solve.
export const BLENDFIX = {dil: 4, sig: 3, over: 1.2, pad: 2, fps: 60};
const JN = ['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip', 'head'];
function blendFix(items, t, chAt, build) {
  const B = BLENDFIX, W = Math.ceil(3 * B.sig), M = (W + B.dil + 1) / B.fps;
  if (!items.some((it, k) => k > 0 && t >= it.t - M && t <= it.t + blendOf(it) + M)) return null;
  const raw = []; for (let k = -(W + B.dil); k <= W + B.dil; k++) { const ch = chAt(t + k / B.fps), s = r6FromChannelsJ(ch, build, {plant: false});
    raw.push(JN.map(j => ['x', 'y', 'z'].map((a, i) => { const d = s.pivots[j][i] * 180 / Math.PI - ch[`${j}.${a}`]; return Math.abs(d) > .5 ? d * B.over + Math.sign(d) * B.pad : d; }))); }
  if (!raw.some(r => r.some(v => v.some(x => x)))) return null;
  const out = JN.map(() => [0, 0, 0]); let gs = 0;
  for (let k = -W; k <= W; k++) { const g = Math.exp(-(k * k) / (2 * B.sig * B.sig)); gs += g;
    JN.forEach((_, ji) => [0, 1, 2].forEach(a => { let m = 0; for (let d = -B.dil; d <= B.dil; d++) { const v = raw[k + d + W + B.dil][ji][a]; if (Math.abs(v) > Math.abs(m)) m = v; } out[ji][a] += g * m; })); }
  return out.map(v => v.map(x => x / gs));
}
export function sampleClips(track, t, {seed = 1, build = 'adult_m', variant = null, phase = null, mirror = false, stress = [], clips = null, solve = null} = {}) {
  const items = norm(track?.length ? track : [[0, 'idle']]), slot = slotOf(seed, {variant, phase, mirror}), reg = clips ?? CLIPS, idx = tt => { let i = 0; for (let k = 0; k < items.length; k++) if (items[k].t <= tt) i = k; return i; }, i = idx(t);
  const chAt = tt => { const p = poseAt(items, idx(tt), Math.max(tt, items[0].t), slot, reg); p.dy = Math.max(0, p.dy) + stressBounce(tt, stress); return toChannels(p); };
  const ch = chAt(t); let f = null; for (const it of items) if (it.face && it.t <= t) f = it.face;
  if (reg._r2b2 && !solve) { const fx = blendFix(items, t, chAt, build); if (fx) JN.forEach((j, ji) => ['x', 'y', 'z'].forEach((a, k) => { ch[`${j}.${a}`] += fx[ji][k]; })); }
  return {sample: solve ? solve(ch) : r6FromChannelsJ(ch, build), ch, clip: items[i].clip, face: f};
}
// face swaps of a track: on the item's start frame (= the frame its pose change starts)
export const clipFaces = track => norm(track ?? []).filter(x => x.face).map(x => [x.t, x.face]);
// crowd rule: n actors → distinct idle variants first, then golden-ratio phases (never the same pose or phase in one frame)
export const crowdSlots = n => Array.from({length: n}, (_, k) => ({variant: k % IDLE_VARIANTS.length, phase: frac(.137 + k * .6180339887), mirror: Math.floor(k / IDLE_VARIANTS.length) % 2 === 1}));   // past 6 actors: the variant mirrored
// the smallest pose difference (degrees, max over channels) between any two of the given channel sets
export function crowdDistinct(chs) {
  let min = Infinity; const keys = Object.keys(chs[0] ?? {}).filter(k => !k.endsWith('.cy') && !k.endsWith('.cz'));
  for (let a = 0; a < chs.length; a++) for (let b = a + 1; b < chs.length; b++) min = Math.min(min, Math.max(...keys.map(k => Math.abs(chs[a][k] - chs[b][k]))));
  return min;
}
