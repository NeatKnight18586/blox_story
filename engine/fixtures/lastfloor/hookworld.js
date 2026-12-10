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
import {setFaceSet6, setDashBrows6, facePack6} from '../../../avatar-style/faces6.js';
import {attachCandidateHead} from '../../cand5.js';
import {solveShot, heightFrac} from '../../shotkit.js';
import {loadItem, robloxProp} from '../../roblox.js';
import {createStalk, stalkJoints, stalkStill, STALK} from '../../../parts/beanstalk.js';
import {CLOUDVOL, cloudClearance} from '../../../parts/cloudvol.js';
import {radiusAt} from '../../../parts/kraken.js';
import {createMeadow} from '../../../parts/meadow.js';
import {createMud} from '../../../parts/roots.js';
import {measureTown, placeTown, townClear} from '../../../parts/townkit.js';

const base = new URL('../../../', import.meta.url), errors = [], info = {}, D = Math.PI / 180, Q = new URLSearchParams(location.search), DEV = Q.has('dev');
const fetchJson = async p => { const r = await fetch(new URL(p, base)); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 9 / 16, .3, 20000), post = createPost(renderer);
const EXPO = 1.0, CLOUDS = Q.get('clouds') ?? 'volume';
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
let envTex = null, skyTex = null; const SKYAMB = {top: new T.Vector3(.4, .5, .65), bot: new T.Vector3(.2, .2, .2)};
function devMaps(slot) { const C = {stalk_bark: ['#5a4a30', '#8a7a50'], lastfloor_meadow: ['#4d6a2c', '#7f9a4a'], lastfloor_mud: ['#4a3a2a', '#7a6248']}[slot] ?? ['#777', '#999'];
  info[slot] = 'DEV stand-in'; return {albedo: devTex(C[0], C[1], slot.length), normal: devNormal(), rough: null}; }
{ const h = man?.hdri?.sky_lastfloor;
  if (!h) errors.push('CC0 HDRI missing: realism.json slot sky_lastfloor');
  else { const tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL(`renders/cache/assets/${h.id}/${h.file}`, base).href), im = tx.image, w = im.width, hh = im.height, ch = im.data.length / (w * hh), Dd = im.data;
    const f = v => T.DataUtils.fromHalfFloat(v), g = v => T.DataUtils.toHalfFloat(v); let best = -1, bx = 0, by = 0;
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * ch, l = f(Dd[o]) + f(Dd[o + 1]) + f(Dd[o + 2]); if (l > best) { best = l; bx = x; by = y; } }
    for (let i = 0; i < Dd.length; i++) if ((i % ch) < 3 && f(Dd[i]) > 12) Dd[i] = g(12);
    // the clouds' sky ambient, MEASURED from this HDRI: the cosine-weighted mean radiance of the upper hemisphere (sun pixels > 10 left out) = what a cloud top sees
    { let s = [0, 0, 0], wsum = 0; for (let y = 0; y < hh / 2; y++) { const e = (.5 - (y + .5) / hh) * Math.PI, wgt = Math.sin(e) * Math.cos(e); for (let x = 0; x < w; x += 2) { const o = (y * w + x) * ch, r = f(Dd[o]), gg = f(Dd[o + 1]), b = f(Dd[o + 2]); if (r + gg + b > 30) continue; s[0] += r * wgt; s[1] += gg * wgt; s[2] += b * wgt; wsum += wgt; } }
      SKYAMB.top.set(s[0] / wsum, s[1] / wsum, s[2] / wsum); }
    tx.needsUpdate = true; tx.mapping = T.EquirectangularReflectionMapping; skyTex = tx;
    const u = (bx + .5) / w, el = (.5 - (by + .5) / hh) * 180, phi = (u - .5) * 2 * Math.PI;
    SUN.el = Math.max(8, el); SUN.az0 = phi; info.hdri = {id: h.id, sunU: +u.toFixed(3), sunEl: +el.toFixed(1), peak: +(best / 3).toFixed(1)};
    envTex = new T.PMREMGenerator(renderer).fromEquirectangular(tx).texture; } }
