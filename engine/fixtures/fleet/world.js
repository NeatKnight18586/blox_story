// engine/fixtures/fleet/world.js — the fleet world, SHARED. The approved look (realistic Poly Haven ships + LOD, look5, tod.json HDRI + the one sun, shadows, lamps,
// placeShips / useLight / draw / candCam) lives here once: engine/fixtures/fleet/fleet.js (the review fixture) and engine/episode.js (spec.fleet / kraken / under / whirl / tod,
// through parts/seawire.js) both call createFleet(X) and get the SAME functions and data. X (all optional): {QS, S, renderer, scene, camera}.
// Mechanically split out of fleet.js (no behaviour change; the fixture must render the same pixels as before).
import * as T from 'three';
import {createOcean, floatPose, OCEAN} from '../../../parts/ocean.js';
import {FLEET} from '../../../parts/fleet.js';
import {SHIPKIT, shipFleet, hullFrame, clusterDecimate, lodNear, bobAt, FLAGS, rectCorners, obbOverlap, distinctColours, SAIL_TINTS, isSailMaterial} from '../../../parts/shipkit.js';
import {loadItem, robloxTexture} from '../../roblox.js';
import {halo} from '../../look4.js';
import {createPost} from '../../lookv3.js';
import {LOOK5, dof5, plastic5, hslToHex} from '../../look5.js';
import {atmosphereFog, postOptions, lanternPool, sway, rbxMaterialClass, HERO_SET} from '../../../parts/rbxlook.js';
import {materialFiles} from '../../../parts/location.js';

