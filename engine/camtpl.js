// engine/camtpl.js — tuft 4C camera TEMPLATES (opt-in shot `tpl` under spec camera 'cine'; Brief notes `tpl: <kind> [args]`).
// Pure: no three, no DOM, no clock, no Math.random. The camera is solved EVERY FRAME from the subject's live position + facing:
//   establish | wide | ms | mcu | cu | ecu      an actor (or beast) subject: size band (frame height at the subject = v × its height,
//                                              ecu: vHead × its head height), a 3/4 yaw off its (smoothed) facing, eyes on the upper
//                                              third + lead room (engine/cine.js framingTarget), the whole head in frame and above the
//                                              caption band (cine headBox / fitShift: aim shift, then back off)
//   ots <partner>                              behind the partner's shoulder looking at the subject; both heads in frame
//   two <a> <b>                                square to the a–b line on the side they face; both heads in frame
//   insert <prop>                              the prop fills `fill` of the frame height, from above at `rise`
//   beastHero <beast>                          camera at ≤ kid-eye height (camH), looking up; the beast fills `share` of the frame height
//   beastFace <beast>                          head + eyes fill (frame height = vHead × the beast's head height)
// MOVES ride on top (moveMods): parameter offsets that END on (push, crashZoom, whip, snap, dollyZoom) or are CENTRED on (orbit) or
// START from (drone) the template pose, so the template framing is what the move lands on; track = the live follow itself.
// OCCLUSION (solveShot): rays from every checked head (prop / beast head) to the camera (ctx.clear) + a camera clearance test (ctx.free)
// on sampled times of the whole shot; the camera swings around the subject in 15° steps, then pulls in, until all samples are clear
// (one swing / pull per shot: no pops); a per-frame safety pulls in further if a frame between samples is still blocked.
// ctx: {fps, aspect, subjectAt(name, lt) → {eyes, headH, H, foot: [x,y,z], face: [x,z], body?: [torso centre, shoulder, shoulder]} | null, propAt(name, lt) → {centre, H} | null,
//       groundAt(x, z), clear(from, to, ignore[]) → bool, free(p) → bool, cacheKey}
import {lensFov, aimAt, framingTarget, headBox, fitShift, project, FIT} from './cine.js';
const FIT_UP = FIT.headUp;
import {EASE, CRASH, SNAP_FRAMES} from './camera.js';

export const KINDS = ['establish', 'wide', 'ms', 'mcu', 'cu', 'ecu', 'ots', 'two', 'insert', 'beastHero', 'beastFace'];
export const TPL = {
  establish: {lens: 24, v: 6.5, yaw: 35, rise: 14},   // v: frame height at the subject ÷ its height; yaw: degrees off its facing; rise: camera elevation seen from the head (deg)
  wide: {lens: 24, v: 2.3, yaw: 28, rise: 4},
  ms: {lens: 35, v: 1.05, yaw: 24, rise: 0},
  mcu: {lens: 50, v: .85, yaw: 22, rise: 0},
  cu: {lens: 85, v: .65, yaw: 20, rise: 0},
  ecu: {lens: 85, vHead: 1.9, yaw: 14, rise: 0},
  ots: {lens: 35, back: 3, side: 1.2, drop: .25},   // back: studs beyond the partner's head on the subject → partner line; side: off its shoulder; drop: below its eyes (× head height)
  two: {lens: 35, yaw: 0, rise: 2, pad: 1.35, v: 1.1},
  insert: {lens: 50, fill: .45, yaw: 20, rise: 22},
  beastHero: {lens: 24, share: .55, minShare: .45, camH: 1.4, yaw: 40, yaws: [40, 30, 20], push: .1},   // 4C-2: ¾ (yaw 40°), silhouette share .45–.65 (aim .55); camH: studs above the ground (≤ kid-eye); push: a shorter travel
  beastFace: {lens: 35, vHead: 2.4, yaw: 0, drop: .1, eyeShare: .58, eyeY: .1}};   // 4C-2: eyeShare = combined eye width / frame width (gate ≥ .45); eyeY: eyes' NDC height
