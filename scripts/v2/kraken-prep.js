// scripts/v2/kraken-prep.js — KRAKEN-1b: the base of the kraken tentacle = ONE arm of the CC-BY-4.0 "Octopus rig" by Dirk.z
// (assets/creatures/octopus_rig, credit in docs/LIBRARY.md). Reads scene.gltf + scene.bin, picks the longest arm chain (20 joints = 18 bones + root + end),
// takes the bind-pose joint positions (inverse bind matrices) and every vertex skinned mainly to that chain, and writes parts/kraken-arm.json:
//   bones: the arm's rest bone lengths (normalised to 1), profile: the arm's cross-section r(s, θ) / r(0) on a 48 × 24 grid (s = arc length 0..1 from
//   the root, θ from the arm's underside = the side facing away from the body's top), taper: mean r(s) / r(0). The kit (parts/kraken.js) sweeps this
//   profile along its bone chain at our scale; the rig's own skin weights decide which vertices belong to the arm.
//   node scripts/v2/kraken-prep.js [--arm 1] [--out parts/kraken-arm.json]
import {readFileSync, writeFileSync} from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DIR = 'assets/creatures/octopus_rig/', OUT = arg('--out', 'parts/kraken-arm.json'), ARM = +arg('--arm', 1);
const g = JSON.parse(readFileSync(DIR + 'scene.gltf', 'utf8')), bin = readFileSync(DIR + 'scene.bin');
const acc = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16}[a.type], C = {5126: Float32Array, 5123: Uint16Array, 5121: Uint8Array, 5125: Uint32Array}[a.componentType];
  const off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride ?? 0, out = new Float64Array(a.count * n);
  if (!stride || stride === n * C.BYTES_PER_ELEMENT) { const src = new C(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + a.count * n * C.BYTES_PER_ELEMENT)); out.set(src); }
  else for (let k = 0; k < a.count; k++) { const src = new C(bin.buffer.slice(bin.byteOffset + off + k * stride, bin.byteOffset + off + k * stride + n * C.BYTES_PER_ELEMENT)); for (let j = 0; j < n; j++) out[k * n + j] = src[j]; }
  return {d: out, n, count: a.count}; };
function inv4(m) { const a = m, o = new Float64Array(16);   // column-major 4x4 inverse (general)
  const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
  const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
  o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
  o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
  o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * det; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det; return o; }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const N = g.nodes, par = {}; N.forEach((n, i) => (n.children ?? []).forEach(c => { par[c] = i; }));
const sk = g.skins[0], J = sk.joints, IBM = acc(sk.inverseBindMatrices).d;
const jointPos = J.map((_, k) => { const m = inv4(IBM.subarray(k * 16, k * 16 + 16)); return [m[12], m[13], m[14]]; });
const leaves = J.filter(j => !(N[j].children ?? []).some(c => J.includes(c)));
const chains = leaves.map(l => { const c = []; let i = l; while (J.includes(i)) { c.unshift(i); i = par[i]; } return c; }).filter(c => c.length >= 12).sort((a, b) => a[1] - b[1]);
const chain = chains[Math.min(ARM, chains.length - 1)].slice(1, -1);   // drop _rootJoint (the body centre) and the _end joint (identity bind matrix = no position)
const jk = chain.map(j => J.indexOf(j)), P = jk.map(k => jointPos[k]), set = new Set(jk);
const prim = g.meshes[0].primitives[0], POS = acc(prim.attributes.POSITION), JO = acc(prim.attributes.JOINTS_0), WE = acc(prim.attributes.WEIGHTS_0);
// arc length of the joint polyline
const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + len(sub(P[i], P[i - 1]))); const L = cum[cum.length - 1];
// body "up" = from the arm's root toward the mean of all joint roots of the other chains' first joints … simpler: the mesh's +Y of the body (the head chain points up)
const head = chains.find(c => c.length < 12) ?? null; let up = [0, 1, 0];
{ const hc = chains.length ? leaves.map(l => { const c = []; let i = l; while (J.includes(i)) { c.unshift(i); i = par[i]; } return c; }).find(c => c.length === 6) : null;
  if (hc) up = nrm(sub(jointPos[J.indexOf(hc[hc.length - 1])], jointPos[J.indexOf(hc[1])])); }
