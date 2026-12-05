// parts/kraken.js — KRAKEN-1b TENTACLE KIT (reusable; opt-in, nothing loads it unless asked). Tentacles only on screen (the body is never shown) + our own giant eye.
// Base: ONE arm of "Octopus rig" by Dirk.z (CC-BY-4.0, https://sketchfab.com/3d-models/octopus-rig-48f40cb3dfd5473fbb200cf1dcd7b944, assets/creatures/octopus_rig):
// scripts/v2/kraken-prep.js reads the rig's arm (17 bones, skin weights) into parts/kraken-arm.json = bone rest lengths + the arm's cross-section r(s, θ) + taper.
// We sweep that cross-section along OUR bone chain (same 17 bones, rig proportions) at fleet scale: length = 3 × the hero deck (101.4 → 304.2 studs),
// base thickness = the hero beam (34.13), the rig taper × a fine-tip falloff. Surface: two rows of procedural suckers on the underside (shrinking to the tip),
// wet skin (low roughness + clearcoat + sheen), muted plum / red-brown with a paler underside (a realistic spectacle asset under look5, never plastic).
// Motion = bone-driven PRESETS AS DATA (KRAKEN.motion): idle-sway, rise, curl, sink (FK parameter poses), wrap(target) (helix around a mast, tip first),
// pick(point) (FABRIK reach); a timeline of presets blends end pose → end pose. Water: every surface crossing gets a foam ring at the contact + stateless
// ocean.splash rings (entry / exit = strong, moving through the surface = a ring every KRAKEN.water.step s); all pure in t (farm shards render any frame).
// Pure part (Node-testable): KRAKEN, armSpec, radiusAt, profileAt, fkJoints, helixJoints, fabrik, wrapJoints, poseAt, jointsAt, spine, crossings, splashesAt,
//   suckerLayout, eyeState. Render part (three): createKraken(T, {arm, patch}) → {group, tentacle(name) → {mesh, set(joints), samples()}, eye → {group, set(state)}}.

export const KRAKEN = {
  scale: {deckL: 101.4, beam: 34.13, lengthK: 3, tipR: .32, tipFrom: .7, sub: 4, cone: .82, round: [.94, 1.06]},   // sub: joints per rig bone   // length = lengthK × deckL; base radius = beam / 2; fine tip: the rig taper × a falloff from tipFrom to the tip
  mesh: {rings: 720, seg: 112},   // KRAKEN-1c: no visible facets
  // KRAKEN-1c (owner): deep plum / red-brown albedo (#4a2430 … #6b3a3a), paler mauve underside + suckers, wet (roughness .25–.35 + clearcoat); no sheen (it lit the
  // grazing edges pale lavender under the bright sunset sky); reads as a DARK silhouette against the sky and the sails
  skin: {top: '#381822', flank: '#4a2430', under: '#523240', tip: '#30161d', mottle: .12, roughness: .3, clearcoat: .3, clearcoatRoughness: .25, specularIntensity: .25, sheen: 0, sheenRoughness: .5, sheenColor: '#000000', normalScale: .55, envMapIntensity: .25},
  suckers: {rowDeg: 30, k: .26, gap: 1.12, from: .05, to: .965, h: .5, colour: '#5a3a46', cup: '#2a1219', roughness: .27, clearcoat: .8, specularIntensity: .3, envMapIntensity: .3, seg: 28},   // round cups, raised rim, darker inside, wet
  // FK parameter poses: out = fraction of the length above the water, lean (deg from vertical toward `yaw`), curl (total bend deg, weights (i+1)^bias toward the tip),
  // twist (deg the bend axis turns along the chain = 3D coil), sway (deg, travelling wave), swayHz
  motion: {
    rest:  {to: {out: -.05, lean: 30, curl: 30, bias: 1.6, twist: 8, sway: 1}},
    idle:  {dur: 4, loop: true, to: {out: .7, lean: 12, curl: 150, bias: 2.2, twist: 26, sway: 6}},
    rise:  {dur: 1.5, ease: 'outBack', to: {out: .72, lean: 10, curl: 160, bias: 2.4, twist: 30, sway: 4}},
    curl:  {dur: 1.0, ease: 'inOut', to: {out: .72, lean: 8, curl: 360, bias: 3.4, twist: 46, sway: 3}},
    sink:  {dur: 1.5, ease: 'inOut', lift: 34, to: {out: -.06, lean: 34, curl: 40, bias: 1.8, twist: 12, sway: 2}},
    wrap:  {dur: 2.0, ease: 'inOut', kind: 'wrap', startS: .55, pitchK: 2.1, lift: 34, squeeze: .9, tipLead: .4, organic: {tighten: .32, wobble: .07, tipLoose: .12, looseR: 9, loosePitch: .8, unwind: .55, lift: .25}},
    pick:  {dur: 1.2, ease: 'inOut', kind: 'pick', tipCurl: 40},
  },
  swayHz: .35,
  // KRAKEN-1c eye (real octopus): no white sclera (the ball outside the iris is dark plum-bronze), amber / gold iris with fine radial fibres + soft glow,
  // HORIZONTAL bar pupil, wet cornea; it sits in a raised turret of the same skin with wrinkle folds; the lids are skin and close from top + bottom
  eye: {r: 7.5, iris: '#e8961c', iris2: '#ffc24a', irisHDR: 1.7, irisAlpha: .72, pupilW: .1, pupilH: .62, sclera: '#3a2026', fleck: '#8a5a2a', rise: .42, lidOpen: 80, lidLow: 74, lookMax: 30, mound: [2.6, 1.15, 2.3]},
  water: {step: .2, life: 5, minSpeed: 5, entry: 1.6, foamK: 1.35, foamA: .85, leeDeg: 200, wetFade: 1, wetA: .85, dripSpeed: .22},
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, f) => a + (b - a) * f, sm = x => x * x * (3 - 2 * x);
export const EASE = {linear: x => x, inOut: sm, in: x => x * x, out: x => 1 - (1 - x) * (1 - x), outBack: x => { const c = 1.4; x -= 1; return 1 + (c + 1) * x * x * x + c * x * x; }};
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rot = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), kv = dot(k, v), kx = cross(k, v); return [v[0] * c + kx[0] * s + k[0] * kv * (1 - c), v[1] * c + kx[1] * s + k[1] * kv * (1 - c), v[2] * c + kx[2] * s + k[2] * kv * (1 - c)]; };

