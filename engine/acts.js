// engine/acts.js — the MOTION KIT (docs/MOTION.md, owner 2026-12-18). Episode-agnostic, opt-in (`acts: true` on a spec / layout `v3: true` on a board).
// Pure core (node + browser, no three, no DOM): every function is a function of (data, t). The few three helpers at the end take `T` as an argument.
//   ACTS     planCast(cast, ctx) → per-actor plans from `act: [...]` steps keyed to a spoken word (or `at` s from the SHOT start); sampleActor(plan, t)
//            → {pos, yaw (board deg), sample (engine/poses.js shape), face, blink, dart, moving}. Steps: walk (planted feet, turns into the path, stops ON `to`),
//            climb (dy, hands alternating, the gripping hand fixed on the bark), turn (yaw | lookAt [x,y,z] | lookAt '<who>', head leads), gesture (CLIPS), face.
//   ALIVE    alive(seed, t): breathing, blinks every 2-5 s, eye darts, weight shifts, head micro-turns (every actor, on by default under acts).
//   CROWDS   crowdAssign(members, {target}) → ≥ 4 idle variants, golden-ratio phases, talkers paired with a neighbour, lookers toward the action;
//            crowdAlive(T, group) animates an instanced crowd group (engine/crowd5.js buildCrowd5 / dress crowds) per member, no rebuild.
//   EYELINES yawTo(from, to) (three Ry: facing (sin yaw, cos yaw); board and engine alike), headLook(...) pitch/yaw toward a head.
//   LIGHT    lightOf(shot.light) → {fill 0..1, key}; fillRig(T, scene) a camera-side fill (no shadows) sized from the page's sun.
//   CAPTIONS captionChunks(words) (1-3 words, CAPS = stressed), captionLayout(chunk, t, faces) → big white outlined words in the 58-70 % band, nudged off faces.
//   GATE v3  gateMarks(plan, dur): the FIRST frame against the start marks, the LAST frame against the end marks (after all acts); planErrors = hard reports
//            (a walk / climb that cannot reach its end mark inside the cut is never a silent stop).
// Rig numbers = the classic R6 actor (avatar-style/body.js PARTS): hips at 2 (legs 2 long), shoulders at (±1.51, 4.02) (arms 2 long, the right arm on local +x), neck 4.03.
// Times inside a plan are SHOT-relative seconds (the shot's first VO word = 0 on a board; a beat cut keeps its shot's clock).
import {samplePose} from './poses.js';

export const D = Math.PI / 180;
export const RIG = {legL: 2, hipY: 2, shX: 1.51, shY: 4.02, armL: 2, palm: 1.7, neckY: 4.03, headC: 4.6};
export const GAIT = {walk: {A: .38, P: .75, arm: .75, lean: .05}, run: {A: .62, P: .5, arm: 1.05, lean: .16}};
export const CLIMB = {step: 1, T: .5, hi: 1.9};        // studs per pull, s per stud-pull, the reaching hand's tip above the shoulder at the top of a reach
export const TURN = {head: .22, body: .5, lag: .08, headMax: 75, pre: .3};
export const ENV = {in: .2, out: .3};
export const HANDSHAKE = {e: 1.8, d: 2.2, twist: 12, pump: 2.6, amp: .12, dur: 1.7};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), clamp01 = x => clamp(x, 0, 1), smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k, wrap180 = a => ((a % 360) + 540) % 360 - 180;
export const normW = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, '').replace(/'/g, '');
export const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
export const rnd = (seed, k) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---- eyelines -------------------------------------------------------------------------------------------------------------------------------------------
export const yawTo = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]) / D;                 // degrees, facing (sin, cos)
export const fwdOf = yaw => [Math.sin(yaw * D), 0, Math.cos(yaw * D)];
export const rightOf = yaw => [Math.cos(yaw * D), 0, -Math.sin(yaw * D)];                             // local +x (the R6 right arm's side)
export const toWorld = (pos, yaw, k, l) => { const r = rightOf(yaw), f = fwdOf(yaw); return [pos[0] + (r[0] * l[0] + f[0] * l[2]) * k, pos[1] + l[1] * k, pos[2] + (r[2] * l[0] + f[2] * l[2]) * k]; };
export const toLocal = (pos, yaw, k, w) => { const r = rightOf(yaw), f = fwdOf(yaw), d = [w[0] - pos[0], w[1] - pos[1], w[2] - pos[2]]; return [(d[0] * r[0] + d[2] * r[2]) / k, d[1] / k, (d[0] * f[0] + d[2] * f[2]) / k]; };
// head yaw (deg, relative to the body) + pitch (rad, three: x < 0 = up) for an actor at pos/yaw looking at a world point
export function headLook(pos, yaw, k, target, {max = TURN.headMax} = {}) { const h = [pos[0], pos[1] + RIG.headC * k, pos[2]], dy = target[1] - h[1], dh = Math.hypot(target[0] - h[0], target[2] - h[2]);
  return {yaw: clamp(wrap180(yawTo(h, target) - yaw), -max, max), pitch: clamp(-Math.atan2(dy, Math.max(.3, dh)), -.55, .5)}; }
// the R6 arm pivot rotation [x, 0, z] (three Euler XYZ) that points an arm (hanging along local -y) along the local unit direction u
export function aimDir(u) { const l = Math.hypot(...u) || 1, x = u[0] / l, y = u[1] / l, z = u[2] / l; return [Math.atan2(-z, -y), 0, Math.asin(clamp(x, -1, 1))]; }
export const armTip = (piv, len = RIG.armL) => { const [a, , c] = piv; return [Math.sin(c) * len, -Math.cos(c) * Math.cos(a) * len, -Math.cos(c) * Math.sin(a) * len]; };

// ---- act timing -----------------------------------------------------------------------------------------------------------------------------------------
// words: [{n|w, t}] shot-relative; a step keyed by `word` lands on that word's first occurrence; the k-th step of one actor on the same word = its k-th occurrence
// (`nth: k` picks an occurrence explicitly, 1-based)
export function stepTimes(steps, words, errors = [], who = '?') { const W = words.map(w => ({n: w.n ?? normW(w.w), t: w.t})), used = {};
  return steps.map((s, i) => { if (typeof s.at === 'number') return s.at; if (s.word == null) { errors.push(`${who}: act ${i + 1} (${s.t}) has no word / at`); return null; }
    const n = normW(s.word), occ = W.filter(w => w.n === n), k = s.nth ? s.nth - 1 : (used[n + ':' + s.t] = (used[n + ':' + s.t] ?? -1) + 1);
    if (!occ[k]) { errors.push(`${who}: act ${i + 1} (${s.t}) word "${s.word}" not spoken in the shot${occ.length ? ` (only ${occ.length}×)` : ''}`); return null; } return occ[k].t; }); }
