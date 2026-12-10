// scripts/v2/giant-pose-lib.js — PURE pose kit for the Sunset Giant (no three import: node tests + the page). Builds on giant-sdf.js
// (unchanged) with one new thing: a whole-head rotation `headRot` {pitch, roll} (deg; pitch + = the head tips DOWN toward camera C,
// roll + = the top tilts toward screen right) that turns the face blobs, the eyes, the marks and the horns together about head.c.
// The face file's own `pitch` is replaced by headRot.pitch (P1 level = 0).
import {expandFace, faceMarks, invRot} from './giant-sdf.js';
import {hornCurve} from './giant-horn.js';

const D = Math.PI / 180;
const mul = (A, B) => A.map((r, i) => B[0].map((_, j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const tr = A => A[0].map((_, j) => A.map(r => r[j]));
const app = (M, p) => M.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
// head rotation matrix: Rz(roll) * Rx(pitch), with Rx as giant-sdf's pitchPt (forward tips down for + pitch)
// POLISH (opt-in hr.yaw, deg, + = the face turns toward screen RIGHT): Rz(roll) * Ry(yaw) * Rx(pitch); yaw 0 = the old matrix exactly
export function headMatrix(hr = {}) {
  const p = (hr.pitch ?? 0) * D, r = -(hr.roll ?? 0) * D, cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r);
  const Rx = [[1, 0, 0], [0, cp, -sp], [0, sp, cp]], Rz = [[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]];
  if (!hr.yaw) return mul(Rz, Rx);
  const y = hr.yaw * D, cy = Math.cos(y), sy = Math.sin(y), Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
  return mul(Rz, mul(Ry, Rx));
}
const xf = (M, hc) => p => app(M, p).map((v, k) => v + hc[k]);

// the whole sculpt for a pose: body parts + cranium + face (head-rotated). Same blob schema as giant-sdf buildForm (with _inv set).
export function buildPoseForm(v, face, expr = 'neutral') {
  const h = v.head, M = headMatrix(v.headRot), X = xf(M, h.c);
  const blobs = v.parts.map(p => ({n: p.n, op: 'u', t: 'e', c: p.c, r: p.r, rot: p.rot, k: v.kBody ?? .06, mass: !!p.mass, _inv: invRot(p.rot)}));
  const craniumR = h.rot ? tr(invRot(h.rot) ?? I3) : I3;
  blobs.push({n: 'cranium', op: 'u', t: 'e', c: h.c, r: [h.w / 2, h.h / 2, h.d / 2], k: face.kHead ?? .05, _inv: tr(mul(M, craniumR))});
  // POLISH: a face blob with exprOnly exists only in those expressions (new controls never touch the locked neutral form)
  for (const b of expandFace({...face, blobs: face.blobs.filter(x => !x.exprOnly || x.exprOnly.includes(expr)), pitch: 0}, expr, [0, 0, 0])) {
    if (b.t === 'c') blobs.push({...b, a: X(b.a), b: X(b.b)});
    else { const R = b.rot ? tr(invRot(b.rot) ?? I3) : I3; blobs.push({...b, c: X(b.c), _inv: tr(mul(M, R))}); }
  }
  return blobs;
}
export const poseEyes = (v, face) => { const X = xf(headMatrix(v.headRot), v.head.c), e = v.eyesAt ?? face.eyes.c; return [1, -1].map(sx => X([sx * e[0], e[1], e[2]])); };
// opt-in (B3 FROST LETTERS): the mouth slot (local, S ratios): the face's mouth blob centre pushed to its front surface (+ z by the blob's
// z radius + `fwd`), head-rotated like the eyes; face.mouthAt overrides
export const poseMouth = (v, face, fwd = .02) => { const b = face.blobs.find(x => x.n === 'mouth'), X = xf(headMatrix(v.headRot), v.head.c);
  const p = face.mouthAt ?? (b ? [b.c[0], b.c[1], b.c[2] + (b.r?.[2] ?? 0) + fwd] : [0, -.13, .24]); return X(p); };
export function poseMarks(v, face, expr = 'neutral') {
  const X = xf(headMatrix(v.headRot), v.head.c), m = faceMarks({...face, pitch: 0}, expr, [0, 0, 0]), out = {};
  for (const [k, pts] of Object.entries(m)) out[k] = pts.map(X); return out;
}
// both horns in body-local coords: [{pts: [{p, r, u}]}] (screen right first), or [] without horns
export function poseHorns(v) {
  if (!v.horns) return [];
  const X = xf(headMatrix(v.headRot), v.head.c), c = hornCurve(v.horns);
  return [1, -1].map(sx => ({side: sx > 0 ? 'R' : 'L', pts: c.pts.map(q => ({p: X([sx * q.p[0], q.p[1], q.p[2]]), r: q.r, u: q.u}))}));
}

// ---- pose guards (pure, from the data). Torso pitch: hip centre (mean of the hips) → neck base (the `traps` part centre), in the y-z
// plane, + = the top leans BACK (away from camera C). Shoulder line = the top of the shoulder mass (parts with mass: true).
export function poseGuards(v, partTop, want = {}) {
  const neck = v.parts.find(p => p.n === 'traps').c, hip = [0, 1, 2].map(k => v.legs.reduce((s, l) => s + l.hip[k], 0) / v.legs.length);
  const back = Math.atan2(hip[2] - neck[2], neck[1] - hip[1]) / D;
  const massTop = Math.max(...v.parts.filter(p => p.mass).map(partTop)), skullTop = v.head.c[1] + v.head.h / 2 * Math.cos((v.headRot?.pitch ?? 0) * D);
  const sunk = massTop - skullTop, pitch = v.headRot?.pitch ?? 0, g = {};
  if (want.upright) {
    g.torsoBack = [+back.toFixed(1), back >= 0 && back <= 10, 'torso 0–10° back from vertical'];
    g.headSunk = [+sunk.toFixed(3), sunk >= 0 && sunk <= .05, 'head top 0–0.05 S below the shoulder line'];
    g.chestForward = [+((v.parts.find(p => p.n === 'chest').c[2] + v.parts.find(p => p.n === 'chest').r[2]) - (neck[2] + v.parts.find(p => p.n === 'traps').r[2])).toFixed(3),
      v.parts.find(p => p.n === 'chest').c[2] + v.parts.find(p => p.n === 'chest').r[2] > neck[2] + v.parts.find(p => p.n === 'traps').r[2], 'chest front ahead of the shoulder mass'];
  }
  if (want.pitch) g.headPitch = [pitch, pitch >= want.pitch[0] && pitch <= want.pitch[1], `head pitch ${want.pitch[0]}–${want.pitch[1]}° (+ = down)`];
  return {torsoBack: +back.toFixed(1), headSunk: +sunk.toFixed(3), massTop: +massTop.toFixed(3), guards: g, pass: Object.values(g).every(x => x[1])};
}

// ---- POLISH: named-pose kit (pure). bendUpper: the upper body (every part centred above the pivot height, the head, the shoulders) pitched
// forward by deg (+ = the top tips TOWARD camera C, i.e. down and forward) about the hip pivot [y, z]; the head's own headRot.pitch gets
// the same deg (the face goes with the body). Legs and arm targets are untouched (targets are data in the bent frame).
export function bendUpper(v, deg, pivot = [.46, -.1]) {
  if (!deg) return v;
  const a = deg * D, c = Math.cos(a), s = Math.sin(a), rp = ([x, y, z]) => { const dy = y - pivot[0], dz = z - pivot[1]; return [x, pivot[0] + dy * c - dz * s, pivot[1] + dy * s + dz * c]; };
  const o = JSON.parse(JSON.stringify(v));
  o.parts = o.parts.map(p => p.c[1] > pivot[0] ? {...p, c: rp(p.c), rot: [(p.rot?.[0] ?? 0) + deg, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0]} : p);
  o.head = {...o.head, c: rp(o.head.c)}; o.headRot = {...(o.headRot ?? {}), pitch: (o.headRot?.pitch ?? 0) + deg};
  o.arms = o.arms.map(m => ({...m, shoulder: rp(m.shoulder)}));
  return o;
}
// hold: idle sway on every hold, a pure function of t (s). v.hold = {sway: deg, swayT: s, nod: deg, nodT: s}: the upper body rocks about
// the hips (bendUpper) and the head nods (headRot.pitch) on two incommensurate sines; t = 0 is the authored pose exactly.
export function holdAt(v, t = 0) {
  const h = v.hold; if (!h || !t) return v;
  const b = (h.sway ?? .6) * Math.sin(2 * Math.PI * t / (h.swayT ?? 7.3)), n = (h.nod ?? .8) * Math.sin(2 * Math.PI * t / (h.nodT ?? 5.1));
  const o = bendUpper(v, b, h.pivot); o.headRot = {...o.headRot, pitch: (o.headRot?.pitch ?? 0) + n}; return o;
}
// limb guard helpers (pure): distance between segments p0-p1 and q0-q1
export function segDist(p0, p1, q0, q1) {
  const d1 = p1.map((x, i) => x - p0[i]), d2 = q1.map((x, i) => x - q0[i]), r = p0.map((x, i) => x - q0[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), cc = dot(d1, r), bb = dot(d1, d2), den = a * e - bb * bb;
  let s = den > 1e-12 ? Math.min(1, Math.max(0, (bb * f - cc * e) / den)) : 0, t = (bb * s + f) / e;
  if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -cc / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (bb - cc) / a)); }
  const P = p0.map((x, i) => x + d1[i] * s), Q = q0.map((x, i) => x + d2[i] * t); return Math.hypot(P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]);
}
