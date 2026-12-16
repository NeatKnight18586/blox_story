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
  const base = anchor ? anchorFrame(partBox(anchor.box, 'all', anchor.kind), boxes, {dir: {yaw, el}, fov, aspect, fill, anchorH: shot.framing?.anchorH ?? ty.anchorH ?? .2, fovMax: ty.fovMax ?? 80})
    : groupFrame(boxes, {dir: viewDir(y, el), fov, aspect, fill});
  const allPts = [...boxes.flatMap(corners), ...(anchor ? corners(anchor.box) : [])];
  const poseAt = (u, sl) => movePose(base, shot.move, smooth(u), sl), refit = p => Math.max(base.fov, fitFov(allPts, p.position, p.target, aspect, fill, [base.fov, anchor ? (ty.fovMax ?? 80) : Math.min(90, base.fov * 1.6)]));
  const dz = ctx.test ? deocclude(poseAt, ctx, {refit, ...(ctx.deocc ?? {})}) : {slide: 0, ok: true, tried: [], poses: []};
  const dur = shot.dur ?? 3, sample = lt => { const p = poseAt(clamp(lt / dur, 0, 1), dz.slide); return {...p, fov: refit(p)}; };
  return {ok: dz.ok, why: dz.ok ? null : 'deoccluder: no slide along the view ray clears every subject with ' + DEOCC.clear + ' studs (tried ' + dz.tried.length + ')', base, slide: dz.slide, tried: dz.tried, sample, size: ty.size, type: shot.type, anchor: shot.anchor ?? null};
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