export const SEARCH = {swing: 15, maxSwing: 180, pulls: [1, .8, .64, .5, .4], samples: 7, step: .4, safety: 5, safetyK: .85, smoothFace: .5, headOut: .6};
const D = Math.PI / 180, clamp01 = x => Math.min(1, Math.max(0, x)), add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = a => Math.hypot(a[0], a[1], a[2]), tanK = (fov, k) => 2 / D * Math.atan(Math.tan(fov * D / 2) * k);
export const durOf = (shot, fps = 30) => shot.duration ?? (shot.frames ?? 60) / fps;
export const sideOf = shot => shot.tpl?.side ?? ([...String(shot.id ?? '')].reduce((s, c) => s + c.charCodeAt(0), 0) % 2 ? 1 : -1);
// parse a Brief notes value: "ots juni" | "two juni hero" | "beastHero tuft" | "cu" → {kind, ...} (throws on a bad token)
export function parseTpl(s) {
  const w = String(s).trim().split(/\s+/), kind = w[0];
  if (!KINDS.includes(kind)) throw Error(`tpl: "${kind}" is not a template (${KINDS.join(' | ')})`);
  const need = {ots: 1, two: 2, insert: 1, beastHero: 1, beastFace: 1}[kind] ?? 0;
  if (w.length - 1 < need) throw Error(`tpl: ${kind} needs ${need} name${need > 1 ? 's' : ''}`);
  if (kind === 'ots') return {kind, partner: w[1].toLowerCase()};
  if (kind === 'two') return {kind, a: w[1].toLowerCase(), b: w[2].toLowerCase()};
  if (kind === 'insert') return {kind, prop: w[1]};
  if (kind === 'beastHero' || kind === 'beastFace') return {kind, beast: w[1].toLowerCase()};
  return w[1] ? {kind, who: w[1].toLowerCase()} : {kind};
}
// the template's subject names: the framed one first, then every head that must stay in frame and unoccluded
export function namesOf(shot) {
  const t = shot.tpl; if (t.kind === 'two') return {main: t.a, heads: [t.a, t.b]};
  if (t.kind === 'ots') return {main: t.who ?? shot.subject, heads: [t.who ?? shot.subject], inFrame: [t.partner]};
  if (t.kind === 'beastHero' || t.kind === 'beastFace') return {main: t.beast, heads: [t.beast]};
  if (t.kind === 'insert') return {main: null, prop: t.prop, heads: []};
  return {main: t.who ?? shot.subject, heads: [t.who ?? shot.subject]};
}
// the move as offsets on the template parameters: dist (×), yaw (deg), up (studs), fovK (× tan(fov/2))
export function moveMods(shot, lt, fps = 30) {
  const dur = durOf(shot, fps), u = clamp01(lt / Math.max(1e-6, dur)), e = EASE.inOutCubic(u), m = {dist: 1, yaw: 0, up: 0, fovK: 1};
  switch (shot.move) {
    case 'push': case 'lowAuthority': { const k = TPL[shot.tpl?.kind]?.push ?? .2; m.dist = 1 + k - k * e; break; }
    case 'pull': m.dist = 1 + (TPL[shot.tpl?.kind]?.push ?? .2) * e; break;
    case 'orbit': m.yaw = (shot.tpl?.orbit ?? 30) * (e - .5); break;
    case 'crashZoom': { const k = clamp01((lt - (shot.zoomAt ?? 0)) * fps / CRASH.frames); m.fovK = 1.7 - .7 * EASE.outCubic(k); break; }
    case 'whip': m.yaw = 70 * (1 - EASE.outCubic(clamp01(lt / .3))); break;
    case 'snap': m.dist = 1 + .5 * (1 - clamp01(lt * fps / SNAP_FRAMES)); break;
    case 'dollyZoom': m.dist = 1.6 - .6 * e; m.fovK = 1 / m.dist; break;   // the subject keeps its size, the background stretches
    case 'drone': case 'crane': m.up = 5 * e; m.dist = 1 + .35 * e; m.yaw = shot.move === 'drone' ? 25 * e : 0; break;
    default: break;   // track / gamecam / static: the live template (track = it follows the subject)
  }
  return m;
}
const yawOfFace = f => Math.atan2(f[0], f[1]) / D;
// facing averaged over ±smoothFace s (unit [x, z]); the yaw of a walking subject turns smoothly, not per frame
export function smoothFace(ctx, name, lt, dur) {
  let x = 0, z = 0; for (let k = -2; k <= 2; k++) { const s = ctx.subjectAt(name, Math.min(dur, Math.max(0, lt + k * SEARCH.smoothFace / 2))); if (s?.face) { x += s.face[0]; z += s.face[1]; } }
  const l = Math.hypot(x, z); return l > 1e-6 ? [x / l, z / l] : [0, 1];
}
const ground = (ctx, p, h = .3) => { const g = ctx.groundAt?.(p[0], p[2]) ?? 0; return p[1] < g + h ? [p[0], g + h, p[2]] : p; };
// place the camera at yaw (deg, the direction FROM the subject), horizontal distance dh, height y, then aim + head fit
function fitHeads(pos, target, fov, heads, aspect, pivot, maxBack = 10) {
  for (let n = 0; n <= maxBack; n++) {
    let ok = false;
    for (let i = 0; i < 4; i++) {
      const cam = {position: pos, target, fov}, boxes = heads.map(h => headBox(cam, h.eyes, h.headH, aspect)); if (boxes.some(b => !b)) break;
      const sh = fitShift(boxes); if (Math.abs(sh.x) < 1e-4 && Math.abs(sh.y) < 1e-4) { ok = sh.ok; break; }
      const a = project(cam, pivot, aspect); target = aimAt(pos, pivot, a.x + sh.x, a.y + sh.y, fov, aspect);
    }
    if (ok) return {pos, target, ok: true, back: n};
    pos = add(pivot, scl(sub(pos, pivot), 1.07)); target = add(pivot, scl(sub(target, pivot), 1.07));
  }
  return {pos, target, ok: false, back: maxBack};
}
// beastHero: the share of the frame height between the beast's feet and top from a low camera at horizontal distance dh
export function heroShare(foot, top, yawDeg, dh, camY, fov, aspect) {
  const pos = [foot[0] + Math.sin(yawDeg * D) * dh, camY, foot[2] + Math.cos(yawDeg * D) * dh], mid = [foot[0], (foot[1] + top) / 2, foot[2]], tg = aimAt(pos, mid, 0, 0, fov, aspect), cam = {position: pos, target: tg, fov};
  const a = project(cam, [foot[0], top, foot[2]], aspect), b = project(cam, foot, aspect); return {share: (a.y - b.y) / 2, pos, target: tg};
}
// the pose for one frame given the shot's swing / pull: {position, target, fov, ok (heads fit)}
export function solvePose(shot, lt, ctx, P = {swing: 0, pull: 1}) {
  const t = shot.tpl, K = TPL[t.kind], fps = ctx.fps ?? 30, dur = durOf(shot, fps), aspect = ctx.aspect ?? 9 / 16, mv = moveMods(shot, lt, fps), nm = namesOf(shot), side = sideOf(shot);
  const fov0 = lensFov(K.lens), fov = tanK(fov0, mv.fovK);
  if (t.kind === 'insert') {
    const pr = ctx.propAt(t.prop, lt); if (!pr) return null;
    const yaw = (t.yaw ?? 0) + side * K.yaw + P.swing + mv.yaw, d = pr.H / (K.fill * 2 * Math.tan(fov0 * D / 2)) * P.pull * mv.dist, dh = d * Math.cos(K.rise * D);
    const pos = ground(ctx, [pr.centre[0] + Math.sin(yaw * D) * dh, pr.centre[1] + d * Math.sin(K.rise * D) + mv.up, pr.centre[2] + Math.cos(yaw * D) * dh]);
    return {position: pos, target: aimAt(pos, pr.centre, 0, 0, fov, aspect), fov, ok: true, check: [{p: pr.centre, r: .3 * pr.H, ignore: []}]};
  }
  if (t.kind === 'two') {   // 4C-2: the pair may touch (a hug): each ignores both, only others block
    const A = ctx.subjectAt(t.a, lt), B = ctx.subjectAt(t.b, lt); if (!A || !B) return null;
    const mid = scl(add(A.eyes, B.eyes), .5), ax = [B.eyes[0] - A.eyes[0], B.eyes[2] - A.eyes[2]], al = Math.hypot(...ax) || 1, n = [-ax[1] / al, ax[0] / al];
    const fA = smoothFace(ctx, t.a, lt, dur), fB = smoothFace(ctx, t.b, lt, dur), s = Math.sign(n[0] * (fA[0] + fB[0]) + n[1] * (fA[1] + fB[1])) || side;
    const yaw = yawOfFace([n[0] * s, n[1] * s]) + K.yaw + P.swing + mv.yaw, H = Math.max(A.H, B.H), tx = Math.tan(fov0 * D / 2) * aspect;
    const d = Math.max((al + 1.5 * Math.max(A.headH, B.headH)) * K.pad / (2 * tx), K.v * H / (2 * Math.tan(fov0 * D / 2))) * P.pull * mv.dist, dh = d * Math.cos(K.rise * D);
    const pos = ground(ctx, [mid[0] + Math.sin(yaw * D) * dh, mid[1] + d * Math.sin(K.rise * D) + mv.up, mid[2] + Math.cos(yaw * D) * dh]);
    const f = fitHeads(pos, aimAt(pos, mid, 0, 1 - 2 / 3, fov, aspect), fov, [A, B], aspect, mid);
    return {position: f.pos, target: f.target, fov, ok: f.ok, check: [{p: A.eyes, r: SEARCH.headOut * A.headH, ignore: [t.a, t.b], body: A.body}, {p: B.eyes, r: SEARCH.headOut * B.headH, ignore: [t.a, t.b], body: B.body}], heads: [A, B]};
  }
  if (t.kind === 'ots') {
    const S = ctx.subjectAt(nm.main, lt), Pn = ctx.subjectAt(t.partner, lt); if (!S || !Pn) return null;
    const u0 = [Pn.eyes[0] - S.eyes[0], Pn.eyes[2] - S.eyes[2]], ul = Math.hypot(...u0) || 1, u = [u0[0] / ul, u0[1] / ul], r = [-u[1], u[0]], yawOff = (P.swing + mv.yaw) * D;
    const cu = [u[0] * Math.cos(yawOff) + r[0] * Math.sin(yawOff), u[1] * Math.cos(yawOff) + r[1] * Math.sin(yawOff)], cr = [-cu[1], cu[0]], dS = (ul + K.back) * P.pull * mv.dist;   // the camera swings around the SUBJECT
    const pos = ground(ctx, [S.eyes[0] + cu[0] * dS + cr[0] * side * K.side, Pn.eyes[1] - K.drop * Pn.headH + mv.up, S.eyes[2] + cu[1] * dS + cr[1] * side * K.side]);
    const ft = framingTarget({position: pos, target: S.eyes, fov}, S.eyes, null, S.headH, aspect, side > 0 ? 'left' : 'right');
    const f = fitHeads(pos, aimAt(pos, S.eyes, ft.xn, ft.yn, fov, aspect), fov, [S, Pn], aspect, S.eyes);
    return {position: f.pos, target: f.target, fov, ok: f.ok, check: [{p: S.eyes, r: SEARCH.headOut * S.headH, ignore: [nm.main], body: S.body}], heads: [S, Pn]};
  }
  const S = ctx.subjectAt(nm.main, lt); if (!S) return null;
  const face = smoothFace(ctx, nm.main, lt, dur), yaw = yawOfFace(face) + side * (K.yaw ?? 0) + P.swing + mv.yaw;
  if (t.kind === 'beastHero') {   // 4C-2: "see the whole beast, heroically": ¾, low, the whole silhouette (+ head box, + mouth and 40 % of a breath jet) in frame
    const B = S.box ?? {min: [S.foot[0] - S.H / 3, S.foot[1], S.foot[2] - S.H / 3], max: [S.foot[0] + S.H / 3, S.foot[1] + S.H, S.foot[2] + S.H / 3]};
    const C = [(B.min[0] + B.max[0]) / 2, (B.min[1] + B.max[1]) / 2, (B.min[2] + B.max[2]) / 2], hw = Math.hypot(B.max[0] - B.min[0], B.max[2] - B.min[2]) / 2;
    const corners = S.pts ?? [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? B.max[0] : B.min[0], i & 2 ? B.max[1] : B.min[1], i & 4 ? B.max[2] : B.min[2]]), hh = S.headH * .6;   // the silhouette: posed vertices (else the box)
    const extra = [...[-1, 1].flatMap(a => [-1, 1].map(b => [S.eyes[0] + a * hh, S.eyes[1] + b * hh, S.eyes[2]])), ...(S.jet ? [S.jet.from, add(S.jet.from, scl(S.jet.dir, .4 * S.jet.reach))] : [])], all = [...corners, ...extra];
    const solveAt = yaw => { const at = dh => { const gy = ctx.groundAt?.(C[0] + Math.sin(yaw * D) * dh, C[2] + Math.cos(yaw * D) * dh) ?? B.min[1], pos = [C[0] + Math.sin(yaw * D) * dh, gy + K.camH + mv.up, C[2] + Math.cos(yaw * D) * dh];
      let tg = aimAt(pos, C, 0, 0, fov, aspect);
      for (let i = 0; i < 3; i++) { const cam = {position: pos, target: tg, fov}, q = all.map(p => project(cam, p, aspect)); if (q.some(v => v.z <= .05)) break;
        const xs = q.map(v => v.x), ys = q.map(v => v.y), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, a = project(cam, C, aspect); tg = aimAt(pos, C, a.x - cx, a.y - cy, fov, aspect); }
      let cam = {position: pos, target: tg, fov}; const head = project(cam, S.eyes, aspect), lowY = Math.min(...all.map(p => project(cam, p, aspect).y));
      if (head.y < 1 / 3 && lowY > -.94) { const a = project(cam, C, aspect), dy = Math.min(1 / 3 - head.y, lowY + .94); tg = aimAt(pos, C, a.x, a.y + dy, fov, aspect); cam = {position: pos, target: tg, fov}; }   // the head into the upper third
      const qc = corners.map(p => project(cam, p, aspect)), qa = all.map(p => project(cam, p, aspect));
      return {pos, tg, share: (Math.max(...qc.map(v => v.y)) - Math.min(...qc.map(v => v.y))) / 2, fit: qa.every(v => v.z > .05 && Math.abs(v.x) <= .94 && Math.abs(v.y) <= .94), headY: project(cam, S.eyes, aspect).y}; };
    let lo = hw + 1, hi = 3000; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (at(m).share > K.share) lo = m; else hi = m; }
    let dh = Math.max(hw + 1, (lo + hi) / 2 * P.pull * mv.dist), r = at(dh); for (let i = 0; i < 12 && !r.fit && r.share > K.minShare; i++) r = at(dh *= 1.06); return r; };
    let r = null; for (const yo of K.yaws) { const q = solveAt(yawOfFace(face) + side * yo + P.swing + mv.yaw); if (!r || (q.fit && q.share >= K.minShare && !(r.fit && r.share >= K.minShare))) r = q; if (r.fit && r.share >= K.minShare) break; }   // ¾ first; flatter only if the silhouette (+ jet) does not fit
    return {position: r.pos, target: r.tg, fov, ok: r.fit, share: r.share, headY: r.headY, check: [{p: S.eyes, r: SEARCH.headOut * S.headH, ignore: [nm.main]}], heads: []};
  }
  if (t.kind === 'beastFace' && S.eyesL?.length >= 2) {   // 4C-2: "eyes fill the screen": on the head's forward axis, both eyes centred, their combined width = eyeShare of the frame width
    const e0 = S.eyesL[0], e1 = S.eyesL[1], mid = scl(add(e0.p, e1.p), .5), span = len(sub(e0.p, e1.p)) + (e0.w + e1.w) / 2, f0 = [Math.sin(yaw * D), 0, Math.cos(yaw * D)];
    const d = span / (2 * K.eyeShare * Math.tan(fov0 * D / 2) * aspect) * P.pull * mv.dist, pos = ground(ctx, add(mid, add(scl(f0, d), [0, mv.up, 0])));
    return {position: pos, target: aimAt(pos, mid, 0, K.eyeY, fov, aspect), fov, ok: true, check: [{p: mid, r: .5 * Math.min(e0.w, e1.w), ignore: [nm.main]}], heads: []};
  }
  const Hf = K.vHead ? K.vHead * S.headH : K.v * S.H, d = Hf / (2 * Math.tan(fov0 * D / 2)) * P.pull * mv.dist, rise = (K.rise ?? 0) * D, dh = d * Math.cos(rise);
  const y = t.kind === 'beastFace' ? S.eyes[1] - K.drop * S.headH : S.eyes[1] + d * Math.sin(rise);
  const pos = ground(ctx, [S.eyes[0] + Math.sin(yaw * D) * dh, y + mv.up, S.eyes[2] + Math.cos(yaw * D) * dh]);
  const ft = framingTarget({position: pos, target: S.eyes, fov}, S.eyes, face, S.headH, aspect, null);
  const f = fitHeads(pos, aimAt(pos, S.eyes, ft.xn, ft.yn, fov, aspect), fov, [S], aspect, S.eyes);
  return {position: f.pos, target: f.target, fov, ok: f.ok, check: [{p: S.eyes, r: SEARCH.headOut * S.headH, ignore: [nm.main], body: S.body}], heads: [S]};
}
// fearbell pass 2 (owner A1, opt-in: format 7 shot.faceAim / template ctx.faceAim): FACE-AIMED close framing for cu / mcu / two / ots.
// The face centre sits on the upper-third line, the head's top (hair / hat included) 8–12 % below the frame top (aim 10 %): the authored
// camera POSITION is kept, the aim is re-solved and the fov (zoom) bisected; every head stays inside the width. Never crops a head (only ecu may).
export const FACE_AIM = {kinds: ['cu', 'mcu', 'two', 'ots', 'close'], eyeLine: 1 / 3, headroom: [.08, .12], aim: .10, fov: [6, 100], xMax: .9, xKeep: .5};
export const headroomOf = (cam, heads, aspect) => Math.min(...heads.map(h => (1 - project(cam, h.top, aspect).y) / 2));
// heads: [{c: face centre [x, y, z], top: the head's highest point [x, y, z], r?: half-width (studs)}]; cam {position, target, fov}
export function faceAim(cam, heads, aspect = 9 / 16, o = {}) {
  const K = {...FACE_AIM, ...o}, F = scl(heads.reduce((a, h) => add(a, h.c), [0, 0, 0]), 1 / heads.length), p0 = project(cam, F, aspect);
  let xn = p0.z > 0 ? Math.max(-K.xKeep, Math.min(K.xKeep, p0.x)) : 0; const yn = 1 - 2 * K.eyeLine, pos = cam.position;
  const at = fov => { const target = aimAt(pos, F, xn, yn, fov, aspect), c = {position: pos, target, fov}; const xs = heads.flatMap(h => { const r = h.r ?? .7 * len(sub(h.top, h.c)); const q = project(c, h.c, aspect), k = r / (q.z * Math.tan(fov * D / 2) * aspect); return [q.x - k, q.x + k]; });
    return {c, head: headroomOf(c, heads, aspect), fits: xs.every(x => Math.abs(x) <= K.xMax)}; };
  const solveFov = () => { let lo = K.fov[0], hi = K.fov[1]; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (at(m).head < K.aim) lo = m; else hi = m; } return (lo + hi) / 2; };   // headroom grows with the fov
  let fov = solveFov(), r = at(fov); if (!r.fits && xn !== 0) { xn = 0; fov = solveFov(); r = at(fov); }   /* an off-centre face that does not fit the width is centred before the lens widens */
  for (let i = 0; i < 40 && !r.fits && fov < K.fov[1]; i++) r = at(fov = Math.min(K.fov[1], fov * 1.04));   // two heads: widen until both fit the width
  if (r.head > K.headroom[1]) { let a = yn, b = .95; for (let i = 0; i < 40; i++) { const m = (a + b) / 2, t2 = aimAt(pos, F, xn, m, fov, aspect), h = headroomOf({position: pos, target: t2, fov}, heads, aspect); if (h > K.aim) a = m; else b = m; }   // widened (two heads): the faces rise above the third line until the headroom is back at the aim
    const t2 = aimAt(pos, F, xn, (a + b) / 2, fov, aspect); r = {...r, c: {position: pos, target: t2, fov}, head: headroomOf({position: pos, target: t2, fov}, heads, aspect)}; }
  return {position: pos, target: r.c.target, fov: +fov.toFixed(3), headroom: +r.head.toFixed(4), ok: r.head >= K.headroom[0] - 1e-3 && r.head <= K.headroom[1] + 1e-3 && r.fits};
}
// the head's centre + 4 points at ±HEAD5 r across the view (camera right / up): a half-hidden face is occluded
export const HEAD5 = .8;
export function headPoints(c, cam, r) {
  const f = sub(cam, c), l = len(f) || 1, fn = scl(f, 1 / l); let rt = [fn[2], 0, -fn[0]]; const rl = Math.hypot(rt[0], rt[2]) || 1; rt = [rt[0] / rl, 0, rt[2] / rl];
  const up = [fn[1] * rt[2] - fn[2] * rt[1], fn[2] * rt[0] - fn[0] * rt[2], fn[0] * rt[1] - fn[1] * rt[0]], k = HEAD5 * r;
  return [c, add(c, scl(rt, k)), add(c, scl(rt, -k)), add(c, scl(up, k)), add(c, scl(up, -k))]; }
