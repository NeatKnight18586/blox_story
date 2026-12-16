// engine/cine.js — tuft 1B cinematic camera (opt-in spec `camera: 'cine'`). Pure: no three, no DOM, no clock, no Math.random.
// sampleCine(shot, localT, ctx) → {position, target, fov, roll, noise: [rx, ry, rz] (rad), lens, focus}. It wraps camera.js
// sampleCamera (the authored move) and adds, in order:
//   lens      shot `lens: 24|35|50|85` (mm on a 24 mm-wide 9:16 frame) → fov; default by size (ews/ws 24, ms 35, mcu 50, cu/ecu 85).
//             1B fix: the lens never overrides an authored fov — it applies only when the shot sets `lens` or has no `from.fov`.
//             The camera slides along its view axis so the authored subject size holds (longer lens = further back, flatter).
//   size      1B fix: ms / mcu / cu with a subject: the camera slides (one constant factor per shot, measured at mid-move) so the
//             frame height at the subject, in subject heights, sits in the size band (SIZE_BAND: the 9:16 reading of MS = head to
//             knees, MCU = head to chest, CU = head + shoulders; the whole head must fit the width).
//   ramp      shot `ramp: [{at, speed}]` remaps the move's clock (smoothstep between keys); actors keep their own time.
//   framing   ms/mcu/cu/ecu with a subject: eyes on the upper-third line, lead room toward the subject's facing, chin above
//             the caption band (58–74 % of the height). 1B fix: every listed subject (shot.subjects, else subject + string action
//             targets + rack ends, minus the `ots` foreground actor) keeps its whole head inside the frame and outside the caption
//             band, on every shot size: the aim shifts first, then the camera backs off; the eye third gives way to this.
//   antic     a moving shot starts with a counter-move over its first ANTIC.frames frames.
//   body      a critically damped follower (natural frequency per mood) with jerk / acceleration / speed caps on the position,
//             an angular-speed cap on the aim; simulated from the shot's first frame (state = the frame-0 pose at rest), so
//             frame 0 is settled and a cut never shows a catch-up. dollyZoom rides its rails (size lock) under the same caps.
//   handheld  rotation-only seeded layered sines per mood (0.3–1.5 Hz), returned as `noise`, never moves the position.
// ctx: {actorsAt(tt) → {name: [x, y, z]} marks (follow moves), eyesAt(tt) → subject eye point | null, faceAt(tt) → subject
//       facing [x, z] | null, headH (world), aspect (w/h), fps, cacheKey (optional: lets a renderer resume the simulation;
//       the output is identical with or without it), headsAt(tt) → {name: {eyes, headH, H}} (1B fix: every actor's eye point,
//       head height and body height; enables the size band and the all-subjects head fit)}.
import {sampleCamera, dollyZoomPose, EASE} from './camera.js';

export const SENSOR_W = 24, SENSOR_V = 24 * 16 / 9;                       // mm; 9:16 frame, short side = 24 mm
export const LENSES = [24, 35, 50, 85];
export const LENS_BY_SIZE = {ews: 24, ws: 24, wide: 24, establishing: 24, ms: 35, medium: 35, mcu: 50, cu: 85, close: 85, ecu: 85};
export const lensFov = mm => 360 / Math.PI * Math.atan(SENSOR_V / (2 * mm));   // vertical fov, degrees
export const shotLens = shot => shot.lens ?? LENS_BY_SIZE[shot.size] ?? 35;
export const FRAMED = ['ms', 'medium', 'mcu', 'cu', 'close', 'ecu'];
export const FRAME = {eyesY: 1 / 3, lead: .16, capTop: .58, capBottom: .74, chinGap: .01, eyeToChin: .52};   // eyesY / capTop: fraction of the height from the top
// mood camera: spring natural frequency (Hz) and handheld peak (deg)
export const MOOD_CAM = {tension: {hz: 2.0, hand: .8}, emotion: {hz: .8, hand: .3}, awe: {hz: .9, hand: .3}, comedy: {hz: 1.6, hand: .3},
  fun: {hz: 1.4, hand: .3}, payoff: {hz: 1.2, hand: 0}, default: {hz: 1.2, hand: .2}};
