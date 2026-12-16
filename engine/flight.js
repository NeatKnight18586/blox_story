// engine/flight.js — CAMERA V2 "FLIGHT RAIL" (format 8, opt-in shot `flight`). Pure: no three, no DOM, no clock, no Math.random.
// ONE continuous camera flies subject to subject: a flight = ordered STOPS, each an existing camtpl template solved on its subject and
// anchored to a word (shot-local seconds `t` = the word onset). The framing lands FLIGHT.arrive (0.10 s) before the word, then keeps drifting.
//   position: centripetal Catmull-Rom through the stop poses; time-warped by a C1 Hermite on arc length (speed at a stop = dwell × the slower
//             neighbouring segment's mean speed: it never stops); look-at splined separately and LEADING the move (FLIGHT.look s ahead, scaled
//             by the local speed); fov / roll eased per segment (tan space).
//   stop types: establish (high, wide, the whole place in frame, its view axis matched to the next stop so the descent flies forward) ·
//               frame (default: template → low (camH above the ground) wide lens (FLIGHT.lens mm), template distance) · follow (tracks a moving
//               subject: actor or story prop) · reveal (starts behind the foreground point `fg`, slides past it) · crash (accelerating dolly +
//               fov narrowing into the target over 1–2 s).
//   stop options: tpl (camtpl kind, default ms), subject, side (±1), xn (NDC x of the subject), lens (mm), camH, dutch (lowDutch: 1.2 studs, roll
//               8–15°, fov 80–90), behind (camera behind the subject), place {at, r} (establish), fg [x,y,z] + revealDur + revealH (reveal);
//               flight.punch: [shot-local word times] — FOV punch on stressed words, applied only inside a slow drift.
//   checks (warn, buildFlight().report): turn > 120° between consecutive stops, backtrack toward an earlier stop, speed change > 2× between
//               segments, segments above the speed cap (= whips); clearance ≥ 0.6 studs (ctx.clearance) except declared pass-bys, fixed by
//               arcing the segment up (then around) and logged. Motion blur: blurAt(t) = screen speed > 2 % of the frame width per frame.
// ctx: {fps, aspect, duration, subjectAt(name, lt) → {eyes, headH, H, foot, face} | null, propAt(name, lt) → {centre, H} | null, groundAt(x, z),
//       clear?(a, b, ignore) → bool, clearance?(p) → studs to the nearest geometry (capped), cacheKey?}. Everything is solved once per shot
//       (memoised by cacheKey) from pure inputs, so sample(t) is a pure function of t (seek-safe).
import {lensFov, aimAt, project} from './cine.js';
import {solvePose} from './camtpl.js';

export const FLIGHT = {
  arrive: .10, look: .22, dwell: .30, actorR: 1.1, bodyR: 1.0, yn: .25, lowH: 4.5, lens: 22, lensRange: [18, 24], camH: 2.0, camHRange: [1.5, 2.5], minGap: .15,
  drift: {min: .02, window: .5}, endPush: .03, endSlide: .3, endMin: .20, hold: {window: .5, min: .02}, pass: {share: .35, dur: .35, face: .08, blurShare: .15, min: .05, hz: 30},
  establish: {lens: 24, elev: 38, pad: 1.15, pre: .08, hView: .9, alt: [12, 22], pitch: [20, 35], horizon: [.15, .30], easeMin: .6, pitchGrid: [20, 22, 24, 26, 28, 30, 33, 35], lensRange: [18, 24], fovGrid: [84, 86, 88, 91, 94, 97, 99], altGrid: [12, 14, 16, 18, 20, 22]},   // L1-FIX: altitude 12–22 studs, 20–35° down, the horizon in the top 15–30 % of the frame, the whole place inside
  crash: {camMin: 2.5, dur: 1.4, range: [1, 2], fovK: .45, close: 5, arriveV: 2.2, darkDepth: 6, targetUp: 2.5, groundMax: .10},   // L1-FIX: a named subject or a declared dark area ≥ 6 studs deep; the last frame is centred on it, never on the ground
  frame: {dist: [5, 8], camK: [.60, .75], pitch: [-10, 10], h: [.45, .65], faceTop: 1 / 3, headroom: .10, lens: [28, 35], fov: [lensFov(35), lensFov(28)], faceR: 4, ideal: {h: .55, dist: 6.5, pitch: 1.5, faceY: .22, headroom: .17}, dGrid: [5.05, 5.4, 5.7, 6, 6.3, 6.6, 6.9, 7.2, 7.6, 7.95], hGrid: [.5, .53, .55, .57], ynGrid: [.34, .4, .5, .58], keep: 400, coherence: 1, solve: {lens: [28, 35], fov: [lensFov(35) + .05, lensFov(28) - .05], dist: [5.02, 7.95], camK: [.601, .745], pitch: [-9.4, 9.4], h: [.46, .57], faceTop: .325, headroom: .11, faceR: 4}},   // L1-FIX lowWide targets (owner 2026-12-01)
  reveal: {dur: .9, behind: 1.4, dwell: .6},
  follow: {back: 3.6, up: 1.0, side: 1.2, ahead: .6, blend: .35},
  framedBox: .6, lookHold: .6, framedWin: [0, .6], speedCap: 26, turnMax: 120, speedJump: 2, clearance: .6, arcUp: [1, 2, 4, 7, 11], arcSide: [1.5, -1.5, 3, -3, 6, -6], sampleHz: 30,
  blur: {speed: .02, sub: 8, min: 3, stepPx: 4},
  dutch: {h: 1.2, roll: 11, rollRange: [8, 15], fov: 85, fovRange: [80, 90]},
  punch: {k: .12, kRange: [.10, .15], rise: .10, settle: .4, slow: .01},
};
export const STOP_TYPES = ['establish', 'frame', 'follow', 'reveal', 'crash', 'rope'];   // SEA-ROPE opt-in 'rope': the lens travels along a rope (stop.rope = name, stop.f = fraction 0..1; ctx.ropeAt(name, f, lt) → {p, dir})
const D = Math.PI / 180, add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const len = a => Math.hypot(a[0], a[1], a[2]), lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), clamp01 = x => clamp(x, 0, 1), smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const norm = a => { const l = len(a) || 1; return scl(a, 1 / l); }, hnorm = a => { const l = Math.hypot(a[0], a[2]) || 1; return [a[0] / l, 0, a[2] / l]; };
const tanH = f => Math.tan(f * D / 2), fovOfTan = k => 2 * Math.atan(k) / D;
const angle = (a, b) => Math.acos(clamp((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / ((len(a) * len(b)) || 1), -1, 1)) / D;

// ---- centripetal Catmull-Rom (alpha 0.5) through points; segment i runs p[i] → p[i+1], tau in [0, 1] ----------------------------------------
export function crPoint(P, i, tau) {
  const n = P.length, p1 = P[i], p2 = P[Math.min(n - 1, i + 1)], p0 = i > 0 ? P[i - 1] : sub(scl(p1, 2), p2), p3 = i + 2 < n ? P[i + 2] : sub(scl(p2, 2), p1);
  const kt = (a, b) => Math.max(1e-4, Math.sqrt(len(sub(b, a)))), t0 = 0, t1 = kt(p0, p1), t2 = t1 + kt(p1, p2), t3 = t2 + kt(p2, p3), t = lerp(t1, t2, tau);
  const L = (a, b, ta, tb) => lerp3(a, b, (t - ta) / (tb - ta));
  const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3), B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
  return L(B1, B2, t1, t2);
}
const ARC_N = 48;
function arcTable(P, i) { const s = [0]; let prev = crPoint(P, i, 0); for (let k = 1; k <= ARC_N; k++) { const q = crPoint(P, i, k / ARC_N); s.push(s[k - 1] + len(sub(q, prev))); prev = q; } return s; }
const tauAt = (tab, frac) => { const target = frac * tab[ARC_N]; let k = 1; while (k < ARC_N && tab[k] < target) k++; const a = tab[k - 1], b = tab[k]; return (k - 1 + (b > a ? (target - a) / (b - a) : 0)) / ARC_N; };
// cubic Hermite on arc length: segment k from (t0, s0, v0) to (t1, s1, v1); monotone while v ≤ 3 × mean speed
const hermite = (t0, t1, s0, s1, v0, v1, t) => { const h = t1 - t0, x = clamp01((t - t0) / h), x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * s0 + (x3 - 2 * x2 + x) * h * v0 + (-2 * x3 + 3 * x2) * s1 + (x3 - x2) * h * v1; };


