// engine/roblox.js — R1 ROBLOX ASSET LAYER (owner D5–D10, docs/STUDY_VOLZE.md §10). Opt-in; nothing loads it unless a spec / fixture asks.
// Loads the items scripts/v2/roblox-fetch.js digested from Roblox files (BlockRig readers, third_party/blockrig) out of the gitignored
// cache assets/roblox/ (D6: never committed). Pure helpers (Node-testable) + browser builders that take THREE as `T` (house style).
//   · hair (D8): a Roblox hair accessory, welded by its HairAttachment to the classic R6 head (crowd + side characters only; D7 hero never)
//   · props (D9): a Roblox model at real-world height (studs) for our CC0 world; decals / GUIs (text, logos) were never digested (D5)
//   · animations: the R6 clip list (Town Story Engine anims/r6.json + KeyframeSequences by id); R2 plays them
//   · character-surface rule: robloxMapAllowed (a Roblox texture map only on hair / accessory / prop meshes from the Roblox cache)
// Axes: items are in Roblox axes (+Y up, the character faces -Z); our actors face +Z, so every item is turned 180° about Y on load.

export const ROBLOX_DIR = 'assets/roblox/';
export const ROBLOX_ROLES = ['hair', 'accessory', 'prop', 'clothing'];   // D17: 'clothing' = a classic Roblox shirt / pants template on a non-hero R6 (engine/cast5.js)

// ---- pure --------------------------------------------------------------------------------------------------------------------------
// FNV-1a over (seed, index): the crowd's hair pick never touches the layout RNG, so layouts stay identical with or without Roblox hair
export function hash2(seed, i) { let h = 2166136261 >>> 0; for (const v of [seed, i, seed * 31 + i]) { h ^= v & 255; h = Math.imul(h, 16777619) >>> 0; h ^= (v >>> 8) & 255; h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
// member i of a crowd with this seed gets curated hair k (null = keeps no hair). Hairless members stay hairless.
export function hairPick(hairs, i, seed = 5, hairless = false) { if (hairless || !hairs.length) return null; return hairs[hash2(seed, i) % hairs.length]; }

// The character-surface gate's Roblox clause (docs/STUDY_VOLZE.md V10 + D5/D8): a texture map on an actor material is allowed only when
//   1. the slot is the base colour `map` (no normal / roughness / emissive maps),
//   2. the material is a Roblox item of role hair / accessory / prop (material.userData.roblox.role),
//   3. the texture came from the Roblox cache (texture.userData.roblox === true and its source path is under assets/roblox/),
//   4. it is not on the hero (D7: the hero keeps our hat, hair, face and Casual paint outfit) and not clothing (clothing keeps the paint rule).
// Everything else is unchanged: the face decal and clothing PAINT are judged by their own rules; any other map still FAILS.
export function robloxMapAllowed(material, slot, {hero = false} = {}) {
  if ((hero && !material?.userData?.roblox?.candidate) || slot !== 'map' || !material || !material[slot]) return false;   // C1: a test candidate (cast/candidates) may wear Roblox hair / hats; the shipped hero never
  const role = material.userData?.roblox?.role, tex = material[slot], src = String(tex.userData?.src ?? '');
  return ROBLOX_ROLES.includes(role) && tex.userData?.roblox === true && (src.startsWith(ROBLOX_DIR) || src.includes('/' + ROBLOX_DIR)) && !tex.userData?.paint;
}

// geometry arrays of a digested mesh, turned 180° about Y (Roblox -Z front → our +Z front), with an optional uniform scale
export function toOurAxes(pos, nrm, k = 1) {
  const P = new Float32Array(pos.length), N = nrm ? new Float32Array(nrm.length) : null;
  for (let i = 0; i < pos.length; i += 3) { P[i] = -pos[i] * k; P[i + 1] = pos[i + 1] * k; P[i + 2] = -pos[i + 2] * k; if (N) { N[i] = -nrm[i]; N[i + 1] = nrm[i + 1]; N[i + 2] = -nrm[i + 2]; } }
  return {P, N};
}
export function boundsOf(P) { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], P[i + k]); max[k] = Math.max(max[k], P[i + k]); } return {min, max, size: max.map((x, k) => x - min[k])}; }

// R6 clips of the Town Story Engine set + any KeyframeSequence digested by id: [{name, length, loop, parts, keys, source}]
export function robloxClipList(r6json = {}, byId = {}) {
  const row = (name, c, source) => ({name, length: +(c.length ?? c.times?.at(-1) ?? 0).toFixed(3), loop: !!c.loop, parts: Object.keys(c.tracks ?? {}).sort(), keys: c.times?.length ?? 0, source});
  return [...Object.entries(r6json).map(([n, c]) => row(n, c, 'tse r6.json')), ...Object.entries(byId).map(([id, c]) => row(c.name ?? 'id ' + id, c, 'id ' + id))];
}
// a clip's pose at time t (step-free linear sampling of the raw Motor6D transforms; R2 owns blending / easing / playback)
export function clipSample(c, t) {
  const L = c.length || 1, tt = c.loop ? ((t % L) + L) % L : Math.min(Math.max(t, 0), L), T = c.times; let k = 0; while (k < T.length - 2 && T[k + 1] < tt) k++;
  const a = T[k], b = T[k + 1] ?? a, f = b > a ? (tt - a) / (b - a) : 0, out = {};
  for (const [part, tr] of Object.entries(c.tracks)) { const A = tr[k], Bv = tr[k + 1] ?? A; if (!A) continue; out[part] = A.map((x, j) => x + ((Bv ?? A)[j] - x) * f); }
  return out;
}