if (!skyTex && DEV) { const W2 = 256, H2 = 128, a = new Float32Array(W2 * H2 * 4); for (let y = 0; y < H2; y++) { const e = .5 - (y + .5) / H2; for (let x = 0; x < W2; x++) { const o = (y * W2 + x) * 4, k = Math.max(0, e);
    a.set(e > 0 ? [.35 + .5 * (1 - k), .5 + .45 * (1 - k), .9, 1] : [.25, .27, .22, 1], o); } } const dt = new T.DataTexture(a, W2, H2, T.RGBAFormat, T.FloatType); dt.mapping = T.EquirectangularReflectionMapping; dt.needsUpdate = true;
  skyTex = dt; envTex = new T.PMREMGenerator(renderer).fromEquirectangular(dt).texture; SUN.az0 = .6; SUN.el = 48; SKYAMB.top.set(.55, .68, .9); }
scene.environment = envTex; scene.background = skyTex;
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
const mudMaps = await mapsOf('lastfloor_mud'); let mud = null; if (mudMaps) { mud = createMud(T, {maps: mudMaps, ...MUD}); scene.add(mud.mesh); info.mud = mud.report; }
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
let meadow = null; if (groundMaps && clump) { meadow = createMeadow(T, {maps: groundMaps, look: 'real', clump, exclude: mud ? (x, z) => mud.alpha(x, z) > .35 : null}); scene.add(meadow.group); info.meadow = meadow.report; }

// ---- the Roots town candidates (Creator Store, UNTOUCHED, native studs; ?towns=id,…; the sheet order = W1…W6)
const TOWN_IDS = (Q.get('towns') ?? '').split(',').filter(Boolean).map(Number), towns = [];
for (const id of TOWN_IDS) { const it = await loadItem(base, id).catch(() => null);
  if (!it?.meshes?.length) { errors.push('town missing: Creator Store model ' + id + ' (assets/roblox/items/' + id + '.json; roblox-fetch --towns)'); towns.push(null); continue; }
  const m = measureTown(it), prop = robloxProp(T, base, it); prop.name = 'town-' + id; prop.visible = false; prop.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const inner = prop.children[0]; inner.position.y -= (m.ground - m.min[1]) - .1;   // the model's own ground (baseplate top / streets) 0.1 stud above the meadow
  scene.add(prop); towns.push({id, item: it, m, prop}); }
info.towns = towns.map(t => t && {id: t.id, name: t.item.name, size: t.m.size.map(v => +v.toFixed(1)), parts: t.m.parts, tris: t.m.tris, ground: +t.m.ground.toFixed(2), baseplate: t.m.baseplate});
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
const MW = 180, MH = 320, mrt = new T.WebGLRenderTarget(MW, MH), px = new Uint8Array(MW * MH * 4), WHITE = new T.MeshBasicMaterial({color: '#fff'}), BLACK = new T.MeshBasicMaterial({color: '#000'});
const hidden = o => /mist|fog|cloudvol/.test(o.name);   // the volume clouds are judged by K-CLOUD (their own density field), never as a mask occluder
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
const rc = new T.Raycaster(), skipRay = o => /^cloud|grass|^mud$/.test(o.name) || !o.visible;
function rayObjs() { const objs = []; scene.traverse(o => { if (o.isMesh && !skipRay(o) && !o.isSkinnedMesh) objs.push(o); }); return objs; }
function kitTest(objs, samples) { return pose => { camera.position.set(...pose.position); camera.lookAt(...pose.target); camera.fov = pose.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const blocked = []; for (const [name, pts, own, share = .1] of samples) { let hit = 0; for (const p of pts) { const d = p.clone().sub(camera.position), L = d.length(); rc.set(camera.position, d.normalize()); rc.far = L - .5; const h = rc.intersectObjects(objs, false)[0]; if (h && !own(h.object)) hit++; } if (hit > pts.length * share) blocked.push(name); }
  return {blocked, clear: clearance().min === '>4' ? 4 : clearance().min}; }; }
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

// ---- the render: depth pre-pass (clouds hidden) for the volume clouds, then the one look5 post; gates on the same frame
const have = {stalk: !!stalk, hero: !!hero && (FPK.loaded > 0 || DEV), meadow: !!meadow, mud: !!mud}; towns.forEach((t, k) => { have['town' + k] = !!t; });
let depthRT = null; const depthOf = (w, h) => { if (!depthRT || depthRT.width !== w || depthRT.height !== h) { depthRT?.dispose(); depthRT = new T.WebGLRenderTarget(w, h, {depthTexture: new T.DepthTexture(w, h)}); } return depthRT; };
const vols = () => { const v = []; scene.traverse(o => { if (o.isMesh && /^cloudvol-/.test(o.name)) v.push(o); }); return v; };
function cloudPrepass(w, h) { if (!stalk?.volClouds) { stalk?.updateClouds?.(camera, SUN.dir); return; } const V = vols(); V.forEach(o => { o.visible = false; }); const rt = depthOf(w, h), bg = scene.background; scene.background = null;
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); scene.background = bg; V.forEach(o => { o.visible = true; });
  stalk.updateClouds(camera, SUN.dir, {...cloudLight(), depth: rt.depthTexture, w, h}); }
