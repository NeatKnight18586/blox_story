// engine/panelcam.js — PANEL camera recipe (YWA-REEL-3, opt-in preset `camera: panel` in brief2spec's REEL mode). Pure maths, no three, no DOM.
// A board panel says WHERE each face sits in the frame (x, y as frame fractions, y down), HOW BIG (head width as a fraction of the frame width), from what height (low / eye / high), with what roll (dutch).
// solvePanel() finds the camera (position, aim, fov) whose projection puts every listed head centre there; aimHold() keeps the same faces in place while fov / position change (punch-ins, pushes).
// Conventions: world y up; yaw psi 0 = looking +z; roll in degrees as three's camera.rotateZ(roll): + turns the picture clockwise.
export const D = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// camera basis from yaw / pitch / roll: f forward, r right, u up
export function basis(psi, theta, rollDeg = 0) {
  const f = [Math.cos(theta) * Math.sin(psi), Math.sin(theta), Math.cos(theta) * Math.cos(psi)];
  let r = norm(cross(f, [0, 1, 0])); if (len(cross(f, [0, 1, 0])) < 1e-6) r = [1, 0, 0];
  const u0 = cross(r, f), a = rollDeg * D, c = Math.cos(a), s = Math.sin(a);
  return {f, r: [r[0] * c + u0[0] * s, r[1] * c + u0[1] * s, r[2] * c + u0[2] * s], u: [-r[0] * s + u0[0] * c, -r[1] * s + u0[1] * c, -r[2] * s + u0[2] * c]};
}
// world point -> {nx, ny (-1..1, y up), z (depth), k = world length 1 projects to k*... see sizeFrac}
export function project(pos, b, fovDeg, aspect, P) {
  const v = sub(P, pos), z = dot(v, b.f), th = Math.tan(fovDeg * D / 2);
  if (z < 1e-3) return {nx: 9, ny: 9, z, ok: false, th};
  return {nx: dot(v, b.r) / (z * th * aspect), ny: dot(v, b.u) / (z * th), z, ok: true, th};
}
// fraction of the frame WIDTH covered by a world length u at depth z
export const sizeFrac = (u, z, fovDeg, aspect) => u / (2 * z * Math.tan(fovDeg * D / 2) * aspect);
// look-at yaw / pitch from pos to a point
export const aimAngles = (pos, P) => { const v = sub(P, pos); return {psi: Math.atan2(v[0], v[2]), theta: Math.atan2(v[1], Math.hypot(v[0], v[2]))}; };

