// engine/fixtures/lastfloor/towns.js — HOOK-WORLD Roots town candidates, preview only (the discovery run): each digested Creator Store model is drawn UNTOUCHED by
// engine/roblox.js robloxProp at native scale (1 stud = 1 stud; decals / text / GUIs are never drawn, D5) on a plain ground, lit by the sky_lastfloor HDRI + one sun,
// with a 5-stud R6-height column beside it for scale. Two views per model: A = high 3/4 (the whole layout), B = eye level from 120 studs out (how it reads at the
// Roots). A missing item is an error naming its id, never a stand-in. window.__towns = {ready, errors, ids, render(id, view, w, h)}
import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createPost} from '../../lookv3.js';
import {LOOK5} from '../../look5.js';
import {loadItem, robloxProp} from '../../roblox.js';
const base = new URL('../../../', import.meta.url), errors = [], Q = new URLSearchParams(location.search), D = Math.PI / 180;
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, .5, 40000), post = createPost(renderer);
const man = await (await fetch(new URL('renders/cache/assets/manifest.json', base))).json().catch(() => null), h = man?.hdri?.sky_lastfloor;
if (!h) errors.push('CC0 HDRI missing: realism.json slot sky_lastfloor');
else { const tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL(`renders/cache/assets/${h.id}/${h.file}`, base).href); tx.mapping = T.EquirectangularReflectionMapping;
  const Dd = tx.image.data; for (let i = 0; i < Dd.length; i++) if ((i % 4) < 3 && T.DataUtils.fromHalfFloat(Dd[i]) > 12) Dd[i] = T.DataUtils.toHalfFloat(12); tx.needsUpdate = true;
  scene.background = tx; scene.environment = new T.PMREMGenerator(renderer).fromEquirectangular(tx).texture; }
const sun = new T.DirectionalLight('#fff4e6', 3.2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0003; scene.add(sun, sun.target);
const ground = new T.Mesh(new T.CircleGeometry(20000, 64).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({color: '#7f8f5a', roughness: 1})); ground.receiveShadow = true; scene.add(ground);
const pole = new T.Mesh(new T.BoxGeometry(2, 5, 1).translate(0, 2.5, 0), new T.MeshStandardMaterial({color: '#c0392b', roughness: .8})); pole.castShadow = true; scene.add(pole);
const ids = (Q.get('ids') ?? '').split(',').filter(Boolean).map(Number), props = new Map();
for (const id of ids) { const it = await loadItem(base, id).catch(() => null); if (!it?.meshes?.length) { errors.push('town item missing: assets/roblox/items/' + id + '.json'); continue; }
  const p = robloxProp(T, base, it); p.visible = false; scene.add(p); props.set(id, p); }
function render(id, view, w, hgt) {
  const p = props.get(id); if (!p) return {id, view, skipped: 'missing ' + id}; for (const q of props.values()) q.visible = q === p;
  renderer.setSize(w, hgt, false); camera.aspect = w / hgt;
  const b = new T.Box3().setFromObject(p), c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()), R = Math.max(s.x, s.z) / 2 + 1;
  p.position.y -= b.min.y; pole.position.set(b.max.x + 4, 0, c.z);
  if (view === 'A') { const dir = new T.Vector3(Math.sin(35 * D) * Math.cos(32 * D), Math.sin(32 * D), Math.cos(35 * D) * Math.cos(32 * D)), d = R / Math.tan(20 * D) * 1.15;
    camera.fov = 40; camera.position.copy(c).addScaledVector(dir, d); camera.lookAt(c.x, s.y * .3, c.z); }
  else { camera.fov = 50; camera.position.set(c.x + Math.sin(35 * D) * (R + 120), 5, c.z + Math.cos(35 * D) * (R + 120)); camera.lookAt(c.x, 12, c.z); }
  camera.near = .5; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  sun.position.copy(c).add(new T.Vector3(.5, .7, .4).normalize().multiplyScalar(R * 3)); sun.target.position.copy(c); const sc = sun.shadow.camera; sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = R * .3; sc.far = R * 6; sc.updateProjectionMatrix();
  post.render(scene, camera, {w, h: hgt, exposure: 1, dofK: 0, bloom: .3, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: 0, fxaa: true});
  return {id, view, png: renderer.domElement.toDataURL('image/png'), size: s.toArray().map(v => +v.toFixed(1))};
}
window.__towns = {ready: true, errors, ids: [...props.keys()], render};
