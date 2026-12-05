// scripts/v2/ship-real-prep.js — SHIP-3 (farm job `fleet`): the 3 Poly Haven CC0 ships (glTF, 2k, farm cache renders/cache/assets) → the same "digested item" the
// fleet fixture already renders (meshes {name, pos, nrm, uv, idx, pbr}), measured + scaled with parts/shipkit.js (one uniform scale, deck = the current fleet
// ship length: 78 x 1.3 = 101.4 studs, >= 15 R6). Writes renders/cache/ships/<id>.json (item, never tracked) + <id>.ship.json (the per-ship frame) and the numbers
// only to review/sea/ships-real.json.
//   node scripts/v2/ship-real-prep.js [--assets renders/cache/assets] [--out renders/cache/ships] [--json review/sea/ships-real.json] [--scale 1.3] [--synthetic]
// --synthetic = three toy ships with a checker albedo (local smoke test of the fixture without the network; never used in the farm).
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {SHIPKIT, measureShip, scaleFor, r6Fit} from '../../parts/shipkit.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ASSETS = arg('--assets', 'renders/cache/assets'), OUT = arg('--out', 'renders/cache/ships'), JSON_OUT = arg('--json', 'review/sea/ships-real.json'), FS = +arg('--scale', 1.3), SYN = process.argv.includes('--synthetic');
const CT = {5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}, NC = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16};
const r4 = x => Math.round(x * 1e4) / 1e4;

// ---- minimal glTF 2.0 reader: accessors (byteStride, normalized), node transforms (matrix | TRS), triangles only
function readGltf(dir, file) {
  const J = JSON.parse(readFileSync(join(dir, file), 'utf8')), bufs = (J.buffers ?? []).map(b => { if (!b.uri) throw new Error('GLB buffers are not supported'); return b.uri.startsWith('data:') ? Buffer.from(b.uri.split(',')[1], 'base64') : readFileSync(join(dir, decodeURIComponent(b.uri))); });
  const acc = i => { const a = J.accessors[i], bv = J.bufferViews[a.bufferView], B = bufs[bv.buffer], n = NC[a.type], T = CT[a.componentType], es = T.BYTES_PER_ELEMENT, stride = bv.byteStride ?? n * es, off = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), out = new Float64Array(a.count * n);
    const dv = new DataView(B.buffer, B.byteOffset, B.byteLength), get = {5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32'}[a.componentType], norm = a.normalized ? {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}[a.componentType] : 1;
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[get](off + k * stride + c * es, true) / norm; return {data: out, n, count: a.count}; };
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };   // column-major
  const local = n => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = n.scale ?? [1, 1, 1], [tx, ty, tz] = n.translation ?? [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, (2 * (x * y + z * w)) * sx, (2 * (x * z - y * w)) * sx, 0, (2 * (x * y - z * w)) * sy, (1 - 2 * (x * x + z * z)) * sy, (2 * (y * z + x * w)) * sy, 0, (2 * (x * z + y * w)) * sz, (2 * (y * z - x * w)) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1]; };
  const meshes = [], rel = u => u ? join(dir, decodeURIComponent(u)) : null;   // repo-relative path the fixture's server serves
  const tex = (t) => t == null ? null : rel(J.images[J.textures[t.index].source].uri);
  const mat = i => { const m = J.materials?.[i] ?? {}, p = m.pbrMetallicRoughness ?? {};
    return {name: m.name ?? 'mat' + i, color: (p.baseColorFactor ?? [1, 1, 1, 1]).slice(0, 3).map(r4), alpha: m.alphaMode ?? 'OPAQUE', cutoff: m.alphaCutoff ?? .5, double: !!m.doubleSided, rough: p.roughnessFactor ?? 1, metal: p.metallicFactor ?? 1,
      map: tex(p.baseColorTexture), arm: tex(p.metallicRoughnessTexture), normal: tex(m.normalTexture), occ: tex(m.occlusionTexture), emissive: m.emissiveFactor ?? null}; };
  const walk = (ni, M) => { const n = J.nodes[ni], W = mul(M, local(n)); if (n.mesh != null) for (const [pi, p] of J.meshes[n.mesh].primitives.entries()) { if ((p.mode ?? 4) !== 4) continue;
      const P = acc(p.attributes.POSITION), N = p.attributes.NORMAL != null ? acc(p.attributes.NORMAL) : null, U = p.attributes.TEXCOORD_0 != null ? acc(p.attributes.TEXCOORD_0) : null, I = p.indices != null ? acc(p.indices).data : Array.from({length: P.count}, (_, i) => i);
      const pos = new Array(P.count * 3), nrm = N ? new Array(P.count * 3) : null;
      for (let k = 0; k < P.count; k++) { const x = P.data[k * 3], y = P.data[k * 3 + 1], z = P.data[k * 3 + 2]; for (let c = 0; c < 3; c++) pos[k * 3 + c] = r4(W[c] * x + W[4 + c] * y + W[8 + c] * z + W[12 + c]);
        if (N) { const a = N.data[k * 3], b = N.data[k * 3 + 1], d = N.data[k * 3 + 2], v = [0, 1, 2].map(c => W[c] * a + W[4 + c] * b + W[8 + c] * d), l = Math.hypot(...v) || 1; for (let c = 0; c < 3; c++) nrm[k * 3 + c] = r4(v[c] / l); } }
      const det = W[0] * (W[5] * W[10] - W[6] * W[9]) - W[4] * (W[1] * W[10] - W[2] * W[9]) + W[8] * (W[1] * W[6] - W[2] * W[5]), idx = Array.from(I, v => v);
      if (det < 0) for (let k = 0; k + 2 < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }   // a mirrored node flips the winding
      const mt = mat(p.material); meshes.push({name: (n.name ?? 'node' + ni) + '/' + pi + ':' + mt.name, pos, ...(nrm ? {nrm} : {}), ...(U ? {uv: Array.from(U.data, r4)} : {}), idx, pbr: mt}); }
    for (const c of n.children ?? []) walk(c, W); };
  for (const r of J.scenes[J.scene ?? 0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return {meshes, asset: J.asset?.generator ?? ''};
}

// ---- synthetic toy ship (local smoke only): hull box + deck + bowsprit + 2 masts + 2 sail sheets, a checker albedo
function synth(k) {
  const bx = (sx, sy, sz, px, py, pz, pbr) => { const h = [sx / 2, sy / 2, sz / 2], P = [], I = [], N = [], U = [];
    const faces = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
    for (const [n, u, v] of faces) { const b = P.length / 3, c0 = [px, py, pz]; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let q = 0; q < 3; q++) P.push(c0[q] + (n[q] + u[q] * a + v[q] * c) * h[q]); N.push(...n); U.push((a + 1) * 2, (c + 1) * 2); }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    return {name: 'box', pos: P.map(r4), nrm: N, uv: U, idx: I, pbr}; };
  const wood = {name: 'wood', color: [.6, .45, .3], alpha: 'OPAQUE', cutoff: .5, double: false, rough: .9, metal: 0, map: null, arm: null, normal: null, occ: null}, sail = {name: 'sail_cloth', color: [.92, .9, .84], alpha: 'OPAQUE', cutoff: .5, double: true, rough: 1, metal: 0, map: null, arm: null, normal: null, occ: null};
  const s = 1 + k * .08;
  return {meshes: [bx(10 * s, 3, 36 * s, 0, 1.5, 0, wood), bx(9 * s, .2, 30 * s, 0, 3.1, 0, {...wood, name: 'deck', color: [.7, .55, .38]}), bx(.5, .5, 9 * s, 0, 3.6, 22 * s, wood), bx(.6, 18, .6, 0, 12, 6 * s, wood), bx(.6, 15, .6, 0, 10.5, -7 * s, wood), bx(.15, 9, 8 * s, 0, 13, 6 * s, sail), bx(.15, 8, 7 * s, 0, 11, -7 * s, sail)], asset: 'synthetic'};
}