// parallel-transport frames along the polyline: n0 = the component of -up normal to the first segment (= the underside)
const tang = P.map((_, i) => nrm(sub(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)])));
const frames = []; { let n = nrm(sub([-up[0], -up[1], -up[2]], tang[0].map(v => v * dot([-up[0], -up[1], -up[2]], tang[0]))));
  for (let i = 0; i < P.length; i++) { if (i) { const t0 = tang[i - 1], t1 = tang[i], ax = cross(t0, t1), s = len(ax); if (s > 1e-6) { const a = Math.atan2(s, dot(t0, t1)), k = nrm(ax), c = Math.cos(a), sn = Math.sin(a), kv = dot(k, n), kx = cross(k, n); n = nrm([n[0] * c + kx[0] * sn + k[0] * kv * (1 - c), n[1] * c + kx[1] * sn + k[1] * kv * (1 - c), n[2] * c + kx[2] * sn + k[2] * kv * (1 - c)]); } }
    frames.push({t: tang[i], n, b: cross(tang[i], n)}); } }
const S = 48, A = 24, acc2 = Array.from({length: S}, () => Array.from({length: A}, () => [])); let used = 0;
for (let v = 0; v < POS.count; v++) { let best = -1, bw = 0; for (let j = 0; j < 4; j++) { const w = WE.d[v * 4 + j]; if (w > bw) { bw = w; best = JO.d[v * 4 + j]; } } if (!set.has(best)) continue;
  const p = [POS.d[v * 3], POS.d[v * 3 + 1], POS.d[v * 3 + 2]]; let bi = 0, bt = 0, bd = 1e9;
  for (let i = 0; i < P.length - 1; i++) { const d = sub(P[i + 1], P[i]), l2 = dot(d, d), t = Math.max(0, Math.min(1, dot(sub(p, P[i]), d) / l2)), q = [P[i][0] + d[0] * t, P[i][1] + d[1] * t, P[i][2] + d[2] * t], e = len(sub(p, q)); if (e < bd) { bd = e; bi = i; bt = t; } }
  const s = (cum[bi] + bt * (cum[bi + 1] - cum[bi])) / L, F = frames[bi], q = sub(p, [P[bi][0] + (P[bi + 1][0] - P[bi][0]) * bt, P[bi][1] + (P[bi + 1][1] - P[bi][1]) * bt, P[bi][2] + (P[bi + 1][2] - P[bi][2]) * bt]);
  const th = Math.atan2(dot(q, F.b), dot(q, F.n)), si = Math.min(S - 1, Math.floor(s * S)), ai = ((Math.floor((th / (2 * Math.PI) + .5) * A) % A) + A) % A;   // θ = 0 → index A/2 (underside)
  acc2[si][ai].push(bd); used++; }
// median radius per cell; fill holes from neighbours; normalise by the root ring mean
let grid = acc2.map(row => row.map(c => c.length ? c.sort((a, b) => a - b)[c.length >> 1] : null));
for (let pass = 0; pass < 8; pass++) grid = grid.map((row, i) => row.map((r, j) => { if (r != null) return r; const nb = [grid[i][(j + 1) % A], grid[i][(j + A - 1) % A], grid[i - 1]?.[j], grid[i + 1]?.[j]].filter(x => x != null); return nb.length ? nb.reduce((a, b) => a + b) / nb.length : null; }));
const ringMean = grid.map(row => row.reduce((a, b) => a + (b ?? 0), 0) / A), r0 = Math.max(...ringMean.slice(1, 5));
const profile = grid.map((row, i) => row.map(r => +(((r ?? ringMean[i]) / Math.max(1e-6, ringMean[i]))).toFixed(3)));   // shape around the ring (1 = round), the taper is separate
const taper = ringMean.map(r => +(r / r0).toFixed(4));
const out = {source: 'Octopus rig by Dirk.z (CC-BY-4.0), https://sketchfab.com/3d-models/octopus-rig-48f40cb3dfd5473fbb200cf1dcd7b944', chain: chain.map(j => N[j].name), arm: ARM,
  rigLength: +L.toFixed(4), rigRootRadius: +r0.toFixed(4), vertices: used, bones: cum.slice(1).map((c, i) => +((c - cum[i]) / L).toFixed(5)), S, A, thetaZero: 'index A/2 = the underside', taper, profile};
if (process.argv.includes("--debug")) { const h = new Map(); for (let v = 0; v < POS.count; v++) { let best = -1, bw = 0; for (let j = 0; j < 4; j++) { const w = WE.d[v * 4 + j]; if (w > bw) { bw = w; best = JO.d[v * 4 + j]; } } h.set(best, (h.get(best) ?? 0) + 1); } console.log(jk.map(k => k + ":" + (h.get(k) ?? 0)).join(" ")); console.log(P.map(p => p.map(v => v.toFixed(2)).join(",")).join(" | ")); console.log(g.bufferViews[0]); }
writeFileSync(OUT, JSON.stringify(out));
console.log('arm', ARM, 'joints', chain.length, 'bones', out.bones.length, 'vertices', used, 'rig length', out.rigLength, 'root r', out.rigRootRadius, 'taper', taper.filter((_, i) => i % 6 === 0).join(' '));
