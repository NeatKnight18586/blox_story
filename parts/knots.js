// parts/knots.js — SEA-ROPE KNOT KIT (opt-in, new). Realistic hemp rope (NOT Roblox plastic): 3 real twisted strands (the radial profile has 3 lobes that
// turn along the rope), fibre normal + roughness maps, procedural TubeGeometry-style sweeps along parametric knot curves.
// PURE half (no three, no DOM, no clock, no Math.random): knotParts(spec, t) → plain typed arrays, a function of (spec, t) only = STATELESS (the same
// frame in two shards is bit-identical). Builder half: createKnot(T, spec, {patch}) → THREE.Group with .setT(t) (rewrites the same geometry in place).
// States: perfect (tight, neat, strands touch) · lumpy (loose, uneven, kinked tail) · open (picked-open: half undone, loose strands, wet suction marks) ·
//         slip (slides loose over SLIP.dur = 0.8 s from spec.t0) · cut (two clean cut ends + frayed fibres). Kinds: overhand (trefoil), figure8, bowline (eye + collar).
// ropeLine(spec, t) = a rope between two points: sag / taut / twitch (n tugs); ropeAt(spec, t, f) = the point at fraction f (flight-rail "travel along rope").
export const ROPE = {radius: .22, lobes: 3, lobeDepth: .17, pitch: 7.5, radial: 18, samples: 150, tail: 9, fibre: {n: 9, r: .13, len: 2.6}, hemp: '#b79e72', dark: '#6b563a', wet: '#3a2f22'};
export const SLIP = {dur: .8, grow: 2.1, slide: 9, unravel: [.5, 1]};
export const KINDS = ['overhand', 'figure8', 'bowline', 'reef'], STATES = ['perfect', 'lumpy', 'open', 'slip', 'cut'];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => (x = clamp(x), x * x * (3 - 2 * x)), lerp = (a, b, t) => a + (b - a) * t;
export const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ---- base curves in rope-radius units (rope enters at -x, leaves at +x) ----------------------------------------------------------------------
function baseCore(kind, n) {
  const P = [];
  if (kind === 'figure8') { const a = .34; for (let i = 0; i <= n; i++) { const p = a + (2 * Math.PI - 2 * a) * i / n, r = 2 + Math.cos(2 * p); P.push([-r * Math.cos(3 * p), r * Math.sin(3 * p), Math.sin(4 * p)]); } return P; }
  const a = .36; for (let i = 0; i <= n; i++) { const p = a + (2 * Math.PI - 2 * a) * i / n; P.push([-(Math.sin(p) + 2 * Math.sin(2 * p)), Math.cos(p) - 2 * Math.cos(2 * p), -Math.sin(3 * p)]); }   // trefoil, opened
  return P;
}
// distance between non-adjacent parts of a polyline (arc separation > sep): the tightness measure
export function minSelfDist(P, sep) { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + len(sub(P[i], P[i - 1]))); let m = 1e9;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { if (s[j] - s[i] < sep) continue; const d = len(sub(P[i], P[j])); if (d < m) m = d; } return m; }
// scale (in rope radii) at which the strands just touch
const FIT = {};
// knot core in rope radii, tails excluded: scale 1 = unit curve
function knotPath(kind, scale, n) {
  if (kind === 'bowline') {   // standing line → collar (overhand turn) → eye loop that comes back beside the collar; honest approximation, crossings kept apart in z
    const c = baseCore('overhand', Math.round(n * .55)).map(p => mul(p, 1)), e = c[c.length - 1], eye = [], R = 4.6, m = Math.round(n * .45);
    for (let i = 1; i <= m; i++) { const a = -Math.PI / 2 + 2 * Math.PI * .88 * i / m; eye.push([e[0] + 1.2 + R * Math.cos(a) * .9, e[1] + R + R * Math.sin(a), e[2] + 1.8 * Math.sin(Math.PI * i / m) + 1.6]); }
    return [...c, ...eye].map(p => mul(p, scale)); }
  return baseCore(kind, n).map(p => mul(p, scale));
}
const ptAt = (P, f) => { const x = clamp(f) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)); return [lerp(P[i][0], P[i + 1][0], x - i), lerp(P[i][1], P[i + 1][1], x - i), lerp(P[i][2], P[i + 1][2], x - i)]; };