// ---- walk: planted feet (the stance foot never slides: the body speed is the stance leg's foot speed), N whole strides that land EXACTLY on `to` -------
export function walkPlan(from, to, {gait = 'walk', k = 1} = {}) { const G = GAIT[gait] ?? GAIT.walk, L = RIG.legL * k, dist = Math.hypot(to[0] - from[0], to[2] - from[2]);
  if (dist < .02) return {dist: 0, N: 0, A: 0, T: 0, L, P: G.P, yaw: null, gait};
  const N = Math.max(1, Math.ceil(dist / (2 * L * Math.sin(G.A)))), A = Math.asin(clamp(dist / (2 * L * N), 0, .95));
  return {dist, N, A, T: N * G.P / 2, L, P: G.P, yaw: yawTo(from, to), gait}; }
// stance angle θ (rad, + = the stance foot ahead of the hip), the stance leg ('R' first) and the distance walked at local time lt ∈ [0, T]
export function walkPhase(W, lt) { if (!W.N) return {theta: 0, leg: 'R', s: 0, seg: 0}; const q = W.P / 4, h = W.P / 2, A = W.A, L = W.L, sA = Math.sin(A); lt = clamp(lt, 0, W.T);
  let seg, th0, th1, u; if (lt <= q) { seg = 0; th0 = 0; th1 = -A; u = lt / q; }
  else if (lt >= W.T - q) { seg = W.N; th0 = A; th1 = 0; u = (lt - (W.T - q)) / q; if (W.N === 1) { /* one stride: the two quarters meet */ } }
  else { seg = 1 + Math.floor((lt - q) / h); th0 = A; th1 = -A; u = (lt - q - (seg - 1) * h) / h; }
  const theta = th0 + (th1 - th0) * clamp01(u), done = seg === 0 ? 0 : sA + (seg - 1) * 2 * sA;   // walked before this segment, in units of L
  return {theta, leg: seg % 2 ? 'L' : 'R', s: L * (done + Math.sin(th0) - Math.sin(theta)), seg}; }
export function walkPose(W, lt, G = GAIT[W.gait] ?? GAIT.walk) { const {theta, leg} = walkPhase(W, lt), thR = leg === 'R' ? theta : -theta, legXR = -thR, legXL = thR, ramp = W.N ? smooth(Math.min(lt, W.T - lt) / .12) : 0;
  return {pivots: {rightHip: [legXR, 0, 0], leftHip: [legXL, 0, 0], rightShoulder: [-legXR * G.arm, 0, .05], leftShoulder: [-legXL * G.arm, 0, -.05]},
    root: {dy: -W.L * (1 - Math.cos(theta)), lean: G.lean * ramp}}; }
// ---- climb: n pulls of ≤ CLIMB.step; in each pull the gripping hand's tip keeps its world height (the bark grip) while the other reaches up -------------
export function climbPlan(dy, {k = 1} = {}) { const n = Math.max(1, Math.ceil(Math.abs(dy) / (CLIMB.step * k))), step = dy / n, Tp = Math.max(.35, CLIMB.T * Math.abs(step) / k); return {dy, n, step, Tp, T: n * Tp, k}; }
export function climbPose(C, lt) { const k = C.k, i = Math.min(C.n - 1, Math.floor(clamp(lt, 0, C.T - 1e-9) / C.Tp)), u = clamp01((lt - i * C.Tp) / C.Tp), e = smooth(u), up = C.dy >= 0;
  const rise = (i + e) * C.step, hi = CLIMB.hi, st = Math.abs(C.step) / k, grip = up ? hi - st * e : hi - st + st * e, reach = up ? hi - st + st * e : hi - st * e;
  const ax = rel => -Math.acos(clamp(-rel / RIG.armL, -1, 1)), gripR = i % 2 === 0, armR = ax(gripR ? grip : reach), armL = ax(gripR ? reach : grip), arc = .12 * Math.sin(Math.PI * u);
  const legUp = -.85, push = lerp(legUp, -.05, e), lift = lerp(-.05, legUp, e);
  return {rise, pivots: {rightShoulder: [armR, 0, gripR ? .06 : .06 + arc], leftShoulder: [armL, 0, gripR ? -.06 - arc : -.06], rightHip: [gripR ? push : lift, 0, .03], leftHip: [gripR ? lift : push, 0, -.03], head: [-.32, 0, 0]},
    root: {lean: -.04, dy: 0}}; }
