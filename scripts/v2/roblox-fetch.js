// scripts/v2/roblox-fetch.js — R1 ROBLOX ASSET LAYER (owner D5–D10, docs/STUDY_VOLZE.md §10): download the Roblox items listed in
// data/roblox.json into the gitignored cache assets/roblox/ (never committed, D6), follow item → mesh / texture / union references,
// and digest each item with the vendored BlockRig readers (third_party/blockrig) into assets/roblox/items/<id>.json (geometry in studs,
// Roblox axes) so the browser loader (engine/roblox.js) never parses Roblox files itself.
// Routes, in order: the cache, the Open Cloud key route (ROBLOX_API_KEY, port of the Town Story Engine's rbx/fetch.py), then the
// Town Story Engine's bundled files (--tse <clone dir>, pinned commit). The key is read from the environment only; it is never printed,
// logged or written. Every report line names the route and the HTTP status, never a URL with a signature.
//   node scripts/v2/roblox-fetch.js [--manifest data/roblox.json] [--cache assets/roblox] [--tse <dir>] [--report review/roblox/fetch.json]
//   --verify   : key route only, one hair + one prop + one animation (manifest `verify`), every kind it reaches reported
//   --discover : public catalog / toolbox search for candidate hairs + props → <cache>/candidates.json (the farm; never committed)
//   --candidates: also fetch + digest the discovered candidates (for the curation sheet)
//   --catalog K: SEA-ROPE D17 catalog route (piratesFetch, ported for THE LAST FLOOR cast): keyword search of the public catalog with data/roblox.json section K → <cache>/K.json (numbered)
//   --cast     : CAST-2 A, the hero parts (manifest `castHero`), each checked (asset_loaded)
//   --store    : CAST-2 B, Creator Store character models (manifest `store`, scripts/v2/store-import.js; paced key route, 429 back-off)
//   --sister   : CAST-3, the same catalog search with data/roblox.json `sister` (everyday kid clothes + hair) → <cache>/sister.json (CAST-4: `locked` = only the pinned owner pick)
//   --crewwear : CAST-4, the same catalog search with data/roblox.json `crewwear` (crew heads + work tops) → <cache>/crewwear.json
//   --pirates  : SEA-ROPE D17, keyword search of the public catalog (data/roblox.json `pirates`) → classic items fetched + digested → <cache>/pirates.json (numbered) + the report
//   --ships    : SHIP-1b, only the manifest `ships` (the 3 fleet models) → <cache>/items/<id>.json
//   --towns-discover : HOOK-WORLD (THE LAST FLOOR, W-TOWN): toolbox search for free town / village MODELS (manifest `townDiscover.keywords`), details
//                (name, creator, free / public-domain flags), digest each UNTOUCHED (same digestModel as the ships) + numbers (size, parts, ground,
//                decal / text / script counts) → <cache>/towns.json + the report (ids, names, numbers only; no geometry, no pixels)
//                W-SETS (opt-in `--section <key>`): the same route with the manifest section <key> (setsMist / setsRain / setsWhite / setsGold) → <cache>/<key>.json
//   --towns    : only the manifest `towns` (the picked Roots town candidates) → <cache>/items/<id>.json
import {readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as zlib from 'node:zlib';
import {join, dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {parseMesh, lodIndices} from '../../third_party/blockrig/mesh.js';
import {parseRbxm, findInstance, assetId, describeAccessory} from '../../third_party/blockrig/rbxm.js';
import {decodeCsgMesh, meshBounds} from '../../third_party/blockrig/csg.js';
import {brickColorHex} from '../../third_party/blockrig/brickcolor.js';
import {measureTown} from '../../parts/townkit.js';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; }, flag = k => argv.includes(k);
const MANIFEST = arg('--manifest', 'data/roblox.json'), CACHE = arg('--cache', 'assets/roblox'), TSE = arg('--tse', null), REPORT = arg('--report', null);
const KEY = process.env.ROBLOX_API_KEY || '';
const zstd = (b, n) => { if (!zlib.zstdDecompressSync) throw new Error('this Node has no zstd (need ≥ 22.15)'); return new Uint8Array(zlib.zstdDecompressSync(b)); };

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- download routes ------------------------------------------------------------------------------------------------------------
const log = [];
export function kindOf(b) {
  const h = Buffer.from(b.subarray(0, 16)).toString('latin1');
  if (h.startsWith('<roblox!')) return 'rbxm'; if (/^\s*(<\?xml|<roblox)/.test(h)) return 'rbxmx'; if (h.startsWith('version ')) return 'mesh';
  if (b[0] === 0x89 && h.slice(1, 4) === 'PNG') return 'png'; if (b[0] === 0xff && b[1] === 0xd8) return 'jpg'; if (h.startsWith('CSGMDL') ) return 'csg'; return 'unknown';
}
const unzip = b => (b[0] === 0x1f && b[1] === 0x8b ? new Uint8Array(gunzipSync(b)) : b);
// CAST-2 B (opt-in, --store): pace the key route (ms between calls) and retry a 429 with a back-off list; off (null) for every other mode
let PACE = null, lastCall = 0;
async function viaKey(id) {
  if (!KEY) return {ok: false, why: 'no key'};
  let r;
  for (let k = 0; ; k++) {
    if (PACE) { const wait = lastCall + PACE.ms - Date.now(); if (wait > 0) await sleep(wait); lastCall = Date.now(); }
    try { r = await fetch(`https://apis.roblox.com/asset-delivery-api/v1/assetId/${id}`, {headers: {'x-api-key': KEY, 'User-Agent': 'blox-story-farm'}}); } catch (e) { return {ok: false, why: 'network ' + e.code}; }
    if (!(PACE && r.status === 429 && k < PACE.retry429.length)) break;
    log.push({id, why: '429 back-off', route: 'key', http: 429, waitMs: PACE.retry429[k]}); await sleep(PACE.retry429[k]); }
  const text = await r.text();
  if (!r.ok) return {ok: false, http: r.status, why: text.replace(/[\r\n]+/g, ' ').slice(0, 160)};
  let info; try { info = JSON.parse(text); } catch { return {ok: false, http: r.status, why: 'not JSON'}; }
  const loc = info.location || info.locations?.[0]?.location;
  if (!loc) return {ok: false, http: r.status, why: JSON.stringify(info.errors || info).slice(0, 160)};
  // the location is a signed CDN link: fetched WITHOUT the key, never logged
  const f = await fetch(loc); if (!f.ok) return {ok: false, http: f.status, why: 'cdn'};
  return {ok: true, http: 200, bytes: unzip(new Uint8Array(await f.arrayBuffer()))};
}
function viaTse(id) {
  if (!TSE) return null; const p = join(TSE, 'assets', 'cache', `${id}.bin`);
  return existsSync(p) ? unzip(new Uint8Array(readFileSync(p))) : null;
}
export async function getAsset(id, {why = ''} = {}) {
  const p = join(CACHE, 'cache', `${id}.bin`);
  if (existsSync(p)) return new Uint8Array(readFileSync(p));
  const k = await viaKey(id);
  if (k.ok) { writeFileSync(p, k.bytes); log.push({id, why, route: 'key', http: 200, kind: kindOf(k.bytes), bytes: k.bytes.length}); return k.bytes; }
  const t = viaTse(id);
  if (t) { writeFileSync(p, t); log.push({id, why, route: 'tse', keyHttp: k.http ?? null, kind: kindOf(t), bytes: t.length}); return t; }
  log.push({id, why, route: 'none', keyHttp: k.http ?? null, error: k.why}); return null;
}

// ---- digests (geometry in studs, Roblox axes: +Y up, the character faces -Z) --------------------------------------------------------
const rotMul = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const rotT = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
const apply = (cf, v) => [0, 1, 2].map(r => cf.rot[r * 3] * v[0] + cf.rot[r * 3 + 1] * v[1] + cf.rot[r * 3 + 2] * v[2] + cf.pos[r]);
const cfMul = (a, b) => ({rot: rotMul(a.rot, b.rot), pos: apply(a, b.pos)});
const cfInv = a => { const R = rotT(a.rot); return {rot: R, pos: [0, 1, 2].map(r => -(R[r * 3] * a.pos[0] + R[r * 3 + 1] * a.pos[1] + R[r * 3 + 2] * a.pos[2]))}; };
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const r4 = x => Math.round(x * 1e4) / 1e4;
// a parsed mesh (LOD 0) → {pos, nrm, uv, idx} after a per-vertex transform (scale, offset, then a CFrame)
function bake(m, {scale = [1, 1, 1], offset = [0, 0, 0], fit = null, cf = {rot: I3, pos: [0, 0, 0]}} = {}) {
  const I = Array.from(lodIndices(m, 0)), used = [...new Set(I)].sort((a, b) => a - b), remap = new Map(used.map((v, i) => [v, i]));
  let s = scale, o = offset;
  if (fit) { const b = meshBounds(m); s = fit.map((x, k) => x / (b.size[k] || 1)); o = b.center.map((c, k) => -c * s[k]); }
  const pos = [], nrm = [], uv = [];
  for (const v of used) {
    const p = [0, 1, 2].map(k => m.positions[v * 3 + k] * s[k] + o[k]), q = apply(cf, p); pos.push(...q.map(r4));
    const n0 = [0, 1, 2].map(k => (m.normals[v * 3 + k] || 0) / (s[k] || 1)), n = [0, 1, 2].map(r => cf.rot[r * 3] * n0[0] + cf.rot[r * 3 + 1] * n0[1] + cf.rot[r * 3 + 2] * n0[2]), L = Math.hypot(...n) || 1;
    nrm.push(...n.map(x => r4(x / L))); uv.push(r4(m.uvs[v * 2]), r4(m.uvs[v * 2 + 1]));
  }
  return {pos, nrm, uv, idx: I.map(v => remap.get(v))};
}
const c3 = p => p.Color3uint8 ? p.Color3uint8.map(x => x / 255) : p.Color ? p.Color : p.BrickColor != null ? hexRgb(brickColorHex(p.BrickColor)) : [.64, .64, .64];
const hexRgb = h => [1, 3, 5].map(i => parseInt(String(h).replace('#', '').padStart(6, '0').slice(i - 1, i + 1), 16) / 255);
async function texture(id, why) {
  if (!id) return null; const b = await getAsset(id, {why}); if (!b) return null; const k = kindOf(b);
  if (k === 'rbxm' || k === 'rbxmx') { const roots = parseRbxm(k === 'rbxmx' ? Buffer.from(b).toString('utf8') : b, {zstd}); const d = findInstance(roots, x => x.props.Texture || x.props.TextureContent); const t = d ? assetId(d.props.Texture ?? d.props.TextureContent) : null; return t && t !== id ? texture(t, why) : null; }
  if (k !== 'png' && k !== 'jpg') return null;
  const out = join(CACHE, 'tex', `${id}.${k}`); if (!existsSync(out)) writeFileSync(out, b); return {id, file: `tex/${id}.${k}`};
}
async function meshOf(id, why) { if (!id) return null; const b = await getAsset(id, {why}); if (!b || kindOf(b) !== 'mesh') return null; try { return parseMesh(b); } catch (e) { log.push({id, why, error: 'mesh: ' + e.message}); return null; } }

// CAST-2 B: bake a set of parts (an accessory handle or a weapon's parts) in the frame `frame` (a body part's CFrame) → one item digest (key) holding every piece as a mesh
// (SpecialMesh FileMesh / MeshPart / union / plain block, cylinder, ball), the concatenated positions (long axis) and the grip point. Scripts / effects never reach here (stripTree).
function primMesh(shape, size) {   // a unit primitive in the part frame: box (1), ball (0), cylinder along x (2); pos / nrm / uv / idx
  const pos = [], nrm = [], uv = [], idx = []; const push = (p, n, t) => { pos.push(...p); nrm.push(...n); uv.push(...t); return pos.length / 3 - 1; };
  if (shape === 0 || shape === 2) { const S = 12, R = shape === 0 ? 6 : 1;
    if (shape === 2) { for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2, y = Math.cos(a) * .5, z = Math.sin(a) * .5; push([-.5 * size[0], y * size[1], z * size[2]], [0, y * 2, z * 2], [0, i / S]); push([.5 * size[0], y * size[1], z * size[2]], [0, y * 2, z * 2], [1, i / S]); }
      for (let i = 0; i < S; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      for (const sx of [-1, 1]) { const c = push([sx * .5 * size[0], 0, 0], [sx, 0, 0], [.5, .5]), b = pos.length / 3; for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2; push([sx * .5 * size[0], Math.cos(a) * .5 * size[1], Math.sin(a) * .5 * size[2]], [sx, 0, 0], [.5, .5]); } for (let i = 0; i < S; i++) sx > 0 ? idx.push(c, b + i, b + i + 1) : idx.push(c, b + i + 1, b + i); }
    } else { for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) { const th = i / R * Math.PI, ph = j / S * Math.PI * 2, n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; push(n.map((v, k) => v * .5 * size[k]), n, [j / S, i / R]); }
      for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
    return {pos, nrm, uv, idx}; }
  const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, -1], [1, 0, 0]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  for (const [n, u, v] of F) { const b = pos.length / 3; for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) push([0, 1, 2].map(k => (n[k] + su * u[k] * -1 + sv * v[k]) * .5 * size[k]), n, [(su + 1) / 2, (sv + 1) / 2]); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return {pos, nrm, uv, idx};
}
const xform = (m, cf) => { const pos = [], nrm = []; for (let i = 0; i < m.pos.length; i += 3) { const q = apply(cf, [m.pos[i], m.pos[i + 1], m.pos[i + 2]]); pos.push(...q.map(r4)); const n = [0, 1, 2].map(r => cf.rot[r * 3] * m.nrm[i] + cf.rot[r * 3 + 1] * m.nrm[i + 1] + cf.rot[r * 3 + 2] * m.nrm[i + 2]); nrm.push(...n.map(r4)); } return {pos, nrm, uv: m.uv, idx: m.idx}; };
export async function bakeParts(parts, frame, {key, name, why, grip = null}) {
  const inv = cfInv(frame), meshes = []; let fileMeshes = 0, tris = 0, firstTex = null, firstColor = null, missing = [];
  for (const x of parts) { const p = x.props, size = (p.size || p.Size).slice(), cf = cfMul(inv, p.CFrame), tr = p.Transparency ?? 0; if (tr >= .98) continue;
    const special = x.children.find(c => c.className === 'SpecialMesh'), mp = x.className === 'MeshPart'; let g = null, tex = null;
    if (mp || (special && special.props.MeshType === 5)) { const mid = assetId(mp ? (p.MeshId ?? p.MeshContent) : special.props.MeshId), m = mid ? await meshOf(mid, why) : null;
      if (!m) { missing.push(mid); continue; }
      g = mp ? bake(m, {fit: size, cf}) : bake(m, {scale: special.props.Scale ?? [1, 1, 1], offset: special.props.Offset ?? [0, 0, 0], cf});
      const sa = x.children.find(c => c.className === 'SurfaceAppearance'); tex = await texture(sa ? assetId(sa.props.ColorMap) : assetId(mp ? (p.TextureID ?? p.TextureContent) : special.props.TextureId), why + ' texture'); }
    else { const shape = x.className === 'Part' ? (p.shape ?? p.Shape ?? 1) : 1, sc = special?.props.Scale ?? [1, 1, 1]; g = xform(primMesh(+shape, size.map((s, k) => s * sc[k])), cf); }
    const color = c3(p); firstTex ??= tex; firstColor ??= color; tris += g.idx.length / 3; if (mp || special?.props.MeshType === 5) fileMeshes++; meshes.push({name: p.Name ?? x.className, tex, color, ...g}); }
  const ok = meshes.length > 0 && !missing.length, all = meshes.flatMap(m => m.pos), gp = grip ? apply(inv, grip.pos).map(r4) : null;
  const B = all.length ? [0, 1, 2].map(k => { let lo = 1e9, hi = -1e9; for (let i = k; i < all.length; i += 3) { lo = Math.min(lo, all[i]); hi = Math.max(hi, all[i]); } return r4(hi - lo); }) : null;
  const hexOf = c => '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  const item = {id: key, kind: 'accessory', name, ok, source: 'store', tris, mesh: meshes[0] ? {pos: meshes[0].pos, nrm: meshes[0].nrm, uv: meshes[0].uv, idx: meshes[0].idx} : null, tex: firstTex, color: firstTex ? [1, 1, 1] : firstColor, meshes};
  return {ok, key, item, tris, fileMeshes, size: B, pos: all, grip: gp, colorHex: firstColor ? hexOf(firstColor) : null, why: missing.length ? 'mesh ' + missing.join(', ') + ' missing' : (meshes.length ? null : 'no visible part')};
}
export {getAsset as getAssetCached};
// classic R6 head attachments (the Head part's frame; HairAttachment / HatAttachment at (0, .6, 0))
export const R6_HEAD_ATT = {HairAttachment: [0, .6, 0], HatAttachment: [0, .6, 0], FaceFrontAttachment: [0, 0, -.6], FaceCenterAttachment: [0, 0, 0]};
async function digestAccessory(id, roots, meta) {
  const a = describeAccessory(roots), acc = findInstance(roots, x => x.className === 'Accessory' || x.className === 'Hat');
  // handle frame in the head frame: Head * HeadAttachment * AccessoryAttachment⁻¹ (legacy hats: (0, .5, 0) * AttachmentPoint⁻¹)
  let handle;
  if (a.attachment && R6_HEAD_ATT[a.attachment.name]) handle = cfMul({rot: I3, pos: R6_HEAD_ATT[a.attachment.name]}, cfInv(a.attachment.cframe));
  else if (acc?.props.AttachmentPoint) handle = cfMul({rot: I3, pos: [0, .5, 0]}, cfInv(acc.props.AttachmentPoint));
  // THE LAST FLOOR cast (opt-in meta.neck, catalog sections with `neck: true`): a NECK accessory (scarf) in the same head frame: the R6 NeckAttachment sits on the torso top = .5 below the head centre
  else if (meta.neck && a.attachment?.name === 'NeckAttachment') handle = cfMul({rot: I3, pos: [0, -.5, 0]}, cfInv(a.attachment.cframe));
  else return {id, kind: 'accessory', name: a.name, ok: false, why: 'attachment ' + (a.attachment?.name ?? 'none') + ' is not on the head'};
  const m = await meshOf(a.meshId, `${id} mesh`); if (!m) return {id, kind: 'accessory', name: a.name, ok: false, why: 'mesh ' + a.meshId + ' missing'};
  const h = findInstance(roots, x => x.props.Name === 'Handle'), special = h && findInstance(h.children, x => x.className === 'SpecialMesh');
  const fit = !special && h?.className === 'MeshPart' ? (h.props.size || h.props.Size) : null;
  const g = bake(m, {scale: a.scale, offset: a.offset, fit, cf: handle});
  const tex = await texture(a.colorMapId || a.textureId, `${id} texture`);
  const tint = special?.props.VertexColor ?? [1, 1, 1];
  return {id, kind: 'accessory', name: a.name, ok: true, attachment: a.attachment?.name ?? 'legacy', tex, color: tex ? tint : c3(h?.props ?? {}), tris: g.idx.length / 3, mesh: g};
}
async function digestModel(id, roots, meta) {
  const parts = [], meshes = [], skipped = {}; let tris = 0, unionBoxes = 0;
  // SHIP-1b: each part remembers its nearest enclosing Model's name (`parent`; 453235568 holds two ships, the Black Pearl half is dropped by name or sail colour)
  const walk = (list, up = '') => { for (const x of list) { const p = x.props; if (p.CFrame && (p.size || p.Size) && /Part$|Operation$|^Seat$|^SpawnLocation$|^VehicleSeat$/.test(x.className)) { x.parentModel = up; parts.push(x); } if (!/^(Decal|Texture|SurfaceGui|BillboardGui|Script|LocalScript|ModuleScript)$/.test(x.className)) walk(x.children, x.className === 'Model' ? (p.Name ?? up) : up); else skipped[x.className] = (skipped[x.className] ?? 0) + 1; } };
  walk(roots);
  // D5: decals, textures and GUIs (where text and logos live) are never drawn
  for (const x of parts) {
    const p = x.props, size = (p.size || p.Size).slice(), cf = p.CFrame, tr = p.Transparency ?? 0; if (tr >= .98) continue;
    const base = {name: p.Name ?? x.className, color: c3(p), material: p.Material ?? 256, transparency: tr, ...(x.parentModel ? {parent: x.parentModel} : {})};
    const special = x.children.find(c => c.className === 'SpecialMesh'), mp = x.className === 'MeshPart';
    let g = null, tex = null, tint = null;
    if (mp || (special && special.props.MeshType === 5)) {
      const mid = assetId(mp ? (p.MeshId ?? p.MeshContent) : special.props.MeshId), m = await meshOf(mid, `${id} part mesh`);
      if (m) { g = mp ? bake(m, {fit: size, cf}) : bake(m, {scale: special.props.Scale ?? [1, 1, 1], offset: special.props.Offset ?? [0, 0, 0], cf});
        const sa = x.children.find(c => c.className === 'SurfaceAppearance');
        tex = await texture(sa ? assetId(sa.props.ColorMap) : assetId(mp ? (p.TextureID ?? p.TextureContent) : special.props.TextureId), `${id} texture`); if (tex && special) tint = special.props.VertexColor ?? [1, 1, 1]; }
    } else if (/Operation$/.test(x.className)) {
      let u = null; const aid = assetId(p.AssetId);
      try { if (p.MeshData && (p.MeshData.length ?? p.MeshData.byteLength)) u = decodeCsgMesh(p.MeshData);
        else if (aid) { const b = await getAsset(aid, {why: `${id} union`}); if (b) { const r = parseRbxm(b, {zstd}); const op = findInstance(r, y => y.props.MeshData != null); if (op) u = decodeCsgMesh(op.props.MeshData); } } } catch (e) { log.push({id, why: 'union', error: e.message}); }
      if (!u) unionBoxes++;
      if (u) { const made = p.InitialSize ?? meshBounds(u).size, k = size.map((s, i) => s / (made[i] || 1)); g = bake(u, {scale: k, cf}); }
      if (u && u.colors && !p.UsePartColor) base.vcol = true;
    }
    if (!g) { const shape = x.className === 'Part' ? (p.shape ?? p.Shape ?? 1) : x.className === 'WedgePart' ? 'wedge' : x.className === 'CornerWedgePart' ? 'corner' : 1;
      if (special && special.props.MeshType != null && special.props.MeshType !== 5) base.meshType = special.props.MeshType;
      meshes.push({...base, prim: {shape, size, cf, scale: special?.props.Scale ?? null}}); continue; }
    tris += g.idx.length / 3; meshes.push({...base, tex, tint, ...g});
  }
  const name = meta.name ?? roots[0]?.props.Name ?? 'Model';
  return {id, kind: 'model', ok: meshes.length > 0, name, meshes, tris, unionBoxes, skipped};
}
// KeyframeSequence → {length, loop, priority, times, tracks: {part: [[x, y, z, r00…r22] per time]}} (raw Pose CFrames = Motor6D.Transform; R2 plays them)
export function digestKeyframes(roots) {
  const ks = findInstance(roots, x => x.className === 'KeyframeSequence'); if (!ks) return null;
  const kfs = ks.children.filter(x => x.className === 'Keyframe').sort((a, b) => (a.props.Time ?? 0) - (b.props.Time ?? 0)), tracks = {};
  const times = kfs.map(k => r4(k.props.Time ?? 0));
  const ease = {}; let eased = false;   // R2b2: each Pose's EasingStyle / EasingDirection (PoseEasingStyle / PoseEasingDirection enum numbers), kept when any pose carries one
  kfs.forEach((k, i) => { const walk = list => { for (const p of list) { if (p.className !== 'Pose') continue; const cf = p.props.CFrame ?? {rot: I3, pos: [0, 0, 0]}; (tracks[p.props.Name] ??= Array(kfs.length).fill(null))[i] = [...cf.pos, ...cf.rot].map(r4);
    if (p.props.EasingStyle != null || p.props.EasingDirection != null) { eased = true; (ease[p.props.Name] ??= Array(kfs.length).fill(null))[i] = [+(p.props.EasingStyle ?? 0), +(p.props.EasingDirection ?? 0)]; } walk(p.children); } }; walk(k.children); });
  return {length: times.at(-1) ?? 0, loop: !!ks.props.Loop, priority: ks.props.Priority ?? 0, times, tracks, ...(eased ? {ease} : {})};
}
async function digest(id, meta = {}) { const d = await digest0(id, meta); return {...meta, ...d, role: meta.kind}; }
async function digest0(id, meta) {
  const b = await getAsset(id, {why: meta.kind ?? 'item'}); if (!b) return {id, ok: false, why: 'not downloaded'};
  const k = kindOf(b); if (k !== 'rbxm' && k !== 'rbxmx') return {id, ok: false, why: 'not a model (' + k + ')'};
  let roots; try { roots = parseRbxm(k === 'rbxmx' ? Buffer.from(b).toString('utf8') : b, {zstd}); } catch (e) { return {id, ok: false, why: e.message}; }
  if (findInstance(roots, x => x.className === 'KeyframeSequence')) { const a = digestKeyframes(roots); writeFileSync(join(CACHE, 'anims', `${id}.json`), JSON.stringify(a)); return {id, kind: 'animation', ok: true, length: a.length, parts: Object.keys(a.tracks)}; }
  // SEA-ROPE (D17): classic clothing = a template image (585 x 559): Shirt.ShirtTemplate / Pants.PantsTemplate / ShirtGraphic.Graphic → tex/<imageId>.png (cache only, D6)
  const cl = findInstance(roots, x => x.className === 'Shirt' || x.className === 'Pants' || x.className === 'ShirtGraphic');
  if (cl) { const v = cl.props.ShirtTemplate ?? cl.props.PantsTemplate ?? cl.props.Graphic, ref = typeof v === 'string' ? v : (v?.Uri ?? v?.uri ?? ''), tid = assetId(ref), tex = tid ? await texture(tid, `${id} template`) : null;
    return {id, kind: cl.className === 'Shirt' ? 'shirt' : cl.className === 'Pants' ? 'pants' : 'tshirt', name: meta.name, ok: !!tex, why: tex ? null : 'template image not downloadable (' + (ref || 'no template reference') + ')', tex}; }
  if (findInstance(roots, x => x.className === 'Accessory' || x.className === 'Hat')) return digestAccessory(id, roots, meta);
  return digestModel(id, roots, meta);
}
// Town Story Engine prop bundles (assets/models/<id>/model.npz, Blender axes x, -z, y) → a baked item (scripts/v2/roblox-tse-models.py)
function tseModel(id, meta) {
  if (!TSE || !existsSync(join(TSE, 'assets/models', String(id), 'model.npz'))) return null;
  const out = join(CACHE, 'items', `${id}.tse.json`);
  if (!existsSync(out)) execFileSync('python3', ['-I', 'scripts/v2/roblox-tse-models.py', join(TSE, 'assets/models', String(id)), out]);
  log.push({id, why: 'prop', route: 'tse-bundle'}); return {...meta, ...JSON.parse(readFileSync(out, 'utf8')), role: meta.kind, source: 'tse-bundle'};
}

