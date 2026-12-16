// parts/ocean.js — SEA-1 OCEAN KIT (owner-approved opt-in engine piece, 2026-12-04; spec `ocean: {...}`; picture lock stories/sea-rope).
// One open sea as data + pure maths + one shader mesh:
//   · waves  = a sum of Gerstner waves (calm swell + chop), presets OCEAN.seas. Pure heightAt(x, z, t) / normalAt / floatPose (the SAME formula the
//              vertex shader uses: the mesh, the ships, the fleet and the kraken all float on one wave height). Gravity G studs/s² (kid scale).
//   · look   = muted near-real water (V1: grey-green → deep teal; colour comes from the creature + lanterns), fresnel sky reflection, crest foam
//              (Gerstner Jacobian), wakes (Kelvin V behind moving ships), spray at hull contact points (pure sprayParticles), a horizon fog wall that
//              hides the far edge (FOG location). Light presets as data (OCEAN.lights: dusk · night · morning); lanterns reflect on the water.
//   · under  = picture-lock F10: below the surface every material takes deep-blue fog, light shafts + marine snow, the surface seen from underneath
//              (Snell window / total internal reflection), hulls as dark shapes. The medium is decided PER PIXEL at the camera's near plane, so the
//              crossing shows a moving waterline (meniscus) and never pops.
//   · swirl  = the turning-water field for F11 (`swirl {at, strength 0..1, radius}`): a rotating flow warps the wave field + spiral foam; pure swirlAt.
//              HOOK for the later whirlpool funnel: `funnel {at, radius, depth}` (placeholder Gaussian dip in heightAt + the shader; depth 0 = off).
//   · perf   = one polar mesh around the camera (geometric ring spacing = distance LOD, chop fades past lod[0]), ≈ 62k vertices; normals per pixel.
// Pure part (no three): OCEAN, waveSet, oceanState → {heightAt, normalAt, floatPose, swirlAt, dispAt}, sprayParticles, underAt, polarRings.
// Render part: createOcean(T, scene, renderer, spec, {base}) → {state, mesh, sky, update(t, camera), patch(material), setLanterns, setShips, ...}.

export const G = 35;   // studs/s² (≈ 9.8 m/s² at 0.28 m/stud)
export const OCEAN = {
  seas: {
    calm: {waves: [
      {dir: 20, L: 120, A: .85, s: .55}, {dir: -18, L: 74, A: .5, s: .6}, {dir: 52, L: 41, A: .26, s: .6},
      {dir: -61, L: 16.3, A: .11, s: .7, chop: true}, {dir: 27, L: 10.7, A: .06, s: .7, chop: true}, {dir: 109, L: 6.1, A: .035, s: .6, chop: true}],
      foam: [.24, .31], ripple: .55, resid: .85},
    swell: {waves: [
      {dir: 15, L: 140, A: 1.5, s: .7}, {dir: -22, L: 80, A: .8, s: .7}, {dir: 48, L: 45, A: .38, s: .7},
      {dir: -64, L: 18.1, A: .16, s: .75, chop: true}, {dir: 31, L: 11.3, A: .08, s: .75, chop: true}, {dir: 112, L: 6.7, A: .045, s: .7, chop: true}],
      foam: [.24, .35], ripple: .7, resid: .9},
  },
  // light presets (data): sun / moon key, ambient, sky (HDRI file in assets/hdri or a gradient), fog wall, water colours, underwater, lanterns
  lights: {
    dusk: {key: {az: 248, el: 7, color: '#ffae72', I: 2.8, disc: .9994, discK: 6, glow: .7}, amb: '#97a3bb', ambI: 1.25, ground: '#4a4f52',
      sky: {hdri: null, top: '#2f4a7d', hor: '#f0a878', tint: '#ffffff', clouds: {cover: .62, scale: 1.5, lit: 1, alpha: .95, color: '#5e5f78'}},
      fog: {color: '#b9a194', near: 170, far: 820, top: .085}, water: {deep: '#24474a', scatter: '#6a8c7e', foam: '#eceee8', amb: 1.5, refl: .8},
      under: {color: '#3a5a5f', far: 50, shafts: .9}, lantern: .3, ev: 0},
    night: {key: {az: 150, el: 24, color: '#c3d3ff', I: 1.5, disc: .99955, discK: 9, glow: .35, moon: true}, amb: '#6a80ad', ambI: 1.15, ground: '#22303e',
      sky: {hdri: null, top: '#0f1e44', hor: '#6a84ad', tint: '#ffffff', stars: 1, clouds: {cover: .45, scale: 1.1, lit: .8, alpha: .85, color: '#33425f'}}, fog: {color: '#5f789f', near: 160, far: 760, top: .09},
      water: {deep: '#122630', scatter: '#6a8a92', foam: '#b9c3cf', amb: 1.05, refl: .85, spec: .5}, under: {color: '#2b414d', far: 44, shafts: .55}, lantern: 1.6, ev: 0},
    morning: {key: {az: 112, el: 19, color: '#ffe6c6', I: 3.2, disc: .9995, discK: 4, glow: .35}, amb: '#a7b8c8', ambI: 1.3, ground: '#5d6660',
      sky: {hdri: null, top: '#6a90c0', hor: '#dcdfd6', tint: '#ffffff', clouds: {cover: .5, scale: 1.3, lit: .55, alpha: .9, color: '#aab2bc'}},
      fog: {color: '#c6cdc8', near: 140, far: 700, top: .08}, water: {deep: '#264b4e', scatter: '#719283', foam: '#f1f2ee', amb: 1.45, refl: .8},
      under: {color: '#3b6066', far: 56, shafts: 1.0}, lantern: .3, ev: 0},
  },
  swirl: {omega: .35, radius: 90, period: 4},   // strength 1 → .35 rad/s at the centre, falling off as 1 / (1 + (r / radius)²); flow-map period (s)
  lod: [260, 620], mesh: {rings: 161, sectors: 384, a: 6.25, b: .04}, maxWaves: 8, maxLanterns: 24, maxWakes: 24, maxSplash: 32,
  // SEA-1b TOP-DOWN LOOK (water shows what it SEES): wind-aligned detail normal layers (one procedural tiling bake, sampled 3×: tile studs, angle off the
  // wind °, steepness = slope amplitude, speed × the dominant wave's phase speed), a stylised reflectance floor, GGX glints (roughness + the slope
  // variance the footprint filters away = Toksvig), crest / trough ramp, foam from folding remembered over ~2 s, hull contact / shadow / reflection.
  detail: {n: 256, comps: 120, layers: [{tile: 27, ang: 11, steep: .11, speed: .45}, {tile: 9.5, ang: -17, steep: .085, speed: .5}, {tile: 3.3, ang: 4, steep: .06, speed: .55}]},
  look: {sat: .55, glintFoot: .35, reflMin: .17, rough: .07, lanRough: .16, crest: 1, foamMemory: [0, .5, 1.05, 1.7], foamFade: 1.15},
  // SEA-1d CORE TRANSPLANT (opt-in spec `fft: {bake}`): shading detail = a baked Tessendorf FFT ocean (scripts/v2/ocean-bake.py, looping, tiling) sampled at
  // two scales + rotations (anti-tiling), modulated by low-frequency world masks (slicks, gusts, windrows; studs, slow drift). Fine detail (scale B) only
  // inside the sun / moon / lantern glint path; elsewhere `outside`. Geometry, heightAt, floating, wakes, ripples, calm zone are untouched.
  fft: {tiles: [{size: 151, ang: 0, t: 0}, {size: 57.3, ang: 23, t: .37}], slick: 560, gust: 330, row: [1400, 90], drift: [.6, .25], outside: .3, rows: .35,
    path: [.93, .995], lanPath: [.9, .99], cap: [.8, .97], kA: .5, kB: .35, lanReach: 45, hullReach: 18},
  // SEA-1d muted Volze water (opt-in `look.palette`): deep navy-teal; nights dark (lanterns + moon carry the light)
  // SHIP-1b look notes (opt-in spec `look.sea1e: true` or overrides): cool reflected clouds, soft fog band melting into the sky, streaky wind-aligned whitecaps
  sea1e: {coolClouds: .85, fogSoft: 1, fogSky: .8, streaks: 1},
  palettes: {volze: {dusk: {deep: '#132a35', scatter: '#3d5e63', foam: '#d9dcd6'}, night: {deep: '#08131b', scatter: '#24404a', foam: '#8f9aa6', amb: .8},
    morning: {deep: '#1a3540', scatter: '#4b6d6c', foam: '#e8e9e4'}}},
  ripple: {life: 5, speed: 2.6, speedK: .8},   // splash rings: front speed studs/s (+ speedK × strength), life s
  calm: {k: .3},                               // calm zone: wave amplitude × k inside (smooth edge from .6 radius to the radius)
};

