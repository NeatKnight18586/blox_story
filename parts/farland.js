// parts/farland.js — HOOK PREVIS FAR LAND (THE LAST FLOOR, PICTURE_LOCK row 3 "the landscape tiny and hazy far below"; owner 2026-12-10: "a REAL distant
// landscape, no flat grey strips, no flat olive plain edge"). Opt-in (engine/fixtures/lastfloor/hookworld.js `&land=1`), additive to the HW2 / HW3 world:
//   (1) a FIELD PATCHWORK ring (r0 → r1 studs from the stalk), a hair above the meadow disc: the meadow's CC0 ground maps × the far horizon's own land-use colours
//       (parts/horizon.js landUse: field greens / straw, dark forest floor) on a fine polar grid, so the plain reads as fields instead of the ONE olive tint the
//       meadow disc interpolates between its centre and its rim; it follows the horizon's hills where they rise (horizonHeight) and fades in over its inner band;
//   (2) FOREST + HEDGEROW CARDS: real CC0 Poly Haven tree models (assets/realism.json models slots, the farm cache) baked ONCE into impostor cards by the existing
//       city kit (parts/city/trees.js bakeImpostors + treeField: lit camera-facing cards), in the land-use forest cells and along some field edges, real tree height.
// Everything takes the ONE aerial haze (engine/aerial.js) and the one sun: no light, grade or colour of its own. Seeded, static (the same land on every shard).
//   farTreePoints(o) → [{x, y, z, kind, h, r}] (pure)   ·   fieldColour(x, z) → [r, g, b] (pure)   ·   createFarLand(T, {maps, field, kinds}) → {group, ring, trees, report}
import {macroNoise} from './meadow.js';
import {HORIZON, horizonHeight, landUse} from './horizon.js';

export const FARLAND = {
  r0: 1300, r1: 7200, fade: 650, rings: 110, seg: 1100, lift: .35, tile: 90,   // the ring: inner fade band (studs), polar grid, tile = the horizon's (seamless with it)
  trees: {r0: 1500, r1: 11000, forestStep: 44, hedgeStep: 30, hedgeShare: .42, h: [55, 95], jitter: .45, seed: 7},
  // tree models, in order of preference (the first ones the cache has are used; none at all = a hard FAIL naming the slots, never a stand-in)
  models: ['city_tree_fir', 'city_tree_pine', 'city_tree'],
};
const fract = v => v - Math.floor(v), h2 = (x, z, s) => fract(Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453);
const isForest = (x, z, H = HORIZON) => macroNoise(x - 4e3, z + 2e3, H.fieldScale * 3) > H.forestCut;   // the same test as horizon.js landUse
export const fieldColour = (x, z, H = HORIZON) => landUse(x, z, H);
export const groundY = (x, z, H = HORIZON) => Math.max(0, horizonHeight(x, z, H));
// the trees: a jittered grid inside the forest cells (dense) + jittered rows along a share of the field-cell edges (hedgerows); kinds alternate by a hash
export function farTreePoints(o = FARLAND, H = HORIZON, kinds = ['a']) {
  const t = o.trees, out = [], R2 = r => r >= t.r0 && r <= t.r1, put = (x, z, s) => { const k = kinds[Math.floor(h2(x, z, s + 3) * kinds.length) % kinds.length];
    out.push({x, y: groundY(x, z, H) - .5, z, kind: k, h: t.h[0] + (t.h[1] - t.h[0]) * h2(x, z, s + 1), r: h2(x, z, s + 2) * 6.283}); };
  const F = t.forestStep;
  for (let gx = -t.r1; gx <= t.r1; gx += F) for (let gz = -t.r1; gz <= t.r1; gz += F) {
    const x = gx + (h2(gx, gz, t.seed) - .5) * F * 2 * t.jitter, z = gz + (h2(gz, gx, t.seed) - .5) * F * 2 * t.jitter, r = Math.hypot(x, z);
    if (R2(r) && isForest(x, z, H)) put(x, z, t.seed); }
  // hedgerows: the land-use field cells are fieldScale × 0.6 fieldScale (horizon.js); a share of their edges carry a tree row (never inside a forest)
  const cx = H.fieldScale, cz = H.fieldScale * .6;
  for (let i = Math.floor(-t.r1 / cx); i <= Math.ceil(t.r1 / cx); i++) for (let j = Math.floor(-t.r1 / cz); j <= Math.ceil(t.r1 / cz); j++) {
    const edges = [[i * cx, j * cz, cx, 0], [i * cx, j * cz, 0, cz]];
    edges.forEach(([x0, z0, dx, dz], e) => { if (h2(i, j, 11 + e) > t.hedgeShare) return; const L = Math.hypot(dx, dz), n = Math.floor(L / t.hedgeStep);
      for (let k = 0; k < n; k++) { const f = (k + .5) / n, x = x0 + dx * f + (h2(i * 31 + k, j, 5 + e) - .5) * 8, z = z0 + dz * f + (h2(i, j * 17 + k, 6 + e) - .5) * 8, r = Math.hypot(x, z);
        if (R2(r) && !isForest(x, z, H)) put(x, z, t.seed + 13); } }); }
  return out;
}
// the render part. maps = the meadow's CC0 ground maps {albedo}; trees = {species, atlases, treeField} from parts/city/trees.js (baked by the caller), or null
export function createFarLand(T, {maps = null, trees = null, o = FARLAND, H = HORIZON} = {}) {
  const group = new T.Group(); group.name = 'farland';
  const NR = o.rings, NA = o.seg, n = (NR + 1) * NA, pos = new Float32Array(n * 3), col = new Float32Array(n * 4), uv = new Float32Array(n * 2), idx = [];
  for (let i = 0; i <= NR; i++) { const t = i / NR, r = o.r0 + (o.r1 - o.r0) * t * t; for (let j = 0; j < NA; j++) { const a = j / NA * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, k = i * NA + j;
    const c = fieldColour(x, z, H), al = Math.min(1, Math.max(0, (r - o.r0) / o.fade)); pos.set([x, groundY(x, z, H) + o.lift, z], k * 3); col.set([c[0], c[1], c[2], al * al * (3 - 2 * al)], k * 4); uv.set([x / o.tile, z / o.tile], k * 2); } }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + (j + 1) % NA, c = a + NA, d = b + NA; idx.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 4)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const rep = t => { if (!t) return null; const c = t.clone(); c.wrapS = c.wrapT = T.RepeatWrapping; c.needsUpdate = true; return c; };
  const ring = new T.Mesh(g, new T.MeshStandardMaterial({map: rep(maps?.albedo), color: '#ffffff', vertexColors: true, transparent: true, depthWrite: true, roughness: 1, metalness: 0}));
  ring.name = 'farland-fields'; ring.receiveShadow = false; ring.castShadow = false; ring.frustumCulled = false; group.add(ring);
  let field = null, pts = [];
  if (trees) { const kinds = Object.keys(trees.species); pts = farTreePoints(o, H, kinds); field = trees.treeField(pts, {species: trees.species, atlases: trees.atlases, near: 0, band: 0, cell: 2200, name: 'farland-trees', maxNear: 1, nearBudget: 0});
    field.group.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; if (/^tree3d_/.test(m.name)) m.visible = false; } }); group.add(field.group); }
  return {group, ring, trees: field, report: {r0: o.r0, r1: o.r1, tris: idx.length / 3, maps: !!maps?.albedo, trees: pts.length, cards: field?.stats?.cards ?? 0, kinds: trees ? Object.fromEntries(Object.entries(trees.species).map(([k, s]) => [k, s.source ?? null])) : null}};
}