// ---- gesture clips (partial pivots on the gesture's local time lt; `w` = the envelope weight the sampler blends with) ------------------------------------
const twos = t => Math.floor(t * 15) / 15;
export const CLIPS = {
  wave: {dur: 1.4, f: lt => { const w = Math.sin(twos(lt) * 2 * Math.PI * 1.6); return {rightShoulder: [-.2, 0, 2.45 + .32 * w], head: [0, 0, -.08]}; }},
  point: {dur: 1.3, f: lt => { const lead = lt < .14 ? lt / .14 : 0, ext = lt < .14 ? 0 : 1 + .12 * Math.sin(Math.PI * clamp01((lt - .14) / .25)) * (lt < .39 ? 1 : 0); return {rightShoulder: [.25 * lead - 1.5 * ext, 0, .05], leftShoulder: [0, 0, -.1], head: [0, -.08, 0]}; }},
  cheer: {dur: 1.6, f: lt => { const b = Math.abs(Math.sin(2 * Math.PI * twos(lt) / .5)); return {leftShoulder: [-.35, 0, -2.3 + .14 * b], rightShoulder: [-.35, 0, 2.3 - .14 * b], head: [-.18, 0, 0], _dy: .12 * b}; }},   // a natural V, never arms straight out
  nod: {dur: .9, f: lt => ({head: [.24 * Math.max(0, Math.sin(2 * Math.PI * lt / .45)), 0, 0]})},
  shake: {dur: 1, f: lt => ({head: [.05, .34 * Math.sin(2 * Math.PI * lt / .33), 0]})},
  shrug: {dur: 1.1, f: () => { const s = samplePose('shrug', 0).pivots; return {rightShoulder: s.rightShoulder, leftShoulder: s.leftShoulder, head: s.head, _dy: .05}; }},
  reach: {dur: 1.5, f: lt => ({rightShoulder: [-1.42 - .04 * Math.sin(lt * 3), 0, .05], head: [.05, 0, 0], _lean: .06})},
  hug: {dur: 1.8, f: lt => { const s = .04 * Math.sin(lt * 4); return {rightShoulder: [-1.35 + s, 0, -.42], leftShoulder: [-1.35 + s, 0, .42], head: [.12, 0, 0], _lean: .08}; }},
  'look-down': {dur: 1.3, f: () => ({head: [.5, 0, 0]})},
  'look-up': {dur: 1.3, f: () => ({head: [-.55, 0, 0]})},
  handshake: {dur: HANDSHAKE.dur, f: () => ({})},   // the arm is aimed at the clasp point by sampleActor (needs the partner)
  sit: {dur: .7, hold: true, f: lt => { const k = smooth(lt / .7); return {leftHip: [-Math.PI / 2 * k, 0, -.04], rightHip: [-Math.PI / 2 * k, 0, .04], leftShoulder: [-.3 * k, 0, -.05], rightShoulder: [-.3 * k, 0, .05], _dy: -1.5 * k}; }},
  'stand-up': {dur: .7, f: lt => { const k = 1 - smooth(lt / .7); return {leftHip: [-Math.PI / 2 * k, 0, -.04], rightHip: [-Math.PI / 2 * k, 0, .04], _dy: -1.5 * k, _lean: .25 * Math.sin(Math.PI * clamp01(lt / .7))}; }, release: true},
  'fall-in-hay': {dur: .6, hold: true, f: lt => { const k = smooth(lt / .55); return {leftShoulder: [-2.2 * k, 0, -.6 * k], rightShoulder: [-2.2 * k, 0, .6 * k], leftHip: [-.35 * k, 0, -.2], rightHip: [-.15 * k, 0, .2], head: [-.2 * k, 0, 0], _lean: -1.45 * k, _dy: .5 * k}; }},
};
CLIPS.fall = CLIPS['fall-in-hay']; CLIPS['hug-stalk'] = CLIPS.hug; CLIPS.lookDown = CLIPS['look-down']; CLIPS.lookUp = CLIPS['look-up']; CLIPS.standUp = CLIPS['stand-up'];
export const CLIP_NAMES = Object.keys(CLIPS);
export const envelope = (lt, dur, hold = false) => lt < 0 ? 0 : hold ? smooth(lt / ENV.in) : smooth(lt / ENV.in) * (1 - smooth((lt - (dur - ENV.out)) / ENV.out));

// ---- the plans -------------------------------------------------------------------------------------------------------------------------------------------
// cast: [{who, pos, yaw, scale?, face?, act?}]; ctx: {words (shot-relative [{n|w, t}]), dur (s, the shot), seed?}. Returns {plans: {who: plan}, errors, soft}.
export function planCast(cast, {words = [], dur = Infinity, seed = 1} = {}) { const errors = [], soft = [], plans = {};
  for (const c of cast) { if (!c?.who || plans[c.who]) continue; const k = c.scale ?? 1, P = {who: c.who, k, seed: hash(c.who + ':' + seed), start: {pos: c.pos.slice(), yaw: c.yaw ?? 0}, face0: c.face ?? null,
      moves: [], turns: [], gestures: [], faces: [], base: c.pose ?? 'stand'}; plans[c.who] = P;
    const steps = c.act ?? [], ts = stepTimes(steps, words, errors, c.who); let pos = c.pos.slice(), yaw = c.yaw ?? 0, busy = 0;
    steps.forEach((s, i) => { const t = ts[i]; if (t == null) return;
      if (s.t === 'walk') { if (!Array.isArray(s.to) || s.to.length !== 3) { errors.push(`${c.who}: walk ${i + 1} has no to:[x,y,z]`); return; }
        const t0 = Math.max(t, busy); if (t0 > t + 1e-6) soft.push(`${c.who}: walk on "${s.word ?? s.at}" waits ${(t0 - t).toFixed(2)} s for the previous move`);
        const W = walkPlan(pos, s.to, {gait: s.gait ?? 'walk', k}), dyaw = W.yaw == null ? 0 : Math.abs(wrap180(W.yaw - yaw)), pre = dyaw > 5 ? TURN.pre : 0;
        P.moves.push({kind: 'walk', t0, pre, from: pos.slice(), to: s.to.slice(), W, yaw0: yaw, yaw1: W.yaw ?? yaw, end: t0 + pre + W.T}); busy = t0 + pre + W.T; pos = s.to.slice(); if (W.yaw != null) yaw = W.yaw; }
      else if (s.t === 'climb') { if (typeof s.dy !== 'number' || !s.dy) { errors.push(`${c.who}: climb ${i + 1} has no dy`); return; } const t0 = Math.max(t, busy), C = climbPlan(s.dy, {k});
        P.moves.push({kind: 'climb', t0, pre: 0, from: pos.slice(), to: [pos[0], pos[1] + s.dy, pos[2]], C, yaw0: yaw, yaw1: yaw, end: t0 + C.T}); busy = t0 + C.T; pos = [pos[0], pos[1] + s.dy, pos[2]]; }
      else if (s.t === 'turn') P.turns.push({t0: t, yaw: s.yaw, lookAt: s.lookAt, head: !!s.head, i});
      else if (s.t === 'gesture') { const G = CLIPS[s.clip]; if (!G) { errors.push(`${c.who}: gesture "${s.clip}" is not a clip (${CLIP_NAMES.join(', ')})`); return; }
        if (s.clip === 'handshake' && !s.with) { errors.push(`${c.who}: handshake needs with:'<who>'`); return; } P.gestures.push({t0: t, clip: s.clip, dur: s.dur ?? G.dur, with: s.with ?? null, at: s.lookAt ?? null}); }
      else if (s.t === 'face') { if (!s.face) { errors.push(`${c.who}: face ${i + 1} has no face`); return; } P.faces.push({t0: t, face: s.face}); }
      else errors.push(`${c.who}: act ${i + 1} kind "${s.t}" unknown (walk | climb | turn | gesture | face)`); });
    P.end = {pos, yaw}; P.busy = busy;
    if (busy > dur + 1e-6) errors.push(`${c.who}: ${P.moves.at(-1).kind} cannot reach its end mark ${P.moves.at(-1).to.map(v => +v.toFixed(2))} inside the cut (needs until ${busy.toFixed(2)} s, the shot ends at ${dur.toFixed(2)} s)`); }
  // turns (second pass: a lookAt '<who>' aims at that actor's position at the turn's time); the body turn follows the head; a later move re-aims the body
  for (const P of Object.values(plans)) { for (const tn of P.turns) { const me = posAt(P, tn.t0), tgt = typeof tn.lookAt === 'string' ? plans[tn.lookAt] : null;
      if (typeof tn.lookAt === 'string' && !tgt) { errors.push(`${P.who}: turn lookAt "${tn.lookAt}" is not in the shot's cast`); continue; }
      tn.target = tgt ? (q => [q[0], q[1] + RIG.headC * tgt.k, q[2]])(posAt(tgt, tn.t0)) : Array.isArray(tn.lookAt) ? tn.lookAt.slice() : null; tn.who = tgt ? tgt.who : null;
      tn.yaw1 = tn.yaw != null ? tn.yaw : tn.target ? yawTo(me, tn.target) : null; if (tn.yaw1 == null) errors.push(`${P.who}: turn needs yaw or lookAt`); }
    P.turns = P.turns.filter(t => t.yaw1 != null).sort((a, b) => a.t0 - b.t0); P.end.yaw = yawAt(P, Infinity); }
  // handshakes: the clasp point from both right shoulders at the gesture's time; both arms aimed there; a reach the arms cannot make is a hard report
  for (const P of Object.values(plans)) for (const g of P.gestures.filter(g => g.clip === 'handshake')) { const Q = plans[g.with];
    if (!Q) { errors.push(`${P.who}: handshake with "${g.with}" who is not in the shot's cast`); continue; }
    const H = handshakeAt(P, Q, g.t0 + ENV.in); g.clasp = H; if (!H.ok) errors.push(`${P.who}: handshake with ${Q.who}: the hands cannot meet (${H.why})`);
    if (!Q.gestures.some(q => q.clip === 'handshake' && Math.abs(q.t0 - g.t0) < .05)) Q.gestures.push({t0: g.t0, clip: 'handshake', dur: g.dur, with: P.who, clasp: H, partner: true}); }
  return {plans, errors, soft}; }