mkdirSync(OUT, {recursive: true});
const man = SYN ? {models: {}} : JSON.parse(readFileSync(join(ASSETS, 'manifest.json'), 'utf8')), rep = {models: [], fail: [], gates: {}};
SHIPKIT.real.forEach((S, k) => {
  let item;
  if (SYN) item = {ok: true, id: S.id, name: S.name, ...synth(k)};
  else { const e = man.models?.[S.slot]; if (!e) { rep.models.push({id: S.id, ok: false, why: 'model slot not in the manifest (fetch-assets.py)'}); rep.fail.push(S.id + ' missing'); return; }
    const g = readGltf(join(ASSETS, e.id), e.file); item = {ok: true, id: S.id, name: S.name, source: e.url, polyhavenId: e.id, ...g}; }
  const m = measureShip(item, null), kk = scaleFor(m, undefined, FS), s2 = x => +(+x).toFixed(2), mats = [...new Set(item.meshes.map(q => q.pbr.name))];
  const row = {id: S.id, key: S.key, polyhaven: item.polyhavenId ?? null, source: item.source ?? null, parts: item.meshes.length, materials: mats.length, materialNames: mats, tris: m.tris, textured: item.meshes.filter(q => q.pbr.map).length,
    before: {overallL: m.overall.L, overallB: m.overall.B, H: m.overall.H, deck: m.deck, deckB: m.deckB, r6OnDeck: r6Fit(m.deck)}, scale: kk,
    after: {overallL: s2(m.overall.L * kk), overallB: s2(m.overall.B * kk), H: s2(m.overall.H * kk), deck: s2(m.deck * kk), deckB: s2(m.deckB * kk), freeboard: s2(m.freeboard * kk), draft: s2(m.draft * kk), r6OnDeck: r6Fit(m.deck * kk)}, bowBy: m.bowBy, heading: m.heading, ok: true};
  if (row.after.deck < SHIPKIT.deckMin - .01) rep.fail.push(`${S.id} deck ${row.after.deck} < ${SHIPKIT.deckMin}`);
  writeFileSync(join(OUT, `${S.id}.json`), JSON.stringify(item)); writeFileSync(join(OUT, `${S.id}.ship.json`), JSON.stringify({id: S.id, keep: null, m, k: kk, fs: FS}));
  rep.models.push(row);
  console.log(`${S.key}: ${m.tris} tris, ${mats.length} materials, deck ${m.deck} → ${row.after.deck} studs (×${kk}), overall ${row.after.overallL} × ${row.after.overallB} × ${row.after.H}, R6 on deck ${row.after.r6OnDeck}, bow by ${m.bowBy}`);
});
rep.gates.deck75 = rep.models.length === SHIPKIT.real.length && rep.models.every(r => r.ok && r.after.deck >= SHIPKIT.deckMin - .01) ? 'PASS' : 'FAIL';
console.log('gate deck75', rep.gates.deck75);
if (JSON_OUT) { mkdirSync(dirname(JSON_OUT), {recursive: true}); writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); }
if (rep.fail.length) { console.log('FAIL', rep.fail.join('; ')); process.exit(1); }
