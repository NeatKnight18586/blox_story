// engine/fixtures/lastfloor/hookworld.js — HOOK-WORLD look-dev glue (THE LAST FLOOR): the Roots town candidates + the new cloud tiers + the new grass/mud, all seen
// from the ROW-1 camera (THE LADDER WIDE) built with the SHOT KIT (engine/shotkit.js: DRONE_WIDE + anchor framing, the beanie hero = the foreground anchor, the
// deoccluder). Kits: parts/beanstalk.js (LOCKED v3 tangle, `clouds: 'volume'` = parts/cloudvol.js), parts/meadow.js (`look: 'real'`: CC0 glTF grass clumps),
// parts/roots.js (CC0 mud patch at the base), parts/townkit.js + engine/roblox.js robloxProp (Creator Store towns UNTOUCHED, native studs), the RED BEAR BEANIE
// hero through the golden hero path WITH the Face Pack (as RIG-3). Light = ONE HDRI (slot sky_lastfloor) + ONE sun (the HDRI's own) + ONE exposure + look5 post;
// the clouds' ambient is measured from the same HDRI (upper hemisphere / horizon band means), never set per tile.
// Tiles: W1–W6 = the row-1 ladder wide with town candidate 1–6 (?towns=id,id,…), W7 = the row-3 rise mid-frame (just below the Mist tier, looking up), W8 = a
// ground-level detail of the grass + mud at the hero's feet, W9 = the RIG-3 T2 camera with the new look (the sheet puts the RIG-3 T2 still beside it).
// ?dev = local smoke test ONLY (procedural stand-ins for missing CC0 / Roblox files; never on the farm, never on a sheet). ?clouds=soft|volume (default volume).
// window.__hookworld = {ready, errors, info, tiles, titles, render(id, w, h)}
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createPost} from '../../lookv3.js';
import {LOOK5, plastic5} from '../../look5.js';
import {buildActor} from '../../actors.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6, facePack6, setFace6} from '../../../avatar-style/faces6.js';
import {attachCandidateHead} from '../../cand5.js';
import {solveShot, heightFrac, partBox, movePose, deocclude} from '../../shotkit.js';
import {project} from '../../cine.js';
import {loadItem, robloxProp} from '../../roblox.js';
import {createStalk, stalkJoints, stalkStill, STALK} from '../../../parts/beanstalk.js';
import {CLOUDVOL, CLOUDDECK, cloudClearance, cloudEnvelope, setDeckAxis, setDeckAerial, deckSlab, deckShadowProxy, deckOpacityMap, setDeckGap, setDeckFill} from '../../../parts/cloudvol.js';
import {installAerial, AERIAL, aerialT, aerialKept, tierHaze, TIERHAZE_DRESS, TIERHAZE_BOARD} from '../../aerial.js';
import {createHorizon, HORIZON} from '../../../parts/horizon.js';
import {GROUND_LOOKS, meadowReal, horizonGreen, applyGroundLook} from '../../../parts/groundgreen.js';
import {lookUpFrame} from '../../shotkit.js';
import {radiusAt} from '../../../parts/kraken.js';
import {createMeadow} from '../../../parts/meadow.js';
import {createMud, ROOTS_WET} from '../../../parts/roots.js';
import {measureTown, placeTown, townClear} from '../../../parts/townkit.js';

const base = new URL('../../../', import.meta.url), errors = [], info = {}, D = Math.PI / 180, Q = new URLSearchParams(location.search), DEV = Q.has('dev');
const fetchJson = async p => { const r = await fetch(new URL(p, base)); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 9 / 16, .3, 20000), post = createPost(renderer);
const HW2 = Q.get('set') === 'hw2';   // HOOK-WORLD-2 (owner 2026-12-10, the five scale rules): tiles H1–H6, aerial haze, cloud decks, far horizon, wet mud, look-up ladder wide
const HP = Q.get('set') === 'hp';
const SETS = Q.get('set') === 'sets';   // W-SETS (stories/last-floor/PROMPT-SETS.md): the HW3 world + the tier decks / sets tiles (engine/fixtures/lastfloor/sets.js, block near the end)   // HOOK PREVIS (rows 1–3, stories/last-floor/hook-shots.json): the HW3 world + tiles from the shot plan (block near the end)
const SETS2 = SETS && Q.has('w2');   // W-SETS 2 (stories/last-floor/PROMPT-SETS2.md, opt-in &w2=1): islands, light by rank (the tier haze slabs), buildings on the stalk (sets2.js)
const HW3 = Q.get('set') === 'hw3' || HP || SETS, HWX = HW2 || HW3;
const DRESSQ = (HP || SETS) && Q.has('dress'), BOARDQ = DRESSQ && Q.has('board');   // BOARDQ: the BOARD REEL quick dressing fixes (opt-in &board=1, engine/fixtures/lastfloor/boardfix.js)
   // WORLD DRESSING (opt-in &dress=1, engine/fixtures/lastfloor/dress.js): the reel pages made into lived-in places   // HOOK-WORLD-3 (owner 2026-12-10 after HW2): the HW2 world + the clearer sky + the near-clear haze preset; tiles R1a–R1c, R1n, R3a, R3b
const EXPO = 1.0, CLOUDS = Q.get('clouds') ?? (HWX ? 'decks' : 'volume');
// DEV stand-ins (local smoke test only): a canvas noise texture
const devTex = (c0, c1, seed = 1) => { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S); let s = seed * 9301;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647, A = new T.Color(c0), B = new T.Color(c1), t = new T.Color();
  for (let i = 0; i < S * S; i++) { t.copy(A).lerp(B, r()); im.data.set([t.r * 255, t.g * 255, t.b * 255, 255], i * 4); } x.putImageData(im, 0, 0); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; return tx; };
const devNormal = () => { const d = new T.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); d.needsUpdate = true; return d; };


// ---- the CC0 cache: HDRI, bark, ground (as RIG-1)
const man = await fetchJson('renders/cache/assets/manifest.json').catch(e => { errors.push('CC0 manifest missing: ' + e.message); return null; });
const texL = new T.TextureLoader(), mapsOf = async slot => { const m = man?.materials?.[slot]; if (!m) { if (DEV) return devMaps(slot); errors.push('CC0 material missing: realism.json slot ' + slot); return null; }
  const out = {}; for (const [k, f] of Object.entries(m.maps)) { const t = await texL.loadAsync(new URL(`renders/cache/assets/${m.id}/${f}`, base).href); if (k === 'albedo') t.colorSpace = T.SRGBColorSpace; out[k] = t; }
  info[slot] = m.id; return out; };
const SUN = {dir: new T.Vector3(.5, .7, .4).normalize(), az0: 0, el: 40, I: 3.2, color: '#fff4e6'};
// HOOK-WORLD-2: the aerial haze colours, MEASURED from the one HDRI: the mean radiance of the band e0..e1 degrees above the horizon (sun texels left out)
const HZ = {lo: null, hi: null};
function band(Dd, w, hh, ch, f, e0, e1) { let s = [0, 0, 0], n = 0; for (let y = 0; y < hh; y++) { const e = (.5 - (y + .5) / hh) * 180; if (e < e0 || e > e1) continue;
  for (let x = 0; x < w; x += 2) { const o = (y * w + x) * ch, r = f(Dd[o]), g = f(Dd[o + 1]), b = f(Dd[o + 2]); if (r + g + b > 30) continue; s[0] += r; s[1] += g; s[2] += b; n++; } }
  return new T.Color().setRGB(s[0] / n, s[1] / n, s[2] / n, T.LinearSRGBColorSpace); }
let envTex = null, skyTex = null; const SKYAMB = {top: new T.Vector3(.4, .5, .65), bot: new T.Vector3(.2, .2, .2)};
function devMaps(slot) { const C = {stalk_bark: ['#5a4a30', '#8a7a50'], lastfloor_meadow: ['#4d6a2c', '#7f9a4a'], lastfloor_mud: ['#4a3a2a', '#7a6248']}[slot] ?? ['#777', '#999'];
  info[slot] = 'DEV stand-in'; return {albedo: devTex(C[0], C[1], slot.length), normal: devNormal(), rough: null}; }
const SKYSLOT = HW3 ? 'sky_lastfloor_clear' : 'sky_lastfloor';   // HW3: a clearer-sky CC0 HDRI (few clouds of its own: the decks are the clouds)
{ const h = man?.hdri?.[SKYSLOT];
  if (!h) errors.push('CC0 HDRI missing: realism.json slot ' + SKYSLOT);
  else { const tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL(`renders/cache/assets/${h.id}/${h.file}`, base).href), im = tx.image, w = im.width, hh = im.height, ch = im.data.length / (w * hh), Dd = im.data;
    const f = v => T.DataUtils.fromHalfFloat(v), g = v => T.DataUtils.toHalfFloat(v); let best = -1, bx = 0, by = 0;
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * ch, l = f(Dd[o]) + f(Dd[o + 1]) + f(Dd[o + 2]); if (l > best) { best = l; bx = x; by = y; } }
    for (let i = 0; i < Dd.length; i++) if ((i % ch) < 3 && f(Dd[i]) > 12) Dd[i] = g(12);
    // the clouds' sky ambient, MEASURED from this HDRI: the cosine-weighted mean radiance of the upper hemisphere (sun pixels > 10 left out) = what a cloud top sees
    { let s = [0, 0, 0], wsum = 0; for (let y = 0; y < hh / 2; y++) { const e = (.5 - (y + .5) / hh) * Math.PI, wgt = Math.sin(e) * Math.cos(e); for (let x = 0; x < w; x += 2) { const o = (y * w + x) * ch, r = f(Dd[o]), gg = f(Dd[o + 1]), b = f(Dd[o + 2]); if (r + gg + b > 30) continue; s[0] += r * wgt; s[1] += gg * wgt; s[2] += b * wgt; wsum += wgt; } }
      SKYAMB.top.set(s[0] / wsum, s[1] / wsum, s[2] / wsum); }
    HZ.lo = band(Dd, w, hh, ch, f, 0.5, 4); HZ.hi = band(Dd, w, hh, ch, f, 14, 28);
    tx.needsUpdate = true; tx.mapping = T.EquirectangularReflectionMapping; skyTex = tx;
    const u = (bx + .5) / w, el = (.5 - (by + .5) / hh) * 180, phi = (u - .5) * 2 * Math.PI;
    SUN.el = Math.max(8, el); SUN.az0 = phi; info.hdri = {id: h.id, sunU: +u.toFixed(3), sunEl: +el.toFixed(1), peak: +(best / 3).toFixed(1)};
    envTex = new T.PMREMGenerator(renderer).fromEquirectangular(tx).texture; } }
if (!skyTex && DEV) { const W2 = 256, H2 = 128, a = new Float32Array(W2 * H2 * 4); for (let y = 0; y < H2; y++) { const e = .5 - (y + .5) / H2; for (let x = 0; x < W2; x++) { const o = (y * W2 + x) * 4, k = Math.max(0, e);
    a.set(e > 0 ? [.35 + .5 * (1 - k), .5 + .45 * (1 - k), .9, 1] : [.25, .27, .22, 1], o); } } const dt = new T.DataTexture(a, W2, H2, T.RGBAFormat, T.FloatType); dt.mapping = T.EquirectangularReflectionMapping; dt.needsUpdate = true;
  skyTex = dt; envTex = new T.PMREMGenerator(renderer).fromEquirectangular(dt).texture; SUN.az0 = .6; SUN.el = 48; SKYAMB.top.set(.55, .68, .9); HZ.lo = band(a, W2, H2, 4, v => v, .5, 4); HZ.hi = band(a, W2, H2, 4, v => v, 14, 28); }
scene.environment = envTex; scene.background = skyTex;
const AERPRESET = (HP || SETS) && Q.get('haze') ? Q.get('haze') : HW3 ? 'lastfloor3' : 'lastfloor';   // HP: &haze=lastfloor3c on the row-3 page (rows 1–2 keep lastfloor3 = R1a)
const aerial = HWX && HZ.lo ? installAerial(T, scene, {preset: AERPRESET, lo: AERIAL[AERPRESET]?.band === 'hi' ? HZ.hi : HZ.lo, hi: HZ.hi, ...(SETS2 ? {local: tierHaze(HZ.lo, DRESSQ ? (BOARDQ ? TIERHAZE_BOARD : TIERHAZE_DRESS) : undefined)} : {})}) : null;   // band 'hi' = the colour lab's test (c) preset only   // ONE haze model for every H / R tile (engine/aerial.js)
if (HWX && !aerial) errors.push('aerial haze: no HDRI to measure the haze colours from');
if (aerial) info.aerial = {preset: AERPRESET, ...aerial.P, lo: aerial.lo.toArray().map(v => +v.toFixed(3)), hi: aerial.hi.toArray().map(v => +v.toFixed(3))};
function hdriDir(phi, elDeg) { const e = elDeg * D; return new T.Vector3(Math.cos(e) * Math.cos(phi), Math.sin(e), Math.cos(e) * Math.sin(phi)).normalize(); }
const sun = new T.DirectionalLight(SUN.color, SUN.I); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0003; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
function setSun() { SUN.dir.copy(hdriDir(SUN.az0, SUN.el)); return SUN.dir; }

setSun();
function fitShadow(center, radius) { sun.position.copy(center).addScaledVector(SUN.dir, radius * 3); sun.target.position.copy(center); const c = sun.shadow.camera; c.left = c.bottom = -radius; c.right = c.top = radius; c.near = radius * .5; c.far = radius * 6; c.updateProjectionMatrix(); sun.target.updateMatrixWorld(); }
const sunAz = () => Math.atan2(SUN.dir.x, SUN.dir.z) / D;
const dirAz = deg => new T.Vector3(Math.sin(deg * D), 0, Math.cos(deg * D));
// the clouds' ambient below a deck: the sky's own top ambient × .35 + the sunlit meadow bounced up (ground albedo .18 × the sun's irradiance / π)
const SUNRAD = new T.Vector3(), sunCol = new T.Color(SUN.color);
function cloudLight() { const E = SUN.I * Math.max(0, SUN.dir.y); SKYAMB.bot.copy(SKYAMB.top).multiplyScalar(.35).addScalar(.18 * E / Math.PI);
  SUNRAD.set(sunCol.r, sunCol.g, sunCol.b).multiplyScalar(SUN.I / Math.PI * CLOUDVOL.sunK); return {sunRad: SUNRAD, ambTop: SKYAMB.top.clone().multiplyScalar(CLOUDVOL.ambK), ambBot: SKYAMB.bot.clone().multiplyScalar(CLOUDVOL.ambK)}; }

// ---- the LOCKED v3 tangle stalk with the new cloud preset (default 'volume'; ?clouds=soft = the RIG-3 look)
const bark = await mapsOf(STALK.bark.slot), arm = await fetchJson('parts/kraken-arm.json');
const barkT = bark ? {map: bark.albedo, normalMap: bark.normal, roughnessMap: bark.rough ?? null} : null;
let stalk = null; if (barkT) { stalk = createStalk(T, {arm, bark: barkT, tangle: true, clouds: CLOUDS}); scene.add(stalk.group);
  stalk.group.traverse(o => { if (!o.isMesh) return; if (/^cloud/.test(o.name)) { o.receiveShadow = /^cloud-/.test(o.name); o.castShadow = false; } else { o.castShadow = true; o.receiveShadow = true; } }); info.stems = stalk.stems.length; }
let pose = null; const setStalk = () => { const J = stalkJoints(stalk.spec, stalkStill({lean: 0}), 0, {anchor: [0, 0], yaw: 90}); pose = stalk.set(J); return pose; };
if (stalk) setStalk();
const STALK_R = stalk ? radiusAt(stalk.spec, 0) * (1 + STALK.tangle.flare.k) * 1.05 : 170;   // the base flare's outer radius (the town keeps outside it)
info.clouds = CLOUDS; info.stalkR = +STALK_R.toFixed(1);

// ---- the Roots ground: CC0 mud round the base (slot lastfloor_mud) + the 'real' meadow (CC0 ground slot lastfloor_meadow_real + CC0 glTF grass slot lastfloor_grass)
const MUD = {r0: STALK_R * 1.5, r1: STALK_R * 2.6};
const mudMaps = await mapsOf('lastfloor_mud'); let mud = null; if (mudMaps) { mud = createMud(T, {maps: mudMaps, ...MUD, ...(HWX ? {o: ROOTS_WET} : {})}); scene.add(mud.mesh); info.mud = mud.report; }
async function grassClump() { const m = man?.models?.lastfloor_grass;
  if (!m) { if (!DEV) { errors.push('CC0 grass model missing: realism.json models slot lastfloor_grass'); return null; }
    const tex = devTex('#3f6a22', '#9abb55', 3), gs = [0, 60, 120].map(a => new T.PlaneGeometry(1, 1).translate(0, .5, 0).rotateY(a * D)); info.grass = 'DEV stand-in';
    return {geometry: mergeGeometries(gs), material: new T.MeshStandardMaterial({map: tex, roughness: 1, side: T.DoubleSide})}; }
  const g = await new GLTFLoader().loadAsync(new URL(`renders/cache/assets/${m.id}/${m.file}`, base).href); g.scene.updateMatrixWorld(true); const geos = []; let mat = null;
  g.scene.traverse(o => { if (!o.isMesh) return; const q = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); geos.push(q.index ? q : q); mat ??= o.material; });
  const geo = mergeGeometries(geos.map(q => q.index ? q.toNonIndexed() : q)); geo.computeBoundingBox(); const bb = geo.boundingBox; geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  mat = mat.clone(); mat.transparent = false; mat.alphaTest = Math.max(.4, mat.alphaTest || 0); mat.depthWrite = true; info.grass = {id: m.id, meshes: geos.length, tris: geo.attributes.position.count / 3};
  return {geometry: geo, material: mat}; }
const groundMaps = await mapsOf('lastfloor_meadow_real'), clump = await grassClump();
// HOOK PREVIS 4 (opt-in, the row-3 page only: &ground=<look>, parts/groundgreen.js): a GREEN ground (the land-use palettes + the CC0 map as detail); absent = as before
const GLOOK = (HP || SETS) && Q.get('ground') ? GROUND_LOOKS[Q.get('ground')] : null; if ((HP || SETS) && Q.get('ground') && !GLOOK) errors.push('ground look unknown: ' + Q.get('ground'));
let meadow = null; if (groundMaps && clump) { meadow = createMeadow(T, {maps: groundMaps, look: 'real', clump, exclude: mud ? (x, z) => mud.alpha(x, z) > .35 : null, ...(HWX ? {real: {triBudget: 7e6, ...(GLOOK ? meadowReal(GLOOK) : {})}} : {})}); scene.add(meadow.group); info.meadow = meadow.report; }
let horizon = null; if (HWX && groundMaps) { horizon = createHorizon(T, {maps: groundMaps, ...(GLOOK ? {o: horizonGreen(GLOOK, HORIZON)} : {})}); scene.add(horizon.mesh); info.horizon = horizon.report; }
// HOOK PREVIS &land=1 (row-3 page): the FAR LAND (parts/farland.js): field patchwork + forest / hedgerow cards baked from real CC0 tree models (realism.json models
// slots FARLAND.models, the farm cache) by the city impostor kit (parts/city/trees.js). A missing model = a hard FAIL naming the slots (never a stand-in; ?dev only:
// the kit's procedural tree, local smoke test).
let farland = null;
if ((HP || SETS) && Q.has('land') && groundMaps) { const TK = await import('../../../parts/city/trees.js'), FL = await import('../../../parts/farland.js'), species = {};
  for (const slot of FL.FARLAND.models) { const m = man?.models?.[slot]; if (!m || Object.keys(species).length >= 2) continue;
    try { const g = await new GLTFLoader().loadAsync(new URL(`renders/cache/assets/${m.id}/${m.file}`, base).href); species[slot] = {...TK.prepModel(g.scene, 1e9), source: 'cc0:' + m.id}; }
    catch (e) { errors.push('CC0 tree model failed to load: realism.json models slot ' + slot + ' (' + m.id + '): ' + e.message); } }
  if (!Object.keys(species).length) { if (DEV) { const p = TK.proceduralSpecies(); species.dev = {...p[Object.keys(p)[0]], source: 'DEV stand-in'}; } else errors.push('CC0 tree model missing: realism.json models slots ' + FL.FARLAND.models.join(' / ') + ' (far-land forest cards)'); }
  if (Object.keys(species).length) { const atlases = TK.bakeImpostors(species, {views: 8, cell: 256}); farland = FL.createFarLand(T, {maps: groundMaps, trees: {species, atlases, treeField: TK.treeField}, ...(GLOOK ? {H: horizonGreen(GLOOK, HORIZON)} : {})}); scene.add(farland.group); info.farland = farland.report; } }

