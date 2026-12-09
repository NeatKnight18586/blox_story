// engine/fixtures/lastfloor/rig3.js — RIG-3 look-dev glue (THE LAST FLOOR). Kits: parts/beanstalk.js (v3 NATURAL TANGLE, `tangle: true`, soft cloud tiers),
// parts/giant.js + parts/giant2.js (GIANT_V3: face A, dressed in every pose), parts/meadow.js (meadow ground dressing + house stand-ins at the Roots), and the RED
// BEAR BEANIE hero (cast/hero-beanie.json, owner RIG-2 decision) loaded exactly like the golden hero path: setFaceSet6('classic') + setDashBrows6 → loadFacePack →
// buildActor → plastic5 → attachCandidateHead (engine/cand5.js: the Roblox hair + beanie, hat pose solved on the real face pixels). Light = ONE HDRI (slot
// sky_lastfloor) + ONE sun (the HDRI's own sun) + ONE exposure + the look5 post, no per-tile light (T1 keeps the golden G2 shot's own key + rim, the golden path).
// The soft fog (parts/giant2.js makeFog) gets the scene depth each tile. window.__rig3 = {ready, errors, tiles, render(id, w, h), info}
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
import {createStalk, stalkJoints, stalkStill, STALK, tipOffset, tanglePoints, tangleClearance} from '../../../parts/beanstalk.js';
import {radiusAt} from '../../../parts/kraken.js';
import {createMeadow, MEADOW} from '../../../parts/meadow.js';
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


// ---- the meadow ground (CC0 slot lastfloor_meadow + grass clumps + wildflowers) + the house stand-ins at the Roots + the v3 TANGLE stalk (soft cloud tiers)
const ground = await mapsOf('lastfloor_meadow'), bark = await mapsOf(STALK.bark.slot);
let meadow = null; if (ground) { meadow = createMeadow(T, {maps: ground}); scene.add(meadow.group); info.meadow = meadow.report; }
const arm = await fetchJson('parts/kraken-arm.json');
const barkT = bark ? {map: bark.albedo, normalMap: bark.normal, roughnessMap: bark.rough} : null;
let stalk = null; if (bark) { stalk = createStalk(T, {arm, bark: barkT, tangle: true}); scene.add(stalk.group);
  stalk.group.traverse(o => { if (!o.isMesh) return; if (/^cloud-/.test(o.name)) { o.receiveShadow = true; o.castShadow = false; } else { o.castShadow = true; o.receiveShadow = true; } }); info.stems = stalk.stems.length; }
let pose = null; const setStalk = (seq, t = 0) => { const J = stalkJoints(stalk.spec, seq, t, {anchor: [0, 0], yaw: 90}); pose = stalk.set(J); pose.J = J; return pose; };
if (meadow && stalk) { setStalk(stalkStill({lean: 0})); meadow.placeHouses(radiusAt(stalk.spec, 0) * (1 + STALK.tangle.flare.k) * 1.25, {avoidAz: sunAz() + 35}); }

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

// the golden subject descriptor (golden.js subjectNow + kitPts) → the volzeCU KIT framing solve (camtpl.js solvePalette)
function heroSubject() { hero.root.updateMatrixWorld(true); const hb = new T.Box3(); let face = null; hero.root.traverse(o => { if (o.isMesh && /head/i.test(o.name + (o.parent?.name ?? '')) && o.name !== 'face_decal' && !inKit(o)) hb.union(new T.Box3().setFromObject(o)); if (o.name === 'face_decal' && !face) face = o; });
  const bb = new T.Box3(); hero.root.traverse(o => { if (o.isMesh && o.name !== 'face_decal' && !inKit(o)) bb.union(new T.Box3().setFromObject(o)); });
  const c = hb.getCenter(new T.Vector3()), f = face ? W(face) : c, yaw = hero.root.rotation.y, v = new T.Vector3(), kit = [];
  hero.root.traverse(o => { if (o.isMesh && o.name !== 'face_decal' && inKit(o)) { const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) kit.push(v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).toArray()); } });
  return {foot: hero.root.position.toArray(), top: [f.x, hb.max.y, f.z], chin: [f.x, hb.min.y, f.z], eyes: [c.x, f.y + (hero.preset?.faceDrop ? .08 : 0), c.z], face: [Math.sin(yaw), Math.cos(yaw)], headW: hb.max.x - hb.min.x, H: bb.max.y - bb.min.y, kit: kit.length ? kit : undefined, headBox: hb}; }
