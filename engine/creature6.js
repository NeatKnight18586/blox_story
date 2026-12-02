// engine/creature6.js — CREATURE6: a creature on the R6 joint rig, driven by cast DATA (owner E2-A1 engine exception, opt-in only:
// a cast/*.json with `bodyKind: "creature6"`). Pure (no three, no DOM). Nothing here touches the R6 / R15 paths.
//   Body: per-limb lengths / thicknesses from data (torso boxes, neck, upper / lower arm, upper / lower leg, hands). The joints keep the R6
//   names (head, left/rightShoulder, left/rightHip) so every engine/r6clips.js clip plays on it unchanged; creature-only joints ride on top
//   (left/rightElbow, left/rightKnee: hinges below the R6 joints; antlers: a lag joint on the head). Every part ROTATES about its joint.
//   Clips: cast/clips/*.json key poses → engine/r6clips.js `keyed` (the existing keyframe helper) via `jsonClips`; sampled with r6clips
//   sampleClips({clips, solve}) so blends, idle sway, stress bounce and faces behave exactly like the R6 movement library.
//   Gate (scripts/v2/joints.js): gap = each limb's attachment point vs its socket on the parent part (≤ 0.02), pen = the deepest limb
//   surface point inside a torso box outside the joint's hinge slab (≤ 0.10); `jointizeC` rotates a cutting limb out (never slides).
//   Eyes: `eyeState(eyes, t)` → colour + glow (red ↔ gold, timed transitions). Carry: `carrySolve` seats an R6 actor on a creature joint.
import {keyed, sampleClips, toChannels} from './r6clips.js';
import {r6Boxes, penetration, JOINT_GAP, JOINT_PEN} from './r6.js';
export {JOINT_GAP, JOINT_PEN};

const D = Math.PI / 180;
const Rx = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], Ry = a => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], Rz = a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const mm = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), mv = (A, v) => A.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const tr = A => [0, 1, 2].map(i => [A[0][i], A[1][i], A[2][i]]), add = (a, b) => a.map((x, i) => x + b[i]), sub = (a, b) => a.map((x, i) => x - b[i]), len = a => Math.hypot(...a);
export const EXYZ = ([x, y, z]) => mm(mm(Rx(x), Ry(y)), Rz(z));   // three.js Euler 'XYZ' (pivots)
export const RYXZ = ({yaw = 0, lean = 0, roll = 0}) => mm(mm(Ry(yaw), Rx(lean)), Rz(roll));   // Euler 'YXZ' (root)
export const SIDES = ['left', 'right'];
// E2-A1b: + `neck` (the head rides on a long forward neck) and the DIGITIGRADE `left/rightHock` (thigh → shin → hock → cannon + hoof)
export const CJOINTS = ['neck', 'head', 'leftShoulder', 'rightShoulder', 'leftHip', 'rightHip', 'leftElbow', 'rightElbow', 'leftKnee', 'rightKnee', 'leftHock', 'rightHock', 'antlers'];
const PARENT = {head: 'neck', leftElbow: 'leftShoulder', rightElbow: 'rightShoulder', leftKnee: 'leftHip', rightKnee: 'rightHip', leftHock: 'leftKnee', rightHock: 'rightKnee', antlers: 'head'};