// ---- framing measure + judge (pure; the same numbers the solver targets and the framing gate checks) ---------------------------------------
const fovOfTanV = k => 2 * Math.atan(k) / D;
// subject S {foot, eyes, H}: height share of the frame, face (eyes) position from the top, headroom above the head, distance, pitch (deg, + = up)
export function framing(cam, S, aspect = 9 / 16) {
  const top = [S.foot[0], S.foot[1] + (S.H ?? 5.3), S.foot[2]], a = project(cam, S.foot, aspect), b = project(cam, top, aspect), e = project(cam, S.eyes, aspect), d = sub(cam.target, cam.position);
  return {dist: len(sub(S.eyes, cam.position)), pitch: Math.asin(clamp(d[1] / (len(d) || 1), -1, 1)) / D, h: (b.y - a.y) / 2, faceY: (1 - e.y) / 2, headroom: (1 - b.y) / 2, faceX: e.x, depth: e.z};
}
const pc = v => `${(v * 100).toFixed(0)} %`;
// m: {dist, camH, pitch, h, faceY, headroom, second, faceNear?} → the list of failed targets (empty = PASS)
export function frameJudge(m, F = FLIGHT.frame) {
  const f = [], out = (v, [a, b]) => v < a - 1e-6 || v > b + 1e-6;
  if (out(m.dist, F.dist)) f.push(`distance ${m.dist.toFixed(1)} studs (${F.dist.join('–')})`);
  if (m.camK !== undefined && out(m.camK, F.camK)) f.push(`camera height ${m.camH.toFixed(2)} studs = ${m.camK.toFixed(2)} × the subject (${F.camK.join('–')})`);   // owner A (2026-12-01): lens height = 0.60–0.75 × the subject's height
  if (m.fov !== undefined && out(m.fov, F.fov)) f.push(`lens ${(24 * 16 / 9 / (2 * Math.tan(m.fov * D / 2))).toFixed(0)} mm (${F.lens.join('–')} mm at an arrival)`);   // owner (2026-12-01): 28–35 mm equivalent at frame / reveal arrivals + dwells; 18–24 mm only for establish, pass-by, follow
  if (out(m.pitch, F.pitch)) f.push(`pitch ${m.pitch.toFixed(1)}° (${F.pitch.join(' … ')})`);
  if (out(m.h, F.h)) f.push(`subject height ${pc(m.h)} (${pc(F.h[0])}–${pc(F.h[1])})`);
  if (m.faceY > F.faceTop + 1e-6) f.push(`face at ${pc(m.faceY)} from the top (upper third ≤ ${pc(F.faceTop)})`);
  if (m.headroom < F.headroom - 1e-6) f.push(`headroom ${pc(m.headroom)} (≥ ${pc(F.headroom)})`);
  if (m.second !== undefined && !m.second) f.push('no second element behind the subject');
  if (m.faceNear) f.push(`lens ${m.faceNear.toFixed(1)} studs from a face (< ${F.faceR})`);
  return f;
}
// background behind the subject (owner review: never only ground): rays through a 4 × 7 grid of the frame (the centre columns, where the subject stands, are skipped) march over the terrain
// (ctx.groundAt, 120 studs): a ray that never meets the ground sees sky, trees or the set. ground share ≤ 75 %, and ≥ 50 % of the rays through the top 30 % of the frame are background.
export function bgMeasure(cam, ctx, aspect = 9 / 16) {
  const f = norm(sub(cam.target, cam.position)), r0 = norm([f[2], 0, -f[0]]), r = len(r0) > 1e-6 ? r0 : [1, 0, 0], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], ty = tanH(cam.fov), tx = ty * aspect;
  let n = 0, g = 0, tn = 0, tg = 0;
  for (const cx of [-.75, -.4, .4, .75]) for (const cy of [.85, .6, .3, 0, -.3, -.6, -.85]) { const d = norm(add(f, add(scl(r, cx * tx), scl(u, -cy * ty)))); let hit = false;   /* u = r × f points DOWN in this basis */
    if (ctx.rayGround) hit = ctx.rayGround(cam.position, d, 120); else for (let k = 1; k <= 30 && !hit; k++) { const p = add(cam.position, scl(d, k * 4)); if (p[1] < groundOf(ctx, p[0], p[2])) hit = true; }   // the real terrain mesh when the scene gives a ray, else the heightfield
    n++; if (hit) g++; if (cy > .4) { tn++; if (hit) tg++; } }
  return {ground: g / n, topNonGround: 1 - tg / tn};
}
export const bgFails = (m, B = {ground: .75, top: .5}) => [m.ground > B.ground + 1e-9 && `ground fills ${(m.ground * 100).toFixed(0)} % behind the subject (≤ ${B.ground * 100} %)`, m.topNonGround < B.top - 1e-9 && `only ${(m.topNonGround * 100).toFixed(0)} % of the top 30 % is background (≥ ${B.top * 100} %)`].filter(Boolean);
// who is around the subject at T (fetched once per stop): people's eyes, declared props / points
function aroundOf(ctx, T, stop) {
  const dec = [].concat(stop.second ?? []);
  return {people: (ctx.names ?? []).filter(n => n !== stop.subject).map(n => ({n, eyes: ctx.subjectAt(n, T)?.eyes})).filter(x => x.eyes), all: (ctx.names ?? []).map(n => ctx.subjectAt(n, T)?.eyes).filter(Boolean),
    props: dec.filter(x => typeof x === 'string').map(n => ({n, c: ctx.propAt?.(n, T)?.centre ?? ctx.subjectAt(n, T)?.eyes})).filter(x => x.c), pts: Array.isArray(stop.second?.[0]) ? stop.second : Array.isArray(stop.second) && typeof stop.second[0] === 'number' ? [stop.second] : []};
}
// another person / prop behind the subject, inside the frame
function secondOf(cam, S, A, aspect) {
  const sd = project(cam, S.eyes, aspect).z, seen = (c, minZ) => { const q = project(cam, c, aspect); return q.z > minZ && Math.abs(q.x) <= .9 && Math.abs(q.y) <= .9; };
  for (const o of A.people) if (seen(o.eyes, sd + .8)) return o.n;   // a person behind the subject
  for (const o of A.props) if (seen(o.c, sd - 1)) return o.n;   // a declared prop (may sit beside the subject, never in front of it)
  for (const c of A.pts) if (seen(c, sd + .8)) return 'point';   // a declared world feature (a point)
  return null;
}
const faceNear = (A, pos, R) => { let m = 99; for (const e of A.all) m = Math.min(m, len(sub(e, pos))); return m < R ? m : 0; };
// candidate lowWide stops for an actor subject, solved from the framing targets: distance × camera height × subject height share × face height on a grid, sorted by cost
function frameCands(hd, S, ctx, stop, T, aspect, A) {
  const F = FLIGHT.frame, eyes = S.eyes, gF = groundOf(ctx, S.foot[0], S.foot[2]), xn = stop.xn ?? 0, Hs = S.H ?? 5.3, out = [];
  const Ds = stop.dist !== undefined ? [clamp(stop.dist, ...F.dist)] : F.dGrid, CH = (stop.camK !== undefined ? [clamp(stop.camK, ...F.camK)] : [.605, .64, .68, .72, .745]).map(k => k * Hs);
  for (const D0 of Ds) for (const camH of CH) {
    const dh = Math.sqrt(Math.max(1, D0 * D0 - (eyes[1] - gF - camH) ** 2)), x = eyes[0] + hd[0] * dh, z = eyes[2] + hd[2] * dh, pos = [x, gF + camH, z];   // camera height = studs above the SUBJECT's feet (chest height)
    if (groundOf(ctx, x, z) > gF + camH - .6) continue;   // terrain under the lens (a slope rising toward the camera): this swing cannot hold the height
    const camHn = camH;
    for (const hT of F.hGrid) for (const yn of F.ynGrid) {
      let fov = clamp(fovOfTanV(Hs / (2 * D0 * hT)), ...F.fov), target = null;
      for (let it = 0; it < 3; it++) { target = aimAt(pos, eyes, xn, yn, fov, aspect); const m = framing({position: pos, target, fov}, S, aspect); fov = clamp(fovOfTanV(tanH(fov) * m.h / hT), ...F.fov); }
      target = aimAt(pos, eyes, xn, yn, fov, aspect);
      const cam = {position: pos, target, fov}, m = {...framing(cam, S, aspect), fov, camH: camHn, camK: camHn / Hs, second: secondOf(cam, S, A, aspect), faceNear: faceNear(A, pos, F.faceR)}, fails = frameJudge(m, F.solve), I = F.ideal;   // the solver aims INSIDE the gate's limits (F.solve), so the render's hair / hat / pose never tips it over
      const cost = fails.length * 100 + (m.faceNear ? 300 : 0) + ((m.h - I.h) / .1) ** 2 + ((m.dist - I.dist) / 1.5) ** 2 + ((m.pitch - I.pitch) / 6.5) ** 2 + ((m.faceY - I.faceY) / .1) ** 2 + ((m.headroom - I.headroom) / .08) ** 2;
      out.push({position: pos, target, fov, roll: 0, eyes, frame: m, fails, cost});
    }
  }
  return out.sort((a, b) => a.cost - b.cost);
}

// ---- stop poses ------------------------------------------------------------------------------------------------------------------------
const groundOf = (ctx, x, z) => ctx.groundAt?.(x, z) ?? 0;
export const lensOf = stop => clamp(stop.lens ?? FLIGHT.lens, ...FLIGHT.lensRange);
// a template pose made low + wide: the template's distance (× distK), the wide lens (FLIGHT.lens mm), camera camH above the ground, eyes on the upper third
export function lowWide(pose, eyes, ctx, stop) {
  const dutch = !!stop.dutch, fov1 = dutch ? clamp(stop.dutch.fov ?? FLIGHT.dutch.fov, ...FLIGHT.dutch.fovRange) : lensFov(lensOf(stop));
  const d0 = len(sub(pose.position, eyes)), d1 = d0 * (stop.distK ?? 1), hd = hnorm(sub(pose.position, eyes));   // the template's distance, a wider lens: more world around the subject
  const camH = dutch ? FLIGHT.dutch.h : clamp(stop.camH ?? FLIGHT.camH, ...FLIGHT.camHRange);
  let dh = Math.max(1.4, Math.sqrt(Math.max(0, d1 * d1 - (eyes[1] - groundOf(ctx, eyes[0], eyes[2]) - camH) ** 2)));
  const gS = groundOf(ctx, eyes[0], eyes[2]), at = dh2 => { const x = eyes[0] + hd[0] * dh2, z = eyes[2] + hd[2] * dh2; return [x, Math.max(groundOf(ctx, x, z), gS) + camH, z]; };   // on a slope: camH above the higher of the two grounds (never under the chin)
  const position = at(dh), aspect = ctx.aspect ?? 9 / 16;
  const target = aimAt(position, eyes, stop.xn ?? 0, stop.yn ?? FLIGHT.yn, fov1, aspect);
  const roll = dutch ? (stop.dutch.roll ?? FLIGHT.dutch.roll) * (stop.side ?? 1) : 0;
  return {position, target, fov: fov1, roll, eyes};
}
const SWINGS = [0, 15, -15, 30, -30, 45, -45, 60, -60, 90, -90, 120, -120, 150, -150, 180];
// another actor (a vertical capsule, r FLIGHT.actorR) between the camera and the subject's eyes, or the camera inside one
export function actorBlocks(ctx, t, who, cam, eyes) {
  for (const n of ctx.names ?? []) { if (n === who) continue; const o = ctx.subjectAt(n, t); if (!o?.foot) continue; const r = FLIGHT.actorR * (o.H ?? 5.3) / 5.3;
    for (let k = 0; k <= 12; k++) { const p = lerp3(cam, eyes, k / 12), y = clamp(p[1], o.foot[1], o.foot[1] + (o.H ?? 5.3)); if (Math.hypot(p[0] - o.foot[0], p[1] - y, p[2] - o.foot[2]) < r) return true; } }
  return false; }