// position (board) of a plan at t: walks interpolated along the stride distance, climbs by the pull rise
export function posAt(P, t) { let pos = P.start.pos;
  for (const m of P.moves) { if (t < m.t0 + m.pre) return pos; const lt = t - m.t0 - m.pre;
    if (m.kind === 'walk') { if (!m.W.N) { pos = m.to; continue; } if (lt >= m.W.T) { pos = m.to; continue; } const s = walkPhase(m.W, lt).s / m.W.dist; return m.from.map((v, i) => v + (m.to[i] - v) * s); }
    if (m.kind === 'climb') { if (lt >= m.C.T) { pos = m.to; continue; } const r = climbPose(m.C, lt).rise; return [m.from[0], m.from[1] + r, m.from[2]]; } }
  return pos; }
// body yaw (board deg) at t: start → each move's pre-turn into its path → turns (body follows the head by TURN.lag over TURN.body)
export function yawAt(P, t) { let yaw = P.start.yaw; const ev = [...P.moves.map(m => ({t0: m.t0, dur: m.pre || .15, y1: m.yaw1})), ...P.turns.filter(tn => !tn.head).map(tn => ({t0: tn.t0 + TURN.lag, dur: TURN.body, y1: tn.yaw1}))].sort((a, b) => a.t0 - b.t0);
  for (const e of ev) { if (t <= e.t0) break; yaw = yaw + wrap180(e.y1 - yaw) * smooth((t - e.t0) / e.dur); } return wrap180(yaw); }
// the right shoulders of P and Q at t → the clasp point (midpoint, lowered so the palms reach); ok when both palms can touch it
export function handshakeAt(P, Q, t) { const sp = toWorld(posAt(P, t), yawAt(P, t), P.k, [RIG.shX, RIG.shY, 0]), sq = toWorld(posAt(Q, t), yawAt(Q, t), Q.k, [RIG.shX, RIG.shY, 0]);
  const half = Math.hypot(sp[0] - sq[0], sp[2] - sq[2]) / 2, reach = RIG.palm * Math.min(P.k, Q.k) * .97, drop = half < reach ? clamp(Math.sqrt(reach * reach - half * half), .5 * P.k, 1.4 * P.k) : 0;
  const M = [(sp[0] + sq[0]) / 2, (sp[1] + sq[1]) / 2 - drop, (sp[2] + sq[2]) / 2], dP = Math.hypot(M[0] - sp[0], M[1] - sp[1], M[2] - sp[2]), dQ = Math.hypot(M[0] - sq[0], M[1] - sq[1], M[2] - sq[2]);
  const ok = dP <= RIG.palm * P.k * 1.08 && dQ <= RIG.palm * Q.k * 1.08 && half > .3; return {ok, M, half: +half.toFixed(3), drop: +drop.toFixed(3), why: ok ? '' : `right shoulders ${(2 * half).toFixed(2)} studs apart (≤ ${(2 * RIG.palm * .97).toFixed(2)} with the arm's reach; use handshakeMarks)`}; }
// two marks that let a handshake land: A and B face each other along `yaw` (board deg) about `centre`, offset sideways so the right hands line up
export function handshakeMarks(centre, yaw, {k = 1, e = HANDSHAKE.e, d = HANDSHAKE.d, twist = HANDSHAKE.twist} = {}) { const f = fwdOf(yaw), r = rightOf(yaw), at = (a, b) => [centre[0] + r[0] * a * k + f[0] * b * k, centre[1], centre[2] + r[2] * a * k + f[2] * b * k];
  return {A: {pos: at(-e / 2, -d / 2), yaw: wrap180(yaw + twist)}, B: {pos: at(e / 2, d / 2), yaw: wrap180(yaw + 180 + twist)}}; }

// ---- ALIVE (pure, seeded): never two actors in sync (own seed = own phases / gaps) -----------------------------------------------------------------------
export const ALIVE = {breath: 3.6, breathAmp: .012, shift: [3, 5], shiftAmp: .03, head: .09, pitch: .035, blink: [2, 5], blinkDur: .1, dart: [1.4, 3.2], dartDur: .45};
const noise1 = (seed, t, f) => { const a = Math.sin(t * f * 1.0 + rnd(seed, 1) * 6.28), b = Math.sin(t * f * 2.31 + rnd(seed, 2) * 6.28), c = Math.sin(t * f * .53 + rnd(seed, 3) * 6.28); return (a * .5 + b * .25 + c * .25); };
const eventsIn = (seed, t, gap, salt) => { let s = gap[0] * rnd(seed, salt), k = 0; const out = []; while (s <= t + 1e-9 && k < 400) { out.push({t: s, k}); s += gap[0] + (gap[1] - gap[0]) * rnd(seed, salt + 7 + k++); } return out; };
export function blinkTimes(seed, t0, t1) { return eventsIn(seed, t1, ALIVE.blink, 40).map(e => e.t).filter(x => x >= t0); }
export function alive(seed, t) { const br = Math.sin(2 * Math.PI * (t / (ALIVE.breath * (.9 + .2 * rnd(seed, 9))) + rnd(seed, 10))), sh = eventsIn(seed, t, ALIVE.shift, 20), side = sh.length % 2 ? 1 : -1;
  const last = sh.at(-1)?.t ?? 0, kk = smooth((t - last) / .7), shift = !sh.length ? 0 : sh.length === 1 ? side * kk : lerp(-side, side, kk);
  const bl = eventsIn(seed, t, ALIVE.blink, 40).at(-1), blink = !!bl && t - bl.t < ALIVE.blinkDur, da = eventsIn(seed, t, ALIVE.dart, 60).at(-1), dart = da && t - da.t < ALIVE.dartDur ? (rnd(seed, 61 + da.k) < .5 ? -1 : 1) : 0;
  return {dy: ALIVE.breathAmp * (br * .5 + .5), shoulders: .025 * br, roll: ALIVE.shiftAmp * shift, dx: .04 * shift, hip: .03 * shift, headYaw: ALIVE.head * noise1(seed, t, .55), headPitch: ALIVE.pitch * noise1(seed + 3, t, .4), blink, dart}; }

