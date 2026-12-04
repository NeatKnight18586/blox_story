// engine/fixtures/ship/ship.js — SHIP-1a: each candidate (Roblox cache item via engine/roblox.js robloxProp, or a CC0 glb / obj / dae) at DUSK in our look (muted sea,
// warm low sun, cool fill), scaled to the F1 ship length (L = 24 studs, shots.json spiralF1). Two shots: 'q' = 3/4 view, 'f1' = ~70° oblique at the F1 framing.
// Also reports what looks reusable (bow / stern / masts / sails) from part names first, geometry second. Roblox files come from the gitignored cache (D6).
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {ColladaLoader} from 'three/addons/loaders/ColladaLoader.js';
import {loadItem, robloxProp} from '../../roblox.js';

const base = new URL('../../../', import.meta.url), LEN = 24;
const PICKS = new URLSearchParams(location.search).has('picks');
const list = await fetch(new URL(PICKS ? 'renders/cache/ships/picks.json' : 'renders/cache/ships/list.json', base)).then(r => r.json());
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1);
renderer.toneMapping = T.AgXToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), SKY = new T.Color('#d49a7c'); scene.background = SKY; scene.fog = new T.Fog('#c89a86', 90, 420);
const sun = new T.DirectionalLight('#ffb27a', 2.6); sun.position.set(-40, 22, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left: -24, right: 24, top: 24, bottom: -24, far: 160}); scene.add(sun, sun.target);
const hemi = new T.HemisphereLight('#8fa6bd', '#2c3d40', .85); scene.add(hemi);
const sea = new T.Mesh(new T.PlaneGeometry(800, 800), new T.MeshStandardMaterial({color: '#3a5757', roughness: .55, metalness: .05})); sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true; scene.add(sea);
const cam = new T.PerspectiveCamera(30, 1, .1, 900);

