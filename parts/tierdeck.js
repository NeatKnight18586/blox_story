// parts/tierdeck.js — W-SETS WALKABLE TIER DECKS (THE LAST FLOOR; owner-approved NEW KIT 2026-12-10, PREFLIGHT W-SETS). Opt-in: nothing loads it unless asked.
// A walkable FLOOR on each cloud tier, riding the stalk's tier frame (parts/beanstalk.js tierFrames: it tilts with the lean / bend), so sets and characters
// attached to it tilt together (row 31 later). Pure in t: the frame is a function of the stalk pose only (stalkJoints(spec, seq, t) → stalkSpine → tierFrames),
// so farm shards agree.
//   · deckFrame(tf)              the tier frame as an orthonormal basis {o, x, y, z}: y = the tier normal (the chain tangent), x / z = world X / Z carried by the
//                                SHORTEST rotation from world up to the normal — exactly three's Quaternion.setFromUnitVectors(up, normal), which is how
//                                createStalk orients the tier groups (beanstalk.js set()). So a child of the tier group and deckToWorld() agree to 1e-9.
//   · deckToWorld(F, [u, h, v])  a point in the deck's local frame (u, v across the deck, h along the normal) → world
//   · deckAttach(F, {at, h, yaw}) the full transform (position + the basis turned by yaw round the deck normal) for a set piece / a character
//   · padSurface(pad, u, v)      the soft cloud floor's top height (local h) at (u, v): floor + gentle puffs, rolling down at the rim; null outside the pad
//   · standH(pad, u, v)          where a FOOT rests: the surface minus TIERDECK.sink (the feet sink a little into the soft top layer, never to the knees)
//   · onDeck(F, pad, p)          a world point → {inside, h, gap}: is it over the pad and how far above (+) / below (−) the stand height (the "stays on the deck" check)
// Render part (three): createDeckPad(T, pad, {tint, seed}) → a Group (add it to the tier group): the CUSHION (a polar mesh, puffy top, rolled noisy rim whose last
// stretch dissolves through alpha-hashed noise: no hard grey slab edge) + FUZZ SHELLS (TIERDECK.shells layers of the same surface lifted 0…fuzz studs, each
// alpha-tested against one fbm noise map at a rising threshold: the soft top layer the feet sink into). Same tint rule as the volume decks (tier tint → white .75)
// and lit only by the scene's one sun + one HDRI (MeshStandard, roughness 1): consistent with the approved cloudvol look, no per-shot light.
import {fbm2} from './cloudvol.js';

export const TIERDECK = {
  sink: .2,                      // studs the sole sits below the cushion top (R6 leg = 2 studs: the shoe disappears into fluff, the shin stays clear)
  fuzz: .6, shells: 4, alpha: [.34, .48, .6, .72],   // the soft top layer: shell k at h = fuzz·(k+1)/shells, drawn where noise > alpha[k]
  noiseRes: 256, noiseStuds: 9,  // the fuzz noise map (one tile = noiseStuds studs)
  puff: {amp: .55, scale: 14},   // gentle puffs on the walkable top (studs)
  rim: {noise: .12, roll: .78, drop: 5, fade: .9},   // radius × (1 ± noise); the top rolls down from roll·r to r by `drop` studs; alpha fades over the last (1 − fade)
  rings: 48, segs: 144,
};

