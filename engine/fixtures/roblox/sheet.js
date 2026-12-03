// engine/fixtures/roblox/sheet.js — R1 ROBLOX review page (scripts/v2/roblox-sheet.js drives it): every curated (or candidate) Roblox
// hair on a classic R6 crowd head (engine/crowd5.js + engine/roblox.js, look5 plastic, our flat paint clothes) and every prop at its
// real-world height next to a crowd kid for scale. Items come from the gitignored cache assets/roblox/ (D6).
// window.__rbx = {hairs, props, clips, hair(i, w, h) → png, prop(i, w, h) → png, tone(i) → avg hair colour, surface() → audit}
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {crowdRows, buildCrowd5} from '../../crowd5.js';
import {LOOK5, MAP_SLOTS} from '../../look5.js';
import {setFaceSet6, setDashBrows6} from '../../../avatar-style/faces6.js';
import {loadManifest, loadItem, robloxHair, robloxProp, robloxClipList, robloxMapAllowed, ROBLOX_DIR} from '../../roblox.js';

const q = new URLSearchParams(location.search), base = new URL('../../../', import.meta.url);
const M = await loadManifest(base), cands = q.get('candidates') ? await fetch(new URL(ROBLOX_DIR + 'candidates.json', base)).then(r => r.json()).catch(() => ({hair: [], prop: []})) : {hair: [], prop: []};
const hairIds = q.get('ids') ? q.get('ids').split(',').map(Number) : [...M.hair.filter(h => h.use).map(h => h.id), ...cands.hair.filter(h => !M.hair.some(x => x.id === h.id)).map(h => h.id), ...(q.get('candidates') ? M.hair.filter(h => !h.use && h.source === 'catalog').map(h => h.id) : [])];
const propRows = q.get('props') ? q.get('props').split(',').map(id => ({id: +id})) : [...M.props.filter(p => p.use !== false), ...(q.get('candidates') === 'hair' ? [] : cands.prop)];
setFaceSet6('classic'); setDashBrows6(true);

const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.AgXToneMapping; renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);
const scene = new T.Scene(); scene.background = new T.Color('#b9c3cc');
scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55;
const sun = new T.DirectionalLight('#fff3e0', 2.4); sun.position.set(14, 26, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left: -14, right: 14, top: 14, bottom: -14, far: 80}); sun.shadow.radius = 3; scene.add(sun, sun.target);
scene.add(new T.HemisphereLight('#dfe9f5', '#7a7060', .7));
const ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({color: '#9a958c', roughness: .9})); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const camera = new T.PerspectiveCamera(30, 1, .05, 500);

// one kid per hair: calm crowd colours + flat paint (D8: Roblox hair, our paint clothes); the hero never appears here (D7)
const kids = crowdRows({rect: {x0: 0, x1: 400, z0: 0, z1: 2.4}, face: [200, 100], n: 400, colors: 'calm', paint: true, seed: 11}).filter(m => m.hairStyle);
const items = [], hairs = [];
for (const id of hairIds) { const it = await loadItem(base, id); if (it?.ok && it.mesh) items.push(it); }
for (let i = 0; i < items.length; i++) {
  const m = {...kids[i % kids.length], x: 0, z: 0, yaw: 0, pose: 'idle', scale: 1}, h = robloxHair(T, base, items[i]);
  const g = await buildCrowd5(T, [m], {brows: true, paint: true, robloxHair: [h]}); g.visible = false; scene.add(g);
  hairs.push({id: items[i].id, name: items[i].name, attachment: items[i].attachment, tris: items[i].tris, group: g, h});
}
const props = [];
for (const r of propRows) { const it = await loadItem(base, r.id); if (!it?.ok) { props.push({id: r.id, name: r.name ?? '?', missing: true}); continue; }
  const p = robloxProp(T, base, it, {height: r.height ?? null}); p.visible = false; scene.add(p); props.push({id: r.id, name: r.name ?? it.name, creator: r.creator ?? it.creator ?? null, height: r.height ?? null, size: p.userData.size.map(v => +v.toFixed(2)), tris: it.tris, group: p}); }