const goldenShots = await fetchJson('engine/fixtures/golden/shots.json').catch(() => null), G2 = goldenShots?.shots?.find(s => s.id === 'G2_volzeCU');
const rim = new T.DirectionalLight('#dfeaff', 0), key = new T.DirectionalLight('#fff1dc', 0); scene.add(rim, rim.target, key, key.target);
const lightOn = (Lt, spec, at) => { Lt.intensity = spec?.intensity ?? 0; if (spec?.color) Lt.color.set(spec.color); Lt.position.copy(at).add(new T.Vector3(...(spec?.from ?? [0, 8, -8]))); Lt.target.position.copy(at); Lt.target.updateMatrixWorld(); };


// ---- the giant (farm GLB giant-v2.glb, rebuilt by RIG-3) dressed by the GIANT_V3 kit (the bark growth = the stalk's bark)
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
  scene.traverse(o => { if (!o.isMesh) return; saved.push([o, o.material, o.visible]); if (hidden(o)) { o.visible = false; return; } if (subj.has(o)) { const src = [].concat(o.material)[0]; if (src?.alphaTest) { const m = WHITE.clone(); m.alphaTest = /^cloud-/.test(o.name) ? .35 : src.alphaTest; m.map = src.map ?? null; m.alphaMap = src.alphaMap ?? null; m.side = T.DoubleSide; o.material = m; } else o.material = WHITE; }
    else if (occluders) { const m = BLACK.clone(); const src = [].concat(o.material)[0]; if (src?.alphaMap || src?.alphaTest) { m.alphaMap = src.alphaMap ?? null; m.alphaTest = /^cloud-/.test(o.name) ? .35 : .5; m.map = src.alphaTest ? src.map : null; } o.material = m; } else o.visible = false; });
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

// ---- the tiles (RIG-3 brief §6). Every giant tile: face A, dressed (GIANT_V3). The sun is the HDRI's; cameras put it beside / behind the lens.
const TILES = {};
const dirAz = deg => new T.Vector3(Math.sin(deg * D), 0, Math.cos(deg * D));
const hookDir = () => dirAz(sunAz() + 35);                 // the hook camera's side of the stalk: the sun beside / behind the lens
const HOOK = {dist: 1150, hero: 34, fov: 70, pitch: 14};
const hookSpot = () => { const p = hookDir().multiplyScalar(HOOK.dist - HOOK.hero); meadow?.patch(p, 70); return p; };   // where the hero stands in the hook wide (the meadow is dense here)
// T1: the beanie hero CU, the golden G2 framing (volzeCU kit solve) + G2's own key / rim, the tangle behind him (sun beside the camera)
TILES.T1 = {title: 'beanie hero CU (golden G2 framing, Face Pack)', need: ['hero'], f: () => { setSun(); if (stalk) setStalk(stalkStill({lean: 0})); if (giant) giant.group.visible = false;
  const p = hookSpot(); heroAt(p, sunAz() + 150); const S = heroSubject(), P = solvePalette('volzeCU', {subject: S, layers: [{name: 'stalk', p: [0, 60, 0]}]}, {aspect: 9 / 16});
  look(new T.Vector3(...P.position), new T.Vector3(...P.target), P.fov); const hc = S.headBox.getCenter(new T.Vector3()); lightOn(key, G2?.key, hc); lightOn(rim, G2?.rim, hc); fitShadow(hc, 20);
  return {subjects: [hero.root], min: .25, extra: {palette: 'volzeCU', fails: P.fails ?? [], faceShare: P.measure?.face != null ? +P.measure.face.toFixed(3) : null, heroFace: info.heroFace, items: info.heroItems}, focus: camera.position.distanceTo(hc), after: () => { key.intensity = 0; rim.intensity = 0; }}; }};
