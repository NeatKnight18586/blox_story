// engine/fixtures/lastfloor/rig2.js — RIG-2 look-dev glue (THE LAST FLOOR). Kits: parts/beanstalk.js (BRAIDED, `braid: true`), parts/giant.js + parts/giant2.js
// (GIANT DESIGN v2, giant-v2.glb), the STYLE-LOCKED hero exactly as the golden fixture loads it (cast/hero.json HERO v2: preloadHeroHair → the Face Pack →
// setFaceSet6('classic') + setDashBrows6(true) → buildActor → plastic5). Light = RIG-1's: ONE HDRI (slot sky_lastfloor) + ONE sun (the HDRI's own sun) + ONE
// exposure + the look5 post; T1 adds the golden G2 shot's own key + rim (read from engine/fixtures/golden/shots.json, the golden path), nothing else per tile.
// The soft fog (parts/giant2.js makeFog) gets the scene depth each tile (a depth pre-pass, fog hidden) so it fades where it meets geometry.
// Diagnostic (part 0): the RIG-1 hero port (cast/hero-beanie.json) is built off-stage BEFORE the Face Pack is installed (= RIG-1's conditions) and reported:
// its face material, its Roblox hair / hat maps, its hat fit. window.__rig3 = {ready, errors, tiles, render(id, w, h), info}
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createPost} from '../../lookv3.js';
import {LOOK5, plastic5} from '../../look5.js';
import {buildActor} from '../../actors.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6, facePack6} from '../../../avatar-style/faces6.js';
import {preloadHeroHair, HAIR_GLB} from '../../../avatar-style/herohead.js';
import {attachCandidateHead} from '../../cand5.js';
import {solvePalette} from '../../camtpl.js';
import {createStalk, stalkJoints, stalkStill, STALK, tipOffset} from '../../../parts/beanstalk.js';
import {createGiant, palmCheck} from '../../../parts/giant.js';
import {GIANT_V3, fogGate} from '../../../parts/giant2.js';

const base = new URL('../../../', import.meta.url), errors = [], info = {}, D = Math.PI / 180, GIANT = GIANT_V3;
const fetchJson = async p => { const r = await fetch(new URL(p, base)); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 9 / 16, .3, 20000), post = createPost(renderer);
const EXPO = 1.0;

// ---- the CC0 cache: HDRI, bark, ground (as RIG-1)
const man = await fetchJson('renders/cache/assets/manifest.json').catch(e => { errors.push('CC0 manifest missing: ' + e.message); return null; });
const texL = new T.TextureLoader(), mapsOf = async slot => { const m = man?.materials?.[slot]; if (!m) { errors.push('CC0 material missing: realism.json slot ' + slot); return null; }
  const out = {}; for (const [k, f] of Object.entries(m.maps)) { const t = await texL.loadAsync(new URL(`renders/cache/assets/${m.id}/${f}`, base).href); if (k === 'albedo') t.colorSpace = T.SRGBColorSpace; out[k] = t; }
  info[slot] = m.id; return out; };
const SUN = {dir: new T.Vector3(.5, .7, .4).normalize(), az0: 0, el: 40, I: 3.2, color: '#fff4e6'};
let envTex = null, skyTex = null;
{ const h = man?.hdri?.sky_lastfloor;
  if (!h) errors.push('CC0 HDRI missing: realism.json slot sky_lastfloor');
  else { const tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL(`renders/cache/assets/${h.id}/${h.file}`, base).href), im = tx.image, w = im.width, hh = im.height, ch = im.data.length / (w * hh), Dd = im.data;
    const f = v => T.DataUtils.fromHalfFloat(v), g = v => T.DataUtils.toHalfFloat(v); let best = -1, bx = 0, by = 0;
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * ch, l = f(Dd[o]) + f(Dd[o + 1]) + f(Dd[o + 2]); if (l > best) { best = l; bx = x; by = y; } }
    for (let i = 0; i < Dd.length; i++) if ((i % ch) < 3 && f(Dd[i]) > 12) Dd[i] = g(12);
    tx.needsUpdate = true; tx.mapping = T.EquirectangularReflectionMapping; skyTex = tx;
    const u = (bx + .5) / w, el = (.5 - (by + .5) / hh) * 180, phi = (u - .5) * 2 * Math.PI;
    SUN.el = Math.max(8, el); SUN.az0 = phi; info.hdri = {id: h.id, sunU: +u.toFixed(3), sunEl: +el.toFixed(1), peak: +(best / 3).toFixed(1)};
    envTex = new T.PMREMGenerator(renderer).fromEquirectangular(tx).texture; } }
scene.environment = envTex; scene.background = skyTex;
function hdriDir(phi, elDeg) { const e = elDeg * D; return new T.Vector3(Math.cos(e) * Math.cos(phi), Math.sin(e), Math.cos(e) * Math.sin(phi)).normalize(); }
const sun = new T.DirectionalLight(SUN.color, SUN.I); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0003; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
function setSun() { SUN.dir.copy(hdriDir(SUN.az0, SUN.el)); return SUN.dir; }
setSun();
function fitShadow(center, radius) { sun.position.copy(center).addScaledVector(SUN.dir, radius * 3); sun.target.position.copy(center); const c = sun.shadow.camera; c.left = c.bottom = -radius; c.right = c.top = radius; c.near = radius * .5; c.far = radius * 6; c.updateProjectionMatrix(); sun.target.updateMatrixWorld(); }
const sunAz = () => Math.atan2(SUN.dir.x, SUN.dir.z) / D;   // the sun's compass bearing (deg, atan2(x, z))

