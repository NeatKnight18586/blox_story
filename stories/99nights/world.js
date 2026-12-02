// stories/99nights/world.js — "99 Nights" (E2, format 8, look v3) sets + props. Data only (RULEBOOK freeze: episode assets are allowed). Town is NEVER built.
// Five sets on one terrain, each on a flat pad at y 0 (except the cliff plateau), far enough apart that fog hides the others:
//   CAMP  (0, 0)      deep-forest clearing: 9 tents in a loose ring (r 16), central fire + 4 tent fires, flat ground r 30 (a 22-stud creature fits at the firelight edge, r ~ 11-14)
//   TREE  (170, 0)    the MISSING-flyer tree on a dirt trail (the trail runs along z, the tree stands at its side)
//   CLIFF (340, 0)    plateau y 26 over the forest valley (south, +z); ONE big orange glow far in the valley (the cave fire)
//   WAVE  valley x 250..430, z 40..250: 36 small fires; setState('wave', {t0}) → they go out in sequence (out.at = t0 + WAVE_OUT[i])
//   CAVE  (-260, 0)   rock dome r 25, mouth facing +z (12 wide), bonfire taller than a house at the centre, ring of 10 kid spots r 9
// fx3 campfires are spec data: this module exports FX3 (entries to spread into spec.fx3) next to the geometry they belong to.
// Props: PROPS (builders → {group, update?, setNight?}) are exported and also laid out on a lineup pad (PROPS_AT) for the props sheet. Palette natural; NO red anywhere
// (red = the Deer's hunting eyes only). Text only where the lock asks: tally board (NIGHT n) and the MISSING flyers.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {groundFog} from '../../parts/sets4/props7.js';

export const SETS = {camp: [0, 0], tree: [170, 0], cliff: [340, 0], cave: [-260, 0], props: [-130, 300]};
export const CAMP_R = 30, TENT_R = 16, CLIFF_Y = 26, CAVE_R = 22;
export const TREE_LANTERN = [SETS.tree[0] + 2.0, SETS.tree[1] + 3.2];
export const GLOW_FAR = [395, 2, 330];       // the ONE big distant glow (the cave fire seen from the cliff); its faint twin hides behind the camp treeline
export const GLOW_CAMP = [-30, 8, -170];
export const PROPS_AT = [-130, 0, 300];
const D2R = Math.PI / 180, hash = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7 + 13.13) * 43758.5453; return x - Math.floor(x); };
const smooth = u => (u = Math.min(1, Math.max(0, u)), u * u * (3 - 2 * u));

// ---- data (pure; used by the world and by the fixtures) ----------------------------------------------------------------------------------------------
// 9 tents on a loose ring round the camp fire (angle°, radius, colourway, yaw offset); tents face the fire. Tent 2 (index) has the wind-blown flap.
export const TENTS = Array.from({length: 9}, (_, i) => { const a = (i * 40 + 12 + (hash(i, 3) - .5) * 14) * D2R, r = TENT_R + (hash(i, 5) - .5) * 4;
  return {i, x: +(Math.sin(a) * r).toFixed(2), z: +(Math.cos(a) * r).toFixed(2), yaw: +(Math.atan2(Math.cos(a), -Math.sin(a)) / D2R + (hash(i, 7) - .5) * 14).toFixed(1), colour: ['sage', 'rust', 'sand'][i % 3], windy: [1, 2, 3].includes(i)} });   // row 15 (director): tents 1–3 (side by side) all have open, moving flaps
// E11 cave half-circle (director, rows 28–31): 9 log seats on an open arc between the bonfire and the mouth, the open side toward the mouth (+z);
// previs.js seats the kids on these slots (arc ±95°, centre-to-centre ≥ 3.6 studs)
export const arcSlots = (c, open, r, n) => Array.from({length: n}, (_, k) => { const a = (open + 180 - 95 + (n > 1 ? 190 * k / (n - 1) : 95)) * D2R; return {x: +(c[0] + Math.sin(a) * r).toFixed(3), z: +(c[2] + Math.cos(a) * r).toFixed(3), a: a / D2R}; });
export const CAVE_ARC = {c: [-260, 0, 13.5], open: 0, r: 8.5, n: 9};
// row 38 (director): the kids walk out of the trees on a CLEAR path toward the camp (no trees within 3.5 studs of it)
export const EDGE_PATH = [[-23, 54], [-14, 24]];
const nearPath = (x, z, w = 3.5) => { const [[ax, az], [bx, bz]] = EDGE_PATH, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t) < w; };
export const TENT_FIRES = [0, 2, 4, 6].map(k => { const t = TENTS[k], a = Math.atan2(t.x, t.z), r = Math.hypot(t.x, t.z) - 4.6; return [+(Math.sin(a) * r).toFixed(2), .04, +(Math.cos(a) * r).toFixed(2)]; });
export const FX3 = {
  camp: [{kind: 'campfire', id: 'campfire', at: [0, .04, 0], seed: 3, logs: true}, ...TENT_FIRES.map((at, i) => ({kind: 'campfire', id: 'tentfire' + i, at, scale: .45, seed: 11 + i}))],
  tree: [{kind: 'orb', id: 'treeLantern', at: [TREE_LANTERN[0], .9, TREE_LANTERN[1]], r: .22, color: '#ffb04a', hdr: 3, lightI: 2.6, range: 9}],
  cave: [{kind: 'campfire', id: 'bonfire', at: [SETS.cave[0], .04, SETS.cave[1]], scale: 8.5, seed: 7, logs: true, light: {i: .65, range: 10}}],   // flame 11.5 studs + sparks = taller than a house; range 5.2·√8.5 = 15 → walls via the glow props
};
export const KID_SPOTS = n => Array.from({length: n}, (_, i) => { const a = i / n * 2 * Math.PI; return [+(SETS.cave[0] + Math.sin(a) * 9).toFixed(2), 0, +(SETS.cave[1] + Math.cos(a) * 9).toFixed(2)]; });
// wave: 36 fires across the valley forest, going out in a sweep from the north-west to the south-east (seconds after t0; + jitter)
const WAVE_BOX = [270, 410, 45, 175];
export const WAVE_FIRES = Array.from({length: 36}, (_, i) => { const x = WAVE_BOX[0] + hash(i, 11) * (WAVE_BOX[1] - WAVE_BOX[0]), z = WAVE_BOX[2] + hash(i, 13) * (WAVE_BOX[3] - WAVE_BOX[2]);
  return {x: +x.toFixed(1), z: +z.toFixed(1), out: +(((x - WAVE_BOX[0]) / 140 * .6 + (z - WAVE_BOX[2]) / 130 * .4) * 3.4 + hash(i, 17) * .35).toFixed(2), size: .8 + hash(i, 19) * .5}; });
export const WAVE_OUT = WAVE_FIRES.map(f => f.out);