// T2: the HOOK WIDE: the whole stalk + the tiers + the houses at the Roots, the hero in the foreground (low, looking up; the stalk ≈ 1/3 of the frame width)
TILES.T2 = {title: 'hook wide: the whole stalk, tiers, houses, the hero in front', need: ['stalk', 'hero'], f: () => { setSun(); setStalk(stalkStill({lean: 0})); if (giant) giant.group.visible = false;
  const d = hookDir(), cam = d.clone().multiplyScalar(HOOK.dist).setY(4.2), side = new T.Vector3(d.z, 0, -d.x), hp = hookSpot().addScaledVector(side, -7);
  heroAt(hp, Math.atan2(cam.x - hp.x + side.x * 20, cam.z - hp.z + side.z * 20) / D); const fwd = d.clone().negate(), at = cam.clone().addScaledVector(fwd, 100).add(new T.Vector3(0, Math.tan(HOOK.pitch * D) * 100, 0));
  look(cam, at, HOOK.fov); fitShadow(new T.Vector3(0, 300, 0), 900); const w = stalkWidthShare();
  return {subjects: [stalk.group], min: .08, whole: hero.root, extra: {stalkWidthShare: w, houses: meadow?.houses?.length ?? 0, heroH: +heroScreenH().toFixed(3)}, focus: HOOK.hero, wideGate: {stalkW: [.25, .5], heroH: .08}}; }};
// T3–T4: side-on to the lean (the lean reads across the frame): the whole stalk at lean 8°; the bend under load framed on the upper half where it bows
let LD0 = null; const leanDir = () => { if (LD0) return LD0; const J = stalkJoints(stalk.spec, stalkStill({lean: 8}), 0, {anchor: [0, 0], yaw: 90}), P = stalk.set(J), a = P.F[0].c, b = P.F[P.F.length - 1].c; LD0 = new T.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize(); return LD0; };
const sideOn = () => { const LD = leanDir(), perp = new T.Vector3(-LD.z, 0, LD.x); return perp.dot(dirAz(sunAz())) < 0 ? perp.negate() : perp; };
TILES.T3 = {title: 'the stalk at lean 8° (side-on)', need: ['stalk'], f: () => { setSun(); leanDir(); setStalk(stalkStill({lean: 8})); if (giant) giant.group.visible = false; hero.root.visible = false;
  const pp = sideOn(), LD = leanDir(), cam = pp.clone().multiplyScalar(2050).addScaledVector(LD, 80).setY(120), at = LD.clone().multiplyScalar(80).setY(600); look(cam, at, 50); fitShadow(new T.Vector3(0, 400, 0), 1100);
  return {subjects: [stalk.group], min: .08, extra: {lean: 8, tipOffset: +tipOffset(pose.J).toFixed(1), tierTilt: pose.tiers.map(q => +q.tiltDeg.toFixed(1))}, focus: 2000, after: () => { hero.root.visible = true; }}; }};
TILES.T4 = {title: 'the bend under load (upper stalk, side-on)', need: ['stalk'], f: () => { setSun(); leanDir(); setStalk([{preset: 'lean', t0: 0, pose: {lean: 4}}, {preset: 'bend', t0: 3}], 6); if (giant) giant.group.visible = false; hero.root.visible = false;
  const pp = sideOn(), LD = leanDir(), mid = new T.Vector3(...pose.F[Math.round(.72 * (pose.F.length - 1))].c), cam = mid.clone().addScaledVector(pp, 1100).add(new T.Vector3(0, -120, 0)); look(cam, mid.clone().add(new T.Vector3(0, 40, 0)), 55); fitShadow(mid, 800);
  return {subjects: [stalk.group], min: .08, extra: {bend: true, tipOffset: +tipOffset(pose.J).toFixed(1), tierTilt: pose.tiers.map(q => +q.tiltDeg.toFixed(1))}, focus: 1100, after: () => { hero.root.visible = true; }}; }};
