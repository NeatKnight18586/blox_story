// engine/acts.js — the board-schema → CLIP-TRACK COMPILER (docs/MOTION.md; LESSONS 24). Episode-agnostic, opt-in (`acts: true` on a spec / layout `v3: true`).
// It owns NO motion maths: every frame of movement is the style-locked R2c stack (docs/STYLE_LOCK.md "Movement", proven in engine/fixtures/move):
//   walk / run  → engine/rbxclips.js gait(reg, 'rbx_walk' | 'rbx_run') (constant Humanoid travel, cycle rate ∝ speed, stop on a foot plant); the speed is
//                 solved so the gait's own travel lands ON the end mark
//   climb       → rbx_climb, the clip phase = the climbed distance / CLIMB.ref (Roblox Animate: climb rate = speed / 5); the root travels up, the page keeps it on the bark
//   wave / point / cheer / sit / jump / dance / laugh → the rbx clips · shrug / hug / look-up / look-down / nod / shake / reach → engine/spring6.js story poses
//   handshake   → engine/r6.js aimArm (the stored-contact solver) aims each right arm at the clasp point; a spring6 pose plays it (pump = two spring keys)
//   idle        → rbx_idle + this actor's seeded r6clips IDLE_VARIANT (a spring6 base pose, breathing while held)
//   extras      → spring6 crowdTracks (≤ 10 % moving) sampled with engine/r6clips.js sampleClips, driven onto the instanced crowd (crowdLife)
//   faces       → the board face + `face` steps + seeded blinks / eye darts (Face Pack `@blink` / `@dart` modifiers)
// Compiler (pure): planCast(cast, {words, dur, seed, reg, builds}) → {plans, errors, soft}; sampleCast(plan, t, {reg}) → {pos, yaw, sample, face, blink, dart, moving};
// posAt / yawAt (board marks + times), gateMarks / gateCheck (MATCH GATE v3: first frame = start marks, last frame = end marks). Without the Roblox clip cache
// (node tests, a local page) the r6clips stand-ins play (STAND_IN) and walks travel at WALK_FALLBACK (plan.standIn says so).
// Also here (not motion): eyeline helpers, handshake marks, captions, the light fill, face boxes.
import {gait} from './rbxclips.js';
import {CLIPS, sampleClips, IDLE_VARIANTS} from './r6clips.js';
import {samplePerformance, POSES6, crowdTracks, movingAt} from './spring6.js';
import {r6FromChannelsJ, r6Fk, aimArm} from './r6.js';
import {R6KEYS} from './r6keys.js';