// the two free ends: leave the core along its end tangent, relax toward ±x (the rope axis); `bend` kinks them (lumpy)
function tailsOf(core, tailL, bend, which) {
  const k = core.length, out = which === 'in', from = out ? core[0] : core[k - 1], tg = out ? sub(core[0], core[1]) : sub(core[k - 1], core[k - 2]), dirX = out ? -1 : 1, h = tailL * 3.2 / 12, d0 = nrm(tg),
    tgt = nrm([dirX * Math.cos(bend * .8), -bend * .8 * Math.sign(dirX) * .6, 0]), q = []; let p = from;
  for (let i = 1; i <= 12; i++) { const w = sm(i / 12 * 1.4), d = nrm([lerp(d0[0], tgt[0], w), lerp(d0[1], tgt[1], w), lerp(d0[2], tgt[2], w)]); p = add(p, mul(d, h)); q.push(p); }
  return out ? q.reverse() : q; }
export function fitScale(kind) { if (FIT[kind] != null) return FIT[kind]; for (let k = 1; k < 8; k += .02) { const c = knotPath(kind, k, 120); if (minSelfDist([...tailsOf(c, 9 / 1, 0, 'in'), ...c, ...tailsOf(c, 9, 0, 'out')], 7) >= 2) return FIT[kind] = k; } return FIT[kind] = 8; }   // smallest scale (rope radii) at which tubes of radius 1 (tails included) do not interpenetrate (arc separation ≥ 7 radii)

// ---- REEF (square) knot, the phone-legible pair: two interlocked bights (rope 1 enters + leaves on the left, rope 2 on the right; over / under alternate at the two crossings).
// perfect = the tightest fit that does not interpenetrate (strands touch), symmetric, free ends short and tucked along the standing parts; lumpy = ~2x bulkier, loose uneven
// loops (per-point seeded lumps, rope 2 turned + resized), LONG ragged ends sticking out of the plane, frayed. Pure (no three), stateless. Rope radii (r = 1) until scaled by r.
const REEF = [[-3.4, 1.45, 1.45], [-1.8, 1.7, 1.3], [0, 2.3, 1.1], [1.8, 1.6, .7], [2.8, 0, 0], [1.8, -1.6, -.7], [0, -2.3, -1.1], [-1.8, -1.7, -1.3], [-3.4, -1.45, -1.45]], REEF_SL = 14, REEF_N = 14;
function catmull(P, n) { const Q = [P[0], ...P, P[P.length - 1]], out = []; for (let i = 0; i < P.length - 1; i++) { const [p0, p1, p2, p3] = [Q[i], Q[i + 1], Q[i + 2], Q[i + 3]]; for (let j = 0; j < n; j++) { const t = j / n;
  out.push([0, 1, 2].map(c => .5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t * t * t))); } } out.push(P[P.length - 1]); return out; }
function reefBights(B1, B2, tail1, tail2) {   // B = body control points (rope radii); returns [pts1, pts2] with the standing part first (long, straight) and the tail last
  const mk = (B, tail, dir) => { const x0 = B[0][0], y0 = B[0][1], z0 = B[0][2], ze = B[B.length - 1][2], xe = B[B.length - 1][0], ye = B[B.length - 1][1], sg = dir, c = [[x0 - sg * REEF_SL, y0, z0], ...B, [xe - sg * tail[0] * .5, ye + tail[1] * .35, ze + tail[2] * .35], [xe - sg * tail[0], ye + tail[1], ze + tail[2]]];
    return catmull(c, REEF_N); };
  return [mk(B1, tail1, 1), mk(B2.map(p => [-p[0], p[1], -p[2]]), [tail2[0], tail2[1], -tail2[2]], -1).map(p => p)]; }
