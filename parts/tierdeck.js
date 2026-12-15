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
export const padRim = (pad, th, o = TIERDECK) => pad.r * (1 + o.rim.noise * (2 * fbm2(Math.cos(th) * 2.2 + 7, Math.sin(th) * 2.2 + 3, (pad.seed | 0) + 41) - 1));
export function padSurface(pad, u, v, o = TIERDECK) { const du = u - pad.c[0], dv = v - pad.c[1], d = Math.hypot(du, dv), R = padRim(pad, Math.atan2(dv, du), o); if (d > R) return null;
  const top = pad.floor + o.puff.amp * (fbm2(u / o.puff.scale, v / o.puff.scale, (pad.seed | 0) + 3) * 2 - 1);
  return top - o.rim.drop * sm(o.rim.roll * R, R, d); }
export const standH = (pad, u, v, o = TIERDECK) => { const s = padSurface(pad, u, v, o); return s == null ? null : s - o.sink; };
// the walkable part: the flat top inside roll × rim (the rim's roll-off is not for standing)
export function walkable(pad, u, v, o = TIERDECK) { const du = u - pad.c[0], dv = v - pad.c[1]; return Math.hypot(du, dv) <= o.rim.roll * padRim(pad, Math.atan2(dv, du), o) * .95; }
// a world point (a foot) against a pad: inside = over the walkable top; gap = the point's local h − standH (0 = resting exactly, the sink included)
export function onDeck(F, pad, p, o = TIERDECK) { const [u, h, v] = worldToDeck(F, p), s = standH(pad, u, v, o); return {inside: s != null && walkable(pad, u, v, o), h, gap: s == null ? null : h - s, u, v}; }

// ---- three --------------------------------------------------------------------------------------------------------------------------------------------------
export function fuzzNoise(T, o = TIERDECK, seed = 5) { const N = o.noiseRes, d = new Uint8Array(N * N * 4), P = 12;   // tileable: the fbm sampled on a torus
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, b = j / N * 2 * Math.PI;
    const n = .65 * fbm2(Math.cos(a) * P / 6.28 + 9 + Math.cos(b) * 1.3, Math.sin(a) * P / 6.28 + 4 + Math.sin(b) * 1.3, seed) + .35 * fbm2(Math.cos(a) * P / 2.1 + Math.sin(b) * 3.1, Math.sin(a) * P / 2.1 + Math.cos(b) * 3.1, seed + 9);
    const v = Math.round(255 * Math.min(1, Math.max(0, (n - .2) / .6))); d.set([v, v, v, 255], (j * N + i) * 4); }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
let NOISE = null;
// the cushion: rings × segs polar grid on the pad; uv = (u, v) / noiseStuds (the fuzz map tiles in studs); vertex alpha via the rim fade (alphaHash: no sorting)
function padGeometry(T, pad, lift, o) { const {rings, segs} = o, P = [], UV = [], A = [], I = [];
  for (let r = 0; r <= rings; r++) for (let s = 0; s < segs; s++) { const th = s / segs * 2 * Math.PI, R = padRim(pad, th, o), q = r / rings, d = R * (1 - (1 - q) ** 1.6);
    const u = pad.c[0] + Math.cos(th) * d, v = pad.c[1] + Math.sin(th) * d, h = padSurface(pad, u, v, o) ?? pad.floor - o.rim.drop;
    P.push(u, h + lift, v); UV.push(u / o.noiseStuds, v / o.noiseStuds); A.push(1 - sm(o.rim.fade * R, R, d)); }
  for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) { const a = r * segs + s, b = r * segs + (s + 1) % segs, c = a + segs, e = b + segs; I.push(a, c, b, b, c, e); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
  g.setAttribute('rim', new T.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeVertexNormals(); return g; }
// rim alpha × (shell: the noise map > threshold) through alphaHash (dithered, order-free, casts a matching soft shadow)
function cloudMat(T, tint, {map = null, thr = 0} = {}) { const m = new T.MeshStandardMaterial({color: tint, roughness: 1, metalness: 0, alphaHash: true, side: T.DoubleSide});
  m.onBeforeCompile = sh => { sh.uniforms.uNoise = {value: map}; sh.uniforms.uThr = {value: thr};
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float rim; varying float vRim; varying vec2 vPadUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvRim = rim; vPadUv = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRim; varying vec2 vPadUv; uniform sampler2D uNoise; uniform float uThr;')
      .replace('#include <alphahash_fragment>', `diffuseColor.a *= vRim;\n${map ? 'diffuseColor.a *= smoothstep(uThr, uThr + 0.08, texture2D(uNoise, vPadUv).r);' : ''}\n#include <alphahash_fragment>`); };
  m.customProgramCacheKey = () => 'tierdeck' + (map ? 'shell' : 'base'); return m; }
export function createDeckPad(T, pad, {tint = '#ffffff', o = TIERDECK} = {}) { NOISE ??= fuzzNoise(T, o); const g = new T.Group(); g.name = 'deckpad-' + (pad.name ?? 'pad');
  const col = new T.Color(tint).lerp(new T.Color('#ffffff'), .75), base = new T.Mesh(padGeometry(T, pad, 0, o), cloudMat(T, col)); base.name = 'deckpad-cushion'; base.castShadow = true; base.receiveShadow = true; g.add(base);
  for (let k = 0; k < o.shells; k++) { const sh = new T.Mesh(padGeometry(T, pad, o.fuzz * (k + 1) / o.shells, o), cloudMat(T, col, {map: NOISE, thr: o.alpha[k]})); sh.name = 'deckpad-fuzz' + k; sh.castShadow = false; sh.receiveShadow = true; g.add(sh); }
  g.userData.pad = pad; return g; }
// put a three Object3D onto a deck: as a CHILD of the tier group (it rides the frame: lean / bend tilt it with everything else), at local (u, h, v), yaw round the normal
export function attachToDeck(tierGroup, obj, {at = [0, 0], h = 0, yaw = 0} = {}) { tierGroup.add(obj); obj.position.set(at[0], h, at[1]); obj.rotation.set(0, yaw * Math.PI / 180, 0); obj.updateMatrixWorld(true); return obj; }