// ---- the arm (pure): rig data (parts/kraken-arm.json) → our scale
export function armSpec(arm, o = {}) {
  // the rig's 17 bones, each split into `sub` equal joints (rig proportions kept) so a wrap can coil a mast smoothly
  const sc = {...KRAKEN.scale, ...o}, L = sc.lengthK * sc.deckL, R0 = sc.beam / 2, sub = sc.sub ?? KRAKEN.scale.sub, tot = arm.bones.reduce((a, b) => a + b, 0), bones = arm.bones.flatMap(b => Array(sub).fill(b / tot / sub * L)), n = bones.length, cum = [0];
  for (const b of bones) cum.push(cum[cum.length - 1] + b);
  // smooth the rig taper (drop the body joint + tip cap bins), monotone, normalised at the base
  const tp = arm.taper.slice(), S = tp.length, i0 = 1, i1 = S - 3, base = tp[i0], t = [];
  for (let i = 0; i < S; i++) { const j = Math.min(i1, Math.max(i0, i)); t.push(tp[j] / base); }
  for (let i = 1; i < S; i++) t[i] = Math.min(t[i], t[i - 1]);
  // the cross-section: clamp the rig ring shape to [.8, 1.2], blur 3 × 3, use s ∈ [.06, .9] of the rig (the ends are the body joint and the tip cap)
  const RD = sc.round ?? [.8, 1.2], A = arm.A, P = arm.profile.map(r => r.map(v => clamp(v, RD[0], RD[1]))), blur = P.map((row, i) => row.map((_, j) => { let s = 0, c = 0; for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const r = P[Math.min(S - 1, Math.max(0, i + di))]; s += r[(j + dj + A) % A]; c++; } return s / c; }));
  return {L, R0, n, rigBones: arm.bones.length, sub, cum, bones, taper: t, profile: blur, S, A, tipR: sc.tipR, tipFrom: sc.tipFrom, cone: sc.cone ?? 0, source: arm.source};
}
// radius at arc fraction s (studs): the rig taper × the fine-tip falloff, never below tipR
export function radiusAt(spec, s) {
  const S = spec.S, x = clamp(s) * (S - 1), i = Math.floor(x), f = x - i, t = lerp(spec.taper[i], spec.taper[Math.min(S - 1, i + 1)], f);
  if (spec.cone) { const x2 = clamp(s); return Math.max(spec.tipR, spec.R0 * Math.pow(1 - x2, spec.cone) * (1 - .25 * sm(clamp((x2 - .985) / .015)))); }   // KRAKEN-1d: one continuous taper, base → tip (no constant-radius sleeve)
  const tip = 1 - sm(clamp((s - spec.tipFrom) / (1 - spec.tipFrom))) * .93;
  return Math.max(spec.tipR, spec.R0 * t * tip * (1 - .25 * sm(clamp((s - .985) / .015))));
}
// ring shape factor (1 = round) at s and θ (θ = 0 the underside), bilinear on the rig grid (rig s ∈ [.06, .9])
export function profileAt(spec, s, th) {
  const S = spec.S, A = spec.A, rs = lerp(.06, .9, clamp(s)), x = rs * (S - 1), i = Math.floor(x), f = x - i;
  let u = (th / (2 * Math.PI) + .5) * A; u = ((u % A) + A) % A; const j = Math.floor(u), g = u - j, j1 = (j + 1) % A, R = spec.profile;
  const r0 = lerp(R[i][j], R[i][j1], g), r1 = lerp(R[Math.min(S - 1, i + 1)][j], R[Math.min(S - 1, i + 1)][j1], g); return lerp(r0, r1, f);
}

// ---- FK (pure): parameter pose → joints (n + 1 points). anchor = [x, z] on the water (y = water level `wl`), yaw (deg) = heading of the bend.
// The arm hangs straight down under the water; lean, curl, twist and sway act only on the arc above the waterline point s0 = (1 − out) L
// (continuous in out: the bone that crosses the water bends by the share of it that is out), so a rising arm never sweeps under a hull.
export function fkJoints(spec, pose, {anchor = [0, 0], yaw = 0, wl = 0, t = 0} = {}) {
  const n = spec.n, P = {lean: 0, curl: 0, bias: 2, twist: 0, sway: 0, out: .4, swayHz: KRAKEN.swayHz, ...pose}, D = Math.PI / 180, h = [Math.sin(yaw * D), 0, Math.cos(yaw * D)];
  const s0 = clamp(1 - P.out, 0, 1.3) * spec.L, vis = Math.max(1e-6, spec.L - Math.min(s0, spec.L)), k = nrm(cross([0, 1, 0], h)), W = [], V = []; let ws = 0;
  for (let i = 0; i < n; i++) { const a = spec.cum[i], b = spec.cum[i + 1], v = clamp((b - Math.max(a, s0)) / (b - a)), f = clamp(((a + b) / 2 - s0) / vis), w = Math.pow(f + .02, P.bias) * v; V.push(v); W.push(w); ws += w; }
  const J = new Array(n + 1), top = [anchor[0], wl, anchor[1]];
  let d = rot([0, 1, 0], k, P.lean * D * Math.min(1, P.out / .15 + .0));   // the lean grows in as the arm comes out
  // joints below the waterline point: straight down from it
  for (let i = 0; i <= n; i++) if (spec.cum[i] <= s0) J[i] = [top[0], top[1] - (s0 - spec.cum[i]), top[2]];
  let p = top;
  for (let i = 0; i < n; i++) { if (V[i] <= 0) continue; const f = clamp(((spec.cum[i] + spec.cum[i + 1]) / 2 - s0) / vis), sw = P.sway * D * Math.sin(2 * Math.PI * P.swayHz * t - 2.2 * f * Math.PI) * (.25 + f) * V[i], side = .5 * P.sway * D * Math.sin(2 * Math.PI * P.swayHz * .73 * t + 1.3 - 3 * f) * f * V[i];
    const kk = nrm(rot(k, d, P.twist * D * f)), a = P.curl * D * W[i] / Math.max(1e-9, ws) + sw; d = nrm(rot(d, kk, a)); const s2 = nrm(cross(d, kk)); if (isFinite(s2[0])) d = nrm(rot(d, s2, side));
    const seg = spec.cum[i + 1] - Math.max(spec.cum[i], s0); p = add(p, mul(d, seg)); J[i + 1] = p; }
  return J;
}
export function pointAtArc(spec, J, s) { for (let i = 0; i < spec.n; i++) { if (s <= spec.cum[i + 1] || i === spec.n - 1) { const f = clamp((s - spec.cum[i]) / spec.bones[i]); return add(J[i], mul(sub(J[i + 1], J[i]), f)); } } return J[spec.n]; }

