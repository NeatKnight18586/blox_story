// engine/shotkit.js — SHOT KIT (opt-in; NEXT.md camera section, owner 2026-12-09). Pure: no three, no DOM, no clock, no Math.random.
// The math of Unity Cinemachine's Target Group + Group Framing + Deoccluder, re-written (no Unity code): a shot is
//   {type, subjects: [names], framing, angle: {yaw, el}, move: {kind, k}, anchor?: name, beat: 'story' | 'spectacle'}
// TYPES  DRONE_WIDE (high 3/4, whole ship + people) · GROUP (2–4 characters, waist up) · CLOSE (one face) · DETAIL (knot / hands) · TOPDOWN (spiral, whirlpool)
// GROUP FRAMING (Cinemachine CinemachineGroupFraming, "Dolly" + "Zoom" adjustment): every subject = a world AABB {min, max} (+ kind 'actor' → only the framed PART
//   of its box counts: waist up / head); the camera looks along the angle's view ray at the group centre, then dollies to the smallest distance at which every
//   corner of every box sits inside `fill` of the frame (both axes), re-centring the target on the boxes' screen bounds (3 passes). Anchor framing (spectacle beats):
//   the camera stands beyond the anchor (hero / sister) on the line target → anchor, at the distance where the anchor is `anchorH` of the frame height, and the fov
//   widens (up to fovMax) so the spectacle subjects fit too: scale AND emotion in one frame.
// DEOCCLUDER (Cinemachine CinemachineDeoccluder, "pull camera forward" + minimum distance from target + "camera radius"): the camera slides ALONG ITS VIEW RAY
//   (forward first, then back) in `step` studs until no subject sample point is hidden and the camera is >= `clear` studs from all geometry, the fov refitted so the
//   group still fits; every pose of the move (start, middle, end) must pass at the same slide. ctx.test(pose) → {blocked: [names], clear: studs} does the rays.
// MOVES (slow, no long flights): static · push (along the view ray, k × distance) · rise (camera up, target kept) · orbit (± deg round the target) · drift (camera +
//   target sideways). sample(lt) is a pure function of the shot-local time (smoothstep ease), so any frame can be rendered alone (shards, seeks).
// GROUP VISIBILITY RULE (owner 2026-12-09, group shots = 2+ characters in frame; single-subject shots keep RULE in parts/seagate.js): the group's COMBINED silhouette >= 25 % of the frame; every FACE 100 %
//   visible (a ray test through the face decal: hats / hair / other bodies must not cover it); each BODY >= 85 % unoccluded; nobody cut by the frame edge (so a group is framed FULL BODY: part 'all'); the group is
//   STAGGERED in depth (front / middle / back: >= 2 distinct depth bands along the view axis, spread >= GROUP_RULE.depth studs). groupRule(m) is the pure verdict; parts/seashot.js measures m.
// SCALE RULES (sequenceRules): story beats: every character >= 1/6 of the frame height; spectacle beats: epic, WITH a readable foreground anchor >= 1/6; never two
//   consecutive shots of the same size class (XW topdown · W drone · M group · CU close · ECU detail).
import {project, basis, aimAt} from './cine.js';

const D = Math.PI / 180, add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), norm = a => scl(a, 1 / (len(a) || 1)), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

