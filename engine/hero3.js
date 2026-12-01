// engine/hero3.js — LOOK V3 spectacle rule (owner 2026-12-02, opt-in spec `heroAssets: [{name, hero: true, wet .6, moss 1}]`): the ONE hero asset
// of an episode gets hyperreal materials. A mesh whose name starts with `name` (e.g. 'slot:7:skull', the mossy stone giant's head) gets a
// MeshStandard with: triplanar CC0 stone (city_cliff: albedo + normal + roughness) and moss (city_forest) when the farm cache is present,
// else a procedural multi-octave detail (same layout); the moss mask comes from the mesh's own vertex colour (green over grey), so the
// sculpted moss stays where the asset painted it; WET stone = darker albedo + low roughness in the cavities (dark vertex colour) and on top.
// Lit by the scene (sun / moon / practicals): it holds a 100 % crop by day and by firelight.
import * as T from 'three';

const TRI = `
vec3 triW(vec3 n){ vec3 w = pow(abs(n), vec3(4.)); return w / (w.x + w.y + w.z); }
vec4 tri(sampler2D t, vec3 p, vec3 w, float s){ return texture2D(t, p.zy * s) * w.x + texture2D(t, p.xz * s) * w.y + texture2D(t, p.xy * s) * w.z; }
float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return .5 * vn(p) + .25 * vn(p * 2.03) + .125 * vn(p * 4.01) + .0625 * vn(p * 8.07); }`;

export function heroMaterial(src, {tex = {}, wet = .6, moss = 1, scale = .18} = {}) {
  const stone = tex.city_cliff, mossT = tex.city_forest, cc0 = !!(stone?.map);
  const m = new T.MeshStandardMaterial({color: '#ffffff', vertexColors: true, roughness: .85, metalness: 0, envMapIntensity: .55});
  m.name = 'hero3:' + (src?.name ?? ''); m.userData = {...(src?.userData ?? {}), hero: true, live: true, heroCC0: cc0};
  const U = {tS: {value: stone?.map ?? null}, tSN: {value: stone?.normalMap ?? null}, tSR: {value: stone?.roughnessMap ?? null}, tM: {value: mossT?.map ?? stone?.map ?? null}, uHWet: {value: wet}, uMoss: {value: moss}, uScale: {value: scale}};
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vHW; varying vec3 vHN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHW = (modelMatrix * vec4(position, 1.)).xyz; vHN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = `uniform sampler2D tS; uniform sampler2D tSN; uniform sampler2D tSR; uniform sampler2D tM; uniform float uHWet; uniform float uMoss; uniform float uScale; varying vec3 vHW; varying vec3 vHN;\n${TRI}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 wN = normalize(vHN), tw = triW(wN); float mossK = smoothstep(.02, .12, vColor.g - .5 * (vColor.r + vColor.b)) * uMoss;
  float cav = 1. - smoothstep(.38, .62, dot(vColor.rgb, vec3(.333)));   // dark paint = crevices
  float n1 = fbm(vHW * 1.7), n2 = fbm(vHW * 6.3 + 3.1), n3 = fbm(vHW * 23.);
  ${cc0 ? 'vec3 sa = tri(tS, vHW, tw, uScale).rgb; vec3 ma = tri(tM, vHW, tw, uScale * 2.).rgb;' : 'vec3 sa = vec3(.62, .6, .56) * (.72 + .5 * n1) * (.86 + .28 * n2) * (.9 + .2 * n3); vec3 ma = vec3(.21, .36, .11) * (.6 + .8 * n2) * (.75 + .5 * n3);'}
  vec3 stoneC = vColor.rgb * mix(vec3(1.), sa / max(dot(sa, vec3(.333)), .05) * .5 + .5 * sa, .65) * (.8 + .35 * n1);
  vec3 mossC = mix(vec3(.16, .28, .08), vec3(.36, .5, .14), n2) * (.6 + .7 * dot(ma, vec3(.333)));
  float wetK = uHWet * clamp(cav * 1.2 + .35 * smoothstep(.3, .9, wN.y), 0., 1.) * (1. - mossK * .6);
  diffuseColor.rgb = mix(stoneC, mossC, mossK) * (1. - .35 * wetK);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(${cc0 ? 'mix(.72, .95, tri(tSR, vHW, tw, uScale).g)' : '.7 + .25 * n2'}, .97, mossK); roughnessFactor = mix(roughnessFactor, .18, wetK);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { float e = .04; vec3 p = vHW * 3.2; float b0 = fbm(p) + .35 * fbm(p * 4.); float bx = fbm(p + vec3(e,0,0)) + .35 * fbm((p + vec3(e,0,0)) * 4.), by = fbm(p + vec3(0,e,0)) + .35 * fbm((p + vec3(0,e,0)) * 4.), bz = fbm(p + vec3(0,0,e)) + .35 * fbm((p + vec3(0,0,e)) * 4.);
    vec3 g = vec3(bx - b0, by - b0, bz - b0) / e; vec3 gv = mat3(viewMatrix) * g; normal = normalize(normal - (gv - dot(gv, normal) * normal) * mix(.16, .32, mossK)); }`);
  };
  m.customProgramCacheKey = () => 'hero3|' + cc0; return m;
}
export function applyHeroAssets(scene, list, opts = {}) {
  const done = [];
  for (const h of list ?? []) { if (h.hero === false) continue; scene.traverse(o => { if (o.isMesh && o.name.startsWith(h.name) && o.geometry?.attributes?.color) { o.material = heroMaterial(o.material, {...opts, wet: h.wet ?? .6, moss: h.moss ?? 1}); done.push(o.name); } }); }
  return done;
}