function solveFrame(stop, ctx, T, i, prev = null, next = null) {
  const at = T, sub0 = stop.subject, kind = stop.tpl ?? 'ms';
  const flip = q => q && stop.behind ? {...q, face: [-q.face[0], -q.face[1]]} : q;   // behind: the camera sits behind the subject (looks where it looks)
  const tctx = {...ctx, subjectAt: n => flip(ctx.subjectAt(n, at)), propAt: n => ctx.propAt?.(n, at) ?? null, fps: ctx.fps ?? 60};
  const shot = {id: `F${i}`, tpl: kind === 'insert' ? {kind, prop: sub0, side: stop.side ?? 1} : {kind, who: sub0, side: stop.side ?? 1}, move: 'static', duration: 1};
  const S = kind === 'insert' ? null : ctx.subjectAt(sub0, at), eyes = S ? S.eyes : ctx.propAt?.(sub0, at)?.centre;
  if (!eyes) throw Error(`flight stop ${i}: subject "${sub0}" not found at ${at.toFixed(2)} s`);
  const geo = new Map(), aspect = ctx.aspect ?? 9 / 16, all = [], around = S ? aroundOf(ctx, at, stop) : null;
  for (const swing of stop.swing !== undefined ? [stop.swing] : SWINGS) {
    const p = solvePose(shot, 0, tctx, {swing, pull: 1}); if (!p) continue;
    const cs = S && !stop.dutch ? frameCands(hnorm(sub(p.position, eyes)), S, ctx, stop, at, aspect, around) : [{...lowWide(p, eyes, ctx, stop), fails: [], cost: 0}];   // L1-FIX: an actor is framed from the targets; a prop / dutch stop keeps the template distance
    for (const q of cs) all.push({...q, swing, cost: q.cost + [prev, next].reduce((a, nb) => a + (nb ? (nb.eyes ? FLIGHT.frame.coherence * len(sub(sub(q.position, eyes), sub(nb.position, nb.eyes))) : .25 * len(sub(q.position, nb.position))) : 0), 0)});   // coherence: the lens sits at the SAME offset from this subject as it did from the last one (a parallel glide: the look direction barely turns)
  }
  all.sort((a, b) => a.cost - b.cost);
  let best = null, tested = 0, evals = 0; const rank = c => [c.clear ? 0 : 1, c.fails.length + (c.frame?.faceNear ? 3 : 0), c.cost], better = (a, b) => { const x = rank(a), y = rank(b); for (let k = 0; k < 3; k++) if (x[k] !== y[k]) return x[k] < y[k]; return false; };
  for (const q of all) {
    const gk = q.position.map(v => v.toFixed(2)).join(); let g = geo.get(gk);
    if (!g) { if (tested++ > 90 && best) break; const cl = ctx.clearance ? ctx.clearance(q.position) : 9; g = {cl, ok: (!ctx.clear || ctx.clear(eyes, q.position, [sub0])) && cl >= FLIGHT.clearance && !(S ? [eyes, [S.foot[0], S.foot[1] + .55 * (S.H ?? 5.3), S.foot[2]], [S.foot[0], S.foot[1] + .2 * (S.H ?? 5.3), S.foot[2]]] : [eyes]).some(pt => actorBlocks(ctx, at, sub0, q.position, pt))}; geo.set(gk, g); }   // nobody stands between the lens and the subject's face, chest or hips   // the geometry tests depend on the lens position only: once per position
    let c = {...q, cl: g.cl, clear: g.ok};
    // (the background rule is MEASURED by the framing gate, not solved: ranking on it destabilised the glide)
    if (g.ok && !q.fails.length) { best = c; break; }
    if (!best || better(c, best)) best = c; if (++evals > 700) break;
  }
  return best;
}

