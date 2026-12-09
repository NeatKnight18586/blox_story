// engine/fixtures/lastfloor/rig1.js — RIG-1 look-dev glue (THE LAST FLOOR). The kits are parts/beanstalk.js and parts/giant.js; the hero is the genuine R6 of
// cast/hero-beanie.json (Actor v5 + Roblox hair + Red Bear Beanie via engine/cand5.js). This file only places them and renders the 14 review tiles on look5:
// ONE HDRI (assets/realism.json slot sky_lastfloor: scene.environment + the drawn sky) + ONE sun (the HDRI's own sun direction) + ONE exposure + the look5 post
// (engine/lookv3.js createPost, AgX). The face tiles turn the sun beside / behind the camera (sky + env turn with it: NEXT.md). No grade, gain or light of its own.
// Real assets only (LESSONS 4, 5): a missing CC0 map, HDRI, Roblox item or the giant GLB is an error naming its id; the tiles that need it are not rendered.
// window.__rig1 = {ready, errors, tiles, render(id, w, h) → {png, gate}, info}
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createPost} from '../../lookv3.js';
import {LOOK5, plastic5} from '../../look5.js';
import {buildActor} from '../../actors.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6} from '../../../avatar-style/faces6.js';
import {attachCandidateHead} from '../../cand5.js';
import {createStalk, stalkJoints, stalkStill, STALK, tipOffset} from '../../../parts/beanstalk.js';
import {createGiant, palmCheck, GIANT} from '../../../parts/giant.js';

const base = new URL('../../../', import.meta.url), errors = [], info = {}, D = Math.PI / 180;
const fetchJson = async p => { const r = await fetch(new URL(p, base)); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 9 / 16, .3, 20000), post = createPost(renderer);
const EXPO = 1.0;   // the ONE exposure (look5 default)

// ---- the CC0 cache (farm): HDRI, bark, ground
const man = await fetchJson('renders/cache/assets/manifest.json').catch(e => { errors.push('CC0 manifest missing: ' + e.message); return null; });
const texL = new T.TextureLoader(), mapsOf = async slot => { const m = man?.materials?.[slot]; if (!m) { errors.push('CC0 material missing: realism.json slot ' + slot); return null; }
  const out = {}; for (const [k, f] of Object.entries(m.maps)) { const t = await texL.loadAsync(new URL(`renders/cache/assets/${m.id}/${f}`, base).href); if (k === 'albedo') t.colorSpace = T.SRGBColorSpace; out[k] = t; }
  info[slot] = m.id; return out; };
// one HDRI: clamp the sun peak (the directional sun carries it), find the sun direction (brightest texel)
const SUN = {dir: new T.Vector3(.5, .7, .4).normalize(), az0: 0, el: 40, I: 3.2, color: '#fff4e6'};
let envTex = null, skyTex = null;
{ const h = man?.hdri?.sky_lastfloor;
  if (!h) errors.push('CC0 HDRI missing: realism.json slot sky_lastfloor');
  else { const tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL(`renders/cache/assets/${h.id}/${h.file}`, base).href), im = tx.image, w = im.width, hh = im.height, ch = im.data.length / (w * hh), Dd = im.data;
    const f = v => T.DataUtils.fromHalfFloat(v), g = v => T.DataUtils.toHalfFloat(v); let best = -1, bx = 0, by = 0;
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * ch, l = f(Dd[o]) + f(Dd[o + 1]) + f(Dd[o + 2]); if (l > best) { best = l; bx = x; by = y; } }
    for (let i = 0; i < Dd.length; i++) if ((i % ch) < 3 && f(Dd[i]) > 12) Dd[i] = g(12);
    tx.needsUpdate = true; tx.mapping = T.EquirectangularReflectionMapping; skyTex = tx;
    const u = (bx + .5) / w, el = (.5 - (by + .5) / hh) * 180, phi = (u - .5) * 2 * Math.PI;   // three equirect: u → longitude, x = sin? (three: dir from uv: phi = u*2π - π, theta)
    SUN.el = Math.max(8, el); SUN.az0 = phi; info.hdri = {id: h.id, sunU: +u.toFixed(3), sunEl: +el.toFixed(1), peak: +(best / 3).toFixed(1)};
    envTex = new T.PMREMGenerator(renderer).fromEquirectangular(tx).texture; } }