// ---- browser (T = THREE) ----------------------------------------------------------------------------------------------------------
const jsonCache = new Map(), texCache = new Map();
export async function loadManifest(base) { return (await fetch(new URL('data/roblox.json', base))).json(); }
export async function loadItem(base, id) {
  const k = String(id); if (jsonCache.has(k)) return jsonCache.get(k);
  const p = (async () => { for (const f of [`${k}.json`, `${k}.tse.json`]) { const r = await fetch(new URL(ROBLOX_DIR + 'items/' + f, base)); if (r.ok) return r.json(); } return null; })();
  jsonCache.set(k, p); return p;
}
export function robloxTexture(T, base, tex) {
  if (!tex) return null; const src = ROBLOX_DIR + tex.file; if (texCache.has(src)) return texCache.get(src);
  const t = new T.TextureLoader().load(new URL(src, base).href); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
  t.userData = {roblox: true, src, id: tex.id}; texCache.set(src, t); return t;
}
export function meshGeometry(T, m, k = 1) {
  const {P, N} = toOurAxes(m.pos, m.nrm, k), g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(P, 3)); if (N) g.setAttribute('normal', new T.BufferAttribute(N, 3));
  if (m.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(m.uv), 2));
  if (m.vrgb) { const c = new Float32Array(m.vrgb.length), C = new T.Color(); for (let i = 0; i < c.length; i += 3) { C.setRGB(m.vrgb[i], m.vrgb[i + 1], m.vrgb[i + 2], T.SRGBColorSpace); c[i] = C.r; c[i + 1] = C.g; c[i + 2] = C.b; } g.setAttribute('color', new T.BufferAttribute(c, 3)); }
  g.setIndex(m.idx); if (!N) g.computeVertexNormals(); return g;
}
// hair: geometry in the classic R6 HEAD frame (head centre = origin, studs); the crowd puts it on the member's head matrix.
// Material = the look5 character plastic spec (roughness .58, specular .3, no metal / clearcoat) + the Roblox colour map (alpha-tested).
export function robloxHair(T, base, item, {plastic = {roughness: .58, specularIntensity: .3, envMapIntensity: .9}, role = 'hair', candidate = false} = {}) {
  const g = meshGeometry(T, item.mesh), map = robloxTexture(T, base, item.tex);
  const mat = new T.MeshPhysicalMaterial({color: map ? 0xffffff : new T.Color().setRGB(...(item.color ?? [.3, .22, .16]), T.SRGBColorSpace), map, roughness: plastic.roughness, metalness: 0, specularIntensity: plastic.specularIntensity, envMapIntensity: plastic.envMapIntensity, clearcoat: 0, alphaTest: map ? .5 : 0, side: T.DoubleSide});
  mat.name = 'roblox-' + role + ':' + item.id; mat.userData.roblox = {role, id: item.id, ...(candidate ? {candidate: true} : {})};
  return {id: item.id, geo: g, mat};
}
// a prop at real-world size: scaled so its height is `height` studs (else its own Roblox size), base on y = 0, centred on x/z
export function robloxProp(T, base, item, {height = null, shadows = true} = {}) {
  const inner = new T.Group(), mats = new Map();
  const matFor = (m, map) => { const key = [map?.userData.src ?? '', m.color?.join(','), m.vrgb ? 'v' : '', m.neon ? 'n' : '', m.glass ? 'g' : '', m.transparency ?? 0].join('|');
    if (!mats.has(key)) { const tint = map ? (m.tint ?? [1, 1, 1]) : m.vrgb ? [1, 1, 1] : (m.color ?? [.6, .6, .6]), op = m.glass ? .45 : 1 - (m.transparency ?? 0);
      const mat = new T.MeshStandardMaterial({color: new T.Color().setRGB(...tint, T.SRGBColorSpace), map, vertexColors: !!m.vrgb, roughness: .7, metalness: 0, transparent: op < 1, opacity: op, alphaTest: map ? .3 : 0, side: T.DoubleSide});
      if (m.neon) { mat.emissive = new T.Color(1, 1, 1); mat.emissiveIntensity = .6; }
      mat.name = 'roblox-prop:' + item.id; mat.userData.roblox = {role: 'prop', id: item.id}; mats.set(key, mat); }
    return mats.get(key); };
  for (const m of item.meshes ?? []) {
    let g;
    if (m.prim) {
      const {shape, size, cf} = m.prim; g = shape === 0 ? new T.SphereGeometry(.5, 16, 12) : shape === 2 ? new T.CylinderGeometry(.5, .5, 1, 20).rotateZ(Math.PI / 2) : new T.BoxGeometry(1, 1, 1);
      if (shape === 'wedge') { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) < 0) p.setZ(i, .5); g.computeVertexNormals(); }
      g.scale(...size); const r = cf.rot, M = new T.Matrix4().set(r[0], r[1], r[2], cf.pos[0], r[3], r[4], r[5], cf.pos[1], r[6], r[7], r[8], cf.pos[2], 0, 0, 0, 1);
      g.applyMatrix4(M); g.applyMatrix4(new T.Matrix4().makeRotationY(Math.PI));
    } else g = meshGeometry(T, m);
    const mesh = new T.Mesh(g, matFor(m, robloxTexture(T, base, m.tex))); mesh.castShadow = shadows; mesh.receiveShadow = true; mesh.name = m.name ?? 'part'; inner.add(mesh);
  }
  const box = new T.Box3().setFromObject(inner), sz = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()), k = height ? height / (sz.y || 1) : 1;
  inner.position.set(-c.x, -box.min.y, -c.z);
  const fitted = new T.Group(); fitted.add(inner); fitted.scale.setScalar(k);
  const prop = new T.Group(); prop.add(fitted); prop.name = 'roblox-prop:' + item.id; prop.userData = {roblox: {role: 'prop', id: item.id, name: item.name}, size: sz.clone().multiplyScalar(k).toArray()};
  return prop;
}

