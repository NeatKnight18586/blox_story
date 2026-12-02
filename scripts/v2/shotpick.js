// scripts/v2/shotpick.js — SHOT PICKER (E2 99nights, owner 2026-12-02): CHOOSE shots from rendered candidates instead of letting the flight solver compose them.
// Per lock row: 6 single frames (no motion) at 270×480 — A establishing wide/aerial · B front ¾ MS (faces to camera) · C low-angle hero (tilt ≤ +35°) ·
// D over-the-shoulder toward the action · E insert / ECU on the MUST SEE object · F two-shot / group. Lenses 20–35 mm, 50–85 mm for inserts.
// AUTO-SCORE 0–10 each: MUST SEE on screen + ≥ 8 % frame height, a face visible when a person is the subject, subject luminance ≥ 0.40, nothing within
// 1.5 studs of the lens, level / pitch OK, the Deer never filling the frame lit. PRE-PICK the top per row under two rules: the first row in a new place is an
// (A) wide; no two consecutive rows share a type (dynamic programming over the rows). Writes <out>/cands/rNN-X.png, <out>/scores.json, <review>/picks.json
// ({row: {pick, pose, stop: {type: 'fixed', pose}}}: the chosen pose as an opt-in flight `fixed` stop, engine/flight.js).
//   node scripts/v2/shotpick.js --rows stories/<slug>/build/pick-rows.json [--only 5,6] [--keep]   (rows file: stories/99nights/picker.js)
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {lensFov} from '../../engine/cine.js';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {rejects, unpackBits, unpackLuma, backAngle} from './shotreject.js';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const W = 270, H = 480, ASP = W / H, TYPES = ['A', 'B', 'C', 'D', 'E', 'F'], D2R = Math.PI / 180;
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), scl = (a, k) => a.map(v => v * k), len = a => Math.hypot(...a), nrm = a => scl(a, 1 / (len(a) || 1));
const r3 = v => +v.toFixed(3), P3 = p => p.map(r3), hz = (a, d = [0, 0, 1]) => Math.hypot(a[0], a[2]) < 1e-3 ? d : nrm([a[0], 0, a[2]]), rotY = (v, deg) => { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
const tanH = lens => Math.tan(lensFov(lens) * D2R / 2);   // half-height of the frame per stud of distance

// ---------- pure: subjects, poses, projection, score, pick ----------
export function subjectOf(ref, geo, anchors, eyesK = {}) {
  if (!ref) return null;
  if (ref.startsWith('anchor:')) { const a = anchors[ref.slice(7)]; return a ? {kind: 'anchor', name: ref, p: a.p, H: a.H, face: a.face ? hz([a.face[0], 0, a.face[1]]) : null, from: a.from ?? null, elev: a.elev ?? null, whole: a.whole ?? false, obj: a.obj ?? null, objR: a.objR ?? 3, foot: [a.p[0], a.p[1] - a.H / 2, a.p[2]]} : null; }
  const [mode, nm] = ref.includes(':') ? ref.split(':') : ['body', ref], g = geo[nm]; if (!g?.visible) return null;
  const h = g.max[1] - g.min[1], k = eyesK[nm] ?? .87, c = [(g.min[0] + g.max[0]) / 2, 0, (g.min[2] + g.max[2]) / 2], eyes = g.eyesW ? [...g.eyesW] : [c[0], g.min[1] + h * k, c[2]], fwd = g.yaw != null ? [Math.sin(g.yaw * D2R), 0, Math.cos(g.yaw * D2R)] : hz(g.fwd);   // facing = the spec yaw (R1)
  if (mode === 'face') return {kind: 'face', name: nm, actor: nm, p: eyes, H: Math.max(.9, h * (nm === 'DEER' ? .2 : .3)), face: fwd, foot: [c[0], g.min[1], c[2]], eyes, h};
  if (mode === 'eyes') return {kind: 'eyes', name: nm, actor: nm, p: eyes, H: Math.max(.6, h * .06), face: fwd, foot: [c[0], g.min[1], c[2]], eyes, h};   // director: R2 measured on the eyes (rows 11, 37)
  if (mode === 'feet') return {kind: 'feet', name: nm, actor: nm, p: [c[0], g.min[1] + h * .08, c[2]], H: h * .2, face: fwd, foot: [c[0], g.min[1], c[2]], eyes, h};
  return {kind: 'actor', name: nm, actor: nm, p: [c[0], g.min[1] + h * .55, c[2]], H: h, face: fwd, foot: [c[0], g.min[1], c[2]], eyes, h};
}
const groundAt = (row, x, z) => row.g ?? 0;
const pose = (position, target, lens, o = {}) => ({position: P3(position), target: P3(target), lens: r3(lens), ...o});
function clampPitch(position, target, maxUp = 35, maxDown = 60) {   // keeps the tilt inside [-maxDown, +maxUp] by raising / lowering the target
  const d = sub(target, position), h = Math.hypot(d[0], d[2]), ang = Math.atan2(d[1], h) / D2R;
  if (ang > maxUp) return [target[0], position[1] + h * Math.tan(maxUp * D2R), target[2]];
  if (ang < -maxDown) return [target[0], position[1] - h * Math.tan(maxDown * D2R), target[2]]; return target; }
// framing solver (consolidated pass, owner: B/C sit back, person 35–55 % of the frame, headroom ≥ 10 %, full head): the camera stands `dir` from the subject at
// height ch; distance + tilt are solved so the TOP lands at yT (0 = frame top) and the reference height ref at yR (pinhole, the subject's vertical plane)
export function frameOn(base, top, ref, yT, yR, dir, ch, lens) {
  const ta = tanH(lens), yAt = (d, y, p) => .5 - .5 * Math.tan(Math.atan2(y - ch, d) - p) / ta, pitchFor = d => Math.atan2(top - ch, d) - Math.atan((1 - 2 * yT) * ta);
  let lo = .6, hi = 80; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (yAt(m, ref, pitchFor(m)) > yR) lo = m; else hi = m; }
  const d = (lo + hi) / 2, pt = pitchFor(d), p = add([base[0], 0, base[2]], scl(dir, d)); p[1] = ch;
  return {position: p, target: [base[0], ch + d * Math.tan(pt), base[2]], d, pitch: pt / D2R}; }
// the clearest side: of the tried rotations, the one whose camera → subject line passes furthest from every other body (seated rings: never shoot through a kid)
export function clearestRot(make, S, geo, rots) { const og = Object.entries(geo).filter(([n, g]) => g?.visible && n !== S.name).map(([, g]) => g), others = og.map(g => [(g.min[0] + g.max[0]) / 2, (g.min[1] + g.max[1]) / 2, (g.min[2] + g.max[2]) / 2]);
  const boxD = (p, g) => Math.hypot(...[0, 1, 2].map(i => Math.max(g.min[i] - p[i], 0, p[i] - g.max[i])));   // camera → another body's box (0 = inside)
  const segD = (a, b, p) => { const ab = sub(b, a), t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / ((ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2) || 1))); return len(sub(p, add(a, scl(ab, t)))); };
  let best = null; for (const r of rots) { const q = make(r), aim = S.eyes ?? S.p, c = Math.min(9, ...others.map(o => segD(q.position, aim, o)), ...og.map(g => boxD(q.position, g) * 2 - 1.5)); if (c >= 1.2) return q; if (!best || c > best.c + .3) best = {q, c}; } return best.q; }   // the first clear side in preference order (faces first), else the clearest