// establish: altitude 12–22 studs, 20–35° down, the horizon in the top 15–30 % of the frame, the whole place (a ring of radius r × pad) inside it.
// Grid search over pitch × lens × altitude × distance back along the view axis; cost prefers the shallower pitch (never a map), ~16 studs, the place a little below centre.
export function establishMeasure(cam, C, R, ctx, aspect = 9 / 16) {
  const d = sub(cam.target, cam.position), pitch = -Math.asin(clamp(d[1] / (len(d) || 1), -1, 1)) / D, tv = tanH(cam.fov), hz = Math.tan(pitch * D) / tv;
  const ring = Array.from({length: 16}, (_, k) => [C[0] + Math.cos(k * Math.PI / 8) * R * FLIGHT.establish.pad, C[1], C[2] + Math.sin(k * Math.PI / 8) * R * FLIGHT.establish.pad]);
  let inside = true; for (const q of ring) { const r = project(cam, q, aspect); if (r.z < .5 || Math.abs(r.x) > 1 || Math.abs(r.y) > 1) inside = false; }
  return {alt: cam.position[1] - groundOf(ctx, cam.position[0], cam.position[2]), pitch, horizonTop: (1 - hz) / 2, placeInside: inside};
}
export function establishJudge(m, E = FLIGHT.establish) {
  const f = [];
  if (m.alt < E.alt[0] - 1e-6 || m.alt > E.alt[1] + 1e-6) f.push(`altitude ${m.alt.toFixed(1)} studs (${E.alt.join('–')})`);
  if (m.pitch < E.pitch[0] - 1e-6 || m.pitch > E.pitch[1] + 1e-6) f.push(`pitch ${m.pitch.toFixed(1)}° down (${E.pitch.join('–')})`);
  if (m.horizonTop < E.horizon[0] - 1e-6 || m.horizonTop > E.horizon[1] + 1e-6) f.push(`horizon at ${pc(m.horizonTop)} from the top (${pc(E.horizon[0])}–${pc(E.horizon[1])})`);
  if (!m.placeInside) f.push('the whole place is not inside the frame');
  return f;
}
function solveEstablish(stop, ctx, T, next) {
  const E = FLIGHT.establish, pl = stop.place ?? {}, C = pl.at ?? ctx.subjectAt(stop.subject, T)?.foot ?? ctx.propAt?.(stop.subject, T)?.centre, R = pl.r ?? 12, aspect = ctx.aspect ?? 9 / 16;
  if (!C) throw Error('flight establish: needs place.at or a subject');
  const view = stop.yaw !== undefined ? [-Math.sin(stop.yaw * D), 0, -Math.cos(stop.yaw * D)] : next ? hnorm(sub(next.target, next.position)) : [0, 0, -1];   // the next stop's view axis: the descent flies forward
  const ring = Array.from({length: 16}, (_, k) => [C[0] + Math.cos(k * Math.PI / 8) * R * E.pad, C[1], C[2] + Math.sin(k * Math.PI / 8) * R * E.pad]);
  let best = null;
  for (const p of stop.pitch !== undefined ? [stop.pitch] : E.pitchGrid) for (const fov of stop.fov !== undefined ? [stop.fov] : E.fovGrid) {
    const hz = Math.tan(p * D) / tanH(fov); if (hz < 1 - 2 * E.horizon[1] - 1e-9 || hz > 1 - 2 * E.horizon[0] + 1e-9) continue;   // horizon NDC y ∈ [.4, .7] = the top 15–30 %
    for (const A of stop.alt !== undefined ? [stop.alt] : E.altGrid) for (let b = 6; b <= 90; b += 2) {
      const x = C[0] - view[0] * b, z = C[2] - view[2] * b, pos = [x, groundOf(ctx, x, z) + A, z], dir = [view[0] * Math.cos(p * D), -Math.sin(p * D), view[2] * Math.cos(p * D)], cam = {position: pos, target: add(pos, scl(dir, 30)), fov};
      let ok = true, y0 = 9, y1 = -9; for (const q of ring) { const r = project(cam, q, aspect); if (r.z < .5 || Math.abs(r.x) > .94 || Math.abs(r.y) > .94) { ok = false; break; } y0 = Math.min(y0, r.y); y1 = Math.max(y1, r.y); }
      if (!ok) continue;
      const cost = Math.abs(p - 24) + .5 * Math.abs(A - 16) + .15 * Math.abs(fov - 62) + 12 * Math.abs((y0 + y1) / 2 + .2) + .05 * b;
      if ((!best || cost < best.cost) && (!ctx.clearance || ctx.clearance(pos) >= FLIGHT.clearance)) best = {position: pos, target: cam.target, fov, cost, pitch: p, alt: A};
    }
  }
  if (!best) { const el = E.elev * D, fov = lensFov(E.lens), hf = 2 * Math.atan(tanH(fov) * aspect) / D, d = R * E.pad / Math.tan(hf * D / 2);   // no solution on the grid: the old fixed high pose (the framing gate will FAIL it, honestly)
    best = {position: [C[0] - view[0] * d * Math.cos(el), C[1] + d * Math.sin(el), C[2] - view[2] * d * Math.cos(el)], target: [C[0], C[1], C[2]], fov}; }
  return {position: best.position, target: best.target, fov: best.fov, roll: 0, centre: C, place: {at: C, r: R}};
}
function solveFollow(stop, ctx, T, i) {
  const F = FLIGHT.follow, at = t => ctx.propAt?.(stop.subject, t)?.centre ?? ctx.subjectAt(stop.subject, t)?.eyes;
  const o = at(T); if (!o) throw Error(`flight stop ${i}: follow subject "${stop.subject}" not found`);
  const a = at(T - .05) ?? o, b = at(T + .05) ?? o, dir = Math.hypot(b[0] - a[0], b[2] - a[2]) > 1e-4 ? hnorm(sub(b, a)) : hnorm(stop.dir ? [stop.dir[0], 0, stop.dir[1]] : [0, 0, -1]), right = [-dir[2], 0, dir[0]], s = stop.side ?? 1;
  const offOf = (sd, up) => add(add(scl(dir, -(stop.back ?? F.back)), [0, up, 0]), scl(right, sd)), lead = scl(dir, stop.ahead ?? F.ahead);
  const people = p2 => Math.min(9, ...(ctx.names ?? []).map(n => { const q = ctx.subjectAt(n, T); if (!q?.foot) return 9; const y = clamp(p2[1], q.foot[1], q.foot[1] + (q.H ?? 5.3)); return Math.hypot(p2[0] - q.foot[0], p2[1] - y, p2[2] - q.foot[2]) - FLIGHT.bodyR * (q.H ?? 5.3) / 5.3; }));
  const score = o2 => { let m = 9; for (let j = -2; j <= 8; j++) { const t = T + j * .15, c = at(t); if (c) m = Math.min(m, people(add(c, o2))); } return m; };   // the follow window: never through the thrower
  const sd0 = s * (stop.sideOff ?? F.side), up0 = stop.up ?? F.up, tries = [[sd0, up0], [sd0 * 2, up0], [sd0, up0 + 1.5], [-sd0, up0], [sd0 * 2.5, up0 + 1], [-sd0 * 2, up0 + 1.5]].map(([a, b]) => ({o: offOf(a, b), m: 0}));
  for (const q of tries) q.m = score(q.o); const off = (tries.find(q => q.m >= FLIGHT.clearance) ?? tries.reduce((a, b) => b.m > a.m ? b : a)).o;
  const g = groundOf(ctx, o[0] + off[0], o[2] + off[2]), position = add(o, off); if (position[1] < g + FLIGHT.camHRange[0]) position[1] = g + FLIGHT.camHRange[0];
  return {position, target: add(o, lead), fov: lensFov(lensOf(stop)), roll: 0, follow: {off: sub(position, o), lead, at}};
}
// SEA-ROPE 'rope' stop: the camera rides ON a rope (behind + a little above the point at fraction f), looking along it. Chain several to travel the whole rope.
function solveRope(stop, ctx, T, i) {
  const r = ctx.ropeAt?.(stop.rope, stop.f ?? .5, T); if (!r) throw Error(`flight stop ${i}: rope "${stop.rope}" not found (ctx.ropeAt)`);
  const d = norm(r.dir), position = add(add(r.p, scl(d, -(stop.back ?? 2.2))), [0, stop.up ?? .6, 0]), target = add(r.p, scl(d, stop.ahead ?? 6));
  return {position, target, fov: lensFov(lensOf(stop)), roll: stop.roll ?? 0};
}
function solveCrash(stop, ctx, T, prev, i) {
  const C = FLIGHT.crash, S = stop.subject ? ctx.subjectAt(stop.subject, T) : null, dark = stop.dark;
  if (dark && (!Array.isArray(dark.at) || !(dark.depth >= C.darkDepth))) throw Error(`flight stop ${i}: a crash into a dark area needs dark: {at: [x,y,z], depth ≥ ${C.darkDepth} studs}`);
  const X = dark ? dark.at : S?.eyes ?? ctx.propAt?.(stop.subject, T)?.centre;   // a named subject, or a DECLARED dark area; never a bare point
  if (!X) throw Error(`flight stop ${i}: a crash needs a named subject or a declared dark area (dark: {at, depth ≥ ${C.darkDepth}})`);
  const dir = hnorm(sub(X, prev.position)), close = stop.close ?? C.close, x = X[0] - dir[0] * close, z = X[2] - dir[2] * close, gX = groundOf(ctx, X[0], X[2]);
  if (!(X[1] >= gX + C.targetUp - 1e-6)) throw Error(`flight stop ${i}: the crash target is ${(X[1] - gX).toFixed(2)} studs above the ground (≥ ${C.targetUp}): never the ground plane`);
  let position = [x, Math.max(groundOf(ctx, x, z) + FLIGHT.crash.camMin, X[1] - .3), z], back = 0;
  while (ctx.clearance && ctx.clearance(position) < FLIGHT.clearance && back < 12) { back += .5; const x2 = x - dir[0] * back, z2 = z - dir[2] * back; position = [x2, Math.max(groundOf(ctx, x2, z2) + FLIGHT.crash.camMin, X[1] - .3), z2]; }   // never ends inside geometry
  return {position, target: X, fov: (prev.fov) * (stop.fovK ?? C.fovK), roll: 0, back, crash: {X, dark: !!dark, depth: dark?.depth ?? null}};
}
// the crash's last frame: the target's NDC (centred), the pitch, the target's height over the ground and the share of the frame whose rays hit the ground before the target
export function crashMeasure(cam, X, ctx, aspect = 9 / 16) {
  const q = project(cam, X, aspect), d = sub(cam.target, cam.position), pitch = Math.asin(clamp(d[1] / (len(d) || 1), -1, 1)), tv = tanH(cam.fov), dX = len(sub(X, cam.position)); let g = 0, n = 0;
  for (let k = 0; k <= 20; k++) { const ang = pitch + Math.atan((1 - 2 * k / 20) * tv), hit = ang < 0 ? (cam.position[1] - groundOf(ctx, cam.position[0], cam.position[2])) / Math.tan(-ang) : Infinity; n++; if (hit < dX) g++; }
  return {centreErr: Math.hypot(q.x, q.y), pitch: pitch / D, targetUp: X[1] - groundOf(ctx, X[0], X[2]), groundShare: g / n};
}
export function crashJudge(m, C = FLIGHT.crash) {
  const f = []; if (m.centreErr > .05) f.push(`target ${pc(m.centreErr)} off the frame centre (≤ 5 %)`); if (m.targetUp < C.targetUp - 1e-6) f.push(`target ${m.targetUp.toFixed(1)} studs over the ground (≥ ${C.targetUp})`);
  if (m.groundShare > C.groundMax + 1e-6) f.push(`ground fills ${pc(m.groundShare)} of the final frame (≤ ${pc(C.groundMax)})`); return f;
}
function revealStart(stop, pose, ctx) {
  const F = stop.fg, u = hnorm(sub(F, pose.eyes ?? pose.target)), x = F[0] + u[0] * (stop.behind ?? FLIGHT.reveal.behind), z = F[2] + u[2] * (stop.behind ?? FLIGHT.reveal.behind);
  return {position: [x, groundOf(ctx, x, z) + (stop.revealH ?? clamp(stop.camH ?? FLIGHT.camH, ...FLIGHT.camHRange)), z], target: pose.target, fov: pose.fov, roll: pose.roll};
}