export async function createFleet(X = {}) {
const here = new URL('./', import.meta.url), base = new URL('../../../', import.meta.url);
const S = X.S ?? await (await fetch(new URL('shots.json', here))).json();
// SHIP-2 (opt-in, all of it behind S.rbx): ?old = the SHIP-1c picture (ships 1x, no rbxlook, no life, no pools, no CC0 textures) for the BEFORE column
const QS = X.QS ?? new URLSearchParams(location.search), OLD = QS.has('old'), RB = !OLD && S.rbx ? S.rbx : null;
// KRAKEN-1d TIME OF DAY (opt-in ?tod=<preset>, data: tod.json): one CC0 pure-sky HDRI = environment + drawn sky, one sun matched to it, one exposure, fog only as a thin horizon line
const TODS = QS.has('tod') ? await (await fetch(new URL('tod.json', here))).json() : null, TODN = TODS ? (QS.get('tod') && QS.get('tod') !== 'use' ? QS.get('tod') : TODS.use) : null;
const TOD = TODS ? {name: TODN, ...TODS.presets[TODN], fog: TODS.fog, skyMax: TODS.skyMax, sunEl: TODS.sunEl, sunI: TODS.sunI, hullRefl: TODS.hullRefl} : null;
const todOn = name => !!TOD && !!TOD.night === (name === 'night');   // a day preset drives every non-night light; a night preset drives the night light
// SHIP-3 (owner: Volze contrast = realistic world, Roblox characters only): default = the 3 Poly Haven CC0 ships (renders/cache/ships, scripts/v2/ship-real-prep.js); ?roblox = the 3 Roblox ships (opt-in, the SHIP-2 picture); ?old = SHIP-1c
const REAL = !OLD && !QS.has('roblox') && S.ships === 'real', LIST = REAL ? SHIPKIT.real : SHIPKIT.models;   // SHIP-3e LOOK5 RE-BASE: no ship-only grade / gain / wood grade / auto exposure; the ships are untouched Poly Haven PBR under one HDRI + one sun, graded only by the locked look5 post
//   // ship-only saturation (1 = off): mixes the lit ship colour toward its luma before the sea fog; the crew never get it
const RBL = RB ? (await (await fetch(new URL('data/rbxlook.json', base))).json()) : null;
const LIFE = {uLifeT: {value: 0}, uLifeA: {value: 0}}, HAZE = {uHazeK: {value: 0}};   // HAZE: SHIP-2 fix round, aerial perspective on the SHIPS only (sea + fog wall stay as BEFORE)   // sail billow (vertex shader, pure in t); uLifeA = amplitude in studs
const SHAD = REAL && !!S.shadows;   // SHIP-3: one directional shadow map over the hero ship (close shots only) so the crew sit in the same sun + sail / mast shadows as the ships
const renderer = X.renderer ?? new T.WebGLRenderer({antialias: false, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.info.autoReset = false; if (SHAD) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; }
if (!X.renderer) document.body.appendChild(renderer.domElement);
const rbxPost = {}, EXPO = {v: TOD?.exposure ?? LOOK5.exposure ?? 1};   // SHIP-3e: ONE exposure for the whole fleet (look5 default), never per shot
const post = createPost(renderer);   // the style-lock look5 grade (docs/STYLE_LOCK.md)
const scene = X.scene ?? new T.Scene(), camera = X.camera ?? new T.PerspectiveCamera(50, 9 / 16, .2, 8000); camera.rotation.order = 'YXZ'; if (camera.parent !== scene) scene.add(camera);
const sunRays = () => { const L = rbxPost.rbxLight; if (!L) return; const d = OC.uniforms.ocKeyDir.value.clone().normalize().multiplyScalar(4000).add(camera.position).project(camera);
  rbxPost.rays = postOptions(L, d.z < 1 && Math.abs(d.x) < 1.6 && Math.abs(d.y) < 1.6 ? [d.x / 2 + .5, d.y / 2 + .5] : null).rays; };
// CAMERA.md (opt-in, owner 2026-12-16): CAMMOD.fn(camera) → restore() adjusts the camera of ANY path (fleet / kraken / sea2 views, free cams) for one draw (lens push, dutch roll); CAMMOD.bloomK scales the bloom (light pass). Unset = unchanged.
const CAMMOD = {fn: null, bloomK: 1};
const draw = (w, h, size = null, focus = 30) => { const undo = CAMMOD.fn ? CAMMOD.fn(camera) : null; try { return draw0(w, h, size, focus); } finally { undo?.(); } };
const draw0 = (w, h, size = null, focus = 30) => (sunRays(), post.render(scene, camera, {w, h, exposure: EXPO.v, dofK: size ? dof5(size) : 0, focus, bloom: .5 * (rbxPost.bloomScale ?? 1) * CAMMOD.bloomK, threshold: rbxPost.threshold, cc: rbxPost.cc, rays: rbxPost.rays, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}));
const OC = await createOcean(T, scene, renderer, S.ocean, {base}); OC.install(scene, camera);
const st = OC.state, errors = [];

// ---- the 3 models: geometry in the hull frame (x port, y up from the waterline, z bow) × the uniform scale, merged by material; LOD = clustered copy
const mats = new Map();
// SHIP-2 hero ship only: CC0 wood / canvas / iron (Poly Haven via assets/realism.json, farm cache renders/cache/assets) chosen by the part's Roblox Material name, tinted by the part's own colour
const HERO_ID = 6456929842, heroTex = {};
if (RB?.heroTex) { const man = await fetch(new URL('renders/cache/assets/manifest.json', base)).then(r => r.ok ? r.json() : null).catch(() => null), ld = new T.TextureLoader();
  for (const [cls, set] of Object.entries(HERO_SET)) { const f = man && materialFiles(set, man); if (!f) { heroTex[cls] = null; continue; }
    const load = (u, srgb) => !u ? Promise.resolve(null) : ld.loadAsync(new URL(u, base).href).then(t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; }).catch(() => null);
    heroTex[cls] = {map: await load(f.albedo, true), normalMap: await load(f.normal, false), roughnessMap: await load(f.rough, false), set}; } }
const heroStat = {used: 0, classes: {}};
// SHIP-3e: wood is measured (woodStats, review numbers only), never graded
const isWoodMaterial = n => /hull|deck|aft|interior|wood|plank/i.test(n ?? '') && !/sail|rigging|detail/i.test(n ?? '');
function lifeShader(mat) { const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r); Object.assign(sh.uniforms, LIFE, HAZE);
    if (mat.userData.sailFlip) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (dot(normal, normalize(vViewPosition)) < 0.) normal = -normal;');   // SHIP-3b: the sail normal always faces the camera (billow / back faces never go dark)
    if (RB.life) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 sway; uniform float uLifeT; uniform float uLifeA;').replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed += sway * uLifeA * sin(uLifeT * .9 + modelMatrix[3].x * .013 + modelMatrix[3].z * .017 + transformed.y * .12);`);
    if (RB.haze) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHazeK;').replace('outgoingLight = ocFog(', 'outgoingLight = mix(outgoingLight, ocFogCol, 1. - exp(-length(vOcW - cameraPosition) * uHazeK));\noutgoingLight = ocFog('); };
  const k0 = mat.customProgramCacheKey?.bind(mat); mat.customProgramCacheKey = () => (k0 ? k0() : '') + '|life' + (mat.userData.sailFlip ? 's' : ''); mat.needsUpdate = true; return mat; }
// ---- SHIP-3 PBR (Poly Haven glTF): albedo + normal + ARM (R ao, G roughness, B metal) at 2k; the sun / sky / ocean light is the scene's, no recolour except the per-ship sail tint (multiply) and the ship-only grade
const pbrTexCache = new Map(), pbrLoader = new T.TextureLoader();
function pbrTex(path, srgb) { if (!path) return null; const k = path + srgb; if (!pbrTexCache.has(k)) { const t = pbrLoader.load(new URL(path, base).href); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; pbrTexCache.set(k, t); } return pbrTexCache.get(k); }
function pbrMaterial(id, m, tint = null, o = {}) {   // o.noNormal: LOD hulls (clustered triangles have degenerate uv derivatives = NaN normal-map frames = black hulls) and sails (cloth); o.sail: normal flipped toward the camera
  const p = m.pbr, map = pbrTex(p.map, true), arm = pbrTex(p.arm, false), nor = o.noNormal ? null : pbrTex(p.normal, false), mask = p.alpha === 'MASK', blend = p.alpha === 'BLEND';
  const mat = new T.MeshStandardMaterial({color: new T.Color().setRGB(...p.color), map, normalMap: nor, roughnessMap: arm, metalnessMap: arm, roughness: arm ? 1 : p.rough, metalness: arm ? 1 : Math.min(p.metal, .3), side: T.DoubleSide, alphaTest: mask ? p.cutoff : 0, transparent: blend, opacity: 1});
  if (nor) mat.normalScale.set(1, 1); if (tint) mat.color.multiply(new T.Color(tint));
  mat.name = 'pbr:' + id + ':' + p.name + (o.noNormal ? ':nn' : ''); mat.userData.sailFlip = !!o.sail; mat.userData.wood = !o.sail && isWoodMaterial(p.name); mat.userData.pbr = true; OC.patch(mat); lifeShader(mat); return mat; }
function matFor(id, m) {
  if (m.pbr) { const key = ['pbr', id, m.pbr.name, m.pbr.map ?? '', m.pbr.color.join(',')].join('|'); if (!mats.has(key)) mats.set(key, {mat: pbrMaterial(id, m), key, sail: isSailMaterial(m.pbr.name), pbr: m}); return mats.get(key); }
  const hc = RB?.heroTex && id === HERO_ID && !m.tex ? rbxMaterialClass(m.material) : null, ht = hc ? heroTex[hc] : null;
  const map = ht?.map ?? robloxTexture(T, base, m.tex), key = [id, ht ? hc : '', map?.userData.src ?? '', m.color?.join(','), m.vrgb ? 'v' : '', m.neon ? 'n' : '', m.glass ? 'g' : '', m.transparency ?? 0].join('|');
  if (!mats.has(key)) { const tint = map ? (m.tint ?? [1, 1, 1]) : m.vrgb ? [1, 1, 1] : (m.color ?? [.6, .6, .6]), op = m.glass ? .45 : 1 - (m.transparency ?? 0);
    const own = ht ? (m.color ?? [.6, .6, .6]).map(v => Math.min(1.6, v * 2)) : tint;   // CC0 albedo averages ~.4: the part's own colour x 2 keeps its hue and value
    const mat = new T.MeshStandardMaterial({color: new T.Color().setRGB(...own, T.SRGBColorSpace), map, vertexColors: !!m.vrgb, roughness: ht ? 1 : .7, metalness: hc === 'iron' ? .35 : 0, transparent: op < 1, opacity: op, alphaTest: map ? .3 : 0, side: T.DoubleSide});
    if (ht) { mat.normalMap = ht.normalMap; mat.roughnessMap = ht.roughnessMap; mat.normalScale.set(.8, .8); heroStat.used++; heroStat.classes[hc] = (heroStat.classes[hc] ?? 0) + 1; }
    if (m.neon) { mat.emissive = new T.Color(1, 1, 1); mat.emissiveIntensity = .6; }
    mat.name = 'roblox-prop:' + id; mat.userData.roblox = {role: 'prop', id}; OC.patch(mat); if (RB) lifeShader(mat); mats.set(key, {mat, key}); }
  return mats.get(key);
}
async function texLum(path) { if (!path) return 0; const img = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = new URL(path, base).href; }); if (!img) return 0;
  const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(img, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let l = 0; for (let i = 0; i < d.length; i += 4) l += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; return l / 64 / 255; }
function partGeo(m) {
  let g;
  if (m.prim) { const {shape, size, cf} = m.prim; const lr = m.prim.lowRes; g = shape === 0 ? new T.SphereGeometry(.5, lr ? 6 : 12, lr ? 4 : 8) : shape === 2 ? new T.CylinderGeometry(.5, .5, 1, lr ? 6 : 12).rotateZ(Math.PI / 2) : new T.BoxGeometry(1, 1, 1);
    if (shape === 'wedge') { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) < 0) p.setZ(i, .5); g.computeVertexNormals(); }
    g.scale(...size.map((v, i) => Math.max(.02, Math.abs(v * (m.prim.scale?.[i] ?? 1)))));   // round 1: a 0-size side = a singular normal matrix = NaN normals (black blocks through the bloom)
    // SHIP-1c: the prim transform was on the comment line above since round 1 (every primitive part, ~95 % of each ship, drew at the model origin)
    const r = cf.rot; g.applyMatrix4(new T.Matrix4().set(r[0], r[1], r[2], cf.pos[0], r[3], r[4], r[5], cf.pos[1], r[6], r[7], r[8], cf.pos[2], 0, 0, 0, 1));
    if (!g.index) g.setIndex(Array.from({length: g.attributes.position.count}, (_, i) => i)); if (!g.attributes.color) g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); }
  else { g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(m.pos), 3)); if (m.nrm) g.setAttribute('normal', new T.BufferAttribute(new Float32Array(m.nrm), 3));
    if (m.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(m.uv), 2));
    if (m.vrgb) { const c = new Float32Array(m.vrgb.length), C = new T.Color(); for (let i = 0; i < c.length; i += 3) { C.setRGB(m.vrgb[i], m.vrgb[i + 1], m.vrgb[i + 2], T.SRGBColorSpace); c[i] = C.r; c[i + 1] = C.g; c[i + 2] = C.b; } g.setAttribute('color', new T.BufferAttribute(c, 3)); }
    g.setIndex(m.idx ?? Array.from({length: m.pos.length / 3}, (_, i) => i)); if (!m.nrm) g.computeVertexNormals(); }
  return g;
}
// concatenate indexed geometries (position, normal, uv, color always present: missing uv → 0, missing color → white)
function merge(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3).fill(1), SW = new Float32Array(nv * 3), I = new Uint32Array(ni); let v = 0, i = 0;
  for (const g of list) { const n = g.attributes.position.count; P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, v * 2); if (g.attributes.color) C.set(g.attributes.color.array, v * 3); if (g.attributes.sway) SW.set(g.attributes.sway.array, v * 3);
    const ix = g.index.array; for (let k = 0; k < ix.length; k++) I[i + k] = ix[k] + v; v += n; i += ix.length; }
  // round 1: no NaN may reach the shader (one NaN pixel spreads through the bloom mips as a black block): bad positions → 0 + their triangles dropped, bad normals → up
  const badV = new Uint8Array(nv); for (let k = 0; k < nv; k++) { if (!(isFinite(P[k * 3]) && isFinite(P[k * 3 + 1]) && isFinite(P[k * 3 + 2]))) { badV[k] = 1; P[k * 3] = P[k * 3 + 1] = P[k * 3 + 2] = 0; }
    const nx = N[k * 3], ny = N[k * 3 + 1], nz = N[k * 3 + 2], l = Math.hypot(nx, ny, nz); if (!(l > 1e-6) || !isFinite(l)) { N[k * 3] = 0; N[k * 3 + 1] = 1; N[k * 3 + 2] = 0; } else { N[k * 3] /= l; N[k * 3 + 1] /= l; N[k * 3 + 2] /= l; }
    for (let q = 0; q < 2; q++) if (!isFinite(U[k * 2 + q])) U[k * 2 + q] = 0; for (let q = 0; q < 3; q++) if (!isFinite(C[k * 3 + q])) C[k * 3 + q] = 1; }
  let w = 0; for (let k = 0; k < ni; k += 3) { if (badV[I[k]] || badV[I[k + 1]] || badV[I[k + 2]]) continue; I[w++] = I[k]; I[w++] = I[k + 1]; I[w++] = I[k + 2]; }
  merge.dropped = (merge.dropped ?? 0) + (ni - w) / 3; merge.badNormals = (merge.badNormals ?? 0);
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(P, 3)); out.setAttribute('normal', new T.BufferAttribute(N, 3)); out.setAttribute('uv', new T.BufferAttribute(U, 2)); out.setAttribute('color', new T.BufferAttribute(C, 3)); out.setAttribute('sway', new T.BufferAttribute(SW, 3)); out.setIndex(new T.BufferAttribute(I.subarray(0, w), 1)); return out;
}
function lodOf(g, cell) {
  const D = clusterDecimate(g.attributes.position.array, g.index.array, cell), out = new T.BufferGeometry();
  for (const [name, k] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['sway', 3]]) { const src = g.attributes[name].array, a = new Float32Array(D.keep.length * k); D.keep.forEach((v, j) => { for (let q = 0; q < k; q++) a[j * k + q] = src[v * k + q]; }); out.setAttribute(name, new T.BufferAttribute(a, k)); }
  out.setIndex(D.idx); return out;
}
const a0 = v => [v.x, v.y, v.z];
const lodMats = new Map(), lodMat = (id, G) => { const k = G.key + ':lod'; if (!lodMats.has(k)) lodMats.set(k, pbrMaterial(id, {pbr: G.pbr}, null, {noNormal: true})); return lodMats.get(k); };
const models = [];
for (const S0 of LIST) {
  const item = REAL ? await (await fetch(new URL(`renders/cache/ships/${S0.id}.json`, base))).json() : await loadItem(base, S0.id), prep = await (await fetch(new URL(REAL ? `renders/cache/ships/${S0.id}.ship.json` : `assets/roblox/items/${S0.id}.ship.json`, base))).json(); if (OLD && prep.fs) prep.k /= prep.fs;   // SHIP-2: the prep file carries the 1.3x scale; ?old = the SHIP-1c size
  const F = hullFrame(prep.m, prep.k), M = new T.Matrix4().set(...F[0], ...F[1], ...F[2], 0, 0, 0, 1), groups = new Map();
  // round 2 LOD (owner): per PART, never below ~10 % of the triangles. Long parts (≥ 6 % of the deck: hull strakes, masts, yards, sails) stay whole, so the
  // far ship keeps its hull colour + mast / sail silhouette; small parts are vertex-clustered on a fine grid (deck / lodCells); round shapes drop resolution
  const keepSet = prep.keep ? new Set(prep.keep) : null, Ldeck = prep.m.deck * prep.k, longPart = .06 * Ldeck;
  item.meshes.forEach((m, mi) => { if (keepSet && !keepSet.has(mi)) return; const g = partGeo(m); g.applyMatrix4(M); g.computeBoundingBox(); const sz = g.boundingBox.getSize(new T.Vector3());
    // SHIP-2 life: a flat sheet standing above the deck (2 big sides, 1 thin, bottom above the freeboard) = a sail; weight sin(pi u) sin(pi v) over its 2 big axes, pushed along the thin axis
    if (REAL && RB?.life && m.pbr && isSailMaterial(m.pbr.name) && g.attributes.normal) { const pos = g.attributes.position, nr = g.attributes.normal, sw = new Float32Array(pos.count * 3), bb = g.boundingBox, hz = sz.x > sz.z ? 0 : 2;   // a real sail: pushed along its own normal, sin envelope over the part's height and long side
      for (let i = 0; i < pos.count; i++) { const v = (pos.getY(i) - bb.min.y) / Math.max(sz.y, 1e-6), u = ((hz ? pos.getZ(i) - bb.min.z : pos.getX(i) - bb.min.x)) / Math.max(hz ? sz.z : sz.x, 1e-6), w = Math.sin(Math.PI * Math.min(1, Math.max(0, v))) * (.55 + .45 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))));
        sw[i * 3] = nr.getX(i) * w; sw[i * 3 + 1] = nr.getY(i) * w * .3; sw[i * 3 + 2] = nr.getZ(i) * w; } g.setAttribute('sway', new T.BufferAttribute(sw, 3)); } else
    { const pos = g.attributes.position, sw = new Float32Array(pos.count * 3), a = [sz.x, sz.y, sz.z], thin = a.indexOf(Math.min(...a)), big = [0, 1, 2].filter(q => q !== thin), bb = g.boundingBox, lo = [bb.min.x, bb.min.y, bb.min.z], Lp = Ldeck;
      if (RB?.life && a[thin] < .12 * Math.max(...a) && Math.min(a[big[0]], a[big[1]]) > .05 * Lp && bb.min.y > prep.m.freeboard * prep.k + 1) for (let i = 0; i < pos.count; i++) { const P3 = [pos.getX(i), pos.getY(i), pos.getZ(i)], u = (P3[big[0]] - lo[big[0]]) / Math.max(a[big[0]], 1e-6), v = (P3[big[1]] - lo[big[1]]) / Math.max(a[big[1]], 1e-6), w = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * Math.sin(Math.PI * Math.min(1, Math.max(0, v))); sw[i * 3 + thin] = w; }
      g.setAttribute('sway', new T.BufferAttribute(sw, 3)); }
    if (RB?.heroTex && S0.id === HERO_ID && !m.tex && rbxMaterialClass(m.material) && g.attributes.uv) { const uv = g.attributes.uv, f = Math.max(...a0(sz)) / 8; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * f, uv.getY(i) * f); }
    // SHIP-1c round 2 (owner): part thickness for the clearance gate (prims: the smallest side × scale; meshes: the smallest box side)
    g.userData.thick = m.prim ? Math.min(...m.prim.size.map((v, i) => Math.abs(v * (m.prim.scale?.[i] ?? 1)))) * prep.k : Math.min(sz.x, sz.y, sz.z);
    const low = m.prim && (m.prim.shape === 0 || m.prim.shape === 2) ? (() => { const q = partGeo({...m, prim: {...m.prim, lowRes: true}}); q.applyMatrix4(M); return q; })() : g;
    const {mat, key, sail} = matFor(S0.id, m); if (!groups.has(key)) groups.set(key, {mat, key, sail: !!sail, wood: !sail && !!m.pbr && isWoodMaterial(m.pbr.name), pbr: m.pbr ?? null, list: [], long: [], small: []}); const G = groups.get(key); G.list.push(g); (Math.max(sz.x, sz.y, sz.z) >= longPart ? G.long : G.small).push(low); });
  // SHIP-3: no material named like a sail → the brightest-albedo material standing above the deck (1-50 % of the triangles) is the sail cloth (tint + life pick it up)
  let sailHow = [...groups.values()].some(G => G.sail) ? 'name' : null;
  if (REAL && !sailHow) { const all = [...groups.values()], tot = all.reduce((a, G) => a + G.list.reduce((b, g) => b + g.index.count / 3, 0), 0); let best = null, bl = -1;
    for (const G of all) { let n = 0, sy = 0, nv = 0; for (const g of G.list) { n += g.index.count / 3; const y = g.attributes.position; for (let i = 0; i < y.count; i++) { sy += y.getY(i); nv++; } }
      if (n < .01 * tot || n > .5 * tot || sy / Math.max(nv, 1) < prep.m.freeboard * prep.k * 1.5) continue; const l = await texLum(G.pbr?.map); if (l > bl) { bl = l; best = G; } }
    if (best) { best.sail = true; sailHow = 'brightest:' + best.pbr?.name; } else sailHow = 'none'; }
  const full = new T.Group(), lod = new T.Group(); let trisFull = 0, trisLod = 0, cell = Ldeck / (S.lodCells ?? 110);
  // SHIP-3 LOD (real hulls are a few big meshes, so 'long parts stay whole' would never reduce them): the whole model's vertex clustering on one grid, the cell solved so the far ship keeps 10-15 % of the triangles
  // (same textures + uv, same silhouette at distance); the Roblox ships keep the per-part round-2 rule
  const build = c => { const out = []; let n = 0; for (const G of groups.values()) { const parts = REAL ? [merge(G.list)] : [...G.long]; if (REAL) { const sm = parts[0]; parts[0] = lodOf(sm, c); } else if (G.small.length) { const sm = merge(G.small); parts.push(lodOf(sm, c)); }
    const l = merge(parts.filter(q => q.index.count)); n += l.index.count / 3; out.push([REAL && G.pbr && !G.sail ? lodMat(S0.id, G) : G.mat, l, G]); } return {out, n}; };
  for (const G of groups.values()) { const g = merge(G.list); trisFull += g.index.count / 3; const a = new T.Mesh(g, G.mat); a.userData.sail = G.sail ? 1 : 0; a.userData.wood = G.wood ? 1 : 0; a.userData.mk = G.key; if (SHAD) { a.castShadow = true; a.receiveShadow = !G.sail; } full.add(a);   // SHIP-3b: sails cast but never receive (a thin cloth shadowing itself flickers with the moving shadow map)
    
    const th = new Float32Array(g.attributes.position.count); let o = 0; for (const q of G.list) { th.fill(q.userData.thick ?? 1, o, o + q.attributes.position.count); o += q.attributes.position.count; } a.userData.thick = th; }
  let L0; if (REAL) { cell = Ldeck / 70; for (let it = 0; it < 14; it++) { L0 = build(cell); const f = L0.n / trisFull; if (f > .15) cell *= 1.3; else if (f < .10) cell /= 1.2; else break; } }   // 10-15 %
  else L0 = build(cell);
  while (L0.n < .1 * trisFull && cell > .05) { cell /= 1.5; L0 = build(cell); }   // the 10 % floor
  for (const [mat, l, G] of L0.out) { const q = new T.Mesh(l, mat); q.userData.sail = G.sail ? 1 : 0; q.userData.wood = G.wood ? 1 : 0; q.userData.mk = G.key; lod.add(q); } trisLod = L0.n;
  full.updateMatrixWorld(true);
  // SHIP-1c DECK BY RAYCAST (owner: no deck height from the bounding box). Every triangle of the full model (hull frame) binned on a 2-stud xz grid;
  // a vertical ray at (x, z) = the exact hits of the triangles in its cell (y + |normal.y|). Walkable = a flat hit with 6 studs of headroom whose 4
  // neighbours 1.2 studs away are flat within .35; the deck = the first walkable hit from the top. Distances (camera clearance) use the same grid.
  let top = new T.Vector3(0, -1e9, 0); for (const c of full.children) { const p = c.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > top.y) top.set(p.getX(i), p.getY(i), p.getZ(i)); }
  const L = prep.m.deck * prep.k, B = prep.m.deckB * prep.k, free = prep.m.freeboard * prep.k, span = prep.m.deckSpan.map(x => x * prep.k);
  const VG = vgrid(full), dims = {L, B, free, draft: prep.m.draft * prep.k, overallL: prep.m.overall.L * prep.k, overallB: prep.m.overall.B * prep.k};
  const md = {id: S0.id, key: S0.key, item, prep, full, lod, trisFull, trisLod, top, VG, span, dims, sailHow, sailGroups: new Map([...groups.values()].filter(G => G.sail).map(G => [G.key, {key: G.key, id: S0.id, spec: {pbr: G.pbr}}]))};
  md.xz = (u, v) => [v * B / 2, u >= 0 ? u * span[1] : -u * span[0]];
  md.deckY = (() => { const ys = []; for (let u = -.6; u <= .61; u += .1) { const h = walk(md, ...md.xz(u, 0)); if (h) ys.push(h.y); } ys.sort((a, b) => a - b); return ys.length ? ys[ys.length >> 1] : free; })();
  models.push(md);
}
function vgrid(group, cell = 2) {
  let n = 0; for (const c of group.children) n += c.geometry.index.count / 3;
  const tri = new Float32Array(n * 9), thick = new Float32Array(n), cells = new Map(); let t = 0;
  for (const c of group.children) { const P = c.geometry.attributes.position.array, I = c.geometry.index.array, TH = c.userData.thick;
    for (let i = 0; i < I.length; i += 3, t++) { thick[t] = TH ? TH[I[i]] : 1; for (let j = 0; j < 3; j++) for (let q = 0; q < 3; q++) tri[t * 9 + j * 3 + q] = P[I[i + j] * 3 + q];
      const o = t * 9, x0 = Math.floor(Math.min(tri[o], tri[o + 3], tri[o + 6]) / cell), x1 = Math.floor(Math.max(tri[o], tri[o + 3], tri[o + 6]) / cell), z0 = Math.floor(Math.min(tri[o + 2], tri[o + 5], tri[o + 8]) / cell), z1 = Math.floor(Math.max(tri[o + 2], tri[o + 5], tri[o + 8]) / cell);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = (x + 4000) * 8000 + (z + 4000); let a = cells.get(k); if (!a) cells.set(k, a = []); a.push(t); } } }
  return {tri, thick, cells, cell, key: (x, z) => (Math.floor(x / cell) + 4000) * 8000 + (Math.floor(z / cell) + 4000)};
}
// all hits of the vertical line through (x, z), highest first: {y, flat}
function col(md, x, z) { const G = md.VG, list = G.cells.get(G.key(x, z)), out = []; if (!list) return out; const T9 = G.tri;
  for (const t of list) { const o = t * 9, ax = T9[o], az = T9[o + 2], bx = T9[o + 3], bz = T9[o + 5], cx = T9[o + 6], cz = T9[o + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue;
    const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2; if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
    const y = l1 * T9[o + 1] + l2 * T9[o + 4] + l3 * T9[o + 7], ux = bx - ax, uy = T9[o + 4] - T9[o + 1], uz = bz - az, vx = cx - ax, vy = T9[o + 7] - T9[o + 1], vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; out.push({y, flat: Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1) > .7}); }
  return out.sort((a, b) => b.y - a.y); }