// ---- ground + the BRAIDED stalk
const grass = await mapsOf('city_grass'), bark = await mapsOf(STALK.bark.slot);
if (grass) { for (const t of Object.values(grass)) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(900, 900); t.anisotropy = 8; }
  const gm = new T.Mesh(new T.CircleGeometry(4000, 128).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({map: grass.albedo, normalMap: grass.normal ?? null, roughnessMap: grass.rough ?? null, roughness: 1, metalness: 0}));
  gm.receiveShadow = true; gm.name = 'ground'; scene.add(gm); }
const arm = await fetchJson('parts/kraken-arm.json');
const barkT = bark ? {map: bark.albedo, normalMap: bark.normal, roughnessMap: bark.rough} : null;
let stalk = null; if (bark) { stalk = createStalk(T, {arm, bark: barkT, braid: true}); scene.add(stalk.group);
  stalk.group.traverse(o => { if (o.isMesh && !/^tier/.test(o.parent?.name ?? '')) { o.castShadow = true; o.receiveShadow = true; } else if (o.isMesh) o.receiveShadow = true; }); }
let pose = null; const setStalk = (seq, t = 0) => { const J = stalkJoints(stalk.spec, seq, t, {anchor: [0, 0], yaw: 90}); pose = stalk.set(J); pose.J = J; return pose; };

// ---- PART 0 diagnostic: the RIG-1 hero port, built as RIG-1 built it (no Face Pack installed yet), reported, never rendered on a tile
setFaceSet6('classic'); setDashBrows6(true);
{ const d = info.heroPort = {};
  try { const cast = (await fetchJson('cast/hero-beanie.json')).HERO, a = buildActor({...cast, faceStyle: 'v6', face: cast.face ?? 'neutral'}, 'heroPort');
    applyPoseSample(a, samplePose('idle', 0), {position: [0, -500, 0], yaw: 0}); await plastic5(T, a.root, {hero: true}); const rep = await attachCandidateHead(T, base, a, cast);
    d.face = {packActive: !!facePack6(), faceY: a.faceLayer ? +a.faceLayer.position.y.toFixed(3) : null, faceDrop: a.faceDrop ?? null};   // RIG-1: no Face Pack → the drawn 'classic' face
    await new Promise(r => setTimeout(r, 1500));   // let the Roblox texture loads settle
    const matOf = name => { let m = null; a.root.traverse(o => { if (o.name === name && !m) m = [].concat(o.material)[0]; }); return m ? {map: !!m.map, size: m.map?.image ? `${m.map.image.width}x${m.map.image.height}` : null, color: '#' + (m.color?.getHexString?.() ?? '?')} : null; };
    d.hair = {...rep.hair, mat: matOf('cand_hair')}; d.hat = {...rep.hat, mat: matOf('cand_hat')}; d.fit = rep.fit ? {pass: rep.fit.pass ?? null, drop: rep.fit.drop ?? null, scale: rep.fit.scale ?? null, after: rep.fit.after ?? null} : null; d.missing = rep.missing; d.cast = {hair: cast.robloxHair?.id ?? cast.robloxHair ?? null, hat: cast.robloxHat?.id ?? null};
    a.root.traverse(o => { if (o.isMesh) o.visible = true; }); scene.add(a.root); d.root = a.root; }
  catch (e) { d.error = String(e.message ?? e); } }

// ---- the STYLE-LOCKED hero (cast/hero.json) exactly as engine/fixtures/golden/golden.js loads it
const FPK = await (await import('../../facepack.js')).loadFacePack(base).catch(e => ({loaded: 0, missing: ['pack: ' + e.message]}));
info.facePack = {loaded: FPK.loaded, missing: FPK.missing};
if (!FPK.loaded) errors.push('Face Pack missing (data/roblox.json faces, assets/roblox/tex/*): ' + (FPK.missing ?? []).slice(0, 6).join(', '));
const heroCast = (await fetchJson('cast/hero.json')).HERO;
if (heroCast.headKit === 'hero2') await preloadHeroHair(new URL(HAIR_GLB, base).href);
const hero = buildActor({...heroCast, faceStyle: 'v6', face: 'neutral'}, 'hero');
applyPoseSample(hero, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0}); info.heroPlastic = await plastic5(T, hero.root, {hero: true});
hero.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(hero.root);
info.heroFace = {packActive: !!facePack6(), faceY: hero.faceLayer ? +hero.faceLayer.position.y.toFixed(3) : null, faceDrop: hero.faceDrop ?? null, headKit: heroCast.headKit};
if (info.heroPort.root) info.heroPort.root.visible = false;
const heroAt = (p, yawDeg, poseFn = null) => { applyPoseSample(hero, samplePose('idle', 0), {position: p.toArray ? p.toArray() : p, yaw: yawDeg * D}); if (poseFn) poseFn(hero); hero.root.updateMatrixWorld(true); };
const heroBox = () => new T.Box3().setFromObject(hero.root);
const inKit = o => { for (let p = o; p; p = p.parent) if (p.name === 'hero2_head') return true; return false; };
const W = o => o.getWorldPosition(new T.Vector3());
// the golden subject descriptor (golden.js subjectNow + kitPts) → the volzeCU KIT framing solve (camtpl.js solvePalette)
function heroSubject() { hero.root.updateMatrixWorld(true); const hb = new T.Box3(); let face = null; hero.root.traverse(o => { if (o.isMesh && /head/i.test(o.name + (o.parent?.name ?? '')) && o.name !== 'face_decal' && !inKit(o)) hb.union(new T.Box3().setFromObject(o)); if (o.name === 'face_decal' && !face) face = o; });
  const bb = new T.Box3(); hero.root.traverse(o => { if (o.isMesh && o.name !== 'face_decal' && !inKit(o)) bb.union(new T.Box3().setFromObject(o)); });
  const c = hb.getCenter(new T.Vector3()), f = face ? W(face) : c, yaw = hero.root.rotation.y, v = new T.Vector3(), kit = [];
  hero.root.traverse(o => { if (o.isMesh && o.name !== 'face_decal' && inKit(o)) { const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) kit.push(v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).toArray()); } });
  return {foot: hero.root.position.toArray(), top: [f.x, hb.max.y, f.z], chin: [f.x, hb.min.y, f.z], eyes: [c.x, f.y + (hero.preset?.faceDrop ? .08 : 0), c.z], face: [Math.sin(yaw), Math.cos(yaw)], headW: hb.max.x - hb.min.x, H: bb.max.y - bb.min.y, kit: kit.length ? kit : undefined, headBox: hb}; }
