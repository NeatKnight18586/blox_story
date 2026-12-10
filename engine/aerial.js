// engine/aerial.js — AERIAL PERSPECTIVE (opt-in look preset; HOOK-WORLD-2, owner 2026-12-10 scale rule 2): ONE haze model for every shot of an episode, never per
// tile. Far AND high things go paler / bluer and lower in contrast: the haze's extinction grows with the distance travelled and with the altitude of the path
// (density ρ(y) = rho0 + rho1 · clamp(y, 0, ymax): an art-directed "atmosphere that thickens upward", so a colossal thing dissolves into the sky as it climbs);
// the in-scattered colour is the SKY's own: `lo` = the HDRI's horizon band, `hi` = its band at ~15–30° elevation (both measured from the one HDRI by the caller),
// blended by the point's height (h0 → h1). Far terrain therefore melts into the horizon colour of the same HDRI: no hard ground / sky line.
//   aerialOD(c, p, P) / aerialT(c, p, P, k)   pure (Node-testable): optical depth / transmittance from the camera c to the point p
//   AERIAL_GLSL                               the same maths in GLSL: aerialMix(col, p, c, A, lo, hi, H)  (A = vec4(rho0, rho1, ymax, k), H = vec2(h0, h1))
//   installAerial(T, scene, {preset, lo, hi}) → {set(k), k, P, lo, hi, uniforms()}  replaces three's fog chunks (this page only: call before the first render)
//                                               so EVERY fog-enabled material (standard, basic, instanced, skinned, sprites) gets the same haze; k = 0 → off
//                                               (identical pixels to no haze), k = 1 → the preset. Custom shaders (parts/cloudvol.js decks) take uniforms().
export const AERIAL = {
  // THE LAST FLOOR (stories/last-floor): ~20 % haze on the stalk's foot from the ladder-wide distance (~1.4–2.1 k studs), ~50 % at its top, far hills 65–90 % → horizon
  lastfloor: {rho0: 1.4e-4, rho1: 3.5e-7, ymax: 2400, h: [0, 1300]},
};
export function aerialOD(c, p, P) { const L = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), cl = y => Math.min(P.ymax, Math.max(0, y));
  return L * (P.rho0 + P.rho1 * .5 * (cl(c[1]) + cl(p[1]))); }
export const aerialT = (c, p, P, k = 1) => Math.exp(-k * aerialOD(c, p, P));

export const AERIAL_GLSL = `
vec3 aerialMix(vec3 col, vec3 p, vec3 c, vec4 A, vec3 lo, vec3 hi, vec2 H) {
  float L = length(p - c), od = A.w * L * (A.x + A.y * 0.5 * (clamp(c.y, 0.0, A.z) + clamp(p.y, 0.0, A.z)));
  return mix(mix(lo, hi, smoothstep(H.x, H.y, p.y)), col, exp(-od)); }
float aerialTr(vec3 p, vec3 c, vec4 A) { float L = length(p - c); return exp(-A.w * L * (A.x + A.y * 0.5 * (clamp(c.y, 0.0, A.z) + clamp(p.y, 0.0, A.z)))); }
vec3 aerialHz(vec3 p, vec3 lo, vec3 hi, vec2 H) { return mix(lo, hi, smoothstep(H.x, H.y, p.y)); }`;

const f = v => Number(v).toExponential(6), v3 = c => `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`;
export function installAerial(T, scene, {preset = 'lastfloor', lo, hi} = {}) {
  const P = AERIAL[preset]; if (!P) throw Error('aerial: unknown preset ' + preset);
  const LO = new T.Color().copy(lo), HI = new T.Color().copy(hi), C = T.ShaderChunk;
  // three's fog chunks, re-written: the world position of the fragment (from the view-space position: works for every vertex path) and the aerial mix.
  // fogColor = lo (a live uniform), fogDensity = k (a live uniform: 0 = off); hi + the preset numbers are baked (one model per episode).
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vAerialW;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vAerialW = (inverse(viewMatrix) * vec4(mvPosition.xyz, 1.0)).xyz;\n#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vAerialW;\n #ifdef FOG_EXP2\n uniform float fogDensity;\n #else\n uniform float fogNear; uniform float fogFar;\n #endif\n${AERIAL_GLSL}\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG\n #ifdef FOG_EXP2\n gl_FragColor.rgb = aerialMix(gl_FragColor.rgb, vAerialW, cameraPosition, vec4(${f(P.rho0)}, ${f(P.rho1)}, ${f(P.ymax)}, fogDensity), fogColor, ${v3(HI)}, vec2(${f(P.h[0])}, ${f(P.h[1])}));\n #endif\n#endif`;
  scene.fog = new T.FogExp2(LO.clone(), 1);
  const api = {P, lo: LO, hi: HI, k: 1, set(k) { api.k = k; scene.fog.density = k; return api; },
    uniforms: () => ({A: new T.Vector4(P.rho0, P.rho1, P.ymax, api.k), lo: new T.Vector3(LO.r, LO.g, LO.b), hi: new T.Vector3(HI.r, HI.g, HI.b), H: new T.Vector2(P.h[0], P.h[1])})};
  return api;
}