// ---- C1 candidate fit (pure, Node-testable) -----------------------------------------------------------------------------------------
// Hair must not poke through a worn hat (both in the head frame, our axes, head centre = origin). The hat's outer surface is a height field top(x, z)
// (max y of its vertices per cell, gaps filled from the nearest filled cell); a hair vertex pokes when its y > top - clear. The search pushes the hair
// down (≤ maxDrop studs) and then scales it about the head centre (≤ maxScale = 8 %); the cheapest (drop, scale) with zero pokes wins.
export function hatTop(hatP, cell = .1) {
  const m = new Map(), key = (i, j) => i + ',' + j;
  for (let n = 0; n < hatP.length; n += 3) { const k = key(Math.floor(hatP[n] / cell), Math.floor(hatP[n + 2] / cell)); m.set(k, Math.max(m.get(k) ?? -Infinity, hatP[n + 1])); }
  return (x, z) => { const i = Math.floor(x / cell), j = Math.floor(z / cell); if (m.has(key(i, j))) return m.get(key(i, j));
    let best = null; for (let r = 1; r <= 2 && best == null; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const v = m.get(key(i + a, j + b)); if (v != null && (best == null || v > best)) best = v; } return best; };
}
export function pokeCount(hairP, top, {drop = 0, scale = 1, clear = .03} = {}) {
  let n = 0, worst = 0; for (let i = 0; i < hairP.length; i += 3) { const x = hairP[i] * scale, y = hairP[i + 1] * scale - drop, z = hairP[i + 2] * scale, t = top(x, z); if (t != null && y > t - clear) { n++; worst = Math.max(worst, y - (t - clear)); } }
  return {pokes: n, worst: +worst.toFixed(3)};
}
export function fitHairUnderHat(hairP, hatP, {maxDrop = .12, maxScale = .08, clear = .03, cell = .1} = {}) {
  const top = hatTop(hatP, cell), base = pokeCount(hairP, top, {clear}); if (!base.pokes) return {drop: 0, scale: 1, before: base, after: base, pass: true};
  let best = null;
  for (let d = 0; d <= maxDrop + 1e-9; d += .01) for (let s = 0; s <= maxScale + 1e-9; s += .01) { const k = 1 - s, r = pokeCount(hairP, top, {drop: d, scale: k, clear}); if (r.pokes) continue; const cost = d / maxDrop + s / maxScale; if (!best || cost < best.cost) best = {drop: +d.toFixed(2), scale: +k.toFixed(2), after: r, cost}; }
  if (best) return {drop: best.drop, scale: best.scale, before: base, after: best.after, pass: true};
  const w = pokeCount(hairP, top, {drop: maxDrop, scale: 1 - maxScale, clear}); return {drop: maxDrop, scale: +(1 - maxScale).toFixed(2), before: base, after: w, pass: false};
}
// the hat's seat on the head (head 1.2 wide: half-width .6): the rim wraps the head (inner radius ≈ .6, rim at / below the brow), nothing floats
export function hatSeat(hatP, {half = .6} = {}) {
  let lo = Infinity, hi = -Infinity; for (let i = 1; i < hatP.length; i += 3) { lo = Math.min(lo, hatP[i]); hi = Math.max(hi, hatP[i]); }
  let rin = Infinity, n = 0; for (let i = 0; i < hatP.length; i += 3) if (hatP[i + 1] < lo + .06) { rin = Math.min(rin, Math.hypot(hatP[i], hatP[i + 2])); n++; }
  return {rimY: +lo.toFixed(3), crownY: +hi.toFixed(3), rimInnerR: +rin.toFixed(3), rimVerts: n, gap: +Math.max(0, rin - half).toFixed(3)};
}
