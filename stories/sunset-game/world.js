// stories/sunset-game/world.js — "The Sunset Game" world (GIANT LOOK-DEV round 2): the BEAST VILLAGE world module (parts/village/world.js,
// unchanged) + the stone GIANT kit (parts/icegiant.js, one code path) + the SAME granite+snow surface (parts/granitesnow.js) on the titanCave
// mountain and the ridge, so the Giant reads as part of the range. Blue hour (look4 'blueHour'): the village is built with its NIGHT practicals
// (lit windows + lanterns = the WARM town) and snowed (ground, plaza, hillside → snow; roofs + ledges get the up-facing snow mask);
// the Giant is the COLD shape. Spec (all opt-in under spec.giant):
//   {scale, at, yaw, anim: idle|walk|flinch, t0, face: neutral|tired|kind, standIn (LOCAL CODE TESTS ONLY),
//    place: {at: [x, z], y, yaw, scale}  → explicit world placement (frame 0: computed by the look-dev script from the camera),
//    grip: {L, R, pole, curl} (model space) + gripPeaks: {r, h, sink} → two ridge peaks built under the Giant's hands,
//    ridge: [{at: [x, z], r, h, seed}] (world), avalanche: {sheets, ...} (model space), birds: {n, at, dir, span, size, seed}, iceBlocks: [{at, size, yaw}]}
// worldState keys: giantFace (neutral|tired|kind), giantYaw (degrees), giantAnim, giantT (hold the clip at this time: same pose across tiles).
import * as T from 'three';
import * as V from '../../parts/village/world.js';
import * as IG from '../../parts/icegiant.js';
import * as GS from '../../parts/granitesnow.js';
import * as VB from '../../parts/village/build.js';

export const LAYER = V.LAYER, isNight = V.isNight, hill = V.hill;
const blue = spec => spec.look4 === 'blueHour';
export const LOOK = spec => blue(spec) ? {fog: {color: '#3f5f88', near: 260, far: 3600, height: {amount: 0}}, envPreset: 'day', envIntensity: .4, cloudCover: .25} : V.LOOK(spec);
export const groundY = (x, z) => V.groundY(x, z);
let GI = null, BIRD = null;
const standInOf = spec => !!spec.giant?.standIn || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('standin') === '1');
// SUNSET fix round (opt-in spec.cc0Ground, non-blue-hour pages only = the spring plaza): the village's cobble + grass materials become the CC0 sets
// (assets/realism.json `cobblestone`, `city_grass`; Poly Haven 1k maps from renders/cache/assets). A missing map is a hard error naming the asset id.
let CC0 = null;
async function loadCC0(base, sets) { const man = await (await fetch(new URL('renders/cache/assets/manifest.json', base))).json(), L = new T.TextureLoader(), out = {};
  for (const [key, slot] of Object.entries(sets)) { const e = man.materials?.[slot.set]; if (!e) throw Error(`sunset world: CC0 set ${slot.set} missing from the asset manifest (run scripts/v2/fetch-assets.py)`);
    const tex = async (f, srgb) => { const u = new URL(`renders/cache/assets/${e.id}/${f}`, base).href; let t; try { t = await L.loadAsync(u); } catch { throw Error(`sunset world: missing asset ${e.id} (${f})`); }
      t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; return t; };
    const [map, normalMap, roughnessMap] = await Promise.all([tex(e.maps.albedo, true), tex(e.maps.normal, false), tex(e.maps.rough, false)]);
    out[key] = {e, map, normalMap, roughnessMap, tile: slot.tile ?? 4, tint: slot.tint ?? '#ffffff'}; }
  return out; }
export async function preload(base, ctx) { if (ctx.spec?.cc0Ground && !blue(ctx.spec)) CC0 = await loadCC0(base, ctx.spec.cc0Ground); await V.preload(base, ctx); await IG.loadHull(); GI = await IG.preloadIceGiant(base, undefined, {standIn: standInOf(ctx.spec ?? {})}); GI.RoundedBox = (await import('three/addons/geometries/RoundedBoxGeometry.js')).RoundedBoxGeometry;
  const rb = ctx.spec?.giant?.birds?.rig; if (rb) { BIRD = {BK: await import('../../engine/beast.js'), P: await (await fetch(new URL(`beasts/${rb.preset}.json`, base))).json()}; } }   // look-dev 3 opt-in: birds on the beast kit BIRD rig