// FABRIK (pure): joints J (n + 1), bone lengths, root fixed, tip → target; iterations
export function fabrik(J, bones, target, it = 24) {
  const P = J.map(p => p.slice()), n = bones.length, root = P[0].slice();
  for (let k = 0; k < it; k++) {
    P[n] = target.slice(); for (let i = n - 1; i >= 0; i--) { const d = nrm(sub(P[i], P[i + 1])); P[i] = add(P[i + 1], mul(d, bones[i])); }
    P[0] = root.slice(); for (let i = 0; i < n; i++) { const d = nrm(sub(P[i + 1], P[i])); P[i + 1] = add(P[i], mul(d, bones[i])); }
    if (len(sub(P[n], target)) < .05) break; }
  return P;
}
// keep the bone lengths after a blend (directions kept, root fixed)
export function relength(J, bones) { const P = [J[0].slice()]; for (let i = 0; i < bones.length; i++) { const d = nrm(sub(J[i + 1], J[i])); P.push(add(P[i], mul(d, bones[i]))); } return P; }

// wrap target {at: [x, z], y0 (helix start height), r (mast radius), from: [x, z] (the side the arm comes from)} → joints: the bones from startS on lie on a
// helix around the mast (radius r + squeeze × the local tentacle radius, pitch = pitchK × that radius so the coils never touch), climbing toward the tip;
// the bones before it reach the helix start from a root sunk under the anchor (FABRIK), the spare length stays under water.
export function helixJoints(spec, tg, M = KRAKEN.motion.wrap) {
  const n = spec.n, k0 = Math.round(M.startS * n), out = [], ang0 = Math.atan2(tg.from[1] - tg.at[1], tg.from[0] - tg.at[0]);
  let th = ang0, y = tg.y0, dir = tg.dir ?? 1;   // rho ≥ 1.7 joint lengths: the thin tip coils loosely so the joints stay a smooth curve
  // KRAKEN-1d organic coil (M.organic): the pitch tightens toward the top, the coil radius breathes a little, the last tipLoose of the arm lets go and curls back out loose
  const O = M.organic, P = i => (i - k0) / Math.max(1, n - k0);
  for (let i = k0; i <= n; i++) { const s = spec.cum[i] / spec.L, r = radiusAt(spec, s), p = P(i), q = O ? sm(clamp((p - (1 - O.tipLoose)) / O.tipLoose)) : 0;
    const rho = Math.max(tg.r + M.squeeze * r, 1.7 * spec.bones[Math.min(i, n - 1)]) * (O ? 1 + O.wobble * Math.sin(p * 2 * Math.PI * 1.7 + .6) : 1) + (O ? q * q * O.looseR : 0); out.push([tg.at[0] + rho * Math.cos(th), y, tg.at[1] + rho * Math.sin(th)]);
    if (i < n) { const b = spec.bones[i], pitch = M.pitchK * 2 * r * (O ? 1 - O.tighten * sm(p) : 1) * (1 + (O ? q * O.loosePitch : 0)), a = Math.sqrt(rho * rho + (pitch / (2 * Math.PI)) ** 2), dth = b / a * (1 - (O ? q * O.unwind : 0)); th += dir * dth; y += pitch * dth / (2 * Math.PI) + (O ? q * b * O.lift : 0); } }
  return {k0, helix: O ? relength(out, spec.bones.slice(k0)) : out};   // the organic coil keeps the exact bone lengths
}
export function wrapJoints(spec, tg, {anchor, wl = 0} = {}, M = KRAKEN.motion.wrap) {
  const {k0, helix} = helixJoints(spec, tg, M), approach = spec.cum[k0], start = helix[0], surf = [anchor[0], wl, anchor[1]], dist = len(sub(start, surf));
  const root = [anchor[0], wl - Math.max(0, approach - dist) * .92, anchor[1]];
  let J0 = [root]; for (let i = 0; i < k0; i++) J0.push(add(J0[i], [0, spec.bones[i], 0]));   // a vertical chain from the root, then reach
  J0 = fabrik(J0, spec.bones.slice(0, k0), start, 40);
  return [...J0.slice(0, k0), ...helix];
}

// ---- timeline (pure): [{preset, t0, dur?, target?, point?, anchor?, yaw?}] → the joints at t. Each segment blends from the previous segment's end pose to its own end pose.
export function jointsAt(spec, seq, t, ctx = {}) {
  const at = (seg, u, tt) => segJoints(spec, seg, u, tt, ctx);
  let k = 0; while (k + 1 < seq.length && t >= seq[k + 1].t0) k++;
  const seg = seq[k], M = KRAKEN.motion[seg.preset], dur = seg.dur ?? M.dur ?? 1, u = clamp((t - seg.t0) / dur), e = (EASE[M.ease] ?? EASE.inOut)(u);
  const to = at(seg, 1, t); if (k === 0 || M.loop) return seg.preset === 'idle' || M.loop ? at(seg, 1, t) : to;
  const from = at(seq[k - 1], 1, t);
  if (M.kind === 'wrap' || KRAKEN.motion[seq[k - 1].preset].kind === 'wrap' || M.kind === 'pick') { const lead = M.kind === 'wrap' ? M.tipLead ?? 0 : 0, n = spec.n, lift = M.lift ?? KRAKEN.motion.wrap.lift;
    // tip-leading per-joint blend along a quadratic Bézier lifted by `lift` × sm(i / n) studs at its middle: the arm swings OVER a rail instead of through it
    const B = from.map((p, i) => { const w = sm(clamp((e - lead * (1 - i / n)) / (1 - lead))), c = add(mul(add(p, to[i]), .5), [0, 2 * lift * sm(i / n), 0]);
      return add(add(mul(p, (1 - w) * (1 - w)), mul(c, 2 * w * (1 - w))), mul(to[i], w * w)); });
    return relength(B, spec.bones); }
  // FK → FK: blend the parameters (smooth, keeps the lengths exactly)
  const pf = paramsOf(seq[k - 1]), pt = paramsOf(seg), p = {}; for (const key of Object.keys(pt)) p[key] = lerp(pf[key] ?? pt[key], pt[key], e);
  return fkJoints(spec, p, {anchor: seg.anchor ?? ctx.anchor, yaw: seg.yaw ?? ctx.yaw ?? 0, wl: ctx.wl ?? 0, t});
}
const paramsOf = seg => ({...KRAKEN.motion.rest.to, ...(KRAKEN.motion[seg.preset].to ?? {}), ...(seg.pose ?? {})});
function segJoints(spec, seg, u, t, ctx) {
  const M = KRAKEN.motion[seg.preset], anchor = seg.anchor ?? ctx.anchor, yaw = seg.yaw ?? ctx.yaw ?? 0, wl = ctx.wl ?? 0;
  if (M.kind === 'wrap') return wrapJoints(spec, seg.target, {anchor, wl}, M);
  if (M.kind === 'pick') { const base = fkJoints(spec, {...KRAKEN.motion.idle.to, ...(seg.pose ?? {})}, {anchor, yaw, wl, t}); return fabrik(base, spec.bones, seg.point, 40); }
  return fkJoints(spec, paramsOf(seg), {anchor, yaw, wl, t});
}

