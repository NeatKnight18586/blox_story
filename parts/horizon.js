// parts/horizon.js — HOOK-WORLD-2 FAR HORIZON (THE LAST FLOOR, owner 2026-12-10 scale rule 3: "a REAL horizon"): a ring of distant rolling hills, fields and forest
// round the whole set (r0 → r1 studs from the stalk), so the meadow never ends in a hard baseplate edge against the sky. Drawn with the meadow's own CC0 ground maps
// (tiled large) × a seeded land-use colour (fields green / straw, forest dark green, hedgerow bands); NO light or grade of its own: the episode's aerial haze
// (engine/aerial.js) melts it into the HDRI's horizon colour with distance. Static, seeded (the same hills on every farm shard).
//   horizonHeight(x, z, o) → studs (pure)   ·   landUse(x, z, o) → [r, g, b] 0–1 (pure)   ·   createHorizon(T, {maps, o}) → {mesh, report}
import {macroNoise} from './meadow.js';
export const HORIZON = {r0: 3600, r1: 17000, rise: 1800, seed: 5, hills: [[2600, 260], [1100, 90], [420, 22]], ridge: {r: 11500, w: 3800, h: 620}, rings: 72, seg: 720, tile: 90,
  fields: ['#7f9a4a', '#97a856', '#b4ad68', '#6f8c3f'], forest: '#3c5a2a', forestCut: .56, fieldScale: 700};
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function horizonHeight(x, z, o = HORIZON) { const r = Math.hypot(x, z); let h = 0;
  o.hills.forEach(([sc, amp], i) => { h += amp * (macroNoise(x + 9e3 + i * 1777 + o.seed * 131, z - 5e3 - i * 911, sc) - .3); });
  h += o.ridge.h * Math.exp(-(((r - o.ridge.r) / o.ridge.w) ** 2)) * (.55 + .9 * macroNoise(x * .5 + 3e3, z * .5, 5000));
  return Math.max(0, h) * sm(o.r0, o.r0 + o.rise, r) - 1.5; }   // 1.5 studs under the meadow where flat (the meadow disc wins; no z-fight)
const hex = c => [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255];
export function landUse(x, z, o = HORIZON) { const f = macroNoise(x - 4e3, z + 2e3, o.fieldScale * 3); if (f > o.forestCut) return hex(o.forest);
  const cell = macroNoise(Math.floor(x / o.fieldScale) * 97.3, Math.floor(z / (o.fieldScale * .6)) * 53.1, 1.5); return hex(o.fields[Math.min(o.fields.length - 1, Math.floor(cell * o.fields.length))]); }
export function createHorizon(T, {maps = null, o = HORIZON} = {}) {
  const NR = o.rings, NA = o.seg, pos = new Float32Array((NR + 1) * NA * 3), col = new Float32Array((NR + 1) * NA * 3), uv = new Float32Array((NR + 1) * NA * 2), idx = [];
  for (let i = 0; i <= NR; i++) { const t = i / NR, r = o.r0 + (o.r1 - o.r0) * t * t; for (let j = 0; j < NA; j++) { const a = j / NA * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, k = i * NA + j;
      pos.set([x, horizonHeight(x, z, o), z], k * 3); col.set(landUse(x, z, o), k * 3); uv.set([x / o.tile, z / o.tile], k * 2); } }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + (j + 1) % NA, c = a + NA, d = b + NA; idx.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const rep = t => { if (!t) return null; const c = t.clone(); c.wrapS = c.wrapT = T.RepeatWrapping; c.needsUpdate = true; return c; };
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({map: rep(maps?.albedo), color: '#ffffff', vertexColors: true, roughness: 1, metalness: 0})); mesh.name = 'horizon'; mesh.frustumCulled = false; mesh.receiveShadow = false; mesh.castShadow = false;
  return {mesh, report: {r0: o.r0, r1: o.r1, ridge: o.ridge, tris: idx.length / 3, maps: !!maps?.albedo}};
}