// every checked head (5 points) sees the camera and the camera is clear of geometry
export function poseClear(pose, ctx) {
  if (!pose) return false; if (ctx.free && !ctx.free(pose.position)) return false;
  const cam = {position: pose.position, target: pose.target, fov: pose.fov}, aspect = ctx.aspect ?? 9 / 16;
  for (const c of pose.check ?? []) {
    if (len(sub(pose.position, c.p)) <= c.r) return false;
    for (const p of headPoints(c.p, pose.position, c.r)) if (!ctx.clear(p, pose.position, c.ignore)) return false;   // 4C-2: from the point itself (own rig ignored): a chair through the head plane blocks
    for (const p of c.body ?? []) { const q = project(cam, p, aspect); if (q.z <= 0 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue; if (!ctx.clear(p, pose.position, c.ignore)) return false; }   // torso centre + shoulders, when on screen
  }
  return true;
}
export const swings = () => { const s = [0]; for (let a = SEARCH.swing; a <= SEARCH.maxSwing; a += SEARCH.swing) { s.push(a); if (a < SEARCH.maxSwing) s.push(-a); } return s; };
export const sampleTimes = (shot, fps = 30) => { const dur = durOf(shot, fps), n = Math.max(2, Math.min(SEARCH.samples, Math.ceil(dur / SEARCH.step) + 1)); return Array.from({length: n}, (_, i) => dur * i / (n - 1) * .999); };
const MEMO = new Map();
// one swing / pull for the whole shot: the first (smallest swing, then least pull-in) clear on every sampled time
export function solveShot(shot, ctx) {
  const key = ctx.cacheKey; if (key && MEMO.has(key)) return MEMO.get(key);
  const ts = sampleTimes(shot, ctx.fps ?? 30); let best = {swing: 0, pull: 1, clear: -1};
  ctx.beginSamples?.();
  outer: for (const pull of SEARCH.pulls) for (const swing of swings()) {
    let n = 0; for (const lt of ts) { ctx.atTime?.(lt); const ps = solvePose(shot, lt, ctx, {swing, pull}); if (ps?.ok && poseClear(ps, ctx)) n++; else break; }   // heads fit AND seen
    if (n > best.clear) best = {swing, pull, clear: n}; if (n === ts.length) break outer;
  }
  ctx.endSamples?.();
  const r = {swing: best.swing, pull: best.pull, clearFrac: best.clear / ts.length, samples: ts.length}; if (key) MEMO.set(key, r); return r;
}
export const clearMemo = () => MEMO.clear();
// the camera for a shot at local time lt → {position, target, fov, roll, noise, tpl: {swing, pull, safety, ok}}
export function sampleTpl(shot, lt, ctx) {
  const P = solveShot(shot, ctx); let pose = solvePose(shot, lt, ctx, P), k = 0;
  while (pose && k < SEARCH.safety && !poseClear(pose, ctx)) { k++; pose = solvePose(shot, lt, ctx, {...P, pull: P.pull * SEARCH.safetyK ** k}); }
  if (!pose) return null;
  if (ctx.faceAim && FACE_AIM.kinds.includes(shot.tpl.kind) && pose.heads?.length) { const fa = faceAim(pose, pose.heads.map(h => ({c: h.eyes, top: add(h.eyes, [0, FIT_UP * h.headH, 0])})), ctx.aspect ?? 9 / 16); pose = {...pose, target: fa.target, fov: fa.fov}; }   // A1 (opt-in)
  return {position: pose.position, target: pose.target, fov: pose.fov, roll: 0, noise: [0, 0, 0], lens: TPL[shot.tpl.kind].lens, tpl: {kind: shot.tpl.kind, swing: P.swing, pull: P.pull, safety: k, ok: pose.ok, share: pose.share ?? null, clear: poseClear(pose, ctx)}};
}

// ==== S2 CAMERA: the SHOT PALETTE (owner 2026-12-03, docs/STUDY_VOLZE.md §3 C1–C6, §8 V4, §10 D2) ===================================
// Opt-in and additive: the templates above are untouched. Every palette pose is SOLVED from subject / anchor positions (never typed
// coordinates) and judged by the same pure numbers the S2 framecheck reports (paletteMeasure + paletteJudge). Bands are the spec; never loosen.
//   volzeCU      head + shoulders + upper chest: face (head top → chin) 30–40 % of the frame height, eyes on the upper-third line (±3 %),
//                face centred ±10 %, a 3/4 turn (25–50° between the face and the lens), ≥ 2 depth layers behind (in frame), shallow DOF
//   ecu          eyes / face / object fills ≥ 60 % of the frame (its larger side)
//   highDrone    55–70° down, the anchor object in the upper third, the subject readable (whole body inside, ≥ 3.5 % of the height)
//   topDown      90° down (patterns only): the whole pattern inside, screen-up = the bearing
//   dronePass    a moving pass over rooftops / a crowd: clearance above every roof under the path, 25–45° down, never a dead frame
//   throughObject the lens passes between two foreground objects (gap ≥ 2 × the lens clearance) on its way to the subject
//   superWide    the crowd sea: sky ≤ 30 % (above-horizon share, an upper bound of the sky), the subject's full figure in the bottom third,
//                not cut by an edge, the anchor (Hall) whole above it
//   whip         a motion-blurred pan between two places, 0.25–0.40 s
// scene descriptor (all world points): subject {foot, top (head top), chin, eyes, face: [x, z] facing, headW, H}; anchor {min, max} box;
// layers [{name, p}] (behind-the-subject features); pattern {centre, r}; roofs [{min, max}] (dronePass); crowd [[x, y, z]] (counted in frame).
export const PALETTE_KINDS = ['volzeCU', 'ecu', 'highDrone', 'topDown', 'dronePass', 'throughObject', 'superWide', 'whip'];
export const PALETTE = {
  volzeCU: {lens: 50, face: [.30, .40], faceAim: .37, eyeLine: 1 / 3, eyeTol: .03, centre: .10, turn: [25, 50], turnAim: 35, rise: -4, layers: 2, layerGap: 3, layerSep: 1.3, dof: [.5, 1], dofAim: .8},
  // R2a opt-in KIT framing (subject.kit = the extreme vertices of the hat + propeller + hair): the WHOLE hat + propeller stay in frame, the world shows at both sides, torso (chin → bottom)
  // ≤ 30 %. At 9:16 the approved hat + hair is 112 % of the frame width when the face is 30 % of the height, so the width rule wins and the face lands at ~26 % (band 24–32 %, owner flagged).
  // The eye-line rule does not apply (the hat sits above the eyes).
  volzeCUkit: {face: [.24, .32], width: .96, side: .02, kitTop: [.03, 1], torso: .30, torsoAim: .29},
  ecu: {lens: 85, vHead: 1.9, yaw: 14, rise: 0},
  ots: {lens: 35, back: 3, side: 1.2, drop: .25},   // back: studs beyond the partner's head on the subject → partner line; side: off its shoulder; drop: below its eyes (× head height)
  two: {lens: 35, yaw: 0, rise: 2, pad: 1.35, v: 1.1},
  insert: {lens: 50, fill: .45, yaw: 20, rise: 22},
  beastHero: {lens: 24, share: .55, minShare: .45, camH: 1.4, yaw: 40, yaws: [40, 30, 20], push: .1},   // 4C-2: ¾ (yaw 40°), silhouette share .45–.65 (aim .55); camH: studs above the ground (≤ kid-eye); push: a shorter travel
  beastFace: {lens: 35, vHead: 2.4, yaw: 0, drop: .1, eyeShare: .58, eyeY: .1}};   // 4C-2: eyeShare = combined eye width / frame width (gate ≥ .45); eyeY: eyes' NDC height
export const SEARCH = {swing: 15, maxSwing: 180, pulls: [1, .8, .64, .5, .4], samples: 7, step: .4, safety: 5, safetyK: .85, smoothFace: .5, headOut: .6};
const D = Math.PI / 180, clamp01 = x => Math.min(1, Math.max(0, x)), add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = a => Math.hypot(a[0], a[1], a[2]), tanK = (fov, k) => 2 / D * Math.atan(Math.tan(fov * D / 2) * k);
export const durOf = (shot, fps = 30) => shot.duration ?? (shot.frames ?? 60) / fps;
export const sideOf = shot => shot.tpl?.side ?? ([...String(shot.id ?? '')].reduce((s, c) => s + c.charCodeAt(0), 0) % 2 ? 1 : -1);
// parse a Brief notes value: "ots juni" | "two juni hero" | "beastHero tuft" | "cu" → {kind, ...} (throws on a bad token)
export function parseTpl(s) {
  const w = String(s).trim().split(/\s+/), kind = w[0];
  if (!KINDS.includes(kind)) throw Error(`tpl: "${kind}" is not a template (${KINDS.join(' | ')})`);
  const need = {ots: 1, two: 2, insert: 1, beastHero: 1, beastFace: 1}[kind] ?? 0;
  if (w.length - 1 < need) throw Error(`tpl: ${kind} needs ${need} name${need > 1 ? 's' : ''}`);
  if (kind === 'ots') return {kind, partner: w[1].toLowerCase()};
  if (kind === 'two') return {kind, a: w[1].toLowerCase(), b: w[2].toLowerCase()};
  if (kind === 'insert') return {kind, prop: w[1]};
  if (kind === 'beastHero' || kind === 'beastFace') return {kind, beast: w[1].toLowerCase()};
  return w[1] ? {kind, who: w[1].toLowerCase()} : {kind};
}
// the template's subject names: the framed one first, then every head that must stay in frame and unoccluded
export function namesOf(shot) {
  const t = shot.tpl; if (t.kind === 'two') return {main: t.a, heads: [t.a, t.b]};
  if (t.kind === 'ots') return {main: t.who ?? shot.subject, heads: [t.who ?? shot.subject], inFrame: [t.partner]};
  if (t.kind === 'beastHero' || t.kind === 'beastFace') return {main: t.beast, heads: [t.beast]};
  if (t.kind === 'insert') return {main: null, prop: t.prop, heads: []};
  return {main: t.who ?? shot.subject, heads: [t.who ?? shot.subject]};
}
// the move as offsets on the template parameters: dist (×), yaw (deg), up (studs), fovK (× tan(fov/2))
export function moveMods(shot, lt, fps = 30) {
  const dur = durOf(shot, fps), u = clamp01(lt / Math.max(1e-6, dur)), e = EASE.inOutCubic(u), m = {dist: 1, yaw: 0, up: 0, fovK: 1};
  switch (shot.move) {
    case 'push': case 'lowAuthority': { const k = TPL[shot.tpl?.kind]?.push ?? .2; m.dist = 1 + k - k * e; break; }
    case 'pull': m.dist = 1 + (TPL[shot.tpl?.kind]?.push ?? .2) * e; break;
    case 'orbit': m.yaw = (shot.tpl?.orbit ?? 30) * (e - .5); break;
    case 'crashZoom': { const k = clamp01((lt - (shot.zoomAt ?? 0)) * fps / CRASH.frames); m.fovK = 1.7 - .7 * EASE.outCubic(k); break; }
    case 'whip': m.yaw = 70 * (1 - EASE.outCubic(clamp01(lt / .3))); break;
    case 'snap': m.dist = 1 + .5 * (1 - clamp01(lt * fps / SNAP_FRAMES)); break;
    case 'dollyZoom': m.dist = 1.6 - .6 * e; m.fovK = 1 / m.dist; break;   // the subject keeps its size, the background stretches
    case 'drone': case 'crane': m.up = 5 * e; m.dist = 1 + .35 * e; m.yaw = shot.move === 'drone' ? 25 * e : 0; break;
    default: break;   // track / gamecam / static: the live template (track = it follows the subject)
  }
  return m;
}
const yawOfFace = f => Math.atan2(f[0], f[1]) / D;
// facing averaged over ±smoothFace s (unit [x, z]); the yaw of a walking subject turns smoothly, not per frame
export function smoothFace(ctx, name, lt, dur) {
  let x = 0, z = 0; for (let k = -2; k <= 2; k++) { const s = ctx.subjectAt(name, Math.min(dur, Math.max(0, lt + k * SEARCH.smoothFace / 2))); if (s?.face) { x += s.face[0]; z += s.face[1]; } }
  const l = Math.hypot(x, z); return l > 1e-6 ? [x / l, z / l] : [0, 1];
}
const ground = (ctx, p, h = .3) => { const g = ctx.groundAt?.(p[0], p[2]) ?? 0; return p[1] < g + h ? [p[0], g + h, p[2]] : p; };
// place the camera at yaw (deg, the direction FROM the subject), horizontal distance dh, height y, then aim + head fit
function fitHeads(pos, target, fov, heads, aspect, pivot, maxBack = 10) {
  for (let n = 0; n <= maxBack; n++) {
    let ok = false;
    for (let i = 0; i < 4; i++) {
      const cam = {position: pos, target, fov}, boxes = heads.map(h => headBox(cam, h.eyes, h.headH, aspect)); if (boxes.some(b => !b)) break;
      const sh = fitShift(boxes); if (Math.abs(sh.x) < 1e-4 && Math.abs(sh.y) < 1e-4) { ok = sh.ok; break; }
      const a = project(cam, pivot, aspect); target = aimAt(pos, pivot, a.x + sh.x, a.y + sh.y, fov, aspect);
    }
    if (ok) return {pos, target, ok: true, back: n};
    pos = add(pivot, scl(sub(pos, pivot), 1.07)); target = add(pivot, scl(sub(target, pivot), 1.07));
  }
  return {pos, target, ok: false, back: maxBack};
}
// beastHero: the share of the frame height between the beast's feet and top from a low camera at horizontal distance dh
export function heroShare(foot, top, yawDeg, dh, camY, fov, aspect) {
  const pos = [foot[0] + Math.sin(yawDeg * D) * dh, camY, foot[2] + Math.cos(yawDeg * D) * dh], mid = [foot[0], (foot[1] + top) / 2, foot[2]], tg = aimAt(pos, mid, 0, 0, fov, aspect), cam = {position: pos, target: tg, fov};
  const a = project(cam, [foot[0], top, foot[2]], aspect), b = project(cam, foot, aspect); return {share: (a.y - b.y) / 2, pos, target: tg};
}
// the pose for one frame given the shot's swing / pull: {position, target, fov, ok (heads fit)}
export function solvePose(shot, lt, ctx, P = {swing: 0, pull: 1}) {
  const t = shot.tpl, K = TPL[t.kind], fps = ctx.fps ?? 30, dur = durOf(shot, fps), aspect = ctx.aspect ?? 9 / 16, mv = moveMods(shot, lt, fps), nm = namesOf(shot), side = sideOf(shot);
  const fov0 = lensFov(K.lens), fov = tanK(fov0, mv.fovK);
  if (t.kind === 'insert') {
    const pr = ctx.propAt(t.prop, lt); if (!pr) return null;
    const yaw = (t.yaw ?? 0) + side * K.yaw + P.swing + mv.yaw, d = pr.H / (K.fill * 2 * Math.tan(fov0 * D / 2)) * P.pull * mv.dist, dh = d * Math.cos(K.rise * D);
    const pos = ground(ctx, [pr.centre[0] + Math.sin(yaw * D) * dh, pr.centre[1] + d * Math.sin(K.rise * D) + mv.up, pr.centre[2] + Math.cos(yaw * D) * dh]);
    return {position: pos, target: aimAt(pos, pr.centre, 0, 0, fov, aspect), fov, ok: true, check: [{p: pr.centre, r: .3 * pr.H, ignore: []}]};
  }
  if (t.kind === 'two') {   // 4C-2: the pair may touch (a hug): each ignores both, only others block
    const A = ctx.subjectAt(t.a, lt), B = ctx.subjectAt(t.b, lt); if (!A || !B) return null;
    const mid = scl(add(A.eyes, B.eyes), .5), ax = [B.eyes[0] - A.eyes[0], B.eyes[2] - A.eyes[2]], al = Math.hypot(...ax) || 1, n = [-ax[1] / al, ax[0] / al];
    const fA = smoothFace(ctx, t.a, lt, dur), fB = smoothFace(ctx, t.b, lt, dur), s = Math.sign(n[0] * (fA[0] + fB[0]) + n[1] * (fA[1] + fB[1])) || side;
    const yaw = yawOfFace([n[0] * s, n[1] * s]) + K.yaw + P.swing + mv.yaw, H = Math.max(A.H, B.H), tx = Math.tan(fov0 * D / 2) * aspect;
    const d = Math.max((al + 1.5 * Math.max(A.headH, B.headH)) * K.pad / (2 * tx), K.v * H / (2 * Math.tan(fov0 * D / 2))) * P.pull * mv.dist, dh = d * Math.cos(K.rise * D);
    const pos = ground(ctx, [mid[0] + Math.sin(yaw * D) * dh, mid[1] + d * Math.sin(K.rise * D) + mv.up, mid[2] + Math.cos(yaw * D) * dh]);
    const f = fitHeads(pos, aimAt(pos, mid, 0, 1 - 2 / 3, fov, aspect), fov, [A, B], aspect, mid);
    return {position: f.pos, target: f.target, fov, ok: f.ok, check: [{p: A.eyes, r: SEARCH.headOut * A.headH, ignore: [t.a, t.b], body: A.body}, {p: B.eyes, r: SEARCH.headOut * B.headH, ignore: [t.a, t.b], body: B.body}], heads: [A, B]};
  }
  if (t.kind === 'ots') {
    const S = ctx.subjectAt(nm.main, lt), Pn = ctx.subjectAt(t.partner, lt); if (!S || !Pn) return null;
    const u0 = [Pn.eyes[0] - S.eyes[0], Pn.eyes[2] - S.eyes[2]], ul = Math.hypot(...u0) || 1, u = [u0[0] / ul, u0[1] / ul], r = [-u[1], u[0]], yawOff = (P.swing + mv.yaw) * D;
    const cu = [u[0] * Math.cos(yawOff) + r[0] * Math.sin(yawOff), u[1] * Math.cos(yawOff) + r[1] * Math.sin(yawOff)], cr = [-cu[1], cu[0]], dS = (ul + K.back) * P.pull * mv.dist;   // the camera swings around the SUBJECT
    const pos = ground(ctx, [S.eyes[0] + cu[0] * dS + cr[0] * side * K.side, Pn.eyes[1] - K.drop * Pn.headH + mv.up, S.eyes[2] + cu[1] * dS + cr[1] * side * K.side]);
    const ft = framingTarget({position: pos, target: S.eyes, fov}, S.eyes, null, S.headH, aspect, side > 0 ? 'left' : 'right');
    const f = fitHeads(pos, aimAt(pos, S.eyes, ft.xn, ft.yn, fov, aspect), fov, [S, Pn], aspect, S.eyes);
    return {position: f.pos, target: f.target, fov, ok: f.ok, check: [{p: S.eyes, r: SEARCH.headOut * S.headH, ignore: [nm.main], body: S.body}], heads: [S, Pn]};
  }
  const S = ctx.subjectAt(nm.main, lt); if (!S) return null;
  const face = smoothFace(ctx, nm.main, lt, dur), yaw = yawOfFace(face) + side * (K.yaw ?? 0) + P.swing + mv.yaw;
  if (t.kind === 'beastHero') {   // 4C-2: "see the whole beast, heroically": ¾, low, the whole silhouette (+ head box, + mouth and 40 % of a breath jet) in frame
    const B = S.box ?? {min: [S.foot[0] - S.H / 3, S.foot[1], S.foot[2] - S.H / 3], max: [S.foot[0] + S.H / 3, S.foot[1] + S.H, S.foot[2] + S.H / 3]};
    const C = [(B.min[0] + B.max[0]) / 2, (B.min[1] + B.max[1]) / 2, (B.min[2] + B.max[2]) / 2], hw = Math.hypot(B.max[0] - B.min[0], B.max[2] - B.min[2]) / 2;
    const corners = S.pts ?? [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? B.max[0] : B.min[0], i & 2 ? B.max[1] : B.min[1], i & 4 ? B.max[2] : B.min[2]]), hh = S.headH * .6;   // the silhouette: posed vertices (else the box)
    const extra = [...[-1, 1].flatMap(a => [-1, 1].map(b => [S.eyes[0] + a * hh, S.eyes[1] + b * hh, S.eyes[2]])), ...(S.jet ? [S.jet.from, add(S.jet.from, scl(S.jet.dir, .4 * S.jet.reach))] : [])], all = [...corners, ...extra];
    const solveAt = yaw => { const at = dh => { const gy = ctx.groundAt?.(C[0] + Math.sin(yaw * D) * dh, C[2] + Math.cos(yaw * D) * dh) ?? B.min[1], pos = [C[0] + Math.sin(yaw * D) * dh, gy + K.camH + mv.up, C[2] + Math.cos(yaw * D) * dh];
      let tg = aimAt(pos, C, 0, 0, fov, aspect);
      for (let i = 0; i < 3; i++) { const cam = {position: pos, target: tg, fov}, q = all.map(p => project(cam, p, aspect)); if (q.some(v => v.z <= .05)) break;
        const xs = q.map(v => v.x), ys = q.map(v => v.y), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, a = project(cam, C, aspect); tg = aimAt(pos, C, a.x - cx, a.y - cy, fov, aspect); }
      let cam = {position: pos, target: tg, fov}; const head = project(cam, S.eyes, aspect), lowY = Math.min(...all.map(p => project(cam, p, aspect).y));
      if (head.y < 1 / 3 && lowY > -.94) { const a = project(cam, C, aspect), dy = Math.min(1 / 3 - head.y, lowY + .94); tg = aimAt(pos, C, a.x, a.y + dy, fov, aspect); cam = {position: pos, target: tg, fov}; }   // the head into the upper third
      const qc = corners.map(p => project(cam, p, aspect)), qa = all.map(p => project(cam, p, aspect));
      return {pos, tg, share: (Math.max(...qc.map(v => v.y)) - Math.min(...qc.map(v => v.y))) / 2, fit: qa.every(v => v.z > .05 && Math.abs(v.x) <= .94 && Math.abs(v.y) <= .94), headY: project(cam, S.eyes, aspect).y}; };
    let lo = hw + 1, hi = 3000; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (at(m).share > K.share) lo = m; else hi = m; }
    let dh = Math.max(hw + 1, (lo + hi) / 2 * P.pull * mv.dist), r = at(dh); for (let i = 0; i < 12 && !r.fit && r.share > K.minShare; i++) r = at(dh *= 1.06); return r; };
    let r = null; for (const yo of K.yaws) { const q = solveAt(yawOfFace(face) + side * yo + P.swing + mv.yaw); if (!r || (q.fit && q.share >= K.minShare && !(r.fit && r.share >= K.minShare))) r = q; if (r.fit && r.share >= K.minShare) break; }   // ¾ first; flatter only if the silhouette (+ jet) does not fit
    return {position: r.pos, target: r.tg, fov, ok: r.fit, share: r.share, headY: r.headY, check: [{p: S.eyes, r: SEARCH.headOut * S.headH, ignore: [nm.main]}], heads: []};
  }
  if (t.kind === 'beastFace' && S.eyesL?.length >= 2) {   // 4C-2: "eyes fill the screen": on the head's forward axis, both eyes centred, their combined width = eyeShare of the frame width
    const e0 = S.eyesL[0], e1 = S.eyesL[1], mid = scl(add(e0.p, e1.p), .5), span = len(sub(e0.p, e1.p)) + (e0.w + e1.w) / 2, f0 = [Math.sin(yaw * D), 0, Math.cos(yaw * D)];
    const d = span / (2 * K.eyeShare * Math.tan(fov0 * D / 2) * aspect) * P.pull * mv.dist, pos = ground(ctx, add(mid, add(scl(f0, d), [0, mv.up, 0])));
    return {position: pos, target: aimAt(pos, mid, 0, K.eyeY, fov, aspect), fov, ok: true, check: [{p: mid, r: .5 * Math.min(e0.w, e1.w), ignore: [nm.main]}], heads: []};
  }
  const Hf = K.vHead ? K.vHead * S.headH : K.v * S.H, d = Hf / (2 * Math.tan(fov0 * D / 2)) * P.pull * mv.dist, rise = (K.rise ?? 0) * D, dh = d * Math.cos(rise);
  const y = t.kind === 'beastFace' ? S.eyes[1] - K.drop * S.headH : S.eyes[1] + d * Math.sin(rise);
  const pos = ground(ctx, [S.eyes[0] + Math.sin(yaw * D) * dh, y + mv.up, S.eyes[2] + Math.cos(yaw * D) * dh]);
  const ft = framingTarget({position: pos, target: S.eyes, fov}, S.eyes, face, S.headH, aspect, null);
  const f = fitHeads(pos, aimAt(pos, S.eyes, ft.xn, ft.yn, fov, aspect), fov, [S], aspect, S.eyes);
  return {position: f.pos, target: f.target, fov, ok: f.ok, check: [{p: S.eyes, r: SEARCH.headOut * S.headH, ignore: [nm.main], body: S.body}], heads: [S]};
}
// fearbell pass 2 (owner A1, opt-in: format 7 shot.faceAim / template ctx.faceAim): FACE-AIMED close framing for cu / mcu / two / ots.
// The face centre sits on the upper-third line, the head's top (hair / hat included) 8–12 % below the frame top (aim 10 %): the authored
// camera POSITION is kept, the aim is re-solved and the fov (zoom) bisected; every head stays inside the width. Never crops a head (only ecu may).
export const FACE_AIM = {kinds: ['cu', 'mcu', 'two', 'ots', 'close'], eyeLine: 1 / 3, headroom: [.08, .12], aim: .10, fov: [6, 100], xMax: .9, xKeep: .5};
export const headroomOf = (cam, heads, aspect) => Math.min(...heads.map(h => (1 - project(cam, h.top, aspect).y) / 2));
// heads: [{c: face centre [x, y, z], top: the head's highest point [x, y, z], r?: half-width (studs)}]; cam {position, target, fov}
export function faceAim(cam, heads, aspect = 9 / 16, o = {}) {
  const K = {...FACE_AIM, ...o}, F = scl(heads.reduce((a, h) => add(a, h.c), [0, 0, 0]), 1 / heads.length), p0 = project(cam, F, aspect);
  let xn = p0.z > 0 ? Math.max(-K.xKeep, Math.min(K.xKeep, p0.x)) : 0; const yn = 1 - 2 * K.eyeLine, pos = cam.position;
  const at = fov => { const target = aimAt(pos, F, xn, yn, fov, aspect), c = {position: pos, target, fov}; const xs = heads.flatMap(h => { const r = h.r ?? .7 * len(sub(h.top, h.c)); const q = project(c, h.c, aspect), k = r / (q.z * Math.tan(fov * D / 2) * aspect); return [q.x - k, q.x + k]; });
    return {c, head: headroomOf(c, heads, aspect), fits: xs.every(x => Math.abs(x) <= K.xMax)}; };
  const solveFov = () => { let lo = K.fov[0], hi = K.fov[1]; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (at(m).head < K.aim) lo = m; else hi = m; } return (lo + hi) / 2; };   // headroom grows with the fov
  let fov = solveFov(), r = at(fov); if (!r.fits && xn !== 0) { xn = 0; fov = solveFov(); r = at(fov); }   /* an off-centre face that does not fit the width is centred before the lens widens */
  for (let i = 0; i < 40 && !r.fits && fov < K.fov[1]; i++) r = at(fov = Math.min(K.fov[1], fov * 1.04));   // two heads: widen until both fit the width
  if (r.head > K.headroom[1]) { let a = yn, b = .95; for (let i = 0; i < 40; i++) { const m = (a + b) / 2, t2 = aimAt(pos, F, xn, m, fov, aspect), h = headroomOf({position: pos, target: t2, fov}, heads, aspect); if (h > K.aim) a = m; else b = m; }   // widened (two heads): the faces rise above the third line until the headroom is back at the aim
    const t2 = aimAt(pos, F, xn, (a + b) / 2, fov, aspect); r = {...r, c: {position: pos, target: t2, fov}, head: headroomOf({position: pos, target: t2, fov}, heads, aspect)}; }
  return {position: pos, target: r.c.target, fov: +fov.toFixed(3), headroom: +r.head.toFixed(4), ok: r.head >= K.headroom[0] - 1e-3 && r.head <= K.headroom[1] + 1e-3 && r.fits};
}
// the head's centre + 4 points at ±HEAD5 r across the view (camera right / up): a half-hidden face is occluded
export const HEAD5 = .8;
export function headPoints(c, cam, r) {
  const f = sub(cam, c), l = len(f) || 1, fn = scl(f, 1 / l); let rt = [fn[2], 0, -fn[0]]; const rl = Math.hypot(rt[0], rt[2]) || 1; rt = [rt[0] / rl, 0, rt[2] / rl];
  const up = [fn[1] * rt[2] - fn[2] * rt[1], fn[2] * rt[0] - fn[0] * rt[2], fn[0] * rt[1] - fn[1] * rt[0]], k = HEAD5 * r;
  return [c, add(c, scl(rt, k)), add(c, scl(rt, -k)), add(c, scl(up, k)), add(c, scl(up, -k))]; }