// ---- the swept spine (pure): joints → ring centres + frames at `rings` arc samples (centripetal Catmull-Rom through the joints).
// The underside (θ = 0, the sucker side) follows the inside of the bend wherever the arm bends, parallel transport elsewhere.
export function spine(spec, J, rings = KRAKEN.mesh.rings) {
  const n = spec.n, cr = (p0, p1, p2, p3, f) => { const f2 = f * f, f3 = f2 * f; return [0, 1, 2].map(c => .5 * (2 * p1[c] + (-p0[c] + p2[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * f3)); };
  const ext = [sub(mul(J[0], 2), J[1]), ...J, sub(mul(J[n], 2), J[n - 1])], C = [], S = [];
  for (let r = 0; r < rings; r++) { const s = r / (rings - 1), a = s * spec.L; let i = 0; while (i < n - 1 && a > spec.cum[i + 1]) i++; const f = clamp((a - spec.cum[i]) / spec.bones[i]);
    C.push(cr(ext[i], ext[i + 1], ext[i + 2], ext[i + 3], f)); S.push(s); }
  const Tn = C.map((_, r) => nrm(sub(C[Math.min(rings - 1, r + 1)], C[Math.max(0, r - 1)])));
  // curvature direction (smoothed) and strength
  const K = C.map((_, r) => { const a = C[Math.max(0, r - 3)], b = C[r], c = C[Math.min(rings - 1, r + 3)], k = sub(add(a, c), mul(b, 2)); return k; });
  const Ks = K.map((_, r) => { let s = [0, 0, 0]; for (let q = -8; q <= 8; q++) s = add(s, K[clamp(r + q, 0, rings - 1)]); return s; });
  const F = []; let N0 = null;
  { const k = Ks.find(v => len(v) > 1e-4) ?? [1, 0, 0]; N0 = nrm(sub(k, mul(Tn[0], dot(k, Tn[0])))); if (!isFinite(N0[0])) N0 = [1, 0, 0]; }
  let Nn = N0;
  for (let r = 0; r < rings; r++) {
    if (r) { const t0 = Tn[r - 1], t1 = Tn[r], ax = cross(t0, t1), s = len(ax); if (s > 1e-7) Nn = nrm(rot(Nn, nrm(ax), Math.atan2(s, dot(t0, t1)))); }
    Nn = nrm(sub(Nn, mul(Tn[r], dot(Nn, Tn[r]))));
    const kd = sub(Ks[r], mul(Tn[r], dot(Ks[r], Tn[r]))), kl = len(kd), w = clamp(kl / (spec.L / rings * .02 + 1e-6)) * .35;
    if (kl > 1e-6) { const tgt = nrm(kd), bl = nrm(add(mul(Nn, 1 - w), mul(tgt, w))); if (isFinite(bl[0])) Nn = nrm(sub(bl, mul(Tn[r], dot(bl, Tn[r])))); }
    F.push({c: C[r], t: Tn[r], n: Nn, b: cross(Tn[r], Nn), s: S[r], r: radiusAt(spec, S[r])}); }
  return F;
}
// local surface point: arc s, angle θ (0 = underside), height h above the skin, tangent offset du (studs) — on a precomputed spine F
export function surfaceAt(spec, F, s, th, h = 0, du = 0) {
  const x = clamp(s + du / spec.L) * (F.length - 1), i = Math.min(F.length - 2, Math.floor(x)), f = x - i, A = F[i], B = F[i + 1], L3 = (a, b) => add(a, mul(sub(b, a), f));
  const c = L3(A.c, B.c), n = nrm(L3(A.n, B.n)), b = nrm(L3(A.b, B.b)), sx = clamp(s + du / spec.L), r = radiusAt(spec, sx) * profileAt(spec, sx, th) + h;
  return add(c, add(mul(n, r * Math.cos(th)), mul(b, r * Math.sin(th))));
}
// sucker layout (pure): two staggered rows at ±rowDeg from the underside, radius k × the local radius, centre spacing gap × the diameter → [{s, th, a}]
export function suckerLayout(spec, o = KRAKEN.suckers) {
  const out = [], D = Math.PI / 180;
  for (let row = 0; row < 2; row++) { let s = o.from + (row ? .5 * 2 * o.k * radiusAt(spec, o.from) * o.gap / spec.L : 0);
    while (s < o.to) { const r = radiusAt(spec, s), a = o.k * r; out.push({s, th: (row ? 1 : -1) * o.rowDeg * D * (1 + .35 * sm(clamp((s - .7) / .3))), a, row}); s += 2 * a * o.gap / spec.L; } }
  return out;
}

// ---- water (pure): where the swept centre line crosses the sea surface; foam rings there; splash events as a pure function of t
export function crossings(F, heightAt, t) {
  const out = []; let prev = null;
  for (let r = 0; r < F.length; r += 2) { const p = F[r].c, d = p[1] - heightAt(p[0], p[2], t);
    if (prev && Math.sign(d) !== Math.sign(prev.d) && prev.d !== 0) { const f = prev.d / (prev.d - d), q = add(prev.p, mul(sub(p, prev.p), f)); out.push({x: q[0], z: q[2], y: heightAt(q[0], q[2], t), r: lerp(prev.R, F[r].r, f), s: lerp(prev.s, F[r].s, f), up: d > 0}); }
    prev = {p, d, R: F[r].r, s: F[r].s}; }
  return out;
}
// splash events live at t: crossings sampled on the absolute grid k × step over the ripple life; a crossing that appears / disappears = entry / exit (strong),
// a crossing whose surface point moves faster than minSpeed = a moving ring. crossAt(τ) → crossings at τ (callers memoise it).
export function splashesAt(crossAt, t, W = KRAKEN.water) {
  const out = [], k1 = Math.ceil(t / W.step), k0 = Math.max(0, Math.ceil((t - W.life) / W.step));
  // the moment a crossing appears (entry) / goes (exit) between grid steps k − 1 and k: 6 bisections, so the ring starts where the arm meets the water
  const when = (c, k, entry) => { let lo = (k - 1) * W.step, hi = k * W.step; const near = tau => crossAt(tau).some(q => Math.hypot(q.x - c.x, q.z - c.z) < Math.max(12, 2.5 * c.r));
    for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (near(m) === entry) hi = m; else lo = m; } return entry ? hi : lo; };
  for (let k = Math.max(1, k0); k <= k1; k++) { const a = crossAt((k - 1) * W.step), b = crossAt(k * W.step), used = new Set();
    for (const c of b) { let best = null, bd = 1e9; a.forEach((q, j) => { const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < bd && !used.has(j)) { bd = d; best = j; } });
      const match = best != null && bd < Math.max(12, 2.5 * c.r); if (match) used.add(best);
      const sp = match ? bd / W.step + Math.abs(a[best].s - c.s) * 300 / W.step : 0;
      if (!match) out.push({x: c.x, z: c.z, t0: when(c, k, true), strength: W.entry * clamp(c.r / 8, .5, 2.2), kind: 'entry', r: c.r});
      else if (sp > W.minSpeed) out.push({x: c.x, z: c.z, t0: k * W.step, strength: clamp(sp / 40, .25, 1.4) * clamp(c.r / 8, .5, 2), kind: 'move', r: c.r}); }
    a.forEach((q, j) => { if (!used.has(j)) out.push({x: q.x, z: q.z, t0: when(q, k, false), strength: W.entry * clamp(q.r / 8, .5, 2.2), kind: 'exit', r: q.r}); }); }
  return out.filter(e => e.t0 < t);
}

