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

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const W = 270, H = 480, ASP = W / H, TYPES = ['A', 'B', 'C', 'D', 'E', 'F'], D2R = Math.PI / 180;
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), scl = (a, k) => a.map(v => v * k), len = a => Math.hypot(...a), nrm = a => scl(a, 1 / (len(a) || 1));
const r3 = v => +v.toFixed(3), P3 = p => p.map(r3), hz = (a, d = [0, 0, 1]) => Math.hypot(a[0], a[2]) < 1e-3 ? d : nrm([a[0], 0, a[2]]), rotY = (v, deg) => { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
const tanH = lens => Math.tan(lensFov(lens) * D2R / 2);   // half-height of the frame per stud of distance

// ---------- pure: subjects, poses, projection, score, pick ----------
export function subjectOf(ref, geo, anchors, eyesK = {}) {
  if (!ref) return null;
  if (ref.startsWith('anchor:')) { const a = anchors[ref.slice(7)]; return a ? {kind: 'anchor', name: ref, p: a.p, H: a.H, face: a.face ? hz([a.face[0], 0, a.face[1]]) : null, from: a.from ?? null, elev: a.elev ?? null, foot: [a.p[0], a.p[1] - a.H / 2, a.p[2]]} : null; }
  const [mode, nm] = ref.includes(':') ? ref.split(':') : ['body', ref], g = geo[nm]; if (!g?.visible) return null;
  const h = g.max[1] - g.min[1], k = eyesK[nm] ?? .87, c = [(g.min[0] + g.max[0]) / 2, 0, (g.min[2] + g.max[2]) / 2], eyes = [c[0], g.min[1] + h * k, c[2]], fwd = hz(g.fwd);
  if (mode === 'face') return {kind: 'face', name: nm, actor: nm, p: eyes, H: Math.max(.9, h * (nm === 'DEER' ? .2 : .3)), face: fwd, foot: [c[0], g.min[1], c[2]], eyes, h};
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
  if (big) { const lens = 32, vis = H0 * .55, d = vis / (2 * tanH(lens)) + .6, dir = rotY(faceDir, 32), aim = foot[1] + H0 * .7;
    const p = add([foot[0], 0, foot[2]], scl(dir, d)); p[1] = foot[1] + 4; out.B = pose(p, clampPitch(p, [foot[0], aim, foot[2]]), lens); }
  else { const f = FR.B, top = foot[1] + H0, q = clearestRot(r => frameOn(foot, top, foot[1], f.yT, f.yT + f.h, rotY(faceDir, r), foot[1] + H0 * .62, f.lens), S, geo, [32, -32, 55, -55, 0, 80, -80]); out.B = pose(q.position, q.target, f.lens); }   // sits back: the environment plane behind
  // C: low-angle hero: lens 24, camera 0.7 above the ground, the whole body, tilt up ≤ +35°
  if (!big) { const f = FR.C, q = clearestRot(r => frameOn(foot, foot[1] + H0, foot[1], f.yT, f.yT + f.h, rotY(faceDir, r), groundAt(row) + 1.8, f.lens), S, geo, [-24, 24, -50, 50, 0, 75, -75]); out.C = pose(q.position, q.target, f.lens); }
  else { const lens = 24, vis = H0 * 1.25, dir = rotY(faceDir, -24); let d = vis / (2 * tanH(lens)) * .8; const aim = foot[1] + H0 * .62, ch = groundAt(row) + .7;
    if (big) d = Math.max(d, (aim - ch) / Math.tan(30 * D2R));   // the Deer: tilt ≤ 30° at the aim point (+35° max at the eyes)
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
    const hmax = Math.max(...M.map(x => x.h ?? x.H)), d = Math.max(spread / (2 * tanH(lens) * ASP), hmax * 1.15 / (2 * tanH(lens))), p = add([cen[0], 0, cen[2]], scl(rotY(dir, 12), d));
    p[1] = g0 + (hmax > 12 ? 4.5 : 3.4); out.F = pose(p, clampPitch(p, [cen[0], g0 + Math.min(hmax * .5, 6), cen[2]]), lens); }
  return custom(clampAll(out, row), row, geo, anchors, eyesK);
}
// row.custom {type: pose}: an authored candidate (crane, rhyme, reveal). A pose may be absolute {position, target, lens} or aimed {aimOf: actor, at: 'feet' | 'eyes', d, h ('eyes' = eye level), rot°, lens}
function custom(out, row, geo = {}, anchors = {}, eyesK = {}) { for (const [k, P] of Object.entries(row.custom ?? {})) { let q = P;
    if (P.aimOf) { const A = subjectOf(P.aimOf, geo, anchors, eyesK); if (!A) continue; const aim = P.at === 'feet' ? [A.foot[0], A.foot[1] + A.h * .045, A.foot[2]] : A.eyes, c = add([A.foot[0], 0, A.foot[2]], scl(rotY(A.face, P.rot ?? 0), P.d));
      c[1] = P.h === 'eyes' ? A.eyes[1] : (row.g ?? 0) + P.h; q = {...P, position: c, target: aim}; }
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
const shotOf = (id, frames, p, o = {}) => ({id, frames, move: 'push', size: o.size ?? 'medium', from: {position: p.position, target: p.target, fov: r3(p.fov ?? lensFov(p.lens))}, to: {position: p.position, target: p.target, fov: r3(p.fov ?? lensFov(p.lens))}, see: [], ...(o.hookLight ? {hookLight: true} : {}), ...(o.look ? {look: o.look} : {})});
function specWith(base, rows, posesOf) {   // one static shot per candidate frame (rows: f0 … frame … frame+5 … f1); every frame of the episode covered
  const shots = []; let f = 0; const SZ = {A: 'wide', B: 'medium', C: 'medium', D: 'medium', E: 'insert', F: 'medium'};
  for (const r of rows) { if (r.f0 !== f) throw Error(`row ${r.row}: frames not contiguous (${r.f0} ≠ ${f})`); const P = posesOf(r), o = {hookLight: r.hookLight, look: r.look}, first = P.A ?? Object.values(P)[0];
    if (r.frame > r.f0) shots.push(shotOf(`p${r.row}_pre`, r.frame - r.f0, first, o));
    TYPES.forEach(t => shots.push(shotOf(`p${r.row}${t}`, 1, P[t] ?? first, {...o, size: SZ[t], ...(P[t]?.look ? {look: P[t].look} : {})})));
    if (r.f1 > r.frame + 6) shots.push(shotOf(`p${r.row}_post`, r.f1 - r.frame - 6, first, o)); f = r.f1; }
  const {shots: _s, ...rest} = base; return {...rest, shots, note: 'SHOT PICKER candidate spec (scripts/v2/shotpick.js): static single-frame candidates, not an episode'}; }
async function openSpec(browser, server, file) {
  const page = await browser.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(file)}&aa=1`);
  await page.waitForFunction(() => window.__episode || document.title === 'error', null, {timeout: 600000});
  if (!(await page.evaluate(() => !!window.__episode))) throw Error(file + ': ' + errs.join('; ')); return page; }
const GEO = ([f, names]) => { const E = window.__episode; E.renderFrame(f, 54, 96); const roots = E.castRoots(), out = {};
  for (const n of names) { const r = roots[n]; if (!r) continue; let vis = true; for (let p = r; p; p = p.parent) if (!p.visible) vis = false; if (!vis) { out[n] = {visible: false}; continue; }
    r.updateWorldMatrix(true, true); let b = null; r.traverseVisible(o => { if (!o.isMesh || o.isSprite || o.isInstancedMesh) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const m = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); b = b ? b.union(m) : m; });
    if (!b) { out[n] = {visible: false}; continue; } const d = r.getWorldDirection(r.position.clone()); out[n] = {visible: true, min: b.min.toArray(), max: b.max.toArray(), fwd: d.toArray()}; } return out; };
const MEASURE = async ([f, w, h, names, deer]) => { const E = window.__episode, L = E.lumaAt(f, w, h), png = document.querySelector('canvas').toDataURL('image/png'), masks = {};
  const stat = m => { let k = 0, s = 0, y0 = h, y1 = -1; const v = [], inner = i => m[i - 1] && m[i + 1] && m[i - w] && m[i + w];   // mean + darkest 5 % over the mask's INNER pixels (edge pixels mix with the background)
    for (let i = w; i < m.length - w; i++) if (m[i] && inner(i)) { k++; s += L[i]; v.push(L[i]); const y = (i / w) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; } v.sort((a, b) => a - b);
    let t0 = h, t1 = -1; for (let i = 0; i < m.length; i++) if (m[i]) { const y = (i / w) | 0; if (y < t0) t0 = y; if (y > t1) t1 = y; }   // raw silhouette rows: head cut / headroom
    return {px: k, area: k / (w * h), lum: k ? s / k : -1, p5: k ? v[Math.floor(k * .05)] : -1, hShare: k ? (y1 - y0 + 1) / h : 0, top: t1 >= 0 ? t0 / h : null, bottom: t1 >= 0 ? (t1 + 1) / h : null}; };
  for (const n of names) { try { masks[n] = stat(E.actorMask(n, w, h)); } catch (e) { masks[n] = {px: 0, err: String(e)}; } }
  if (deer && !masks.DEER) { try { masks.DEER = stat(E.actorMask('DEER', w, h)); } catch (e) {} }
  // nothing within 1.5 studs of the lens: draw only what lies in [0.05, 1.5] studs (sprites / particles / transparent sheets hidden)
  const sc = E.debug.scene, cam = E.debug.camera, rd = E.debug.renderer, hid = []; sc.traverse(o => { if ((o.isSprite || o.isPoints || o.isLine || (o.isMesh && [].concat(o.material).some(m => m && m.transparent)) || o.name === 'nightSky') && o.visible) { hid.push(o); o.visible = false; } });
  let Col = null; sc.traverse(o => { if (!Col && o.isMesh && o.material?.color?.isColor) Col = o.material.color.constructor; });
  const n0 = cam.near, f0 = cam.far, bg = sc.background, fog = sc.fog; cam.near = .05; cam.far = 1.5; cam.updateProjectionMatrix(); sc.background = new Col(0, 0, 0); sc.fog = null; rd.setRenderTarget(null); rd.render(sc, cam);
  const gl = rd.getContext(), px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); let near = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 6) near++;
  cam.far = 3; cam.updateProjectionMatrix(); rd.render(sc, cam); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); let near3 = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 6) near3++;   // the 3-stud check (row overrides)
  cam.near = n0; cam.far = f0; cam.updateProjectionMatrix(); sc.background = bg; sc.fog = fog; for (const o of hid) o.visible = true;
  let gs = 0; for (let i = Math.floor(h * .6) * w; i < w * h; i++) gs += L[i];
  return {png, masks, near: near / (w * h), near3: near3 / (w * h), ground: gs / (w * h - Math.floor(h * .6) * w), L: Array.from(L)}; };

async function main() {
  const RF = arg('rows'); if (!RF) throw Error('--rows <pick-rows.json>');
  const cfg = JSON.parse(readFileSync(RF, 'utf8')), base = JSON.parse(readFileSync(cfg.spec, 'utf8')), OUT = cfg.out, REV = cfg.review, only = arg('only') ? new Set(arg('only').split(',').map(Number)) : null;
  mkdirSync(`${OUT}/cands`, {recursive: true}); const rows = cfg.rows, names = Object.keys(base.cast);
  const server = await startServer(), browser = await launch(); let geo = {}, poses = {};
  try {
    // pass 1: geometry (actor boxes + facing at each row's frame) from a placeholder spec
    const GF = `${OUT}/geo.json`;
    if (existsSync(GF) && argv.includes('--keep')) geo = JSON.parse(readFileSync(GF, 'utf8'));
    else { const sp0 = `${OUT}/spec-geo.json`; writeFileSync(sp0, JSON.stringify(specWith(base, rows, r => ({A: pose([r.c[0], (r.g ?? 0) + 12, r.c[2] + 20], r.c, 24)})))); const page = await openSpec(browser, server, sp0);
      for (const r of rows) geo[r.row] = await page.evaluate(GEO, [r.frame + 1, names]); await page.close(); writeFileSync(GF, JSON.stringify(geo)); }
    for (const r of rows) poses[r.row] = candidates(r, geo[r.row], cfg.anchors, cfg.eyesK);
    // pass 2: every candidate as one static frame (row frame + 0 … 5); --repick: only redo the picks from scores.json
    if (!argv.includes('--repick')) {
    const res = existsSync(`${OUT}/scores.json`) ? JSON.parse(readFileSync(`${OUT}/scores.json`, 'utf8')) : {};
    // one page per spec variant: rows with `look4` render from a spec whose global look (and its BAKE) is that look (dawn rows: the dawn bake)
    for (const vlook of [...new Set(rows.map(r => r.look4 ?? null))]) { const vrows = rows.filter(r => (r.look4 ?? null) === vlook && (!only || only.has(r.row))); if (!vrows.length) continue;
    const sp1 = `${OUT}/spec-cands${vlook ? '-' + vlook : ''}.json`; writeFileSync(sp1, JSON.stringify({...specWith(base, rows, r => poses[r.row]), ...(vlook ? {look4: vlook, hookLook: vlook} : {})})); const page = await openSpec(browser, server, sp1);
    for (const r of vrows) { res[r.row] = {};
      const I0 = subjectOf(r.insert, geo[r.row], cfg.anchors, cfg.eyesK), S0 = subjectOf(r.subject, geo[r.row], cfg.anchors, cfg.eyesK) ?? I0, act = [S0?.actor, I0?.actor].filter(Boolean), S = S0, deerVis = !!geo[r.row].DEER?.visible, people = Object.keys(geo[r.row]).filter(n => n !== 'DEER' && geo[r.row][n]?.visible && (!S || Math.hypot(geo[r.row][n].min[0] - S.foot[0], geo[r.row][n].min[2] - S.foot[2]) < 20));
      for (const [k, t] of TYPES.entries()) { const P = poses[r.row][t], S = t === 'E' && I0 ? I0 : S0;   // E is judged on the insert object if (!P) { res[r.row][t] = {score: 0, why: ['no pose']}; continue; }
        const mm = await page.evaluate(MEASURE, [r.frame + k, W, H, [...new Set([...act, ...people])], deerVis]);
        writeFileSync(`${OUT}/cands/r${String(r.row).padStart(2, '0')}-${t}.png`, Buffer.from(mm.png.split(',')[1], 'base64'));
        let on = false, hShare = 0, lum = -1, face = null;
        if (S?.actor) { const m = mm.masks[S.actor] ?? {px: 0}; on = m.px > 40; hShare = m.hShare ?? 0; lum = m.lum ?? -1;
          if (S.kind === 'face' || S.kind === 'feet') { const q = project(P, S.p); on = on && q.z > 0 && Math.abs(q.x) < .95 && Math.abs(q.y) < .95; hShare = Math.max(hShare * (S.kind === 'face' ? 1 : .5), S.H / (2 * q.z * q.th)); }
          if (S.actor !== 'DEER' || S.kind === 'face') { const toCam = hz(sub(P.position, S.p)); face = (S.face[0] * toCam[0] + S.face[2] * toCam[2]) > .26; } }
        else if (S) { const q = project(P, S.p); on = q.z > 0 && Math.abs(q.x) < .95 && Math.abs(q.y) < .95; hShare = on ? Math.min(1, S.H / (2 * q.z * q.th)) : 0;
          const cx = Math.round((q.x * .5 + .5) * W), cy = Math.round((.5 - q.y * .5) * H), rr = Math.max(4, Math.round(hShare * H * .35)); let s = 0, n = 0;
          for (let y = Math.max(0, cy - rr); y < Math.min(H, cy + rr); y++) for (let x = Math.max(0, cx - rr); x < Math.min(W, cx + rr); x++) { s += mm.L[y * W + x]; n++; } lum = n ? s / n : 0; }
        const pm = people.map(n => mm.masks[n]).filter(m => m?.px > 40), chars = {lum: pm.length ? +(pm.reduce((a, m) => a + m.lum, 0) / pm.length).toFixed(3) : null, p5: pm.length ? +Math.min(...pm.map(m => m.p5)).toFixed(3) : null};
        const backs = people.filter(n => (mm.masks[n]?.area ?? 0) > .015 && n !== S?.actor).filter(n => { const g = geo[r.row][n], c = [(g.min[0] + g.max[0]) / 2, 0, (g.min[2] + g.max[2]) / 2], tc = hz(sub(P.position, c)), f = hz(g.fwd); return f[0] * tc[0] + f[2] * tc[2] < -.25; }).length
          + (S?.actor && S.actor !== 'DEER' && face === false && (mm.masks[S.actor]?.area ?? 0) > .015 ? 1 : 0);
        const sm = S?.actor ? mm.masks[S.actor] : null, person = !!(S?.actor && S.actor !== 'DEER' && sm?.px > 40), headCut = person && S.kind !== 'feet' && sm.top !== null && sm.top <= 1 / H;
        const m = {on, hShare, face, lum, near: mm.near, near3: mm.near3, ground: mm.ground, person, headCut, headroom: person ? sm.top : null, backs, pitch: pitchOf(P), deerArea: mm.masks.DEER?.area ?? 0, deerLum: mm.masks.DEER?.lum ?? 0};
        res[r.row][t] = {...scoreOf(m, t), m: Object.fromEntries(Object.entries(m).map(([a, b]) => [a, typeof b === 'number' ? +b.toFixed(3) : b])), chars, pose: P};
        console.log(`row ${r.row} ${t} ${res[r.row][t].score} ${res[r.row][t].why.join('; ')}`); } }
    await page.close(); } writeFileSync(`${OUT}/scores.json`, JSON.stringify(res, null, 1)); }
    const res = JSON.parse(readFileSync(`${OUT}/scores.json`, 'utf8'));
    // row overrides: `force` (a type), `stops` (a multi-stop pick: [[type, abs time]…], e.g. a crane / a tilt reveal), `override.exclude` + `override.near3` (no geometry within 3 studs)
    for (const r of rows) if (r.override) r.allow = sc => { const L = TYPES.filter(t => !(r.override.exclude ?? []).includes(t) && (!r.override.near3 || (sc[t]?.m?.near3 ?? 1) === 0)); return r.override.want && L.includes(r.override.want) ? [r.override.want] : L; };
    const done = rows.filter(r => res[r.row]), pk = prePick(done, done.map(r => res[r.row])), picks = {};
    done.forEach((r, i) => { const t = pk[i], c = res[r.row][t], st = r.stops ?? [[t, r.t]];
      picks[r.row] = {pick: t, ...(r.stops ? {stops: r.stops.map(x => x[0]).join('→')} : {}), score: c.score, forced: !!r.force, prefer: r.prefer ?? [], best: Math.max(...TYPES.map(u => res[r.row][u]?.score ?? 0)), why: c.why, t: r.t, place: r.place, pose: c.pose,
        flight: st.map(([u, at]) => ({type: 'fixed', at, pose: res[r.row][u].pose, ...(r.subjectFrame ? {subject: r.subjectFrame} : {})}))}; });
    // the picks as a flight spec (one flight shot per row, the chosen poses as `fixed` stops): framecheck input, and the base the animatic re-solve connects
    { const sh = done.map(r => { const at0 = r.f0 / 60, S = subjectOf(r.subject, geo[r.row], cfg.anchors, cfg.eyesK), subj = S?.actor && S.kind === 'actor' ? S.actor : null;
        return {id: `P${String(r.row).padStart(2, '0')}`, at: +at0.toFixed(3), move: 'flight', size: 'medium', loc: r.place, see: subj ? [subj] : [], rows: [`S${String(r.row).padStart(2, '0')}`], ...(r.hookLight ? {hookLight: true} : {}), ...(r.look ? {look: r.look} : {}),
          flight: {stops: picks[r.row].flight.map(f => ({type: 'fixed', t: +Math.max(.1, f.at - at0 + .1).toFixed(3), row: String(r.row), pose: f.pose, ...(subj && f === picks[r.row].flight.at(-1) && 'BCDF'.includes(picks[r.row].pick) ? {subject: subj} : {})}))}}; });
      const {shots: _x, ...rest} = base; writeFileSync(`${OUT}/picks-spec.json`, JSON.stringify({...rest, shots: sh, note: 'SHOT PICKER picks as fixed flight stops (scripts/v2/shotpick.js): framecheck input'})); }
    mkdirSync(REV, {recursive: true}); writeFileSync(`${REV}/picks.json`, JSON.stringify({note: 'SHOT PICKER pre-picks (scripts/v2/shotpick.js): row → candidate (A wide · B front ¾ MS · C low hero · D OTS · E insert · F group); `stop` = the opt-in flight fixed stop (engine/flight.js). Owner reviews picks-N.png and may swap a letter.', picks}, null, 1) + '\n');
    console.log(JSON.stringify({rows: done.length, low: done.filter(r => picks[r.row].best < 7).map(r => `${r.row}:${picks[r.row].best}`), repeats: done.filter((r, i) => i && pk[i] === pk[i - 1]).map(r => r.row)}));
  } finally { await browser.close(); await server.close(); }
}
if (import.meta.url === `file://${process.argv[1]}`) await main();