export const D = Math.PI / 180;
// classic R6 numbers (avatar-style/body.js PARTS) for planning geometry only (marks, clasp points, face boxes)
export const RIG = {shX: 1.51, shY: 4.02, armL: 2, palm: 2, headC: 4.6};   // palm = the rigid R6 hand tip, 2 studs from the shoulder pivot (engine/r6.js r6Fk)
export const TURN = {body: .5, lag: .08, pre: .3};
export const CLIMB = {speed: 3, ref: 5, up: .2, down: .25, blend: .2, lean: -18};   // studs / s up the bark; Roblox Animate plays climb at speed / 5; lean = the climber's stance
// (degrees, < 0 = the top leans OUT from the bark: the rigid R6 climb clip reaches 1.2-1.5 studs forward with the hands and 0.1-0.5 with the feet; leaning out 18°
// brings the nearest hand AND the nearest foot within ~0.25 stud of one vertical surface, climbStance)
export const WALK_FALLBACK = 6;                                          // studs / s, stand-in only (no clip cache)
export const WALK_SPEED = [.6, 1.1];                                    // the solved walk speed range (× the clip's no-slide stride speed)
export const HANDSHAKE = {dur: 1.7, pump: .18, hand: [-1.2, 2.95, 1.42], tol: .45};   // hand: the clasp in each actor's frame (local x, up, forward) for the ANATOMICAL
// right hand = the rig's leftShoulder (−x: the actor faces +z; rbxclips maps Roblox 'Right Arm' → lS): the tip of that arm at shoulder x −65°, z 12° (forward-down, a little in: reachable without cutting the torso)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), clamp01 = x => clamp(x, 0, 1), smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const wrap180 = a => ((a % 360) + 540) % 360 - 180, S1 = x => x * x * x - x * x * x * x / 2;   // S1 = ∫ smoothstep
export const normW = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, '').replace(/'/g, '');
export const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
export const rnd = (seed, k) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---- the clip vocabulary (board word → the locked stack) --------------------------------------------------------------------------------------------------
export const STAND_IN = {rbx_idle: 'idle', rbx_walk: 'walk', rbx_run: 'run', rbx_jump: 'jump', rbx_sit: 'sit', rbx_climb: 'climb', rbx_wave: 'wave', rbx_point: 'point', rbx_cheer: 'cheer', rbx_dance: 'cheer', rbx_laugh: 'shrug'};
export const clipIn = (reg, n) => (reg?.[n] ? n : STAND_IN[n] ?? n);
// gesture → [rbx clip, default seconds (null = the clip's own length, Infinity = held until stand-up)]
export const GESTURE_CLIP = {wave: ['rbx_wave', 1.6], point: ['rbx_point', 1.4], cheer: ['rbx_cheer', 1.6], jump: ['rbx_jump', null], sit: ['rbx_sit', Infinity],
  dance: ['rbx_dance', 2.4], laugh: ['rbx_laugh', 1.4], fall: ['fall', Infinity], 'fall-in-hay': ['fall', Infinity]};
// spring6 story poses the boards use beyond POSES6 (offsets in r6clips degrees; hug = the r6clips hug; reach = the anatomical right arm, rig lS)
export const ACT_POSES = {...POSES6, hug: {lS: [-88, 0, 24], rS: [-88, 0, -24], lean: 6, head: [6, 0, 0]}, lookUp: {head: [-30, 0, 0], lean: -3}, lookDown: {head: [26, 0, 0], lean: 3},
  reach: {lS: [-80, 0, -6], head: [-4, 0, 0], lean: 4}, nod: {head: [14, 0, 0]}, shakeL: {head: [0, -18, 0]}, shakeR: {head: [0, 18, 0]}};
// gesture → [default seconds, [[pose | null, dt], ...]]
export const GESTURE_POSE = {shrug: [1.1, [['shrug', 0]]], hug: [1.8, [['hug', 0]]], 'hug-stalk': [1.8, [['hug', 0]]], 'look-up': [1.3, [['lookUp', 0]]], lookUp: [1.3, [['lookUp', 0]]],
  'look-down': [1.3, [['lookDown', 0]]], lookDown: [1.3, [['lookDown', 0]]], reach: [1.5, [['reach', 0]]], nod: [.9, [['nod', 0], [null, .22], ['nod', .44], [null, .66]]],
  shake: [.9, [['shakeL', 0], ['shakeR', .2], ['shakeL', .4], [null, .6]]]};
export const CLIP_NAMES = [...Object.keys(GESTURE_CLIP), ...Object.keys(GESTURE_POSE), 'handshake', 'stand-up', 'standUp'];
const addPose = (a, b) => { const o = {}; for (const k of ['lS', 'rS', 'lH', 'rH', 'head']) if (a?.[k] || b?.[k]) o[k] = [0, 1, 2].map(i => (a?.[k]?.[i] ?? 0) + (b?.[k]?.[i] ?? 0));
  for (const k of ['lean', 'roll', 'yaw', 'dy']) if (a?.[k] || b?.[k]) o[k] = (a?.[k] ?? 0) + (b?.[k] ?? 0); return o; };

// ---- eyelines / geometry ------------------------------------------------------------------------------------------------------------------------------------
export const yawTo = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]) / D;                 // degrees, facing (sin, cos)
export const fwdOf = yaw => [Math.sin(yaw * D), 0, Math.cos(yaw * D)];
export const rightOf = yaw => [Math.cos(yaw * D), 0, -Math.sin(yaw * D)];                             // local +x (the R6 right arm's side)
export const toWorld = (pos, yaw, k, l) => { const r = rightOf(yaw), f = fwdOf(yaw); return [pos[0] + (r[0] * l[0] + f[0] * l[2]) * k, pos[1] + l[1] * k, pos[2] + (r[2] * l[0] + f[2] * l[2]) * k]; };
export const toLocal = (pos, yaw, k, w) => { const r = rightOf(yaw), f = fwdOf(yaw), d = [w[0] - pos[0], w[1] - pos[1], w[2] - pos[2]]; return [(d[0] * r[0] + d[2] * r[2]) / k, d[1] / k, (d[0] * f[0] + d[2] * f[2]) / k]; };

// ---- act timing -----------------------------------------------------------------------------------------------------------------------------------------
// words: [{n|w, t}] shot-relative; a step keyed by `word` lands on that word's first occurrence; the k-th step of one kind on the same word = its k-th occurrence
export function stepTimes(steps, words, errors = [], who = '?') { const W = words.map(w => ({n: w.n ?? normW(w.w), t: w.t})), used = {};
  return steps.map((s, i) => { if (typeof s.at === 'number') return s.at; if (s.word == null) { errors.push(`${who}: act ${i + 1} (${s.t}) has no word / at`); return null; }
    const n = normW(s.word), occ = W.filter(w => w.n === n), k = s.nth ? s.nth - 1 : (used[n + ':' + s.t] = (used[n + ':' + s.t] ?? -1) + 1);
    if (!occ[k]) { errors.push(`${who}: act ${i + 1} (${s.t}) word "${s.word}" not spoken in the shot${occ.length ? ` (only ${occ.length}×)` : ''}`); return null; } return occ[k].t; }); }