function blocked(md, x, z, y0, y1) { return col(md, x, z).some(h => h.y > y0 && h.y < y1); }
function flatNear(md, x, z, y, tol) { return col(md, x, z).find(h => h.flat && Math.abs(h.y - y) <= tol); }
function walk(md, x, z) { for (const h of col(md, x, z)) { if (!h.flat || h.y < 1) continue; if (blocked(md, x, z, h.y + .05, h.y + 6)) continue;
  if ([[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].every(([dx, dz]) => flatNear(md, x + dx, z + dz, h.y, .35))) return {x, y: h.y, z}; } return null; }
// an R6 figure (4 wide, 1 deep, 5.8 tall) at (x, z) turned ry: both feet within .2 of a flat hit, nothing inside its body columns
function rotO(ox, oz, ry) { return [ox * Math.cos(ry) + oz * Math.sin(ry), -ox * Math.sin(ry) + oz * Math.cos(ry)]; }
function figFits(md, x, z, ry) { const w = walk(md, x, z); if (!w) return null; const y = w.y; let footErr = 0;
  for (const fx of [-.5, .5]) { const [dx, dz] = rotO(fx, 0, ry), h = flatNear(md, x + dx, z + dz, y, .2); if (!h) return null; footErr = Math.max(footErr, Math.abs(h.y - y)); }
  for (const ox of [-1.9, -1, -.5, 0, .5, 1, 1.9]) for (const oz of [-.45, .45]) { const [dx, dz] = rotO(ox, oz, ry); if (blocked(md, x + dx, z + dz, y + .25, y + 5.3)) return null; }
  return {x, y, z, footErr}; }
// a prop footprint (half size r, height h) standing at (x, z): flat hit within .2 under its centre, nothing inside it
function propFits(md, x, z, r, h) { const w = walk(md, x, z); if (!w) return null; for (const [dx, dz] of [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) { if (!flatNear(md, x + dx, z + dz, w.y, .2) || blocked(md, x + dx, z + dz, w.y + .25, w.y + h)) return null; } return w; }
// search outward from (u, v) for a spot that passes `fits`
function spot(md, u, v, fits) { const [x0, z0] = md.xz(u, v); for (let r = 0; r <= 10; r += 1) for (let a = 0; a < (r ? 8 : 1); a++) { const x = x0 + r * .8 * Math.cos(a * Math.PI / 4), z = z0 + r * 1.2 * Math.sin(a * Math.PI / 4), f = fits(x, z); if (f) return f; } return null; }
// rope / rail attach: the top of the rail at hull fraction u on side s (scan from outboard in), else the topmost hit in the deck band, else the deck
function railAt(md, u, s) { const z = md.xz(u, 0)[1], y0 = md.deckY - 1.5, y1 = md.deckY + 8;
  for (let x = s * (md.dims.B / 2 + 2.5); Math.abs(x) > md.dims.B / 2 - 5; x -= s * .25) { const h = col(md, x, z).find(q => q.y > y0 && q.y < y1); if (h) return {x, y: h.y, z, how: 'rail'}; }
  const w = spot(md, u, s * .7, (x, z) => walk(md, x, z)); return w ? {...w, how: 'deck'} : null; }
function bandAt(md, u, v) { if (Math.abs(v) > .8) return railAt(md, u, Math.sign(v)); for (let k = 0; k < 12; k++) { const [x, z] = md.xz(u * (1 - k * .03), v), h = col(md, x, z).find(q => q.y > md.deckY - 1.5 && q.y < md.deckY + 8); if (h) return {x, y: h.y, z, how: 'band'}; }
  return railAt(md, u, v >= 0 ? 1 : -1); }
// point–triangle distance (Ericson, closest point on a triangle)
function ptTri(p, T9, o) { const a = [T9[o], T9[o + 1], T9[o + 2]], b = [T9[o + 3], T9[o + 4], T9[o + 5]], c = [T9[o + 6], T9[o + 7], T9[o + 8]], sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap), at = q => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d1 <= 0 && d2 <= 0) return at(a);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return at(b);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return at([a[0] + v * ab[0], a[1] + v * ab[1], a[2] + v * ab[2]]); }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return at(c);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return at([a[0] + w * ac[0], a[1] + w * ac[1], a[2] + w * ac[2]]); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return at([b[0] + w * (c[0] - b[0]), b[1] + w * (c[1] - b[1]), b[2] + w * (c[2] - b[2])]); }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return at([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]); }
function meshDist(md, p, cap) { const G = md.VG, seen = new Set(); let m = cap, thin = cap;   // → {solid (parts ≥ .5 studs thick), thin}
  for (let x = Math.floor((p[0] - cap) / G.cell); x <= Math.floor((p[0] + cap) / G.cell); x++) for (let z = Math.floor((p[2] - cap) / G.cell); z <= Math.floor((p[2] + cap) / G.cell); z++) {
    const list = G.cells.get((x + 4000) * 8000 + (z + 4000)); if (!list) continue; for (const t of list) { if (seen.has(t)) continue; seen.add(t); const d = ptTri(p, G.tri, t * 9); if (G.thick[t] >= .5) m = Math.min(m, d); else thin = Math.min(thin, d); } } return {solid: m, thin}; }

// ---- the fleet layout (same maths as fleet-prep.js): SHIP-1c petal town (exact spiral), ships, added objects ON hit points
const P = {...FLEET[S.layout ?? 'spiralPetal'], ...(S.fleet ?? {})}, FL = shipFleet(P, models.map(m => ({L: m.dims.overallL, B: m.dims.B})));
// SHIP-3 variety: sail tint + flag colour never shared by roped neighbours (graph colouring of the rope graph); the two Dutch hulls are neighbours somewhere, so they differ
const TINT = distinctColours(FL.ships.length, FL.ropes, SAIL_TINTS.length, 2), FLAGC = distinctColours(FL.ships.length, FL.ropes, FLAGS.length, 1), flagOf = i => REAL ? FLAGC.col[i] : FL.dress[i].flag;
const sailMats = new Map(); function sailMat(G, tint) { const k = G.key + tint; if (!sailMats.has(k)) sailMats.set(k, pbrMaterial(G.id, G.spec, SAIL_TINTS[tint], {noNormal: true, sail: true})); return sailMats.get(k); }
const lanMat = OC.patch(new T.MeshBasicMaterial({color: '#ffd08a'})), poleMat = OC.patch(new T.MeshStandardMaterial({color: '#3b2c22', roughness: .8})), ropeMat = OC.patch(new T.MeshStandardMaterial({color: P.ropes.color, roughness: .9}));
const crateMat = OC.patch(new T.MeshStandardMaterial({color: '#7a5a3c', roughness: .85})), barrelMat = OC.patch(new T.MeshStandardMaterial({color: '#5e4430', roughness: .8}));
const clothCols = ['#e8e4da', '#c9d3de', '#9fb0c4', '#d9cbb5', '#b7c2b0', '#e2d6cf'];
const box = (sx, sy, sz, mat) => new T.Mesh(new T.BoxGeometry(sx, sy, sz), mat);
function sagLine(a, b, sag, thick, mat, seg = 8) { const g = new T.Group(); let prev = a.clone();
  for (let s = 1; s <= seg; s++) { const f = s / seg, p = a.clone().lerp(b, f); p.y -= sag * 4 * f * (1 - f); const d = p.clone().sub(prev), m = box(thick, thick, d.length() + thick * .5, mat); m.position.copy(prev).addScaledVector(d, .5); m.lookAt(p); g.add(m); prev = p; }
  return g; }
// SHIP-2 lantern pools: a soft additive warm disc on the deck / rail under each lantern (cheap; a few real point lights near the camera on top)
const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,190,110,1)'); g.addColorStop(.4, 'rgba(255,160,80,.45)'); g.addColorStop(1, 'rgba(255,140,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
const poolMat = OC.patch(new T.MeshBasicMaterial({map: poolTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .3, fog: false}));
const flags = [], pools = [];
const gate = {figures: 0, figSkipped: 0, maxFootErr: 0, inside: 0, props: 0, propsUnattached: 0, ropeEnds: {rail: 0, band: 0, deck: 0, none: 0}};
const attach = (g, mesh, why) => { gate.props++; if (!why) gate.propsUnattached++; g.add(mesh); };
function dressShip(sh, md, d) {
  const g = new T.Group(), lan = [];
  const pool = (q, kind) => { if (!RB?.lanterns || !q) return; const pl = lanternPool(kind, 'dusk'), m = new T.Mesh(new T.PlaneGeometry(pl.r * 2, pl.r * 2), poolMat); m.rotation.x = -Math.PI / 2; m.position.set(q.x, q.y + .07, q.z); m.renderOrder = 2; g.add(m); pools.push({m, kind}); };
  const lantern = (p, kind) => { const b = box(.7, .9, .7, lanMat); b.position.copy(p); g.add(b); const h = halo([0, 0, 0], '#ffb35c', kind === 'rail' ? 3.4 : 5, .7); h.userData.base = h.scale.x; h.position.copy(p); g.add(h); lan.push({p, box: b, h, kind}); gate.props++; };
  for (const l of d.lanterns) {
    if (l.kind === 'mast') { lantern(md.top.clone().add(new T.Vector3(0, .45, 0)), 'mast'); continue; }   // sits ON the masthead vertex
    if (l.kind === 'high') { const q = spot(md, l.u, l.v, (x, z) => propFits(md, x, z, .3, 6.5)); if (!q) { gate.propsUnattached++; continue; } const pole = box(.35, 6, .35, poleMat); pole.position.set(q.x, q.y + 3, q.z); attach(g, pole, 'deck'); pool(q, 'high'); lantern(new T.Vector3(q.x, q.y + 6.45, q.z), 'high'); continue; }
    const q = railAt(md, l.u, Math.sign(l.v) || 1); if (!q) { gate.propsUnattached++; continue; } pool(q, 'rail'); lantern(new T.Vector3(q.x, q.y + .45, q.z), 'rail'); }
  if (d.washing) { const a = spot(md, d.washU[0], .55, (x, z) => propFits(md, x, z, .3, 5.2)), b = spot(md, d.washU[1], -.55, (x, z) => propFits(md, x, z, .3, 5.2));
    if (a && b) { const A = new T.Vector3(a.x, a.y + 5, a.z), Bv = new T.Vector3(b.x, b.y + 5, b.z);
      for (const q of [a, b]) { const post = box(.3, 5, .3, poleMat); post.position.set(q.x, q.y + 2.5, q.z); attach(g, post, 'deck'); }
      g.add(sagLine(A, Bv, .8, .12, ropeMat, 6));
      const n = 4 + (d.lanSet % 3); for (let k = 0; k < n; k++) { const f = (k + .7) / (n + .4), p = A.clone().lerp(Bv, f), hgt = 1.6 + (k % 3) * .4; p.y -= .8 * 4 * f * (1 - f) + hgt / 2;   // the cloth's top edge ON the line
        const c = new T.Mesh(new T.PlaneGeometry(1.4 + (k % 2) * .6, hgt), OC.patch(new T.MeshStandardMaterial({color: clothCols[(k + d.flag) % clothCols.length], side: T.DoubleSide, roughness: .95})));
        c.position.copy(p); c.lookAt(p.clone().add(new T.Vector3().subVectors(Bv, A).cross(new T.Vector3(0, 1, 0)))); attach(g, c, 'line'); } } }
  // deck clutter (replaces the round-2 net hammocks, which hung in the air): crates + barrels standing on deck hits near the rails
  for (let k = 0; k <= d.hammocks + 1; k++) { const s = k % 2 ? 1 : -1, crate = k % 3 !== 2, q = spot(md, d.hamU - .3 + k * .21, s * .62, (x, z) => propFits(md, x, z, 1.1, crate ? 2.2 : 2.6)); if (!q) continue;
    const m = crate ? box(2, 2, 2, crateMat) : new T.Mesh(new T.CylinderGeometry(.9, .9, 2.4, 12), barrelMat); m.position.set(q.x, q.y + (crate ? 1 : 1.2), q.z); m.rotation.y = k * .7; attach(g, m, 'deck'); }
  { const pole = box(.25, 4, .25, poleMat); pole.position.copy(md.top).add(new T.Vector3(0, 2, 0)); attach(g, pole, 'top');
    const fl = new T.Mesh(new T.PlaneGeometry(4.5, 2.8, 6, 1), OC.patch(new T.MeshStandardMaterial({color: FLAGS[flagOf(sh.i)], side: T.DoubleSide, roughness: .85}))), p = fl.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, .35 * Math.sin((p.getX(i) + 2.25) * 1.3 + sh.i)); fl.position.copy(md.top).add(new T.Vector3(0, 2.6, -2.25)); fl.rotation.y = Math.PI / 2; attach(g, fl, 'pole'); flags.push({fl, i: sh.i}); }
  sh.lanterns = lan; return g;
}
// R6 placeholders (Season 1 classic block figure: legs 2, torso 2, head 1.2 studs; no labels)
// SHIP-3e: crew = plastic5 (bevelled R6, smooth solid plastic) + the LOOK5 crowd palette: clothes = solid classic colours, HSL saturation inside LOOK5.crowdSatRange, lightness inside LOOK5.crowdLight (the hero, when there is one, stays the brightest)
const skin = ['#e3b9a2', '#c99a7c', '#8d5f45', '#f0cdb4'], [cs0, cs1] = LOOK5.crowdSatRange, [cl0, cl1] = LOOK5.crowdLight;
const shirt = [[4, .66, .46], [212, .62, .44], [128, .5, .38], [30, .7, .5], [48, .68, .5], [276, .45, .42], [178, .5, .36]].map(([h, s, l]) => hslToHex([h, Math.min(cs1, Math.max(cs0, s)), Math.min(cl1, Math.max(cl0, l))]));
const pants = [[220, .38, .27], [28, .4, .3], [150, .36, .26]].map(([h, s, l]) => hslToHex([h, Math.min(cs1, Math.max(cs0, s)), Math.min(cl1, Math.max(cl0, l))]));
const IDLE = [[0, 0, 0, 0], [-.35, 0, .1, 0], [.3, -.3, 0, .1], [-.3, -.3, .12, .12], [0, .35, 0, -.1], [-.3, .2, .08, 0]];   // SHIP-3b idle poses: [right arm swing x, left arm swing x, right arm out z, left arm out z] (small: figFits probes +-.45 deep)
function r6(k) { const g = new T.Group(), m = c => OC.patch(new T.MeshStandardMaterial({color: c, roughness: .58})), S1 = m(skin[k % 4]), Sh = m(shirt[k % shirt.length]), Pa = m(pants[k % 3]), P = IDLE[k % IDLE.length];
  for (const [x, y, sx, sy, mat] of [[-.5, 1, 1, 2, Pa], [.5, 1, 1, 2, Pa], [0, 3, 2, 2, Sh]]) { const b = box(sx, sy, 1, mat); b.position.set(x, y, 0); g.add(b); }
  [[-1.5, P[0], -P[2]], [1.5, P[1], P[3]]].forEach(([x, rx, rz]) => { const pv = new T.Group(), b = box(1, 2, 1, S1); pv.position.set(x, 4, 0); b.position.set(0, -1, 0); pv.rotation.set(rx, 0, rz); pv.add(b); g.add(pv); });
  const h = new T.Mesh(new T.CylinderGeometry(.62, .62, 1.2, 16), S1); h.position.set(0, 4.6, 0); g.add(h); g.userData.crew = true; return g; }