const ref = await buildCrowd5(T, [{...kids[0], x: 0, z: 0, yaw: .5, pose: 'idle', scale: 1}], {brows: true, paint: true}); ref.visible = false; scene.add(ref);
// wait for every texture image before the first render
await new Promise(r => { const t0 = performance.now(), tick = () => { let wait = 0; scene.traverse(o => { if (o.material?.map && !o.material.map.image) wait++; }); if (!wait || performance.now() - t0 > 20000) r(); else setTimeout(tick, 100); }; tick(); });
const only = g => { for (const x of [...hairs.map(h => h.group), ...props.map(p => p.group).filter(Boolean), ref]) x.visible = x === g; };
const png = (w, h) => { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); };
function hairPng(i, w = 390, h = 390) {
  only(hairs[i].group); ground.visible = false;
  // 3/4 front of the head (head centre ≈ 4.58 studs): face + hair silhouette + the back volume
  camera.position.set(3.2, 5.6, 6.4); camera.lookAt(0, 4.55, 0); camera.fov = 26; return png(w, h);
}
function propPng(i, w = 390, h = 390) {
  const p = props[i]; if (!p.group) return null; only(p.group); ref.visible = true; ground.visible = true;
  // the kid stands beside the prop (scale reference); the camera frames both from a 3/4 high angle
  const s = p.group.userData.size, R = Math.max(s[0], s[2]); ref.position.set(s[0] / 2 + 1.4, 0, -s[2] * .25);
  const box = new T.Box3().setFromObject(p.group).union(new T.Box3().setFromObject(ref)), c = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3());
  const fit = Math.max(sz.y, sz.x * .8, sz.z * .6) * .62, D = fit / Math.tan(16 * Math.PI / 180) + R * .4; camera.fov = 32;
  const dir = new T.Vector3(-.42, .4, .9).normalize(); camera.position.copy(c).addScaledVector(dir, D); camera.lookAt(c); return png(w, h);
}
// average colour of a hair's texture over its opaque texels (curation: HERO_RULE no silver-white crowd hair; crowd brows = this tone × .78)
function tone(i) {
  const map = hairs[i].h.mat.map; if (!map?.image) { const c = hairs[i].h.mat.color; return '#' + c.getHexString(); }
  const img = map.image, cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const x = cv.getContext('2d'); x.drawImage(img, 0, 0, 64, 64);
  const d = x.getImageData(0, 0, 64, 64).data; let r = 0, g = 0, b = 0, n = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 128) { r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; }
  return n ? '#' + [r, g, b].map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('') : null;
}
// character-surface audit of the hair kids (the golden gate's rule, with the Roblox clause)
function surface() {
  const bad = [], R = LOOK5.plastic.roughnessRange; let n = 0;
  for (const h of hairs) h.group.traverse(o => { if (!o.isMesh || /:(faces|brows)$/.test(o.name)) return; for (const m of [].concat(o.material)) { n++; const f = [];
    const maps = MAP_SLOTS.filter(k => m[k] && !(k === 'map' && m.map.userData?.paint) && !robloxMapAllowed(m, k)); if (maps.length) f.push('maps: ' + maps.join(', '));
    if (m.roughness < R[0] - 1e-6 || m.roughness > R[1] + 1e-6) f.push('roughness ' + m.roughness); if (m.metalness) f.push('metalness'); if ((m.clearcoat ?? 0) > 0) f.push('clearcoat');
    if (f.length) bad.push({mesh: o.name, material: m.name, fails: f}); } });
  return {materials: n, bad};
}
const r6 = await fetch(new URL(ROBLOX_DIR + 'anims/r6.json', base)).then(r => r.ok ? r.json() : {}).catch(() => ({})), byId = {};
for (const a of M.animations.ids) { const c = await fetch(new URL(ROBLOX_DIR + `anims/${a.id}.json`, base)).then(r => r.ok ? r.json() : null).catch(() => null); if (c) byId[a.id] = {...c, name: a.name}; }
window.__rbx = {hairs: hairs.map(({group, h, ...r}) => r), props: props.map(({group, ...r}) => r), clips: robloxClipList(r6, byId), hair: hairPng, prop: propPng, tone, surface};