// ---- walk: the rbxclips gait, its speed solved so its own travel D lands on the mark ---------------------------------------------------------------------
export function walkMove(reg, {who, from, to, tb, gaitName = 'rbx_walk', build = 'adult_m', k = 1}) {
  const dist = Math.hypot(to[0] - from[0], to[2] - from[2]), dir = dist > 1e-6 ? [(to[0] - from[0]) / dist, 0, (to[2] - from[2]) / dist] : [0, 0, 1], c = reg?.[gaitName];
  if (!c?.gPhase) {   // stand-in (no clip cache): the r6clips walk / run, linear travel
    const T1 = dist / (WALK_FALLBACK * k), cn = STAND_IN[gaitName] ?? 'walk';
    return {kind: 'walk', standIn: true, tb, tStop: tb + T1, dist, D: dist, dir, from, to, pos0: from.slice(), speed: WALK_FALLBACK * k, travel: t => clamp((t - tb) / (T1 || 1), 0, 1) * dist,
      items: [[tb, cn, {blend: .15}], [tb + T1, clipIn(reg, 'rbx_idle'), {blend: .2}]]}; }
  const g = (t1, speed = null) => { const G = gait(reg, gaitName, {t0: tb, t1, speed, build}); G.clip = reg[G.name]; delete reg[G.name]; return G; }, d = dist / k;   // the clip travel is unscaled studs; scratch gaits never stay in the registry
  // the gait stops on a foot plant, so its D comes in intervals: the EARLIEST stop t1 whose speed (WALK_SPEED × the clip's no-slide speed; the cycle rate follows the
  // speed, so the slide per frame scales with it: 1.1 × the walk's 2.55 cm stays ≤ 3 cm) lands within 3 cm (else the best trade of distance error vs speed; the END stays exact, the start moves)
  let best = null; const t1max = tb + d / (WALK_SPEED[0] * c.speed) + 1.2, score = (e, sp) => 4 * Math.max(0, e - .03) + Math.abs(sp / c.speed - 1);   // inside 3 cm: the speed nearest the clip's own; past it, 1 cm of error = 4 % of speed
  for (let t1 = tb + .35; t1 <= t1max; t1 += 1 / 30) { if (g(t1, WALK_SPEED[1] * c.speed).D < d - .03) continue;
    for (let k = WALK_SPEED[0]; k <= WALK_SPEED[1] + 1e-9; k += .02) { const Gs = g(t1, k * c.speed), e = Math.abs(Gs.D - d), sc = score(e, Gs.speed); if (!best || sc < best.sc - 1e-9) best = {sc, e, G: Gs}; } }
  const G = best?.G ?? g(tb + 1, c.speed);
  const name = `${gaitName}@${who}@${tb.toFixed(3)}`; reg[name] = G.clip; const items = G.items.map(x => x[1] === G.name ? [x[0], name, x[2]] : x);
  const Dk = G.D * k, pos0 = [to[0] - dir[0] * Dk, from[1], to[2] - dir[2] * Dk];   // the end lands EXACTLY on the mark; the start sits |D − dist| off it (logged)
  return {kind: 'walk', standIn: false, tb, tStop: G.tStop, dist, D: Dk, dir, from, to, pos0, speed: G.speed, rate: G.rate, travel: t => G.travel(t) * k, items, startErr: Math.abs(Dk - dist)}; }

// ---- climb: rbx_climb, phase = climbed distance / CLIMB.ref; the root travels a smooth trapezoid (ramp up, cruise, ramp down) -----------------------------
export function climbMove(reg, {who, from, dy, tb, k = 1, onBark = true}) {
  const A = Math.abs(dy), up = CLIMB.up, dn = CLIMB.down; let v = CLIMB.speed * k, Tc = A / v - (up + dn) / 2; if (Tc < 0) { v = A / ((up + dn) / 2); Tc = 0; }
  const T = up + Tc + dn, sg = Math.sign(dy) || 1, travel = t => { const lt = t - tb; if (lt <= 0) return 0; if (lt < up) return sg * v * up * S1(lt / up); if (lt < up + Tc) return sg * (v * up / 2 + v * (lt - up));
    if (lt < T) { const x = (lt - up - Tc) / dn; return sg * (v * up / 2 + v * Tc + v * dn * (x - S1(x))); } return dy; };
  const base = clipIn(reg, 'rbx_climb'), c = reg[base] ?? CLIPS.climb, name = `${base}@${who}@${tb.toFixed(3)}`, L = c.T ?? 1;
  const it0 = onBark ? -10 : tb - CLIMB.blend;   // the track item's start (the clip's local time counts from it)
  reg[name] = {dur: 1e4, rbx: c.rbx, climb: true, fn: (lt, vv) => { const u = travel(it0 + lt) / k / CLIMB.ref / L; return c.fn(u - Math.floor(u), vv); }};   // the clip is paused when the climber stops (Roblox)
  return {kind: 'climb', standIn: !reg.rbx_climb, tb, tStop: tb + T, dy, v, rate: v / k / CLIMB.ref, from, to: [from[0], from[1] + dy, from[2]], travel, name, onBark,
    items: onBark ? [[it0, name]] : [[it0, name, {blend: CLIMB.blend}]]}; }