scene.environment = envTex; scene.background = skyTex;
// three's equirect lookup (common.glsl equirectUv): u = atan(dir.z, dir.x) / 2π + .5, v = asin(dir.y) / π + .5 (HDRLoader flipY: row 0 = the top)
function hdriDir(phi, elDeg) { const e = elDeg * D; return new T.Vector3(Math.cos(e) * Math.cos(phi), Math.sin(e), Math.cos(e) * Math.sin(phi)).normalize(); }
const sun = new T.DirectionalLight(SUN.color, SUN.I); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0003; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
// the ONE sun = the HDRI's own sun direction; never turned (the face tiles turn the giant + camera instead)
function setSun() { SUN.dir.copy(hdriDir(SUN.az0, SUN.el)); return SUN.dir; }
setSun();
function fitShadow(center, radius) { sun.position.copy(center).addScaledVector(SUN.dir, radius * 3); sun.target.position.copy(center); const c = sun.shadow.camera; c.left = c.bottom = -radius; c.right = c.top = radius; c.near = radius * .5; c.far = radius * 6; c.updateProjectionMatrix(); sun.target.updateMatrixWorld(); }

// ---- the ground at the Roots (CC0 grass), the stalk
const grass = await mapsOf('city_grass'), bark = await mapsOf(STALK.bark.slot);
if (grass) { for (const t of Object.values(grass)) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(900, 900); t.anisotropy = 8; }
  const gm = new T.Mesh(new T.CircleGeometry(4000, 128).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({map: grass.albedo, normalMap: grass.normal ?? null, roughnessMap: grass.rough ?? null, roughness: 1, metalness: 0}));
  gm.receiveShadow = true; gm.name = 'ground'; scene.add(gm); }
const arm = await fetchJson('parts/kraken-arm.json');
let stalk = null; if (bark) { stalk = createStalk(T, {arm, bark: {map: bark.albedo, normalMap: bark.normal, roughnessMap: bark.rough}}); scene.add(stalk.group);
  stalk.group.traverse(o => { if (o.isMesh && !/^tier/.test(o.parent?.name ?? '')) { o.castShadow = true; o.receiveShadow = true; } else if (o.isMesh) o.receiveShadow = true; }); }
let pose = null; const setStalk = (seq, t = 0) => { const J = stalkJoints(stalk.spec, seq, t, {anchor: [0, 0], yaw: 90}); pose = stalk.set(J); pose.J = J; return pose; };

// ---- the hero (genuine R6, cast/hero-beanie.json)
setFaceSet6('classic'); setDashBrows6(true);
let hero = null; { const cast = (await fetchJson('cast/hero-beanie.json')).HERO; hero = buildActor({...cast, faceStyle: 'v6', face: cast.face ?? 'neutral'}, 'hero');
  applyPoseSample(hero, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0}); await plastic5(T, hero.root, {hero: true});
  const rep = await attachCandidateHead(T, base, hero, cast); info.heroHead = {missing: rep.missing, hair: rep.hair?.id ?? null, hat: rep.hat?.id ?? null, fit: rep.hatFit?.pass ?? rep.fit?.pass ?? null};
  if (rep.missing.length) errors.push('hero R6: Roblox item(s) missing: ' + rep.missing.join(', ') + ' (cast/hero-beanie.json)');
  hero.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(hero.root); }
const heroAt = (p, yawDeg, poseFn = null) => { applyPoseSample(hero, samplePose('idle', 0), {position: p.toArray ? p.toArray() : p, yaw: yawDeg * D}); if (poseFn) poseFn(hero); hero.root.updateMatrixWorld(true); };
const heroBox = () => new T.Box3().setFromObject(hero.root);

// ---- the giant (farm GLB)
let giant = null; try { const g = await new GLTFLoader().loadAsync(new URL('assets/creatures/giant/giant.glb', base).href); giant = createGiant(T, g); scene.add(giant.group); info.giant = giant.report; }
catch (e) { errors.push('giant: assets/creatures/giant/giant.glb: ' + e.message); }

