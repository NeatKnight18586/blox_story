// Export the REAL set geometry (theatre / agora / house kits) as world-space boxes for the storyboard tool.
// node stories/you-win-again/board/export_sets.mjs  ->  board/sets.json
import * as T from 'three';
const ctx2d = new Proxy({}, {get: (o, k) => (k === 'measureText' ? () => ({width: 10}) : (k === 'getImageData' ? () => ({data: new Uint8ClampedArray(4)}) : (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({addColorStop() {}}) : () => {}))), set: () => true});
globalThis.document = {createElement: () => ({width: 0, height: 0, getContext: () => ctx2d, style: {}})};
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctx2d; } };
import {buildTheatre, THEATRE, stageMark, statueSlot, crowdSeats} from '../../../parts/locations/theatre.js';
import {buildAgora, AGORA} from '../../../parts/locations/agora.js';
import {buildHouse, HOUSE, mark as houseMark} from '../../../parts/locations/house.js';
import {writeFileSync} from 'fs';
const cache = {};
const mats = new Proxy({}, {get: (o, k) => (typeof k === 'string' ? (cache[k] ||= new T.MeshStandardMaterial({color: 0xcccccc, name: k})) : undefined)});
function dump(root, name) {
  root.updateMatrixWorld(true); const out = [];
  root.traverse(o => {
    if (!o.isMesh && !o.isInstancedMesh) return;
    const g = o.geometry; if (!g) return; g.computeBoundingBox();
    const m = Array.isArray(o.material) ? o.material[0] : o.material; const col = m && m.color ? m.color.toArray().map(v => +v.toFixed(3)) : [0.8, 0.8, 0.8];
    const tri = (mw) => { const pos = g.attributes.position; if (!pos) return; const idx = g.index; const n = idx ? idx.count : pos.count; const v = new T.Vector3(); const step = Math.max(1, Math.floor(n / 3 / 4000)) * 3;
      for (let i = 0; i + 2 < n; i += step) { const tri = []; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(mw); tri.push([+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]); } out.push({tri, col, mat: m?.name || ""}); } };
    const push = (mw) => tri(mw); const pushBox = (mw) => { const b = g.boundingBox.clone().applyMatrix4(mw); const s = b.getSize(new T.Vector3()); if (s.x * s.y * s.z > 4000 && s.y < 0.5) return out.push({min: b.min.toArray(), max: b.max.toArray(), col, mat: m?.name || '', ground: true}); out.push({min: b.min.toArray().map(v => +v.toFixed(3)), max: b.max.toArray().map(v => +v.toFixed(3)), col, mat: m?.name || ''}); };
    if (o.isInstancedMesh) { const mi = new T.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, mi); push(mi.clone().premultiply(o.matrixWorld)); } }
    else push(o.matrixWorld);
  });
  console.log(name, out.length, 'boxes'); return out;
}
const sets = {};
for (const [name, fn, extra] of [['theatre', buildTheatre, {}], ['agora', buildAgora, {}], ['house', buildHouse, {}]]) {
  try { const r = fn(T, {mats, ...extra}); const root = r?.isObject3D ? r : (r?.group || r?.root || r?.scene || r); sets[name] = dump(root, name); }
  catch (e) { console.log(name, 'FAILED', e.message.split('\n')[0]); }
}
const marks = {theatre: Object.fromEntries(Object.keys(THEATRE.marks).map(k => [k, stageMark(k)])), theatreStatues: Array.from({length: THEATRE.statues.n}, (_, i) => statueSlot(i + 1)),
  house: Object.fromEntries(Object.keys(HOUSE.marks).map(k => [k, houseMark(k)])), agora: AGORA.marks || null, crowd: crowdSeats().map(c => ({pos: c.pos, yaw: c.yaw}))};
writeFileSync(new URL('./sets.json', import.meta.url), JSON.stringify({sets, marks}));