// ---- eye (pure): state at t from a list of [{t0, open (0..1), look: [x, y, z] | null}] keys + blinks [{t0, dur}]
export function eyeState(keys, blinks, t) {
  let k = 0; while (k + 1 < keys.length && t >= keys[k + 1].t0) k++; const a = keys[k], b = keys[k + 1];
  const f = b ? sm(clamp((t - a.t0) / Math.max(.01, (b.t0 - a.t0) * .5))) : 0, open = b ? lerp(a.open, b.open, f) : a.open;
  let bl = 0; for (const q of blinks) { const u = (t - q.t0) / q.dur; if (u > 0 && u < 1) bl = Math.max(bl, Math.sin(Math.PI * u)); }
  return {open: open * (1 - bl), look: (b && f > .5 ? b.look : a.look) ?? null};
}

// ---- render part (three) ---------------------------------------------------------------------------------------------------------------------------
function noiseCanvas(size, seed, oct = 5) {   // tileable value noise (wrapping lattice) → Float32Array size²
  const out = new Float32Array(size * size); let amp = 1, tot = 0; const R = (x, y, f) => { const h = Math.sin(((x % f) + f) % f * 127.1 + (((y % f) + f) % f) * 311.7 + seed * 74.7) * 43758.5453; return h - Math.floor(h); };
  for (let o = 0; o < oct; o++) { const f = 4 << o; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * f, v = y / size * f, i = Math.floor(u), j = Math.floor(v), a = sm(u - i), b = sm(v - j);
    out[y * size + x] += amp * lerp(lerp(R(i, j, f), R(i + 1, j, f), a), lerp(R(i, j + 1, f), R(i + 1, j + 1, f), a), b); } tot += amp; amp *= .55; }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out; }
function skinNormalMap(T, size = 512) {   // wrinkles (ridges ACROSS the arm: canvas x = along the arm) + pores, tileable
  const n = noiseCanvas(size, 3, 6), w = noiseCanvas(size, 9, 4), h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, ridge = Math.abs(Math.sin((x / size * 14 + w[i] * 2.4) * Math.PI)); h[i] = .55 * n[i] + .45 * (1 - ridge) * (.6 + .4 * w[i]); }
  const c = document.createElement('canvas'); c.width = c.height = size; const x2 = c.getContext('2d'), img = x2.createImageData(size, size), H = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * 6, dy = (H(x, y + 1) - H(x, y - 1)) * 6, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    img.data[i] = (-dx / l * .5 + .5) * 255; img.data[i + 1] = (-dy / l * .5 + .5) * 255; img.data[i + 2] = (1 / l * .5 + .5) * 255; img.data[i + 3] = 255; }
  x2.putImageData(img, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; }
