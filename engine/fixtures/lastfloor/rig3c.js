// engine/fixtures/lastfloor/rig3c.js — RIG-3c hair-pass look-dev glue (THE LAST FLOOR, the pass before the giant LOCK): the rig3b scene + the giant on
// GIANT_V3C (solid hair base + edge cards on the same spring bones, the brow scar across the left brow, the patched-leather vest) in the locked body B,
// and the tiles H1–H8 (H1 face CU row-38, H2/H3 3/4 left/right, H4 profile, H5 beard + moustache close-up, H6 the 6-frame head-turn strip, H7 chest-up
// vest, H8 the back of the head). The vest grain = CC0 slot giant_leather (assets/realism.json); everything else as rig3b.js (one HDRI + one sun + look5).
// window.__rig3c = {ready, errors, tiles, render(id, w, h), info}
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
import {GIANT_V3C, GIANT_V3D, fogGate, headTurn} from '../../../parts/giant2.js';


// (opt-in, RIG-3d) ?giant=v3d (engine/fixtures/lastfloor/rig3d.html): the tiny fix after the LOCK (GIANT_V3D); default = GIANT_V3C, unchanged
const base = new URL('../../../', import.meta.url), errors = [], info = {}, D = Math.PI / 180, GIANT = new URLSearchParams(location.search).get('giant') === 'v3d' ? GIANT_V3D : GIANT_V3C;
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
const DEVSTAND = new URLSearchParams(location.search).has('dev');   // local smoke only: flat stand-in maps when the CC0 slots are absent (never on the farm)
const flatMaps = hex => { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = hex; x.fillRect(0, 0, 4, 4); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const nc = document.createElement('canvas'); nc.width = nc.height = 4; const nx = nc.getContext('2d'); nx.fillStyle = '#8080ff'; nx.fillRect(0, 0, 4, 4); return {albedo: t, ao: null, normal: new T.CanvasTexture(nc), rough: null}; };
const ground = await mapsOf('lastfloor_meadow'), bark = (await mapsOf(STALK.bark.slot)) ?? (DEVSTAND ? flatMaps('#6b5a3a') : null), leatherM = (await mapsOf('giant_leather')) ?? (DEVSTAND ? flatMaps('#6a4426') : null);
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
let giant = null; try { const g = await new GLTFLoader().loadAsync(new URL('assets/creatures/giant/giant-v2.glb', base).href); if (!leatherM) throw new Error('the vest leather needs CC0 slot giant_leather'); giant = createGiant(T, g, {G: GIANT, bark: barkT, leather: {map: leatherM.albedo, aoMap: leatherM.ao, normalMap: leatherM.normal, roughnessMap: leatherM.rough}}); scene.add(giant.group); info.giant = giant.report; }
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

// ---- the tiles (RIG-3b brief §5). Every giant tile: face A, dressed, groomed, the beard on its springs. The sun is the HDRI's, beside / behind the lens.
const TILES = {};
const dirAz = deg => new T.Vector3(Math.sin(deg * D), 0, Math.cos(deg * D));
const still = () => ({yaw: 0, pitch: 0});   // no head motion: the springs show only breath + wind
const TAKE = (new URLSearchParams(location.search).has('dev') && new URLSearchParams(location.search).get('take')) || 'B';   // the locked body (RIG-3 decision: B; RIG-3b's tiles still used A). dev only: ?take=A
// REEL 2 (opt-in &world=1): the giant IN HIS WORLD, the rig3 T11 staging on the top cloud (the Last Floor): hugging the stalk (hugWide), his lower body inside the
// cloud, the camera never behind him; every head / strip tile below then frames him there (same bones, same cameras). Default (no &world): unchanged.
const WORLD = new URLSearchParams(location.search).has('world'), WPOSE = {name: 'hugWide'};
// WORLD DRESSING (opt-in &dress=1 with &world=1; stories/last-floor/PROMPT-DRESS.md "FIX THE HUG"): REEL 2's hug closed round the stalk's TIP (above y ~1150 only the
// dark core is left: the "dark pole"). Dressed: the hug HUGLOW (hands lower and wider, on the full stem column just above the top cloud, the tip ending against his
// chest) with the cloud at his waist, and the core above the stems in the bark colour (no black spine). The giant's look / body / rig are untouched (a pose = hand targets).
const DRESSG = WORLD && new URLSearchParams(location.search).has('dress'), HUGLOW = {left: {hand: [.07, .55, .3], curl: 62}, right: {hand: [-.07, .555, .3], curl: 62}};
// BOARD REEL (opt-in &board=1 with &dress=1; board shot 42 "let go with one hand. And WAVED."): the hug's left hand stays on the stalk, the right hand up and open beside his head
const WAVELOW = {left: HUGLOW.left, right: {hand: [-.3, .84, .14], palm: [0, 0, 1], curl: 6}};
{ const hq = new URLSearchParams(location.search); if (hq.has('dev') && hq.get('hug')) { const [x, y, z, c] = hq.get('hug').split(',').map(Number); HUGLOW.left = {hand: [x, y, z], curl: c ?? 62}; HUGLOW.right = {hand: [-x, y + .005, z], curl: c ?? 62}; } }   // ?dev only: staging search
if (DRESSG) { GIANT.poses = {...GIANT.poses, hugLow: HUGLOW, ...(new URLSearchParams(location.search).has('board') ? {waveLow: WAVELOW} : {})}; WPOSE.name = 'hugLow';
  if (stalk?.materials?.coreMat) { const cm = stalk.materials.coreMat, bm = stalk.materials.barkMat; cm.color.set(STALK.tangle.tint); cm.envMapIntensity = bm.envMapIntensity ?? 1; cm.needsUpdate = true; } }
