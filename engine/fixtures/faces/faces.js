// engine/fixtures/faces/faces.js — R2a D11 FACE SHEET (scripts/v2/facesheet.js drives it): every expression of AltiWyre's Face Pack (data/roblox.json faces.map, images from the
// gitignored cache assets/roblox/, D6) on the HERO's head (our hat + hair, faceDrop as shipped) and on 6 crowd heads (Roblox hair + our paint). 390 px tiles.
// window.__faces = {names, drawn, hero(face, px) → data URL, crowd(i, face, px) → data URL, sheet(rows, px, cols) → data URL, surface()}
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildActor} from '../../actors.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6, setFace6, setFacePack6} from '../../../avatar-style/faces6.js';
import {LOOK5, plastic5} from '../../look5.js';
import {preloadHeroHair, HAIR_GLB} from '../../../avatar-style/herohead.js';
import {crowdRows, buildCrowd5} from '../../crowd5.js';
import {loadManifest, loadItem, robloxHair} from '../../roblox.js';
import {loadFacePack} from '../../facepack.js';

const base = new URL('../../../', import.meta.url), q = new URLSearchParams(location.search);
setFaceSet6('classic'); setDashBrows6(true);
const FP = await loadFacePack(base), names = [...FP.mapped, ...(q.get('visemes') ? (FP.visemes ?? []).map(v => 'neutral|' + v) : [])];   // R2b ?visemes=1: + the 6 mouth-flap mouths on the neutral eyes   // the mapped expressions (not the alias copies)
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.toneMapping = T.AgXToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, .1, 100);
scene.background = new T.Color('#b9c6d3'); scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5;
scene.add(new T.HemisphereLight('#e4f0ff', '#c4b2a3', 1.2));
const sun = new T.DirectionalLight('#fff3e2', 2.4); sun.position.set(-3.2, 7, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, {left: -4, right: 4, top: 4, bottom: -4, near: .5, far: 30}); scene.add(sun, sun.target);

// the hero (as shipped: cast/hero.json, hat + propeller + silver hair, faceDrop)
await preloadHeroHair(new URL(HAIR_GLB, base).href);
const heroCast = (await (await fetch(new URL('cast/hero.json', base))).json()).HERO, hero = buildActor({...heroCast, faceStyle: 'v6', face: 'neutral'}, 'hero');
applyPoseSample(hero, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0}); await plastic5(T, hero.root, {hero: true}); hero.root.position.x = -40; scene.add(hero.root); hero.root.updateMatrixWorld(true);
const C = hero.heroHead.kit.getWorldPosition(new T.Vector3());

// 6 crowd heads (calm paint, Roblox hair of the used set), one group per (head, face)
const M = await loadManifest(base), rbHair = [];
for (const h of M.hair.filter(h => h.use)) { const it = await loadItem(base, h.id); if (it?.ok && it.mesh) rbHair.push({...robloxHair(T, base, it), tone: h.tone}); }
const kids = crowdRows({rect: {x0: 0, x1: 400, z0: 0, z1: 2.4}, face: [200, 100], n: 400, colors: 'calm', paint: true, seed: 11}).filter(m => m.hairStyle), crowdG = new Map();
async function crowdGroup(i, face) {
  const key = i + '|' + face; if (crowdG.has(key)) return crowdG.get(key);
  const m = {...kids[(i * 7) % kids.length], x: 0, z: 0, yaw: 0, pose: 'idle', scale: 1}, g = await buildCrowd5(T, [m], {brows: true, paint: true, robloxHair: rbHair.length ? [rbHair[(i * 5 + 2) % rbHair.length]] : null, facePack: {faces: {[face]: FP.faces[face]}, mix: [[face, 1]], seed: 5}});
  g.visible = false; scene.add(g); crowdG.set(key, g); return g;
}
const png = px => { if (renderer.domElement.width !== px) renderer.setSize(px, px, false); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); };
const waitTex = () => new Promise(r => setTimeout(r, 250));
function heroPng(face, px = 390) {
  setFace6(hero, face); hero.heroHead.update(0); for (const g of crowdG.values()) g.visible = false; hero.root.visible = true;
  const tgt = C.clone().add(new T.Vector3(0, .42, 0)); camera.fov = 28; camera.updateProjectionMatrix(); camera.position.set(tgt.x + .9, C.y + .2, tgt.z + 6.4); camera.lookAt(tgt); sun.position.copy(tgt).add(new T.Vector3(-3.2, 6, 4.6)); sun.target.position.copy(tgt); sun.target.updateMatrixWorld();
  return png(px);
}
async function crowdPng(i, face, px = 390) {
  const g = await crowdGroup(i, face); for (const o of crowdG.values()) o.visible = false; g.visible = true; hero.root.visible = false;
  await waitTex(); camera.fov = 26; camera.updateProjectionMatrix(); camera.position.set(.9, 5.0, 6.6); camera.lookAt(0, 4.62, 0); sun.position.set(-3.2, 9, 6); sun.target.position.set(0, 4.6, 0); sun.target.updateMatrixWorld();
  return png(px);
}
// tiles → one sheet (cols × rows, a caption under each tile)
async function sheet(tiles, px = 390, cols = 4) {
  const rows = Math.ceil(tiles.length / cols), cv = document.createElement('canvas'); cv.width = cols * px; cv.height = rows * (px + 22); const g = cv.getContext('2d'); g.fillStyle = '#20252b'; g.fillRect(0, 0, cv.width, cv.height); g.font = '16px sans-serif';
  for (let k = 0; k < tiles.length; k++) { const im = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = tiles[k].png; }), x = (k % cols) * px, y = Math.floor(k / cols) * (px + 22); g.drawImage(im, x, y, px, px); g.fillStyle = '#fff'; g.fillText(tiles[k].label, x + 8, y + px + 16); }
  return cv.toDataURL('image/png');
}
function surface() {   // character-surface audit: the face decal may be a Roblox texture; every other character mesh keeps the plastic rule
  const bad = []; hero.root.traverse(o => { if (!o.isMesh || o.name === 'face_decal') return; for (const m of [].concat(o.material)) if (m?.map && !m.map.userData?.paint) bad.push(o.name); });
  return {bad, faceDecalIsPack: !!hero.faceLayer?.material?.userData?.facePack};
}
window.__faces = {names, missing: FP.missing, hero: heroPng, crowd: crowdPng, sheet, surface, hairs: rbHair.length};