function eyeTextures(T, E, size = 1024) {   // equirect on a sphere whose pole looks down +z (X = horizontal, Y = vertical near the pole): iris disc + horizontal bar pupil
  const c = document.createElement('canvas'), e = document.createElement('canvas'); c.width = e.width = size; c.height = e.height = size / 2;
  const x = c.getContext('2d'), xe = e.getContext('2d'), img = x.createImageData(size, size / 2), ime = xe.createImageData(size, size / 2), H = size / 2;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], sc = hex(E.sclera), fl = hex(E.fleck), ir = hex(E.iris), ir2 = hex(E.iris2), nz = noiseCanvas(256, 5, 5), fib = noiseCanvas(256, 17, 3);
  for (let py = 0; py < H; py++) for (let px = 0; px < size; px++) { const al = (py + .5) / H * Math.PI, az = (px + .5) / size * 2 * Math.PI, X = -al * Math.cos(az), Y = -al * Math.sin(az), i = (py * size + px) * 4;
    const ri = E.irisAlpha, rr = al / ri, n0 = nz[(py % 256) * 256 + (px % 256)];
    // outside the iris: dark plum-bronze, mottled, bronze flecks toward the iris (no white)
    const fk = sm(clamp(1 - (rr - 1) / .7)) * clamp((n0 - .45) * 3); let col = sc.map((c0, k) => lerp(c0 * (.75 + .5 * n0), fl[k], .55 * fk)), em = [0, 0, 0];
    if (rr < 1.04) { const f = fib[(Math.floor(az / (2 * Math.PI) * 256 * 3) % 256) * 256 + Math.floor(clamp(rr) * 255)], f2 = fib[(Math.floor(az / (2 * Math.PI) * 256 * 9) % 256) * 256 + Math.floor(clamp(rr) * 200)];
      const fibre = .55 + .45 * f * (.6 + .4 * f2), limb = sm(clamp((rr - .82) / .2)), m = sm(clamp((1.04 - rr) / .05)), base = ir.map((c0, k) => lerp(c0, ir2[k], sm(clamp(1 - rr * 1.2)) * .8) * fibre);
      col = col.map((c0, k) => lerp(c0, lerp(base[k], base[k] * .3, limb), m)); const g = (1 - limb * .85) * fibre * m; em = base.map(c0 => c0 * g); }
    const L = E.pupilH * ri, pw = E.pupilW * ri * (1 - .55 * (X / L) ** 4) + .012, inP = Math.abs(X) < L && Math.abs(Y) < Math.max(0, pw);   // horizontal bar, rounded ends
    if (inP) { col = [5, 3, 4]; em = [0, 0, 0]; }
    img.data.set([...col.map(v => clamp(v, 0, 255)), 255], i); ime.data.set([...em.map(v => clamp(v, 0, 255)), 255], i); }
  x.putImageData(img, 0, 0); xe.putImageData(ime, 0, 0); const m = new T.CanvasTexture(c), me = new T.CanvasTexture(e); m.colorSpace = me.colorSpace = T.SRGBColorSpace; m.anisotropy = me.anisotropy = 8; return {map: m, emissive: me}; }