export const SHOT_TYPES = {
  DRONE_WIDE: {size: 'W', fov: 50, yaw: 35, el: 38, fill: .86, part: 'all', anchorH: .2, fovMax: 80},
  GROUP: {size: 'M', fov: 34, yaw: 22, el: 6, fill: .84, part: 'waist'},
  CLOSE: {size: 'CU', fov: 26, yaw: 18, el: 3, fill: .86, part: 'head'},
  DETAIL: {size: 'ECU', fov: 30, yaw: 20, el: 32, fill: .72, part: 'all'},
  TOPDOWN: {size: 'XW', fov: 50, yaw: 0, el: 86, fill: .88, part: 'all'},
};
export const SIZES = ['XW', 'W', 'M', 'CU', 'ECU'];
export const MOVES = {static: {k: 0}, push: {k: .10}, rise: {k: .12}, orbit: {k: 8}, drift: {k: .06}};
export const DEOCC = {step: .5, maxForward: .6, maxBack: .5, clear: 2, minDist: 1.2};
export const RULES = {storyH: 1 / 6, anchorH: 1 / 6};
export const GROUP_RULE = {sil: .25, face: 1, body: .85, depth: 1.2, bands: 2, edge: 0};   // face 1 = 100 % (a sampled ray test: >= .995 counts as 100 %)
export const isGroupShot = (shot, subjects = []) => shot.type === 'GROUP' && (shot.subjects ?? []).filter(n => subjects.find(s => s.name === n)?.kind === 'actor').length >= 2;
// depth bands of the actors along the view axis (distance from the camera plane): sorted, a new band starts when the gap to the previous one is >= depth / 2
export function depthBands(depths, gap = GROUP_RULE.depth / 2) { const d = [...depths].sort((a, b) => a - b); let bands = d.length ? 1 : 0; for (let i = 1; i < d.length; i++) if (d[i] - d[i - 1] >= gap) bands++; return {bands, spread: d.length ? d[d.length - 1] - d[0] : 0}; }
// m = {sil, each: [{id, face, unocc, cut}], depths: [studs]} → {pass, fails}. A missing number is a FAIL (never assumed).
export function groupRule(m, rule = GROUP_RULE) {
  const fails = [], pc = x => (100 * (x ?? 0)).toFixed(1);
  if (!(m?.sil >= rule.sil)) fails.push(`group silhouette ${pc(m?.sil)} % < ${100 * rule.sil} %`);
  if (!(m?.each?.length >= 2)) fails.push('group: per-character numbers missing');
  for (const e of m?.each ?? []) {
    if (!(e.face >= rule.face - .005)) fails.push(`${e.id}: face ${pc(e.face)} % visible < 100 %`);
    if (!(e.unocc >= rule.body)) fails.push(`${e.id}: body ${pc(e.unocc)} % unoccluded < ${100 * rule.body} %`);
    if (e.cut) fails.push(`${e.id}: cut by the frame edge`); }
  const db = depthBands(m?.depths ?? []); if (!(db.bands >= rule.bands && db.spread >= rule.depth)) fails.push(`group not staggered in depth (${db.bands} band(s), spread ${db.spread.toFixed(1)} studs; need >= ${rule.bands} bands, >= ${rule.depth})`);
  return {pass: !fails.length, fails};
}
// stagger offsets [dx, dz] (hull frame, studs) for n figures: left-back / centre-front / right-middle, ... a diagonal in depth so a tall 9:16 frame is filled and nobody hides anybody
export const staggerOffsets = (n, dx = 2.3, dz = 2) => Array.from({length: n}, (_, i) => [(i - (n - 1) / 2) * dx, ((i % 3) - 1) * dz]);
// framed part of an actor's box (R6: the head is the top ~1/5 of the standing height; waist = the top 55 %)
export function partBox(box, part = 'all', kind = 'thing') {
  if (kind !== 'actor' || part === 'all') return box;
  const h = box.max[1] - box.min[1], top = box.max[1];
  if (part === 'waist') return {min: [box.min[0], top - .55 * h, box.min[2]], max: box.max};
  if (part === 'head') { const cx = (box.min[0] + box.max[0]) / 2, cz = (box.min[2] + box.max[2]) / 2, hw = Math.min(box.max[0] - box.min[0], .24 * h) / 2, hz = Math.min(box.max[2] - box.min[2], .24 * h) / 2;   // the R6 head: ~1.2 studs of a 5-stud figure
    return {min: [cx - hw, top - .24 * h, cz - hz], max: [cx + hw, top + .02 * h, cz + hz]}; }
  return box;
}
export const corners = b => { const o = []; for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) o.push([x, y, z]); return o; };
export const boxCentre = b => scl(add(b.min, b.max), .5);
export const unionBox = bs => ({min: [0, 1, 2].map(k => Math.min(...bs.map(b => b.min[k]))), max: [0, 1, 2].map(k => Math.max(...bs.map(b => b.max[k])))});
// unit vector from the target TO the camera: yaw round +y measured from +z (the fleet world's orbit convention), el above the horizon
export const viewDir = (yaw, el) => [Math.sin(yaw * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(yaw * D) * Math.cos(el * D)];

// the smallest distance along `dir` (target → camera) at which every point fits inside `fill` of the frame (half-angles tanV, tanH), for a target T
function fitDistance(pts, T, dir, fov, aspect, fill) {
  const {r, u} = basis(add(T, dir), T), tv = Math.tan(fov * D / 2) * fill, th = tv * aspect; let d = 0;
  for (const p of pts) { const q = sub(p, T), x = Math.abs(dot(q, r)), y = Math.abs(dot(q, u)), z = dot(q, dir); d = Math.max(d, z + x / th, z + y / tv); }
  return d;
}
// GROUP FRAMING (dolly): target + distance + fov so that every corner of every framed box is inside `fill` of the frame from the view direction `dir`
export function groupFrame(boxes, {dir, fov, aspect = 9 / 16, fill = .85, passes = 3, minDist = DEOCC.minDist} = {}) {
  const pts = boxes.flatMap(corners); let T = boxCentre(unionBox(boxes)), dist = 0;
  for (let k = 0; k < passes; k++) {
    dist = Math.max(minDist, fitDistance(pts, T, dir, fov, aspect, fill)); const cam = {position: add(T, scl(dir, dist)), target: T, fov};
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const s = project(cam, p, aspect); if (!(s.z > 0)) continue; x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y); }
    const {r, u} = basis(cam.position, T), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, tv = Math.tan(fov * D / 2), zc = dist;   // re-centre: shift the target by the screen offset at the target's depth
    T = add(T, add(scl(r, cx * tv * aspect * zc), scl(u, cy * tv * zc)));
  }
  dist = Math.max(minDist, fitDistance(pts, T, dir, fov, aspect, fill));
  return {position: add(T, scl(dir, dist)), target: T, fov, dist};
}
// the vertical fov that fits every point from a fixed camera position looking at T (zoom adjustment), clamped
export function fitFov(pts, position, T, aspect = 9 / 16, fill = .85, [lo, hi] = [8, 90]) {
  const {r, u, f} = basis(position, T); let k = 0;
  for (const p of pts) { const q = sub(p, position), z = dot(q, f); if (z <= .05) return hi; k = Math.max(k, Math.abs(dot(q, u)) / z / fill, Math.abs(dot(q, r)) / z / fill / aspect); }
  return clamp(2 * Math.atan(k) / D, lo, hi);
}
// frame-height fraction of a box seen by cam (projected screen-space height of its 8 corners, clipped to the frame)
export function heightFrac(cam, box, aspect = 9 / 16) {
  let y0 = 1e9, y1 = -1e9; for (const p of corners(box)) { const s = project(cam, p, aspect); if (!(s.z > 0)) return 0; y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y); }
  return Math.max(0, (Math.min(1, y1) - Math.max(-1, y0)) / 2);
}
// ANCHOR FRAMING (spectacle beats): the anchor near the camera at `anchorH` of the frame height, the spectacle boxes behind it, the fov widened to fit them (<= fovMax)
export function anchorFrame(anchor, boxes, {dir, fov, aspect = 9 / 16, fill = .86, anchorH = .2, fovMax = 80} = {}) {
  const ac = boxCentre(anchor), H = anchor.max[1] - anchor.min[1], spec = boxCentre(unionBox(boxes)), back = norm([ac[0] - spec[0], 0, ac[2] - spec[2]]);
  const hd = norm([back[0] * Math.cos(dir.el * D), Math.sin(dir.el * D), back[2] * Math.cos(dir.el * D)]), yaw = dir.yaw ?? 0, c = Math.cos(yaw * D), s = Math.sin(yaw * D);
  const dv = [hd[0] * c + hd[2] * s, hd[1], -hd[0] * s + hd[2] * c];   // the anchor → camera direction: away from the spectacle, raised by el, swung by yaw
  let f = fov, P = null, T = null;
  for (let k = 0; k < 6; k++) { const da = H / (2 * Math.tan(f * D / 2) * anchorH); P = add(ac, scl(dv, da)); T = add(scl(ac, .35), scl(spec, .65));
    const nf = fitFov([...boxes.flatMap(corners), ...corners(anchor)], P, T, aspect, fill, [fov, fovMax]); if (Math.abs(nf - f) < .2) { f = nf; break; } f = nf; }
  return {position: P, target: T, fov: f, dist: len(sub(T, P))};
}