// T5: a tangle close-up, the hero's hand on a stem at the Roots
TILES.T5 = {title: 'tangle close-up + the hero\'s hand', need: ['stalk', 'hero'], f: () => { setSun(); setStalk(stalkStill({lean: 0})); if (giant) giant.group.visible = false;
  const az = sunAz() * D, dir = new T.Vector3(Math.sin(az + .9), 0, Math.cos(az + .9)), probe = new T.Raycaster(dir.clone().multiplyScalar(600).add(new T.Vector3(0, 4.5, 0)), dir.clone().negate(), 0, 700);
  const hit = probe.intersectObjects(stalk.stemMeshes, false)[0], bark0 = hit ? hit.point : dir.clone().multiplyScalar(200).add(new T.Vector3(0, 4.5, 0));
  const yaw = Math.atan2(-dir.x, -dir.z) / D, side = new T.Vector3(dir.z, 0, -dir.x); heroAt(bark0.clone().addScaledVector(dir, 2.1).addScaledVector(side, -1.2).setY(0), yaw, a => { a.pivots.rightShoulder.rotation.set(-1.45, 0, .05); });
  hero.root.updateMatrixWorld(true); const hb = new T.Box3(); hero.root.traverse(o => { if (o.isMesh && /right.?arm|rarm/i.test(o.name + ' ' + (o.parent?.name ?? '')) && !inKit(o)) hb.union(new T.Box3().setFromObject(o)); });
  const hand = hb.isEmpty() ? W(hero.pivots.rightShoulder) : hb.getCenter(new T.Vector3()), root = hero.root.position, armD = new T.Vector3(hand.x - root.x, 0, hand.z - root.z).normalize(), pp = new T.Vector3(-armD.z, 0, armD.x);
  if (pp.dot(dir) < 0) pp.negate(); const at = hand.clone().lerp(bark0.clone().setY(hand.y), .3).add(new T.Vector3(0, 1.2, 0)), cam = at.clone().addScaledVector(pp, 15).addScaledVector(armD, -22).add(new T.Vector3(0, 2.5, 0)); look(cam, at.clone().add(new T.Vector3(0, 6, 0)), 60); fitShadow(at, 60);
  const hh = new T.Raycaster(hand.clone(), dir.clone().negate(), 0, 30).intersectObjects(stalk.stemMeshes, false)[0];
  return {subjects: [hero.root], min: .03, group: [stalk.stalk, hero.root], clipBelow: .01, extra: {stemHit: hit?.object?.name ?? null, handToBark: hh ? +(hh.distance).toFixed(2) : null}, focus: cam.distanceTo(at)}; }};
// T6–T7: BLACK SILHOUETTES, front: body take A vs take B (Mark picks one)
const silTile = (take, yaw) => () => { setStalk(stalkStill({lean: 0})); hero.root.visible = false; stalk.group.visible = false; if (meadow) meadow.group.visible = false; const at = new T.Vector3(3000, 0, 0); placeGiant(at, yaw, 'rest', 'faceA', take);
  silhouette(true); const H = GIANT.height; look(at.clone().add(new T.Vector3(0, .5 * H, 1.8 * H)), at.clone().add(new T.Vector3(0, .5 * H, 0)), 42); const bg = scene.background; scene.background = new T.Color('#ffffff');
  return {subjects: [giant.group], min: .08, whole: giant.group, sil: true, extra: {take, yaw, stoopDeg: GIANT.stoop[take], bodyB: giant.report?.v2?.bodyB ?? null}, focus: 1.8 * H, after: () => { scene.background = bg; if (meadow) meadow.group.visible = true; silhouette(false); hero.root.visible = true; stalk.group.visible = true; }}; };
