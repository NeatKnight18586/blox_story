// parts/meadow.js — a meadow ground for a look-dev set (RIG-3, THE LAST FLOOR): a wide ground disc (CC0 grass maps, tinted meadow green, a seeded macro
// tint so it never reads as one flat colour), instanced grass clumps (crossed blade cards) + wildflowers, a DENSE patch where the hero stands
// (`patch(center, r)`), and plain house stand-ins (box + gabled roof, 16–26 studs) for SCALE at the base of a big prop (`placeHouses(r)`).
// Static (nothing moves in t), seeded: the same seed gives the same meadow on every farm shard.
//   createMeadow(T, {maps, seed}) → {group, report, houses, placeHouses(r, opts), patch(center, r)}
// HOOK-WORLD `look: 'real'` (opt-in, W-GRASS; the RIG-3 look above stays the default): the procedural blade cards (the dark spikes) and the round flowers (the
// yellow balls) are not drawn; grass = a CC0 Poly Haven glTF grass clump (`clump: {geometry, material}`, merged by the fixture) instanced with colour variation
// (hue / value per instance, the model's own alpha-tipped blades), placed densest round each `patch(center, r)` call (several patches allowed: `patches`) and
// thinning outward, capped by a triangle budget; the ground keeps the CC0 maps with a wider green macro variation. `exclude(x, z)` → true = no grass (the mud).
export const MEADOW_REAL = {tint: '#ffffff', macro: [['#6f8f45', .0], ['#86a452', .45], ['#9aa860', .75], ['#a7a46a', 1]], macroScale: 650, triBudget: 4.5e6, clumpH: [.5, 1.15], hsl: [.2, .05, .38, .1, .42, .14]};
export const MEADOW = {
  seed: 11, radius: 7000, seg: 96, tile: 14, tint: '#e4eccf', macro: [['#8faa5c', .0], ['#a9bf6a', .5], ['#bcb874', .85]], macroScale: 900,
  clumps: 26000, clumpR: [60, 2600], clumpH: [.6, 1.3], blade: {tex: 256, n: 26},
  patchN: 2600, flowers: 900, patchFlowers: 420, flowerCols: ['#f4f1e6', '#f2cf4a', '#b48fd6', '#e9a3b8'],
  houses: {n: 9, w: [16, 26], wall: ['#d9cdb4', '#cbb994', '#bfae8e', '#e2d6bd'], roof: ['#7a3b2c', '#5a4a3a', '#6b3a30'], spread: 1.9},
};
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// value noise for the macro tint (pure)
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function macroNoise(x, z, sc) { let a = 0, w = .5; for (let o = 0; o < 4; o++) { const X = x / sc, Z = z / sc, i = Math.floor(X), j = Math.floor(Z), u = X - i, v = Z - j, f = t => t * t * (3 - 2 * t);
  const n = (1 - f(u)) * (1 - f(v)) * hash(i, j) + f(u) * (1 - f(v)) * hash(i + 1, j) + (1 - f(u)) * f(v) * hash(i, j + 1) + f(u) * f(v) * hash(i + 1, j + 1); a += w * n; w *= .5; sc *= .5; } return a / .9375; }