export const CAPS = {speed: 12, accel: 24, jerk: 120, angSpeed: 60};      // world units /s, /s², /s³; degrees /s
export const ANTIC = {frames: 4, k: .02, max: .12};                       // counter-move: k × the move's whole travel, ≤ max units, against its first 0.25 s
export const SIM_HZ = 120;                                                // integration rate (divides 24 and 30 fps)
export const HAND_BANDS = [[.3, .5, .6], [.6, .95, .3], [1.05, 1.5, .1]]; // [f lo, f hi, weight]: weights sum to 1 → peak ≤ amplitude

const D = Math.PI / 180, clamp01 = x => Math.min(1, Math.max(0, x)), smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = a => Math.hypot(a[0], a[1], a[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clampLen = (v, m) => { const l = len(v); return l > m ? scl(v, m / l) : v; };
export const moodCam = shot => MOOD_CAM[shot?.mood] ?? MOOD_CAM.default;

// ---- seeded numbers (mulberry32) --------------------------------------------------------------------------------------
export function rand(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- speed ramp: effective move time τ(t) = ∫ speed ---------------------------------------------------------------------
export function speedAt(ramp, t) {
  if (!ramp?.length) return 1;
  let k = [...ramp].sort((a, b) => a.at - b.at); if (k[0].at > 0) k = [{at: 0, speed: 1}, ...k];   // normal speed until the first key eases in
  if (t <= k[0].at) return k[0].speed;
  for (let i = 0; i < k.length - 1; i++) if (t < k[i + 1].at) return k[i].speed + (k[i + 1].speed - k[i].speed) * smooth((t - k[i].at) / Math.max(1e-6, k[i + 1].at - k[i].at));
  return k.at(-1).speed;
}
export function rampTime(ramp, t, dt = 1 / (4 * SIM_HZ)) {
  if (!ramp?.length) return t;
  let tau = 0; const n = Math.round(t / dt); for (let i = 0; i < n; i++) tau += speedAt(ramp, (i + .5) * dt) * dt; return tau + (t - n * dt) * speedAt(ramp, t);
}

// ---- handheld: rotation-only layered sines -------------------------------------------------------------------------------
export function handheld(shot, t, seed = 1) {
  const amp = shot.handheld ?? moodCam(shot).hand; if (!amp) return [0, 0, 0];
  const r = rand(seed * 7919 + 17), out = [0, 0, 0];
  for (let ax = 0; ax < 3; ax++) for (const [lo, hi, w] of HAND_BANDS) { const f = lo + (hi - lo) * r(), ph = 2 * Math.PI * r(); out[ax] += w * Math.sin(2 * Math.PI * f * t + ph); }
  return [out[0] * amp * D, out[1] * amp * D, out[2] * amp * .5 * D];   // pitch, yaw, roll (roll at half)
}

// ---- projection helpers (camera with up = +y, no roll, three.js lookAt convention) ------------------------------------
export function basis(position, target) {
  const f = norm(sub(target, position)); let r = cross(f, [0, 1, 0]); if (len(r) < 1e-6) r = [1, 0, 0]; r = norm(r); return {f, r, u: cross(r, f)};
}
// NDC of a world point: x right, y up, in [-1, 1]
export function project(cam, p, aspect) {
  const {f, r, u} = basis(cam.position, cam.target), e = sub(p, cam.position), z = dot(e, f), ty = Math.tan(cam.fov * D / 2), tx = ty * aspect;
  return {x: dot(e, r) / z / tx, y: dot(e, u) / z / ty, z};
}
const ndcToTop = y => (1 - y) / 2;   // NDC y → fraction of the height from the top
// aim the camera from `position` so the world point `p` lands at NDC (xn, yn): 2-D Newton on yaw / pitch
export function aimAt(position, p, xn, yn, fov, aspect) {
  const e = sub(p, position), dist = len(e); let yaw = Math.atan2(e[0], e[2]), pitch = Math.asin(e[1] / (dist || 1));
  const tgt = (yw, pt) => add(position, [Math.sin(yw) * Math.cos(pt) * dist, Math.sin(pt) * dist, Math.cos(yw) * Math.cos(pt) * dist]);
  const err = (yw, pt) => { const q = project({position, target: tgt(yw, pt), fov}, p, aspect); return [q.x - xn, q.y - yn]; };
  for (let i = 0; i < 6; i++) {
    const e0 = err(yaw, pitch), h = 1e-4, ey = err(yaw + h, pitch), ep = err(yaw, pitch + h);
    const J = [[(ey[0] - e0[0]) / h, (ep[0] - e0[0]) / h], [(ey[1] - e0[1]) / h, (ep[1] - e0[1]) / h]], det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
    if (Math.abs(det) < 1e-12) break;
    yaw -= (J[1][1] * e0[0] - J[0][1] * e0[1]) / det; pitch -= (-J[1][0] * e0[0] + J[0][0] * e0[1]) / det;
    pitch = Math.max(-1.45, Math.min(1.45, pitch));
  }
  return tgt(yaw, pitch);
}
// where the framing solver wants the eyes (NDC), from the camera, the subject's eyes, facing and head height
export function framingTarget(cam, eyes, face, headH, aspect, place = null) {
  const {r} = basis(cam.position, cam.target), fs = face ? face[0] * r[0] + face[1] * r[2] : 0, side = place === 'left' ? -1 : place === 'right' ? 1 : Math.abs(fs) > .25 ? Math.sign(fs) : 0;   // + = the subject looks screen-right; shot.side places it
  const xn = place ? side * FRAME.lead * 2 : -side * FRAME.lead * 2;   // lead room: the subject sits against its look (or on shot.side)
  const dist = len(sub(eyes, cam.position)), headFrac = headH / (2 * dist * Math.tan(cam.fov * D / 2));   // head height / frame height
  let top = FRAME.eyesY; const chin = top + FRAME.eyeToChin * headFrac; if (chin > FRAME.capTop - FRAME.chinGap) top -= chin - (FRAME.capTop - FRAME.chinGap);
  return {xn, yn: 1 - 2 * Math.max(.08, top), headFrac};
}

// ---- foreground layer (shot `fg`): one element near the lens on the non-subject third, fixed in the world at the shot's first
//      camera (so it parallaxes as the camera moves). → {kind, position (world), scale, cameraSpace: [x, y, z]}
export const FG = {lantern: {z: 2.8, yn: .55, xn: .95, s: .32}, post: {z: 2.1, yn: 0, xn: .7, s: 1}, leaves: {z: 1.3, yn: .68, xn: .6, s: .8}, crowd: {z: 2.3, yn: -.6, xn: .58, s: 1},
  rope: {z: 1.7, yn: -.62, xn: .2, s: 1}, rail: {z: 1.9, yn: -.7, xn: .15, s: 1}};   // REEL 2 (opt-in kinds): across the bottom of the frame
export function fgPlace(kind, cam, subjectNdcX = 0, aspect = 9 / 16) {
  const g = FG[kind]; if (!g) throw Error('unknown fg ' + kind);
  const sx = subjectNdcX > .02 ? -1 : 1, ty = Math.tan(cam.fov * D / 2), tx = ty * aspect, x = sx * g.xn * tx * g.z, y = g.yn * ty * g.z;
  const {f, r, u} = basis(cam.position, cam.target);
  return {kind, cameraSpace: [x, y, -g.z], position: add(cam.position, add(add(scl(r, x), scl(u, y)), scl(f, g.z))), scale: g.s, side: sx};
}

// ---- focus (DOF): the subject's head distance; `rack: {from?, to, at, dur}` eases (in dioptres) to another actor's head ---------
export function focusAt(shot, localT, headDist) {
  const d0 = headDist(shot.rack?.from ?? shot.subject); if (!shot.rack) return d0;   // 1B fix: `rack.from` (an over-the-shoulder starts on the foreground actor)
  const k = EASE.inOutCubic(clamp01((localT - shot.rack.at) / Math.max(1e-6, shot.rack.dur ?? .6))); if (k <= 0) return d0;
  const d1 = headDist(shot.rack.to); return 1 / (1 / d0 + (1 / d1 - 1 / d0) * k);
}

// ---- size bands + head fit (1B fix) ---------------------------------------------------------------------------------------
// v = frame height at the subject's depth / the subject's height. 9:16: MS = head to knees; MCU = head to the chest with the shoulders
// across the width; CU = head + shoulders (a turned head with hair still fits the width). The solver aims at the band centre.
export const SIZE_BAND = {ms: [.90, 1.20], medium: [.90, 1.20], mcu: [.75, .95], cu: [.55, .75], close: [.55, .75]};
export const FIT = {margin: .05, iters: 4, back: 1.07, maxBack: 12, headW: 1.5, headUp: .6, headDown: .58, headD: .42};   // around the head centre (ctx eyes = the rest-pose head centre); W + up include ~0.1 stud of acting drift off the mark   // head box around the eye point, in head heights
export const sizeV = (cam, eyes, H) => { const {f} = basis(cam.position, cam.target), z = dot(sub(eyes, cam.position), f); return 2 * z * Math.tan(cam.fov * D / 2) / H; };
export function subjectsOf(shot, names = null) {
  const s = new Set(shot.subjects ?? (shot.subject ? [shot.subject] : []));
  if (!shot.subjects) { for (const a of shot.actions ?? []) if (typeof a.target === 'string') s.add(a.target); if (shot.rack?.to) s.add(shot.rack.to); if (shot.rack?.from) s.add(shot.rack.from); }
  if (shot.ots) s.delete(shot.ots); return [...s].filter(n => !names || names.includes(n));
}
// NDC box of a head (a camera-aligned box around the eye point, its 8 corners projected: the near face grows on a close, wide
// camera): {x0, x1, y0, y1} or null behind the camera
export function headBox(cam, eyes, headH, aspect) {
  const {f, r, u} = basis(cam.position, cam.target), pts = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) pts.push(project(cam, add(eyes, add(add(scl(r, sx * FIT.headW * .5 * headH), scl(u, sy > 0 ? FIT.headUp * headH : -FIT.headDown * headH)), scl(f, sz * FIT.headD * headH))), aspect));
  if (pts.some(p => p.z <= .05)) return null;
  return {x0: Math.min(...pts.map(p => p.x)), x1: Math.max(...pts.map(p => p.x)), y0: Math.min(...pts.map(p => p.y)), y1: Math.max(...pts.map(p => p.y))};
}
const CAP_Y = [1 - 2 * FRAME.capBottom, 1 - 2 * FRAME.capTop];   // caption band in NDC y (bottom, top)
// the aim shift (NDC) that brings every head box inside the frame and above (or below) the caption band; ok false = an axis cannot
// fit (that axis then centres the boxes: best effort, the caller backs off)
export function fitShift(boxes) {
  const m = FIT.margin; if (!boxes.length) return {x: 0, y: 0, ok: true};
  let lx = -Infinity, hx = Infinity, ly = -Infinity, hy = Infinity;
  for (const b of boxes) { lx = Math.max(lx, -1 + m - b.x0); hx = Math.min(hx, 1 - m - b.x1); hy = Math.min(hy, 1 - m - b.y1);
    ly = Math.max(ly, b.y0 >= CAP_Y[1] + m || b.y1 > CAP_Y[0] - m ? CAP_Y[1] + m - b.y0 : -1 + m - b.y0); }   // a head below the band may stay below it
  const ax = (lo, hi) => lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, 0));
  return {x: ax(lx, hx), y: ax(ly, hy), ok: lx <= hx && ly <= hy};
}
const FOLLOW = ['track', 'gamecam'];
// ---- the authored move under lens + ramp + size + framing + anticipation (no body dynamics) ----------------------------
const NOFRAME = ['splitScreen', 'topDown', 'povScope', 'drone'];
export function idealAt(shot, tt, ctx) {
  const fps = ctx.fps ?? 30, tau = rampTime(shot.ramp, tt), base = sampleCamera({...shot, fps}, tau, ctx.actorsAt?.(tt) ?? {});
  if (base.split) return base;
  let {position, target, fov} = base; const aspect = ctx.aspect ?? 9 / 16, rails = shot.move === 'dollyZoom';
  if (!rails && (shot.lens != null || shot.from?.fov == null)) {   // lens: the new fov, the camera slid along its axis so the subject at the target keeps its size
    const lf = lensFov(shotLens(shot)), f0 = (shot.from?.fov ?? fov), k = lf / f0, nf = fov * k;
    position = add(target, scl(sub(position, target), Math.tan(fov * D / 2) / Math.tan(nf * D / 2))); fov = nf;
  }
  const heads = ctx.headsAt?.(tt) ?? null, main = heads?.[shot.subject] ?? null, eyes = main?.eyes ?? ctx.eyesAt?.(tt);
  const framed = !rails && shot.frame !== false && !NOFRAME.includes(shot.move);
  // size band: one factor per shot (from the move's mid-point), about the subject's eyes (a follow move: the live eyes; else the mid eyes)
  const band = SIZE_BAND[shot.size];
  if (framed && band && main && shot.sizeFit !== false) {
    const tm = (shot.duration ?? 2) / 2, hm = ctx.headsAt(tm)[shot.subject], bm = sampleCamera({...shot, fps}, rampTime(shot.ramp, tm), ctx.actorsAt?.(tm) ?? {});
    let pm = bm.position, fm = bm.fov; if (shot.lens != null || shot.from?.fov == null) { const nf = fm * lensFov(shotLens(shot)) / (shot.from?.fov ?? fm); pm = add(bm.target, scl(sub(pm, bm.target), Math.tan(fm * D / 2) / Math.tan(nf * D / 2))); fm = nf; }
    const vc = (band[0] + band[1]) / 2, vm = 2 * len(sub(hm.eyes, pm)) * Math.tan(fm * D / 2) / hm.H, k = vc / vm, pivot = FOLLOW.includes(shot.move) ? eyes : hm.eyes;
    if (shot.ots) fov = 2 / D * Math.atan(Math.tan(fov * D / 2) * k);   // over-the-shoulder: the camera stays behind the foreground actor, the fov sets the size
    else { position = add(pivot, scl(sub(position, pivot), k)); if (!FRAMED.includes(shot.size)) target = add(pivot, scl(sub(target, pivot), k)); }
  }
  { const ang = shot.angle ?? (ctx.beastSubject ? 'low' : null), hMax = ANGLE[ang];   // tuft 2B: low / eye-level heroic angle (camera at kid-eye height or lower, looking up)
    if (hMax != null) { const g = ctx.groundAt?.(position[0], position[2]) ?? 0; if (position[1] > g + hMax) position = [position[0], g + hMax, position[2]]; } }
  if (eyes && shot.subject && FRAMED.includes(shot.size) && framed) {
    const ft = framingTarget({position, target, fov}, eyes, ctx.faceAt?.(tt), main?.headH ?? ctx.headH ?? 1.2, aspect, shot.side ?? null);
    target = aimAt(position, eyes, ft.xn, ft.yn, fov, aspect);
  }
  // every listed subject's whole head: in frame, clear of the caption band (aim shift; if they cannot fit, back off and retry)
  const subs = heads && (framed || rails) && shot.frame !== false ? subjectsOf(shot, Object.keys(heads)) : [];   // dollyZoom: aim only (its size lock stays)
  if (subs.length) {
    const anchor = eyes ?? heads[subs[0]].eyes, pivot = anchor;
    for (let n = 0; n <= FIT.maxBack; n++) {
      let ok = false;
      for (let i = 0; i < FIT.iters; i++) {
        const cam = {position, target, fov}, boxes = subs.map(s => headBox(cam, heads[s].eyes, heads[s].headH, aspect));
        if (boxes.some(b => !b)) break;
        const sh = fitShift(boxes);
        if (Math.abs(sh.x) < 1e-4 && Math.abs(sh.y) < 1e-4) { ok = sh.ok; break; }
        const a = project(cam, anchor, aspect); target = aimAt(position, anchor, a.x + sh.x, a.y + sh.y, fov, aspect);
      }
      if (ok || rails) break;
      position = add(pivot, scl(sub(position, pivot), FIT.back)); target = add(pivot, scl(sub(target, pivot), FIT.back));
    }
  }
  if (ctx.beastSubject || shot.angle) { const g = ctx.groundAt?.(position[0], position[2]) ?? 0; if (position[1] < g + .3) position = [position[0], g + .3, position[2]]; }   // 2B: the head-fit back-off never takes the camera under the ground
  return {position, target, fov, roll: base.roll ?? 0};
}
export function anticipation(shot, tt, ctx) {
  const fps = ctx.fps ?? 30, Ta = ANTIC.frames / fps; if (tt >= Ta || shot.antic === false || shot.move === 'dollyZoom') return [0, 0, 0];
  const a = idealAt(shot, 0, ctx).position, b = idealAt(shot, Math.min(.25, (shot.duration ?? 1)), ctx).position, e = idealAt(shot, shot.duration ?? 1, ctx).position, d = sub(b, a), l = len(d);
  if (l < 1e-3) return [0, 0, 0];
  const w = Math.sin(Math.PI * tt / Ta) ** 2; return scl(norm(d), -Math.min(ANTIC.max, ANTIC.k * len(sub(e, a))) * w);
}