// pure: the ridge line (world y) a camera at height cy sees at distance d for a ridge of height h at distance dr (straight-line occlusion)
export const apparentRidge = (cy, h, dr, d) => cy + (h - cy) * d / dr;

function graniteOn(mesh, mat) { mesh.material = mat; mesh.userData.granite = true; if (mesh.geometry.attributes.color) mesh.geometry.deleteAttribute('color'); }
const SNOW_KEYS = /^(grass|cobble|path|dirt|sand|ground)/;
function snowVillage(root, M) {   // ground → snow; hillside → snow; every lit surface gets the up-facing snow mask (roofs, ledges, props)
  const snowM = M.std('snow', '#eef3fa', {hero: true}); snowM.roughness = .75; snowM.userData = {...snowM.userData, live: true, snowGround: true};
  const swapped = new Set();
  root.traverse(o => { if (!o.isMesh) return; const ms = [].concat(o.material);
    if (o.name === 'outerGround' || o.name === 'hillside') { o.material = snowM; return; }
    const nm = ms.map(m => { if (!m) return m; if (SNOW_KEYS.test(m.userData?.vkey ?? '')) return snowM; if (m.isMeshBasicMaterial || m.isShaderMaterial || m.isPointsMaterial || m.userData?.window || m.transparent) return m;
      if (!swapped.has(m)) { GS.addSnow(m, {from: .55, to: .8, breakup: .4, amount: .92, scale: .35}); swapped.add(m); } return m; });
    o.material = Array.isArray(o.material) ? nm : nm[0]; });
  return snowM; }

// BIRDS: a small dark flock crossing in front of the Giant (scale cue). Stateless in t: bird i = closed form of (i, t). One merged mesh.
function createBirds({n = 9, at, dir = [1, 0, 0], span = 60, size = 2.6, seed = 3, speed = 9, period = 1.1, color = '#0d1119'}) {
  const R = IG.rng(seed), B = Array.from({length: n}, (_, i) => ({o: [(R() - .5) * span, (R() - .5) * span * .25, (R() - .5) * span * .3], ph: R(), s: size * (.75 + .5 * R())}));
  const geo = new T.BufferGeometry(), pos = new Float32Array(n * 4 * 3 * 3); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({color, side: T.DoubleSide, fog: true})); m.name = 'birds'; m.frustumCulled = false; m.userData.live = true;
  const d = new T.Vector3(...dir).normalize(), up = new T.Vector3(0, 1, 0), side = new T.Vector3().crossVectors(up, d).normalize(), c = new T.Vector3(...at);
  function update(t) { let k = 0; const put = v => { pos[k++] = v.x; pos[k++] = v.y; pos[k++] = v.z; };
    for (const b of B) { const p = c.clone().add(new T.Vector3(...b.o)).addScaledVector(d, t * speed), f = Math.sin((t / period + b.ph) * Math.PI * 2), s = b.s, tip = .55 * f;
      const body = p.clone(), nose = p.clone().addScaledVector(d, s * .35), tail = p.clone().addScaledVector(d, -s * .3);
      for (const sd of [1, -1]) { const mid = p.clone().addScaledVector(side, sd * s * .5).addScaledVector(up, s * tip * .5), wt = p.clone().addScaledVector(side, sd * s).addScaledVector(up, s * tip).addScaledVector(d, -s * .15);
        put(nose); put(tail); put(mid); put(mid); put(wt); put(body.clone().addScaledVector(d, -s * .05)); } }
    geo.attributes.position.needsUpdate = true; geo.computeBoundingSphere(); }
  const tips = () => B.map((_, i) => [4, 10].map(j => new T.Vector3().fromArray(pos, (i * 12 + j) * 3)));   // look-dev M7: each bird's two wing tips (world)
  return {mesh: m, update, tips}; }

// look-dev 3: scale three's fog on one material (chains its own onBeforeCompile; distinct program key)
function fogScale(m, k) { const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', T.ShaderChunk.fog_fragment.replace('mix( gl_FragColor.rgb, fogColor, fogFactor )', `mix( gl_FragColor.rgb, fogColor, fogFactor * ${k.toFixed(3)} )`)); };
  m.customProgramCacheKey = () => (key ? key() : '') + '|fogK' + k; m.needsUpdate = true; }