// ---- gates (LESSONS 2): coverage + unoccluded (id masks), clearance (rays), framing of a must-be-whole subject
const MW = 180, MH = 320, mrt = new T.WebGLRenderTarget(MW, MH), px = new Uint8Array(MW * MH * 4), WHITE = new T.MeshBasicMaterial({color: '#fff'}), BLACK = new T.MeshBasicMaterial({color: '#000'});
const hidden = o => /mist/.test(o.name);
let maskClip = null;   // a tile may define its subject as the part above a plane (T13: the giant above the cloud deck he wades in); applied to BOTH mask renders
function maskCount(subjects, occluders) { WHITE.clippingPlanes = maskClip ? [maskClip] : null; renderer.localClippingEnabled = !!maskClip; WHITE.needsUpdate = true; const saved = [], subj = new Set(); for (const s of subjects) s.traverse(o => o.isMesh && subj.add(o));
  scene.traverse(o => { if (!o.isMesh) return; saved.push([o, o.material, o.visible]); if (hidden(o)) { o.visible = false; return; } if (subj.has(o)) o.material = WHITE; else if (occluders) { const m = BLACK.clone(); const src = [].concat(o.material)[0]; if (src?.alphaMap || src?.alphaTest) { m.alphaMap = src.alphaMap ?? null; m.alphaTest = .5; m.map = src.alphaTest ? src.map : null; } o.material = m; } else o.visible = false; });
  const bg = scene.background, env = scene.environment; scene.background = null; scene.environment = null; renderer.setRenderTarget(mrt); renderer.setClearColor('#000', 1); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(mrt, 0, 0, MW, MH, px); renderer.setRenderTarget(null);
  for (const [o, m, v] of saved) { o.material = m; o.visible = v; } scene.background = bg; scene.environment = env; let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) n++; lastMask = px.slice(); return n; }
let lastMask = null;   // the last id mask (MW × MH, row 0 = the bottom), used by the shadow-share gate
function visibility(subjects, min) { const vis = maskCount(subjects, true), alone = maskCount(subjects, false), cov = vis / (MW * MH), un = alone ? vis / alone : 0;
  return {coverage: +cov.toFixed(3), unoccluded: +un.toFixed(3), min, pass: cov >= min && un >= .9}; }
const rc = new T.Raycaster();
function clearance() { const dirs = []; for (let i = 0; i < 40; i++) { const y = 1 - 2 * (i + .5) / 40, r = Math.sqrt(1 - y * y), th = i * 2.399963; dirs.push(new T.Vector3(r * Math.cos(th), y, r * Math.sin(th))); }
  const objs = []; scene.traverse(o => { if (o.isMesh && o.visible && !hidden(o) && o.name !== 'ground-none') objs.push(o); }); let min = 1e9;
  for (const d of dirs) { rc.set(camera.position, d); rc.far = 4; const h = rc.intersectObjects(objs, false)[0]; if (h) min = Math.min(min, h.distance); } return {min: min > 1e8 ? '>4' : +min.toFixed(2), pass: min >= 2}; }
function inFrame(box) { const c = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) c.push(new T.Vector3(x, y, z).project(camera)); return c.every(p => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1); }
const look = (from, at, fov = 50) => { camera.fov = fov; camera.position.copy(from); camera.lookAt(at); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };

// ---- the scene positions
const giantRoot = () => { const top = pose.F[Math.round(.95 * (pose.F.length - 1))].c; return new T.Vector3(top[0], 0, top[2] - .12 * GIANT.height); };
function placeGiant(at, yawDeg = 0, name = 'rest', variant = 'faceA') { giant.group.visible = true; giant.shadowOnly(false); giant.group.position.copy(at); giant.group.rotation.set(0, yawDeg * D, 0); giant.group.updateMatrixWorld(true); giant.setVariant(variant); return giant.pose(name); }
const W = o => o.getWorldPosition(new T.Vector3());

// ---- the tiles (rig1 brief §3)
const TILES = {};
const ladder = lean => () => { setSun(); setStalk(stalkStill({lean})); if (giant) giant.group.visible = false;
  const camP = new T.Vector3(-30, 6, 760); heroAt(new T.Vector3(-34, 0, 734), 150); look(camP, new T.Vector3(0, 6 + Math.tan(19 * D) * 760, 0), 76);
  fitShadow(new T.Vector3(0, 300, 300), 900); return {subjects: [stalk.group], min: .08, whole: hero.root, extra: {lean, tipOffset: +tipOffset(pose.J).toFixed(1), tierTilt: pose.tiers.map(q => +q.tiltDeg.toFixed(2))}, focus: 760}; };