// ---- discovery (farm: public catalog + toolbox search, no key) ----------------------------------------------------------------------
// public catalog / economy JSON, with a back-off on 429 (the economy API rate-limits at a few calls a second)
async function getJson(url) { for (let k = 0; k < 5; k++) { try { const r = await fetch(url, {headers: {'User-Agent': 'blox-story-farm', Accept: 'application/json'}}); if (r.status === 429) { await sleep(1500 * 2 ** k); continue; } return {http: r.status, j: r.ok ? await r.json() : null}; } catch (e) { return {http: 0, err: e.code}; } } return {http: 429}; }
async function details(id) { const r = await getJson(`https://economy.roblox.com/v2/assets/${id}/details`); return r.j ? {name: r.j.Name, creator: r.j.Creator?.Name, verified: !!r.j.Creator?.HasVerifiedBadge, type: r.j.AssetTypeId, desc: (r.j.Description ?? '').slice(0, 80)} : {http: r.http}; }
async function discover(M) {
  const out = {hair: [], prop: [], tries: []};
  for (const url of M.discover.hairSearch) { const r = await getJson(url); out.tries.push({url, http: r.http, n: r.j?.data?.length ?? 0});
    for (const d of r.j?.data ?? []) if (!d.itemType || d.itemType === 'Asset') out.hair.push({id: d.id, name: d.name, creator: d.creatorName}); }
  // keep hair accessories only (AssetTypeId 41), with their real names + creators
  const hairs = []; for (const h of out.hair.slice(0, 40)) { await sleep(350); const d = await details(h.id); if (d.type === 41) hairs.push({...h, ...d}); } out.hair = hairs;
  for (const kw of M.discover.propKeywords) {
    const r = await getJson(`https://apis.roblox.com/toolbox-service/v1/marketplace/10?keyword=${encodeURIComponent(kw)}&limit=6`); out.tries.push({kw, http: r.http, n: r.j?.data?.length ?? 0});
    for (const d of (r.j?.data ?? []).slice(0, 4)) { await sleep(350); out.prop.push({id: d.id, keyword: kw, ...(await details(d.id))}); }
  }
  const seen = new Set(); out.hair = out.hair.filter(h => !seen.has(h.id) && seen.add(h.id)).slice(0, 40);
  return out;
}

