// engine/lookv3.js — LOOK V3 (owner 2026-12-02, opt-in: format 8 spec `lookV3: true` + a looks4 preset carrying a `v3` block).
// Not the A4 createLookV3 in look.js (that is the older "format v3" sky); this is the near-photoreal world / plain Roblox people look:
//   · world: real HDRI sky by day (spec.backdrop), a star sky + moon by night (nightSky), warm sun, baked AO + sun visibility (bake.js),
//     live actor shadows on the catcher (PCF soft), a contact blob per actor, distance haze toward the sky colour (scene fog);
//   · characters: classic plastic (MeshStandard, soft gloss, slight roughness) + a fresnel RIM from behind-above (no outline);
//   · PRACTICAL lights (campfire, lantern, orb): ≤ 4 point lights evaluated in every patched material (baked statics included: the
//     bake light is divided out of the vertex colour to recover the albedo), seeded seek-safe flicker, rain dims them, fireOut fades them;
//   · rain: wet-ground darkening + a sheen on up-facing surfaces (uniform uWet), streaks from effects.js (particles rain + weather);
//   · post (one HDR target + depth): bloom on bright emitters only (threshold far above any lit surface), depth-aware DOF by SHOT SIZE
//     (ecu / cu / mcu strong, two / ots / ms light, wides crisp; background-only gather + bilateral upsample = no halo), Khronos PBR
//     Neutral tone mapping (Standard-like, no washed filmic look), FXAA; no grain, no vignette, no haze filter.
// Everything here is pure in t (seek-safe): flicker, fire-out and DOF strength are functions of the frame time only.
import * as T from 'three';

export const V3 = {
  bloom: {threshold: 2.2, strength: .55},          // linear HDR; lit plastic / sunlit ground stay < ~1.6 after exposure
  dof: {maxCoC: .010, taps: 16, near: .15},                  // max CoC as a fraction of the frame width; near = foreground blur share
  practical: {max: 4, wrap: .35},
  rim: {power: 2.6},
};
// DOF strength per shot size / flight stop template (0 = crisp)
export const DOF_SIZE = {ecu: 1, cu: .9, close: .9, mcu: .75, insert: .9, two: .32, ots: .32, ms: .3, medium: .3, mws: .15, ws: 0, wide: 0, ews: 0,
  establish: 0, establishing: 0, follow: 0, crash: 0, whip: 0};
export const dofOfSize = s => DOF_SIZE[s] ?? 0;
const smooth = u => (u = Math.min(1, Math.max(0, u)), u * u * (3 - 2 * u));

// Pure: the DOF strength of a flight shot at shot-local time lt — each stop holds its size from its arrival (t − .1) and blends
// to the next stop's over the travel between them.
export function dofAtStops(stops, lt) {
  const S = (stops ?? []).map(s => ({t: s.t, k: dofOfSize(s.type && s.type !== 'frame' && s.type !== 'reveal' ? s.type : s.tpl ?? 'ms')})).sort((a, b) => a.t - b.t);
  if (!S.length) return 0; if (lt <= S[0].t) return S[0].k;
  for (let i = 0; i < S.length - 1; i++) if (lt < S[i + 1].t) { const a = S[i], b = S[i + 1], u = smooth((lt - (a.t + .25)) / Math.max(.05, b.t - .1 - (a.t + .25))); return a.k + (b.k - a.k) * u; }
  return S.at(-1).k;
}
// Pure: a CoC (fraction of the width) for a view depth d with the focus at f (background-weighted, physically shaped 1 − f/d).
export function cocAt(d, f, k) { if (!(k > 0)) return 0; const c = d >= f ? 1 - f / d : (f / d - 1) * V3.dof.near; return Math.min(1, Math.max(0, c * 1.6)) * k * V3.dof.maxCoC; }

