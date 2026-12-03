// engine/spring6.js — R2b STORY POSES: our own spring pose-to-pose system (the Town Story Engine IDEA of pose-to-pose story acting; no code
// copied). Pure. A story pose SNAPS: the joints reach the new pose in 2–3 frames, overshoot ~10 %, settle in 6–8 frames (60 fps), then
// HOLD with idle breathing. Volze restraint: holds most of the time, one action per narration line, motion only when the narration calls for it.
//   springStep(f) → the step response at f frames (0 → 1, peak ≈ 1.10 at ~3.5 frames, inside ±2 % by ~6.5 frames, exactly 1 from frame 9)
//   samplePoses(track, t, base) → the pose-offset sum at t (superposed steps: continuous position AND velocity through chained keys)
//   samplePerformance({clips, poses, stress}, t, o) → engine/r6clips sampleClips with the spring offsets + breathing on top (joint-fixed R6)
//   restraint(track, cues) → {perLine, maxPerLine, movingFrac, pass}: ≤ 1 pose per narration line, the body moving ≤ 25 % of the time
// Track: [[t | {word, nth, line}, poseName | null, {face}?], …]; null = release (back to the clip underneath). Poses are OFFSETS (degrees)
// added to the clip pose (idle / sit / …), so a pose composes with whatever the body is doing.
import {sampleClips, toChannels, CLIPS} from './r6clips.js';
import {r6FromChannelsJ} from './r6.js';
import {wordTime} from './acting6.js';

export const SPRING = {fps: 60, zeta: .591, omega: 1.093};   // ζ for a 10 % overshoot; ω (rad / frame) for the first reach at 2.5 frames
const wd = SPRING.omega * Math.sqrt(1 - SPRING.zeta ** 2), SETTLE_F = 9;
export function springStep(f) {
  if (f <= 0) return 0; if (f >= SETTLE_F) return 1;
  const {zeta: z, omega: w} = SPRING, e = Math.exp(-z * w * f), s = 1 - e * (Math.cos(wd * f) + z / Math.sqrt(1 - z * z) * Math.sin(wd * f));
  return f > SETTLE_F - 2 ? s + (1 - s) * (f - (SETTLE_F - 2)) / 2 : s;   // the last 2 frames ease the 0.6 % remainder away: exactly 1 from frame 9
}
// the measured shape (tests + the report): first frame ≥ 1, peak value / frame, last frame outside ±2 %
export function springShape() { let reach = null, peak = 0, pf = 0, out = 0; for (let f = 0; f <= 20; f += .05) { const s = springStep(f); if (reach === null && s >= 1) reach = f; if (s > peak) { peak = s; pf = f; } if (Math.abs(s - 1) > .02) out = f; } return {reach, peak, peakFrame: pf, settle: out}; }

// ---- the pose library (degrees, offsets from rest; r6clips conventions: shoulder / hip x < 0 = forward, left z < 0 / right z > 0 =
// outward, head x > 0 = nod down, y = turn, lean > 0 = forward). Rigid R6: arms and head carry the acting, legs stay planted.
export const POSES6 = {
  point:     {rS: [-92, 0, 8], head: [-4, 10, 0], yaw: 8, lean: 3},                 // the arm straight at the thing
  shrug:     {lS: [-26, 0, -48], rS: [-26, 0, 48], head: [0, 0, 12], roll: -2},     // palms out, head tilted
  handsUp:   {lS: [-150, 0, -24], rS: [-150, 0, 24], head: [-10, 0, 0], lean: -6},   // shock: both arms up
  fistPump:  {rS: [-160, 0, 10], lS: [6, 0, -6], head: [-8, 0, 0], lean: -3},       // yes!
  present:   {lS: [-58, 0, -34], rS: [-58, 0, 34], head: [-4, 0, 0], lean: 2},     // arms open toward the camera ("look at this")
  lookBack:  {head: [-2, 62, 0], yaw: 18, lS: [4, 0, -4], rS: [-6, 0, 6]},           // over the shoulder
  headDown:  {head: [26, 0, 0], lS: [4, 0, -2], rS: [4, 0, 2], lean: 4},             // sad / ashamed
  leanIn:    {lean: 12, head: [-8, 0, 0], lS: [-18, 0, -6], rS: [-18, 0, 6]},       // curious, leaning toward
  armsWide:  {lS: [-6, 0, -84], rS: [-6, 0, 84], head: [-6, 0, 0]},                  // "this big" / whoa
  recoil:    {lean: -12, lS: [-40, 0, -30], rS: [-40, 0, 30], head: [-12, 0, 0], lH: [-6, 0, 0]},   // flinch back
};
export const POSE_NAMES = Object.keys(POSES6);
const KEYS = ['lS', 'rS', 'lH', 'rH', 'head'], SC = ['lean', 'roll', 'yaw', 'dy'];
const zero = () => ({lS: [0, 0, 0], rS: [0, 0, 0], lH: [0, 0, 0], rH: [0, 0, 0], head: [0, 0, 0], lean: 0, roll: 0, yaw: 0, dy: 0});
const full = p => { const o = zero(); for (const k of KEYS) if (p?.[k]) o[k] = [...p[k]]; for (const k of SC) if (p?.[k]) o[k] = p[k]; return o; };
const addS = (a, b, w) => { const o = {...a}; for (const k of KEYS) o[k] = a[k].map((v, i) => v + b[k][i] * w); for (const k of SC) o[k] = a[k] + b[k] * w; return o; };
const diff = (a, b) => addS(b, a, -1);   // b − a