const HUG = DRESSG ? 'hugLow' : 'hugWide', DRESSZ = +(new URLSearchParams(location.search).has('dev') && new URLSearchParams(location.search).get('hz') || .3), DRESSY = +(new URLSearchParams(location.search).has('dev') && new URLSearchParams(location.search).get('hy') || .5), DRESSK = +(new URLSearchParams(location.search).has('dev') && new URLSearchParams(location.search).get('gk') || .6);
// the hug needs a stalk to hold: on the dressed page the giant stands at .65 of his rig size (look, body, rig untouched; every G tile frames in GH() units), so
// his arms close round the stem column where it leaves the top cloud (r ~30) instead of round the tip (r ~9); still a colossus (215 studs, ~40 x a kid)
const GK = DRESSG ? DRESSK : 1, GH = () => GIANT.height * GK; if (DRESSG && giant) giant.group.scale.setScalar(GK);   // hugLow: his belly against the stems (Rt × .3 + .085 H from the axis), so the hands close IN FRONT of the stalk
function worldSpot() { const tier = pose.tiers[pose.tiers.length - 1], gc = new T.Vector3(...tier.c), top = gc.y + STALK.softCloud.thick, Rt = radiusAt(stalk.spec, tier.s) * 1.12, H = GH();
  return {gc, top, Rt, H, root: new T.Vector3(gc.x, top - (WPOSE.name === 'hugLow' ? DRESSY : WPOSE.name === 'hugWide' ? .58 : .4) * H, gc.z - ((WPOSE.name === 'hugLow' ? DRESSZ : 1) * Rt + .085 * H))}; }   // REEL 2 (hug): chest (~.72 H) just below the stalk top, shoulders + head above the top cloud
const giantOpen = (turnT = null, motion = still) => { const yaw = WORLD ? 0 : sunAz() + 35; if (WORLD) { const w = worldSpot(); info.worldIk = placeGiant(w.root, 0, WPOSE.name, 'faceA', TAKE); if (!info.worldGeo) { stalk.group.updateMatrixWorld(true); giant.group.updateMatrixWorld(true); const sb = new T.Box3().setFromObject(stalk.group), gb = new T.Box3().setFromObject(giant.group); info.worldGeo = {top: +w.top.toFixed(1), stalkMaxY: +sb.max.y.toFixed(1), giantMinY: +gb.min.y.toFixed(1), giantMaxY: +gb.max.y.toFixed(1), H: w.H, Rt: +w.Rt.toFixed(1), root: w.root.toArray().map(v => +v.toFixed(1)), gc: w.gc.toArray().map(v => +v.toFixed(1))}; } } else placeGiant(giantRoot().add(dirAz(sunAz() - 60).multiplyScalar(900)), yaw, 'rest', 'faceA', TAKE);
  const t = turnT ?? 2, m = motion(t); giant.turnHead(m.yaw); const sp = giant.springs ? giant.springs.at(t, motion) : null; giant.group.updateMatrixWorld(true); return {yaw, sp: sp ? {t, headYaw: +m.yaw.toFixed(2), tipSideDeg: sp.tipSideDeg, tipForeDeg: sp.tipForeDeg} : null}; };
