// parts/cloudvol.js — HOOK-WORLD VOLUME CLOUD TIERS (THE LAST FLOOR, W-TIER look fix; opt-in `createStalk(T, {clouds: 'volume'})`, the RIG-3 'soft' billboards
// and the RIG-1 discs stay reachable). Each tier = ONE soft cloud LAYER: a ray-marched density volume inside a cylinder (the tier's frame: it rides the spine
// joint at the tier's arc s and tilts with the lean, exactly like the other presets). No new stalk geometry; the stalk is untouched.
//   · shape: a ring deck round the stalk: flat-ish base, cumulus tops (a 2-D fbm height field: domes ~ 90 studs wide), a noisy outer rim fading to nothing,
//     eroded edges (3-D fbm) so nothing reads as a hard edge, a disc or a dotted puff;
//   · light: the ONE sun (single scattering, 5-step light march, Henyey-Greenstein forward + back lobe, "powder" darkening) + the sky's own ambient (top = the
//     HDRI's upper-hemisphere mean, bottom = its lower-band mean, both measured by the fixture from the one HDRI): sunlit white tops, soft grey undersides;
//   · depth: the ray stops at the scene depth (a depth pre-pass, clouds hidden) and the density fades over `soft` studs before any surface: soft edges where the
//     cloud meets the stems; the camera may sit inside the cylinder (back faces drawn);
//   · deterministic: the noise is an integer hash (pcg3d) evaluated identically here in JS (cloudDensity / cloudEnvelope, for the K-CLOUD clearance gate and the
//     tests) and in the shader; the march jitter is a hash of the pixel, never Math.random / time.
// API: cloudTier(T, {rIn, R1, H, seed, tint}) → {mesh, params}; updateVolume(mesh, camera, {sunDir, sunRad, ambTop, ambBot, depth, w, h}); cloudDensity(p, P)
import {AERIAL_GLSL} from '../engine/aerial.js';
export const CLOUDVOL = {rK: 2.3, H: 72, base: -.22, sigma: .085, steps: 64, lightSteps: 5, soft: 5, g: [.55, -.25, .3], powder: .55, sunK: 1.05, ambK: 1.0, rimNoise: 95, topNoise: 92, erode: .36, erodeScale: 22, rim: [.74, .3, .72], domeNoise: 34};   // rim: edge = R1 × (rim0 + rim1 × noise), the fade starts at rim2 × edge

// ---- the noise (exact in JS and GLSL: 32-bit integer pcg3d) --------------------------------------------------------------------------------------
const U = x => x >>> 0, mul = (a, b) => Math.imul(a, b) >>> 0;
export function pcg3d(x, y, z) { x = U(mul(U(x), 1664525) + 1013904223); y = U(mul(U(y), 1664525) + 1013904223); z = U(mul(U(z), 1664525) + 1013904223);
  x = U(x + mul(y, z)); y = U(y + mul(z, x)); z = U(z + mul(x, y)); x = U(x ^ (x >>> 16)); y = U(y ^ (y >>> 16)); z = U(z ^ (z >>> 16));
  x = U(x + mul(y, z)); return x; }
const h01 = (x, y, z) => pcg3d(x, y, z) / 4294967296, sst = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
export function vnoise3(px, py, pz) { const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz), fx = sst(px - ix), fy = sst(py - iy), fz = sst(pz - iz);
  const c = (a, b, d) => h01(ix + a, iy + b, iz + d);
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), fx), lerp(c(0, 1, 0), c(1, 1, 0), fx), fy), lerp(lerp(c(0, 0, 1), c(1, 0, 1), fx), lerp(c(0, 1, 1), c(1, 1, 1), fx), fy), fz); }
export function vnoise2(px, pz, seed) { const ix = Math.floor(px), iz = Math.floor(pz), fx = sst(px - ix), fz = sst(pz - iz), c = (a, d) => h01(ix + a, seed, iz + d);
  return lerp(lerp(c(0, 0), c(1, 0), fx), lerp(c(0, 1), c(1, 1), fx), fz); }
