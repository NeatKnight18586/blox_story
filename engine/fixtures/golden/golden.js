// engine/fixtures/golden/golden.js — S1 LOOK golden set (docs/STUDY_VOLZE.md §9): the Downtown plaza in look5 (code = glue; the plaza is data).
// plaza.json → parts/location.js (CC0 PBR palette, HDRI grounded sky, sun from the HDRI, AO × sun bake, CC0 glTF props);
// shots.json → the hero (cast/hero.json HERO, classic face), an instanced posed crowd and the spectacle bust (beasts/DEER.json), four cameras.
// Post: engine/lookv3.js createPost with tone 'agx' (look5), DOF by shot size, no grain / outline / vignette.
// Local runs without the farm cache fall back to procedural maps + a gradient sky (stats.fallbacks says so); the golden numbers come from the farm.
// window.__golden = {shots, stats, render(i, w, h) → ms, png(i, w, h), frame(i)}
import * as T from 'three';
import {buildLocation, mergeLocation} from '../../../parts/location.js';
import {buildActor} from '../../actors.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6} from '../../../avatar-style/faces6.js';
import {createPost} from '../../lookv3.js';
import {LOOK5, dof5, plastic5, buildCrowd, crowdLayout, beastBust, R6P} from '../../look5.js';
import {crowdRows, buildCrowd5, fabric5, minGap} from '../../crowd5.js';
import * as B from '../../beast.js';

const q = new URLSearchParams(location.search), here = new URL('./', import.meta.url), base = new URL('../../../', import.meta.url);
const json = async u => (await fetch(u)).json();
let loc = await json(new URL(q.get('loc') ?? 'plaza.json', here));
if (loc.extends) loc = mergeLocation(await json(new URL(loc.extends, here)), loc);
const manifest = await json(new URL('renders/cache/assets/manifest.json', base)).catch(() => ({materials: {}, hdri: {}, models: {}}));
const fallbacks = [];
if ((loc.backdrop?.type === 'groundedSkybox' || loc.backdrop?.type === 'hdri') && !manifest.hdri?.[loc.backdrop.hdri]) {   // local: no farm cache
  fallbacks.push(`hdri ${loc.backdrop.hdri}: gradient sky`); loc.backdrop = {type: 'sky', top: '#6f9fd8', horizon: '#dfe8ef', ground: '#8a8478'}; loc.sun = {...loc.sun, az: 200, el: 48};
}
const S = await json(new URL('shots.json', here));

const renderer = new T.WebGLRenderer({antialias: false, preserveDrawingBuffer: true});
renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 9 / 16, .2, 1600);
const L = await buildLocation(scene, renderer, loc, {base, manifest}); L.sun.shadow.radius = 3; L.sun.shadow.camera.far = 220;
L.stats.fallbacks.unshift(...fallbacks);

// hero: saturated (V2), soft plastic + bevel, classic face unchanged
setFaceSet6('classic');
const heroCast = (await json(new URL('cast/hero.json', base))).HERO;
const hero = buildActor({...heroCast, faceStyle: 'v6', face: S.hero.face ?? 'smile'}, 'hero');
applyPoseSample(hero, samplePose('idle', 0), {position: S.hero.at, yaw: 0}); hero.root.rotation.y = (S.hero.yaw ?? 0) * Math.PI / 180;
const heroInfo = await plastic5(T, hero.root, {hero: true}); if (S.hero.fabric) Object.assign(heroInfo, fabric5(T, hero.root, S.hero.fabric)); scene.add(hero.root); hero.root.updateMatrixWorld(true);
const heroBox = new T.Box3().setFromObject(hero.root), heroH = heroBox.max.y - heroBox.min.y;
let face = null; hero.root.traverse(o => { if (o.name === 'face_decal' && !face) face = o; });
const headBox = (() => { let hb = null; hero.root.traverse(o => { if (o.isMesh && /head/i.test(o.name + (o.parent?.name ?? '')) && o.name !== 'face_decal') { const b = new T.Box3().setFromObject(o); hb = hb ? hb.union(b) : b; } });
  return hb ?? new T.Box3().setFromCenterAndSize(face ? face.getWorldPosition(new T.Vector3()) : new T.Vector3(...S.hero.at).add(new T.Vector3(0, heroH - .6, 0)), new T.Vector3(1.2, 1.2, 1.2)); })();

// instanced posed crowd (muted), scaled to the hero's height
// S1b (S.crowd.kit 'rows'): engine/crowd5.js formation facing the Hall, hair4 meshes, fabric outfits; else the S1 look5 crowd
const kH = heroH / R6P.H, rows = S.crowd.kit === 'rows';
const members = rows ? crowdRows({...S.crowd, scale: (S.crowd.scale ?? [.86, 1]).map(v => v * kH)}) : crowdLayout({...S.crowd}).map(m => ({...m, scale: +(m.scale * kH).toFixed(4)}));
const crowd = rows ? await buildCrowd5(T, members) : await buildCrowd(T, members); scene.add(crowd);

// spectacle bust (V7): the DEER kit's head, hyperreal
// (S1b: G4 dropped by the owner — the bust is built only when shots.json still has a spectacle)
let bust = new T.Group(), bustBox = new T.Box3(new T.Vector3(), new T.Vector3());
if (S.spectacle) { const P = await json(new URL(`beasts/${S.spectacle.beast}.json`, base));
  bust = await beastBust(T, P, B); { const bb = new T.Box3().setFromObject(bust), c = bb.getCenter(new T.Vector3()); for (const ch of bust.children) ch.position.sub(c); }
  bust.scale.setScalar(S.spectacle.scale); bust.position.set(...S.spectacle.at); bust.rotation.y = (S.spectacle.yaw ?? 0) * Math.PI / 180; scene.add(bust); bust.updateMatrixWorld(true);
  bustBox = new T.Box3().setFromObject(bust); }