// ---------- pure maths ----------
// SEA-1c: chop phases are hashed random (no shared crest line from above), directions spread ~170°, wavelengths at non-integer ratios
export function waveSet(sea = 'calm') {
  const S = typeof sea === 'string' ? OCEAN.seas[sea] : sea, N = S.waves.length;
  return S.waves.map((w, i) => { const a = w.dir * Math.PI / 180, k = 2 * Math.PI / w.L;
    return {dx: Math.cos(a), dz: Math.sin(a), k, A: w.A, Q: w.s / (k * N), w: Math.sqrt(G * k), ph: w.chop ? hash(i * 6.77 + 2.9) * 2 * Math.PI : ((i * 2.3999632) % (2 * Math.PI)), chop: !!w.chop}; });
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the swirl warp: the wave field is sampled at p rotated about the centre by θ(r) = ω(r) · τ. A FLOW MAP with two phases (period OCEAN.swirl.period,
// half a period apart, triangle weights) keeps τ within ±period/2, so the turning never winds the waves up (bounded shear: heightAt stays invertible).
export function swirlPhases(o, t) {
  const P = OCEAN.swirl.period, a = ((((t - (o.swirl?.t0 ?? 0)) % P) + P) % P), b = (a + P / 2) % P;
  return [[a - P / 2, 1 - Math.abs(a / (P / 2) - 1)], [b - P / 2, 1 - Math.abs(b / (P / 2) - 1)]];
}
export function warp(o, x, z, tau) {
  const S = o.swirl; if (!S || !(S.strength > 0)) return [x, z];
  const dx = x - S.at[0], dz = z - S.at[1], r2 = (dx * dx + dz * dz) / (S.radius * S.radius), th = S.strength * OCEAN.swirl.omega * tau / (1 + r2), c = Math.cos(th), s = Math.sin(th);
  return [S.at[0] + c * dx - s * dz, S.at[1] + s * dx + c * dz];
}
// the turning-water flow (studs/s, tangential) at a point: for the fleet / props drifting round (F11)
export function swirlAt(o, x, z) {
  const S = o.swirl; if (!S || !(S.strength > 0)) return [0, 0];
  const dx = x - S.at[0], dz = z - S.at[1], r2 = (dx * dx + dz * dz) / (S.radius * S.radius), w = S.strength * OCEAN.swirl.omega / (1 + r2);
  return [-w * dz, w * dx];   // the same sense as warp (counter-clockwise seen from above with +z down the screen)
}
// SEA-2 opt-in `funnel.shape: 'vortex'` (the WHIRLPOOL preset, parts/whirlpool.js): a free-vortex dip depth · c² / (c² + r²) (core c), tapered to 0 from .55 radius
// to the radius; the default (no shape) stays the SEA-1 Gaussian placeholder. The shader's ocFunnelH is the same formula.
// SEA-2b `shape: 'bowl'` (the WHIRLPOOL v2): depth · (1 - u)^pow with u = (√(r² + c²) - c) / (R - c) clipped to 1: a soft round bottom (core c), steep sloped walls
// (a 15–20° wall at .65–.85 R), flat at the rim R. Same formula as the shader's ocFunnelH.
export function funnelProfile(F, r) { if (F.shape === 'bowl') { const c = F.core ?? F.radius * .12, u = Math.min(1, Math.max(0, (Math.sqrt(r * r + c * c) - c) / (F.radius - c))); return F.depth * Math.pow(1 - u, F.pow ?? 1.6); }
  if (F.shape === 'vortex') { const c = F.core ?? F.radius * .16; return F.depth * c * c / (c * c + r * r) * (1 - smooth(F.radius * .55, F.radius, r)); } return F.depth * Math.exp(-(r * r) / (F.radius * F.radius)); }
export const funnelH = (o, x, z) => { const F = o.funnel; if (!F || !(F.depth > 0)) return 0; return funnelProfile(F, Math.hypot(x - F.at[0], z - F.at[1])); };
export const lodFade = (o, x, z) => 1 - smooth(o.lod[0], o.lod[1], Math.hypot(x - o.centre[0], z - o.centre[1]));
// the calm zone (`calm {at, radius, k}`): every wave's amplitude × calmK (k inside, 1 outside, smooth from .6 radius); the shader uses the same factor
export const calmK = (o, x, z) => { const C = o.calm; if (!C) return 1; const r = Math.hypot(x - C.at[0], z - C.at[1]); return C.k + (1 - C.k) * smooth(C.radius * .6, C.radius, r); };
// displacement of the undisplaced grid point p0 (exactly the vertex shader)
export function dispAt(o, x, z, t) {
  const f = lodFade(o, x, z), ck = calmK(o, x, z), ph = o.swirl?.strength > 0 ? swirlPhases(o, t) : [[0, 1]]; let X = 0, Y = 0, Z = 0;
  for (const [tau, wt] of ph) { if (wt <= 0) continue; const [qx, qz] = warp(o, x, z, tau);
    for (const w of o.W) { const g = (w.chop ? f : 1) * wt * ck, th = w.k * (w.dx * qx + w.dz * qz) - w.w * t + w.ph, c = Math.cos(th), s = Math.sin(th);
      X += g * w.Q * w.dx * c; Z += g * w.Q * w.dz * c; Y += g * w.A * s; } }
  return [X, Y - funnelH(o, x, z), Z];
}
// the surface height at a WORLD point: invert the horizontal displacement (fixed point, contraction since Σ Q k < 1), then the height there
export function heightAt(o, x, z, t, iters = 8) {
  let px = x, pz = z;
  for (let i = 0; i < iters; i++) { const d = dispAt(o, px, pz, t); px = x - d[0]; pz = z - d[2]; }
  return o.level + dispAt(o, px, pz, t)[1];
}
export function normalAt(o, x, z, t, e = .25) {
  const hx = heightAt(o, x + e, z, t) - heightAt(o, x - e, z, t), hz = heightAt(o, x, z + e, t) - heightAt(o, x, z - e, t), n = [-hx / (2 * e), 1, -hz / (2 * e)], l = Math.hypot(...n);
  return n.map(v => v / l);
}
// a floating hull {at: [x, z], yaw (deg), L, B, draft}: waterline height + pitch (bow up +) + roll (port up +) = the least-squares plane through
// 5 × 3 samples of heightAt over the hull footprint (a real hull settles on the mean water under it, not on one point)
export function floatPose(o, ship, t) {
  const y = (ship.yaw ?? 0) * Math.PI / 180, fx = Math.sin(y), fz = Math.cos(y), px = fz, pz = -fx, L = ship.L / 2, B = ship.B / 2, [x, z] = ship.at;
  let sh = 0, su = 0, sv = 0, n = 0, uu = 0, vv = 0;
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const u = i / 2 * L, v = j * B, h = heightAt(o, x + fx * u + px * v, z + fz * u + pz * v, t); sh += h; su += h * u; sv += h * v; uu += u * u; vv += v * v; n++; }
  const pose = {y: sh / n, pitch: Math.atan(su / uu), roll: Math.atan(sv / vv)};
  // SEA-2 opt-in `ship.ride` (whirlpool): on a curved funnel the least-squares plane cuts into the water mid-hull; lift it until no footprint sample is under the sea
  if (ship.ride) { let up = 0; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const u = i / 2 * L, v = j * B, h = heightAt(o, x + fx * u + px * v, z + fz * u + pz * v, t); up = Math.max(up, h - (pose.y + u * su / uu + v * sv / vv)); } up += typeof ship.ride === 'number' ? ship.ride : 0; pose.y += up; pose.lift = up; }   // a numeric ride = an extra margin (studs)
  return pose;
}
// world point of a hull-local point (u forward, v to port, w up from the waterline) under a float pose
export function hullPoint(ship, pose, u, v, w) {
  const y = (ship.yaw ?? 0) * Math.PI / 180, cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch), cr = Math.cos(pose.roll), sr = Math.sin(pose.roll);
  const v1 = v * cr - w * sr, w1 = v * sr + w * cr, u2 = u * cp - w1 * sp, w2 = u * sp + w1 * cp;   // roll about the long axis, then pitch about the beam axis
  const fx = Math.sin(y), fz = Math.cos(y);
  return [ship.at[0] + fx * u2 + fz * v1, pose.y + w2, ship.at[1] + fz * u2 - fx * v1];
}
// the medium at the camera near-plane point along a view ray: 1 = under the surface, 0 = above (the shader's ocUnderAt, smoothed ±.03 studs)
export function underAt(o, p, t) { const d = p[1] - heightAt(o, p[0], p[2], t); return 1 - smooth(-.03, .03, d); }
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// spray at hull contact points (pure): particles born at the waterline where the water moves fast relative to the hull. The hull pose is taken once
// per ship at t (it changes slowly); each particle reads the water at its birth time tb (2 heightAt calls).
export function sprayParticles(o, ships, t, {per = 48, life = .85} = {}) {
  const pos = [], alpha = [];
  ships.forEach((sh, si) => { const pose = sh.pose ?? floatPose(o, sh, t), yr = (sh.yawNow ?? sh.yaw ?? 0) * Math.PI / 180, s2 = {...sh, yaw: sh.yawNow ?? sh.yaw};
    for (let k = 0; k < per; k++) {
      const id = si * 1000 + k, ph = hash(id) * life, tb = t - ((((t - ph) % life) + life) % life), age = t - tb, side = hash(id + .5) < .5 ? 1 : -1, u = (hash(id + .25) * 2 - .6) * sh.L / 2, v = side * sh.B / 2;
      const P = hullPoint(s2, pose, u, v, 0), h = heightAt(o, P[0], P[2], tb, 4), h2 = heightAt(o, P[0], P[2], tb + .05, 4);
      const vr = (h2 - h) / .05 + (sh.speed ?? 0) * Math.max(0, u / (sh.L / 2)) * .8, e = smooth(.45, 1.5, Math.abs(vr)) * (1 - smooth(.3, .9, Math.abs(h - P[1])));
      if (e < .02) continue;
      const ox = Math.cos(yr) * side, oz = -Math.sin(yr) * side, sp = (1.2 + 2.2 * e) * (.6 + .8 * hash(id + .75)), up = (2 + 4.5 * e) * (.5 + hash(id + .6));
      pos.push(P[0] + ox * (.2 + sp * age), h + up * age - G * .35 * age * age, P[2] + oz * (.2 + sp * age)); alpha.push(e * (1 - age / life)); } });
  return {pos, alpha};
}
// tiling ISOTROPIC noise 0..1 (no value-noise grid): seeded white noise blurred (wrap) at three scales, summed, normalised. Pure given blurWrap.
export function isoNoise(n, blurWrap, seed = 11) {
  const out = new Float32Array(n * n), w = [.55, .3, .15], passes = [12, 5, 2];
  for (let o = 0; o < 3; o++) { const h = new Float32Array(n * n); for (let i = 0; i < n * n; i++) h[i] = hash(i * 1.31 + seed * 17.7 + o * 101.3);
    const b = blurWrap(h, n, n, passes[o]); let lo = 1e9, hi = -1e9; for (const v of b) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < n * n; i++) out[i] += w[o] * (b[i] - lo) / (hi - lo || 1); }
  let lo = 1e9, hi = -1e9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < n * n; i++) out[i] = (out[i] - lo) / (hi - lo || 1);
  return out;
}
// ---- SEA-1b detail normals: ONE tiling height field baked in code = a sum of cosines with INTEGER wave vectors (so it tiles exactly), directions
// spread round the wind (cos² weighting, ±60°), amplitudes ∝ k⁻² (a Phillips-like slope spectrum ∝ k⁻¹). Texture u runs along the wind.
// → {sx, sz: slopes ∂h/∂u, ∂h/∂v per tile unit / slopeK (−1…1), lace: 0…1 foam break-up = the same field's cross-wind streaks, slopeK, var: mean slope²}
export function detailBake(n = OCEAN.detail.n, comps = OCEAN.detail.comps, seed = 5) {
  const C = [], seen = new Set(); for (let i = 0; C.length < comps && i < comps * 8; i++) { const q = 4 * Math.pow(8, hash(i * 3.17 + seed)), a = (hash(i * 7.31 + seed + 1) - .5) * 2 * Math.PI / 3;
    let m = Math.round(q * Math.cos(a)), l = Math.round(q * Math.sin(a)); if (m < 1) m = 1; const key = m + ',' + l; if (seen.has(key)) continue; seen.add(key); const k = Math.hypot(m, l), c = m / k;
    C.push({m, l, A: c * Math.sqrt(-2 * Math.log(1 - .98 * hash(i * 2.61 + seed + 3))) / Math.pow(k, 1.6), ph: hash(i * 1.93 + seed + 2) * 2 * Math.PI}); }   // Rayleigh amplitudes: no dominant component, no weave
  const L = []; for (let i = 0; i < 64; i++) { const q = 1.5 * Math.pow(9, hash(i * 5.1 + seed + 9)), a = Math.PI / 2 + (hash(i * 2.7 + seed + 4) - .5) * Math.PI * .7;   // cross-wind wave vectors = streaks along the wind
    const m = Math.round(q * Math.cos(a) * .5), l = Math.round(q * Math.sin(a)); if (!m && !l) continue; L.push({m, l, A: 1 / Math.pow(Math.hypot(m, l), 1.2), ph: hash(i * 4.3 + seed + 6) * 2 * Math.PI}); }
  const N = n * n, sx = new Float32Array(N), sz = new Float32Array(N), lace = new Float32Array(N);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, i = y * n + x; let gx = 0, gz = 0, f = 0;
    for (const c of C) { const th = 2 * Math.PI * (c.m * u + c.l * v) + c.ph, s = Math.sin(th); gx -= c.A * 2 * Math.PI * c.m * s; gz -= c.A * 2 * Math.PI * c.l * s; }
    for (const c of L) f += c.A * Math.cos(2 * Math.PI * (c.m * u + c.l * v) + c.ph);
    sx[i] = gx; sz[i] = gz; lace[i] = f; }
  let mx = 0, vr = 0, lo = 1e9, hi = -1e9; for (let i = 0; i < N; i++) { mx = Math.max(mx, Math.abs(sx[i]), Math.abs(sz[i])); lo = Math.min(lo, lace[i]); hi = Math.max(hi, lace[i]); }
  for (let i = 0; i < N; i++) { sx[i] /= mx; sz[i] /= mx; vr += sx[i] * sx[i] + sz[i] * sz[i]; lace[i] = (lace[i] - lo) / (hi - lo); }
  return {n, sx, sz, lace, slopeK: mx, var: vr / N};
}
// ---- SEA-1b ripples: ANALYTIC + STATELESS. A splash {x, z, t0, strength} adds damped expanding rings in closed form (a wave packet whose front runs
// at speed + speedK × strength, wavelength growing with age = dispersion). Any frame is a pure function of (events, t): shards render in parallel.
// ringSlope → [∂h/∂x, ∂h/∂z] summed over the events (the shader adds the same slope to the normal, so rings bend reflections + glints).
export function ringTerms(e, x, z, t) {
  const a = t - e.t0; if (!(a > 0) || a > OCEAN.ripple.life) return null; const dx = x - e.x, dz = z - e.z, r = Math.hypot(dx, dz), s = e.strength, R = (OCEAN.ripple.speed + OCEAN.ripple.speedK * s) * a;
  if (r > R + 6) return null; const lam = .8 + .9 * s + .35 * a, k = 2 * Math.PI / lam, w = .45 + .35 * s + .3 * a, X = r - R, wb = X > 0 ? w : w * 2.6;
  const env = Math.exp(-(X * X) / (wb * wb)), denv = -2 * X / (wb * wb) * env, amp = s * .16 * Math.exp(-.75 * a) / (1 + .2 * r) * smooth(0, .5, r), c = Math.cos(k * X), sn = Math.sin(k * X);
  return {r, dx, dz, a, R, h: amp * env * c, dh: amp * (denv * c - env * k * sn)};
}
export function ringSlope(events, x, z, t) { let gx = 0, gz = 0; for (const e of events) { const q = ringTerms(e, x, z, t); if (!q || q.r < 1e-6) continue; gx += q.dh * q.dx / q.r; gz += q.dh * q.dz / q.r; } return [gx, gz]; }
// hull bob → splash events, a pure function of t: each ship sheds a ring at its bow and stern once per bob period (period + phase hashed per ship);
// a moving ship's older rings stay where they were shed (centre = position at t − speed × age).
export function autoSplashes(ships, t, {keep = 3} = {}) {
  const out = []; ships.forEach((sh, i) => { if (sh.bob === false) return; const P = 1.7 + .9 * hash(i + .37), ph = hash(i + .71) * P, k1 = Math.floor((t - ph) / P), y = (sh.yawNow ?? sh.yaw ?? 0) * Math.PI / 180, fx = Math.sin(y), fz = Math.cos(y), v = sh.speed ?? 0;
    for (let k = k1; k > k1 - keep; k--) { const t0 = ph + k * P, age = t - t0; if (age < 0 || age > OCEAN.ripple.life) continue;
      for (const end of [1, -1]) { const u = end * (sh.L / 2 + .3), cx = sh.at[0] + fx * (u - v * age), cz = sh.at[1] + fz * (u - v * age);
        out.push({x: cx, z: cz, t0: t0 + (end < 0 ? P / 2 : 0), strength: (sh.bobK ?? .35) * (.75 + .5 * hash(i * 13 + k * 3 + end))}); } } });
  return out.filter(e => e.t0 <= t);
}
// SEA-1d (pure): order items into spatially compact groups of 8 (greedy nearest chain) → {order, groups: [[x, z, radius + reach, count]]}
export function groups8(items, pos, reach) {
  const left = items.map((it, k) => k), order = []; let cur = left.length ? left.shift() : -1;
  while (cur >= 0) { order.push(cur); if (!left.length) break; const p = pos(items[cur]); let bi = 0, bd = 1e18;
    left.forEach((k, j) => { const q = pos(items[k]), d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; bi = j; } }); cur = left.splice(bi, 1)[0]; }
  const out = []; for (let g = 0; g < order.length; g += 8) { const m = order.slice(g, g + 8).map(k => items[k]), c = [0, 0]; m.forEach(it => { const p = pos(it); c[0] += p[0] / m.length; c[1] += p[1] / m.length; });
    out.push([c[0], c[1], Math.max(...m.map(it => { const p = pos(it); return Math.hypot(p[0] - c[0], p[1] - c[1]) + reach(it); })), m.length]); }
  return {order: order.map(k => items[k]), groups: out};
}
// the polar grid: ring radii (geometric spacing = distance LOD)
export const polarRings = (M = OCEAN.mesh) => Array.from({length: M.rings}, (_, i) => M.a * (Math.exp(M.b * i) - 1));
// every splash event live at t: the state's list (spec `splashes` + ocean.splash) and the hull bob of the ships (pure in t)
export const splashEvents = (o, ships, t) => [...(o.splashes ?? []), ...autoSplashes(ships, t)].filter(e => t > e.t0 && t - e.t0 < OCEAN.ripple.life);
export function oceanState(spec = {}) {
  const sea = spec.sea ?? 'calm', S = typeof sea === 'string' ? OCEAN.seas[sea] : sea;
  const o = {W: waveSet(S), sea: S, level: spec.level ?? 0, centre: [0, 0], lod: spec.lod ?? OCEAN.lod, swirl: spec.swirl ? {at: spec.swirl.at ?? [0, 0], strength: spec.swirl.strength ?? 0, radius: spec.swirl.radius ?? OCEAN.swirl.radius, t0: spec.swirl.t0 ?? 0} : null,
    funnel: spec.funnel ? {at: spec.funnel.at ?? [0, 0], radius: spec.funnel.radius ?? 20, depth: spec.funnel.depth ?? 0, shape: spec.funnel.shape, core: spec.funnel.core, pow: spec.funnel.pow} : null,
    calm: spec.calm ? {at: spec.calm.at ?? [0, 0], radius: spec.calm.radius ?? 40, k: spec.calm.k ?? OCEAN.calm.k} : null,
    splashes: (spec.splashes ?? []).map(e => ({x: e.at ? e.at[0] : e.x, z: e.at ? e.at[1] : e.z, t0: e.t0 ?? 0, strength: e.strength ?? 1}))};
  o.ampSum = o.W.reduce((a, w) => a + w.A, 0); o.splashes0 = [...o.splashes];
  return Object.assign(o, {heightAt: (x, z, t) => heightAt(o, x, z, t), ringSlope: (x, z, t, ships = []) => ringSlope(splashEvents(o, ships, t), x, z, t), normalAt: (x, z, t) => normalAt(o, x, z, t), dispAt: (x, z, t) => dispAt(o, x, z, t), floatPose: (sh, t) => floatPose(o, sh, t), swirlAt: (x, z) => swirlAt(o, x, z)});
}