// bight 2 is the x- and z-mirror of bight 1 (`mk` on the mirrored body with the outward direction flipped)
function minDistAll(pieces, sep) { let m = 1e9; const S = pieces.map(P => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); return c; });   // sep = arc length (rope radii) below which two samples of the same piece are neighbours
  for (let a = 0; a < pieces.length; a++) for (let b = a; b < pieces.length; b++) { const P = pieces[a], Q = pieces[b];
    for (let i = 0; i < P.length; i++) for (let j = a === b ? i + 1 : 0; j < Q.length; j++) { if (a === b && S[a][j] - S[a][i] < sep) continue; const d = Math.hypot(P[i][0] - Q[j][0], P[i][1] - Q[j][1], P[i][2] - Q[j][2]); if (d < m) m = d; } } return m; }
let REEFFIT = null;
export function reefFit() { if (REEFFIT) return REEFFIT; for (let k = .8; k < 3; k += .01) { const B = REEF.map(p => p.map(v => v * k)), pcs = reefBights(B, B, [2.6, 0, 0], [2.6, 0, 0]);   // standing runs excluded from the distance (index window = the body)
    const body = pcs.map(P => P.slice(REEF_N, P.length - REEF_N * 2)); if (minDistAll(body, 7) >= 2) return REEFFIT = +k.toFixed(2); } return REEFFIT = 3; }
function reefKnot(spec, state, r, R) {
  const k0 = reefFit(), perfect = state === 'perfect'; let k = perfect ? k0 : k0 * 1.95, B1, B2, tail1, tail2, pcs;
  for (let it = 0; it < 30; it++) {
    B1 = REEF.map(p => p.map(v => v * k)); B2 = REEF.map(p => p.map(v => v * k));
    if (!perfect) { const Rj = rng((spec.seed ?? 1) * 7919 + 13), jit = (B, a) => B.forEach(p => { p[0] += (Rj() - .5) * a * .55; p[1] += (Rj() - .5) * a * .5; p[2] += (Rj() - .5) * a * .45; });
      jit(B1, k); jit(B2, k); const ang = (.18 + Rj() * .12) * (Rj() < .5 ? -1 : 1), s2 = .8 + Rj() * .28, c = Math.cos(ang), sn = Math.sin(ang);   // rope 2: turned + resized (uneven, loose)
      B2 = B2.map(p => [(p[0] * c - p[1] * sn) * s2 + .35 * k, (p[0] * sn + p[1] * c) * s2 + .3 * k, p[2] * s2]); }
    const Rt = rng((spec.seed ?? 1) * 104729 + 7);
    tail1 = perfect ? [2.6, 0, 0] : [8 + Rt() * 4, 2.5 + Rt() * 3, (Rt() - .5) * 4]; tail2 = perfect ? [2.6, 0, 0] : [7 + Rt() * 4, -(2.2 + Rt() * 3), (Rt() - .5) * 4];
    pcs = reefBights(B1, B2, tail1, tail2); const body = pcs.map(P => P.slice(REEF_N, P.length - REEF_N * 2)); if (minDistAll(body, 7) >= 2 || perfect) break; k *= 1.04; }
  const out = pcs.map(P => P.map(p => mul(p, r))), fibres = [], Rf = rng((spec.seed ?? 1) * 31 + 5);
  if (!perfect) for (const P of out) fibres.push(...fibresAt(Rf, [P[P.length - 1], nrm(sub(P[P.length - 1], P[P.length - 4]))], r, 1, spec));
  return {pieces: out, marks: [], fibres, state, r, body: out.map(P => [REEF_N, P.length - 1]), caps: out.map(() => [false, true]), kind: 'reef'};
}
// bounding box of the knot BODY (the bights + their free ends; the standing parts excluded), in studs, projected on the picture plane (x, y) + depth
export function knotBox(spec, t = 0) { const C = knotCentre(spec, t), pts = C.pieces.flatMap((P, i) => C.body ? P.slice(C.body[i][0], C.body[i][1] + 1) : P);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of pts) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], p[c]); hi[c] = Math.max(hi[c], p[c]); } const w = hi[0] - lo[0], h = hi[1] - lo[1];
  return {w, h, d: hi[2] - lo[2], area: w * h, centre: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]}; }