const eyeOf = () => W(giant.bone('eye.L')).add(W(giant.bone('eye.R'))).multiplyScalar(.5);
const solidInfo = () => ({solid: giant.report?.v2?.solid ?? null, scar: giant.report?.v2?.scar ?? null});
// a head camera on a circle round the eyes: ang = degrees from his front toward HIS LEFT (+) / right (−); dist / lift / aim in head heights (the H1 framing)
function headCam(ang, {dist = 3.3, lift = -.35, aim = -.85, fov = 50, offL = 0} = {}) { const {yaw, sp} = giantOpen(), eye = eyeOf(), headH = .13 * GH(), fwd = dirAz(yaw), side = new T.Vector3(fwd.z, 0, -fwd.x);
  const d = fwd.clone().multiplyScalar(Math.cos(ang * D)).addScaledVector(side, Math.sin(ang * D)), cam = eye.clone().addScaledVector(d, headH * dist).addScaledVector(side, headH * offL).add(new T.Vector3(0, lift * headH, 0)), at = eye.clone().add(new T.Vector3(0, aim * headH, 0));
  look(cam, at, fov); fitShadow(eye, GH() * .35); return {sp, cam, eye}; }
const headTile = (title, ang, o = {}) => ({title, need: ['giant', 'stalk'], f: () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false; kid.root.visible = false; const {sp, cam, eye} = headCam(ang, o);
  return {subjects: [giant.group], min: .25, dressed: !!o.dressed, extra: {variant: 'faceA', take: TAKE, view: title, springs: sp, ...solidInfo()}, focus: cam.distanceTo(eye)}; }});
// H1: face A CU (the row-38 framing = rig3b F1: 3.3 head heights out, .55 to his left, aim .85 below the eyes)
TILES.H1 = headTile('face A CU front (row 38)', 0, {offL: .55, dressed: true});
TILES.H2 = headTile('3/4 left', 45);
TILES.H3 = headTile('3/4 right', -45);
TILES.H4 = headTile('profile (his left: the scar side)', 90);
TILES.H8 = headTile('back of the head', 180, {lift: .1, aim: -.45});
// H5: beard + moustache close-up (3/4 from the sun side, the nose to the spade tip)
TILES.H5 = {title: 'beard + moustache close-up', need: ['giant', 'stalk'], f: () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false; kid.root.visible = false; const {yaw, sp} = giantOpen(), F = giant.F;
  const eye = eyeOf(), fwd = dirAz(yaw), side = new T.Vector3(fwd.z, 0, -fwd.x), at = eye.clone().add(new T.Vector3(0, -1.9 * F, 0)).addScaledVector(fwd, .6 * F);
  const cam = at.clone().addScaledVector(fwd, 4.8 * F).addScaledVector(side, 1.5 * F).add(new T.Vector3(0, .6 * F, 0)); look(cam, at, 45); fitShadow(at, GH() * .3);
  return {subjects: [giant.group], min: .25, extra: {springs: sp, ...solidInfo()}, focus: cam.distanceTo(at)}; }};
// H6: the 6-frame head-turn strip (0 → 30° between 0.2 s and 1.2 s, then held) = rig3b F4: the beard base + its cards lag, swing past and settle
const TURN = headTurn(30, .2, 1.2), H6T = [0, .7, 1.2, 1.5, 1.9, 3.2];
H6T.forEach((t, k) => { const id = 'H6' + 'abcdef'[k]; TILES[id] = {title: `head turn t=${t}s`, need: ['giant', 'stalk'], t, f: () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false; kid.root.visible = false;
  const {yaw, sp} = giantOpen(t, TURN), F = giant.F, H = GH(), fwd = dirAz(yaw), side = new T.Vector3(fwd.z, 0, -fwd.x);
  const eye0 = W(giant.bone('neck01')).add(new T.Vector3(0, 2.2 * F, 0)), at = eye0.clone().add(new T.Vector3(0, -1.6 * F, 0)).addScaledVector(fwd, .8 * F);
  const cam = at.clone().addScaledVector(fwd, 9.5 * F).addScaledVector(side, -1.2 * F).add(new T.Vector3(0, .4 * F, 0)); look(cam, at, 45); fitShadow(at, H * .3);
  return {subjects: [giant.group], min: .25, extra: {springs: sp}, focus: cam.distanceTo(at)}; }}; });