const FR = {B: {yT: .14, h: .45, lens: 28}, C: {yT: .15, h: .47, lens: 24}, E: {yT: .13, lens: 50}};
// the six candidates for one row (S = MUST SEE subject, I = insert subject, G = group members, X = action point)
export function candidates(row, geo, anchors, eyesK) {
  const I0 = subjectOf(row.insert, geo, anchors, eyesK), S = subjectOf(row.subject, geo, anchors, eyesK) ?? I0, I = I0 ?? S, g0 = row.g ?? 0;   // the subject left the frame (14b): its insert stands in
  const G = (row.group ?? Object.keys(geo)).map(n => subjectOf(n, geo, anchors, eyesK)).filter(x => x && (!S || Math.hypot(x.foot[0] - S.foot[0], x.foot[2] - S.foot[2]) < 16));
  const X = Array.isArray(row.action) ? row.action : row.action === 'DEER' ? subjectOf('DEER', geo, anchors, eyesK)?.eyes : row.action === 'heroAhead' && S ? add(S.eyes ?? S.p, scl(S.face ?? [0, 0, 1], 12)) : null;
  const C = row.c, out = {}, up = (p, h) => [p[0], Math.max(p[1], groundAt(row, p[0], p[2]) + h), p[2]];
  const V = row.view ? hz([row.view[0], 0, row.view[1]]) : null, faceDir = S?.face ?? (S ? hz(sub(C, S.p), V ?? [0, 0, 1]) : V ?? [0, 0, 1]);   // the side the subject shows (place `view` = its open side)
  const person = S && S.kind !== 'anchor';
  // A: establishing wide / aerial of the place, seen from the subject's front side, both place and subject in frame
  { if (row.est) out.A = pose(row.est.position, row.est.target, row.est.lens ?? 22, {fov: row.est.fov});
    else { const lens = 22, mid = S ? scl(add(C, S.foot ?? S.p), .5) : C, dir = rotY(S ? faceDir : [0, 0, 1], 20), base = S ? S.foot ?? S.p : C, dist = Math.max(row.r * 1.45 - len(sub([base[0], 0, base[2]], [mid[0], 0, mid[2]])), 10), hgt = g0 + Math.min(16, row.r * .75 + 3);
      let p = add([base[0], 0, base[2]], scl(dir, dist)), tg = [mid[0], g0 + 2, mid[2]];
      if (row.maxR && Math.hypot(p[0] - C[0], p[2] - C[2]) > row.maxR) { p = add([base[0], 0, base[2]], scl(hz(sub(C, base)), dist)); tg = [base[0], g0 + 1, base[2]]; }   // a subject at the place's edge: from inside, looking out at it
      p[1] = hgt; out.A = pose(p, tg, lens); } }   // beyond the subject on its front side, looking back over it into the place
  if (!S) return custom(out, row, geo, anchors, eyesK);
  if (S.from) { const f = S.from, toS = hz(sub(S.p, f)), rt = [toS[2], 0, -toS[0]], o = (p, lens) => pose(p, clampPitch(p, S.p, 35, 40), lens);   // a vista seen from a fixed lookout: every candidate stands at the lookout
    out.B = o(add(f, add(scl(rt, 3), [0, -1.5, 0])), 35); out.C = o(add(f, add(scl(toS, 2.5), [0, -3, 0])), 28); out.D = o(add(f, add(scl(toS, -5), add(scl(rt, -2), [0, 1, 0]))), 30);
    out.E = o(f, 85); out.F = o(add(f, [0, 2, 0]), 20); return custom(clampAll(out, row), row, geo, anchors, eyesK); }
  const H0 = S.h ?? S.H, foot = S.foot, big = H0 > 12;   // big = the Deer (22 studs)
  // B: front ¾ medium shot (waist-up of a kid; head + chest of the Deer), camera near eye height of a kid
  if (big) { const lens = 32, vis = H0 / .5, d = vis / (2 * tanH(lens)) + .6, dir = rotY(faceDir, 32), aim = foot[1] + H0 * .5;   // director: the Deer ≤ 60 % of the frame height
    const p = add([foot[0], 0, foot[2]], scl(dir, d)); p[1] = foot[1] + 4; out.B = pose(p, clampPitch(p, [foot[0], aim, foot[2]]), lens); }
  else { const f = FR.B, top = foot[1] + H0, q = clearestRot(r => frameOn(foot, top, foot[1], f.yT, f.yT + f.h, rotY(faceDir, r), foot[1] + H0 * .62, f.lens), S, geo, [32, -32, 55, -55, 0, 80, -80]); out.B = pose(q.position, q.target, f.lens); }   // sits back: the environment plane behind
  // C: low-angle hero: lens 24, camera 0.7 above the ground, the whole body, tilt up ≤ +35°
  if (!big) { const f = FR.C, q = clearestRot(r => frameOn(foot, foot[1] + H0, foot[1], f.yT, f.yT + f.h, rotY(faceDir, r), groundAt(row) + 1.8, f.lens), S, geo, [-24, 24, -50, 50, 0, 75, -75]); out.C = pose(q.position, q.target, f.lens); }
  else { const lens = 24, vis = H0 * 1.25, dir = rotY(faceDir, -24); let d = vis / (2 * tanH(lens)) * .8; const aim = foot[1] + H0 * .62, ch = groundAt(row) + .7;
    if (big) d = Math.max(d, (aim - ch) / Math.tan(30 * D2R), H0 / .5 / (2 * tanH(lens)));   // the Deer: tilt ≤ 30° at the aim point (+35° max at the eyes)
    const p = add([foot[0], 0, foot[2]], scl(dir, d)); p[1] = ch; out.C = pose(p, clampPitch(p, [foot[0], aim, foot[2]]), lens); }
  // D: over-the-shoulder toward the action: behind a near group member (not the subject) looking at the subject; else over the subject toward the action
  { const lens = 30, F2 = G.filter(x => x.name !== S.name && x.kind === 'actor' && x.name !== 'DEER').sort((a, b) => len(sub(a.foot, foot)) - len(sub(b.foot, foot)))[0];
    let fg = F2, aimAt = S.kind === 'actor' ? S.eyes : S.p; if (!fg && person && X && S.name !== 'DEER') { fg = S; aimAt = X; }
    if (fg && fg.eyes) { const toA = hz(sub(aimAt, fg.eyes)), right = [toA[2], 0, -toA[0]], p = add(add(fg.eyes, scl(toA, -2.8)), add(scl(right, 1.4), [0, .45, 0]));
      out.D = pose(p, clampPitch(p, aimAt), lens); }
    else { const p = add(S.p, scl(rotY(faceDir, 40), Math.max(9, Math.min(S.H * 2.2, 18)))); p[1] = g0 + 3.2; out.D = pose(p, clampPitch(p, S.p), lens); } }
  // E: insert / ECU on the MUST SEE object (50–85 mm): fills ~45 % of the frame height, from its show side (or its fixed viewpoint)
  { const lens = I.kind === 'face' ? 60 : I.from ? 85 : 70, hObj = I.H;
    if (I.from) out.E = pose(I.from, I.p, lens);
    else if (I.kind === 'face' && I.actor !== 'DEER') { const f = FR.E, top = I.foot[1] + I.h, q = clearestRot(r => frameOn(I.foot, top, I.foot[1] + I.h * .5, f.yT, .94, rotY(I.face, r), I.eyes[1], f.lens), I, geo, [15, -15, 40, -40, 0]); out.E = pose(q.position, q.target, f.lens); }   // people inserts = face MCU, the full head
    else { const d = hObj / (.45 * 2 * tanH(lens)), dir = I.face ? rotY(I.face, 18) : hz(sub(C, I.p)), elev = I.elev ?? (I.kind === 'face' ? 4 : 18);
      const p = add(I.p, add(scl(dir, d * Math.cos(elev * D2R)), [0, d * Math.sin(elev * D2R), 0])); p[1] = Math.max(p[1], groundAt(row) + .6); out.E = pose(p, clampPitch(p, I.p), lens); } }
  // F: two-shot / group: the group's centroid, camera on the side most faces look to, fit width and height
  { const lens = 26, M = G.length >= 2 ? G : [S, ...G.filter(x => x.name !== S.name)].slice(0, 2); const pts = M.map(x => x.foot);
    const cen = scl(pts.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / pts.length), fsum = M.reduce((a, x) => add(a, x.face ?? [0, 0, 0]), [0, 0, 0]);
    const dir = person ? hz(add(scl(faceDir, 1.5), scl(fsum, 1 / M.length))) : len(fsum) > .3 ? hz(fsum) : faceDir, right = [dir[2], 0, -dir[0]], spread = Math.max(2, ...pts.map(q => Math.abs((q[0] - cen[0]) * right[0] + (q[2] - cen[2]) * right[2])) ) * 2 + 3;
    const hmax = Math.max(...M.map(x => x.h ?? x.H)), d = Math.max(spread / (2 * tanH(lens) * ASP), hmax * (hmax > 12 ? 2 : 1.15) / (2 * tanH(lens))), p = add([cen[0], 0, cen[2]], scl(rotY(dir, 12), d));
    p[1] = g0 + (hmax > 12 ? 4.5 : 3.4); out.F = pose(p, clampPitch(p, [cen[0], g0 + Math.min(hmax * .5, 6), cen[2]]), lens); }
  // insert variants (R4: the object must fill ≥ 20 % and read): five framings of an anchor object; the best surviving one becomes E
  if (I.kind === 'anchor' && !I.from) { const base0 = I.face ?? hz(sub(C, I.p)); [[0, 25, .6], [35, 30, .7], [-35, 30, .7], [0, 55, .75], [70, 35, .65], [0, 15, .32], [25, 22, .4]].forEach(([az, el, fill], k) => {
      const lens = 50, d = I.H / (fill * 2 * tanH(lens)), dir = rotY(base0, az), q = add(I.p, add(scl(dir, d * Math.cos(el * D2R)), [0, d * Math.sin(el * D2R), 0])); q[1] = Math.max(q[1], g0 + .6);
      out['E' + (k + 1)] = pose(q, I.p, lens); }); }
  // G: reaction two-shot on Deer rows: a kid's face front / ¾ in the foreground (head 15–25 % of the frame), the Deer's eyes behind them
  const Dr = subjectOf('DEER', geo, anchors, eyesK); if (Dr && row.reaction !== false) { const kids = Object.keys(geo).filter(n => n !== 'DEER' && geo[n]?.visible).map(n => subjectOf(n, geo, anchors, eyesK)).filter(k => k && Math.hypot(k.foot[0] - Dr.foot[0], k.foot[2] - Dr.foot[2]) < 30);
    let best = null; for (const lens of row.react ? [28, 24, 20, 16] : [28]) {
    const RX = row.react; for (const K of kids.filter(k => !RX?.kid || k.name === RX.kid)) { const headH = K.h * .25, head = [K.foot[0], K.foot[1] + K.h * .87, K.foot[2]], d = headH / (RX?.head ?? .2) / (2 * tanH(lens));
      for (let th = -180; th < 180; th += 10) { const dir = rotY(K.face, th), c = add(head, scl(dir, d)); c[1] = head[1] + .2; if (c[1] < g0 + .8) continue;
        for (const s of RX ? [.08, .15, .25, .4] : [.25, .4, .55]) { const tg = add(head, scl(sub(Dr.eyes, head), s)), P = pose(c, tg, lens), qk = project(P, head), qd = project(P, Dr.eyes);
          if (qk.z <= 0 || qd.z <= qk.z + (RX ? .5 : 2) || Math.abs(qk.x) > .8 || Math.abs(qk.y) > .8 || Math.abs(qd.x) > .85 || Math.abs(qd.y) > .9) continue;
          const qt = project(P, [head[0], head[1] + headH * .7, head[2]]), qb = project(P, [head[0], head[1] - headH * .6, head[2]]), qf = project(P, Dr.foot), qtop = project(P, [Dr.foot[0], Dr.foot[1] + Dr.h, Dr.foot[2]]);
          if (Math.abs(qt.y) > (RX?.headroom ? 1 - 2 * RX.headroom : .92) || Math.abs(qb.y) > .92 || (!RX && (Math.min(1, qtop.y) - Math.max(-1, qf.y)) / 2 > .6)) continue;   // react rows: a close two-shot may show more Deer (the dark-skull rule judges it)   // the kid's whole head in frame; the Deer ≤ 60 % of the frame height
          const kidA = Math.abs(th), deerV = hz(sub(c, Dr.foot)), deerA = Math.acos(Math.max(-1, Math.min(1, Dr.face[0] * deerV[0] + Dr.face[2] * deerV[2]))) / D2R, sep = Math.abs(qk.x - qd.x);
          if (kidA > 100 || deerA > 100) continue; if (RX?.kidX && (RX.kidX > 0 ? qk.x < RX.kidX : qk.x > RX.kidX)) continue; if (RX?.deerX && (RX.deerX > 0 ? qd.x < RX.deerX : qd.x > RX.deerX)) continue; const sc = Math.max(kidA, deerA) - 30 * Math.min(.5, sep);
          if (!best || sc < best.sc) best = {sc, P: {...P, label: `reaction ${K.name}`, kid: K.name}}; } } } }
    if (best) out.G = best.P; }
  return cranes(custom(clampAll(out, row), row, geo, anchors, eyesK), row);
}
// row.cranes [{label, from, via?, to}] (E2 hook): K<n> = the crane's END frame (the candidate), K<n>s0…s3 = its path sampled at 0 / 25 / 50 / 75 % (start → via → end, piecewise);
// the crane survives only if every sample passes R1 / R2 (director: every sampled frame of the hook)
export const CRANE_S = [0, .25, .5, .75];
const lerpP = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
export function cranePose(C, u) { const pts = [C.from, ...(C.via ? [C.via] : []), C.to], segs = pts.length - 1, x = Math.min(segs - 1e-9, u * segs), k = Math.floor(x), f = x - k, e = f * f * (3 - 2 * f), A = pts[k], B = pts[k + 1];
  return pose(lerpP(A.position, B.position, e), lerpP(A.target, B.target, e), (A.lens ?? 24) + ((B.lens ?? 24) - (A.lens ?? 24)) * e); }