// ---- body simulation (critically damped, capped) ------------------------------------------------------------------------
const CACHE = new Map();
function stepState(S, goal, w, dt, rails) {
  if (rails) {   // dollyZoom: on rails, still under the caps (it is authored inside them; the gate measures it)
    const v = scl(sub(goal.position, S.p), 1 / dt); S.a = scl(sub(v, S.v), 1 / dt); S.v = v; S.p = goal.position; S.q = goal.target; S.fov = goal.fov; S.roll = goal.roll; return;
  }
  const carrot = clampLen(sub(goal.position, S.p), .9 * 2 * CAPS.speed / w);   // a goal further than the steady lag of a capped-speed follow is pulled in
  let aDes = clampLen(add(scl(carrot, w * w), scl(S.v, -2 * w)), CAPS.accel);
  // speed cap without a jerk spike: brake through the (jerk-limited) acceleration before the speed reaches the cap
  const sp = len(S.v), al = len(S.a), vf = sp + Math.max(0, dot(S.a, norm(S.v))) * al / (2 * CAPS.jerk);
  if (sp > 1e-9 && vf > CAPS.speed * .96) { const u = norm(S.v), along = dot(aDes, u); if (along > -CAPS.accel * .25) aDes = sub(aDes, scl(u, along + CAPS.accel * .25)); }
  S.a = add(S.a, clampLen(sub(aDes, S.a), CAPS.jerk * dt)); S.a = clampLen(S.a, CAPS.accel);
  S.v = add(S.v, scl(S.a, dt)); S.p = add(S.p, scl(S.v, dt));
  // aim point: critically damped, then the view direction turns at most angSpeed
  const qa = add(scl(sub(goal.target, S.q), w * w), scl(S.qv, -2 * w)); S.qv = add(S.qv, scl(qa, dt)); let q = add(S.q, scl(S.qv, dt));
  const d0 = S.dir, dist = len(sub(q, S.p)), d1 = norm(sub(q, S.p)), ang = Math.acos(Math.max(-1, Math.min(1, dot(d0, d1)))), maxA = CAPS.angSpeed * D * dt;
  let d = d1; if (ang > maxA) { const k = maxA / ang, m = norm(add(scl(d0, 1 - k), scl(d1, k))); d = m; q = add(S.p, scl(d, dist)); }
  S.q = q; S.dir = d;
  const fa = (goal.fov - S.fov) * w * w - 2 * w * S.fv; S.fv += fa * dt; S.fov += S.fv * dt;
  S.roll += (goal.roll - S.roll) * Math.min(1, w * dt);
}
function initState(g) { return {i: 0, p: g.position, v: [0, 0, 0], a: [0, 0, 0], q: g.target, qv: [0, 0, 0], dir: norm(sub(g.target, g.position)), fov: g.fov, fv: 0, roll: g.roll}; }
export function bodyAt(shot, localT, ctx) {
  const w = 2 * Math.PI * (shot.springHz ?? moodCam(shot).hz), dt = 1 / SIM_HZ, n = Math.max(0, Math.round(localT * SIM_HZ)), rails = shot.move === 'dollyZoom';
  const goal = tt => { const g = idealAt(shot, tt, ctx); const an = anticipation(shot, tt, ctx); return an[0] || an[1] || an[2] ? {...g, position: add(g.position, an)} : g; };
  let S = ctx.cacheKey ? CACHE.get(ctx.cacheKey) : null;
  if (!S || S.i > n) S = initState(goal(0)); else S = {...S};
  for (let i = S.i + 1; i <= n; i++) stepState(S, goal(i * dt), w, dt, rails);
  S.i = n; if (ctx.cacheKey) CACHE.set(ctx.cacheKey, {...S});
  return S;
}
export const clearCache = () => CACHE.clear();
// tuft 2B: shot `angle` (default 'low' when the subject is a beast; 'high' = authored, no clamp): max camera height above the ground
export const ANGLE = {low: 1.6, eye: 3.6};   // studs: low = below a kid's chest, eye = R6 kid eye height (LEAD .82: 4.35 × .83)
// gate: no shot holds a static camera pitched down more than `pitch` degrees for longer than `hold` s unless it authors angle: 'high'.
// frames [{position, dir (unit view), high (authored)}] at fps; static = moved < still studs and turned < rot degrees since the last frame
export function highHeld(frames, fps, {pitch = -20, hold = 1.0, still = .02, rot = .15} = {}) {
  let run = 0, max = 0, at = null;
  for (let i = 0; i < frames.length; i++) { const f = frames[i], p = f.prev ?? frames[i - 1], pd = Math.asin(Math.max(-1, Math.min(1, f.dir[1]))) / D;
    const st = !!p && len(sub(f.position, p.position)) < still && Math.acos(Math.max(-1, Math.min(1, dot(f.dir, p.dir)))) / D < rot;
    if (pd < pitch && st && !f.high) { run++; if (run > max) { max = run; at = i; } } else run = 0; }
  return {maxHeld: max / fps, at, ok: max / fps <= hold}; }

