// engine/steadycam.js — R2c STEADY FOLLOW (owner 2026-12-04, D15). Pure: no three, no DOM, no clock, no Math.random.
// A camera that follows an actor must NOT follow the raw root: the root bobs with every step and pulses with the walk. The camera follows a
// smoothed PROXY of the actor instead:
//   · a critically damped spring (smooth time STEADY.tau ≈ 0.6 s) on the planned path,
//   · the vertical bob ignored (the y channel runs a slower spring, tau × yK),
//   · LEAD (STEADY.lead s, = tau): the planned path is known, so the spring chases the actor's point + its velocity × lead (a camera operator leads the walker): the steady lag of a spring on a ramp (v × tau) is cancelled and the actor stays near the frame centre,
//   · a DEAD ZONE (STEADY.dead = 8 % of the frame width, in studs at the subject): while the actor is inside it the proxy does not chase;
//     past it the proxy chases the actor's edge of the zone, so the frame recentres gently and the camera never starts / stops per step.
//   steadyProxy(pointAt, dur, {tau, dead, yK, fps}) → {at(t) → [x, y, z], vel(t) → [vx, vy, vz] (studs / s), dt, n}
//   deadStuds(frameHeightAtSubject, aspect, frac) → the dead zone in studs
//   shot.steady = true | {tau, frac (dead zone as a fraction of the frame width), yK}; false / undefined = off
// Opt-in for old shots (camera.js sampleCameraSteady); ON by default in the camtpl palette (engine/camtpl.js steadyCtx, `steady: false` opts out).
export const STEADY = {tau: .6, dead: .08, yK: 2.5, fps: 60, lead: .6};
const hyp = (a, b) => Math.hypot(a, b);
// exact step of the critically damped spring x'' = −2ω v − ω² (x − g) over dt
export function springStep(x, v, g, w, dt) { const e = Math.exp(-w * dt), d = x - g, t = v + w * d; return [g + (d + t * dt) * e, (v - w * t * dt) * e]; }
export const deadStuds = (frameH, aspect = 9 / 16, frac = STEADY.dead) => frameH * aspect * frac;   // frame width at the subject × frac
export const steadyOpts = s => (s === true ? {} : s && typeof s === 'object' ? s : null);
// the proxy timeline of a path: pointAt(t) = the actor's anchor point (any 3-vector) at local time t, simulated at `fps` over [0, dur]
export function steadyProxy(pointAt, dur, o = {}) {
  const tau = o.tau ?? STEADY.tau, lead = o.lead ?? STEADY.lead, dead = o.dead ?? 0, yK = o.yK ?? STEADY.yK, fps = o.fps ?? STEADY.fps, dt = 1 / fps, n = Math.max(1, Math.ceil(dur * fps)), w = 2 / tau, wy = w / yK;
  const E = .05, goal = t => { const a = pointAt(t); if (!lead) return a; const b = pointAt(Math.min(dur, t + E)), c = pointAt(Math.max(0, t - E)), h = Math.min(dur, t + E) - Math.max(0, t - E) || 1;
    return [a[0] + (b[0] - c[0]) / h * lead, a[1], a[2] + (b[2] - c[2]) / h * lead]; };
  const a0 = goal(0), P = [[...a0]], V = [[0, 0, 0]]; let p = [...a0], v = [0, 0, 0];
  for (let i = 1; i <= n + 1; i++) {
    const a = goal(Math.min(dur, i * dt)), dx = a[0] - p[0], dz = a[2] - p[2], d = hyp(dx, dz), k = d > dead ? (d - dead) / d : 0, gx = p[0] + dx * k, gz = p[2] + dz * k;
    const sx = springStep(p[0], v[0], gx, w, dt), sz = springStep(p[2], v[2], gz, w, dt), sy = springStep(p[1], v[1], a[1], wy, dt);
    p = [sx[0], sy[0], sz[0]]; v = [sx[1], sy[1], sz[1]]; P.push(p); V.push(v);
  }
  // cubic Hermite between the stored frames (position + velocity): C1, exact at every frame
  const at = t => { const u = Math.max(0, Math.min(n, t * fps)), i = Math.min(n, Math.floor(u)), f = u - i, a = P[i], b = P[i + 1], va = V[i], vb = V[i + 1], f2 = f * f, f3 = f2 * f;
    return [0, 1, 2].map(k => (2 * f3 - 3 * f2 + 1) * a[k] + (f3 - 2 * f2 + f) * dt * va[k] + (-2 * f3 + 3 * f2) * b[k] + (f3 - f2) * dt * vb[k]); };
  const vel = t => { const u = Math.max(0, Math.min(n, t * fps)), i = Math.min(n, Math.floor(u)), f = u - i; return [0, 1, 2].map(k => V[i][k] + (V[i + 1][k] - V[i][k]) * f); };
  return {at, vel, dt, n, tau, dead};
}
// a camtpl ctx whose subjectAt(name, lt) answers with the PROXY of `name` (every point of the subject translated by proxy − actual), so a
// template that solves from the live subject solves from the steady one; the other names pass through. The anchor = the subject's eyes.
export function steadyCtx(ctx, name, dur, o = {}) {
  const key = (ctx.cacheKey ?? 'ctx') + '|' + name + '|' + dur, M = steadyCtx.memo ??= new Map(); let px = M.get(key);
  if (!px) { const s0 = ctx.subjectAt(name, 0); if (!s0) return ctx; const dead = deadStuds(s0.H * (o.v ?? 1), ctx.aspect ?? 9 / 16, o.frac ?? STEADY.dead);
    px = steadyProxy(t => ctx.subjectAt(name, t).eyes, dur, {...o, dead}); M.set(key, px); }
  return {...ctx, subjectAt: (nm, lt) => { const s = ctx.subjectAt(nm, lt); if (nm !== name || !s) return s; const q = px.at(lt), d = [q[0] - s.eyes[0], q[1] - s.eyes[1], q[2] - s.eyes[2]], mv = p => (p ? [p[0] + d[0], p[1] + d[1], p[2] + d[2]] : p);
    const o = {...s}; for (const k of ['eyes', 'foot', 'top', 'chin']) if (s[k]) o[k] = mv(s[k]); if (s.body) o.body = s.body.map(mv); return o; }};
}
export const clearSteadyMemo = () => steadyCtx.memo?.clear();