// S1b per-shot hero placement (shot.hero {at, yaw}) + sky rim light (shot.rim {from: offset from the head, color, intensity})
const heroAt = (at, yaw) => { hero.root.position.set(...at); hero.root.rotation.y = yaw * Math.PI / 180; hero.root.updateMatrixWorld(true);
  const hb = new T.Box3(); hero.root.traverse(o => { if (o.isMesh && /head/i.test(o.name + (o.parent?.name ?? '')) && o.name !== 'face_decal') hb.union(new T.Box3().setFromObject(o)); }); if (!hb.isEmpty()) headBox.copy(hb); };
const hero0 = {at: hero.root.position.toArray(), yaw: S.hero.yaw ?? 0};
const rim = new T.DirectionalLight('#dfeaff', 0); rim.name = 'skyRim'; scene.add(rim, rim.target);

// static props/world receive no real-time map; actors, crowd, props and the bust cast onto the catcher (contact shadows)
const post = createPost(renderer);
const V = (a) => new T.Vector3(...a);
function frame(i, w, h) {
  const s = S.shots[i]; camera.fov = s.fov; camera.aspect = w / h; camera.up.set(...(s.up ?? [0, 1, 0]));
  heroAt(s.hero?.at ?? hero0.at, s.hero?.yaw ?? hero0.yaw);
  { const hc = headBox.getCenter(new T.Vector3()); rim.intensity = s.rim?.intensity ?? 0; rim.color.set(s.rim?.color ?? '#dfeaff'); rim.position.copy(hc).add(V(s.rim?.from ?? [0, 8, -8])); rim.target.position.copy(hc); rim.target.updateMatrixWorld(); }
  let pos = V(s.pos), look = V(s.look);
  if (s.focusOn === 'hero' && face) {   // worm's-eye CU: keep the camera's bearing from the face, bisect the distance so the head's front centre line covers s.headFrac of the frame height
    const fc = headBox.getCenter(new T.Vector3()), dir = pos.clone().sub(look).normalize(), want = s.headFrac ?? .5; look = fc.clone().add(V(s.lookOff ?? [0, 0, 0]));
    let d = 30; for (; d > 1; d -= .02) { camera.position.copy(look).addScaledVector(dir, d); camera.lookAt(look); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); if (headSpan() >= want) break; }
    pos = look.clone().addScaledVector(dir, d);   // walk in from far: the first distance where the head reaches the wanted share
  }
  if (s.focusOn === 'spectacle') { const c = bustBox.getCenter(new T.Vector3()); look = c.clone().add(V(s.lookOff ?? [0, 0, 0])); if (s.rel) pos = c.clone().add(V(s.rel)); }
  camera.position.copy(pos); camera.lookAt(look); camera.updateProjectionMatrix();
  bust.visible = !!s.show; L.fit(V(s.fit), s.fitR ?? 20);
  const focus = s.focusAt === 'hero' ? pos.distanceTo(headBox.getCenter(new T.Vector3())) : pos.distanceTo(look);
  return {s, focus, pos: pos.toArray().map(v => +v.toFixed(2)), look: look.toArray().map(v => +v.toFixed(2))};
}
let size = '';
function render(i, w = 540, h = 960) {
  const t0 = performance.now(); if (size !== `${w}x${h}`) { renderer.setSize(w, h, false); size = `${w}x${h}`; }
  const f = frame(i, w, h), s = f.s;
  post.render(scene, camera, {w, h, exposure: s.exposure ?? S.exposure ?? 1, dofK: s.dof ?? dof5(s.size), focus: f.focus, bloom: .5, tone: LOOK5.tone, agxLook: S.agxLook ?? LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: q.get('aa') !== '0'});
  const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t0;
}
// fraction of the frame height the hero's head covers: its front centre line (top → chin) projected, for the G2 solve + check
function headSpan() { const c = headBox.getCenter(new T.Vector3()), f = face ? face.getWorldPosition(new T.Vector3()) : c, top = new T.Vector3(f.x, headBox.max.y, f.z).project(camera), bot = new T.Vector3(f.x, headBox.min.y, f.z).project(camera);
  return Math.abs(top.y - bot.y) / 2; }
function headFrac(i) { frame(i, 1080, 1920); camera.updateMatrixWorld(); return +headSpan().toFixed(3); }
function triangles() { let t = 0; scene.traverse(o => { if (o.isMesh && o.visible) { const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; t += o.isInstancedMesh ? n * o.count : n; } }); return t; }
renderer.compile(scene, camera);
window.__golden = {loc: loc.name, shots: S.shots, stats: {...L.stats, hero: {...heroInfo, height: +heroH.toFixed(2), head: headBox.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2))}, crowd: members.length, crowdKit: crowd.userData, crowdMinGap: rows ? +minGap(members).toFixed(3) : null, bust: {eyes: bust.userData.eyes, box: bustBox.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(1))}},
  render, frame, headFrac, triangles, png: (i, w, h) => { render(i, w, h); return renderer.domElement.toDataURL('image/png'); }};