// ---- canvas helpers (browser only; the world is built in the renderer page) -------------------------------------------------------------------------
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctex = (c, aniso = 4) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t; };
let dotT = null; const dotTex = () => dotT ??= (() => { const c = canvas(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return ctex(c, 1); })();
let flT = null; const flameTex = () => flT ??= (() => { const c = canvas(64, 128), g = c.getContext('2d'), im = g.createImageData(64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const u = (x + .5) / 32 - 1, v = 1 - (y + .5) / 128, half = .9 * Math.pow(Math.sin(Math.PI * Math.min(1, v * .92 + .04)), .8) * (1 - v * .55), r = Math.abs(u) / Math.max(.02, half), a = r >= 1 ? 0 : Math.pow(1 - r, .9) * Math.min(1, v * 6) * (1 - Math.max(0, (v - .7) / .3) * .6) * (.75 + .25 * hash(x * 3 + y, 4)), i = (y * 64 + x) * 4; im.data[i] = 255; im.data[i + 1] = Math.round(255 * (.3 + .38 * (1 - v))); im.data[i + 2] = 20; im.data[i + 3] = Math.round(255 * a); } g.putImageData(im, 0, 0); const t = ctex(c, 1); t.colorSpace = T.NoColorSpace; return t; })();
const desat = (hex, k = .7) => { const c = new T.Color(hex), h = {}; c.getHSL(h); return '#' + c.setHSL(h.h, h.s * k, h.l).getHexString(); };   // PREVIS fix: −30 % saturation (cave ceiling)
const live = g => { g.traverse(o => { o.userData.live = true; }); return g; };

import {createFx3} from '../../engine/fx3.js';

// FARM CC0 (director 2026-12-02): when the farm asset cache exists (renders/cache/assets/manifest.json, assets/realism.json slots), the forest floor,
// bark and rock materials take real Poly Haven CC0 maps (albedo + normal + roughness) instead of the procedural patterns; locally (no cache) nothing changes.
let CC0 = null;
export async function preload(base) {
  try { const r = await fetch(new URL('renders/cache/assets/manifest.json', base)); if (!r.ok) return; const man = await r.json(), L = new T.TextureLoader();
    const load = async slot => { const e = man.materials?.[slot]; if (!e?.maps) return null; const out = {};
      for (const k of ['albedo', 'normal', 'rough']) { const f = e.maps[k]; if (!f) continue; const t = await L.loadAsync(new URL(`renders/cache/assets/${e.id}/${f}`, base).href); t.wrapS = t.wrapT = T.RepeatWrapping; if (k === 'albedo') t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; out[k] = t; }
      return out.albedo ? {...out, id: e.id} : null; };
    CC0 = {floor: await load('city_forest'), bark: await load('bark'), rock: await load('city_cliff')};
    console.log('99nights CC0 ' + JSON.stringify(Object.fromEntries(Object.entries(CC0).map(([k, v]) => [k, v?.id ?? null])))); } catch (e) { console.log('99nights CC0 none: ' + e.message); } }
const CC0_OF = {mud: 'floor', grass: 'floor', moss: 'floor', bark: 'bark', rock: 'rock'}, CC0_TINT = {floor: '#9c9886', bark: '#a39282', rock: '#aaa7a2'};
function applyCC0(scene) { if (!CC0) return; const seen = new Set();
  scene.traverse(o => { if (!o.isMesh && !o.isInstancedMesh) return; for (const m of [].concat(o.material ?? [])) { if (!m || seen.has(m) || !m.isMeshStandardMaterial) continue; seen.add(m);
    const slot = CC0_OF[m.userData?.pattern], c = slot && CC0[slot]; if (!c) continue; m.map = c.albedo; if (c.normal) m.normalMap = c.normal; if (c.rough) { m.roughnessMap = c.rough; m.roughness = 1; } m.color.set(CC0_TINT[slot]); m.userData.cc0 = c.id; m.needsUpdate = true; } }); }

export function build(scene, {P, B, A, M, PR, TR, BI, V, W, look, spec}) {
  const state = {wave: null, night: 10, glowCamp: 1}, anchors = {}, movers = [], R = B.rng(99);
  const std = (pattern, color, o = {}) => M.std(pattern, color, {hero: false, ...o});
  const rockM = std('rock', '#5e5a55'), mudM = std('mud', '#3d3126'), barkM = std('bark', '#6a5038'), barkDk = std('bark', '#4a3826'), cutM = std('plastic', '#b79a6c');
  const add = (g, x, y, z, ry = 0) => { g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };
  const mesh = (geo, mat, name, cast = true) => { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; if (name) m.name = name; return m; };
  const merge = (list) => { const g = mergeGeometries(list.map(x => { const n = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); if (!n.attributes.uv) n.setAttribute('uv', new T.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); return n; }), false); return g; };
  // ---- terrain: flat pads per set, the cliff plateau, the valley forest below it -------------------------------------------------------------------
  const [cx, cz] = SETS.camp, [tx, tz] = SETS.tree, [kx, kz] = SETS.cliff, [vx, vz] = SETS.cave, [px, , pz] = [SETS.props[0], 0, SETS.props[1]];
  const controls = [{type: 'noise', amp: 1.1, scale: 38, octaves: 3},
    {type: 'pad', x0: cx - CAMP_R, x1: cx + CAMP_R, z0: cz - CAMP_R, z1: cz + CAMP_R, y: 0, blend: 14},
    {type: 'pad', x0: tx - 14, x1: tx + 14, z0: tz - 60, z1: tz + 60, y: 0, blend: 8},
    {type: 'pad', x0: kx - 34, x1: kx + 34, z0: kz - 70, z1: kz + 4, y: CLIFF_Y, blend: 5},
    {type: 'pad', x0: vx - 30, x1: vx + 30, z0: vz - 30, z1: vz + 52, y: 0, blend: 10},
    {type: 'pad', x0: px - 40, x1: px + 40, z0: pz - 25, z1: pz + 25, y: 0, blend: 8}];
  const groundY = TR.heightFn({seed: 7, controls}), flatGroundY = (x, z) => groundY(x, z);
  // E10 (picker R3): a readable forest floor at night (spec.groundBright: false = the old dark floor)
  const GB = spec.groundBright !== false, layers = [{pattern: 'grass', color: GB ? '#4f6a40' : '#2c3d26'}, {pattern: 'rock', color: GB ? '#7a7880' : '#58565a'}, {pattern: 'moss', color: GB ? '#56704a' : '#2e3d28'}], splat = {layers, rockSlope: .66, rockSoft: .1, highY: 999, highSoft: 8};
  scene.add(TR.buildTerrain({height: groundY, size: 960, chunk: 30, fine: 1.5, fullR: 34, centre: [80, 130], focus: [[cx, cz], [tx, tz], [kx, kz + 6], [vx, vz], [px, pz], [kx, kz + 120], [vx, vz + 28]],
    material: std('mud', GB ? '#5a5238' : '#252a1b'), splat}));   // forest floor: dark brown-green, no pale blue-grey
  // ---- forest: conifers (near = hero mesh, far = the cheap LOD), per set, kept clear of the pads / trail ---------------------------------------------------
  const forestVeg = (area, focus, avoid, seed, o = {}) => { const biome = BI.biome('nightfield'); const veg = {...biome.vegetation, trees: ['conifer'], treeDensity: o.density ?? .55, bushes: o.bushes ?? .5, grass: o.grass ?? 1.6, flowers: 0, rocks: o.rocks ?? .35, grassColor: '#2c3a22'};
    const v = V.vegetation({height: groundY, veg, area, seed, avoid, focus, nearR: o.nearR ?? 34, shadowR: 30, waterY: -50, maxSlope: .7, cell: 60, grassCard: [1.8, .8]}); scene.add(v.group); movers.push(v); return v; };
  const inCamp = (x, z, r = CAMP_R - 2) => Math.hypot(x - cx, z - cz) < r;
  forestVeg({x0: -130, x1: 130, z0: -190, z1: 130}, [[cx, cz]], (x, z) => inCamp(x, z, CAMP_R - 3) || nearPath(x, z), 31, {density: 1.8, bushes: 1.8, nearR: 38, rocks: .5});
  forestVeg({x0: tx - 70, x1: tx + 70, z0: tz - 70, z1: tz + 70}, [[tx, tz]], (x, z) => Math.abs(x - tx) < 7 || Math.hypot(x - (tx + 4), z - tz) < 6, 33, {density: 1.8, bushes: 1.6});
  forestVeg({x0: 250, x1: 460, z0: 20, z1: 380}, [[kx, kz + 60], [340, 130]], (x, z) => Math.hypot(x - GLOW_FAR[0], z - GLOW_FAR[2] + 8) < 14, 35, {density: 1.2, bushes: .8, nearR: 20, grass: .4, rocks: .15});
  forestVeg({x0: vx - 90, x1: vx + 90, z0: vz - 90, z1: vz + 110}, [[vx, vz + 30]], (x, z) => Math.hypot(x - vx, z - vz) < CAVE_R + 6 || (Math.abs(x - vx) < 9 && z > vz), 37, {density: 1.5, bushes: 1.5});
  // ---- ground fog sheets in every set (night, ≤ 2 studs, props7 groundFog) ---------------------------------------------------------------------------
  // E7 (consolidated pass): the fog DRIFTS (alpha map scrolls, pure in t) and reads as a pale lavender band (picker look v3RobloxNight); spec.fogDrift: false = the old still sheets
  const fog = (x, z, w, d, y, seed, op = .2) => { const drift = spec.fogDrift !== false, f = groundFog({w, d, h: drift ? 2.4 : 2, layers: 3, color: drift ? '#5a6498' : '#1c2430', opacity: op * (drift ? .5 : .55), seed}); f.position.set(x, y, z); scene.add(f);
    if (drift) { const tex = f.children[0]?.material?.alphaMap; if (tex) movers.push({update: t => { tex.offset.set(t * .018, t * .007); }}); } return f; };
  if (spec.groundFog !== false) { fog(cx, cz, 110, 110, .2, 3); fog(tx, tz, 70, 130, .2, 5); fog(kx, 120, 190, 280, .1, 7, .22); fog(kx, -20, 60, 60, CLIFF_Y + .2, 8, .16); fog(vx, vz + 22, 60, 90, .2, 9, .12); }

  // ---- PROPS --------------------------------------------------------------------------------------------------------------------------------------------
  const PROPS = {};
  const logGeo = (len, r, seed) => { const g = new T.CylinderGeometry(r, r * 1.06, len, 10, 4).rotateZ(Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (hash(i, seed) - .5) * .08; p.setY(i, p.getY(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
  const cutRing = (len, r, y0 = 0) => [-1, 1].map(s => new T.CircleGeometry(r * .93, 10).rotateY(s * Math.PI / 2).translate(s * (len / 2 + .01), y0, 0));
  PROPS.log = ({len = 3.2, r = .42, seed = 1} = {}) => { const g = new T.Group(); g.add(mesh(logGeo(len, r, seed), barkM, 'log')); for (const c of cutRing(len, r)) g.add(mesh(c, cutM, 'logCut', false)); g.position.y = r; const o = new T.Group(); o.add(g); o.name = 'logSeat'; return {group: o}; };
  PROPS.logPile = ({rows = [5, 4, 3, 2], len = 3.4, r = .38} = {}) => { const g = new T.Group(); rows.forEach((n, row) => { for (let i = 0; i < n; i++) { const l = PROPS.log({len: len * (.9 + .2 * hash(i + row * 7, 4)), r: r * (.9 + .2 * hash(i, row + 5)), seed: i + row * 9}).group; l.position.set((hash(i, row) - .5) * .3, (row * 1.62 + 1) * r * .93 - r + r, (i - (n - 1) / 2) * r * 2.05); l.rotation.y = (hash(i + 3, row) - .5) * .12; g.add(l); } }); g.name = 'logPile'; return {group: g}; };
  PROPS.axe = ({len = 3} = {}) => { const g = new T.Group(), handle = mesh(new T.CylinderGeometry(.09, .12, len, 8), std('woodPlanks', '#8a6540'), 'axeHandle'), head = mesh(merge([new T.BoxGeometry(.5, .5, .16), new T.BoxGeometry(.18, .32, .16).translate(.34, 0, 0)]), std('metal', '#555b62'), 'axeHead');
    const edge = mesh(new T.BoxGeometry(.1, .84, .1).translate(.56, 0, 0), std('metal', '#9aa3ab'), 'axeEdge'); head.position.y = len / 2 - .35; edge.position.y = len / 2 - .35; g.add(handle, head, edge); g.name = 'axe'; g.rotation.z = Math.PI / 2; const o = new T.Group(); o.add(g); g.position.y = .12; return {group: o}; };
  PROPS.fireRing = ({r = 1.6, seed = 3} = {}) => { const g = new T.Group(), dirt = mesh(new T.CircleGeometry(r * 1.9, 28).rotateX(-Math.PI / 2), std('mud', '#1f1a16'), 'fireDirt', false), ash = mesh(new T.CircleGeometry(r * 1.05, 24).rotateX(-Math.PI / 2), std('dirt', '#6a6761'), 'fireAsh', false);
    for (const [m, o] of [[dirt, 3], [ash, 5]]) { m.material = m.material.clone(); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -o; m.material.polygonOffsetUnits = -o; m.position.y = .04 + o * .004; m.receiveShadow = true; g.add(m); }
    const stones = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, s = .34 + hash(i, seed) * .12, ic = new T.IcosahedronGeometry(s, 1), p = ic.attributes.position; for (let j = 0; j < p.count; j++) { const k = 1 + (hash(j, i + seed) - .5) * .28; p.setXYZ(j, p.getX(j) * k * 1.15, p.getY(j) * k * .72, p.getZ(j) * k); } ic.computeVertexNormals(); stones.push(ic.translate(Math.sin(a) * r * 1.1, s * .5, Math.cos(a) * r * 1.1).rotateY(hash(i, 9) * 6)); }
    const ring = mesh(merge(stones), rockM, 'fireStones'); g.add(ring); g.name = 'fireRing'; return {group: g}; };
  const TENT_COL = {sage: ['#6f7f5a', '#5c6b49'], rust: ['#9a5f3e', '#82502f'], sand: ['#b3a27a', '#9a8a64']};
  PROPS.tent = ({colour = 'sage', windy = false, flapOpen = .5} = {}) => { const [c1, c2] = TENT_COL[colour] ?? TENT_COL.sage, g = new T.Group(), W = 3.6, L = 4.6, H = 2.7, canvasM = new T.MeshStandardMaterial({color: c1, roughness: .92, side: T.DoubleSide, map: weaveTex()}), canvasD = canvasM.clone(); canvasD.color.set(c2);
    // ridge tent: two roof planes + back wall + front gable (open, dark inside) + a hinged door flap
    const roof = side => { const g2 = new T.BufferGeometry(), s = side, v = [-L / 2, 0, s * W / 2, L / 2, 0, s * W / 2, L / 2, H, 0, -L / 2, H, 0]; g2.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); g2.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g2.setIndex(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); g2.computeVertexNormals(); return g2; };
    g.add(mesh(roof(1), canvasM, 'tentRoofA'), mesh(roof(-1), canvasD, 'tentRoofB'));
    const gable = x => { const s = new T.Shape([new T.Vector2(-W / 2, 0), new T.Vector2(W / 2, 0), new T.Vector2(0, H)]); const m = mesh(new T.ShapeGeometry(s), x > 0 ? new T.MeshStandardMaterial({color: '#171410', roughness: 1, side: T.DoubleSide}) : canvasD, 'tentGable'); m.rotation.y = Math.PI / 2; m.position.x = x * L / 2; return m; };
    g.add(gable(1), gable(-1));
    const flapG = new T.Group(); flapG.position.set(L / 2 + .02, H * .9, 0); const flap = mesh(new T.PlaneGeometry(W * .5, H * .85, 1, 6).translate(0, -H * .425, W * .0), canvasM, 'tentFlap'); flap.rotation.y = Math.PI / 2; flap.position.z = -W * .14; flapG.add(flap); g.add(flapG);
    for (const s of [-1, 1]) { g.add(mesh(new T.CylinderGeometry(.05, .05, H + .3, 5), barkDk, 'tentPole').translateX(s * (L / 2 + .02))); }
    g.children.slice(-2).forEach(m => m.position.y = H / 2);
    for (let i = 0; i < 4; i++) { const sx = i % 2 ? 1 : -1, sz = i < 2 ? 1 : -1, peg = mesh(new T.CylinderGeometry(.03, .03, .5, 4), barkDk, 'peg', false); peg.position.set(sx * (L / 2 + .5), .15, sz * (W / 2 + .55)); peg.rotation.z = sx * .4; g.add(peg); }
    g.name = 'tent'; g.userData.flap = flapG; g.rotation.y = 0;
    const set = (t) => { flapG.rotation.z = -flapOpen * .6 - (windy ? (.55 + .35 * Math.sin(t * 2.6) + .2 * Math.sin(t * 6.1 + 1)) * Math.max(0, Math.sin(t * .9) * .5 + .7) : 0); };
    set(0); return {group: g, update: windy ? (t => set(t)) : null}; };
  PROPS.sleepingBag = ({color = '#4f6b86', seed = 1} = {}) => { const g = new T.Group(), body = new T.CapsuleGeometry(.62, 3.1, 6, 12).rotateZ(Math.PI / 2).scale(1, .5, 1), p = body.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (hash(i, seed) - .5) * .05);
    body.computeVertexNormals(); const bag = mesh(body, new T.MeshStandardMaterial({color, roughness: .85, map: weaveTex()}), 'bag'); bag.position.y = .34; const pillow = mesh(new T.CapsuleGeometry(.3, .45, 4, 8).rotateX(Math.PI / 2).scale(1, .5, 1), std('plastic', '#cfc7b4'), 'pillow'); pillow.position.set(-1.7, .55, 0);
    const zip = mesh(new T.BoxGeometry(2.8, .02, .04), std('metal', '#9aa3ab'), 'zip', false); zip.position.set(.1, .66, 0); g.add(bag, pillow, zip); g.name = 'sleepingBag'; return {group: g}; };
  let weave = null; const weaveTex = () => weave ??= (() => { const c = canvas(64, 64), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 2) { g.fillStyle = `rgba(0,0,0,${.04 + .05 * hash(i, 2)})`; g.fillRect(i, 0, 1, 64); g.fillRect(0, i, 64, 1); } const t = ctex(c, 4); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); return t; })();
  PROPS.marshmallowStick = ({state: st = 'plain', len = 3.6} = {}) => { const g = new T.Group(), stick = mesh(new T.CylinderGeometry(.035, .05, len, 5).rotateZ(Math.PI / 2).translate(len / 2 - .2, 0, 0), barkDk, 'stick', false); g.add(stick);
    const mm = (x, col, r = .17, h = .3) => { const m = mesh(new T.CylinderGeometry(r, r, h, 10).rotateZ(Math.PI / 2).translate(x, 0, 0), std('plastic', col, {flat: false}), 'marshmallow', false); return m; };
    const x0 = len - .5; if (st === 'plain') g.add(mm(x0, '#f2ead8'), mm(x0 + .3, '#f2ead8')); else if (st === 'toasted') g.add(mm(x0, '#e0b46a'), mm(x0 + .3, '#c98e44')); else { g.add(mm(x0, '#3a2a1e'), mm(x0 + .3, '#2a1e16')); }
    let upd = null; if (st === 'smoking') { const sp = Array.from({length: 7}, () => { const s = new T.Sprite(new T.SpriteMaterial({map: dotTex(), color: '#b8bcc4', transparent: true, opacity: 0, depthWrite: false})); s.renderOrder = 4; g.add(s); return s; });
      upd = t => sp.forEach((s, i) => { const u = ((t * .35 + i / sp.length) % 1); s.position.set(x0 + .15 + Math.sin(u * 5 + i) * .12, .2 + u * 2.4, Math.cos(u * 4 + i) * .12); s.scale.setScalar(.22 + u * .9); s.material.opacity = .42 * Math.sin(Math.PI * u) * (1 - u * .3); }); live(g); upd(0); }
    g.name = 'marshmallowStick'; return {group: g, update: upd}; };
  // tally board: a carved post (notched) and a plank board; the board face is a canvas (carved NIGHT n, chalk tallies) — setNight(n)
  PROPS.tallyBoard = ({night = 10} = {}) => { const g = new T.Group(), c = canvas(1024, 768), ctx = c.getContext('2d'), tex = ctex(c, 8);
    const draw = n => { ctx.fillStyle = '#7b5b3a'; ctx.fillRect(0, 0, 1024, 768); for (let y = 0; y < 768; y += 3) { ctx.fillStyle = `rgba(40,26,14,${.05 + .08 * hash(y, 4)})`; ctx.fillRect(0, y, 1024, 1.5); }
      for (let y = 190; y < 768; y += 192) { ctx.fillStyle = 'rgba(30,20,10,.5)'; ctx.fillRect(0, y, 1024, 5); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 190px Impact, "Arial Black", sans-serif'; ctx.lineJoin = 'round';
      ctx.fillStyle = 'rgba(255,230,190,.28)'; ctx.fillText('NIGHT ' + n, 512 + 4, 112 + 4); ctx.fillStyle = '#20150b'; ctx.fillText('NIGHT ' + n, 512, 112);   // carved (dark, with a light lower lip)
      ctx.strokeStyle = '#f4f1ea'; ctx.lineWidth = 9; ctx.lineCap = 'round'; const groups = Math.ceil(n / 5), cols = Math.min(10, groups), cell = 92, x0 = 512 - cols * cell / 2 + cell / 2, rowH = 150;
      for (let gi = 0; gi < groups; gi++) { const col = gi % cols, row = Math.floor(gi / cols), gx = x0 + col * cell, gy = 300 + row * rowH * (n > 50 ? .66 : 1) , cnt = Math.min(5, n - gi * 5), h = n > 50 ? 52 : 80;
        for (let k = 0; k < Math.min(4, cnt); k++) { const xx = gx - 30 + k * 19 + (hash(gi * 7 + k, 2) - .5) * 3; ctx.beginPath(); ctx.moveTo(xx, gy - h / 2 + hash(k, gi) * 3); ctx.lineTo(xx + (hash(k, gi + 1) - .5) * 3, gy + h / 2); ctx.stroke(); }
        if (cnt === 5) { ctx.beginPath(); ctx.moveTo(gx - 38, gy + h / 2 - 6); ctx.lineTo(gx + 38, gy - h / 2 + 6); ctx.stroke(); } }
      tex.needsUpdate = true; };
    draw(night);
    const post = mesh(new T.CylinderGeometry(.34, .4, 7, 9), barkM, 'tallyPost'); post.position.y = 3.5; g.add(post);
    for (let i = 0; i < 14; i++) { const n = mesh(new T.BoxGeometry(.5, .1, .1), std('plastic', '#2a1d12'), 'notch', false); const a = hash(i, 3) * 6.28; n.position.set(Math.sin(a) * .37, .7 + i * .35, Math.cos(a) * .37); n.rotation.y = a; g.add(n); }
    const board = mesh(new T.BoxGeometry(5.2, 3.9, .28), new T.MeshStandardMaterial({color: '#ffffff', map: tex, roughness: .88}), 'tallyBoard'); board.position.set(0, 5.3, .38); g.add(board);
    const top = mesh(new T.BoxGeometry(5.5, .22, .42), barkDk, 'tallyCap', false); top.position.set(0, 7.35, .38); g.add(top);
    g.name = 'tallyBoard'; return {group: g, setNight: draw}; };
  // MISSING flyers: paper with big MISSING (black ink, NO red), a kid doodle portrait in crayon (blue / green / yellow / brown), tape corners
  const flyerTex = (seed) => { const c = canvas(512, 724), g = c.getContext('2d'); g.fillStyle = ['#efe7d0', '#f3eddc', '#e8e0c6'][seed % 3]; g.fillRect(0, 0, 512, 724); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(90,70,40,${.02 + .03 * hash(i, seed)})`; g.fillRect(hash(i, seed + 1) * 512, hash(i, seed + 2) * 724, 3, 3); }
    g.fillStyle = '#16120d'; g.font = '900 118px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MISSING', 256, 84);
    const skin = ['#d9a066', '#f0c8a0', '#a8734a', '#e7b98a'][seed % 4], hair = ['#4a3020', '#c9a030', '#222', '#8a5a2a', '#3a6aa0'][seed % 5], cr = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; };
    g.fillStyle = skin; g.beginPath(); g.ellipse(256, 340, 120 + (seed % 3) * 8, 138, 0, 0, 7); g.fill(); cr(7, '#3b2a1c'); g.stroke();
    cr(18, hair); g.beginPath(); if (seed % 2) { g.arc(256, 292, 128, Math.PI * 1.05, Math.PI * 1.95); } else { g.moveTo(140, 330); g.quadraticCurveTo(150, 200, 256, 200); g.quadraticCurveTo(366, 200, 376, 330); } g.stroke();
    g.fillStyle = '#1b1b1b'; for (const ex of [-42, 42]) { g.beginPath(); g.arc(256 + ex, 335, 11, 0, 7); g.fill(); } cr(7, '#3b2a1c'); g.beginPath(); g.arc(256, 372, 44, .2, Math.PI - .2); g.stroke();
    cr(9, ['#2f6fb5', '#2e8b57', '#d9a520'][seed % 3]); g.beginPath(); g.moveTo(110, 500); g.lineTo(150, 560); g.lineTo(256, 520); g.lineTo(362, 560); g.lineTo(402, 500); g.stroke();   // crayon shirt / sun
    g.fillStyle = '#16120d'; g.font = '700 46px "Comic Sans MS", "Segoe UI", sans-serif'; ['HAVE YOU', 'SEEN ME?'].forEach((s, i) => g.fillText(s, 256, 620 + i * 54)); return ctex(c, 8); };
  PROPS.flyer = ({seed = 0, w = 1.25} = {}) => { const g = new T.Group(), h = w * 724 / 512, paper = mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({map: flyerTex(seed), roughness: .9, side: T.DoubleSide}), 'flyer', false);
    for (const [sx, sy] of [[-1, 1], [1, 1]]) { const tp = mesh(new T.PlaneGeometry(.24, .14), new T.MeshStandardMaterial({color: '#d8cfa8', roughness: .6, transparent: true, opacity: .8}), 'tape', false); tp.position.set(sx * w * .43, sy * h * .47, .01); tp.rotation.z = sx * .7; g.add(tp); }
    g.add(paper); g.name = 'flyer'; return {group: g}; };
  PROPS.flyerTree = ({n = 14, r = 1.5, h = 16} = {}) => { const g = new T.Group(), tr = new T.CylinderGeometry(r * .8, r * 1.15, h, 14, 6), p = tr.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .06 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 5 + p.getY(i) * .8); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } tr.computeVertexNormals();
    const trunk = mesh(tr, barkM, 'flyerTrunk'); trunk.position.y = h / 2; g.add(trunk);
    const crown = mesh(new T.ConeGeometry(r * 3.6, 9, 9).translate(0, h + 3, 0), std('leaves', '#243a28'), 'flyerCrown'); g.add(crown);
    for (let i = 0; i < n; i++) { const f = PROPS.flyer({seed: i, w: 1.15 + hash(i, 4) * .35}).group, a = (hash(i, 6) - .5) * 1.5 + Math.PI / 2 * 0, y = 1.8 + (i / n) * 8.2 + hash(i, 8) * .6, rr = r * (1.1 - (y / h) * .2) * .98;   // facing +z (the trail side)
      f.position.set(Math.sin(a) * rr, y, Math.cos(a) * rr); f.rotation.y = a; f.rotation.z = (hash(i, 9) - .5) * .5; g.add(f); }
    g.name = 'flyerTree'; return {group: g}; };
  PROPS.lantern = ({lit = true} = {}) => { const g = new T.Group(), met = std('metal', '#2e3034'), glassM = new T.MeshBasicMaterial({color: new T.Color('#ffb04a').multiplyScalar(lit ? 3.2 : .12), toneMapped: false});
    g.add(mesh(new T.CylinderGeometry(.34, .4, .12, 8), met, 'lanternBase'), mesh(new T.CylinderGeometry(.3, .3, .7, 8).translate(0, .42, 0), glassM, 'lanternGlass', false), mesh(new T.CylinderGeometry(.14, .4, .2, 8).translate(0, .87, 0), met, 'lanternCap'));
    const ring = mesh(new T.TorusGeometry(.2, .03, 5, 12, Math.PI), met, 'lanternHandle'); ring.position.y = 1; g.add(ring);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, bar = mesh(new T.CylinderGeometry(.02, .02, .72, 4), met, 'lanternBar', false); bar.position.set(Math.sin(a) * .32, .42, Math.cos(a) * .32); g.add(bar); }
    if (lit) { const halo = new T.Sprite(new T.SpriteMaterial({map: dotTex(), color: new T.Color('#ff9a3c').multiplyScalar(.9), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false})); halo.position.y = .42; halo.scale.setScalar(2.4); g.add(halo); }
    g.name = 'lantern'; return {group: g}; };
  // hoofprint decals: a straight line of LARGE cloven prints (left / right alternating), dark soil with a raised rim, no mess
  // PREVIS fix (row 9): an owl silhouette on a branch (dark body, ear tufts, two pale-yellow eyes; NO red)
  PROPS.owl = ({scale = 1} = {}) => { const g = new T.Group(), dark = std('plastic', '#14161b'), branch = mesh(new T.CylinderGeometry(.12, .16, 4.2, 6).rotateZ(Math.PI / 2), barkDk, 'owlBranch'), body = mesh(new T.CapsuleGeometry(.5, .6, 4, 10), dark, 'owlBody'), head = mesh(new T.SphereGeometry(.42, 12, 10), dark, 'owlHead');
    body.position.y = .95; head.position.y = 1.75; const ear = (sx) => { const e = mesh(new T.ConeGeometry(.11, .38, 5), dark, 'owlEar'); e.position.set(sx * .26, 2.22, 0); e.rotation.z = -sx * .25; return e; };
    const eyeM = new T.MeshBasicMaterial({color: '#ffe9a0', toneMapped: false}); const eye = sx => { const e = new T.Mesh(new T.SphereGeometry(.1, 8, 6), eyeM); e.position.set(sx * .17, 1.8, .36); e.name = 'owlEye'; return e; };
    g.add(branch, body, head, ear(-1), ear(1), eye(-1), eye(1)); g.scale.setScalar(scale); g.name = 'owl'; return {group: g}; };
  PROPS.hoofprints = ({from = [0, 0], to = [0, 20], n = 12, size = 1.5} = {}) => { const g = new T.Group(), dir = [to[0] - from[0], to[1] - from[1]], L = Math.hypot(...dir), u = [dir[0] / L, dir[1] / L], ang = Math.atan2(u[0], u[1]), mat = new T.MeshStandardMaterial({color: '#4a3522', roughness: 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}), rim = new T.MeshStandardMaterial({color: '#b88c5a', emissive: '#3a2410', roughness: 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3});
    const half = (sx) => { const sh = new T.Shape(); sh.moveTo(.06, -.5); sh.lineTo(.42, -.44); sh.quadraticCurveTo(.54, .05, .3, .5); sh.quadraticCurveTo(.2, .72, .12, .7); sh.quadraticCurveTo(.05, .3, .06, -.5); const geo = new T.ShapeGeometry(sh, 6).rotateX(-Math.PI / 2); geo.scale(sx, 1, -1); return geo; };
    const prints = [], rims = []; for (let i = 0; i < n; i++) { const d = L * (i + .5) / n, side = i % 2 ? 1 : -1, x = from[0] + u[0] * d + u[1] * side * .9, z = from[1] + u[1] * d - u[0] * side * .9;
      for (const sx of [-1, 1]) { const mk = (geo, k) => geo.scale(size * .5 * k, 1, size * .85 * k).translate(sx * size * .26, 0, 0).rotateY(ang).translate(x, 0, z); prints.push(mk(half(sx), 1)); rims.push(mk(half(sx), 1.22)); } }
    const rm = mesh(merge(rims), rim, 'hoofRim', false), pm = mesh(merge(prints), mat, 'hoofprints', false); rm.position.y = .045; pm.position.y = .05; rm.receiveShadow = pm.receiveShadow = true; g.add(rm, pm); g.name = 'hoofprints'; g.userData.groundSnap = true; return {group: g}; };
  PROPS.fallenBranches = ({n = 30, r = 22, seed = 5, at = [0, 0]} = {}) => { const list = []; for (let i = 0; i < n; i++) { const a = hash(i, seed) * 6.283, d = 4 + hash(i, seed + 1) * r, len = 1.2 + hash(i, seed + 2) * 2.8, g = new T.CylinderGeometry(.04 + hash(i, seed + 3) * .06, .07 + hash(i, seed + 4) * .06, len, 5).rotateZ(Math.PI / 2 - .03 * hash(i, 3)).rotateY(hash(i, seed + 5) * 6.28), x = at[0] + Math.sin(a) * d, z = at[1] + Math.cos(a) * d; list.push(g.translate(x, groundY(x, z) + .1, z)); }
    const g = new T.Group(), m = mesh(merge(list), barkDk, 'fallenBranches', false); g.add(m); return {group: g}; };
  PROPS.groundRocks = ({n = 18, r = 24, seed = 8, at = [0, 0], minD = 5} = {}) => { const list = []; for (let i = 0; i < n; i++) { const a = hash(i, seed) * 6.283, d = minD + hash(i, seed + 1) * (r - minD), s = .35 + hash(i, seed + 2) * .9, ic = new T.IcosahedronGeometry(s, 1), p = ic.attributes.position; for (let j = 0; j < p.count; j++) { const k = 1 + (hash(j, i + seed) - .5) * .35; p.setXYZ(j, p.getX(j) * k * 1.2, p.getY(j) * k * .7, p.getZ(j) * k); } ic.computeVertexNormals(); const x = at[0] + Math.sin(a) * d, z = at[1] + Math.cos(a) * d; list.push(ic.translate(x, groundY(x, z) + s * .3, z)); }
    const g = new T.Group(); g.add(mesh(merge(list), rockM, 'groundRocks')); return {group: g}; };
  const place = (p, x, z, ry = 0, dy = 0, lean = 0) => { p.group.position.x += x; p.group.position.z += z; p.group.position.y += groundY(x, z) + dy; p.group.rotation.set(0, ry, lean); scene.add(p.group); if (p.update) movers.push({update: p.update}); return p; };

  PROPS.fallenLogs = ({n = 40, at = [0, 0], r0 = 14, r1 = 70, seed = 61} = {}) => { const list = []; for (let i = 0; i < n; i++) { const a = hash(i, seed) * 6.283, d = r0 + hash(i, seed + 1) * (r1 - r0), len = 3 + hash(i, seed + 2) * 5, rr = .3 + hash(i, seed + 3) * .35, x = at[0] + Math.sin(a) * d, z = at[1] + Math.cos(a) * d;
      list.push(new T.CylinderGeometry(rr, rr * 1.08, len, 7).rotateZ(Math.PI / 2 - (hash(i, 5) - .5) * .1).rotateY(hash(i, seed + 4) * 6.28).translate(x, groundY(x, z) + rr * .8, z)); } const g = new T.Group(); g.add(mesh(merge(list), barkDk, 'fallenLogs')); return {group: g}; };
  // ---- CAMP set ------------------------------------------------------------------------------------------------------------------------------------
  let lineBoardP = null; const campProps = {}; place(PROPS.fireRing({}), cx, cz, 0, 0);
  for (const t of TENTS) { const p = place(PROPS.tent({colour: t.colour, windy: t.windy, flapOpen: .35 + .4 * hash(t.i, 2)}), t.x, t.z, t.yaw * D2R); p.group.name = 'tent' + t.i; campProps['tent' + t.i] = p;
    const bag = PROPS.sleepingBag({color: ['#4f6b86', '#6b5a7a', '#5c7a56', '#8a7452'][t.i % 4], seed: t.i}); const bx = t.x - Math.sin(t.yaw * D2R) * 0, bz = t.z; place(bag, t.x + Math.sin(t.yaw * D2R) * 3.4, t.z + Math.cos(t.yaw * D2R) * 3.4, (t.yaw + 90 + 10 * (t.i % 3)) * D2R); }
  for (const f of TENT_FIRES) place(PROPS.fireRing({r: .8, seed: 5}), f[0], f[2]);
  // log seats round the centre fire (north arc open for the Deer side stays clear), a log pile + the axe at the west edge
  [[-5.6, -1.2, 78], [-3.6, 4.8, 20], [3.4, 5.0, -25], [5.7, -1.4, -80], [0, -5.9, 0]].forEach(([x, z, a], i) => place(PROPS.log({len: 3.4, seed: i + 2}), x, z, (a + 90) * D2R));
  for (const q of arcSlots(CAVE_ARC.c, CAVE_ARC.open, CAVE_ARC.r, CAVE_ARC.n)) place(PROPS.log({len: 2.6, seed: 40 + Math.round(q.a)}), q.x, q.z, (q.a + 90) * D2R);   // cave log seats (E11)
  place(PROPS.logPile({}), -11.5, 6, 20 * D2R); place(PROPS.axe({}), -8.6, 3.2, 70 * D2R, .05);
  const campBoardP = place(PROPS.tallyBoard({night: 10}), 6, -9.6, 200 * D2R); anchors.tally = {position: [6, groundY(6, -9.6), -9.6]};
  place(PROPS.lantern({}), 2.4, -3.4, 0, 0); place(PROPS.lantern({}), -6.6, 9.2, 0, 0);
  { const t1 = TENTS[1], bx = t1.x + Math.sin(t1.yaw * D2R) * 3.4, bz = t1.z + Math.cos(t1.yaw * D2R) * 3.4; place(PROPS.owl({scale: 1.5}), bx + 1.6, bz - 2.4, .6, 6.6); }   // PREVIS (row 9): an owl on a branch above Lulu's sleeping bag
  { const t0 = TENTS[0]; place(PROPS.hoofprints({from: [t0.x * .72, t0.z * .72 + 1], to: [t0.x + 6, t0.z + 24], n: 10, size: 2.3}), 0, 0); }   // PREVIS (row 12): the neat line of large hoofprints leading away from Mia's tent (tent 0)
  for (let i = 0; i < 3; i++) place(PROPS.marshmallowStick({state: ['plain', 'toasted', 'smoking'][i]}), 2.9 + i * .35, 3.4 + i * .8, (-72 + i * 9) * D2R, .12, .55 + i * .04);   // planted in the ground, leaning toward the fire
  place(PROPS.fallenBranches({n: 40, r: 26, at: [cx, cz]}), 0, 0); place(PROPS.fallenLogs({n: 70, at: [cx, cz], r0: 15, r1: 90}), 0, 0); place(PROPS.fallenLogs({n: 30, at: [tx, tz], r0: 8, r1: 50, seed: 63}), 0, 0); place(PROPS.fallenLogs({n: 40, at: [vx, vz], r0: 28, r1: 80, seed: 65}), 0, 0); place(PROPS.groundRocks({n: 20, r: 26, at: [cx, cz], minD: 4}), 0, 0);
  // the tally board is the only prop whose state changes: setState('night', n) / the lineup keeps its own copy
  // faint glow behind the treeline (C1, frame 0) and the BIG one (C2, cliff): additive sprites, no fog; the big one has a hot core + tall flicker
  const mkGlow = (at, size, k, seed) => { const g = new T.Group(), halo = new T.Sprite(new T.SpriteMaterial({map: dotTex(), color: new T.Color('#ff8a24').multiplyScalar(.95 * k), transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: true, fog: false, toneMapped: false})), core = new T.Sprite(new T.SpriteMaterial({map: dotTex(), color: new T.Color('#ffa33a').multiplyScalar(.9 * k), transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: true, fog: false, toneMapped: false}));
    halo.scale.set(size * .9, size * 1.25, 1); core.scale.set(size * .2, size * .34, 1); halo.renderOrder = core.renderOrder = 7; g.add(halo, core); g.position.set(...at); scene.add(g); movers.push({update: t => { const f = .9 + .1 * Math.sin(t * 7 + seed) + .05 * Math.sin(t * 13 + seed * 2); halo.scale.set(size * .9 * f, size * 1.25 * f, 1); core.scale.set(size * .2 * f, size * .34 * f, 1); }}); return {g, halo, core}; };
  const glowCamp = mkGlow(GLOW_CAMP, 36, .6, 1);
  // the BIG far fire (C2): a tall narrow glow column in the trees + a lit orange smoke plume + sparks, all flickering; base INSIDE the forest below the horizon line
  const glowFar = (() => { const g = new T.Group(), mk = (col, k) => new T.Sprite(new T.SpriteMaterial({map: dotTex(), color: new T.Color(col).multiplyScalar(k), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false})),
      halo = mk('#ff7a1c', .8), core = mk('#ffa238', .85); halo.renderOrder = core.renderOrder = 7; g.add(halo, core);
    const plume = Array.from({length: 9}, () => { const sp = new T.Sprite(new T.SpriteMaterial({map: dotTex(), color: '#ff8a3a', transparent: true, opacity: 0, depthWrite: false, fog: false})); sp.renderOrder = 6; g.add(sp); return sp; });
    const N = 14, sg = new T.BufferGeometry(), sp = new Float32Array(N * 3), sc = new Float32Array(N * 3); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); sg.setAttribute('color', new T.BufferAttribute(sc, 3));
    const sparks = new T.Points(sg, new T.PointsMaterial({map: dotTex(), size: 2.2, sizeAttenuation: true, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false})); sparks.frustumCulled = false; g.add(sparks);
    g.position.set(GLOW_FAR[0], 2, GLOW_FAR[2]); scene.add(g);
    movers.push({update: t => { const f = .88 + .12 * Math.sin(t * 8.3) + .07 * Math.sin(t * 15.1 + 2); halo.scale.set(11 * f, 34 * f, 1); halo.position.y = 12; core.scale.set(4.5 * f, 13 * f, 1); core.position.y = 5;
      plume.forEach((q, i) => { const u = ((t * .16 + i / plume.length) % 1); q.position.set(Math.sin(u * 4 + i) * 2 + u * 9, 20 + u * 62, Math.cos(u * 3 + i) * 2); q.scale.setScalar(7 + u * 20); q.material.opacity = .26 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - u * .55); q.material.color.setRGB(1, .52 - .3 * u, .22 - .15 * u); });
      for (let i = 0; i < N; i++) { const P = 1.4 + hash(i, 3), u = ((t + hash(i, 4) * P) % P) / P; sp.set([Math.sin(i * 2.3 + t * .7) * 3 * u, 6 + u * 38, Math.cos(i * 1.7) * 2], i * 3); const a = Math.sin(Math.PI * u); sc.set([1.6 * a, .6 * a, .12 * a], i * 3); } sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true; }});
    return {g}; })();
  glowCamp.g.name = 'glowCamp'; glowFar.g.name = 'glowFar';

  // ---- TREE set: the MISSING-flyer tree beside a dirt trail ------------------------------------------------------------------------------------------
  { const trail = new T.Mesh(new T.PlaneGeometry(5.2, 130, 1, 26).rotateX(-Math.PI / 2), std('mud', '#4a3a2c')); const p = trail.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundY(tx + p.getX(i), tz + p.getZ(i)) + .06 + hash(i, 4) * .02); trail.geometry.computeVertexNormals(); trail.position.set(tx, 0, tz); trail.receiveShadow = true; trail.name = 'trail'; scene.add(trail);
    const tr = PROPS.flyerTree({}); place(tr, tx + 4.2, tz, 0); tr.group.rotation.y = -Math.PI / 2 + .05; anchors.flyerTree = {position: [tx + 4.2, groundY(tx + 4.2, tz), tz]};
    place(PROPS.groundRocks({n: 10, r: 14, at: [tx, tz], minD: 3, seed: 21}), 0, 0); place(PROPS.fallenBranches({n: 18, r: 14, at: [tx, tz], seed: 23}), 0, 0); place(PROPS.lantern({lit: true}), TREE_LANTERN[0], TREE_LANTERN[1], 0); }
  // ---- CAVE set: rock dome with a mouth (+z), warm glow patches on the walls, boulders at the rim -----------------------------------------------------
  { const R0 = CAVE_R, sph = new T.SphereGeometry(R0, 64, 28, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), pp = sph.attributes.position, nz = (x, y, z) => Math.sin(x * .31 + z * .17) * Math.cos(y * .23 + x * .11) + .5 * Math.sin(z * .53 + y * .41);
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), k = 1 + .09 * nz(x, y, z) + .05 * Math.sin(x * 1.3 + z * .9); pp.setXYZ(i, x * k, y * k * .62, z * k); }
    const keep = [], v = new T.Vector3(); for (let f = 0; f < pp.count; f += 3) { v.set(0, 0, 0); for (let j = 0; j < 3; j++) v.add(new T.Vector3(pp.getX(f + j), pp.getY(f + j), pp.getZ(f + j))); v.multiplyScalar(1 / 3); const az = Math.atan2(v.x, v.z), el = v.y / (R0 * .62); if (Math.abs(az) < .27 + .05 * (1 - el) && el < .5 - .18 * Math.abs(az) / .27) continue; keep.push(f); }
    const arr = pp.array, out = new Float32Array(keep.length * 9); keep.forEach((f, i) => out.set(arr.subarray(f * 3, f * 3 + 9), i * 9)); const dome = new T.BufferGeometry(); dome.setAttribute('position', new T.BufferAttribute(out, 3)); dome.computeVertexNormals();
    // planar uv for the rock texture
    const dp = dome.attributes.position, uv = new Float32Array(dp.count * 2); for (let i = 0; i < dp.count; i++) { uv[i * 2] = (dp.getX(i) + dp.getZ(i)) / 7; uv[i * 2 + 1] = dp.getY(i) / 7 + (dp.getX(i) - dp.getZ(i)) / 14; } dome.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const wall = std('rock', desat('#a59c8e')).clone(); wall.side = T.DoubleSide; const dm = mesh(dome, wall, 'caveDome'); dm.position.set(vx, 0, vz); dm.userData.live = true; scene.add(dm);
    const boul = []; for (let i = 0; i < 26; i++) { const a = (i / 26 - .5) * 2 * (Math.PI * .9) + Math.PI, rr = R0 * (.98 + .08 * hash(i, 3)), s = 2.2 + hash(i, 4) * 3.2, ic = new T.IcosahedronGeometry(s, 1), q = ic.attributes.position; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - 0) > Math.PI - .28 && false) continue; for (let j = 0; j < q.count; j++) { const k = 1 + (hash(j, i) - .5) * .4; q.setXYZ(j, q.getX(j) * k * 1.2, q.getY(j) * k * .8, q.getZ(j) * k); } ic.computeVertexNormals();
      const ax = vx + Math.sin(a) * rr, az2 = vz + Math.cos(a) * rr; if (Math.abs(Math.sin(a)) < .22 && Math.cos(a) > 0) continue; boul.push(ic.translate(ax, s * .35, az2)); }
    // E2-A2 fix: layered slab walls + mouth (replaces the single faceted blob): tilted rock slabs in two courses round the chamber (r 15-19, lit by the bonfire), moss caps, hanging roots
    { const slabs = [], moss = [], roots = [], slab = (w, h, d, x, y, z, ry, tilt, seed) => { const g = new T.BoxGeometry(w, h, d, 3, 2, 3), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const k = 1 + (hash(j, seed) - .5) * .22; q.setXYZ(j, q.getX(j) * k + (hash(j, seed + 1) - .5) * .5, q.getY(j) * (k * .97), q.getZ(j) * k + (hash(j, seed + 2) - .5) * .5); } g.computeVertexNormals(); g.rotateZ(tilt).rotateY(ry).translate(x, y, z); slabs.push(g);
        if (hash(seed, 9) > .35) { const m = new T.BoxGeometry(w * .8, .3, d * .8, 2, 1, 2); m.rotateZ(tilt).rotateY(ry).translate(x, y + h / 2 + .1, z); moss.push(m); } };
      for (let course = 0; course < 2; course++) for (let i = 0; i < 20; i++) { const a = (i / 20 + course * .025) * Math.PI * 2, az = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(az) < .34) continue; const rr = 16.5 + hash(i, course + 3) * 2.8 + course * 2, h = 5 + hash(i, 7 + course) * 2.5;
        slab(6.2 + hash(i, 5) * 1.6, h, 2.4, vx + Math.sin(a) * rr, course * 5.2 + h / 2 + .2, vz + Math.cos(a) * rr, a, (hash(i, 8 + course) - .5) * .22, i + course * 31); }
      for (const sgn of [-1, 1]) for (let k = 0; k < 3; k++) slab(3.4 - k * .4, 4.6, 3.2, vx + sgn * (6.6 + k * .2), 2.4 + k * 4.4, vz + R0 - 3 - k * .3, sgn * .15, sgn * .06 * k, 80 + k + (sgn > 0 ? 9 : 0));
      for (let k = 0; k < 3; k++) slab(15 - k * 2.5, 2.4, 5.2, vx + (k - 1) * .6, 11.2 + k * 2.1, vz + R0 - 3.4 + k * .4, (k - 1) * .06, (k - 1) * .03, 90 + k);
      for (let i = 0; i < 9; i++) { const x = vx - 5 + i * 1.25 + (hash(i, 4) - .5) * .8, z0 = vz + R0 - 1.4 + (hash(i, 6) - .5), len = 2.5 + hash(i, 5) * 4.5; roots.push(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(x, 10.3, z0), new T.Vector3(x + (hash(i, 7) - .5) * .8, 10.3 - len * .5, z0 + .5), new T.Vector3(x + (hash(i, 8) - .5) * 1.2, 10.3 - len, z0 + .3)]), 6, .07 + hash(i, 9) * .06, 5)); }
      const sm = mesh(merge(slabs), std('rock', desat('#9a9082')), 'caveSlabs'), mm = mesh(merge(moss), std('moss', '#3b5a2c'), 'caveMoss', false), rm2 = mesh(merge(roots), barkDk, 'caveRoots', false); for (const o of [sm, mm, rm2]) { o.userData.live = true; scene.add(o); } }
    const bm = mesh(merge(boul), std('rock', desat('#948b7e')), 'caveBoulders'); bm.userData.live = true; scene.add(bm); anchors.caveMouth = {position: [vx, 0, vz + R0 + 6]};
    // glow patches on the walls (warm additive quads facing the fire; the practical light only reaches ~15 studs, the walls are 25 away)
    const wallGlow = new T.Group(); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + .3, rr = R0 * .9, s = new T.Sprite(new T.SpriteMaterial({map: dotTex(), color: new T.Color(desat('#ff6a18')).multiplyScalar(.09), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false})); s.position.set(vx + Math.sin(a) * rr, 4 + hash(i, 5) * 4, vz + Math.cos(a) * rr); s.scale.set(18, 9, 1); wallGlow.add(s); }
    scene.add(wallGlow); movers.push({update: t => wallGlow.children.forEach((s, i) => { s.material.opacity = .85 + .15 * Math.sin(t * 6 + i * 1.7); })}); anchors.caveGlow = wallGlow;
    place(PROPS.groundRocks({n: 14, r: 21, at: [vx, vz], minD: 12, seed: 27}), 0, 0); place(PROPS.logPile({rows: [4, 3, 2]}), vx - 14, vz - 4, 90 * D2R);
    for (let i = 0; i < 4; i++) place(PROPS.log({len: 3.2, seed: 40 + i}), vx + Math.sin(i * 1.57 + .8) * 12.5, vz + Math.cos(i * 1.57 + .8) * 12.5, (i * 90 + 90) * D2R); }
  // PREVIS (row 33): the axe in the Deer's claw tilts and slips to the ground; state `axeDrop` 0 = hidden, then (0, 1] = the slip (held at .01, on the ground at 1)
  { const axe = PROPS.axe({len: 3.4}); axe.group.visible = false; scene.add(axe.group); const H = [vx + 5.3, 6.4, vz - 7.2], G = [vx + 3.9, .16, vz - 7.3];
    movers.push({update: () => { const v = state.axeDrop ?? 0; axe.group.visible = v > 0; if (v <= 0) return; const u = Math.min(1, Math.max(0, (v - .01) / .99)), fall = u < .35 ? 0 : (u - .35) / .65, e = fall * fall, tilt = (u < .35 ? u / .35 * .5 : .5 + (fall) * 1.0);
      axe.group.position.set(H[0] + (G[0] - H[0]) * e, H[1] + (G[1] - H[1]) * e, H[2] + (G[2] - H[2]) * e); axe.group.rotation.set(0, .5, -tilt); }});
    anchors.axeDrop = {position: H}; }
  // ---- CLIFF set + WAVE fires -----------------------------------------------------------------------------------------------------------------------
  { const railPosts = []; for (let i = 0; i < 9; i++) { const x = kx - 14 + i * 3.5; railPosts.push(new T.CylinderGeometry(.12, .14, 1.8, 5).translate(x, CLIFF_Y + .9, kz + 3)); }
    scene.add(mesh(merge(railPosts.concat([new T.BoxGeometry(28, .12, .12).translate(kx, CLIFF_Y + 1.7, kz + 3)])), barkDk, 'cliffRail')); place(PROPS.groundRocks({n: 12, r: 22, at: [kx, kz - 20], minD: 4, seed: 31}), 0, 0); place(PROPS.lantern({lit: true}), kx + 7, kz - 1, 0, 0); (scene.children[scene.children.length - 1]).position.y = CLIFF_Y + .02; }
  // 36 small fires: glow sprite + flame card each (one Points draw + one InstancedMesh), going out on `state.wave.t0 + out`
  const wave = (() => { const n = WAVE_FIRES.length, gg = new T.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
    WAVE_FIRES.forEach((f, i) => { pos.set([f.x, groundY(f.x, f.z) + 1.4, f.z], i * 3); size[i] = f.size; }); gg.setAttribute('position', new T.BufferAttribute(pos, 3)); gg.setAttribute('color', new T.BufferAttribute(col, 3));
    const pm = new T.PointsMaterial({map: dotTex(), size: 9, sizeAttenuation: true, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false}); const pts = new T.Points(gg, pm); pts.frustumCulled = false; pts.name = 'waveGlow';
    const cardM = new T.MeshBasicMaterial({color: new T.Color(1.3, 1.3, 1.3), transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, toneMapped: false, map: flameTex()}), cards = new T.InstancedMesh(new T.PlaneGeometry(1, 1).translate(0, .5, 0), cardM, n * 2); cards.frustumCulled = false; cards.name = 'waveFlames';
    const g = new T.Group(); g.add(pts, cards); g.name = 'wave'; scene.add(g); const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    const upd = t => { const w = state.wave; g.visible = !!w; if (!w) return; for (let i = 0; i < n; i++) { const f = WAVE_FIRES[i], u = (t - (w.t0 + f.out)) / .6, k = u <= 0 ? 1 : 1 - smooth(u), fl = .85 + .15 * Math.sin(t * 9 + i * 2.1) + .08 * Math.sin(t * 17 + i), s = f.size * k * fl, y = groundY(f.x, f.z);
        for (let c = 0; c < 2; c++) { e.set(0, c * Math.PI / 2 + i, 0); q.setFromEuler(e); m4.compose(new T.Vector3(f.x, y + .1, f.z), q, new T.Vector3(Math.max(1e-3, 3.4 * s), Math.max(1e-3, 6.5 * s), 1)); cards.setMatrixAt(i * 2 + c, m4); }
        const gk = k * fl * .75; col.set([1.5 * gk, .5 * gk, .1 * gk], i * 3); } gg.attributes.color.needsUpdate = true; cards.instanceMatrix.needsUpdate = true; };
    movers.push({update: upd}); upd(0); return g; })();
  // ---- PROPS LINEUP (props sheet): one flat pad, everything at a readable size ---------------------------------------------------------------------------
  { const row = (p, x, z, ry = 0, dy = 0, lean = 0) => place(p, PROPS_AT[0] + x, PROPS_AT[2] + z, ry, dy, lean);
    row(PROPS.fireRing({}), -18, 0); row(PROPS.log({len: 3.4}), -12, 3, 20 * D2R); row(PROPS.logPile({rows: [4, 3, 2]}), -12, -6, 90 * D2R); row(PROPS.axe({}), -9.2, 1, 70 * D2R, .05);
    ['sage', 'rust', 'sand'].forEach((c, i) => row(PROPS.tent({colour: c, windy: i === 1, flapOpen: .5}), -4 + i * 6.6, -3, (-90 + (i - 1) * 22) * D2R));
    ['#4f6b86', '#6b5a7a', '#5c7a56'].forEach((c, i) => row(PROPS.sleepingBag({color: c, seed: i}), 0 + i * 4, 5 + (i % 2), (i * 30) * D2R));
    ['plain', 'toasted', 'smoking'].forEach((s, i) => row(PROPS.marshmallowStick({state: s}), 14 + i * 1.1, 3 - i * .1, 90 * D2R + i * .12, .12, .6));
    lineBoardP = row(PROPS.tallyBoard({night: 99}), 20, -2, -20 * D2R); row(PROPS.lantern({}), 14, 7); row(PROPS.hoofprints({from: [24, 2], to: [24, 14], n: 7, size: 2.3}), 0, 0);
    row(PROPS.flyerTree({n: 12}), 27, -3, 0); [0, 3, 5, 7].forEach((s, i) => row(PROPS.flyer({seed: s, w: 2.2}), 32 + (i % 2) * 2.6, 6 + Math.floor(i / 2) * 3.5, 0, 1.5)); }

  // ---- anchors (positions + wide cameras) ---------------------------------------------------------------------------------------------------------------
  const gy = (x, z) => groundY(x, z);
  Object.assign(anchors, {camp: {position: [cx, 0, cz], camera: {position: [0, 3.2, 26], target: [0, 4, -4], fov: 60}}, campFire: {position: [0, .04, 0]},
    tree: {position: [tx, 0, tz], camera: {position: [tx + 4, 3.4, tz + 14], target: [tx + 4, 6, tz], fov: 50}},
    cliff: {position: [kx, CLIFF_Y, kz], camera: {position: [kx, CLIFF_Y + 9, kz - 14], target: [kx + 20, CLIFF_Y - 4, kz + 160], fov: 60}},
    cave: {position: [vx, 0, vz], camera: {position: [vx, 6, vz + 60], target: [vx, 5, vz], fov: 55}}, caveInside: {position: [vx, 0, vz], camera: {position: [vx + 4, 6, vz + 20], target: [vx, 7, vz - 6], fov: 70}}, glowFar: {position: GLOW_FAR}, glowCamp: {position: GLOW_CAMP},
    propsLineup: {position: PROPS_AT}});
  // ANIMATIC flight anchors (owner-approved engine addition: a flight stop may target `anchor:<name>`; world.anchors[name] = {position, face?})
  { const t0 = TENTS[0], hm = [(t0.x * .72 + t0.x + 6) / 2, (t0.z * .72 + 1 + t0.z + 24) / 2], tl = Math.hypot(t0.x, t0.z), bg = gy(6, -9.6);
    Object.assign(anchors, {estCamp: {position: [cx, 3.3, cz]}, estTree: {position: [tx, 3.8, tz]}, estCliff: {position: [kx, CLIFF_Y + 2.6, kz]}, estCave: {position: [vx, 4.6, vz]}, estWave: {position: [340, gy(340, 110) + 3, 110]}, waveFires: {position: [340, gy(340, 110) + 1.5, 110]},
      board: {position: [5.87, bg + 5.3, -9.96], face: [-.342, -.94]}, axeCamp: {position: [-8.6, gy(-8.6, 3.2) + .45, 3.2]}, axeCave: {position: [vx + 3.9, .45, vz - 7.3]},
      hoof: {position: [hm[0], gy(hm[0], hm[1]) + .3, hm[1]], face: [(t0.x * .72 - hm[0]) / 30, 1]}, tent0: {position: [t0.x * .93, 2.2, t0.z * .93], face: [-t0.x / tl, -t0.z / tl]}, trunk: {position: [tx + 2, 1.6, tz]}, glowFar: {position: GLOW_FAR}}); }
  Object.assign(state, {});
  const setState = (k, v) => { state[k] = v; if (k === 'night') campBoardP.setNight(v); if (k === 'lineupNight') lineBoardP.setNight(v); if (k === 'axeDrop') { /* read by the axe mover */ } if (k === 'glowCamp') glowCamp.g.visible = !!v; if (k === 'glowFar') glowFar.g.visible = !!v; };
  // ANIMATIC: world-owned fx3 fires with on-windows (spec.fireWin [{id, at, scale, seed, logs, win: [[t0, t1]…], dur}]): fx3 campfires have fireOut but no fade-in, so a fire that is
  // lit twice (the camp: out at row 20, relit at row 38) or changes size on a cut (the cave bonfire rows 34 / 36) is one entry per state; visuals live here, the practical lights are light-only spec.fx3 entries (previs.js)
  const FW = []; let lastCam = [0, 5, 0];
  const smooth = u => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
  for (const e of spec?.fireWin ?? []) { const fx = createFx3(scene, [{kind: 'campfire', id: e.id, at: e.at, scale: e.scale ?? 1, seed: e.seed ?? 1, ...(e.logs ? {logs: true} : {})}], {groundY}), g = scene.getObjectByName('fx3:' + e.id); if (g) FW.push({e, fx, g}); }
  let fwT = null;
  const fwUpdate = t => { for (const f of FW) { const w = f.e.win.find(([a, b]) => t >= a && t < b); f.g.visible = !!w; if (!w) continue; const dur = f.e.dur ?? .6;
    f.fx.update(t, {cam: lastCam, rain: 0, fireOut: tt => { if (w[1] > 1e8) return {k: 1, smoke: 0}; const x = (tt - (w[1] - dur)) / dur; return x <= 0 ? {k: 1, smoke: 0} : {k: 1 - smooth(x), smoke: 0}; }}); } };
  if (FW.length) movers.push({update(t) { fwT = t; fwUpdate(t); }});
  // HELD props (story-local data, spec.held [{id, actor, part, prop, p, pos, rot, scale, win, chew}]): a world builder (PROPS or cheekPuff) parented to one part of a cast
  // actor (shoulder pivot, torso, head) and shown inside its windows; chew = cheek scale pulse in Hz. Parenting means the prop rides the posed limb with no ordering issue.
  const cheekPuff = ({color = '#e0a77a'} = {}) => { const g = new T.Group(), m = new T.MeshStandardMaterial({color, roughness: .8}); for (const x of [-1, 1]) { const c = new T.Mesh(new T.SphereGeometry(.34, 14, 12), m); c.position.set(x * .5, 0, 0); c.name = 'cheek'; g.add(c); } g.name = 'cheekPuff'; return {group: g}; };
  const HELD = (spec?.held ?? []).map(h => ({h, obj: null, tried: false}));
  if (HELD.length) movers.push({update(t) { for (const x of HELD) { const {h} = x;
    if (!x.obj && !x.tried) { const root = window.__episode?.castRoots?.()[h.actor], part = root?.getObjectByName(h.part); if (!part) continue; x.tried = true;
      const b = (h.prop === 'cheekPuff' ? cheekPuff : PROPS[h.prop])(h.p ?? {}); x.obj = b.group; x.upd = b.update; x.obj.position.set(...(h.pos ?? [0, 0, 0])); x.obj.rotation.set(...(h.rot ?? [0, 0, 0]).map(v => v * D2R)); x.obj.scale.setScalar(h.scale ?? 1); x.base = x.obj.scale.x; part.add(x.obj); }
    if (!x.obj) continue; const on = h.win.some(([a, c]) => t >= a && t < c); x.obj.visible = on; if (!on) continue; x.upd?.(t);
    if (h.chew) { const k = 1 + .14 * Math.max(0, Math.sin(t * h.chew * Math.PI * 2)); x.obj.scale.setScalar(x.base * k); } } }});
  applyCC0(scene);
  // row 11 black square (picker trace): a cast hair mesh carries a ZERO-LENGTH normal → NaN in the lit shader → bloom smears it into a black screen block.
  // Story-local repair (the hair module stays frozen): once, every mesh named 'hair' gets its degenerate normals set to +y.
  let hairFixed = false; const fixHair = () => { if (hairFixed) return; hairFixed = true; scene.traverse(o => { if (!o.isMesh || o.name !== 'hair') return; const n = o.geometry?.attributes?.normal; if (!n) return; let k = 0;
    for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 1e-6)) { n.setXYZ(i, 0, 1, 0); k++; } if (k) n.needsUpdate = true; }); };
  return {anchors, groundY, PROPS, update(t) { fixHair(); for (const m of movers) m.update?.(t); }, onCamera(p) { lastCam = p; if (FW.length && fwT !== null) fwUpdate(fwT); }, setState, tex: {}};
}