// ---- the rail --------------------------------------------------------------------------------------------------------------------------
const MEMO = new Map();
export const clearMemo = () => MEMO.clear();
export function buildFlight(flight, ctx) {
  const key = ctx.cacheKey; if (key && MEMO.has(key)) return MEMO.get(key);
  const stops = flight.stops ?? [], dur = ctx.duration ?? flight.duration ?? 10, log = [], warnings = [];
  if (!stops.length) throw Error('flight: no stops');
  for (const [i, s] of stops.entries()) { if (!STOP_TYPES.includes(s.type ?? 'frame')) throw Error(`flight stop ${i}: unknown type "${s.type}" (${STOP_TYPES.join(' | ')})`); if (typeof s.t !== 'number') throw Error(`flight stop ${i}: needs t (shot-local word time, s)`); }
  const T = stops.map(s => Math.max(0, s.t - (s.arrive ?? FLIGHT.arrive)));
  for (let i = 1; i < T.length; i++) if (T[i] < T[i - 1] + FLIGHT.minGap) throw Error(`flight stop ${i}: arrives ${T[i].toFixed(2)} s, < ${FLIGHT.minGap} s after stop ${i - 1}`);
  // poses: frames / follows first, establishes from the next pose, crashes from the previous one
  const P = new Array(stops.length).fill(null);
  stops.forEach((s, i) => { const ty = s.type ?? 'frame'; if (ty === 'frame' || ty === 'reveal') P[i] = solveFrame(s, ctx, T[i], i, P.slice(0, i).findLast(Boolean) ?? null); else if (ty === 'follow') P[i] = solveFollow(s, ctx, T[i], i); else if (ty === 'rope') P[i] = solveRope(s, ctx, T[i], i); });
  for (let sweep = 0; sweep < 2; sweep++) stops.forEach((s, i) => { const ty = s.type ?? 'frame'; if (ty === 'frame' || ty === 'reveal') P[i] = solveFrame(s, ctx, T[i], i, P.slice(0, i).findLast(Boolean) ?? null, P.slice(i + 1).find(Boolean) ?? null); });   // relaxation: each frame stop re-solved with both neighbours' offsets (parallel glides)
  for (let i = stops.length - 1; i >= 0; i--) if ((stops[i].type ?? 'frame') === 'establish') P[i] = solveEstablish(stops[i], ctx, T[i], P.slice(i + 1).find(Boolean));
  stops.forEach((s, i) => { if (s.type === 'crash') { if (!P[i - 1]) throw Error(`flight stop ${i}: a crash needs a stop before it`); P[i] = solveCrash(s, ctx, T[i], P[i - 1], i); } });
  // knots: a moving start, a reveal's hidden start, every stop, a drifting end
  const K = [];
  if (T[0] > FLIGHT.minGap) { const p = P[0], c = p.centre ?? p.target, back = scl(sub(p.position, c), stops[0].type === 'establish' ? FLIGHT.establish.pre : .05);
    K.push({t: 0, position: add(p.position, back), target: p.target, fov: p.fov, roll: p.roll, kind: 'start'}); }
  stops.forEach((s, i) => {
    if (s.type === 'reveal' && s.fg) { const tp = K.at(-1)?.t ?? 0, tq = Math.min(T[i] - .25, Math.max(tp + FLIGHT.reveal.dwell, T[i] - (s.revealDur ?? FLIGHT.reveal.dur)));   /* hidden start: the previous subject stays framed ≥ 0.55 s after its arrival (L1-FIX 2) */ if (tq < T[i] - .05 && tq > tp + .1) K.push({t: tq, ...revealStart(s, P[i], ctx), target: K.at(-1).target, kind: 'revealStart', stop: i, passBy: s.fg}); }   // the look stays on the previous subject until the foreground hides the camera; the pan to the revealed subject is the slide itself
    K.push({t: T[i], position: P[i].position, target: P[i].target, fov: P[i].fov, roll: P[i].roll ?? 0, kind: s.type ?? 'frame', stop: i});
  });
  if (dur > T.at(-1) + FLIGHT.minGap) { const p = K.at(-1), q = K.at(-2) ?? p, k = stops.at(-1).type === 'crash' ? .02 : FLIGHT.endPush, slide = scl(hnorm(sub(p.position, q.position)), Math.max(FLIGHT.endSlide, FLIGHT.endMin * len(sub(p.target, p.position))) * (dur - p.t));   // L1-FIX 2: the last stop never holds: a slide of ≥ 10 % of its distance per second   // keeps drifting: a push + a slide along the last travel
    const vw = hnorm(sub(p.target, p.position)), rt = scl([-vw[2], 0, vw[0]], len(slide)), pushed = lerp3(p.position, p.target, k);
    const cands = stops.at(-1).type === 'crash' ? [pushed] : [add(pushed, slide), add(pushed, rt), sub(pushed, rt), sub(p.position, scl(vw, len(slide))), pushed];   // along the travel, sideways, back
    const h0 = p.position[1] - groundOf(ctx, p.position[0], p.position[2]), onG = c => h0 <= FLIGHT.lowH ? [c[0], groundOf(ctx, c[0], c[2]) + h0, c[2]] : c;
    const minClear = c => { if (!ctx.clearance) return 9; let m = 9; for (let j = 1; j <= 6; j++) m = Math.min(m, ctx.clearance(onG(lerp3(p.position, c, j / 6)))); return m; };
    const scored = cands.map(c => ({c: onG(c), m: minClear(c)})), end = (scored.find(x => x.m >= FLIGHT.clearance) ?? scored.reduce((a, b) => b.m > a.m ? b : a)).c;   // the first drift that stays clear (else the clearest)
    K.push({t: dur, position: end, target: p.target, fov: p.fov, roll: p.roll, kind: 'end'}); }
  if (K[0].t > 0) K.unshift({...K[0], t: 0, kind: 'hold'});
  const rail = makeRail(K, stops, P, ctx, dur);
  // path quality (warn): turns, backtracks, speed jumps, whips
  const si = K.map((k, j) => j).filter(j => K[j].kind !== 'start' && K[j].kind !== 'end' && K[j].kind !== 'hold' && K[j].kind !== 'revealStart');
  for (let a = 1; a + 1 < si.length; a++) { const p0 = K[si[a - 1]].position, p1 = K[si[a]].position, p2 = K[si[a + 1]].position, ang = angle(sub(p1, p0), sub(p2, p1));
    if (ang > FLIGHT.turnMax) warnings.push(`turn ${ang.toFixed(0)}° at stop ${K[si[a]].stop} (> ${FLIGHT.turnMax}°)`); }
  for (let a = 1; a + 1 <= si.length - 1; a++) { const p1 = K[si[a]].position, p2 = K[si[a + 1]].position;
    for (let b = 0; b < a; b++) { if (K[si[b]].kind === 'establish') continue; const q = K[si[b]].position, d1 = Math.hypot(p1[0] - q[0], p1[2] - q[2]), d2 = Math.hypot(p2[0] - q[0], p2[2] - q[2]);   /* on the ground plan: a rise is not a backtrack */ if (d2 < d1 - 1) warnings.push(`backtrack: stop ${K[si[a]].stop} → ${K[si[a + 1]].stop} closes ${(d1 - d2).toFixed(1)} studs on stop ${K[si[b]].stop}`); } }
  const pad = g => ['start', 'hold'].includes(K[g.k].kind) || K[g.k + 1]?.kind === 'end';   // the moving start / drifting end are not between stops
  let descent = null;
  rail.segs.forEach((g, k) => { if (k && K[rail.segs[k - 1].k].kind === 'establish' && g.speed > 0) { const j = rail.speedAt(g.t0), r = j / g.speed; descent = {mean: +rail.segs[k - 1].speed.toFixed(2), junction: +j.toFixed(2), glide: +g.speed.toFixed(2), ratio: +r.toFixed(2)};   // L1-FIX: the descent → first glide join is judged by the speed AT the join (≥ 0.6 × the glide), not by the descent's mean
      if (r < FLIGHT.establish.easeMin) warnings.push(`descent: speed at the first glide ${j.toFixed(1)} = ×${r.toFixed(2)} of the glide ${g.speed.toFixed(1)} studs/s (< ${FLIGHT.establish.easeMin})`); }
    else if (k && !pad(g) && !pad(rail.segs[k - 1]) && ![K[g.k], K[g.k + 1], K[rail.segs[k - 1].k]].some(x => x.kind === 'revealStart') /* a declared reveal (approach + slide) is not a speed jump */ && g.speed > 0 && rail.segs[k - 1].speed > 0) { const r = g.speed / rail.segs[k - 1].speed; if (r > FLIGHT.speedJump || r < 1 / FLIGHT.speedJump) warnings.push(`speed ×${r.toFixed(2)} at ${g.t0.toFixed(2)} s (${rail.segs[k - 1].speed.toFixed(1)} → ${g.speed.toFixed(1)} studs/s)`); }
    if (g.whip) log.push(`segment ${k} (${g.t0.toFixed(2)}–${g.t1.toFixed(2)} s) ${g.speed.toFixed(1)} studs/s > cap ${FLIGHT.speedCap}: whip`); });
  // clearance: ≥ 0.6 studs except declared pass-bys; a failing segment is arced up, then around
  if (ctx.clearance) {
    const cl0 = ctx.clearance, people = (p, t) => { let d = 9; for (const n of ctx.names ?? []) { const o = ctx.subjectAt(n, t); if (!o?.foot) continue; const k = (o.H ?? 5.3) / 5.3, y = clamp(p[1], o.foot[1], o.foot[1] + (o.H ?? 5.3));
      d = Math.min(d, Math.hypot(p[0] - o.foot[0], p[1] - y, p[2] - o.foot[2]) - FLIGHT.bodyR * k); } return d; };   // people: pass 1–3 studs from them, never through them
    const clearAt = (p, t) => Math.min(cl0(p), people(p, t));
    const passBy = [...stops.flatMap(s => s.fg ? [s.fg] : []), ...(flight.passBy ?? [])], exempt = p => passBy.some(q => len(sub(p, q)) < 3);
    for (let k = 0; k < rail.segs.length; k++) {
      const g = rail.segs[k], n = Math.max(3, Math.ceil((g.t1 - g.t0) * FLIGHT.sampleHz)); let byPeople = false;
      const fails = (note = false) => { let worst = Infinity; for (let j = 1; j < n; j++) { const t = lerp(g.t0, g.t1, j / n), p = rail.position(t); if (exempt(p)) continue; const a = cl0(p), b = people(p, t); if (note && b < a && b < worst) byPeople = true; else if (note && a <= b && a < worst) byPeople = false; worst = Math.min(worst, a, b); } return worst; };
      let c = fails(true); if (c >= FLIGHT.clearance) continue; const c0 = c; let fixed = false, best = {bump: null, c};
      const ups = FLIGHT.arcUp.map(up => ({up, side: 0})), sides = FLIGHT.arcSide.map(side => ({up: 0, side})), both = FLIGHT.arcSide.map(side => ({up: FLIGHT.arcUp[1], side}));
      const tries = byPeople ? [...sides, ...both, ...ups] : [...ups, ...sides, ...both];   // around a person (a glide past), over geometry
      for (const b of tries) { g.bump = b; c = fails(); if (c > best.c) best = {bump: b, c}; if (c >= FLIGHT.clearance) { fixed = true; break; } }
      if (!fixed) { g.bump = best.bump; c = best.c; }   // never keep a failed arc: the clearest try (or none)
      const bt = b => !b ? 'no arc' : [b.up ? `up ${b.up}` : '', b.side ? `${b.side > 0 ? 'right' : 'left'} ${Math.abs(b.side)}` : ''].filter(Boolean).join(', ');
      log.push(`clearance ${c0.toFixed(2)} studs${byPeople ? ' (a person)' : ''} on segment ${k} (${g.t0.toFixed(2)}–${g.t1.toFixed(2)} s): ${fixed ? `arced ${bt(g.bump)} → ${c.toFixed(2)}` : `NOT FIXED (best: ${bt(g.bump)}, ${c.toFixed(2)})`}`);
      if (!fixed) warnings.push(`clearance ${c.toFixed(2)} < ${FLIGHT.clearance} on segment ${k} after arcing`);
    }
  }
  // pass-bys: a glide whose foreground body covers too much / too long / crosses the face is re-routed (arced sideways, then up) like a clearance failure
  if (ctx.subjectAt) {
    const exemptSeg = g => ['crash', 'establish', 'follow', 'rope', 'start', 'hold', 'end'].includes(K[g.k + 1]?.kind) || ['establish', 'follow', 'rope', 'start', 'hold'].includes(K[g.k].kind), passBad = g => passScan(rail, stops, T, ctx, g.t0, g.t1).filter(e => e.bad);
    const clearOk = g => { if (!ctx.clearance) return true; const n = Math.max(3, Math.ceil((g.t1 - g.t0) * FLIGHT.sampleHz)); for (let j = 1; j < n; j++) { const t = lerp(g.t0, g.t1, j / n), p = rail.position(t); if (ctx.clearance(p) < FLIGHT.clearance * .8) return false; } return true; };
    for (const g of rail.segs) { if (exemptSeg(g)) continue; const bad0 = passBad(g); if (!bad0.length) continue; const keep = g.bump; let fixed = false, best = {bump: keep, n: bad0.length};
      const tries = [...FLIGHT.arcSide.map(side => ({up: 0, side})), ...FLIGHT.arcUp.map(up => ({up, side: 0})), ...FLIGHT.arcSide.map(side => ({up: FLIGHT.arcUp[1], side}))];
      for (const b of tries) { g.bump = b; const bad = passBad(g); if (bad.length < best.n && clearOk(g)) best = {bump: b, n: bad.length}; if (!bad.length && clearOk(g)) { fixed = true; break; } }
      g.bump = fixed ? g.bump : best.bump; log.push(`pass-by ${bad0.map(e => `${e.body} ${(e.maxShare * 100).toFixed(0)} % ${e.dur.toFixed(2)} s${e.face ? ' on the face' : ''}`).join(', ')} on segment ${g.k} (${g.t0.toFixed(2)}–${g.t1.toFixed(2)} s): ${fixed ? `re-routed ${g.bump.up ? 'up ' + g.bump.up : ''} ${g.bump.side ? (g.bump.side > 0 ? 'right ' : 'left ') + Math.abs(g.bump.side) : ''}`.trim() : `NOT FIXED (best ${best.n} left)`}`);
      if (!fixed) warnings.push(`pass-by on segment ${g.k} (${g.t0.toFixed(2)}–${g.t1.toFixed(2)} s) not re-routed`); }
  }
  // drift: after every arrival the camera keeps moving ≥ 2 % of its distance to the target inside FLIGHT.drift.window
  const drift = stops.map((s, i) => { const a = rail.position(T[i]), b = rail.position(Math.min(dur, T[i] + FLIGHT.drift.window)), d = len(sub(P[i].target, P[i].position)); return +(len(sub(b, a)) / (d || 1)).toFixed(4); });
  drift.forEach((v, i) => { if (v < FLIGHT.drift.min && T[i] + FLIGHT.drift.window <= dur) warnings.push(`stop ${i}: drift ${(v * 100).toFixed(1)} % < ${FLIGHT.drift.min * 100} % in ${FLIGHT.drift.window} s`); });
  const frameErr = stops.map((s, i) => { const ty = s.type ?? 'frame'; if (ty !== 'frame' && ty !== 'reveal') return null; const c = rail.sample(T[i]), q = project(c, P[i].eyes, ctx.aspect ?? 9 / 16);
    return +Math.hypot(q.x - (s.xn ?? 0), q.y - (s.yn ?? FLIGHT.yn)).toFixed(3); });   // NDC distance of the subject's eyes from its intended spot on the arrival frame
  const measure = stops.map((s, i) => { const ty = s.type ?? 'frame', c = rail.sample(T[i]), asp = ctx.aspect ?? 9 / 16;
    if (ty === 'establish') { const m = establishMeasure(c, P[i].place.at, P[i].place.r, ctx, asp); return {kind: 'establish', ...m, fails: establishJudge(m)}; }
    if (ty === 'crash') { const m = crashMeasure(c, P[i].crash.X, ctx, asp); return {kind: 'crash', ...m, dark: P[i].crash.dark, depth: P[i].crash.depth, fails: crashJudge(m)}; }
    const S = ty === 'frame' || ty === 'reveal' ? ctx.subjectAt(s.subject, T[i]) : null; if (!S || s.dutch) return null;
    const m = {...framing(c, S, asp), fov: c.fov, camH: c.position[1] - groundOf(ctx, S.foot[0], S.foot[2]), camK: (c.position[1] - groundOf(ctx, S.foot[0], S.foot[2])) / (S.H ?? 5.3), second: secondOf(c, S, aroundOf(ctx, T[i], s), asp), faceNear: faceNear(aroundOf(ctx, T[i], s), c.position, FLIGHT.frame.faceR)};
    return {kind: 'frame', ...m, fails: frameJudge(m)}; });
  const passbys = ctx.subjectAt ? passScan(rail, stops, T, ctx, 0, dur) : [], hold = holdScan(rail, dur, P, stops);
  hold.windows.forEach(w => warnings.push(`holds still: ${w.t0.toFixed(2)}–${w.t1.toFixed(2)} s moves ${(w.ratio * 100).toFixed(1)} % of its distance (< ${FLIGHT.hold.min * 100} % per ${FLIGHT.hold.window} s)`));
  const out = {...rail, stops, arrivals: T.map(t => +t.toFixed(3)), poses: P, knots: K, warnings, log, drift, measure, descent, passbys, hold,
    report: {stops: stops.map((s, i) => ({i, type: s.type ?? 'frame', subject: s.subject ?? null, word: s.word ?? null, t: s.t, arrive: +T[i].toFixed(3), camY: +(P[i].position[1] - groundOf(ctx, P[i].position[0], P[i].position[2])).toFixed(2), fov: +P[i].fov.toFixed(1), drift: drift[i], frameErr: frameErr[i], solved: P[i].frame ? {...Object.fromEntries(Object.entries(P[i].frame).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v])), fails: P[i].fails ?? [], clear: P[i].clear ?? null, swing: P[i].swing ?? null} : null, measure: measure[i] ? Object.fromEntries(Object.entries(measure[i]).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v])) : null, clear: ctx.clearance ? +ctx.clearance(P[i].position).toFixed(2) : null, swing: P[i].swing ?? null})),
      descent, passbys, hold: {min: hold.min, at: hold.at}, punches: (flight.punch ?? []).map(t => ({t, applied: screenSpeed(rail.sample(t), rail.sample(Math.min(dur, t + 1 / (ctx.fps ?? 60))), ctx.aspect ?? 9 / 16) < FLIGHT.punch.slow})),
      knots: K.map(k => ({t: +k.t.toFixed(3), kind: k.kind, at: k.position.map(v => +v.toFixed(2)), clear: ctx.clearance ? +ctx.clearance(k.position).toFixed(2) : null})),
      segments: rail.segs.map(g => ({t0: +g.t0.toFixed(3), t1: +g.t1.toFixed(3), length: +g.length.toFixed(2), speed: +g.speed.toFixed(2), whip: g.whip, bump: g.bump ?? null})), warnings, log}};
  if (key) MEMO.set(key, out); return out;
}