// ---- HOOK-WORLD town discovery (farm; public toolbox search + economy details, key route for the files) -------------------------------------
const TEXTY = /^(Decal|Texture|SurfaceGui|BillboardGui|ScreenGui|TextLabel|TextButton|TextBox|ImageLabel|SurfaceAppearance)$/, SCRIPTY = /^(Script|LocalScript|ModuleScript)$/;
async function townDetails(id) { const r = await getJson(`https://economy.roblox.com/v2/assets/${id}/details`); const j = r.j;
  return j ? {name: j.Name, creator: j.Creator?.Name, creatorType: j.Creator?.CreatorType, creatorId: j.Creator?.CreatorTargetId ?? j.Creator?.Id, verified: !!j.Creator?.HasVerifiedBadge, type: j.AssetTypeId,
    publicDomain: !!j.IsPublicDomain, forSale: !!j.IsForSale, price: j.PriceInRobux ?? null, desc: (j.Description ?? '').replace(/\s+/g, ' ').slice(0, 160), created: j.Created, updated: j.Updated} : {http: r.http}; }
async function discoverTowns(M, key = 'townDiscover') {
  const D = M[key] ?? {}, kws = D.keywords ?? ['village', 'medieval village', 'town', 'small town', 'farm village', 'village houses', 'market town', 'cottages'], per = D.perKeyword ?? 8, cap = D.max ?? 32;
  const ids = [], tries = [], t0 = Date.now();
  for (const id of D.ids ?? []) ids.push({id: +id, keyword: 'owner family (by id)'});   // W-SETS 2 (opt-in section field `ids`): the owner's picked family first, by id, digested like every candidate (nothing pinned)
  for (const kw of kws) { const r = await getJson(`https://apis.roblox.com/toolbox-service/v1/marketplace/10?keyword=${encodeURIComponent(kw)}&limit=${per}`); tries.push({kw, http: r.http, n: r.j?.data?.length ?? 0});
    for (const d of (r.j?.data ?? []).slice(0, per)) if (!ids.find(x => x.id === d.id)) ids.push({id: d.id, keyword: kw}); await sleep(400); }
  const out = [];
  for (const c of ids.slice(0, cap)) {
    if (Date.now() - t0 > (D.minutes ?? 22) * 60000) { out.push({...c, skipped: 'time budget'}); continue; }
    await sleep(350); const det = await townDetails(c.id), row = {...c, ...det};
    if (det.type !== 10) { out.push({...row, ok: false, why: 'not a model (type ' + det.type + ')'}); continue; }
    const b = await getAsset(c.id, {why: 'town candidate'}); if (!b) { out.push({...row, ok: false, why: 'not downloadable'}); continue; }
    if (b.length > (D.maxBytes ?? 30e6)) { out.push({...row, ok: false, why: 'too big (' + b.length + ' B)'}); continue; }
    const k = kindOf(b); let roots; try { roots = parseRbxm(k === 'rbxmx' ? Buffer.from(b).toString('utf8') : b, {zstd}); } catch (e) { out.push({...row, ok: false, why: 'parse ' + e.message}); continue; }
    const cls = {}, names = []; const walk = l => l.forEach(x => { cls[x.className] = (cls[x.className] ?? 0) + 1; if (x.props.Name) names.push(String(x.props.Name)); walk(x.children); }); walk(roots);
    const texty = Object.entries(cls).filter(([n]) => TEXTY.test(n)).reduce((a, [, v]) => a + v, 0), scripts = Object.entries(cls).filter(([n]) => SCRIPTY.test(n)).reduce((a, [, v]) => a + v, 0);
    const brandy = names.filter(n => /roblox|logo|brand|™|®/i.test(n)).slice(0, 6);
    let d = existsSync(join(CACHE, 'items', `${c.id}.json`)) ? JSON.parse(readFileSync(join(CACHE, 'items', `${c.id}.json`), 'utf8')) : null;
    if (!d) { d = await digest(c.id, {kind: 'prop', name: det.name}).catch(e => ({id: c.id, ok: false, why: 'digest: ' + e.message})); if (d.ok) writeFileSync(join(CACHE, 'items', `${c.id}.json`), JSON.stringify(d)); }
    const m0 = d.ok ? measureTown(d) : null, m = m0?.ok ? m0 : null;   // W-SETS run 49536455453: a digest with no measurable triangles crashed the whole section (m.ground undefined)
    out.push({...row, ok: !!d.ok && !!m, why: d.ok ? (m ? null : 'measure: ' + (m0?.why ?? 'no triangles')) : d.why, bytes: b.length, tris: d.tris ?? null, unionBoxes: d.unionBoxes ?? 0, parts: m?.parts ?? null, size: m?.size?.map(v => +v.toFixed(1)) ?? null,
      ground: m ? +m.ground.toFixed(2) : null, baseplate: m?.baseplate ?? null, texty, scripts, brandy, classes: Object.fromEntries(Object.entries(cls).sort((a, b) => b[1] - a[1]).slice(0, 10))});
    console.log('town', c.id, JSON.stringify(out.at(-1)).slice(0, 300));
  }
  return {tries, candidates: out};
}