// Pure, seeded flicker of a fire (≈ .72 … 1.12): three incommensurate sines + value noise at 14 Hz, all functions of t.
const hash = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
export function flicker(t, seed = 1) {
  const n = t * 14, i = Math.floor(n), f = n - i, u = f * f * (3 - 2 * f), v = hash(i, seed) * (1 - u) + hash(i + 1, seed) * u;
  return .92 + .07 * Math.sin(t * 7.3 + seed) + .05 * Math.sin(t * 13.1 + seed * 2.1) + .03 * Math.sin(t * 23.7 + seed * 3.7) + .12 * (v - .5);
}
// Pure: fire-out progress at t → {k: flame + light scale 1 → 0, smoke: burst 0 → 1 → 0}; dur .6 s (smoothstep), smoke lingers 1.6 s.
export function fireOutAt(t, out) {
  if (!out) return {k: 1, smoke: 0}; const x = (t - out.at) / (out.dur ?? .6);
  if (x <= 0) return {k: 1, smoke: 0}; const k = 1 - smooth(x), s = Math.min(1, x * 2) * (1 - smooth((t - out.at - (out.dur ?? .6)) / 1.6)); return {k, smoke: Math.max(0, s)};
}
// Pure: the practical lights at t (fx3 list) → [{pos, color [r,g,b] × intensity, range}] (rain dims fires by preset.rain.fireDim)
export function practicalsAt(list, t, {rain = 0, fireDim = .35, k = 1} = {}) {   // k: the preset's practical scale (daylight drowns a fire)
  return (list ?? []).filter(p => p.light).map(p => { const L = p.light, fl = L.flicker ? flicker(t, p.seed ?? 1) : 1, o = fireOutAt(t, p.out), dim = p.kind === 'campfire' ? 1 - fireDim * rain : 1;
    const i = k * L.i * fl * o.k * dim * (p.fade ? fadeAt(t, p.fade) : 1); return {pos: L.pos ?? p.at, color: L.color.map(c => c * i), range: L.range}; }).filter(l => l.color.some(c => c > 1e-4));
}
export const fadeAt = (t, f) => f ? (t < f.at ? (f.from ?? 0) : t >= f.at + (f.dur ?? .5) ? (f.to ?? 1) : (f.from ?? 0) + ((f.to ?? 1) - (f.from ?? 0)) * smooth((t - f.at) / (f.dur ?? .5))) : 1;

// ---- material patch: practical lights + wet ground + actor rim (chained onBeforeCompile, cache-keyed) -----------------------------
export function makeUniforms() {
  return {uPracPos: {value: Array.from({length: V3.practical.max}, () => new T.Vector4(0, -1e4, 0, 1))}, uPracCol: {value: Array.from({length: V3.practical.max}, () => new T.Vector3())},
    uWet: {value: 0}, uNat: {value: 0}, uNatTint: {value: new T.Vector3(1.04, 1, .9)}, uWorldTint: {value: new T.Vector3(1, 1, 1)}, uRimCol: {value: new T.Color('#ffffff')}, uRim: {value: 0}, uRimPow: {value: V3.rim.power}, uActorLift: {value: 1}};
}
export function setPracticals(U, lights) {
  for (let i = 0; i < V3.practical.max; i++) { const l = lights[i]; if (l) { U.uPracPos.value[i].set(l.pos[0], l.pos[1], l.pos[2], l.range); U.uPracCol.value[i].set(...l.color); } else { U.uPracPos.value[i].set(0, -1e4, 0, 1); U.uPracCol.value[i].set(0, 0, 0); } }
}
const PRAC_FN = `
uniform vec4 uPracPos[${V3.practical.max}]; uniform vec3 uPracCol[${V3.practical.max}]; uniform float uWet; uniform float uNat; uniform vec3 uNatTint; uniform vec3 uWorldTint;
varying vec3 vPracW;
vec3 pracLight(vec3 wp, vec3 n) { vec3 s = vec3(0.0);
  for (int i = 0; i < ${V3.practical.max}; i++) { vec3 d = uPracPos[i].xyz - wp; float r = uPracPos[i].w, dd = length(d);
    float win = 1.0 - smoothstep(0.55 * r, r, dd), fall = 1.0 / (1.0 + dd * dd * 0.09);
    float nl = clamp((dot(n, d / max(dd, 1e-3)) + ${V3.practical.wrap.toFixed(2)}) / ${(1 + V3.practical.wrap).toFixed(2)}, 0.0, 1.0);
    s += uPracCol[i] * win * fall * nl; } return s; }`;