TILES.T1 = {title: 'stalk lean 0°', need: ['stalk', 'hero'], f: ladder(0)};
TILES.T2 = {title: 'stalk lean 4°', need: ['stalk', 'hero'], f: ladder(4)};
TILES.T3 = {title: 'stalk lean 8°', need: ['stalk', 'hero'], f: ladder(8)};
TILES.T4 = {title: 'stalk bent under load', need: ['stalk', 'hero'], f: () => { const r = ladder(4)(); setStalk([{preset: 'lean', t0: 0, pose: {lean: 4}}, {preset: 'bend', t0: 3}], 6); r.extra = {bend: true, tipOffset: +tipOffset(pose.J).toFixed(1), tierTilt: pose.tiers.map(q => +q.tiltDeg.toFixed(2))}; return r; }};
TILES.T5 = {title: 'bark + leaf + the hero\'s hand', need: ['stalk', 'hero'], f: () => { setSun(); setStalk(stalkStill({lean: 0})); if (giant) giant.group.visible = false;
  const L = pose.leaves[0], R0 = stalk.spec.R0, th = Math.atan2(L.radial[2], L.radial[0]) + .55, dir = new T.Vector3(Math.cos(th), 0, Math.sin(th)), hp = dir.clone().multiplyScalar(R0 + 2.15);
  const yaw = Math.atan2(-dir.x, -dir.z) / D; heroAt(hp.clone().add(new T.Vector3(-dir.z, 0, dir.x).multiplyScalar(-1.5)), yaw, a => { a.pivots.rightShoulder.rotation.set(-1.45, 0, .05); });
  const side = new T.Vector3(dir.z, 0, -dir.x), cam = hp.clone().addScaledVector(dir, 9).addScaledVector(side, 5.5).add(new T.Vector3(0, 5.6, 0)), at = hp.clone().addScaledVector(dir, -1.2).add(new T.Vector3(0, 4.2, 0));
  look(cam, at, 50); fitShadow(at, 40);
  const hand = W(hero.parts?.rightArm ?? hero.pivots.rightShoulder), axisD = Math.hypot(hand.x, hand.z) - R0;
  return {subjects: [stalk.stalk, stalk.leaves, hero.root], min: .25, extra: {handToBark: +axisD.toFixed(2)}, focus: cam.distanceTo(at)}; }};
// face tiles: the giant stands in open sky (away from the stalk); his yaw puts the sun `rot` degrees from the camera (35° = beside the camera, 115° = side / behind)
const faceTile = (variant, rot) => () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false;
  const az = Math.atan2(SUN.dir.x, SUN.dir.z) / D, yaw = az + rot, at0 = giantRoot().add(new T.Vector3(-420, 0, 260)); placeGiant(at0, yaw, 'rest', variant);
  const eL = W(giant.bone('eye.L')), eR = W(giant.bone('eye.R')), eye = eL.clone().add(eR).multiplyScalar(.5), headH = .13 * GIANT.height, fwd = new T.Vector3(Math.sin(yaw * D), 0, Math.cos(yaw * D));
  const cam = eye.clone().addScaledVector(fwd, headH * 1.45).add(new T.Vector3(0, -.12 * headH, 0)), at = eye.clone().add(new T.Vector3(0, -.25 * headH, 0));
  look(cam, at, 50); giant.mist(camera); fitShadow(eye, GIANT.height * .3);
  return {subjects: [giant.group], min: .25, extra: {variant, sunFromCamDeg: rot}, focus: cam.distanceTo(eye), after: () => { hero.root.visible = true; }}; };