// ---- centreline of a knot spec at time t (studs). spec {kind, state, seed, r, open, t0, tail} → {pieces: [points], marks: [{p, n, r}], fibres: [{p0, dir}], ends: [...]} ----
export function knotCentre(spec, t = 0) {
  const kind = spec.kind ?? 'overhand', state = spec.state ?? 'perfect', r = spec.r ?? ROPE.radius, R = rng((spec.seed ?? 1) * 7919 + 13), tailL = (spec.tail ?? ROPE.tail) * r, N = ROPE.samples;
  if (kind === 'reef') { if (state === 'perfect' || state === 'lumpy') return reefKnot(spec, state, r, R); }
  const base = fitScale(kind === 'reef' ? 'overhand' : kind) * 1.02;
  let sc = base, noise = 0, bendTail = 0, open = 0, slide = 0, unravel = 0, lift = 0;
  if (state === 'lumpy') { sc = base * 1.55; noise = .55 + R() * .2; bendTail = .5 + R() * .3; }
  else if (state === 'open') { open = spec.open ?? .6; sc = base * (1.3 + .75 * open); noise = .35; lift = open * 2.4; }
  else if (state === 'slip') { const s = clamp(((t - (spec.t0 ?? 0)) / SLIP.dur)); sc = base * lerp(1.25, SLIP.grow * 1.55, sm(s)); noise = .5 * (1 - s) + .2; slide = sm(s) ** 1.6 * SLIP.slide; unravel = sm((s - SLIP.unravel[0]) / (SLIP.unravel[1] - SLIP.unravel[0])); bendTail = .4; }
  else if (state === 'cut') {
    const gap = (spec.gap ?? 1.4) * r, sag = .35 * r, mk = x => { const q = []; for (let i = 0; i <= 40; i++) { const f = i / 40, y = -sag * Math.sin(Math.PI * f * .5) * f; q.push([x(f), y, 0]); } return q; };
    const a = mk(f => -gap / 2 - tailL * 3.2 * (1 - f)), b = mk(f => gap / 2 + tailL * 3.2 * (1 - f)).reverse();   // a runs in to its cut end; b runs from its cut end out
    const ea = a[a.length - 1], eb = b[0];
    return {pieces: [a, b], marks: [], fibres: [...fibresAt(R, [ea, [1, -.1, 0]], r, 1, spec), ...fibresAt(R, [eb, [-1, -.1, 0]], r, 1, spec)], state, r};
  }
  const core = knotPath(kind === 'reef' ? 'overhand' : kind, sc * r, N).map(p => p.slice());
  const k = core.length;
  if (noise) { const ph = [R() * 6.28, R() * 6.28, R() * 6.28], f2 = [1.3 + R(), 2.1 + R(), .8 + R()];   // low-frequency seeded lumps: uneven loops
    for (let i = 0; i < k; i++) { const u = i / (k - 1), w = Math.sin(Math.PI * u) * noise * r * 2.2; core[i][0] += w * Math.sin(u * 9 * f2[0] + ph[0]); core[i][1] += w * Math.sin(u * 7 * f2[1] + ph[1]); core[i][2] += w * .5 * Math.sin(u * 8 * f2[2] + ph[2]); } }
    let all = [...tailsOf(core, tailL, bendTail, 'in'), ...core, ...tailsOf(core, tailL, bendTail, 'out')].map(p => p.slice());
  if (lift) { const m = all.length; for (let i = Math.floor(m * .55); i < m; i++) { const u = (i - m * .55) / (m * .45); all[i][1] += lift * r * Math.sin(Math.PI * Math.min(1, u * 1.1)) * 1.4; all[i][2] += lift * r * u * 1.8; } }   // picked-open: the working end lifted off, splayed
  if (state === 'slip') { const m = all.length, x1 = all[Math.floor(m * .5)][0];   // the loop slides toward the standing part, unravelling into a straight rope
    for (let i = 0; i < m; i++) { const w = 1 - unravel; all[i] = [lerp(all[i][0], lerp(-tailL * 3.2, tailL * 3.2, i / (m - 1)) + slide * r * .15, unravel), all[i][1] * w, all[i][2] * w]; all[i][0] += slide * r * .25 * w; } void x1; }
  if (state !== 'perfect') for (let it = 0; it < 3; it++) { const q = all.map(p => p.slice()); for (let i = 1; i < all.length - 1; i++) for (let c = 0; c < 3; c++) all[i][c] = (q[i - 1][c] + 2 * q[i][c] + q[i + 1][c]) / 4; }   // loose states: round off the lumps (the perfect knot stays exactly tight)
  const marks = [], fibres = [];
  if (state === 'open') { const m = all.length, cnt = 3 + Math.round(open * 3); for (let i = 0; i < cnt; i++) { const j = Math.floor(m * (.3 + .38 * i / cnt)), p = all[j], d = nrm(sub(all[Math.min(m - 1, j + 1)], all[Math.max(0, j - 1)])); marks.push({p, n: d, r: r * (1.05 + R() * .25), w: r * (.35 + R() * .3)}); }
    fibres.push(...fibresAt(R, [all[all.length - 1], nrm(sub(all[all.length - 1], all[all.length - 4]))], r, 1, spec)); }
  if (state === 'slip' && unravel > .2) fibres.push(...fibresAt(R, [all[all.length - 1], [1, 0, 0]], r, unravel * .6, spec));
  return {pieces: [all], marks, fibres, state, r};
}
// frayed fibres: thin curved filaments leaving a rope end, deterministic from the rng stream
function fibresAt(R, [p0, d], r, k, spec) {
  const F = ROPE.fibre, n = Math.round(F.n * k), out = [], dn = nrm(d), u = nrm(cross(dn, [0, 1, .01])), v = cross(dn, u);
  for (let i = 0; i < n; i++) { const a = R() * 6.283, rad = R() * r * .8, L = F.len * r * (.5 + R()) * (.6 + .4 * k), sp = (.25 + R() * .6) * k, pts = [];
    const o = add(p0, add(mul(u, Math.cos(a) * rad), mul(v, Math.sin(a) * rad)));
    for (let j = 0; j <= 6; j++) { const f = j / 6, out2 = add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), droop = [0, -.6 * f * f * L, 0]; pts.push(add(add(o, mul(dn, L * f)), add(mul(out2, sp * L * f * f * .7), droop))); }
    out.push({pts, r: r * F.r}); } return out;
}

