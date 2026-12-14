// scripts/v2/mesh-diag.js — CAST 2 MESH DIAGNOSIS (owner 2026-12-11, no new dependency, builds nothing): for ONE accessory mesh that the catalog fetch
// reported as "mesh <id> missing", say what the bytes really are and where our reader rejects them.
//   node scripts/v2/mesh-diag.js --mesh <meshId> [--item <accessoryId> --name <name>] [--cache assets/roblox] [--out renders/lfcastprep/mesh-diag.json]
// Reads the cached bytes (assets/roblox/cache/<id>.bin, written by roblox-fetch.js getAsset on a key-route 200) or, if absent, asks the key route once and
// records the HTTP answer (never the signed CDN link). Reports: the first 64 bytes (hex + latin1), roblox-fetch.js kindOf() verdict, the version line,
// the chunk list for v6 / v7 (type, chunk version, size), and the exact error third_party/blockrig/mesh.js parseMesh() throws (the meshOf() catch in
// scripts/v2/roblox-fetch.js turns ANY of these into "mesh <id> missing"). Only bytes counts and headers leave the farm (D6).
import {existsSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {parseMesh} from '../../third_party/blockrig/mesh.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ID = arg('--mesh'), CACHE = arg('--cache', 'assets/roblox'), OUT = arg('--out', 'renders/lfcastprep/mesh-diag.json'), KEY = process.env.ROBLOX_API_KEY || '';
if (!ID) { console.error('usage: --mesh <id>'); process.exit(2); }
const unzip = b => (b[0] === 0x1f && b[1] === 0x8b ? new Uint8Array(gunzipSync(b)) : b);
// the same verdict as scripts/v2/roblox-fetch.js kindOf (copied, not imported: importing that file runs its CLI)
const kindOf = b => { const h = Buffer.from(b.subarray(0, 16)).toString('latin1');
  if (h.startsWith('<roblox!')) return 'rbxm'; if (/^\s*(<\?xml|<roblox)/.test(h)) return 'rbxmx'; if (h.startsWith('version ')) return 'mesh';
  if (b[0] === 0x89 && h.slice(1, 4) === 'PNG') return 'png'; if (b[0] === 0xff && b[1] === 0xd8) return 'jpg'; if (h.startsWith('CSGMDL')) return 'csg'; return 'unknown'; };
const rep = {mesh: ID, item: arg('--item', null), name: arg('--name', null), source: null, http: null, bytes: null};
let b = null; const p = join(CACHE, 'cache', `${ID}.bin`);
if (existsSync(p)) { b = new Uint8Array(readFileSync(p)); rep.source = 'cache ' + p; }
else if (KEY) {
  try { const r = await fetch(`https://apis.roblox.com/asset-delivery-api/v1/assetId/${ID}`, {headers: {'x-api-key': KEY, 'User-Agent': 'blox-story-farm'}}); rep.http = r.status; const t = await r.text();
    if (!r.ok) rep.why = t.replace(/[\r\n]+/g, ' ').slice(0, 200);
    else { const j = JSON.parse(t), loc = j.location || j.locations?.[0]?.location; if (!loc) rep.why = JSON.stringify(j.errors || j).slice(0, 200);
      else { const f = await fetch(loc); rep.cdnHttp = f.status; if (f.ok) { b = unzip(new Uint8Array(await f.arrayBuffer())); rep.source = 'key route (fresh)'; } } } }
  catch (e) { rep.why = 'network ' + (e.code ?? e.message); }
} else rep.why = 'not cached and no key';
if (b) {
  rep.bytes = b.length; rep.kind = kindOf(b);
  const head = b.subarray(0, 64); rep.hex = Buffer.from(head).toString('hex').replace(/(..)/g, '$1 ').trim(); rep.latin1 = Buffer.from(head).toString('latin1').replace(/[^\x20-\x7e]/g, '.');
  const nl = b.indexOf(10); rep.versionLine = nl > 0 && nl <= 32 ? Buffer.from(b.subarray(0, nl)).toString('latin1').trim() : null;
  const mj = /^version (\d+)\./.exec(rep.versionLine ?? ''); rep.major = mj ? +mj[1] : null;
  if (rep.major === 6 || rep.major === 7) {   // chunk headers: 8-byte type, u32 chunk version, u32 size (third_party/blockrig/mesh.js readChunked)
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let o = nl + 1; rep.chunks = [];
    while (o + 16 <= b.length && rep.chunks.length < 12) { const type = Buffer.from(b.subarray(o, o + 8)).toString('latin1').replace(/\0+$/, ''), ver = dv.getUint32(o + 8, true), size = dv.getUint32(o + 12, true);
      const c = {type, ver, size}; if (type === 'COREMESH' && ver === 2 && o + 20 <= b.length) { c.dracoLen = dv.getUint32(o + 16, true); c.dracoMagic = Buffer.from(b.subarray(o + 20, o + 25)).toString('latin1'); }
      rep.chunks.push(c); o += 16 + size; } }
  try { const m = parseMesh(b); rep.parse = {ok: true, version: m.version, vertices: m.vertexCount, faces: m.faceCount}; }
  catch (e) { rep.parse = {ok: false, error: e.message, stack: String(e.stack ?? '').split('\n').slice(1, 3).map(s => s.trim())}; }
}
mkdirSync(dirname(OUT), {recursive: true}); writeFileSync(OUT, JSON.stringify(rep, null, 1));
console.log('mesh-diag', ID, rep.source ?? 'NO BYTES', rep.http ? 'http ' + rep.http : '', rep.kind ?? '', rep.versionLine ?? '', JSON.stringify(rep.chunks ?? null), JSON.stringify(rep.parse ?? rep.why ?? null));
if (rep.latin1) console.log('  head latin1:', rep.latin1, '\n  head hex:', rep.hex);