['faceA', 'faceB', 'faceC'].forEach((v, i) => { TILES['T' + (6 + i * 2)] = {title: `face ${v}, sun beside the camera`, need: ['giant'], f: faceTile(v, 35)}; TILES['T' + (7 + i * 2)] = {title: `face ${v}, sun side / behind`, need: ['giant'], f: faceTile(v, 115)}; });
TILES.T12 = {title: 'open hand holding the hero', need: ['giant', 'hero', 'stalk'], f: () => { setSun(); setStalk(stalkStill({lean: 0})); placeGiant(giantRoot(), 0, 'openHand', 'faceA');
  const P = giant.palm('right'), up = P.normal.clone().normalize(); giant.group.updateMatrixWorld(true); P.centre.copy(P.wrist).lerp(W(giant.bone('finger3-1.R')), .85);   // mid-palm (the MakeHuman wrist head sits up in the wrist)
  // the kid stands ON the skin: drop a ray onto the posed (skinned) hand mesh above the palm centre; the feet go to the hit point
  const drop = new T.Raycaster(P.centre.clone().addScaledVector(up, .03 * GIANT.height), up.clone().negate(), 0, .06 * GIANT.height); drop.layers.enableAll(); const hit = drop.intersectObjects(giant.meshes, false)[0];   // from just above the palm, along its normal (a vertical ray hits the raised forearm first)
  const feet = hit ? hit.point.clone().add(new T.Vector3(0, .05, 0)) : P.centre.clone().addScaledVector(up, .012 * GIANT.height), cam = feet.clone().add(new T.Vector3(.045, .045, .09).multiplyScalar(GIANT.height));
  heroAt(feet, Math.atan2(cam.x - feet.x, cam.z - feet.z) / D);   // the kid faces the camera
  const hb = heroBox(), hc = hb.getCenter(new T.Vector3()), at = P.centre.clone().lerp(hc, .45);
  look(cam, at, 50); giant.mist(camera); fitShadow(at, GIANT.height * .3);
  return {subjects: [hero.root], min: .02, whole: hero.root, group: [giant.group, hero.root], extra: {...palmCheck(P.len), palmUp: +up.y.toFixed(2), onSkin: !!hit}, focus: cam.distanceTo(hc)}; }};
TILES.T13 = {title: 'the giant hugging the stalk (row 37)', need: ['giant', 'hero', 'stalk'], f: () => { setSun(); setStalk(stalkStill({lean: 0}));
  // the cloud giant wades waist-deep in the Gold cloud (his head stays under the Last Floor); the kid stands on Gold in the foreground, the camera low at Gold's edge
  const gold = pose.tiers[3], gc = new T.Vector3(...gold.c), top = gc.y + STALK.cloud.thick, r0 = giantRoot(); r0.y = top - .45 * GIANT.height; const ik = placeGiant(r0, 0, 'hug', 'faceA');
  const onCloud = (x, z) => { const rc2 = new T.Raycaster(new T.Vector3(x, top + 60, z), new T.Vector3(0, -1, 0), 0, 120), h = rc2.intersectObject(stalk.tiers[3], true)[0]; return h ? h.point.y : top; };
  const chest = W(giant.bone('spine03')), cam = new T.Vector3(chest.x + 150, top + 62, chest.z + 270), at = new T.Vector3(chest.x + 20, top + .17 * GIANT.height, chest.z);   // off-axis: his face beside the stalk, not behind it
  const toC = new T.Vector3(chest.x - cam.x, 0, chest.z - cam.z).normalize(), hp = cam.clone().addScaledVector(toC, 205).add(new T.Vector3(-toC.z, 0, toC.x).multiplyScalar(-14));   // the kid: on Gold, 205 studs in front of the lens
  heroAt(new T.Vector3(hp.x, onCloud(hp.x, hp.z) + .05, hp.z), Math.atan2(chest.x - hp.x, chest.z - hp.z) / D);   // looking up at him
  look(cam, at, 50); giant.mist(camera); fitShadow(chest, GIANT.height * .7);
  return {subjects: [giant.group, stalk.stalk], min: .08, clipBelow: top, whole: hero.root, extra: {ik, subject: 'giant + the stalk he hugs, above the Gold cloud deck'}, focus: cam.distanceTo(chest)}; }};