const crewMats = new Set();   // SHIP-3e: plastic5 swaps the materials for fresh physical ones: re-patch them with the ocean fog
async function r6p(k) { const g = r6(k); await plastic5(T, g, {hero: true}); g.traverse(o => { if (o.isMesh) for (const mt of [].concat(o.material)) if (!crewMats.has(mt)) { OC.patch(mt); crewMats.add(mt); } }); return g; }
const ships = FL.ships.map((s, i) => { const md = models[FL.models[i]], full = md.full.clone(), lod = md.lod.clone(), g = new T.Group(); g.add(full, lod);
  if (REAL) for (const grp of [full, lod]) for (const q of grp.children) if (q.userData.sail) { const G = md.sailGroups.get(q.userData.mk); q.material = sailMat(G, TINT.col[i]); }
  const sh = {i, at: s.at, yaw: s.yaw, model: FL.models[i], md, full, lod, group: g, L: md.dims.L, B: md.dims.B, draft: md.dims.draft, free: md.dims.free, speed: 0, crew: []};
  g.add(dressShip(sh, md, FL.dress[i])); scene.add(g); return sh; });
const hero = ships[P.heroShip];
// SEA-ROPE DOCK (opt-in X.dock = {gap, lockDeck}; owner 2026-12-17: ONE world, the real sister's ship moves next to ours). The ship after the hero (the sister's) is re-placed PARALLEL to the hero (same yaw, keels parallel),
// beam to beam on the side it already lies on, its u = 0 abeam the hero's u = 0, the rail-to-rail gap = `gap` studs (rail = the outermost non-sail vertex in the rail band, deck + .8 .. + 3.5, over the mid-ship third);
// lockDeck: her deck top follows ours in placeShips (same heave / pitch / roll, y adjusted by the model deck heights). Ships the move makes touch (oriented hull boxes) are pushed outward, listed in DOCKREP. Without X.dock nothing changes.
const DOCK = X.dock ?? null, DOCKREP = {on: !!DOCK};
if (DOCK) try {
  const D0 = Math.PI / 180, nbD = ships[hero.i + 1] ?? ships[hero.i - 1], th = hero.yaw * D0, c = Math.cos(th), sn = Math.sin(th), W = (x, z) => [x * c + z * sn, -x * sn + z * c];
  const lxz = [nbD.at[0] - hero.at[0], nbD.at[1] - hero.at[1]], side = Math.sign(lxz[0] * c - lxz[1] * sn) || 1;
  const edge = (sh, sg) => { sh.group.updateMatrixWorld(true); const md = sh.md, dy = md.deckY, oL = md.dims.overallL, v = new T.Vector3(); let m = 0;   // the RAIL line on side sg: the outermost non-sail vertex in the rail band (deck + .8 .. + 3.5) over the mid-ship third (the ship group is still at the origin here: world = ship-local)
    sh.full.traverse(o => { if (!o.isMesh) return; for (let q = o; q; q = q.parent) if (q.userData?.sail) return; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); if (v.y > dy + .8 && v.y < dy + 3.5 && Math.abs(v.z) < oL * .3 && v.x * sg > m) m = v.x * sg; } }); return m; };
  const hwH = edge(hero, side), hwN = edge(nbD, -side), gap = DOCK.gap ?? 8, z0h = hero.md.xz(0, 0)[1], z0n = nbD.md.xz(0, 0)[1], off = W(side * (hwH + gap + hwN), z0h - z0n);
  DOCKREP.old = {at: nbD.at.slice(), yaw: nbD.yaw}; nbD.at = [hero.at[0] + off[0], hero.at[1] + off[1]]; nbD.yaw = hero.yaw; DOCKREP.nb = nbD.i; DOCKREP.B = hero.B; DOCKREP.side = side; DOCKREP.hwHero = +hwH.toFixed(2); DOCKREP.hwNb = +hwN.toFixed(2); DOCKREP.gap = gap; DOCKREP.at = nbD.at.map(v => +v.toFixed(3)); DOCKREP.yaw = nbD.yaw;
  const box = s => ({at: s.at, yaw: s.yaw, L: s.md.dims.overallL, B: s.md.dims.overallB}), moved = []; DOCKREP.moved = moved;
  for (let it = 0; it < 40; it++) { const hit = ships.filter(q => q !== nbD && q !== hero && obbOverlap(box(nbD), box(q))); if (!hit.length) break;
    for (const q of hit) { const d = [q.at[0] - nbD.at[0], q.at[1] - nbD.at[1]], l = Math.hypot(...d) || 1; for (const r of ships.filter(x => x.i >= q.i && x.i !== hero.i)) { r.at = [r.at[0] + 2 * d[0] / l, r.at[1] + 2 * d[1] / l]; if (!moved.includes(r.i)) moved.push(r.i); } } }
  DOCKREP.movedAt = Object.fromEntries(moved.map(i => [i, ships[i].at.map(v => +v.toFixed(2))]));
  globalThis.__dockRep = DOCKREP;
  DOCKREP.hullOverlaps = ships.flatMap((a, i) => ships.slice(i + 1).filter(b => obbOverlap(box(a), box(b))).map(b => [a.i, b.i]));
} catch (e) { DOCKREP.error = String(e?.stack ?? e).slice(0, 600); globalThis.__dockRep = DOCKREP; console.error('DOCK FAILED ' + DOCKREP.error); }
// crew: figures only where figFits (both feet on a deck hit, body clear), ≥ 2.4 studs apart. Hero: a cluster of 6 mid-deck (the DECK subject) + 6 spread;
// the two arm neighbours: 5 spread each
async function crewOn(sh, plan, seed, cap = 99) { const md = sh.md; let k = seed;
  for (const [u, v, n] of plan) { let placed = 0; for (let tries = 0; placed < n && sh.crew.length < cap && tries < 80; tries++) { const a = tries * 2.39996, rr = 1.6 * Math.sqrt(tries), ry = ((k * 1.7) % 6.28);
    const [x0, z0] = md.xz(u, v), x = x0 + rr * Math.cos(a) * .6, z = z0 + rr * Math.sin(a) * 1.4;
    if (sh.crew.some(c => Math.hypot(c.x - x, c.z - z) < 2.4)) continue; const f = figFits(md, x, z, ry); if (!f) continue;
    const fig = await r6p(k++); if (SHAD) fig.traverse(o => o.isMesh && (o.castShadow = o.receiveShadow = true)); fig.position.set(f.x, f.y, f.z); fig.rotation.y = ry; sh.group.add(fig); sh.crew.push({...f, fig}); placed++; gate.figures++; gate.maxFootErr = Math.max(gate.maxFootErr, f.footErr); }
    gate.figSkipped += n - placed; } }
// SHIP-3b (owner: the deck looked empty): hero 15-20 = the 6-figure mid-deck cluster + groups fore / mid / aft on both sides; neighbours 4-8 each; every figure faces its own way (ry steps 1.7 rad)
await crewOn(hero, [[.12, 0, 6], [-.78, .1, 2], [-.62, -.4, 2], [-.45, .4, 2], [-.26, -.32, 1], [.34, .38, 2], [.42, -.36, 2], [.6, .1, 2], [.78, -.25, 2], [.92, .05, 1], [-.9, 0, 1]], 0, 20);
for (const j of [hero.i - 1, hero.i + 1]) if (ships[j]) await crewOn(ships[j], [[-.55, .25, 2], [-.2, -.3, 2], [.15, .3, 1], [.45, -.2, 2], [.75, .1, 1]], 20 + j, 8);
// ropes: catenary segments, instanced, re-posed every frame from the two floating hulls (stateless); each end ON a rail / band hit
const SEG = 8, ropeMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), ropeMat, FL.ropes.length * SEG); ropeMesh.frustumCulled = false; scene.add(ropeMesh);
const ropeEnds = FL.ropes.map(r => { const A = ships[r.a], B = ships[r.b], qa = bandAt(A.md, r.from[0], r.from[1]), qb = bandAt(B.md, r.to[0], r.to[1]);
  for (const q of [qa, qb]) gate.ropeEnds[q?.how ?? 'none']++;
  const v = q => q ? new T.Vector3(q.x, q.y + P.ropes.thick / 2, q.z) : new T.Vector3(0, A.md.deckY, 0); return {A, B, la: v(qa), lb: v(qb), r}; });
const ropePts = [];   // world rope sample points (clearance)
const _m = new T.Matrix4(), _q = new T.Quaternion(), _z = new T.Vector3(0, 0, 1), _s = new T.Vector3();
const ROPEK = {fn: null};   // SEA-2 opt-in: per-rope tension 0..1 (sag × (1 - k)); the whirlpool warning
function placeRopes(t = 0) { let k = 0; ropePts.length = 0;
  let ri = 0, rj = 0; for (const e of ropeEnds) { const tk = ROPEK.fn ? ROPEK.fn(rj++, e, t) : 0; const a = e.A.group.localToWorld(e.la.clone()), b = e.B.group.localToWorld(e.lb.clone()), len = a.distanceTo(b), sw = RB?.life ? sway(t, ri++ * 3 + 1).rope : 0, sag = (P.ropes.sag + .035 * len) * (1 + .1 * sw) * (1 - tk), dx = b.x - a.x, dz = b.z - a.z, dl = Math.hypot(dx, dz) || 1, lat = .012 * len * sw; let prev = a; ropePts.push(a);   // SHIP-2: catenary breathes + sways sideways, pure in t
    for (let s = 1; s <= SEG; s++) { const f = s / SEG, p = a.clone().lerp(b, f); p.y -= sag * 4 * f * (1 - f); p.x += -dz / dl * lat * 4 * f * (1 - f); p.z += dx / dl * lat * 4 * f * (1 - f); const d = p.clone().sub(prev), l = d.length(); ropePts.push(p, prev.clone().add(p).multiplyScalar(.5));
      _q.setFromUnitVectors(_z, d.normalize()); _m.compose(prev.clone().add(p).multiplyScalar(.5), _q, _s.set(P.ropes.thick, P.ropes.thick, l + P.ropes.thick * .4)); ropeMesh.setMatrixAt(k++, _m); prev = p; } }
  ropeMesh.instanceMatrix.needsUpdate = true; }
const E = new T.Euler(0, 0, 0, 'YXZ');
function placeShips(t, o = {}) {
  const cp = camera.position; st.centre = [Math.round(cp.x / 2) * 2, Math.round(cp.z / 2) * 2];
  const near = lodNear(ships, [cp.x, cp.y, cp.z], S.lodNear ?? SHIPKIT.lod.near, 0), lan = [];   // round 2 (owner): the 3–5 nearest always full
  OC.setHullRefl(o.hullRefl !== false); OC.setHullContact(!(REAL && S.real?.hullContact === false)); OC.setCheapRefl(!!o.cheapRefl); OC.setReach(o.reach?.[0], o.reach?.[1]);
  for (const sh of DOCK?.lockDeck ? [hero, ...ships.filter(q => q !== hero)] : ships) { const p = floatPose(st, sh, t), b = bobAt(sh.i, t); sh.pose = {y: p.y + b.heave, pitch: p.pitch + b.pitch, roll: p.roll + b.roll + (RB?.life ? sway(t, sh.i).roll : 0)}; sh.yawNow = sh.yaw;
    if (DOCK?.lockDeck && sh.i === DOCKREP.nb) sh.pose = {y: hero.pose.y + hero.md.deckY - sh.md.deckY, pitch: hero.pose.pitch, roll: hero.pose.roll};   // the sister's deck top = ours (same heave / pitch / roll)
    sh.group.position.set(sh.at[0], sh.pose.y, sh.at[1]); E.set(-sh.pose.pitch, sh.yaw * Math.PI / 180, sh.pose.roll, 'YXZ'); sh.group.rotation.copy(E);
    const f = near.has(sh.i); sh.full.visible = f; sh.lod.visible = !f; }
  scene.updateMatrixWorld(true);
  const LB = o.lanternBoost ?? {}; for (const sh of ships) for (const l of sh.lanterns) l.h.scale.setScalar(l.h.userData.base * (LB.halo ?? 1));
  for (const sh of ships) for (const l of sh.lanterns) if (o.lanterns !== 'high' || l.kind !== 'rail') lan.push({p: l.box.getWorldPosition(new T.Vector3()).toArray(), color: '#ffb766', I: (l.kind === 'rail' ? .8 : 1.1) * (LB.I ?? 1)});
  lan.sort((a, b) => Math.hypot(a.p[0] - cp.x, a.p[2] - cp.z) - Math.hypot(b.p[0] - cp.x, b.p[2] - cp.z)); OC.setLanterns(lan); OC.setShips(ships);
  if (RB?.life) { LIFE.uLifeT.value = t; LIFE.uLifeA.value = (RB.sailAmp ?? .012) * hero.md.dims.L;
    for (const f of flags) { const p = f.fl.geometry.attributes.position, w = sway(t, f.i).flag; for (let k = 0; k < p.count; k++) { const x = p.getX(k) + 2.25; p.setZ(k, (.15 + .5 * x / 4.5) * Math.sin(x * 1.5 - w)); } p.needsUpdate = true; } }
  if (lamps.length) { const night = lightNow.light === 'night', I = night ? (RB.lampI?.night ?? 520) : (RB.lampI?.dusk ?? 260), list = ships.flatMap(sh => sh.lanterns.filter(l => l.kind !== 'mast').map(l => l.box.getWorldPosition(new T.Vector3()))).sort((a, b) => a.distanceToSquared(cp) - b.distanceToSquared(cp));
    lamps.forEach((l, k) => { const q = list[k]; l.visible = !!q; if (q) { l.position.copy(q).y += .5; l.intensity = I; } });
  }
  placeRopes(t); scene.updateMatrixWorld(true);
  if (SHAD) { const K = OC.key, on = !!o.shadows, d = (OC.uniforms?.ocKeyDir ? new T.Vector3().copy(OC.uniforms.ocKeyDir.value) : K.position.clone().sub(K.target.position)).normalize(),   // P2: the sun direction is the light's own (setLight), never re-derived from the key's previous position (that fed the last frame's hero offset back in: the frame depended on what was drawn before)
     ex = S.shadows.extent ?? 85, c = hero.group.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, hero.md.deckY + 10, 0));
    K.castShadow = on; if (on) { { const rt = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), d).normalize(), upv = new T.Vector3().crossVectors(d, rt), tx = 2 * ex / (S.shadows.size ?? 2048); c.addScaledVector(rt, -(((c.dot(rt) % tx) + tx) % tx)).addScaledVector(upv, -(((c.dot(upv) % tx) + tx) % tx)); }   // SHIP-3b: the shadow map centre snaps to whole texels (no crawl / flicker as the hulls bob)
      K.target.position.copy(c); K.position.copy(c).addScaledVector(d, 400); K.target.updateMatrixWorld(); const sc = K.shadow.camera; sc.left = -ex; sc.right = ex; sc.top = ex; sc.bottom = -ex; sc.near = 50; sc.far = 800; sc.updateProjectionMatrix();
      K.shadow.mapSize.set(S.shadows.size ?? 2048, S.shadows.size ?? 2048); K.shadow.bias = -.0004; K.shadow.normalBias = .35; K.shadow.radius = 2; } }
  return near;
}
const lamps = RB?.lanterns || (REAL && S.real?.lamps) ? Array.from({length: RB.lamps ?? S.real?.lamps ?? 4}, () => { const l = new T.PointLight('#ffb766', 0, 48, 2); scene.add(l); return l; }) : [];
const fill = new T.DirectionalLight('#c3cde0', 0); scene.add(fill); scene.add(fill.target);   // night (moon fill) only; the dusk / day light is the HDRI + the one sun
// SHIP-3e LOOK5 RE-BASE: lighting = ONE open-sea HDRI (Poly Haven CC0, assets/realism.json slot "hdri.ocean_golden") as scene.environment (PMREM, the engine's HDRI env path of
// engine/episode.js) + ONE DirectionalLight sun (the ocean's own key light, OC.key) turned to the HDRI's sun direction, with shadows. The HDRI is never drawn (our dome is the background).
// The HDRI is clamped at ENV.clamp (the sun disc would be counted twice: env + directional); its columns are shifted so its sun sits on the key azimuth. One exposure, no per-shot values.
const ENV = {on: false, sun: null, tex: null, maps: new Map(), el: null, info: null};
{ const man = await fetch(new URL('renders/cache/assets/manifest.json', base)).then(r => r.ok ? r.json() : null).catch(() => null), slot = TOD ? TOD.slot : S.env?.slot ?? 'ocean_golden', h = man?.hdri?.[slot];
  if (!h) errors.push('SHIP-3e: no HDRI in the CC0 cache for slot ' + slot); else {
    const {HDRLoader} = await import('three/addons/loaders/HDRLoader.js'), tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL(`renders/cache/assets/${h.id}/${h.file}`, base).href),
      im = tx.image, w = im.width, hh = im.height, ch = im.data.length / (w * hh), D = im.data, f = v => T.DataUtils.fromHalfFloat(v), cl = S.env?.clamp ?? 12; let best = -1, bx = 0, by = 0, mean = 0;
    for (let y = 0; y < hh; y++) { const el = (.5 - (y + .5) / hh) * Math.PI; if (Math.abs(el) > 1.4) continue; for (let x = 0; x < w; x++) { const o = (y * w + x) * ch, l = f(D[o]) + f(D[o + 1]) + f(D[o + 2]); mean += l; if (l > best) { best = l; bx = x; by = y; } } }
    ENV.sun = {u: (bx + .5) / w, el: (.5 - (by + .5) / hh) * 180}; ENV.tex = {w, h: hh, ch, D, flipY: tx.flipY, format: tx.format, type: tx.type}; ENV.el = ENV.sun.el;
    if (TOD) { const avg = (e0, e1) => { const c = [0, 0, 0]; let n = 0; for (let y = 0; y < hh; y++) { const el = (.5 - (y + .5) / hh) * 180; if (el < e0 || el > e1) continue; for (let x = 0; x < w; x += 2) { const o = (y * w + x) * ch; for (let q = 0; q < 3; q++) c[q] += Math.min(f(D[o + q]), 4); n++; } } return c.map(v => v / Math.max(1, n)); };
      const sun = [0, 0, 0]; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = Math.min(hh - 1, Math.max(0, by + dy)), xx = (bx + dx + w) % w, o = (yy * w + xx) * ch; for (let q = 0; q < 3; q++) sun[q] += f(D[o + q]); }
      const hx = (c, norm) => { const m = norm ? Math.max(...c, 1e-6) : 1; return '#' + new T.Color().setRGB(...c.map(v => Math.min(1, v / m)), T.LinearSRGBColorSpace).getHexString(); };
      ENV.tod = {name: TOD.name, slot: TOD.slot, sun: hx(sun, true), hor: hx(avg(0, 4)), top: hx(avg(55, 90)), url: `renders/cache/assets/${h.id}/${h.file}`}; }
    ENV.info = {id: h.id, file: h.file, url: h.url, w, h: hh, sunU: +ENV.sun.u.toFixed(3), sunEl: +ENV.sun.el.toFixed(1), peak: +(best / 3).toFixed(1), skyMean: +(mean / (3 * w * hh)).toFixed(3), clamp: cl}; } }