export function sampleCine(shot, localT, ctx = {}) {
  const g0 = idealAt(shot, 0, ctx); if (g0.split) return sampleCamera({...shot, fps: ctx.fps ?? 30}, localT, ctx.actorsAt?.(localT) ?? {});   // two cameras: authored as is
  const S = bodyAt(shot, localT, ctx), noise = handheld(shot, localT, (shot.seed ?? 1) + (shot.start ?? 0));
  return {position: S.p, target: S.q, fov: S.fov, roll: S.roll, noise, lens: shotLens(shot), velocity: S.v};
}

// ---- measures for the gates ----------------------------------------------------------------------------------------------
// positions sampled at fps → max speed, acceleration, jerk (finite differences) and max angular speed of the view (deg/s)
export function motionStats(shot, dur, ctx = {}, fps = 30) {
  const P = [], Dd = [], Da = []; for (let i = 0; i <= Math.round(dur * fps); i++) { const c = sampleCine(shot, i / fps, ctx); if (c.split) return null; P.push(c.position);
    const b = basis(c.position, c.target), n = c.noise; Da.push(b.f); Dd.push(norm(add(b.f, add(scl(b.u, n[0]), scl(b.r, -n[1]))))); }
  let vmax = 0, amax = 0, jmax = 0, wmax = 0, wa = 0; const h = 1 / fps, ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / D / h;
  for (let i = 1; i < P.length; i++) { vmax = Math.max(vmax, len(sub(P[i], P[i - 1])) / h); wmax = Math.max(wmax, ang(Dd[i], Dd[i - 1])); wa = Math.max(wa, ang(Da[i], Da[i - 1])); }
  for (let i = 2; i < P.length; i++) amax = Math.max(amax, len(add(sub(P[i], scl(P[i - 1], 2)), P[i - 2])) / h / h);
  for (let i = 3; i < P.length; i++) jmax = Math.max(jmax, len(sub(add(sub(P[i], scl(P[i - 1], 3)), scl(P[i - 2], 3)), P[i - 3])) / h / h / h);
  return {speed: vmax, accel: amax, jerk: jmax, angSpeed: wa, angSpeedHandheld: wmax};
}
// projected height of a subject of height H at `p` (fraction of the frame height)
export const sizeFrac = (cam, p, H) => H / (2 * len(sub(p, cam.position)) * Math.tan(cam.fov * D / 2));