// H7: chest-up (rig3b F2 framing): the vest texture
TILES.H7 = {title: 'chest-up: the vest texture', need: ['giant', 'stalk'], f: () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false; kid.root.visible = false; const {yaw, sp} = giantOpen(), H = GH();
  const eye = eyeOf(), belt = W(giant.bone('spine05')), mid = eye.clone().lerp(belt, .5), fwd = dirAz(yaw), side = new T.Vector3(fwd.z, 0, -fwd.x);
  const cam = mid.clone().addScaledVector(fwd, .62 * H).addScaledVector(side, .22 * H).add(new T.Vector3(0, .02 * H, 0)); look(cam, mid.clone().add(new T.Vector3(0, .03 * H, 0)), 50); fitShadow(mid, H * .5);
  return {subjects: [giant.group], min: .25, dressed: true, extra: {take: TAKE, vest: giant.report?.v2?.vest3c ?? null, springs: sp}, focus: cam.distanceTo(mid)}; }};
// F6: ROW 19 TEST: a Gold kid on the Gold deck, face CU from below, looking up; the giant (shadow only, between her and the sun) passes overhead, so his
// shadow sweeps across her face and the cloud ceiling (the Last Floor's underside). 3 frames: before / mid / after = the giant offset across the sun line.
const kidCast = (await fetchJson('cast/troupe-r6.json')).troupe.SECOND;
const kid = buildActor({...kidCast, outfit: {...kidCast.outfit, main: '#d6b25e', accent: '#f3ead6', legs: '#6a5a46', trim: '#b8954a'}, faceStyle: 'v6', face: 'worried'}, 'goldkid');
applyPoseSample(kid, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0}); kid.root.traverse(o => { if (o.isMesh && Array.isArray(o.material)) o.userData.noBevel = true; });   // multi-material boxes: plastic5 bevels single-material boxes only
await plastic5(T, kid.root, {keepMaps: true});   // keep her outfit maps (the troupe v5 outfit is painted)
kid.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(kid.root); kid.root.visible = false;
const kidHead = () => { const L = []; kid.pivots.head.traverse(o => o.isMesh && !/hair/i.test(o.name + ' ' + (o.parent?.name ?? '')) && L.push(o)); return L; };   // the face block + decal (the hair behind it is not the subject)
const SWEEP = {before: -.75, mid: 0, after: .75}, KIDUP = -.55;   // her head tilted back: looking up at the ceiling
const DEVQ = new URLSearchParams(location.search);
if (DEVQ.has('dev')) TILES.X1 = {title: 'dev: giant front, lit', need: ['giant', 'stalk'], f: () => { setStalk(stalkStill({lean: 0})); setSun(); hero.root.visible = false; stalk.group.visible = false; const at = new T.Vector3(3000, 0, 0); placeGiant(at, +(DEVQ.get('yaw') ?? 0), DEVQ.get('pose') ?? 'rest', 'faceA', DEVQ.get('take') ?? 'A');
  const H = GH(); look(at.clone().add(new T.Vector3(0, .5 * H, 1.8 * H)), at.clone().add(new T.Vector3(0, .5 * H, 0)), 42); return {subjects: [giant.group], min: .01, extra: {}, focus: 1.8 * H, after: () => { hero.root.visible = true; stalk.group.visible = true; }}; }};
