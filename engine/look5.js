// engine/look5.js — S1 LOOK "look5" (owner 2026-12-03, docs/STUDY_VOLZE.md §9 S1, opt-in spec `look5: true`; old specs never load it).
// The realism path as the island's default look: CC0 PBR world (parts/location.js), HDRI grounded sky, AO × sun bake, and here:
//   · characters: R6 parts with a small bevel (RoundedBox, same size), soft plastic (roughness .45, clear specular);
//     crowd clothes muted (HSL saturation ≤ .45); saturated colour only on the hero and the rule object (V2); classic faces unchanged;
//   · instanced posed crowds (hundreds of R6 people in 7 draw calls) for wides (V5);
//   · the spectacle asset (V7): a beast kit's head (beasts/*.json) as a smooth sculpted hyperreal bust with glossy eyes;
//   · lens/grade: AgX, real DOF by shot size (engine/lookv3.js createPost, tone 'agx'), no grain, no outline, vignette ≤ .04.
// Pure helpers (Node-testable) first; browser builders take the three module as T.
import {DOF_SIZE} from './lookv3.js';

export const LOOK5 = {
  // S2b (owner review 2026-12-03, STUDY_VOLZE V10): characters are smooth SOLID-colour plastic with ZERO surface texture (no map / normal / roughness map);
  // shape comes from sky light + AO + contact shadows. Roughness .55–.60, metalness 0, low specular (.3), no clearcoat.
  plastic: {roughness: .58, roughnessRange: [.55, .60], metalness: 0, envMapIntensity: .8, specularIntensity: .3, clearcoat: 0},
  bevel: .08,                 // bevel radius as a fraction of the part's smallest side (smooth Roblox plastic, not sharp boxes)
  crowdSat: .45,              // legacy max HSL saturation of crowd clothes (crowdLayout / 'outfit' colours)
  crowdSatRange: [.35, .70],  // S2b: crowd clothes = solid classic Roblox colours, HSL saturation in this range; lightness ≤ crowdLight so the hero stays the brightest figure
  crowdLight: [.24, .56],
  vignette: 0, maxVignette: .04, tone: 'agx', grain: 0, outline: false,
  agxLook: {gain: 1.04, power: 1.25, sat: 1.0},   // S2 owner decision (2026-12-03): the S1b gentle AgX curve is look5's default grade; 'punchy' (crushed mids, oversaturated) stays opt-in: agxLook: LOOK5.agxPunchy
  agxPunchy: 'punchy',
  dof: DOF_SIZE,
};
export const dof5 = size => LOOK5.dof[size] ?? 0;

