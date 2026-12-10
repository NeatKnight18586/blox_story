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
export function cloudEnvelope(p, P, C = CLOUDVOL) { const [x, y, z] = p, r = Math.hypot(x, z), sd = P.seed | 0, base = C.base * P.H;
  if (r > P.R1 || r < P.rIn * .92 || y < base || y > base + P.H * 1.02) return 0;
  const edge = P.R1 * (C.rim[0] + C.rim[1] * fbm2(x / C.rimNoise, z / C.rimNoise, sd)), radial = smooth(P.rIn * .92, P.rIn * 1.06, r) * (1 - smooth(edge * C.rim[2], edge, r));
  if (radial <= 0) return 0;
  const top = P.H * (.25 + .75 * (.7 * fbm2(x / C.topNoise + 17, z / C.topNoise, sd + 5) + .3 * vnoise2(x / C.domeNoise, z / C.domeNoise, sd + 9))) * (.55 + .45 * (1 - Math.min(1, r / P.R1)));
  const v = smooth(base, base + .14 * P.H, y) * (1 - smooth(base + .35 * top, base + top, y)); return radial * v; }
export function cloudDensity(p, P, C = CLOUDVOL) { const e = cloudEnvelope(p, P, C); if (e <= 0) return 0; const n = fbm3(p[0] / C.erodeScale, p[1] / C.erodeScale + P.seed * 7, p[2] / C.erodeScale, 3);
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