// ---- sampling one actor: base stance + alive, then gait / climb, gestures (envelope blend), head turn / look ---------------------------------------------
const blank = () => ({pivots: {head: [0, 0, 0], leftShoulder: [0, 0, -.06], rightShoulder: [0, 0, .06], leftHip: [0, 0, -.02], rightHip: [0, 0, .02]}, root: {dx: 0, dy: 0, dz: 0, lean: 0, roll: 0, yaw: 0}});
const mixP = (a, b, w) => a.map((v, i) => v + ((b[i] ?? v) - v) * w);
// basePose: an engine/poses.js clip name for a held board pose (crouch → kneel ...) or null for the kit's standing stance
export function sampleActor(P, t, {plans = null, basePose = null, alive: live = true} = {}) { const s = blank(), A = live ? alive(P.seed, t) : null;
  if (basePose && basePose !== 'idle') { const b = samplePose(basePose, Math.max(0, t)); Object.assign(s.pivots, b.pivots); Object.assign(s.root, b.root); }
  let pos = posAt(P, t), yaw = yawAt(P, t), moving = false, climbing = false;
  // the active move
  for (const m of P.moves) { const lt = t - m.t0 - m.pre; if (t < m.t0 || lt > (m.kind === 'walk' ? m.W.T : m.C.T) + .15) continue;
    if (m.kind === 'walk' && m.W.N && lt >= 0) { const g = walkPose(m.W, Math.min(lt, m.W.T)), w = lt <= m.W.T ? 1 : 1 - smooth((lt - m.W.T) / .15); for (const [k, v] of Object.entries(g.pivots)) s.pivots[k] = mixP(s.pivots[k], v, w); s.root.dy += g.root.dy * P.k * w; s.root.lean += g.root.lean * w; moving = lt <= m.W.T; }
    if (m.kind === 'climb' && lt >= 0) { const g = climbPose(m.C, Math.min(lt, m.C.T)); Object.assign(s.pivots, g.pivots); s.root.lean = g.root.lean; moving = lt <= m.C.T; climbing = true; } }
  const cl = P.moves.filter(m => m.kind === 'climb');
  if (!climbing && cl.length) { const after = cl.filter(m => t > m.t0).at(-1); climbing = true; const g = after ? climbPose(after.C, 1e9) : climbPose(cl[0].C, 0); Object.assign(s.pivots, g.pivots); s.root.lean = g.root.lean; }   // on the bark: holds the grip before / after a climb
  // gestures (the last started wins its channels; held clips persist until a release clip)
  const gs = [...P.gestures].sort((a, b) => a.t0 - b.t0), rel = gs.filter(g => CLIPS[g.clip].release && t >= g.t0).at(-1)?.t0 ?? -Infinity;
  for (const g of gs) { const G = CLIPS[g.clip], lt = t - g.t0; if (lt < 0) continue; if (G.hold && g.t0 < rel) continue; if (!G.hold && lt > g.dur) continue;
    const w = G.release ? 1 : envelope(lt, g.dur, !!G.hold), part = g.clip === 'handshake' ? handshakePivots(P, g, t, plans) : G.f(lt);
    for (const [k, v] of Object.entries(part)) { if (k === '_dy') s.root.dy += v * P.k * w; else if (k === '_lean') s.root.lean += v * w; else s.pivots[k] = mixP(s.pivots[k], v, w); } }
  // head: the turn leads (head reaches the target first), a lookAt keeps the eyeline (yaw + pitch) after the body arrives
  let hy = 0, hp = 0; const tn = P.turns.filter(x => t >= x.t0).at(-1);
  if (tn) { const kH = smooth((t - tn.t0) / TURN.head), prevYaw = yawAt(P, tn.t0), headAbs = prevYaw + wrap180(tn.yaw1 - prevYaw) * kH; hy = clamp(wrap180(headAbs - yaw), -TURN.headMax, TURN.headMax);
    if (tn.target) { const L = headLook(pos, yaw, P.k, tn.who && plans?.[tn.who] ? (q => [q[0], q[1] + RIG.headC * plans[tn.who].k, q[2]])(posAt(plans[tn.who], t)) : tn.target); hp = L.pitch * kH; if (kH >= 1) hy = L.yaw; } }
  s.pivots.head = [s.pivots.head[0] + hp + (A ? A.headPitch : 0), s.pivots.head[1] + hy * D + (A ? A.headYaw * (moving ? .4 : 1) : 0), s.pivots.head[2]];
  if (A) { const k = moving || climbing ? .25 : 1; s.root.dy += A.dy * P.k; s.root.roll += A.roll * k; s.root.dx += A.dx * k; s.pivots.leftShoulder[2] -= A.shoulders * .5; s.pivots.rightShoulder[2] += A.shoulders * .5; s.pivots.leftHip[2] += A.hip * k; s.pivots.rightHip[2] += A.hip * k; }
  let face = P.face0; for (const f of P.faces) if (t >= f.t0) face = f.face;
  return {pos, yaw, sample: s, face, blink: !!A?.blink, dart: A?.dart ?? 0, moving, climbing}; }
function handshakePivots(P, g, t, plans) { const H = g.clasp; if (!H?.ok) return {rightShoulder: [-1.35, 0, .05]}; const lt = t - g.t0, pump = lt > ENV.in + .15 ? HANDSHAKE.amp * Math.sin(2 * Math.PI * HANDSHAKE.pump * (lt - ENV.in - .15)) * (1 - smooth((lt - (g.dur - ENV.out - .2)) / .2)) : 0;
  const M = [H.M[0], H.M[1] + pump * P.k, H.M[2]], loc = toLocal(posAt(P, t), yawAt(P, t), P.k, M), u = [loc[0] - RIG.shX, loc[1] - RIG.shY, loc[2]]; return {rightShoulder: aimDir(u), head: [.06, 0, 0]}; }
