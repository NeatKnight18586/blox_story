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
      {dir: -42, L: 17, A: .11, s: .7, chop: true}, {dir: 78, L: 9.3, A: .06, s: .7, chop: true}, {dir: 4, L: 5.6, A: .035, s: .6, chop: true}],
      foam: [.1, .3], ripple: .55, resid: .85},
    swell: {waves: [
      {dir: 15, L: 140, A: 1.5, s: .7}, {dir: -22, L: 80, A: .8, s: .7}, {dir: 48, L: 45, A: .38, s: .7},
      {dir: -40, L: 19, A: .16, s: .75, chop: true}, {dir: 80, L: 10, A: .08, s: .75, chop: true}, {dir: 2, L: 6, A: .045, s: .7, chop: true}],
      foam: [.08, .26], ripple: .7, resid: .9},
  },
  // light presets (data): sun / moon key, ambient, sky (HDRI file in assets/hdri or a gradient), fog wall, water colours, underwater, lanterns
  lights: {
    dusk: {key: {az: 248, el: 7, color: '#ffae72', I: 2.8, disc: .9994, discK: 6, glow: .7}, amb: '#97a3bb', ambI: 1.25, ground: '#4a4f52',
      sky: {hdri: null, top: '#2f4a7d', hor: '#f0a878', tint: '#ffffff', clouds: {cover: .62, scale: 1.5, lit: 1, alpha: .95, color: '#5e5f78'}},
      fog: {color: '#b9a194', near: 170, far: 820, top: .085}, water: {deep: '#24474a', scatter: '#6a8c7e', foam: '#eceee8', amb: 1.5, refl: .6},
      under: {color: '#3a5a5f', far: 50, shafts: .9}, lantern: .3, ev: 0},
    night: {key: {az: 150, el: 24, color: '#c3d3ff', I: 1.5, disc: .99955, discK: 9, glow: .35, moon: true}, amb: '#6a80ad', ambI: 1.15, ground: '#22303e',
      sky: {hdri: null, top: '#0f1e44', hor: '#6a84ad', tint: '#ffffff', stars: 1, clouds: {cover: .45, scale: 1.1, lit: .8, alpha: .85, color: '#33425f'}}, fog: {color: '#5f789f', near: 160, far: 760, top: .09},
      water: {deep: '#172d36', scatter: '#55707a', foam: '#c9d2dd', amb: 1.3, refl: .2, spec: .3}, under: {color: '#2b414d', far: 44, shafts: .55}, lantern: 1.6, ev: 0},
    morning: {key: {az: 112, el: 19, color: '#ffe6c6', I: 3.2, disc: .9995, discK: 4, glow: .35}, amb: '#a7b8c8', ambI: 1.3, ground: '#5d6660',
      sky: {hdri: null, top: '#6a90c0', hor: '#dcdfd6', tint: '#ffffff', clouds: {cover: .5, scale: 1.3, lit: .55, alpha: .9, color: '#aab2bc'}},
      fog: {color: '#c6cdc8', near: 140, far: 700, top: .08}, water: {deep: '#264b4e', scatter: '#719283', foam: '#f1f2ee', amb: 1.45, refl: .62},
      under: {color: '#3b6066', far: 56, shafts: 1.0}, lantern: .3, ev: 0},
  },
  swirl: {omega: .35, radius: 90, period: 4},   // strength 1 → .35 rad/s at the centre, falling off as 1 / (1 + (r / radius)²); flow-map period (s)
  lod: [260, 620], mesh: {rings: 161, sectors: 384, a: 6.25, b: .04}, maxWaves: 8, maxLanterns: 24, maxWakes: 8,
};