const norm = (track, cues) => (track ?? []).map(x => Array.isArray(x) ? {at: x[0], pose: x[1], ...(x[2] ?? {})} : x)
  .map(x => ({...x, t: typeof x.at === 'number' ? x.at : x.t ?? wordTime(cues, x.at)})).sort((a, b) => a.t - b.t);
// the spring offsets at t: Σ_k (P_k − P_{k−1}) · springStep((t − t_k) · fps). poses = POSES6 or a custom table.
export function samplePoses(track, t, {cues = null, poses = POSES6, fps = SPRING.fps} = {}) {
  let out = zero(), prev = zero(); const items = norm(track, cues);
  for (const it of items) { const P = it.pose ? full(poses[it.pose] ?? (typeof it.pose === 'object' ? it.pose : null)) : zero(), d = diff(prev, P); prev = P;
    const s = springStep((t - it.t) * fps); if (s) out = addS(out, d, s); }
  return out;
}
// breathing on held poses: tiny shoulder / head / roll motion (degrees), seeded phase; weight 1 while a pose is held
export const BREATH6 = {T: 3.6, roll: .6, sh: 1.4, head: 1.1};
export function breathing(t, seed = 1, w = 1) { const u = t / BREATH6.T + (seed * .37 % 1), s = Math.sin(2 * Math.PI * u), c = Math.sin(2 * Math.PI * (u * 1.3 + .2));
  return {lS: [w * BREATH6.sh * c, 0, -w * .5 * s], rS: [w * BREATH6.sh * c, 0, w * .5 * s], lH: [0, 0, 0], rH: [0, 0, 0], head: [w * BREATH6.head * s, 0, 0], lean: 0, roll: w * BREATH6.roll * s, yaw: 0, dy: 0}; }