// ---- foreground pass-bys (owner fix 2): another body nearer than the framed subject may cover ≤ 35 % of the frame, for ≤ 0.35 s, motion-blurred when > 15 %, and never touch the
// subject's face box. Analytic (actor box = H tall, ±1.3 × scale wide); the measured twin is scripts/v2/framecheck.js. ---------------------------------------------------------------------
function nearestFramed(stops, T, ctx, c, t, aspect) {
  let best = null, bd = 1e9; stops.forEach((s, k) => { if (!['frame', 'reveal'].includes(s.type ?? 'frame') || !s.subject || s.dutch) return; const S = ctx.subjectAt(s.subject, t); if (!S?.eyes) return; const q = project(c, S.eyes, aspect);
    if (q.z > .5 && Math.abs(q.x) <= FLIGHT.framedBox && Math.abs(q.y) <= FLIGHT.framedBox && Math.abs(t - T[k]) < bd) { bd = Math.abs(t - T[k]); best = {S, name: s.subject, q}; } });
  return best;
}
export function bodyRect(c, o, aspect) {
  const H = o.H ?? 5.3, w = 1.5 * H / 5.3, f = norm(sub(c.target, c.position)), r0 = norm([f[2], 0, -f[0]]), r = len(r0) > 1e-6 ? r0 : [1, 0, 0], pts = [o.foot, add(o.foot, [0, H, 0])].flatMap(p => [add(p, scl(r, w)), add(p, scl(r, -w))]).map(p => project(c, p, aspect));
  if (pts.some(q => q.z < .3)) return null;
  const x0 = clamp(Math.min(...pts.map(q => q.x)), -1, 1), x1 = clamp(Math.max(...pts.map(q => q.x)), -1, 1), y0 = clamp(Math.min(...pts.map(q => q.y)), -1, 1), y1 = clamp(Math.max(...pts.map(q => q.y)), -1, 1);
  return {x0, x1, y0, y1, share: Math.max(0, x1 - x0) * Math.max(0, y1 - y0) / 4};
}
export function passScan(rail, stops, T, ctx, t0, t1) {
  const P = FLIGHT.pass, aspect = ctx.aspect ?? 9 / 16, fps = ctx.fps ?? 60, ev = [], open = new Map(), close = (n, t) => { const e = open.get(n); if (e) { e.t1 = +t.toFixed(3); e.dur = +(e.t1 - e.t0).toFixed(3); e.bad = e.maxShare > P.share + 1e-6 || e.dur > P.dur + 1e-6 || e.face; e.blur = e.maxShare > P.blurShare * .8;   /* 20 % margin: the analytic box under-reads the rendered silhouette */ ev.push(e);   /* a pass-by above 15 % of the frame is rendered motion-blurred (sampleFlight flags those frames); blur = flagged */ open.delete(n); } };
  for (let t = t0; t <= t1 + 1e-9; t += 1 / P.hz) { const c = rail.sample(t), F = nearestFramed(stops, T, ctx, c, t, aspect), seen = new Set();
    if (F) { const fr = bodyRect(c, {foot: F.S.foot, H: F.S.H}, aspect), fx = F.q.x, fy = F.q.y, fh = Math.max(.001, fr ? (fr.y1 - fr.y0) * .24 : .15), fw = fh * 1 / aspect * .7;   // the face box: ~24 % of the body's height (dilated)
      for (const n of ctx.names ?? []) { if (n === F.name) continue; const o = ctx.subjectAt(n, t); if (!o?.foot) continue; const z = project(c, o.eyes, aspect).z;
        if (z >= project(c, F.S.eyes, aspect).z - .3) continue; const b = bodyRect(c, o, aspect); if (!b || b.share < P.min) continue; seen.add(n);
        const face = b.x0 < fx + fw && b.x1 > fx - fw && b.y0 < fy + fh && b.y1 > fy - fh;
        let e = open.get(n); if (!e) { e = {body: n, subject: F.name, t0: +t.toFixed(3), maxShare: 0, face: false, blur: false}; open.set(n, e); } e.maxShare = Math.max(e.maxShare, +b.share.toFixed(3)); e.face ||= face; } }
    for (const n of [...open.keys()]) if (!seen.has(n)) close(n, t); }
  for (const n of [...open.keys()]) close(n, t1); return ev;
}


