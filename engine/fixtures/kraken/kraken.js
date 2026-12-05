// engine/fixtures/kraken/kraken.js — KRAKEN-1a candidate view: ?id=<model> (the shortlist entry in review/sea/kraken-shortlist.json), the model untouched at ONE uniform scale
// (longest horizontal side = KRAKEN_L studs; the hero ship 6456929842 = SHIP_L studs, its deck 78 x 1.3 ~ 100), both on parts/ocean.js at dusk.
// window.__kraken = {info, render(kind, w, h) → png data URL, ready}; kind '34' = the 3/4 view of kraken + ship, 'close' = the tentacle close-up (else the eye, else the body front).
import * as T from 'three';
import {createOcean} from '../../../parts/ocean.js';
import {loadItem, robloxProp} from '../../roblox.js';
import {createPost} from '../../lookv3.js';
import {LOOK5} from '../../look5.js';

const base = new URL('../../../', import.meta.url), id = new URLSearchParams(location.search).get('id'), HERO = 6456929842, KRAKEN_L = 160, SHIP_L = 100;
const SL = await (await fetch(new URL('review/sea/kraken-shortlist.json', base))).json(), row = SL.shortlist.find(r => String(r.id) === String(id));
const renderer = new T.WebGLRenderer({antialias: false, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); document.body.appendChild(renderer.domElement);
const post = createPost(renderer), scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, .5, 8000); scene.add(camera);
const OC = await createOcean(T, scene, renderer, {sea: 'calm', level: 0, spray: false, fft: {bake: 'renders/cache/ocean/fft-7'}, look: {sat: .62, palette: 'volze', sea1e: true}}, {base}); OC.install(scene, camera);
await OC.setLight('dusk'); OC.state.t = 6;
const fill = new T.DirectionalLight('#c3cde0', 1.1); fill.position.set(Math.sin(68 * Math.PI / 180) * 440, 235, Math.cos(68 * Math.PI / 180) * 440); scene.add(fill);
// the model as the item digest says (D5: shapes untouched), scaled uniformly so its longest horizontal side = `L`, base on the waterline − sink
function place(item, L, at, sink, yaw) {
  const p = robloxProp(T, base, item), box = new T.Box3().setFromObject(p), sz = box.getSize(new T.Vector3()), k = L / Math.max(sz.x, sz.z, 1e-3);
  const g = new T.Group(); g.add(p); p.scale.setScalar(k); g.rotation.y = yaw; g.position.set(at[0], OC.state.heightAt(at[0], at[1], 6) - sink * sz.y * k, at[1]);
  g.traverse(o => { if (o.isMesh) OC.patch(o.material); }); scene.add(g); g.updateMatrixWorld(true); return {g, k, size: sz.clone().multiplyScalar(k)};
}
const item = await loadItem(base, id), ship = await loadItem(base, HERO);
const K = place(item, KRAKEN_L, [0, 0], .12, 0);
const SS = new T.Box3().setFromObject(robloxProp(T, base, ship)).getSize(new T.Vector3()), S = place(ship, SHIP_L, [-(KRAKEN_L / 2 + SHIP_L / 2 + 25), 10], .25, SS.x < SS.z ? Math.PI / 2 : 0);
const partBox = m => new T.Box3().setFromObject(m);
// the close-up target: the longest tentacle part, else the eye part, else the front of the body
let target = null, what = 'body';
{ const inner = K.g.getObjectByName('roblox-prop:' + id)?.children[0]?.children[0] ?? K.g.children[0].children[0].children[0], ms = inner.children;
  const pick = (idxs) => idxs.map(i => ms[i]).filter(Boolean).sort((a, b) => partBox(b).getSize(new T.Vector3()).length() - partBox(a).getSize(new T.Vector3()).length())[0];
  const tm = row?.tentIdx?.length ? pick(row.tentIdx) : null, em = row?.eye ? ms[row.eye.idx] : null;
  if (tm) { const b = partBox(tm); target = {c: b.getCenter(new T.Vector3()), r: b.getSize(new T.Vector3()).length() / 2}; what = 'tentacle'; }
  else if (em) { const b = partBox(em); target = {c: b.getCenter(new T.Vector3()), r: Math.max(8, b.getSize(new T.Vector3()).length())}; what = 'eye'; }
  else { target = {c: new T.Vector3(0, K.size.y * .5, 0), r: K.size.y * .5}; } }
function frame(kind, w, h) {
  camera.aspect = w / h; camera.fov = 40;
  if (kind === '34') { const c = new T.Vector3(-(SHIP_L / 2 + 12), K.size.y * .28 + 6, 5), span = KRAKEN_L + SHIP_L + 40, d = (span / 2) / Math.tan(20 * Math.PI / 180) / Math.min(1, camera.aspect) * 1.02;
    camera.position.set(c.x + d * .5, c.y + d * .22, c.z + d * .82); camera.lookAt(c); }
  else { const d = Math.max(22, target.r * 3.4) / Math.min(1, camera.aspect); camera.position.set(target.c.x + d * .5, target.c.y + d * .28, target.c.z + d * .82); camera.lookAt(target.c); }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
}
const size = (w, h) => renderer.setSize(w, h, false);
await new Promise(r => setTimeout(r, 2000));   // texture loads
window.__kraken = {info: {id, name: row?.name ?? null, scale: K.k, size: K.size.toArray().map(v => +v.toFixed(1)), close: what}, ready: true,
  render(kind, w, h) { size(w, h); frame(kind, w, h); OC.update(6, camera); post.render(scene, camera, {w, h, exposure: 1, dofK: 0, focus: 30, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true}); return renderer.domElement.toDataURL('image/png'); }};