// ---- SEA-ROPE pirate catalog (owner D17): public catalog keyword search → classic-looking items only (shirts, pants, simple head accessories) → fetched with the key + digested ----------
const CAT_NAME = {8: 'hat', 41: 'hair-accessory', 42: 'face-accessory', 43: 'neck-accessory', 11: 'shirt', 12: 'pants'};
async function piratesDiscover(M, P = M.pirates) {
  const out = {tries: [], items: [], rejected: []}, seen = new Set(), bad = new RegExp(P.reject.map(r => r.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i');
  // CAST-4: pinned ids first (an owner pick, e.g. the locked sister); `locked` = ONLY the pins, no keyword search (the pick can never drift with the catalog order)
  for (const q of P.pin ?? []) { seen.add(q.id); out.items.push({id: q.id, name: q.name ?? null, creator: null, cat: q.cat, kw: 'pinned', price: null, pinned: true}); }
  // THE LAST FLOOR cast opt-ins: P.free = FREE items only (the price filter in the query, then price 0 / 'Free' checked on every row; a 400 on the price filter retries without it, the row check stays),
  // P.exclude = ids never taken (owner / earlier-run rejects), P.kwTypes = {keyword: [asset types]} keeps a keyword to the types it was written for
  const exclude = new Set((P.exclude ?? []).map(e => +(e.id ?? e))), isFree = d => d.price === 0 || /^free$/i.test(String(d.priceStatus ?? ''));
  let priceQ = P.free ? '&MinPrice=0&MaxPrice=0' : '';
  const searchUrl = kw => `https://catalog.roblox.com/v1/search/items/details?Keyword=${encodeURIComponent(kw)}&Limit=30&SortType=0&IncludeNotForSale=${P.free ? 'false' : 'true'}${priceQ}`;
  for (const kw of P.locked ? [] : P.keywords) {
    await sleep(3000);   // the catalog search rate-limits hard (429 on every 2nd keyword in the first farm run): pace it, then retry a 429 with a long back-off
    let r = await getJson(searchUrl(kw));
    if (priceQ && r.http === 400) { priceQ = ''; out.tries.push({kw, http: 400, note: 'price filter refused: retried without it (rows still checked free)'}); r = await getJson(searchUrl(kw)); }
    for (let k = 0; k < 4 && (r.http === 429 || r.http >= 500); k++) { await sleep(20000 * (k + 1)); r = await getJson(searchUrl(kw)); }
    out.tries.push({kw, http: r.http, n: r.j?.data?.length ?? 0});
    let kept = 0;
    for (const d of r.j?.data ?? []) {
      if (kept >= P.perKeyword) break; if (d.itemType && d.itemType !== 'Asset') continue; if (seen.has(d.id)) continue;
      if (exclude.has(d.id)) { out.rejected.push({id: d.id, name: d.name, kw, why: 'excluded'}); continue; }
      if (P.free && !isFree(d)) { out.rejected.push({id: d.id, name: d.name, kw, why: 'not free (price ' + (d.price ?? d.priceStatus ?? 'n/a') + ')'}); continue; }
      if (P.kwTypes?.[kw] && d.assetType != null && !P.kwTypes[kw].includes(d.assetType)) continue;
      let type = d.assetType ?? null, creator = d.creatorName ?? null, name = d.name; if (type == null) { await sleep(350); const t = await details(d.id); type = t.type ?? null; creator ??= t.creator ?? null; name ??= t.name; }
      if (!CAT_NAME[type]) { out.rejected.push({id: d.id, name, kw, why: 'type ' + type + ' (layered / unsupported)'}); continue; }
      if (bad.test(name ?? '')) { out.rejected.push({id: d.id, name, kw, why: 'name says layered / realistic'}); continue; }
      seen.add(d.id); kept++; out.items.push({id: d.id, name, creator, cat: CAT_NAME[type], kw, price: d.price ?? null, ...(P.free ? {creatorType: d.creatorType ?? null, creatorId: d.creatorTargetId ?? null, priceStatus: d.priceStatus ?? null} : {})}); }
    await sleep(500); }
  return out;
}
async function piratesFetch(M, report, key = 'pirates') {
  const P = M[key], D = await piratesDiscover(M, P), rows = []; report[key] = {tries: D.tries, rejected: D.rejected, found: D.items.length};   // CAST-3: key 'sister' = the everyday-clothes catalog search for the little sister (same code path)
  for (const w of D.items) { let d = existsSync(join(CACHE, 'items', `${w.id}.json`)) ? JSON.parse(readFileSync(join(CACHE, 'items', `${w.id}.json`), 'utf8')) : null;
    if (!d) { d = await digest(w.id, {...w, kind: w.cat, ...(P.neck ? {neck: true} : {})}); if (d.ok) writeFileSync(join(CACHE, 'items', `${w.id}.json`), JSON.stringify(d)); }
    let ok = !!d.ok, why = d.why ?? null; const kind = d.kind === 'accessory' ? 'accessory' : d.kind;
    if (ok && kind === 'accessory') { const m = d.mesh; if (d.tris > P.maxTris) { ok = false; why = `${d.tris} triangles > ${P.maxTris} (too detailed for the classic look)`; }
      else if (m) { const xs = [0, 1, 2].map(k => { let lo = 1e9, hi = -1e9; for (let i = k; i < m.pos.length; i += 3) { lo = Math.min(lo, m.pos[i]); hi = Math.max(hi, m.pos[i]); } return hi - lo; }); if (Math.max(...xs) > 4.5) { ok = false; why = 'larger than 4.5 studs (not a head accessory)'; } } }
    rows.push({id: w.id, name: d.name ?? w.name, creator: w.creator, cat: w.cat, kw: w.kw, kind, ok, why, tris: d.tris ?? null, attachment: d.attachment ?? null, tex: d.tex ? d.tex.id : null, ...(P.free ? {price: w.price, priceStatus: w.priceStatus, creatorType: w.creatorType, creatorId: w.creatorId, color: d.color ?? null, texFile: d.tex?.file ?? null} : {})}); }
  // numbers: the downloadable ones, in discovery order (keyword order, catalog order) — the owner swaps by number
  let n = 0; for (const r of rows) if (r.ok) r.n = ++n;
  writeFileSync(join(CACHE, key + '.json'), JSON.stringify({items: rows}, null, 1)); report[key].items = rows.map(({tex, ...r}) => r);
  console.log(key, 'found', D.items.length, 'ok', n, 'tries', JSON.stringify(D.tries)); for (const r of rows.filter(r => !r.ok)) console.log('  not usable', r.cat, r.id, r.name ?? '', '-', r.why);
}

// ---- D11 FACE PACK (owner 2026-12-03): AltiWyre's Face Pack = the face set of everyone. Fetch the asset by key, list what it holds (face parts
// or whole faces, how many), follow every Decal / Texture / image reference into tex/<id>.<ext> (cache only, D6) and write
// assets/roblox/faces.json (digest, gitignored) + the report (ids, names, sizes only: no pixels) for the review ----------------------------------
const pngSize = b => (b[0] === 0x89 ? [(b[16] << 24 | b[17] << 16 | b[18] << 8 | b[19]) >>> 0, (b[20] << 24 | b[21] << 16 | b[22] << 8 | b[23]) >>> 0] : null);
async function facepack(M) {
  const id = M.faces?.pack ?? 6557969904, rep = {id, route: null}, d = await details(id); rep.details = d;
  const b = await getAsset(id, {why: 'face pack'}); if (!b) { rep.ok = false; rep.why = 'not downloadable (key route: ' + JSON.stringify(log.at(-1)) + ')'; return rep; }
  rep.kind = kindOf(b); rep.bytes = b.length; rep.ok = true; const items = [];
  if (rep.kind === 'png' || rep.kind === 'jpg') { const out = join(CACHE, 'tex', `${id}.${rep.kind}`); writeFileSync(out, b); items.push({name: 'image', id, file: `tex/${id}.${rep.kind}`, size: rep.kind === 'png' ? pngSize(b) : null}); }
  else if (rep.kind === 'rbxm' || rep.kind === 'rbxmx') {
    const roots = parseRbxm(rep.kind === 'rbxmx' ? Buffer.from(b).toString('utf8') : b, {zstd}); const classes = {}, refs = [];
    const walk = (l, path) => l.forEach(x => { classes[x.className] = (classes[x.className] ?? 0) + 1; const here = [...path, x.props.Name ?? x.className];
      for (const [k, v] of Object.entries(x.props)) { const a = typeof v === 'string' ? assetId(v) : null; if (a && a !== id && /Texture|Image|Color|Map|Decal/i.test(k)) refs.push({path: here.join('/'), cls: x.className, prop: k, id: a}); }
      walk(x.children, here); });
    walk(roots, []);
    // the pack's structure (names + label text only, no pixels): every Part with its folder path, its TextBox labels and its Decal ids / names
    const tree = []; const tw = (l, path) => l.forEach(x => { const here = [...path, x.props.Name ?? x.className];
      if (x.className === 'Part' || x.className === 'MeshPart') { const texts = [], decals = []; const sub = ll => ll.forEach(y => { if (y.className === 'TextBox' || y.className === 'TextLabel') texts.push(String(y.props.Text ?? '')); if (y.className === 'Decal') decals.push({n: y.props.Name, id: assetId(y.props.Texture), face: y.props.Face}); sub(y.children); }); sub(x.children);
        tree.push({p: here.slice(1).join('/'), t: texts.filter(Boolean), d: decals, size: x.props.Size ?? x.props.size ?? null}); }
      else tw(x.children, here); });
    tw(roots, []); rep.tree = tree;
    rep.classes = classes; rep.rootNames = roots.map(r => r.props.Name ?? r.className).slice(0, 10); rep.refCount = refs.length;
    const seen = new Set();
    for (const r of refs) { if (seen.has(r.id)) continue; seen.add(r.id); if (items.length >= 900) break; await sleep(120);
      const t = await texture(r.id, 'face pack image'); const f = t ? readFileSync(join(CACHE, t.file)) : null;
      items.push({name: r.path.split('/').slice(-2).join('/'), cls: r.cls, prop: r.prop, id: r.id, file: t?.file ?? null, size: f ? pngSize(f) : null, ok: !!t}); }
  } else rep.why = 'unexpected kind ' + rep.kind;
  rep.items = items.length; rep.fetched = items.filter(i => i.file).length; rep.sizes = [...new Set(items.map(i => i.size?.join('x')).filter(Boolean))];
  writeFileSync(join(CACHE, 'faces.json'), JSON.stringify({id, items})); rep.list = items.map(({file, ...r}) => r); return rep;
}

// ---- main ---------------------------------------------------------------------------------------------------------------------
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const d of ['cache', 'items', 'tex', 'anims']) mkdirSync(join(CACHE, d), {recursive: true});
  const M = JSON.parse(readFileSync(MANIFEST, 'utf8')), report = {key: KEY ? 'present' : 'absent', node: process.version, zstd: !!zlib.zstdDecompressSync};
  if (flag('--verify')) {
    report.verify = {};
    for (const [kind, id] of Object.entries(M.verify)) {
      const k = await viaKey(id), row = {id, http: k.http ?? null, ok: k.ok, kind: k.ok ? kindOf(k.bytes) : null, bytes: k.bytes?.length ?? 0, why: k.ok ? null : k.why};
      // follow the item to its mesh + texture with the key too (the hair's real files)
      if (k.ok && (row.kind === 'rbxm' || row.kind === 'rbxmx')) { try { const roots = parseRbxm(row.kind === 'rbxmx' ? Buffer.from(k.bytes).toString('utf8') : k.bytes, {zstd}); const refs = new Set(); const walk = l => l.forEach(x => { for (const v of Object.values(x.props)) { const a = typeof v === 'string' ? assetId(v) : null; if (a && a !== id) refs.add(a); } walk(x.children); }); walk(roots);
        row.classes = [...new Set((function c(l) { return l.flatMap(x => [x.className, ...c(x.children)]); })(roots))].slice(0, 12);
        row.refs = []; for (const r of [...refs].slice(0, 4)) { const f = await viaKey(r); row.refs.push({id: r, http: f.http ?? null, ok: f.ok, kind: f.ok ? kindOf(f.bytes) : null, why: f.ok ? null : f.why}); } } catch (e) { row.parse = e.message; } }
      report.verify[kind] = row; console.log(`verify ${kind} ${id}: ${row.ok ? 'OK ' + row.kind + ' ' + row.bytes + ' B' : 'NO http ' + row.http + ' ' + row.why}`, row.refs ? row.refs.map(r => `${r.id}:${r.ok ? r.kind : 'NO ' + r.http}`).join(' ') : '');
    }
  }
  if (flag('--facepack')) { report.facepack = await facepack(M); const f = report.facepack; console.log('facepack', f.id, f.ok ? `${f.kind} ${f.bytes} B, ${f.items} image refs, ${f.fetched} fetched, sizes ${f.sizes.join(' ')}, classes ${JSON.stringify(f.classes)}` : 'NO ' + f.why); mkdirSync('review/faces', {recursive: true}); { const {tree, list, ...rest} = f; writeFileSync('review/faces/facepack.json', JSON.stringify(rest, null, 1)); writeFileSync('review/faces/facepack-tree.json', JSON.stringify({tree, list})); } }
  if (flag('--discover')) { report.discover = await discover(M); writeFileSync(join(CACHE, 'candidates.json'), JSON.stringify(report.discover, null, 1)); console.log('discover', report.discover.hair.length, 'hairs', report.discover.prop.length, 'props', JSON.stringify(report.discover.tries)); }
  if (flag('--towns-discover')) { const SEC = arg('--section', 'townDiscover'); report.towns = await discoverTowns(M, SEC); writeFileSync(join(CACHE, SEC === 'townDiscover' ? 'towns.json' : SEC + '.json'), JSON.stringify(report.towns, null, 1)); console.log('towns', report.towns.candidates.filter(c => c.ok).length, 'digested of', report.towns.candidates.length, JSON.stringify(report.towns.tries)); }
  // SHIP-1b `--ships`: only the fleet ships (manifest `ships`, Creator Store models by key; the farm job `fleet`), nothing else is fetched or re-digested
  const want = flag('--towns-discover') ? [] : flag('--towns') ? (M.towns ?? []).map(x => ({...x, kind: 'prop'})) : flag('--ships') ? (M.ships ?? []).map(x => ({...x, kind: 'prop'})) : [...(M.candidates ?? []).map(c => ({...c})), ...M.hair.map(h => ({...h, kind: 'hair'})), ...M.props.map(p => ({...p, kind: 'prop'})), ...M.animations.ids.map(a => ({...a, kind: 'animation'}))];
  if (flag('--candidates') && existsSync(join(CACHE, 'candidates.json'))) { const C = JSON.parse(readFileSync(join(CACHE, 'candidates.json'), 'utf8')); const have = new Set(want.map(w => w.id));
    for (const h of C.hair) if (!have.has(h.id)) want.push({...h, kind: 'hair', candidate: true}); for (const p of C.prop) if (!have.has(p.id)) want.push({...p, kind: 'prop', candidate: true}); }
  if (flag('--discover')) for (const w of want) if (w.kind === 'prop' && !w.creator && !w.candidate) { await sleep(350); const d = await details(w.id); if (d.creator) Object.assign(w, {creator: d.creator, storeName: d.name}); }
  report.items = [];
  for (const w of want) {
    let d = existsSync(join(CACHE, 'items', `${w.id}.json`)) ? JSON.parse(readFileSync(join(CACHE, 'items', `${w.id}.json`), 'utf8')) : null;
    if (!d) { d = await digest(w.id, w); if (!d.ok && w.kind === 'prop') d = tseModel(w.id, w) ?? d; if (d.ok) writeFileSync(join(CACHE, 'items', `${w.id}.json`), JSON.stringify(d)); }
    report.items.push({id: w.id, kind: w.kind, name: d.name ?? w.name, creator: w.creator ?? d.creator ?? null, unionBoxes: d.unionBoxes ?? 0, ok: d.ok, why: d.why ?? null, tris: d.tris ?? null, source: d.source ?? null, candidate: !!w.candidate});
  }
  if (flag('--catalog')) await piratesFetch(M, report, arg('--catalog'));   // THE LAST FLOOR cast: the ported catalog route with a manifest section by name
  if (flag('--pirates')) await piratesFetch(M, report);   // SEA-ROPE D17
  if (flag('--sister')) await piratesFetch(M, report, 'sister');
  if (flag('--crewwear')) await piratesFetch(M, report, 'crewwear');   // CAST-4: crew heads (bandanas, headscarves, knit caps, sailor cap, messy hair) + work tops, numbered, <cache>/crewwear.json   // CAST-3 5: sister candidates (casual shirts / pants / hair), numbered, <cache>/sister.json
  // CAST-2 A: the hero's parts, each one checked (asset_loaded): a missing id is listed by id, never replaced
  if (flag('--cast')) { const H = M.castHero, rows = [];
    for (const it of H.items) { let d = existsSync(join(CACHE, 'items', `${it.id}.json`)) ? JSON.parse(readFileSync(join(CACHE, 'items', `${it.id}.json`), 'utf8')) : null;
      if (!d?.ok) { d = await digest(it.id, {...it}); if (d.ok) writeFileSync(join(CACHE, 'items', `${it.id}.json`), JSON.stringify(d)); }
      rows.push({id: it.id, name: it.name, role: it.kind, ok: !!(d.ok && (d.mesh || d.tex)), why: d.ok ? null : d.why ?? 'not downloaded'}); }
    for (const lid of [].concat(M.faces.map[H.face] ?? [])) { const have = ['png', 'jpg'].some(e => existsSync(join(CACHE, 'tex', `${lid}.${e}`))); const t = have ? true : !!(await texture(lid, 'hero face layer')); rows.push({id: lid, role: 'face layer (' + H.face + ')', ok: t, why: t ? null : 'face layer not downloadable'}); }
    const miss = rows.filter(r => !r.ok); report.assetLoaded = {pass: !miss.length, rows, missing: miss.map(r => `${r.role} ${r.id}`)};
    console.log((miss.length ? 'FAIL' : 'PASS') + ' asset_loaded hero', miss.length ? 'missing: ' + report.assetLoaded.missing.join(', ') : rows.length + ' parts'); }
  // THE LAST FLOOR CAST 3 (opt-in, `--pinned <section>`): exactly the catalog hair / hats the cast names (section.items, digested like the catalog route) + the Creator Store
  // models whose head accessories it names (section.storeModels → they REPLACE store.models for this run only; import them with `--store` in the same call). No search.
  if (flag('--pinned')) { const key = arg('--pinned'), P = M[key] ?? {}, rows = [];
    for (const it of P.items ?? []) { let d = existsSync(join(CACHE, 'items', `${it.id}.json`)) ? JSON.parse(readFileSync(join(CACHE, 'items', `${it.id}.json`), 'utf8')) : null;
      if (!d?.ok) { await sleep(350); d = await digest(it.id, {...it, kind: it.cat}); if (d.ok) writeFileSync(join(CACHE, 'items', `${it.id}.json`), JSON.stringify(d)); }
      rows.push({id: it.id, name: it.name, role: it.role + ' ' + it.kind, ok: !!(d.ok && (d.mesh || d.tex)), why: d.ok ? (d.mesh || d.tex ? null : 'no mesh / texture') : d.why ?? 'not downloaded', tris: d.tris ?? null}); }
    if (P.storeModels?.length) M.store = {...M.store, models: P.storeModels.map((m, i) => ({n: i + 1, ...m}))};
    const miss = rows.filter(r => !r.ok); report.pinned = {key, pass: !miss.length, rows, missing: miss.map(r => `${r.role} ${r.id} (${r.why})`), storeModels: (P.storeModels ?? []).map(m => m.id)};
    console.log((miss.length ? 'FAIL' : 'PASS') + ' pinned ' + key, rows.length + ' items', miss.length ? 'missing: ' + report.pinned.missing.join(', ') : '', '; store models', report.pinned.storeModels.join(' ')); }
  // THE LAST FLOOR cast (opt-in, `--storeDiscover <section>` with `--store`): FREE Creator Store character models found by toolbox keyword search (section.keywords, perKeyword, max),
  // each checked on its store page (price 0 / not for sale = free; IsPublicDomain reported), owner excludes skipped → they REPLACE store.models for this run only (the manifest's sea list is not touched)
  if (flag('--storeDiscover')) { const key = arg('--storeDiscover'), D = M[key] ?? {}, seen = new Set((D.exclude ?? []).map(e => +(e.id ?? e))), models = [], tries = [], rejected = [];
    for (const kw of D.keywords ?? []) { await sleep(600); const r = await getJson(`https://apis.roblox.com/toolbox-service/v1/marketplace/10?keyword=${encodeURIComponent(kw)}&limit=${D.perKeyword ?? 6}`); tries.push({kw, http: r.http, n: r.j?.data?.length ?? 0});
      for (const x of (r.j?.data ?? []).slice(0, D.perKeyword ?? 6)) { if (seen.has(x.id) || models.length >= (D.max ?? 40)) continue; seen.add(x.id); await sleep(350); const det = await townDetails(x.id);
        if (det.type !== 10) { rejected.push({id: x.id, kw, why: 'not a model (type ' + det.type + ')'}); continue; }
        if ((det.price ?? 0) > 0) { rejected.push({id: x.id, kw, name: det.name, why: 'not free (' + det.price + ' Robux)'}); continue; }
        if (new RegExp((D.reject ?? ['roblox']).join('|'), 'i').test(det.name ?? '')) { rejected.push({id: x.id, kw, name: det.name, why: 'name rejected'}); continue; }
        models.push({n: models.length + 1, id: x.id, name: det.name, role: kw, creator: det.creator, creatorType: det.creatorType, creatorId: det.creatorId, publicDomain: det.publicDomain, price: det.price ?? 0}); } }
    M.store = {...M.store, models}; report.storeDiscover = {key, tries, rejected, models}; writeFileSync(join(CACHE, key + '.json'), JSON.stringify(report.storeDiscover, null, 1));
    console.log('storeDiscover', key, models.length, 'free models', JSON.stringify(tries)); }
  if (flag('--store')) { const {storeFetch} = await import('./store-import.js'); mkdirSync(join(CACHE, 'store'), {recursive: true}); PACE = M.store.pace;
    const rows = await storeFetch(M, report, {getAsset, meshOf, texture, bake, bakeParts, details, lastLog: () => log.at(-1),
      parseRoots: b => { const k = kindOf(b); if (k !== 'rbxm' && k !== 'rbxmx') throw Error('not a model (' + k + ')'); return parseRbxm(k === 'rbxmx' ? Buffer.from(b).toString('utf8') : b, {zstd}); },
      exists: f => existsSync(join(CACHE, f)), readJson: f => JSON.parse(readFileSync(join(CACHE, f), 'utf8')), writeJson: (f, o) => writeFileSync(join(CACHE, f), JSON.stringify(o))});
    PACE = null; for (const r of rows) { console.log(`store #${r.n} ${r.id} ${r.ok ? 'OK' : 'NO'} ${r.name ?? ''} body ${r.body} acc ${r.accessories?.length ?? 0} weapons ${r.weapons?.length ?? 0} dropped ${Object.keys(r.dropped ?? {}).length} classes${r.why ? ' - ' + r.why : ''}`); if (r.ok) console.log('    weapons:', JSON.stringify(r.weapons), '| acc:', JSON.stringify(r.accessories), '| loose:', JSON.stringify(r.loose ?? []).slice(0, 400)); } }
  // the R6 animation set of the Town Story Engine (fallback; clips listed, R2 plays them)
  if (TSE && existsSync(join(TSE, 'assets/anims/r6.json'))) copyFileSync(join(TSE, 'assets/anims/r6.json'), join(CACHE, 'anims', 'r6.json'));
  report.routes = log; report.byRoute = log.reduce((a, r) => (a[r.route] = (a[r.route] ?? 0) + 1, a), {});
  console.log('items', report.items.filter(i => i.ok).length, '/', report.items.length, 'ok; routes', JSON.stringify(report.byRoute));
  for (const i of report.items.filter(i => !i.ok)) console.log('  missing', i.kind, i.id, i.name ?? '', i.why);
  if (REPORT) { mkdirSync(dirname(REPORT), {recursive: true}); writeFileSync(REPORT, JSON.stringify(report, null, 1)); }
}