// every checked head (5 points) sees the camera and the camera is clear of geometry
export function poseClear(pose, ctx) {
  if (!pose) return false; if (ctx.free && !ctx.free(pose.position)) return false;
  const cam = {position: pose.position, target: pose.target, fov: pose.fov}, aspect = ctx.aspect ?? 9 / 16;
  for (const c of pose.check ?? []) {
    if (len(sub(pose.position, c.p)) <= c.r) return false;
    for (const p of headPoints(c.p, pose.position, c.r)) if (!ctx.clear(p, pose.position, c.ignore)) return false;   // 4C-2: from the point itself (own rig ignored): a chair through the head plane blocks
    for (const p of c.body ?? []) { const q = project(cam, p, aspect); if (q.z <= 0 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue; if (!ctx.clear(p, pose.position, c.ignore)) return false; }   // torso centre + shoulders, when on screen
  }
  return true;
}
export const swings = () => { const s = [0]; for (let a = SEARCH.swing; a <= SEARCH.maxSwing; a += SEARCH.swing) { s.push(a); if (a < SEARCH.maxSwing) s.push(-a); } return s; };
export const sampleTimes = (shot, fps = 30) => { const dur = durOf(shot, fps), n = Math.max(2, Math.min(SEARCH.samples, Math.ceil(dur / SEARCH.step) + 1)); return Array.from({length: n}, (_, i) => dur * i / (n - 1) * .999); };
const MEMO = new Map();
// one swing / pull for the whole shot: the first (smallest swing, then least pull-in) clear on every sampled time
export function solveShot(shot, ctx) {
  const key = ctx.cacheKey; if (key && MEMO.has(key)) return MEMO.get(key);
  const ts = sampleTimes(shot, ctx.fps ?? 30); let best = {swing: 0, pull: 1, clear: -1};
  ctx.beginSamples?.();
  outer: for (const pull of SEARCH.pulls) for (const swing of swings()) {
    let n = 0; for (const lt of ts) { ctx.atTime?.(lt); const ps = solvePose(shot, lt, ctx, {swing, pull}); if (ps?.ok && poseClear(ps, ctx)) n++; else break; }   // heads fit AND seen
    if (n > best.clear) best = {swing, pull, clear: n}; if (n === ts.length) break outer;
  }
  ctx.endSamples?.();
  const r = {swing: best.swing, pull: best.pull, clearFrac: best.clear / ts.length, samples: ts.length}; if (key) MEMO.set(key, r); return r;
}
export const clearMemo = () => MEMO.clear();
// the camera for a shot at local time lt → {position, target, fov, roll, noise, tpl: {swing, pull, safety, ok}}
export function sampleTpl(shot, lt, ctx) {
  const P = solveShot(shot, ctx); let pose = solvePose(shot, lt, ctx, P), k = 0;
  while (pose && k < SEARCH.safety && !poseClear(pose, ctx)) { k++; pose = solvePose(shot, lt, ctx, {...P, pull: P.pull * SEARCH.safetyK ** k}); }
  if (!pose) return null;
  if (ctx.faceAim && FACE_AIM.kinds.includes(shot.tpl.kind) && pose.heads?.length) { const fa = faceAim(pose, pose.heads.map(h => ({c: h.eyes, top: add(h.eyes, [0, FIT_UP * h.headH, 0])})), ctx.aspect ?? 9 / 16); pose = {...pose, target: fa.target, fov: fa.fov}; }   // A1 (opt-in)
  return {position: pose.position, target: pose.target, fov: pose.fov, roll: 0, noise: [0, 0, 0], lens: TPL[shot.tpl.kind].lens, tpl: {kind: shot.tpl.kind, swing: P.swing, pull: P.pull, safety: k, ok: pose.ok, share: pose.share ?? null, clear: poseClear(pose, ctx)}};
}

// ==== S2 CAMERA: the SHOT PALETTE (owner 2026-12-03, docs/STUDY_VOLZE.md §3 C1–C6, §8 V4, §10 D2) ===================================
// Opt-in and additive: the templates above are untouched. Every palette pose is SOLVED from subject / anchor positions (never typed
// coordinates) and judged by the same pure numbers the S2 framecheck reports (paletteMeasure + paletteJudge). Bands are the spec; never loosen.
//   volzeCU      head + shoulders + upper chest: face (head top → chin) 30–40 % of the frame height, eyes on the upper-third line (±3 %),
//                face centred ±10 %, a 3/4 turn (25–50° between the face and the lens), ≥ 2 depth layers behind (in frame), shallow DOF
//   ecu          eyes / face / object fills ≥ 60 % of the frame (its larger side)
//   highDrone    55–70° down, the anchor object in the upper third, the subject readable (whole body inside, ≥ 3.5 % of the height)
//   topDown      90° down (patterns only): the whole pattern inside, screen-up = the bearing
//   dronePass    a moving pass over rooftops / a crowd: clearance above every roof under the path, 25–45° down, never a dead frame
//   throughObject the lens passes between two foreground objects (gap ≥ 2 × the lens clearance) on its way to the subject
//   superWide    the crowd sea: sky ≤ 30 % (above-horizon share, an upper bound of the sky), the subject's full figure in the bottom third,
//                not cut by an edge, the anchor (Hall) whole above it
//   whip         a motion-blurred pan between two places, 0.25–0.40 s
// scene descriptor (all world points): subject {foot, top (head top), chin, eyes, face: [x, z] facing, headW, H}; anchor {min, max} box;
// layers [{name, p}] (behind-the-subject features); pattern {centre, r}; roofs [{min, max}] (dronePass); crowd [[x, y, z]] (counted in frame).
export const PALETTE_KINDS = ['volzeCU', 'ecu', 'highDrone', 'topDown', 'dronePass', 'throughObject', 'superWide', 'whip'];
export const PALETTE = {
  volzeCU: {lens: 50, face: [.30, .40], faceAim: .37, eyeLine: 1 / 3, eyeTol: .03, centre: .10, turn: [25, 50], turnAim: 35, rise: -4, layers: 2, layerGap: 3, layerSep: 1.3, dof: [.5, 1], dofAim: .8},
  // R2a opt-in KIT framing (subject.kit = the hat + propeller + hair box corners): the whole hat + propeller stay in frame; face 28–32 %, torso (chin → bottom) ≤ 30 %,
  // world visible both sides (kit ≤ 90 % of the width), the kit top 3–10 % from the top. The eye-line rule does not apply (the hat sits above the eyes).
  volzeCUkit: {face: [.28, .32], faceAim: .30, kitTopAim: .06, kitTop: [.03, .10], side: .05, torso: .30},
  ecu: {lens: 85, fill: .60, fillAim: .68, dof: .7},
  highDrone: {lens: 35, pitch: [55, 70], pitchAim: 62, anchorY: [.04, 1 / 3], anchorAim: .2, subjectH: .035, subjectAim: .78, inside: .06, alt: [14, 120], dof: 0},
  topDown: {lens: 35, pitch: 89.5, pad: 1.1, dof: 0},
  dronePass: {lens: 24, clear: 6, pitch: [25, 45], pitchAim: 34, dof: 0},
  throughObject: {lens: 28, clear: .6, dof: .2},
  superWide: {lens: 24, sky: .30, skyAim: .24, heroTop: 2 / 3, heroBottom: .97, inside: .05, heroAim: [.72, .93], anchorTop: .02, anchorAim: .06, dof: .12},
  whip: {dur: [.25, .40], durAim: .32},
};
const P_D = Math.PI / 180, nrm = a => scl(a, 1 / (len(a) || 1)), dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const fracY = q => (1 - q.y) / 2, fracX = q => (q.x + 1) / 2;   // NDC → fraction of the frame from the top / the left
const boxPts = b => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? b.max[0] : b.min[0], i & 2 ? b.max[1] : b.min[1], i & 4 ? b.max[2] : b.min[2]]);
const bodyPts = S => { const r = (S.headW ?? 1.5) / 2 + .5; return [-1, 1].flatMap(a => [-1, 1].flatMap(b => [[S.foot[0] + a * r, S.foot[1], S.foot[2] + b * r], [S.foot[0] + a * r, S.top[1], S.foot[2] + b * r]])); };
const pitchOf = cam => { const d = sub(cam.target, cam.position); return Math.asin(Math.max(-1, Math.min(1, d[1] / (len(d) || 1)))) / P_D; };
const yawTo = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]) / P_D;
const ext = (pts, cam, aspect) => { const q = pts.map(p => project(cam, p, aspect)); return {q, ok: q.every(v => v.z > .05), x0: Math.min(...q.map(fracX)), x1: Math.max(...q.map(fracX)), y0: Math.min(...q.map(fracY)), y1: Math.max(...q.map(fracY))}; };
// the share of the frame above the horizon (pitch p, vertical fov): an upper bound of the visible sky
export const aboveHorizon = (pitchDeg, fov) => Math.max(0, Math.min(1, (1 - Math.tan(-pitchDeg * P_D) / Math.tan(fov * P_D / 2)) / 2));
// the numbers every palette judge reads, for one camera {position, target, fov} on a scene descriptor
export function paletteMeasure(kind, cam, sc, aspect = 9 / 16) {
  const m = {kind, pitch: +pitchOf(cam).toFixed(2), fov: cam.fov}, S = sc.subject;
  if (S) { const hd = ext([S.top, S.chin, ...[-1, 1].map(a => add(S.eyes, [a * (S.headW ?? 1.5) / 2, 0, 0]))], cam, aspect), e = project(cam, S.eyes, aspect), body = ext(bodyPts(S), cam, aspect);
    Object.assign(m, {face: +(fracY(project(cam, S.chin, aspect)) - fracY(project(cam, S.top, aspect))).toFixed(4), eyeY: +fracY(e).toFixed(4), faceX: +fracX(e).toFixed(4), head: hd, body,
      headInside: hd.ok && hd.x0 >= 0 && hd.x1 <= 1 && hd.y0 >= 0 && hd.y1 <= 1, bodyInside: body.ok && body.x0 >= 0 && body.x1 <= 1 && body.y0 >= 0 && body.y1 <= 1, subjectDepth: e.z});
    if (S.kit) { const k = ext(S.kit, cam, aspect); m.kit = {ok: k.ok, x0: +k.x0.toFixed(4), x1: +k.x1.toFixed(4), y0: +k.y0.toFixed(4), y1: +k.y1.toFixed(4)}; m.torso = +(1 - fracY(project(cam, S.chin, aspect))).toFixed(4); }
    if (S.face) { const to = nrm([cam.position[0] - S.eyes[0], 0, cam.position[2] - S.eyes[2]]), f = nrm([S.face[0], 0, S.face[1]]); m.turn = +(Math.acos(Math.max(-1, Math.min(1, dot3(to, f)))) / P_D).toFixed(1); } }
  if (sc.anchor) { const a = ext(boxPts(sc.anchor), cam, aspect); m.anchor = a; m.anchorY = +fracY(project(cam, scl(add(sc.anchor.min, sc.anchor.max), .5), aspect)).toFixed(4); }
  if (sc.layers && S) { const zs = sc.layers.map(L => ({n: L.name, q: project(cam, L.p, aspect)})).filter(L => L.q.z > m.subjectDepth + (PALETTE.volzeCU.layerGap) && Math.abs(L.q.x) <= 1 && Math.abs(L.q.y) <= 1).sort((a, b) => a.q.z - b.q.z);
    let n = 0, last = 0; for (const L of zs) if (!n || L.q.z >= last * PALETTE.volzeCU.layerSep) { n++; last = L.q.z; } m.layers = n; m.layerNames = zs.map(L => L.n); }
  if (sc.target) { const t = ext(sc.target, cam, aspect); m.fill = +Math.max(Math.min(1, t.x1) - Math.max(0, t.x0), Math.min(1, t.y1) - Math.max(0, t.y0)).toFixed(4); }
  if (sc.pattern) { const c = sc.pattern.centre, r = sc.pattern.r, p = ext([0, 1, 2, 3].map(i => add(c, [Math.cos(i * Math.PI / 2) * r, 0, Math.sin(i * Math.PI / 2) * r])), cam, aspect); m.patternInside = p.ok && p.x0 >= 0 && p.x1 <= 1 && p.y0 >= 0 && p.y1 <= 1; }
  if (sc.crowd) m.crowdInFrame = sc.crowd.filter(p => { const q = project(cam, p, aspect); return q.z > .05 && Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1; }).length;
  m.sky = +aboveHorizon(m.pitch, cam.fov).toFixed(4);
  return m;
}
const outB = (v, [a, b]) => v < a - 1e-6 || v > b + 1e-6, pcS = v => `${(v * 100).toFixed(0)} %`;
// m (paletteMeasure) → the failed palette targets (empty = PASS)
export function paletteJudge(kind, m, o = {}) {
  const K = PALETTE[kind], f = [];
  if (kind === 'volzeCU' && m.kit) {   // R2a kit framing
    const Q = PALETTE.volzeCUkit;
    if (outB(m.face, Q.face)) f.push(`face ${pcS(m.face)} of the height (${pcS(Q.face[0])}–${pcS(Q.face[1])})`);
    if (!m.kit.ok || m.kit.y0 < Q.kitTop[0] - 1e-6 || m.kit.x0 < Q.side - 1e-6 || m.kit.x1 > 1 - Q.side + 1e-6 || m.kit.y1 > 1) f.push(`hat + propeller not whole in frame with the world on both sides (x ${pcS(m.kit.x0)}–${pcS(m.kit.x1)}, top ${pcS(m.kit.y0)})`);
    if (m.torso > Q.torso + 1e-6) f.push(`torso ${pcS(m.torso)} of the height (≤ ${pcS(Q.torso)})`);
    if (Math.abs(m.faceX - .5) > K.centre + 1e-6) f.push(`face centre at ${pcS(m.faceX)} across (50 % ±${pcS(K.centre)})`);
    if (m.turn !== undefined && outB(m.turn, K.turn)) f.push(`turn ${m.turn}° (3/4: ${K.turn.join('–')}°)`);
    if ((m.layers ?? 0) < K.layers) f.push(`${m.layers ?? 0} depth layers behind (≥ ${K.layers})`);
    if (o.dof !== undefined && outB(o.dof, K.dof)) f.push(`DOF ${o.dof} (shallow ${K.dof.join('–')})`); }
  else if (kind === 'volzeCU') {
    if (outB(m.face, K.face)) f.push(`face ${pcS(m.face)} of the height (${pcS(K.face[0])}–${pcS(K.face[1])})`);
    if (Math.abs(m.eyeY - K.eyeLine) > K.eyeTol + 1e-6) f.push(`eyes at ${pcS(m.eyeY)} from the top (upper-third line ±${pcS(K.eyeTol)})`);
    if (Math.abs(m.faceX - .5) > K.centre + 1e-6) f.push(`face centre at ${pcS(m.faceX)} across (50 % ±${pcS(K.centre)})`);
    if (m.turn !== undefined && outB(m.turn, K.turn)) f.push(`turn ${m.turn}° (3/4: ${K.turn.join('–')}°)`);
    if ((m.layers ?? 0) < K.layers) f.push(`${m.layers ?? 0} depth layers behind (≥ ${K.layers})`);
    if (o.dof !== undefined && outB(o.dof, K.dof)) f.push(`DOF ${o.dof} (shallow ${K.dof.join('–')})`);
    if (!m.headInside) f.push('the face is cut by a frame edge'); }
  if (kind === 'ecu' && !(m.fill >= K.fill - 1e-6)) f.push(`fills ${pcS(m.fill ?? 0)} (≥ ${pcS(K.fill)})`);
  if (kind === 'highDrone') {
    if (outB(-m.pitch, K.pitch)) f.push(`pitch ${(-m.pitch).toFixed(1)}° down (${K.pitch.join('–')}°)`);
    if (m.anchorY === undefined || outB(m.anchorY, K.anchorY)) f.push(`anchor at ${pcS(m.anchorY ?? -1)} from the top (upper third)`);
    if (m.body && (!m.bodyInside || m.body.y1 - m.body.y0 < K.subjectH)) f.push(`subject not readable (inside ${!!m.bodyInside}, ${pcS(m.body.y1 - m.body.y0)} tall, ≥ ${pcS(K.subjectH)})`); }
  if (kind === 'topDown') { if (-m.pitch < K.pitch - 1e-3) f.push(`pitch ${(-m.pitch).toFixed(1)}° (top-down ≥ ${K.pitch}°)`); if (m.patternInside === false) f.push('pattern cut by the frame'); }
  if (kind === 'dronePass' && outB(-m.pitch, K.pitch)) f.push(`pitch ${(-m.pitch).toFixed(1)}° down (${K.pitch.join('–')}°)`);
  if (kind === 'superWide') {
    if (m.sky > K.sky + 1e-6) f.push(`sky ${pcS(m.sky)} (≤ ${pcS(K.sky)})`);
    if (m.body) { if (!m.bodyInside || m.body.x0 < K.inside || m.body.x1 > 1 - K.inside || m.body.y1 > K.heroBottom) f.push('subject cut by a frame edge'); if (m.body.y0 < K.heroTop - 1e-6) f.push(`subject top at ${pcS(m.body.y0)} from the top (bottom third ≥ ${pcS(K.heroTop)})`); }
    if (m.anchor && (!m.anchor.ok || m.anchor.y0 < K.anchorTop || m.anchor.y1 > (m.body?.y0 ?? 1))) f.push('anchor not whole above the subject');
    if (o.minCrowd && (m.crowdInFrame ?? 0) < o.minCrowd) f.push(`${m.crowdInFrame ?? 0} people in frame (≥ ${o.minCrowd})`); }
  if (kind === 'whip' && outB(o.dur, K.dur)) f.push(`whip ${o.dur} s (${K.dur.join('–')} s)`);
  return f;
}
// ---- palette solvers (pure): → {kind, position, target, fov, up?, dof, measure, fails} ----
const done = (kind, cam, sc, aspect, o = {}) => { const m = paletteMeasure(kind, cam, sc, aspect), dof = o.dof ?? PALETTE[kind]?.dofAim ?? PALETTE[kind]?.dof ?? 0; return {kind, ...cam, dof, measure: m, fails: paletteJudge(kind, m, {dof, ...o})}; };
const bisect = (f, lo, hi, n = 48) => { for (let i = 0; i < n; i++) { const m = (lo + hi) / 2; if (f(m)) lo = m; else hi = m; } return (lo + hi) / 2; };   // f true below the root
export function solvePalette(kind, sc, o = {}) {
  const K = PALETTE[kind], aspect = o.aspect ?? 9 / 16, fov = o.fov ?? lensFov(o.lens ?? K.lens), S = sc.subject;
  if (kind === 'volzeCU') {   // the bearing that keeps the face at the 3/4 aim with the most layers behind; distance bisected on the face share; eyes on the third
    const fy = Math.atan2(S.face[0], S.face[1]) / P_D, cands = [], Q = PALETTE.volzeCUkit, kit = !!S.kit;
    // kit framing: for a distance, the vertical aim that puts the kit top on kitTopAim; the distance bisected on the face aim (28–32 %)
    const kitAim = (pos, kp) => { const lo = bisect(v => fracY(project({position: pos, target: aimAt(pos, S.eyes, 0, v, fov, aspect), fov}, kp, aspect)) < 1 - Q.torsoAim, -2, 2, 26); return aimAt(pos, S.eyes, 0, lo, fov, aspect); };
    const kitTopPt = kit ? S.chin : null, kitW = c => { const k = ext(S.kit, c, aspect); return k.x1 - k.x0; };
    for (const tw of [K.turnAim, K.turnAim - 5, K.turnAim + 5, K.turnAim - 10, K.turnAim + 10]) for (const sd of [1, -1]) {
      const b = (fy + sd * tw) * P_D, at = d => { const pos = [S.eyes[0] + Math.sin(b) * d * Math.cos(K.rise * P_D), S.eyes[1] + d * Math.sin(K.rise * P_D), S.eyes[2] + Math.cos(b) * d * Math.cos(K.rise * P_D)]; return {position: pos, target: kit ? kitAim(pos, kitTopPt) : aimAt(pos, S.eyes, 0, 1 - 2 * K.eyeLine, fov, aspect), fov}; };
      const d = bisect(d => kit ? kitW(at(d)) > (o.kitWidth ?? Q.width) : paletteMeasure(kind, at(d), {subject: S}, aspect).face > (o.face ?? K.faceAim), .5, 80, kit ? 30 : 48), cam = at(d), m = paletteMeasure(kind, cam, sc, aspect);
      cands.push({cam, m, cost: -10 * Math.min(m.layers ?? 0, 3) + Math.abs(tw - K.turnAim) / 10}); }
    cands.sort((a, b) => a.cost - b.cost); return done(kind, cands[0].cam, sc, aspect, o);
  }
  if (kind === 'ecu') {   // sc.target: the points to fill (eyes / face / object); the lens on the bearing o.bearing (deg) or the subject's facing
    const c = scl(sc.target.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / sc.target.length), b = (o.bearing ?? (S?.face ? Math.atan2(S.face[0], S.face[1]) / P_D : 0)) * P_D;
    const at = d => { const pos = add(c, [Math.sin(b) * d, 0, Math.cos(b) * d]); return {position: pos, target: aimAt(pos, c, 0, 0, fov, aspect), fov}; };
    const d = bisect(d => paletteMeasure(kind, at(d), sc, aspect).fill > K.fillAim, .2, 60); return done(kind, at(d), sc, aspect, o);
  }
  if (kind === 'highDrone') {   // on the anchor → subject bearing: for each altitude, the distance that puts the anchor at anchorAim; the altitude whose subject lands nearest subjectAim
    const A = scl(add(sc.anchor.min, sc.anchor.max), .5), b = yawTo(A, S.foot) * P_D, p = (o.pitch ?? K.pitchAim) * P_D, best = {cost: Infinity};
    for (let h = K.alt[0]; h <= K.alt[1]; h += 1) {
      const at = s => { const pos = [S.foot[0] + Math.sin(b) * s, S.foot[1] + h, S.foot[2] + Math.cos(b) * s], fw = [-Math.sin(b) * Math.cos(p), -Math.sin(p), -Math.cos(b) * Math.cos(p)]; return {position: pos, target: add(pos, scl(fw, 10)), fov}; };
      const s = bisect(s => fracY(project(at(s), A, aspect)) > K.anchorAim, -h * 2, h * 2), cam = at(s), m = paletteMeasure(kind, cam, sc, aspect);
      const cost = Math.abs((m.body ? (m.body.y0 + m.body.y1) / 2 : 0) - K.subjectAim) + (m.bodyInside ? 0 : 10) + (m.body && m.body.y1 > 1 - K.inside ? 5 : 0);
      if (cost < best.cost) Object.assign(best, {cost, cam}); }
    return done(kind, best.cam, sc, aspect, o);
  }
  if (kind === 'topDown') {   // straight down onto the pattern; screen-up = the bearing (deg) so the frame keeps the story's direction
    const c = sc.pattern.centre, b = (o.bearing ?? 180) * P_D, up = [Math.sin(b), 0, Math.cos(b)], half = Math.atan(Math.tan(fov * P_D / 2) * aspect), h = sc.pattern.r * K.pad / Math.tan(half);
    const pos = add(c, [-up[0] * h * Math.cos(K.pitch * P_D), h, -up[2] * h * Math.cos(K.pitch * P_D)]); return {...done(kind, {position: pos, target: c, fov}, sc, aspect, o), up};
  }
  if (kind === 'superWide') {   // behind the subject on the anchor axis: pitch from the sky aim, then the (distance, height) whose subject lands in heroAim with the anchor whole above
    const A = scl(add(sc.anchor.min, sc.anchor.max), .5), b = yawTo(A, S.foot) * P_D + (o.yawOff ?? 0) * P_D, pd = Math.atan(Math.tan(fov * P_D / 2) * (1 - 2 * (o.sky ?? K.skyAim))), best = {cost: Infinity};
    for (let d = 4; d <= 60; d += .5) for (let h = 2; h <= 30; h += .5) {
      const pos = [S.foot[0] + Math.sin(b) * d, S.foot[1] + h, S.foot[2] + Math.cos(b) * d], yaw = Math.atan2(A[0] - pos[0], A[2] - pos[2]), fw = [Math.sin(yaw) * Math.cos(pd), -Math.sin(pd), Math.cos(yaw) * Math.cos(pd)], cam = {position: pos, target: add(pos, scl(fw, 10)), fov};
      const m = paletteMeasure(kind, cam, {subject: S, anchor: sc.anchor, crowd: o.minCrowd ? sc.crowd : undefined}, aspect); if (!m.body.ok || !m.anchor.ok) continue;
      const fails = paletteJudge(kind, m, o), mid = (m.body.y0 + m.body.y1) / 2, cost = fails.length * 10 + Math.abs(m.body.y0 - K.heroAim[0]) + Math.abs(m.body.y1 - K.heroAim[1]) + .002 * d + 4 * Math.max(0, K.anchorAim - m.anchor.y0) + (o.minCrowd ? 3 * Math.max(0, 1 - m.crowdInFrame / (o.minCrowd * 1.06)) : 0);
      if (cost < best.cost) Object.assign(best, {cost, cam, mid}); }
    return done(kind, best.cam, sc, aspect, o);
  }
  throw Error(`solvePalette: ${kind} is a move (palettePath)`);
}
// ---- moving palette pieces (pure): pose(u), u ∈ [0, 1] ----
// whip: a fast motion-blurred pan between pose A and pose B (dur 0.25–0.40 s): the view direction swings on the great circle with an
// ease-in-out, position + fov follow; blur = true on every frame (the renderer's sub-frame accumulation reads it)
export function whipPose(A, B, u) {
  const e = EASE.inOutCubic(clamp01(u)), fa = nrm(sub(A.target, A.position)), fb = nrm(sub(B.target, B.position)), om = Math.acos(Math.max(-1, Math.min(1, dot3(fa, fb))));
  const f = om < 1e-4 ? fa : add(scl(fa, Math.sin((1 - e) * om) / Math.sin(om)), scl(fb, Math.sin(e * om) / Math.sin(om))), pos = add(A.position, scl(sub(B.position, A.position), e));
  const fov = 2 / P_D * Math.atan(Math.tan(A.fov * P_D / 2) + (Math.tan(B.fov * P_D / 2) - Math.tan(A.fov * P_D / 2)) * e);
  return {position: pos, target: add(pos, scl(f, Math.max(len(sub(B.target, B.position)), 1))), fov, blur: true};
}
// dronePass: from `from` to `to` (ground points) at roofs' clearance above the highest roof the straight path crosses (+ K.clear), the
// lens leading the move at pitchAim down; a pure function of u
export function dronePassPose(from, to, roofs, u, o = {}) {
  const K = PALETTE.dronePass, fov = o.fov ?? lensFov(K.lens); let top = Math.max(from[1], to[1]);
  for (let i = 0; i <= 40; i++) { const p = add(from, scl(sub(to, from), i / 40)); for (const r of roofs ?? []) if (p[0] >= r.min[0] && p[0] <= r.max[0] && p[2] >= r.min[2] && p[2] <= r.max[2]) top = Math.max(top, r.max[1]); }
  const h = top + K.clear, p = add(from, scl(sub(to, from), clamp01(u))), pos = [p[0], h, p[2]], dir = nrm([to[0] - from[0], 0, to[2] - from[2]]), pd = (o.pitch ?? K.pitchAim) * P_D;
  return {position: pos, target: add(pos, [dir[0] * Math.cos(pd) * 10, -Math.sin(pd) * 10, dir[2] * Math.cos(pd) * 10]), fov, alt: h};
}
// throughObject: the lens slides through the gap between foreground objects a and b (world points at lens height) toward the subject
// point s: start `back` studs before the gap, end `past` studs after it; the gap must be ≥ 2 × clear (else null)
export function throughPose(a, b, s, u, o = {}) {
  const K = PALETTE.throughObject, fov = o.fov ?? lensFov(K.lens), mid = scl(add(a, b), .5), gap = len(sub(a, b)); if (gap < 2 * K.clear) return null;
  const ax = nrm([s[0] - mid[0], 0, s[2] - mid[2]]), back = o.back ?? 3, past = o.past ?? 2, e = EASE.inOutCubic(clamp01(u)), pos = add(mid, scl(ax, -back + (back + past) * e));
  return {position: pos, target: s, fov, gap};
}