// ---- the plans --------------------------------------------------------------------------------------------------------------------------------------------
// cast: [{who, pos, yaw, scale?, face?, pose?, build?, act?}]; ctx: {words (shot-relative [{n|w, t}]), dur, seed, reg (rbxRegistry r2c; null = r6clips stand-ins)}
export function planCast(cast, {words = [], dur = Infinity, seed = 1, reg = null, builds = {}} = {}) { const errors = [], soft = [], plans = {}, R = reg ?? {...CLIPS};
  for (const c of cast) { if (!c?.who || plans[c.who]) continue; const k = c.scale ?? 1, sd = hash(c.who + ':' + seed), build = c.build ?? builds[c.who] ?? 'adult_m', variant = sd % IDLE_VARIANTS.length;
    const VAR = IDLE_VARIANTS[variant], IDLE = clipIn(R, 'rbx_idle'), P = {who: c.who, k, build, seed: sd % 100000, variant, reg: R, start: {pos: c.pos.slice(), yaw: c.yaw ?? 0}, face0: c.face ?? null,
      moves: [], turns: [], gestures: [], faces: [], clips: [[-10, IDLE]], poses: [[-10, VAR]], VAR, climber: false, standIn: [], base: c.pose ?? 'stand'}; plans[c.who] = P;
    const steps = c.act ?? [], ts = stepTimes(steps, words, errors, c.who), order = steps.map((s, i) => i).filter(i => ts[i] != null).sort((a, b) => ts[a] - ts[b] || a - b);
    let pos = c.pos.slice(), yaw = c.yaw ?? 0, busy = -Infinity;
    if (c.pose === 'climb') { P.climber = true; P.poses = []; }
    if (c.pose === 'sit') { P.clips.push([-10, clipIn(R, 'rbx_sit')]); busy = Infinity; }
    for (const i of order) { const s = steps[i], t = ts[i];
      if (s.t === 'walk') { if (!Array.isArray(s.to) || s.to.length !== 3) { errors.push(`${c.who}: walk ${i + 1} has no to:[x,y,z]`); continue; }
        if (P.climber) { errors.push(`${c.who}: walk ${i + 1} while on the bark (climb first)`); continue; }
        const t0 = Math.max(t, busy === -Infinity ? t : busy); if (t0 > t + 1e-6) soft.push(`${c.who}: walk on "${s.word ?? s.at}" waits ${(t0 - t).toFixed(2)} s for the previous move`);
        const py = Math.hypot(s.to[0] - pos[0], s.to[2] - pos[2]) > .02 ? yawTo(pos, s.to) : yaw, pre = Math.abs(wrap180(py - yaw)) > 5 ? TURN.pre : 0;
        const m = walkMove(R, {who: c.who, from: pos, to: s.to, tb: t0 + pre, gaitName: s.gait === 'run' ? 'rbx_run' : 'rbx_walk', build, k}); Object.assign(m, {t0, yaw0: yaw, yaw1: py, pre});
        P.moves.push(m); P.clips.push(...m.items); P.poses.push([m.tb, null], [m.tStop + .2, VAR]); if (m.standIn) P.standIn.push('walk'); if (m.startErr > .02) soft.push(`${c.who}: the gait lands on the mark; its start sits ${m.startErr.toFixed(3)} studs off the board's`);
        busy = m.tStop; pos = s.to.slice(); yaw = py; }
      else if (s.t === 'climb') { if (typeof s.dy !== 'number' || !s.dy) { errors.push(`${c.who}: climb ${i + 1} has no dy`); continue; }
        const t0 = Math.max(t, busy === -Infinity ? t : busy), onBark = P.climber || pos[1] > .5, m = climbMove(R, {who: c.who, from: pos, dy: s.dy, tb: t0, k, onBark}); Object.assign(m, {t0, yaw0: yaw, yaw1: yaw, pre: 0});
        if (!P.climber) { P.poses.push([t0 - CLIMB.blend, null]); } P.climber = true; P.moves.push(m);
        P.clips = onBark ? [...P.clips.filter(x => x[0] > -10 || x[1] !== IDLE), ...m.items] : [...P.clips, ...m.items]; if (m.standIn) P.standIn.push('climb'); busy = m.tStop; pos = m.to.slice(); }
      else if (s.t === 'turn') P.turns.push({t0: t, yaw: s.yaw, lookAt: s.lookAt, i});
      else if (s.t === 'gesture') { const g = s.clip;
        if (g === 'handshake') { if (!s.with) { errors.push(`${c.who}: handshake needs with:'<who>'`); continue; } P.gestures.push({t0: t, clip: g, dur: s.dur ?? HANDSHAKE.dur, with: s.with}); continue; }
        if (g === 'stand-up' || g === 'standUp') { P.clips.push([t, IDLE, {blend: .25}]); P.poses.push([t + .3, VAR]); busy = t + .4; P.gestures.push({t0: t, clip: g, dur: .4}); continue; }
        if (GESTURE_CLIP[g]) { const [n0, d0] = GESTURE_CLIP[g], name = clipIn(R, n0), t0 = Math.max(t, busy === -Infinity ? t : busy); if (t0 > t + 1e-6) soft.push(`${c.who}: ${g} on "${s.word ?? s.at}" waits ${(t0 - t).toFixed(2)} s for the previous move`);
          if (P.climber) { errors.push(`${c.who}: ${g} while on the bark`); continue; }
          const d = s.dur ?? (d0 ?? R[name]?.dur ?? 1.2); P.clips.push([t0, name, {blend: .2}]); P.poses.push([t0, null]); if (!R[n0]) P.standIn.push(n0);
          if (Number.isFinite(d)) { P.clips.push([t0 + d, IDLE, {blend: .25}]); P.poses.push([t0 + d + .2, VAR]); busy = t0 + d; } else busy = Infinity;
          P.gestures.push({t0, clip: g, dur: d, rbx: name}); continue; }
        if (GESTURE_POSE[g]) { const [d0, seq] = GESTURE_POSE[g], d = s.dur ?? d0; if (P.climber) { errors.push(`${c.who}: ${g} while on the bark`); continue; }
          for (const [pn, dt] of seq) P.poses.push([t + dt, pn ? addPose(VAR, ACT_POSES[pn]) : VAR]); if (Number.isFinite(d)) P.poses.push([t + d, VAR]); P.gestures.push({t0: t, clip: g, dur: d, pose: seq.map(x => x[0]).filter(Boolean)}); continue; }
        errors.push(`${c.who}: gesture "${g}" is not a clip (${CLIP_NAMES.join(', ')})`); }
      else if (s.t === 'face') { if (!s.face) { errors.push(`${c.who}: face ${i + 1} has no face`); continue; } P.faces.push({t0: t, face: s.face}); }
      else errors.push(`${c.who}: act ${i + 1} kind "${s.t}" unknown (walk | climb | turn | gesture | face)`); }
    P.end = {pos, yaw}; P.busy = busy; P.faces.sort((a, b) => a.t0 - b.t0);
    const last = P.moves.at(-1); if (last && last.tStop > dur + 1e-6) errors.push(`${c.who}: ${last.kind} cannot reach its end mark ${last.to.map(v => +v.toFixed(2))} inside the cut (needs until ${last.tStop.toFixed(2)} s, the shot ends at ${dur.toFixed(2)} s)`); }
  // turns (second pass: a lookAt '<who>' aims at that actor's position at the turn's time)
  for (const P of Object.values(plans)) { for (const tn of P.turns) { const me = posAt(P, tn.t0), tgt = typeof tn.lookAt === 'string' ? plans[tn.lookAt] : null;
      if (typeof tn.lookAt === 'string' && !tgt) { errors.push(`${P.who}: turn lookAt "${tn.lookAt}" is not in the shot's cast`); continue; }
      tn.target = tgt ? (q => [q[0], q[1] + RIG.headC * tgt.k, q[2]])(posAt(tgt, tn.t0)) : Array.isArray(tn.lookAt) ? tn.lookAt.slice() : null; tn.who = tgt ? tgt.who : null;
      tn.yaw1 = tn.yaw != null ? tn.yaw : tn.target ? yawTo(me, tn.target) : null; if (tn.yaw1 == null) errors.push(`${P.who}: turn needs yaw or lookAt`); }
    P.turns = P.turns.filter(t => t.yaw1 != null).sort((a, b) => a.t0 - b.t0); P.end.yaw = yawAt(P, Infinity); }
  // handshakes: the clasp point from both right shoulders (handshakeAt); each right arm aimed there by engine/r6.js aimArm, played as spring6 poses (+ a pump)
  for (const P of Object.values(plans)) for (const g of P.gestures.filter(g => g.clip === 'handshake' && !g.partner)) { const Q = plans[g.with];
    if (!Q) { errors.push(`${P.who}: handshake with "${g.with}" who is not in the shot's cast`); continue; }
    const H = handshakeAt(P, Q, g.t0 + .25); g.clasp = H; if (!H.ok) { errors.push(`${P.who}: handshake with ${Q.who}: the hands cannot meet (${H.why})`); continue; }
    const qg = Q.gestures.find(q => q.clip === 'handshake' && Math.abs(q.t0 - g.t0) < .05) ?? (Q.gestures.push({t0: g.t0, clip: 'handshake', dur: g.dur, with: P.who, partner: true}), Q.gestures.at(-1)); qg.clasp = H;
    for (const [A, gg] of [[P, g], [Q, qg]]) { const tA = g.t0 + .25, hs = aimHand(A, tA, H.M), up = aimHand(A, tA, [H.M[0], H.M[1] + HANDSHAKE.pump * A.k, H.M[2]]), t0 = g.t0, d = g.dur;
      gg.aim = {hand: hs.err, up: up.err}; A.poses = A.poses.filter(x => !(x[0] >= t0 && x[0] < t0 + d)); A.poses.push([t0, hs.pose], [t0 + .55, up.pose], [t0 + .75, hs.pose], [t0 + .95, up.pose], [t0 + 1.15, hs.pose], [t0 + d, A.VAR]); } }
  return {plans, errors, soft}; }