// ======================================================================================================================================================================================
// COMPOSE BY CONSTRUCTION (owner 2026-12-10). The published math of Lino & Christie, "Efficient Composition for Virtual Camera Control" (SCA 2012) and "The Toric Space" (SIGGRAPH 2015), re-derived
// here (no code copied): a shot is specified in SCREEN terms (where each subject's eyes sit, how big its head is) + a vantage direction, and the camera is SOLVED EXACTLY, no search, no scoring.
//   ONE subject (composeOne): the distance from the fov (head height / frame height = headFrac  →  d = headH / (headFrac · 2 tan(fov/2)); an `extent` + `frac` + axis 'h' | 'w' sizes a set instead of a head);
//     the camera stands on the vantage ray from the eyes; its aim is turned (2-D Newton, cine.js aimAt) until the eyes land on the asked screen point. Exact to 1e-6 NDC.
//   TWO subjects (composeToric): the TORIC manifold. Rays through the two screen points subtend the angle alpha at the camera (known from the fov + the two NDC points); the camera lies on the surface of revolution
//     {C : angle(A - C, B - C) = alpha} round the A-B axis. The vantage (yaw, el) picks the point of that surface on the ray from the midpoint of A and B (the angle falls monotonically from pi at the midpoint to 0,
//     so the distance is found by bisection: exact, not a search over cameras). The orientation then comes from the two ray pairs (a triad rotation, no roll constraint): both subjects land EXACTLY on their screen points.
//     THREE subjects: the toric pair is the outer two (left / right third); the third is placed by the staggering of the actors and only REPORTED (screen point + head size).
// All numbers are fractions of the frame from the TOP-LEFT (x 0 = left, y 0 = top), like a director reads a monitor; NDC conversion inside.
export const R6 = {head: 1.2, torso: 2.0, eyeBelowTop: .55};   // R6 studs: head height, torso (head to waist = head + torso), eyes sit .55 below the top of the head
// default numbers measured from the owner's reference hits (Gneef, Noobified): MED eye line 30-38 % from the top, head-to-waist 45-60 % of the frame height, eye level or 5-10 deg low;
// CU face 25-35 % of the frame height, eyes on the upper third; two/three-shots on the left / right thirds, staggered in depth; WIDE one centred subject, the fleet beyond.
export const COMPOSITION = {
  // MED (9:16 portrait: at 8 studs the frame is only ~3.7 studs wide, so a waist-up two-shot of figures 2.4 studs apart puts the two faces at x .2 / .8 = inside the left / right thirds; the third actor stands behind them in depth)
  MED: {fov: 50, el: -5, eyeTop: .34, xs: [.2, .8], nominalDist: 8, band: {eyeTop: [.30, .38], headToWaist: [.35, .60]}},
  CU: {fov: 50, el: -3, eyeTop: 1 / 3, x: .5, face: .30, nominalDist: 4, band: {eyeTop: [.28, .38], face: [.25, .35]}},
  WIDE: {fov: 60, el: 20, centre: {x: .5, y: .62}, setW: 14, widthFrac: .85, nominalDist: 25, band: {widthFrac: [.7, .95]}},
  // REFERENCE-MATCH setups (opt-in, deck-set match 2026-12-10; the numbers are TARGETS from stories/sea-rope/sets.json reference.frames, overridden per frame by frame.spec)
  ONE: {fov: 50, el: 2, eyeTop: .24, x: .5, head: .15, nominalDist: 9},                 // A MEDIUM (head to knee) / C CLOSE-UP (head and chest): one subject, head = head height / frame height
  TWO: {fov: 50, el: 2, eyeTop: .27, xs: [.27, .73], nominalDist: 11},                  // B TWO-SHOT: the pair on the left / right thirds
  GROUP: {fov: 50, el: 6, eyeTop: .34, xs: [.27, .73], nominalDist: 12},                // D GROUP: the outer two on the thirds, the third staggered between them in depth
  SCALE: {fov: 60, el: 4, eyeTop: .56, x: .42, head: .12, nominalDist: 9},              // E SCALE: one subject big in the lower frame, the camera looking up past it at the fleet
};
const ndc = (x, y) => [2 * x - 1, 1 - 2 * y];
const tanHalf = fov => Math.tan(fov * D / 2);
// unit vector FROM the subject TO the camera for a vantage yaw round +y from +z (viewDir) and el above the horizon
export const vantageDir = (yaw, el) => viewDir(yaw, el);
// frame height at depth z for a vertical fov
export const frameHeightAt = (z, fov) => 2 * z * tanHalf(fov);
// ONE subject. subject = {eyes: [x, y, z], headH?} ; spec = {x, y (screen fractions of the eyes), head (head height / frame height) | extent + frac + axis}; vantage = {yaw, el, ref?: [x,y,z] the point the vantage ray starts from (default eyes)}
export function composeOne(subject, spec, {fov, aspect = 9 / 16, yaw = 0, el = 0, ref = null} = {}) {
  const E = subject.eyes, [xn, yn] = ndc(spec.x, spec.y), th = tanHalf(fov), axis = spec.axis ?? 'h';
  const extent = spec.extent ?? subject.headH ?? R6.head, frac = spec.frac ?? spec.head;
  if (!(frac > 0)) throw Error('composeOne: no size (spec.head or spec.frac)');
  const depth = extent / (frac * 2 * th * (axis === 'w' ? aspect : 1));   // depth along the optical axis
  const dir = vantageDir(yaw, el), R = ref ?? E; let dist = depth, P = null, T = null;
  for (let k = 0; k < 6; k++) {   // the eyes sit off the optical axis: depth = dist · cos(off-axis angle); refine dist until the depth is the asked one
    P = add(R, scl(dir, dist)); T = aimAt(P, E, xn, yn, fov, aspect);
    const z = project({position: P, target: T, fov}, E, aspect).z; if (Math.abs(z - depth) < 1e-9) break; dist *= depth / z; }
  return {position: P, target: T, fov, dist, depth, ndc: [xn, yn], pitch: Math.asin(clamp(norm(sub(T, P))[1], -1, 1)) / D};
}
// the angle (rad) the segment A-B subtends at C
const subtended = (A, B, C) => { const a = norm(sub(A, C)), b = norm(sub(B, C)); return Math.acos(clamp(dot(a, b), -1, 1)); };
// TWO subjects (toric). A, B = world points (the eyes); sA, sB = {x, y} screen fractions. Returns the exact camera {position, target, fov, roll (deg), err (max NDC error of the no-roll camera the engine renders), alpha, dist}
export function composeToric(A, B, sA, sB, {fov, aspect = 9 / 16, yaw = 0, el = 0, level = true} = {}) {
  let yB = sB.y, out = null;
  for (let it = 0; it < (level ? 24 : 1); it++) {   // LEVEL: eyes at different heights make the exact toric camera roll; pin A and slide B's screen height until the camera has no roll (the engine renders no roll)
    out = toric(A, B, sA, {x: sB.x, y: yB}, {fov, aspect, yaw, el}); if (!level || Math.abs(out.roll) < 1e-4) break;
    yB = screenOf(out, B, aspect).y; }
  return out;
}
function toric(A, B, sA, sB, {fov, aspect, yaw, el}) {
  const ty = tanHalf(fov), tx = ty * aspect, [ax, ay] = ndc(sA.x, sA.y), [bx, by] = ndc(sB.x, sB.y);
  const cA = norm([ax * tx, ay * ty, -1]), cB = norm([bx * tx, by * ty, -1]), alpha = Math.acos(clamp(dot(cA, cB), -1, 1));   // camera coordinates (right, up, back): right-handed, like the world
  if (!(alpha > 1e-4)) throw Error('composeToric: the two screen points coincide');
  const M = scl(add(A, B), .5), dir = vantageDir(yaw, el), D0 = len(sub(B, A));
  let lo = 1e-3, hi = Math.max(400, D0 * 400); if (subtended(A, B, add(M, scl(dir, lo))) < alpha) throw Error('composeToric: the subjects are too close for this screen separation (no camera on the vantage ray)');
  for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (subtended(A, B, add(M, scl(dir, mid))) > alpha) lo = mid; else hi = mid; }   // angle falls with distance
  const dist = (lo + hi) / 2, C = add(M, scl(dir, dist));
  // orientation: the triad rotation taking the world rays (C to A, C to B) onto the camera rays (cA, cB)
  const wA = norm(sub(A, C)), wB = norm(sub(B, C)), w3 = norm(cross3(wA, wB)), w2 = cross3(w3, wA), c3 = norm(cross3(cA, cB)), c2 = cross3(c3, cA);
  const comb = k => add(add(scl(wA, cA[k]), scl(w2, c2[k])), scl(w3, c3[k]));   // camera axis k (0 right, 1 up, 2 back) in world coordinates: a proper rotation
  const r = comb(0), u = comb(1), f = scl(comb(2), -1), r0 = norm(cross3(f, [0, 1, 0])), roll = Math.asin(clamp(dot(u, r0), -1, 1)) / D;
  if (!(u[1] > 0)) throw Error('composeToric: the camera would be upside down (the subjects are in the wrong screen order for this vantage side)');
  const cam = {position: C, target: add(C, scl(f, dist)), fov};   // what the engine renders: no roll
  const err = Math.max(...[[A, ax, ay], [B, bx, by]].map(([p, x, y]) => { const q = project(cam, p, aspect); return Math.max(Math.abs(q.x - x), Math.abs(q.y - y)); }));
  return {...cam, dist, alpha: alpha / D, roll, err};
}
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// where a world point lands (fractions from the top-left) and its head size, for a camera: the numbers every gate reads
export function screenOf(cam, p, aspect = 9 / 16) { const q = project(cam, p, aspect); return {x: (q.x + 1) / 2, y: (1 - q.y) / 2, z: q.z}; }
export const headFrac = (cam, eyes, headH = R6.head) => headH / frameHeightAt(project(cam, eyes, 9 / 16).z, cam.fov);
// the horizon line as a fraction from the top (infinite distance): negative / above 1 = off screen. Camera pitch p (down positive) puts it at (1 - tan(p) / tan(fov/2)) / 2 from the top.
export function horizonY(cam) { const f = norm(sub(cam.target, cam.position)), pitch = Math.asin(clamp(-f[1], -1, 1)); return (1 - Math.tan(pitch) / tanHalf(cam.fov)) / 2; }
// ---- the three set-camera templates: each returns {cam, numbers} from the actors' world positions -----------------------------------------------------------------------------
// actors = [{id, eyes: [x,y,z], headH, feetY}] in screen order left → right. yawVariant: degrees round the group centre (0 = the camera straight on the side the actors face; +25 / -25).
// `facing` = the horizontal unit direction [x, z] the actors face (toward the camera side): yaw 0 puts the camera on that line.
export function setupCamera(kind, actors, {facing, yawVariant = 0, aspect = 9 / 16, spec = null} = {}) {
  const S = {...COMPOSITION[kind], ...(spec ?? {})}; if (!S.fov) throw Error('setupCamera: unknown setup ' + kind);
  const base = Math.atan2(facing[0], facing[1]) / D, yaw = base + yawVariant, n = actors.length;
  if (!n) throw Error('setupCamera: no actors');
  const centre = scl(actors.reduce((s, a) => add(s, a.eyes), [0, 0, 0]), 1 / n), numbers = {kind, yawVariant, yaw: +yaw.toFixed(2), n};
  let cam;
  if (kind === 'CU' || kind === 'ONE' || kind === 'SCALE') { const a = actors[0]; cam = composeOne(a, {x: S.x, y: S.eyeTop, head: S.head ?? S.face}, {fov: S.fov, aspect, yaw, el: S.el}); }
  else if (kind === 'WIDE') { const g = {eyes: [centre[0], actors[0].feetY + 1.2, centre[2]]};   // the set's centre point at deck + 1.2 studs
    cam = composeOne(g, {x: S.centre.x, y: S.centre.y, extent: S.setW, frac: S.widthFrac, axis: 'w'}, {fov: S.fov, aspect, yaw, el: S.el}); }
  else { const ordered = [...actors].sort((p, q) => dot(sub(p.eyes, centre), facingRight(facing)) - dot(sub(q.eyes, centre), facingRight(facing)));   // left → right as the camera sees them
    const L = ordered[0], Rr = ordered[ordered.length - 1];
    if (n === 1) cam = composeOne(L, {x: .5, y: S.eyeTop, head: S.headToWaist * R6.head / (R6.head + R6.torso)}, {fov: S.fov, aspect, yaw, el: S.el});
    else cam = composeToric(L.eyes, Rr.eyes, {x: S.xs[0], y: S.eyeTop}, {x: S.xs[1], y: S.eyeTop}, {fov: S.fov, aspect, yaw, el: S.el}); }
  numbers.cam = {position: cam.position.map(v => +v.toFixed(3)), target: cam.target.map(v => +v.toFixed(3)), fov: cam.fov}; numbers.dist = +len(sub(cam.position, centre)).toFixed(2); numbers.roll = cam.roll == null ? 0 : +cam.roll.toFixed(2); numbers.err = cam.err == null ? 0 : +cam.err.toFixed(6);
  numbers.actors = Object.fromEntries(actors.map(a => { const s = screenOf(cam, a.eyes, aspect), h = (a.headH ?? R6.head) / frameHeightAt(s.z, cam.fov);
    return [a.id, {x: +s.x.toFixed(3), eyeY: +s.y.toFixed(3), head: +h.toFixed(3), headToWaist: +(h * (R6.head + R6.torso) / R6.head).toFixed(3), depth: +s.z.toFixed(2)}]; }));
  numbers.horizon = +horizonY(cam).toFixed(3); numbers.camY = +cam.position[1].toFixed(2);
  return {cam, numbers};
}
// the camera's right in the world for actors facing `facing` (camera looking against it): used to order the actors left → right
const facingRight = facing => { const f = [-facing[0], 0, -facing[1]]; return cross3(f, [0, 1, 0]); };