// ---- colour (pure) ------------------------------------------------------------------------------------------------------------
export function hexToHsl(hex) {
  const n = parseInt(hex.replace('#', ''), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < 1e-9) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
  return [h, s, l];
}
export function hslToHex([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map(v => Math.round(Math.min(1, Math.max(0, v + m)) * 255).toString(16).padStart(2, '0')).join('');
}
// a colour with its HSL saturation capped (hue and lightness kept)
export const muted = (hex, max = LOOK5.crowdSat) => { const [h, s, l] = hexToHsl(hex); return s <= max ? hex.toLowerCase() : hslToHex([h, max, l]); };

// seeded rng (mulberry32)
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- crowd (pure) -------------------------------------------------------------------------------------------------------------
export const CROWD_POSES = {   // arm raise (z, deg, outward) + swing (x, deg, forward) per side; leg swing
  idle: {aL: [0, 4], aR: [0, -4], lL: 0, lR: 0},
  cheer: {aL: [165, -10], aR: [165, -10], lL: 0, lR: 0},
  wave: {aL: [0, 4], aR: [150, 0], lL: 0, lR: 0},
  point: {aL: [0, 4], aR: [0, -90], lL: 0, lR: 0},
  walk: {aL: [0, 28], aR: [0, -28], lL: -24, lR: 24},
  phone: {aL: [0, 4], aR: [10, -70], lL: 0, lR: 0},
  hips: {aL: [35, 5], aR: [35, 5], lL: 0, lR: 0},
};
const SKINS = ['#f5cd30', '#f5cd30', '#f5cd30', '#e8b98f', '#c58c5c', '#8d5a3b', '#f2d3b3'];
const CLOTH = ['#6b7a8f', '#8a6f5a', '#5f7258', '#7d6a8a', '#9a8a70', '#4f5d6b', '#8c5b52', '#6e7f7a', '#a39882', '#58606e', '#7a5c44', '#3f4a56', '#b0a898', '#6a5a72'];
// n people on a rectangle {x0, x1, z0, z1} (jittered grid by `spacing`), away from `avoid` discs [{at: [x, z], r}];
// facing `face` [x, z] (± jitter) → [{x, z, yaw, pose, skin, shirt, pants, hair, hat, scale}] (all clothes ≤ crowdSat)
export function crowdLayout({n, rect, spacing = 2.4, avoid = [], face = null, seed = 7, poses = null, sat = LOOK5.crowdSat}) {
  const R = rng(seed), out = [], P = poses ?? {idle: 3, cheer: 2, wave: 1, point: 1, walk: 1, phone: 1, hips: 1}, bag = Object.entries(P).flatMap(([k, w]) => Array(w).fill(k));
  const cols = Math.max(1, Math.floor((rect.x1 - rect.x0) / spacing)), rows = Math.max(1, Math.floor((rect.z1 - rect.z0) / spacing)), cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r]);
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  for (const [c, r] of cells) {
    if (out.length >= n) break;
    const x = rect.x0 + (c + .5 + (R() - .5) * .7) * spacing, z = rect.z0 + (r + .5 + (R() - .5) * .7) * spacing;
    if (avoid.some(a => Math.hypot(x - a.at[0], z - a.at[1]) < a.r)) continue;
    const yaw = face ? Math.atan2(face[0] - x, face[1] - z) + (R() - .5) * .9 : R() * Math.PI * 2;
    const pick = a => a[Math.floor(R() * a.length)];
    out.push({x: +x.toFixed(3), z: +z.toFixed(3), yaw: +yaw.toFixed(4), pose: pick(bag), skin: pick(SKINS), shirt: muted(pick(CLOTH), sat), pants: muted(pick(CLOTH), sat),
      sleeve: R() < .55, hair: R() < .6 ? pick(['#2a1f18', '#3b2a1e', '#1b1b1d', '#6b4a2e', '#8a6a3e']) : null, hat: R() < .12, scale: +(.82 + R() * .2).toFixed(3)});
  }
  return out;
}
// R6 proportions (studs, scale 1): head 1.2 cube on a 2 × 2 × 1 torso, 1 × 2 × 1 arms + legs → 5.2 tall
export const R6P = {head: [1.25, 1.2, 1.2], torso: [2, 2, 1], limb: [1, 2, 1], hair: [1.32, .42, 1.3], hat: [1.5, .2, 1.5], H: 5.2};
// local matrices (column-major 4×4 arrays) of the 6 parts + hair of a crowd member (pure; the browser sets them on InstancedMesh)
export function memberParts(m) {
  const P = CROWD_POSES[m.pose] ?? CROWD_POSES.idle, s = m.scale, c = Math.cos(m.yaw), sn = Math.sin(m.yaw), D = Math.PI / 180, I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const W = (lx, ly, lz) => [m.x + (c * lx + sn * lz) * s, ly * s, m.z + (-sn * lx + c * lz) * s];
  // a limb whose centre hangs `hang` studs below its joint: raise about z (outward, toward the joint's side), then swing about x
  // (negative = tip forward, +z). Hips: joint = leg top centre (hang 1). Shoulders (S1b fix, owner review): the R6 shoulder joint sits
  // 0.5 below the arm top on the torso side (hang .5), so a resting arm's top is flush with the torso top (was .15 low: a shoulder step).
  const limb = (pivot, raise, swing, hang = 1) => {
    const rz = raise * D * (pivot[0] < 0 ? -1 : 1), rx = swing * D, cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sx = Math.sin(rx);
    const R = [[cz, -sz * cx, sz * sx], [sz, cz * cx, -cz * sx], [0, sx, cx]];   // Rz · Rx
    return {at: W(pivot[0] - R[0][1] * hang, pivot[1] - R[1][1] * hang, pivot[2] - R[2][1] * hang), R, size: R6P.limb};
  };
  const parts = {
    legL: limb([-.5, 2, 0], 0, P.lL), legR: limb([.5, 2, 0], 0, P.lR),
    torso: {at: W(0, 3, 0), R: I, size: R6P.torso}, head: {at: W(0, 4.6, 0), R: I, size: R6P.head},
    armL: limb([-1.5, 3.5, 0], P.aL[0], P.aL[1], .5), armR: limb([1.5, 3.5, 0], P.aR[0], P.aR[1], .5),
  };
  if (m.hair) parts.hair = m.hat ? {at: W(0, 5.3, 0), R: I, size: R6P.hat} : {at: W(0, 5.12, -.05), R: I, size: R6P.hair};
  const out = {};
  for (const [k, p] of Object.entries(parts)) out[k] = compose(p.at, yawMul(m.yaw, p.R), p.size.map(v => v * s));
  return out;
}
const yawMul = (yaw, R) => { const c = Math.cos(yaw), s = Math.sin(yaw), Y = [[c, 0, s], [0, 1, 0], [-s, 0, c]]; return Y.map(r => [0, 1, 2].map(j => r[0] * R[0][j] + r[1] * R[1][j] + r[2] * R[2][j])); };
const compose = (t, R, sc) => [R[0][0] * sc[0], R[1][0] * sc[0], R[2][0] * sc[0], 0, R[0][1] * sc[1], R[1][1] * sc[1], R[2][1] * sc[1], 0, R[0][2] * sc[2], R[1][2] * sc[2], R[2][2] * sc[2], 0, t[0], t[1], t[2], 1];