// LOOK-UP ANCHOR FRAMING (opt-in `framing.lookUp: {anchorX, subjectX, horizonY, camH}` on an anchored shot; HOOK-WORLD-2, owner 2026-12-10 "the five scale rules"):
// a FIXED lens (the fov is never widened: the colossal subject is NOT fitted, it leaves the frame at the top), the camera LOW (camH studs above the anchor's feet)
// behind / beside the anchor, looking UP. Solved (pure, a 1-D search on the swing round the anchor + aimAt): the anchor is `anchorH` of the frame height at screen
// x `anchorX`; the spectacle's foot (the centre of its box at its lowest y) at screen x `subjectX`; the horizon at screen y `horizonY` (NDC, < 0 = below the centre).
export function lookUpFrame(anchor, spec, {fov, aspect = 9 / 16, anchorH = .3, anchorX = -.45, subjectX = .15, horizonY = -.55, camH = 2} = {}) {
  const ac = boxCentre(anchor), H = anchor.max[1] - anchor.min[1], sc = boxCentre(spec), S = [sc[0], spec.min[1], sc[2]], back = norm([ac[0] - S[0], 0, ac[2] - S[2]]);
  const pose = (swing, dh) => { const c = Math.cos(swing * D), s = Math.sin(swing * D), b = [back[0] * c + back[2] * s, 0, -back[0] * s + back[2] * c];
    const P = [ac[0] + b[0] * dh, anchor.min[1] + camH, ac[2] + b[2] * dh], h = norm([S[0] - P[0], 0, S[2] - P[2]]), far = add(P, scl(h, 1e5));
    return {position: P, target: aimAt(P, far, subjectX, horizonY, fov, aspect), fov}; };
  const fit = swing => { let dh = H / (2 * Math.tan(fov * D / 2) * anchorH); for (let k = 0; k < 5; k++) { const hf = heightFrac(pose(swing, dh), anchor, aspect); if (!(hf > 0)) break; dh *= hf / anchorH; } return dh; };
  let best = null;
  for (let sw = -70; sw <= 70; sw += 1) { const dh = fit(sw), p = pose(sw, dh), q = project(p, ac, aspect); if (!(q.z > 0)) continue; const e = Math.abs(q.x - anchorX); if (!best || e < best.e) best = {e, sw, dh}; }
  if (!best) return null;
  for (let sw = best.sw - 1; sw <= best.sw + 1; sw += .05) { const dh = fit(sw), q = project(pose(sw, dh), ac, aspect); const e = Math.abs(q.x - anchorX); if (e < best.e) best = {e, sw, dh}; }
  const p = pose(best.sw, best.dh); return {...p, dist: len(sub(p.target, p.position)), swing: +best.sw.toFixed(2), standOff: +best.dh.toFixed(2), anchorH: +heightFrac(p, anchor, aspect).toFixed(3), anchorErr: +best.e.toFixed(3)};
}