// kind: 'baked' (MeshBasic with bake light in vColor), 'lit' (world live materials), 'actor' (+ rim + lift), 'decal' (face decals: no normal term)
export function patchMaterial(m, U, kind = 'lit', {natural = false} = {}) {   // natural: the world-only warm grade (terrain, trees, rocks: not the repainted kit, never actors)
  if (!m || m.userData?.v3 || m.isShaderMaterial || m.isSpriteMaterial || m.isPointsMaterial || m.isLineBasicMaterial || m.isShadowMaterial) return m;
  m.userData = {...m.userData, v3: kind}; const prev = m.onBeforeCompile, key0 = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = function (sh, r) {
    prev?.call(this, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vPracW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vPracW = (transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz));');
    const hasN = /#include <normal_fragment_begin>/.test(sh.fragmentShader);
    const nExpr = hasN && kind !== 'decal' ? 'normalize((vec4(normal, 0.0) * viewMatrix).xyz)' : kind === 'decal' ? 'normalize(cameraPosition - vPracW)' : 'normalize(cross(dFdx(vPracW), dFdy(vPracW)))';
    const alb = kind === 'baked' ? '#ifdef USE_COLOR\n vec3 albV3 = diffuseColor.rgb / max(vColor.rgb, vec3(0.06));\n#else\n vec3 albV3 = diffuseColor.rgb;\n#endif' : 'vec3 albV3 = diffuseColor.rgb;';
    const rim = kind === 'actor' && hasN ? `{ vec3 nR = normalize(normal), vR = normalize(vViewPosition); float fr = pow(1.0 - clamp(abs(dot(nR, vR)), 0.0, 1.0), uRimPow);
      float up = smoothstep(-0.35, 0.35, (vec4(nR, 0.0) * viewMatrix).y); gl_FragColor.rgb = gl_FragColor.rgb * uActorLift + uRimCol * uRim * fr * (0.35 + 0.65 * up); }` : '';
    const wet = kind === 'baked' || kind === 'lit' ? `{ float upW = smoothstep(0.55, 0.9, nV3.y) * uWet; gl_FragColor.rgb *= 1.0 - 0.38 * upW;
      vec3 vW = normalize(cameraPosition - vPracW); float fw = pow(1.0 - clamp(dot(nV3, vW), 0.0, 1.0), 4.0); gl_FragColor.rgb += upW * fw * 0.12 * vec3(0.55, 0.62, 0.78); }` : '';
    const wt = kind === 'baked' || kind === 'lit' ? 'gl_FragColor.rgb *= uWorldTint;' : '';
    const nat = natural ? `{ float lN = dot(gl_FragColor.rgb, vec3(.2126, .7152, .0722)); gl_FragColor.rgb = mix(vec3(lN) * uNatTint, gl_FragColor.rgb * mix(vec3(1.), uNatTint, .5), 1. - .45 * uNat); }` : '';
    sh.fragmentShader = 'uniform vec3 uRimCol; uniform float uRim; uniform float uRimPow; uniform float uActorLift;\n' + PRAC_FN + '\n' + sh.fragmentShader.replace('#include <fog_fragment>',
      `{\n${alb}\n vec3 nV3 = ${nExpr}; ${nat} ${wt} gl_FragColor.rgb += albV3 * pracLight(vPracW, nV3); ${wet} ${rim} }\n#include <fog_fragment>`);
  };
  m.customProgramCacheKey = () => (key0 ? key0() : '') + '|v3' + kind + (natural ? 'N' : ''); m.needsUpdate = true; return m;
}