// the right palm (world, board units) of an actor sample — the handshake check (both palms within a stud of each other)
export function palmOf(P, t, sample) { const piv = sample.pivots.rightShoulder, tip = armTip(piv, RIG.palm), r = sample.root; return toWorld(posAt(P, t), yawAt(P, t), P.k, [RIG.shX + tip[0] + r.dx, RIG.shY + tip[1] + r.dy / P.k, tip[2]]); }

// ---- face names (Face Pack composition modifiers: engine/facepack.js `expr|vis|@blink` / `@dart:±1`) ----------------------------------------------------
export function faceVariant(name, {blink = false, dart = 0} = {}) { if (!name || (!blink && !dart)) return name; const [e, v = ''] = String(name).split('|'); return `${e}|${v}|${blink ? '@blink' : '@dart:' + (dart > 0 ? 1 : -1)}`; }

// ---- CROWDS: ≥ 4 idle variants, golden-ratio phases, talk pairs, lookers; never two neighbours in the same variant AND phase -------------------------------
export const CROWD_VARIANTS = ['breathe', 'talk', 'look', 'shift', 'fidget'];
export function crowdAssign(members, {seed = 7, target = null, near = 4} = {}) { const n = members.length, out = members.map(() => ({variant: null, phase: 0, partner: -1, lookAt: null}));
  const dist = (i, j) => Math.hypot(members[i].x - members[j].x, members[i].z - members[j].z), nb = i => members.map((_, j) => j).filter(j => j !== i && dist(i, j) < near).sort((a, b) => dist(i, a) - dist(i, b));
  const order = members.map((_, i) => i).sort((a, b) => rnd(seed, a) - rnd(seed, b));
  for (const i of order) { if (out[i].variant) continue; const N = nb(i), free = N.find(j => !out[j].variant), r = rnd(seed, 100 + i);
    if (free != null && r < .35) { out[i].variant = out[free].variant = 'talk'; out[i].partner = free; out[free].partner = i; continue; }
    const used = new Set(N.map(j => out[j].variant).filter(Boolean)), pool = (target && r < .7 ? ['look'] : []).concat(CROWD_VARIANTS.filter(v => v !== 'talk'));
    out[i].variant = pool.find(v => !used.has(v)) ?? pool[Math.floor(r * pool.length) % pool.length]; }
  out.forEach((o, i) => { o.phase = ((i + 1) * .6180339887 + rnd(seed, 300 + i) * .25) % 1; if (o.variant === 'look' && target) o.lookAt = target; if (o.variant === 'talk' && o.partner < 0) o.variant = 'breathe'; });
  return out; }
// the per-member motion at t (member-local: yaw/pitch in rad about the neck, sway about the feet, an arm lift about the shoulder) — pure
export function crowdMotion(m, a, t, {seed = 7} = {}) { const ph = a.phase, sd = hash(seed + ':' + m.i), T = t + ph * 7;
  const br = Math.sin(2 * Math.PI * (T / (3.3 + ph))), base = {roll: .012 * noise1(sd, T, .5), pitch: .008 * br, dy: .01 * (br * .5 + .5), headYaw: .1 * noise1(sd + 1, T, .45), headPitch: .03 * noise1(sd + 2, T, .35), armR: 0, armL: 0};
  if (a.variant === 'talk' && a.partner >= 0 && a.toPartner != null) { base.headYaw = clamp(a.toPartner, -1.1, 1.1) + .06 * Math.sin(T * 2.2); base.headPitch = .07 * Math.max(0, Math.sin(2 * Math.PI * T / 1.3)); base.armR = -.35 * Math.max(0, Math.sin(2 * Math.PI * T / 2.4)); }
  if (a.variant === 'look' && a.toTarget != null) { base.headYaw = clamp(a.toTarget, -1.2, 1.2) + .05 * noise1(sd, T, .6); base.headPitch = a.pitchTarget ?? 0; }
  if (a.variant === 'shift') { const s = Math.sin(2 * Math.PI * T / 4.2); base.roll = .035 * s; base.dx = .07 * s; }
  if (a.variant === 'fidget') { base.headYaw = .45 * Math.sin(2 * Math.PI * T / 5.5) * smooth(Math.abs(Math.sin(2 * Math.PI * T / 11))); base.armL = -.2 * Math.max(0, Math.sin(2 * Math.PI * T / 3.1)); }
  return base; }
// two motions "in sync" = the same variant with phases closer than .08 (the gate the test runs on neighbours)
export function crowdSyncPairs(members, asg, {near = 4} = {}) { const bad = []; for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) { if (Math.hypot(members[i].x - members[j].x, members[i].z - members[j].z) >= near) continue;
  const d = Math.abs(asg[i].phase - asg[j].phase), dd = Math.min(d, 1 - d); if (asg[i].variant === asg[j].variant && dd < .08 && asg[i].variant !== 'talk') bad.push([i, j]); } return bad; }

// ---- LIGHT ------------------------------------------------------------------------------------------------------------------------------------------------
export const FILL = {sunK: .55, keyK: 1.4, up: 3, side: .35};
export function lightOf(L) { if (L == null) return null; const fill = clamp(+(L.fill ?? 0), 0, 1); if (!(fill > 0)) return null; const key = L.key === 'sun' ? 'sun' : L.key === 'front' ? 'front' : 'front'; return {fill, key}; }

// ---- CAPTIONS (word by word, 1-3 words on screen, CAPS on the board = stressed) -----------------------------------------------------------------------------
export const CAPTION = {band: [.58, .70], y: .64, size: .062, pop: 1.18, maxW: .88, maxWords: 3, maxChars: 16, tail: .35, outline: .14};
// words: [{w (as spoken, maybe CAPS / punctuation), t, end?}] (any clock); → [{words: [{w, t, stress}], t0, t1}]
export function captionChunks(words, {stress = [], maxWords = CAPTION.maxWords, maxChars = CAPTION.maxChars, end = null} = {}) { const S = new Set(stress.map(normW)), out = []; let cur = null;
  words.forEach((w, i) => { const raw = String(w.w).replace(/[*_]/g, ''), disp = raw.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9'!?.,]+$/g, ''), lt = raw.replace(/[^A-Za-z]/g, ''), st = (lt.length >= 2 && lt === lt.toUpperCase()) || S.has(normW(raw));
    const len = cur ? cur.words.map(x => x.w).join(' ').length + 1 + disp.length : disp.length, brk = cur && (cur.words.length >= maxWords || len > maxChars || /[.!?,;:]$/.test(cur.words.at(-1).w));
    if (!cur || brk) { if (cur) out.push(cur); cur = {words: [], t0: w.t}; } cur.words.push({w: disp.toUpperCase(), t: w.t, stress: st, end: w.end ?? null}); });
  if (cur) out.push(cur); out.forEach((c, i) => { const nx = out[i + 1]; c.t1 = nx ? nx.t0 : (end ?? ((c.words.at(-1).end ?? c.words.at(-1).t + .4) + CAPTION.tail)); if (nx && nx.t0 - (c.words.at(-1).end ?? nx.t0) > .6) c.t1 = (c.words.at(-1).end ?? c.t1) + CAPTION.tail; });
  return out; }