// the environment for the key direction k (unit vector): clamp, shift the columns so the HDRI sun sits on the key azimuth, PMREM (cached by the shift)
function envFor(k) { const E = ENV.tex; if (!E) return null; const {w, h, ch, D} = E, uK = Math.atan2(k[2], k[0]) / (2 * Math.PI) + .5, sh = Math.round((uK - ENV.sun.u) * w), key0 = ((sh % w) + w) % w, tilt = ENV.raiseOn && ENV.raiseTo != null ? ENV.raiseTo - ENV.sun.el : 0, key = tilt ? key0 + '@' + tilt.toFixed(2) : key0;   // STAGES-1 opt-in ENV.raiseTo (+ raiseOn while the dusk light is staged): the env tilted like the drawn sky
  if (!ENV.maps.has(key)) { const out = new Uint16Array(D.length), cl = T.DataUtils.toHalfFloat(S.env?.clamp ?? 12), cv = v => (T.DataUtils.fromHalfFloat(v) > (S.env?.clamp ?? 12) ? cl : v);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * ch, b = (y * w + ((x + key0) % w)) * ch; for (let c = 0; c < ch; c++) out[b + c] = c < 3 ? cv(D[a + c]) : D[a + c]; }
    if (tilt) { const src = out.slice(), az = Math.atan2(k[2], k[0]), e0 = ENV.sun.el * Math.PI / 180, e1 = ENV.raiseTo * Math.PI / 180, dv = e => [Math.cos(e) * Math.cos(az), Math.sin(e), Math.cos(e) * Math.sin(az)];   // STAGES-1: out(d) = src(R^-1 d), R = the turn that lifts the HDRI sun from e0 to e1
      const lo = dv(e0), hi = dv(e1), ax = [lo[1] * hi[2] - lo[2] * hi[1], lo[2] * hi[0] - lo[0] * hi[2], lo[0] * hi[1] - lo[1] * hi[0]], an = Math.hypot(...ax) || 1, A = ax.map(v => v / an), th = -(e1 - e0), ct = Math.cos(th), sn = Math.sin(th);
      for (let y = 0; y < h; y++) { const el = (.5 - (y + .5) / h) * Math.PI; for (let x = 0; x < w; x++) { const ph = ((x + .5) / w - .5) * 2 * Math.PI, d = [Math.cos(el) * Math.cos(ph), Math.sin(el), Math.cos(el) * Math.sin(ph)], ad = A[0] * d[0] + A[1] * d[1] + A[2] * d[2],
        r = [0, 1, 2].map(i => d[i] * ct + [A[1] * d[2] - A[2] * d[1], A[2] * d[0] - A[0] * d[2], A[0] * d[1] - A[1] * d[0]][i] * sn + A[i] * ad * (1 - ct)), us = Math.atan2(r[2], r[0]) / (2 * Math.PI) + .5, es = Math.asin(Math.max(-1, Math.min(1, r[1]))),
        sx = ((Math.floor(us * w) % w) + w) % w, sy = Math.max(0, Math.min(h - 1, Math.floor((.5 - es / Math.PI) * h))), o = (y * w + x) * ch, q = (sy * w + sx) * ch; for (let c = 0; c < ch; c++) out[o + c] = src[q + c]; } } }
    const dt = new T.DataTexture(out, w, h, E.format, E.type); dt.colorSpace = T.LinearSRGBColorSpace; dt.flipY = E.flipY; dt.minFilter = dt.magFilter = T.LinearFilter; dt.generateMipmaps = false; dt.needsUpdate = true;
    const pm = new T.PMREMGenerator(renderer), rt = pm.fromEquirectangular(dt); ENV.maps.set(key, rt.texture); dt.dispose(); pm.dispose(); }
  return ENV.maps.get(key); }
scene.environmentIntensity = S.env?.intensity ?? 1;
const FILL = {dusk: {I: 1.1, az: 68, el: 28}, night: {I: .3, az: 330, el: 40}, morning: {I: .5, az: 292, el: 30}};
const lightNow = {name: null};
const mergeLight = (b, o) => { const r = {...b, ...o}; for (const k of ['key', 'sky', 'fog', 'water', 'under']) if (o[k]) r[k] = {...b[k], ...o[k]}; if (o.sky?.clouds) r.sky.clouds = {...b.sky.clouds, ...o.sky.clouds}; return r; };
async function useLight(name, fog = null, o = {}) { const key = name + JSON.stringify(fog) + (o.az != null ? '@' + o.az.toFixed(2) : '') + (ENV.raiseTo != null ? '^' + ENV.raiseTo : ''); lightNow.light = name;   // SEA-2 opt-in o.az: the sun's azimuth for this shot (sky + HDRI env turn with it; one exposure)
  let LB = REAL && S.realLight?.[name] ? {...mergeLight(OCEAN.lights[name], S.realLight[name]), base: name} : OCEAN.lights[name];   // SHIP-3b: the golden-hour dusk of the realistic fleet (night untouched)
  if (REAL && name !== 'night' && ENV.el != null) LB.key = {...LB.key, el: Math.max(2, ENV.el)};   // SHIP-3e: the one sun takes the HDRI's own sun elevation
  ENV.raiseOn = ENV.raiseTo != null && name === 'dusk'; if (ENV.raiseOn && REAL) LB.key = {...LB.key, el: ENV.raiseTo};   // STAGES-1 opt-in (owner 2026-12-10): ENV.raiseTo lifts the DUSK sun (sky + HDRI env tilted to match); night / morning untouched; unset = unchanged
  if (o.az != null) LB = {...LB, key: {...LB.key, az: o.az}};
  if (TOD) OC.setHullReflSoft(TOD.hullRefl ?? .45);   // KRAKEN-1d: soft hull reflections with any ?tod preset (the box reflection drew hard dark slabs on the sea)
  if (todOn(name) && ENV.tod) { const E = ENV.tod; Object.assign(LB, {base: name, key: {...LB.key, color: E.sun, I: TOD.night ? LB.key.I : TOD.sunI}, fog: {...LB.fog, ...TOD.fog, color: E.hor},
    sky: {...LB.sky, hdriUrl: E.url, sunLock: true, sunEl: TOD.sunEl, max: TOD.skyMax, hor: E.hor, top: E.top, clouds: {...(LB.sky?.clouds ?? {}), cover: 0}, ...(ENV.raiseOn ? {raiseTo: ENV.raiseTo} : {})}}); }   // KRAKEN-1d: the preset's HDRI sky + sun + thin horizon fog
  const RL = RBL ? RBL[name] ?? RBL.dusk : null, atm = RL && RB.fogAtm ? atmosphereFog({...LB.fog, ...(fog ?? {})}, RL.atmosphere) : null;   // rbxlook Atmosphere: density / offset / haze / color → the fog the ships and the sea share (aerial perspective)
  if (lightNow.name !== key) { await OC.setLight(atm ? {...LB, base: name, fog: atm} : fog ? {...LB, base: name, fog: {...LB.fog, ...fog}} : LB === OCEAN.lights[name] ? name : LB); lightNow.name = key; }
  if (REAL) { const day = (TOD ? todOn(name) : name !== 'night') && !!ENV.tex; scene.environment = day ? envFor(OC.uniforms.ocKeyDir.value.clone().normalize().toArray()) : null; if (day) OC.hemi.intensity = 0; }   // SHIP-3e: day / dusk = the HDRI + the one sun (no hemisphere, no fill); night = moon + fill + lanterns, no HDRI
  { const pl = lanternPool('high', name); for (const q of pools) { q.m.material = poolMat; q.m.scale.setScalar(1); q.m.visible = true; } poolMat.opacity = pl.a; }
  for (const k of Object.keys(rbxPost)) delete rbxPost[k];
  if (RL) { const o = postOptions(RL, null); if (RB.post?.bloom) { rbxPost.bloomScale = o.bloomScale; rbxPost.threshold = o.threshold; } if (RB.post?.cc) rbxPost.cc = o.cc; if (RB.post?.rays) rbxPost.rbxLight = RL;
    HAZE.uHazeK.value = RB.haze ? RL.atmosphere.density * RB.haze.scale / 150 : 0; }   // haze: 1 - exp(-distance x density x scale / 150) toward the fog colour, ships only
  { const F = (REAL && S.realLight?.fill?.[name]) || FILL[name] || FILL.dusk, a = F.az * Math.PI / 180, e = F.el * Math.PI / 180; fill.intensity = REAL && (name !== 'night' || todOn(name)) ? 0 : F.I; fill.position.set(Math.sin(a) * Math.cos(e) * 500, Math.sin(e) * 500, Math.cos(a) * Math.cos(e) * 500); }
  const night = name === 'night'; for (const sh of ships) for (const l of sh.lanterns) { l.h.material.opacity = night ? .95 : name === 'dusk' ? .6 : .25; l.box.material.color.set(night ? '#ffe0a8' : '#e8c48a'); } }
function aim(pos, target, fov) { camera.position.set(...pos); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(...target); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); }
function setPitchYaw(pos, pitch, yaw, fov) { camera.position.set(...pos); camera.fov = fov; camera.rotation.set(pitch * Math.PI / 180, yaw * Math.PI / 180, 0, 'YXZ'); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); }
const W = (sh, x, y, z) => sh.group.localToWorld(new T.Vector3(x, y, z)).toArray();

// ---- SHIP-1c CAMERAS FROM CANDIDATES (owner: authored cameras only from rendered candidates with a clearance gate). 9 per close shot + 3 F1 framings;
// each is {pos, target, fov} solved AFTER the hulls float (hero-local definitions → world). Gate: ≥ 3 studs from any mesh (ship triangles, added
// objects, crew, ropes), not inside a hull volume, subject ≥ 25 % of the frame (id-mask render, occluders black).
const nb = ships[hero.i + 1] ?? ships[hero.i - 1], hL = hero.md, hd = hL.dims;
const crewC = (() => { const c = hero.crew.slice(0, 6); return c.length ? [c.reduce((s, q) => s + q.x, 0) / c.length, hL.deckY, c.reduce((s, q) => s + q.z, 0) / c.length] : [0, hL.deckY, 0]; })();
const crewAll = () => { const c = hero.crew; return c.length ? [c.reduce((a, q) => a + q.x, 0) / c.length, hL.deckY, c.reduce((a, q) => a + q.z, 0) / c.length] : crewC; };
const deckYAt = (x, z) => walk(hL, x, z)?.y ?? hL.deckY;
const nbSide = () => Math.sign(hero.group.worldToLocal(nb.group.position.clone()).x) || 1;
function gapEdge(z, s, n = nb) { for (let x = s * hd.B / 2; Math.abs(x) < hd.B / 2 + 30; x += s * .25) { const p = n.group.worldToLocal(hero.group.localToWorld(new T.Vector3(x, 0, z))); if (Math.abs(p.x) < n.B / 2 && Math.abs(p.z) < n.md.dims.overallL / 2) return x; } return s * (hd.B / 2 + 7); }
const ropeNb = [ships[hero.i - 1], ships[hero.i + 1]].filter(Boolean).sort((a, b) => Math.abs(a.md.deckY - hL.deckY) - Math.abs(b.md.deckY - hL.deckY))[0];
const sideOf = n => Math.sign(hero.group.worldToLocal(n.group.position.clone()).x) || 1;
function ropeCam(u, dz) { const s = sideOf(ropeNb), z = hL.xz(u, 0)[1], rail = railAt(hL, u, s), rx = rail?.x ?? s * hd.B / 2;
  let x = rx - s * 2.6, w = walk(hL, x, z); for (let k = 0; !w && k < 10; k++) { x -= s * .5; w = walk(hL, x, z); }   // ON the deck, just inboard of the rail
  const e = gapEdge(z + dz, s, ropeNb), pn = ropeNb.group.worldToLocal(hero.group.localToWorld(new T.Vector3(e + s * ropeNb.B * .35, 0, z + dz)));
  pn.y = (walk(ropeNb.md, pn.x, pn.z)?.y ?? ropeNb.md.deckY) + 2.5; const tg = hero.group.worldToLocal(ropeNb.group.localToWorld(pn));
  return {pos: [x, (w?.y ?? hL.deckY) + 4.5, z], target: tg.toArray(), deckY: w?.y ?? null}; }