// the anatomical right arm (rig leftShoulder) aimed at a world (board) point at t: aimArm on the clip's channels (a scratch R6KEYS entry), refined once in joint mode; → spring6 offset pose
export function aimHand(P, t, Mw) { const base = sampleClips(P.clips, t, {seed: P.seed, build: P.build, clips: P.reg}).ch, loc = toLocal(posAt(P, t), yawAt(P, t), P.k, Mw), key = '__acts_aim', X = 'leftShoulder.x', Z = 'leftShoulder.z';
  const solve = target => { R6KEYS[key] = {key: {...base}, settle: {...base}}; try { aimArm(key, 'left', () => target, P.build); return [R6KEYS[key].key[X], R6KEYS[key].key[Z]]; } finally { delete R6KEYS[key]; } };
  const handJ = ([x, z]) => r6Fk(r6FromChannelsJ({...base, [X]: x, [Z]: z}, P.build), P.build).leftHand.p;
  let a = solve(loc), h = handJ(a); const fix = loc.map((v, i) => v + (v - h[i])); a = solve(fix); h = handJ(a);
  return {pose: {lS: [a[0] - base[X], 0, a[1] - base[Z]]}, err: +Math.hypot(...loc.map((v, i) => v - h[i])).toFixed(3)}; }
// position (board) of a plan at t: walks along the gait's own travel, climbs along the climb travel
export function posAt(P, t) { let pos = P.start.pos;
  for (const m of P.moves) { if (m.kind === 'walk') { if (t < m.tb) return m === P.moves[0] ? m.pos0 : pos; if (t >= m.tStop) { pos = m.to; continue; } const s = m.travel(t) - m.D; return [m.to[0] + m.dir[0] * s, m.from[1], m.to[2] + m.dir[2] * s]; }
    if (m.kind === 'climb') { if (t < m.tb) return pos; if (t >= m.tStop) { pos = m.to; continue; } return [m.from[0], m.from[1] + m.travel(t), m.from[2]]; } }
  return pos; }