// ---------- GLSL (the same maths) ----------
const GLSL_COMMON = `
#define OC_MAXW ${OCEAN.maxWaves}
uniform vec4 ocW[OC_MAXW]; uniform vec4 ocW2[OC_MAXW]; uniform int ocN; uniform float ocTime; uniform float ocLevel; uniform vec2 ocCentre; uniform vec2 ocLod;
uniform vec4 ocSwirl; uniform vec3 ocSwirlT; uniform vec4 ocFunnel; uniform vec4 ocCalm; uniform float ocNear; uniform vec3 ocFwd; uniform float ocUnderMode;
uniform sampler2D ocRippleU; uniform vec3 ocFogCol; uniform vec3 ocFogP; uniform vec3 ocUnderCol; uniform float ocUnderFar; uniform vec3 ocKeyDir; uniform vec3 ocKeyCol; uniform float ocGlow;
uniform vec4 ocFunnelS; uniform vec4 ocFunnelG; uniform vec4 ocFunnelD; uniform vec4 ocU2; uniform vec3 ocUDeep; uniform vec3 ocUCol;   // SEA-2 opt-in (all 0 = off): whirlpool (S shape, core, arms, - · G glow rgb, - · D dark front, dark k, spin angle, -) · under2 (on, caustics, lift, ramp depth)
uniform vec4 ocS1; uniform vec3 ocFogSky; uniform vec2 ocS1Perf;   // SHIP-1b look notes (opt-in look.sea1e; all 0 = the SEA-1d look): x cool cloud reflections, y soft fog band, z fog → sky colour, w whitecap streaks
vec2 ocWarpT(vec2 p, float tau) { if (ocSwirl.z <= 0.) return p; vec2 d = p - ocSwirl.xy; float r2 = dot(d, d) / (ocSwirl.w * ocSwirl.w); float th = ocSwirl.z * tau / (1. + r2); float c = cos(th), s = sin(th); return ocSwirl.xy + vec2(c * d.x - s * d.y, s * d.x + c * d.y); }
vec2 ocWarp(vec2 p) { return ocWarpT(p, ocSwirlT.z > .5 ? ocSwirlT.x : ocSwirlT.y); }   // the heavier phase (foam, ripples)
float ocFade(vec2 p) { return 1. - smoothstep(ocLod.x, ocLod.y, length(p - ocCentre)); }
float ocCalmK(vec2 p) { if (ocCalm.z <= 0.) return 1.; return ocCalm.w + (1. - ocCalm.w) * smoothstep(ocCalm.z * .6, ocCalm.z, length(p - ocCalm.xy)); }
float ocFunnelH(vec2 p) { if (ocFunnel.w <= 0.) return 0.; vec2 d = p - ocFunnel.xy;
  if (ocFunnelS.x > 1.5) { float c = ocFunnelS.y, u = clamp((sqrt(dot(d, d) + c * c) - c) / (ocFunnel.z - c), 0., 1.); return ocFunnel.w * pow(1. - u, ocFunnelS.w); }
  if (ocFunnelS.x > .5) { float r2 = dot(d, d), c2 = ocFunnelS.y * ocFunnelS.y; return ocFunnel.w * c2 / (c2 + r2) * (1. - smoothstep(ocFunnel.z * .55, ocFunnel.z, sqrt(r2))); }
  return ocFunnel.w * exp(-dot(d, d) / (ocFunnel.z * ocFunnel.z)); }
vec3 ocDispQ(vec2 q, float f, float wt) { vec3 d = vec3(0.);
  for (int i = 0; i < OC_MAXW; i++) { if (i >= ocN) break; vec4 a = ocW[i], b = ocW2[i]; float g = (b.w > .5 ? f : 1.) * wt; float th = a.z * dot(a.xy, q) - b.y * ocTime + b.z; float c = cos(th), s = sin(th);
    d.xz += g * b.x * a.xy * c; d.y += g * a.w * s; }
  return d; }
vec3 ocDisp(vec2 p) { float f = ocFade(p); vec3 d;
  if (ocSwirl.z <= 0.) d = ocDispQ(p, f, 1.); else d = ocDispQ(ocWarpT(p, ocSwirlT.x), f, ocSwirlT.z) + ocDispQ(ocWarpT(p, ocSwirlT.y), f, 1. - ocSwirlT.z);
  d *= ocCalmK(p); d.y -= ocFunnelH(p); return d; }
float ocHeight(vec2 xz) { vec2 p = xz; for (int k = 0; k < 8; k++) { if (k >= (ocU2.x > .5 ? 8 : 4)) break; p = xz - ocDisp(p).xz; } return ocLevel + ocDisp(p).y; }   // SEA-2b: 8 inversions under UNDER2 (a clean waterline on steep chop)
vec3 ocHorizon(vec3 d) { vec2 h = normalize(vec2(d.x, d.z) + 1e-5), k = normalize(vec2(ocKeyDir.x, ocKeyDir.z) + 1e-5); float g = pow(max(dot(h, k), 0.), 6.) * (1. - smoothstep(0., .5, abs(d.y)));
  float az = atan(h.y, h.x), bank = texture2D(ocRippleU, vec2(az * 2.2, d.y * 9. + .3)).z * .6 + texture2D(ocRippleU, vec2(az * 7.1, d.y * 31.)).z * .4;
  vec3 fc = ocS1.z > 0. ? mix(ocFogCol, ocFogSky, ocS1.z * smoothstep(-.015, .07, d.y)) : ocFogCol;   // SHIP-1b: above the horizon the fog melts into the sky colour (no beige wall)
  return (fc + ocKeyCol * ocGlow * g * .35) * (.84 + .32 * bank * (1. - .65 * ocS1.y)); }
float ocFilm;
// SEA-2 UNDER2 (opt-in, ocU2.x = 1): the water seen along dir from a medium depth dm: a depth ramp from the shallow blue-green (ocUCol) to a dark teal
// (ocUDeep, never black), brighter looking up (the lit surface), plus the sun's forward scatter around its refracted direction (Snell: 1 / 1.333)
vec3 ocSunU() { vec3 L = refract(-ocKeyDir, vec3(0., 1., 0.), 1. / 1.333); return -L; }   // the direction to look toward the sun from under the surface
vec3 ocUnder2(vec3 dir, float dm) { vec3 c = mix(ocUCol, ocUDeep, smoothstep(0., ocU2.w, dm)) * ocU2.z * mix(.55, 1.45, smoothstep(-.75, .95, dir.y));
  return c + ocKeyCol * .16 * pow(max(dot(dir, ocSunU()), 0.), 7.) * exp(-dm / max(ocU2.w, 1.)); }
// CAUSTICS (technique after pmndrs drei-vanilla Caustics, MIT: the area ratio of a small quad of light rays before / after refraction through the surface
// normals, here with the analytic Gerstner slopes instead of a normal render target): ~1 on average, bright where the waves focus the sun
vec2 ocSlope(vec2 p) { vec2 g = vec2(0.); for (int i = 0; i < OC_MAXW; i++) { if (i >= ocN) break; vec4 a = ocW[i], b = ocW2[i]; float th = a.z * dot(a.xy, p) - b.y * ocTime + b.z; g += a.w * a.z * a.xy * cos(th); } return g; }
float ocCaust(vec3 wp) { float d = ocLevel - wp.y; if (d < .3) return 1.; vec3 L = -ocKeyDir; float e = .7; vec2 E[4];
  for (int k = 0; k < 4; k++) { vec2 o = vec2(k == 1 || k == 2 ? e : -e, k >= 2 ? e : -e), s = wp.xz + o, g = ocSlope(s); vec3 n = normalize(vec3(-g.x, 1., -g.y)), r = refract(L, n, 1. / 1.333);
    E[k] = s + r.xz * (d / max(-r.y, .2)); }
  vec2 d1 = E[2] - E[0], d2 = E[3] - E[1]; float a = .5 * abs(d1.x * d2.y - d1.y * d2.x); return clamp(4. * e * e / max(a, 1e-3), 0., 4.); }
float ocUnderAt(vec3 wp) { vec3 dir = normalize(wp - cameraPosition); vec3 ro = cameraPosition + dir * (ocNear / max(dot(dir, ocFwd), .15)); float d = ro.y - ocHeight(ro.xz);
  ocFilm = exp(-(d / .045) * (d / .045)); return 1. - smoothstep(-.03, .03, d); }
float ocUnder(vec3 wp) { ocFilm = 0.; return ocUnderMode < 0. ? ocUnderAt(wp) : ocUnderMode; }
vec3 ocFog(vec3 col, vec3 wp) {
  float u = ocUnder(wp); vec3 dir = wp - cameraPosition; float dist = length(dir); dir /= max(dist, 1e-4);
  vec3 a = mix(col, ocHorizon(dir), smoothstep(ocFogP.x, ocFogP.y, length(wp.xz - cameraPosition.xz) + max(0., wp.y - cameraPosition.y)));
  float depth = max(0., ocLevel - wp.y); vec3 uc = ocUnderCol * exp(-depth * .012) * mix(.25, 1.55, smoothstep(-.6, .9, dir.y));
  if (u > 0.) { vec2 cq = dir.xz / (abs(dir.y) + .25) * 4. + vec2(ocTime * .05, ocTime * .03); float dn = texture2D(ocRippleU, cq * .11).z * .5 + texture2D(ocRippleU, cq * .37 + .5).z * .3 + texture2D(ocRippleU, cq * 1.3 + .2).z * .2; float ry = texture2D(ocRippleU, vec2(atan(dir.z, dir.x) * 3.1, ocTime * .01)).z;
    uc *= .55 + .9 * smoothstep(.25, .85, dn) * (.7 + .6 * ry); }
  vec3 b = mix(col * vec3(.55, .8, .9), uc, 1. - exp(-dist / ocUnderFar));
  if (ocU2.x > .5 && u > 0.) {   // SEA-2 UNDER2: depth ramp + caustics on what sits under the surface (hulls, tentacles) near the top
    float dm = max(0., ocLevel - mix(cameraPosition.y, wp.y, .5)); vec3 cc = col; float dw = ocLevel + ocDisp(wp.xz).y - wp.y;
    if (ocU2.y > 0. && dw > .3) cc *= mix(1., ocCaust(wp), ocU2.y * exp(-dw / 16.) * step(0., ocKeyDir.y));
    b = mix(cc * vec3(.62, .85, .92), ocUnder2(dir, dm), 1. - exp(-dist / ocUnderFar)); }
  return mix(a, b, u) * (1. - .5 * ocFilm) + ocFilm * .08 * (ocU2.x > .5 ? ocUCol : ocUnderCol); }
`;
const GLSL_SKY = `
uniform sampler2D ocSkyTex; uniform float ocSkyMax; uniform float ocSkyHdr; uniform float ocSkyK; uniform float ocSkyRot; uniform vec4 ocSkyTilt; uniform vec3 ocSkyTint; uniform vec3 ocSkyTop; uniform vec3 ocSkyHor;
uniform vec3 ocDisc; uniform float ocStars; uniform vec4 ocCloud; uniform vec3 ocCloudCol;
float ocHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ocH2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ocN2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ocH2(i), ocH2(i + vec2(1., 0.)), f.x), mix(ocH2(i + vec2(0., 1.)), ocH2(i + 1.), f.x), f.y); }
float ocSkyRefl = 0.;   // 1 while the water reads the sky: no sun / moon disc, no stars (GGX carries the glints; a reflected step function = fireflies)
float ocFbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * ocN2(p); p = p * 2.03 + 1.7; a *= .5; } return s; }
float ocFbm3(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 3; i++) { s += a * ocN2(p); p = p * 2.03 + 1.7; a *= .5; } return s + .0625; }   // SHIP-1b opt-in cheap reflections (same mean)
vec3 ocSkyRaw(vec3 d) { vec3 c;
  if (ocSkyHdr > .5) { vec3 dh = d; if (ocSkyTilt.w != 0.) { float ct = cos(ocSkyTilt.w), st = sin(ocSkyTilt.w); dh = d * ct + cross(ocSkyTilt.xyz, d) * st + ocSkyTilt.xyz * dot(ocSkyTilt.xyz, d) * (1. - ct); }   // STAGES-1 opt-in sky.raiseTo: the HDRI tilted so its sun sits at the raised key elevation (w = 0: untouched)
    float u = atan(dh.z, dh.x) / 6.2831853 + .5 + ocSkyRot; float v = .5 + asin(clamp(dh.y, -1., 1.)) / 3.1415927; c = min(textureLod(ocSkyTex, vec2(fract(u), clamp(v, .001, .999)), 0.).rgb, vec3(ocSkyMax)) * ocSkyK; }
  else c = mix(ocSkyHor, ocSkyTop, pow(clamp(d.y, 0., 1.), .55));
  c *= ocSkyTint; float sd = dot(d, ocKeyDir);
  if (ocCloud.x > 0. && d.y > 0.) {   // procedural cloud deck (a plane at height 1, perspective-correct), lit from the key side
    bool cheap = ocSkyRefl > .5 && ocS1Perf.y > .5;   // SHIP-1b: high shots reflect the clouds with 3 octaves and no mottle layer (sub-pixel there)
    vec2 cp = d.xz / (d.y + .06) * ocCloud.y + vec2(ocTime * .004, ocTime * .0015); float n = cheap ? ocFbm3(cp) : ocFbm(cp), cl = smoothstep(1. - ocCloud.x, 1. - ocCloud.x + .22, n) * smoothstep(0., .035, d.y);
    float lit = pow(max(sd * .5 + .5, 0.), 3.); float edge = 1. - smoothstep(0., .25, n - (1. - ocCloud.x)); vec3 cc = mix(ocCloudCol, ocCloudCol + ocKeyCol * ocCloud.z, lit * (.4 + .9 * edge)) * (.7 + .55 * (cheap ? .5 : ocFbm(cp * 3.1 + 5.)));
    if (ocSkyRefl > .5 && ocS1.x > 0.) { float cl2 = dot(cc, vec3(.2126, .7152, .0722)); cc = mix(cc, cl2 * vec3(.84, .95, 1.14) * 1.08, ocS1.x); }   // SHIP-1b: reflected clouds stay cool grey-blue (no brown mud)
    c = mix(c, cc, cl * ocCloud.w); }
  c += ocKeyCol * ((1. - ocSkyRefl) * smoothstep(ocDisc.x, ocDisc.x + .00025, sd) * ocDisc.y + pow(max(sd, 0.), 40.) * .18 * ocGlow + pow(max(sd, 0.), 6.) * .08 * ocGlow);
  if (ocStars > 0. && ocSkyRefl < .5) { vec3 q = floor(d * 380.); float h = ocHash(q); c += vec3(.9, .95, 1.) * step(.9975, h) * ocStars * .7 * smoothstep(.05, .3, d.y); }
  return c; }
vec3 ocSky(vec3 d) { float w = 1. - smoothstep(-.01, ocFogP.z * (1. + 2.2 * ocS1.y), d.y); w = ocS1.y > 0. ? pow(w, 1. + 1.6 * ocS1.y) : w;   // SHIP-1b: a wider, eased band = a soft gradient into the sky
  return mix(ocSkyRaw(d), ocHorizon(d), w); }
`;
const WATER_VERT = `
varying vec3 vW; varying vec2 vP0;
void main() { vec2 p0 = position.xz + ocCentre; vec3 d = ocDisp(p0); vW = vec3(p0.x + d.x, ocLevel + d.y, p0.y + d.z); vP0 = p0; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const WATER_FRAG = `
#define OC_MAXL ${OCEAN.maxLanterns}
#define OC_MAXK ${OCEAN.maxWakes}
#define OC_MAXS ${OCEAN.maxSplash}
uniform vec3 ocDeep; uniform vec3 ocScatter; uniform vec3 ocFoamCol; uniform vec3 ocAmb; uniform vec2 ocFoamJ; uniform float ocAmpSum;
uniform float ocReflK; uniform float ocSpecK; uniform vec4 ocLan[OC_MAXL]; uniform vec3 ocLanCol[OC_MAXL]; uniform int ocLanN; uniform vec4 ocWake[OC_MAXK]; uniform vec4 ocWake2[OC_MAXK]; uniform int ocWakeN; uniform float ocSwirlK;
uniform float ocSat; uniform float ocGlintFoot; uniform sampler2D ocDetail; uniform vec4 ocDL[3]; uniform vec4 ocDL2[3]; uniform vec3 ocDVar; uniform vec4 ocLook; uniform vec4 ocFoamMem; uniform float ocFoamFade; uniform vec3 ocHullCol; uniform float ocCrest;
uniform vec4 ocSp[OC_MAXS]; uniform int ocSpN; uniform vec3 ocRip;
varying vec3 vW; varying vec2 vP0;
float ocD(float x) { return x * x; }
#ifdef OC_FFT
// SEA-1d: lanterns, hulls and splash events arrive ordered into spatially compact groups of 8 with a bounding circle (x, z, radius incl. reach, count):
// a pixel walks only the groups it lies in (the default path keeps the plain loop)
uniform vec4 ocLanG[OC_MAXL / 8 + 1]; uniform vec4 ocWkG[OC_MAXK / 8 + 1]; uniform vec4 ocSpG[OC_MAXS / 8 + 1];
#define OC_FOR(N, CNT, GRP) for (int gi = 0; gi <= N / 8; gi++) { vec4 G_ = GRP[gi]; if (G_.w <= 0.) break; if (length(vW.xz - G_.xy) > G_.z) continue; for (int jj = 0; jj < 8; jj++) { int i = gi * 8 + jj; if (i >= CNT) break;
#define OC_END } }
#else
#define OC_FOR(N, CNT, GRP) for (int i = 0; i < N; i++) { if (i >= CNT) break;
#define OC_END }
#endif
#ifdef OC_FFT
precision highp sampler2DArray;
uniform float ocFLr; uniform float ocFWr; uniform vec2 ocHullK; uniform vec2 ocHullSoft;   // KRAKEN-1d opt-in setHullReflSoft(k): x = 1 on, y = the hull's share of the reflection   // SEA-1d culls: lantern reach (studs), extra hull reach for still hulls (contact foam, shadow, reflection)
uniform sampler2DArray ocFFT; uniform vec4 ocFT[2]; uniform vec4 ocFTp; uniform vec4 ocFM; uniform vec4 ocFM2; uniform vec4 ocFK; uniform vec4 ocFK2;
// ocFT[j] = (tile studs, cos, sin, time offset) · ocFTp = (loop period s, frames, slopeK, slope variance) · ocFM = (slick, gust, row length, row width studs)
// ocFM2 = (drift u, drift v, outside K, windrow foam) · ocFK = (path lo, hi, whitecap lo, hi) · ocFK2 = (lantern path lo, hi, gain A, gain B)
// one scale of the baked looping FFT field in the wind frame: slopes rotated back, foam (Jacobian), height. Stateless: the layer is a pure function of t.
vec4 ocFftS(vec2 wq, int j) { vec4 L = ocFT[j]; vec2 uv = vec2(L.y * wq.x - L.z * wq.y, L.z * wq.x + L.y * wq.y) / L.x;
  float ph = fract(ocTime / ocFTp.x + L.w) * ocFTp.y, l0 = floor(ph), a = ph - l0, l1 = mod(l0 + 1., ocFTp.y);
  vec4 s = mix(texture(ocFFT, vec3(uv, l0)), texture(ocFFT, vec3(uv, l1)), a); vec2 g = (s.xy * 2. - 1.) * ocFTp.z;
  return vec4(L.y * g.x + L.z * g.y, -L.z * g.x + L.y * g.y, s.z, s.w); }