// the sight line must not run into a hull side: no sample of camera → target lies inside either hull's footprint below its deck
function hullSide(a, b) { const A = new T.Vector3(...a), Bv = new T.Vector3(...b); for (let i = 1; i < 40; i++) { const p = A.clone().lerp(Bv, i / 40);
  for (const sh of [hero, ropeNb]) { const q = sh.group.worldToLocal(p.clone()); if (Math.abs(q.x) > sh.B / 2 || Math.abs(q.z) > sh.md.dims.L / 2) continue; const d = walk(sh.md, q.x, q.z)?.y ?? sh.md.deckY; if (q.y < d - .3) return true; } } return false; }
const CANDS = {
  HERO34: [-35, 0, 35].flatMap(az => [[.85, 22], [1.1, 32], [1.4, 45]].map(([dk, el]) => ({fov: 50, hero: () => { const a = az * Math.PI / 180, e = el * Math.PI / 180, d = dk * hd.overallL, t = [0, hL.deckY + 4, 0];
    return {pos: [t[0] + d * Math.sin(a) * Math.cos(e), t[1] + d * Math.sin(e), t[2] + d * Math.cos(a) * Math.cos(e)], target: t}; }, note: `az ${az} d ${dk}L el ${el}`}))),
  DECK: [[-16, 1, .85, 4.6], [-16, 1, .6, 4.6], [-16, 1, .85, 6.2], [16, -1, .85, 4.6], [16, -1, .6, 4.6], [16, -1, .85, 6.2], [-8, -1, .85, 4.6], [-8, 1, .6, 5.4], [10, 1, .75, 5.4]].map(([du, s, v, h]) => ({fov: 55,
    hero: () => { const x = s * v * hd.B / 2, z = crewC[2] + du; return {pos: [x, deckYAt(x, z) + h, z], target: [crewC[0], crewC[1] + 2.8, crewC[2]]}; }, note: `du ${du} side ${s} v ${v} eye ${h}`})),
  // SHIP-2 fix round: D5 re-pick. Same rules (deck eye = deck + 4.5, D-FLEET-CAM >= .8 solid), 18 candidates, aimed a little higher; the gate adds: every crew head in view fully inside the frame with >= 5 % top margin, the 6-figure cluster all in view
  DECK2: [-16, -21, -26, 16, 21, 26].flatMap(du => [.85, .6, .3].map(v => ({fov: Math.abs(du) >= 26 ? 62 : 55, heads: true,
    hero: () => { const s = du < 0 ? 1 : -1, x = s * v * hd.B / 2, z = crewC[2] + du; return {pos: [x, deckYAt(x, z) + 4.5, z], target: [crewC[0], crewC[1] + 3.4, crewC[2]]}; }, note: `du ${du} v ${v} eye +4.5`}))),
  // SHIP-3b (owner): D5 re-pick on the realistic pinnace. 9 candidates: 3 from the stern looking forward, 3 from the bow looking aft (eye +5 / +6.4 on the deck, off the centre line = no mast in the middle), 3 across from the rail (fov 62). Aimed at the centroid of ALL the crew.
  // Gate: D-FLEET-CAM clearance >= .8 solid, >= 6 crew in view from the waist up (waist, head top, head fully inside the frame), none of their faces / torsos hidden by a mast, rope or hull part (rays camera -> 5 face points), nothing solid in the frame centre closer than 60 % of the crew distance, ships fill >= 50 % of the frame
  DECK3: [[-.8, .55, 5.2], [-.8, -.55, 5.2], [-.62, 0, 6.6], [.8, .55, 5.2], [.8, -.55, 5.2], [.62, 0, 6.6], [0, 1, 5.6, -14], [0, 1, 5.6, 0], [0, -1, 5.6, 12]].map(([u, v, h, dz], i) => ({fov: 62, deck3: true,
    hero: () => { const c = crewAll(), [x, z0] = hL.xz(u, v), side = dz != null, px = side ? v * .8 * hd.B / 2 : x, pz = side ? c[2] + dz : z0; return {pos: [px, deckYAt(px, pz) + h, pz], target: [side ? -v * hd.B * .12 : c[0], c[1] + 3.6, c[2]]}; }, note: `${i < 3 ? 'stern' : i < 6 ? 'bow' : 'rail'} u ${u} v ${v} eye +${h}${dz != null ? ' dz ' + dz : ''}`})),
  ROPE: [-.45, -.12, .22].flatMap(u => [-10, 0, 10].map(dz => ({fov: 58, rope: true, hero: () => ropeCam(u, dz), note: `u ${u} aim dz ${dz}`}))),   // round 2: on deck at the rail, eye + 4.5
  F1: [[-90, .7], [-72, .7], [-58, .9]].map(([p, wd]) => ({fov: 60, f1: p, width: wd, note: `pitch ${p} width ${wd}`})),   // round 2 (owner): F3 dense, ≥ 85 %
};
const IDEAL = {HERO34: .45, DECK: .32, DECK2: .32, DECK3: .1, ROPE: .45, F1: .3};
const townC = (() => { const c = ships.reduce((s, q) => [s[0] + q.at[0], s[1] + q.at[1]], [0, 0]).map(v => v / ships.length);
  return {c, R: Math.max(...ships.map(q => Math.hypot(q.at[0] - c[0], q.at[1] - c[1]) + q.md.dims.overallL / 2))}; })();
// F1: the town fills 70 % of the frame width: distance solved on the projected hull corners (3 iterations)
function f1Cam(pitch, fov, aspect, width = .7) { camera.aspect = aspect; camera.updateProjectionMatrix(); const pr = pitch * Math.PI / 180, fwd = [0, Math.sin(pr), -Math.cos(pr)], {c, R} = townC; let d = R / (.7 * Math.tan(Math.atan(Math.tan(fov * Math.PI / 360) * aspect))), share = 0, sx = 0, lx = [0, 0];
  for (let it = 0; it < (OLD ? 4 : 7); it++) { setPitchYaw([c[0] + sx - fwd[0] * d, -fwd[1] * d, c[1] - fwd[2] * d], pitch, 0, fov); let x0 = 1, x1 = -1;
    for (const q of ships) for (const p of rectCorners({at: q.at, yaw: q.yaw, L: q.md.dims.overallL, B: q.md.dims.overallB})) { const v = new T.Vector3(p[0], 0, p[1]).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); }
    share = (x1 - x0) / 2; d *= share / width; if (!OLD) sx += (x0 + x1) / 2 * d * Math.tan(Math.atan(Math.tan(fov * Math.PI / 360) * aspect)); lx = [x0, x1]; }   // SHIP-2: the town centred on the frame (never cropped at an edge); ?old keeps the SHIP-1c framing
  return {x0: lx[0], x1: lx[1], pos: camera.position.toArray(), pitch, d, share, fog: {near: d + .6 * R, far: d + 3 * R}}; }
function candCam(kind, k, aspect) { const C = CANDS[kind][k];
  if (C.f1 != null) { const f = f1Cam(C.f1, C.fov, aspect, C.width); setPitchYaw(f.pos, f.pitch, 0, C.fov); return f; }
  const c = C.hero(); aim(W(hero, ...c.pos), W(hero, ...c.target), C.fov); return c; }
// mask: subject meshes white, every other ship / crew / prop mesh black (occluders), the sea + sky + halos hidden; share of white pixels
const maskRT = new T.WebGLRenderTarget(90, 160), white = new T.MeshBasicMaterial({color: 0xffffff}), black = new T.MeshBasicMaterial({color: 0x000000}), maskWhite = new T.MeshBasicMaterial({color: 0xffffff});
function subjectOf(kind) { if (kind === 'DECK' || kind === 'DECK2' || kind === 'DECK3') return new Set(hero.crew.flatMap(c => { const a = []; c.fig.traverse(o => o.isMesh && a.push(o)); return a; }));
  const a = new Set(); (kind === 'ROPE' ? ropeNb : hero).group.traverse(o => (o.isMesh) && a.add(o)); if (kind === 'ROPE') a.add(ropeMesh); if (kind === 'F1') for (const s of ships) s.group.traverse(o => o.isMesh && a.add(o)); return a; }
function maskShare(kind, sub = subjectOf(kind)) { const saved = [], keep = new Set([ropeMesh, ...ships.map(s => s.group)]), vis = [];
  for (const o of [...scene.children, ...camera.children]) if (!keep.has(o) && o !== camera) { vis.push([o, o.visible]); o.visible = false; }
  scene.traverse(o => { if (o.isSprite || o.isPoints) { vis.push([o, o.visible]); o.visible = false; } else if (o.isMesh) { saved.push([o, o.material]); o.material = sub.has(o) ? maskWhite : black; } });
  const bg = scene.background, fog = scene.fog; scene.background = new T.Color(0); scene.fog = null; renderer.setRenderTarget(maskRT); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera);
  const px = new Uint8Array(90 * 160 * 4); renderer.readRenderTargetPixels(maskRT, 0, 0, 90, 160, px); renderer.setRenderTarget(null);
  for (const [o, m] of saved) o.material = m; for (const [o, v] of vis) o.visible = v; scene.background = bg; scene.fog = fog;
  let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) n++; return n / (90 * 160); }
// SHIP-1c round 2 (owner): the 3-stud clearance counts SOLID parts only (≥ .5 studs thick); thin ropes / rigging / poles / cloth may come to .5 studs
function clearance(p) { let m = 3.5, thin = 3.5; const v = new T.Vector3(...p), sz = new T.Vector3();
  for (const s of ships) { if (Math.hypot(s.at[0] - p[0], s.at[1] - p[2]) > s.md.dims.overallL / 2 + s.md.dims.overallB + 6) continue; const q = s.group.worldToLocal(v.clone()), d = meshDist(s.md, q.toArray(), 3.5); m = Math.min(m, d.solid); thin = Math.min(thin, d.thin);
    s.group.traverse(o => { if (!o.isMesh || o.parent === s.full || o.parent === s.lod) return; o.geometry.computeBoundingBox(); o.geometry.boundingBox.getSize(sz); const b = new T.Box3().setFromObject(o), d = b.distanceToPoint(v);
      if (Math.min(sz.x, sz.y, sz.z) >= .5) m = Math.min(m, d); else thin = Math.min(thin, d); }); }
  for (const q of ropePts) thin = Math.min(thin, q.distanceTo(v) - P.ropes.thick / 2); return {solid: m, thin}; }
function insideHull(p) { const v = new T.Vector3(...p);
  for (const s of ships) { const q = s.group.worldToLocal(v.clone()), d = s.md.dims; if (Math.abs(q.x) > d.overallB / 2 || Math.abs(q.z) > d.overallL / 2) continue;
    const hs = col(s.md, q.x, q.z); if (!hs.length) continue; const below = hs.filter(h => h.y < q.y), above = hs.filter(h => h.y > q.y);
    const deck = walk(s.md, q.x, q.z); if (Math.abs(q.x) < d.B / 2 && q.y < (deck ? deck.y : s.md.deckY) - .1 && below.length) return true;   // under the deck, inside the hull
    if (above.length && below.length) { let enc = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let r = 1; r < 25; r += 1) { const h = col(s.md, q.x + dx * r, q.z + dz * r); if (h.some(x => x.y > q.y) && h.some(x => x.y < q.y)) { enc++; break; } }
      if (enc === 4 && above.some(h => h.y - q.y < 12)) return true; } }   // a roof close above and walls all round = inside a cabin
  return false; }
// every crew head (cylinder r .62, centre feet + 4.6, top + 5.2) projected: a head in view must be fully inside (|x| <= .98, top NDC <= .9 = 5 % margin, bottom >= -.98); the 6-figure cluster must all be in view
function headCheck() { const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), out = {n: 0, inView: 0, cut: 0, minTop: 1, clusterSeen: 0};
  hero.crew.forEach((c, k) => { const w = (dy, dx = 0) => hero.group.localToWorld(new T.Vector3(c.x, c.y + dy, c.z)).addScaledVector(right, dx).project(camera), pts = [w(5.2), w(4.0), w(4.6, -.62), w(4.6, .62)];
    out.n++; const seen = pts.some(p => p.z > -1 && p.z < 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1), inside = pts.every(p => p.z > -1 && p.z < 1 && Math.abs(p.x) <= .98 && p.y <= .9 && p.y >= -.98);
    if (seen) { out.inView++; out.minTop = Math.min(out.minTop, (1 - pts[0].y) / 2); if (!inside) out.cut++; } if (k < 6 && seen && inside) out.clusterSeen++; });
  out.ok = out.cut === 0 && out.clusterSeen === Math.min(6, hero.crew.length); out.minTop = +out.minTop.toFixed(3); return out; }
const rc = new T.Raycaster();
function deck3Check() {
  const cam = camera.position.clone(), right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), occl = [];
  for (const sh of ships) for (const q of (sh.full.visible ? sh.full : sh.lod).children) { const m = q.material; if (m.alphaTest > 0 || m.transparent) continue; occl.push(q); }
  const hit = p => { const d = p.clone().sub(cam), L = d.length(); rc.set(cam, d.normalize()); rc.near = .05; rc.far = L - .25; return rc.intersectObjects(occl, false).length > 0; };
  const out = {n: hero.crew.length, vis: 0, clear: 0, faceBlocked: 0, torsoBlocked: 0, dists: []};
  for (const c of hero.crew) { const w = dy => hero.group.localToWorld(new T.Vector3(c.x, c.y + dy, c.z)), pts = [w(5.2), w(3), w(4.6)].map(p => p.clone().project(camera));
    if (!pts.every(p => p.z > -1 && p.z < 1 && Math.abs(p.x) <= .96 && p.y <= .92 && p.y >= -.96)) continue; out.vis++;
    const head = w(4.6), face = [head, head.clone().addScaledVector(right, .5), head.clone().addScaledVector(right, -.5), head.clone().addScaledVector(up, .5), head.clone().addScaledVector(up, -.45)], torso = [w(3), w(2.2)];
    const fb = face.some(hit), tb = torso.every(hit); if (fb) out.faceBlocked++; if (tb) out.torsoBlocked++; if (!fb && !tb) out.clear++; out.dists.push(+cam.distanceTo(head).toFixed(1)); }
  const cd = out.dists.length ? out.dists.slice().sort((a, b) => a - b)[out.dists.length >> 1] : 40; let centre = 0;
  for (const [x, y] of [[0, 0], [.1, 0], [-.1, 0], [0, .15], [0, -.15]]) { rc.setFromCamera({x, y}, camera); rc.near = .05; rc.far = 1e4; const h = rc.intersectObjects(occl, false)[0]; if (h && h.distance < cd * .6) centre++; }
  out.centreBlocked = centre; delete out.dists; out.medianDist = +cd.toFixed(1); out.ok = out.vis >= 6 && out.clear === out.vis && centre === 0; return out; }