const goldenShots = await fetchJson('engine/fixtures/golden/shots.json').catch(() => null), G2 = goldenShots?.shots?.find(s => s.id === 'G2_volzeCU');
const rim = new T.DirectionalLight('#dfeaff', 0), key = new T.DirectionalLight('#fff1dc', 0); scene.add(rim, rim.target, key, key.target);
const lightOn = (Lt, spec, at) => { Lt.intensity = spec?.intensity ?? 0; if (spec?.color) Lt.color.set(spec.color); Lt.position.copy(at).add(new T.Vector3(...(spec?.from ?? [0, 8, -8]))); Lt.target.position.copy(at); Lt.target.updateMatrixWorld(); };

// ---- the giant v2 (farm GLB) dressed by the kit (the bark growth = the stalk's bark)
let giant = null; try { const g = await new GLTFLoader().loadAsync(new URL('assets/creatures/giant/giant-v2.glb', base).href); giant = createGiant(T, g, {G: GIANT, bark: barkT}); scene.add(giant.group); info.giant = giant.report; }
catch (e) { errors.push('giant v2: assets/creatures/giant/giant-v2.glb: ' + e.message); }

// ---- depth pre-pass for the soft fog
let depthRT = null; const depthOf = (w, h) => { if (!depthRT || depthRT.width !== w || depthRT.height !== h) { depthRT?.dispose(); depthRT = new T.WebGLRenderTarget(w, h, {depthTexture: new T.DepthTexture(w, h)}); } return depthRT; };
function fogPrepass(w, h, t = 0) { if (!giant?.fog) return; const f = giant.fog.mesh; f.visible = false; const rt = depthOf(w, h), bg = scene.background; scene.background = null;
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); scene.background = bg; f.visible = true; giant.fog.update(camera, rt.depthTexture, w, h, t); }

// ---- gates (as RIG-1): coverage + unoccluded (id masks), clearance, whole-in-frame, the shadow share; + the fog gate
const MW = 180, MH = 320, mrt = new T.WebGLRenderTarget(MW, MH), px = new Uint8Array(MW * MH * 4), WHITE = new T.MeshBasicMaterial({color: '#fff'}), BLACK = new T.MeshBasicMaterial({color: '#000'});
const hidden = o => /mist|fog/.test(o.name) || o.visible === false && false;
let maskClip = null, lastMask = null;
function maskCount(subjects, occluders) { WHITE.clippingPlanes = maskClip ? [maskClip] : null; renderer.localClippingEnabled = !!maskClip; WHITE.needsUpdate = true; const saved = [], subj = new Set(); for (const s of subjects) s.traverse(o => o.isMesh && subj.add(o));
  scene.traverse(o => { if (!o.isMesh) return; saved.push([o, o.material, o.visible]); if (hidden(o)) { o.visible = false; return; } if (subj.has(o)) { const src = [].concat(o.material)[0]; if (src?.alphaTest) { const m = WHITE.clone(); m.alphaTest = src.alphaTest; m.map = src.map ?? null; m.alphaMap = src.alphaMap ?? null; m.side = T.DoubleSide; o.material = m; } else o.material = WHITE; }
    else if (occluders) { const m = BLACK.clone(); const src = [].concat(o.material)[0]; if (src?.alphaMap || src?.alphaTest) { m.alphaMap = src.alphaMap ?? null; m.alphaTest = .5; m.map = src.alphaTest ? src.map : null; } o.material = m; } else o.visible = false; });
  const bg = scene.background, env = scene.environment; scene.background = null; scene.environment = null; renderer.setRenderTarget(mrt); renderer.setClearColor('#000', 1); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(mrt, 0, 0, MW, MH, px); renderer.setRenderTarget(null);
  for (const [o, m, v] of saved) { o.material = m; o.visible = v; } scene.background = bg; scene.environment = env; let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) n++; lastMask = px.slice(); return n; }