if (GLOOK) info.ground = {look: Q.get('ground'), ...applyGroundLook(T, GLOOK, {maps: groundMaps, materials: [meadow?.group.children.find(c => c.name === 'ground')?.material, horizon?.mesh.material, farland?.ring.material]})};   // HOOK PREVIS 4: the map as detail (norm looks)
// ---- the Roots town candidates (Creator Store, UNTOUCHED, native studs; ?towns=id,…; the sheet order = W1…W6)
const TOWN_IDS = (Q.get('towns') ?? '').split(',').filter(Boolean).map(Number), towns = [];
for (const id of TOWN_IDS) { const it = await loadItem(base, id).catch(() => null);
  if (!it?.meshes?.length && DEV) { towns.push(devTown(id)); continue; }   // ?dev ONLY: a box village of W1's measured size (never on the farm / a sheet)
  if (!it?.meshes?.length) { errors.push('town missing: Creator Store model ' + id + ' (assets/roblox/items/' + id + '.json; roblox-fetch --towns)'); towns.push(null); continue; }
  const m = measureTown(it), prop = robloxProp(T, base, it); prop.name = 'town-' + id; prop.visible = false; prop.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const inner = prop.children[0]; inner.position.y -= (m.ground - m.min[1]) - .1;   // the model's own ground (baseplate top / streets) 0.1 stud above the meadow
  scene.add(prop); towns.push({id, item: it, m, prop}); }
info.towns = towns.map(t => t && {id: t.id, name: t.item.name, size: t.m.size.map(v => +v.toFixed(1)), parts: t.m.parts, tris: t.m.tris, ground: +t.m.ground.toFixed(2), baseplate: t.m.baseplate});
function devTown(id) { const S = [317, 27.2, 292], g = new T.Group(), inner = new T.Group(); g.add(inner); g.name = 'town-' + id; g.visible = false; let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  inner.add(new T.Mesh(new T.BoxGeometry(S[0], .4, S[2]), new T.MeshStandardMaterial({color: '#6d8a45'}))); for (let i = 0; i < 40; i++) { const h = 10 + 14 * r(), m = new T.Mesh(new T.BoxGeometry(14, h, 12), new T.MeshStandardMaterial({color: i % 3 ? '#d9cdb4' : '#8a3b2c'})); m.position.set((r() - .5) * S[0] * .9, h / 2, (r() - .5) * S[2] * .9); inner.add(m); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(g);
  return {id, item: {name: 'DEV stand-in'}, m: {half: [S[0] / 2, S[2] / 2], size: S, min: [-S[0] / 2, 0, -S[2] / 2], ground: 0, parts: 41, tris: 0, baseplate: true}, prop: g}; }
const hookDir = () => dirAz(sunAz() + 35);   // the ladder wide's side of the stalk: the sun beside / behind the lens (as RIG-3 T2)
function showTown(k) { towns.forEach((t, i) => { if (t) t.prop.visible = i === k; }); const t = towns[k]; if (!t) return null; const d = hookDir(), P = placeTown(t.m, {stalkR: STALK_R, dir: [d.x, d.z]});
  t.prop.position.set(P.at[0], 0, P.at[1]); t.prop.rotation.set(0, P.yaw, 0); t.prop.updateMatrixWorld(true); return {...P, clear: +townClear(t.m, P).toFixed(1)}; }

// ---- the RED BEAR BEANIE hero (cast/hero-beanie.json) through the golden hero path WITH the Face Pack (installed BEFORE the actor is built)
setFaceSet6('classic'); setDashBrows6(true);
const FPK = await (await import('../../facepack.js')).loadFacePack(base).catch(e => ({loaded: 0, missing: ['pack: ' + e.message]}));
info.facePack = {loaded: FPK.loaded, missing: FPK.missing};
if (!FPK.loaded) errors.push('Face Pack missing (data/roblox.json faces, assets/roblox/tex/*): ' + (FPK.missing ?? []).slice(0, 6).join(', '));
const heroCast = (await fetchJson('cast/hero-beanie.json')).HERO;
const hero = buildActor({...heroCast, faceStyle: 'v6', face: 'neutral'}, 'hero');
applyPoseSample(hero, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0}); info.heroPlastic = await plastic5(T, hero.root, {hero: true});
{ const rep = await attachCandidateHead(T, base, hero, heroCast); info.heroItems = {hair: rep.hair, hat: rep.hat, missing: rep.missing, fit: rep.fit ? {pass: rep.fit.pass ?? null, drop: rep.fit.drop ?? null, scale: rep.fit.scale ?? null} : null};
  if (rep.missing?.length) errors.push('hero Roblox items missing (assets/roblox, D6): ' + rep.missing.join(', ')); }
hero.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(hero.root);
info.heroFace = {packActive: !!facePack6(), faceY: hero.faceLayer ? +hero.faceLayer.position.y.toFixed(3) : null, faceDrop: hero.faceDrop ?? null, cast: 'hero-beanie'};
const heroAt = (p, yawDeg, poseFn = null) => { applyPoseSample(hero, samplePose('idle', 0), {position: p.toArray ? p.toArray() : p, yaw: yawDeg * D}); if (poseFn) poseFn(hero); hero.root.updateMatrixWorld(true); };
const heroBox = () => new T.Box3().setFromObject(hero.root);
const inKit = o => { for (let p = o; p; p = p.parent) if (p.name === 'hero2_head') return true; return false; };
const W = o => o.getWorldPosition(new T.Vector3());

// ---- gates (as RIG-3, rig3.js): coverage + unoccluded (id masks), clearance, whole-in-frame
const MW = 180, MH = 320, mrt = new T.WebGLRenderTarget(MW, MH), px = new Uint8Array(MW * MH * 4), WHITE = new T.MeshBasicMaterial({color: '#fff', fog: false}), BLACK = new T.MeshBasicMaterial({color: '#000', fog: false});
const hidden = o => /mist|fog|cloudvol|^cloudshadow|^horizon$|^farland|^treeImpostors|^tree3d_|^deckpad-fuzz|^fx-/.test(o.name);   // W-SETS: the soft fuzz shells + small FX are not occluders   // the volume clouds are judged by K-CLOUD (their own density field), never as a mask occluder
let maskClip = null, lastMask = null;
function maskCount(subjects, occluders) { WHITE.clippingPlanes = maskClip ? [maskClip] : null; renderer.localClippingEnabled = !!maskClip; WHITE.needsUpdate = true; const saved = [], subj = new Set(); for (const s of subjects) s.traverse(o => o.isMesh && subj.add(o));
  scene.traverse(o => { if (!o.isMesh) return; saved.push([o, o.material, o.visible]); if (hidden(o)) { o.visible = false; return; } if (subj.has(o)) { const src = [].concat(o.material)[0]; if (src?.alphaTest) { const m = WHITE.clone(); m.alphaTest = /^cloud-/.test(o.name) ? .35 : src.alphaTest; m.map = src.map ?? null; m.alphaMap = src.alphaMap ?? null; m.side = T.DoubleSide; o.material = m; } else o.material = WHITE; }
    else if (occluders) { const m = BLACK.clone(); const src = [].concat(o.material)[0]; if (src?.alphaMap || src?.alphaTest) { m.alphaMap = src.alphaMap ?? null; m.alphaTest = /^cloud-/.test(o.name) ? .35 : .5; m.map = src.alphaTest ? src.map : null; } o.material = m; } else o.visible = false; });
  const bg = scene.background, env = scene.environment; scene.background = null; scene.environment = null; renderer.setRenderTarget(mrt); renderer.setClearColor('#000', 1); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(mrt, 0, 0, MW, MH, px); renderer.setRenderTarget(null);
  for (const [o, m, v] of saved) { o.material = m; o.visible = v; } scene.background = bg; scene.environment = env; let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) n++; lastMask = px.slice(); return n; }
function visibility(subjects, min) { const vis = maskCount(subjects, true), alone = maskCount(subjects, false), cov = vis / (MW * MH), un = alone ? vis / alone : 0; return {coverage: +cov.toFixed(3), unoccluded: +un.toFixed(3), min, pass: cov >= min && un >= .9}; }
function clearance() { const dirs = []; for (let i = 0; i < 40; i++) { const y = 1 - 2 * (i + .5) / 40, r = Math.sqrt(1 - y * y), th = i * 2.399963; dirs.push(new T.Vector3(r * Math.cos(th), y, r * Math.sin(th))); }
  const objs = []; scene.traverse(o => { if (o.isMesh && o.visible && !hidden(o) && !/grass|^mud$/.test(o.name) && !o.isSkinnedMesh) objs.push(o); /* grass blades are soft (the camera may brush them); the ground itself still counts */ }); let min = 1e9;
  for (const d of dirs) { rc.set(camera.position, d); rc.far = 4; const h = rc.intersectObjects(objs, false)[0]; if (h) min = Math.min(min, h.distance); } return {min: min > 1e8 ? '>4' : +min.toFixed(2), pass: min >= 2}; }
function inFrame(box) { const c = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) c.push(new T.Vector3(x, y, z).project(camera)); return c.every(p => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1); }

const heroLook = (p, faceDeg) => { applyPoseSample(hero, samplePose('lookUp', 0), {position: p.toArray ? p.toArray() : p, yaw: faceDeg * D}); hero.root.updateMatrixWorld(true); };

// ---- the shot kit subjects (world AABBs as {min, max} arrays) and the deoccluder's ray test
const arr = b => ({min: b.min.toArray(), max: b.max.toArray()});
const boxOf = (o, re = null) => { const b = new T.Box3(); o.updateMatrixWorld(true); o.traverse(m => { if (m.isMesh && m.visible && (!re || re.test(m.name))) b.union(new T.Box3().setFromObject(m)); }); return b; };
function stalkBox(y0 = 0, y1 = Infinity) { const b = boxOf(stalk.stalk); b.min.y = Math.max(b.min.y, y0); b.max.y = Math.min(b.max.y, y1); return b; }
function tiersBox() { const b = new T.Box3(); for (const tg of stalk.tiers) { const p = tg.getWorldPosition(new T.Vector3()), R = (tg.userData.vol?.R1 ?? STALK.tiers[0].r * 2.3) * .85; b.union(new T.Box3(p.clone().add(new T.Vector3(-R, -20, -R)), p.clone().add(new T.Vector3(R, 60, R)))); } return b; }
const rc = new T.Raycaster(), skipRay = o => /^cloud|grass|^mud$|^horizon$|^farland|^treeImpostors|^tree3d_|^deckpad-fuzz|^fx-/.test(o.name) || !o.visible;
function rayObjs() { const objs = []; scene.traverse(o => { if (o.isMesh && !skipRay(o) && !o.isSkinnedMesh) objs.push(o); }); return objs; }
function kitTest(objs, samples) { return pose => { camera.position.set(...pose.position); camera.lookAt(...pose.target); camera.fov = pose.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const blocked = []; for (const [name, pts, own, share = .1] of samples) { let hit = 0; for (const p of pts) { const d = p.clone().sub(camera.position), L = d.length(); rc.set(camera.position, d.normalize()); rc.far = L - .5; const h = rc.intersectObjects(objs, false)[0]; if (h && !own(h.object)) hit++; } if (hit > pts.length * share) blocked.push(name); }
  const cm = clearance().min; return {blocked, clear: cm === '>4' ? 4 : cm}; }; }   // one clearance pass (same result, half the rays)
const isHero = o => { for (let p = o; p; p = p.parent) if (p === hero.root) return true; return false; }, isStalk = o => { for (let p = o; p; p = p.parent) if (p === stalk.group) return true; return false; };
const look = (P) => { camera.fov = P.fov; camera.position.set(...P.position); camera.lookAt(...P.target); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };

// ---- the tiles. Cameras: the shot kit (solveShot) for W1–W8; W9 = the RIG-3 T2 camera formula verbatim (rig3.js TILES.T2), for the before/after
const TILES = {}, HOOK = {Dh: 960, yaw: -14, el: 1.5, anchorH: .12, face: 110};   // the ladder wide (numbers chosen on the pure shot kit, scratch run: hero whole in frame, stalk ≈ 0.27–0.3 of the width)
const heroSpot = d => hookDir().multiplyScalar(d);
const stalkSamples = () => { const pts = []; for (let y = 60; y <= 1150; y += 90) pts.push(new T.Vector3(0, y, 0)); return pts; };
const heroSamples = () => { const b = heroBox(), c = b.getCenter(new T.Vector3()); return [c, new T.Vector3(c.x, b.max.y - .4, c.z), new T.Vector3(c.x, b.min.y + 1, c.z)]; };
function hookTile(k) { return {title: `the ladder wide (row 1) with Roots town candidate ${k + 1}` + (TOWN_IDS[k] ? ' (' + TOWN_IDS[k] + ')' : ''), need: ['stalk', 'hero', 'meadow', 'mud', 'town' + k], f: () => {
  setSun(); const TP = showTown(k), hp = heroSpot(HOOK.Dh), toStalk = Math.atan2(-hp.x, -hp.z) / D; heroLook(hp, toStalk + HOOK.face);
  meadow.patch(hp, 48, [{center: hp.clone().multiplyScalar(.93), r: 70, share: .35}], [{x: hp.x, z: hp.z, r: 1.6, low: 7}]);
  const subj = [{name: 'hero', kind: 'actor', box: arr(heroBox())}, {name: 'stalk', kind: 'thing', box: arr(stalkBox())}, {name: 'tiers', kind: 'thing', box: arr(tiersBox())}];
  const objs = rayObjs(), S = solveShot({type: 'DRONE_WIDE', subjects: ['stalk', 'tiers'], anchor: 'hero', angle: {yaw: HOOK.yaw, el: HOOK.el}, framing: {anchorH: HOOK.anchorH}}, subj,
    {aspect: camera.aspect, test: kitTest(objs, [['hero', heroSamples(), isHero], ['stalk', stalkSamples(), isStalk, .4]]), deocc: {maxForward: .35, maxBack: .35, step: 12}});   // the town at the Roots may hide the stalk's foot (up to 40 % of its samples)
  look(S.sample(0)); fitShadow(new T.Vector3(0, 300, 0), 1300);
  return {subjects: [stalk.group], min: .08, whole: hero.root, town: towns[k].prop, extra: {kit: {ok: S.ok, why: S.why, slide: S.slide, fov: +camera.fov.toFixed(1)}, town: TP, stalkWidthShare: stalkWidthShare(), heroH: +heroScreenH().toFixed(3)},
    focus: camera.position.distanceTo(hp), wideGate: {stalkW: [.25, .45], heroH: 1 / 6}, kitOk: S.ok}; }}; }
for (let k = 0; k < 6; k++) TILES['W' + (k + 1)] = hookTile(k);
// W7: row 3 (DRONE WIDE, move = rise) at mid-shot: the kit frames the stalk from just above the Mist tier to between Rain and White from below (el −35°, fov 70)
TILES.W7 = {title: 'row 3: the rise, mid-shot, just below the Mist tier looking up the stalk', need: ['stalk'], f: () => { setSun(); showTown(0); hero.root.visible = false;
  // candidates from the kit (el × the framed stalk span); pick the one whose mid-shot camera sits just under the Mist deck's base (18 studs below) and under its soft rim
  const mist = stalk.tiers[0], my = mist.getWorldPosition(new T.Vector3()).y + CLOUDVOL.base * CLOUDVOL.H, objs = rayObjs(), test = kitTest(objs, [['stalk', stalkSamples().filter(p => p.y >= 300 && p.y <= 660), isStalk]]);
  let S = null, best = Infinity, tried = 0;
  for (const el of [-20, -25, -30, -35, -40, -45]) for (const y1 of [520, 600, 680, 760]) { const c = solveShot({type: 'DRONE_WIDE', subjects: ['up'], angle: {yaw: sunAz() + 35, el}, move: {kind: 'rise'}, framing: {fov: 70}, dur: 2},
      [{name: 'up', kind: 'thing', box: arr(stalkBox(my + 60, y1))}], {aspect: camera.aspect}); tried++; const p = c.sample(1).position, rr = Math.hypot(p[0], p[2]);
    const sc = Math.abs(p[1] - (my - 18)) + Math.abs(rr - mist.userData.vol.R1 * .95) / 3; /* under the deck soft rim */ if (sc < best) { best = sc; S = {...c, el, y1}; } }
  const dz = solveShot({type: 'DRONE_WIDE', subjects: ['up'], angle: {yaw: sunAz() + 35, el: S.el}, move: {kind: 'rise'}, framing: {fov: 70}, dur: 2}, [{name: 'up', kind: 'thing', box: arr(stalkBox(my + 60, S.y1))}], {aspect: camera.aspect, test, deocc: {step: 8}});
  S = {...dz, el: S.el, y1: S.y1, tried};
  look(S.sample(1)); fitShadow(new T.Vector3(0, 400, 0), 700);
  return {subjects: [stalk.group], min: .08, kcloud: true, extra: {kit: {ok: S.ok, why: S.why, slide: S.slide, fov: +camera.fov.toFixed(1), el: S.el, spanTop: S.y1, tried: S.tried}, mistBase: +my.toFixed(1), camY: +camera.position.y.toFixed(1), camR: +Math.hypot(camera.position.x, camera.position.z).toFixed(1)},
    focus: 300, kitOk: S.ok, after: () => { hero.root.visible = true; }}; }};
// W8: a ground-level DETAIL of the grass + mud at the hero's feet (the hero on the mud's rim, the camera low, the stalk's base behind)
TILES.W8 = {title: "ground-level detail: grass + mud at the hero's feet", need: ['stalk', 'hero', 'meadow', 'mud'], f: () => { setSun(); showTown(-1);
  const hp = heroSpot((MUD.r0 + MUD.r1) / 2), toStalk = Math.atan2(-hp.x, -hp.z) / D; heroLook(hp, toStalk + 150); meadow.patch(hp, 16, [], [{x: hp.x, z: hp.z, r: 1.2}]);
  const b = heroBox(), feet = {min: [hp.x - 1.8, 0, hp.z - 1.8], max: [hp.x + 1.8, 1.5, hp.z + 1.8]};   // the feet + the ground round them (the hero's own box is arm-wide)
  const S = solveShot({type: 'DETAIL', subjects: ['feet'], angle: {yaw: sunAz() + 35 + 25, el: 9}, framing: {fov: 38, fill: .86}}, [{name: 'feet', kind: 'thing', box: feet}],
    {aspect: camera.aspect, test: kitTest(rayObjs(), [['hero', [b.getCenter(new T.Vector3()).setY(.6)], isHero]]), deocc: {step: .5, maxForward: .3, maxBack: .3}});
  look(S.sample(0)); fitShadow(hp, 30);
  return {subjects: [mud.mesh, meadow.grass, hero.root], min: .25, extra: {kit: {ok: S.ok, why: S.why, slide: S.slide, dist: +camera.position.distanceTo(hp).toFixed(1), feet: feet.min.concat(feet.max).map(v => +v.toFixed(1))}, mudAlphaAtFeet: +mud.alpha(hp.x, hp.z).toFixed(2), grass: meadow.report.patch?.instances ?? null}, focus: camera.position.distanceTo(hp), kitOk: S.ok}; }};
// W9: the RIG-3 T2 camera (rig3.js TILES.T2, HOOK = {dist 1150, hero 34, fov 70, pitch 14}) with the NEW look + town candidate 1, for the before / after with RIG-3 T2
TILES.W9 = {title: 'the RIG-3 T2 camera with the new look (before/after)', need: ['stalk', 'hero', 'meadow', 'mud'], f: () => { setSun(); showTown(0); const H2 = {dist: 1150, hero: 34, fov: 70, pitch: 14};
  const d = hookDir(), cam = d.clone().multiplyScalar(H2.dist).setY(4.2), side = new T.Vector3(d.z, 0, -d.x), hp = d.clone().multiplyScalar(H2.dist - H2.hero).addScaledVector(side, -7);
  heroAt(hp, Math.atan2(cam.x - hp.x + side.x * 20, cam.z - hp.z + side.z * 20) / D); meadow.patch(hp, 48); const fwd = d.clone().negate(), at = cam.clone().addScaledVector(fwd, 100).add(new T.Vector3(0, Math.tan(H2.pitch * D) * 100, 0));
  camera.fov = H2.fov; camera.position.copy(cam); camera.lookAt(at); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); fitShadow(new T.Vector3(0, 300, 0), 1300);
  return {subjects: [stalk.group], min: .08, whole: hero.root, extra: {stalkWidthShare: stalkWidthShare(), heroH: +heroScreenH().toFixed(3)}, focus: H2.hero, wideGate: {stalkW: [.25, .5], heroH: .08}}; }};
function stalkWidthShare() { maskCount([stalk.stalk], false); let best = 0; for (let y = 0; y < MH; y++) { let x0 = -1, x1 = -1; for (let x = 0; x < MW; x++) if (lastMask[(y * MW + x) * 4] > 127) { if (x0 < 0) x0 = x; x1 = x; } if (x0 >= 0 && y > MH * .35 && y < MH * .75) best = Math.max(best, (x1 - x0 + 1) / MW); } return +best.toFixed(3); }
function heroScreenH() { const b = heroBox(), a = new T.Vector3(b.min.x, b.min.y, b.min.z).project(camera), c = new T.Vector3(b.max.x, b.max.y, b.max.z).project(camera); return Math.abs(c.y - a.y) / 2; }