// RIG BIRDS (look-dev 3, opt-in birds.rig {preset, strip glow}): 5-7 real birds on the beast kit BIRD rig (engine/beast.js, preset data from
// beasts/), wings spread in a slow glide-flap, a calm slate (their glow parts stripped: background birds, no beast seams), crossing in front of
// the Giant's chest. Stateless in t: bird i = sampleBeast(fly, t + phase) placed on a closed-form path. Wing tips exposed for the M7 read.
function createRigBirds({n = 6, at, dir = [1, 0, 0], span = 40, rise = 8, size = 5, seed = 3, speed = 6, rig}, chest = null) {
  const {BK, P: P0} = BIRD, P = {...P0, parts: P0.parts.filter(p => !p.glow), colors: {...P0.colors, ...(rig.colors ?? {})}};
  const geo = BK.buildGeometry(P, 'low'), nv = geo.pos.length / 3, R = IG.rng(seed);
  const span0 = (() => { const s0 = BK.sampleBeast(P, [{t: 0, state: 'fly'}], 3, {geo}), w = BK.worldVerts(s0, geo); let a = Infinity, b = -Infinity; for (let i = 0; i < nv; i++) { a = Math.min(a, w[3 * i]); b = Math.max(b, w[3 * i]); } return b - a; })();
  const d = new T.Vector3(...dir).normalize(), up = new T.Vector3(0, 1, 0), side = new T.Vector3().crossVectors(up, d).normalize(), c = new T.Vector3(...(at ?? chest));
  const B = Array.from({length: n}, (_, i) => ({o: new T.Vector3().addScaledVector(d, (i / Math.max(1, n - 1) - .5) * span + (R() - .5) * span * .15).addScaledVector(up, (R() - .5) * rise).addScaledVector(side, (R() - .5) * span * .3), ph: R() * 3, k: size / span0 * (.85 + .3 * R())}));
  const pos = new Float32Array(n * nv * 3), col = new Float32Array(n * nv * 3); for (let i = 0; i < n; i++) col.set(geo.col, i * nv * 3);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
  const m = new T.Mesh(g, new T.MeshStandardMaterial({vertexColors: true, flatShading: true, roughness: .85, metalness: 0, side: T.DoubleSide})); m.name = 'birds'; m.frustumCulled = false; m.userData.live = true;
  const yaw = Math.atan2(d.x, d.z), cy = Math.cos(yaw), sy = Math.sin(yaw), tips = B.map(() => [new T.Vector3(), new T.Vector3()]);
  function update(t) { B.forEach((b, i) => { const s0 = BK.sampleBeast(P, [{t: 0, state: 'fly'}], 3 + b.ph + t, {geo}), w = BK.worldVerts(s0, geo), r = s0.root.p, p = c.clone().add(b.o).addScaledVector(d, t * speed);
      let lo = Infinity, hi = -Infinity; for (let k = 0; k < nv; k++) { const x = (w[3 * k] - r[0]) * b.k, y = (w[3 * k + 1] - r[1]) * b.k, z = (w[3 * k + 2] - r[2]) * b.k, X = cy * x + sy * z, Z = -sy * x + cy * z, o = (i * nv + k) * 3;
        pos[o] = p.x + X; pos[o + 1] = p.y + y; pos[o + 2] = p.z + Z; if (x < lo) { lo = x; tips[i][0].set(pos[o], pos[o + 1], pos[o + 2]); } if (x > hi) { hi = x; tips[i][1].set(pos[o], pos[o + 1], pos[o + 2]); } } });
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
  return {mesh: m, update, tips: () => tips}; }

let FROST = null;   // frost blotches + rime (canvas, seeded): white where frosted, clear elsewhere (alpha follows)
function frostTexture() { if (FROST || typeof document === 'undefined') return FROST; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = IG.rng(17);
  x.fillStyle = 'rgba(214,235,248,1)'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 170; i++) { const px = R() * 256, py = R() * 256, r = 6 + 34 * R() * R(), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(255,255,255,${.35 + .5 * R()})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
  for (let i = 0; i < 60; i++) { const px = R() * 256, py = R() * 256, r = 10 + 30 * R(), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(150,190,220,.5)'); g.addColorStop(1, 'rgba(150,190,220,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
  FROST = new T.CanvasTexture(c); FROST.colorSpace = T.SRGBColorSpace; FROST.wrapS = FROST.wrapT = T.RepeatWrapping; return FROST; }
// ICE BLOCK: chunky bevelled frosted ice (clear face-on so the kid's face reads, frosted white at grazing angles + edges), a snow drift at the base
function iceBlock(M, {at, size = [3.8, 6.6, 3.0], yaw = 0, seed = 1, bevel = .17, bubbles = 0, edge = null}, RoundedBox) {   // look-dev 3 opt-ins: bevel (x min size), bubbles (count), edge {pow, k} whiter frosted edges
  const grp = new T.Group(); grp.name = 'iceBlock'; const R = IG.rng(seed);
  const g = new RoundedBox(...size, 3, Math.min(...size) * bevel), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * (1 + .05 * Math.sin(y * 1.3 + seed)), y, p.getZ(i) * (1 + .05 * Math.cos(y * 1.1 + seed))); } g.computeVertexNormals();
  const m = new T.MeshPhysicalMaterial({color: '#d6ebf8', map: frostTexture(), roughness: .42, metalness: 0, transparent: true, opacity: .46, clearcoat: 1, clearcoatRoughness: .25, envMapIntensity: 1.4, depthWrite: false, side: T.FrontSide, emissive: '#16324f', emissiveIntensity: .25});
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <output_fragment>', '#include <output_fragment>').replace('#include <opaque_fragment>', `{ float fr = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2); ${edge ? `fr = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), ${edge.pow.toFixed(2)});` : ''} outgoingLight = mix(outgoingLight, vec3(.86, .93, 1.) * max(${edge ? '.7' : '.35'}, dot(outgoingLight, vec3(.4))) * 1.4, fr * ${edge ? edge.k.toFixed(2) : '.8'}); diffuseColor.a = mix(diffuseColor.a * (.6 + .9 * smoothstep(.86, 1., dot(diffuseColor.rgb, vec3(.333)))), .92, fr); }
#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'iceBlock2' + (edge ? '|' + edge.pow + '|' + edge.k : ''); m.name = 'iceBlockFrost';
  const outer = new T.Mesh(g, m); outer.name = 'iceBlockIce'; outer.renderOrder = 5; outer.position.y = size[1] / 2 - .1;
  const dg = new T.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), dp = dg.attributes.position;   // drift: lumpy, irregular radius, piled against the block
  for (let i = 0; i < dp.count; i++) { const x = dp.getX(i), y = dp.getY(i), z = dp.getZ(i), a = Math.atan2(z, x), rr = 1 + .22 * Math.sin(a * 3 + seed) + .12 * Math.sin(a * 7 + 2 * seed); dp.setXYZ(i, x * size[0] * .78 * rr, y * (.9 + .5 * Math.max(0, Math.sin(a * 2 + seed))), z * size[2] * .85 * rr); }
  dg.computeVertexNormals(); const drift = new T.Mesh(dg, M.std('snow', '#f1f5fb', {hero: true})); drift.name = 'iceDrift';
  grp.add(outer, drift);
  if (bubbles) { const bm = new T.MeshBasicMaterial({color: '#f4f9ff', transparent: true, opacity: .55, depthWrite: false}), RB = IG.rng(seed * 13 + 5);   // trapped air: small white bubbles inside the ice
    for (let i = 0; i < bubbles; i++) { const r = .04 + .11 * RB() * RB(), b = new T.Mesh(new T.SphereGeometry(r, 8, 6), bm); b.name = 'iceBubble'; b.renderOrder = 4; b.position.set((RB() - .5) * size[0] * .8, .2 + RB() * size[1] * .85, (RB() - .5) * size[2] * .8); grp.add(b); } } grp.position.set(at[0], at[1] - .05, at[2]); grp.rotation.y = yaw * Math.PI / 180 + (R() - .5) * .1;
  grp.traverse(o => { o.userData.live = true; }); return grp; }