// ---- tube sweep (pure): points → {pos, nor, uv, col, idx}. Parallel-transport frames; 3-lobed twisted profile; v = angle, u = arc length / pitch ----
export function tube(P, r, o = {}) {
  const m = P.length, rad = o.radial ?? ROPE.radial, lobes = o.lobes ?? ROPE.lobes, depth = o.lobeDepth ?? ROPE.lobeDepth, pitch = (o.pitch ?? ROPE.pitch) * r, cap = o.cap ?? [false, false];
  const nv = m * (rad + 1) + (cap[0] ? rad + 2 : 0) + (cap[1] ? rad + 2 : 0), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), idx = [];
  const tg = []; for (let i = 0; i < m; i++) tg.push(nrm(sub(P[Math.min(m - 1, i + 1)], P[Math.max(0, i - 1)])));
  let nn = Math.abs(tg[0][1]) < .9 ? [0, 1, 0] : [1, 0, 0]; nn = nrm(sub(nn, mul(tg[0], dot(nn, tg[0])))); const N = [], B = [];
  for (let i = 0; i < m; i++) { if (i) { const ax = cross(tg[i - 1], tg[i]), s = len(ax), c = dot(tg[i - 1], tg[i]); if (s > 1e-9) { const k = nrm(ax), ang = Math.atan2(s, c); nn = add(add(mul(nn, Math.cos(ang)), mul(cross(k, nn), Math.sin(ang))), mul(k, dot(k, nn) * (1 - Math.cos(ang)))); } nn = nrm(sub(nn, mul(tg[i], dot(nn, tg[i])))); } N.push(nn); B.push(cross(tg[i], nn)); }
  let s = 0; const hemp = o.colour ?? [.72, .62, .44], dark = o.dark ?? [.42, .34, .23];
  for (let i = 0; i < m; i++) { if (i) s += len(sub(P[i], P[i - 1])); const tw = 2 * Math.PI * s / pitch, taper = o.taper ? o.taper(i / (m - 1)) : 1, wet = o.wet ? o.wet(i / (m - 1), s) : 0;
    for (let j = 0; j <= rad; j++) { const th = 2 * Math.PI * j / rad, rr = r * taper * (1 + depth * Math.cos(lobes * (th - tw))), c = Math.cos(th), sn = Math.sin(th), k = i * (rad + 1) + j;
      pos[k * 3] = P[i][0] + (N[i][0] * c + B[i][0] * sn) * rr; pos[k * 3 + 1] = P[i][1] + (N[i][1] * c + B[i][1] * sn) * rr; pos[k * 3 + 2] = P[i][2] + (N[i][2] * c + B[i][2] * sn) * rr;
      uv[k * 2] = s / (2 * Math.PI * r); uv[k * 2 + 1] = j / rad;
      const g = .5 + .5 * Math.cos(lobes * (th - tw)), sh = (1 - wet * .65) * (.78 + .22 * g); for (let q = 0; q < 3; q++) col[k * 3 + q] = lerp(dark[q], hemp[q], g) * sh * (1 - wet * .35); }
    if (i) for (let j = 0; j < rad; j++) { const a = (i - 1) * (rad + 1) + j, b = i * (rad + 1) + j; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  let base = m * (rad + 1);
  for (const [ci, end] of [[0, 0], [1, m - 1]]) { if (!cap[ci]) continue; const sgn = ci ? 1 : -1, c0 = base; for (let j = 0; j <= rad; j++) { const th = 2 * Math.PI * j / rad, rr = r * (o.taper ? o.taper(ci) : 1) * (1 + depth * Math.cos(lobes * (th - 2 * Math.PI * (ci ? s : 0) / pitch))), c = Math.cos(th), sn = Math.sin(th), k = c0 + 1 + j;
      pos[k * 3] = P[end][0] + (N[end][0] * c + B[end][0] * sn) * rr; pos[k * 3 + 1] = P[end][1] + (N[end][1] * c + B[end][1] * sn) * rr; pos[k * 3 + 2] = P[end][2] + (N[end][2] * c + B[end][2] * sn) * rr; for (let q = 0; q < 3; q++) col[k * 3 + q] = 1.0 * [.86, .78, .6][q]; uv[k * 2] = .5 + .5 * c; uv[k * 2 + 1] = .5 + .5 * sn; }
    for (let q = 0; q < 3; q++) { pos[c0 * 3 + q] = P[end][q]; col[c0 * 3 + q] = [.9, .84, .66][q]; } uv[c0 * 2] = .5; uv[c0 * 2 + 1] = .5;
    for (let j = 0; j < rad; j++) idx.push(...(sgn > 0 ? [c0, c0 + 1 + j, c0 + 2 + j] : [c0, c0 + 2 + j, c0 + 1 + j])); base += rad + 2; }
  const ii = Uint32Array.from(idx); computeNormals(pos, ii, nor); return {pos, nor, uv, col, idx: ii};
}
export function computeNormals(pos, idx, nor = new Float32Array(pos.length)) { nor.fill(0);
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], e2 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]], n = cross(e1, e2);
    for (const q of [a, b, c]) { nor[q] += n[0]; nor[q + 1] += n[1]; nor[q + 2] += n[2]; } }
  for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; } return nor; }