// ---- HOOK-WORLD-2 tiles (?set=hw2; owner 2026-12-10, THE LADDER WIDE v2 + the five scale rules). H1–H3 = row 1 at 3 lenses (vertical fov 35 / 42 / 50) through the
// shot kit's LOOK-UP anchor framing (DRONE WIDE + the hero anchor, fixed lens, low camera behind / beside the hero, looking up, the stalk leaves the top of the frame);
// H4 = the H2 take with the aerial haze OFF (k = 0: the proof of rule 2); H5 = the row-3 rise at mid-shot, the camera UNDER the Mist deck looking up through it;
// H6 = a ground-level feet CU of the hero on the grass by the wet mud (shot kit DETAIL, candidate stand-offs until one is clear). H7 (the sheet) = HOOK-WORLD W1.
// The decks' `back` reach points AWAY from the ladder-wide side (setDeckAxis), so from row 1 each deck is a wide thin layer with sky between the tiers.
const LADDER = {anchorH: .3, anchorX: -.5, subjectX: .04, horizonY: -.42, camH: 2.4, stalkW: .34, townSide: [75, 135]};
if (HWX && stalk?.deckClouds) { const away = HW3 && Q.get('deckdir') === 'toward' ? hookDir() : hookDir().negate(); stalk.tiers.forEach(tg => { const m = tg.children[0]; info.deckAxis = info.deckAxis ?? {}; info.deckAxis[tg.name] = setDeckAxis(T, m, tg.userData.vol, away).map(v => +v.toFixed(3)); }); }
// HOOK PREVIS 2 (row-3 page only, &cshadow=1): the decks' CLOUD SHADOW from the one sun (parts/cloudvol.js deckShadowProxy: caster-only sheets, alpha = the deck's own
// vertical opacity); the far-land fields receive it too (the meadow already does). Rows 1–2 (R1a locked) are built without it: their shadow frustum is ~30 studs anyway.
const CSHADOW = HP && Q.has('cshadow') && !!stalk?.deckClouds;
if (CSHADOW) { info.cloudShadow = {}; stalk.tiers.forEach(tg => { const m = tg.children.find(c => /^cloudvol-/.test(c.name)), px = deckShadowProxy(T, m, tg.userData.vol, {slant: 1 / Math.max(.2, setSun().y), steps: 32}); tg.add(px); info.cloudShadow[tg.name] = px.userData.meanAlpha; });
  farland?.ring && (farland.ring.receiveShadow = true); }
// the town BESIDE the base: the smallest turn (townkit `side`, 75–135°, toward screen-right, the side away from the hero) at which the whole town box sits to the
// right of the stalk's foot on screen (never in front of it); without a camera (H5 / H6) the middle of the range
function showTownBeside(k, cam = false) { towns.forEach((t, i) => { if (t) t.prop.visible = i === k; }); const t = towns[k]; if (!t) return null; const d = hookDir();
  const put = side => { const P = placeTown(t.m, {stalkR: STALK_R, dir: [d.x, d.z], side}); t.prop.position.set(P.at[0], 0, P.at[1]); t.prop.rotation.set(0, P.yaw, 0); t.prop.updateMatrixWorld(true); return P; };
  let side = 100, P = null, sx = null;
  if (cam) { const right = new T.Vector3(d.z, 0, -d.x), foot = right.clone().multiplyScalar(STALK_R).setY(4).project(camera).x; sx = +foot.toFixed(3);
    for (let s = LADDER.townSide[0]; s <= LADDER.townSide[1]; s += 5) { P = put(s); const b = boxOf(t.prop); let x0 = 9; for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) for (const y of [b.min.y, b.max.y]) x0 = Math.min(x0, new T.Vector3(x, y, z).project(camera).x);
      side = s; if (x0 > foot + .02) break; } }
  P = put(side); return {...P, side, stalkFootX: sx, clear: +townClear(t.m, P).toFixed(1)}; }
// the hero 3/4 from behind, looking up at the stalk, his face turned toward screen-right (toward the stalk on screen) so its side reads
function heroLookingUp(hp) { const d = hookDir(), right = new T.Vector3(d.z, 0, -d.x), toS = Math.atan2(-hp.x, -hp.z) / D; const f = a => new T.Vector3(Math.sin(a * D), 0, Math.cos(a * D)).dot(right);
  const yaw = f(toS + 38) > f(toS - 38) ? toS + 38 : toS - 38; heroLook(hp, yaw); return yaw; }
function ladderShot(fov, Dh, test = null) { const hp = heroSpot(Dh), subj = [{name: 'hero', kind: 'actor', box: arr(heroBox())}, {name: 'stalk', kind: 'thing', box: arr(stalkBox())}];
  return solveShot({type: 'DRONE_WIDE', subjects: ['stalk'], anchor: 'hero', framing: {fov, anchorH: LADDER.anchorH, lookUp: {anchorX: LADDER.anchorX, subjectX: LADDER.subjectX, horizonY: LADDER.horizonY, camH: LADDER.camH}}}, subj,
    {aspect: camera.aspect, ...(test ? {test, deocc: {maxForward: .25, maxBack: .25, step: 1}} : {})}); }
function ladderTile(fov, {haze = true} = {}) { return {title: `the ladder wide v2 (row 1), vertical fov ${fov}°` + (haze ? '' : ', aerial haze OFF (rule-2 proof)'), need: ['stalk', 'hero', 'meadow', 'mud', 'town0', 'aerial'], f: () => {
  setSun(); aerial.set(haze ? 1 : 0); showTownBeside(0);
  // the hero's distance from the stalk: solved so the stalk's mid-band width is ~1/3 of the frame width (2 refits on the mask)
  let Dh = 900 * Math.tan(25 * D) / Math.tan(fov / 2 * D), S = null, sw = 0;
  for (let it = 0; it < 3; it++) { const hp = heroSpot(Dh); heroLookingUp(hp); S = ladderShot(fov, Dh); look(S.sample(0)); sw = stalkWidthShare(); if (!(sw > 0)) break; Dh *= sw / LADDER.stalkW; }
  const hp = heroSpot(Dh); heroLookingUp(hp); const TP = showTownBeside(0, true);
  // grass: a short lawn on the lens → hero sight line (the hero whole, never cut by blades), big readable clumps beside it (screen-right foreground, under the
  // stalk's foot: they stay below the horizon, < camH tall) and round the hero; the far field = the CC0 ground + the meadow's macro colour
  const cp = camera.position.clone().setY(0), side = new T.Vector3(hookDir().z, 0, -hookDir().x), nL = Math.ceil(cp.distanceTo(hp.clone().setY(0)) / 1.2), lane = Array.from({length: nL + 1}, (_, i) => i / nL).map(f => { const q = cp.clone().lerp(hp, f); return {x: q.x, z: q.z, r: 0, low: 2.5, lowK: .12}; }), fwd = new T.Vector3().subVectors(new T.Vector3(0, 0, 0), cp).setY(0).normalize();
  meadow.patch(hp, 40, [{center: cp.clone().addScaledVector(fwd, 21).addScaledVector(side, 1.5), r: 9, share: .45, k: 1.7}, {center: hp.clone().multiplyScalar(.97), r: 80, share: .25, k: 2}], [{x: hp.x, z: hp.z, r: 1.6, low: 7, lowK: .2}, ...lane]);
  S = ladderShot(fov, Dh, kitTest(rayObjs(), [['hero', heroSamples(), isHero], ['stalk', stalkSamples(), isStalk, .1]])); look(S.sample(0)); fitShadow(new T.Vector3(0, 300, 0), Math.max(1300, Dh + 200));
  return {subjects: [stalk.stalk], min: .08, whole: hero.root, town: towns[0].prop, ladder: true, extra: {kit: {ok: S.ok, why: S.why, slide: S.slide, fov: +camera.fov.toFixed(1), ...(S.lookUp ?? {})}, Dh: +Dh.toFixed(1), town: TP,
    stalkWidthShare: stalkWidthShare(), heroH: +heroScreenH().toFixed(3), haze: haze ? 1 : 0}, focus: camera.position.distanceTo(hp), wideGate: {stalkW: [.25, .45], heroH: .25}, kitOk: S.ok, hazeGate: haze, after: () => aerial.set(1)}; }}; }
// H5: the row-3 rise (DRONE WIDE, move rise) at mid-shot, the camera UNDER the Mist deck (inside its outline, below its base) looking UP through it at the next decks
function deckAbove(p, tg, up = 140) { const m = tg.children[0]; m.updateMatrixWorld(true); const inv = m.matrixWorld.clone().invert(); let n = 0;
  for (let h = 2; h <= up; h += 3) { const q = p.clone().add(new T.Vector3(0, h, 0)).applyMatrix4(inv); if (cloudEnvelope(q.toArray(), tg.userData.vol) > .02) n++; } return n; }
function deckBase(tg) { const m = tg.children[0], P = tg.userData.vol; return tg.getWorldPosition(new T.Vector3()).y + CLOUDDECK.y0 * P.H - P.H * CLOUDDECK.baseVar; }
const H5 = {title: 'row 3: the rise at mid-shot, the camera UNDER the Mist deck looking up through it', need: ['stalk', 'aerial'], f: () => { setSun(); aerial.set(1); showTownBeside(0); hero.root.visible = false;
  // the mid-shot pose of the rise: the lens placed UNDER the Mist deck (inside its outline, `drop` studs below its lowest base, a cloud column overhead), aimed up the
  // stalk at the Rain / White decks; candidates round the stalk (side of the ladder-wide line × radius × drop), the kit's ray test (stalk samples + clearance) picks
  const mist = stalk.tiers[0], base = deckBase(mist), objs = rayObjs(), test = kitTest(objs, [['stalk', stalkSamples().filter(p => p.y >= base + 40 && p.y <= 760), isStalk, .3]]); let best = null, tried = 0;
  for (const side of [80, 100, 60, 120, -80, -100, -60, -120]) for (const rr of [300, 340, 260]) for (const drop of [45, 60, 32]) for (const [off, el] of [[0, 74], [0, 80], [6, 68], [-6, 68]]) { tried++;
    const a = (sunAz() + 35 + side) * D, P = new T.Vector3(Math.sin(a) * rr, base - drop, Math.cos(a) * rr), over = deckAbove(P, mist, drop + 80); if (over < 3) continue;
    const az = Math.atan2(-P.x, -P.z) + off * D, tgt = P.clone().add(new T.Vector3(Math.sin(az) * Math.cos(el * D), Math.sin(el * D), Math.cos(az) * Math.cos(el * D)).multiplyScalar(400)), pose = {position: P.toArray(), target: tgt.toArray(), fov: 70}, r = test(pose); const kc = (() => { let mn = 6; stalk.tiers.forEach(tg => { const m = tg.children[0]; m.updateMatrixWorld(true); mn = Math.min(mn, cloudClearance(P.clone().applyMatrix4(m.matrixWorld.clone().invert()).toArray(), tg.userData.vol)); }); return mn; })();
    const ok = !r.blocked.length && r.clear >= 2 && kc >= 2, sc = (ok ? 0 : 1e3) - over; if (!best || sc < best.sc) best = {sc, pose, side, rr, drop, over, ok, off, el}; }
  if (!best) return {subjects: [stalk.stalk], min: .08, kcloud: true, extra: {kit: {ok: false, why: 'no lens position under the Mist deck', tried}}, kitOk: false, focus: 300, after: () => { hero.root.visible = true; }};
  look(best.pose); fitShadow(new T.Vector3(0, 400, 0), 900); const mid = camera.position.clone();
  return {subjects: [stalk.stalk], min: .08, kcloud: true, under: {deckAbove: deckAbove(mid, mist, best.drop + 80), below: +(base - mid.y).toFixed(1), pass: deckAbove(mid, mist, best.drop + 80) > 0 && base - mid.y >= 2},
    extra: {kit: {ok: best.ok, fov: 70, side: best.side, r: best.rr, drop: best.drop, off: best.off, el: best.el, tried}, mistBase: +base.toFixed(1), camY: +mid.y.toFixed(1), camR: +Math.hypot(mid.x, mid.z).toFixed(1)},
    focus: 300, kitOk: best.ok, after: () => { hero.root.visible = true; }}; }};
// H6: the feet CU (shot kit DETAIL) of the hero on the grass at the wet mud's rim; candidate stand-offs (yaw × elevation) until the kit's camera is clear (fix of W8):
// a long lens (20°) from a lower, farther stand-off keeps the lens >= 2 studs off the ground; fill 1.35 = the feet box wider than the 9:16 frame (a CU, sides cropped)
const H6 = {title: "ground-level feet CU: the hero on the grass by the wet mud", need: ['stalk', 'hero', 'meadow', 'mud', 'aerial'], f: () => { setSun(); aerial.set(1); showTownBeside(0);
  const d = hookDir(); let rr = MUD.r0; while (mud.alpha(d.x * rr, d.z * rr) > .5 && rr < MUD.r1 * 1.4) rr += 2; const hp = d.clone().multiplyScalar(rr + 2), toStalk = Math.atan2(-hp.x, -hp.z) / D; heroLook(hp, toStalk + 150);
  meadow.patch(hp, 16, [{center: hp, r: 6, share: .6, k: 1.3}], [{x: hp.x, z: hp.z, r: 1.3}]);
  const b = heroBox(), feet = {min: [hp.x - 1.1, 0, hp.z - 1.1], max: [hp.x + 1.1, 1.4, hp.z + 1.1]}, test = kitTest(rayObjs(), [['hero', [b.getCenter(new T.Vector3()).setY(.6)], isHero]]); let S = null, tried = [];
  for (const yo of [60, 25, 95, -20, 130, -55]) { for (const el of [13, 10, 16]) { const c = solveShot({type: 'DETAIL', subjects: ['feet'], angle: {yaw: sunAz() + 35 + yo, el}, framing: {fov: 20, fill: 1.35}}, [{name: 'feet', kind: 'thing', box: feet}],
      {aspect: camera.aspect, test, deocc: {step: .5, maxForward: .25, maxBack: .4}}); tried.push([yo, el, c.ok]); if (c.ok) { S = {...c, yo, el}; break; } if (!S) S = {...c, yo, el}; } if (S?.ok) break; }
  look(S.sample(0)); fitShadow(hp, 30);
  return {subjects: [mud.mesh, meadow.grass, hero.root], min: .25, extra: {kit: {ok: S.ok, why: S.why, slide: S.slide, yaw: S.yo, el: S.el, tried: tried.length, dist: +camera.position.distanceTo(hp).toFixed(1), camY: +camera.position.y.toFixed(2)}, mudAlphaAtFeet: +mud.alpha(hp.x, hp.z).toFixed(2), grass: meadow.report.patch?.instances ?? null}, focus: camera.position.distanceTo(hp), kitOk: S.ok}; }};
if (HW2) { for (const k of Object.keys(TILES)) delete TILES[k]; Object.assign(TILES, {H1: ladderTile(35), H2: ladderTile(42), H3: ladderTile(50), H4: ladderTile(42, {haze: false}), H5, H6}); }
// ---- HOOK-WORLD-3 tiles (?set=hw3; owner 2026-12-10 after HW2: PICTURE_LOCK rows 1 + 3 v3). The HW2 world (decks, horizon, wet mud, town W1) with the clearer-sky
// HDRI and the near-clear haze preset `lastfloor3` (engine/aerial.js). R1a–R1c = ROW 1, THE WORM'S-EYE: the hero a few studs from the root flare, the lens low
// behind / beside him (shot kit lookUp: fixed lens, camH studs up), pitched steeply UP (the horizon below the frame), the close stalk wide at the bottom and
// converging out of the top, the decks overhead seen from below; the hero big in the lower foreground, turned 3/4 so his face side reads. R1n = R1b, haze OFF.
// R3a / R3b = ROW 3, THE HIGH VIEW ACROSS: the lens at Rain-tier height (under / over the Rain deck), a stalk-width or two out from the stems, looking across
// and slightly down; candidates round the stalk (side × stand-off × pitch), the kit's ray test + K-CLOUD pick the first clear one.
const WORM = {gap: +(Q.get('gap') ?? 6), bottomW: +(Q.get('bw') ?? .65), rCap: 420, camH: 2.4, anchorH: .26, anchorX: -.55, subjectX: +(Q.get('sx') ?? .6), faceTurn: +(Q.get('turn') ?? 110), townSide: 115};
function showTownSide(k, side) { towns.forEach((t, i) => { if (t) t.prop.visible = i === k; }); const t = towns[k]; if (!t) return null; const d = hookDir(), P = placeTown(t.m, {stalkR: STALK_R, dir: [d.x, d.z], side});
  t.prop.position.set(P.at[0], 0, P.at[1]); t.prop.rotation.set(0, P.yaw, 0); t.prop.updateMatrixWorld(true); return {...P, side, clear: +townClear(t.m, P).toFixed(1)}; }
const camFwdH = () => camera.getWorldDirection(new T.Vector3()).setY(0).normalize();
// the hero turned faceTurn° from the lens's view direction toward screen-right (120° = 3/4 front-side: the face side reads), the lookUp pose (head tipped back)
function heroFaceTurn(hp) { const f = camFwdH(), right = new T.Vector3(-f.z, 0, f.x), az = Math.atan2(f.x, f.z) / D, dirOf = a => new T.Vector3(Math.sin(a * D), 0, Math.cos(a * D));
  const yaw = dirOf(az + WORM.faceTurn).dot(right) > dirOf(az - WORM.faceTurn).dot(right) ? az + WORM.faceTurn : az - WORM.faceTurn; heroLook(hp, yaw);
  const toCam = camera.position.clone().sub(hp).setY(0).normalize(); return +(Math.acos(Math.max(-1, Math.min(1, dirOf(yaw).dot(toCam)))) / D).toFixed(1); }   // 0 = facing the lens, 180 = the back
function wormShot(fov, pitch, test = null, anchorH = WORM.anchorH, subjectX = WORM.subjectX) { const horizonY = -Math.tan(pitch * D) / Math.tan(fov / 2 * D), subj = [{name: 'hero', kind: 'actor', box: arr(heroBox())}, {name: 'stalk', kind: 'thing', box: arr(stalkBox())}];
  return solveShot({type: 'DRONE_WIDE', subjects: ['stalk'], anchor: 'hero', framing: {fov, anchorH, lookUp: {anchorX: WORM.anchorX, subjectX, horizonY, camH: WORM.camH}}}, subj,
    {aspect: camera.aspect, ...(test ? {test, deocc: {maxForward: 4e-5, maxBack: 0, step: .5}} : {})}); }   // lookUp aims at a point 1e5 studs out: up to 4 studs forward (a back slide would sink the up-tilted lens into the ground)
const pitchOf = () => +(Math.asin(camera.getWorldDirection(new T.Vector3()).y) / D).toFixed(1);
function wormTile(pitch, fov, {haze = true, label = '', anchorH = WORM.anchorH, sx = WORM.subjectX} = {}) { return {title: `row 1 worm's-eye: pitch ${pitch}° up, vertical fov ${fov}°` + (haze ? '' : ', haze OFF (the near-stalk proof)') + label,
  need: ['stalk', 'hero', 'meadow', 'mud', 'town0', 'aerial'], f: () => {
  setSun(); aerial.set(haze ? 1 : 0); const TP = showTownSide(0, WORM.townSide);
  // the hero's distance from the stalk: solved on the mask so the stalk fills ~WORM.bottomW of the frame width in the bottom band (wide, not a wall), capped
  // so the lens stays close enough that the stalk tip and the top deck sit above the frame's top edge (rule 1: the top is never shown)
  const topEl = pitch + fov / 2, rMax = Math.min(WORM.rCap, .92 * STALK.tiers[STALK.tiers.length - 1].s * 1200 / Math.tan(Math.min(89, topEl) * D));   // rCap: the near stalk inside the haze's clear zone
  let gap = WORM.gap, hp = null, S = null, turn = 0, bw = 0;
  for (let it = 0; it < 5; it++) { hp = heroSpot(STALK_R + gap); heroLook(hp, Math.atan2(-hp.x, -hp.z) / D); S = wormShot(fov, pitch, null, anchorH, sx); look(S.sample(0));
    for (let j = 0; j < 2; j++) { turn = heroFaceTurn(hp); S = wormShot(fov, pitch, null, anchorH, sx); look(S.sample(0)); }
    bw = stalkBandW(0, .15); const camR = Math.hypot(camera.position.x, camera.position.z); if (!(bw > 0)) break;
    let ng = Math.max(WORM.gap, (STALK_R + gap) * (bw > .98 ? 1.6 : Math.tan(Math.atan(bw) ) / Math.tan(Math.atan(WORM.bottomW))) - STALK_R); ng = Math.min(ng, gap + (rMax - camR));
    if (Math.abs(ng - gap) < 4) break; gap = ng; }
  const cp = camera.position.clone().setY(0), nL = Math.max(1, Math.ceil(cp.distanceTo(hp.clone().setY(0)) / 1.2)), lane = Array.from({length: nL + 1}, (_, i) => i / nL).map(f => { const q = cp.clone().lerp(hp, f); return {x: q.x, z: q.z, r: 0, low: 2.5, lowK: .12}; });
  meadow.patch(hp, 40, [], [{x: hp.x, z: hp.z, r: 1.6, low: 7, lowK: .2}, ...lane]);
  S = wormShot(fov, pitch, kitTest(rayObjs(), [['hero', heroSamples(), isHero], ['stalk', stalkSamples().filter(p => p.y < 700), isStalk, .3]]), anchorH, sx); look(S.sample(0)); fitShadow(new T.Vector3(0, 300, 0), 900);
  const turnNow = (() => { const toCam = camera.position.clone().sub(hp).setY(0).normalize(), fh = new T.Vector3(0, 0, 1).applyQuaternion(hero.root.getWorldQuaternion(new T.Quaternion())).setY(0).normalize(); return +(Math.acos(Math.max(-1, Math.min(1, fh.dot(toCam)))) / D).toFixed(1); })();
  return {subjects: [stalk.stalk], min: .08, worm: true, hazeGate: haze, heroGate: true, town: null,
    extra: {kit: {ok: S.ok, why: S.why, slide: S.slide, fov: +camera.fov.toFixed(1), pitch: pitchOf(), ...(S.lookUp ?? {})}, heroGapToFlare: +gap.toFixed(1), rMax: +rMax.toFixed(1), heroR: +Math.hypot(hp.x, hp.z).toFixed(1), stalkR: +STALK_R.toFixed(1),
      camR: +Math.hypot(camera.position.x, camera.position.z).toFixed(1), camY: +camera.position.y.toFixed(2), heroFaceTurn: turnNow, heroFaceTurnSolved: turn, town: TP, townInFrame: townGate(towns[0].prop), haze: haze ? 1 : 0,
      stalkBottomW: stalkBandW(.0, .15), stalkTopW: stalkBandW(.85, 1)},
    focus: camera.position.distanceTo(hp), kitOk: S.ok, after: () => aerial.set(1)}; }}; }