// the caption on screen at t: words of the active chunk already spoken; box sizes in frame fractions (est. glyph width .6 em); nudged off face boxes inside the band
export function captionAt(chunks, t) { const c = chunks.find(q => t >= q.t0 && t < q.t1); if (!c) return null; const words = c.words.filter(w => t >= w.t - 1e-6); return words.length ? {chunk: c, words} : null; }
export function captionLayout(cap, faces = [], {aspect = 9 / 16, t = null} = {}) { if (!cap) return null; const em0 = CAPTION.size, chars = cap.chunk.words.map(w => w.w.length + (w.stress ? 1 : 0)).reduce((a, b) => a + b, 0) + cap.chunk.words.length - 1;
  const wEm = chars * .62 / aspect, k = Math.min(1, CAPTION.maxW / (wEm * em0)), em = em0 * k, w = wEm * em, h = em * 1.25, [b0, b1] = CAPTION.band;
  const over = y => faces.reduce((s, f) => { const ix = Math.max(0, Math.min(.5 + w / 2, f[0] + f[2]) - Math.max(.5 - w / 2, f[0])), iy = Math.max(0, Math.min(y + h / 2, f[1] + f[3]) - Math.max(y - h / 2, f[1])); return s + ix * iy; }, 0);
  let best = {y: CAPTION.y, o: over(CAPTION.y)}; if (best.o > 0) for (let y = b0 + h / 2; y <= b1 - h / 2 + 1e-9; y += .005) { const o = over(y); if (o < best.o - 1e-9 || (Math.abs(o - best.o) < 1e-9 && Math.abs(y - CAPTION.y) < Math.abs(best.y - CAPTION.y))) best = {y, o}; }
  const pops = cap.words.map(x => x.stress ? CAPTION.pop * (t == null ? 1 : 1 + .15 * (1 - smooth((t - x.t) / .18))) : 1);
  return {words: cap.words.map((x, i) => ({w: x.w, stress: x.stress, scale: +pops[i].toFixed(3)})), all: cap.chunk.words.map(x => x.w), x: .5, y: +best.y.toFixed(4), em: +em.toFixed(4), w: +w.toFixed(4), h: +h.toFixed(4), faceOverlap: +best.o.toFixed(5)}; }
// a face box (frame fractions [x, y, w, h]) from a projector: project(p) → {x, y, behind}; the head of an actor at pos (board / world, same as the camera)
export function headBox(project, pos, k = 1) { const c = [pos[0], pos[1] + RIG.headC * k, pos[2]], r = .75 * k, P = []; for (const dx of [-r, r]) for (const dy of [-r, r]) for (const dz of [-r, r]) P.push(project([c[0] + dx, c[1] + dy, c[2] + dz]));
  const f = P.filter(q => !q.behind && q.x != null); if (!f.length) return null; const xs = f.map(q => q.x), ys = f.map(q => q.y), x0 = Math.min(...xs), y0 = Math.min(...ys); return [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0]; }

// ---- MATCH GATE v3 ----------------------------------------------------------------------------------------------------------------------------------------
// the marks the gate checks: first frame = the start marks, last frame = the end marks (after all acts); `drift` = the studs the engine actor may sit off the mark
export const GATE3 = {drift: .35, yaw: 12};
export function gateMarks(plans) { const first = {}, last = {}; for (const P of Object.values(plans)) { first[P.who] = {pos: P.start.pos, yaw: P.start.yaw}; last[P.who] = {pos: P.end.pos, yaw: P.end.yaw}; } return {first, last}; }
export function gateCheck(marks, measured, {drift = GATE3.drift, yawTol = GATE3.yaw, frame = 'first'} = {}) { const fails = [];
  for (const [who, m] of Object.entries(marks)) { const q = measured[who]; if (!q) { fails.push(`${frame}: ${who} not measured`); continue; } const d = Math.hypot(q.pos[0] - m.pos[0], q.pos[1] - m.pos[1], q.pos[2] - m.pos[2]), dy = Math.abs(wrap180(q.yaw - m.yaw));
    if (d > drift) fails.push(`${frame}: ${who} ${d.toFixed(2)} studs off its ${frame === 'first' ? 'start' : 'end'} mark`); if (dy > yawTol) fails.push(`${frame}: ${who} faces ${dy.toFixed(0)}° off its ${frame === 'first' ? 'start' : 'end'} mark`); }
  return {pass: !fails.length, fails}; }
// the engine/poses.js clip under a board pose (board vocabulary → a held base; stand = the kit's own stance)
export const BASE_POSE = {stand: null, crouch: 'kneel', cross: 'armsCrossed', wring: 'shiver', lookUp: 'lookUp', hug: 'eggHold'};