export function createKraken(T, {arm, patch = m => m, opts = {}} = {}) {
  const spec = armSpec(arm, opts.scale), K = KRAKEN, group = new T.Group(); group.name = 'kraken';
  const nmap = skinNormalMap(T), C = h => new T.Color(h);
  const skin = patch(new T.MeshPhysicalMaterial({vertexColors: true, roughness: K.skin.roughness, metalness: 0, clearcoat: K.skin.clearcoat, clearcoatRoughness: K.skin.clearcoatRoughness, sheen: K.skin.sheen, sheenRoughness: K.skin.sheenRoughness, sheenColor: C(K.skin.sheenColor),
    normalMap: nmap, normalScale: new T.Vector2(K.skin.normalScale, K.skin.normalScale), envMapIntensity: K.skin.envMapIntensity, specularIntensity: K.skin.specularIntensity}));
  const suckMat = patch(new T.MeshPhysicalMaterial({vertexColors: true, roughness: K.suckers.roughness, clearcoat: K.suckers.clearcoat, clearcoatRoughness: .14, specularIntensity: K.suckers.specularIntensity, envMapIntensity: K.suckers.envMapIntensity}));
  // KRAKEN-1d water sheeting: a thin wet film over the skin (same vertices) whose opacity = how recently that ring left the water (set per frame,
  // fades over KRAKEN.water.wetFade s); the alpha map = streaks along the arm with drip heads, sliding down toward the water at dripSpeed
  const streakTex = (() => { const W = 1024, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 420; k++) { const y0 = rnd() * H, x0 = rnd() * W, l = 40 + rnd() * 260, w = .6 + rnd() * 2.2, a = .35 + rnd() * .65, g = x.createLinearGradient(x0, 0, x0 + l, 0);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.85, `rgba(255,255,255,${a * .5})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g;
      for (const dx of [0, -W, W]) { x.fillRect(x0 + dx, y0 - w / 2, l, w); x.beginPath(); x.ellipse(x0 + dx + 1.5, y0, w * 1.6, w * 1.3, 0, 0, 2 * Math.PI); x.fillStyle = `rgba(255,255,255,${Math.min(1, a * 1.3)})`; x.fill(); x.fillStyle = g; } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
  const wetMat = patch(new T.MeshPhysicalMaterial({color: '#1c1015', vertexColors: true, transparent: true, roughness: .05, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, specularIntensity: 1, envMapIntensity: .7,
    alphaMap: streakTex, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}));
  const tents = [];
  function tentacle(name = 'arm') {
    const RN = K.mesh.rings, SG = K.mesh.seg, nv = RN * (SG + 1), pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [];
    // u = arc in local radii (square texels), v = around
    const ucum = [0]; for (let r = 1; r < RN; r++) { const s = r / (RN - 1); ucum.push(ucum[r - 1] + spec.L / (RN - 1) / radiusAt(spec, s)); }
    const top = C(K.skin.top), flank = C(K.skin.flank), under = C(K.skin.under), tip = C(K.skin.tip), mott = noiseCanvas(128, 11, 4), tmp = new T.Color();
    for (let r = 0; r < RN; r++) for (let k = 0; k <= SG; k++) { const i = r * (SG + 1) + k, th = k / SG * 2 * Math.PI, s = r / (RN - 1), cu = Math.cos(th);
      uv[i * 2] = ucum[r] * 6 / (2 * Math.PI) / 6; uv[i * 2 + 1] = k / SG * 1.5;
      const wu = sm(clamp((cu - .2) / .7)), wt = sm(clamp((-cu + .1) / .9)); tmp.copy(flank).lerp(top, wt).lerp(under, wu).lerp(tip, sm(clamp((s - .8) / .2)) * .5 * (1 - wu));
      const m = mott[(Math.floor(ucum[r] * 3) % 128) * 128 + (k % SG) * 128 / SG | 0], mk = 1 + K.skin.mottle * (m - .5) * 2 * (1 - .6 * wu); col.set([tmp.r * mk, tmp.g * mk, tmp.b * mk], i * 3); }
    for (let r = 0; r < RN - 1; r++) for (let k = 0; k < SG; k++) { const a = r * (SG + 1) + k, b = a + SG + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    const mesh = new T.Mesh(g, skin); mesh.frustumCulled = false; mesh.name = name; group.add(mesh);
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nv * 3), 3));
    const wcol = new Float32Array(nv * 4).fill(1); for (let i = 3; i < wcol.length; i += 4) wcol[i] = 0;
    const wg = new T.BufferGeometry(); wg.setAttribute('position', g.attributes.position); wg.setAttribute('normal', g.attributes.normal); wg.setAttribute('uv', g.attributes.uv); wg.setAttribute('color', new T.BufferAttribute(wcol, 4)); wg.setIndex(g.index);
    const wet = new T.Mesh(wg, wetMat); wet.frustumCulled = false; wet.name = name + '-wet'; wet.renderOrder = 1; group.add(wet);
    // suckers: a lathe cup per sucker (ρ, h in sucker radii), vertices stored as (s, θ, h, du) and swept with the arm
    const lay = suckerLayout(spec), PR = [[1.14, -.22], [1.1, .02], [1.05, .22], [1.0, .37], [.95, .48], [.88, .55], [.8, .565], [.72, .53], [.65, .45], [.58, .33], [.48, .2], [.36, .12], [.22, .085], [0, .075]], SS = K.suckers.seg, per = PR.length * SS;   // round cup: flared base, raised rounded rim, deep darker cup
    const sp = new Float32Array(lay.length * per * 3), sc = new Float32Array(lay.length * per * 3), prm = new Float32Array(lay.length * per * 4), sidx = [], rim = C(K.suckers.colour), cup = C(K.suckers.cup);
    lay.forEach((q, j) => { const R = radiusAt(spec, q.s), pf = profileAt(spec, q.s, q.th);
      for (let a = 0; a < PR.length; a++) for (let b = 0; b < SS; b++) { const v = j * per + a * SS + b, ang = b / SS * 2 * Math.PI, rho = PR[a][0] * q.a, du = rho * Math.cos(ang), dv = rho * Math.sin(ang);
        prm.set([q.s, q.th + dv / (R * pf), PR[a][1] * q.a * K.suckers.h * 2, du], v * 4); tmp.copy(rim).lerp(cup, sm(clamp((.74 - PR[a][0]) / .4))).multiplyScalar(PR[a][0] > .74 ? 1 + .12 * sm(clamp((PR[a][1] - .3) / .25)) : 1); sc.set([tmp.r, tmp.g, tmp.b], v * 3); }
      for (let a = 0; a < PR.length - 1; a++) for (let b = 0; b < SS; b++) { const p = j * per + a * SS, b1 = (b + 1) % SS; sidx.push(p + b, p + SS + b, p + b1, p + b1, p + SS + b, p + SS + b1); } });
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); sg.setAttribute('color', new T.BufferAttribute(sc, 3)); sg.setIndex(sidx);
    const smesh = new T.Mesh(sg, suckMat); smesh.frustumCulled = false; smesh.name = name + '-suckers'; group.add(smesh);
    let F = null; const pf = [];   // profile cache per ring × seg
    for (let r = 0; r < RN; r++) for (let k = 0; k <= SG; k++) pf.push(profileAt(spec, r / (RN - 1), k / SG * 2 * Math.PI));
    const api = {name, mesh, suckers: smesh, spec, count: lay.length,
      set(J) { F = spine(spec, J, RN); for (let r = 0; r < RN; r++) { const f = F[r]; for (let k = 0; k <= SG; k++) { const th = k / SG * 2 * Math.PI, rr = f.r * pf[r * (SG + 1) + k], c = Math.cos(th), s = Math.sin(th), i = (r * (SG + 1) + k) * 3;
            pos[i] = f.c[0] + (f.n[0] * c + f.b[0] * s) * rr; pos[i + 1] = f.c[1] + (f.n[1] * c + f.b[1] * s) * rr; pos[i + 2] = f.c[2] + (f.n[2] * c + f.b[2] * s) * rr; } }
        g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
        { const N = g.attributes.normal.array; for (let r = 0; r < RN; r++) { const a0 = r * (SG + 1) * 3, a1 = (r * (SG + 1) + SG) * 3; for (let c = 0; c < 3; c++) { const v = (N[a0 + c] + N[a1 + c]) / 2; N[a0 + c] = N[a1 + c] = v; } } g.attributes.normal.needsUpdate = true; }   // weld the seam normals (no visible seam)
        for (let v = 0; v < sp.length / 3; v++) { const p = surfaceAt(spec, F, prm[v * 4], prm[v * 4 + 1], prm[v * 4 + 2], prm[v * 4 + 3]); sp[v * 3] = p[0]; sp[v * 3 + 1] = p[1]; sp[v * 3 + 2] = p[2]; }
        sg.attributes.position.needsUpdate = true; sg.computeVertexNormals(); sg.computeBoundingSphere(); return F; },
      // wetness per ring (RN values 0..1, 1 = just out of the water) + the clock for the drips
      wet, rings: RN, setWet(W, t = 0) { for (let r = 0; r < RN; r++) { const a = clamp(W[r] ?? 0) * K.water.wetA; for (let k = 0; k <= SG; k++) wcol[(r * (SG + 1) + k) * 4 + 3] = a; } wg.attributes.color.needsUpdate = true; streakTex.offset.x = t * K.water.dripSpeed; wet.visible = W.some(v => v > .01); },
      spine: () => F,
      pose(J, rings = 160) { F = spine(spec, J, rings); return F; },   // the swept centre line only (no mesh): gates, solves; call set(J) before drawing
      samples(step = 3) { const out = []; if (!F) return out; for (let r = 0; r < F.length; r += step) out.push({p: F[r].c, r: F[r].r * 1.12, s: F[r].s}); return out; }};
    tents.push(api); return api; }

  // ---- the eye: wet sclera + glowing amber iris + slit pupil (texture), two skin lids (blink), a skin mound around it; the ball turns to look
  function eye() {
    const E = K.eye, g = new T.Group(), tx = eyeTextures(T, E), ball = new T.SphereGeometry(E.r, 96, 64); ball.rotateX(Math.PI / 2);   // pole → +z (the iris looks down +z)
    const em = patch(new T.MeshPhysicalMaterial({map: tx.map, emissiveMap: tx.emissive, emissive: C('#ffffff'), emissiveIntensity: E.irisHDR, roughness: .2, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1}));   // the clearcoat = the wet cornea (sun highlight)
    const bm = new T.Mesh(ball, em), pivot = new T.Group(); pivot.add(bm); g.add(pivot);
    // skin parts (vertex colour = the skin's top / flank albedo, the shared wet skin material + wrinkle normal map)
    const tint = (geo, hex, k = 1) => { const c = C(hex), a = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([c.r * k, c.g * k, c.b * k], i); geo.setAttribute('color', new T.BufferAttribute(a, 3)); return geo; };
    // lids: skin caps (top + bottom) that tuck into the turret wall when open and meet over the eye in a blink
    const lidG = tint(new T.SphereGeometry(E.r * 1.05, 112, 28, 0, 2 * Math.PI, 0, Math.PI / 2), K.skin.flank), up = new T.Mesh(lidG, skin), lo = new T.Mesh(lidG, skin); lo.rotation.x = Math.PI;
    const pu = new T.Group(), pl = new T.Group(); pu.add(up); pl.add(lo); g.add(pu, pl);
    // the turret: a raised ring of skin round the eye (lathe about the view axis) with concentric wrinkle folds, its back half sinking into the head mound
    const PRf = [[3.0, -2.4], [2.85, -1.7], [2.5, -1.05], [2.05, -.52], [1.62, -.1], [1.32, .2], [1.15, .38], [1.08, .44], [1.01, .37], [.97, .2]];
    const prof = []; for (let k = 0; k < 60; k++) { const f = k / 59 * (PRf.length - 1), i = Math.min(PRf.length - 2, Math.floor(f)), u = f - i; prof.push(new T.Vector2(lerp(PRf[i][0], PRf[i + 1][0], u) * E.r, lerp(PRf[i][1], PRf[i + 1][1], u) * E.r)); }
    const tg = new T.LatheGeometry(prof, 160); tg.rotateX(Math.PI / 2);
    { const P = tg.attributes.position, U = tg.attributes.uv; for (let i = 0; i < P.count; i++) { const v = U.getY(i), az = U.getX(i) * 2 * Math.PI, fold = 1 + .045 * Math.sin(v * 46 + 2.5 * Math.sin(az * 5 + v * 9)) * sm(clamp((.92 - v) / .2));
        P.setX(i, P.getX(i) * fold); P.setY(i, P.getY(i) * fold); U.setXY(i, U.getX(i) * 6, v * 2); } tg.computeVertexNormals(); }
    const turret = new T.Mesh(tint(tg, K.skin.top), skin); g.add(turret);
    const mound = new T.Mesh(tint(new T.SphereGeometry(E.r, 96, 48), K.skin.top, .9), skin); mound.scale.set(...E.mound); mound.position.set(0, -E.r * .55, -E.r * 1.5);
    g.add(mound); group.add(g);
    const D = Math.PI / 180;
    return {group: g, ball: bm, mat: em,
      set({open = 1, look = null}) {   // open 1 = lids back (upper lidOpen°, lower lidLow°), 0 = closed; look = a world point (clamped to lookMax)
        pu.rotation.x = -open * E.lidOpen * D; pl.rotation.x = open * E.lidLow * D;
        if (look) { g.updateMatrixWorld(true); const p = g.worldToLocal(new T.Vector3(...look)).normalize(), yaw = clamp(Math.atan2(p.x, p.z), -E.lookMax * D, E.lookMax * D), pit = clamp(Math.asin(clamp(p.y, -1, 1)), -E.lookMax * D, E.lookMax * D); pivot.rotation.set(-pit, yaw, 0, 'YXZ'); }
        else pivot.rotation.set(0, 0, 0); }};
  }

  // ---- foam rings at the contact (one instanced ring per crossing, lies on the water, opacity = KRAKEN.water.foamA)
  // KRAKEN-1d contact foam: broken, patchy lace round the arm (alpha in the grey channels), uneven noisy edge, thicker on the lee side (+u of the texture),
  // a few torn-off flecks beyond the edge; the instance is turned so +u points down-wind (KRAKEN.water.leeDeg, world heading)
  const foamTex = (() => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S), n1 = noiseCanvas(S, 21, 5), n2 = noiseCanvas(S, 47, 3), n3 = noiseCanvas(64, 5, 3);
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) { const u = (xx + .5) / S * 2 - 1, v = (y + .5) / S * 2 - 1, r = Math.hypot(u, v), th = Math.atan2(v, u), i = (y * S + xx) * 4;
      const ang = n3[(Math.floor((th / (2 * Math.PI) + .5) * 63.99)) * 1 % 64 * 64 + 7], lee = Math.pow(Math.max(0, Math.cos(th)), 1.5), r0 = .4, outer = r0 + (.2 + .42 * lee) * (.65 + .7 * ang) + .05 * (n2[y * S + xx] - .5);
      const fall = r < r0 - .02 ? 0 : 1 - sm(clamp((r - r0) / Math.max(.02, outer - r0))), lace = clamp((n1[y * S + xx] - .36) * 2.6), fine = clamp((n2[y * S + xx] - .42) * 3);
      let a = fall * (.6 + .4 * lace) * (.65 + .35 * fine) * sm(clamp((r - r0 + .02) / .05));
      if (r >= outer && r < outer + .22) a = Math.max(a, clamp((n1[((y * 7) % S) * S + (xx * 7) % S] - .74) * 5) * (1 - (r - outer) / .22) * (.5 + .5 * lee));   // flecks
      const g = Math.round(clamp(a) * 255); im.data.set([g, g, g, 255], i); }
    x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); return t; })();
  const foamMat = patch(new T.MeshStandardMaterial({color: '#eef0ec', roughness: .85, transparent: true, alphaMap: foamTex, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4}));
  const foam = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), foamMat, 16); foam.count = 0; foam.frustumCulled = false; foam.renderOrder = 2; group.add(foam);
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _y = new T.Vector3(0, 1, 0);
  function setFoam(list, normalAt, t, leeDeg = K.water.leeDeg) { foam.count = Math.min(16, list.length);
    list.slice(0, 16).forEach((c, i) => { const n = normalAt ? normalAt(c.x, c.z, t) : [0, 1, 0], R = c.r / .4 * (1 + .12 * Math.sin(t * 1.3 + i)), ph = (leeDeg - 90 + 14 * Math.sin(t * .7 + i * 2.1)) * Math.PI / 180;
      _q.setFromUnitVectors(_y, new T.Vector3(...n)).multiply(new T.Quaternion().setFromAxisAngle(_y, ph));
      _m.compose(new T.Vector3(c.x, c.y + .12, c.z), _q, new T.Vector3(R, 1, R)); foam.setMatrixAt(i, _m); });
    foam.instanceMatrix.needsUpdate = true; }
  return {group, spec, tentacle, eye, setFoam, foam, materials: {skin, suckMat, foamMat, wetMat}, tents};
}