// body yaw (board deg) at t: start → each walk's pre-turn into its path → turns (smoothstep over TURN.body, Humanoid-style turn in place)
export function yawAt(P, t) { let yaw = P.start.yaw; const ev = [...P.moves.filter(m => m.kind === 'walk').map(m => ({t0: m.t0, dur: m.pre || .15, y1: m.yaw1})), ...P.turns.map(tn => ({t0: tn.t0 + TURN.lag, dur: TURN.body, y1: tn.yaw1}))].sort((a, b) => a.t0 - b.t0);
  for (const e of ev) { if (t <= e.t0) break; yaw = yaw + wrap180(e.y1 - yaw) * smooth((t - e.t0) / e.dur); } return wrap180(yaw); }
// the clasp at t: the midpoint of both actors' natural hand points (HANDSHAKE.hand in each frame); ok when it is within reach of both (anatomical) right shoulders
export function handshakeAt(P, Q, t) { const pp = posAt(P, t), yp = yawAt(P, t), pq = posAt(Q, t), yq = yawAt(Q, t), hp = toWorld(pp, yp, P.k, HANDSHAKE.hand), hq = toWorld(pq, yq, Q.k, HANDSHAKE.hand);
  const M = hp.map((v, i) => (v + hq[i]) / 2), sp = toWorld(pp, yp, P.k, [-RIG.shX, RIG.shY, 0]), sq = toWorld(pq, yq, Q.k, [-RIG.shX, RIG.shY, 0]), d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const gap = d3(hp, hq), dP = d3(M, sp) / P.k, dQ = d3(M, sq) / Q.k, ok = gap <= 2 * HANDSHAKE.tol * Math.min(P.k, Q.k) && dP <= RIG.palm * 1.12 && dQ <= RIG.palm * 1.12;
  return {ok, M, gap: +gap.toFixed(3), reach: [+dP.toFixed(3), +dQ.toFixed(3)], why: ok ? '' : `the two right hands' natural points are ${gap.toFixed(2)} studs apart, the clasp ${dP.toFixed(2)} / ${dQ.toFixed(2)} studs from the shoulders (use handshakeMarks)`}; }
// two marks that let a handshake land: A faces `yaw` (board deg), B faces back; both placed so their natural hand points (HANDSHAKE.hand) meet on ONE clasp
// point above `centre`. `cheat` (deg) turns both toward the same side by that much (a V open to the camera, MOTION.md rule 3: ≤ 30°)
export function handshakeMarks(centre, yaw, {k = 1, cheat = 0} = {}) { const ya = wrap180(yaw + cheat), yb = wrap180(yaw + 180 - cheat), M = [centre[0], centre[1] + HANDSHAKE.hand[1] * k, centre[2]];
  const back = yy => { const w = toWorld([0, 0, 0], yy, k, HANDSHAKE.hand); return [M[0] - w[0], centre[1], M[2] - w[2]]; };
  return {A: {pos: back(ya), yaw: ya}, B: {pos: back(yb), yaw: yb}, clasp: M}; }

// ---- sampling one actor: the locked stack only ------------------------------------------------------------------------------------------------------------
export function sampleCast(P, t, {reg = null} = {}) { const R = reg ?? P.reg; let r;
  if (P.climber) { const s = sampleClips(P.clips, t, {seed: P.seed, build: P.build, clips: R, variant: 0, phase: 0, solve: climbSolve(P.build)}); r = {sample: s.sample, clip: s.clip}; }
  else r = samplePerformance({clips: P.clips, poses: P.poses}, t, {seed: P.seed, build: P.build, clips: R, poseTable: ACT_POSES});
  const m = P.moves.find(q => t >= q.tb && t < q.tStop), g = P.gestures.find(q => t >= q.t0 && t < q.t0 + (Number.isFinite(q.dur) ? q.dur : 1e9)), L = faceLife(P.seed, t);
  let face = P.face0; for (const f of P.faces) if (t >= f.t0) face = f.face;
  return {pos: posAt(P, t), yaw: yawAt(P, t), sample: r.sample, clip: r.clip, face, blink: L.blink, dart: L.dart, moving: !!m || !!g, climbing: P.climber}; }
// the climber's body: the clip's joints + the stance lean, not planted (the root rides the climb travel)
export const climbSolve = build => ch => r6FromChannelsJ({...ch, 'root.lean': (ch['root.lean'] ?? 0) + CLIMB.lean}, build, {plant: false});
// the stance on a vertical surface: the root's distance from the bark (studs, unscaled) that keeps the nearest hand and the nearest foot closest to it over one cycle
export function climbStance(reg, build = 'adult_m') { const R = reg ?? {...CLIPS}, n = clipIn(R, 'rbx_climb'), c = R[n], H = [], F = [];
  for (let i = 0; i < 60; i++) { const s = sampleClips([[0, n]], i / 60 * (c.T ?? 1), {seed: 1, build, clips: R, variant: 0, phase: 0, solve: climbSolve(build)}).sample, f = r6Fk(s, build);
    H.push(Math.max(f.rightHand.p[2], f.leftHand.p[2])); F.push(Math.max(f.rightFoot.p[2], f.leftFoot.p[2])); }
  let best = null; for (let d = 0; d < 2.5; d += .01) { const w = Math.max(...H.map(h => Math.abs(d - h)), ...F.map(f => Math.abs(d - f))); if (!best || w < best.worst) best = {standoff: +d.toFixed(2), worst: +w.toFixed(3)}; }
  return {...best, hand: [Math.min(...H), Math.max(...H)].map(v => +v.toFixed(2)), foot: [Math.min(...F), Math.max(...F)].map(v => +v.toFixed(2))}; }