// ---- layout from cast data (unscaled studs; root = the ground point under the pelvis) ----------------------------------------
export function creatureLayout(data) {
  const b = data.body, arm = b.arm, leg = b.leg, hip = leg.hipY ?? leg.upper + leg.lower + (leg.cannon ?? 0);
  const J = {neck: b.neck.at, head: [0, b.neck.len, 0], antlers: b.antlers?.at ?? [0, 1.6, 0]};
  for (const side of SIDES) { const sx = side === 'left' ? -1 : 1;
    J[side + 'Shoulder'] = [sx * b.shoulder.x, b.shoulder.y, b.shoulder.z ?? 0]; J[side + 'Hip'] = [sx * leg.x, hip, leg.z ?? 0];
    J[side + 'Elbow'] = [0, -arm.upper, 0]; J[side + 'Knee'] = [0, -leg.upper, 0]; J[side + 'Hock'] = [0, -leg.lower, 0]; }
  const torso = b.torso.map(k => ({name: k.name, c: k.c, R: EXYZ((k.rot ?? [0, 0, 0]).map(v => v * D)), h: k.size.map(v => v / 2)}));
  const rest = Object.fromEntries(Object.entries(b.rest ?? {}).map(([j, v]) => [j, v.map(x => x * D)]));   // data rest pose (deg) under every clip: the digitigrade bend, the forward neck
  return {name: data.name, J, arm, leg, hip, torso, head: b.head, neck: b.neck, rest, hinge: b.hinge ?? .45, height: data.height ?? null};
}
// ---- forward kinematics: world frames of every joint (origin frame, before the cast mark's yaw) ------------------------------
export function creatureFk(s, L) {
  const r = s.root, c = Math.cos(r.yaw), sn = Math.sin(r.yaw), p0 = [r.dx * c + r.dz * sn, r.dy, -r.dx * sn + r.dz * c], R0 = RYXZ(r), P = s.pivots, out = {root: {p: p0, R: R0}};
  const frame = (name, par) => { const g = par ?? out.root, rot = P[name] ?? [0, 0, 0]; out[name] = {p: add(g.p, mv(g.R, L.J[name])), R: mm(g.R, EXYZ(rot))}; return out[name]; };
  frame('neck'); frame('head', out.neck); frame('antlers', out.head);
  for (const side of SIDES) { frame(side + 'Shoulder'); frame(side + 'Hip'); frame(side + 'Elbow', out[side + 'Shoulder']); frame(side + 'Knee', out[side + 'Hip']); frame(side + 'Hock', out[side + 'Knee']);
    const e = out[side + 'Elbow'], k = out[side + 'Hock']; out[side + 'Hand'] = {p: add(e.p, mv(e.R, [0, -(L.arm.lower + L.arm.hand), 0])), R: e.R}; out[side + 'Foot'] = {p: add(k.p, mv(k.R, [0, -(L.leg.cannon + (L.leg.hoof ?? 0)), 0])), R: k.R}; }
  return out;
}
// oriented boxes {c, R, h} of the parts (torso pieces + limbs + head), origin frame
export function creatureBoxes(s, L) {
  const f = creatureFk(s, L), at = (g, o) => add(g.p, mv(g.R, o)), B = {};
  for (const t of L.torso) B['torso:' + t.name] = {c: at(f.root, t.c), R: mm(f.root.R, t.R), h: t.h};
  B.head = {c: at(f.head, L.head.c), R: f.head.R, h: L.head.size.map(v => v / 2)};
  B.neck = {c: at(f.neck, [0, L.neck.len / 2, 0]), R: f.neck.R, h: [L.neck.t / 2, L.neck.len / 2, L.neck.t / 2]};
  const A = L.arm, G = L.leg;
  for (const side of SIDES) {
    B[side + 'UpperArm'] = {c: at(f[side + 'Shoulder'], [0, -A.upper / 2, 0]), R: f[side + 'Shoulder'].R, h: [A.t / 2, A.upper / 2, A.t / 2]};
    B[side + 'LowerArm'] = {c: at(f[side + 'Elbow'], [0, -(A.lower + A.hand) / 2, 0]), R: f[side + 'Elbow'].R, h: [A.tl / 2, (A.lower + A.hand) / 2, A.tl / 2]};
    B[side + 'UpperLeg'] = {c: at(f[side + 'Hip'], [0, -G.upper / 2, 0]), R: f[side + 'Hip'].R, h: [G.t / 2, G.upper / 2, G.t / 2]};
    B[side + 'LowerLeg'] = {c: at(f[side + 'Knee'], [0, -G.lower / 2, 0]), R: f[side + 'Knee'].R, h: [G.tl / 2, G.lower / 2, G.tl / 2]};
    const cl = G.cannon + (G.hoof ?? 0); B[side + 'Cannon'] = {c: at(f[side + 'Hock'], [0, -cl / 2, 0]), R: f[side + 'Hock'].R, h: [G.tc / 2, cl / 2, G.tc / 2]}; }
  return B;
}
const corners = b => [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => add(b.c, mv(b.R, [x * b.h[0], y * b.h[1], z * b.h[2]])))));
export const lowestC = (s, L) => Math.min(...Object.values(creatureBoxes(s, L)).flatMap(b => corners(b).map(p => p[1])));
// ---- gate numbers -----------------------------------------------------------------------------------------------------------
// gap: the child part's attachment point (its frame + the joint offset expressed in the parent) vs the socket on the parent part
export function creatureGaps(s, L) {
  const f = creatureFk(s, L), out = {};
  for (const j of CJOINTS) { const par = PARENT[j] ? f[PARENT[j]] : f.root, socket = add(par.p, mv(par.R, L.J[j])), onChild = f[j].p; out[j] = len(sub(onChild, socket)); }
  return out;
}
const inside = (b, p) => { const q = mv(tr(b.R), sub(p, b.c)); return Math.min(...q.map((v, i) => b.h[i] - Math.abs(v))); };
// limb → torso penetration: the deepest limb surface point (7³ lattice shell) inside any torso box, outside the hinge slab of the joint
// that limb hangs from (shoulder / hip / neck: the rounded cap overlaps the torso by design). Lower limbs have no torso hinge.
const LIMB_JOINT = s => ({[s + 'UpperArm']: s + 'Shoulder', [s + 'UpperLeg']: s + 'Hip', [s + 'LowerArm']: null, [s + 'LowerLeg']: null, [s + 'Cannon']: null});
export function creaturePenetration(s, L, only = null) {
  const B = creatureBoxes(s, L), torso = Object.keys(B).filter(k => k.startsWith('torso:')).map(k => B[k]), parts = {}; let max = 0, at = '';
  const limbs = {head: null, neck: 'neck', ...LIMB_JOINT('left'), ...LIMB_JOINT('right')};
  for (const [part, joint] of Object.entries(limbs)) { if (only && part !== only) continue; const b = B[part]; let d = 0;
    const jy = joint === 'neck' ? -b.h[1] : joint ? b.h[1] : null;   // the joint sits at the top of an upper limb (+h) / the base of the neck (−h)
    for (let i = 0; i <= 6; i++) for (let k = 0; k <= 6; k++) for (let m = 0; m <= 6; m++) { if (![i, k, m].some(v => v === 0 || v === 6)) continue;
      const y = (k / 3 - 1) * b.h[1]; if (joint && Math.abs(y - jy) <= (joint === 'neck' ? L.hinge * 2.4 : L.hinge)) continue;
      const p = add(b.c, mv(b.R, [(i / 3 - 1) * b.h[0], y, (m / 3 - 1) * b.h[2]])); for (const t of torso) { const dep = inside(t, p); if (dep > d) d = dep; } }
    parts[part] = d; if (d > max) { max = d; at = part; } }
  return {max, at, parts};
}
// a cutting limb ROTATES out about its own joint (2° steps over the six axis directions), never slides
const JOINT_OF = {head: 'head', neck: 'neck', leftUpperArm: 'leftShoulder', rightUpperArm: 'rightShoulder', leftLowerArm: 'leftElbow', rightLowerArm: 'rightElbow', leftUpperLeg: 'leftHip', rightUpperLeg: 'rightHip', leftLowerLeg: 'leftKnee', rightLowerLeg: 'rightKnee', leftCannon: 'leftHock', rightCannon: 'rightHock'};
export function jointizeC(s, L) {
  let pen = creaturePenetration(s, L);
  for (let it = 0; it < 160 && pen.max > JOINT_PEN * .8; it++) { const nm = JOINT_OF[pen.at], p0 = s.pivots[nm] ?? [0, 0, 0]; let best = null;
    for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { s.pivots[nm] = p0.map((v, i) => i === ax ? v + sg * 2 * D : v);
      const d = creaturePenetration(s, L, pen.at).parts[pen.at]; if (!best || d < best.d) best = {d, piv: s.pivots[nm]}; }
    s.pivots[nm] = best.piv; pen = creaturePenetration(s, L); }
  return s;
}
// ---- channels → creature sample (r6clips channels, degrees; creature-only joints from the extra channels) ---------------------
export function creatureFromChannels(ch, L, {plant = true} = {}) {
  const piv = j => ['x', 'y', 'z'].map(a => (ch[`${j}.${a}`] ?? 0) * D);
  const s = {pivots: Object.fromEntries(CJOINTS.map(j => [j, piv(j).map((v, i) => v + (L.rest[j]?.[i] ?? 0))])), root: {dx: 0, dy: 0, dz: 0, lean: (ch['root.lean'] ?? 0) * D, roll: (ch['root.roll'] ?? 0) * D, yaw: (ch['root.yaw'] ?? 0) * D}};
  jointizeC(s, L); if (plant) s.root.dy = Math.max(0, ch['root.dy'] ?? 0) - lowestC(s, L);
  return s;
}
// ---- JSON clips (cast/clips/*.json) → r6clips registry entries through the existing keyframe helper ------------------------------
// file: {rig: 'creature6' | 'r6', clips: {name: {loop, T | dur, held, keys: [[t, pose], …]}}}; a pose lists only what moves (P() fills 0s).
const POSE0 = () => ({lS: [0, 0, 0], rS: [0, 0, 0], lH: [0, 0, 0], rH: [0, 0, 0], head: [0, 0, 0], lean: 0, roll: 0, yaw: 0, dy: 0});
export const XLIMBS = ['lE', 'rE', 'lK', 'rK', 'lHk', 'rHk', 'neck', 'antl'];
export function jsonClips(file, {creature = file.rig === 'creature6'} = {}) {
  const out = {};
  for (const [name, c] of Object.entries(file.clips ?? {})) {
    const keys = c.keys.map(([t, p]) => [t, {...POSE0(), ...(creature ? Object.fromEntries(XLIMBS.map(k => [k, [0, 0, 0]])) : {}), ...p}]);
    out[name] = c.loop ? {loop: true, T: c.T, json: true, fn: u => keyed(keys, u * c.T)} : {dur: c.dur, held: !!c.held, json: true, fn: t => keyed(keys, t)};
  }
  return out;
}
// the creature's clip registry: its JSON clips + the r6clips library clips its anatomy can play (data `r6Clips`, default all)
export const creatureRegistry = (data, lib, json = {}) => ({...(data.r6Clips ? Object.fromEntries(data.r6Clips.filter(k => lib[k]).map(k => [k, lib[k]])) : lib), ...json});
// the creature's sample at t from a clip track (r6clips sampleClips with the creature's registry + solver)
export function sampleCreature(track, t, L, registry, {seed = 1, variant = 0, phase = null, stress = []} = {}) {
  return sampleClips(track, t, {seed, variant, phase, stress, clips: registry, solve: ch => creatureFromChannels(ch, L)});
}
// antler lag (secondary motion): the antlers trail the head's motion by `lag` s (pure: the head is sampled twice), capped at ±max°
export function antlerLag(track, t, L, registry, opts = {}, {lag = .16, k = .8, max = 9} = {}) {
  const now = sampleCreature(track, t, L, registry, opts).sample, was = sampleCreature(track, Math.max(0, t - lag), L, registry, opts).sample;
  const dl = (now.root.lean - was.root.lean), cl = x => Math.max(-max * D, Math.min(max * D, x));
  return [0, 1, 2].map(i => cl(-k * ((now.pivots.head[i] - was.pivots.head[i]) + (i === 0 ? dl : 0))));
}
// ---- eyes: timed states, transitions over `dur` (spec / cast `eyes: [[t, 'red' | 'gold', {dur}]]`) ------------------------------
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export function eyeState(eyes, t, track = [[0, 'red']]) {
  const S = eyes.states, items = (track ?? [[0, 'red']]).map(x => ({t: x[0], s: x[1], dur: x[2]?.dur ?? eyes.transition ?? 2.0})).sort((a, b) => a.t - b.t);
  let i = 0; for (let k = 0; k < items.length; k++) if (items[k].t <= t) i = k;
  const to = hex(S[items[i].s].color), from = i > 0 ? hex(S[items[i - 1].s].color) : to, u = i > 0 ? smooth((t - items[i].t) / items[i].dur) : 1;
  const g0 = i > 0 ? S[items[i - 1].s].hdr : S[items[i].s].hdr, g1 = S[items[i].s].hdr;
  const k0 = i > 0 ? S[items[i - 1].s].scale ?? 1 : S[items[i].s].scale ?? 1, k1 = S[items[i].s].scale ?? 1;
  return {color: from.map((v, c) => v + (to[c] - v) * u), hdr: g0 + (g1 - g0) * u, scale: k0 + (k1 - k0) * u, state: u >= 1 ? items[i].s : `${items[i - 1]?.s}>${items[i].s}`, u};
}
// ---- carry: an R6 actor seated on a creature joint ---------------------------------------------------------------------------
// spec {joint, offset [x, y, z] (joint frame, creature studs), yaw° (kid facing in the joint frame), lean°}: the kid's root frame =
// joint ∘ offset ∘ yaw; then the kid DROPS along the joint's up axis until its R6 boxes rest on the creature (pen ≤ 0.03), so it never
// floats and never cuts in. Returns {p, R} in the creature's origin frame (creature units) + the measured contact.
const B6 = ['torso', 'head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'];
export function kidBoxes(kid, build, M, k) {   // kid R6 boxes (unscaled) → creature frame through M {p, R} and the scale ratio k
  const bx = r6Boxes(kid, build);
  return B6.map(n => ({n, c: add(M.p, mv(M.R, bx[n].c.map(v => v * k))), R: mm(M.R, bx[n].R), h: bx[n].h.map(v => v * k)}));
}
export function carryContact(cs, L, kid, build, M, k) {
  const C = creatureBoxes(cs, L), kb = kidBoxes(kid, build, M, k); let pen = 0, at = '';
  for (const a of kb) for (const [n, b] of Object.entries(C)) { const d = penetration(a, b).depth; if (d > pen) { pen = d; at = `${a.n}×${n}`; } }
  return {pen, at};
}
export function carrySolve(cs, L, kid, build, spec, k = 1) {
  const f = creatureFk(cs, L), J = f[spec.joint === 'torso' ? 'root' : spec.joint], Rk = RYXZ({yaw: (spec.yaw ?? 0) * D, lean: (spec.lean ?? 0) * D, roll: (spec.roll ?? 0) * D});
  // the seat FOLLOWS the joint (position); orientation 'root' (default, limp-safe: the kid stays upright with the creature's body) or 'joint'
  const kidRoot = {...kid, root: {...kid.root, dx: 0, dy: 0, dz: 0, yaw: 0}}, Ro = spec.orient === 'joint' ? J.R : f.root.R, up = mv(f.root.R, [0, 1, 0]);
  const at = h => ({p: add(add(add(J.p, mv(J.R, spec.offset ?? [0, 0, 0])), mv(f.root.R, spec.nudge ?? [0, 0, 0])), up.map(v => v * h)), R: mm(Ro, Rk)});   // nudge: creature-root frame
  const pen = h => carryContact(cs, L, kidRoot, build, at(h), k).pen;
  // scan up from below for the FIRST free height (the seat resting on the joint's part), then refine between it and the last contact
  let lo = null, hi = null; for (let h = -1.5; h <= 2.5 + 1e-9; h += .05) { if (pen(h) > .03) lo = h; else if (lo !== null) { hi = h; break; } }
  if (hi === null) { const h0 = lo ?? -1.5; return {...at(h0), h: h0, contact: {pen: pen(h0), at: carryContact(cs, L, kidRoot, build, at(h0), k).at, touches: false, ok: false}}; }
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; pen(m) > .03 ? lo = m : hi = m; }
  const h = hi, M = at(h), c = carryContact(cs, L, kidRoot, build, M, k), below = pen(h - .05);
  return {...M, h, contact: {pen: c.pen, at: c.at, touches: below > 0, ok: c.pen <= JOINT_PEN && below > 0}};
}
export {toChannels};