// ---- knot → parts (pure): [{pos, nor, uv, col, idx, kind: 'rope' | 'fibre' | 'mark'}] ------------------------------------------------------------
export function knotParts(spec, t = 0) {
  const C = knotCentre(spec, t), r = C.r, parts = [];
  C.pieces.forEach((P, i) => {
    const cut = C.state === 'cut', wetFn = C.state === 'open' ? (u => { let w = 0; for (const mk of C.marks) { const d = Math.abs(u - (C.pieces[0].findIndex(q => q === mk.p) / (P.length - 1))); w = Math.max(w, 1 - clamp(d / .05)); } return w; }) : null;
    const p = tube(P, r, {cap: cut ? (i ? [true, false] : [false, true]) : (C.caps?.[i] ?? [false, false]), wet: wetFn, taper: spec.state === 'open' || cut ? (u => 1) : null}); parts.push({...p, kind: 'rope'}); });
  for (const f of C.fibres) { const p = tube(f.pts, f.r, {radial: 5, lobes: 0, lobeDepth: 0, taper: u => 1 - .75 * u, colour: [.8, .7, .5], dark: [.55, .45, .3]}); parts.push({...p, kind: 'fibre'}); }
  for (const mk of C.marks) { const rr = mk.r, p = ring(mk.p, mk.n, rr, mk.w); parts.push({...p, kind: 'mark'}); }
  return parts;
}
// a wet suction mark = a dark ring band hugging the rope (thin tube, dark, glossy in the builder)
function ring(c, n, R, w) { const u = nrm(cross(n, [0, 1, .013])), v = cross(n, u), P = []; for (let i = 0; i <= 20; i++) { const a = 2 * Math.PI * i / 20; P.push(add(c, add(mul(u, Math.cos(a) * R), mul(v, Math.sin(a) * R)))); }
  return tube(P, w * .5, {radial: 6, lobes: 0, lobeDepth: 0, colour: [.22, .17, .12], dark: [.18, .14, .1]}); }