// the stalk's on-screen width share in a horizontal band of the frame (fractions of the height from the bottom: a0..a1)
function stalkBandW(a0, a1) { maskCount([stalk.stalk], false); let best = 0; for (let y = Math.floor(a0 * MH); y < Math.min(MH, Math.ceil(a1 * MH)); y++) { let n = 0; for (let x = 0; x < MW; x++) if (lastMask[(y * MW + x) * 4] > 127) n++; best = Math.max(best, n / MW); } return +best.toFixed(3); }
// ROW 3: the lens height from the decks (under = 25 studs under the Rain deck's lowest base; over = 30 studs over its highest top), the stems' surface radius there
// by a ray from outside, stand-off = k × the stalk's width at that height; the stalk axis on screen at x sx; pitch down; K-CLOUD + the kit's ray test pick
function stemSurfaceR(y, az) { const d = new T.Vector3(Math.sin(az * D), 0, Math.cos(az * D)), o = d.clone().multiplyScalar(1500).setY(y); rc.set(o, d.clone().negate()); rc.far = 1500;
  const objs = []; stalk.stalk.traverse(m => { if (m.isMesh && m.visible) objs.push(m); }); const h = rc.intersectObjects(objs, false)[0]; return h ? 1500 - h.distance : null; }
function deckTop(tg) { const P = tg.userData.vol; return tg.getWorldPosition(new T.Vector3()).y + deckSlab(P)[1]; }
function cloudMin(P) { let mn = 6; stalk.tiers.forEach(tg => { const m = tg.children[0]; m.updateMatrixWorld(true); mn = Math.min(mn, cloudClearance(P.clone().applyMatrix4(m.matrixWorld.clone().invert()).toArray(), tg.userData.vol)); }); return mn; }
function highTile({at, sides, outs, pitches, fov, sx, label}) { return {title: `row 3 high view across (${label})`, need: ['stalk', 'aerial', 'town0', 'meadow'], f: () => {
  setSun(); aerial.set(1); const TP = showTownSide(0, WORM.townSide); hero.root.visible = false;
  const rain = stalk.tiers[1], y = at === 'under' ? deckBase(rain) - 25 : deckTop(rain) + 30, objs = rayObjs(); let best = null, tried = 0;
  search: for (const side of sides) for (const k of outs) for (const pitch of pitches) { tried++;
    const az = sunAz() + 35 + side, rS = stemSurfaceR(y, az); if (rS == null) continue; const W = 2 * rS, d = new T.Vector3(Math.sin(az * D), 0, Math.cos(az * D)), P = d.clone().multiplyScalar(rS + k * W).setY(y);
    // the view: pitch down, yawed so the stalk axis lands at screen x = sx (1-D search on the yaw offset)
    const toAx = Math.atan2(-P.x, -P.z); let bo = null; for (let o = -60; o <= 60; o += .5) { const yw = toAx + o * D, tgt = P.clone().add(new T.Vector3(Math.sin(yw) * Math.cos(pitch * D), Math.sin(pitch * D), Math.cos(yw) * Math.cos(pitch * D)).multiplyScalar(300));
      const q = project({position: P.toArray(), target: tgt.toArray(), fov}, [0, y, 0], camera.aspect); if (!(q.z > 0)) continue; const e = Math.abs(q.x - sx); if (!bo || e < bo.e) bo = {e, tgt}; }
    if (!bo) continue; const pose = {position: P.toArray(), target: bo.tgt.toArray(), fov}, r = kitTest(objs, [['stalk', stalkSamples().filter(p => Math.abs(p.y - y) < 260), isStalk, .3]])(pose), kc = cloudMin(P);
    const ok = !r.blocked.length && r.clear >= 2 && kc >= 2; if (ok) { best = {pose, side, k, pitch, rS, ok, kc, clear: r.clear}; break search; } if (!best) best = {pose, side, k, pitch, rS, ok, kc, clear: r.clear, blocked: r.blocked}; }
  look(best.pose); fitShadow(new T.Vector3(0, 300, 0), 1500);
  return {subjects: [stalk.stalk], min: .08, kcloud: true, extra: {kit: {ok: best.ok, side: best.side, standOffWidths: best.k, pitch: best.pitch, fov, sx, tried}, camY: +camera.position.y.toFixed(1), camR: +Math.hypot(camera.position.x, camera.position.z).toFixed(1),
      stemR: +best.rS.toFixed(1), rainBase: +deckBase(rain).toFixed(1), rainTop: +deckTop(rain).toFixed(1), town: TP, townInFrame: townGate(towns[0].prop)}, focus: 400, kitOk: best.ok, after: () => { hero.root.visible = true; }}; }}; }
if (HW3) { for (const k of Object.keys(TILES)) delete TILES[k];
  Object.assign(TILES, {R1a: wormTile(30, 60), R1b: wormTile(40, 66), R1c: wormTile(35, 74, {sx: .75, label: ', the wide lens (45° / 50° fail the kit: the face leaves the frame or the lens jams on the hero)'}), R1n: wormTile(40, 66, {haze: false}),
    R3a: highTile({at: 'under', sides: [70, 110, 40, 140, -70, -110], outs: [2, 1.5], pitches: [-18, -22, -14], fov: 62, sx: -.8, label: '25 studs under the Rain deck, looking across and down'}),
    R3b: highTile({at: 'over', sides: [70, 110, 40, 140, -70, -110], outs: [2, 1.5], pitches: [-26, -30, -22], fov: 62, sx: -.8, label: '30 studs over the Rain deck, looking across and down'})}); }
// ---- HOOK PREVIS (?set=hp; THE LAST FLOOR PICTURE_LOCK rows 1–3; the plan = stories/last-floor/hook-shots.json). Same page, world and gates as HOOK-WORLD-3;
// per row 2–3 camera variants + a 3-frame MOTION STRIP (renderStrip at u = 0 / .5 / 1 of the planned move; the tile = the frame at the row's SYNC word, u = syncU).
// Moves are pure functions of u (smoothstep), through the shot kit's movePose (push / rise / drift) + its deocclude() over the move's samples; the row-1 TILT
// (target turned up about the lens's right axis, the lens fixed) is the one move the kit has no kind for: glue here, the kit's ray test still checks it.
//   ROW 1 (DRONE WIDE): R1a = wormTile(30, 60) VERBATIM (the approved HW3 R1a, MATCH gate vs its farm tile in the join), R1b = R1a + a slow tilt up, R1c = R1a + a slow push.
//   ROW 2 (CLOSE-UP): the hero on the stalk's FIRST LEAF (leaf instance 0 of the locked stalk: the feet on its blade by a ray), chest against the bark, the hug
//     pose (pose data below), head turned to the lens, Face Pack 'scared' (the pack has no eyes-shut face: the nearest), the kit's CLOSE framing of his whole body.
//   ROW 3 (DRONE WIDE): the high view across at Rain height (page &haze=lastfloor3c&land=1): candidates round the stalk (side × stand-off × pitch), the kit's
//     ray test + K-CLOUD + the town visible pick the one where W1 is SMALLEST; move = a slow rise or drift.
const SM = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const camPose = () => ({position: camera.position.toArray(), target: camera.position.clone().add(camera.getWorldDirection(new T.Vector3()).multiplyScalar(300)).toArray(), fov: camera.fov});
const kcAt = P => cloudMin(new T.Vector3(...P.position));
// the kit's deoccluder over the move (no slide: the framing is the solved one; it only VERIFIES every sampled pose: subjects visible, clearance >= 2), + K-CLOUD
function checkMove(poseAt, samples) { const dz = deocclude((u, sl) => poseAt(u), {test: samples}, {step: 1, maxForward: 0, maxBack: 0, samples: [0, .25, .5, .75, 1]});
  let kc = 6; for (const u of [0, .25, .5, .75, 1]) kc = Math.min(kc, kcAt(poseAt(u))); return {ok: dz.ok && kc >= 2, kitOk: dz.ok, kcloudMin: +kc.toFixed(2), worst: dz.ok ? null : dz.tried[0] ?? null}; }
function hpRow1(v) { const base = wormTile(v.pitch, v.fov); return {title: `row 1 ${v.id}: ` + v.note, need: base.need, f: (u = 0) => {
  const r = base.f(); if (v.move.kind === 'static') return {...r, extra: {...r.extra, move: {kind: 'static', u}}};
  const P0 = camPose(), f = camera.getWorldDirection(new T.Vector3()), right = new T.Vector3().crossVectors(f, new T.Vector3(0, 1, 0)).normalize();
  const poseAt = uu => { if (v.move.kind === 'tilt') { const d = f.clone().applyAxisAngle(right, SM(uu) * v.move.deg * D); return {...P0, target: camera.position.clone().addScaledVector(d, 300).toArray()}; }
    return movePose(P0, {kind: v.move.kind, k: v.move.studs / 300}, SM(uu), 0); };   // push: k × the 300-stud target distance = v.move.studs at the end
  const chk = checkMove(poseAt, kitTest(rayObjs(), [['hero', heroSamples(), isHero], ['stalk', stalkSamples().filter(p => p.y < 700), isStalk, .3]]));
  look(poseAt(u)); return {...r, kitOk: r.kitOk && chk.ok, extra: {...r.extra, move: {...v.move, u: +u.toFixed(3), check: chk}}}; }}; }
// the hug: arms forward and wide round the bark, chest leaning in, head turned toward the lens side (cheek to the stalk), knees a little bent (pose data, V-POSE)
const HUG = {rightShoulder: [-1.45, 0, .3], leftShoulder: [-1.45, 0, -.3], lowArm: [-1.05, 0, .32], leftHip: [-.18, 0, -.04], rightHip: [.12, 0, .04], lean: .1};
function heroHug(p, yawDeg, headTurn) { const s = samplePose('idle', 0); s.pivots.rightShoulder = HUG.rightShoulder; s.pivots.leftShoulder = HUG.leftShoulder; s.pivots.leftHip = HUG.leftHip; s.pivots.rightHip = HUG.rightHip;
  if (headTurn > 0) s.pivots.leftShoulder = [HUG.lowArm[0], 0, -HUG.lowArm[2]]; else s.pivots.rightShoulder = HUG.lowArm;   // the arm on the face side hugs LOWER: it never crosses the face
  s.pivots.head = [.08, headTurn, 0]; s.root.lean = HUG.lean; applyPoseSample(hero, s, {position: p.toArray(), yaw: yawDeg * D}); hero.root.updateMatrixWorld(true); }
// ROW 2's FIRST LEAF: the locked stalk's own first leaf (leaf instance 0) floats ~9 studs off the stems (the tangle's outward leaf offset), so a kid on it cannot
// hug the bark. The prompt's allowance: "a leaf instance in the stalk's leaf style". ONE extra blade = the stalk's leaf geometry + material verbatim, rooted IN a stem
// at LEAF1.y studs, blade out along the bark normal (lifted LEAF1.lift°), the first leaf's length; on the sunlit side LEAF1.az° from the sun, away from the row-1
// lens (R1a is checked against its farm tile by the MATCH gate). Static world piece (in every HP frame).
const LEAF1 = {az: +(Q.get('leafaz') ?? -100), ys: [5, 7, 9, 11], lift: 6, sink: 1.2};
const HPLAN = HP ? await fetchJson('stories/last-floor/hook-shots.json') : null;   // (read early: the legacy first leaf is placed only for a legacy row-2 plan)
let leaf1 = null;
function placeLeaf1() { if (!stalk || leaf1) return leaf1; scene.updateMatrixWorld(true); const az = (sunAz() + LEAF1.az) * D, d = new T.Vector3(Math.sin(az), 0, Math.cos(az)), bark = []; stalk.stalk.traverse(m => { if (m.isMesh && m.visible) { m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); bark.push(m); } });
  let h = null, azUsed = null, bestR = -1, yUsed = null; for (const yy of LEAF1.ys) { for (let o = -30; o <= 30; o += 2.5) { const a2 = az + o * D, d2 = new T.Vector3(Math.sin(a2), 0, Math.cos(a2)); rc.set(d2.clone().multiplyScalar(900).setY(yy), d2.clone().negate()); rc.far = 900;
    const hh = rc.intersectObjects(bark, false)[0]; if (!hh?.face || !/big|med/.test(hh.object.name)) continue; const nn = hh.face.normal.clone().transformDirection(hh.object.matrixWorld);
    if (Math.abs(nn.y) > .45 || nn.x * d2.x + nn.z * d2.z < .5) continue;   // a near-VERTICAL bark face looking out (not the top of a root lying on the ground)
    const r = Math.hypot(hh.point.x, hh.point.z) - Math.abs(o) * .5; if (r > bestR) { bestR = r; h = hh; azUsed = LEAF1.az + o; yUsed = yy; } } if (h) break; }   // the OUTERMOST big / medium stem within ±30° (a kid on the outside of the tangle, no stem between him and the lens)
  if (!h) { info.leaf1 = {error: 'no stem hit within ±30° of az ' + LEAF1.az, bark: bark.length}; return null; }
  const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).setY(0).normalize(), lift = LEAF1.lift * D, out = n.clone().multiplyScalar(Math.cos(lift)).setY(Math.sin(lift)).normalize();
  const side = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), out).normalize(), up = new T.Vector3().crossVectors(out, side).normalize(), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(out, up, side.clone().negate()));
  const len = stalk.leaves.geometry && (() => { const M = new T.Matrix4(); stalk.leaves.getMatrixAt(0, M); return new T.Vector3().setFromMatrixScale(M).x; })();
  leaf1 = new T.Mesh(stalk.leaves.geometry, stalk.leaves.material); leaf1.name = 'leaf-first'; leaf1.castShadow = true; leaf1.receiveShadow = true; leaf1.position.copy(h.point).addScaledVector(n, -LEAF1.sink); leaf1.quaternion.copy(q); leaf1.scale.setScalar(len);
  scene.add(leaf1); leaf1.updateMatrixWorld(true); leaf1.userData = {root: h.point.clone(), n, len, stem: h.object.name, az: azUsed, y: yUsed}; return leaf1; }
if (HP && Q.get('rows') !== '3' && !HPLAN?.rows.find(r => r.row === 2)?.insert) { try { placeLeaf1(); } catch (e) { info.leaf1 = {error: e.message}; } if (leaf1) info.leaf1 = {stem: leaf1.userData.stem, az: leaf1.userData.az, y: leaf1.userData.y, root: leaf1.userData.root.toArray().map(v => +v.toFixed(1)), len: +leaf1.userData.len.toFixed(1)}; }
// the standing spot: feet on the blade (a ray down onto it) at x studs out from the root, chest ~1.4 studs from the bark (a ray back along the bark normal)
function firstLeafSpot() { const L = leaf1; if (!L) return {tried: 0, why: {noLeaf: 'leaf not placed'}}; const bark = []; stalk.stalk.traverse(m => { if (m.isMesh && m.visible) bark.push(m); }); let best = null, tried = 0; const why = {noLeaf: 0, noBark: 0};
  const {root, n} = L.userData;
  for (let x = 1; x <= 9; x += .25) { tried++; const q = root.clone().addScaledVector(n, x - LEAF1.sink); rc.set(q.clone().setY(q.y + 12), new T.Vector3(0, -1, 0)); rc.far = 30; const h = rc.intersectObject(L, false)[0]; if (!h) { why.noLeaf++; continue; }
    const feet = h.point.clone(), chest = feet.clone().setY(feet.y + 3); rc.set(chest, n.clone().negate()); rc.far = 30; const b = rc.intersectObjects(bark, false)[0]; if (!b) { why.noBark++; continue; }
    const sc = Math.abs(b.distance - 1.4); if (!best || sc < best.sc) best = {sc, feet, bark: b.point.clone(), barkD: b.distance, x, zf: 0, slopeDeg: LEAF1.lift}; }
  return best ? {...best, tried, why} : {tried, why}; }
function hpRow2(v) { return {title: `row 2 ${v.id}: ` + v.note, need: ['stalk', 'hero', 'meadow', 'mud', 'aerial'], f: (u = 0) => {
  setSun(); aerial.set(1); showTownSide(0, WORM.townSide); const S0 = firstLeafSpot();
  if (!S0.feet) return {subjects: [hero.root], min: .25, kitOk: false, extra: {leaf: {error: 'no standable spot on the first leaf', tried: S0.tried, why: S0.why}}, focus: 20};
  const toB = leaf1.userData.n.clone().negate(), feet = S0.feet.clone(), yawB = Math.atan2(toB.x, toB.z) / D;
  // the lens side: the azimuths round his head with 20 studs of free air (rays vs the stems / leaf / ground props), the one whose swing from his body's facing is
  // nearest the plan's (headTurn + yaw); the head turns toward it (clamped to ±90°: the cheek on the bark), the plan's yaw stays the lens's offset from his face
  heroHug(feet, yawB, 0); const head0 = heroBox().getCenter(new T.Vector3()).setY(feet.y + 4.4), objs0 = rayObjs().filter(o => !isHero(o)), free = [];
  for (let a = 0; a < 360; a += 10) { const dd = new T.Vector3(Math.sin((yawB + a) * D), Math.sin(v.el * D), Math.cos((yawB + a) * D)).normalize(); rc.set(head0, dd); rc.far = 20; if (!rc.intersectObjects(objs0, false).length) free.push(a > 180 ? a - 360 : a); }
  const want = v.headTurn + v.yaw, lensRel = free.length ? free.reduce((b, a) => Math.abs(a - want) < Math.abs(b - want) ? a : b) : want, sideSign = Math.sign(lensRel) || 1;
  const headTurn = sideSign * Math.min(90, Math.max(30, Math.abs(lensRel) - Math.abs(v.yaw))), turn = headTurn * D; heroHug(feet, yawB, turn); setFace6(hero, v.face);
  const faceAz = yawB + headTurn, b = heroBox(), hb = partBox(arr(b), 'head', 'actor'), sub = [{name: 'hero', kind: 'thing', box: {min: [Math.min(feet.x - 1.2, hb.min[0]), feet.y + 1.9, Math.min(feet.z - 1.2, hb.min[2])], max: [Math.max(feet.x + 1.2, hb.max[0]), b.max.y, Math.max(feet.z + 1.2, hb.max[2])]}}];   // waist up, body column + the head gate's head box (arms may crop): a CU (coverage gate .25)
  const test = kitTest(rayObjs(), [['hero', heroSamples(), isHero]]); let S = null, shot = null, tried = 0;
  for (const dy of [0, 10, -10, 20]) { for (const de of [0, 10]) { tried++;   // the plan's angle first, then the nearest ones, until the kit's deoccluder clears him
    const sh = {type: 'CLOSE', subjects: ['hero'], angle: {yaw: yawB + lensRel + sideSign * dy, el: v.el + de}, framing: {fov: v.fov, fill: v.fill, part: 'all'}, move: v.move.kind === 'static' ? {kind: 'static'} : {kind: v.move.kind, k: v.move.k}, dur: 1};
    const c = solveShot(sh, sub, {aspect: camera.aspect, test, deocc: {step: .5, maxForward: .15, maxBack: .15}}); if (!S || (c.ok && !S.ok)) { S = c; shot = sh; } if (c.ok) break; } if (S.ok) break; }
  look(S.sample(u)); fitShadow(feet, 40);
  if (DEV && Q.has('dbg2')) { const n = leaf1.userData.n, P = feet.clone().addScaledVector(n, 45).setY(feet.y + 18); look({position: P.toArray(), target: feet.toArray(), fov: 50}); }   // ?dev only: an overview of the staging
  const groundY0 = (() => { rc.set(feet.clone().setY(feet.y - .3), new T.Vector3(0, -1, 0)); rc.far = 100; const g = rc.intersectObjects(meadow ? [meadow.group, ...(mud ? [mud.mesh] : [])] : [], true)[0]; return g ? g.point.y : 0; })();
  return {subjects: [hero.root], min: .25, kitOk: S.ok, face: true, focus: camera.position.distanceTo(feet), extra: {kit: {ok: S.ok, why: S.why, slide: S.slide, fov: +camera.fov.toFixed(1), yaw: +shot.angle.yaw.toFixed(1), el: shot.angle.el, tried},
    leaf: {piece: 'leaf-first (stalk leaf geometry + material, rooted in ' + leaf1.userData.stem + ')', xStuds: S0.x, slopeDeg: S0.slopeDeg, feetY: +feet.y.toFixed(2), aboveGround: +(feet.y - groundY0).toFixed(2), barkGap: +S0.barkD.toFixed(2), tried: S0.tried},
    pose: 'hug (HUG pose data) + head turn ' + headTurn + '°', lensFromBody: lensRel, freeAz: free, face: v.face, faceNote: "Face Pack has no eyes-shut face; '" + v.face + "' is the nearest mapped expression", move: {...v.move, u: +u.toFixed(3)}},
    after: () => { setFace6(hero, 'neutral'); }}; }}; }