TILES.T14 = {title: 'the giant\'s shadow across a cloud tier', need: ['giant', 'stalk'], f: () => { setSun(); setStalk(stalkStill({lean: 0})); hero.root.visible = false;
  const gold = pose.tiers[4], gc = new T.Vector3(...gold.c),   // the Last Floor tier: nothing above it, so his shadow is the only one on it (a lower tier sits in the tier-above's shadow)
  chestAt = gc.clone().addScaledVector(SUN.dir, GIANT.height * .9); placeGiant(chestAt.clone().add(new T.Vector3(0, -.72 * GIANT.height, 0)), 0, 'openHand', 'faceA');
  const chestB = giant.bone('spine03') ?? giant.bone('head'); giant.group.position.add(chestAt.clone().sub(W(chestB))); giant.group.updateMatrixWorld(true);   // his real chest on the sun ray, whatever the GLB's origin
  giant.shadowOnly(true, sun);
  const cam = gc.clone().add(new T.Vector3(-SUN.dir.x * 230 + 60, 170, -SUN.dir.z * 230 + 60)); look(cam, gc, 55); fitShadow(gc.clone().lerp(chestAt, .5), GIANT.height * 1.2);
  return {subjects: [stalk.tiers[4]], min: .25, shadowTier: 4, extra: {shadowOnly: true}, focus: cam.distanceTo(gc), after: () => { giant.shadowOnly(false); hero.root.visible = true; }}; }};

const have = {stalk: !!stalk, hero: !!hero && !(info.heroHead?.missing?.length), giant: !!giant};
function render(id, w, h) {
  const t = TILES[id], miss = t.need.filter(k => !have[k]); if (miss.length) return {id, title: t.title, skipped: 'missing: ' + miss.join(', '), gate: {pass: false}};
  renderer.setSize(w, h, false); camera.aspect = w / h; hero.root.visible = true; if (giant) { giant.group.visible = true; giant.shadowOnly(false); }
  const r = t.f(); scene.updateMatrixWorld(true); if (giant?.group.visible) giant.mist(camera);
  maskClip = r.clipBelow != null ? new T.Plane(new T.Vector3(0, 1, 0), -r.clipBelow) : null;
  const gate = {vis: visibility(r.subjects, r.min), clear: clearance()}; maskClip = null;
  if (r.whole) { const b = new T.Box3().setFromObject(r.whole); gate.whole = {inFrame: inFrame(b), ...visibility([r.whole], 0)}; gate.whole.pass = gate.whole.inFrame && gate.whole.unoccluded >= .9; }
  if (r.group) gate.group = visibility(r.group, .25);
  if (r.shadowTier != null) { // shadow share: tier pixels darkened by the giant (render the tier lit with / without the giant in the shadow map)
    const tier = stalk.tiers[r.shadowTier]; maskCount([tier], true); const tm = lastMask;   // only the tier's visible pixels count
    const lum = () => { post.render(scene, camera, {w, h, exposure: EXPO, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: 0, bloom: .5, fxaa: false}); const c = renderer.domElement, g = document.createElement('canvas'); g.width = MW; g.height = MH; const x = g.getContext('2d'); x.drawImage(c, 0, 0, MW, MH); return x.getImageData(0, 0, MW, MH).data; };
    const a = lum(); giant.group.visible = false; const b = lum(); giant.group.visible = true; let n = 0, m = 0;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { if (tm[((MH - 1 - y) * MW + x) * 4] <= 127) continue; const i = (y * MW + x) * 4, la = a[i] + a[i + 1] + a[i + 2], lb = b[i] + b[i + 1] + b[i + 2]; if (lb > 60) { m++; if (la < lb * .92) n++; } /* ≥ 8 % darker: under the sky fill + AgX a cast shadow on white cloud is ~10–20 % darker */ }
    gate.shadow = {share: +(n / Math.max(1, m)).toFixed(3), min: .08, pass: n / Math.max(1, m) >= .08}; }
  post.render(scene, camera, {w, h, exposure: EXPO, dofK: 0, focus: r.focus ?? 50, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true});
  const png = renderer.domElement.toDataURL('image/png'); r.after?.();
  gate.pass = gate.vis.pass && gate.clear.pass && (gate.whole?.pass ?? true) && (gate.shadow?.pass ?? true) && (gate.group?.pass ?? true);
  return {id, title: t.title, png, gate, extra: r.extra, cam: camera.position.toArray().map(v => +v.toFixed(1))};
}
info.have = have; info.sun = {el: SUN.el, I: SUN.I, exposure: EXPO};
window.__rig1 = {ready: true, errors, info, tiles: Object.keys(TILES), titles: Object.fromEntries(Object.entries(TILES).map(([k, v]) => [k, v.title])), render};