// W-SETS 2 ISLANDS (owner-approved rule 1, 2026-12-16: "islands, not plains"; opt-in: a pad with o = TIERDECK_ISLAND, centred on the stalk axis): each tier deck is a
// cloud ISLAND of limited radius round the stems: a billowy, uneven top (two octaves of domes), a broken rim (low lobes + high-frequency billows: bays and
// bulges, never a circle), a rounded edge that rolls over into a thick BELLY underneath (the island reads as a floating cloud from the side, the drop under it),
// and WISPS: small soft puffs drifting at the feet (fuzz-shell material, not occluders). The walkable top / stand height / gates are the same pure functions.
export const TIERDECK_ISLAND = {...TIERDECK,
  shells: 0,                                       // no fuzz shells on an island (their fine grain read as snow): the soft top = domes + tufts
  puff: {amp: 2.6, scale: 26},
  rim: {noise: .16, hf: [.07, 7.5], roll: .95, drop: 7, fade: 1},
  billows: {lumps: .24, rows: [{inK: 1, r: [5, 11], spacing: .9, push: .3, lip: .2}, {inK: .965, r: [3, 6.5], spacing: 1.8, push: 0, lip: .05}, {belly: .62, r: [6, 13], spacing: 1}, {belly: .82, r: [5, 11], spacing: 1.1}]},   // the puff balls: the rim ring, a sparser crown just inside (higher), two belly rows
  belly: {depth: .15, noise: .5, scale: 34},       // the underside: up to depth × r below the rim, bulging (fbm), meeting the top at the rim
  wisps: {n: 16, r: [.5, 1.3], h: [-.25, .05], spread: 7, flat: .4},   // TUFTS at the feet: small squashed puffs round the people + scattered over the top   // per cluster centre: n puffs within `spread` studs (+ the same number scattered over the walkable top)
  walkK: .99,                                      // the walkable top reaches the start of the rim's roll-off (people stand at the edge)
  rings: 56, segs: 240,
};

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// R = the shortest rotation taking up = [0, 1, 0] to n (Rodrigues with k = up × n, c = up · n): R v = v c + (k × v) + k (k · v) / (1 + c)
export function rotUpTo(n, v) { const c = n[1], k = [n[2], 0, -n[0]]; if (c < -1 + 1e-12) return [v[0], -v[1], -v[2]];
  return add(add(mul(v, c), cross(k, v)), mul(k, dot(k, v) / (1 + c))); }
export function deckFrame(tf) { const y = nrm(tf.normal); return {name: tf.name, o: [...tf.c], x: nrm(rotUpTo(y, [1, 0, 0])), y, z: nrm(rotUpTo(y, [0, 0, 1])), tiltDeg: tf.tiltDeg}; }
export const deckToWorld = (F, [u, h, v]) => add(F.o, add(mul(F.x, u), add(mul(F.y, h), mul(F.z, v))));
export function worldToDeck(F, p) { const d = [p[0] - F.o[0], p[1] - F.o[1], p[2] - F.o[2]]; return [dot(d, F.x), dot(d, F.y), dot(d, F.z)]; }
// a set piece / character: at = [u, v] on the deck, h = local height, yaw (deg) round the deck normal (0 = facing local +z). basis columns = x', y, z' (world).
export function deckAttach(F, {at = [0, 0], h = 0, yaw = 0} = {}) { const a = yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const x = add(mul(F.x, c), mul(F.z, -s)), z = add(mul(F.x, s), mul(F.z, c)); return {position: deckToWorld(F, [at[0], h, at[1]]), x, y: [...F.y], z}; }

// ---- the pad (pure): {c: [u, v], r, floor, seed} in the tier group's local frame. The rim radius wanders with angle (fbm, deterministic).
// W-SETS 2 (opt-in): a pad may carry its own options (pad.o, e.g. TIERDECK_ISLAND): every pure function below then uses them (a pad without .o = TIERDECK, as before)
const OPT = (pad, o) => pad.o ?? o;
export const padRim = (pad, th, o = TIERDECK) => { o = OPT(pad, o); const sd = (pad.seed | 0) + 41, hf = o.rim.hf;
  return pad.r * (1 + o.rim.noise * (2 * fbm2(Math.cos(th) * 2.2 + 7, Math.sin(th) * 2.2 + 3, sd) - 1) + (hf ? hf[0] * (2 * fbm2(Math.cos(th) * hf[1] + 13, Math.sin(th) * hf[1] + 5, sd + 7) - 1) : 0)); };
export function padSurface(pad, u, v, o = TIERDECK) { o = OPT(pad, o); const du = u - pad.c[0], dv = v - pad.c[1], d = Math.hypot(du, dv), R = padRim(pad, Math.atan2(dv, du), o); if (d > R) return null;
  const top = pad.floor + o.puff.amp * (fbm2(u / o.puff.scale, v / o.puff.scale, (pad.seed | 0) + 3) * 2 - 1) + (o.puff.amp2 ? o.puff.amp2 * (fbm2(u / o.puff.scale2, v / o.puff.scale2, (pad.seed | 0) + 23) * 2 - 1) : 0);
  return top - o.rim.drop * sm(o.rim.roll * R, R, d); }