function visibility(subjects, min) { const vis = maskCount(subjects, true), alone = maskCount(subjects, false), cov = vis / (MW * MH), un = alone ? vis / alone : 0; return {coverage: +cov.toFixed(3), unoccluded: +un.toFixed(3), min, pass: cov >= min && un >= .9}; }
const rc = new T.Raycaster();
function clearance() { const dirs = []; for (let i = 0; i < 40; i++) { const y = 1 - 2 * (i + .5) / 40, r = Math.sqrt(1 - y * y), th = i * 2.399963; dirs.push(new T.Vector3(r * Math.cos(th), y, r * Math.sin(th))); }
  const objs = []; scene.traverse(o => { if (o.isMesh && o.visible && !hidden(o) && !o.isSkinnedMesh) objs.push(o); }); let min = 1e9;
  for (const d of dirs) { rc.set(camera.position, d); rc.far = 4; const h = rc.intersectObjects(objs, false)[0]; if (h) min = Math.min(min, h.distance); } return {min: min > 1e8 ? '>4' : +min.toFixed(2), pass: min >= 2}; }
function inFrame(box) { const c = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) c.push(new T.Vector3(x, y, z).project(camera)); return c.every(p => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1); }
const look = (from, at, fov = 50) => { camera.fov = fov; camera.position.copy(from); camera.lookAt(at); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
const toScreen = (p, w, h) => { const q = p.clone().project(camera); return [(q.x + 1) / 2 * w, (1 - q.y) / 2 * h]; };

// ---- scene positions
const giantRoot = () => { const top = pose.F[Math.round(.95 * (pose.F.length - 1))].c; return new T.Vector3(top[0], 0, top[2] - .12 * GIANT.height); };
function placeGiant(at, yawDeg = 0, name = 'rest', variant = 'faceA', take = 'A') { giant.group.visible = true; giant.shadowOnly(false); giant.group.position.copy(at); giant.group.rotation.set(0, yawDeg * D, 0); giant.group.updateMatrixWorld(true); giant.setBody(take); giant.setVariant(variant); return giant.pose(name); }
const SIL = {on: false, saved: new Map(), black: new T.MeshBasicMaterial({color: '#000'})};
function silhouette(on) { if (on === SIL.on) return; SIL.on = on; giant.group.traverse(o => { if (!o.isMesh || /fog/.test(o.name)) return; if (on) { SIL.saved.set(o, o.material); const s = [].concat(o.material)[0]; o.material = s?.alphaTest ? new T.MeshBasicMaterial({color: '#000', alphaTest: s.alphaTest, map: s.map ?? null, alphaMap: s.alphaMap ?? null, side: T.DoubleSide}) : SIL.black; } else if (SIL.saved.has(o)) o.material = SIL.saved.get(o); });
  if (giant.fog) giant.fog.mesh.visible = !on; }

// ---- the tiles (RIG-2 brief §5)
const TILES = {};
// T1: the hero CU, the golden G2 framing (volzeCU kit solve) + G2's own key / rim, in front of the stalk (sun beside the camera)
TILES.T1 = {title: 'hero CU (style-locked, golden G2 framing)', need: ['hero'], f: () => { setSun(); if (stalk) setStalk(stalkStill({lean: 0})); if (giant) giant.group.visible = false;
  const az = sunAz(); heroAt(new T.Vector3(-70, 0, 60), az + 150); const S = heroSubject(), P = solvePalette('volzeCU', {subject: S, layers: [{name: 'stalk', p: [0, 30, 0]}]}, {aspect: 9 / 16});
  look(new T.Vector3(...P.position), new T.Vector3(...P.target), P.fov); const hc = S.headBox.getCenter(new T.Vector3()); lightOn(key, G2?.key, hc); lightOn(rim, G2?.rim, hc); fitShadow(hc, 20);
  return {subjects: [hero.root], min: .25, extra: {palette: 'volzeCU', fails: P.fails ?? [], faceShare: P.measure?.face != null ? +P.measure.face.toFixed(3) : null, heroFace: info.heroFace}, focus: camera.position.distanceTo(hc), after: () => { key.intensity = 0; rim.intensity = 0; }}; }};
// T2–T3: the braided stalk whole, shot closer so the lean reads (the lower two thirds + the tiers above), the hero at the Roots in the foreground
let LD0 = null; const leanDir = () => { if (LD0) return LD0; const J = stalkJoints(stalk.spec, stalkStill({lean: 8}), 0, {anchor: [0, 0], yaw: 90}), P = stalk.set(J), a = P.F[0].c, b = P.F[P.F.length - 1].c; LD0 = new T.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize(); return LD0; };
const ladder = (lean, seq = null, t = 0) => () => { setSun(); leanDir(); setStalk(seq ?? stalkStill({lean}), t); if (giant) giant.group.visible = false;
  const LD = leanDir(), perp = new T.Vector3(-LD.z, 0, LD.x), camP = perp.clone().multiplyScalar(470).addScaledVector(LD, -30).setY(6);   // side-on to the lean: the lean reads across the frame
  const hp = perp.clone().multiplyScalar(440).addScaledVector(LD, -36); heroAt(hp, Math.atan2(-perp.x, -perp.z) / D + 10); look(camP, perp.clone().multiplyScalar(0).addScaledVector(LD, -30).setY(6 + Math.tan(22 * D) * 470), 76); fitShadow(new T.Vector3(0, 300, 0), 800);
  return {subjects: [stalk.group], min: .08, whole: hero.root, extra: {lean: seq ? 'bend' : lean, tipOffset: +tipOffset(pose.J).toFixed(1), tierTilt: pose.tiers.map(q => +q.tiltDeg.toFixed(2)), stems: stalk.stems.length}, focus: 470}; };
TILES.T2 = {title: 'braided stalk lean 0°', need: ['stalk', 'hero'], f: ladder(0)};
TILES.T3 = {title: 'braided stalk lean 8°', need: ['stalk', 'hero'], f: ladder(8)};
// T4: braid close-up, the hero's hand on a stem
TILES.T4 = {title: 'braid close-up + the hero\'s hand', need: ['stalk', 'hero'], f: () => { setSun(); setStalk(stalkStill({lean: 0})); if (giant) giant.group.visible = false;
  const az = sunAz() * D, dir = new T.Vector3(Math.sin(az + .9), 0, Math.cos(az + .9)), probe = new T.Raycaster(dir.clone().multiplyScalar(80).add(new T.Vector3(0, 4.5, 0)), dir.clone().negate(), 0, 100);
  const hit = probe.intersectObjects(stalk.stemMeshes, false)[0], bark0 = hit ? hit.point : dir.clone().multiplyScalar(stalk.spec.R0).add(new T.Vector3(0, 4.5, 0));
  const yaw = Math.atan2(-dir.x, -dir.z) / D, side = new T.Vector3(dir.z, 0, -dir.x); heroAt(bark0.clone().addScaledVector(dir, 2.1).addScaledVector(side, -1.2).setY(0), yaw, a => { a.pivots.rightShoulder.rotation.set(-1.45, 0, .05); });
  let cam = null, at = null;
  hero.root.updateMatrixWorld(true); const hb = new T.Box3(); hero.root.traverse(o => { if (o.isMesh && /right.?arm|rarm/i.test(o.name + ' ' + (o.parent?.name ?? '')) && !inKit(o)) hb.union(new T.Box3().setFromObject(o)); });
  const hc0 = hb.isEmpty() ? W(hero.pivots.rightShoulder) : hb.getCenter(new T.Vector3()), reach = hb.isEmpty() ? 0 : Math.max(...[hb.min, hb.max].flatMap(a => [hb.min, hb.max].map(b => -new T.Vector3(a.x, 0, b.z).sub(new T.Vector3(hc0.x, 0, hc0.z)).dot(dir))));
  { const root = hero.root.position, hand = hb.isEmpty() ? W(hero.pivots.rightShoulder) : hb.getCenter(new T.Vector3()), armD = new T.Vector3(hand.x - root.x, 0, hand.z - root.z).normalize(), pp = new T.Vector3(-armD.z, 0, armD.x);
    if (pp.dot(dir) < 0) pp.negate(); at = hand.clone().lerp(bark0.clone().setY(hand.y), .35); cam = at.clone().addScaledVector(pp, 8.5).addScaledVector(armD, -2.5).add(new T.Vector3(0, .5, 0)); look(cam, at, 50); fitShadow(at, 40); }   /* side-on to the arm, from the open side */
  const hh = new T.Raycaster(new T.Vector3(hc0.x, hc0.y, hc0.z), dir.clone().negate(), 0, 20).intersectObjects(stalk.stemMeshes, false)[0], d = hh ? hh.distance - reach : null;   // the gap from the arm's far end to the bark along the ray
  return {subjects: [stalk.stalk, hero.root], min: .25, extra: {handToBark: d != null ? +d.toFixed(2) : null, stemHit: hit?.object?.name ?? null}, focus: cam.distanceTo(at)}; }};
// T5: the bend under load
TILES.T5 = {title: 'braided stalk bent under load', need: ['stalk', 'hero'], f: ladder(4, [{preset: 'lean', t0: 0, pose: {lean: 4}}, {preset: 'bend', t0: 3}], 6)};
// T6–T9: BLACK SILHOUETTES of the giant (2 body takes × front / 3/4) on white: no hero, no stalk, no fog
const silTile = (take, yaw) => () => { setStalk(stalkStill({lean: 0})); hero.root.visible = false; stalk.group.visible = false; const at = new T.Vector3(3000, 0, 0); placeGiant(at, yaw, 'rest', 'faceA', take);
  silhouette(true); const H = GIANT.height; look(at.clone().add(new T.Vector3(0, .5 * H, (yaw ? 2.0 : 1.8) * H)), at.clone().add(new T.Vector3(0, .5 * H, 0)), 42); const bg = scene.background, gnd = scene.getObjectByName('ground'); scene.background = new T.Color('#ffffff'); if (gnd) gnd.visible = false;
  return {subjects: [giant.group], min: .08, whole: giant.group, sil: true, extra: {take, yaw, stoopDeg: GIANT.stoop[take]}, focus: 1.55 * H, after: () => { scene.background = bg; if (gnd) gnd.visible = true; silhouette(false); hero.root.visible = true; stalk.group.visible = true; }}; };
TILES.T6 = {title: 'silhouette body A front', need: ['giant', 'stalk'], f: silTile('A', 0)};
TILES.T7 = {title: 'silhouette body A 3/4', need: ['giant', 'stalk'], f: silTile('A', 40)};
TILES.T8 = {title: 'silhouette body B front', need: ['giant', 'stalk'], f: silTile('B', 0)};
TILES.T9 = {title: 'silhouette body B 3/4', need: ['giant', 'stalk'], f: silTile('B', 40)};
// T10–T12: the face variants, row-38 framing (CLOSE-UP: the face + beard, eye line on the upper third, sun beside the camera), the giant in open sky by the stalk
const faceTile = variant => () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false;
  const yaw = sunAz() + 35, at0 = giantRoot().add(new T.Vector3(-420, 0, 260)); placeGiant(at0, yaw, 'rest', variant, 'A');
  const eL = W(giant.bone('eye.L')), eR = W(giant.bone('eye.R')), eye = eL.clone().add(eR).multiplyScalar(.5), headH = .13 * GIANT.height, fwd = new T.Vector3(Math.sin(yaw * D), 0, Math.cos(yaw * D)), side = new T.Vector3(fwd.z, 0, -fwd.x);
  const cam = eye.clone().addScaledVector(fwd, headH * 2.1).addScaledVector(side, headH * .45).add(new T.Vector3(0, -.2 * headH, 0)), at = eye.clone().add(new T.Vector3(0, -.42 * headH, 0)); look(cam, at, 50); fitShadow(eye, GIANT.height * .3);   // row 38: face + the whole beard, eyes on the upper third
  return {subjects: [giant.group], min: .25, extra: {variant, beard: GIANT.beards[variant].note}, focus: cam.distanceTo(eye), after: () => { hero.root.visible = true; }}; };