// ---- a rope between two points: sag / taut / twitch (n tugs). Pure in t. spec {a, b, slack 0..1 (1 = full sag), sag (studs at slack 1), r, twitch: {n, t0, every, dur, amp}, seed} ----
export function ropeLine(spec, t = 0, n = 48) {
  const a = spec.a, b = spec.b, L = len(sub(b, a)), sag0 = (spec.sag ?? L * .07) * clamp(spec.slack ?? 1), tw = spec.twitch, P = [];
  let pulse = 0, ph = 0; if (tw) for (let k = 0; k < (tw.n ?? 2); k++) { const x = (t - (tw.t0 ?? 0) - k * (tw.every ?? .5)) / (tw.dur ?? .35); if (x >= 0 && x <= 1) { const e = Math.sin(Math.PI * x) ** 2; if (e > pulse) { pulse = e; ph = k; } } }
  const sag = sag0 * (1 - .9 * pulse), amp = (tw?.amp ?? .6) * pulse, d = nrm(sub(b, a)), side = nrm(cross(d, [0, 1, 0])), up = cross(side, d);
  for (let i = 0; i <= n; i++) { const f = i / n, p = add(a, mul(sub(b, a), f)); p[1] -= sag * 4 * f * (1 - f);
    const w = amp * Math.sin(Math.PI * f) * Math.sin(2 * Math.PI * f * (1 + ph % 2) + ph); const q = add(p, add(mul(side, w * (ph % 2 ? 1 : .35)), mul(up, w * (ph % 2 ? .35 : 1)))); P.push(q); }
  return {pts: P, tension: clamp(1 - sag / ((spec.sag ?? L * .07) || 1)), pulse};
}
export function ropeAt(spec, t, f) { const {pts} = ropeLine(spec, t, 48); return ptAt(pts, f); }
export function ropeParts(spec, t = 0) { const {pts} = ropeLine(spec, t, spec.samples ?? 48); return [{...tube(pts, spec.r ?? ROPE.radius, {radial: 12}), kind: 'rope'}]; }