// ======================== three helpers (T passed in; browser only) ========================
// CROWDS: animate every member of an instanced crowd group (buildCrowd5 / a dress crowd group with its scarves) about its own feet / neck / shoulders.
// Members are found from the torso instances; every other instance joins the nearest torso. target(): the shot's subject (world) for the lookers.
export function crowdAlive(T, group, {seed = 7, near = 4} = {}) { group.updateMatrixWorld(true); const G = new T.Matrix4().copy(group.matrixWorld).invert(), M = new T.Matrix4(), W = new T.Matrix4(), meshes = [];
  group.traverse(o => { if (o.isInstancedMesh && o.count > 0) meshes.push(o); }); const rel = im => new T.Matrix4().multiplyMatrices(G, im.matrixWorld), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3();
  const torsos = []; for (const im of meshes) { if (!/:torso/.test(im.name)) continue; const R = rel(im); for (let k = 0; k < im.count; k++) { im.getMatrixAt(k, M); W.multiplyMatrices(R, M); W.decompose(P, Q, S); const e = new T.Euler().setFromQuaternion(Q, 'YXZ'); const s = S.y / 2;
      if (s < 1e-4) continue; torsos.push({x: P.x, y: P.y - 3.02 * s / 1.0 + 0, z: P.z, yaw: e.y, s, i: torsos.length}); } }
  const members = torsos.map(t => ({...t, y: t.y})), A = crowdAssign(members, {seed, near, target: true}), parts = [];
  for (const im of meshes) { const R = rel(im), Ri = new T.Matrix4().copy(R).invert(), kind = /:head|:faces|:brows|roblox-hair|:hair/.test(im.name) ? 'head' : /:arms/.test(im.name) ? 'arm' : /:legs/.test(im.name) ? 'leg' : 'body', list = [];
    for (let k = 0; k < im.count; k++) { im.getMatrixAt(k, M); const rest = new T.Matrix4().multiplyMatrices(R, M); rest.decompose(P, Q, S); if (S.x < 1e-6) continue; let bi = -1, bd = 1e9;
      for (const t of members) { const d = Math.hypot(P.x - t.x, P.z - t.z); if (d < bd) { bd = d; bi = t.i; } } if (bi < 0 || bd > 3 * members[bi].s + 1) continue; const mm = members[bi], lx = (P.x - mm.x) * Math.cos(mm.yaw) - (P.z - mm.z) * Math.sin(mm.yaw);
      list.push({k, rest, m: bi, side: lx >= 0 ? 'R' : 'L'}); } parts.push({im, Ri, kind, list}); }
  const tmp = new T.Matrix4(), rot = new T.Matrix4(), tr = new T.Matrix4(), V = new T.Vector3();
  function pivotRot(out, px, py, pz, yaw, ex, ey, ez) { // out = T(p) Ry(yaw) R(ex, ey, ez) Ry(-yaw) T(-p)
    out.makeTranslation(px, py, pz); rot.makeRotationY(yaw); out.multiply(rot); rot.makeRotationFromEuler(new T.Euler(ex, ey, ez, 'YXZ')); out.multiply(rot); rot.makeRotationY(-yaw); out.multiply(rot); tr.makeTranslation(-px, -py, -pz); out.multiply(tr); return out; }
  let tgtLocal = null;
  return {members: members.length, variants: [...new Set(A.map(a => a.variant))], assign: A,
    update(t, targetWorld = null) { if (targetWorld && (!tgtLocal || tgtLocal.distanceTo(V.set(...targetWorld).applyMatrix4(G)) > .01)) { tgtLocal = new T.Vector3(...targetWorld).applyMatrix4(G);
        members.forEach((m, i) => { const a = A[i], dx = tgtLocal.x - m.x, dz = tgtLocal.z - m.z; a.toTarget = wrap180((Math.atan2(dx, dz) - m.yaw) / D) * D; a.pitchTarget = clamp(-Math.atan2(tgtLocal.y - (m.y + 4.6 * m.s), Math.hypot(dx, dz) + .1), -.4, .4) * .7;
          if (a.partner >= 0) { const p = members[a.partner]; a.toPartner = wrap180((Math.atan2(p.x - m.x, p.z - m.z) - m.yaw) / D) * D; } }); }
      if (!tgtLocal) members.forEach((m, i) => { const a = A[i]; if (a.partner >= 0 && a.toPartner == null) { const p = members[a.partner]; a.toPartner = wrap180((Math.atan2(p.x - m.x, p.z - m.z) - m.yaw) / D) * D; } });
      const mot = members.map((m, i) => crowdMotion(m, A[i], t, {seed})), body = members.map((m, i) => { const q = mot[i], b = new T.Matrix4(); pivotRot(b, m.x, m.y, m.z, m.yaw, q.pitch, 0, q.roll); if (q.dx) b.premultiply(tr.makeTranslation(Math.cos(m.yaw) * q.dx * m.s, 0, -Math.sin(m.yaw) * q.dx * m.s)); if (q.dy) b.premultiply(tr.makeTranslation(0, q.dy * m.s, 0)); return b; });
      for (const p of parts) { for (const it of p.list) { const m = members[it.m], q = mot[it.m]; tmp.copy(body[it.m]);
          if (p.kind === 'head' && (q.headYaw || q.headPitch)) { const h = new T.Matrix4(); pivotRot(h, m.x, m.y + 4.02 * m.s, m.z, m.yaw, q.headPitch, q.headYaw, 0); tmp.multiply(h); }
          if (p.kind === 'arm' && (it.side === 'R' ? q.armR : q.armL)) { const sx = (it.side === 'R' ? 1.51 : -1.51) * m.s, h = new T.Matrix4(); pivotRot(h, m.x + Math.cos(m.yaw) * sx, m.y + 4.02 * m.s, m.z - Math.sin(m.yaw) * sx, m.yaw, it.side === 'R' ? q.armR : q.armL, 0, 0); tmp.multiply(h); }
          p.im.getMatrixAt(it.k, M); if (M.elements[0] === 0 && M.elements[5] === 0 && M.elements[10] === 0) continue;   // hidden for the cut (hide-near zero scale): stays hidden
          tmp.multiply(it.rest); M.multiplyMatrices(p.Ri, tmp); p.im.setMatrixAt(it.k, M); } p.im.instanceMatrix.needsUpdate = true; } },
    reset() { for (const p of parts) { for (const it of p.list) { M.multiplyMatrices(p.Ri, it.rest); p.im.setMatrixAt(it.k, M); } p.im.instanceMatrix.needsUpdate = true; } } }; }
// LIGHT: one camera-side directional fill (no shadows) toward the subject's head; key 'front' adds it slightly off-axis and stronger; 'sun' = fill only
export function fillRig(T, scene, {sunI = 3.2, color = '#fff6ea'} = {}) { const L = new T.DirectionalLight(color, 0); L.name = 'acts-fill'; L.castShadow = false; scene.add(L, L.target);
  return {light: L, set(camPos, subject, spec) { const S = lightOf(spec); if (!S) { L.intensity = 0; return 0; } const d = [camPos[0] - subject[0], 0, camPos[2] - subject[2]], l = Math.hypot(d[0], d[2]) || 1, side = S.key === 'front' ? FILL.side : 0;
      const r = [d[2] / l, 0, -d[0] / l]; L.position.set(subject[0] + (d[0] / l) * 20 + r[0] * 20 * side, subject[1] + FILL.up + 6, subject[2] + (d[2] / l) * 20 + r[2] * 20 * side); L.target.position.set(...subject); L.target.updateMatrixWorld(true);
      L.intensity = sunI * FILL.sunK * S.fill * (S.key === 'front' ? FILL.keyK / 1.4 : .8); return L.intensity; }, off() { L.intensity = 0; }}; }