TILES.T10 = {title: 'face A (row 38)', need: ['giant', 'stalk'], f: faceTile('faceA')};
TILES.T11 = {title: 'face B (row 38)', need: ['giant', 'stalk'], f: faceTile('faceB')};
TILES.T12 = {title: 'face C (row 38)', need: ['giant', 'stalk'], f: faceTile('faceC')};
// T13: the open hand holding the hero, with the soft fog (fog gate: no cluster brighter than the sky round the hands)
TILES.T13 = {title: 'the hand holding the hero, soft fog', need: ['giant', 'hero', 'stalk'], f: () => { setSun(); setStalk(stalkStill({lean: 0})); placeGiant(giantRoot(), 0, 'openHand', 'faceA');
  const P = giant.palm('right'), up = P.normal.clone().normalize(); giant.group.updateMatrixWorld(true); P.centre.copy(P.wrist).lerp(W(giant.bone('finger3-1.R')), .85);
  const drop = new T.Raycaster(P.centre.clone().addScaledVector(up, .03 * GIANT.height), up.clone().negate(), 0, .06 * GIANT.height); drop.layers.enableAll(); const hit = drop.intersectObjects(giant.meshes, false)[0];
  const feet = hit ? hit.point.clone().add(new T.Vector3(0, .05, 0)) : P.centre.clone().addScaledVector(up, .012 * GIANT.height), cam = feet.clone().add(new T.Vector3(.045, .045, .09).multiplyScalar(GIANT.height));
  heroAt(feet, Math.atan2(cam.x - feet.x, cam.z - feet.z) / D); const hc = heroBox().getCenter(new T.Vector3()), at = P.centre.clone().lerp(hc, .45); look(cam, at, 50); fitShadow(at, GIANT.height * .3);
  return {subjects: [hero.root], min: .02, whole: hero.root, group: [giant.group, hero.root], fogGate: ['wrist.R', 'wrist.L'], extra: {...palmCheck(P.len), palmUp: +up.y.toFixed(2), onSkin: !!hit}, focus: cam.distanceTo(hc)}; }};