const heldAt = (items, t) => { let p = null; for (const it of items) if (it.t <= t) p = it.pose; return !!p; };
// clips (r6clips track) + story poses + stressed-word bounce → the joint-fixed R6 sample. o: {seed, build, clips (registry), cues}
export function samplePerformance({clips: track = [[0, 'idle']], poses = [], stress = []}, t, {seed = 1, build = 'adult_m', clips = null, cues = null, poseTable = POSES6, variant = null, phase = null} = {}) {
  const base = sampleClips(track, t, {seed, build, stress, clips: clips ?? CLIPS, variant, phase}), items = norm(poses, cues);
  if (!items.length) return {...base, posing: false};
  const off = samplePoses(items, t, {poses: poseTable}), held = heldAt(items, t), br = breathing(t, seed, held ? 1 : 0);
  const ch = {...base.ch}, add = (k, j) => ['x', 'y', 'z'].forEach((a, i) => { ch[`${j}.${a}`] += off[k][i] + br[k][i]; });
  add('lS', 'leftShoulder'); add('rS', 'rightShoulder'); add('lH', 'leftHip'); add('rH', 'rightHip'); add('head', 'head');
  ch['root.lean'] += off.lean; ch['root.roll'] += off.roll + br.roll; ch['root.yaw'] += off.yaw;
  const face = items.filter(x => x.face && x.t <= t).at(-1)?.face ?? base.face;
  return {sample: r6FromChannelsJ(ch, build), ch, clip: base.clip, face, posing: held};
}
// ---- Volze restraint -------------------------------------------------------------------------------------------------------------
// moving = a spring still travelling (the 9-frame snap after a key); the clips track's non-idle items count as motion while they play
export const RESTRAINT = {perLine: 1, movingFrac: .25};
export function restraint(track, cues, {clips = [], duration = null, fps = SPRING.fps, still = ['idle', 'rbx_idle', 'sit', 'rbx_sit']} = {}) {
  const items = norm(track, cues), lines = cues?.lines ?? [], perLine = lines.map(l => items.filter(x => x.t >= l.start && x.t < l.end).length);
  const T = duration ?? (lines.at(-1)?.end ?? (items.at(-1)?.t ?? 0) + 1), ck = (clips ?? []).map(x => Array.isArray(x) ? {t: x[0], clip: x[1]} : x).sort((a, b) => a.t - b.t);
  let moving = 0, n = 0;
  for (let f = 0; f < T * fps; f++) { const t = f / fps; n++;
    const snap = items.some(x => t >= x.t && t < x.t + SETTLE_F / fps), c = ck.filter(x => x.t <= t).at(-1); if (snap || (c && !still.includes(c.clip))) moving++; }
  const maxPerLine = Math.max(0, ...perLine), movingFrac = n ? moving / n : 0;
  return {perLine, maxPerLine, movingFrac: +movingFrac.toFixed(3), pass: maxPerLine <= RESTRAINT.perLine && movingFrac <= RESTRAINT.movingFrac};
}

// ---- crowd: idle variety, offset phases, at most 10 % of the crowd moving at once ------------------------------------------------
// Time is cut into SLOT-second windows; in each window ≤ floor(maxFrac · n) members (seeded pick, never the same member twice in a row)
// play one short gesture that starts and ENDS (blend included) inside the window, so the moving count never passes the cap.
export const CROWD6 = {slot: 3.0, maxFrac: .10, gestures: [['lookAround', 2.2], ['rbx_wave', 1.6], ['shrug', 1.4], ['rbx_point', 1.4], ['rbx_laugh', 1.3]]};
const h = (a, b) => { let x = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; return (x >>> 0) / 4294967296; };
export function crowdTracks(n, duration, {seed = 5, slot = CROWD6.slot, maxFrac = CROWD6.maxFrac, gestures = CROWD6.gestures, idle = 'idle', blend = .25} = {}) {
  const tracks = Array.from({length: n}, () => [[0, idle]]), cap = Math.floor(maxFrac * n); let last = new Set();
  for (let k = 0; k * slot < duration; k++) { const t0 = k * slot, order = Array.from({length: n}, (_, i) => i).filter(i => !last.has(i)).sort((a, b) => h(seed * 977 + k, a) - h(seed * 977 + k, b));
    const pick = order.slice(0, cap); last = new Set(pick);
    for (const i of pick) { const [g, dur] = gestures[Math.floor(h(seed + i, k) * gestures.length)], room = slot - dur - 2 * blend; if (room < 0) continue;
      const s = t0 + blend + h(seed * 3 + i, k + 7) * room; tracks[i].push([+s.toFixed(3), g], [+(s + dur).toFixed(3), idle]); } }
  return tracks;
}
// the members moving at t (a non-idle clip, or blending in / out of one)
export function movingAt(tracks, t, {idle = 'idle', blend = .25} = {}) {
  let n = 0; for (const tr of tracks) { const cur = tr.filter(x => x[0] <= t).at(-1), prev = tr.filter(x => x[0] <= t).at(-2);
    if ((cur && cur[1] !== idle) || (cur && prev && prev[1] !== idle && t - cur[0] < blend)) n++; }
  return n;
}