// ---- night sky: deep-blue gradient, hashed stars, a moon disc + halo (follows the camera, no fog, linear HDR values) -------------------
export function nightSky({radius = 440, zenith = [.004, .009, .035], horizon = [.03, .055, .12], moon = [-.45, .42, -.78], moonR = 1.5, stars = 1} = {}) {
  const u = {zen: {value: new T.Vector3(...zenith)}, hor: {value: new T.Vector3(...horizon)}, mdir: {value: new T.Vector3(...moon).normalize()}, mcos: {value: Math.cos(moonR * Math.PI / 180)}, stars: {value: stars}};
  const m = new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 zen; uniform vec3 hor; uniform vec3 mdir; uniform float mcos; uniform float stars; varying vec3 vd;
      float h1(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){ vec3 d = normalize(vd); float h = d.y; vec3 c = mix(hor, zen, pow(clamp(h, 0., 1.), .45)); if (h < 0.) c = hor * .6;
        float md = dot(d, mdir); c += vec3(.35, .45, .75) * (pow(max(md, 0.), 60.) * .25 + pow(max(md, 0.), 8.) * .04);
        c = mix(c, vec3(2.2, 2.25, 2.4), smoothstep(mcos - .00004, mcos + .00004, md));
        if (h > .04) { vec3 g = floor(d * 380.); float s = h1(g); float st = step(.9965, s) * smoothstep(.04, .25, h); c += vec3(.9, .93, 1.) * st * stars * (.6 + 1.6 * h1(g + 7.)); }
        gl_FragColor = vec4(c, 1.); }`});
  const s = new T.Mesh(new T.SphereGeometry(radius, 48, 24), m); s.name = 'nightSky'; s.userData.live = true; s.frustumCulled = false; s.renderOrder = -2; return s;
}

// ---- post: HDR target + depth → bloom → DOF → tone map (Neutral) → FXAA onto the canvas ---------------------------------------------
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DEPTH = `uniform float cNear; uniform float cFar; float viewZ(float z){ return cNear * cFar / ((cFar - cNear) * z - cFar); }`;   // perspective depth → view z (negative)
const NEUTRAL = `vec3 neutralTM(vec3 color) { const float startCompression = 0.8 - 0.04; const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b)); float offset = x < 0.08 ? x - 6.25 * x * x : 0.04; color -= offset;
  float peak = max(color.r, max(color.g, color.b)); if (peak < startCompression) return color;
  const float d = 1. - startCompression; float newPeak = 1. - d * d / (peak + d - startCompression); color *= newPeak / peak;
  float g = 1. - 1. / (desaturation * (peak - newPeak) + 1.); return mix(color, vec3(newPeak), g); }
const mat3 AGX_IN = mat3(vec3(.856627153315983, .137318972929847, .11189821299995), vec3(.0951212405381588, .761241990602591, .0767994186031903), vec3(.0482516061458583, .101439036467562, .811302368396859));
const mat3 AGX_OUT = mat3(vec3(1.1271005818144368, -.1413297634984383, -.14132976349843826), vec3(-.11060664309660323, 1.157823702216272, -.11060664309660294), vec3(-.016493938717834573, -.016493938717834257, 1.2519364065950405));
const mat3 S2R = mat3(vec3(.6274, .0691, .0164), vec3(.3293, .9195, .0880), vec3(.0433, .0113, .8956)); const mat3 R2S = mat3(vec3(1.6605, -.1246, -.0182), vec3(-.5876, 1.1329, -.1006), vec3(-.0728, -.0083, 1.1187));
uniform float uAgxPunch; uniform vec3 uAgxLook;
vec3 agxTM(vec3 c){ c = AGX_IN * (S2R * c); c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.499999, 0., 1.); vec3 x2 = c * c, x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232;
  if (uAgxPunch > .5) { c = pow(max(c, vec3(0.)), vec3(1.35)); float lp = dot(c, vec3(.2126, .7152, .0722)); c = lp + 1.4 * (c - lp); }   // Blender AgX 'Punchy' look (power 1.35, sat 1.4)
  else if (uAgxLook.x > 0.) { c = pow(max(c * uAgxLook.x, vec3(0.)), vec3(uAgxLook.y)); float lq = dot(c, vec3(.2126, .7152, .0722)); c = lq + uAgxLook.z * (c - lq); }   // S1b opt-in look {gain, power, sat}
  c = AGX_OUT * c; return clamp(R2S * pow(max(vec3(0.), c), vec3(2.2)), 0., 1.); }