// ---- ROW 2 v2 = THE INSERT SET (HOOK PREVIS 2, owner 2026-12-10 "cheat the shot"): the CAMERA spot was chosen FIRST (a search over the outer faces of the outermost
// big stems near the ground: open air outside, the meadow behind, the sun beside), then ONE extra first leaf (the stalk's own leaf geometry + material) rooted on
// that stem's surface and the hero on it. The placement is DATA (hook-shots.json row 2 `insert`: stem id, surface point, outward normal), the same on the farm as
// locally; it is ASSERTED on load: a ray back along the normal must hit THAT stem within .5 stud of the point, else a hard FAIL naming both ids (no fallback).
// The insert leaf exists only while a row-2 frame is rendered (an insert set: it is never in the row-1 frames, so R1a's MATCH is untouched).
// The hug (HUG2 pose data; pivots are XYZ Euler: [-~π/2, 0, θ] = the arm level and forward, opened θ to the side): body pressed to the bark (chest ~.7 stud
// from it), both arms reaching ROUND the stem (the far arm forward, ~20° down and ~50° wide round the curve of the bark (under his chin from the lens side), not straight out in front; the face-side arm reaches UP round the stem above his head,
// clinging: an arm on the lens side at chest height crossed his face in every lens spot, measured), head turned
// to the lens (the cheek on the bark), Face Pack 'scared'.
const HUG2 = {shoulder: [-1.2, 0, .85], upArm: [-2.55, 0, .3], leftHip: [-.12, 0, -.08], rightHip: [.1, 0, .08], lean: .06, chest: .7};
function heroHug2(p, yawDeg, headTurn) { const s = samplePose('idle', 0); s.pivots.rightShoulder = [HUG2.shoulder[0], 0, HUG2.shoulder[2]]; s.pivots.leftShoulder = [HUG2.shoulder[0], 0, -HUG2.shoulder[2]];
  s.pivots.leftHip = HUG2.leftHip; s.pivots.rightHip = HUG2.rightHip; if (headTurn > 0) s.pivots.leftShoulder = [HUG2.upArm[0], 0, -HUG2.upArm[2]]; else s.pivots.rightShoulder = [HUG2.upArm[0], 0, HUG2.upArm[2]];   // the face-side (near) arm reaches UP round the stem above his head (clinging): it never crosses the face
  s.pivots.head = [.05, headTurn, 0]; s.root.lean = HUG2.lean; applyPoseSample(hero, s, {position: p.toArray(), yaw: yawDeg * D}); hero.root.updateMatrixWorld(true); }
const INS = {leaf: null, check: null};
function insertCheck(ins) { if (INS.check) return INS.check; scene.updateMatrixWorld(true); const bark = []; stalk.stalk.traverse(m => { if (m.isMesh && m.visible) bark.push(m); });
  const P = new T.Vector3(...ins.point), n = new T.Vector3(...ins.normal).setY(0).normalize(); rc.set(P.clone().addScaledVector(n, 25), n.clone().negate()); rc.far = 40; const h = rc.intersectObjects(bark, false)[0];
  const got = h?.object.name ?? null, miss = h ? +h.point.distanceTo(P).toFixed(2) : null; INS.check = {want: ins.stem, got, missStuds: miss, pass: got === ins.stem && miss != null && miss <= .5,
    why: got !== ins.stem ? `FAIL: the insert stem is ${got} here, the plan says ${ins.stem}` : miss > .5 ? `FAIL: the ${got} surface is ${miss} studs from the planned point` : null}; return INS.check; }
function insertLeaf(ins) { if (INS.leaf) return INS.leaf; const P = new T.Vector3(...ins.point), n = new T.Vector3(...ins.normal).setY(0).normalize(), lift = ins.lift * D, out = n.clone().multiplyScalar(Math.cos(lift)).setY(Math.sin(lift)).normalize();
  const side = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), out).normalize(), up = new T.Vector3().crossVectors(out, side).normalize(), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(out, up, side.clone().negate()));
  const M = new T.Matrix4(); stalk.leaves.getMatrixAt(0, M); const len = new T.Vector3().setFromMatrixScale(M).x * ins.leafK;
  const L = new T.Mesh(stalk.leaves.geometry, stalk.leaves.material); L.name = 'leaf-insert'; L.castShadow = true; L.receiveShadow = true; L.position.copy(P).addScaledVector(n, -ins.sink); L.quaternion.copy(q); L.scale.setScalar(len); L.visible = false;
  scene.add(L); L.updateMatrixWorld(true); L.userData = {root: P.clone(), n, len}; INS.leaf = L; return L; }
// the standing spot: feet on the blade (a ray down onto it), the chest HUG2.chest studs from the bark (a ray back along the normal at chest height)
function insertSpot(ins) { const L = INS.leaf, bark = []; stalk.stalk.traverse(m => { if (m.isMesh && m.visible) bark.push(m); }); const {root, n} = L.userData; let best = null;
  for (let x = .5; x <= 6; x += .125) { const q = root.clone().addScaledVector(n, x - ins.sink); rc.set(q.clone().setY(q.y + 12), new T.Vector3(0, -1, 0)); rc.far = 30; const h = rc.intersectObject(L, false)[0]; if (!h) continue;
    const feet = h.point.clone(); rc.set(feet.clone().setY(feet.y + 3), n.clone().negate()); rc.far = 30; const b = rc.intersectObjects(bark, false)[0]; if (!b) continue;
    const sc = Math.abs(b.distance - HUG2.chest); if (!best || sc < best.sc) best = {sc, feet, barkD: b.distance, x}; }
  return best; }
// GROUND BELOW: ground pixels (meadow ground + grass + mud) in the frame's lower third (occluders drawn) > 0
function groundBelow() { const g = []; for (const o of [meadow?.group, mud?.mesh]) o?.traverse(m => m.isMesh && g.push(m)); maskCount(g, true); let n = 0, all = 0; for (let y = 0; y < Math.floor(MH / 3); y++) for (let x = 0; x < MW; x++) if (lastMask[(y * MW + x) * 4] > 127) n++;   // mask rows are bottom-up
  for (let i = 0; i < lastMask.length; i += 4) if (lastMask[i] > 127) all++; return {lowerThird: +(n / (MW * Math.floor(MH / 3))).toFixed(3), frame: +(all / (MW * MH)).toFixed(3), pass: n > 0}; }
function hpRow2i(v, ins) { return {title: `row 2 ${v.id}: ` + v.note, need: ['stalk', 'hero', 'meadow', 'mud', 'aerial'], f: (u = 0) => {
  setSun(); aerial.set(1); showTownSide(0, WORM.townSide); const chk = insertCheck(ins);
  if (!chk.pass) return {subjects: [hero.root], min: .25, kitOk: false, placement: chk, extra: {insert: chk}, focus: 20};
  const L = insertLeaf(ins); L.visible = true; const S0 = insertSpot(ins);
  if (!S0) return {subjects: [hero.root], min: .25, kitOk: false, placement: {...chk, pass: false, why: 'FAIL: no standable spot on the insert leaf'}, extra: {insert: chk}, focus: 20, after: () => { L.visible = false; }};
  const n = L.userData.n, toB = n.clone().negate(), feet = S0.feet.clone(), yawB = Math.atan2(toB.x, toB.z) / D, nAz = Math.atan2(n.x, n.z) / D;
  // the lens: v.th° round from the face normal (sign = the side), v.el° up; the head turns toward it (cheek on the bark), the kit frames him (CLOSE) and verifies the move
  const sideSign = Math.sign(v.th), lensAz = nAz + v.th, rel = ((lensAz - yawB + 540) % 360) - 180, headTurn = Math.sign(rel) * Math.min(v.turnMax ?? 90, Math.max(40, Math.abs(rel) - v.yaw));   // rel = the lens's azimuth from his facing (as HP row 2)
  heroHug2(feet, yawB, headTurn * D); setFace6(hero, v.face);
  const b = heroBox(), hb = partBox(arr(b), 'head', 'actor'), sub = [{name: 'hero', kind: 'thing', box: {min: [Math.min(feet.x - 1.2, hb.min[0]), feet.y + v.cutY, Math.min(feet.z - 1.2, hb.min[2])], max: [Math.max(feet.x + 1.2, hb.max[0]), b.max.y, Math.max(feet.z + 1.2, hb.max[2])]}}];
  const test = kitTest(rayObjs(), [['hero', heroSamples(), isHero]]); let S = null, shot = null, tried = 0;
  for (const dy of [0, 8, -8, 16]) { for (const de of [0, 6]) { tried++;
    const sh = {type: 'CLOSE', subjects: ['hero'], angle: {yaw: lensAz + dy * sideSign, el: v.el + de}, framing: {fov: v.fov, fill: v.fill, part: 'all'}, move: v.move.kind === 'static' ? {kind: 'static'} : {kind: v.move.kind, k: v.move.k, dir: v.move.dir ?? 1}, dur: 1};
    const c = solveShot(sh, sub, {aspect: camera.aspect, test, deocc: {step: .5, maxForward: .15, maxBack: .15}}); if (!S || (c.ok && !S.ok)) { S = c; shot = sh; } if (c.ok) break; } if (S.ok) break; }
  look(S.sample(u)); fitShadow(feet, 40);
  if (DEV && Q.has('dbg2')) { const P = feet.clone().addScaledVector(n, 14).add(new T.Vector3(0, 6, 0)).addScaledVector(new T.Vector3(-n.z, 0, n.x), 10); look({position: P.toArray(), target: feet.clone().setY(feet.y + 2.5).toArray(), fov: 45}); }   // ?dev only: an overview of the staging
  const groundY0 = (() => { rc.set(feet.clone().setY(feet.y - .3), new T.Vector3(0, -1, 0)); rc.far = 100; const g = rc.intersectObjects(meadow ? [meadow.group, ...(mud ? [mud.mesh] : [])] : [], true)[0]; return g ? g.point.y : 0; })();
  return {subjects: [hero.root], min: .25, kitOk: S.ok, face: true, ground: true, placement: chk, focus: camera.position.distanceTo(feet),
    extra: {kit: {ok: S.ok, why: S.why, slide: S.slide, fov: +camera.fov.toFixed(1), yaw: +shot.angle.yaw.toFixed(1), el: shot.angle.el, tried, lensFromNormal: v.th},
      insert: {...chk, stem: ins.stem, point: ins.point, normal: ins.normal, piece: 'leaf-insert (stalk leaf geometry + material, rooted on ' + ins.stem + ')', xStuds: S0.x, feetY: +feet.y.toFixed(2), aboveGround: +(feet.y - groundY0).toFixed(2), chestToBark: +S0.barkD.toFixed(2)},
      pose: 'hug2 (arms round the stem) + head turn ' + Math.round(headTurn) + '°', face: v.face, faceNote: "Face Pack has no eyes-shut face; '" + v.face + "' is the nearest mapped expression", move: {...v.move, u: +u.toFixed(3)}},
    after: () => { setFace6(hero, 'neutral'); L.visible = false; }}; }}; }
// ROW 2 v3 (HOOK PREVIS 3, owner 2026-12-11 "a real HUG"): the pose is DATA (hook-shots.json row 2 `hug`: the R6 joint pivots, XYZ radians, applied through the
// same applyPoseSample as every pose): the body faces the stem, pressed to the bark (chest `chest` studs from it), BOTH arms forward round it (shoulders turned
// forward, opened round the curve of the bark: at his scale the outermost big stem is a near-flat wall, so the hands lie flat on the bark beside his chest, the
// lens side's one where the bark curves away), the head turned back over the shoulder to the lens (capped at hug.turnMax), Face Pack scared, feet on the leaf.
function heroHug3(p, yawDeg, headTurn, H) { const s = samplePose('idle', 0); for (const k of ['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip']) s.pivots[k] = [...H.pivots[k]];
  s.pivots.head = [H.headTilt ?? 0, headTurn, 0]; s.root.lean = H.lean ?? 0; applyPoseSample(hero, s, {position: p.toArray(), yaw: yawDeg * D}); hero.root.updateMatrixWorld(true); }
// ARM-TO-BARK: the signed distance (studs) from his arms (and legs, reported) to the bark: points on each limb's surface (a 3 x 7 x 3 grid on its box), each
// measured (1) along the facet normal from outside (a point BEHIND the bark surface = negative: inside the stem) and (2) by the nearest bark hit over 26 ray
// directions (outside points). min <= 0 = an arm inside the bark = FAIL.
function limbBark(n) { const near = heroBox().expandByScalar(8), bark = []; stalk.stalk.traverse(m => { if (m.isMesh && m.visible && new T.Box3().setFromObject(m).intersectsBox(near)) bark.push(m); }); const out = {}, dirs = [];   // only the bark meshes near him (exact: a farther mesh cannot be nearer than 6 studs)
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) dirs.push(new T.Vector3(x, y, z).normalize());
  hero.root.traverse(m => { if (!m.isMesh || !/^(left|right)(Arm|Leg)$/.test(m.name)) return; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; let mn = Infinity;
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 6; j++) for (let k = 0; k <= 2; k++) { if (i % 2 && k % 2 && j % 6) continue;
      const q = new T.Vector3(b.min.x + (b.max.x - b.min.x) * i / 2, b.min.y + (b.max.y - b.min.y) * j / 6, b.min.z + (b.max.z - b.min.z) * k / 2).applyMatrix4(m.matrixWorld);
      rc.set(q.clone().addScaledVector(n, 30), n.clone().negate()); rc.far = 60; const h = rc.intersectObjects(bark, false)[0]; let d = h ? h.distance - 30 : Infinity;
      if (d > 0) for (const dv of dirs) { rc.set(q, dv); rc.far = Math.min(d, 6); const g = rc.intersectObjects(bark, false)[0]; if (g) d = Math.min(d, g.distance); }
      mn = Math.min(mn, d); }
    out[m.name] = +mn.toFixed(3); });
  const arms = Math.min(out.leftArm ?? Infinity, out.rightArm ?? Infinity); return {...out, armsMin: arms, pass: arms > 0}; }
function hpRow2h(v, ins, H) { return {title: `row 2 ${v.id}: ` + v.note, need: ['stalk', 'hero', 'meadow', 'mud', 'aerial'], f: (u = 0) => {
  setSun(); aerial.set(1); showTownSide(0, WORM.townSide); const chk = insertCheck(ins);
  if (!chk.pass) return {subjects: [hero.root], min: .25, kitOk: false, placement: chk, extra: {insert: chk}, focus: 20};
  const L = insertLeaf(ins); L.visible = true; const c0 = HUG2.chest; HUG2.chest = H.chest; const S0 = insertSpot(ins); HUG2.chest = c0;
  if (!S0) return {subjects: [hero.root], min: .25, kitOk: false, placement: {...chk, pass: false, why: 'FAIL: no standable spot on the insert leaf'}, extra: {insert: chk}, focus: 20, after: () => { L.visible = false; }};
  const n = L.userData.n, toB = n.clone().negate(), feet = S0.feet.clone(), yawB = Math.atan2(toB.x, toB.z) / D, nAz = Math.atan2(n.x, n.z) / D;
  if (H.back) { feet.addScaledVector(n, H.back); rc.set(feet.clone().setY(feet.y + 6), new T.Vector3(0, -1, 0)); rc.far = 20; const hh = rc.intersectObject(L, false)[0]; if (hh) feet.y = hh.point.y; }   // H.back: his feet moved out along the normal (re-seated on the blade)
  const sideSign = Math.sign(v.th) || 1, lensAz = nAz + v.th, rel0 = ((lensAz - yawB + 540) % 360) - 180, yawH = yawB + Math.sign(rel0) * (H.open ?? 0), rel = ((lensAz - yawH + 540) % 360) - 180;   // H.open: his body half-turned toward the lens side (deg)
  const headTurn = Math.sign(rel) * Math.min(H.turnMax, Math.max(40, Math.abs(rel) - v.yaw)); heroHug3(feet, yawH, headTurn * D, H); setFace6(hero, v.face);
  const b = heroBox(), hb = partBox(arr(b), 'head', 'actor'), sub = [{name: 'hero', kind: 'thing', box: {min: [Math.min(feet.x - 1.2, hb.min[0]), feet.y + v.cutY, Math.min(feet.z - 1.2, hb.min[2])], max: [Math.max(feet.x + 1.2, hb.max[0]), b.max.y, Math.max(feet.z + 1.2, hb.max[2])]}}];
  const test = kitTest(rayObjs(), [['hero', heroSamples(), isHero]]); let S = null, shot = null, tried = 0;
  for (const dy of [0, 8, -8, 16]) { for (const de of [0, 4]) { tried++;
    const sh = {type: 'CLOSE', subjects: ['hero'], angle: {yaw: lensAz - dy * sideSign, el: v.el + de}, framing: {fov: v.fov, fill: v.fill, part: 'all'}, move: v.move.kind === 'static' ? {kind: 'static'} : {kind: v.move.kind, k: v.move.k, dir: v.move.dir ?? 1}, dur: 1};
    const c = solveShot(sh, sub, {aspect: camera.aspect, test, deocc: {step: .5, maxForward: .15, maxBack: .15}}); if (!S || (c.ok && !S.ok)) { S = c; shot = sh; } if (c.ok) break; } if (S.ok) break; }
  look(S.sample(u)); fitShadow(feet, 40);
  const groundY0 = (() => { rc.set(feet.clone().setY(feet.y - .3), new T.Vector3(0, -1, 0)); rc.far = 100; const g = rc.intersectObjects(meadow ? [meadow.group, ...(mud ? [mud.mesh] : [])] : [], true)[0]; return g ? g.point.y : 0; })();
  const lb = limbBark(n);
  return {subjects: [hero.root], min: .25, kitOk: S.ok, face: true, faceCal: true, ground: true, groundMin: v.groundMin, armBark: lb, placement: chk, focus: camera.position.distanceTo(feet),
    extra: {kit: {ok: S.ok, why: S.why, slide: S.slide, fov: +camera.fov.toFixed(1), yaw: +shot.angle.yaw.toFixed(1), el: shot.angle.el, tried, lensFromNormal: v.th, lensFromHisFacing: +rel.toFixed(1)},
      insert: {...chk, stem: ins.stem, point: ins.point, normal: ins.normal, piece: 'leaf-insert (stalk leaf geometry + material, rooted on ' + ins.stem + ')', xStuds: S0.x, feetY: +feet.y.toFixed(2), aboveGround: +(feet.y - groundY0).toFixed(2), chestToBark: +S0.barkD.toFixed(2)},
      limbs: lb, pose: 'hug3 (hook-shots.json row 2 hug: both arms forward round the stem) + head turn ' + Math.round(headTurn) + '°', face: v.face, move: {...v.move, u: +u.toFixed(3)}},
    after: () => { setFace6(hero, 'neutral'); L.visible = false; }}; }}; }