export const standH = (pad, u, v, o = TIERDECK) => { o = OPT(pad, o); const s = padSurface(pad, u, v, o); return s == null ? null : s - o.sink; };
// the walkable part: the flat top inside roll × rim (the rim's roll-off is not for standing)
export function walkable(pad, u, v, o = TIERDECK) { o = OPT(pad, o); const du = u - pad.c[0], dv = v - pad.c[1]; return Math.hypot(du, dv) <= o.rim.roll * padRim(pad, Math.atan2(dv, du), o) * (o.walkK ?? .95); }
// a world point (a foot) against a pad: inside = over the walkable top; gap = the point's local h − standH (0 = resting exactly, the sink included)
export function onDeck(F, pad, p, o = TIERDECK) { o = OPT(pad, o); const [u, h, v] = worldToDeck(F, p), s = standH(pad, u, v, o); return {inside: s != null && walkable(pad, u, v, o), h, gap: s == null ? null : h - s, u, v}; }

// ---- three --------------------------------------------------------------------------------------------------------------------------------------------------
export function fuzzNoise(T, o = TIERDECK, seed = 5) { const N = o.noiseRes, d = new Uint8Array(N * N * 4), P = 12;   // tileable: the fbm sampled on a torus
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, b = j / N * 2 * Math.PI;
    const n = .65 * fbm2(Math.cos(a) * P / 6.28 + 9 + Math.cos(b) * 1.3, Math.sin(a) * P / 6.28 + 4 + Math.sin(b) * 1.3, seed) + .35 * fbm2(Math.cos(a) * P / 2.1 + Math.sin(b) * 3.1, Math.sin(a) * P / 2.1 + Math.cos(b) * 3.1, seed + 9);
    const v = Math.round(255 * Math.min(1, Math.max(0, (n - .2) / .6))); d.set([v, v, v, 255], (j * N + i) * 4); }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
let NOISE = null, WISP = null;
// W-SETS 2: one soft wisp sprite (white, alpha = an elongated radial falloff × fbm streaks; deterministic): drifting mist sheets at the feet
export function wispTexture(T, N = 128, seed = 19) { const d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5) / N * 2 - 1, y = (j + .5) / N * 2 - 1, r = Math.hypot(x, y), fall = Math.max(0, 1 - r) ** 1.6;
    const n = fbm2(x * 3.1 + 5, y * 7.3 + 2, seed) * .7 + fbm2(x * 9 + 1, y * 17 + 8, seed + 3) * .3, a = Math.round(255 * Math.min(1, Math.max(0, fall * (n * 1.9 - .45)))); d.set([255, 255, 255, a], (j * N + i) * 4); }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