// the camera never holds still: over every 0.5 s window it moves ≥ 2 % of its distance to the target (the establish's own descent and a crash's final dolly are moving by design)
function holdScan(rail, dur, P, stops) {
  const W = FLIGHT.hold.window, windows = []; let min = 9, at = 0;
  for (let t = 0; t + W <= dur + 1e-9; t += .1) { const a = rail.sample(t), b = rail.sample(t + W), d = len(sub(a.target, a.position)) || 1, r = len(sub(b.position, a.position)) / d; if (r < min) { min = r; at = t; } if (r < FLIGHT.hold.min - 1e-9) windows.push({t0: t, t1: t + W, ratio: r}); }
  const merged = []; for (const w of windows) { const l = merged.at(-1); if (l && w.t0 <= l.t1 + .11) { l.t1 = w.t1; l.ratio = Math.min(l.ratio, w.ratio); } else merged.push({...w}); }
  return {min: +min.toFixed(4), at: +at.toFixed(2), windows: merged};
}

function makeRail(K, stops, P, ctx, dur) {
  const POS = K.map(k => k.position), TGT = K.map(k => k.target), n = K.length - 1, segs = [];
  for (let k = 0; k < n; k++) { const tab = arcTable(POS, k), L = tab[ARC_N], h = K[k + 1].t - K[k].t; segs.push({k, t0: K[k].t, t1: K[k + 1].t, tab, length: L, speed: L / h, whip: L / h > FLIGHT.speedCap, bump: null}); }
  if (!segs.length) segs.push({k: 0, t0: 0, t1: dur, tab: new Array(ARC_N + 1).fill(0), length: 0, speed: 0, whip: false, bump: null});
  // knot speeds (studs/s): dwell at stops, accelerating into a crash, already moving at the start, still drifting at the end
  const v = K.map((kn, j) => { const a = segs[j - 1]?.speed, b = segs[j]?.speed;
    if (kn.kind === 'crash') return Math.min(FLIGHT.crash.arriveV, 2.9) * (a ?? 0);
    if (kn.kind === 'start' || kn.kind === 'hold') return .6 * (b ?? 0);
    if (kn.kind === 'end') return Math.min(.9, 2.9) * (a ?? 0);
    if (kn.kind === 'revealStart') return Math.min(a ?? b, b ?? a);
    if (K[j - 1]?.kind === 'establish') return Math.min(a ?? b ?? 0, b ?? a ?? 0);   // L1-FIX: the descent eases INTO the first glide: it arrives at the glide's own speed, no dwell
    return FLIGHT.dwell * (K[j + 1]?.kind === 'end' ? (a ?? b ?? 0) : Math.min(a ?? b ?? 0, b ?? a ?? 0)); });
  segs.forEach(g => { g.v0 = Math.min(v[g.k], 2.9 * g.speed); g.v1 = Math.min(v[g.k + 1] ?? 0, 2.9 * g.speed); });
  const segAt = t => segs[Math.max(0, segs.findLastIndex(g => t >= g.t0 - 1e-9))] ?? segs[0];
  const frac = (g, t) => g.length > 1e-9 ? clamp01(hermite(g.t0, g.t1, 0, g.length, g.v0, g.v1, clamp(t, g.t0, g.t1)) / g.length) : clamp01((t - g.t0) / ((g.t1 - g.t0) || 1));
  const bumpOf = (g, f) => { if (!g.bump) return [0, 0, 0]; const w = Math.sin(Math.PI * f) ** 2, d = hnorm(sub(POS[g.k + 1] ?? POS[g.k], POS[g.k])), r = [-d[2], 0, d[0]]; return add([0, g.bump.up * w, 0], scl(r, g.bump.side * w)); };
  const uAt = t => { const g = segAt(clamp(t, 0, dur)), f = frac(g, t); return {g, f, tau: g.length > 1e-9 ? tauAt(g.tab, f) : f}; };
  const hAbove = p => p[1] - groundOf(ctx, p[0], p[2]);
  segs.forEach(g => { const a = hAbove(POS[g.k]), b = hAbove(POS[g.k + 1] ?? POS[g.k]); g.low = a <= FLIGHT.lowH && b <= FLIGHT.lowH ? [a, b] : null; });   // both ends low: the camera keeps its height above the terrain
  const railPos = t => { const {g, f, tau} = uAt(t), p = crPoint(POS, g.k, tau); if (g.low) p[1] = groundOf(ctx, p[0], p[2]) + lerp(g.low[0], g.low[1], smooth(f)); return p; };
  const arcAt = t => { const {g, f} = uAt(t); return bumpOf(g, f); };   // the clearance arc rides on top of everything (rail + follow)
  const basePos = t => add(railPos(t), arcAt(t));
  const speedAt = t => { const e = .5 / 60; return len(sub(basePos(Math.min(dur, t + e)), basePos(Math.max(0, t - e)))) / (Math.min(dur, t + e) - Math.max(0, t - e) || 1); };
  // follow overlays: weight 0 → 1 over the blend before the follow stop, 1 → 0 into the next stop
  const frameT = stops.flatMap((s, i) => ['frame', 'reveal'].includes(s.type ?? 'frame') ? [K.find(k => k.stop === i && k.kind !== 'revealStart').t] : []);
  const follows = stops.map((s, i) => s.type === 'follow' ? {i, T0: K.find(k => k.stop === i).t, T1: K.find(k => k.stop === i + 1)?.t ?? dur, f: P[i].follow} : null).filter(Boolean);
  const followW = (F, t) => { const b = FLIGHT.follow.blend; if (t < F.T0 - b || t > F.T1) return 0; if (t < F.T0) return smooth((t - (F.T0 - b)) / b); return 1 - smooth((t - (F.T1 - Math.min(.8, (F.T1 - F.T0) * .5))) / Math.min(.8, (F.T1 - F.T0) * .5)); };
  const position = t => { let p = railPos(t); for (const F of follows) { const w = followW(F, t); if (w > 0) { const o = F.f.at(t); if (o) p = lerp3(p, add(o, F.f.off), w); } } return add(p, arcAt(t)); };
  // the DWELL after a frame / reveal arrival (owner 2026-12-01): the look stays on the subject for FLIGHT.lookHold (0.6 s) or, in a short segment, until 0.25 s before the next arrival (the swing onto the next subject)
  const holdOf = g => ['frame', 'reveal'].includes(K[g.k].kind) && K[g.k + 1]?.kind !== 'end' ? clamp(g.t1 - g.t0 - .25, 0, FLIGHT.lookHold) : 0;
  const dwells = segs.map(g => ({stop: K[g.k].stop, t0: g.t0, t1: g.t0 + holdOf(g)})).filter(d => d.stop !== undefined && d.t1 > d.t0 + 1e-9);
  const target = t => {
    const g0 = uAt(t).g, hold = holdOf(g0), tw = hold ? g0.t0 + smooth((t - g0.t0 - hold) / (g0.t1 - g0.t0 - hold)) * (g0.t1 - g0.t0) : t;   /* L1-FIX 3: the swing onto the next subject EASES (zero speed at both ends): the subject is at rest on screen at its arrival */   // L1-FIX 2: the look STAYS on the subject for the first FLIGHT.lookHold s after the arrival (the subject is on screen while the camera glides on)
    const {g} = uAt(tw), near = Math.min(...frameT.map(a => Math.abs(t - a)), 9), lead = FLIGHT.look * clamp01(speedAt(tw) / (g.speed || 1)) * smooth(near / .15) * (hold ? smooth((t - g0.t0 - hold) / .2) : 1),   /* no look-ahead while the look holds on the subject, then it ramps in */ q = uAt(Math.min(dur, tw + lead));   // L1-FIX: the look-ahead fades to 0 at a frame stop's arrival: the arrival frame IS the solved framing
    let tg = crPoint(TGT, q.g.k, q.tau);
    for (const F of follows) { const w = followW(F, t); if (w > 0) { const o = F.f.at(t); if (o) tg = lerp3(tg, add(o, F.f.lead), w); } }
    return tg; };
  const lensAt = t => { const g = segAt(clamp(t, 0, dur)), a = K[g.k], b = K[g.k + 1] ?? a; let x = smooth(frac(g, t));
    if (b.kind === 'crash') { const cd = clamp(stops[b.stop].crashDur ?? Math.min(FLIGHT.crash.dur, g.t1 - g.t0), ...FLIGHT.crash.range), u = clamp01((t - (g.t1 - cd)) / cd); x = u * u * u; }
    return {fov: fovOfTan(lerp(tanH(a.fov), tanH(b.fov), x)), roll: lerp(a.roll ?? 0, b.roll ?? 0, x)}; };
  const sample = t => { t = clamp(t, 0, dur); const l = lensAt(t); return {position: position(t), target: target(t), fov: l.fov, roll: l.roll * D}; };
  return {segs, dur, position, target, sample, speedAt, dwells};
}