export const fbm2 = (x, z, seed) => (.5 * vnoise2(x, z, seed) + .25 * vnoise2(x * 2.03, z * 2.03, seed)) / .75;
export function fbm3(x, y, z, oct = 3) { let a = .5, s = 0, n = 0, f = 1; for (let o = 0; o < oct; o++) { s += a * vnoise3(x * f, y * f, z * f); n += a; a *= .5; f *= 2.03; } return s / n; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// the envelope (no erosion): > 0 inside the cloud's outer shell (the clearance gate is conservative: it treats the whole envelope as cloud)
export function cloudEnvelope(p, P, C = CLOUDVOL) { if (P.shape === 'deck') return deckEnvelope(p, P); const [x, y, z] = p, r = Math.hypot(x, z), sd = P.seed | 0, base = C.base * P.H;
  if (r > P.R1 || r < P.rIn * .92 || y < base || y > base + P.H * 1.02) return 0;
  const edge = P.R1 * (C.rim[0] + C.rim[1] * fbm2(x / C.rimNoise, z / C.rimNoise, sd)), radial = smooth(P.rIn * .92, P.rIn * 1.06, r) * (1 - smooth(edge * C.rim[2], edge, r));
  if (radial <= 0) return 0;
  const top = P.H * (.25 + .75 * (.7 * fbm2(x / C.topNoise + 17, z / C.topNoise, sd + 5) + .3 * vnoise2(x / C.domeNoise, z / C.domeNoise, sd + 9))) * (.55 + .45 * (1 - Math.min(1, r / P.R1)));
  const v = smooth(base, base + .14 * P.H, y) * (1 - smooth(base + .35 * top, base + top, y)); return radial * v; }
export function cloudDensity(p, P, C = CLOUDVOL) { if (P.shape === 'deck') return deckDensity(p, P); const e = cloudEnvelope(p, P, C); if (e <= 0) return 0; const n = fbm3(p[0] / C.erodeScale, p[1] / C.erodeScale + P.seed * 7, p[2] / C.erodeScale, 3);
  return Math.min(1, Math.max(0, (e * (.55 + .9 * n) - C.erode) * 2.4)); }
// the clearance of a camera position against a tier (local coords): 0 when inside the envelope, else the smallest distance (sampled on a sphere shell) up to `max`
export function cloudClearance(p, P, max = 6, C = CLOUDVOL) { if (cloudEnvelope(p, P, C) > .02) return 0; let best = max;
  for (let rr = .5; rr <= max; rr += .5) { for (let i = 0; i < 26; i++) { const y = 1 - 2 * (i + .5) / 26, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      if (cloudEnvelope([p[0] + rr * r * Math.cos(th), p[1] + rr * y, p[2] + rr * r * Math.sin(th)], P, C) > .02) return Math.min(best, rr); } }
  return best; }

// ---- the shader --------------------------------------------------------------------------------------------------------------------------------
const GLSL_NOISE = `
uint pcg3d(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; return v.x; }
float h01(ivec3 i) { return float(pcg3d(uvec3(i))) / 4294967296.0; }
float vnoise3(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); ivec3 b = ivec3(i);
  return mix(mix(mix(h01(b), h01(b + ivec3(1, 0, 0)), f.x), mix(h01(b + ivec3(0, 1, 0)), h01(b + ivec3(1, 1, 0)), f.x), f.y),
             mix(mix(h01(b + ivec3(0, 0, 1)), h01(b + ivec3(1, 0, 1)), f.x), mix(h01(b + ivec3(0, 1, 1)), h01(b + ivec3(1, 1, 1)), f.x), f.y), f.z); }
float vnoise2(vec2 p, int sd) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); ivec2 b = ivec2(i);
  return mix(mix(h01(ivec3(b.x, sd, b.y)), h01(ivec3(b.x + 1, sd, b.y)), f.x), mix(h01(ivec3(b.x, sd, b.y + 1)), h01(ivec3(b.x + 1, sd, b.y + 1)), f.x), f.y); }
float fbm2(vec2 p, int sd) { return (0.5 * vnoise2(p, sd) + 0.25 * vnoise2(p * 2.03, sd)) / 0.75; }
float fbm3o(vec3 p) { return (0.5 * vnoise3(p) + 0.25 * vnoise3(p * 2.03) + 0.125 * vnoise3(p * 4.1209)) / 0.875; }`;
const FS = `
#include <packing>
uniform float uRIn, uR1, uH, uSeed, uBase, uSigma, uSoft, uPowder, uRimN, uTopN, uErode, uErodeS, uHasDepth, uNear, uFar;
uniform vec3 uCamL, uSunL, uSunRad, uAmbTop, uAmbBot, uTint, uG, uCamFwd;
uniform vec2 uRes; uniform sampler2D tDepth;
varying vec3 vL; varying vec3 vW;
${GLSL_NOISE}
float envelope(vec3 p) { float r = length(p.xz), base = uBase * uH; int sd = int(uSeed);
  if (r > uR1 || r < uRIn * 0.92 || p.y < base || p.y > base + uH * 1.02) return 0.0;
  float edge = uR1 * (${CLOUDVOL.rim[0].toFixed(3)} + ${CLOUDVOL.rim[1].toFixed(3)} * fbm2(p.xz / uRimN, sd));
  float radial = smoothstep(uRIn * 0.92, uRIn * 1.06, r) * (1.0 - smoothstep(edge * ${CLOUDVOL.rim[2].toFixed(3)}, edge, r)); if (radial <= 0.0) return 0.0;
  float top = uH * (0.25 + 0.75 * (0.7 * fbm2(vec2(p.x / uTopN + 17.0, p.z / uTopN), sd + 5) + 0.3 * vnoise2(p.xz / ${CLOUDVOL.domeNoise.toFixed(1)}, sd + 9))) * (0.55 + 0.45 * (1.0 - min(1.0, r / uR1)));
  float v = smoothstep(base, base + 0.14 * uH, p.y) * (1.0 - smoothstep(base + 0.35 * top, base + top, p.y)); return radial * v; }
float density(vec3 p) { float e = envelope(p); if (e <= 0.0) return 0.0; float n = fbm3o(vec3(p.x / uErodeS, p.y / uErodeS + uSeed * 7.0, p.z / uErodeS));
  return clamp((e * (0.55 + 0.9 * n) - uErode) * 2.4, 0.0, 1.0); }
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / pow(max(1e-4, 1.0 + g2 - 2.0 * g * c), 1.5); }
void main() {
  vec3 ro = uCamL, rd = normalize(vL - uCamL), rdW = normalize(vW - cameraPosition);
  float yb = uBase * uH - 2.0, yt = uBase * uH + uH * 1.05;
  // the ray against the cylinder r <= R1 and the slab yb..yt
  float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - uR1 * uR1, disc = b * b - a * c;
  if (disc <= 0.0 || a < 1e-8) discard;
  float sq = sqrt(disc), t0 = (-b - sq) / a, t1 = (-b + sq) / a;
  float s0 = (yb - ro.y) / rd.y, s1 = (yt - ro.y) / rd.y; if (s0 > s1) { float q = s0; s0 = s1; s1 = q; }
  t0 = max(max(t0, s0), 0.0); t1 = min(t1, s1); if (t1 <= t0) discard;
  float tScene = 1e9; if (uHasDepth > 0.5) { float d = texture2D(tDepth, gl_FragCoord.xy / uRes).x; if (d < 1.0) tScene = -perspectiveDepthToViewZ(d, uNear, uFar) / max(1e-4, dot(rdW, uCamFwd)); }
  t1 = min(t1, tScene); if (t1 <= t0) discard;
  const int N = ${CLOUDVOL.steps}; float dt = (t1 - t0) / float(N), jit = float(pcg3d(uvec3(uvec2(gl_FragCoord.xy), 7u))) / 4294967296.0;
  float cth = dot(rd, uSunL), ph = mix(hg(cth, uG.x), hg(cth, uG.y), uG.z);
  vec3 col = vec3(0.0); float Tr = 1.0;
  for (int i = 0; i < N; i++) { float t = t0 + (float(i) + jit) * dt; vec3 p = ro + rd * t; float d = density(p) * smoothstep(0.0, uSoft, tScene - t);
    if (d > 0.002) {
      float tl = 0.0, sl = 4.0; vec3 q = p; for (int k = 0; k < ${CLOUDVOL.lightSteps}; k++) { q += uSunL * sl; tl += envelope(q) * sl; sl *= 1.6; }
      float Tl = exp(-uSigma * tl), pw = 1.0 - uPowder * exp(-uSigma * 2.0 * tl);
      float hf = smoothstep(uBase * uH, uBase * uH + uH * 0.9, p.y);
      vec3 S = uSunRad * Tl * ph * pw + mix(uAmbBot, uAmbTop, hf) * (0.55 + 0.45 * exp(-uSigma * 0.5 * tl));
      float ext = exp(-uSigma * d * dt); col += Tr * (1.0 - ext) * S * uTint; Tr *= ext; if (Tr < 0.01) break; } }
  float al = 1.0 - Tr; if (al < 0.003) discard;
  gl_FragColor = vec4(col, al);
}`;
const VS = `varying vec3 vL; varying vec3 vW; void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

export function cloudTier(T, {rIn, R1, H = CLOUDVOL.H, seed = 1, tint = '#ffffff', C = CLOUDVOL} = {}) {
  const yb = C.base * H - 2, yt = C.base * H + H * 1.05, g = new T.CylinderGeometry(R1, R1, yt - yb, 64, 1, false).translate(0, (yb + yt) / 2, 0);
  const u = v => ({value: v}), mat = new T.ShaderMaterial({vertexShader: VS, fragmentShader: FS, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, side: T.BackSide,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor,
    uniforms: {uRIn: u(rIn), uR1: u(R1), uH: u(H), uSeed: u(seed), uBase: u(C.base), uSigma: u(C.sigma), uSoft: u(C.soft), uPowder: u(C.powder), uRimN: u(C.rimNoise), uTopN: u(C.topNoise),
      uErode: u(C.erode), uErodeS: u(C.erodeScale), uHasDepth: u(0), uNear: u(.3), uFar: u(20000), uCamL: u(new T.Vector3()), uSunL: u(new T.Vector3(0, 1, 0)), uSunRad: u(new T.Vector3(1, 1, 1)),
      uAmbTop: u(new T.Vector3(.35, .4, .5)), uAmbBot: u(new T.Vector3(.2, .22, .22)), uTint: u(new T.Color(tint)), uG: u(new T.Vector3(...C.g)), uCamFwd: u(new T.Vector3(0, 0, -1)), uRes: u(new T.Vector2(1, 1)), tDepth: u(null)}});
  const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.castShadow = false; mesh.receiveShadow = false;
  return {mesh, params: {rIn, R1, H, seed}};
}
// per frame (before the render): the camera + the sun in the tier's local frame, the sky ambient, the depth pre-pass
export function updateVolume(T, mesh, camera, {sunDir, sunRad, ambTop, ambBot, depth = null, w = 1, h = 1} = {}) {
  const U = mesh.material.uniforms; mesh.updateMatrixWorld(true); const inv = mesh.matrixWorld.clone().invert();
  U.uCamL.value.copy(camera.position).applyMatrix4(inv); if (sunDir) U.uSunL.value.copy(sunDir).transformDirection(inv).normalize();
  if (sunRad) U.uSunRad.value.copy(sunRad); if (ambTop) U.uAmbTop.value.copy(ambTop); if (ambBot) U.uAmbBot.value.copy(ambBot);
  U.uCamFwd.value.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new T.Quaternion())); U.tDepth.value = depth; U.uHasDepth.value = depth ? 1 : 0; U.uRes.value.set(w, h); U.uNear.value = camera.near; U.uFar.value = camera.far;
}

// ---- HOOK-WORLD-2 CLOUD DECKS (opt-in shape 'deck', `createStalk(T, {clouds: 'decks'})`; owner 2026-12-10 scale rule 4: "cloud LAYERS, not a pile") ------------
// Each tier = ONE WIDE, THIN deck (stratocumulus-like), not a cumulus pile: an ELLIPSE in the tier's plane, `a` studs to each side, reaching `front` studs from the stalk
// axis toward `axis`'s opposite and `back` studs along `axis` (axis = a unit [x, z] in the tier's local frame, set by setDeckAxis from a world direction: the
// layout of this world's decks), a broken, noisy rim (no hard edge), a thin slab whose base wanders and whose thickness varies (thick0…thick1 × H), broken into
// CELLS with clear gaps (cover: fbm below cover0 = sky), and a COLLAR hugging the stalk (thicker, lower, always cloud) that buries the stem tips: no dark dots.
// Same lighting as the volume tiers (one sun + the HDRI's own ambient) + the episode's AERIAL haze (engine/aerial.js uniforms; k = 0 = off). Pure twin in JS for K-CLOUD.
export const CLOUDDECK = {H: 34, y0: -.5, rim: [.8, .3, .6], rimNoise: 150, thick: [.4, 1], thickN: 55, baseVar: .35, baseN: 90, cell: 80, cover: [.2, .52],
  collar: {k: 2.1, h: 1.2, drop: .45}, erode: .3, erodeScale: 14, sigma: .075, steps: 72};
export function deckEnvelope(p, P, C = CLOUDDECK) { const [x, y, z] = p, r = Math.hypot(x, z), H = P.H, sd = P.seed | 0, y0 = C.y0 * H; if (r < P.rIn * .92) return 0;
  const ylo = y0 - H * (C.baseVar + C.collar.drop) - 1, yhi = y0 + H * (C.baseVar + C.thick[1] + C.collar.h) + 1; if (y < ylo || y > yhi) return 0;
  const ax = P.axis?.[0] ?? 0, az = P.axis?.[1] ?? 1, u = x * ax + z * az, v = -x * az + z * ax, o = (P.back - P.front) / 2, b = (P.back + P.front) / 2, q = Math.hypot(v / P.a, (u - o) / b);
  const edge = C.rim[0] + C.rim[1] * fbm2(x / C.rimNoise, z / C.rimNoise, sd); if (q >= edge) return 0;
  const radial = smooth(P.rIn * .92, P.rIn * 1.06, r) * (1 - smooth(edge * C.rim[2], edge, q)); if (radial <= 0) return 0;
  const fm = deckFillMask(x, z, P), col = Math.max(1 - smooth(P.rIn * 1.06, P.rIn * C.collar.k, r), fm), yb = y0 + H * C.baseVar * (fbm2(x / C.baseN + 3, z / C.baseN, sd + 3) * 2 - 1) - col * C.collar.drop * H;
  const th = H * (C.thick[0] + (C.thick[1] - C.thick[0]) * fbm2(x / C.thickN, z / C.thickN + 7, sd + 5)) + col * C.collar.h * H;
  const vy = smooth(yb, yb + .3 * th, y) * (1 - smooth(yb + .5 * th, yb + th, y)), cov = Math.max(smooth(C.cover[0], C.cover[1], fbm2(x / C.cell, z / C.cell, sd + 11)), col);
  return radial * vy * cov * deckGapMask(x, z, P) * (fm > 0 ? 1 + (P.fill.k - 1) * fm : 1); }
// HOOK PREVIS 4 (opt-in, owner 2026-12-11 row 3: "no ghosts"). MEASURED (dev, R3b): the pale person-like shapes are a NEGATIVE silhouette: the stems that rise
// INTO the Gold deck near the stalk stop the cloud's ray march at their depth (the depth pre-pass), so the cloud in front of them is thin and grey, while the
// GAPS between them get the whole slab (white): the gaps read as pale figures. LOCAL COLLAR FILL: P.fill = {c: [x, z] (the tier's local frame), r, soft, k}: inside
// the circle the deck takes its own COLLAR profile (the stalk collar's: base lowered by collar.drop·H, thickness + collar.h·H, always covered) so the stems are
// buried under a thick cloud top, and the envelope × k (opaque); the last soft × r studs ramp back to the deck as it was. Inside the deck's own slab bounds (the
// collar's numbers: the slab, the geometry and K-CLOUD's pure twin agree). No fill (absent / r = 0) = × 1 exactly.
export function deckFillMask(x, z, P) { const f = P.fill; if (!f || !(f.r > 0)) return 0; return 1 - smooth(f.r * (1 - (f.soft ?? .3)), f.r, Math.hypot(x - f.c[0], z - f.c[1])); }
// HOOK PREVIS 3 (opt-in, owner 2026-12-11 row 3: "a big GAP in the deck below / ahead of the camera"): LOCAL DECK COVERAGE. P.gap = {c: [x, z] (the tier's local
// frame), r, soft, rim}: the coverage × a hole of radius r with a soft edge (the last soft × r studs ramp), the hole's rim broken by the deck's own rim noise
// (rim × r of wobble) so it reads as a natural break in the cloud, not a cut circle. No gap (P.gap absent / r = 0) = × 1 exactly (every existing deck).
export function deckGapMask(x, z, P, C = CLOUDDECK) { const g = P.gap; if (!g || !(g.r > 0)) return 1; const d = Math.hypot(x - g.c[0], z - g.c[1]), w = g.r * (1 + (g.rim ?? 0) * (fbm2(x / C.rimNoise + 5, z / C.rimNoise, (P.seed | 0) + 17) * 2 - 1));
  return smooth(w * (1 - (g.soft ?? .3)), w, d); }
export function deckDensity(p, P, C = CLOUDDECK) { const e = deckEnvelope(p, P, C); if (e <= 0) return 0; const n = fbm3(p[0] / C.erodeScale, p[1] / C.erodeScale + P.seed * 7, p[2] / C.erodeScale, 3);
  return Math.min(1, Math.max(0, (e * (.55 + .9 * n) - C.erode) * 2.4)); }
export const deckSlab = (P, C = CLOUDDECK) => { const y0 = C.y0 * P.H; return [y0 - P.H * (C.baseVar + C.collar.drop) - 2, y0 + P.H * (C.baseVar + C.thick[1] + C.collar.h) + 2]; };
export const deckRadius = (P, C = CLOUDDECK) => Math.max(P.a, (P.back + P.front) / 2) * (C.rim[0] + C.rim[1]) + Math.abs(P.back - P.front) / 2 + 2;

const n3 = v => Number(v).toFixed(4);
const FSDECK = (C = CLOUDDECK) => `
#include <packing>
uniform float uRIn, uA, uFront, uBack, uH, uSeed, uSigma, uSoft, uPowder, uHasDepth, uNear, uFar;
uniform vec2 uAxis, uRes, uAerH, uAerG; uniform vec4 uAer, uAerB, uAerC, uGap, uFill; uniform float uGapRim, uFillK;
uniform vec3 uCamL, uSunL, uSunRad, uAmbTop, uAmbBot, uTint, uG, uCamFwd, uAerLo, uAerHi;
uniform sampler2D tDepth;
varying vec3 vL; varying vec3 vW;
${GLSL_NOISE}
${AERIAL_GLSL}
float envelope(vec3 p) { float r = length(p.xz), H = uH, y0 = ${n3(C.y0)} * H; int sd = int(uSeed); if (r < uRIn * 0.92) return 0.0;
  if (p.y < y0 - H * ${n3(C.baseVar + C.collar.drop)} - 1.0 || p.y > y0 + H * ${n3(C.baseVar + C.thick[1] + C.collar.h)} + 1.0) return 0.0;
  float u = p.x * uAxis.x + p.z * uAxis.y, v = -p.x * uAxis.y + p.z * uAxis.x, o = (uBack - uFront) * 0.5, b = (uBack + uFront) * 0.5, q = length(vec2(v / uA, (u - o) / b));
  float edge = ${n3(C.rim[0])} + ${n3(C.rim[1])} * fbm2(p.xz / ${n3(C.rimNoise)}, sd); if (q >= edge) return 0.0;
  float radial = smoothstep(uRIn * 0.92, uRIn * 1.06, r) * (1.0 - smoothstep(edge * ${n3(C.rim[2])}, edge, q)); if (radial <= 0.0) return 0.0;
  float fm = uFill.z > 0.0 ? 1.0 - smoothstep(uFill.z * (1.0 - uFill.w), uFill.z, length(p.xz - uFill.xy)) : 0.0;   /* HOOK PREVIS 4 opt-in local collar fill (uFill.z = 0: none) */
  float col = max(1.0 - smoothstep(uRIn * 1.06, uRIn * ${n3(C.collar.k)}, r), fm);
  float yb = y0 + H * ${n3(C.baseVar)} * (fbm2(vec2(p.x / ${n3(C.baseN)} + 3.0, p.z / ${n3(C.baseN)}), sd + 3) * 2.0 - 1.0) - col * ${n3(C.collar.drop)} * H;
  float th = H * (${n3(C.thick[0])} + ${n3(C.thick[1] - C.thick[0])} * fbm2(vec2(p.x / ${n3(C.thickN)}, p.z / ${n3(C.thickN)} + 7.0), sd + 5)) + col * ${n3(C.collar.h)} * H;
  float vy = smoothstep(yb, yb + 0.3 * th, p.y) * (1.0 - smoothstep(yb + 0.5 * th, yb + th, p.y));
  float cov = max(smoothstep(${n3(C.cover[0])}, ${n3(C.cover[1])}, fbm2(p.xz / ${n3(C.cell)}, sd + 11)), col);
  if (uGap.z > 0.0) { float gw = uGap.z * (1.0 + uGapRim * (fbm2(vec2(p.x / ${n3(C.rimNoise)} + 5.0, p.z / ${n3(C.rimNoise)}), sd + 17) * 2.0 - 1.0)); cov *= smoothstep(gw * (1.0 - uGap.w), gw, length(p.xz - uGap.xy)); }   /* HOOK PREVIS 3 opt-in gap (uGap.z = 0: none) */
  return radial * vy * cov * (fm > 0.0 ? 1.0 + (uFillK - 1.0) * fm : 1.0); }
float density(vec3 p) { float e = envelope(p); if (e <= 0.0) return 0.0; float n = fbm3o(vec3(p.x / ${n3(C.erodeScale)}, p.y / ${n3(C.erodeScale)} + uSeed * 7.0, p.z / ${n3(C.erodeScale)}));
  return clamp((e * (0.55 + 0.9 * n) - ${n3(C.erode)}) * 2.4, 0.0, 1.0); }
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / pow(max(1e-4, 1.0 + g2 - 2.0 * g * c), 1.5); }
void main() {
  vec3 ro = uCamL, rd = normalize(vL - uCamL), rdW = normalize(vW - cameraPosition);
  float H = uH, y0 = ${n3(C.y0)} * H, yb = y0 - H * ${n3(C.baseVar + C.collar.drop)} - 2.0, yt = y0 + H * ${n3(C.baseVar + C.thick[1] + C.collar.h)} + 2.0;
  float R = max(uA, (uBack + uFront) * 0.5) * ${n3(C.rim[0] + C.rim[1])} + abs(uBack - uFront) * 0.5 + 2.0;
  float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - R * R, disc = b * b - a * c;
  if (disc <= 0.0 || a < 1e-8) discard;
  float sq = sqrt(disc), t0 = (-b - sq) / a, t1 = (-b + sq) / a;
  float s0 = (yb - ro.y) / rd.y, s1 = (yt - ro.y) / rd.y; if (s0 > s1) { float qq = s0; s0 = s1; s1 = qq; }
  t0 = max(max(t0, s0), 0.0); t1 = min(t1, s1); if (t1 <= t0) discard;
  float tScene = 1e9; if (uHasDepth > 0.5) { float d = texture2D(tDepth, gl_FragCoord.xy / uRes).x; if (d < 1.0) tScene = -perspectiveDepthToViewZ(d, uNear, uFar) / max(1e-4, dot(rdW, uCamFwd)); }
  t1 = min(t1, tScene); if (t1 <= t0) discard;
  const int N = ${C.steps}; float dt = (t1 - t0) / float(N), jit = float(pcg3d(uvec3(uvec2(gl_FragCoord.xy), 7u))) / 4294967296.0;
  float cth = dot(rd, uSunL), ph = mix(hg(cth, uG.x), hg(cth, uG.y), uG.z);
  vec3 col = vec3(0.0); float Tr = 1.0, tw = 0.0, ww = 0.0;
  for (int i = 0; i < N; i++) { float t = t0 + (float(i) + jit) * dt; vec3 p = ro + rd * t; float d = density(p) * smoothstep(0.0, uSoft, tScene - t);
    if (d > 0.002) {
      float tl = 0.0, sl = 4.0; vec3 q = p; for (int k = 0; k < ${CLOUDVOL.lightSteps}; k++) { q += uSunL * sl; tl += envelope(q) * sl; sl *= 1.6; }
      float Tl = exp(-uSigma * tl), pw = 1.0 - uPowder * exp(-uSigma * 2.0 * tl);
      float hf = smoothstep(y0 - 0.5 * H, y0 + H, p.y);
      vec3 S = uSunRad * Tl * ph * pw + mix(uAmbBot, uAmbTop, hf) * (0.55 + 0.45 * exp(-uSigma * 0.5 * tl));
      float ext = exp(-uSigma * d * dt), wgt = Tr * (1.0 - ext); col += wgt * S * uTint; tw += wgt * t; ww += wgt; Tr *= ext; if (Tr < 0.01) break; } }
  float al = 1.0 - Tr; if (al < 0.003) discard;
  vec3 pw = cameraPosition + rdW * (tw / max(ww, 1e-6)); vec4 Aq = uAerG.x > 0.0 ? vec4(uAer.x, uAer.y * (1.0 - smoothstep(uAerC.z, uAerC.w, cameraPosition.y)), uAer.z, uAer.w) : uAer;   /* lastfloor3g: the upward term fades out for a high lens (= uAer exactly otherwise) */
  float ta = uAerC.y > uAerC.x ? aerialTr3c(pw, cameraPosition, Aq, uAerB, uAerC) : aerialTr3(pw, cameraPosition, Aq, uAerB); if (uAerG.x > 0.0) ta *= exp(-aerialLowOD(pw, cameraPosition, uAer, uAerC, uAerG));   /* uAerB = (0, 0, .5, .5) = aerialTr (HW2); HW3 presets set it; uAerC = the lastfloor3c clear bubble (0 = none: the HW3 maths exactly) */
  col = col * ta + aerialHz(pw, uAerLo, uAerHi, uAerH) * (1.0 - ta) * al;
  gl_FragColor = vec4(col, al);
}`;
// a deck tier: {rIn, a, front, back, H, seed, tint}; axis defaults to local +z (setDeckAxis turns it)
export function deckTier(T, {rIn, a, front, back, H = CLOUDDECK.H, seed = 1, tint = '#ffffff', C = CLOUDDECK} = {}) {
  const P = {shape: 'deck', rIn, a, front, back, H, seed, axis: [0, 1]}, [yb, yt] = deckSlab(P, C), R = deckRadius(P, C), g = new T.CylinderGeometry(R, R, yt - yb, 96, 1, false).translate(0, (yb + yt) / 2, 0);
  const u = v => ({value: v}), mat = new T.ShaderMaterial({vertexShader: VS, fragmentShader: FSDECK(C), transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, side: T.BackSide,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor,
    uniforms: {uRIn: u(rIn), uA: u(a), uFront: u(front), uBack: u(back), uH: u(H), uSeed: u(seed), uSigma: u(C.sigma), uSoft: u(CLOUDVOL.soft), uPowder: u(CLOUDVOL.powder), uAxis: u(new T.Vector2(0, 1)),
      uHasDepth: u(0), uNear: u(.3), uFar: u(20000), uCamL: u(new T.Vector3()), uSunL: u(new T.Vector3(0, 1, 0)), uSunRad: u(new T.Vector3(1, 1, 1)), uAmbTop: u(new T.Vector3(.35, .4, .5)), uAmbBot: u(new T.Vector3(.2, .22, .22)),
      uTint: u(new T.Color(tint)), uG: u(new T.Vector3(...CLOUDVOL.g)), uCamFwd: u(new T.Vector3(0, 0, -1)), uRes: u(new T.Vector2(1, 1)), tDepth: u(null),
      uAer: u(new T.Vector4(0, 0, 1, 0)), uAerB: u(new T.Vector4(0, 0, .5, .5)), uAerC: u(new T.Vector4(0, 0, 0, 0)), uAerG: u(new T.Vector2(0, 0)), uAerLo: u(new T.Vector3(1, 1, 1)), uAerHi: u(new T.Vector3(1, 1, 1)), uAerH: u(new T.Vector2(0, 1)), uGap: u(new T.Vector4(0, 0, 0, .3)), uGapRim: u(0), uFill: u(new T.Vector4(0, 0, 0, .3)), uFillK: u(1)}});
  const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.castShadow = false; mesh.receiveShadow = false;
  return {mesh, params: P};
}
// turn a deck so its `back` reach points along the WORLD direction dir (a T.Vector3, horizontal): the local axis + the pure twin's params together
export function setDeckAxis(T, mesh, params, dir) { mesh.updateMatrixWorld(true); const inv = mesh.matrixWorld.clone().invert(), o = new T.Vector3().applyMatrix4(inv), d = dir.clone().applyMatrix4(inv).sub(o);
  const l = Math.hypot(d.x, d.z) || 1; params.axis = [d.x / l, d.z / l]; mesh.material.uniforms.uAxis.value.set(d.x / l, d.z / l); return params.axis; }
// HOOK PREVIS 3: open / close a deck's gap (gap = {c: [x, z] local, r, soft, rim} or null): the shader uniform + the pure twin's params together
export function setDeckGap(mesh, params, gap) { const U = mesh.material.uniforms; if (gap && gap.r > 0) { params.gap = {c: [...gap.c], r: gap.r, soft: gap.soft ?? .3, rim: gap.rim ?? 0}; U.uGap.value.set(gap.c[0], gap.c[1], gap.r, gap.soft ?? .3); U.uGapRim.value = gap.rim ?? 0; }
  else { delete params.gap; U.uGap.value.set(0, 0, 0, .3); U.uGapRim.value = 0; } return params.gap ?? null; }
// HOOK PREVIS 4: set / clear a deck's local FILL (fill = {c: [x, z] local, r, soft, k} or null): the shader uniforms + the pure twin's params together
export function setDeckFill(mesh, params, fill) { const U = mesh.material.uniforms; if (fill && fill.r > 0) { params.fill = {c: [...fill.c], r: fill.r, soft: fill.soft ?? .3, k: fill.k ?? 1}; U.uFill.value.set(fill.c[0], fill.c[1], fill.r, fill.soft ?? .3); U.uFillK.value = fill.k ?? 1; }
  else { delete params.fill; U.uFill.value.set(0, 0, 0, .3); U.uFillK.value = 1; } return params.fill ?? null; }
// the episode's aerial haze on a deck (engine/aerial.js installAerial(...).uniforms())
export function setDeckAerial(mesh, a) { const U = mesh.material.uniforms; U.uAer.value.copy(a.A); if (a.B) U.uAerB.value.copy(a.B); if (a.C) U.uAerC.value.copy(a.C); if (a.G) U.uAerG.value.copy(a.G); U.uAerLo.value.copy(a.lo); U.uAerHi.value.copy(a.hi); U.uAerH.value.copy(a.H); }
// ---- HOOK PREVIS 2 CLOUD SHADOW (opt-in; owner 2026-12-10 row 3: "the decks must read as FLOATING: a soft cloud shadow on the ground under them, from the one sun")
// The deck is a ray-marched volume (it cannot write the shadow map), so its shadow comes from a CASTER-ONLY proxy: one horizontal sheet at the slab's middle
// height in the deck's own frame, whose alpha = the deck's vertical opacity 1 − e^(−σ ∫ density dy), integrated from the SAME pure density (deckDensity) the
// shader draws. The sheet is never drawn by the camera (colorWrite off, no depth); the ONE sun's shadow map sees it through an alpha-HASHED depth material, so a
// thin wisp casts a partial, soft shadow and a thick cell a full one (no per-shot light, no gain: the ground simply loses the sun where a cloud is above it).
// deckShadowProxy(T, volMesh, params, {res, steps}) → a Mesh named 'cloudshadow-…' (add it to the tier group: it copies the vol mesh's local transform).
// slant = the sun ray's path through the slab per stud of height (1 / sin(sun elevation))
export function deckOpacityMap(P, {res = 192, steps = 12, slant = 1, C = CLOUDDECK} = {}) { const R = deckRadius(P, C), [yb, yt] = deckSlab(P, C), dy = (yt - yb) / steps, a = new Float32Array(res * res);
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) { const x = -R + 2 * R * (i + .5) / res, z = R - 2 * R * (j + .5) / res; let s = 0;
    for (let k = 0; k < steps; k++) s += deckDensity([x, yb + (k + .5) * dy, z], P, C) * dy;
    a[j * res + i] = 1 - Math.exp(-C.sigma * s * slant); }
  return {R, y: (yb + yt) / 2, res, alpha: a}; }
export function deckShadowProxy(T, volMesh, P, {res = 192, steps = 12, slant = 1, C = CLOUDDECK} = {}) { const M = deckOpacityMap(P, {res, steps, slant, C}), d = new Uint8Array(res * res * 4);
  for (let k = 0; k < res * res; k++) { const v = Math.round(255 * M.alpha[k]); d.set([v, v, v, 255], k * 4); }
  const tex = new T.DataTexture(d, res, res, T.RGBAFormat); tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
  const g = new T.PlaneGeometry(2 * M.R, 2 * M.R).rotateX(-Math.PI / 2).translate(0, M.y, 0);
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial({colorWrite: false, depthWrite: false, transparent: true, opacity: 0, alphaMap: tex, side: T.DoubleSide}));   // three's shadow pass copies alphaMap + side from THIS material onto the depth material (alphaHash stays the custom one's)
  mesh.customDepthMaterial = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, alphaMap: tex, alphaHash: true, side: T.DoubleSide});
  mesh.name = 'cloudshadow-' + volMesh.name.replace(/^cloudvol-/, ''); mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.renderOrder = -1;
  mesh.position.copy(volMesh.position); mesh.quaternion.copy(volMesh.quaternion); mesh.scale.copy(volMesh.scale);
  const cover = M.alpha.reduce((s, v) => s + v, 0) / M.alpha.length; mesh.userData = {R: M.R, y: M.y, res, meanAlpha: +cover.toFixed(3)}; return mesh; }