// ROW 3: the lens under (or at) the Rain deck, near the stems; candidates scored: the kit's ray test + clearance + K-CLOUD ok, W1 visible, W1 SMALLEST on screen
function hpRow3(v) { return {title: `row 3 ${v.id}: ` + v.note, need: ['stalk', 'aerial', 'town0', 'meadow', 'land'], f: (u = 0) => {
  setSun(); aerial.set(1); const TP = showTownSide(0, WORM.townSide); hero.root.visible = false;
  const rain = stalk.tiers[1], y = deckBase(rain) - v.under, objs = rayObjs(), town = towns[0].prop, tc = boxOf(town).getCenter(new T.Vector3()), townAz = Math.atan2(tc.x, tc.z) / D; let best = null, tried = 0;
  for (const side of v.sides) for (const k of v.outs) for (const pitch of v.pitches) { tried++;
    const az = townAz + side, rS = stemSurfaceR(y, az); if (rS == null) continue; const d = new T.Vector3(Math.sin(az * D), 0, Math.cos(az * D)), P = d.clone().multiplyScalar(rS + k * 2 * rS).setY(y);
    const toAx = Math.atan2(-P.x, -P.z); let bo = null; for (let o = -60; o <= 60; o += .5) { const yw = toAx + o * D, tgt = P.clone().add(new T.Vector3(Math.sin(yw) * Math.cos(pitch * D), Math.sin(pitch * D), Math.cos(yw) * Math.cos(pitch * D)).multiplyScalar(300));
      const q = project({position: P.toArray(), target: tgt.toArray(), fov: v.fov}, [0, y, 0], camera.aspect); if (!(q.z > 0)) continue; const e = Math.abs(q.x - v.sx); if (!bo || e < bo.e) bo = {e, tgt}; }
    if (!bo) continue; const P0 = {position: P.toArray(), target: bo.tgt.toArray(), fov: v.fov}, poseAt = uu => movePose(P0, {kind: v.move.kind, k: v.move.studs * (v.move.kind === 'rise' ? 2 : 1) / 300, dir: v.move.dir ?? 1}, SM(uu), 0);
    const chk = checkMove(poseAt, kitTest(objs, [['stalk', stalkSamples().filter(p => Math.abs(p.y - y) < 260), isStalk, .3]])); look(poseAt(u)); const tg = townGate(town), tg2 = {...tg, maxH: .06};
    const nearD = rS * (1 + 2 * k) - rS, ok = chk.ok && tg.coverage > .0005 && tg.unoccluded >= .5, sc = (ok ? 0 : 1e3) + tg.screenH;
    if (!best || sc < best.sc) best = {sc, P0, poseAt, side, k, pitch, rS, nearD, chk, town: tg2, ok}; }
  if (!best) return {subjects: [stalk.stalk], min: .08, kcloud: true, kitOk: false, extra: {kit: {ok: false, why: 'no candidate', tried}}, focus: 400, after: () => { hero.root.visible = true; }};
  look(best.poseAt(u)); fitShadow(new T.Vector3(0, 300, 0), 1500);
  return {subjects: [stalk.stalk], min: .08, kcloud: true, kitOk: best.chk.ok, townTiny: town, nearStalk: v.nearR, drop: true, focus: 400,
    extra: {kit: {ok: best.chk.ok, side: best.side, townAz: +townAz.toFixed(1), standOffWidths: best.k, pitch: best.pitch, fov: v.fov, sx: v.sx, tried, check: best.chk}, camY: +camera.position.y.toFixed(1), camR: +Math.hypot(camera.position.x, camera.position.z).toFixed(1),
      stemR: +best.rS.toFixed(1), stemsFromLens: +best.nearD.toFixed(1), rainBase: +deckBase(rain).toFixed(1), town: TP, townDist: +camera.position.clone().setY(0).distanceTo(tc.clone().setY(0)).toFixed(1), move: {...v.move, u: +u.toFixed(3)}},
    after: () => { hero.root.visible = true; }}; }}; }
// ROW 3 v2 (HOOK PREVIS 2, owner 2026-12-10: "the camera at White / Gold height beside the stalk, looking AWAY from W1 out over the fields"; W1 does not move):
// the view azimuth = W1's azimuth + 180° + v.yaws[i] (the town BEHIND the lens), the pitch from v.pitches; the lens sits beside the stalk so the stalk's axis lands
// at screen x = v.sx (the near stalk solid at the frame's edge), v.outs stem widths off the stems' surface at that height; height from v.at = {deck, side, by}
// (over: by studs above the deck's top; under: below its base; between: halfway between two decks). Candidates in plan order; the first one whose move clears
// the kit's ray test + K-CLOUD + the town gate (W1 out of frame or <= .06) wins (deterministic). Move: rise / drift (pure in u).
function lensY(at) { const tg = n => stalk.tiers.find(t => t.name === 'tier-' + n); if (at.side === 'over') return deckTop(tg(at.deck)) + at.by; if (at.side === 'under') return deckBase(tg(at.deck)) - at.by;
  return (deckTop(tg(at.deck)) + deckBase(tg(at.to))) / 2 + (at.by ?? 0); }
function hpRow3g(v) { return {title: `row 3 ${v.id}: ` + v.note, need: ['stalk', 'aerial', 'town0', 'meadow', 'land'], f: (u = 0) => {
  setSun(); aerial.set(1); const TP = showTownSide(0, WORM.townSide); hero.root.visible = false;
  const y = lensY(v.at), objs = rayObjs(), town = towns[0].prop, tc = boxOf(town).getCenter(new T.Vector3()), townAz = Math.atan2(tc.x, tc.z) / D, tanH = Math.tan(v.fov / 2 * D) * camera.aspect; let pick = null, first = null, tried = 0;
  cands: for (const yo of v.yaws) for (const pitch of v.pitches) for (const k of v.outs) { tried++;
    const az = townAz + 180 + yo, f = new T.Vector3(Math.sin(az * D), 0, Math.cos(az * D)), right = new T.Vector3(-f.z, 0, f.x), al = Math.atan(v.sx * tanH);   // the axis at screen x = sx (horizontal angle al from the view)
    const toAx = f.clone().multiplyScalar(Math.cos(al)).addScaledVector(right, Math.sin(al)), azS = Math.atan2(-toAx.x, -toAx.z) / D, rS = stemSurfaceR(y, azS); if (rS == null) continue;
    const P = toAx.clone().multiplyScalar(-(rS + k * 2 * rS)).setY(y), tgt = P.clone().add(new T.Vector3(f.x * Math.cos(pitch * D), Math.sin(pitch * D), f.z * Math.cos(pitch * D)).multiplyScalar(300));
    const P0 = {position: P.toArray(), target: tgt.toArray(), fov: v.fov}, poseAt = uu => movePose(P0, {kind: v.move.kind, k: v.move.studs * (v.move.kind === 'rise' ? 2 : 1) / 300, dir: v.move.dir ?? 1}, SM(uu), 0);
    const chk = checkMove(poseAt, kitTest(objs, [['stalk', stalkSamples().filter(p => Math.abs(p.y - y) < 260), isStalk, .3]])); look(poseAt(u)); const tg = townGate(town), townOk = tg.coverage <= .0005 || tg.screenH <= .06;
    const c = {P0, poseAt, yo, pitch, k, rS, azS, chk, town: tg, townOk, ok: chk.ok && townOk}; first = first ?? c; if (c.ok) { pick = c; break cands; } }
  const best = pick ?? first; if (!best) return {subjects: [stalk.stalk], min: .08, kcloud: true, kitOk: false, extra: {kit: {ok: false, why: 'no candidate', tried}}, focus: 400, after: () => { hero.root.visible = true; }};
  let gaps = null, gapGate = null, fills = v.fill ? resolveFills(v, best.poseAt(0)) : null; if (v.gap) { gaps = resolveGaps(v, best.poseAt(0)); const secs = openGaps(v, gaps); const bad = [...gaps.filter(g => !g.c || !g.clearOfCollar), ...(fills ?? []).filter(f => !f.c)];
    gapGate = {decks: gaps.length, pass: !bad.length, ...(bad.length ? {why: 'FAIL: ' + bad.map(g => g.deck + ' ' + (g.why ?? 'hole reaches the stalk collar')).join('; ')} : {}), ...(secs ? {reintegrateSeconds: secs} : {})}; }
  look(best.poseAt(u)); fitShadow(new T.Vector3(0, 300, 0), 1800);
  return {subjects: [stalk.stalk], min: .08, kcloud: true, kitOk: best.ok, townAway: town, nearStalk: v.nearR, drop: true, cshadow: true, focus: 400, groundF: v.groundF ?? null, gapGate, gapHole: (() => { const g = gaps?.find(x => x.c); return g ? {y: g.world[1], c: [g.world[0], g.world[2]], r: g.r * (1 - (v.gap.soft ?? .3))} : null; })(),
    extra: {kit: {ok: best.chk.ok, picked: !!pick, lookAz: +(townAz + 180 + best.yo).toFixed(1), townAz: +townAz.toFixed(1), yawFromAway: best.yo, standOffWidths: best.k, pitch: best.pitch, fov: v.fov, sx: v.sx, tried, check: best.chk},
      at: v.at, camY: +camera.position.y.toFixed(1), camR: +Math.hypot(camera.position.x, camera.position.z).toFixed(1), stemR: +best.rS.toFixed(1), town: TP,
      townDist: +camera.position.clone().setY(0).distanceTo(tc.clone().setY(0)).toFixed(1), decks: Object.fromEntries(stalk.tiers.map(t => [t.name.replace('tier-', ''), [+deckBase(t).toFixed(0), +deckTop(t).toFixed(0)]])), move: {...v.move, u: +u.toFixed(3)}, ...(gaps ? {gaps, gapSpec: v.gap} : {}), ...(fills ? {fills, fillSpec: v.fill} : {})},
    after: () => { hero.root.visible = true; }}; }}; }
// ROW 3 v3 GAP (HOOK PREVIS 3, owner 2026-12-11 "a big GAP in the deck below / ahead of the camera, so you look down at GREEN fields far below"): LOCAL DECK
// COVERAGE as data (hook-shots.json row 3 variant `gap` = {aim: [x, y] NDC, cone (deg), decks, soft, rim}): resolved ONCE per variant from its base pose (u = 0):
// the ray through the screen point `aim` meets each listed deck's middle height there; that deck's coverage gets a hole of radius tan(cone) × the ray length (one
// cone = one shaft of clear air down to the ground), fixed in the world for the whole move (stateless in u). The hole must stay outside the stalk collar (else
// FAIL). The decks' cloud-shadow sheets are re-integrated from the same density (so no shadow without its cloud). Closed again after the frame.
const GAPS = {cache: {}, fills: {}, open: null};
function deckOf(name) { return stalk.tiers.find(t => t.name === 'tier-' + name); }
function proxyOf(tg) { return tg.children.find(c => /^cloudshadow/.test(c.name)) ?? null; }
function reproxy(tg) { const px = proxyOf(tg); if (!px) return null; const t0 = performance.now(), M = deckOpacityMap(tg.userData.vol, {slant: 1 / Math.max(.2, SUN.dir.y), steps: 32}), d = px.material.alphaMap.image.data;
  for (let k = 0; k < M.alpha.length; k++) { const v = Math.round(255 * M.alpha[k]); d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = v; } px.material.alphaMap.needsUpdate = true; return +((performance.now() - t0) / 1000).toFixed(1); }
function resolveGaps(v, pose) { if (GAPS.cache[v.id]) return GAPS.cache[v.id]; look(pose); const G = v.gap, r = new T.Raycaster(); r.setFromCamera(new T.Vector2(...G.aim), camera); const o = r.ray.origin, d = r.ray.direction, out = [];
  for (const name of G.decks) { const tg = deckOf(name), m = tg.children.find(c => /^cloudvol-/.test(c.name)), P = tg.userData.vol, ym = (deckBase(tg) + deckTop(tg)) / 2, t = (ym - o.y) / d.y;
    if (!(t > 0)) { out.push({deck: name, why: 'FAIL: the aim ray does not reach this deck'}); continue; } const w = o.clone().addScaledVector(d, t); m.updateMatrixWorld(true);
    const l = w.clone().applyMatrix4(m.matrixWorld.clone().invert()), sc = new T.Vector3().setFromMatrixScale(m.matrixWorld).x, Rc = Math.tan(G.cone * D) * t / sc, collar = P.rIn * CLOUDDECK.collar.k, rr = Math.hypot(l.x, l.z);
    const Rmax = (rr - collar * 1.15) / (1 + (G.rim ?? 0)), R = Math.min(Rc, Rmax);   // the hole never reaches the stalk collar: clamped there (reported), never cut into it
    out.push({deck: name, c: [+l.x.toFixed(1), +l.z.toFixed(1)], r: +R.toFixed(1), cone: +Rc.toFixed(1), clamped: R < Rc, world: w.toArray().map(x => +x.toFixed(0)), rayLen: +t.toFixed(0), axisDist: +rr.toFixed(0), collarR: +collar.toFixed(0), clearOfCollar: R > 0 && rr - R * (1 + (G.rim ?? 0)) > collar}); }
  GAPS.cache[v.id] = out; return out; }
function openGaps(v, gaps) { const key = v.id; if (GAPS.open === key) return null; closeGaps(); const secs = {}, fills = GAPS.fills[key] ?? [], touched = new Set();
  for (const g of gaps) { if (!g.c) continue; const tg = deckOf(g.deck), m = tg.children.find(c => /^cloudvol-/.test(c.name)); setDeckGap(m, tg.userData.vol, {c: g.c, r: g.r, soft: v.gap.soft, rim: v.gap.rim}); touched.add(tg); }
  for (const f of fills) { if (!f.c) continue; const tg = deckOf(f.deck), m = tg.children.find(c => /^cloudvol-/.test(c.name)); setDeckFill(m, tg.userData.vol, {c: f.c, r: f.r, soft: v.fill.soft, k: v.fill.k}); touched.add(tg); }
  for (const tg of touched) secs[tg.name.replace('tier-', '')] = reproxy(tg);
  GAPS.open = key; return secs; }
function closeGaps() { if (!GAPS.open) return; for (const tg of stalk.tiers) { if (!tg.userData.vol.gap && !tg.userData.vol.fill) continue; const m = tg.children.find(c => /^cloudvol-/.test(c.name)); setDeckGap(m, tg.userData.vol, null); setDeckFill(m, tg.userData.vol, null); reproxy(tg); } GAPS.open = null; }
// HOOK PREVIS 4 FILL (owner 2026-12-11 row 3 "no ghosts": the pale stem / collar shapes seen through the thin parts of the deck right under the lens): LOCAL DECK
// DENSITY as data (hook-shots.json row 3 variant `fill` = {aim: [x, y] NDC, cone (deg), decks, soft, k}), resolved ONCE per variant from its base pose exactly like
// the gap (the ray through `aim` meets each listed deck's middle height; radius tan(cone) × the ray length): inside it the deck has no cell holes and its density
// × k (parts/cloudvol.js deckFillMask / setDeckFill), fixed in the world for the whole move; its cloud-shadow sheet re-integrated from the same density.
function resolveFills(v, pose) { if (GAPS.fills[v.id]) return GAPS.fills[v.id]; look(pose); const F = v.fill, r = new T.Raycaster(); r.setFromCamera(new T.Vector2(...F.aim), camera); const o = r.ray.origin, d = r.ray.direction, out = [];
  for (const name of F.decks) { const tg = deckOf(name), m = tg.children.find(c => /^cloudvol-/.test(c.name)), ym = (deckBase(tg) + deckTop(tg)) / 2, t = (ym - o.y) / d.y;
    if (!(t > 0)) { out.push({deck: name, why: 'FAIL: the fill aim ray does not reach this deck'}); continue; } const w = o.clone().addScaledVector(d, t); m.updateMatrixWorld(true);
    const l = w.clone().applyMatrix4(m.matrixWorld.clone().invert()), sc = new T.Vector3().setFromMatrixScale(m.matrixWorld).x;
    out.push({deck: name, c: [+l.x.toFixed(1), +l.z.toFixed(1)], r: +(Math.tan(F.cone * D) * t / sc).toFixed(1), k: F.k, world: w.toArray().map(x => +x.toFixed(0)), rayLen: +t.toFixed(0)}); }
  GAPS.fills[v.id] = out; return out; }
// TOWN AWAY (row 3 v2): W1 out of frame (coverage 0), or a speck at the edge (its projected box height <= .06)
function townAway(prop) { const g = townGate(prop), out = g.coverage <= .0005; return {coverage: g.coverage, screenH: g.screenH, out, maxH: .06, pass: out || g.screenH <= .06}; }
// CLOUD SHADOW (row 3 v2, "the decks read as floating"): the ground pixels (meadow / far land) that the deck shadows darken by >= 4 % (the same frame rendered with
// the caster sheets hidden, decks not drawn in both); >= 1 % of the frame
function cloudShadowGate(w, h, focus) { const prox = []; scene.traverse(o => { if (/^cloudshadow/.test(o.name)) prox.push(o); }); if (!prox.length) return {pass: false, why: 'no cloud-shadow casters (&cshadow)'};
  const grounds = new Set(); for (const o of [meadow?.group, mud?.mesh, horizon?.mesh, farland?.group]) o?.traverse(m => m.isMesh && grounds.add(m));
  const saved = []; scene.traverse(o => { if (!o.isMesh) return; saved.push([o, o.material, o.visible]); if (/cloudvol|mist|fog/.test(o.name)) { o.visible = false; return; } if (/^cloudshadow/.test(o.name)) return; o.material = grounds.has(o) ? WHITE : BLACK; });
  const bg = scene.background, env = scene.environment; scene.background = null; scene.environment = null; renderer.setRenderTarget(mrt); renderer.setClearColor('#000', 1); renderer.clear(); renderer.render(scene, camera);
  renderer.readRenderTargetPixels(mrt, 0, 0, MW, MH, px); renderer.setRenderTarget(null); for (const [o, m, vv] of saved) { o.material = m; o.visible = vv; } scene.background = bg; scene.environment = env; const gm = px.slice();
  const V = vols(), P = {w, h, exposure: EXPO, dofK: 0, focus, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}; V.forEach(o => { o.visible = false; });
  post.render(scene, camera, P); const Lon = lumaFrame(MW, MH); prox.forEach(o => { o.visible = false; }); post.render(scene, camera, P); const Loff = lumaFrame(MW, MH); prox.forEach(o => { o.visible = true; }); V.forEach(o => { o.visible = true; });
  let g = 0, sh = 0; for (let y = 0; y < MH; y++) { const yi = MH - 1 - y; for (let x = 0; x < MW; x++) if (gm[(yi * MW + x) * 4] > 127) { g++; if (Lon[y * MW + x] < Loff[y * MW + x] * .96) sh++; } }
  return {groundShare: +(g / (MW * MH)).toFixed(3), shadowShare: +(sh / (MW * MH)).toFixed(3), ofGround: g ? +(sh / g).toFixed(3) : 0, min: .01, pass: sh / (MW * MH) >= .01}; }
// GATES (HOOK PREVIS, computed AFTER the tile's png is captured, so they never touch the saved frame):
// TOWN TINY: W1's projected box height <= .06 of the frame (and visible), the visible mask height reported
function townTiny(prop) { const g = townGate(prop); maskCount([prop], true); let y0 = MH, y1 = -1; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (lastMask[(y * MW + x) * 4] > 127) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); break; }
  return {screenH: g.screenH, visibleMaskH: y1 >= y0 ? +((y1 - y0 + 1) / MH).toFixed(3) : 0, coverage: g.coverage, unoccluded: g.unoccluded, maxH: .06, pass: g.coverage > .0005 && g.screenH <= .06}; }
// NEAR STALK: the stalk pixels whose surface is within R studs of the lens keep >= 85 % of their haze-off RMS contrast (per frame row, decks not drawn, as HW3 haze)
const NEARW = new T.MeshBasicMaterial({color: '#fff', fog: false}); NEARW.onBeforeCompile = sh => { sh.uniforms.uNR = {value: 300}; NEARW.userData.sh = sh;
  sh.vertexShader = 'varying vec3 vNW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vNW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = 'uniform float uNR; varying vec3 vNW;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (distance(vNW, cameraPosition) > uNR) gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);'); };
function nearStalk(R, w, h, focus) { NEARW.userData.sh && (NEARW.userData.sh.uniforms.uNR.value = R); const saved = [], subj = new Set(); stalk.stalk.traverse(o => o.isMesh && subj.add(o));
  scene.traverse(o => { if (!o.isMesh) return; saved.push([o, o.material, o.visible]); if (hidden(o)) { o.visible = false; return; } o.material = subj.has(o) ? NEARW : BLACK; });
  const bg = scene.background, env = scene.environment; scene.background = null; scene.environment = null;
  renderer.setRenderTarget(mrt); renderer.setClearColor('#000', 1); renderer.clear(); renderer.render(scene, camera); if (NEARW.userData.sh) NEARW.userData.sh.uniforms.uNR.value = R; renderer.clear(); renderer.render(scene, camera);
  renderer.readRenderTargetPixels(mrt, 0, 0, MW, MH, px); renderer.setRenderTarget(null); for (const [o, m, vv] of saved) { o.material = m; o.visible = vv; } scene.background = bg; scene.environment = env;
  hazeMask = px.slice(); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) n++; if (n < MW * MH * .01) return {share: +(n / (MW * MH)).toFixed(3), R, pass: false, why: 'no stalk within ' + R + ' studs of the lens'};
  const V = vols(), k0 = aerial.k, P = {w, h, exposure: EXPO, dofK: 0, focus, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}, rows = L => { let s = 0, c = 0; for (let y = 0; y < MH; y++) { const yi = MH - 1 - y, v = []; for (let x = 0; x < MW; x++) if (hazeMask[(yi * MW + x) * 4] > 127) v.push(L[y * MW + x] / 255); if (v.length < 6) continue; const m = v.reduce((a, b) => a + b, 0) / v.length; s += Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); c++; } return c ? s / c : 0; };
  const all = L => { let s = 0, c = 0; const v = []; for (let y = 0; y < MH; y++) { const yi = MH - 1 - y; for (let x = 0; x < MW; x++) if (hazeMask[(yi * MW + x) * 4] > 127) v.push(L[y * MW + x] / 255); } const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };
  V.forEach(o => { o.visible = false; }); aerial.set(1); post.render(scene, camera, P); const Lon = lumaFrame(MW, MH); aerial.set(0); post.render(scene, camera, P); const Loff = lumaFrame(MW, MH); aerial.set(k0); V.forEach(o => { o.visible = true; });
  const on = rows(Lon), off = rows(Loff), ratio = off > 0 ? on / off : 0;
  return {R, share: +(n / (MW * MH)).toFixed(3), rmsOn: +on.toFixed(4), rmsOff: +off.toFixed(4), ratio: +ratio.toFixed(3), wholeRatio: +(all(Lon) / (all(Loff) || 1)).toFixed(3), need: '>= .85', pass: ratio >= .85}; }