// ---- screen speed + motion blur rule (pure) -------------------------------------------------------------------------------------------------
// the mean on-screen travel (fraction of the frame WIDTH per frame) of five points on the plane at the target's depth (centre + ±30 % corners)
export function screenSpeed(camA, camB, aspect = 9 / 16) {
  const f = norm(sub(camA.target, camA.position)), r0 = norm([f[2], 0, -f[0]]), r = len(r0) > 1e-6 ? r0 : [1, 0, 0], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const d = len(sub(camA.target, camA.position)), hy = tanH(camA.fov) * d, hx = hy * aspect, pts = [[0, 0], [.6, .6], [-.6, .6], [.6, -.6], [-.6, -.6]].map(([a, b]) => add(camA.target, add(scl(r, a * hx), scl(u, b * hy))));
  let s = 0; for (const p of pts) { const a = project(camA, p, aspect), b = project(camB, p, aspect); s += b.z > .05 ? Math.hypot((b.x - a.x) / 2, (b.y - a.y) / 2 / aspect) : 1; }
  return s / pts.length;
}
export const blurOn = speed => speed > FLIGHT.blur.speed;
// sub-frame offsets (fraction of a frame, centred on the frame) for the 8-sample accumulation
export const blurSubframes = (n = FLIGHT.blur.sub) => Array.from({length: n}, (_, i) => (i + .5) / n - .5);
// LOOK V3 speed fix (owner 2026-12-02): the sub-frame count follows the streak length — ceil(speed × width / step px), at least `min`, at most
// FLIGHT.blur.sub (8). A foreground pass-by at a slow camera (speed ≈ 0.001–0.01) no longer renders 8 near-identical full frames; a whip (≥ 4 %) keeps 8.
export const blurCount = (speed, width = 1080, {min = FLIGHT.blur.min, step = FLIGHT.blur.stepPx} = {}) => Math.max(min, Math.min(FLIGHT.blur.sub, Math.ceil(speed * width / step)));

// ---- FOV punch on a stressed word (only inside a slow drift) ----------------------------------------------------------------------------
// times: shot-local word times; slowAt(t) → bool. Returns the fov scale at t (1 = none): −k over FLIGHT.punch.rise, back over FLIGHT.punch.settle.
export function punchK(times, t, slowAt = () => true, k = FLIGHT.punch.k) {
  const kk = clamp(k, ...FLIGHT.punch.kRange); let s = 1;
  for (const t0 of times ?? []) { if (!slowAt(t0)) continue; const x = t - t0; if (x < 0 || x > FLIGHT.punch.rise + FLIGHT.punch.settle) continue;
    const env = x < FLIGHT.punch.rise ? 1 - (1 - x / FLIGHT.punch.rise) ** 3 : 1 - smooth((x - FLIGHT.punch.rise) / FLIGHT.punch.settle); s *= 1 - kk * env; }
  return s;
}

// ---- the camera for a flight shot at shot-local time lt → {position, target, fov, roll, blur, speed} --------------------------------------
export function sampleFlight(shot, lt, ctx) {
  const R = buildFlight(shot.flight, {...ctx, duration: ctx.duration ?? shot.duration}), fps = ctx.fps ?? 60, c = R.sample(lt), aspect = ctx.aspect ?? 9 / 16;
  const nx = R.sample(Math.min(R.dur, lt + 1 / fps)), pv = R.sample(Math.max(0, lt - 1 / fps)), speed = lt + 1 / fps <= R.dur ? screenSpeed(c, nx, aspect) : screenSpeed(pv, c, aspect);
  const slowAt = t => screenSpeed(R.sample(t), R.sample(Math.min(R.dur, t + 1 / fps)), aspect) < FLIGHT.punch.slow;
  const k = punchK(shot.flight.punch, lt, slowAt), wi = shot.flight.whipIn ?? 0;
  if (wi > 0 && lt < wi) {   // a 0.2 s whip-in (place / time change marked `whip`): the look swings 70° → 0 about the camera, always blurred
    const yaw = 70 * D * (1 - lt / wi) ** 3, d = sub(c.target, c.position), cy = Math.cos(yaw), sy = Math.sin(yaw);
    return {...c, target: add(c.position, [d[0] * cy + d[2] * sy, d[1], -d[0] * sy + d[2] * cy]), fov: c.fov * k, speed: Math.max(speed, FLIGHT.blur.speed * 2), blur: true, noise: [0, 0, 0]}; }
  const inPass = (R.passbys ?? []).some(e => e.blur && lt >= e.t0 - .03 && lt <= e.t1 + .03);   // owner fix 2: a foreground pass-by above 15 % of the frame is motion-blurred
  return {...c, fov: c.fov * k, speed, blur: blurOn(speed) || inPass, noise: [0, 0, 0]};
}
// the motion-blur frames of a laid-out flight shot (pure): [{frame, speed}] where the screen speed > 2 % of the frame width per frame
export function blurFrames(shot, ctx) {
  const R = buildFlight(shot.flight, {...ctx, duration: ctx.duration ?? shot.duration}), fps = ctx.fps ?? 60, out = [], aspect = ctx.aspect ?? 9 / 16;
  for (let f = 0; f < Math.round(R.dur * fps); f++) { const t = f / fps, s = screenSpeed(R.sample(t), R.sample(Math.min(R.dur, t + 1 / fps)), aspect); if (blurOn(s)) out.push({frame: f, speed: +s.toFixed(4)}); }
  return out;
}

// ---- format 8 gates (pure; owner decision 2026-12-01: the SAME limits, measured per stop) ---------------------------------------------------
// Segments declared whip / follow / crash / establish-descent are exempt from the pan-speed limit (listed, never silent).
export function exemptWindows(R, flight) {
  const K = R.knots, out = [], first = flight.stops[0]?.type === 'establish', b = FLIGHT.follow.blend;
  R.segs.forEach(g => { const a = K[g.k], z = K[g.k + 1]; let why = null, t0 = g.t0, t1 = g.t1;
    if (g.whip) why = 'whip'; else if (z.kind === 'crash' || (a.kind === 'crash' || (a.kind === 'end' && flight.stops.at(-1).type === 'crash'))) why = 'crash';
    else if (a.kind === 'follow' || z.kind === 'follow') { why = 'follow'; if (z.kind === 'follow') t0 -= b; }
    else if (a.kind === 'establish' || (first && (a.kind === 'start' || a.kind === 'hold'))) why = 'establish-descent';
    if (why) out.push({t0: +t0.toFixed(3), t1: +t1.toFixed(3), why}); });
  if (flight.whipIn > 0) out.push({t0: 0, t1: flight.whipIn, why: 'whip'});
  return out;
}
// owner B (2026-12-01): the format 8 pan check is the SUBJECT's on-screen drift while the camera frames it (its face point's screen speed, fraction of the frame width / height per
// second, ≤ 35 %). A subject is framed from the arrival of a declared frame / reveal stop's arrival to 0.4 s after it (the look holds on the subject for 0.45 s), with its face inside the central 60 % of the frame (FLIGHT.framedBox); the nearest such stop in time is the one
// framed. Travel between stops is governed by the speed cap + motion blur, not by this rule; exempt windows (whip / follow / crash / establish-descent) are still listed.
export function framedPan(shot, ctx) {
  const fl = shot.flight, fps = ctx.fps ?? 60, aspect = ctx.aspect ?? 9 / 16, dur = ctx.duration ?? shot.duration, R = buildFlight(fl, {...ctx, duration: dur}), ex = exemptWindows(R, fl), n = Math.round(dur * fps);
  const cam = t => sampleFlight({...shot, duration: dur}, t, {...ctx, duration: dur});
  const T = R.arrivals, who = fl.stops.map((s, i) => ({i, s})).filter(({s}) => ['frame', 'reveal'].includes(s.type ?? 'frame') && s.subject && !s.dutch);
  const dw = {}; for (const d of R.dwells) dw[d.stop] = d;   // the DWELL window of each stop: its arrival → the camera leaves (the look releases it)
  const per = fl.stops.map(() => ({peak: 0, frames: 0}));
  let peak = 0, at = 0, framed = 0, skipped = 0, prev = cam(0);
  for (let i = 1; i <= n; i++) { const t = Math.min(dur, i / fps), c = cam(t), pc0 = prev; prev = c;
    if (ex.some(w => t > w.t0 - 1e-9 && t - 1 / fps < w.t1 + 1e-9)) skipped++;
    let sub0 = null, best = 1e9, v = 0; for (const {i: k, s} of who) { const S = ctx.subjectAt(s.subject, t), S0 = ctx.subjectAt(s.subject, t - 1 / fps); if (!S?.eyes || !S0?.eyes) continue; const q = project(c, S.eyes, aspect), q0 = project(pc0, S0.eyes, aspect);
      if (q.z > .5 && Math.abs(q.x) <= FLIGHT.framedBox && Math.abs(q.y) <= FLIGHT.framedBox && dw[k] && t >= dw[k].t0 - 1e-9 && t <= dw[k].t1 + 1e-9 && Math.abs(t - T[k]) < best) { best = Math.abs(t - T[k]); sub0 = k; v = Math.max(Math.abs(q.x - q0.x) / 2, Math.abs(q.y - q0.y) / 2) * fps; } }
    if (sub0 === null) continue; framed++; per[sub0].frames++; if (v > per[sub0].peak) per[sub0].peak = v; if (v > peak) { peak = v; at = t; } }
  return {peak: +peak.toFixed(4), at: +at.toFixed(3), framedFrames: framed, exemptFrames: skipped, exempt: ex, perStop: per.map((p, i) => ({stop: i, peak: +p.peak.toFixed(4), frames: p.frames}))};
}
// length rules apply per STOP: a flight shot is judged as one virtual shot per stop (arrival → next arrival; the first from the shot start; the last to the shot end)
export function stopShots(shot, fps) {
  const st = shot.flight?.stops; if (!st?.length) return [shot];
  const T = st.map(s => Math.max(0, s.t - (s.arrive ?? FLIGHT.arrive))), edge = [0, ...T.slice(1).map(t => Math.round(t * fps)), shot.frames].map((e, k) => k === 0 || k === st.length + 0 ? e : e);
  const out = []; for (let i = 0; i < st.length; i++) { const f0 = i === 0 ? 0 : edge[i], f1 = edge[i + 1]; if (f1 <= f0) continue;
    const {flight, arrivals, openHit, reveal, ...rest} = shot; out.push({...rest, ...(i === 0 ? {openHit, reveal} : {}), id: `${shot.id}.${i}`, start: shot.start + f0, frames: f1 - f0, duration: (f1 - f0) / fps, stopOf: shot.id, stopType: st[i].type ?? 'frame', stopIndex: i}); }
  return out;
}