const items = [];
async function load(e) {
  if (e.kind === 'roblox') { const it = await loadItem(base, e.id); if (!it?.ok) return null; const g = robloxProp(T, base, it); return g; }
  const url = new URL(e.file, base).href, ext = e.file.split('.').pop().toLowerCase();
  if (ext === 'glb' || ext === 'gltf') return (await new GLTFLoader().loadAsync(url)).scene;
  if (ext === 'obj') return new OBJLoader().loadAsync(url);
  if (ext === 'dae') return (await new ColladaLoader().loadAsync(url)).scene;
  return null;
}
const CAT = {bow: /bow|prow|figure|stem|sprit/i, stern: /stern|gallery|transom|window|aft|cabin|poop|rudder/i, masts: /mast|yard|boom|spar/i, sails: /sail|canvas|cloth/i};
function analyse(g, L) {
  const found = {bow: 0, stern: 0, masts: 0, sails: 0}, how = {}, all = new T.Box3().setFromObject(g), sz = all.getSize(new T.Vector3());
  g.traverse(o => { if (!o.isMesh) return; const n = o.name || o.parent?.name || ''; let hit = false;
    for (const [k, re] of Object.entries(CAT)) if (re.test(n)) { found[k]++; how[k] = 'name'; hit = true; }
    if (hit) return; const b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), tall = s.y / (sz.y || 1);
    const foot = Math.max(s.x, s.z) / (L || 1), thin = Math.min(s.x, s.y, s.z) / (Math.max(s.x, s.y, s.z) || 1);
    if (tall > .3 && foot < .1 && s.y > 2 * Math.max(s.x, s.z)) { found.masts++; how.masts ??= 'geom'; }
    else if (thin < .08 && s.y > .12 * sz.y && c.y > all.min.y + .45 * sz.y) { found.sails++; how.sails ??= 'geom'; } });
  return {found, how};
}
for (const e of list) {
  let g = null, err = null; try { g = await load(e); } catch (x) { err = String(x.message ?? x).slice(0, 80); }
  if (!g) { items.push({...e, missing: true, err}); continue; }
  g.updateMatrixWorld(true); let tris = 0, meshes = 0, tex = 0; g.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; if (o.material?.map) tex++; o.castShadow = true; o.receiveShadow = true; } });
  const box = new T.Box3().setFromObject(g), sz = box.getSize(new T.Vector3()); if (sz.z > sz.x) g.rotation.y += Math.PI / 2;      // length along X
  g.updateMatrixWorld(true); const b2 = new T.Box3().setFromObject(g), s2 = b2.getSize(new T.Vector3()), k = LEN / (s2.x || 1);
  const wrap = new T.Group(); wrap.add(g); wrap.scale.setScalar(k); wrap.updateMatrixWorld(true);
  const b3 = new T.Box3().setFromObject(wrap), c = b3.getCenter(new T.Vector3()); wrap.position.set(-c.x, -b3.min.y + .9, -c.z); wrap.visible = false; scene.add(wrap); wrap.updateMatrixWorld(true);
  const sz3 = new T.Box3().setFromObject(wrap).getSize(new T.Vector3()), a = analyse(wrap, LEN);
  items.push({...e, tris: Math.round(tris), meshCount: meshes, texMeshes: tex, size: sz3.toArray().map(v => +v.toFixed(1)), reuse: a.found, reuseBy: a.how, group: wrap});
}
// SHIP picks: two lights, 3/4 view solved to FILL the frame (bounding box corners projected, distance bisected)
const LIGHTS = {
  dusk: () => { scene.background = SKY; scene.fog = new T.Fog('#c89a86', 90, 420); sun.color.set('#ffb27a'); sun.intensity = 2.6; sun.position.set(-40, 22, 18); hemi.color.set('#8fa6bd'); hemi.groundColor.set('#2c3d40'); hemi.intensity = .85; sea.material.color.set('#3a5757'); renderer.toneMappingExposure = 1.05; },
  day: () => { scene.background = new T.Color('#c4d9ea'); scene.fog = null; sun.color.set('#ffffff'); sun.intensity = 2.2; sun.position.set(30, 44, 26); hemi.color.set('#ffffff'); hemi.groundColor.set('#9aa8a0'); hemi.intensity = 1.1; sea.material.color.set('#4d8088'); renderer.toneMappingExposure = 1.0; },
};
function fillShot(it, light, w, h) {
  LIGHTS[light](); const b = new T.Box3().setFromObject(it.group), c = b.getCenter(new T.Vector3()), az = .72, el = .3, dir = new T.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
  const corners = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) corners.push(new T.Vector3(x, y, z));
  const fit = d => { cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); let mx = 0, my = 0; for (const p of corners) { const q = p.clone().project(cam); mx = Math.max(mx, Math.abs(q.x)); my = Math.max(my, Math.abs(q.y)); } return Math.max(mx, my); };
  let lo = 5, hi = 400; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; fit(m) > .93 ? lo = m : hi = m; } fit(hi);
  sun.target.position.copy(c); renderer.setSize(w, h); renderer.render(scene, cam); return renderer.domElement.toDataURL('image/png');
}
function shot(i, kind, w, h) {
  const it = items[i]; if (!it?.group) return null; for (const x of items) if (x.group) x.group.visible = false; it.group.visible = true;
  renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); if (kind === 'dusk' || kind === 'day') return fillShot(it, kind, w, h); LIGHTS.dusk(); sun.target.position.set(0, 3, 0);
  const H = it.size[1];
  if (kind === 'q') { const d = Math.max(it.size[0], H * 2) * 1.9, az = .72, el = .38; cam.position.set(Math.cos(az) * Math.cos(el) * d, Math.sin(el) * d + H * .35, Math.sin(az) * Math.cos(el) * d); cam.lookAt(0, H * .4, 0); }
  else { const d = 62, el = 70 * Math.PI / 180, az = .55; cam.position.set(Math.cos(az) * Math.cos(el) * d, Math.sin(el) * d, Math.sin(az) * Math.cos(el) * d); cam.lookAt(0, 0, 0); }
  cam.updateProjectionMatrix(); renderer.render(scene, cam); return renderer.domElement.toDataURL('image/png');
}
window.__ship = {items: items.map(({group, ...r}) => r), shot};