TILES.T6 = {title: 'silhouette body take A (front)', need: ['giant', 'stalk'], f: silTile('A', 0)};
TILES.T7 = {title: 'silhouette body take B (front)', need: ['giant', 'stalk'], f: silTile('B', 0)};
// T8: face A CU with the dressed shoulders in frame; T9: the giant chest-up, dressed (the sun beside the camera; open sky by the stalk)
const giantOpen = () => { const yaw = sunAz() + 35; placeGiant(giantRoot().add(dirAz(sunAz() - 60).multiplyScalar(900)), yaw, 'rest', 'faceA', 'A'); return yaw; };
TILES.T8 = {title: 'face A CU, dressed shoulders', need: ['giant', 'stalk'], f: () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false; const yaw = giantOpen();
  const eL = W(giant.bone('eye.L')), eR = W(giant.bone('eye.R')), eye = eL.clone().add(eR).multiplyScalar(.5), headH = .13 * GIANT.height, fwd = dirAz(yaw), side = new T.Vector3(fwd.z, 0, -fwd.x);
  const cam = eye.clone().addScaledVector(fwd, headH * 3.3).addScaledVector(side, headH * .55).add(new T.Vector3(0, -.35 * headH, 0)), at = eye.clone().add(new T.Vector3(0, -.85 * headH, 0)); look(cam, at, 50); fitShadow(eye, GIANT.height * .35);
  return {subjects: [giant.group], min: .25, dressed: true, extra: {variant: 'faceA', beard: GIANT.beards.faceA.note, scar: GIANT.face.scar}, focus: cam.distanceTo(eye), after: () => { hero.root.visible = true; }}; }};
TILES.T9 = {title: 'the giant chest-up, dressed', need: ['giant', 'stalk'], f: () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false; const yaw = giantOpen(), H = GIANT.height;
  const eye = W(giant.bone('eye.L')).add(W(giant.bone('eye.R'))).multiplyScalar(.5), belt = W(giant.bone('spine05')), mid = eye.clone().lerp(belt, .5), fwd = dirAz(yaw), side = new T.Vector3(fwd.z, 0, -fwd.x);
  const cam = mid.clone().addScaledVector(fwd, .62 * H).addScaledVector(side, .22 * H).add(new T.Vector3(0, .02 * H, 0)); look(cam, mid.clone().add(new T.Vector3(0, .03 * H, 0)), 50); fitShadow(mid, H * .5);
  return {subjects: [giant.group], min: .25, dressed: true, extra: {take: 'A'}, focus: cam.distanceTo(mid), after: () => { hero.root.visible = true; }}; }};
// T10: the open hand holding the hero, with the soft fog (fog gate: no cluster brighter than the sky round the hands)
TILES.T10 = {title: 'the hand holding the hero, soft fog', need: ['giant', 'hero', 'stalk'], f: () => { setSun(); setStalk(stalkStill({lean: 0})); placeGiant(giantRoot().add(dirAz(sunAz() - 60).multiplyScalar(900)), sunAz() + 35, 'openHand', 'faceA');   // clear of the tangle's flare (the giant used to stand inside it)
  const P = giant.palm('right'), up = P.normal.clone().normalize(); giant.group.updateMatrixWorld(true); P.centre.copy(P.wrist).lerp(W(giant.bone('finger3-1.R')), .85);
  const drop = new T.Raycaster(P.centre.clone().addScaledVector(up, .03 * GIANT.height), up.clone().negate(), 0, .06 * GIANT.height); drop.layers.enableAll(); const hit = drop.intersectObjects(giant.meshes, false)[0];
  const feet = hit ? hit.point.clone().add(new T.Vector3(0, .05, 0)) : P.centre.clone().addScaledVector(up, .012 * GIANT.height), cam = feet.clone().add(new T.Vector3(.045, .045, .09).multiplyScalar(GIANT.height).applyAxisAngle(new T.Vector3(0, 1, 0), giant.group.rotation.y));   // giant-relative
  heroAt(feet, Math.atan2(cam.x - feet.x, cam.z - feet.z) / D); const hc = heroBox().getCenter(new T.Vector3()), at = P.centre.clone().lerp(hc, .45); look(cam, at, 50); fitShadow(at, GIANT.height * .3);
  return {subjects: [hero.root], min: .02, whole: hero.root, group: [giant.group, hero.root], fogGate: ['wrist.R', 'wrist.L'], extra: {...palmCheck(P.len), palmUp: +up.y.toFixed(2), onSkin: !!hit}, focus: cam.distanceTo(hc)}; }};