#endif
// folding of the swell at time tt (the Jacobian of the horizontal Gerstner displacement; chop excluded: its regular lattice is not foam) + the height there
vec2 ocFold(float tt, float f, float ck) { float Jx = 1., Jz = 1., Jxz = 0., h = 0.;
  for (int ph = 0; ph < 2; ph++) { float wt = ocSwirl.z <= 0. ? float(1 - ph) : (ph == 0 ? ocSwirlT.z : 1. - ocSwirlT.z); if (wt <= 0.) continue; vec2 qq = ocSwirl.z <= 0. ? vP0 : ocWarpT(vP0, ph == 0 ? ocSwirlT.x : ocSwirlT.y);
    for (int i = 0; i < OC_MAXW; i++) { if (i >= ocN) break; vec4 a = ocW[i], b = ocW2[i]; if (b.w > .5) continue; float k = a.z, g = wt * ck; float th = k * dot(a.xy, qq) - b.y * tt + b.z; float s = sin(th);
      Jx -= g * b.x * a.x * a.x * k * s; Jz -= g * b.x * a.y * a.y * k * s; Jxz -= g * b.x * a.x * a.y * k * s; h += g * a.w * s; } }
  return vec2(Jx * Jz - Jxz * Jxz, h); }
// GGX (Trowbridge-Reitz) D × Schlick F × Smith-Schlick visibility, × N·L (the glint of a point / directional light of irradiance E)
float ocGGX(vec3 N, vec3 V, vec3 L, float a) { vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.), nl = max(dot(N, L), 0.), nv = max(dot(N, V), 1e-3), a2 = a * a;
  float d = nh * nh * (a2 - 1.) + 1., D = a2 / (3.14159 * d * d), F = .02 + .98 * pow(1. - max(dot(V, H), 0.), 5.), k = a * .5, vis = 1. / (4. * (nl * (1. - k) + k) * (nv * (1. - k) + k));
  return D * F * vis * nl; }
float ocHullIn = 0.;   // KRAKEN-1d: the reflected ray's path length inside the last hull box (soft edges)
// ray (o, d) against the above-water box of hull i (local frame: u forward, v port); returns the hit distance or -1
float ocHullHit(vec3 o, vec3 d, int i) { vec4 w = ocWake[i], w2 = ocWake2[i]; vec2 fwd = vec2(sin(w.z), cos(w.z)), prt = vec2(fwd.y, -fwd.x); vec2 rel = o.xz - w.xy;
  vec3 lo = vec3(dot(rel, prt), o.y - w2.w, dot(rel, fwd)), ld = vec3(dot(d.xz, prt), d.y, dot(d.xz, fwd)), hb = vec3(w2.x * .5, w2.z, w2.y * .5 + w2.x * .35);
  vec3 inv = 1. / (ld + sign(ld) * 1e-5 + 1e-6), t1 = (vec3(-hb.x, -.2, -hb.z) - lo) * inv, t2 = (vec3(hb.x, hb.y, hb.z) - lo) * inv, tn = min(t1, t2), tf = max(t1, t2);
  float a = max(max(tn.x, tn.y), tn.z), b = min(min(tf.x, tf.y), tf.z); ocHullIn = b - max(a, 0.); return (b > max(a, 0.) && a < 90.) ? max(a, 0.) : -1.; }