// T14: the hug on the braided stalk (row 37): chest up above the Gold deck, both arms round the stalk, the hero tiny in the foreground
TILES.T14 = {title: 'the hug on the braided stalk (row 37)', need: ['giant', 'hero', 'stalk'], f: () => { setSun(); setStalk(stalkStill({lean: 0}));
  const gold = pose.tiers[3], gc = new T.Vector3(...gold.c), top = gc.y + STALK.cloud.thick, r0 = giantRoot(); r0.y = top - .45 * GIANT.height; const ik = placeGiant(r0, 0, 'hug', 'faceA');
  const onCloud = (x, z) => { const rc2 = new T.Raycaster(new T.Vector3(x, top + 60, z), new T.Vector3(0, -1, 0), 0, 120), h = rc2.intersectObject(stalk.tiers[3], true)[0]; return h ? h.point.y : top; };
  const chest = W(giant.bone('spine03')), cam = new T.Vector3(chest.x + 150, top + 62, chest.z + 270), at = new T.Vector3(chest.x + 20, top + .17 * GIANT.height, chest.z);
  const toC = new T.Vector3(chest.x - cam.x, 0, chest.z - cam.z).normalize(), hp = cam.clone().addScaledVector(toC, 150).add(new T.Vector3(-toC.z, 0, toC.x).multiplyScalar(-14));
  heroAt(new T.Vector3(hp.x, onCloud(hp.x, hp.z) + .3, hp.z), Math.atan2(chest.x - hp.x, chest.z - hp.z) / D); look(cam, at, 50); fitShadow(chest, GIANT.height * .7);
  return {subjects: [giant.group, stalk.stalk], min: .08, clipBelow: top, whole: hero.root, fogGate: ['wrist.R', 'wrist.L'], extra: {ik, subject: 'giant + the braided stalk he hugs, above the Gold deck'}, focus: cam.distanceTo(chest)}; }};