function bladeTexture(T, o) { const c = document.createElement('canvas'); c.width = c.height = o.tex; const x = c.getContext('2d'), R = rng(5), S = o.tex;
  for (let i = 0; i < o.n; i++) { const bx = S * (.12 + .76 * R()), h = S * (.45 + .53 * R()), lean = (R() - .5) * S * .3, w = S * (.018 + .02 * R()), g = 90 + 70 * R();
    x.fillStyle = `rgb(${Math.round(g * .55)},${Math.round(g)},${Math.round(g * .35)})`; x.beginPath(); x.moveTo(bx - w, S); x.quadraticCurveTo(bx - w * .5 + lean * .4, S - h * .6, bx + lean, S - h); x.quadraticCurveTo(bx + w * .5 + lean * .4, S - h * .6, bx + w, S); x.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
const upNormals = (m, tag) => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);'); }; m.customProgramCacheKey = () => tag; return m; };

export function createMeadow(T, {maps = null, seed = MEADOW.seed, o = MEADOW, look = null, clump = null, exclude = null, real = null} = {}) {
  if (look === 'real') return createRealMeadow(T, {maps, seed, o: {...o, ...MEADOW_REAL, ...(real ?? {})}, clump, exclude});   // real: opt-in overrides (HOOK-WORLD-2: triBudget)
  const group = new T.Group(); group.name = 'meadow'; const report = {seed, clumps: o.clumps};
  // the ground disc: CC0 maps repeated every `tile` studs + a seeded macro tint (vertex colours)
  const g = new T.CircleGeometry(o.radius, o.seg * 2, 0, Math.PI * 2); g.rotateX(-Math.PI / 2); const P = g.attributes.position, col = new Float32Array(P.count * 3), uv = g.attributes.uv, cs = o.macro.map(([c, k]) => [new T.Color(c), k]), tmp = new T.Color();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), n = macroNoise(x + 1e4, z - 3e3, o.macroScale); let k = 0; while (k < cs.length - 1 && n > cs[k + 1][1]) k++; const a = cs[k], b = cs[Math.min(k + 1, cs.length - 1)], t = b === a ? 0 : Math.min(1, (n - a[1]) / (b[1] - a[1]));
    tmp.copy(a[0]).lerp(b[0], t); col.set([tmp.r, tmp.g, tmp.b], i * 3); uv.setXY(i, x / o.tile, z / o.tile); }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  const rep = t => { if (!t) return null; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  const gm = new T.MeshStandardMaterial({map: rep(maps?.albedo), normalMap: rep(maps?.normal), roughnessMap: rep(maps?.rough), color: o.tint, vertexColors: true, roughness: 1, metalness: 0});
  const ground = new T.Mesh(g, gm); ground.name = 'ground'; ground.receiveShadow = true; group.add(ground);
  // grass clumps: 3 crossed blade cards, normals up (lit like the ground they grow from), alpha-tested
  const tex = bladeTexture(T, o.blade), bm = upNormals(new T.MeshStandardMaterial({map: tex, alphaTest: .45, side: T.DoubleSide, roughness: 1, metalness: 0, color: '#e6f0c8'}), 'meadow-up');
  const card = new T.PlaneGeometry(1, 1).translate(0, .5, 0), parts = [0, 60, 120].map(a => card.clone().rotateY(a * Math.PI / 180)), cg = mergeGeos(T, parts);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), sv = new T.Vector3(), pv = new T.Vector3(), gc = new T.Color();
  const scatter = (im, N, R, place) => { for (let i = 0; i < N; i++) { const [x, z, h] = place(R); q.setFromAxisAngle(Y, R() * Math.PI * 2); sv.set(h * (.9 + .5 * R()), h, h * (.9 + .5 * R())); pv.set(x, 0, z); im.setMatrixAt(i, m4.compose(pv, q, sv));
    const n = macroNoise(x + 1e4, z - 3e3, o.macroScale); gc.setHSL(.19 + .05 * n + .02 * R(), .32 + .1 * R(), .5 + .12 * R()); im.setColorAt(i, gc); } im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; };
  const ring = (R, r0, r1, h0, h1) => { const a = R() * Math.PI * 2, r = Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0)); return [Math.cos(a) * r, Math.sin(a) * r, h0 + (h1 - h0) * R()]; };
  const clumps = new T.InstancedMesh(cg, bm, o.clumps); clumps.name = 'grass'; clumps.frustumCulled = false; clumps.receiveShadow = true; group.add(clumps);
  scatter(clumps, o.clumps, rng(seed), R => ring(R, o.clumpR[0], o.clumpR[1], o.clumpH[0] * 1.5, o.clumpH[1] * 2));
  const flowerG = new T.IcosahedronGeometry(.13, 1), fm = new T.MeshStandardMaterial({roughness: .8, metalness: 0}), flowers = new T.InstancedMesh(flowerG, fm, o.flowers + o.patchFlowers); flowers.name = 'flowers'; flowers.frustumCulled = false; group.add(flowers);
  const placeFlowers = (R, i0, N, place) => { const fc = new T.Color(); for (let i = 0; i < N; i++) { const [x, z] = place(R); pv.set(x, .5 + .5 * R(), z); sv.setScalar(.7 + .7 * R()); flowers.setMatrixAt(i0 + i, m4.compose(pv, q.identity(), sv)); flowers.setColorAt(i0 + i, fc.set(o.flowerCols[Math.floor(R() * o.flowerCols.length)])); }
    flowers.instanceMatrix.needsUpdate = true; flowers.instanceColor.needsUpdate = true; };
  placeFlowers(rng(seed + 3), 0, o.flowers, R => ring(R, o.clumpR[0], 900, 0, 0)); placeFlowers(rng(seed + 4), o.flowers, o.patchFlowers, () => [0, -1e5]);
  // the dense patch where the hero stands (re-placed on call; deterministic for a given centre)
  const patchIM = new T.InstancedMesh(cg, bm, o.patchN); patchIM.name = 'grass-patch'; patchIM.frustumCulled = false; patchIM.receiveShadow = true; patchIM.count = 0; group.add(patchIM); let patchKey = null;
  function patch(center, r = 60) { const k = [center.x, center.z, r].map(v => v.toFixed(2)).join(); if (k === patchKey) return; patchKey = k; patchIM.count = o.patchN;
    scatter(patchIM, o.patchN, rng(seed + 7), R => { const a = R() * Math.PI * 2, d = r * Math.sqrt(R()); return [center.x + Math.cos(a) * d, center.z + Math.sin(a) * d, o.clumpH[0] * (1 - .4 * d / r) + (o.clumpH[1] - o.clumpH[0]) * R()]; });
    placeFlowers(rng(seed + 8), o.flowers, o.patchFlowers, R => { const a = R() * Math.PI * 2, d = r * Math.sqrt(R()); return [center.x + Math.cos(a) * d, center.z + Math.sin(a) * d]; }); report.patch = {center: [+center.x.toFixed(1), +center.z.toFixed(1)], r}; }
  // the house stand-ins: plain box + gabled roof, cream walls, a dark door; on a ring outside radius r (the stalk's flare), seeded angles
  const houses = [];
  function placeHouses(r, {avoidAz = null, avoidW = 18} = {}) { for (const h of houses) group.remove(h); houses.length = 0; const H = o.houses, R = rng(seed + 21);
    for (let i = 0; i < H.n; i++) { let az = (i + .3 * R()) / H.n * 360; if (avoidAz != null) { const d = ((az - avoidAz) % 360 + 540) % 360 - 180; if (Math.abs(d) < avoidW) az += Math.sign(d || 1) * avoidW; }
      const w = H.w[0] + (H.w[1] - H.w[0]) * R(), dpt = w * (.7 + .25 * R()), wallH = w * (.5 + .12 * R()), roofH = w * (.35 + .1 * R()), d = r * (1 + (H.spread - 1) * R());
      const hg = new T.Group(); hg.name = 'house' + i; const wall = new T.MeshStandardMaterial({color: H.wall[i % H.wall.length], roughness: .9, metalness: 0}), roof = new T.MeshStandardMaterial({color: H.roof[i % H.roof.length], roughness: .85, metalness: 0});
      const box = new T.Mesh(new T.BoxGeometry(w, wallH, dpt), wall); box.position.y = wallH / 2; hg.add(box);
      const sh = new T.Shape(); sh.moveTo(-w / 2 - 1, 0); sh.lineTo(0, roofH); sh.lineTo(w / 2 + 1, 0); sh.closePath(); const rg = new T.ExtrudeGeometry(sh, {depth: dpt + 2, bevelEnabled: false}); rg.translate(0, wallH, -dpt / 2 - 1); hg.add(new T.Mesh(rg, roof));
      const door = new T.Mesh(new T.BoxGeometry(w * .16, wallH * .55, .4), new T.MeshStandardMaterial({color: '#3b2a1d', roughness: .9})); door.position.set(0, wallH * .275, dpt / 2 + .1); hg.add(door);
      for (const s of [-1, 1]) { const win = new T.Mesh(new T.BoxGeometry(w * .14, w * .12, .4), new T.MeshStandardMaterial({color: '#2b3440', roughness: .4})); win.position.set(s * w * .3, wallH * .6, dpt / 2 + .1); hg.add(win); }
      const a = az * Math.PI / 180; hg.position.set(Math.sin(a) * d, 0, Math.cos(a) * d); hg.rotation.y = a + Math.PI + (R() - .5) * .6;
      hg.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); group.add(hg); houses.push(hg); }
    report.houses = houses.length; report.houseRing = +r.toFixed(1); return houses; }
  return {group, report, houses, placeHouses, patch};
}
// ---- the 'real' look (HOOK-WORLD): CC0 ground + CC0 glTF grass clumps, no blade cards, no flowers -------------------------------------------------
function createRealMeadow(T, {maps, seed, o, clump, exclude}) {
  if (!clump?.geometry) throw new Error('meadow real: CC0 grass clump missing (assets/realism.json models slot lastfloor_grass)');
  const group = new T.Group(); group.name = 'meadow'; const report = {seed, look: 'real'};
  const g = new T.CircleGeometry(o.radius, o.seg * 2, 0, Math.PI * 2); g.rotateX(-Math.PI / 2); const P = g.attributes.position, col = new Float32Array(P.count * 3), uv = g.attributes.uv, cs = o.macro.map(([c, k]) => [new T.Color(c), k]), tmp = new T.Color();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), n = macroNoise(x + 1e4, z - 3e3, o.macroScale); let k = 0; while (k < cs.length - 1 && n > cs[k + 1][1]) k++; const a = cs[k], b = cs[Math.min(k + 1, cs.length - 1)], t = b === a ? 0 : Math.min(1, (n - a[1]) / (b[1] - a[1]));
    tmp.copy(a[0]).lerp(b[0], t); col.set([tmp.r, tmp.g, tmp.b], i * 3); uv.setXY(i, x / o.tile, z / o.tile); }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  const rep = t => { if (!t) return null; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  const ground = new T.Mesh(g, new T.MeshStandardMaterial({map: rep(maps?.albedo), normalMap: rep(maps?.normal), roughnessMap: rep(maps?.rough), color: o.tint, vertexColors: true, roughness: 1, metalness: 0}));
  ground.name = 'ground'; ground.receiveShadow = true; group.add(ground);
  const cg = clump.geometry; cg.computeBoundingBox(); const bb = cg.boundingBox, h0 = Math.max(1e-3, bb.max.y - bb.min.y), tris = (cg.index ? cg.index.count : cg.attributes.position.count) / 3;
  const N = Math.max(1, Math.floor(o.triBudget / tris)), mat = clump.material.clone(); mat.side = T.DoubleSide; upNormals(mat, 'meadow-real-up');
  const im = new T.InstancedMesh(cg, mat, N); im.name = 'grass'; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = false; im.count = 0; group.add(im);
  report.clump = {tris, height: +h0.toFixed(3), budget: o.triBudget, maxInstances: N};
  const m4 = new T.Matrix4(), q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), sv = new T.Vector3(), pv = new T.Vector3(), gc = new T.Color(), H = o.hsl;
  // patches: [{center, r, share}] → instances split by share; inside a patch the density falls with distance (r·√u^1.6), every clump a pure function of the seed
  function patch(center, r = 60, more = [], avoid = []) { const list = [{center, r, share: 1}, ...more], tot = list.reduce((a, p) => a + p.share, 0); let i = 0, tries = 0; const R = rng(seed + 7);
    for (const p of list) { const n = Math.floor(N * p.share / tot);
      for (let k = 0; k < n && tries < N * 6; tries++) { const a = R() * Math.PI * 2, d = p.r * Math.pow(R(), .8), x = p.center.x + Math.cos(a) * d, z = p.center.z + Math.sin(a) * d;
        if ((exclude && exclude(x, z)) || avoid.some(a => Math.hypot(x - a.x, z - a.z) < a.r)) continue; const low = avoid.find(a => a.low && Math.hypot(x - a.x, z - a.z) < a.low), hh = (o.clumpH[0] + (o.clumpH[1] - o.clumpH[0]) * R()) / h0 * (low ? low.lowK ?? .4 : 1) * (p.k ?? 1);   // lowK (opt-in): the lawn factor   // p.k (opt-in, HOOK-WORLD-2): bigger clumps in that patch   // short lawn right round the feet (avoid[].low)
        q.setFromAxisAngle(Y, R() * Math.PI * 2); sv.set(hh * (.8 + .5 * R()), hh, hh * (.8 + .5 * R())); pv.set(x, 0, z); im.setMatrixAt(i, m4.compose(pv, q, sv));
        const nn = macroNoise(x + 1e4, z - 3e3, o.macroScale); gc.setHSL(H[0] + H[1] * (nn - .5) + .02 * (R() - .5), H[2] + H[3] * R(), H[4] + H[5] * R()); im.setColorAt(i, gc); i++; k++; } }
    im.count = i; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; report.patch = {list: list.map(p => ({c: [+p.center.x.toFixed(1), +p.center.z.toFixed(1)], r: p.r})), instances: i}; }
  return {group, report, houses: [], placeHouses: () => [], patch, grass: im};
}
function mergeGeos(T, gs) { let n = 0; for (const g of gs) n += g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), I = []; let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2); for (const i of g.index.array) I.push(i + o); o += g.attributes.position.count; }
  const m = new T.BufferGeometry(); m.setAttribute('position', new T.BufferAttribute(P, 3)); m.setAttribute('normal', new T.BufferAttribute(N, 3)); m.setAttribute('uv', new T.BufferAttribute(U, 2)); m.setIndex(I); return m; }
