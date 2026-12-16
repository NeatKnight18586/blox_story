// engine/animlib.js — ROBLOX ANIMATION LIBRARY + PLAYER (R6 "genuine" rig; pure: no three, no DOM, no Roblox file in git, D6).
// Library = DATA: the Roblox default R6 clips (Animate script + emotes; KeyframeSequences digested into the farm cache by scripts/v2/anim-fetch.js, played by
// engine/rbxclips.js: rotations about the real shoulder / hip / neck joints only) + the acting poses Roblox does not publish (data/animlib.json `authored`,
// keyframed in the same pose format, converted here). Player = engine/r6clips.js sampleClips: clips cross-fade 0.2 s (smoothstep / smootherstep), idle loops
// and breathes, and every sample is a pure function of t (shard-safe). Joint names on the r6genuine rig (engine/store6.js): leftShoulder / rightShoulder /
// leftHip / rightHip / head pivots; Roblox part → pivot map = rbxclips PART_TO (Right Arm → lS, Left Arm → rS, Right Leg → lH, Left Leg → rH, Head → head).
//   buildLibrary({tse, byId}, play, data, o) → registry (rbxRegistry + authored clips; names = NAMES)
//   libraryReport(reg, data) → {have, missing}: a Roblox clip with no source is MISSING (named by id upstream), never a stand-in
//   playSample(reg, track, t, {seed, build}) → {sample, ch, clip}; walkIn(reg, {t0, t1, speed}) → {items, travel, tStop}
//   gapReport(reg, builds, fps) → max joint gap over every clip frame (studs; must be 0)
import {keyed, sampleClips} from './r6clips.js';
import {rbxRegistry, gait} from './rbxclips.js';
import {jointGaps} from './r6.js';

export const P = (o = {}) => ({lS: [0, 0, 0], rS: [0, 0, 0], lH: [0, 0, 0], rH: [0, 0, 0], head: [0, 0, 0], lean: 0, roll: 0, yaw: 0, dy: 0, ...o});
export function authoredClip(c) {
  const keys = c.keys.map(([t, p]) => [t, P(p)]);
  if (c.loop) return {loop: true, T: c.T, authored: true, fn: u => keyed(keys, u * c.T)};
  return {dur: c.dur, held: true, authored: true, fn: t => keyed(keys, t)};
}
export function buildLibrary(src, play, data, o = {r2c: true}) {
  const reg = rbxRegistry(src, play, o);
  for (const [n, c] of Object.entries(data.authored)) reg[n] = authoredClip(c);
  return reg;
}
export const namesOf = data => [...Object.values(data.roblox), ...Object.keys(data.authored)];
export function libraryReport(reg, data) {
  const have = [], missing = [];
  for (const n of namesOf(data)) (reg[n] && (reg[n].authored || reg._sources?.[n]) ? have : missing).push(n);
  return {have, missing, sources: reg._sources ?? {}};
}
export const playSample = (reg, track, t, {seed = 1, build = 'adult_m'} = {}) => sampleClips(track, t, {seed, build, clips: reg, variant: 0, phase: 0});
export const walkIn = (reg, o) => gait(reg, 'rbx_walk', o);
// joint gap gate: every clip sampled at 60 fps (loops over 2 periods), every build, the largest limb-vs-socket distance of the 5 joints
export function gapReport(reg, builds = ['adult_m', 'youth', 'adult_f'], fps = 60, names = null) {
  const out = {}; let max = 0;
  for (const n of names ?? Object.keys(reg).filter(k => !k.startsWith('_') && reg[k]?.fn)) {
    const c = reg[n], secs = c.loop ? 2 * c.T : (c.dur ?? 1) + .6; let m = 0;
    for (const b of builds) for (let i = 0; i <= secs * fps; i += 1) { const s = playSample(reg, [[0, 'idle'], [.2, n]], .2 + i / fps, {build: b}).sample; for (const v of Object.values(jointGaps(s, b))) m = Math.max(m, v); }
    out[n] = +m.toFixed(6); max = Math.max(max, m); }
  return {max, clips: out};
}