vec3 toSRGB(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }`;
export function createPost(renderer) {
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new T.Scene(); qs.add(quad); const qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qs, qc); };
  const mk = (fs, uniforms) => new T.ShaderMaterial({uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false});
  let W = 0, H = 0, hdr = null, bA = null, bB = null, bC = null, dofT = null, ldr = null; const sets = new Map();   // one target set per size (half-res blur sub-frames alternate)
  const alloc = (w, h) => { if (w === W && h === H) return; W = w; H = h; const k = w + 'x' + h; if (sets.has(k)) { [hdr, bA, bB, bC, dofT, ldr] = sets.get(k); return; }
    hdr = new T.WebGLRenderTarget(w, h, {type: T.HalfFloatType, depthBuffer: true, minFilter: T.LinearFilter, magFilter: T.LinearFilter}); hdr.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
    const q = (d, ty = T.HalfFloatType) => new T.WebGLRenderTarget(Math.max(1, Math.round(w / d)), Math.max(1, Math.round(h / d)), {type: ty, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter});
    bA = q(4); bB = q(4); bC = q(8); dofT = q(2); ldr = q(1, T.UnsignedByteType); sets.set(k, [hdr, bA, bB, bC, dofT, ldr]); };
  const thr = mk(`uniform sampler2D tSrc; uniform float uThr; uniform vec2 uTx; varying vec2 vUv;
    void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 1 || i == 3 ? 1. : -1., i >= 2 ? 1. : -1.) * uTx; vec3 s = texture2D(tSrc, vUv + o).rgb;
      float l = max(s.r, max(s.g, s.b)); c += s * max(0., 1. - uThr / max(l, 1e-4)); }   // only what exceeds the threshold (emitters), soft above it
      gl_FragColor = vec4(c * .25, 1.); }`, {tSrc: {value: null}, uThr: {value: V3.bloom.threshold}, uTx: {value: new T.Vector2()}});
  const blur = mk(`uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tSrc, vUv).rgb * .227; c += (texture2D(tSrc, vUv + uDir * 1.385).rgb + texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316; c += (texture2D(tSrc, vUv + uDir * 3.23).rgb + texture2D(tSrc, vUv - uDir * 3.23).rgb) * .07; gl_FragColor = vec4(c, 1.); }`,
    {tSrc: {value: null}, uDir: {value: new T.Vector2()}});
  // DOF gather at half res: background pixels gather only background samples (depth ≥ the focus − margin), so the in-focus subject
  // never bleeds into the blurred background (no halo); output rgb + view depth (for the bilateral upsample).
  const dofU = {tCol: {value: null}, tDep: {value: null}, cNear: {value: .3}, cFar: {value: 900}, uF: {value: 8}, uK: {value: 0}, uMax: {value: V3.dof.maxCoC}, uNear: {value: V3.dof.near}, uAsp: {value: 9 / 16}};
  const dof = mk(`uniform sampler2D tCol; uniform sampler2D tDep; uniform float uF; uniform float uK; uniform float uMax; uniform float uNear; uniform float uAsp; varying vec2 vUv; ${DEPTH}
    float coc(float d){ float c = d >= uF ? 1. - uF / d : (uF / d - 1.) * uNear; return clamp(c * 1.6, 0., 1.) * uK * uMax; }
    void main(){ float d0 = -viewZ(texture2D(tDep, vUv).r); float c0 = coc(d0); vec3 acc = texture2D(tCol, vUv).rgb; float wsum = 1.;
      for (int i = 0; i < ${V3.dof.taps}; i++) { float fi = float(i) + .5; float r = sqrt(fi / ${V3.dof.taps}.); float a = fi * 2.39996;
        vec2 o = vec2(cos(a), sin(a) * uAsp) * r * c0; vec2 uv = vUv + o; float ds = -viewZ(texture2D(tDep, uv).r);
        float w = ds >= uF * .92 || d0 < uF * .92 ? 1. : 0.;   // a background pixel never gathers the (nearer) subject
        w *= smoothstep(0., 1., coc(ds) / max(c0, 1e-5) * 2.);   // sharp samples do not spread into a blurred neighbour
        acc += texture2D(tCol, uv).rgb * w; wsum += w; }
      gl_FragColor = vec4(acc / wsum, d0); }`, dofU);
  const finU = {tCol: {value: null}, tDep: {value: null}, tDof: {value: null}, tB1: {value: null}, tB2: {value: null}, cNear: {value: .3}, cFar: {value: 900}, uF: {value: 8}, uK: {value: 0}, uMax: {value: V3.dof.maxCoC},
    uNear: {value: V3.dof.near}, uBloom: {value: V3.bloom.strength}, uExp: {value: 1}, uHalf: {value: new T.Vector2()}, uW: {value: 1080}, uAgx: {value: 0}, uAgxPunch: {value: 0}, uAgxLook: {value: new T.Vector3()}, uVig: {value: 0}, uCC: {value: new T.Vector4(0, 0, 0, 0)}, uTint: {value: new T.Vector3(1, 1, 1)}, uRays: {value: new T.Vector3(0, 1, 0)}, uSun: {value: new T.Vector2(.5, .5)}};
  const fin = mk(`uniform sampler2D tCol; uniform sampler2D tDep; uniform sampler2D tDof; uniform sampler2D tB1; uniform sampler2D tB2; uniform float uF; uniform float uK; uniform float uMax; uniform float uNear; uniform float uBloom; uniform float uExp; uniform vec2 uHalf; uniform float uW; uniform float uAgx; uniform float uVig; uniform vec4 uCC; uniform vec3 uTint; uniform vec3 uRays; uniform vec2 uSun; varying vec2 vUv; ${DEPTH}
    ${NEUTRAL}
    float coc(float d){ float c = d >= uF ? 1. - uF / d : (uF / d - 1.) * uNear; return clamp(c * 1.6, 0., 1.) * uK * uMax; }
    void main(){ vec3 c = texture2D(tCol, vUv).rgb;
      if (uK > 0.) { float d = -viewZ(texture2D(tDep, vUv).r); float px = coc(d) * uW; if (px > .5) {
        vec2 b = vUv / uHalf - .5, f = fract(b); vec2 base = (floor(b) + .5) * uHalf; vec3 s = vec3(0.); float ws = 0.;   // bilateral: half-res texels at a similar depth only
        for (int j = 0; j < 4; j++) { vec2 o = vec2(j == 1 || j == 3 ? 1. : 0., j >= 2 ? 1. : 0.); vec4 t = texture2D(tDof, base + o * uHalf);
          float w = (o.x > .5 ? f.x : 1. - f.x) * (o.y > .5 ? f.y : 1. - f.y) * exp(-abs(t.a - d) / max(.05 * d, .02)) + 1e-5; s += t.rgb * w; ws += w; }
        c = mix(c, s / ws, smoothstep(.5, 2.5, px)); } }
      c += (texture2D(tB1, vUv).rgb + texture2D(tB2, vUv).rgb * .8) * uBloom;
      if (uRays.x > 0.) { vec2 dv = (uSun - vUv) * uRays.y / 14.; vec2 ruv = vUv; vec3 ra = vec3(0.);   // rbxlook SunRays (opt-in): a radial march toward the sun over the brightest pixels
        for (int i = 0; i < 14; i++) { ruv += dv; vec3 rs = texture2D(tCol, ruv).rgb; float rl = max(rs.r, max(rs.g, rs.b)); ra += rs * smoothstep(uRays.z, uRays.z * 2.5, rl) * (1. - float(i) / 14.); }
        c += ra / 14. * uRays.x; }
      if (uCC.w > .5) { c = (c - .18) * (1. + uCC.y) + .18 + uCC.x; float lu = dot(c, vec3(.299, .587, .114)); c = mix(vec3(lu), c, 1. + uCC.z) * uTint; }   // rbxlook ColorCorrection (opt-in)
      c *= uExp; if (uVig > 0.) { vec2 vq = vUv - .5; c *= 1. - uVig * smoothstep(.2, .75, dot(vq, vq) * 2.); }
      gl_FragColor = vec4(toSRGB(uAgx > .5 ? agxTM(c) : neutralTM(c)), 1.); }`, finU);
  const fx = mk(`uniform sampler2D tSrc; uniform vec2 uTx; varying vec2 vUv;
    float L(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
    void main(){ vec3 m = texture2D(tSrc, vUv).rgb; float nw = L(texture2D(tSrc, vUv + vec2(-1., 1.) * uTx).rgb), ne = L(texture2D(tSrc, vUv + vec2(1., 1.) * uTx).rgb),
      sw = L(texture2D(tSrc, vUv + vec2(-1., -1.) * uTx).rgb), se = L(texture2D(tSrc, vUv + vec2(1., -1.) * uTx).rgb), lm = L(m);
      float mn = min(lm, min(min(nw, ne), min(sw, se))), mx = max(lm, max(max(nw, ne), max(sw, se)));
      if (mx - mn < max(.0312, mx * .125)) { gl_FragColor = vec4(m, 1.); return; }
      vec2 dir = vec2(-((nw + ne) - (sw + se)), ((nw + sw) - (ne + se))); float rd = max((nw + ne + sw + se) * .03125, 1. / 128.); dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + rd), -8., 8.) * uTx;
      vec3 a = .5 * (texture2D(tSrc, vUv + dir * (1. / 3. - .5)).rgb + texture2D(tSrc, vUv + dir * (2. / 3. - .5)).rgb), b = a * .5 + .25 * (texture2D(tSrc, vUv - dir * .5).rgb + texture2D(tSrc, vUv + dir * .5).rgb);
      float lb = L(b); gl_FragColor = vec4(lb < mn || lb > mx ? a : b, 1.); }`, {tSrc: {value: null}, uTx: {value: new T.Vector2()}});
  const stats = {ms: {}};
  return {
    stats, get target() { return hdr; },
    // scene → canvas. o: {w, h, exposure, dofK (0…1), focus (view depth, studs), bloom (strength × V3), fxaa, tone ('agx' opt-in, S1 look5; default Neutral), agxLook ('punchy' | S1b opt-in {gain, power, sat} applied after the AgX base curve), vignette (≤ .04)}
    render(scene, camera, o) {
      alloc(o.w, o.h); const prevT = renderer.getRenderTarget(), ac = renderer.autoClear, tm = renderer.toneMapping;
      renderer.toneMapping = T.NoToneMapping; renderer.setRenderTarget(hdr); renderer.clear(); renderer.render(scene, camera);
      thr.uniforms.tSrc.value = hdr.texture; thr.uniforms.uTx.value.set(1 / o.w, 1 / o.h); pass(thr, bA);
      blur.uniforms.tSrc.value = bA.texture; blur.uniforms.uDir.value.set(1 / bA.width, 0); pass(blur, bB); blur.uniforms.tSrc.value = bB.texture; blur.uniforms.uDir.value.set(0, 1 / bA.height); pass(blur, bA);
      blur.uniforms.tSrc.value = bA.texture; blur.uniforms.uDir.value.set(2 / bA.width, 0); pass(blur, bC); blur.uniforms.tSrc.value = bC.texture; blur.uniforms.uDir.value.set(0, 2 / bA.height); pass(blur, bB);
      const k = o.dofK ?? 0; for (const U of [dofU, finU]) { U.cNear.value = camera.near; U.cFar.value = camera.far; U.uF.value = Math.max(.5, o.focus ?? 8); U.uK.value = k; }
      dofU.uAsp.value = o.w / o.h;
      if (k > 0) { dofU.tCol.value = hdr.texture; dofU.tDep.value = hdr.depthTexture; pass(dof, dofT); }
      thr.uniforms.uThr.value = o.threshold ?? V3.bloom.threshold; finU.tCol.value = hdr.texture; finU.tDep.value = hdr.depthTexture; finU.tDof.value = dofT.texture; finU.tB1.value = bA.texture; finU.tB2.value = bB.texture;
      finU.uBloom.value = V3.bloom.strength * (o.bloom ?? 1); finU.uExp.value = o.exposure ?? 1; finU.uAgx.value = o.tone === 'agx' ? 1 : 0; finU.uAgxPunch.value = o.agxLook === 'punchy' ? 1 : 0; finU.uAgxLook.value.set(...(typeof o.agxLook === 'object' && o.agxLook ? [o.agxLook.gain ?? 1, o.agxLook.power ?? 1, o.agxLook.sat ?? 1] : [0, 0, 0])); finU.uVig.value = Math.min(.04, o.vignette ?? 0); { const cc = o.cc, ry = o.rays; finU.uCC.value.set(cc?.brightness ?? 0, cc?.contrast ?? 0, cc?.saturation ?? 0, cc ? 1 : 0); finU.uTint.value.set(...(cc?.tint ?? [1, 1, 1])); finU.uRays.value.set(ry?.intensity ?? 0, ry?.spread ?? 1, ry?.threshold ?? 1.5); finU.uSun.value.set(...(ry?.sun ?? [.5, .5])); } finU.uHalf.value.set(1 / dofT.width, 1 / dofT.height); finU.uW.value = o.w;
      if (o.fxaa === false) pass(fin, null); else { pass(fin, ldr); fx.uniforms.tSrc.value = ldr.texture; fx.uniforms.uTx.value.set(1 / o.w, 1 / o.h); pass(fx, null); }
      renderer.setRenderTarget(prevT); renderer.autoClear = ac; renderer.toneMapping = tm;
    },
  };
}
export {NEUTRAL as GRADE_GLSL};   // HERO v2 head turntable (engine/fixtures/hero): the same Neutral / AgX + look grade outside createPost