export function build(scene, ctx) {
  const {spec, M} = ctx, G = spec.giant ?? {}, B = blue(spec), standIn = standInOf(spec);
  const w = V.build(scene, B ? {...ctx, spec: {...spec, look: 'sunset-night-practicals'}} : ctx), L = w.village.data, mtn = L.mountain;   // blue hour: the village's night practicals (lit windows, lanterns)
  const village = scene.children.find(o => /^village:/.test(o.name)); if (B && village) snowVillage(village, M);
  if (CC0 && !B && village) {   // SUNSET fix round (opt-in): CC0 cobblestone + grass on the spring plaza (world-planar uv: x, z / tile)
    const made = {}; const matOf = k => made[k] ??= (() => { const c = CC0[k]; for (const tx of [c.map, c.normalMap, c.roughnessMap]) tx.repeat.set(1 / c.tile, 1 / c.tile);
      const m = new T.MeshStandardMaterial({color: c.tint, map: c.map, normalMap: c.normalMap, roughnessMap: c.roughnessMap, roughness: 1, metalness: 0}); m.userData = {vkey: k, source: 'cc0:' + c.e.id, cc0: true}; return m; })();
    village.traverse(o => { if (!o.isMesh || !o.geometry?.attributes?.position) return; const ms = [].concat(o.material), key = o.name === 'outerGround' ? 'grass' : ms.map(m => m?.userData?.vkey).find(k => CC0[k]); if (!key || !CC0[key] || ms.length > 1) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), p = g.attributes.position, uv = new Float32Array(p.count * 2), v = new T.Vector3(); o.updateMatrixWorld(true);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); uv[2 * i] = v.x; uv[2 * i + 1] = v.z; }
      g.setAttribute('uv', new T.BufferAttribute(uv, 2)); o.geometry = g; o.material = matOf(key); o.userData.live = true; }); }
  if (G.locationMountain && mtn && village) { const lm = village.children.find(o => o.name === 'titanMountain'); if (!lm) throw Error('sunset world: no location titanMountain to move');   // opt-in: the location's mountain moved INTO the ridge line
    const k = G.locationMountain.h / mtn.h; lm.position.set(G.locationMountain.at[0], 0, G.locationMountain.at[1]); lm.scale.setScalar(k); }
  // the stone giant: placed, posed (grip), then the mountains take the SAME granite+snow at the same world texel size
  const g = IG.buildIceGiant(G.pose ? {...GI, P: {...GI.P, pose: {...GI.P.pose, ...G.pose}}} : GI, {M}), root = new T.Group(); root.name = 'sunsetGiant'; root.add(g.root);
  let scale = G.place?.scale ?? G.scale ?? 1;
  if (G.place) { root.position.set(G.place.at[0], G.place.y ?? 0, G.place.at[1]); root.rotation.y = (G.place.yaw ?? 0) * Math.PI / 180; }
  else { root.position.set(...(G.at ?? [0, 0, 0])); root.position.y -= g.bind.minY * scale; root.rotation.y = (G.yaw ?? 0) * Math.PI / 180; }
  g.root.scale.setScalar(scale); scene.add(root);
  const st = {face: G.face ?? 'neutral', anim: G.anim ?? 'idle', yaw: null, t: 0};
  g.setState({anim: st.anim, t: G.t0 ?? 0, face: st.face, grip: G.grip ?? null}); root.updateMatrixWorld(true);
  if (G.place?.aimEyesAt) { const e = g.eyeWorld(), a = G.place.aimEyesAt, have = Math.atan2(e.x - root.position.x, e.z - root.position.z), want = Math.atan2(a[0] - root.position.x, a[1] - root.position.z);   // the idle clip twists the head: turn the whole giant so its EYES face the target
    root.rotation.y += want - have; root.updateMatrixWorld(true); g.setState({anim: st.anim, t: G.t0 ?? 0, face: st.face, grip: G.grip ?? null}); }
  const texel = g.P.stone.scale / scale, rockOpts = {tex: GI.tex, standIn, rock: g.P.stone.rock, crevice: g.P.stone.crevice, scale: texel, snowFrom: .5, snowTo: .72, breakup: .45, bump: 1, strata: .6, sparkle: .8, flat: true};
  const mountainM = GS.graniteSnowMaterial(rockOpts);
  const kit = VB.createKit({M, night: false, look4: ctx.look4, dusk: false}), ridge = [];
  for (const [i, r] of (G.ridge ?? []).entries()) { const m = VB.titanMountain(kit, {at: [r.at[0], r.y ?? 0, r.at[1]], r: r.r, h: r.h, seed: r.seed ?? 20 + i, cave: false, rotY: r.rotY ?? 0}); m.name = 'ridgeMountain'; scene.add(m); ridge.push(m); }
  const gripPeaks = []; if (G.gripPeaks && G.grip) for (const side of ['L', 'R']) { const h = g.handWorld(side), P2 = G.gripPeaks, top = h.y + P2.sink * scale, m = VB.titanMountain(kit, {at: [h.x + (P2.dx ?? 0) * (side === 'L' ? 1 : -1), 0, h.z], r: P2.r, h: top, seed: side === 'L' ? 71 : 72, cave: false}); m.name = 'gripPeak'; scene.add(m); gripPeaks.push(m); }
  const mountains = []; scene.traverse(o => { if (o.name === 'mountain' && o.isMesh) { graniteOn(o, mountainM); o.userData.snowy = true; mountains.push(o); } }); if (!mountains.length) throw Error('sunset world: no titan mountain to granite');
  if (G.fog === false) root.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.fog = false; });
  if (B) { for (const m of mountains) m.material.fog = true; }   // blue haze grows with distance on the range + the giant (fog on)
  if (G.fogK != null) { const seen = new Set(); root.traverse(o => { for (const m of [].concat(o.material ?? [])) if (m && !seen.has(m)) { seen.add(m); fogScale(m, G.fogK); } }); }   // look-dev 3 opt-in: the haze on the Giant x fogK
  if (G.faceLight) { const FL = G.faceLight, hp = g.bones.head.getWorldPosition(new T.Vector3()), D2 = Math.PI / 180, az = (FL.az ?? 0) * D2, el = (FL.el ?? 45) * D2, tgt = new T.Object3D(); tgt.position.copy(hp); scene.add(tgt);   // look-dev 3 opt-in: B faces: a cool KEY from above (el deg) in front + a FILL (fill x key) low from the other side, world-fixed
    const key = new T.DirectionalLight(FL.color ?? '#d6e6ff', FL.i ?? 2); key.position.copy(hp).add(new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(200)); key.target = tgt; key.name = 'giantFaceKey';
    const fill = new T.DirectionalLight(FL.color ?? '#d6e6ff', (FL.i ?? 2) * (FL.fill ?? .3)); fill.position.copy(hp).add(new T.Vector3(-Math.sin(az + .9), .25, Math.cos(az + .9)).multiplyScalar(200)); fill.target = tgt; fill.name = 'giantFaceFill'; scene.add(key, fill); }
  if (G.skyGlow) { const hp = g.bones.head.getWorldPosition(new T.Vector3()); scene.userData.skyGlowAt = hp.add(new T.Vector3(0, (G.skyGlow.up ?? 0) * scale, 0)); }   // engine/cinelook spec.skyGlow centres its sky band here
  const av = G.avalanche ? IG.createAvalanche(g, {stateless: true, ...G.avalanche}) : null; if (av) g.root.add(av.group);
  const chestAt = G.birds?.chestRay ? (() => { const cr = G.birds.chestRay, ch = g.bones.chest.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, (cr.up ?? 0) * scale, 0)), f = new T.Vector3(...cr.from); return f.clone().add(ch.sub(f).normalize().multiplyScalar(cr.d)).toArray(); })() : null;   // birds placed on the camera -> chest ray
  const birds = G.birds ? (G.birds.rig ? createRigBirds(G.birds, chestAt) : createBirds(G.birds)) : null; if (birds) scene.add(birds.mesh);
  const blocks = (G.iceBlocks ?? []).map((b, i) => { const m = iceBlock(M, {seed: i + 1, ...b}, GI.RoundedBox); scene.add(m); return m; });
  const pose = t => { st.t = t; const tt = st.hold ?? (G.t0 ?? 0) + t; if (st.yaw !== null) root.rotation.y = st.yaw * Math.PI / 180; g.setState({anim: st.anim, t: tt, face: st.face, grip: G.grip ?? null}); av?.update(tt); birds?.update(t); };
  const api = {giant: g, root, scale, blocks, mountains, ridge, gripPeaks, bind: g.bind, standIn: g.standIn || standIn, texel, birdTips: () => birds?.tips() ?? null};
  if (typeof window !== 'undefined') window.__sunset = api;
  return {...w, sunset: api,
    update(t) { w.update?.(t); pose(t); },
    setState(k, v) { if (k === 'giantFace' && v != null) st.face = v; else if (k === 'giantYaw' && v != null) st.yaw = +v; else if (k === 'giantAnim' && v != null) st.anim = v; else if (k === 'giantT') st.hold = v == null ? null : +v; else return; pose(st.t); } };
}