// T11: the hug on the tangle (row 37): chest-up above the Gold deck, both arms round the tangle, seen 3/4 from his side; the hero tiny in the foreground on the deck
TILES.T11 = {title: 'the hug on the tangle (row 37)', need: ['giant', 'hero', 'stalk'], f: () => { setSun(); setStalk(stalkStill({lean: 0}));
  const gold = pose.tiers[3], gc = new T.Vector3(...gold.c), top = gc.y + STALK.softCloud.thick, Rt = radiusAt(stalk.spec, gold.s) * 1.12, H = GIANT.height;
  const r0 = new T.Vector3(gc.x, top - .4 * H, gc.z - (Rt + .085 * H)); const ik = placeGiant(r0, 0, 'hugWide', 'faceA');
  const chest = W(giant.bone('spine03')), sd = dirAz(sunAz()).x >= 0 ? 1 : -1, cam = new T.Vector3(chest.x + sd * .95 * H, top + .3 * H, chest.z + .08 * H), at = new T.Vector3(chest.x + sd * .05 * H, top + .24 * H, chest.z + .08 * H);
  const hp = cam.clone().lerp(at, .68); heroAt(new T.Vector3(hp.x, top + .3, hp.z), Math.atan2(cam.x - hp.x, cam.z - hp.z) / D);   // tiny, in front, on the deck, facing us
  look(cam, at, 55); fitShadow(chest, H * .8);
  return {subjects: [giant.group], min: .08, clipBelow: top, whole: hero.root, fogGate: ['wrist.R', 'wrist.L'], dressed: true, extra: {ik, subject: 'giant + the tangle he hugs, above the Gold deck'}, focus: cam.distanceTo(chest)}; }};
// T12: the giant's shadow on the Last Floor deck, his side (profile) to the sun so head, beard and shoulders read in the shadow; the camera on the sun side, looking down the shadow
TILES.T12 = {title: 'the giant\'s shadow across a tier (profile to the sun)', need: ['giant', 'stalk'], f: () => { setSun(); setStalk(stalkStill({lean: 0})); hero.root.visible = false;
  const tier = pose.tiers[4], gc = new T.Vector3(...tier.c), flat = new T.Vector3(SUN.dir.x, 0, SUN.dir.z).normalize(), H = GIANT.height, shadowAt = gc.clone().addScaledVector(flat, -2.1 * radiusAt(stalk.spec, tier.s) - .2 * H);
  const chestAt = shadowAt.clone().addScaledVector(SUN.dir, .75 * H); placeGiant(chestAt.clone().add(new T.Vector3(0, -.72 * H, 0)), sunAz() + 90, 'rest', 'faceA');
  giant.group.position.add(chestAt.clone().sub(W(giant.bone('spine03')))); giant.group.updateMatrixWorld(true); giant.shadowOnly(true, sun);
  const side = new T.Vector3(-flat.z, 0, flat.x), Sc = shadowAt.clone().addScaledVector(flat, -.12 * H), cam = shadowAt.clone().addScaledVector(flat, .28 * H).addScaledVector(side, .14 * H).add(new T.Vector3(0, 1.05 * H, 0)); look(cam, Sc, 55);   // steep, from the sun side, short of the stalk: the shadow stands up in frame fitShadow(shadowAt.clone().lerp(chestAt, .5), H * 1.1);
  return {subjects: [stalk.tiers[4]], min: .25, shadowTier: 4, extra: {shadowOnly: true, profile: 'side to the sun', sunEl: +SUN.el.toFixed(1)}, focus: cam.distanceTo(shadowAt), after: () => { giant.shadowOnly(false); hero.root.visible = true; }}; }};