// T15: the giant's shadow on the Last Floor tier; the shadow must read as the giant (head, beard, shoulders): his side to the sun
TILES.T15 = {title: 'the giant\'s shadow across a tier', need: ['giant', 'stalk'], f: () => { setSun(); setStalk(stalkStill({lean: 0})); hero.root.visible = false;
  const tier = pose.tiers[4], gc = new T.Vector3(...tier.c), chestAt = gc.clone().addScaledVector(SUN.dir, GIANT.height * .9), yaw = sunAz() + 90; placeGiant(chestAt.clone().add(new T.Vector3(0, -.72 * GIANT.height, 0)), yaw, 'openHand', 'faceB');
  const chestB = giant.bone('spine03'); giant.group.position.add(chestAt.clone().sub(W(chestB))); giant.group.updateMatrixWorld(true); giant.shadowOnly(true, sun);
  const cam = gc.clone().add(new T.Vector3(-SUN.dir.x * 230 + 60, 170, -SUN.dir.z * 230 + 60)); look(cam, gc, 55); fitShadow(gc.clone().lerp(chestAt, .5), GIANT.height * 1.2);
  return {subjects: [stalk.tiers[4]], min: .25, shadowTier: 4, extra: {shadowOnly: true, profile: 'side to the sun (beard + nose profile in the shadow)'}, focus: cam.distanceTo(gc), after: () => { giant.shadowOnly(false); hero.root.visible = true; }}; }};

const DEVQ = new URLSearchParams(location.search);
if (DEVQ.has('dev')) TILES.X1 = {title: 'dev: giant front, lit', need: ['giant', 'stalk'], f: () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false; stalk.group.visible = false; const at = new T.Vector3(3000, 0, 0); placeGiant(at, +(DEVQ.get('yaw') ?? 0), DEVQ.get('pose') ?? 'rest', 'faceA', DEVQ.get('take') ?? 'A');
  const H = GIANT.height; look(at.clone().add(new T.Vector3(0, .5 * H, 1.8 * H)), at.clone().add(new T.Vector3(0, .5 * H, 0)), 42); return {subjects: [giant.group], min: .01, extra: {}, focus: 1.8 * H, after: () => { hero.root.visible = true; stalk.group.visible = true; }}; }};