const candCache = {};
async function candGate(kind, k, t) { const key = kind + k; if (candCache[key]) return candCache[key]; const aspect = 9 / 16, keepAspect = camera.aspect; camera.aspect = aspect; camera.updateProjectionMatrix();
  for (let pass = 0; pass < 2; pass++) { const c = candCam(kind, k, aspect); placeShips(t, kind === 'F1' ? {lanterns: 'high', hullRefl: false, cheapRefl: true} : {}); }
  const c = candCam(kind, k, aspect), p = camera.position.toArray(), cl = kind === 'F1' ? {solid: 99, thin: 99} : clearance(p), clear = cl.solid, inside = kind === 'F1' ? false : insideHull(p), subject = maskShare(kind);
  const g = {kind, k: k + 1, note: CANDS[kind][k].note, cam: {p, fwd: camera.getWorldDirection(new T.Vector3()).toArray(), fov: camera.fov}, clear: +clear.toFixed(2), thin: +cl.thin.toFixed(2), inside, subject: +subject.toFixed(3), ...(CANDS[kind][k].rope ? {hullSide: hullSide(p, W(hero, ...CANDS[kind][k].hero().target)), onDeck: c.deckY != null} : {}),
    ...(CANDS[kind][k].heads ? {heads: headCheck()} : {}), ...(CANDS[kind][k].deck3 ? {deck3: deck3Check(), shipShare: +maskShare(kind, meshesOf(ships.flatMap(q => [q.full, q.lod]).filter(o => true))).toFixed(3)} : {}), ...(c.share != null ? {edges: [+c.x0.toFixed(3), +c.x1.toFixed(3)], widthShare: +c.share.toFixed(3), distance: +c.d.toFixed(1), fog: c.fog} : {}), pass: false};
  g.pass = kind === 'F1' ? (CANDS[kind][k].width >= .85 ? c.share >= .85 && c.x0 >= -.99 && c.x1 <= .99 : Math.abs(c.share - .7) <= .05) : g.clear >= (kind === 'DECK2' || kind === 'DECK3' || (REAL && kind === 'ROPE') ? .8 : 3) && (g.heads ? g.heads.ok : true) && (g.deck3 ? g.deck3.ok && g.shipShare >= .5 : true) && g.thin >= .5 && !inside && subject >= (kind === 'DECK3' ? .03 : .25) && !g.hullSide && g.onDeck !== false;
  camera.aspect = keepAspect; camera.updateProjectionMatrix(); candCache[key] = g; return g; }
async function best(kind, t) { const g = []; for (let k = 0; k < CANDS[kind].length; k++) g.push(await candGate(kind, k, t)); const ok = g.filter(x => x.pass), pool = ok.length ? ok : g;
  if (kind === 'DECK3') { const sc = x => x.deck3.faceBlocked * 10 + x.deck3.torsoBlocked * 4 + x.deck3.centreBlocked * 12 - x.deck3.clear * 1.5 + (x.shipShare < .5 ? 8 : 0) + (x.clear < .8 ? 50 : 0) + (x.thin < .5 ? 20 : 0) + (x.inside ? 100 : 0) - 3 * Math.min(x.shipShare, .8);   // fewest hidden faces, mast clear of the centre, most crew in view, ships filling the frame
    return [...pool].sort((a, b) => sc(a) - sc(b))[0].k - 1; }
  const score = x => ok.length ? Math.abs(x.subject - IDEAL[kind]) : -x.clear * 10 - x.subject - (x.inside ? -100 : 0);   // no pass: the clearest, then the biggest subject
  return [...pool].sort((a, b) => score(a) - score(b))[0].k - 1; }

// SHIP-3e REFERENCE (main gate): one Poly Haven ship alone, 3/4 view from the bow-port quarter, on the same HDRI + sun + look5 grade as the fleet; no crew, no dressing, no ropes, no lanterns
const refShip = s => ships.find(q => q.md.id === s.ref) ?? hero;
function refCam(s) { const sh = refShip(s), L = sh.md.dims.overallL, c = {az: 40, el: 10, dist: 2, fov: 50, aimY: .2, ...(s.refCam ?? {})}, a = c.az * Math.PI / 180;
  aim(W(sh, -Math.sin(a) * c.dist * L, Math.sin(c.el * Math.PI / 180) * c.dist * L + .1 * L, Math.cos(a) * c.dist * L), W(sh, 0, c.aimY * L, 0), c.fov); }
function refVis(s) { const on = !!s.ref, sh = on ? refShip(s) : null;
  for (const q of ships) { q.group.visible = !on || q === sh; for (const c of q.group.children) if (c !== q.full && c !== q.lod) c.visible = !on; }
  ropeMesh.visible = !on; if (on) { for (const l of lamps) l.visible = false; OC.setShips([sh]); OC.setLanterns([]); } }
// look5 DOF focus (view depth, studs): the hero ship centre (H4, ref) or the crew (D5, R8)
function focusFor(s) { if (!s.size) return s.focus; const p = new T.Vector3(...(s.focusOn === 'crew' ? W(hero, ...crewAll()) : W(hero, 0, hL.deckY, 0))); return camera.position.distanceTo(p); }
const meshesOf = groups => { const a = new Set(); for (const g of groups) g.traverse(o => o.isMesh && a.add(o)); return a; };
return {CAMMOD, here, base, S, QS, OLD, RB, TODS, TODN, TOD, todOn, REAL, LIST, RBL, LIFE, HAZE, SHAD, renderer, rbxPost, EXPO, post, scene, camera, sunRays, draw, OC, st, errors, mats, HERO_ID, heroTex, heroStat, isWoodMaterial, lifeShader, pbrTexCache, pbrLoader, pbrTex, pbrMaterial, matFor, texLum, partGeo, merge, lodOf, a0, lodMats, lodMat, models, vgrid, col, blocked, flatNear, walk, rotO, figFits, propFits, spot, railAt, bandAt, ptTri, meshDist, P, FL, TINT, FLAGC, flagOf, sailMats, sailMat, lanMat, poleMat, ropeMat, crateMat, barrelMat, clothCols, box, sagLine, poolTex, poolMat, flags, pools, gate, attach, dressShip, skin, cs0, cs1, cl0, cl1, shirt, pants, IDLE, r6, crewMats, r6p, ships, hero, crewOn, SEG, ropeMesh, ropeEnds, ropePts, _m, _q, _z, _s, ROPEK, placeRopes, E, placeShips, lamps, fill, ENV, envFor, FILL, lightNow, mergeLight, useLight, aim, setPitchYaw, W, nb, hL, hd, crewC, crewAll, deckYAt, nbSide, gapEdge, ropeNb, sideOf, ropeCam, hullSide, CANDS, IDEAL, townC, f1Cam, candCam, maskRT, white, black, maskWhite, subjectOf, maskShare, clearance, insideHull, headCheck, rc, deck3Check, candCache, candGate, best, refShip, refCam, refVis, focusFor, meshesOf};
}

// the fixture page object (window.__fleet): shots / render / png / flight / life / float + the opt-in kraken + sea2 mounts. episode.html's spec.fleet / kraken / under / whirl call
// the same functions through parts/seawire.js (FX.core = createFleet's names: hero, walk, propFits, railAt, ships, useLight, placeShips, draw ...).
export async function mountFleet(X = {}) {
const C = await createFleet(X);
const {here, base, S, QS, OLD, RB, TODS, TODN, TOD, todOn, REAL, LIST, RBL, LIFE, HAZE, SHAD, renderer, rbxPost, EXPO, post, scene, camera, sunRays, draw, OC, st, errors, mats, HERO_ID, heroTex, heroStat, isWoodMaterial, lifeShader, pbrTexCache, pbrLoader, pbrTex, pbrMaterial, matFor, texLum, partGeo, merge, lodOf, a0, lodMats, lodMat, models, vgrid, col, blocked, flatNear, walk, rotO, figFits, propFits, spot, railAt, bandAt, ptTri, meshDist, P, FL, TINT, FLAGC, flagOf, sailMats, sailMat, lanMat, poleMat, ropeMat, crateMat, barrelMat, clothCols, box, sagLine, poolTex, poolMat, flags, pools, gate, attach, dressShip, skin, cs0, cs1, cl0, cl1, shirt, pants, IDLE, r6, crewMats, r6p, ships, hero, crewOn, SEG, ropeMesh, ropeEnds, ropePts, _m, _q, _z, _s, ROPEK, placeRopes, E, placeShips, lamps, fill, ENV, envFor, FILL, lightNow, mergeLight, useLight, aim, setPitchYaw, W, nb, hL, hd, crewC, crewAll, deckYAt, nbSide, gapEdge, ropeNb, sideOf, ropeCam, hullSide, CANDS, IDEAL, townC, f1Cam, candCam, maskRT, white, black, maskWhite, subjectOf, maskShare, clearance, insideHull, headCheck, rc, deck3Check, candCache, candGate, best, refShip, refCam, refVis, focusFor, meshesOf} = C;
async function stage(i) {
  const s = S.shots[i]; let fog = s.fog; const t = s.t, cd = OLD && s.candOld ? s.candOld : !REAL && s.candRoblox ? s.candRoblox : s.cand;   // ?old = the SHIP-1c pick
  if (cd) { let k = cd[1] === 'best' ? await best(cd[0], t) : cd[1];
    if (REAL && cd[1] !== 'best' && cd[0] !== 'F1' && !s.ownerPick && !(await candGate(cd[0], k, t)).pass) { const from = k; k = await best(cd[0], t); s.repick = {from: from + 1, to: k + 1, why: 'the SHIP-2 pick fails the clearance gate on the new hulls'}; }   // SHIP-3: re-pick from the candidates only when a camera now fails
    s.picked = k + 1; if (cd[0] === 'F1' || cd[1] === 'best' || cd[0] === 'DECK2' || s.ownerPick) { const G = await candGate(cd[0], k, t); if (cd[0] === 'F1') fog = G.fog; s.gate = G; } s._k = k; }
  await useLight(s.light, fog); OC.setSwirl(s.swirl ? {at: [0, 0], radius: 260, t0: 0, ...s.swirl} : null); OC.state.t = t;
  for (let pass = 0; pass < 2; pass++) {   // two passes: the camera depends on the floating hull, the LOD on the camera
    if (cd) candCam(cd[0], s._k, camera.aspect); else if (s.pyaw) setPitchYaw(s.pyaw[0], s.pyaw[1], s.pyaw[2], s.fov); else if (s.ref) refCam(s);
    placeShips(t, s); }
  refVis(s); s.focus = focusFor(s);   // SHIP-3e: the reference shot hides everything but its ship; look5 DOF focus = the distance to the subject
  OC.update(t, camera); return t;
}
const size = (w, h) => { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
const FLT = S.flight, sm = x => x * x * (3 - 2 * x); let lifeCam = null;
function flightCam(n) { const f = n / Math.max(1, FLT.fps * FLT.seconds - 1), e = sm(f), a = FLT.from, b = FLT.to, L = (x, y) => x + (y - x) * e;
  return {p: [L(a.p[0], b.p[0]), L(a.p[1], b.p[1]), L(a.p[2], b.p[2])], pitch: L(a.pitch, b.pitch), yaw: L(a.yaw, b.yaw), t: FLT.t0 + n / FLT.fps}; }
const shot = () => renderer.domElement.toDataURL('image/png');
function tris() { return renderer.info.render.triangles; }
// as-built re-check: every placed figure fits again at its final spot (feet on a hit within .2, body clear of the geometry)
for (const sh of ships) for (const c of sh.crew) { const f = figFits(sh.md, c.x, c.z, c.fig.rotation.y); if (!f || Math.abs(f.y - c.y) > .2) gate.inside++; }
// deck gate (as built): every figure's feet within .2 of a deck hit, none inside geometry (figFits), every prop / rope end on a hit
gate.crew = {hero: hero.crew.length, neighbours: [ships[hero.i - 1], ships[hero.i + 1]].filter(Boolean).map(q => q.crew.length)}; gate.crewOk = hero.crew.length >= 15 && hero.crew.length <= 20 && gate.crew.neighbours.every(n => n >= 4 && n <= 8);
gate.verdict = gate.maxFootErr <= .2 && gate.inside === 0 && gate.propsUnattached === 0 && gate.ropeEnds.none === 0 && gate.figures > 0 && gate.crewOk ? 'PASS' : 'FAIL';
// ---- SHIP-3 CONTRAST GATE (owner, Volze): the world is realistic, the characters stay plastic Roblox. In the D5 frame the mean HSV saturation of the crew pixels must be higher than the ship pixels.
// Masks by id (crew white / ships white, everything else black = occluder), same technique as the clearance gate, at the frame's own size. SHIP-3e: measured only (no ship grade); the look5 crowd palette + plastic5 give the contrast.
const maskRTs = new Map();
function maskPixels(sub, w, h, withSea = false) { const key = w + 'x' + h; let rt = maskRTs.get(key); if (!rt) maskRTs.set(key, rt = new T.WebGLRenderTarget(w, h)); const saved = [], keep = new Set([ropeMesh, ...ships.map(q => q.group), ...(withSea ? [OC.mesh] : [])]), vis = [];
  for (const o of [...scene.children, ...camera.children]) if (!keep.has(o) && o !== camera) { vis.push([o, o.visible]); o.visible = false; }
  scene.traverse(o => { if (o.isSprite || o.isPoints) { vis.push([o, o.visible]); o.visible = false; } else if (o.isMesh) { saved.push([o, o.material]); o.material = sub.has(o) ? maskWhite : black; } });
  const bg = scene.background, fog = scene.fog, sh = renderer.shadowMap.enabled; scene.background = new T.Color(0); scene.fog = null; renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera);
  const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); renderer.shadowMap.enabled = sh;
  for (const [o, m] of saved) o.material = m; for (const [o, v] of vis) o.visible = v; scene.background = bg; scene.fog = fog; return px; }

async function measureSat(i, w, h) {
  await autoExpo(i); size(w, h); await stage(i); renderer.info.reset(); draw(w, h, S.shots[i].size, S.shots[i].focus);
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x = c2.getContext('2d', {willReadFrequently: true}); x.drawImage(renderer.domElement, 0, 0); const img = x.getImageData(0, 0, w, h).data;
  const crewM = maskPixels(meshesOf(ships.flatMap(q => q.crew.map(c => c.fig))), w, h), shipM = maskPixels(meshesOf(ships.flatMap(q => [q.full, q.lod])), w, h), out = {};
  for (const [name, M] of [['crew', crewM], ['ship', shipM]]) { let n = 0, sum = 0, ls = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let r = 0; r < h; r++) for (let cx = 0; cx < w; cx++) { const f = (r * w + cx) * 4, m = ((h - 1 - r) * w + cx) * 4; if (M[m] < 128) continue; const R = img[f] / 255, G = img[f + 1] / 255, B = img[f + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B); if (mx < .04) continue; n++; sum += (mx - mn) / mx; ls += .299 * R + .587 * G + .114 * B; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (r < y0) y0 = r; if (r > y1) y1 = r; }
    out[name] = n ? +(sum / n).toFixed(4) : null; out[name + 'Px'] = n; out[name + 'Luma'] = n ? +(ls / n).toFixed(4) : null; out[name + 'Box'] = n ? [x0, y0, x1, y1] : null; }
  return out; }