const DEVQ = new URLSearchParams(location.search);
if (DEVQ.has('dev')) TILES.X1 = {title: 'dev: giant front, lit', need: ['giant', 'stalk'], f: () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false; stalk.group.visible = false; const at = new T.Vector3(3000, 0, 0); placeGiant(at, +(DEVQ.get('yaw') ?? 0), DEVQ.get('pose') ?? 'rest', 'faceA', DEVQ.get('take') ?? 'A');
  const H = GIANT.height; look(at.clone().add(new T.Vector3(0, .5 * H, 1.8 * H)), at.clone().add(new T.Vector3(0, .5 * H, 0)), 42); return {subjects: [giant.group], min: .01, extra: {}, focus: 1.8 * H, after: () => { hero.root.visible = true; stalk.group.visible = true; }}; }};
// measures for the hook wide: the stalk's share of the frame width (widest row of its mask), the hero's height share
function stalkWidthShare() { maskCount([stalk.stalk], false); let best = 0; for (let y = 0; y < MH; y++) { let x0 = -1, x1 = -1; for (let x = 0; x < MW; x++) if (lastMask[(y * MW + x) * 4] > 127) { if (x0 < 0) x0 = x; x1 = x; } if (x0 >= 0 && y > MH * .35 && y < MH * .75) best = Math.max(best, (x1 - x0 + 1) / MW); } return +best.toFixed(3); }
function heroScreenH() { const b = heroBox(), a = new T.Vector3(b.min.x, b.min.y, b.min.z).project(camera), c = new T.Vector3(b.max.x, b.max.y, b.max.z).project(camera); return Math.abs(c.y - a.y) / 2; }
// the DRESSED gate (RIG-3): in the torso's screen box (pelvis → neck, ± the chest half-width), the share of pixels that are cloth (vest, shirt, belt, shoulder bark) vs bare body skin
const CLOTH = /^giant_(tunic|belt|buckle|bark_shoulders|bark)/;
function dressedGate() { giant.group.updateMatrixWorld(true); const pel = W(giant.bone('spine05')), nk = W(giant.bone('neck01')), sh = W(giant.bone('upperarm01.L')).distanceTo(W(giant.bone('upperarm01.R'))) * .5, sx = new T.Vector3(1, 0, 0).applyQuaternion(giant.group.quaternion);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const c of [pel, nk]) for (const s of [-1, 1]) { const q = c.clone().addScaledVector(sx, s * sh * .8).project(camera), X = (q.x + 1) / 2 * MW, Y = (q.y + 1) / 2 * MH; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(MW - 1, Math.ceil(x1)); y1 = Math.min(MH - 1, Math.ceil(y1)); if (x1 <= x0 || y1 <= y0) return {inFrame: false, pass: true};
  const cloth = [], skin = []; giant.group.traverse(o => { if (!o.isMesh || !o.visible) return; if (CLOTH.test(o.name) || /clothes|worksuit|casualsuit/i.test(o.name)) cloth.push(o); else if (o.isSkinnedMesh && /body/i.test(o.name)) skin.push(o); });
  const count = () => { let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (lastMask[(y * MW + x) * 4] > 127) n++; return n; };
  maskCount(cloth, true); const nc = count(); maskCount(skin, true); const ns = count(); const share = nc / Math.max(1, nc + ns);
  return {inFrame: true, cloth: nc, skin: ns, clothShare: +share.toFixed(3), min: .7, pass: share >= .7}; }