function cranes(out, row) { (row.cranes ?? []).forEach((C, k) => { out['K' + (k + 1)] = {...cranePose(C, 1), label: C.label, crane: k + 1}; CRANE_S.forEach((u, j) => { out[`K${k + 1}s${j}`] = {...cranePose(C, u), sample: k + 1}; }); }); return out; }
const keysOf = r => [...KEYS, ...(r.cranes ?? []).flatMap((_, k) => [`K${k + 1}`, ...CRANE_S.map((_, j) => `K${k + 1}s${j}`)]), ...Object.keys(r.custom ?? {}).filter(k => !KEYS.includes(k))];
// row.custom {type: pose}: an authored candidate (crane, rhyme, reveal). A pose may be absolute {position, target, lens} or aimed {aimOf: actor, at: 'feet' | 'eyes', d, h ('eyes' = eye level), rot°, lens}
function custom(out, row, geo = {}, anchors = {}, eyesK = {}) { for (const [k, P] of Object.entries(row.custom ?? {})) { let q = P;
    if (P.aimOf) { const A = subjectOf(P.aimOf, geo, anchors, eyesK); if (!A) continue; const aim = P.at === 'feet' ? [A.foot[0], A.foot[1] + A.h * .045, A.foot[2]] : A.eyes, c = add([A.foot[0], 0, A.foot[2]], scl(rotY(A.face, P.rot ?? 0), P.d));
      c[1] = P.h === 'eyes' ? A.eyes[1] + (P.dh ?? 0) : (row.g ?? 0) + P.h; q = {...P, position: c, target: P.lookAt ?? aim}; }
    out[k] = pose(q.position, q.target, q.lens ?? 30, {...(q.fov ? {fov: q.fov} : {}), ...(q.label ? {label: q.label} : {}), ...(q.look ? {look: q.look} : {})}); } return out; }
// a place with walls (row.maxR): a camera further than maxR from the centre slides along its view ray toward the target until inside
function clampAll(out, row) { if (!row.maxR) return out; for (const [k, P] of Object.entries(out)) { if (row.est && k === 'A') continue; const c = row.c, dd = q => Math.hypot(q[0] - c[0], q[2] - c[2]);
    if (dd(P.position) <= row.maxR || dd(P.target) > row.maxR) continue; let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, q = P.position.map((v, j) => v + (P.target[j] - v) * m); if (dd(q) > row.maxR) lo = m; else hi = m; }
    out[k] = {...P, position: P3(P.position.map((v, j) => v + (P.target[j] - v) * hi))}; } return out; }
export function project(pose, p) {   // → {x, y} in NDC (y up), z = depth along the view
  const fwd = nrm(sub(pose.target, pose.position)), right = nrm([fwd[2], 0, -fwd[0]].map(v => -v)), upv = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
  const v = sub(p, pose.position), z = v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2], th = Math.tan((pose.fov ?? lensFov(pose.lens)) * D2R / 2);
  return {x: (v[0] * right[0] + v[1] * right[1] + v[2] * right[2]) / (z * th * ASP), y: (v[0] * upv[0] + v[1] * upv[1] + v[2] * upv[2]) / (z * th), z, th}; }