// the right / left hands and feet of a sample in world (board / engine) units (the handshake + climb logs)
export function contactsOf(sample, build, pos, yaw, k = 1) { const f = r6Fk(sample, build), w = p => toWorld(pos, yaw, k, p);
  return {rightHand: w(f.rightHand.p), leftHand: w(f.leftHand.p), rightFoot: w(f.rightFoot.p), leftFoot: w(f.leftFoot.p)}; }

// ---- faces: blinks every 2-5 s + eye darts (seeded: never two actors in sync) -----------------------------------------------------------------------------
export const ALIVE = {blink: [2, 5], blinkDur: .1, dart: [1.4, 3.2], dartDur: .45};
const eventsIn = (seed, t, gap, salt) => { let s = gap[0] * rnd(seed, salt), k = 0; const out = []; while (s <= t + 1e-9 && k < 400) { out.push({t: s, k}); s += gap[0] + (gap[1] - gap[0]) * rnd(seed, salt + 7 + k++); } return out; };
export function blinkTimes(seed, t0, t1) { return eventsIn(seed, t1, ALIVE.blink, 40).map(e => e.t).filter(x => x >= t0); }
export function faceLife(seed, t) { const bl = eventsIn(seed, t, ALIVE.blink, 40).at(-1), da = eventsIn(seed, t, ALIVE.dart, 60).at(-1);
  return {blink: !!bl && t - bl.t < ALIVE.blinkDur, dart: da && t - da.t < ALIVE.dartDur ? (rnd(seed, 61 + da.k) < .5 ? -1 : 1) : 0}; }
// face names (Face Pack composition modifiers: engine/facepack.js `expr|vis|@blink` / `@dart:±1`)
export function faceVariant(name, {blink = false, dart = 0} = {}) { if (!name || (!blink && !dart)) return name; const [e, v = ''] = String(name).split('|'); return `${e}|${v}|${blink ? '@blink' : '@dart:' + (dart > 0 ? 1 : -1)}`; }

// ---- CROWDS: spring6 crowdTracks (≤ 10 % moving, idle variants + phases per member) → per-member r6clips samples ------------------------------------------
export function crowdPlan(n, {reg = null, seed = 7, dur = 120} = {}) { const R = reg ?? {...CLIPS};
  return crowdTracks(n, dur, {seed, idle: 'idle'}).map(tr => tr.map(([t, c]) => [t, c === 'idle' ? 'idle' : clipIn(R, c)])); }
export const crowdMoving = (tracks, t) => movingAt(tracks, t);

// ---- LIGHT ------------------------------------------------------------------------------------------------------------------------------------------------
export const FILL = {sunK: .55, keyK: 1.4, up: 3, side: .35};
export function lightOf(L) { if (L == null) return null; const fill = clamp(+(L.fill ?? 0), 0, 1); if (!(fill > 0)) return null; const key = L.key === 'sun' ? 'sun' : 'front'; return {fill, key}; }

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