// DEOCCLUDER: slide the camera along its view ray (forward first) until ctx.test(pose) reports nothing blocked and clearance >= clear for EVERY pose of the move;
// the fov is refitted at each slide so the group stays in frame. Returns {slide, ok, tried, poses} (ok false = REPORTED, never hidden).
export function deocclude(poseAt, ctx, {step = DEOCC.step, maxForward = DEOCC.maxForward, maxBack = DEOCC.maxBack, clear = DEOCC.clear, samples = [0, .5, 1], refit = null} = {}) {
  const base = poseAt(0, 0), dist = len(sub(base.target, base.position)), slides = [0];
  for (let s = step; s <= dist * Math.max(maxForward, maxBack) + 1e-9; s += step) { if (s <= dist * maxForward) slides.push(s); if (s <= dist * maxBack) slides.push(-s); }
  const tried = [];
  for (const sl of slides) { let ok = true, worst = null; const poses = [];
    for (const u of samples) { let p = poseAt(u, sl); if (refit) p = {...p, fov: refit(p)}; const r = ctx.test(p); poses.push({u, ...p, ...r}); if (r.blocked.length || !(r.clear >= clear)) { ok = false; worst = r; break; } }
    tried.push({slide: sl, ok, blocked: worst?.blocked ?? [], clear: worst?.clear ?? null}); if (ok) return {slide: sl, ok: true, tried, poses}; }
  return {slide: 0, ok: false, tried, poses: []};
}
// a move applied to a base pose; u in [0, 1] (eased by the caller); slide = the deoccluder's offset along the view ray (+ = toward the target)
export function movePose(base, move = {kind: 'static'}, u = 0, slide = 0) {
  const f = norm(sub(base.target, base.position)), dist = len(sub(base.target, base.position)), k = move.k ?? MOVES[move.kind]?.k ?? 0, e = u;
  let P = add(base.position, scl(f, slide)), T = base.target;
  if (move.kind === 'push') P = add(P, scl(f, k * dist * e));
  else if (move.kind === 'rise') P = add(P, [0, k * dist * e * .5, 0]);
  else if (move.kind === 'orbit') { const a = (move.dir ?? 1) * k * D * (e - .5), q = sub(P, T), c = Math.cos(a), s = Math.sin(a); P = add(T, [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c]); }
  else if (move.kind === 'drift') { const {r} = basis(P, T), d = scl(r, (move.dir ?? 1) * k * dist * (e - .5)); P = add(P, d); T = add(T, d); }
  return {position: P, target: T, fov: base.fov};
}
// SOLVE a shot: framing from the type + angle, deocclusion over the move, sample(lt) pure in lt. subjects: [{name, box, kind: 'actor' | 'thing'}]; ctx.test as deocclude
export function solveShot(shot, subjects, ctx = {}) {
  const ty = SHOT_TYPES[shot.type]; if (!ty) throw Error('shotkit: unknown shot type ' + shot.type);
  const aspect = ctx.aspect ?? 9 / 16, yaw = shot.angle?.yaw ?? ty.yaw, el = shot.angle?.el ?? ty.el, fov = shot.framing?.fov ?? ty.fov, fill = shot.framing?.fill ?? ty.fill, part = shot.framing?.part ?? (isGroupShot(shot, subjects) ? 'all' : ty.part);   // a group is framed FULL BODY (nobody cut by the frame edge)
  const missing = (shot.subjects ?? []).filter(n => !subjects.find(s => s.name === n)); if (missing.length) return {ok: false, why: 'subjects not found: ' + missing.join(', '), missing};
  const S = shot.subjects.map(n => subjects.find(s => s.name === n)), boxes = S.map(s => partBox(s.box, part, s.kind)), anchor = shot.anchor ? subjects.find(s => s.name === shot.anchor) : null;
  if (shot.anchor && !anchor) return {ok: false, why: 'anchor not found: ' + shot.anchor, missing: [shot.anchor]};
  const ref = shot.angle?.ref ? boxCentre(subjects.find(s => s.name === shot.angle.ref)?.box ?? boxes[0]) : null;   // optional: yaw relative to the direction ref → group (e.g. "from the hero's side")
  let y = yaw; if (ref) { const c = boxCentre(unionBox(boxes)); y += Math.atan2(ref[0] - c[0], ref[2] - c[2]) / D; }
  const LU = anchor && shot.framing?.lookUp ? lookUpFrame(partBox(anchor.box, 'all', anchor.kind), unionBox(boxes), {fov, aspect, anchorH: shot.framing?.anchorH ?? ty.anchorH ?? .2, ...shot.framing.lookUp}) : null;
  if (anchor && shot.framing?.lookUp && !LU) return {ok: false, why: 'lookUp: no swing puts the anchor in front of the lens'};
  const base = LU ?? (anchor ? anchorFrame(partBox(anchor.box, 'all', anchor.kind), boxes, {dir: {yaw, el}, fov, aspect, fill, anchorH: shot.framing?.anchorH ?? ty.anchorH ?? .2, fovMax: ty.fovMax ?? 80})
    : groupFrame(boxes, {dir: viewDir(y, el), fov, aspect, fill}));
  const allPts = [...boxes.flatMap(corners), ...(anchor ? corners(anchor.box) : [])];
  const poseAt = (u, sl) => movePose(base, shot.move, smooth(u), sl), refit = LU ? () => base.fov : p => Math.max(base.fov, fitFov(allPts, p.position, p.target, aspect, fill, [base.fov, anchor ? (ty.fovMax ?? 80) : Math.min(90, base.fov * 1.6)]));
  const dz = ctx.test ? deocclude(poseAt, ctx, {refit, ...(ctx.deocc ?? {})}) : {slide: 0, ok: true, tried: [], poses: []};
  const dur = shot.dur ?? 3, sample = lt => { const p = poseAt(clamp(lt / dur, 0, 1), dz.slide); return {...p, fov: refit(p)}; };
  return {ok: dz.ok, why: dz.ok ? null : 'deoccluder: no slide along the view ray clears every subject with ' + DEOCC.clear + ' studs (tried ' + dz.tried.length + ')', base, lookUp: LU ? {swing: LU.swing, standOff: LU.standOff, anchorH: LU.anchorH, anchorErr: LU.anchorErr} : null, slide: dz.slide, tried: dz.tried, sample, size: ty.size, type: shot.type, anchor: shot.anchor ?? null};
}
// SCALE RULES over a picked sequence: [{row, size, beat, chars: [heightFrac], anchorH}] → {pass, fails}
export function sequenceRules(seq) {
  const fails = [];
  seq.forEach((s, i) => {
    if (s.beat === 'spectacle') { if (!(s.anchorH >= RULES.anchorH)) fails.push(`row ${s.row}: spectacle beat without a readable foreground anchor (${((s.anchorH ?? 0) * 100).toFixed(0)} % < ${(RULES.anchorH * 100).toFixed(0)} %)`); }
    else for (const [n, h] of Object.entries(s.chars ?? {})) if (!(h >= RULES.storyH)) fails.push(`row ${s.row}: ${n} ${((h ?? 0) * 100).toFixed(0)} % of the frame height < ${(RULES.storyH * 100).toFixed(0)} %`);
    if (i > 0 && seq[i - 1].size === s.size) fails.push(`rows ${seq[i - 1].row}-${s.row}: two consecutive ${s.size} shots`);
  });
  return {pass: !fails.length, fails};
}
// auto-pick per row: the best variant that passes its gates AND differs in size from the previous pick (falls back to the best-scoring one, still REPORTED failing)
export function pickVariants(rows) {
  const out = []; let prev = null;
  for (const r of rows) { const ok = r.variants.filter(v => v.pass), pool = ok.filter(v => v.size !== prev); const best = (pool.length ? pool : ok.length ? ok : r.variants).reduce((a, b) => ((b.score ?? 0) > (a.score ?? 0) ? b : a), (pool.length ? pool : ok.length ? ok : r.variants)[0]);
    out.push({row: r.row, pick: best?.v ?? null, pass: !!best?.pass && best.size !== prev, sizeRepeat: best?.size === prev}); prev = best?.size ?? prev; }
  return out;
}