export const pitchOf = pose => { const d = sub(pose.target, pose.position); return Math.atan2(d[1], Math.hypot(d[0], d[2])) / D2R; };
// score 0–10 from the measured frame m = {on, hShare, face (null = not a person), lum, near, deerArea, deerLum}
export function scoreOf(m, type) {
  const parts = {onScreen: m.on ? 2 : 0, size: m.on ? 2 * Math.min(1, m.hShare / .08) : 0, face: m.face === null ? 2 : m.face ? 2 : 0, light: 3 * Math.min(1, Math.max(0, m.lum) / .40), clear: m.near > .002 ? 0 : 1};
  let s = Object.values(parts).reduce((a, b) => a + b, 0); const why = [];
  if (!m.on) why.push('MUST SEE off screen'); else if (m.hShare < .08) why.push(`subject ${(m.hShare * 100).toFixed(0)} % high`);
  if (m.face === false) why.push('no face'); if (m.lum < .40) why.push(`lum ${m.lum.toFixed(2)}`);
  if (m.near > .002) { s = Math.min(s, 4); why.push(`${(m.near * 100).toFixed(0)} % within 1.5 studs`); }
  const pmax = type === 'A' || type === 'E' ? 62 : 40; if (m.pitch > 35.5 || m.pitch < -pmax) { s -= 2; why.push(`tilt ${m.pitch.toFixed(0)}°`); }
  if (m.backs && type !== 'D') { s -= Math.min(3, m.backs); why.push(`${m.backs} back${m.backs > 1 ? 's' : ''} of head`); }
  if (m.headCut) { s = 0; why.push('head cut'); }
  else if (m.person && (type === 'B' || type === 'C') && (m.hShare < .35 || m.hShare > .55)) { s -= 2; why.push(`person ${(m.hShare * 100).toFixed(0)} % high (35–55)`); }
  if (!m.headCut && m.person && 'BCE'.includes(type) && m.headroom !== null && m.headroom < .10) { s -= 2; why.push(`headroom ${(m.headroom * 100).toFixed(0)} %`); }
  if (m.deerArea > .35) { s -= 4; why.push(`Deer fills ${(m.deerArea * 100).toFixed(0)} % of the frame`); }
  return {score: +Math.max(0, Math.min(10, s)).toFixed(1), parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, +v.toFixed(2)])), why}; }
// pre-pick: maximise the summed score; the first row in a new place is A; no two consecutive rows share a type
export function prePick(rows, scores, bonus = (i, t) => ((rows[i].prefer ?? []).includes(t) ? .6 - .2 * rows[i].prefer.indexOf(t) : 0) - (t === 'A' && i && rows[i].place === rows[i - 1].place && !(rows[i].prefer ?? []).includes('A') ? 1 : 0)) {   // ties go to the lock's camera intent (row.prefer); a wide inside the same place is a last resort
  const n = rows.length, allowed = i => rows[i].force ? [rows[i].force] : rows[i].allow ? rows[i].allow(scores[i]) : i === 0 || rows[i].place !== rows[i - 1].place ? ['A'] : TYPES, best = [], from = [];
  for (let i = 0; i < n; i++) { best[i] = {}; from[i] = {};
    for (const t of allowed(i)) { const s = (rows[i].force ? 10 : scores[i][t]?.score ?? -99) + bonus(i, t); if (i === 0) { best[i][t] = s; continue; } let bv = -1e9, bt = null;
      const both = allowed(i).length === 1 && allowed(i - 1).length === 1;   // two new places / forced beats in a row: the rule wins over no-repeat
      for (const [u, v] of Object.entries(best[i - 1])) if ((u !== t || both) && v > bv) { bv = v; bt = u; } best[i][t] = bv + s; from[i][t] = bt; } }
  let t = Object.entries(best[n - 1]).sort((a, b) => b[1] - a[1])[0][0]; const out = new Array(n); for (let i = n - 1; i >= 0; i--) { out[i] = t; t = from[i][t]; } return out; }

// ---------- browser ----------
export const KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7'];   // E1–E5: insert variants (the best surviving one is shown / picked as E)
const MW = 135, MH = 240;   // measure resolution (masks, luminance): half the thumbnail
const SC = .01, lightEntry = (id, L, t0, t1) => ({kind: 'campfire', id, at: L.at, scale: SC, seed: 1, light: {color: L.color ?? [1, .85, .65], i: r3(L.i / SC), range: r3(L.range / Math.sqrt(SC)), up: 0}, fade: L.fade ? {at: r3(t0), ...L.fade} : {at: r3(t0), from: 0, to: 1, dur: .04}, out: {at: r3(t1), dur: .04}});
const rowLights = rows => rows.flatMap(r => (r.lights ?? []).filter(L => Array.isArray(L.at)).map((L, k) => lightEntry(`pick_${r.row}_${k}`, L, r.f0 / 60, r.f1 / 60)));   // FIRST in fx3: look v3 lights only the first 4 active practicals
const shotOf = (id, frames, p, o = {}) => ({id, frames, move: 'push', size: o.size ?? 'medium', from: {position: p.position, target: p.target, fov: r3(p.fov ?? lensFov(p.lens))}, to: {position: p.position, target: p.target, fov: r3(p.fov ?? lensFov(p.lens))}, see: [], ...(o.hookLight ? {hookLight: true} : {}), ...(o.unlit ? {unlit: true} : {}), ...(o.look ? {look: o.look} : {})});
function specWith(base, rows, posesOf) {   // one static shot per candidate frame (rows: f0 … frame … frame+k … f1); every frame of the episode covered
  const shots = []; let f = 0; const SZ = {A: 'wide', E: 'insert', E1: 'insert', E2: 'insert', E3: 'insert', E4: 'insert', E5: 'insert', E6: 'insert', E7: 'insert'};
  for (const r of rows) { if (r.f0 !== f) throw Error(`row ${r.row}: frames not contiguous (${r.f0} ≠ ${f})`); const P = posesOf(r), o = {hookLight: r.hookLight, look: r.look, unlit: r.unlit}, first = P.A ?? Object.values(P)[0];
    if (r.frame > r.f0) shots.push(shotOf(`p${r.row}_pre`, r.frame - r.f0, first, o));
    const K = keysOf(r); if (r.frame + K.length > r.f1) throw Error(`row ${r.row}: ${K.length} candidates do not fit (${r.f1 - r.frame} frames)`);
    K.forEach(t => shots.push(shotOf(`p${r.row}${t}`, 1, P[t] ?? first, {...o, size: SZ[t] ?? 'medium', ...(P[t]?.look ? {look: P[t].look} : {})})));
    if (r.f1 > r.frame + K.length) shots.push(shotOf(`p${r.row}_post`, r.f1 - r.frame - K.length, first, o)); f = r.f1; }
  const {shots: _s, ...rest} = base; return {...rest, fx3: [...rowLights(rows), ...(base.fx3 ?? [])], shots, note: 'SHOT PICKER candidate spec (scripts/v2/shotpick.js): static single-frame candidates, not an episode'}; }