// ======================== three helpers (T passed in; browser only) ========================
// CROWDS: drive every member of an instanced crowd group (buildCrowd5 / a dress crowd group with its scarves) with its own crowdTracks track: the member's R6
// sample (engine/r6clips.js sampleClips, joint mode, planted) moves its torso / scarf (root), head (neck), arms (shoulders) and legs (hips) about the classic
// R6 pivots, on top of the member's built rest pose. Members are found from the torso instances; every other instance joins the nearest torso.
export function crowdLife(T, group, {reg = null, seed = 7, dur = 120, build = 'adult_m'} = {}) { group.updateMatrixWorld(true); const R = reg ?? {...CLIPS}, G = new T.Matrix4().copy(group.matrixWorld).invert(), M = new T.Matrix4(), W = new T.Matrix4(), meshes = [];
  group.traverse(o => { if (o.isInstancedMesh && o.count > 0) meshes.push(o); }); const rel = im => new T.Matrix4().multiplyMatrices(G, im.matrixWorld), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3();
  const members = []; for (const im of meshes) { if (!/:torso/.test(im.name)) continue; const Rm = rel(im); for (let k = 0; k < im.count; k++) { im.getMatrixAt(k, M); W.multiplyMatrices(Rm, M); W.decompose(P, Q, S); const e = new T.Euler().setFromQuaternion(Q, 'YXZ'), s = S.y / 2;
      if (s < 1e-4) continue; members.push({x: P.x, y: P.y - 3.02 * s, z: P.z, yaw: e.y, s, i: members.length}); } }
  const tracks = crowdPlan(members.length, {reg: R, seed, dur}), parts = [], piv = {head: [0, 4.03, 0], R: [1.51, 4.02, 0], L: [-1.51, 4.02, 0], legR: [.505, 2, 0], legL: [-.505, 2, 0]};
  for (const im of meshes) { const Rm = rel(im), Ri = new T.Matrix4().copy(Rm).invert(), kind = /:head|:faces|:brows|roblox-hair|:hair/.test(im.name) ? 'head' : /:arms/.test(im.name) ? 'arm' : /:legs/.test(im.name) ? 'leg' : 'body', list = [];
    for (let k = 0; k < im.count; k++) { im.getMatrixAt(k, M); const rest = new T.Matrix4().multiplyMatrices(Rm, M); rest.decompose(P, Q, S); if (S.x < 1e-6) continue; let bi = -1, bd = 1e9;
      for (const t of members) { const d = Math.hypot(P.x - t.x, P.z - t.z); if (d < bd) { bd = d; bi = t.i; } } if (bi < 0 || bd > 3 * members[bi].s + 1) continue; const mm = members[bi], lx = (P.x - mm.x) * Math.cos(mm.yaw) - (P.z - mm.z) * Math.sin(mm.yaw);
      list.push({k, rest, m: bi, side: lx >= 0 ? 'R' : 'L'}); } parts.push({im, Ri, kind, list}); }
  const F = new T.Matrix4(), Fi = new T.Matrix4(), root = new T.Matrix4(), tmp = new T.Matrix4(), A = new T.Matrix4(), B = new T.Matrix4(), E = new T.Euler(), V3 = new T.Vector3();
  const limb = (out, base, p, off, rot) => { out.copy(base); A.makeTranslation(p[0] + (off?.[0] ?? 0), p[1] + (off?.[1] ?? 0), p[2] + (off?.[2] ?? 0)); out.multiply(A); A.makeRotationFromEuler(E.set(rot[0], rot[1], rot[2], 'XYZ')); out.multiply(A); A.makeTranslation(-p[0], -p[1], -p[2]); return out.multiply(A); };
  return {members: members.length, tracks, variants: [...new Set(tracks.flatMap(tr => tr.map(x => x[1])))], moving: t => movingAt(tracks, t),
    update(t) { const mats = members.map((m, i) => { const s = sampleClips(tracks[i], t, {seed: seed * 101 + i, build, clips: R}).sample, r = s.root, c = Math.cos(r.yaw), sn = Math.sin(r.yaw);
        F.compose(V3.set(m.x, m.y, m.z), Q.setFromEuler(E.set(0, m.yaw, 0)), S.set(m.s, m.s, m.s)); Fi.copy(F).invert();
        root.makeTranslation(r.dx * c + r.dz * sn, r.dy, -r.dx * sn + r.dz * c); A.makeRotationFromEuler(E.set(r.lean, r.yaw, r.roll, 'YXZ')); root.multiply(A);
        const o = s.offsets ?? {}, one = loc => new T.Matrix4().multiplyMatrices(F, loc).multiply(Fi);
        return {body: one(root), head: one(limb(B, root, piv.head, o.head, s.pivots.head)), R: one(limb(tmp, root, piv.R, o.rightShoulder, s.pivots.rightShoulder)), L: one(limb(tmp, root, piv.L, o.leftShoulder, s.pivots.leftShoulder)),
          legR: one(limb(tmp, root, piv.legR, o.rightHip, s.pivots.rightHip)), legL: one(limb(tmp, root, piv.legL, o.leftHip, s.pivots.leftHip))}; });
      for (const p of parts) { for (const it of p.list) { p.im.getMatrixAt(it.k, M); if (M.elements[0] === 0 && M.elements[5] === 0 && M.elements[10] === 0) continue;   // hidden for the cut (hide-near zero scale): stays hidden
          const q = mats[it.m], X = p.kind === 'head' ? q.head : p.kind === 'arm' ? q[it.side] : p.kind === 'leg' ? q['leg' + it.side] : q.body; tmp.multiplyMatrices(X, it.rest); M.multiplyMatrices(p.Ri, tmp); p.im.setMatrixAt(it.k, M); }
        p.im.instanceMatrix.needsUpdate = true; } },
    reset() { for (const p of parts) { for (const it of p.list) { M.multiplyMatrices(p.Ri, it.rest); p.im.setMatrixAt(it.k, M); } p.im.instanceMatrix.needsUpdate = true; } } }; }
// LIGHT: one camera-side directional fill (no shadows) toward the subject's head; key 'front' adds it slightly off-axis and stronger; 'sun' = fill only
export function fillRig(T, scene, {sunI = 3.2, color = '#fff6ea'} = {}) { const L = new T.DirectionalLight(color, 0); L.name = 'acts-fill'; L.castShadow = false; scene.add(L, L.target);
  return {light: L, set(camPos, subject, spec) { const S = lightOf(spec); if (!S) { L.intensity = 0; return 0; } const d = [camPos[0] - subject[0], 0, camPos[2] - subject[2]], l = Math.hypot(d[0], d[2]) || 1, side = S.key === 'front' ? FILL.side : 0;
      const r = [d[2] / l, 0, -d[0] / l]; L.position.set(subject[0] + (d[0] / l) * 20 + r[0] * 20 * side, subject[1] + FILL.up + 6, subject[2] + (d[2] / l) * 20 + r[2] * 20 * side); L.target.position.set(...subject); L.target.updateMatrixWorld(true);
      L.intensity = sunI * FILL.sunK * S.fill * (S.key === 'front' ? FILL.keyK / 1.4 : .8); return L.intensity; }, off() { L.intensity = 0; }}; }