// Nelder-Mead (minimise), small and deterministic
export function nelder(fn, x0, step, iters = 400) {
  const n = x0.length, S = [x0.slice()]; for (let i = 0; i < n; i++) { const x = x0.slice(); x[i] += step[i]; S.push(x); }
  let F = S.map(fn);
  for (let it = 0; it < iters; it++) {
    const o = F.map((_, i) => i).sort((a, b) => F[a] - F[b]); const S2 = o.map(i => S[i]), F2 = o.map(i => F[i]); for (let i = 0; i <= n; i++) { S[i] = S2[i]; F[i] = F2[i]; }
    if (Math.abs(F[n] - F[0]) < 1e-10) break;
    const c = new Array(n).fill(0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[j] += S[i][j] / n;
    const at = k => c.map((v, j) => v + k * (S[n][j] - v)), xr = at(-1), fr = fn(xr);
    if (fr < F[0]) { const xe = at(-2), fe = fn(xe); if (fe < fr) { S[n] = xe; F[n] = fe; } else { S[n] = xr; F[n] = fr; } }
    else if (fr < F[n - 1]) { S[n] = xr; F[n] = fr; }
    else { const xc = at(fr < F[n] ? -.5 : .5), fc = fn(xc); if (fc < Math.min(fr, F[n])) { S[n] = xc; F[n] = fc; } else { for (let i = 1; i <= n; i++) { S[i] = S[0].map((v, j) => v + .5 * (S[i][j] - v)); F[i] = fn(S[i]); } } }
  }
  let b = 0; for (let i = 1; i <= n; i++) if (F[i] < F[b]) b = i; return {x: S[b], f: F[b]};
}

// targets: [{p:[x,y,z] world point to land (a head centre), nx, ny (NDC, y up), u (world head width) + wf (wanted fraction of frame width) | null, fwd:[x,y,z] head forward, look:'L'|'R'|null, w (weight, default 1)}]
// o: {aspect, roll (deg), height: {pref, lo, hi} (camera y), fov: [lo, hi, pref], dist: [lo, hi], keep: [az..] start azimuths, away: [x,z] (avoid cameras here: optional)}
// -> candidates sorted by cost: [{cost, pos, target, fov, psi, theta, az, d, res: [{dx, dy, sz, face}]}]
export function solvePanel(targets, o) {
  const asp = o.aspect, roll = o.roll ?? 0, [fLo, fHi, fPref] = o.fov ?? [18, 70, 36], H = o.height, [dLo, dHi] = o.dist ?? [1.5, 400];
  const C = [0, 1, 2].map(i => targets.reduce((a, t) => a + t.p[i] * (t.w ?? 1), 0) / targets.reduce((a, t) => a + (t.w ?? 1), 0));
  const scale = Math.max(1e-3, ...targets.map(t => t.u ?? 0));
  const FI = targets.map((t, i) => t.free ? i : -1).filter(i => i >= 0), NF = FI.length, FM = o.freeMax ?? 30;   // free targets: their ground position (x, z) is part of the solve (the panel's ARRANGEMENT), kept near the staged mark
  const shifted = x => FI.length ? targets.map((t, i) => { const j = FI.indexOf(i); return j < 0 ? t.p : [t.p[0] + x[6 + 2 * j], t.p[1], t.p[2] + x[7 + 2 * j]]; }) : targets.map(t => t.p);
  const evalCam = x => {
    const az = x[0], d = Math.exp(x[1]), y = x[2], psi = x[3], th = x[4], fov = Math.exp(x[5]) / 1; const pos = [C[0] + d * Math.sin(az), y, C[2] + d * Math.cos(az)], b = basis(psi, th, roll);
    return {pos, b, fov, d, az};
  };
  const cost = x => {
    const {pos, b, fov, d} = evalCam(x); let c = 0;
    if (fov < fLo || fov > fHi) c += 50 * ((fov < fLo ? fLo - fov : fov - fHi) / 10) ** 2 + 5;
    c += 1.5 * Math.log(fov / fPref) ** 2;
    if (o.region) { const q = (v, lo, hi, k) => v < lo ? 300 * ((lo - v) / k) ** 2 : v > hi ? 300 * ((v - hi) / k) ** 2 : 0, R = o.region; c += q(pos[0], R.x[0], R.x[1], 4) + q(pos[2], R.z[0], R.z[1], 4) + q(pos[1], R.y[0], R.y[1], 3); }   // the camera stays inside its set (HO: the room, open side +z)
    if (o.ground) { const g = o.ground(pos[0], pos[2]) + 1.1; if (pos[1] < g) c += 300 * ((g - pos[1]) / 3) ** 2; }   // not below the terrain (the cavea rises behind the seats)
    if (o.dir) { const fh = Math.hypot(b.f[0], b.f[2]) || 1, cs = (b.f[0] * o.dir[0] + b.f[2] * o.dir[1]) / fh; c += 25 * Math.max(0, .6 - cs) ** 2; }   // the background side (the tiers): the camera looks that way
    if (d < dLo) c += 40 * (dLo - d) ** 2 / (dLo * dLo); if (d > dHi) c += 40 * ((d - dHi) / dHi) ** 2;
    if (H) { const t = (pos[1] - H.pref) / H.span; c += H.w * t * t; if (pos[1] < H.lo) c += 200 * ((H.lo - pos[1]) / H.span) ** 2; if (pos[1] > H.hi) c += 200 * ((pos[1] - H.hi) / H.span) ** 2; }
    const PP = shifted(x); for (let j = 0; j < NF; j++) { const dx = x[6 + 2 * j], dz = x[7 + 2 * j], m = Math.hypot(dx, dz); c += 3 * (m / 40) ** 2 + (m > FM ? 200 * ((m - FM) / FM) ** 2 : 0); }
    for (const [ti, t] of targets.entries()) {
      const q = project(pos, b, fov, asp, PP[ti]); if (!q.ok) { c += 1000; continue; }
      const w = t.w ?? 1; c += w * 600 * (((q.nx - t.nx) / 2) ** 2 + ((q.ny - t.ny) / 2) ** 2);
      if (t.wf) { const s = sizeFrac(t.u, q.z, fov, asp); c += w * 40 * Math.log(s / t.wf) ** 2; }
      if (t.fwd) { const to = norm(sub(pos, PP[ti])), fc = dot(t.fwd, to); if (t.look) { const s = dot(t.fwd, b.r) * (t.look === 'R' ? 1 : -1); c += 30 * Math.max(0, .62 - s) ** 2 + 30 * Math.max(0, -.1 - fc) ** 2; } else c += 40 * Math.max(0, .7 - fc) ** 2; }
    }
    return c;
  };
  const starts = o.starts ?? Array.from({length: 24}, (_, i) => i * 15 * D - Math.PI), out = [];
  const t0 = targets[0], th0 = Math.tan(fPref * D / 2), uRef = t0.u ?? scale, wf0 = t0.wf ?? .3;
  for (const az of starts) for (const dm of [1, 2.2]) {
    const d0 = clamp(dm * (t0.wf ? uRef / (wf0 * 2 * th0 * asp) : 6 * scale), dLo * 1.2, dHi), y0 = H ? H.pref : C[1], pos0 = [C[0] + d0 * Math.sin(az), y0, C[2] + d0 * Math.cos(az)], a = aimAngles(pos0, C);
    const ex = new Array(2 * NF).fill(0), r = nelder(cost, [az, Math.log(d0), y0, a.psi, a.theta, Math.log(fPref), ...ex], [.25, .25, (H?.span ?? 1) * .3, .08, .08, .15, ...ex.map(() => 2.5)], 700 + 300 * NF);
    const r2 = nelder(cost, r.x, [.06, .08, (H?.span ?? 1) * .08, .03, .03, .06, ...ex.map(() => .6)], 400 + 200 * NF), x = r2.f < r.f ? r2.x : r.x, f = Math.min(r.f, r2.f), c = evalCam(x);
    out.push({cost: f, x, shift: FI.map((_, j) => [x[6 + 2 * j], x[7 + 2 * j]]), freeIdx: FI, pp: shifted(x), pos: c.pos, psi: x[3], theta: x[4], fov: c.fov, az: ((x[0] % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI, d: c.d});
  }
  out.sort((a, b) => a.cost - b.cost);
  const uniq = []; for (const c of out) if (!uniq.some(u => len(sub(u.pos, c.pos)) < .35 * Math.max(1, scale))) uniq.push(c);
  return uniq.map(c => {
    const b = basis(c.psi, c.theta, roll), res = targets.map((t, ti) => { const q = project(c.pos, b, c.fov, asp, c.pp[ti]); return {dx: +((q.nx - t.nx) / 2).toFixed(3), dy: +((q.ny - t.ny) / 2).toFixed(3), sz: t.wf ? +(sizeFrac(t.u, q.z, c.fov, asp) / t.wf).toFixed(2) : null, face: t.fwd ? +dot(t.fwd, norm(sub(c.pos, c.pp[ti]))).toFixed(2) : null}; });
    return {...c, res, target: [0, 1, 2].map(i => c.pos[i] + b.f[i] * Math.max(5, c.d)), maxErr: Math.max(...res.map(r => Math.max(Math.abs(r.dx), Math.abs(r.dy))))};
  });
}

// keep the faces at the frame positions they had (hold: [{p, nx, ny}], NDC y up) for a new position / fov: the aim (yaw, pitch) is re-solved. Returns {psi, theta, target, err}
export function aimHold(pos, fovDeg, rollDeg, aspect, hold, from = null) {
  const C = hold.reduce((a, h) => [a[0] + h.p[0] / hold.length, a[1] + h.p[1] / hold.length, a[2] + h.p[2] / hold.length], [0, 0, 0]), a0 = from ?? aimAngles(pos, C);
  const fn = x => { const b = basis(x[0], x[1], rollDeg); let c = 0; for (const h of hold) { const q = project(pos, b, fovDeg, aspect, h.p); c += q.ok ? ((q.nx - h.nx) / 2) ** 2 + ((q.ny - h.ny) / 2) ** 2 : 100; } return c; };
  const r = nelder(fn, [a0.psi, a0.theta], [.05, .05], 120), b = basis(r.x[0], r.x[1], rollDeg), d = Math.max(5, len(sub(C, pos)));
  return {psi: r.x[0], theta: r.x[1], err: Math.sqrt(r.f / hold.length), target: [0, 1, 2].map(i => pos[i] + b.f[i] * d)};
}
// camera height classes relative to a subject's head height hc and the floor y0 (owner C3: knee height looking up outdoors, eye / chest height indoors)
export function heightClass(cls, hc, y0) {
  const hh = Math.max(.5, hc - y0);
  if (cls === 'low') return {pref: y0 + .3 * hh, lo: y0 + .08 * hh, hi: hc - .22 * hh, span: hh, w: 1.5};
  if (cls === 'high') return {pref: hc + .5 * hh, lo: hc + .15 * hh, hi: hc + 3 * hh, span: hh, w: 1.5};
  return {pref: hc + .02 * hh, lo: hc - .22 * hh, hi: hc + .22 * hh, span: hh, w: 2.5};
}