const DEV = new URLSearchParams(location.search).has('dev');   // local smoke test only (no Face Pack): never on the farm, never on a sheet
const have = {stalk: !!stalk, hero: !!hero && (FPK.loaded > 0 || DEV), giant: !!giant};
function lumaFrame(w, h) { const c = renderer.domElement, g = document.createElement('canvas'); g.width = w; g.height = h; const x = g.getContext('2d'); x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = .2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]; return L; }
function render(id, w, h) {
  const t = TILES[id], miss = t.need.filter(k => !have[k]); if (miss.length) return {id, title: t.title, skipped: 'missing: ' + miss.join(', '), gate: {pass: false}};
  renderer.setSize(w, h, false); camera.aspect = w / h; hero.root.visible = true; if (giant) { giant.group.visible = true; giant.shadowOnly(false); } if (stalk) stalk.group.visible = true;
  const r = t.f(); scene.updateMatrixWorld(true);
  maskClip = r.clipBelow != null ? new T.Plane(new T.Vector3(0, 1, 0), -r.clipBelow) : null;
  const gate = {vis: visibility(r.subjects, r.min), clear: r.sil ? {min: 'n/a', pass: true} : clearance()}; maskClip = null;
  if (r.whole) { const b = new T.Box3(); r.whole.traverse(o => { if (o.isMesh && o.visible && !/fog/.test(o.name)) b.union(new T.Box3().setFromObject(o, true)); }); gate.whole = {inFrame: inFrame(b), ...visibility([r.whole], 0)}; gate.whole.pass = gate.whole.inFrame && gate.whole.unoccluded >= .9; }
  if (r.group) gate.group = visibility(r.group, .25);
  if (r.shadowTier != null) { const tier = stalk.tiers[r.shadowTier]; maskCount([tier], true); const tm = lastMask;
    const lum = () => { post.render(scene, camera, {w, h, exposure: EXPO, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: 0, bloom: .5, fxaa: false}); const c = renderer.domElement, g = document.createElement('canvas'); g.width = MW; g.height = MH; const x = g.getContext('2d'); x.drawImage(c, 0, 0, MW, MH); return x.getImageData(0, 0, MW, MH).data; };
    const a = lum(); giant.group.visible = false; const b = lum(); giant.group.visible = true; let n = 0, m = 0;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { if (tm[((MH - 1 - y) * MW + x) * 4] <= 127) continue; const i = (y * MW + x) * 4, la = a[i] + a[i + 1] + a[i + 2], lb = b[i] + b[i + 1] + b[i + 2]; if (lb > 60) { m++; if (la < lb * .92) n++; } }
    gate.shadow = {share: +(n / Math.max(1, m)).toFixed(3), min: .08, pass: n / Math.max(1, m) >= .08}; }
  if (giant?.fog && giant.group.visible && !r.sil) fogPrepass(w, h);
  if (DEV && new URLSearchParams(location.search).has('nofog') && giant?.fog) giant.fog.mesh.visible = false;
  if (DEV && new URLSearchParams(location.search).get('hide')) { const re = new RegExp(new URLSearchParams(location.search).get('hide')); scene.traverse(o => { if (o.isMesh && re.test(o.name)) o.visible = false; }); }
  if (r.sil) post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, bloom: 0, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: 0, fxaa: true});
  else post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, focus: r.focus ?? 50, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true});
  const png = renderer.domElement.toDataURL('image/png');
  if (r.fogGate && giant) {   // the sky mask = pixels with no geometry (all meshes but the fog), the region = a box round the hands on screen
    const fw = 270, fh = Math.round(270 * h / w), L = lumaFrame(fw, fh), fm = giant.fog.mesh, fv = fm.visible; fm.visible = false;   // the same frame without the fog: only pixels the fog RAISES are judged
    post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, focus: r.focus ?? 50, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}); const L0 = lumaFrame(fw, fh); fm.visible = fv;
    let raised = 0; for (let i = 0; i < L.length; i++) { if (L[i] - L0[i] > 3) raised++; else L[i] = 0; } const allMesh = []; scene.traverse(o => { if (o.isMesh && !/fog/.test(o.name) && o.visible) allMesh.push(o); });
    // the sky reference: the HDRI sky in the shot's own direction, at least 15° above the horizon, every mesh hidden ("the sky around the hands", whatever the shot looks at)
    const q0 = camera.quaternion.clone(), fwd = new T.Vector3(0, 0, -1).applyQuaternion(q0), el = Math.max(15 * D, Math.asin(fwd.y)), az = Math.atan2(fwd.x, fwd.z);
    camera.lookAt(camera.position.clone().add(new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)))); camera.updateMatrixWorld(); const vis = []; scene.traverse(o => { if (o.isMesh) { vis.push([o, o.visible]); o.visible = false; } });
    post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}); const Lsky = lumaFrame(fw, fh); for (const [o, v] of vis) o.visible = v; camera.quaternion.copy(q0); camera.updateMatrixWorld();
    const nGeo = allMesh.length, sky = new Uint8Array(fw * fh).fill(1);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const pts = r.fogGate.map(b => toScreen(W(giant.bone(b)), fw, fh)).filter(([x, y]) => x >= 0 && x < fw && y >= 0 && y < fh);
    if (!pts.length) { const b = new T.Box3().setFromObject(hero.root); for (const c of [b.min, b.max]) pts.push(toScreen(c, fw, fh)); }
    for (const [sx, sy] of pts) { x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy); }
    const pad = .18 * fw; gate.fog = {...fogGate(L, sky, fw, fh, [x0 - pad, y0 - pad, x1 + pad, y1 + pad], Lsky), skyEl: +(el / D).toFixed(1), raisedPx: raised, region: [x0 - pad, y0 - pad, x1 + pad, y1 + pad].map(v => Math.round(v)), geoPx: nGeo}; }
  r.after?.();
  gate.pass = gate.vis.pass && gate.clear.pass && (gate.whole?.pass ?? true) && (gate.shadow?.pass ?? true) && (gate.group?.pass ?? true) && (gate.fog?.pass ?? true);
  return {id, title: t.title, png, gate, extra: r.extra, cam: camera.position.toArray().map(v => +v.toFixed(1))};
}
// the diagnostic tile D: the RIG-1 hero port, CU, rendered as RIG-1 built it (no Face Pack at build time) — evidence for the cause, not a sheet MUST SEE
function renderPort(w, h) { const a = portRoot; if (!a) return null; renderer.setSize(w, h, false); camera.aspect = w / h; hero.root.visible = false; if (giant) giant.group.visible = false; a.visible = true;
  a.position.set(-70, 0, 60); a.rotation.y = (sunAz() + 150) * D; a.updateMatrixWorld(true); const hb = new T.Box3(); a.traverse(o => { if (o.isMesh && /head/i.test(o.name + (o.parent?.name ?? ''))) hb.union(new T.Box3().setFromObject(o)); });
  const c = hb.getCenter(new T.Vector3()), f = new T.Vector3(Math.sin(a.rotation.y), 0, Math.cos(a.rotation.y)); look(c.clone().addScaledVector(f, 7).add(new T.Vector3(1.5, .3, 0)), c, 50);
  post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}); const png = renderer.domElement.toDataURL('image/png'); a.visible = false; hero.root.visible = true; return png; }
info.have = have; info.sun = {el: SUN.el, I: SUN.I, exposure: EXPO}; const portRoot = info.heroPort.root; { const pi = {...info.heroPort}; delete pi.root; info.heroPort = pi; }
window.__rig3 = {ready: true, errors, info, tiles: Object.keys(TILES), titles: Object.fromEntries(Object.entries(TILES).map(([k, v]) => [k, v.title])), render, renderPort};
if (DEVQ.has('dev')) window.__rig3dbg = {giant, T, scene};
