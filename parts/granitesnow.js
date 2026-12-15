// parts/granitesnow.js — GRANITE + SNOW surface (Sunset Giant look-dev 2): ONE material code path for the Giant (skinned body + rigid stone
// blocks) and the mountains it rises from (titanCave peak + ridge), so the Giant reads as part of the range.
//   rock  = dark granite: triplanar CC0 albedo (+ roughness) from the farm cache slot `giant_granite` (assets/realism.json), sampled in the
//           mesh's OWN (bind / object) space so the stone never swims on a moving body; a screen-space bump from the albedo height + a
//           low-frequency fbm for strata / dark crevices. No CC0 texture → `standIn: true` (local code tests ONLY, LESSONS 5) gives a
//           procedural speckle; otherwise a hard FAIL (LESSONS 4).
//   snow  = real white snow on up-facing surfaces: mask = smoothstep on the WORLD normal's y (skinned normal on the body), broken by fbm
//           for a soft ragged edge; cool blue in shade, a little sparkle (sparse view-dependent glints, emissive).
// addSnow(material) puts the same snow mask on any other material (CC0 pine needles) without touching its own maps.
import * as T from 'three';

const NOISE = `
float gsH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float gsN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(gsH(i), gsH(i + vec3(1,0,0)), f.x), mix(gsH(i + vec3(0,1,0)), gsH(i + vec3(1,1,0)), f.x), f.y), mix(mix(gsH(i + vec3(0,0,1)), gsH(i + vec3(1,0,1)), f.x), mix(gsH(i + vec3(0,1,1)), gsH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float gsF(vec3 p){ return .5 * gsN(p) + .25 * gsN(p * 2.03) + .125 * gsN(p * 4.01) + .0625 * gsN(p * 8.07); }
vec3 gsW(vec3 n){ vec3 w = pow(abs(n), vec3(4.)); return w / (w.x + w.y + w.z); }
vec4 gsTri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z; }
vec3 gsBump(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection){ vec3 vSigmaX = normalize(dFdx(surf_pos.xyz)), vSigmaY = normalize(dFdy(surf_pos.xyz)), vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN), R2 = cross(vN, vSigmaX); float fDet = dot(vSigmaX, R1) * faceDirection; vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2); return normalize(abs(fDet) * surf_norm - vGrad); }`;