export async function openSpec(browser, server, file) {
  const page = await browser.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { const t = m.text(); if (/^99nights CC0/.test(t)) console.log(t); });   // the world reports its CC0 maps (farm)
  await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(file)}&aa=1`);
  await page.waitForFunction(() => window.__episode || document.title === 'error', null, {timeout: 600000});
  if (!(await page.evaluate(() => !!window.__episode))) throw Error(file + ': ' + errs.join('; ')); return page; }
const GEO = ([f, names]) => { const E = window.__episode; E.renderFrame(f, 54, 96); const roots = E.castRoots(), out = {};
  for (const n of names) { const r = roots[n]; if (!r) continue; let vis = true; for (let p = r; p; p = p.parent) if (!p.visible) vis = false; if (!vis) { out[n] = {visible: false}; continue; }
    r.updateWorldMatrix(true, true); let b = null; r.traverseVisible(o => { if (!o.isMesh || o.isSprite || o.isInstancedMesh) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const m = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); b = b ? b.union(m) : m; });
    if (!b) { out[n] = {visible: false}; continue; } const d = r.getWorldDirection(r.position.clone()); out[n] = {visible: true, min: b.min.toArray(), max: b.max.toArray(), fwd: d.toArray()};
    const ey = []; r.traverse(o => { if (o.isMesh && /:eye\d+$/.test(o.name)) ey.push(o.getWorldPosition(o.position.clone()).toArray()); }); if (ey.length) out[n].eyesW = [0, 1, 2].map(i => ey.reduce((a, q) => a + q[i], 0) / ey.length);
    let hd = null; r.traverse(o => { if (!hd && o.name === 'head' && !o.isMesh) hd = o; }); if (hd) out[n].headFwd = hd.getWorldDirection(hd.position.clone()).toArray(); } return out; };   // the head's facing (a carried kid's face)   // the creature's real eye position (a kneeling / reaching body skews its box)
// one frame: beauty PNG (W×H), luminance + masks at w×h: an ID pass (people, the Deer, insert objects: scene-visible pixels; sky = background), an ALONE pass per R2 item, the lens-clearance passes
export const MEASURE = async ([f, W, H, w, h, items, aloneKeys, png0]) => { const E = window.__episode; let png = null;
  const LF = E.lumaAt(f, W, H); if (png0) png = document.querySelector('canvas').toDataURL('image/png');   // full-frame luminance (R3 at the candidate's own resolution)
  const L = E.lumaAt(f, w, h), sc = E.debug.scene, cam = E.debug.camera, rd = E.debug.renderer, roots = E.castRoots();
  let Basic = null, Col = null; sc.traverse(o => { for (const m of [].concat(o.material ?? [])) { if (!Basic && m?.isMeshBasicMaterial) Basic = m.constructor; if (!Col && m?.color?.isColor) Col = m.color.constructor; } });
  const boxD = (o, p) => { let b = null; o.updateWorldMatrix(true, true); o.traverse(x => { if (!x.isMesh) return; if (!x.geometry.boundingBox) x.geometry.computeBoundingBox(); const m = x.geometry.boundingBox.clone().applyMatrix4(x.matrixWorld); b = b ? b.union(m) : m; }); if (!b) return 1e9; return Math.hypot(...[0, 1, 2].map(i => Math.max(b.min.getComponent(i) - p[i], 0, p[i] - b.max.getComponent(i)))); };
  const owner = new Map(), sub0 = (root, test) => { const L = []; root?.traverse(o => { if (test(o)) L.push(o); }); return L; };
  items.forEach((it, i) => { const objs = it.kind === 'actor' ? [roots[it.name]].filter(Boolean) : it.kind === 'face' ? sub0(roots[it.name], o => o.name === 'face_decal') : it.kind === 'head' ? sub0(roots[it.name], o => o.name === 'head').slice(0, 1) : it.kind === 'mat' ? sub0(roots[it.name], o => o.isMesh && [].concat(o.material).some(m => m?.name === it.mat)) : it.kind === 'eyesOf' ? sub0(roots[it.name], o => o.isMesh && /:eye\d+$/.test(o.name)) : []; if (it.kind === 'obj') sc.traverse(o => { if (o.name === it.name && !objs.some(q => { for (let p = o.parent; p; p = p.parent) if (p === q) return true; return false; }) && boxD(o, it.near) < (it.r ?? 3)) objs.push(o); });
    for (const o of objs) o.traverse(x => { if (x.isMesh && (!owner.has(x) || it.kind !== 'actor')) owner.set(x, i); }); });
  const inCast = o => { for (let p = o; p; p = p.parent) if (Object.values(roots).includes(p)) return true; return false; };   // director: every actor part (hair cards included) is an occluder
  const meshes = [], hid = []; sc.traverseVisible(o => { if (o.isSprite || o.isPoints || o.isLine || o.name === 'nightSky' || (o.isMesh && [].concat(o.material).some(m => m && m.transparent) && !inCast(o))) { hid.push(o); return; } if (o.isMesh) meshes.push(o); });
  for (const o of hid) o.visible = false; const mats = meshes.map(m => m.material), bg = sc.background, fog = sc.fog, ocs = rd.outputColorSpace; sc.fog = null; rd.setRenderTarget(null);
  const gl = rd.getContext(), px = new Uint8Array(w * h * 4), read = () => { gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); const o = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) o.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); return o; };
  const pack = fn => { const b = new Uint8Array(Math.ceil(w * h / 8)); for (let i = 0; i < w * h; i++) if (fn(i)) b[i >> 3] |= 1 << (i & 7); let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s); };
  const mat = (r, g, b) => { const m = new Basic({color: new Col().setRGB(r, g, b)}); m.toneMapped = false; return m; }, K = mat(0, 0, 0), Wt = mat(1, 1, 1), ID = items.map((it, i) => { const m = mat((i + 1) / 255, 1, 0); if (it.kind === 'face') { m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4; } return m; });
  rd.outputColorSpace = 'srgb-linear';
  sc.background = new Col().setRGB(0, 0, 1); meshes.forEach(m => { const i = owner.get(m); m.material = i === undefined ? K : ID[i]; }); rd.render(sc, cam); const idp = read();
  const scene = {}; items.forEach((it, i) => { scene[it.key] = pack(j => idp[j * 4] === i + 1 && idp[j * 4 + 1] === 255); }); const sky = pack(j => idp[j * 4 + 2] === 255 && idp[j * 4] === 0 && idp[j * 4 + 1] === 0);
  const area = {}; items.forEach((it, i) => { let n = 0; for (let j = 0; j < w * h; j++) if (idp[j * 4] === i + 1 && idp[j * 4 + 1] === 255) n++; area[it.key] = n / (w * h); });
  sc.background = new Col().setRGB(0, 0, 0); const alone = {};
  for (const key of aloneKeys) { const i = items.findIndex(x => x.key === key); const it = items[i], inIt = m => owner.get(m) === i || (it?.kind === 'actor' && items[owner.get(m)]?.name === it.name && items[owner.get(m)]?.kind !== 'actor'); meshes.forEach(m => { m.visible = inIt(m); m.material = Wt; }); rd.render(sc, cam); const a = read(); alone[key] = pack(j => a[j * 4] > 127); }
  meshes.forEach((m, k) => { m.material = mats[k]; m.visible = true; }); rd.outputColorSpace = ocs;
  // lens clearance: what lies within 1.5 / 3 studs
  const n0 = cam.near, f0 = cam.far, cnt = () => { const a = read(); let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] + a[i + 1] + a[i + 2] > 6) n++; return n / (w * h); };
  cam.near = .05; cam.far = 1.5; cam.updateProjectionMatrix(); rd.render(sc, cam); const near = cnt(); cam.far = 3; cam.updateProjectionMatrix(); rd.render(sc, cam); const near3 = cnt();
  cam.near = n0; cam.far = f0; cam.updateProjectionMatrix(); sc.background = bg; sc.fog = fog; for (const o of hid) o.visible = true;
  const b64 = A => { let s = ''; for (const v of A) s += String.fromCharCode(Math.max(0, Math.min(255, Math.round(v * 255)))); return btoa(s); };
  return {png, luma: b64(L), lumaFull: b64(LF), sky, scene, alone, area, near, near3, cam: cam.position.toArray()}; };

// node side: the items one candidate is judged on, then R1–R4 → {ok, fails}, plus the score measures
export const yawAt = (cast, n, t) => { let y = cast[n]?.yaw ?? null; for (const [t0, v] of cast[n]?.marks ?? []) if (t0 <= t + 1e-6 && v?.yaw != null) y = v.yaw; return y; };
export function itemsFor(r, t, S, I0, P, geo, anchors) {
  const people = Object.keys(geo).filter(n => geo[n]?.visible), items = people.map(n => ({key: n, kind: 'actor', name: n}));
  const ins = I0?.kind === 'anchor' && I0.obj ? {key: 'INS', kind: 'obj', name: I0.obj, near: I0.p, r: I0.objR} : null, sub = S?.kind === 'anchor' && S.obj ? {key: 'SUB', kind: 'obj', name: S.obj, near: S.p, r: S.objR} : null;
  if (ins) items.push(ins); if (sub && (!ins || sub.near !== ins.near)) items.push(sub);
  const faceIns = t.startsWith('E') && I0?.kind === 'face' && I0.actor !== 'DEER' ? {key: 'FACE:' + I0.actor, kind: 'face', name: I0.actor} : !t.startsWith('E') && S?.kind === 'face' && S.actor !== 'DEER' ? {key: 'FACE:' + S.actor, kind: 'face', name: S.actor} : null; if (faceIns) items.push(faceIns);   // a face subject (row 22) is judged on the face in every candidate
  for (const nm of r.faceLums ?? []) if (geo[nm]?.visible && !items.some(x => x.key === 'FACE:' + nm)) items.push({key: 'FACE:' + nm, kind: 'face', name: nm});
  const eyesIt = S?.kind === 'eyes' ? {key: 'EYES:' + S.actor, kind: 'eyesOf', name: S.actor} : null; if (eyesIt) items.push(eyesIt);   // a people insert is judged on the FACE (hair / heads in front occlude it)
  const deer = geo.DEER?.visible; if (deer) items.push({key: 'SKULL', kind: 'mat', name: 'DEER', mat: 'hero3:creature6-skull'});
  const kidHead = t === 'G' && P.kid ? {key: 'HEAD:' + P.kid, kind: 'head', name: P.kid} : null; if (kidHead) items.push(kidHead);
  const r2 = t === 'G' && P.kid ? [P.kid, 'DEER'] : faceIns ? [faceIns.key] : eyesIt && !t.startsWith('E') ? [eyesIt.key] : t.startsWith('E') && I0 ? [I0.actor ?? (ins ? 'INS' : null)] : [S?.actor ?? (sub ? 'SUB' : null)];
  const extra = [...(deer ? ['DEER', 'SKULL'] : []), ...(kidHead ? [kidHead.key] : [])];
  return {items, aloneKeys: [...new Set([...r2, ...extra].filter(k => k && items.some(x => x.key === k)))]}; }
export function judge(r, t, mm, S, I0, P, base, allowBack) {
  const n = MW * MH, luma = unpackLuma(mm.luma), sky = unpackBits(mm.sky, n), subs = k => [k, 'FACE:' + k, 'HEAD:' + k, 'EYES:' + k, ...(k === 'DEER' ? ['SKULL'] : [])].filter(q => mm.scene[q]), T = r.frame / 60;
  const sceneOf = k => { const L = (k.includes(':') || k === 'SKULL' || k === 'INS' || k === 'SUB' ? [k] : subs(k)).filter(q => mm.scene[q]).map(q => unpackBits(mm.scene[q], n)); if (!L.length) return null; return L.reduce((a, b) => a.map((v, i) => v || b[i] ? 1 : 0)); };
  const areaOf = k => subs(k).reduce((a, q) => a + (mm.area[q] ?? 0), 0);
  const subj = t.startsWith('E') && I0 ? I0 : S, ots = t === 'D', tgtOn = ots && subj?.actor ? ((mm.area[subj.actor] ?? 0) + (mm.area['FACE:' + subj.actor] ?? 0) + (mm.area['HEAD:' + subj.actor] ?? 0) + (mm.area.SKULL ?? 0)) > .002 : ots;
  const backs = []; for (const k of Object.keys(mm.area)) { if (k === 'INS' || k === 'SUB' || k.includes(':') || k === 'SKULL') continue; const a = areaOf(k); const prominent = a >= .03, isSubj = subj?.actor === k || (t === 'G' && (k === P.kid || k === 'DEER'));
    if (!prominent && !isSubj) continue; if (a < .001) continue; if (t.startsWith('E') && !isSubj) continue;   // an insert is judged on its object
    const g = r.geo[k], y = g?.yaw ?? yawAt(base.cast, k, T); if (g?.carried && mm.alone['FACE:' + k]) continue; if (y == null || !g) continue; const foot = [(g.min[0] + g.max[0]) / 2, 0, (g.min[2] + g.max[2]) / 2];   // a carried kid (face up in the Deer's arm): its FACE visibility (R2) is the back test
    backs.push({name: k, angle: backAngle(y, foot, mm.cam), allowBack, ots, targetOnScreen: tgtOn && k !== subj?.actor}); }
  const r2keys = t === 'G' && P.kid ? [P.kid, 'DEER'] : t.startsWith('E') && I0?.kind === 'face' && I0.actor !== 'DEER' ? ['FACE:' + I0.actor] : !t.startsWith('E') && S?.kind === 'face' && S.actor !== 'DEER' ? ['FACE:' + S.actor] : S?.kind === 'eyes' && !t.startsWith('E') ? ['EYES:' + S.actor] : t.startsWith('E') && I0 ? [I0.actor ?? 'INS'] : [subj?.actor ?? 'SUB'];
  const occl = Object.entries(mm.alone).filter(([k]) => r2keys.includes(k)).map(([k, b]) => ({name: k, alone: unpackBits(b, n), scene: sceneOf(k)}));
  const ins = t.startsWith('E') && mm.scene.INS && mm.alone.INS ? (() => { const a = unpackBits(mm.alone.INS, n), sc = sceneOf('INS'); return a.map((v, i) => v && sc[i] ? 1 : 0); })() : null;
  const lf = mm.lumaFull ? unpackLuma(mm.lumaFull) : null, skyF = lf ? Uint8Array.from({length: W * H}, (_, i) => sky[((((i / W) | 0) * MH / H) | 0) * MW + (((i % W) * MW / W) | 0)]) : null;
  const R0 = {backs, occl, luma, sky, w: MW, h: MH, insert: ins, ...(lf ? {blob: {luma: lf, sky: skyF, w: W, h: H}} : {}), insertAlone: mm.alone.INS ? unpackBits(mm.alone.INS, n) : null, whole: t.startsWith('E') ? I0?.whole ?? false : false,
    deer: mm.alone.DEER ? unpackBits(mm.alone.DEER, n) : null, skull: mm.scene.SKULL ? sceneOf('SKULL') : null, kidHead: t === 'G' && P.kid && mm.alone['HEAD:' + P.kid] ? unpackBits(mm.alone['HEAD:' + P.kid], n) : null};
  // score measures from the masks: subject visible mask, height share, headroom, luminance
  const key = subj?.actor ?? (ins ? 'INS' : null), sm = key ? (key === 'INS' ? ins : sceneOf(key)) : null; let k = 0, s = 0, y0 = MH, y1 = -1;
  if (sm) for (let i = 0; i < n; i++) if (sm[i]) { k++; s += luma[i]; const y = (i / MW) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  let on = k > 8, hShare = k ? (y1 - y0 + 1) / MH : 0, lum = k ? s / k : -1;
  if (!key && subj) { const q = project(P, subj.p); on = q.z > 0 && Math.abs(q.x) < .95 && Math.abs(q.y) < .95; hShare = on ? Math.min(1, subj.H / (2 * q.z * q.th)) : 0;
    const cx = Math.round((q.x * .5 + .5) * MW), cy = Math.round((.5 - q.y * .5) * MH), rr = Math.max(3, Math.round(hShare * MH * .35)); let a = 0, c = 0;
    for (let y = Math.max(0, cy - rr); y < Math.min(MH, cy + rr); y++) for (let x = Math.max(0, cx - rr); x < Math.min(MW, cx + rr); x++) { a += luma[y * MW + x]; c++; } lum = c ? a / c : 0; }
  if (subj?.kind === 'face' || subj?.kind === 'feet') { const q = project(P, subj.p); on = on && q.z > 0 && Math.abs(q.x) < .95 && Math.abs(q.y) < .95; hShare = Math.max(hShare * (subj.kind === 'face' ? 1 : .5), subj.H / (2 * q.z * q.th)); }
  const person = !!(subj?.actor && subj.actor !== 'DEER' && k > 8), headCut = person && subj.kind !== 'feet' && y0 <= 0, face = subj?.actor && subj.actor !== 'DEER' ? (backs.find(b => b.name === subj.actor)?.angle ?? 0) <= 100 : null;
  let gs = 0; for (let i = Math.floor(MH * .6) * MW; i < n; i++) gs += luma[i];
  const R = rejects({...R0, subjectLum: on ? lum : null});
  const eyeMask = mm.scene['EYES:DEER'] ? sceneOf('EYES:DEER') : null;
  let eyeA = 0;
  if (eyeMask) {
    const rd = r.glowRd ?? 6, near = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (eyeMask[i]) { const x = i % MW, y = (i / MW) | 0; for (let yy = Math.max(0, y - rd); yy <= Math.min(MH - 1, y + rd); yy++) for (let xx = Math.max(0, x - rd); xx <= Math.min(MW - 1, x + rd); xx++) near[yy * MW + xx] = 1; }
    let k2 = 0; for (let i = 0; i < n; i++) if (near[i] && (luma[i] >= .45 || eyeMask[i])) k2++;
    eyeA = k2 / n / 2;
  }
  if (r.faceLums) { R.m.faceLum = {}; for (const nm of r.faceLums) { const fm = mm.scene['FACE:' + nm] ? sceneOf('FACE:' + nm) : null; let c = 0, a = 0; if (fm) for (let i = 0; i < n; i++) if (fm[i]) { c++; a += luma[i]; }
      if (c > 8) { R.m.faceLum[nm] = +(a / c).toFixed(3); if (r.faceLumMin && a / c < r.faceLumMin) R.fails.push(`FACE ${nm} lum ${(a / c).toFixed(2)} (≥ ${r.faceLumMin})`); } } }
  if (r.eyesMin && S?.kind === 'eyes' && !t.startsWith('E') && eyeA < r.eyesMin) R.fails.push(`EYES ${(eyeA * 100).toFixed(1)} % each (≥ ${r.eyesMin * 100})`);
  if (r.eyesMin) R.m.eyeEach = +eyeA.toFixed(4);
  R.ok = !R.fails.length; if (t.startsWith('E') && I0?.kind === 'anchor' && !I0.obj) R.m.R4 = 'n/a (light effect)';
  const m = {on, hShare, face, lum, near: mm.near, near3: mm.near3, ground: gs / (n - Math.floor(MH * .6) * MW), person, headCut, headroom: person ? y0 / MH : null, backs: 0, pitch: pitchOf(P), deerArea: mm.area.DEER ?? 0, deerLum: 0};
  return {R, m}; }

async function main() {
  const RF = arg('rows'); if (!RF) throw Error('--rows <pick-rows.json>');
  const cfg = JSON.parse(readFileSync(RF, 'utf8')), base = JSON.parse(readFileSync(cfg.spec, 'utf8')), OUT = cfg.out, REV = cfg.review, only = arg('only') ? new Set(arg('only').split(',').map(Number)) : null, allowBack = new Set(cfg.allowBack ?? []);
  mkdirSync(`${OUT}/cands`, {recursive: true}); const rows = cfg.rows, names = Object.keys(base.cast);
  const server = await startServer(), browser = await launch(); let geo = {}, poses = {};
  try {
    const GF = `${OUT}/geo.json`;
    if (existsSync(GF) && argv.includes('--keep')) geo = JSON.parse(readFileSync(GF, 'utf8'));
    else { const sp0 = `${OUT}/spec-geo.json`; writeFileSync(sp0, JSON.stringify(specWith(base, rows, r => ({A: pose([r.c[0], (r.g ?? 0) + 12, r.c[2] + 20], r.c, 24)})))); const page = await openSpec(browser, server, sp0);
      for (const r of rows) geo[r.row] = await page.evaluate(GEO, [r.frame + 1, names]); await page.close(); writeFileSync(GF, JSON.stringify(geo)); }
    const carriedAt = (n, t) => { let c = null; for (const [t0, v] of base.cast[n]?.carriedBy ?? []) if (t0 <= t + 1e-6) c = v; return c; };   // a CARRIED actor faces where its carrier holds it: R1 uses the rendered root facing
    for (const r of rows) { for (const [n, g] of Object.entries(geo[r.row])) if (g?.visible) { g.carried = !!carriedAt(n, r.frame / 60); g.yaw = g.carried && (g.headFwd ?? g.fwd) ? Math.atan2((g.headFwd ?? g.fwd)[0], (g.headFwd ?? g.fwd)[2]) * 180 / Math.PI : yawAt(base.cast, n, r.frame / 60); } r.geo = geo[r.row]; poses[r.row] = candidates(r, geo[r.row], cfg.anchors, cfg.eyesK); }
    // a light anchored on the brow ridge ('brow'): 1.4 studs ahead of the creature's eyes, 0.9 above (director, row 37)
    for (const r of rows) for (const L of r.lights ?? []) if (L.at === 'brow' && geo[r.row].DEER?.eyesW) { const g = geo[r.row].DEER, y = (g.yaw ?? 0) * Math.PI / 180; L.at = [g.eyesW[0] + Math.sin(y) * 1.4, g.eyesW[1] + .9, g.eyesW[2] + Math.cos(y) * 1.4].map(r3); }
    for (const r of rows) if (r.sameAs && poses[r.sameAs]) { const own = poses[r.row]; poses[r.row] = Object.fromEntries(Object.entries(poses[r.sameAs]).map(([k, v]) => [k, /^E/.test(k) && own[k] ? own[k] : {...v, label: (v.label ? v.label + ' ' : '') + `= row ${r.sameAs}`}])); r.custom = {...(rows.find(x => x.row === r.sameAs)?.custom ?? {}), ...(r.custom ?? {})}; }   // director: "same camera as 13"
    if (!argv.includes('--repick')) {
    const res = existsSync(`${OUT}/scores.json`) ? JSON.parse(readFileSync(`${OUT}/scores.json`, 'utf8')) : {};
    for (const vlook of [...new Set(rows.map(r => r.look4 ?? null))]) { const vrows = rows.filter(r => (r.look4 ?? null) === vlook && (!only || only.has(r.row))); if (!vrows.length) continue;
    const sp1 = `${OUT}/spec-cands${vlook ? '-' + vlook : ''}.json`; writeFileSync(sp1, JSON.stringify({...specWith(base, rows, r => poses[r.row]), ...(vlook ? {look4: vlook, hookLook: vlook} : {})})); const page = await openSpec(browser, server, sp1);
    for (const r of vrows) { res[r.row] = {}; const I0 = subjectOf(r.insert, geo[r.row], cfg.anchors, cfg.eyesK), S0 = subjectOf(r.subject, geo[r.row], cfg.anchors, cfg.eyesK) ?? I0;
      for (const [k, t] of keysOf(r).entries()) { const P = poses[r.row][t]; if (!P) continue; const S = t.startsWith('E') && I0 ? I0 : S0, {items, aloneKeys} = itemsFor(r, t, S0, I0, P, geo[r.row], cfg.anchors);
        const mm = await page.evaluate(MEASURE, [r.frame + k, W, H, MW, MH, items, aloneKeys, true]);
        writeFileSync(`${OUT}/cands/r${String(r.row).padStart(2, '0')}-${t}.png`, Buffer.from(mm.png.split(',')[1], 'base64'));
        const {R, m} = judge(r, t, mm, S0, I0, P, base, allowBack.has(r.row)), sc = scoreOf(m, t[0]);
        res[r.row][t] = {...sc, score: R.ok ? sc.score : 0, rejected: R.fails, warnings: R.warns, rm: R.m, m: Object.fromEntries(Object.entries(m).map(([a, b]) => [a, typeof b === 'number' ? +b.toFixed(3) : b])), pose: P};
        console.log(`row ${r.row} ${t} ${R.ok ? 'OK ' + R.warns.join('; ') : 'REJECT ' + R.fails.join('; ')}`); }
      for (const C of Object.keys(res[r.row]).filter(t => /^K\d+$/.test(t))) { const bad = CRANE_S.map((_, j) => [j, res[r.row][`${C}s${j}`]]).filter(([, x]) => x?.rejected?.some(f => /^R[12]/.test(f)));
        if (bad.length) res[r.row][C].rejected = [...res[r.row][C].rejected, ...bad.map(([j, x]) => `crane ${CRANE_S[j] * 100} %: ${x.rejected.filter(f => /^R[12]/.test(f)).join(', ')}`)]; }
      // E = the best insert variant: survivors first, then the score
      const ev = ['E', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7'].filter(t => res[r.row][t]).sort((a, b) => (res[r.row][b].rejected.length ? 0 : 1) - (res[r.row][a].rejected.length ? 0 : 1) || res[r.row][b].score - res[r.row][a].score)[0];
      if (ev && ev !== 'E') { res[r.row].E = {...res[r.row][ev], variant: ev}; try { writeFileSync(`${OUT}/cands/r${String(r.row).padStart(2, '0')}-E.png`, readFileSync(`${OUT}/cands/r${String(r.row).padStart(2, '0')}-${ev}.png`)); } catch {} } }
    await page.close(); } writeFileSync(`${OUT}/scores.json`, JSON.stringify(res, null, 1)); }
    const res = JSON.parse(readFileSync(`${OUT}/scores.json`, 'utf8')), SHOW = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    // director 2026-12-02: NO pre-pick. Every SURVIVING candidate (A–G and every insert variant E1–E7) per row, with its warnings, for a pick by eye.
    { const cand = {}, rjc = {};
      for (const r of rows.filter(x => res[x.row])) { const ALL = keysOf(r).filter(k => k !== 'E' && !/s\d$/.test(k)), L = ALL.filter(t => res[r.row][t] && !res[r.row][t].rejected?.length).map(t => ({key: t, label: res[r.row][t].pose?.label ?? null, warnings: res[r.row][t].warnings ?? [], pose: res[r.row][t].pose}));
        cand[r.row] = {survivors: L, rejected: ALL.filter(t => res[r.row][t]?.rejected?.length).map(t => `${t}: ${res[r.row][t].rejected.join('; ')}`)};
        for (const t of ALL) for (const f of res[r.row][t]?.rejected ?? []) { const k = f.split(' ')[0]; rjc[k] = (rjc[k] ?? 0) + 1; } }
      mkdirSync(REV, {recursive: true}); writeFileSync(`${REV}/candidates${arg('tag') ? '-' + arg('tag') : ''}.json`, JSON.stringify({note: 'SHOT PICKER survivors (scripts/v2/shotpick.js, director pass): HARD rejects R1 back, R2 occlusion (every actor incl. hair occludes; people inserts judged on the face), R4 insert read (+ whole board), DEER ≤ 60 % of the frame height, SKULL dark and ≤ 10 %, G kid head whole, FLARE; WARNINGS R3 blob, subject luminance < 0.40. No pre-pick: the director picks by eye from picks-N.png.', cc0: cfg.cc0 ?? null, rejects: rjc, rows: cand}, null, 1) + '\n');
      console.log(JSON.stringify({rejects: rjc, fewSurvivors: Object.entries(cand).filter(([, v]) => v.survivors.length < 2).map(([k, v]) => `${k}:${v.survivors.length}`)})); }
    if (!argv.includes('--pick')) return;
    // a rejected candidate is never picked; a forced type that was rejected falls back to the best survivor (the row is reported)
    const alive = (r, t) => res[r.row][t] && !res[r.row][t].rejected?.length, failed = {};
    for (const r of rows) { const surv = SHOW.filter(t => alive(r, t)); r.allow = () => { let L = surv; if (r.override) L = L.filter(t => !(r.override.exclude ?? []).includes(t) && (!r.override.near3 || (res[r.row][t]?.m?.near3 ?? 1) === 0));
        const want = r.force ?? r.override?.want; if (want && L.includes(want) && (!r.stops || r.stops.every(([u]) => alive(r, u)))) return [want]; if (want) failed[r.row] = `${want} rejected`; if (!L.length) { failed[r.row] = 'nothing survived'; return [SHOW.filter(t => res[r.row][t]).sort((a, b) => res[r.row][b].score - res[r.row][a].score)[0]]; } return L; }; }
    const fr = rows.map(r => ({...r, force: null})), done = fr.filter(r => res[r.row]), pk = prePick(done, done.map(r => res[r.row])), picks = {};
    done.forEach((r, i) => { const t = pk[i], c = res[r.row][t], st = r.stops && r.force === t ? r.stops : [[t, r.t]];
      picks[r.row] = {pick: t, ...(st.length > 1 ? {stops: st.map(x => x[0]).join('→')} : {}), score: c.score, rejected: c.rejected ?? [], failed: failed[r.row] ?? null, best: Math.max(...SHOW.map(u => alive(r, u) ? res[r.row][u].score : 0)), why: c.why, t: r.t, place: r.place, pose: c.pose,
        ...(r.lights ? {practicals: rowLights([r])} : {}), flight: st.map(([u, at]) => ({type: 'fixed', at, pose: res[r.row][u].pose}))}; });
    // the picks as a flight spec: per row the chosen pose(s) as `fixed` stops + a slow drift stop at the row's end (no dead hold); anchor practicals first in fx3
    { const drift = P => { const d = sub(P.target, P.position), l = len(d), side = nrm([d[2], 0, -d[0]]); return {...P, position: P3(add(add(P.position, scl(d, .035)), scl(side, .025 * l)))}; };
      const sh = done.map(r => { const at0 = r.f0 / 60, dur = (r.f1 - r.f0) / 60, fl = picks[r.row].flight, last = fl.at(-1), stops = fl.map(f => ({type: 'fixed', t: +Math.max(.1, f.at - at0 + .1).toFixed(3), row: String(r.row), pose: f.pose}));
        if (dur - stops.at(-1).t > .45) stops.push({type: 'fixed', t: +(dur - .05).toFixed(3), row: String(r.row), pose: drift(last.pose), drift: true});
        return {id: `P${String(r.row).padStart(2, '0')}`, at: +at0.toFixed(3), move: 'flight', size: 'medium', loc: r.place, see: [], rows: [`S${String(r.row).padStart(2, '0')}`], ...(r.hookLight ? {hookLight: true} : {}), ...(r.unlit ? {unlit: true} : {}), ...((last.pose.look ?? r.look) ? {look: last.pose.look ?? r.look} : {}), flight: {stops}}; });
      const {shots: _x, ...rest} = base; writeFileSync(`${OUT}/picks-spec.json`, JSON.stringify({...rest, fx3: [...rowLights(done), ...(base.fx3 ?? [])], shots: sh, note: 'SHOT PICKER picks as fixed flight stops + drift (scripts/v2/shotpick.js)'})); }
    mkdirSync(REV, {recursive: true}); writeFileSync(`${REV}/picks.json`, JSON.stringify({note: 'SHOT PICKER picks (scripts/v2/shotpick.js): HARD rejects R1–R4 (scripts/v2/shotreject.js) before scoring; row → candidate (A wide · B ¾ MS · C low hero · D OTS · E insert · F group · G reaction); `flight` = fixed stops; `practicals` = anchor lights (first in fx3).', picks}, null, 1) + '\n');
    const rj = {}; for (const r of done) for (const t of SHOW) for (const f of res[r.row][t]?.rejected ?? []) rj[f.slice(0, 2)] = (rj[f.slice(0, 2)] ?? 0) + 1;
    console.log(JSON.stringify({rows: done.length, rejects: rj, failed, low: done.filter(r => picks[r.row].best < 7).map(r => `${r.row}:${picks[r.row].best}`), repeats: done.filter((r, i) => i && pk[i] === pk[i - 1]).map(r => r.row)}));
    // FLIGHT CHECK: the picks flight sampled every 0.25 s, R1–R4 + framecheck-lite (head cut, 35–55 % height on B/C, headroom ≥ 10 %, luminance ≥ 0.40, lens clearance)
    if (argv.includes('--flight')) { const fc = [], byRow = Object.fromEntries(done.map(r => [r.row, r]));
      for (const vlook of [...new Set(done.map(r => r.look4 ?? null))]) { const sp = `${OUT}/picks-spec${vlook ? '-' + vlook : ''}.json`, spec = JSON.parse(readFileSync(`${OUT}/picks-spec.json`, 'utf8')); writeFileSync(sp, JSON.stringify({...spec, ...(vlook ? {look4: vlook, hookLook: vlook} : {})}));
        const page = await openSpec(browser, server, sp);
        for (const r of done.filter(x => (x.look4 ?? null) === vlook)) { const t = picks[r.row].pick, I0 = subjectOf(r.insert, geo[r.row], cfg.anchors, cfg.eyesK), S0 = subjectOf(r.subject, geo[r.row], cfg.anchors, cfg.eyesK) ?? I0, P = picks[r.row].pose;
          for (let f = r.f0 + 3; f < r.f1 - 1; f += 15) { const {items, aloneKeys} = itemsFor(r, t, S0, I0, P, geo[r.row], cfg.anchors), mm = await page.evaluate(MEASURE, [f, W, H, MW, MH, items, aloneKeys, false]);
            const {R, m} = judge({...r, frame: f}, t, mm, S0, I0, P, base, allowBack.has(r.row)), lite = [];
            if (m.headCut) lite.push('head cut'); if (m.person && 'BC'.includes(t) && (m.hShare < .35 || m.hShare > .55)) lite.push(`height ${(m.hShare * 100).toFixed(0)} %`); if (m.person && m.headroom !== null && m.headroom < .10) lite.push(`headroom ${(m.headroom * 100).toFixed(0)} %`);
            if (m.on && m.lum >= 0 && m.lum < .40) lite.push(`lum ${m.lum.toFixed(2)}`); if (mm.near > .002) lite.push(`lens ${(mm.near * 100).toFixed(0)} %`);
            fc.push({row: r.row, frame: f, t: +(f / 60).toFixed(2), pick: t, rejects: R.fails, check: lite, ok: !R.fails.length && !lite.length}); } }
        await page.close(); }
      writeFileSync(`${REV}/framecheck-picks.json`, JSON.stringify({note: 'picks flight sampled every 0.25 s (scripts/v2/shotpick.js --flight): HARD rejects R1–R4 + head cut / 35–55 % (B, C) / headroom / luminance ≥ 0.40 / lens clearance', frames: fc.length, fail: fc.filter(x => !x.ok).length, rows: fc}, null, 1) + '\n');
      const byR = {}; for (const x of fc) if (!x.ok) (byR[x.row] ??= new Set()).add([...x.rejects, ...x.check].map(s => s.split(' ')[0] + (s.startsWith('R') ? '' : ' ' + s.split(' ')[1])).join(','));
      console.log(JSON.stringify({flightFrames: fc.length, fail: fc.filter(x => !x.ok).length, rows: Object.fromEntries(Object.entries(byR).map(([k, v]) => [k, [...v].join(' | ')]))})); }
  } finally { await browser.close(); await server.close(); }
}
if (import.meta.url === `file://${process.argv[1]}`) await main();