// the cushion: rings × segs polar grid on the pad; uv = (u, v) / noiseStuds (the fuzz map tiles in studs); vertex alpha via the rim fade (alphaHash: no sorting)
function padGeometry(T, pad, lift, o) { const {rings, segs} = o, P = [], UV = [], A = [], I = [];
  for (let r = 0; r <= rings; r++) for (let s = 0; s < segs; s++) { const th = s / segs * 2 * Math.PI, R = padRim(pad, th, o), q = r / rings, d = R * (1 - (1 - q) ** 1.6);
    const u = pad.c[0] + Math.cos(th) * d, v = pad.c[1] + Math.sin(th) * d, h = padSurface(pad, u, v, o) ?? pad.floor - o.rim.drop;
    P.push(u, h + lift, v); UV.push(u / o.noiseStuds, v / o.noiseStuds); A.push(1 - sm(o.rim.fade * R, R, d)); }
  for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) { const a = r * segs + s, b = r * segs + (s + 1) % segs, c = a + segs, e = b + segs; I.push(a, c, b, b, c, e); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
  g.setAttribute('rim', new T.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeVertexNormals(); return g; }
// rim alpha × (shell: the noise map > threshold) through alphaHash (dithered, order-free, casts a matching soft shadow)
// grad (opt-in, REEL 2 CLOUDTONE): a vertical tone in the deck's own frame: `under` below y0 → the tint above y1 (a darker belly + a lit top read as
// CLOUD, not snow), plus an optional emissive glow (the Gold tier's warm light). Without grad the material is exactly as before.
function cloudMat(T, tint, {map = null, thr = 0, grad = null, rimAttr = true} = {}) { const m = new T.MeshStandardMaterial({color: tint, roughness: 1, metalness: 0, alphaHash: true, side: T.DoubleSide});
  if (grad?.emissive) { m.emissive = new T.Color(grad.emissive); m.emissiveIntensity = grad.glow ?? .15; }
  m.onBeforeCompile = sh => { sh.uniforms.uNoise = {value: map}; sh.uniforms.uThr = {value: thr};
    if (grad) { sh.uniforms.uUnder = {value: new T.Color(grad.under)}; sh.uniforms.uGy = {value: new T.Vector2(grad.y0, grad.y1)}; }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${rimAttr ? 'attribute float rim;' : ''} varying float vRim; varying vec2 vPadUv;${grad ? ' varying float vGy;' : ''}`).replace('#include <uv_vertex>', `#include <uv_vertex>\nvRim = ${rimAttr ? 'rim' : '1.0'}; vPadUv = uv;`);
    if (grad) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 gyP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ngyP = instanceMatrix * gyP;\n#endif\nvGy = gyP.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vRim; varying vec2 vPadUv; uniform sampler2D uNoise; uniform float uThr;${grad ? ' varying float vGy; uniform vec3 uUnder; uniform vec2 uGy;' : ''}`)
      .replace('#include <alphahash_fragment>', `diffuseColor.a *= vRim;\n${map ? 'diffuseColor.a *= smoothstep(uThr, uThr + 0.08, texture2D(uNoise, vPadUv).r);' : ''}\n${grad ? 'diffuseColor.rgb = mix(uUnder, diffuseColor.rgb, smoothstep(uGy.x, uGy.y, vGy));' : ''}\n#include <alphahash_fragment>`); };
  m.customProgramCacheKey = () => 'tierdeck' + (map ? 'shell' : 'base') + (grad ? 'grad' + (rimAttr ? '' : 'norim') : ''); return m; }

// CLOUDTONE (REEL 2, opt-in; fix list 6 "the tiers read as CLOUD, not snow; light rises with rank"): per tier the lit top colour, the belly colour
// (cool, darker: the underside in its own shade), the gradient band in the deck's frame (studs) and the Gold tier's warm glow. Off-white tops (never #fff),
// a low value range on Mist, warm cream on Gold (docs/FIXROUND_RESEARCH.md: soft edges, darker underside, silver lining, low value range).
export const CLOUDTONE = {
  mist:  {top: '#c9d0d8', under: '#7d8796', y0: -22, y1: 1.5},
  rain:  {top: '#d6dce2', under: '#8a93a0', y0: -22, y1: 1.5},
  white: {top: '#f1efe9', under: '#a7adba', y0: -22, y1: 1.5},
  gold:  {top: '#f7e6c4', under: '#b89a78', y0: -22, y1: 1.5, emissive: '#ffcf86', glow: .12},
  last:  {top: '#fbe9c8', under: '#bfa07c', y0: -14, y1: 1.5, emissive: '#ffd59a', glow: .1},
};
// CLOUDTONE_DRESS (WORLD DRESSING, opt-in &dress=1; owner: "decks must not read as sand or snow"): soft OFF-WHITE tops (never #fff, never cream / sand: the Gold
// top only a breath warmer than White, the warm sun does the rest), COOL GREY bellies (the underside in its own shade), a low value range on Mist / Rain.
export const CLOUDTONE_DRESS = {
  mist:  {top: '#d3d8dd', under: '#7f8794', y0: -24, y1: 1.5},
  rain:  {top: '#dde1e5', under: '#868e9b', y0: -24, y1: 1.5},
  white: {top: '#eeeeeb', under: '#959cab', y0: -24, y1: 1.5},
  gold:  {top: '#f1eee6', under: '#9aa1ae', y0: -24, y1: 1.5},
  last:  {top: '#f2f0ea', under: '#a2a8b4', y0: -16, y1: 1.5},
};
// retone a built island in place (opt-in): every deckpad-* mesh of group g gets the CLOUDTONE material of its tier. Returns the number of meshes changed.
export function toneDeck(T, g, tone) { let n = 0; g.traverse(o => { if (!o.isMesh || !/^deckpad-/.test(o.name)) return; const hasRim = !!o.geometry.getAttribute('rim');
  const old = o.material; o.material = cloudMat(T, new T.Color(tone.top), {grad: tone, rimAttr: hasRim}); old?.dispose?.(); n++; }); return n; }
export function createDeckPad(T, pad, {tint = '#ffffff', o = TIERDECK} = {}) { NOISE ??= fuzzNoise(T, o); const g = new T.Group(); g.name = 'deckpad-' + (pad.name ?? 'pad');
  const col = new T.Color(tint).lerp(new T.Color('#ffffff'), .75), base = new T.Mesh(padGeometry(T, pad, 0, o), cloudMat(T, col)); base.name = 'deckpad-cushion'; base.castShadow = true; base.receiveShadow = true; g.add(base);
  for (let k = 0; k < o.shells; k++) { const sh = new T.Mesh(padGeometry(T, pad, o.fuzz * (k + 1) / o.shells, o), cloudMat(T, col, {map: NOISE, thr: o.alpha[k]})); sh.name = 'deckpad-fuzz' + k; sh.castShadow = false; sh.receiveShadow = true; g.add(sh); }
  g.userData.pad = pad; return g; }
// W-SETS 2: the island's underside height at (u, v) (pure): from the rim (the top's own rolled edge height) down to floor − drop − depth × r under the middle
export function padBelly(pad, u, v, o = TIERDECK_ISLAND) { o = OPT(pad, o); const b = o.belly ?? TIERDECK_ISLAND.belly, du = u - pad.c[0], dv = v - pad.c[1], d = Math.hypot(du, dv), R = padRim(pad, Math.atan2(dv, du), o); if (d > R) return null;
  const k = Math.sqrt(Math.max(0, 1 - (d / R) ** 2)), n = fbm2(u / b.scale + 31, v / b.scale, (pad.seed | 0) + 61); return pad.floor - o.rim.drop - b.depth * pad.r * k * (1 - b.noise + 2 * b.noise * n); }
// wisp spots (pure, deterministic): clusters round `at` ([[u, v], ...]: the people, the doors) + the same number scattered over the walkable top → [[u, h, v, r]]
export function wispSpots(pad, at = [], o = TIERDECK_ISLAND) { o = OPT(pad, o); const W = o.wisps ?? TIERDECK_ISLAND.wisps, out = [], sd = (pad.seed | 0) * 131;
  const put = (u, v, k) => { if (!walkable(pad, u, v)) return; const s = padSurface(pad, u, v); const f = ((k * 7919 + sd) % 101) / 101, g = ((k * 104729 + sd) % 97) / 97; out.push([u, s + W.h[0] + (W.h[1] - W.h[0]) * g, v, W.r[0] + (W.r[1] - W.r[0]) * f]); };
  let k = 0; for (const [cu, cv] of at) for (let i = 0; i < W.n; i++, k++) { const a = k * 2.39996, rr = W.spread * Math.sqrt((i + .5) / W.n); put(cu + Math.cos(a) * rr, cv + Math.sin(a) * rr, k); }
  const N = W.n * Math.max(1, at.length); for (let i = 0; i < N; i++, k++) { const a = k * 2.39996, rr = pad.r * o.rim.roll * .9 * Math.sqrt((i + .5) / N); put(pad.c[0] + Math.cos(a) * rr, pad.c[1] + Math.sin(a) * rr, k); }
  return out; }
function bellyGeometry(T, pad, o) { const {rings, segs} = o, P = [], UV = [], A = [], I = [];
  for (let r = 0; r <= rings; r++) for (let s = 0; s < segs; s++) { const th = s / segs * 2 * Math.PI, R = padRim(pad, th, o), q = r / rings, d = R * (1 - (1 - q) ** 1.6);
    const u = pad.c[0] + Math.cos(th) * d, v = pad.c[1] + Math.sin(th) * d; P.push(u, padBelly(pad, u, v, o) ?? pad.floor - o.rim.drop, v); UV.push(u / o.noiseStuds, v / o.noiseStuds); A.push(1 - sm(o.rim.fade * R, R, d)); }
  for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) { const a = r * segs + s, b = r * segs + (s + 1) % segs, c = a + segs, e = b + segs; I.push(a, b, c, b, e, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
  g.setAttribute('rim', new T.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeVertexNormals(); return g; }
// W-SETS 2: the BILLOWS (pure, deterministic): puff balls packed along the rim (each centre a little inside the rim, its top a low lip above the floor) and
// rows under the belly (smaller, further in, lower), so the edge reads as a heap of soft cloud puffs, never a flat skirt → [[u, h, v, r]]
export function billowSpots(pad, o = TIERDECK_ISLAND) { o = OPT(pad, o); const B = o.billows ?? TIERDECK_ISLAND.billows, out = [], sd = (pad.seed | 0) * 7 + 3; let k = 0;
  for (const row of B.rows) { const inK = row.belly ?? row.inK; let th = ((sd * 37 + out.length) % 100) / 100; const C = 2 * Math.PI * pad.r * inK;
    while (th < 2 * Math.PI && k < 3000) { const f = ((k * 7919 + sd) % 101) / 101, g = ((k * 104729 + sd) % 97) / 97, rb = row.r[0] + (row.r[1] - row.r[0]) * f, Rr = padRim(pad, th, o) * inK;
      const u = pad.c[0] + Math.cos(th) * (Rr - rb * (row.push ?? 0)), v = pad.c[1] + Math.sin(th) * (Rr - rb * (row.push ?? 0));
      const h = row.belly == null ? pad.floor - o.rim.drop * (row.inK < 1 ? .35 : 1) - row.lip * rb - 2 * g : (padBelly(pad, u, v, o) ?? pad.floor - o.rim.drop) + rb * .45;
      out.push([u, h, v, rb]); th += rb * row.spacing * 2 / (C / (2 * Math.PI)) * (.7 + .6 * g); k++; } }
  return out; }
// one lumpy puff (an icosphere displaced by a smooth fbm: cauliflower lumps), reused by every billow instance
function puffGeometry(T, lumps = .22) { const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = fbm2(x * 2.1 + z * 1.3 + 4, y * 2.3 - z * .7 + 9, 5) * .65 + fbm2(x * 5.3 - y * 2 + 1, z * 5.1 + y + 3, 6) * .35, k = 1 + lumps * (2 * n - 1); p.setXYZ(i, x * k, y * k * .82, z * k); }
  const nr = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = new T.Vector3(p.getX(i), p.getY(i) / .82, p.getZ(i)).normalize(); nr.setXYZ(i, v.x, v.y / .82, v.z); } nr.needsUpdate = true;   // smooth: the sphere's own normals (no facets)
  g.normalizeNormals(); g.setAttribute('rim', new T.Float32BufferAttribute(new Float32Array(p.count).fill(1), 1)); return g; }
// an island deck: the pad (cushion + fuzz shells, createDeckPad) + the BELLY + the WISPS (named deckpad-fuzz-wisp*: soft, never an occluder in the masks / ray tests)
export function createDeckIsland(T, pad, {tint = '#ffffff', wispAt = [], o = TIERDECK_ISLAND} = {}) { pad = {...pad, o: pad.o ?? o}; const g = createDeckPad(T, pad, {tint, o: pad.o}); g.name = 'deckisland-' + (pad.name ?? 'pad');
  const col = new T.Color(tint).lerp(new T.Color('#ffffff'), .75), belly = new T.Mesh(bellyGeometry(T, pad, pad.o), cloudMat(T, col)); belly.name = 'deckpad-belly'; belly.castShadow = true; belly.receiveShadow = true; g.add(belly);
  const BS = billowSpots(pad, pad.o), bill = new T.InstancedMesh(puffGeometry(T, (pad.o.billows ?? TIERDECK_ISLAND.billows).lumps), cloudMat(T, col), BS.length), M4 = new T.Matrix4(), Q4 = new T.Quaternion();
  BS.forEach(([u, h, v, r], k) => { Q4.setFromAxisAngle(new T.Vector3(0, 1, 0), k * 2.17); M4.compose(new T.Vector3(u, h, v), Q4, new T.Vector3(r, r, r)); bill.setMatrixAt(k, M4); });
  bill.instanceMatrix.needsUpdate = true; bill.name = 'deckpad-billows'; bill.castShadow = true; bill.receiveShadow = true; bill.computeBoundingSphere(); g.add(bill); g.userData.billows = BS.length;
  const W = pad.o.wisps ?? TIERDECK_ISLAND.wisps, WS = wispSpots(pad, wispAt, pad.o), wg = new T.InstancedMesh(puffGeometry(T, .3), cloudMat(T, col), Math.max(1, WS.length));
  WS.forEach(([u, h, v, r], k) => { Q4.setFromAxisAngle(new T.Vector3(0, 1, 0), k * 1.7); M4.compose(new T.Vector3(u, h, v), Q4, new T.Vector3(r * 1.3, r * W.flat, r)); wg.setMatrixAt(k, M4); });
  wg.count = WS.length; wg.instanceMatrix.needsUpdate = true; wg.name = 'deckpad-fuzz-tufts'; wg.castShadow = false; wg.receiveShadow = true; wg.computeBoundingSphere();
  g.add(wg); g.userData.pad = pad; return g; }
// put a three Object3D onto a deck: as a CHILD of the tier group (it rides the frame: lean / bend tilt it with everything else), at local (u, h, v), yaw round the normal
export function attachToDeck(tierGroup, obj, {at = [0, 0], h = 0, yaw = 0} = {}) { tierGroup.add(obj); obj.position.set(at[0], h, at[1]); obj.rotation.set(0, yaw * Math.PI / 180, 0); obj.updateMatrixWorld(true); return obj; }