// pure: the snow mask for a world-normal y and a noise value (0..1) — shared by the shader (same constants) and tests
export const snowMask = (ny, noise, {from = .45, to = .7, breakup = .35} = {}) => { const x = ny + (noise - .5) * breakup, t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

const DEF = {rock: '#4a4e57', crevice: '#16181d', snow: '#f2f6fc', snowShade: '#b9cbe6', scale: 1.4, snowFrom: .45, snowTo: .7, breakup: .35, sparkle: 1, bump: .9, roughRock: .82, roughSnow: .62, strata: .55};

// tex = {map, roughnessMap} (CC0) | null; opts.space: 'object' (rigid / mountains) or 'bind' (skinned: the pre-skin position)
export function graniteSnowMaterial({tex = null, standIn = false, skinned = false, flat = false, ...o} = {}) {
  if (!tex?.map && !standIn) throw Error('granite+snow: missing CC0 texture slot giant_granite (farm cache renders/cache/assets); standIn is for local code tests only');
  const P = {...DEF, ...o}, cc0 = !!tex?.map;
  const m = new T.MeshStandardMaterial({color: '#ffffff', roughness: P.roughRock, metalness: 0, flatShading: flat, envMapIntensity: P.env ?? .6});
  m.name = 'graniteSnow'; m.userData = {live: true, graniteSnow: true, cc0, standIn: !cc0};
  const U = {gsTex: {value: tex?.map ?? null}, gsRough: {value: tex?.roughnessMap ?? tex?.map ?? null}, gsScale: {value: P.scale}, gsRock: {value: new T.Color(P.rock)}, gsCrev: {value: new T.Color(P.crevice)},
    gsSnow: {value: new T.Color(P.snow)}, gsSnowShade: {value: new T.Color(P.snowShade)}, gsSF: {value: P.snowFrom}, gsST: {value: P.snowTo}, gsBr: {value: P.breakup}, gsSpark: {value: P.sparkle},
    gsBumpK: {value: P.bump}, gsRR: {value: P.roughRock}, gsRS: {value: P.roughSnow}, gsStrata: {value: P.strata}, gsSnowK: {value: P.snowK ?? 1}};
  m.userData.uniforms = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 gsP; varying vec3 gsON; varying vec3 gsWN; uniform float gsScale;\n' + sh.vertexShader
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n gsWN = normalize(mat3(modelMatrix) * objectNormal); gsON = normal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n gsP = position * gsScale;');   // pre-skin (bind) / object position: the stone is glued to the surface
    sh.fragmentShader = `uniform sampler2D gsTex; uniform sampler2D gsRough; uniform vec3 gsRock; uniform vec3 gsCrev; uniform vec3 gsSnow; uniform vec3 gsSnowShade; uniform float gsSF; uniform float gsST; uniform float gsBr; uniform float gsSpark; uniform float gsBumpK; uniform float gsRR; uniform float gsRS; uniform float gsStrata; uniform float gsSnowK; varying vec3 gsP; varying vec3 gsON; varying vec3 gsWN;\n${NOISE}\nfloat gsSnowM; float gsHt;\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 tw = gsW(normalize(gsON)); float n1 = gsF(gsP * .35), n2 = gsF(gsP * 1.7 + 4.1), n3 = gsN(gsP * 9.);
  ${cc0 ? 'vec3 alb = gsTri(gsTex, gsP, tw).rgb; float lum = dot(alb, vec3(.333));' : 'float lum = .34 + .28 * n2 + .22 * step(.72, n3) - .14 * step(n3, .18); vec3 alb = vec3(lum);'}
  gsHt = lum + .5 * n2;
  float crev = smoothstep(.62, .25, n1) * gsStrata;   // big dark seams / strata
  vec3 rockC = gsRock * (lum / .45) * mix(1., .45, crev); rockC = mix(rockC, gsCrev, crev * .55);
  float wy = normalize(gsWN).y; gsSnowM = gsSnowK * smoothstep(gsSF, gsST, wy + (gsF(gsP * 2.3 + 9.) - .5) * gsBr - crev * .15);
  vec3 snowC = mix(gsSnowShade, gsSnow, smoothstep(.55, 1., wy)) * (.93 + .07 * n2);
  diffuseColor.rgb *= mix(rockC, snowC, gsSnowM);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(${cc0 ? `mix(${P.roughRock.toFixed(3)} - .15, ${P.roughRock.toFixed(3)} + .1, gsTri(gsRough, gsP, tw).g)` : 'gsRR'}, gsRS, gsSnowM);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = gsBump(-vViewPosition, normal, vec2(dFdx(gsHt), dFdy(gsHt)) * gsBumpK * (1. - .75 * gsSnowM), faceDirection);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 cell = floor(gsP * 26.); totalEmissiveRadiance += vec3(.8, .9, 1.) * gsSpark * gsSnowM * step(.985, gsH(cell)) * (.4 + 1.6 * gsH(cell + 3.)) * smoothstep(.2, .8, dot(normal, normalize(vViewPosition))); }`);
  };
  m.customProgramCacheKey = () => 'graniteSnow|' + cc0 + '|' + flat + '|' + skinned;
  return m;
}

// the same snow mask on another material (keeps its own maps): world-normal-up → white, ragged by fbm in world space
export function addSnow(m, {from = .35, to = .75, breakup = .5, snow = '#eef3fb', amount = 1, scale = 1} = {}) {
  const U = {asSnow: {value: new T.Color(snow)}, asK: {value: amount}};
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 asWN; varying vec3 asWP;\n' + sh.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n asWN = normalize(mat3(modelMatrix) * objectNormal);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n asWP = (modelMatrix * vec4(position, 1.)).xyz;`);
    sh.fragmentShader = `uniform vec3 asSnow; uniform float asK; varying vec3 asWN; varying vec3 asWP;\n${NOISE}\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float s = asK * smoothstep(${from.toFixed(3)}, ${to.toFixed(3)}, normalize(asWN).y + (gsF(asWP * ${(1.3 * scale).toFixed(3)}) - .5) * ${breakup.toFixed(3)}); diffuseColor.rgb = mix(diffuseColor.rgb, asSnow, s); }`); };
  m.customProgramCacheKey = () => 'addSnow|' + from + '|' + to; m.userData = {...m.userData, snowy: true}; return m;
}

// CC0 farm cache → {map, roughnessMap} for one material slot (null when the cache or the slot is missing)
export async function loadSlot(base, slot) {
  let man = null; try { const r = await fetch(new URL('renders/cache/assets/manifest.json', base)); if (r.ok) man = await r.json(); } catch { /* no cache */ }
  const e = man?.materials?.[slot]; if (!e) return {tex: null, manifest: man};
  const L = new T.TextureLoader(), dir = `renders/cache/assets/${e.id}/`, ld = (f, srgb) => f ? L.loadAsync(new URL(dir + f, base).href).then(t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; return t; }) : null;
  const [map, roughnessMap] = await Promise.all([ld(e.maps.albedo, true), ld(e.maps.rough)]); return {tex: {map, roughnessMap, id: e.id}, manifest: man};
}