// ---------- pure maths ----------
export function waveSet(sea = 'calm') {
  const S = typeof sea === 'string' ? OCEAN.seas[sea] : sea, N = S.waves.length;
  return S.waves.map((w, i) => { const a = w.dir * Math.PI / 180, k = 2 * Math.PI / w.L;
    return {dx: Math.cos(a), dz: Math.sin(a), k, A: w.A, Q: w.s / (k * N), w: Math.sqrt(G * k), ph: ((i * 2.3999632) % (2 * Math.PI)), chop: !!w.chop}; });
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
export const funnelH = (o, x, z) => { const F = o.funnel; if (!F || !(F.depth > 0)) return 0; const dx = x - F.at[0], dz = z - F.at[1]; return F.depth * Math.exp(-(dx * dx + dz * dz) / (F.radius * F.radius)); };
export const lodFade = (o, x, z) => 1 - smooth(o.lod[0], o.lod[1], Math.hypot(x - o.centre[0], z - o.centre[1]));
// displacement of the undisplaced grid point p0 (exactly the vertex shader)
export function dispAt(o, x, z, t) {
  const f = lodFade(o, x, z), ph = o.swirl?.strength > 0 ? swirlPhases(o, t) : [[0, 1]]; let X = 0, Y = 0, Z = 0;
  for (const [tau, wt] of ph) { if (wt <= 0) continue; const [qx, qz] = warp(o, x, z, tau);
    for (const w of o.W) { const g = (w.chop ? f : 1) * wt, th = w.k * (w.dx * qx + w.dz * qz) - w.w * t + w.ph, c = Math.cos(th), s = Math.sin(th);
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
  return {y: sh / n, pitch: Math.atan(su / uu), roll: Math.atan(sv / vv)};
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
// the polar grid: ring radii (geometric spacing = distance LOD)
export const polarRings = (M = OCEAN.mesh) => Array.from({length: M.rings}, (_, i) => M.a * (Math.exp(M.b * i) - 1));
export function oceanState(spec = {}) {
  const sea = spec.sea ?? 'calm', S = typeof sea === 'string' ? OCEAN.seas[sea] : sea;
  const o = {W: waveSet(S), sea: S, level: spec.level ?? 0, centre: [0, 0], lod: spec.lod ?? OCEAN.lod, swirl: spec.swirl ? {at: spec.swirl.at ?? [0, 0], strength: spec.swirl.strength ?? 0, radius: spec.swirl.radius ?? OCEAN.swirl.radius, t0: spec.swirl.t0 ?? 0} : null,
    funnel: spec.funnel ? {at: spec.funnel.at ?? [0, 0], radius: spec.funnel.radius ?? 20, depth: spec.funnel.depth ?? 0} : null};
  o.ampSum = o.W.reduce((a, w) => a + w.A, 0);
  return Object.assign(o, {heightAt: (x, z, t) => heightAt(o, x, z, t), normalAt: (x, z, t) => normalAt(o, x, z, t), dispAt: (x, z, t) => dispAt(o, x, z, t), floatPose: (sh, t) => floatPose(o, sh, t), swirlAt: (x, z) => swirlAt(o, x, z)});
}

// ---------- GLSL (the same maths) ----------
const GLSL_COMMON = `
#define OC_MAXW ${OCEAN.maxWaves}
uniform vec4 ocW[OC_MAXW]; uniform vec4 ocW2[OC_MAXW]; uniform int ocN; uniform float ocTime; uniform float ocLevel; uniform vec2 ocCentre; uniform vec2 ocLod;
uniform vec4 ocSwirl; uniform vec3 ocSwirlT; uniform vec4 ocFunnel; uniform float ocNear; uniform vec3 ocFwd; uniform float ocUnderMode;
uniform sampler2D ocRippleU; uniform vec3 ocFogCol; uniform vec3 ocFogP; uniform vec3 ocUnderCol; uniform float ocUnderFar; uniform vec3 ocKeyDir; uniform vec3 ocKeyCol; uniform float ocGlow;
vec2 ocWarpT(vec2 p, float tau) { if (ocSwirl.z <= 0.) return p; vec2 d = p - ocSwirl.xy; float r2 = dot(d, d) / (ocSwirl.w * ocSwirl.w); float th = ocSwirl.z * tau / (1. + r2); float c = cos(th), s = sin(th); return ocSwirl.xy + vec2(c * d.x - s * d.y, s * d.x + c * d.y); }
vec2 ocWarp(vec2 p) { return ocWarpT(p, ocSwirlT.z > .5 ? ocSwirlT.x : ocSwirlT.y); }   // the heavier phase (foam, ripples)
float ocFade(vec2 p) { return 1. - smoothstep(ocLod.x, ocLod.y, length(p - ocCentre)); }
float ocFunnelH(vec2 p) { if (ocFunnel.w <= 0.) return 0.; vec2 d = p - ocFunnel.xy; return ocFunnel.w * exp(-dot(d, d) / (ocFunnel.z * ocFunnel.z)); }
vec3 ocDispQ(vec2 q, float f, float wt) { vec3 d = vec3(0.);
  for (int i = 0; i < OC_MAXW; i++) { if (i >= ocN) break; vec4 a = ocW[i], b = ocW2[i]; float g = (b.w > .5 ? f : 1.) * wt; float th = a.z * dot(a.xy, q) - b.y * ocTime + b.z; float c = cos(th), s = sin(th);
    d.xz += g * b.x * a.xy * c; d.y += g * a.w * s; }
  return d; }
vec3 ocDisp(vec2 p) { float f = ocFade(p); vec3 d;
  if (ocSwirl.z <= 0.) d = ocDispQ(p, f, 1.); else d = ocDispQ(ocWarpT(p, ocSwirlT.x), f, ocSwirlT.z) + ocDispQ(ocWarpT(p, ocSwirlT.y), f, 1. - ocSwirlT.z);
  d.y -= ocFunnelH(p); return d; }
float ocHeight(vec2 xz) { vec2 p = xz; for (int k = 0; k < 4; k++) p = xz - ocDisp(p).xz; return ocLevel + ocDisp(p).y; }
vec3 ocHorizon(vec3 d) { vec2 h = normalize(vec2(d.x, d.z) + 1e-5), k = normalize(vec2(ocKeyDir.x, ocKeyDir.z) + 1e-5); float g = pow(max(dot(h, k), 0.), 6.) * (1. - smoothstep(0., .5, abs(d.y)));
  float az = atan(h.y, h.x), bank = texture2D(ocRippleU, vec2(az * 2.2, d.y * 9. + .3)).z * .6 + texture2D(ocRippleU, vec2(az * 7.1, d.y * 31.)).z * .4;
  return (ocFogCol + ocKeyCol * ocGlow * g * .35) * (.84 + .32 * bank); }
float ocFilm;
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
  return mix(a, b, u) * (1. - .5 * ocFilm) + ocFilm * .08 * ocUnderCol; }
`;
const GLSL_SKY = `
uniform sampler2D ocSkyTex; uniform float ocSkyHdr; uniform float ocSkyK; uniform float ocSkyRot; uniform vec3 ocSkyTint; uniform vec3 ocSkyTop; uniform vec3 ocSkyHor;
uniform vec3 ocDisc; uniform float ocStars; uniform vec4 ocCloud; uniform vec3 ocCloudCol;
float ocHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ocH2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ocN2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ocH2(i), ocH2(i + vec2(1., 0.)), f.x), mix(ocH2(i + vec2(0., 1.)), ocH2(i + 1.), f.x), f.y); }
float ocFbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * ocN2(p); p = p * 2.03 + 1.7; a *= .5; } return s; }
vec3 ocSkyRaw(vec3 d) { vec3 c;
  if (ocSkyHdr > .5) { float u = atan(d.z, d.x) / 6.2831853 + .5 + ocSkyRot; float v = .5 + asin(clamp(d.y, -1., 1.)) / 3.1415927; c = textureLod(ocSkyTex, vec2(fract(u), clamp(v, .001, .999)), 0.).rgb * ocSkyK; }
  else c = mix(ocSkyHor, ocSkyTop, pow(clamp(d.y, 0., 1.), .55));
  c *= ocSkyTint; float sd = dot(d, ocKeyDir);
  if (ocCloud.x > 0. && d.y > 0.) {   // procedural cloud deck (a plane at height 1, perspective-correct), lit from the key side
    vec2 cp = d.xz / (d.y + .06) * ocCloud.y + vec2(ocTime * .004, ocTime * .0015); float n = ocFbm(cp), cl = smoothstep(1. - ocCloud.x, 1. - ocCloud.x + .22, n) * smoothstep(0., .035, d.y);
    float lit = pow(max(sd * .5 + .5, 0.), 3.); float edge = 1. - smoothstep(0., .25, n - (1. - ocCloud.x)); vec3 cc = mix(ocCloudCol, ocCloudCol + ocKeyCol * ocCloud.z, lit * (.4 + .9 * edge)) * (.7 + .55 * ocFbm(cp * 3.1 + 5.));
    c = mix(c, cc, cl * ocCloud.w); }
  c += ocKeyCol * (smoothstep(ocDisc.x, ocDisc.x + .00025, sd) * ocDisc.y + pow(max(sd, 0.), 40.) * .18 * ocGlow + pow(max(sd, 0.), 6.) * .08 * ocGlow);
  if (ocStars > 0.) { vec3 q = floor(d * 380.); float h = ocHash(q); c += vec3(.9, .95, 1.) * step(.9975, h) * ocStars * .7 * smoothstep(.05, .3, d.y); }
  return c; }
vec3 ocSky(vec3 d) { return mix(ocSkyRaw(d), ocHorizon(d), 1. - smoothstep(-.01, ocFogP.z, d.y)); }
`;
const WATER_VERT = `
varying vec3 vW; varying vec2 vP0;
void main() { vec2 p0 = position.xz + ocCentre; vec3 d = ocDisp(p0); vW = vec3(p0.x + d.x, ocLevel + d.y, p0.y + d.z); vP0 = p0; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const WATER_FRAG = `
#define OC_MAXL ${OCEAN.maxLanterns}
#define OC_MAXK ${OCEAN.maxWakes}
uniform vec3 ocDeep; uniform vec3 ocScatter; uniform vec3 ocFoamCol; uniform vec3 ocAmb; uniform vec2 ocFoamJ; uniform float ocAmpSum; uniform sampler2D ocRipple; uniform float ocRippleK;
uniform float ocReflK; uniform float ocResid; uniform float ocSpecK; uniform vec4 ocLan[OC_MAXL]; uniform vec3 ocLanCol[OC_MAXL]; uniform int ocLanN; uniform vec4 ocWake[OC_MAXK]; uniform vec2 ocWake2[OC_MAXK]; uniform int ocWakeN; uniform float ocSwirlK;
varying vec3 vW; varying vec2 vP0;
void main() {
  vec2 q = ocWarp(vP0); float f = ocFade(vP0), fw = length(fwidth(vP0)); vec3 Tx = vec3(1., 0., 0.), Tz = vec3(0., 0., 1.); float Jx = 1., Jz = 1., Jxz = 0.;   // J*: the swell-only Jacobian (crest foam without the chop lattice)
  for (int ph = 0; ph < 2; ph++) { float wt = ocSwirl.z <= 0. ? float(1 - ph) : (ph == 0 ? ocSwirlT.z : 1. - ocSwirlT.z); if (wt <= 0.) continue; vec2 qq = ocSwirl.z <= 0. ? vP0 : ocWarpT(vP0, ph == 0 ? ocSwirlT.x : ocSwirlT.y);
  for (int i = 0; i < OC_MAXW; i++) { if (i >= ocN) break; vec4 a = ocW[i], b = ocW2[i]; float k = a.z; float g = wt * (b.w > .5 ? f : 1.) * (1. - smoothstep(1.2, 3.6, fw * k));
    float th = k * dot(a.xy, qq) - b.y * ocTime + b.z; float c = cos(th), s = sin(th);
    Tx += g * vec3(-b.x * a.x * a.x * k * s, a.w * k * a.x * c, -b.x * a.x * a.y * k * s); Tz += g * vec3(-b.x * a.x * a.y * k * s, a.w * k * a.y * c, -b.x * a.y * a.y * k * s);
    if (b.w < .5) { Jx -= wt * b.x * a.x * a.x * k * s; Jz -= wt * b.x * a.y * a.y * k * s; Jxz -= wt * b.x * a.x * a.y * k * s; } } }
  vec3 N = normalize(cross(Tz, Tx)); float J = Jx * Jz - Jxz * Jxz;
  float dist = length(vW - cameraPosition), rf = ocRippleK * (1. - smoothstep(25., 220., dist));
  vec3 r1 = texture2D(ocRipple, q / 23. + vec2(ocTime * .011, ocTime * .004)).xyz * 2. - 1., r2 = texture2D(ocRipple, q / 9.7 - vec2(ocTime * .007, -ocTime * .013)).xyz * 2. - 1.;
  N = normalize(N + vec3(r1.x + r2.x, 0., r1.y + r2.y) * .25 * rf * (1. + 1.8 * (1. - smoothstep(4., 40., dist)) * smoothstep(1., 6., dist)));
  { float nf = (1. - smoothstep(6., 45., dist)) * smoothstep(1., 6., dist); /* no big swinging ripples right under the lens */ vec3 r3 = texture2D(ocRipple, q / 2.6 + vec2(ocTime * .05, -ocTime * .03)).xyz * 2. - 1., r4 = texture2D(ocRipple, q / 1.15 - vec2(ocTime * .04, ocTime * .06)).xyz * 2. - 1.;
    N = normalize(N + vec3(r3.x + r4.x * .6, 0., r3.y + r4.y * .6) * .22 * nf); }
  mat2 m1 = mat2(.8, .6, -.6, .8), m2 = mat2(-.28, .96, -.96, -.28); float nz = texture2D(ocRipple, q / 31.).z * .5 + texture2D(ocRipple, q / 7.3 + .3).z * .5;
  // foam: crests (Jacobian), wakes, the turning-water spiral
  float foam = smoothstep(ocFoamJ.x, ocFoamJ.y, 1. - J + (nz - .5) * .35) * smoothstep(-.2, .5, (vW.y - ocLevel) / ocAmpSum);
  for (int i = 0; i < OC_MAXK; i++) { if (i >= ocWakeN) break; vec4 w = ocWake[i]; vec2 dd = vW.xz - w.xy; vec2 fwd = vec2(sin(w.z), cos(w.z)); float u = -dot(dd, fwd) - ocWake2[i].y * .5, v = dot(dd, vec2(fwd.y, -fwd.x));
    float hu = abs(dot(dd, fwd)) - ocWake2[i].y * .5, hv = abs(v) - ocWake2[i].x * .5, hd = length(max(vec2(hu, hv), 0.)) + min(max(hu, hv), 0.);
    foam = max(foam, (1. - smoothstep(.02, .3 + .45 * nz, abs(hd))) * smoothstep(.35, .7, nz + .1) * .8);
    if (u > 0. && w.w > 0.) { float len = 18. + w.w * 22., tail = 1. - smoothstep(len * .4, len, u); float arm = abs(abs(v) - u * .354), wid = .5 + u * .05;
      float k1 = (1. - smoothstep(0., wid, arm)) * tail, k2 = (1. - smoothstep(ocWake2[i].x * .35, ocWake2[i].x * .5 + u * .04, abs(v))) * (1. - smoothstep(len * .25, len * .8, u));
      foam = max(foam, (k1 * .75 + k2 * .9) * smoothstep(.25, .75, nz + .2) * min(1., w.w / 2.)); } }
  if (ocSwirl.z > 0.) { vec2 d = vW.xz - ocSwirl.xy; float r = length(d); vec2 dq = ocWarp(vW.xz) - ocSwirl.xy; float an = atan(dq.y, dq.x);
    an = atan(d.y, d.x) - ocSwirl.z * ocTime;   // the arms turn rigidly (no wind-up)
    float arms = pow(.5 + .5 * sin(5. * an + 7. * log(1. + r / 18.)), 5.) * exp(-r / (ocSwirl.w * 1.4)) * smoothstep(3., 14., r);
    foam = max(foam, arms * ocSwirlK * smoothstep(.3, .7, nz + .15)); }
  { // residual foam: wind streaks + old crest foam drifting (multi-scale, stretched along the swell), all distances; ocResid per sea
    vec2 sq = vec2(dot(q, ocW[0].xy), dot(q, vec2(-ocW[0].y, ocW[0].x)));
    float n1 = texture2D(ocRipple, sq / vec2(46., 17.) + vec2(ocTime * .003, 0.)).z, n2 = texture2D(ocRipple, (m1 * sq) / vec2(13., 6.) - vec2(0., ocTime * .006)).z, n3 = texture2D(ocRipple, (m2 * q) / 3.7).z;
    float rr = smoothstep(.5, .86, n1 * .55 + n2 * .35 + n3 * .25 + (1. - J) * .9 - .15) * ocResid * (1. - smoothstep(250., 700., dist) * .5) * (1. + .6 * (1. - smoothstep(3., 25., dist)));
    foam = max(foam, rr * (.55 + .45 * smoothstep(.4, .8, n3))); }
  foam = clamp(foam, 0., 1.);
  vec3 V = normalize(cameraPosition - vW); vec3 col;
  if (gl_FrontFacing) {
    float NV = max(dot(N, V), 0.), F = .02 + .98 * pow(1. - NV, 5.);
    vec3 R = reflect(-V, N); R.y = abs(R.y) + .002; R = normalize(R);
    float hN = clamp((vW.y - ocLevel) / ocAmpSum * .5 + .5, 0., 1.);
    vec3 body = mix(ocDeep, ocScatter, .2 + hN * hN * .7) * (ocAmb * (.8 + .4 * N.y) + ocKeyCol * .06 * max(dot(N, ocKeyDir), 0.)) * (.85 + .3 * nz)
      * (.76 + .48 * (texture2D(ocRipple, q / 6.2 + vec2(ocTime * .012, 0.)).z * .6 + texture2D(ocRipple, (m1 * q) / 2.3 - vec2(0., ocTime * .02)).z * .4));   // mid-scale body variation (patches of 2-6 studs)
    float back = pow(max(dot(-V.xz, normalize(ocKeyDir.xz + 1e-5)), 0.), 3.) * hN * hN;
    body += ocScatter * ocKeyCol * .12 * back + ocScatter * ocKeyCol * .05 * max(ocKeyDir.y, 0.);
    col = mix(body, ocSky(R) * ocReflK, F);
    vec3 H = normalize(ocKeyDir + V); col += ocKeyCol * pow(max(dot(N, H), 0.), 420.) * 9. * ocSpecK * step(0., ocKeyDir.y) * (.3 + .7 * smoothstep(2., 30., dist)) + ocKeyCol * pow(max(dot(N, H), 0.), 90.) * .03;
    for (int i = 0; i < OC_MAXL; i++) { if (i >= ocLanN) break; vec3 L = ocLan[i].xyz - vW; float d = length(L); L /= d; vec3 Hl = normalize(L + V);
      col += ocLanCol[i] * ocLan[i].w * (pow(max(dot(N, Hl), 0.), 160.) * 14. / (1. + d * .08) + .06 / (1. + d * d * .05)); }
    col = mix(col, ocFoamCol * (ocAmb + ocKeyCol * max(ocKeyDir.y, .05) * .5), foam * .9);
    { // capillary detail at every distance: world-anchored noise at the octave that matches this pixel's footprint (two octaves blended), ±9 %
      float lv = log2(max(fw * 5., .25)), l0 = floor(lv), fr = lv - l0; vec2 qa = (m2 * q) / exp2(l0), qb = (m1 * q) / exp2(l0 + 1.);
      float cd = mix(texture2D(ocRipple, qa * .23 + ocTime * .01).z, texture2D(ocRipple, qb * .23 - ocTime * .01).z, fr);
      col *= .91 + .18 * cd; }
  } else {
    vec3 n2 = -N, I = -V; vec3 t = refract(I, n2, 1.333);
    if (dot(t, t) < 1e-4) col = ocUnderCol * .35 * ocAmb;   // total internal reflection: the deep, reflected
    else { float c = max(dot(t, vec3(0., 1., 0.)), 0.); col = ocSky(t) * mix(.7, 2.4, c) + ocKeyCol * pow(max(dot(t, ocKeyDir), 0.), 30.) * 2.; }
    col = mix(col, ocUnderCol * 1.6 + ocFoamCol * ocAmb * .15, foam * .35);
  }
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
  const st = oceanState(spec), M = OCEAN.mesh, U = {};
  const u = (k, v) => (U[k] = {value: v});
  u('ocW', Array.from({length: OCEAN.maxWaves}, () => new T.Vector4())); u('ocW2', Array.from({length: OCEAN.maxWaves}, () => new T.Vector4())); u('ocN', 0);
  u('ocTime', 0); u('ocLevel', st.level); u('ocCentre', new T.Vector2()); u('ocLod', new T.Vector2(...st.lod)); u('ocSwirl', new T.Vector4()); u('ocSwirlT', new T.Vector3()); u('ocFunnel', new T.Vector4());
  u('ocNear', .2); u('ocFwd', new T.Vector3(0, 0, -1)); u('ocUnderMode', 0); u('ocFogCol', new T.Color()); u('ocFogP', new T.Vector3()); u('ocUnderCol', new T.Color()); u('ocUnderFar', 50);
  u('ocKeyDir', new T.Vector3()); u('ocKeyCol', new T.Color()); u('ocGlow', 0);
  u('ocSkyTex', null); u('ocSkyHdr', 0); u('ocSkyK', 1); u('ocSkyRot', 0); u('ocSkyTint', new T.Color()); u('ocSkyTop', new T.Color()); u('ocSkyHor', new T.Color()); u('ocDisc', new T.Vector3()); u('ocStars', 0); u('ocCloud', new T.Vector4()); u('ocCloudCol', new T.Color()); u('ocReflK', .75); u('ocResid', st.sea.resid ?? .6); u('ocSpecK', 1);
  u('ocDeep', new T.Color()); u('ocScatter', new T.Color()); u('ocFoamCol', new T.Color()); u('ocAmb', new T.Color()); u('ocFoamJ', new T.Vector2(...st.sea.foam)); u('ocAmpSum', st.ampSum);
  u('ocRippleK', st.sea.ripple ?? .5); u('ocLan', Array.from({length: OCEAN.maxLanterns}, () => new T.Vector4())); u('ocLanCol', Array.from({length: OCEAN.maxLanterns}, () => new T.Color())); u('ocLanN', 0);
  u('ocWake', Array.from({length: OCEAN.maxWakes}, () => new T.Vector4())); u('ocWake2', Array.from({length: OCEAN.maxWakes}, () => new T.Vector2())); u('ocWakeN', 0); u('ocSwirlK', 0);
  st.W.forEach((w, i) => { U.ocW.value[i].set(w.dx, w.dz, w.k, w.A); U.ocW2.value[i].set(w.Q, w.w, w.ph, w.chop ? 1 : 0); }); U.ocN.value = st.W.length;
  // ripple normal map: reuse parts/water.js rippleHeight + materials heightToNormal
  { const [{rippleHeight}, {heightToNormal, blurWrap}] = await Promise.all([import('./water.js'), import('./materials.js')]), n = 128, h = rippleHeight(n, 5), px = heightToNormal(h, n, n, 4.5);
    const f = isoNoise(n, blurWrap);
    for (let i = 0; i < n * n; i++) px[i * 4 + 2] = Math.round(f[i] * 255);   // b = tiling isotropic noise (blurred white noise, 3 scales: foam break-up, dapples)
    const tx = new T.DataTexture(px, n, n, T.RGBAFormat); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true; u('ocRipple', tx); u('ocRippleU', tx); }
  const HDR = {};
  async function setLight(name) {
    const L = typeof name === 'string' ? OCEAN.lights[name] : name; st.light = L; st.lightName = typeof name === 'string' ? name : 'custom';
    const k = dirOf(L.key.az, L.key.el); U.ocKeyDir.value.set(...k); U.ocKeyCol.value.copy(col3(T, L.key.color)).multiplyScalar(L.key.I); U.ocGlow.value = L.key.glow ?? .3;
    U.ocFogCol.value.copy(col3(T, L.fog.color)); U.ocFogP.value.set(L.fog.near, L.fog.far, L.fog.top); U.ocUnderCol.value.copy(col3(T, L.under.color)); U.ocUnderFar.value = L.under.far;
    U.ocSkyTint.value.copy(col3(T, L.sky.tint ?? '#ffffff')); U.ocSkyTop.value.copy(col3(T, L.sky.top)); U.ocSkyHor.value.copy(col3(T, L.sky.hor)); U.ocSkyK.value = L.sky.k ?? 1; U.ocSkyRot.value = L.sky.rot ?? 0;
    U.ocDisc.value.set(L.key.disc ?? .9995, L.key.discK ?? 4, 0); U.ocStars.value = L.sky.stars ?? 0; const C = L.sky.clouds ?? {}; U.ocCloud.value.set(C.cover ?? 0, C.scale ?? .9, C.lit ?? .4, C.alpha ?? .9); U.ocCloudCol.value.copy(col3(T, C.color ?? '#9aa3ad')); U.ocReflK.value = L.water.refl ?? .75; U.ocSpecK.value = L.water.spec ?? 1;
    U.ocDeep.value.copy(col3(T, L.water.deep)); U.ocScatter.value.copy(col3(T, L.water.scatter)); U.ocFoamCol.value.copy(col3(T, L.water.foam));
    U.ocAmb.value.copy(col3(T, L.amb)).multiplyScalar(L.ambI * (L.water.amb ?? .7));
    U.ocSkyHdr.value = 0; st.skyFallback = null;
    if (L.sky.hdri && base) { try { if (!HDR[L.sky.hdri]) { const {HDRLoader} = await import('three/addons/loaders/HDRLoader.js'); const tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL('assets/hdri/' + L.sky.hdri, base).href);
        tx.minFilter = tx.magFilter = T.LinearFilter; tx.generateMipmaps = false; tx.wrapS = T.RepeatWrapping; HDR[L.sky.hdri] = tx; } U.ocSkyTex.value = HDR[L.sky.hdri]; U.ocSkyHdr.value = 1; }
      catch (e) { st.skyFallback = `hdri ${L.sky.hdri}: gradient (${e.message})`; } }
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
  const wMat = new T.ShaderMaterial({uniforms: U, vertexShader: GLSL_COMMON + WATER_VERT, fragmentShader: GLSL_COMMON + GLSL_SKY + WATER_FRAG, side: T.DoubleSide, extensions: {}});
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
  function update(t, camera) {
    U.ocTime.value = t; st.t = t; const cp = camera.position, snap = 2; st.centre = [Math.round(cp.x / snap) * snap, Math.round(cp.z / snap) * snap]; U.ocCentre.value.set(...st.centre);
    if (st.swirl) { U.ocSwirl.value.set(st.swirl.at[0], st.swirl.at[1], st.swirl.strength > 0 ? st.swirl.strength * OCEAN.swirl.omega : 0, st.swirl.radius); const P = swirlPhases(st, t); U.ocSwirlT.value.set(P[0][0], P[1][0], P[0][1]); U.ocSwirlK.value = st.swirl.strength; } else U.ocSwirl.value.set(0, 0, 0, 1);
    if (st.funnel) U.ocFunnel.value.set(st.funnel.at[0], st.funnel.at[1], st.funnel.radius, st.funnel.depth); else U.ocFunnel.value.set(0, 0, 1, 0);
    U.ocNear.value = camera.near; camera.getWorldDirection(U.ocFwd.value);
    const h = heightAt(st, cp.x, cp.z, t), d = cp.y - h, band = .9 + camera.near * 2.5;   // the near plane can only cross the surface inside this band
    U.ocUnderMode.value = d > band ? 0 : d < -band ? 1 : -1; camState = {y: cp.y, h, d, mode: U.ocUnderMode.value};
    sky.position.copy(cp);
    const vis = d < band; under.visible = vis; U.ocUnderFar.value = st.light.under.far;
    if (vis) { shaftMat.uniforms.ocShaft.value = (st.light.under.shafts ?? .5) * smooth(-band, band * .2, -d + band * .2);
      const W = 56; shafts.forEach((m, i) => { const sx = hash(i + 1) * W, sz = hash(i + 2) * W, x = cp.x + ((((sx - cp.x) % W) + W) % W) - W / 2, z = cp.z + ((((sz - cp.z) % W) + W) % W) - W / 2;
        m.position.set(x + Math.sin(t * .2 + i) * .6, st.level - 35, z); m.rotation.set(0, Math.atan2(cp.x - x, cp.z - z), (hash(i + 3) - .5) * .25); });
      const B = 40; for (let i = 0; i < NS; i++) { const o = i * 3; for (let a = 0; a < 3; a++) { const c = [cp.x, cp.y, cp.z][a], s0 = sseed[o + a] * B + (a === 1 ? -t * .15 : Math.sin(t * .3 + i) * .2); sp[o + a] = c + ((((s0 - c) % B) + B) % B) - B / 2; } }
      snowGeo.attributes.position.needsUpdate = true; }
    if (ships.length && spec.spray !== false) { const S = sprayParticles(st, ships.filter(s => Math.hypot(s.at[0] - cp.x, s.at[1] - cp.z) < 140).slice(0, 24), t, {per: 48});
      const n = Math.min(SPN, S.alpha.length); spr.set(S.pos.slice(0, n * 3)); spa.fill(0); spa.set(S.alpha.slice(0, n)); sprGeo.setDrawRange(0, n); sprGeo.attributes.position.needsUpdate = sprGeo.attributes.alpha.needsUpdate = true; }
    const wk = [...ships].sort((a, b) => (b.speed ? 1e6 : 0) - (a.speed ? 1e6 : 0) + Math.hypot(a.at[0] - cp.x, a.at[1] - cp.z) - Math.hypot(b.at[0] - cp.x, b.at[1] - cp.z)).slice(0, OCEAN.maxWakes); U.ocWakeN.value = wk.length;
    wk.forEach((s, i) => { U.ocWake.value[i].set(s.at[0], s.at[1], (s.yawNow ?? s.yaw ?? 0) * Math.PI / 180, s.speed ?? 0); U.ocWake2.value[i].set(s.B, s.L); });
    return camState;
  }
  function setLanterns(list) { const L = list.slice(0, OCEAN.maxLanterns); U.ocLanN.value = L.length; const k = st.light?.lantern ?? 1;
    L.forEach((l, i) => { U.ocLan.value[i].set(l.p[0], l.p[1], l.p[2], (l.I ?? 1) * k); U.ocLanCol.value[i].copy(col3(T, l.color ?? '#ffb766')); }); }
  await setLight(spec.light ?? 'dusk');
  return {state: st, mesh, sky, under, spray, key, hemi, uniforms: U, setLight, update, patch, setLanterns, setShips: s => { ships = s; }, setSwirl: s => { st.swirl = s ? {at: s.at ?? [0, 0], strength: s.strength ?? 0, radius: s.radius ?? OCEAN.swirl.radius, t0: s.t0 ?? 0} : null; },
    setFunnel: f => { st.funnel = f ? {at: f.at ?? [0, 0], radius: f.radius ?? 20, depth: f.depth ?? 0} : null; }, cam: () => camState,
    install(sc = scene, cam = null) { const prev = sc.onBeforeRender; sc.onBeforeRender = (r, s, c, rt) => { prev?.(r, s, c, rt); update(st.t ?? 0, cam ?? c); }; },
    triangles: () => idx.length / 3};
}