const DEV = new URLSearchParams(location.search).has('dev');   // local smoke test only (no Face Pack): never on the farm, never on a sheet
const have = {stalk: !!stalk, hero: !!hero && (FPK.loaded > 0 || DEV), giant: !!giant};
function lumaFrame(w, h) { const c = renderer.domElement, g = document.createElement('canvas'); g.width = w; g.height = h; const x = g.getContext('2d'); x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = .2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]; return L; }
function render(id, w, h) {
  const t = TILES[id], miss = t.need.filter(k => !have[k]); if (miss.length) return {id, title: t.title, skipped: 'missing: ' + miss.join(', '), gate: {pass: false}};
  renderer.setSize(w, h, false); camera.aspect = w / h; hero.root.visible = true; if (giant) { giant.group.visible = true; giant.shadowOnly(false); } if (stalk) stalk.group.visible = true;
  if (meadow) meadow.group.visible = true; const r = t.f(); scene.updateMatrixWorld(true); if (stalk?.updateClouds) stalk.updateClouds(camera, SUN.dir);
  maskClip = r.clipBelow != null ? new T.Plane(new T.Vector3(0, 1, 0), -r.clipBelow) : null;
  const gate = {vis: visibility(r.subjects, r.min), clear: r.sil ? {min: 'n/a', pass: true} : clearance()};
  if (r.whole) { const b = new T.Box3(); r.whole.traverse(o => { if (o.isMesh && o.visible && !/fog/.test(o.name)) b.union(new T.Box3().setFromObject(o, true)); }); gate.whole = {inFrame: inFrame(b), ...visibility([r.whole], 0)}; gate.whole.pass = gate.whole.inFrame && gate.whole.unoccluded >= .9; }
  if (r.group) gate.group = visibility(r.group, .25); maskClip = null;   // the clip (nothing below the deck / the ground) holds for the group too
  if (r.dressed) gate.dressed = dressedGate();
  if (r.wideGate) { const wg = r.wideGate, sw = r.extra.stalkWidthShare, hh = r.extra.heroH; gate.wide = {stalkW: sw, band: wg.stalkW, heroH: hh, heroMin: wg.heroH, pass: sw >= wg.stalkW[0] && sw <= wg.stalkW[1] && hh >= wg.heroH}; }
  if (r.shadowTier != null) { const tier = stalk.tiers[r.shadowTier]; maskCount([tier], true); const tm = lastMask;
    const lum = () => { post.render(scene, camera, {w, h, exposure: EXPO, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: 0, bloom: .5, fxaa: false}); const c = renderer.domElement, g = document.createElement('canvas'); g.width = MW; g.height = MH; const x = g.getContext('2d'); x.drawImage(c, 0, 0, MW, MH); return x.getImageData(0, 0, MW, MH).data; };
    const a = lum(); giant.group.visible = false; const b = lum(); giant.group.visible = true; let n = 0, m = 0;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { if (tm[((MH - 1 - y) * MW + x) * 4] <= 127) continue; const i = (y * MW + x) * 4, la = a[i] + a[i + 1] + a[i + 2], lb = b[i] + b[i + 1] + b[i + 2]; if (lb > 60) { m++; if (la < lb * .92) n++; } }
    gate.shadow = {share: +(n / Math.max(1, m)).toFixed(3), min: .08, pass: n / Math.max(1, m) >= .08}; }
  if (giant?.fog && giant.group.visible && !r.sil) fogPrepass(w, h);
  if (giant?.fog) giant.fog.mesh.visible = !!r.fogGate && !r.sil;   // the soft fog only in the tiles it belongs to (the hand, the hug), never over the CU / chest-up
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
  gate.pass = gate.vis.pass && gate.clear.pass && (gate.whole?.pass ?? true) && (gate.shadow?.pass ?? true) && (gate.group?.pass ?? true) && (gate.dressed?.pass ?? true) && (gate.wide?.pass ?? true) && (gate.fog?.pass ?? true);
  return {id, title: t.title, png, gate, extra: r.extra, cam: camera.position.toArray().map(v => +v.toFixed(1))};
}
info.have = have; info.sun = {el: SUN.el, I: SUN.I, exposure: EXPO};
window.__rig3 = {ready: true, errors, info, tiles: Object.keys(TILES), titles: Object.fromEntries(Object.entries(TILES).map(([k, v]) => [k, v.title])), render};
if (DEVQ.has('dev')) window.__rig3dbg = {giant, T, scene, stalk, meadow, visibility, maskCount, setClip: y => { maskClip = y == null ? null : new T.Plane(new T.Vector3(0, 1, 0), -y); }};