// ---- browser ------------------------------------------------------------------------------------------------------------------
// Bevel every plain box part of an actor (same size, RoundedBox, groups kept for multi-material parts); SOLID-colour smooth plastic on every
// standard material (S2b: every map is stripped unless `keepMaps`; MeshPhysicalMaterial for the low specular); non-hero actors' colours muted to
// ≤ crowdSat. Face decals untouched (classic faces unchanged).
export const MAP_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'aoMap', 'emissiveMap', 'alphaMap', 'displacementMap', 'lightMap', 'envMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'specularIntensityMap', 'specularColorMap', 'sheenColorMap', 'sheenRoughnessMap', 'transmissionMap', 'thicknessMap', 'iridescenceMap', 'anisotropyMap'];
export const plasticSpec = (m, P = LOOK5.plastic) => ({roughness: P.roughness, metalness: 0, envMapIntensity: P.envMapIntensity, specularIntensity: P.specularIntensity, clearcoat: 0, color: m.color});
export async function plastic5(T, root, {hero = false, bevel = LOOK5.bevel, keepMaps = false} = {}) {
  const {RoundedBoxGeometry} = await import('three/addons/geometries/RoundedBoxGeometry.js'), done = new Map(); let beveled = 0, stripped = 0;
  const phys = m => { if (done.has(m)) return done.get(m); if (!m || !m.isMeshStandardMaterial) { done.set(m, m); return m; }
    const isPaint = !!m.map?.userData?.paint, keep = keepMaps ? Object.fromEntries(MAP_SLOTS.filter(k => m[k]).map(k => [k, m[k]])) : isPaint ? {map: m.map} : {}; if (!keepMaps) stripped += MAP_SLOTS.filter(k => m[k] && !(isPaint && k === 'map')).length;   // H1d: a clothing PAINT map (userData.paint) survives; the character-surface gate judges its pixels
    const c = new T.MeshPhysicalMaterial({...plasticSpec(m), ...keep, side: m.side, transparent: m.transparent, opacity: m.opacity, name: m.name || 'plastic'}); c.color = m.color.clone();
    if (!hero && c.color) c.color.set(muted('#' + c.color.getHexString())); done.set(m, c); return c; };
  root.traverse(o => {
    if (!o.isMesh || o.name === 'face_decal') return;
    const g = o.geometry, p = g?.parameters;
    if (g?.type === 'BoxGeometry' && p && !o.userData.noBevel) {
      const r = Math.min(p.width, p.height, p.depth) * bevel, rb = new RoundedBoxGeometry(p.width, p.height, p.depth, 3, r);
      if (g.groups?.length && Array.isArray(o.material)) { rb.clearGroups(); const per = rb.index.count / 6; for (let i = 0; i < 6; i++) rb.addGroup(i * per, per, g.groups[i]?.materialIndex ?? i); }
      o.geometry = rb; beveled++;
    }
    o.material = Array.isArray(o.material) ? o.material.map(phys) : phys(o.material);
    o.castShadow = true;
  });
  return {beveled, materials: done.size, strippedMaps: stripped};
}
function faceTexture(T) {   // classic smile (black eyes + arc), transparent
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#111';
  x.beginPath(); x.ellipse(44, 52, 8, 13, 0, 0, Math.PI * 2); x.ellipse(84, 52, 8, 13, 0, 0, Math.PI * 2); x.fill();
  x.lineWidth = 7; x.lineCap = 'round'; x.strokeStyle = '#111'; x.beginPath(); x.arc(64, 70, 26, .18 * Math.PI, .82 * Math.PI); x.stroke();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
// Instanced R6 crowd: 7 InstancedMeshes (head, torso, arms, legs, hair, faces) whatever the head count; soft plastic, muted clothes.
export async function buildCrowd(T, members, {bevel = LOOK5.bevel} = {}) {
  const {RoundedBoxGeometry} = await import('three/addons/geometries/RoundedBoxGeometry.js'), group = new T.Group(); group.name = 'crowd5';
  const mat = () => new T.MeshPhysicalMaterial({roughness: LOOK5.plastic.roughness, metalness: 0, envMapIntensity: LOOK5.plastic.envMapIntensity, specularIntensity: LOOK5.plastic.specularIntensity, clearcoat: 0});
  const box = s => new RoundedBoxGeometry(1, 1, 1, 2, bevel * Math.min(...s) / Math.max(...s));
  const n = members.length, M = new T.Matrix4(), C = new T.Color();
  const mk = (name, geo, count) => { const im = new T.InstancedMesh(geo, mat(), count); im.name = 'crowd5:' + name; im.castShadow = true; im.receiveShadow = false; group.add(im); return im; };
  const head = mk('head', box(R6P.head), n), torso = mk('torso', box(R6P.torso), n), arms = mk('arms', box(R6P.limb), 2 * n), legs = mk('legs', box(R6P.limb), 2 * n);
  const hairN = members.filter(m => m.hair).length, hair = mk('hair', box(R6P.hair), Math.max(1, hairN));
  const faces = new T.InstancedMesh(new T.PlaneGeometry(.9, .9), new T.MeshStandardMaterial({map: faceTexture(T), transparent: true, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}), n); faces.name = 'crowd5:faces'; group.add(faces);
  let hi = 0;
  members.forEach((m, i) => {
    const P = memberParts(m), set = (im, j, key, col) => { M.fromArray(P[key]); im.setMatrixAt(j, M); im.setColorAt(j, C.set(col)); };
    set(head, i, 'head', m.skin); set(torso, i, 'torso', m.shirt); set(arms, 2 * i, 'armL', m.sleeve ? m.shirt : m.skin); set(arms, 2 * i + 1, 'armR', m.sleeve ? m.shirt : m.skin);
    set(legs, 2 * i, 'legL', m.pants); set(legs, 2 * i + 1, 'legR', m.pants); if (m.hair) set(hair, hi++, 'hair', m.hair);
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw), fz = .61 * m.scale; M.makeRotationY(m.yaw).setPosition(m.x + s * fz, 4.58 * m.scale, m.z + c * fz); M.scale(new T.Vector3(m.scale, m.scale, m.scale)); faces.setMatrixAt(i, M);
  });
  hair.count = hairN; for (const im of [head, torso, arms, legs, hair, faces]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = false; }
  return group;
}
// Spectacle bust (V7): the head + neck of a beast kit (beasts/<NAME>.json) posed idle, SCULPTED: the kit's convex flesh parts become one
// smooth-blended signed-distance field (smooth-min union) → marching cubes → a hyperreal hide (physical material, sheen, fine pore/hair
// normal detail); bone parts (antlers) stay the kit's shapes, smooth-shaded, polished bone; glossy wet eye domes where the kit's eye
// parts are. Seams / glow are dropped. Returns a Group (beast scale 1, world-posed; centre + scale it for a giant).
export async function beastBust(T, P, B, {segs = /head|neck|ear|antler|horn|jaw|snout/i, hide = '#6e5643', sheen = '#b89a7c', bone = '#e9e0cb', res = 96, blend = .1} = {}) {
  const {MarchingCubes} = await import('three/addons/objects/MarchingCubes.js'), {mergeVertices} = await import('three/addons/utils/BufferGeometryUtils.js');
  const geo = B.buildGeometry(P, 'hero'), s = B.sampleBeast(P, [{t: 0, state: 'idle'}], 0, {geo});
  const parts = B.partList(P, 'hero').filter(p => segs.test(p.seg)), isEye = p => p.glowGroup === 'eye', isBone = p => !isEye(p) && (p.color === 'bone' || !!p.glow);
  const W = (p, v) => B.worldOf(s, p.seg, v), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => a.map((v, i) => v - b[i]);
  // flesh: convex parts → outward planes
  const solids = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of parts.filter(p => !isEye(p) && !isBone(p))) {
    const tris = B.partTrisOf(p).map(([a, b, c]) => [W(p, a), W(p, b), W(p, c)]), vs = tris.flat(), cen = [0, 1, 2].map(k => vs.reduce((t, v) => t + v[k], 0) / vs.length), planes = [];
    for (const [a, b, c] of tris) { let n = cross(sub(b, a), sub(c, a)); const l = Math.hypot(...n); if (l < 1e-9) continue; n = n.map(v => v / l); let d = n[0] * a[0] + n[1] * a[1] + n[2] * a[2];
      if (n[0] * cen[0] + n[1] * cen[1] + n[2] * cen[2] > d) { n = n.map(v => -v); d = -d; } planes.push(n[0], n[1], n[2], d); }
    solids.push(Float32Array.from(planes)); for (const v of vs) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); }
  }
  const c = lo.map((v, k) => (v + hi[k]) / 2), hs = Math.max(...hi.map((v, k) => v - lo[k])) / 2 + blend * 2.5;
  const mat = new T.MeshPhysicalMaterial({color: hide, roughness: .58, metalness: 0, normalMap: detailNormal(T), normalScale: new T.Vector2(.45, .45),
    sheen: 1, sheenColor: new T.Color(sheen), sheenRoughness: .5, clearcoat: .12, clearcoatRoughness: .5, specularIntensity: .7, envMapIntensity: 1});
  mat.normalMap.repeat.set(5, 5);
  const mc = new MarchingCubes(res, mat, true, false, 400000); mc.isolation = 0;
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  for (let z = 0; z < res; z++) for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
    const px = c[0] + hs * ((x / res) * 2 - 1), py = c[1] + hs * ((y / res) * 2 - 1), pz = c[2] + hs * ((z / res) * 2 - 1); let d = 1e9;
    for (const pl of solids) { let m = -1e9; for (let i = 0; i < pl.length; i += 4) { const e = pl[i] * px + pl[i + 1] * py + pl[i + 2] * pz - pl[i + 3]; if (e > m) m = e; } d = smin(d, m, blend); }
    mc.field[x + y * res + z * res * res] = -d;
  }
  mc.update(); mc.position.set(...c); mc.scale.setScalar(hs); mc.frustumCulled = false; mc.castShadow = true; mc.receiveShadow = true; mc.name = 'beastBust';
  const grp = new T.Group(); grp.name = 'spectacle:' + (P.name ?? 'beast'); grp.userData.hero = true; grp.add(mc);
  // bone: the kit's shapes, smooth-shaded
  const bp = []; for (const p of parts.filter(isBone)) for (const [a, b, cc] of B.partTrisOf(p)) bp.push(...W(p, a), ...W(p, b), ...W(p, cc));
  if (bp.length) { let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); g = mergeVertices(g, 1e-5); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshPhysicalMaterial({color: bone, roughness: .38, clearcoat: .35, clearcoatRoughness: .3, envMapIntensity: 1})); m.castShadow = true; m.name = 'bone'; grp.add(m); }
  // eyes: glossy wet domes (they catch the sky + sun), sunk 25 % into the hide
  const eyeM = new T.MeshPhysicalMaterial({color: '#0b0705', roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, specularIntensity: 1, envMapIntensity: 1.8});
  let eyes = 0; for (const p of parts.filter(isEye)) { const r = Math.min(...(p.size ?? [.1])) * .45, e = new T.Mesh(new T.SphereGeometry(r, 40, 20), eyeM); e.position.set(...W(p, p.offset ?? [0, 0, 0])); e.name = 'eye'; grp.add(e); eyes++; }
  grp.userData.eyes = eyes; grp.userData.solids = solids.length; return grp;
}
function detailNormal(T) {   // tileable fine pore / short-hair normal map from value noise (canvas, 256²)
  const N = 256, h = new Float32Array(N * N), R = rng(11);
  for (let o = 0; o < 4; o++) { const f = 8 << o, g = Array.from({length: f * f}, () => R()), a = .5 / (1 << o);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * f, v = y / N * f, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, G = (a, b) => g[((b % f) * f) + (a % f)];
      const sm = t => t * t * (3 - 2 * t), A = G(i, j) + (G(i + 1, j) - G(i, j)) * sm(fu), Bv = G(i, j + 1) + (G(i + 1, j + 1) - G(i, j + 1)) * sm(fu); h[y * N + x] += a * (A + (Bv - A) * sm(fv)); } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] += .08 * Math.sin((x + y * .3) * .9 + R() * 2) * R();   // directional hair grain
  const c = document.createElement('canvas'); c.width = c.height = N; const ctx = c.getContext('2d'), im = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const H = (a, b) => h[((b + N) % N) * N + ((a + N) % N)], dx = (H(x + 1, y) - H(x - 1, y)) * 3, dy = (H(x, y + 1) - H(x, y - 1)) * 3, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    im.data[i] = (-dx / l * .5 + .5) * 255; im.data[i + 1] = (-dy / l * .5 + .5) * 255; im.data[i + 2] = (1 / l * .5 + .5) * 255; im.data[i + 3] = 255; }
  ctx.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.NoColorSpace; return t;
}