// ---- builder (three; browser) ---------------------------------------------------------------------------------------------------------------
let TEX = null;
export function ropeTextures(T) {   // fibre normal + roughness maps (canvas, deterministic): fine diagonal fibres along the lay
  if (TEX) return TEX; if (typeof document === 'undefined') return {normal: null, rough: null}; const S = 128, hc = document.createElement('canvas'); hc.width = hc.height = S; const g = hc.getContext('2d'), R = rng(5); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) { const x = R() * S, y = R() * S, l = 6 + R() * 18, a = .5 + (R() - .5) * .35, v = 90 + R() * 80; g.strokeStyle = `rgba(${v},${v},${v},.5)`; g.lineWidth = .6 + R() * .9; for (const ox of [-S, 0, S]) { g.beginPath(); g.moveTo(x + ox, y); g.lineTo(x + ox + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
  const d = g.getImageData(0, 0, S, S).data, nc = document.createElement('canvas'); nc.width = nc.height = S; const ng = nc.getContext('2d'), out = ng.createImageData(S, S), H = (x, y) => d[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * 3, dy = (H(x, y + 1) - H(x, y - 1)) * 3, l = Math.hypot(dx, dy, 1), k = (y * S + x) * 4; out.data[k] = (-dx / l * .5 + .5) * 255; out.data[k + 1] = (dy / l * .5 + .5) * 255; out.data[k + 2] = (1 / l * .5 + .5) * 255; out.data[k + 3] = 255; }
  ng.putImageData(out, 0, 0); const nm = new T.CanvasTexture(nc), rc = document.createElement('canvas'); rc.width = rc.height = S; const rg = rc.getContext('2d'); rg.drawImage(hc, 0, 0); rg.globalAlpha = .35; rg.fillStyle = '#e8e8e8'; rg.fillRect(0, 0, S, S);
  const rm = new T.CanvasTexture(rc); for (const tx of [nm, rm]) { tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.anisotropy = 8; } return TEX = {normal: nm, rough: rm};
}
export function ropeMaterial(T, o = {}) { const tx = ropeTextures(T), m = new T.MeshStandardMaterial({color: '#ffffff', vertexColors: true, roughness: .93, metalness: 0, normalMap: tx.normal, normalScale: new T.Vector2(.9, .9), roughnessMap: tx.rough, side: T.DoubleSide}); return o.patch ? o.patch(m) : m; }
export function createKnot(T, spec, o = {}) {
  const g = new T.Group(), mat = ropeMaterial(T, o), mfib = mat.clone(), mwet = new T.MeshStandardMaterial({vertexColors: true, roughness: .25, metalness: 0, transparent: true, opacity: .85});
  if (o.patch) { o.patch(mfib); o.patch(mwet); } const meshes = [];
  g.userData.setT = t => { const parts = spec.rope ? ropeParts(spec, t) : knotParts(spec, t);
    parts.forEach((p, i) => { let m = meshes[i]; const same = m && m.geometry.attributes.position.count * 3 === p.pos.length && m.geometry.index.count === p.idx.length && m.userData.kind === p.kind;
      if (!same) { if (m) { g.remove(m); m.geometry.dispose(); } const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(p.pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(p.nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(p.uv, 2)); geo.setAttribute('color', new T.BufferAttribute(p.col, 3)); geo.setIndex(new T.BufferAttribute(p.idx, 1));
        m = meshes[i] = new T.Mesh(geo, p.kind === 'mark' ? mwet : p.kind === 'fibre' ? mfib : mat); m.userData.kind = p.kind; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; g.add(m); }
      else { const a = m.geometry.attributes; a.position.array.set(p.pos); a.normal.array.set(p.nor); a.uv.array.set(p.uv); a.color.array.set(p.col); for (const k of ['position', 'normal', 'uv', 'color']) a[k].needsUpdate = true; } });
    while (meshes.length > parts.length) { const m = meshes.pop(); g.remove(m); m.geometry.dispose(); } };
  g.userData.setT(spec.t ?? 0); return g;
}