// DROP: the ground far below reads THROUGH the decks: ground pixels (meadow / mud / fields / town / far hills) whose luma barely changes when the decks are drawn
// (|dL| < .05: no cloud in front of them) cover >= 5 % of the frame, and the lens is >= 300 studs above that ground
function dropGate(w, h, focus, Lwith, RGBwith = null) { const grounds = new Set(); for (const o of [meadow?.group, mud?.mesh, horizon?.mesh, farland?.group, towns[0]?.prop]) o?.traverse(m => m.isMesh && grounds.add(m));
  const saved = []; scene.traverse(o => { if (!o.isMesh) return; saved.push([o, o.material, o.visible]); if (/cloudvol|^cloudshadow|mist|fog/.test(o.name)) { o.visible = false; return; }   /* the caster-only cloud-shadow sheets are not occluders */ o.material = grounds.has(o) ? WHITE : BLACK; });
  const bg = scene.background, env = scene.environment; scene.background = null; scene.environment = null; renderer.setRenderTarget(mrt); renderer.setClearColor('#000', 1); renderer.clear(); renderer.render(scene, camera);
  renderer.readRenderTargetPixels(mrt, 0, 0, MW, MH, px); renderer.setRenderTarget(null); for (const [o, m, vv] of saved) { o.material = m; o.visible = vv; } scene.background = bg; scene.environment = env; const gm = px.slice();
  const V = vols(); V.forEach(o => { o.visible = false; }); post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, focus, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}); const Lno = lumaFrame(MW, MH); V.forEach(o => { o.visible = true; });
  let g = 0, clear = 0; const cm = []; for (let y = 0; y < MH; y++) { const yi = MH - 1 - y; for (let x = 0; x < MW; x++) if (gm[(yi * MW + x) * 4] > 127) { g++; if (Math.abs(Lwith[y * MW + x] - Lno[y * MW + x]) < 12.75) { clear++; cm.push(y * MW + x); } } }
  const s = clear / (MW * MH); return {groundShare: +(g / (MW * MH)).toFixed(3), throughGaps: +s.toFixed(3), lensAboveGround: +camera.position.y.toFixed(1), min: .05, pass: s >= .05 && camera.position.y >= 300, ...(RGBwith ? {colour: groundColour(RGBwith, cm), idx: cm} : {})}; }
// HOOK PREVIS 3 GROUND COLOUR (row 3): the colourfulness F (lookmetrics' Hasler-Süsstrunk formula, 0-255 channels) of the final frame's pixels where the ground is
// seen THROUGH the decks (the drop gate's clear-ground mask: ground drawn, no cloud in front); the near ground below must keep its colour, haze only far away
// (PREVIS 3) `hole` = {y, c: [x, z], r} (world): only the pixels whose view ray crosses height y inside that circle (the top gapped deck's open core) count
function inHole(idx, hole) { if (!hole) return idx; const o = camera.position, v = new T.Vector3(), out = [];
  for (const i of idx) { const x = i % MW, y = Math.floor(i / MW); v.set((x + .5) / MW * 2 - 1, 1 - (y + .5) / MH * 2, .5).unproject(camera).sub(o); if (v.y >= 0) continue; const t = (hole.y - o.y) / v.y;
    if (Math.hypot(o.x + v.x * t - hole.c[0], o.z + v.z * t - hole.c[1]) < hole.r) out.push(i); } return out; }
function groundColour(RGB, idx) { if (idx.length < 50) return {pixels: idx.length, F: 0, pass: false, why: 'FAIL: < 50 ground pixels seen through the decks'}; let mr = 0, my = 0; const rg = [], yb = [];
  for (const i of idx) { const r = RGB[i * 4], g = RGB[i * 4 + 1], b = RGB[i * 4 + 2], a = r - g, c = .5 * (r + g) - b; rg.push(a); yb.push(c); mr += a; my += c; } mr /= idx.length; my /= idx.length;
  const sd = (v, m) => Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length), F = Math.hypot(sd(rg, mr), sd(yb, my)) + .3 * Math.hypot(mr, my);
  let G = 0; for (const i of idx) G += RGB[i * 4 + 1]; return {pixels: idx.length, F: +F.toFixed(1), meanRG: +mr.toFixed(1), meanYB: +my.toFixed(1), meanG: +(G / idx.length).toFixed(1)}; }
// FACE: the face decal faces the lens (<= 75° off) and >= 90 % unoccluded, inside the frame
// the decal's lowest rows sit in the neck seam inside his own torso top at EVERY angle (measured R2a dev: .848 with, .986 without the torso), so his torso is not
// counted as an occluder; his arms, legs, the leaf, the stems and the world are (raw = with the torso, reported)
function faceGate(minUn = .9) { const fl = hero.faceLayer; if (!fl) return {pass: false, why: 'no face layer'}; const raw = visibility([fl], 0), tor = []; hero.root.traverse(o => { if (o.isMesh && o.name === 'torso' && o.visible) { tor.push(o); o.visible = false; } });
  const v = visibility([fl], 0), q = new T.Quaternion(); tor.forEach(o => { o.visible = true; }); hero.pivots.head.getWorldQuaternion(q);
  const fwd = new T.Vector3(0, 0, 1).applyQuaternion(q), toCam = camera.position.clone().sub(fl.getWorldPosition(new T.Vector3())).normalize(), off = Math.acos(Math.max(-1, Math.min(1, fwd.dot(toCam)))) / D;
  return {offLensDeg: +off.toFixed(1), coverage: v.coverage, unoccluded: v.unoccluded, unoccludedWithTorso: raw.unoccluded, pass: tor.length === 1 && off <= 75 && v.unoccluded >= minUn && v.coverage > .002}; }
// HOOK PREVIS 3 FACE GATE CALIBRATION (owner 2026-12-11; the gate stays ON): the pass line is calibrated on the REAL hero, never on the failing frames. Tile FREF =
// the approved red-bear-beanie hero (cast/hero-beanie.json: same hat + hair, Face Pack) standing on the open meadow, a FRONTAL CU in neutral light (the sun behind
// the lens), measured by the SAME faceGate() code: its `unoccluded` is the reference (the hat brim + hair cover part of the decal even straight on). The pass line
// = reference − margin (hook-shots.json faceGate.margin). The stored reference (hook-shots.json faceGate.reference, from a farm FREF) is used when present; the
// live FREF is then re-measured and must agree within faceGate.drift (else FAIL); with none stored the live FREF of this page is the reference (rendered first).
const FREF = {live: null};
function faceGateCal() { const FG = HS?.faceGate; if (!FG) return faceGate(); const st = FG.reference?.unoccluded ?? null, ref = st ?? FREF.live?.unoccluded ?? null;
  if (ref == null) return {...faceGate(), pass: false, why: 'FAIL: no face reference (FREF not rendered on this page and none stored in hook-shots.json)'};
  const line = +(ref - FG.margin).toFixed(3), g = faceGate(line); return {...g, reference: ref, refSource: st != null ? 'stored (hook-shots.json faceGate.reference)' : 'live FREF (this page)', margin: FG.margin, line}; }
function hpFaceRef(FG, ins) { return {title: 'FACE REFERENCE: the approved hero, frontal CU, neutral light (the face gate calibration)', need: ['hero', 'meadow'], f: () => {
  setSun(); aerial.set(1); showTownSide(0, WORM.townSide); const R = FG.ref, n = new T.Vector3(...ins.normal).setY(0).normalize(), P0 = new T.Vector3(...ins.point).addScaledVector(n, R.out);
  rc.set(P0.clone().setY(60), new T.Vector3(0, -1, 0)); rc.far = 200; const g = rc.intersectObjects(meadow ? [meadow.group, ...(mud ? [mud.mesh] : [])] : [], true)[0], feet = P0.clone().setY(g ? g.point.y : 0);
  const sh = dirAz(sunAz()), camAz = Math.atan2(sh.x, sh.z) / D;   // the lens on the sun's side (the sun behind the lens: neutral, frontal light); he faces it
  applyPoseSample(hero, samplePose('idle', 0), {position: feet.toArray(), yaw: camAz * D}); hero.root.updateMatrixWorld(true); setFace6(hero, R.face);
  const b = heroBox(), hb = partBox(arr(b), 'head', 'actor'), sub = [{name: 'hero', kind: 'thing', box: {min: [hb.min[0], b.max.y - R.span, hb.min[2]], max: [hb.max[0], b.max.y, hb.max[2]]}}];
  const test = kitTest(rayObjs(), [['hero', heroSamples(), isHero]]), S = solveShot({type: 'CLOSE', subjects: ['hero'], angle: {yaw: camAz, el: R.el}, framing: {fov: R.fov, fill: R.fill, part: 'all'}, move: {kind: 'static'}, dur: 1}, sub, {aspect: camera.aspect, test, deocc: {step: .5, maxForward: .15, maxBack: .15}});
  look(S.sample(0)); fitShadow(feet, 40);
  return {subjects: [hero.root], min: .25, kitOk: S.ok, faceRef: true, focus: camera.position.distanceTo(feet), extra: {kit: {ok: S.ok, why: S.why, fov: +camera.fov.toFixed(1), camAz: +camAz.toFixed(1), el: R.el}, feet: feet.toArray().map(v => +v.toFixed(2)), face: R.face, cast: 'cast/hero-beanie.json', light: 'the one sun behind the lens (frontal)'},
    after: () => { setFace6(hero, 'neutral'); }}; }}; }
// the reference's own spread: the same face gate with the lens nudged ±6° round / up / down from the frontal pose (shows how much the value moves with framing alone)
function faceRefSpread() { const P = camPose(), c = new T.Vector3(...P.position), hb = partBox(arr(heroBox()), 'head', 'actor'), H = new T.Vector3((hb.min[0] + hb.max[0]) / 2, (hb.min[1] + hb.max[1]) / 2, (hb.min[2] + hb.max[2]) / 2), out = [];
  for (const [dy, de] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) { const v = c.clone().sub(H), r = v.length(), az = Math.atan2(v.x, v.z) + dy * D, el = Math.asin(v.y / r) + de * D, q = H.clone().add(new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(r));
    look({position: q.toArray(), target: H.toArray(), fov: P.fov}); out.push({dYaw: dy, dEl: de, unoccluded: faceGate().unoccluded}); }
  look(P); const u = out.map(o => o.unoccluded); return {nudges: out, min: Math.min(...u), max: Math.max(...u)}; }
const HS = HP ? await fetchJson('stories/last-floor/hook-shots.json') : null, HPV = {};
if (HP) { for (const k of Object.keys(TILES)) delete TILES[k];
  if (HS.faceGate && (Q.get('rows') ?? '1,2,3').split(',').map(Number).includes(2)) { const r2 = HS.rows.find(r => r.row === 2); TILES[HS.faceGate.ref.tile] = hpFaceRef(HS.faceGate, r2.insert); HPV[HS.faceGate.ref.tile] = {row: 0, syncU: 0}; }   // FREF first (the live reference)
  for (const row of HS.rows) if ((Q.get('rows') ?? '1,2,3').split(',').map(Number).includes(row.row)) for (const v of row.variants) { HPV[v.id] = {row: row.row, syncU: row.syncU};
    TILES[v.id] = row.row === 1 ? hpRow1(v) : row.row === 2 ? (v.hug3 ? hpRow2h(v, row.insert, {...row.hug, ...(v.hug ?? {}), pivots: {...row.hug.pivots, ...(v.hug?.pivots ?? {})}}) : v.insert ? hpRow2i(v, row.insert) : hpRow2(v)) : v.at ? hpRow3g(v) : hpRow3(v); } }
// ROW-1 hero gate: the hero's on-screen height (his visible mask rows, clipped to the frame) >= 1/6, >= 90 % unoccluded, his head (face) inside the frame
function heroGate() { const v = visibility([hero.root], 0); maskCount([hero.root], false); let y0 = MH, y1 = -1; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (lastMask[(y * MW + x) * 4] > 127) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); break; }
  const hh = y1 >= y0 ? (y1 - y0 + 1) / MH : 0, hb = partBox(arr(heroBox()), 'head', 'actor'); let headIn = true; for (const x of [hb.min[0], hb.max[0]]) for (const y of [hb.min[1], hb.max[1]]) for (const z of [hb.min[2], hb.max[2]]) { const q = new T.Vector3(x, y, z).project(camera); if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1 || q.z >= 1) headIn = false; }
  return {screenH: +hh.toFixed(3), min: +(1 / 6).toFixed(3), unoccluded: v.unoccluded, headInFrame: headIn, pass: hh >= 1 / 6 && v.unoccluded >= .9 && headIn}; }
// RULE (HW3 haze curve): the stalk's bottom-third RMS contrast with haze >= 85 % of the same with haze OFF, and the top third's ratio clearly lower (>= .10 under)
function hazeOnOff(w, h, focus) { const V = vols(), k0 = aerial.k, P = {w, h, exposure: EXPO, dofK: 0, focus: focus ?? 50, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true};
  V.forEach(o => { o.visible = false; }); aerial.set(1); post.render(scene, camera, P); const Lon = lumaFrame(MW, MH), on = hazeRows(Lon), gOn = hazeGate(Lon); aerial.set(0); post.render(scene, camera, P); const Loff = lumaFrame(MW, MH), off = hazeRows(Loff), gOff = hazeGate(Loff); aerial.set(k0); V.forEach(o => { o.visible = true; });
  if (!(off.bottom > 0) || !(off.top > 0)) return {pass: false, why: 'no visible stalk', on, off};
  const bot = on.bottom / off.bottom, top = on.top / off.top; return {bottomOn: on.bottom, bottomOff: off.bottom, topOn: on.top, topOff: off.top, bottomRatio: +bot.toFixed(3), topRatio: +top.toFixed(3), need: 'bottom >= .85, top <= bottom - .10',
    measure: 'RMS luma contrast per frame row inside each third of the visible stalk (mean over rows), so the haze ramp up the stalk is not counted as contrast',
    wholeThird: {bottomRatio: +(gOn.bottom / gOff.bottom).toFixed(3), topRatio: +(gOn.top / gOff.top).toFixed(3), note: 'the HW2 measure (one RMS over the whole third), reported'}, pass: bot >= .85 && top <= bot - .10}; }
// the stalk's contrast per frame row (RMS of the visible stalk pixels' luma in that row), averaged over the rows of the bottom / top third of its on-screen height
function hazeRows(L) { const rows = []; for (let y = 0; y < MH; y++) { const yi = MH - 1 - y, v = []; for (let x = 0; x < MW; x++) if (hazeMask[(yi * MW + x) * 4] > 127) v.push(L[y * MW + x] / 255); if (v.length >= 6) rows.push([y, v]); }
  if (!rows.length) return {top: 0, bottom: 0}; const y0 = rows[0][0], y1 = rows[rows.length - 1][0], h = (y1 - y0 + 1) / 3;
  const rms = v => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };
  const band = (a, b) => { const r = rows.filter(([y]) => y >= a && y < b).map(([, v]) => rms(v)); return r.length ? r.reduce((p, q) => p + q, 0) / r.length : 0; };
  return {top: +band(y0, y0 + h).toFixed(4), bottom: +band(y1 + 1 - h, y1 + 1).toFixed(4)}; }
// RULE-1 gate (never show the top): the stalk's silhouette reaches the top frame edge; the stalk tip and the top deck (the stack's top) are above the frame
function topGate() { maskCount([stalk.stalk], false); let touch = 0; for (let y = MH - 2; y < MH; y++) for (let x = 0; x < MW; x++) if (lastMask[(y * MW + x) * 4] > 127) touch++;
  const tipY = new T.Vector3(0, stalkBox().max.y, 0).project(camera).y, last = stalk.tiers[stalk.tiers.length - 1], lp = last.getWorldPosition(new T.Vector3()), lastY = lp.clone().setY(lp.y + CLOUDDECK.y0 * last.userData.vol.H).project(camera).y;
  const inFrame = stalk.tiers.filter(tg => { const q = tg.getWorldPosition(new T.Vector3()).project(camera); return Math.abs(q.y) <= 1 && q.z < 1; }).map(tg => tg.name.replace('tier-', ''));
  return {touchPx: touch, tipY: +tipY.toFixed(2), topDeckY: +lastY.toFixed(2), decksInFrame: inFrame, pass: touch > 0 && tipY > 1 && lastY > 1}; }
// RULE-2 gate (aerial perspective): the RMS luma contrast of the top third of the VISIBLE stalk < that of its bottom third (thirds of its on-screen height)
let hazeMask = null; function hazeMaskGrab() { maskCount([stalk.stalk], true); hazeMask = lastMask.slice(); }
function hazeGate(Lin = null) { const L = Lin ?? lumaFrame(MW, MH), rows = []; for (let y = 0; y < MH; y++) { const yi = MH - 1 - y; for (let x = 0; x < MW; x++) if (hazeMask[(yi * MW + x) * 4] > 127) { rows.push(y); break; } }   // mask rows are bottom-up
  if (!rows.length) return {pass: false, why: 'no visible stalk'}; const y0 = Math.min(...rows), y1 = Math.max(...rows), h = (y1 - y0 + 1) / 3;
  const third = (a, b) => { const v = []; for (let y = Math.floor(a); y < Math.ceil(b); y++) { const yi = MH - 1 - y; for (let x = 0; x < MW; x++) if (hazeMask[(yi * MW + x) * 4] > 127) v.push(L[y * MW + x] / 255); }
    const m = v.reduce((p, q) => p + q, 0) / (v.length || 1); return {n: v.length, mean: +m.toFixed(3), rms: +Math.sqrt(v.reduce((p, q) => p + (q - m) ** 2, 0) / (v.length || 1)).toFixed(4)}; };
  const top = third(y0, y0 + h), bot = third(y1 + 1 - h, y1 + 1); return {top: top.rms, bottom: bot.rms, topMean: top.mean, bottomMean: bot.mean, pass: top.rms < bot.rms}; }

// ---- the render: depth pre-pass (clouds hidden) for the volume clouds, then the one look5 post; gates on the same frame
const have = {stalk: !!stalk, hero: !!hero && (FPK.loaded > 0 || DEV), meadow: !!meadow, mud: !!mud, aerial: !!aerial, land: !!farland}; towns.forEach((t, k) => { have['town' + k] = !!t; });
let depthRT = null; const depthOf = (w, h) => { if (!depthRT || depthRT.width !== w || depthRT.height !== h) { depthRT?.dispose(); depthRT = new T.WebGLRenderTarget(w, h, {depthTexture: new T.DepthTexture(w, h)}); } return depthRT; };
const vols = () => { const v = []; scene.traverse(o => { if (o.isMesh && /^cloudvol-/.test(o.name)) v.push(o); }); return v; };
function cloudPrepass(w, h) { if (!stalk?.volClouds) { stalk?.updateClouds?.(camera, SUN.dir); return; } const V = vols(); V.forEach(o => { o.visible = false; }); const rt = depthOf(w, h), bg = scene.background; scene.background = null;
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); scene.background = bg; V.forEach(o => { o.visible = true; });
  stalk.updateClouds(camera, SUN.dir, {...cloudLight(), depth: rt.depthTexture, w, h}); if (aerial && stalk.deckClouds) { const a = aerial.uniforms(); V.forEach(o => setDeckAerial(o, a)); } }
function rgbFrame(w, h) { const c = renderer.domElement, g = document.createElement('canvas'); g.width = w; g.height = h; const x = g.getContext('2d'); x.drawImage(c, 0, 0, w, h); return x.getImageData(0, 0, w, h).data.slice(); }
function lumaFrame(w, h) { const c = renderer.domElement, g = document.createElement('canvas'); g.width = w; g.height = h; const x = g.getContext('2d'); x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = .2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]; return L; }
// K-CLOUD: the camera ≥ 2 studs outside every tier's cloud envelope (the same pure field the shader draws), and no white-out (≤ 30 % of the frame near-white)
function kcloud() { if (!stalk?.volClouds) return {pass: true, note: 'not the volume preset'}; let min = 6; stalk.tiers.forEach(tg => { const m = tg.children[0]; m.updateMatrixWorld(true); const p = camera.position.clone().applyMatrix4(m.matrixWorld.clone().invert()); min = Math.min(min, cloudClearance(p.toArray(), tg.userData.vol)); });
  return {clear: min, pass: min >= 2}; }
function whiteout() { const L = lumaFrame(135, 240); let n = 0; for (const v of L) if (v > 237) n++; const s = n / L.length; return {share: +s.toFixed(3), max: .3, pass: s <= .3}; }
function townGate(prop) { const vis = visibility([prop], 0), b = boxOf(prop), a = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) a.push(new T.Vector3(x, y, z).project(camera).y);
  const hgt = (Math.min(1, Math.max(...a)) - Math.max(-1, Math.min(...a))) / 2; return {coverage: vis.coverage, unoccluded: vis.unoccluded, screenH: +hgt.toFixed(3), maxH: .15, pass: vis.coverage > .001 && hgt <= .15}; }
