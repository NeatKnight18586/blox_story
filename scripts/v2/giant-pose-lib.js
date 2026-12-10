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
export function headMatrix(hr = {}) {
  const p = (hr.pitch ?? 0) * D, r = -(hr.roll ?? 0) * D, cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r);
  const Rx = [[1, 0, 0], [0, cp, -sp], [0, sp, cp]], Rz = [[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]];
  return mul(Rz, Rx);
}
const xf = (M, hc) => p => app(M, p).map((v, k) => v + hc[k]);

// the whole sculpt for a pose: body parts + cranium + face (head-rotated). Same blob schema as giant-sdf buildForm (with _inv set).
export function buildPoseForm(v, face, expr = 'neutral') {
  const h = v.head, M = headMatrix(v.headRot), X = xf(M, h.c);
  const blobs = v.parts.map(p => ({n: p.n, op: 'u', t: 'e', c: p.c, r: p.r, rot: p.rot, k: v.kBody ?? .06, mass: !!p.mass, _inv: invRot(p.rot)}));
  const craniumR = h.rot ? tr(invRot(h.rot) ?? I3) : I3;
  blobs.push({n: 'cranium', op: 'u', t: 'e', c: h.c, r: [h.w / 2, h.h / 2, h.d / 2], k: face.kHead ?? .05, _inv: tr(mul(M, craniumR))});
  for (const b of expandFace({...face, pitch: 0}, expr, [0, 0, 0])) {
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