void main() {
  vec2 q = ocWarp(vP0); float f = ocFade(vP0), ck = ocCalmK(vP0), fw = length(fwidth(vP0));
  // SHIP-1b speed: above water, a pixel the horizon fog covers completely is the fog colour whatever the water does (ocFog mixes by exactly 1): skip the shading
  if (ocUnderMode == 0. && gl_FrontFacing && length(vW.xz - cameraPosition.xz) + max(0., vW.y - cameraPosition.y) >= ocFogP.y) { gl_FragColor = vec4(ocFog(vec3(0.), vW), 1.); return; } vec3 Tx = vec3(1., 0., 0.), Tz = vec3(0., 0., 1.);
  for (int ph = 0; ph < 2; ph++) { float wt = ocSwirl.z <= 0. ? float(1 - ph) : (ph == 0 ? ocSwirlT.z : 1. - ocSwirlT.z); if (wt <= 0.) continue; vec2 qq = ocSwirl.z <= 0. ? vP0 : ocWarpT(vP0, ph == 0 ? ocSwirlT.x : ocSwirlT.y);
  for (int i = 0; i < OC_MAXW; i++) { if (i >= ocN) break; vec4 a = ocW[i], b = ocW2[i];
    #ifdef OC_FFT
    if (b.w > .5) continue;   // SEA-1d: the chop's regular trains never shade (the stripe); the FFT field carries that scale
    #endif
    float k = a.z; float g = wt * ck * (b.w > .5 ? f * .3 : 1.) * (1. - smoothstep(1.2, 3.6, fw * k));   // chop normals at .3: the broadband detail layers carry that scale (no corduroy)
    float th = k * dot(a.xy, qq) - b.y * ocTime + b.z; float c = cos(th), s = sin(th);
    Tx += g * vec3(-b.x * a.x * a.x * k * s, a.w * k * a.x * c, -b.x * a.x * a.y * k * s); Tz += g * vec3(-b.x * a.x * a.y * k * s, a.w * k * a.y * c, -b.x * a.y * a.y * k * s); } }
  if (ocFunnelS.x > .5 && ocFunnel.w > 0.) { float e = 1.5; Tx.y -= (ocFunnelH(vP0 + vec2(e, 0.)) - ocFunnelH(vP0 - vec2(e, 0.))) / (2. * e); Tz.y -= (ocFunnelH(vP0 + vec2(0., e)) - ocFunnelH(vP0 - vec2(0., e))) / (2. * e); }   // SEA-2 whirlpool walls shade
  vec3 N = normalize(cross(Tz, Tx)), N0 = N;   // N0: the swell alone (diffuse bands); N: + detail + rings (reflection, glints)
  // 1. detail normals: 3 wind-aligned scrolling layers of the baked field; a layer fades out where the pixel footprint can no longer hold its waves and
  //    the slope variance it carried moves into the glint roughness (Toksvig), so glints stay stable instead of sparkling (no fireflies)
  vec2 wd = normalize(ocW[0].xy), wq = vec2(dot(q, wd), dot(q, vec2(-wd.y, wd.x))); vec2 sl = vec2(0.); float lost = 0., lace = 0.;
  #ifdef OC_FFT
  vec2 dr = ocFM2.xy * ocTime; vec3 V0 = normalize(cameraPosition - vW);
  float slick = smoothstep(.56, .76, texture2D(ocRippleU, (wq + dr) / ocFM.x).z), gust = smoothstep(.5, .72, texture2D(ocRippleU, (vec2(wq.y, -wq.x) + dr * .7) / ocFM.y + .31).z) * (1. - slick);
  float row = texture2D(ocRippleU, vec2((wq.x + dr.x * 2.) / ocFM.z, wq.y / ocFM.w) + .53).z;
  vec4 fA = ocFftS(wq, 0), fB = ocFftS(wq, 1);
  float kA = 1. - smoothstep(ocFT[0].x / 256. * 1.5, ocFT[0].x / 256. * 6., fw), kB = 1. - smoothstep(ocFT[1].x / 256. * 1.5, ocFT[1].x / 256. * 6., fw);
  float path = smoothstep(ocFK.x, ocFK.y, dot(N0, normalize(ocKeyDir + V0))) * step(0., ocKeyDir.y);   // the key's glint path on the swell (a wide lobe)
  OC_FOR(OC_MAXL, ocLanN, ocLanG) vec3 Ld = ocLan[i].xyz - vW; float dl = length(Ld); if (dl > ocFLr) continue; path = max(path, smoothstep(ocFK2.x, ocFK2.y, dot(N0, normalize(Ld / dl + V0))) / (1. + dl * dl * .0015)); OC_END
  float amp = mix(1., .3, slick) * mix(1., 1.4, gust) * ck, fine = mix(ocFM2.z, 1., path);
  sl = (fA.xy * kA * ocFK2.z + fB.xy * kB * fine * ocFK2.w) * amp;
  lost = ((1. - kA * kA) * ocD(ocFK2.z) + (1. - kB * kB) * ocD(ocFK2.w * fine)) * ocFTp.w * amp * amp;
  #else
  for (int j = 0; j < 3; j++) { vec4 L = ocDL[j], L2 = ocDL2[j]; vec2 uv = vec2(L.y * wq.x - L.z * wq.y, L.z * wq.x + L.y * wq.y) / L.x - vec2(L2.x * ocTime / L.x, 0.);
    float keep = 1. - smoothstep(L.x / 200., L.x / 64., fw); vec4 tx = texture2D(ocDetail, uv); vec2 s2 = (tx.xy * 2. - 1.) * L.w * ck;
    s2 = vec2(L.y * s2.x + L.z * s2.y, -L.z * s2.x + L.y * s2.y); sl += s2 * keep;   // SEA-1c: shortest wavelength in the bake = tile/32 → keep 1 above ~6 px, 0 below 2 px of footprint lost += (1. - keep * keep) * L.w * L.w * ck * ck * ocDVar.x;
  }
  #endif
  lace = texture2D(ocRippleU, vec2(wq.x / 64., wq.y / 17.)).z * .65 + texture2D(ocRippleU, vec2(wq.x / 19., wq.y / 6.) + .37).z * .35;   // foam break-up: tiling isotropic noise stretched along the wind, anchored to the water (q)
  vec2 slw = sl.x * wd + sl.y * vec2(-wd.y, wd.x);
  // 6. splash rings (closed form, stateless): their slope bends the normal, so they bend the reflections and the glints
  float crown = 0.;
  OC_FOR(OC_MAXS, ocSpN, ocSpG) vec4 e = ocSp[i]; float a = ocTime - e.z; if (a <= 0. || a > ocRip.x) continue; vec2 d = vW.xz - e.xy; float r = length(d), R = (ocRip.y + ocRip.z * e.w) * a; if (r > R + 6.) continue;
    float lam = .8 + .9 * e.w + .35 * a, k = 6.2831853 / lam, w = .45 + .35 * e.w + .3 * a, X = r - R, wb = X > 0. ? w : w * 2.6, env = exp(-(X * X) / (wb * wb)), denv = -2. * X / (wb * wb) * env;
    float amp = e.w * .16 * exp(-.75 * a) / (1. + .2 * r) * smoothstep(0., .5, r), dh = amp * (denv * cos(k * X) - env * k * sin(k * X));
    float rk = 1. - smoothstep(lam * .25, lam * 1.2, fw * 2.); slw += dh * d / max(r, 1e-4) * rk; lost += (1. - rk) * ocD(amp * k * env);
    crown = max(crown, e.w * (1. - smoothstep(.15, .9, a)) * (1. - smoothstep(R * .35 + .2, R * .9 + .6, r))); OC_END
  N = normalize(N - vec3(slw.x, 0., slw.y) * N.y);
  float dist = length(vW - cameraPosition), hN = clamp((ocFold(ocTime, f, ck).y) / max(ocAmpSum * ck, 1e-3) * .5 + .5, 0., 1.);
  // 4. foam from physics: swell folding (Jacobian < threshold) + crest-height whitecaps, remembered for ~2 s by re-evaluating the fold at earlier times
  //    at the SAME particle (Gerstner p0 is a Lagrangian label: old foam rides the water), fading with age; broken into wind streaks by the field's lace
  float foam = 0.;
  #ifdef OC_FFT
  // SEA-1d foam: sparse crisp whitecaps where the FFT field folds (its Jacobian) inside gusts; thin windrows along the wind; slicks stay clean
  foam = smoothstep(ocFK.z, ocFK.w, fA.z) * smoothstep(.15, .6, gust) * (1. - slick);   // whitecaps: only the big scale's strongest folds, only in gusts
  if (ocS1.w > 0.) {   // SHIP-1b: whitecaps as short WIND-ALIGNED streaks of varied size (a 9:1 stretched mask at two scales) instead of round fold dots
    float sA = texture2D(ocRippleU, vec2(wq.x / 27., wq.y / 3.) + .71).z, sB = texture2D(ocRippleU, vec2(wq.x / 64., wq.y / 7.) + .19).z, sz = texture2D(ocRippleU, wq / 180. + .43).z;
    float streak = smoothstep(.5, .74, mix(sA, sB, smoothstep(.35, .65, sz)));
    float caps = smoothstep(ocFK.z - .14, ocFK.w - .05, fA.z) * smoothstep(.1, .55, gust) * (1. - slick) * streak;
    foam = mix(foam, caps, ocS1.w); }
  foam = max(foam, smoothstep(.78, .92, row) * smoothstep(.35, .75, fA.z) * ocFM2.w * (1. - slick));
  #else
  for (int m = 0; m < 4; m++) { float ag = ocFoamMem[m]; vec2 fh = ocFold(ocTime - ag, f, ck); float hh = fh.y / max(ocAmpSum, 1e-3);
    float c = smoothstep(ocFoamJ.x, ocFoamJ.y, 1. - fh.x) * smoothstep(.1, .5, hh);   // breaks only where the swell folds near a crest
    foam = max(foam, c * exp(-ag / ocFoamFade) * smoothstep(.25 + .45 * ag / 1.7, .55 + .4 * ag / 1.7, lace + .3 * (1. - ag / 1.7))); }
  #endif
  // 5. ships: contact foam ring at the waterline, Kelvin wake (arms at 19.47°: tan = .354), soft hull shadow on the water
  float shade = 1.; vec2 kd = normalize(ocKeyDir.xz + 1e-5); float kt = max(ocKeyDir.y, .08);
  OC_FOR(OC_MAXK, ocWakeN, ocWkG) vec4 w = ocWake[i], w2 = ocWake2[i]; vec2 dd = vW.xz - w.xy; if (dot(dd, dd) > ocD(w2.y + 60. + w.w * 25.)) continue;
    #ifdef OC_FFT
    if (w.w <= 0. && dot(dd, dd) > ocD(w2.y * .5 + ocFWr)) continue;   // a still hull: no wake, its contact foam + shadow stay within ocFWr of the hull
    #endif
    vec2 fwd = vec2(sin(w.z), cos(w.z)); float u = -dot(dd, fwd) - w2.y * .5, v = dot(dd, vec2(fwd.y, -fwd.x));
    float hu = abs(dot(dd, fwd)) - w2.y * .5, hv = abs(v) - w2.x * .5, hd = length(max(vec2(hu, hv), 0.)) + min(max(hu, hv), 0.);
    foam = max(foam, (1. - smoothstep(.0, .3 + .55 * lace, hd)) * step(-.05, hd) * .85 * ocHullK.x);   // SHIP-3b opt-in setHullContact(false): no pale box round a realistic hull (default 1)
    if (u > 0. && w.w > 0.) { float len = 18. + w.w * 22., tail = 1. - smoothstep(len * .4, len, u); float arm = abs(abs(v) - u * .354), wid = .5 + u * .05;
      float k1 = (1. - smoothstep(0., wid, arm)) * tail, k2 = (1. - smoothstep(w2.x * .35, w2.x * .5 + u * .04, abs(v))) * (1. - smoothstep(len * .25, len * .8, u));
      foam = max(foam, (k1 * .5 * smoothstep(.35, .75, lace) * exp(-u / (len * .45)) + k2 * .5 * smoothstep(.3, .7, lace)) * min(1., w.w / 2.)); }
    // shadow: the hull footprint swept away from the key light by freeboard / tan(elevation) (capped), soft edge growing with the sweep
    float sweep = min(w2.z / kt * length(ocKeyDir.xz), 14.); float sh = 0.;
    for (int k = 0; k < 4; k++) { float tk = float(k) / 3.; vec2 p2 = dd + kd * sweep * tk; float a2 = abs(dot(p2, fwd)) - w2.y * .5, b2 = abs(dot(p2, vec2(fwd.y, -fwd.x))) - w2.x * .5;
      float sd = length(max(vec2(a2, b2), 0.)) + min(max(a2, b2), 0.); sh = max(sh, 1. - smoothstep(-.4 - 3. * ocHullK.y, .6 + 1.6 * tk + 5. * ocHullK.y, sd)); }
    shade = min(shade, 1. - .55 * sh * (1. - .5 * ocHullK.y)); OC_END
  if (ocSwirl.z > 0.) { vec2 d = vW.xz - ocSwirl.xy; float r = length(d); float an = atan(d.y, d.x) - ocSwirl.z * ocTime;   // the arms turn rigidly (no wind-up)
    float arms = pow(.5 + .5 * sin(5. * an + 7. * log(1. + r / 18.)), 5.) * exp(-r / (ocSwirl.w * 1.4)) * smoothstep(3., 14., r);
    foam = max(foam, arms * ocSwirlK * .6 * smoothstep(.45, .8, lace)); }
  // SEA-2 WHIRLPOOL arms (opt-in ocFunnelS.z): POLAR-COORDINATE SWIRL (the Hearthstone whirlpool technique): foam + its break-up texture sampled in (angle, log r)
  // turned by the spin angle ocFunnelD.z (= ω ∫ open dt, pure in t) faster toward the core; the arms wind the SAME way as the fleet spiral (angle grows with r)
  // and so slide inward as the water turns
  if (ocFunnelS.z > 0. && ocFunnel.w > 0.) { vec2 d = vW.xz - ocFunnel.xy; float r = length(d), c = ocFunnelS.y, R = ocFunnel.z, lr = log(1. + r / c);
    float an = atan(d.y, d.x) - ocFunnelD.z * (.25 * R + c) / (r + .25 * R), w = 4. * (an - 1.15 * lr);
    float arm = pow(.5 + .5 * sin(w), 3.) * smoothstep(c * .35, c * 1.3, r) * (1. - smoothstep(.55 * R, .95 * R, r));
    float br = texture2D(ocRippleU, vec2(an * 1.2732, lr * 1.6 + ocFunnelD.z * .35)).z * .6 + texture2D(ocRippleU, vec2(an * 3.82, lr * 4.1 + ocFunnelD.z * .9)).z * .4;
    foam = max(foam, arm * smoothstep(.3, .7, br) * ocFunnelS.z); }
  foam = clamp(max(foam, crown), 0., 1.);
  vec3 V = normalize(cameraPosition - vW); vec3 col;
  if (gl_FrontFacing) {
    // 2. reflection: Schlick fresnel with a stylised floor (top-down water still shows the sky it faces), the sky dome + clouds (no disc / stars),
    //    hulls reflected by an exact ray-box test along the bent reflection ray
    float NV = max(dot(N, V), 0.), F = max(.02 + .98 * pow(1. - NV, 5.), ocLook.x);
    vec3 R = reflect(-V, N); R.y = abs(R.y) + .002; R = normalize(R);
    ocSkyRefl = 1.; vec3 refl = ocSky(R) * ocReflK; ocSkyRefl = 0.;
    for (int i = 0; i < OC_MAXK; i++) { if (i >= ocWakeN || ocS1Perf.x < .5) break;   // SHIP-1b opt-in look.hullRefl: false (high shots: hull reflections are sub-pixel)
      #ifdef OC_FFT
      if (dot(vW.xz - ocWake[i].xy, vW.xz - ocWake[i].xy) > ocD(ocWake2[i].y * .5 + ocWake2[i].z / max(R.y, .05) + 2.)) continue;   // the reflected ray cannot reach that hull
      #endif
      float th = ocHullHit(vW, R, i); if (th >= 0.) { vec3 hc = ocHullCol * (.55 + .45 * smoothstep(0., 1.5, vW.y + R.y * th - ocWake2[i].w));
        if (ocHullSoft.x > .5) { refl = mix(refl, max(hc, refl * .55), ocHullSoft.y * smoothstep(0., 6., ocHullIn) * (1. - smoothstep(25., 70., th))); } else refl = hc; break; } }   // KRAKEN-1d soft: a feathered, partial, near-only hull reflection (no hard dark slabs)
    // 3. height ramp: troughs deep teal, crests lighter + greener (thin water lit through), diffuse light shades the slopes (luminance only: the hue stays)
    float nl = dot(N0, ocKeyDir), lum = dot(ocKeyCol, vec3(.2126, .7152, .0722));
    float tilt = clamp(nl - ocKeyDir.y, -.35, .35) / max(length(ocKeyDir.xz), .2);   // the swell's slope toward the key (luminance only: the hue stays teal)
    vec3 body = mix(ocDeep, ocScatter, .04 + 1.05 * pow(hN, 1.4) * ocCrest) * ocAmb * (.7 + .3 * N0.y) * (1. + 3.2 * tilt * clamp(lum, .6, 1.5));
    #ifdef OC_FFT
    body *= mix(1., .78, gust) * mix(1., 1.05, slick);   // gusty patches darker (rougher), slicks a touch lighter + mirror (roughness below)
    #endif
    float back = pow(max(dot(-V.xz, kd), 0.), 3.) * hN * hN;
    body += ocScatter * ocKeyCol * (.12 * back + .05 * max(ocKeyDir.y, 0.)) * hN;
    col = mix(body * shade, refl, F); col = mix(vec3(dot(col, vec3(.2126, .7152, .0722))), col, ocSat);   // SEA-1c: muted sea (V1)
    // glints: GGX, roughness + the filtered slope variance (Toksvig); the key's glint is shadowed by the hulls; lanterns are rougher → long wavy streaks
    lost += ocGlintFoot * fw * fw; float rgh = ocLook.y;
    #ifdef OC_FFT
    rgh *= mix(1., .55, slick) * mix(1., 1.3, gust);
    #endif
    float a2 = sqrt(rgh * rgh + lost); col += ocKeyCol * ocGGX(N, V, ocKeyDir, a2) * ocSpecK * step(0., ocKeyDir.y) * shade;   // SEA-1c: lost += the pixel footprint's own slope variance
    OC_FOR(OC_MAXL, ocLanN, ocLanG) vec3 L = ocLan[i].xyz - vW; float d = length(L);
      #ifdef OC_FFT
      if (d > ocFLr) continue;
      #endif
      L /= d;
      col += ocLanCol[i] * ocLan[i].w * (ocGGX(N, V, L, sqrt(ocD(ocLook.z * sqrt(ck)) + lost)) * 2.2 / (1. + d * d * .004) + .03 / (1. + d * d * .05)); OC_END
    col = mix(col, ocFoamCol * (ocAmb + ocKeyCol * max(ocKeyDir.y, .05) * .5) * mix(1., shade, .6), foam * .9);
    if (ocLook.w > .5) col = ocLook.w < 1.5 ? vec3(foam) : ocLook.w < 2.5 ? refl * F : ocLook.w < 3.5 ? body * shade * (1. - F) : vec3(lace);   // lookdev debug views (spec look.debug)
  } else {
    vec3 n2 = -N, I = -V; vec4 r1 = vec4(.5), r2 = vec4(.5);
    if (ocU2.x > .5) { vec2 rq = vW.xz * .07 + vec2(ocTime * .035, -ocTime * .027); r1 = texture2D(ocRippleU, rq); r2 = texture2D(ocRippleU, rq * 2.7 + .31);   // SEA-2b: the window rides the surface: ripple normals bend it
      n2 = normalize(n2 + vec3(r1.x + r2.x - 1., 0., r1.y + r2.y - 1.) * .3); }
    vec3 t = refract(I, n2, 1.333);
    if (ocU2.x > .5) {   // SEA-2b SNELL WINDOW: sky through the surface inside the critical angle, a SOFT edge (72–112 % of it), total internal reflection of the lit deep outside, fading to the dark teal
      float sI = sqrt(max(1. - dot(V, n2) * dot(V, n2), 0.)), x = sI / .75, w = 1. - smoothstep(.7, 1.12, x);
      vec3 ts = dot(t, t) > 1e-4 ? normalize(t) : normalize(vec3(I.x, .2, I.z)); float cu = max(ts.y, 0.), rp = r1.z * .6 + r2.z * .4;
      vec3 skyC = ocSky(ts) * mix(.8, 2.0, cu) * (.86 + .28 * rp) + ocKeyCol * pow(max(dot(ts, ocKeyDir), 0.), 30.) * 2.;
      vec3 rd = reflect(I, n2); vec3 deepN = ocUnder2(rd, max(0., ocLevel - vW.y) + 14.) * 1.25, deepF = ocUnder2(rd, max(0., ocLevel - vW.y) + 90.);
      vec3 tir = mix(deepN, deepF, smoothstep(1., 2.1, x)) * (.9 + .2 * rp);
      col = mix(tir, skyC, w * w * (3. - 2. * w)); }
    else {
    if (dot(t, t) < 1e-4) col = ocUnderCol * .35 * ocAmb;   // total internal reflection: the deep, reflected
    else { float c = max(dot(t, vec3(0., 1., 0.)), 0.); col = ocSky(t) * mix(.7, 2.4, c) + ocKeyCol * pow(max(dot(t, ocKeyDir), 0.), 30.) * 2.; } }
    col = mix(col, (ocU2.x > .5 ? ocUCol * 1.3 : ocUnderCol * 1.6) + ocFoamCol * ocAmb * .15, foam * .35);
  }
  if (ocFunnelS.x > .5 && ocFunnel.w > 0. && gl_FrontFacing) { float r = length(vW.xz - ocFunnel.xy);   // SEA-2 whirlpool: the water darkens from the middle outward (warning), a faint amber eye glow deep in the core
    col *= 1. - ocFunnelD.y * (1. - smoothstep(ocFunnelD.x * .55, ocFunnelD.x + 1e-3, r));
    float pr = ocFunnel.w > 0. ? clamp(ocFunnelH(vW.xz) / ocFunnel.w, 0., 1.) : 0.; col *= 1. - ocFunnelG.w * pow(pr, .6);   // SEA-2b: darker toward the core (the depth, not the radius)
    col += ocFunnelG.rgb * (exp(-r / max(ocFunnelS.y * .32, 1.)) * 2.4 + .22 * exp(-r / max(ocFunnelS.y * 1.3, 1.))); }   // a clear amber light deep in the core (HDR: blooms)
  gl_FragColor = vec4(ocFog(col, vW), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SKY_FRAG = `
varying vec3 vW;
void main() { vec3 d = normalize(vW - cameraPosition); float u = ocUnder(vW); vec3 c = ocSky(d); if (u > 0.) c = mix(c, ocFog(vec3(0.), cameraPosition + d * ocUnderFar * 2.5), u);   // the open deep matches the fogged surface underside: no seam
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const POS_VERT = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const col3 = (T, c) => new T.Color(c);   // hex → linear (three's colour management)
const dirOf = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)]; };

// ---------- render side ----------
export async function createOcean(T, scene, renderer, spec = {}, {base = null} = {}) {
  const st = oceanState(spec), M = OCEAN.mesh, U = {}, MAXL = spec.maxLanterns ?? OCEAN.maxLanterns;   // SEA-1d: maxLanterns opt-in (the F1 spiral: one per ship)
  const u = (k, v) => (U[k] = {value: v});
  u('ocW', Array.from({length: OCEAN.maxWaves}, () => new T.Vector4())); u('ocW2', Array.from({length: OCEAN.maxWaves}, () => new T.Vector4())); u('ocN', 0);
  u('ocTime', 0); u('ocLevel', st.level); u('ocCentre', new T.Vector2()); u('ocLod', new T.Vector2(...st.lod)); u('ocSwirl', new T.Vector4()); u('ocSwirlT', new T.Vector3()); u('ocFunnel', new T.Vector4()); u('ocCalm', new T.Vector4());
  u('ocNear', .2); u('ocFwd', new T.Vector3(0, 0, -1)); u('ocUnderMode', 0); u('ocFogCol', new T.Color()); u('ocFogP', new T.Vector3()); u('ocUnderCol', new T.Color()); u('ocUnderFar', 50);
  u('ocKeyDir', new T.Vector3()); u('ocKeyCol', new T.Color()); u('ocGlow', 0);
  u('ocFunnelS', new T.Vector4()); u('ocFunnelG', new T.Vector4()); u('ocFunnelD', new T.Vector4()); u('ocU2', new T.Vector4()); u('ocUDeep', new T.Color()); u('ocUCol', new T.Color());   // SEA-2 opt-in (0 = off)
  { const E = spec.look?.sea1e === true ? OCEAN.sea1e : spec.look?.sea1e ? {...OCEAN.sea1e, ...spec.look.sea1e} : null; u('ocS1', E ? new T.Vector4(E.coolClouds, E.fogSoft, E.fogSky, E.streaks) : new T.Vector4()); u('ocFogSky', new T.Color()); u('ocS1Perf', new T.Vector2(spec.look?.hullRefl === false ? 0 : 1, 0)); }
  u('ocSkyTex', null); u('ocHullK', new T.Vector2(1, 0)); u('ocHullSoft', new T.Vector2(0, 1)); u('ocSkyMax', 1e6); u('ocSkyHdr', 0); u('ocSkyK', 1); u('ocSkyRot', 0); u('ocSkyTilt', new T.Vector4(0, 0, 0, 0)); u('ocSkyTint', new T.Color()); u('ocSkyTop', new T.Color()); u('ocSkyHor', new T.Color()); u('ocDisc', new T.Vector3()); u('ocStars', 0); u('ocCloud', new T.Vector4()); u('ocCloudCol', new T.Color()); u('ocReflK', .75); u('ocResid', st.sea.resid ?? .6); u('ocSpecK', 1);
  u('ocDeep', new T.Color()); u('ocScatter', new T.Color()); u('ocFoamCol', new T.Color()); u('ocAmb', new T.Color()); u('ocFoamJ', new T.Vector2(...st.sea.foam)); u('ocAmpSum', st.ampSum);
  u('ocRippleK', st.sea.ripple ?? .5); u('ocLan', Array.from({length: MAXL}, () => new T.Vector4())); u('ocLanCol', Array.from({length: MAXL}, () => new T.Color())); u('ocLanN', 0);
  u('ocWake', Array.from({length: OCEAN.maxWakes}, () => new T.Vector4())); u('ocWake2', Array.from({length: OCEAN.maxWakes}, () => new T.Vector4())); u('ocWakeN', 0); u('ocSwirlK', 0);
  u('ocSp', Array.from({length: OCEAN.maxSplash}, () => new T.Vector4())); u('ocSpN', 0); u('ocRip', new T.Vector3(OCEAN.ripple.life, OCEAN.ripple.speed, OCEAN.ripple.speedK));
  const LK = {...OCEAN.look, ...(spec.look ?? {})}; u('ocLook', new T.Vector4(LK.reflMin, LK.rough, LK.lanRough, LK.debug ?? 0)); u('ocFoamMem', new T.Vector4(...LK.foamMemory)); u('ocFoamFade', LK.foamFade); u('ocSat', LK.sat); u('ocGlintFoot', LK.glintFoot); u('ocCrest', LK.crest); u('ocHullCol', new T.Color());
  u('ocDL', OCEAN.detail.layers.map(l => new T.Vector4(l.tile, Math.cos(l.ang * Math.PI / 180), Math.sin(l.ang * Math.PI / 180), l.steep)));
  u('ocDL2', OCEAN.detail.layers.map((l, i) => { const lam = l.tile / 6, c = Math.sqrt(G * lam / (2 * Math.PI)); return new T.Vector4(c * l.speed, 0, 0, 0); }));
  st.W.forEach((w, i) => { U.ocW.value[i].set(w.dx, w.dz, w.k, w.A); U.ocW2.value[i].set(w.Q, w.w, w.ph, w.chop ? 1 : 0); }); U.ocN.value = st.W.length;
  // ripple normal map: reuse parts/water.js rippleHeight + materials heightToNormal
  { const [{rippleHeight}, {heightToNormal, blurWrap}] = await Promise.all([import('./water.js'), import('./materials.js')]), n = 128, h = rippleHeight(n, 5), px = heightToNormal(h, n, n, 4.5);
    const f = isoNoise(n, blurWrap);
    for (let i = 0; i < n * n; i++) px[i * 4 + 2] = Math.round(f[i] * 255);   // b = tiling isotropic noise (blurred white noise, 3 scales: foam break-up, dapples)
    const tx = new T.DataTexture(px, n, n, T.RGBAFormat); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true; u('ocRippleU', tx); }
  { const D = detailBake(), n = D.n, px = new Uint8Array(n * n * 4);   // SEA-1b detail field: r g = slopes (wind frame), b = lace
    for (let i = 0; i < n * n; i++) { px[i * 4] = Math.round((D.sx[i] * .5 + .5) * 255); px[i * 4 + 1] = Math.round((D.sz[i] * .5 + .5) * 255); px[i * 4 + 2] = Math.round(D.lace[i] * 255); px[i * 4 + 3] = 255; }
    const tx = new T.DataTexture(px, n, n, T.RGBAFormat); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.anisotropy = 4; tx.needsUpdate = true;
    u('ocDetail', tx); u('ocDVar', new T.Vector3(D.var, D.slopeK, 0)); }
  // SEA-1d: the baked FFT field (opt-in `fft: {bake: 'renders/cache/ocean/fft-7', ...OCEAN.fft overrides}`); missing bake → the SEA-1c detail + a note
  let FFT = null;
  if (spec.fft) { const P = {...OCEAN.fft, ...spec.fft}; try { const url = x => new URL(P.bake + x, base ?? location.href).href, meta = await (await fetch(url('.json'))).json(), buf = await (await fetch(url('.bin'))).arrayBuffer();
      if (buf.byteLength !== meta.n * meta.n * meta.frames * 4) throw new Error('bake size');
      const tx = new T.DataArrayTexture(new Uint8Array(buf), meta.n, meta.n, meta.frames); tx.format = T.RGBAFormat; tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
      u('ocFFT', tx); u('ocFT', P.tiles.map(l => new T.Vector4(l.size, Math.cos(l.ang * Math.PI / 180), Math.sin(l.ang * Math.PI / 180), l.t))); u('ocFTp', new T.Vector4(meta.period, meta.frames, meta.slopeK, meta.slopeVar));
      u('ocFM', new T.Vector4(P.slick, P.gust, P.row[0], P.row[1])); u('ocFM2', new T.Vector4(P.drift[0], P.drift[1], P.outside, P.rows)); u('ocFK', new T.Vector4(...P.path, ...P.cap)); u('ocFK2', new T.Vector4(...P.lanPath, P.kA, P.kB)); u('ocFLr', P.lanReach); u('ocFWr', P.hullReach);
      u('ocLanG', Array.from({length: Math.floor(MAXL / 8) + 1}, () => new T.Vector4())); u('ocWkG', Array.from({length: Math.floor(OCEAN.maxWakes / 8) + 1}, () => new T.Vector4())); u('ocSpG', Array.from({length: Math.floor(OCEAN.maxSplash / 8) + 1}, () => new T.Vector4()));
      FFT = {meta, P}; st.fft = meta; } catch (e) { st.fftFallback = `fft bake ${P.bake}: SEA-1c detail (${e.message})`; } }
  const DEF = (FFT ? '#define OC_FFT\n' : ''), LMAX = src => src.replace(`#define OC_MAXL ${OCEAN.maxLanterns}`, `#define OC_MAXL ${MAXL}`);
  const HDR = {};
  async function setLight(name) {
    const L = typeof name === 'string' ? OCEAN.lights[name] : name; st.light = L; st.lightName = typeof name === 'string' ? name : 'custom';
    let k = dirOf(L.key.az, L.key.el); U.ocKeyDir.value.set(...k); U.ocKeyCol.value.copy(col3(T, L.key.color)).multiplyScalar(L.key.I); U.ocGlow.value = L.key.glow ?? .3;
    U.ocFogCol.value.copy(col3(T, L.fog.color)); U.ocFogP.value.set(L.fog.near, L.fog.far, L.fog.top); U.ocFogSky.value.copy(col3(T, L.sky.hor)).multiply(col3(T, L.sky.tint ?? '#ffffff')); U.ocUnderCol.value.copy(col3(T, L.under.color)); U.ocUnderFar.value = L.under.far;
    U.ocSkyTint.value.copy(col3(T, L.sky.tint ?? '#ffffff')); U.ocSkyTop.value.copy(col3(T, L.sky.top)); U.ocSkyHor.value.copy(col3(T, L.sky.hor)); U.ocSkyK.value = L.sky.k ?? 1; U.ocSkyRot.value = L.sky.rot ?? 0; U.ocSkyTilt.value.set(0, 0, 0, 0);
    U.ocDisc.value.set(L.key.disc ?? .9995, L.key.discK ?? 4, 0); U.ocStars.value = L.sky.stars ?? 0; const C = L.sky.clouds ?? {}; U.ocCloud.value.set(C.cover ?? 0, C.scale ?? .9, C.lit ?? .4, C.alpha ?? .9); U.ocCloudCol.value.copy(col3(T, C.color ?? '#9aa3ad')); U.ocReflK.value = L.water.refl ?? .75; U.ocSpecK.value = L.water.spec ?? 1;
    const PW = LK.palette ? (OCEAN.palettes[LK.palette]?.[L.base ?? name] ?? {}) : {}, Wc = {...L.water, ...PW};   // SEA-1d opt-in palette (custom lights name their preset in `base`)
    U.ocDeep.value.copy(col3(T, Wc.deep)); U.ocScatter.value.copy(col3(T, Wc.scatter)); U.ocFoamCol.value.copy(col3(T, Wc.foam));
    U.ocAmb.value.copy(col3(T, L.amb)).multiplyScalar(L.ambI * (Wc.amb ?? .7)); U.ocHullCol.value.copy(col3(T, L.water.hull ?? '#4f3a2b')).multiply(col3(T, L.amb)).multiplyScalar(L.ambI * .7);
    U.ocSkyHdr.value = 0; st.skyFallback = null;
    const HK = L.sky.hdriUrl ?? L.sky.hdri;   // KRAKEN-1d opt-in sky.hdriUrl: an HDRI anywhere under base (e.g. the CC0 cache)
    if (HK && base) { try { if (!HDR[HK]) { const {HDRLoader} = await import('three/addons/loaders/HDRLoader.js'); const tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL(L.sky.hdriUrl ?? 'assets/hdri/' + L.sky.hdri, base).href);
        tx.minFilter = tx.magFilter = T.LinearFilter; tx.generateMipmaps = false; tx.wrapS = T.RepeatWrapping; HDR[HK] = tx; } U.ocSkyTex.value = HDR[HK]; U.ocSkyHdr.value = 1; }
      catch (e) { st.skyFallback = `hdri ${HK}: gradient (${e.message})`; } }
    U.ocSkyMax.value = L.sky.max ?? 1e6; st.hdrSun = null;
    const hdrLoaded = U.ocSkyHdr.value > .5;
    if (hdrLoaded && L.sky.sunLock) {   // SHIP-3b opt-in: the key light takes the HDRI's own sun elevation, the HDRI is turned so its sun sits on the key azimuth (one sun, real clouds around it)
      const tx = HDR[HK], im = tx.image, w = im.width, h = im.height, ch = im.data.length / (w * h), D = im.data, f = v => T.DataUtils.fromHalfFloat(v); let best = -1, bx = 0, by = 0;
      for (let y = 0; y < h; y++) { const el = (.5 - (y + .5) / h) * Math.PI; if (Math.abs(el) > 1.4) continue; for (let x = 0; x < w; x++) { const o = (y * w + x) * ch, l = D instanceof Uint16Array ? f(D[o]) + f(D[o + 1]) + f(D[o + 2]) : D[o] + D[o + 1] + D[o + 2]; if (l > best) { best = l; bx = x; by = y; } } }
      const v = tx.flipY ? 1 - (by + .5) / h : (by + .5) / h, uS = (bx + .5) / w, elS = Math.max(L.sky.sunEl?.[0] ?? 5, Math.min(L.sky.sunEl?.[1] ?? 30, (v - .5) * 180)); k = dirOf(L.key.az, elS);
      if (L.sky.raiseTo != null) { const elH = (v - .5) * 180, kLow = dirOf(L.key.az, elH); k = dirOf(L.key.az, L.sky.raiseTo); const ax = new T.Vector3(...kLow).cross(new T.Vector3(...k)), n = ax.length();   // STAGES-1 opt-in (owner 2026-12-10): the sun raised to sky.raiseTo deg; the drawn HDRI is tilted about the horizontal axis
        if (n > 1e-6) { ax.divideScalar(n); U.ocSkyTilt.value.set(ax.x, ax.y, ax.z, -(L.sky.raiseTo - elH) * Math.PI / 180); } }   // perpendicular to the sun azimuth by -(raiseTo - hdri sun el): a sky direction d samples the HDRI at R^-1 d, so the HDRI sun appears at raiseTo
      U.ocKeyDir.value.set(...k); U.ocSkyRot.value = uS - (Math.atan2(k[2], k[0]) / (2 * Math.PI) + .5); st.hdrSun = {u: +uS.toFixed(3), el: +((v - .5) * 180).toFixed(1), keyEl: +(L.sky.raiseTo ?? elS).toFixed(1), tilt: +(U.ocSkyTilt.value.w * 180 / Math.PI).toFixed(2), rot: +U.ocSkyRot.value.toFixed(3), peak: +best.toFixed(1)}; }
    if (hdrLoaded && L.sky.hideHdri) U.ocSkyHdr.value = 0;   // SHIP-3c opt-in: the HDRI only lends its sun elevation; the visible sky + reflections stay our dome (no land / buildings from a city HDRI)
    st.skyHdrVisible = U.ocSkyHdr.value > .5;
    key.color.copy(col3(T, L.key.color)); key.intensity = L.key.I; key.position.set(...k.map(v => v * 400)); hemi.color.copy(col3(T, L.amb)); hemi.groundColor.copy(col3(T, L.ground)); hemi.intensity = L.ambI;
    return st;
  }
  // lights for everything else in the scene (ships, kraken): one key (sun / moon) + hemisphere ambient
  const key = new T.DirectionalLight('#ffffff', 1), hemi = new T.HemisphereLight('#ffffff', '#444444', 1); key.name = 'ocean_key'; hemi.name = 'ocean_amb'; scene.add(key, key.target, hemi);
  // the polar mesh (distance LOD)
  const R = polarRings(M), NA = M.sectors, pos = new Float32Array(R.length * NA * 3 + 3), idx = [];
  for (let i = 0; i < R.length; i++) for (let j = 0; j < NA; j++) { const a = j / NA * Math.PI * 2 + (i % 2) * Math.PI / NA, o = (i * NA + j) * 3; pos[o] = Math.cos(a) * R[i]; pos[o + 2] = Math.sin(a) * R[i]; }
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + (j + 1) % NA, c = (i + 1) * NA + j, d = (i + 1) * NA + (j + 1) % NA; idx.push(a, b, c, b, d, c); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const wMat = new T.ShaderMaterial({uniforms: U, vertexShader: GLSL_COMMON + WATER_VERT, fragmentShader: DEF + GLSL_COMMON + GLSL_SKY + LMAX(WATER_FRAG), side: T.DoubleSide, extensions: {}});
  const mesh = new T.Mesh(geo, wMat); mesh.name = 'ocean'; mesh.frustumCulled = false; mesh.renderOrder = 0; scene.add(mesh);
  const sky = new T.Mesh(new T.SphereGeometry(4200, 48, 24), new T.ShaderMaterial({uniforms: U, vertexShader: POS_VERT, fragmentShader: GLSL_COMMON + GLSL_SKY + SKY_FRAG, side: T.BackSide, depthWrite: false}));
  sky.name = 'ocean_sky'; sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  // under: light shafts (additive vertical cards hanging from the surface, wrapped around the camera) + marine snow
  const under = new T.Group(); under.name = 'ocean_under'; scene.add(under);
  const SH = 30, shaftMat = new T.ShaderMaterial({uniforms: {...U, ocShaft: {value: 0}}, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: `varying vec2 vUv; ${POS_VERT.replace('void main() {', 'void main() { vUv = uv;')}`,
    fragmentShader: GLSL_COMMON + `uniform float ocShaft; varying vec3 vW; varying vec2 vUv; void main() { float x = 1. - abs(vUv.x * 2. - 1.); float a = pow(x, 2.2) * pow(vUv.y, 1.6) * (.75 + .25 * sin(vUv.x * 17. + ocTime * .7));
      float dist = length(vW - cameraPosition); a *= exp(-dist / (ocUnderFar * 1.6)) * ocShaft; gl_FragColor = vec4(ocKeyCol * .22 * a + ocUnderCol * .8 * a, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const shafts = Array.from({length: SH}, (_, i) => { const m = new T.Mesh(new T.PlaneGeometry(3 + 5 * hash(i + 9), 70), shaftMat); m.userData.seed = i; m.frustumCulled = false; under.add(m); return m; });
  const NS = 7000, sp = new Float32Array(NS * 3), sseed = new Float32Array(NS * 3); for (let i = 0; i < NS * 3; i++) sseed[i] = hash(i + 101);
  const snowGeo = new T.BufferGeometry(); snowGeo.setAttribute('position', new T.BufferAttribute(sp, 3));
  const snow = new T.Points(snowGeo, new T.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv; gl_PointSize = clamp(160. / -mv.z, 1.5, 5.); }`,
    fragmentShader: GLSL_COMMON + `varying vec3 vW; void main() { vec2 c = gl_PointCoord - .5; float a = 1. - smoothstep(.2, .5, length(c)); float dist = length(vW - cameraPosition);
      gl_FragColor = vec4(vec3(.5, .62, .66) * (.6 + ocKeyCol * .12) + ocUnderCol * .6, a * .95 * exp(-dist / 30.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}));
  snow.frustumCulled = false; under.add(snow);
  // spray points
  const SPN = 2400, spr = new Float32Array(SPN * 3), spa = new Float32Array(SPN), sprGeo = new T.BufferGeometry(); sprGeo.setAttribute('position', new T.BufferAttribute(spr, 3)); sprGeo.setAttribute('alpha', new T.BufferAttribute(spa, 1));
  const spray = new T.Points(sprGeo, new T.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute float alpha; varying float vA; varying vec3 vW; void main() { vA = alpha; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv; gl_PointSize = clamp(260. / -mv.z, 1.5, 22.); }`,
    fragmentShader: GLSL_COMMON + `uniform vec3 ocFoamCol; uniform vec3 ocAmb; varying float vA; varying vec3 vW; void main() { vec2 c = gl_PointCoord - .5; float a = (1. - smoothstep(.15, .5, length(c))) * vA;
      gl_FragColor = vec4(ocFog(ocFoamCol * (ocAmb + ocKeyCol * .35), vW), a * .8);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}));
  spray.frustumCulled = false; spray.name = 'ocean_spray'; scene.add(spray);
  let ships = [], camState = {y: 0};
  // material patch: any MeshStandard/Physical/Lambert/Basic material takes the ocean fog (above: the horizon wall; below: deep blue) per pixel
  function patch(m) {
    if (m.userData.ocean) return m; m.userData.ocean = true; m.fog = false; const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOcW;').replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 ow = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          ow = instanceMatrix * ow;
        #endif
        vOcW = (modelMatrix * ow).xyz; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOcW;\n' + GLSL_COMMON).replace('#include <opaque_fragment>', 'outgoingLight = ocFog(outgoingLight, vOcW);\n#include <opaque_fragment>'); };
    const k0 = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => (k0 ? k0() : '') + '|ocean1'; m.needsUpdate = true; return m;
  }
  const setG = (arr, G) => arr.forEach((v, i) => G[i] ? v.set(...G[i]) : v.set(0, 0, 0, 0));
  function update(t, camera) {
    U.ocTime.value = t; st.t = t; const cp = camera.position, snap = 2; st.centre = [Math.round(cp.x / snap) * snap, Math.round(cp.z / snap) * snap]; U.ocCentre.value.set(...st.centre);
    if (st.swirl) { U.ocSwirl.value.set(st.swirl.at[0], st.swirl.at[1], st.swirl.strength > 0 ? st.swirl.strength * OCEAN.swirl.omega : 0, st.swirl.radius); const P = swirlPhases(st, t); U.ocSwirlT.value.set(P[0][0], P[1][0], P[0][1]); U.ocSwirlK.value = st.swirl.strength; } else U.ocSwirl.value.set(0, 0, 0, 1);
    if (st.funnel) U.ocFunnel.value.set(st.funnel.at[0], st.funnel.at[1], st.funnel.radius, st.funnel.depth); else U.ocFunnel.value.set(0, 0, 1, 0);
    U.ocFunnelS.value.set(st.funnel?.shape === 'bowl' ? 2 : st.funnel?.shape === 'vortex' ? 1 : 0, st.funnel?.core ?? (st.funnel?.radius ?? 1) * (st.funnel?.shape === 'bowl' ? .12 : .16), st.funnelLook?.arms ?? 0, st.funnel?.pow ?? 1.6);
    if (st.calm) U.ocCalm.value.set(st.calm.at[0], st.calm.at[1], st.calm.radius, st.calm.k); else U.ocCalm.value.set(0, 0, 0, 1);
    { // splash rings: the spec's events + ocean.splash() + hull bob, all pure functions of t; the OCEAN.maxSplash live ones nearest the view centre
      const fw = new T.Vector3(); camera.getWorldDirection(fw); const gy = fw.y < -.05 ? (cp.y - st.level) / -fw.y : 40, gx = cp.x + fw.x * Math.min(gy, 40), gz = cp.z + fw.z * Math.min(gy, 40), own = new Set(st.splashes);
      const ev = splashEvents(st, ships, t).map(e => ({e, d: Math.hypot(e.x - gx, e.z - gz) - 30 * e.strength - (own.has(e) ? 1e4 : 0)})).sort((a, b) => a.d - b.d || a.e.t0 - b.e.t0).slice(0, OCEAN.maxSplash);
      let evs = ev.map(x => x.e); if (FFT) { const G = groups8(evs, e => [e.x, e.z], e => (OCEAN.ripple.speed + OCEAN.ripple.speedK * e.strength) * Math.max(0, t - e.t0) + 6.5); evs = G.order; setG(U.ocSpG.value, G.groups); }
      U.ocSpN.value = evs.length; evs.forEach((e, i) => U.ocSp.value[i].set(e.x, e.z, e.t0, e.strength)); }
    U.ocNear.value = camera.near; camera.getWorldDirection(U.ocFwd.value);
    const h = heightAt(st, cp.x, cp.z, t), d = cp.y - h, band = .9 + camera.near * 2.5;   // the near plane can only cross the surface inside this band
    U.ocUnderMode.value = d > band ? 0 : d < -band ? 1 : -1; camState = {y: cp.y, h, d, mode: U.ocUnderMode.value};
    sky.position.copy(cp);
    const vis = d < band; under.visible = vis; U.ocUnderFar.value = st.under2?.far ?? st.light.under.far;
    if (vis) { shaftMat.uniforms.ocShaft.value = (st.light.under.shafts ?? .5) * smooth(-band, band * .2, -d + band * .2);
      const W = 56; shafts.forEach((m, i) => { const sx = hash(i + 1) * W, sz = hash(i + 2) * W, x = cp.x + ((((sx - cp.x) % W) + W) % W) - W / 2, z = cp.z + ((((sz - cp.z) % W) + W) % W) - W / 2;
        m.position.set(x + Math.sin(t * .2 + i) * .6, st.level - 35, z); m.rotation.set(0, Math.atan2(cp.x - x, cp.z - z), (hash(i + 3) - .5) * .25); });
      const B = 40; for (let i = 0; i < NS; i++) { const o = i * 3; for (let a = 0; a < 3; a++) { const c = [cp.x, cp.y, cp.z][a], s0 = sseed[o + a] * B + (a === 1 ? -t * .15 : Math.sin(t * .3 + i) * .2); sp[o + a] = c + ((((s0 - c) % B) + B) % B) - B / 2; } }
      snowGeo.attributes.position.needsUpdate = true; }
    if (ships.length && spec.spray !== false) { const S = sprayParticles(st, ships.filter(s => Math.hypot(s.at[0] - cp.x, s.at[1] - cp.z) < 140).slice(0, 24), t, {per: 48});
      const n = Math.min(SPN, S.alpha.length); spr.set(S.pos.slice(0, n * 3)); spa.fill(0); spa.set(S.alpha.slice(0, n)); sprGeo.setDrawRange(0, n); sprGeo.attributes.position.needsUpdate = sprGeo.attributes.alpha.needsUpdate = true; }
    let wk = [...ships].sort((a, b) => (b.speed ? 1e6 : 0) - (a.speed ? 1e6 : 0) + Math.hypot(a.at[0] - cp.x, a.at[1] - cp.z) - Math.hypot(b.at[0] - cp.x, b.at[1] - cp.z)).slice(0, OCEAN.maxWakes);
    if (FFT) { const G = groups8(wk, s => s.at, s => s.speed ? s.L + 60 + s.speed * 25 + 2 : s.L * .5 + FFT.P.hullReach + 1); wk = G.order; setG(U.ocWkG.value, G.groups); }
    U.ocWakeN.value = wk.length;
    wk.forEach((s, i) => { U.ocWake.value[i].set(s.at[0], s.at[1], (s.yawNow ?? s.yaw ?? 0) * Math.PI / 180, s.speed ?? 0); U.ocWake2.value[i].set(s.B, s.L, s.free ?? 2, s.pose?.y ?? st.level); });
    return camState;
  }
  function setLanterns(list) { let L = list.slice(0, MAXL); if (FFT) { const G = groups8(L, l => [l.p[0], l.p[2]], () => FFT.P.lanReach + 1); L = G.order; setG(U.ocLanG.value, G.groups); } U.ocLanN.value = L.length; const k = st.light?.lantern ?? 1;
    L.forEach((l, i) => { U.ocLan.value[i].set(l.p[0], l.p[1], l.p[2], (l.I ?? 1) * k); U.ocLanCol.value[i].copy(col3(T, l.color ?? '#ffb766')); }); }
  await setLight(spec.light ?? 'dusk');
  return {state: st, mesh, sky, under, spray, key, hemi, uniforms: U, setLight, update, patch, setLanterns, setShips: s => { ships = s; },
    splash: (x, z, strength = 1, t0 = 0) => { st.splashes.push({x, z, t0, strength}); }, clearSplashes: () => { st.splashes = [...(st.splashes0 ?? [])]; }, setCalm: c => { st.calm = c ? {at: c.at ?? [0, 0], radius: c.radius ?? 40, k: c.k ?? OCEAN.calm.k} : null; }, setSwirl: s => { st.swirl = s ? {at: s.at ?? [0, 0], strength: s.strength ?? 0, radius: s.radius ?? OCEAN.swirl.radius, t0: s.t0 ?? 0} : null; },
    setFunnel: f => { st.funnel = f ? {at: f.at ?? [0, 0], radius: f.radius ?? 20, depth: f.depth ?? 0, shape: f.shape, core: f.core, pow: f.pow} : null; }, cam: () => camState,
    // SEA-2 opt-in: whirlpool look (arms strength, glow [r, g, b] linear, dark {front, k}, spin angle rad) and UNDER2 (parts/underwater.js UNDER2 preset or null)
    setFunnelLook: L => { st.funnelLook = L ?? null; const g = L?.glow ?? [0, 0, 0]; U.ocFunnelG.value.set(g[0], g[1], g[2], L?.deepDark ?? 0); U.ocFunnelD.value.set(L?.dark?.front ?? 0, L?.dark?.k ?? 0, L?.spin ?? 0, 0); },
    setUnder2: P => { st.under2 = P ?? null; U.ocU2.value.set(P ? 1 : 0, P?.caustics ?? 0, P?.lift ?? 1, P?.ramp ?? 100); if (P) { U.ocUCol.value.copy(col3(T, P.color)); U.ocUDeep.value.copy(col3(T, P.deep)); } },
    setHullRefl: on => { U.ocS1Perf.value.x = on ? 1 : 0; }, setHullContact: on => { U.ocHullK.value.set(on ? 1 : 0, on ? 0 : 1); }, setHullReflSoft: k => { U.ocHullSoft.value.set(k == null ? 0 : 1, k ?? 1); }, setCheapRefl: on => { U.ocS1Perf.value.y = on ? 1 : 0; },
    setReach: (lan = null, hull = null) => { if (FFT) { U.ocFLr.value = lan ?? FFT.P.lanReach; U.ocFWr.value = hull ?? FFT.P.hullReach; } },
    install(sc = scene, cam = null) { const prev = sc.onBeforeRender; sc.onBeforeRender = (r, s, c, rt) => { prev?.(r, s, c, rt); update(st.t ?? 0, cam ?? c); }; },
    triangles: () => idx.length / 3};
}