function render(id, w, h, u = HPV[id]?.syncU) {
  const t = TILES[id], miss = t.need.filter(k => !have[k]); if (miss.length) return {id, title: t.title, skipped: 'missing: ' + miss.join(', '), gate: {pass: false}};
  renderer.setSize(w, h, false); camera.aspect = w / h; hero.root.visible = true; stalk.group.visible = true;
  const r = t.f(u); scene.updateMatrixWorld(true);
  const gate = {vis: visibility(r.subjects, r.min), clear: clearance(), kcloud: kcloud()};
  if (r.whole) { const b = new T.Box3(); r.whole.traverse(o => { if (o.isMesh && o.visible) b.union(new T.Box3().setFromObject(o, true)); }); gate.whole = {inFrame: inFrame(b), ...visibility([r.whole], 0)}; gate.whole.pass = gate.whole.inFrame && gate.whole.unoccluded >= .9; }
  if (r.wideGate) { const wg = r.wideGate, sw = r.extra.stalkWidthShare, hh = r.extra.heroH; gate.wide = {stalkW: sw, band: wg.stalkW, heroH: hh, heroMin: +wg.heroH.toFixed(3), pass: sw >= wg.stalkW[0] && sw <= wg.stalkW[1] && hh >= wg.heroH}; }
  if (r.town) gate.town = townGate(r.town);
  if (r.kitOk != null) gate.kit = {pass: !!r.kitOk};
  if (r.placement) gate.placement = r.placement;
  if (r.gates) Object.assign(gate, r.gates());   // W-SETS 2: the tile's own mask gates (stems share, deck edge), measured from this camera
  if (r.under) gate.under = r.under;
  if (r.heroGate) gate.hero = heroGate(r.heroGate);
  if (r.worm) gate.lens = {camY: +camera.position.y.toFixed(2), min: 2, pass: camera.position.y >= 2};   // the ground is flat y = 0 here (the mud is not a clearance occluder)
  let hzw = null; if (r.worm) { gate.top = topGate(); hazeMaskGrab(); hzw = hazeOnOff(w, h, r.focus); }   // before the final frame (it renders the stalk without decks, haze on / off)
  if (r.ladder) { gate.top = topGate(); hazeMaskGrab(); }
  let stalkOnly = null; if (r.ladder) { const V = vols(); V.forEach(o => { o.visible = false; }); post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, focus: r.focus ?? 50, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true});
    stalkOnly = lumaFrame(MW, MH); V.forEach(o => { o.visible = true; }); }   // RULE 2 is about the STALK: its contrast measured on the same frame with the decks not drawn
  cloudPrepass(w, h);
  post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, focus: r.focus ?? 50, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true});
  if (r.worm) { const hz = hzw; if (r.hazeGate) gate.haze = hz; else r.extra.hazeOff = {...hz, pass: undefined, note: 'haze OFF tile: the same on / off measure, shown for comparison (not a gate on the proof tile)'}; }
  gate.white = whiteout(); if (r.ladder) { const hg = {...hazeGate(stalkOnly), withDecks: (({top, bottom}) => ({top, bottom}))(hazeGate())}; if (r.hazeGate) gate.haze = hg; else r.extra.hazeOff = {...hg, note: 'haze OFF: the same measure, shown for comparison (not a gate on the proof tile)'}; }
  const png = renderer.domElement.toDataURL('image/png');
  if (HP) { const Lwith = lumaFrame(MW, MH), RGBwith = rgbFrame(MW, MH);   // HOOK PREVIS gates: measured after the frame is saved (they render their own masks / on-off frames)
    if (r.faceRef) { const fr = faceGate(0), FG = HS.faceGate; FREF.live = fr; gate.faceRef = {...fr, pass: fr.offLensDeg <= 20 && fr.coverage > .002, spread: faceRefSpread(), margin: FG.margin, line: +(fr.unoccluded - FG.margin).toFixed(3)};
      if (FG.reference?.unoccluded != null) { const dv = +Math.abs(fr.unoccluded - FG.reference.unoccluded).toFixed(3); gate.faceRef.stored = FG.reference.unoccluded; gate.faceRef.drift = dv; gate.faceRef.line = +(FG.reference.unoccluded - FG.margin).toFixed(3); if (dv > FG.drift) { gate.faceRef.pass = false; gate.faceRef.why = `FAIL: live reference ${fr.unoccluded} vs stored ${FG.reference.unoccluded} (> ${FG.drift})`; } } }
    if (r.face) { gate.face = r.faceCal ? faceGateCal() : faceGate(); gate.hero = heroGate(); gate.hero.pass = gate.hero.headInFrame && gate.hero.unoccluded >= .9; gate.lens = {camY: +camera.position.y.toFixed(2), pass: true}; }
    if (r.townTiny) gate.townTiny = townTiny(r.townTiny);
    if (r.townAway) gate.townTiny = townAway(r.townAway);
    if (r.ground) { gate.groundBelow = groundBelow(); if (r.groundMin != null) { gate.groundBelow.min = r.groundMin; gate.groundBelow.pass = gate.groundBelow.lowerThird >= r.groundMin; } }
    if (r.armBark) gate.armBark = r.armBark;
    if (r.gapGate) gate.gap = r.gapGate;
    if (r.cshadow) gate.cloudShadow = cloudShadowGate(w, h, r.focus ?? 50);
    if (r.nearStalk) gate.nearStalk = nearStalk(r.nearStalk, w, h, r.focus ?? 50);
    if (r.drop) { gate.drop = dropGate(w, h, r.focus ?? 50, Lwith, r.groundF ? RGBwith : null); if (r.groundF) { const all = gate.drop.idx.length, idx = inHole(gate.drop.idx, r.gapHole), c = groundColour(RGBwith, idx); c.allClearGround = all; c.region = r.gapHole ? 'through the gap (rays inside the top hole\'s open core)' : 'all clear ground'; delete gate.drop.colour; delete gate.drop.idx;
      aerial.set(0); cloudPrepass(w, h); post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, focus: r.focus ?? 50, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}); const c0 = groundColour(rgbFrame(MW, MH), idx); aerial.set(1);   // the same pixels with the haze OFF (reported: how much colour the haze keeps)
      gate.groundColour = {...c, hazeOffF: c0.F, kept: c0.F > 0 ? +(c.F / c0.F).toFixed(2) : null, min: r.groundF, pass: c.pass !== false && c.F >= r.groundF};
      if (Q.has('diag')) r.extra.colourDiag = colourDiag(idx, w, h, r.focus ?? 50, gate.groundColour); } } }
  r.after?.();
  gate.pass = Object.entries(gate).every(([k, g]) => k === 'pass' || g.pass !== false);
  return {id, title: t.title, png, gate, extra: r.extra, cam: camera.position.toArray().map(v => +v.toFixed(1)), fov: +camera.fov.toFixed(1), u: u ?? null};
}
// HOOK PREVIS 4 COLOUR DIAGNOSIS (opt-in &diag=1, the colour lab; numbers only, the saved frame is untouched): on the gap's ground pixels (the groundColour mask)
// (1) the LINEAR HDR scene (no tone map, decks not drawn) read back with the haze on / off: T measured per pixel = (on − haze)/(off − haze) vs aerialT predicted in
//     WORLD space and in VIEW space (test d), and the linear identity on = T·off + (1 − T)·haze (max error: test b, the blend is linear);
// (2) the ground's own albedo: the same pixels on a white Lambert ground (MeshStandard white, roughness 1) → albedo = off / white; Lg / La (La = the haze colour);
// (3) test a (applied twice?): F with scene.fog REMOVED vs F with the haze at k = 0 (identical = no other haze path), and F with the decks' own haze off (ground on);
// (4) Koschmieder: aerialKept(T, Lg, La) predicted vs the measured F kept; horizonT = the mean predicted T of the ground pixels < 6° below the horizon.
function colourDiag(idx, w, h, focus, gc) { if (idx.length < 50) return {why: 'too few gap pixels'}; const P = aerial.P, o = camera.position.clone(), vv = new T.Vector3(), lum = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  const rt = new T.WebGLRenderTarget(MW, MH, {type: T.FloatType}), buf = new Float32Array(MW * MH * 4), V = vols(), bg = scene.background;
  const lin = () => { V.forEach(q => { q.visible = false; }); renderer.setRenderTarget(rt); renderer.setClearColor('#000', 1); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, MW, MH, buf); renderer.setRenderTarget(null); V.forEach(q => { q.visible = true; }); return buf.slice(); };
  aerial.set(1); const on = lin(); aerial.set(0); const off = lin(); const grounds = new Set(); for (const g of [meadow?.group, mud?.mesh, horizon?.mesh, farland?.group]) g?.traverse(m => m.isMesh && grounds.add(m));
  const WL = new T.MeshStandardMaterial({color: '#ffffff', roughness: 1, metalness: 0}), sv = []; for (const m of grounds) { sv.push([m, m.material]); m.material = WL; } const white = lin(); for (const [m, mm] of sv) m.material = mm; aerial.set(1);
  const vm = camera.matrixWorldInverse, step = Math.max(1, Math.floor(idx.length / 600)); let n = 0, sTm = 0, sTw = 0, sTv = 0, idErr = 0; const sOff = [0, 0, 0], sOn = [0, 0, 0], sW = [0, 0, 0], hz = new T.Vector3();
  for (let j = 0; j < idx.length; j += step) { const i = idx[j], x = i % MW, y = Math.floor(i / MW), q = ((MH - 1 - y) * MW + x) * 4; vv.set((x + .5) / MW * 2 - 1, 1 - (y + .5) / MH * 2, .5).unproject(camera).sub(o).normalize(); if (vv.y >= 0) continue;
    const t = -o.y / vv.y, pw = [o.x + vv.x * t, 0, o.z + vv.z * t], Tw = aerialT(o.toArray(), pw, P, 1), pv = new T.Vector3(...pw).applyMatrix4(vm).toArray(), Tv = aerialT([0, 0, 0], pv, P, 1);
    const hc = [aerial.lo.r, aerial.lo.g, aerial.lo.b].map((lo, c) => lo + ([aerial.hi.r, aerial.hi.g, aerial.hi.b][c] - lo) * (P.h ? Math.min(1, Math.max(0, (0 - P.h[0]) / (P.h[1] - P.h[0]))) : 0));
    let a = 0, b = 0; for (let c = 0; c < 3; c++) { a += on[q + c] - hc[c]; b += off[q + c] - hc[c]; sOff[c] += off[q + c]; sOn[c] += on[q + c]; sW[c] += white[q + c]; idErr = Math.max(idErr, Math.abs(on[q + c] - (Tw * off[q + c] + (1 - Tw) * hc[c]))); }
    sTm += a / b; sTw += Tw; sTv += Tv; n++; }
  const mOff = sOff.map(v => v / n), mOn = sOn.map(v => v / n), mW = sW.map(v => v / n), La = lum([aerial.lo.r, aerial.lo.g, aerial.lo.b]), Lg = lum(mOff), Tm = sTm / n;
  // test a: F with scene.fog removed (every material recompiled without fog) vs F at k = 0; F with the decks' own haze off but the ground's on
  const Pp = {w, h, exposure: EXPO, dofK: 0, focus, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}, Fof = () => groundColour(rgbFrame(MW, MH), idx).F;
  aerial.set(0); cloudPrepass(w, h); post.render(scene, camera, Pp); const Fk0 = Fof(); const fog = scene.fog; scene.fog = null; cloudPrepass(w, h); post.render(scene, camera, Pp); const Fnull = Fof(); scene.fog = fog; aerial.set(1);
  cloudPrepass(w, h); V.forEach(q => { q.material.uniforms.uAer.value.w = 0; }); post.render(scene, camera, Pp); const FdeckOff = Fof(); cloudPrepass(w, h);
  // the horizon: mean predicted T of the ground pixels within 6° of the horizon (y = 0 plane), all pixels below the horizon line
  let hn = 0, hs = 0; for (let y = 0; y < MH; y += 2) for (let x = 0; x < MW; x += 2) { vv.set((x + .5) / MW * 2 - 1, 1 - (y + .5) / MH * 2, .5).unproject(camera).sub(o).normalize(); const dep = -Math.asin(vv.y) / D; if (dep <= 0 || dep > 6) continue; const t = -o.y / vv.y; hs += aerialT(o.toArray(), [o.x + vv.x * t, 0, o.z + vv.z * t], P, 1); hn++; }
  rt.dispose(); scene.background = bg;
  return {pixels: n, preset: AERPRESET, ground: Q.get('ground') ?? 'as before', haze: {lo: [aerial.lo.r, aerial.lo.g, aerial.lo.b].map(v => +v.toFixed(3)), hi: [aerial.hi.r, aerial.hi.g, aerial.hi.b].map(v => +v.toFixed(3)), La: +La.toFixed(3)},
    T: {measured: +Tm.toFixed(3), predictedWorld: +(sTw / n).toFixed(3), predictedView: +(sTv / n).toFixed(3), linearIdentityMaxErr: +idErr.toFixed(4)},
    linear: {off: mOff.map(v => +v.toFixed(4)), on: mOn.map(v => +v.toFixed(4)), whiteLambert: mW.map(v => +v.toFixed(3)), albedo: mOff.map((v, c) => +(v / mW[c]).toFixed(3)), Lg: +Lg.toFixed(4), LgOverLa: +(Lg / La).toFixed(3)},
    testA: {Fk0, FfogRemoved: Fnull, same: Math.abs(Fk0 - Fnull) < .05, FdecksHazeOff: FdeckOff, Fon: gc.F},
    kept: {byT: +Tm.toFixed(2), koschmieder: +aerialKept(Tm, Lg, La).toFixed(2), measuredF: gc.kept}, horizonT: hn ? +(hs / hn).toFixed(2) : null, horizonPixels: hn}; }
// HOOK PREVIS motion strip: the frame at move fraction u (0 / .5 / 1) + the light gates (clearance, K-CLOUD, white-out; the hero's head in frame on rows 1–2)
function renderStrip(id, w, h, u) { const t = TILES[id], miss = t.need.filter(k => !have[k]); if (miss.length) return {id, u, skipped: 'missing: ' + miss.join(', '), gate: {pass: false}};
  renderer.setSize(w, h, false); camera.aspect = w / h; hero.root.visible = true; stalk.group.visible = true; const r = t.f(u); scene.updateMatrixWorld(true);
  const gate = {clear: clearance(), kcloud: kcloud()}; if (HPV[id]?.row !== 3) { const hb = partBox(arr(heroBox()), 'head', 'actor'); let ok = true; for (const x of [hb.min[0], hb.max[0]]) for (const y of [hb.min[1], hb.max[1]]) for (const z of [hb.min[2], hb.max[2]]) { const q = new T.Vector3(x, y, z).project(camera); if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1 || q.z >= 1) ok = false; } gate.head = {inFrame: ok, pass: ok}; }
  cloudPrepass(w, h); post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, focus: r.focus ?? 50, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true});
  gate.white = whiteout(); const png = renderer.domElement.toDataURL('image/png'); r.after?.(); gate.pass = Object.values(gate).every(g => g.pass !== false);
  return {id, u, png, gate, cam: camera.position.toArray().map(v => +v.toFixed(1)), fov: +camera.fov.toFixed(1), move: r.extra?.move ?? null}; }
// W-SETS (?set=sets&sets=mist:id,id,id;rain:…;white:…;gold:…): the tier decks + sets tiles (engine/fixtures/lastfloor/sets.js), the same world / light / gates
let SETSR = null;   // REEL 1: the sets' own handles (kids per tier) for the episode driver
if (SETS) { for (const k of Object.keys(TILES)) delete TILES[k]; const {installSets} = await import(SETS2 ? './sets2.js' : './sets.js');
  try { SETSR = await installSets({T, scene, camera, stalk, hero, TILES, have, info, errors, Q, base, FPK, DEV, STALK, stemNudge: DRESSQ ? [4, -4, 8, -8, 12, -12] : null, aerial, arr, boxOf, rayObjs, kitTest, solveShot, look, fitShadow, setSun, sunAz, showTownSide, sun, SUN, visibility, maskOf: (subj, occ) => { maskCount(subj, occ); return {px: lastMask, w: MW, h: MH}; },
    setPose: seq => { pose = stalk.set(stalkJoints(stalk.spec, seq, 0, {anchor: [0, 0], yaw: 90})); scene.updateMatrixWorld(true); return pose; }}); }
  catch (e) { errors.push('sets: ' + e.message + ' ' + (e.stack ?? '').split('\n')[1]); } }
// WORLD DRESSING (opt-in &dress=1): the Roots square + town ring + crowds, the leaves, every tier island dressed; tiles EST_* (engine/fixtures/lastfloor/dress.js)
let DRESSR = null; if (DRESSQ) { try { const {installDress} = await import('./dress.js'); DRESSR = await installDress({T, scene, camera, stalk, hero, TILES, have, info, errors, base, DEV, FPK, STALK_R, towns, look, fitShadow, sunAz, dirAz, boxOf, setSun, aerial, showTownSide, SETSR}); }
  catch (e) { errors.push('dress: ' + e.message + ' ' + (e.stack ?? '').split('\n')[1]); } }
if (BOARDQ && DRESSR) { try { const {installBoardFix} = await import('./boardfix.js'), {DRESS} = await import('./dress.js'); installBoardFix({T, scene, towns, STALK_R, sunAz, dirAz, SETSR, DRESS, info, errors}); }
  catch (e) { errors.push('boardfix: ' + e.message + ' ' + (e.stack ?? '').split('\n')[1]); } }
info.have = have; info.sun = {el: SUN.el, I: SUN.I, exposure: EXPO}; info.skyAmb = {top: SKYAMB.top.toArray().map(v => +v.toFixed(3))};
window.__hookworld = {ready: true, errors, info, renderStrip, hp: HP ? HPV : null, tiles: Object.keys(TILES), titles: Object.fromEntries(Object.entries(TILES).map(([k, v]) => [k, v.title])), render};
// REEL 1 (opt-in &ep=<segment spec>): the episode driver over these tiles (engine/fixtures/lastfloor/ep.js): window.__episode for render.js / plan.js
if (Q.has('ep')) { try { const {installEpisode} = await import('./ep.js'); await installEpisode({T, renderer, camera, scene, TILES, have, errors, defaultU: id => HPV[id]?.syncU,
  prep: (w, h) => { renderer.setSize(w, h, false); camera.aspect = w / h; hero.root.visible = true; if (stalk) stalk.group.visible = true; },
  draw: (w, h, r, p = null) => { cloudPrepass(w, h); post.render(scene, camera, {w, h, exposure: EXPO * (p?.trim ?? 1), ...(p?.cc ? {cc: p.cc} : {}), dofK: p?.dofK ?? 0, focus: p?.focus ?? r.focus ?? 50, bloom: p?.bloom ?? .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}); },   // p (REEL 2 post 'cine', opt-in): the same lookv3 post with the episode's DOF by size + focus + bloom
  clearance, kcloud, visibility, boxOf, actors: () => ({hero, kids: SETSR?.kids ?? {}}),
  // REEL 2 (opt-in, spec.camera 'gneef'): the locked cast built here by the same strict path as the cast sheet (engine/cast5.js), the Roots town's centre, the camera-collision occluders
  castActor: async role => { const {buildCastActor} = await import('../../cast5.js'), {mapsReady} = await import('./sets.js'), castF = await fetchJson('cast/lastfloor.json'), R = {crest: 'CREST', mom: 'MOM', dad: 'DAD', goldkid: 'GOLDKID', new13: 'NEW13'}[role];
    const e0 = castF.roles[R]?.variants?.a; if (!e0) throw new Error('cast role missing: ' + role); const r = await buildCastActor(T, base, e0, {name: 'cast-' + role, loadItem, strict: !DEV, pack: FPK});
    r.a.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); r.a.root.visible = false; scene.add(r.a.root); const errs = []; await mapsReady([r.a], errs); if (errs.length) throw new Error(errs.join('; ')); return r.a; },
  townCenter: () => { const t = towns.find(q => q?.prop?.visible) ?? towns[0]; return t ? boxOf(t.prop).getCenter(new T.Vector3()) : null; },
  cloudTone: DRESSQ ? (await import('../../../parts/tierdeck.js')).CLOUDTONE_DRESS : null,   // WORLD DRESSING: the reel's island retone uses the dress tones
  occluders: () => rayObjs().filter(o => !/^fg-|^prop-|^fx-/.test(o.name) && !/^fg-|^prop-/.test(o.parent?.name ?? '')),
  // BOARD REEL (opt-in spec.camera 'layout', engine/fixtures/lastfloor/eplayout.js): the page's world facts for the board anchors + the dressed crowd builder
  layout: {page: 'hookworld', stalk, hero, sunAz, dirAz, setSun, aerial, showTownSide, SETSR, crowdAt: DRESSR?.crowdAt ?? null, rayObjs, groundObjs: () => [meadow?.group, mud?.mesh].filter(Boolean)}}); } catch (e) { errors.push('ep: ' + e.message); document.title = 'error'; } }
if (DEV) window.__hwdbg = {T, scene, stalk, meadow, mud, towns, camera, SUN, probe: src => eval(src)};   // ?dev only: probe = the page's own functions for staging searches (never on the farm)