function lumaFrame(w, h) { const c = renderer.domElement, g = document.createElement('canvas'); g.width = w; g.height = h; const x = g.getContext('2d'); x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = .2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]; return L; }
// K-CLOUD: the camera ≥ 2 studs outside every tier's cloud envelope (the same pure field the shader draws), and no white-out (≤ 30 % of the frame near-white)
function kcloud() { if (!stalk?.volClouds) return {pass: true, note: 'not the volume preset'}; let min = 6; stalk.tiers.forEach(tg => { const m = tg.children[0]; m.updateMatrixWorld(true); const p = camera.position.clone().applyMatrix4(m.matrixWorld.clone().invert()); min = Math.min(min, cloudClearance(p.toArray(), tg.userData.vol)); });
  return {clear: min, pass: min >= 2}; }
function whiteout() { const L = lumaFrame(135, 240); let n = 0; for (const v of L) if (v > 237) n++; const s = n / L.length; return {share: +s.toFixed(3), max: .3, pass: s <= .3}; }
function townGate(prop) { const vis = visibility([prop], 0), b = boxOf(prop), a = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) a.push(new T.Vector3(x, y, z).project(camera).y);
  const hgt = (Math.min(1, Math.max(...a)) - Math.max(-1, Math.min(...a))) / 2; return {coverage: vis.coverage, unoccluded: vis.unoccluded, screenH: +hgt.toFixed(3), maxH: .15, pass: vis.coverage > .001 && hgt <= .15}; }
function render(id, w, h) {
  const t = TILES[id], miss = t.need.filter(k => !have[k]); if (miss.length) return {id, title: t.title, skipped: 'missing: ' + miss.join(', '), gate: {pass: false}};
  renderer.setSize(w, h, false); camera.aspect = w / h; hero.root.visible = true; stalk.group.visible = true;
  const r = t.f(); scene.updateMatrixWorld(true);
  const gate = {vis: visibility(r.subjects, r.min), clear: clearance(), kcloud: kcloud()};
  if (r.whole) { const b = new T.Box3(); r.whole.traverse(o => { if (o.isMesh && o.visible) b.union(new T.Box3().setFromObject(o, true)); }); gate.whole = {inFrame: inFrame(b), ...visibility([r.whole], 0)}; gate.whole.pass = gate.whole.inFrame && gate.whole.unoccluded >= .9; }
  if (r.wideGate) { const wg = r.wideGate, sw = r.extra.stalkWidthShare, hh = r.extra.heroH; gate.wide = {stalkW: sw, band: wg.stalkW, heroH: hh, heroMin: +wg.heroH.toFixed(3), pass: sw >= wg.stalkW[0] && sw <= wg.stalkW[1] && hh >= wg.heroH}; }
  if (r.town) gate.town = townGate(r.town);
  if (r.kitOk != null) gate.kit = {pass: !!r.kitOk};
  cloudPrepass(w, h);
  post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, focus: r.focus ?? 50, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true});
  gate.white = whiteout(); const png = renderer.domElement.toDataURL('image/png'); r.after?.();
  gate.pass = Object.entries(gate).every(([k, g]) => k === 'pass' || g.pass !== false);
  return {id, title: t.title, png, gate, extra: r.extra, cam: camera.position.toArray().map(v => +v.toFixed(1)), fov: +camera.fov.toFixed(1)};
}
info.have = have; info.sun = {el: SUN.el, I: SUN.I, exposure: EXPO}; info.skyAmb = {top: SKYAMB.top.toArray().map(v => +v.toFixed(3))};
window.__hookworld = {ready: true, errors, info, tiles: Object.keys(TILES), titles: Object.fromEntries(Object.entries(TILES).map(([k, v]) => [k, v.title])), render};
if (DEV) window.__hwdbg = {T, scene, stalk, meadow, mud, towns, camera, SUN};