// ---- SHIP-3b look metrics (same definitions as scripts/v2/lookmetrics.py: luma = mean gray, rms = std of gray, sat = mean HSV saturation) + auto exposure + the black-hull / sail-luma gates
function frameCanvas(w, h) { const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x = c2.getContext('2d', {willReadFrequently: true}); x.drawImage(renderer.domElement, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; }
function frameStats(w = 270, h = 480) { const d = frameCanvas(w, h), n = w * h; let l = 0, l2 = 0, sat = 0; for (let i = 0; i < d.length; i += 4) { const R = d[i] / 255, G = d[i + 1] / 255, B = d[i + 2] / 255, g = .299 * R + .587 * G + .114 * B, mx = Math.max(R, G, B), mn = Math.min(R, G, B); l += g; l2 += g * g; if (mx > 0) sat += (mx - mn) / mx; }
  const m = l / n; return {luma: +m.toFixed(4), rms: +Math.sqrt(Math.max(0, l2 / n - m * m)).toFixed(4), sat: +(sat / n).toFixed(4)}; }
// SHIP-3e: no auto exposure: one exposure (EXPO.v = look5 default) for every shot, nothing per shot
async function autoExpo() { EXPO.v = TOD?.exposure ?? LOOK5.exposure ?? 1; return null; }   // KRAKEN-1d: a ?tod preset brings its ONE exposure
// lit wood pixels (wood-material id mask, unoccluded): circular mean hue (deg), mean saturation, share with hue < 15 or > 340 (pink / red), pixel count; "lit" = max channel >= .12, saturation >= .06
function woodStats(w = 270, h = 480) { const d = frameCanvas(w, h), set = new Set(); for (const sh of ships) for (const g of [sh.full, sh.lod]) for (const q of g.children) if (q.userData.wood) set.add(q);
  const M = maskPixels(set, w, h); let n = 0, sx = 0, sy = 0, sat = 0, pink = 0, ls = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (M[((h - 1 - y) * w + x) * 4] < 128) continue; const f = (y * w + x) * 4, R = d[f] / 255, G = d[f + 1] / 255, B = d[f + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), dd = mx - mn; if (mx < .12 || dd / mx < .06) continue;
    let hu = mx === R ? ((G - B) / dd) % 6 : mx === G ? (B - R) / dd + 2 : (R - G) / dd + 4; hu = (hu * 60 + 360) % 360; n++; sx += Math.cos(hu * Math.PI / 180); sy += Math.sin(hu * Math.PI / 180); sat += dd / mx; ls += .299 * R + .587 * G + .114 * B; if (hu < 15 || hu > 340) pink++; }
  return n ? {hue: +((Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360).toFixed(1), sat: +(sat / n).toFixed(4), pink: +(pink / n).toFixed(4), px: n, luma: +(ls / n).toFixed(4)} : {hue: null, sat: null, pink: null, px: 0, luma: null}; }
// sea pixels only (id mask of the ocean mesh, ships / crew as occluders): mean HSV saturation + luma of the water; sky band above the horizon: luma std (land / buildings would show as structure)
function seaStats(w = 270, h = 480) { const d = frameCanvas(w, h), M = maskPixels(new Set([OC.mesh]), w, h, true); let n = 0, sat = 0, l = 0; const top = new Array(w).fill(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (M[((h - 1 - y) * w + x) * 4] < 128) continue; const f = (y * w + x) * 4, R = d[f] / 255, G = d[f + 1] / 255, B = d[f + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B); n++; sat += mx > 0 ? (mx - mn) / mx : 0; l += .299 * R + .587 * G + .114 * B; if (y < top[x]) top[x] = y; }
  const hz = top.filter(v => v < h).sort((a, b) => a - b), hy = hz.length ? hz[hz.length >> 1] : null; let sn = 0, s1 = 0, s2 = 0;
  // SHIP-3d: ship / mast / rigging / crew / rope pixels (id mask, dilated 2 px) are not sky: only the open sky band above the horizon is measured
  let SM = null; if (hy != null && hy > 12) { const set = meshesOf(ships.map(q => q.group)); ropeMesh && ropeMesh.traverse(o => o.isMesh && set.add(o)); SM = maskPixels(set, w, h); }
  const shipAt = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < w && yy >= 0 && yy < h && SM[((h - 1 - yy) * w + xx) * 4] >= 128) return true; } return false; };
  if (hy != null && hy > 12) for (let y = Math.max(0, hy - 30); y < hy - 3; y++) for (let x = 0; x < w; x++) { if (shipAt(x, y)) continue; const f = (y * w + x) * 4, g = (.299 * d[f] + .587 * d[f + 1] + .114 * d[f + 2]) / 255; sn++; s1 += g; s2 += g * g; }
  const mu = sn ? s1 / sn : 0; return {seaSat: n ? +(sat / n).toFixed(4) : null, seaLuma: n ? +(l / n).toFixed(4) : null, seaPx: n, horizonRow: hy, skyBandStd: sn ? +Math.sqrt(Math.max(0, s2 / sn - mu * mu)).toFixed(4) : null, skyHdrVisible: !!st.skyHdrVisible, skyBandPx: sn}; }
// ship pixels (id mask) of the frame just drawn: blocks of 15 px where >= 50 % of the pixels are ship and the mean luma < .03 = a black hull region; the ship mean luma
function shipDark(w = 270, h = 480) { const d = frameCanvas(w, h), M = maskPixels(meshesOf(ships.flatMap(q => [q.full, q.lod])), w, h), B = 15; let px = 0, ls = 0, blocks = 0, minBlock = 1;
  for (let by = 0; by + B <= h; by += B) for (let bx = 0; bx + B <= w; bx += B) { let n = 0, l = 0; for (let y = by; y < by + B; y++) for (let x = bx; x < bx + B; x++) { if (M[((h - 1 - y) * w + x) * 4] < 128) continue; const f = (y * w + x) * 4; n++; l += .299 * d[f] / 255 + .587 * d[f + 1] / 255 + .114 * d[f + 2] / 255; }
    px += n; ls += l; if (n >= B * B / 2) { const m = l / n; minBlock = Math.min(minBlock, m); if (m < .03) blocks++; } }
  return {blackBlocks: blocks, shipPx: px, shipLuma: px ? +(ls / px).toFixed(4) : null, minBlockLuma: +minBlock.toFixed(4)}; }
// mean luma of the sail pixels (life clip flicker gate)
function sailLuma(w = 270, h = 480) { const sails = new Set(); for (const sh of ships) for (const g of [sh.full, sh.lod]) for (const q of g.children) if (q.userData.sail) sails.add(q); const d = frameCanvas(w, h), M = maskPixels(sails, w, h); let n = 0, l = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (M[((h - 1 - y) * w + x) * 4] < 128) continue; const f = (y * w + x) * 4; n++; l += .299 * d[f] / 255 + .587 * d[f + 1] / 255 + .114 * d[f + 2] / 255; } return {px: n, luma: n ? +(l / n).toFixed(4) : null}; }
const ensure = async () => null, tuneGrade = null;   // SHIP-3e: kept as no-ops for scripts/v2/fleet.js (grade() / sat())
const FX = {
  shots: S.shots,
  async grade() { return {auto: false, sat: 1, note: 'SHIP-3e: no ship grade'}; },
  async sat(i, w, h) { await ensure(); const r = await measureSat(i, w, h); return {...r, grade: 1, id: S.shots[i].id, pass: r.crew != null && r.ship != null && r.crew > r.ship}; },
  stats: {layout: S.layout ?? 'spiralPetal', ships: ships.length, ropes: FL.ropes.length, r0: FL.r0, b: FL.b, armSpacing: FL.armSpacing, turns: FL.turns, rArmEnd: FL.rArmEnd, rOuter: FL.rOuter, gaps: FL.gaps, overlaps: (FL.overlaps ?? []).length,
    models: FL.models.join(''), clashes: FL.clashes, spokes: FL.spokes, deckGate: gate, deckY: models.map(m => ({key: m.key, deckY: +m.deckY.toFixed(2), freeEstimate: +m.dims.free.toFixed(2)})),
    perModel: models.map(m => ({id: m.id, key: m.key, trisFull: m.trisFull, trisLod: m.trisLod, lodRatio: +(m.trisLod / m.trisFull).toFixed(3), materials: m.full.children.length, deck: +m.dims.L.toFixed(2), beam: +m.dims.B.toFixed(2), overallL: +m.dims.overallL.toFixed(2)})),
    rbx: RB ? {preset: 'rbxlook', life: !!RB.life, lanterns: !!RB.lanterns, heroTex: RB.heroTex ? heroStat : false, heroSets: Object.fromEntries(Object.entries(heroTex).map(([k, v]) => [k, v ? v.set + (v.map ? '' : ' (no albedo)') : 'missing'])), pools: pools.length, lamps: lamps.length, flags: flags.length} : null, real: REAL, shipsKind: REAL ? 'polyhaven' : OLD ? 'roblox-ship1c' : 'roblox', sail: models.map(m => ({key: m.key, how: m.sailHow, groups: [...m.sailGroups.keys()].length})), tintFlag: {tint: TINT.col.join(''), flag: FLAGC.col.join(''), tintClashes: TINT.clashes.length, flagClashes: FLAGC.clashes.length, tints: new Set(TINT.col).size, flags: new Set(FLAGC.col).size}, shadows: SHAD, old: OLD, droppedTris: merge.dropped ?? 0, oceanTris: OC.triangles(), fft: st.fft ? {n: st.fft.n} : null, fftFallback: st.fftFallback ?? null, skyFallback: st.skyFallback, errors},
  cands: Object.fromEntries(Object.entries(CANDS).map(([k, v]) => [k, v.length])),
  // one candidate: gate + picture (w × h)
  async candidate(kind, k, w, h, t = 6) { await ensure(); const g = await candGate(kind, k, t); { const di = S.shots.findIndex(q => q.id === 'DECK'); await autoExpo(di); }
    size(w, h); await useLight('dusk', g.fog ?? null); OC.setSwirl({at: [0, 0], radius: 260, t0: 0, strength: .2}); OC.state.t = t;
    for (let pass = 0; pass < 2; pass++) { candCam(kind, k, w / h); placeShips(t, kind === 'F1' ? {lanterns: 'high', hullRefl: false, cheapRefl: true} : {}); }
    OC.update(t, camera); renderer.info.reset(); draw(w, h); return {...g, png: shot()}; },
  async render(i, w, h) { await ensure(); await autoExpo(i); size(w, h); await stage(i); renderer.info.reset(); const t0 = performance.now(); draw(w, h, S.shots[i].size, S.shots[i].focus);
    renderer.getContext().readPixels(0, 0, 1, 1, renderer.getContext().RGBA, renderer.getContext().UNSIGNED_BYTE, new Uint8Array(4)); return {ms: performance.now() - t0, tris: tris(), calls: renderer.info.render.calls}; },
  async png(i, w, h) { await ensure(); const ex = await autoExpo(i); size(w, h); await stage(i); renderer.info.reset(); draw(w, h, S.shots[i].size, S.shots[i].focus);
    const near = ships.filter(s => s.full.visible).map(s => s.i), look = {...frameStats(), expo: EXPO.v, ...(REAL ? seaStats() : {}), ...(REAL ? shipDark() : {}), light: S.shots[i].light, wood: REAL ? woodStats() : null, env: ENV.info};
    return {look, png: shot(), tris: tris(), near, picked: S.shots[i].picked ?? null, gate: S.shots[i].gate ?? null, cam: {p: camera.position.toArray(), fwd: camera.getWorldDirection(new T.Vector3()).toArray(), fov: camera.fov}}; },
  flight: {fps: FLT.fps, frames: Math.round(FLT.seconds * FLT.fps), async png(n, w, h) { await ensure(); size(w, h); const c = flightCam(n); await useLight(FLT.light, FLT.fog); OC.setSwirl(FLT.swirl ? {at: [0, 0], radius: 260, t0: 0, ...FLT.swirl} : null); OC.state.t = c.t;
    setPitchYaw(c.p, c.pitch, c.yaw, FLT.fov); placeShips(c.t, FLT); OC.update(c.t, camera); renderer.info.reset(); const t0 = performance.now(); draw(w, h); const png = shot(); return {png, ms: performance.now() - t0, tris: tris()}; }},
  // SHIP-2 life clip: the H4 framing fixed in the world (the hulls roll under it), 4 s, 60 fps, a slow 4 % push-in
  life: {fps: 60, frames: 240, async png(n, w, h) { await ensure(); { const hi = S.shots.findIndex(q => q.id === 'HERO34'); await autoExpo(hi); } size(w, h); const t = 6 + n / 60; await useLight('dusk'); OC.setSwirl({at: [0, 0], radius: 260, t0: 0, strength: .2}); OC.state.t = t;
    if (!lifeCam) { for (let pass = 0; pass < 2; pass++) { candCam('HERO34', 3, w / h); placeShips(6, {shadows: true}); } candCam('HERO34', 3, w / h); lifeCam = {p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov}; }
    const e = sm(n / 239), fw = new T.Vector3(0, 0, -1).applyQuaternion(lifeCam.q); camera.position.copy(lifeCam.p).addScaledVector(fw, .04 * hd.overallL * e); camera.quaternion.copy(lifeCam.q); camera.fov = lifeCam.fov; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    placeShips(t, {shadows: true}); OC.update(t, camera); renderer.info.reset(); const t0 = performance.now(); { const hs = S.shots.find(q => q.id === 'HERO34'); draw(w, h, hs.size, camera.position.distanceTo(new T.Vector3(...W(hero, 0, hL.deckY, 0)))); } const png = shot(), ms = performance.now() - t0, sail = REAL && n % 2 === 0 ? sailLuma() : null, lk = n % 24 === 0 ? {...frameStats(), ...(REAL ? shipDark() : {}), ...(REAL ? seaStats() : {})} : null; return {png, ms, tris: tris(), sail, lk, expo: EXPO.v}; }},
  // floating as rendered: hull waterline vs the sea under the hull centre, every ship (fleet gate; the maths version runs in fleet-prep.js)
  float(t) { placeShips(t); return ships.map(s => ({i: s.i, model: s.model, y: s.pose.y, sea: st.heightAt(s.at[0], s.at[1], t), pitch: s.pose.pitch, roll: s.pose.roll})); },
  OC, scene, ships, ready: !QS.has('kraken') && !QS.has('sea2'), tod: () => TOD && {name: TOD.name, slot: TOD.slot, exposure: TOD.exposure, ...(ENV.tod ?? {}), hdrSun: st.hdrSun ?? null},
};
// KRAKEN-1b (opt-in `?kraken`): the tentacle kit (parts/kraken.js) in this scene, on this look5 path (the same HDRI env, sun, exposure, post); engine/fixtures/fleet/kraken.js
if (QS.has('kraken')) { const {mountKraken} = await import('./kraken.js');
  FX.kraken = await mountKraken({T, scene, camera, OC, st, ships, hero, nb, hL, hd, W, candCam, placeShips, useLight, draw, size, shot, frameStats, meshDist, insideHull, renderer, base, SHAD, EXPO, ENV}); FX.ready = true; }
// SEA-2 (opt-in `?sea2`): UNDERWATER (parts/underwater.js) + WHIRLPOOL (parts/whirlpool.js, the ocean funnel + swirl preset) review shots for picture lock F10 / F11
if (QS.has('sea2')) { const {mountSea2} = await import('./sea2.js');
  FX.sea2 = await mountSea2({T, scene, camera, OC, st, ships, hero, nb, hL, hd, W, placeShips, useLight, draw, size, shot, frameStats, renderer, base, SHAD, EXPO, ENV, fleetP: P, ropeEnds, ropeHook: f => { ROPEK.fn = f; }, meshDist, insideHull, candCam}); FX.ready = true; }

FX.core = C;
return FX;
}