// REEL 2 world tiles (opt-in &world=1; ids G*): the face / 3/4 / profile / chest-up / head-turn on the hug, the reveal wide with the hero tiny on the deck,
// the hand out of the cloud (openHand), the hands round the stalk. The sun beside / behind the lens as ever; never from behind (|angle| ≤ 90° from his front).
if (WORLD) { const sideOf = () => (dirAz(sunAz()).x >= 0 ? 1 : -1), hide = () => { hero.root.visible = false; kid.root.visible = false; };
  const wt = (title, fn, o = {}) => ({title, need: ['giant', 'stalk'].concat(o.hero ? ['hero'] : []), f: (u = 0) => { setStalk(stalkStill({lean: 0})); setSun(); hide(); WPOSE.name = o.pose ?? HUG; const g = giantOpen(o.t ?? null, o.motion ?? still); const r = fn(g, u); WPOSE.name = HUG; return r; }});
  const headW = (ang, o = {}) => wt(`world: head ${ang}°`, () => { const {sp, cam, eye} = headCam(ang * sideOf(), o); return {subjects: [giant.group], min: .1, dressed: !!o.dressed, extra: {springs: sp, world: true}, focus: cam.distanceTo(eye)}; });
  TILES.G1 = headW(55, {dist: 3.4, lift: -.2, aim: -.55, fov: 46, dressed: true}); TILES.G2 = headW(35, {dist: 3.8, lift: -.3, aim: -.7, fov: 46}); TILES.G4 = headW(85, {dist: 3.6, lift: -.2, aim: -.6, fov: 46});
  TILES.G7 = wt('world: chest-up on the hug', () => { const w = worldSpot(), H = w.H, chest = W(giant.bone('spine03')), sd = sideOf(), cam = new T.Vector3(chest.x + sd * .62 * H, chest.y - .06 * H, chest.z + .18 * H), at = chest.clone().add(new T.Vector3(sd * .04 * H, .1 * H, .06 * H));
    look(cam, at, 50); fitShadow(chest, H * .6); return {subjects: [giant.group], min: .1, dressed: true, fogGate: ['wrist.R', 'wrist.L'], extra: {world: true}, focus: cam.distanceTo(at)}; });
  TILES.G37 = wt('world: the reveal, the hug on the stalk above the top cloud, the hero tiny on the deck', () => { const w = worldSpot(), H = w.H, chest = W(giant.bone('spine03')), sd = sideOf();
    const cam = new T.Vector3(chest.x + sd * .95 * H, w.top + .3 * H, chest.z + .08 * H), at = new T.Vector3(chest.x + sd * .05 * H, w.top + .24 * H, chest.z + .08 * H), hp = cam.clone().lerp(at, .68);
    hero.root.visible = true; heroAt(new T.Vector3(hp.x, w.top + .3, hp.z), Math.atan2(cam.x - hp.x, cam.z - hp.z) / D); look(cam, at, 55); fitShadow(chest, H * .8);
    return {subjects: [giant.group], min: .08, clipBelow: w.top, whole: hero.root, fogGate: ['wrist.R', 'wrist.L'], dressed: true, extra: {world: true}, focus: cam.distanceTo(chest)}; }, {hero: true});
  TILES.G20 = wt('world: a hand the size of a barn out of the cloud (openHand)', () => { const w = worldSpot(), H = w.H, hand = W(giant.bone('wrist.R')), sd = sideOf(), cam = new T.Vector3(hand.x + sd * .42 * H, w.top + .02 * H, hand.z + .3 * H), at = hand.clone().add(new T.Vector3(0, .04 * H, 0));
    look(cam, at, 52); fitShadow(hand, H * .5); return {subjects: [giant.group], min: .06, fogGate: ['wrist.R'], extra: {world: true, pose: 'openHand'}, focus: cam.distanceTo(at)}; }, {pose: 'openHand'});
  TILES.G39 = wt('world: the fingers round the stalk (the hug, close)', () => { const H = GH(), wr = W(giant.bone('wrist.L')), sd = sideOf(), cam = wr.clone().add(new T.Vector3(sd * .2 * H, .05 * H, .12 * H)), at = wr.clone();
    look(cam, at, 45); fitShadow(wr, H * .3); return {subjects: [giant.group], min: .06, fogGate: ['wrist.L'], extra: {world: true}, focus: cam.distanceTo(at)}; });
  // WORLD DRESSING ESTABLISH (opt-in &dress=1): the hug FRONT-SIDE (the camera ~20° off his front, never behind), the stalk passing through his arms toward the lens,
  // waist-deep in the top cloud, the hero tiny on the cloud in front (back to us, looking up at him); the sun beside / behind the lens as ever
  if (DRESSG) TILES.EST_GIANT = wt('ESTABLISH LAST FLOOR: the hug from the front side, the hero tiny in front', () => { const w = worldSpot(), H = w.H, chest = W(giant.bone('spine03')), sd = sideOf(), ax = new T.Vector3(w.gc.x, 0, w.gc.z);
    const cam = new T.Vector3(ax.x + sd * .42 * H, w.top + .1 * H, ax.z + 1.15 * H), at = new T.Vector3(ax.x + sd * .03 * H, chest.y - .02 * H, ax.z - .05 * H), hp = new T.Vector3(cam.x + (ax.x - cam.x) * .4, 0, cam.z + (ax.z - cam.z) * .4);
    hero.root.visible = true; heroAt(new T.Vector3(hp.x, w.top + .3, hp.z), Math.atan2(ax.x - hp.x, ax.z - hp.z) / D + 25); look(cam, at, 50); fitShadow(chest, H * .9);
    const wl = W(giant.bone('wrist.L')), wr = W(giant.bone('wrist.R')), ang = Math.atan2(cam.x - ax.x, cam.z - ax.z) / D;
    return {subjects: [giant.group], min: .08, clipBelow: w.top, whole: hero.root, fogGate: ['wrist.R', 'wrist.L'], dressed: true, focus: cam.distanceTo(chest),
      extra: {world: true, dress: true, pose: HUG, camOffFrontDeg: +ang.toFixed(1), wrists: [wl, wr].map(v => v.toArray().map(q => +q.toFixed(0))), wristGapAcross: +Math.abs(wl.x - wr.x).toFixed(1), stalkTopY: +new T.Box3().setFromObject(stalk.stalk).max.y.toFixed(0), chestY: +chest.y.toFixed(0), cloudTop: +w.top.toFixed(0), ik: info.worldIk ?? null}}; }, {hero: true});
  H6T.forEach((t, k) => { const id = 'G6' + 'abcdef'[k]; TILES[id] = wt(`world: head turn t=${t}s`, () => { const yaw = 0, F = giant.F * GK, H = GH(), fwd = dirAz(yaw), side = new T.Vector3(fwd.z, 0, -fwd.x), sd = sideOf();
    const eye0 = W(giant.bone('neck01')).add(new T.Vector3(0, 2.2 * F, 0)), at = eye0.clone().add(new T.Vector3(0, -1.6 * F, 0)), d = fwd.clone().multiplyScalar(Math.cos(50 * D)).addScaledVector(side, sd * Math.sin(50 * D));
    const cam = at.clone().addScaledVector(d, 9.5 * F).add(new T.Vector3(0, .4 * F, 0)); look(cam, at, 45); fitShadow(at, H * .3); return {subjects: [giant.group], min: .1, extra: {world: true}, focus: cam.distanceTo(at)}; }, {t, motion: TURN}); }); }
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
  renderer.setSize(w, h, false); camera.aspect = w / h; hero.root.visible = true; kid.root.visible = false; if (giant) { giant.group.visible = true; giant.shadowOnly(false); } if (stalk) stalk.group.visible = true;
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
  if (r.faceShadow) { const lumAt = () => { post.render(scene, camera, {w, h, exposure: EXPO, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: 0, bloom: .5, fxaa: false}); const c = renderer.domElement, g = document.createElement('canvas'); g.width = MW; g.height = MH; const x = g.getContext('2d'); x.drawImage(c, 0, 0, MW, MH); return x.getImageData(0, 0, MW, MH).data; };
    const share = (mask, a, b) => { let n = 0, m = 0; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { if (mask[((MH - 1 - y) * MW + x) * 4] <= 127) continue; const i = (y * MW + x) * 4, la = a[i] + a[i + 1] + a[i + 2], lb = b[i] + b[i + 1] + b[i + 2]; if (lb > 30) { m++; if (la < lb * .8) n++; } } return m ? n / m : null; };
    maskCount(r.faceShadow.mask, true); const fm = lastMask.slice(); maskCount(r.faceShadow.ceiling, true); const cm = lastMask.slice(); const a = lumAt(); giant.group.visible = false; const b = lumAt(); giant.group.visible = true;
    const fs = share(fm, a, b), cs = share(cm, a, b), ok = fs != null && (r.faceShadow.want === 'in' ? fs >= .5 : fs <= .2);
    gate.faceShadow = {face: fs == null ? null : +fs.toFixed(3), ceiling: cs == null ? null : +cs.toFixed(3), want: r.faceShadow.want, pass: ok}; }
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
  gate.pass = gate.vis.pass && gate.clear.pass && (gate.whole?.pass ?? true) && (gate.shadow?.pass ?? true) && (gate.group?.pass ?? true) && (gate.dressed?.pass ?? true) && (gate.wide?.pass ?? true) && (gate.fog?.pass ?? true) && (gate.faceShadow?.pass ?? true);
  return {id, title: t.title, png, gate, extra: r.extra, cam: camera.position.toArray().map(v => +v.toFixed(1))};
}
info.have = have; info.sun = {el: SUN.el, I: SUN.I, exposure: EXPO};
window.__rig3c = {ready: true, errors, info, tiles: Object.keys(TILES), titles: Object.fromEntries(Object.entries(TILES).map(([k, v]) => [k, v.title])), render};
// REEL 1 (opt-in &ep=<segment spec>): the episode driver over these tiles (engine/fixtures/lastfloor/ep.js): window.__episode for render.js / plan.js
if (DEVQ.has('ep')) { try { const {installEpisode} = await import('./ep.js'); await installEpisode({T, renderer, camera, scene, TILES, have, errors, defaultU: () => undefined,
  prep: (w, h) => { renderer.setSize(w, h, false); camera.aspect = w / h; hero.root.visible = true; kid.root.visible = false; if (giant) { giant.group.visible = true; giant.shadowOnly(false); } if (stalk) stalk.group.visible = true; if (meadow) meadow.group.visible = true; },
  draw: (w, h, r, p = null) => { if (stalk?.updateClouds) stalk.updateClouds(camera, SUN.dir); if (giant?.fog && giant.group.visible && !r.sil) fogPrepass(w, h); if (giant?.fog) giant.fog.mesh.visible = !!r.fogGate && !r.sil;
    post.render(scene, camera, {w, h, exposure: EXPO * (p?.trim ?? 1), ...(p?.cc ? {cc: p.cc} : {}), dofK: p?.dofK ?? 0, focus: p?.focus ?? r.focus ?? 50, bloom: r.sil ? 0 : p?.bloom ?? .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: r.sil ? 0 : LOOK5.vignette, fxaa: true}); },   // p: REEL 2 post 'cine' (opt-in)
  clearance, kcloud: null, visibility, boxOf: o => new T.Box3().setFromObject(o), actors: () => ({hero, kids: {}}),
  // BOARD REEL (opt-in spec.camera 'layout', engine/fixtures/lastfloor/eplayout.js): the locked cast by the strict cast5 path (as hookworld's castActor), the Last Floor anchor, the giant staged in a pose
  castActor: async role => { const {buildCastActor} = await import('../../cast5.js'), {mapsReady} = await import('./sets.js'), {loadItem} = await import('../../roblox.js'), castF = await fetchJson('cast/lastfloor.json'), R = {crest: 'CREST', mom: 'MOM', dad: 'DAD', goldkid: 'GOLDKID', new13: 'NEW13'}[role];
    const e0 = castF.roles[R]?.variants?.a; if (!e0) throw new Error('cast role missing: ' + role); const r = await buildCastActor(T, base, e0, {name: 'cast-' + role, loadItem, strict: !DEVQ.has('dev'), pack: FPK});
    r.a.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); r.a.root.visible = false; scene.add(r.a.root); const errs = []; await mapsReady([r.a], errs); if (errs.length) throw new Error(errs.join('; ')); return r.a; },
  layout: {page: 'rig3c', stalk, hero, giant, sunAz, setSun, worldSpot: WORLD ? worldSpot : null, rayObjs: () => { const o = []; scene.traverse(m => { if (m.isMesh && m.visible && !m.isSkinnedMesh && !/^cloud|fog|mist/.test(m.name)) o.push(m); }); return o; },
    giantStage: (name = HUG) => { setStalk(stalkStill({lean: 0})); setSun(); WPOSE.name = GIANT.poses[name] ? name : HUG; const g = giantOpen(); WPOSE.name = HUG; return {pose: GIANT.poses[name] ? name : HUG, ...g}; }}}); } catch (e) { errors.push('ep: ' + e.message); document.title = 'error'; } }
if (DEVQ.has('dev')) window.__rig3cdbg = {giant, T, scene, stalk, meadow, kid, kidHead, camera, visibility, maskCount, setClip: y => { maskClip = y == null ? null : new T.Plane(new T.Vector3(0, 1, 0), -y); }};
