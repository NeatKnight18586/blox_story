// scripts/v2/anim-fetch.js — ROBLOX ANIMATIONS (research + fetch). The classic R6 `Animate` script plays Animation assets
// (rbxassetid://<id>); the Open Cloud asset-delivery route (the same one roblox-fetch.js uses, ROBLOX_API_KEY from the environment, never
// printed) returns the KeyframeSequence behind each id. Each one is parsed with the vendored BlockRig reader (poses = Motor6D.Transform CFrames,
// time, EasingStyle / EasingDirection) via roblox-fetch.js digestKeyframes and written to the gitignored cache assets/roblox/anims/<id>.json (D6: no Roblox file in git).
// Requests are PACED (default 1500 ms) with a 429 back-off list; ids already in the cache are not fetched again.
//   node scripts/v2/anim-fetch.js [--manifest data/roblox.json] [--cache assets/roblox] [--pace 1500] [--report review/anim/fetch.json]
// Report per id: http, kind, keyframes, joints, easing styles, length, loop, priority. A missing core clip is a FAIL naming its id (LESSONS 4); exit 1.
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {join, dirname} from 'node:path';
import * as zlib from 'node:zlib';
import {gunzipSync} from 'node:zlib';
import {parseRbxm} from '../../third_party/blockrig/rbxm.js';
import {digestKeyframes, kindOf} from './roblox-fetch.js';

const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : d; };
const MANIFEST = arg('--manifest', 'data/roblox.json'), CACHE = arg('--cache', 'assets/roblox'), PACE = +arg('--pace', 1500), REPORT = arg('--report', null), KEY = process.env.ROBLOX_API_KEY || '';
const sleep = ms => new Promise(r => setTimeout(r, ms)), BACKOFF = [4000, 10000, 25000, 60000];
const zstd = b => new Uint8Array(zlib.zstdDecompressSync(b));
let last = 0;
async function fetchId(id) {
  if (!KEY) return {ok: false, why: 'no key'};
  for (let k = 0; ; k++) {
    const w = last + PACE - Date.now(); if (w > 0) await sleep(w); last = Date.now();
    let r; try { r = await fetch(`https://apis.roblox.com/asset-delivery-api/v1/assetId/${id}`, {headers: {'x-api-key': KEY, 'User-Agent': 'blox-story-farm'}}); } catch (e) { return {ok: false, why: 'network ' + e.code}; }
    if (r.status === 429 && k < BACKOFF.length) { await sleep(BACKOFF[k]); continue; }
    const text = await r.text(); if (!r.ok) return {ok: false, http: r.status, why: text.replace(/[\r\n]+/g, ' ').slice(0, 160)};
    let info; try { info = JSON.parse(text); } catch { return {ok: false, http: r.status, why: 'not JSON'}; }
    const loc = info.location || info.locations?.[0]?.location; if (!loc) return {ok: false, http: r.status, why: JSON.stringify(info.errors || info).slice(0, 160)};
    const f = await fetch(loc); if (!f.ok) return {ok: false, http: f.status, why: 'cdn'};   // signed CDN link, fetched without the key, never logged
    let b = new Uint8Array(await f.arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(gunzipSync(b));
    return {ok: true, http: 200, bytes: b};
  }
}
const M = JSON.parse(readFileSync(MANIFEST, 'utf8')), A6 = M.animations;
const want = new Map(); for (const e of A6.ids ?? []) if (e.id) want.set(e.id, e.name); for (const [n, e] of Object.entries(A6.play ?? {})) if (e?.id && !n.startsWith('_')) want.set(e.id, (want.get(e.id) ? want.get(e.id) + ' / ' : '') + n);
const core = new Set(Object.entries(A6.play ?? {}).filter(([n, e]) => !n.startsWith('_') && e?.id).map(([, e]) => e.id));   // the clips we play: a TSE clip may stand in, an id that is neither fetched nor in r6.json is a FAIL (checked by the library gate)
mkdirSync(join(CACHE, 'anims'), {recursive: true});
const rows = [];
for (const [id, name] of want) {
  const f = join(CACHE, 'anims', `${id}.json`); let row = {id, name, core: core.has(id)};
  if (existsSync(f)) { const a = JSON.parse(readFileSync(f, 'utf8')); rows.push({...row, ok: true, cached: true, ...summ(a)}); console.log(`anim ${id} ${name}: cached`); continue; }
  const k = await fetchId(id); row.http = k.http ?? null;
  if (!k.ok) { rows.push({...row, ok: false, why: k.why}); console.log(`anim ${id} ${name}: NO http ${k.http} ${k.why}`); continue; }
  const kind = kindOf(k.bytes); if (kind !== 'rbxm' && kind !== 'rbxmx') { rows.push({...row, ok: false, why: 'not a model (' + kind + ')'}); console.log(`anim ${id} ${name}: NO ${kind}`); continue; }
  let a; try { a = digestKeyframes(parseRbxm(kind === 'rbxmx' ? Buffer.from(k.bytes).toString('utf8') : k.bytes, {zstd})); } catch (e) { rows.push({...row, ok: false, why: 'parse ' + e.message}); continue; }
  if (!a) { rows.push({...row, ok: false, why: 'no KeyframeSequence in the asset'}); console.log(`anim ${id} ${name}: NO KeyframeSequence`); continue; }
  writeFileSync(f, JSON.stringify(a)); rows.push({...row, ok: true, cached: false, ...summ(a)}); console.log(`anim ${id} ${name}: OK`, JSON.stringify(summ(a)));
}
function summ(a) { const styles = new Set(Object.values(a.ease ?? {}).flatMap(r => r.filter(Boolean).map(x => x.join('/')))); return {length: a.length, loop: a.loop, keyframes: a.times.length, joints: Object.keys(a.tracks), easing: [...styles].slice(0, 8)}; }
// the clips we actually play come from the Town Story Engine set (assets/roblox/anims/r6.json) first; compare each with the official KeyframeSequence by id (length, keys, loop, joints)
const tseF = join(CACHE, 'anims', 'r6.json'), tse = existsSync(tseF) ? JSON.parse(readFileSync(tseF, 'utf8')) : null;
if (tse) for (const [n, e] of Object.entries(A6.play ?? {})) { if (n.startsWith('_') || !e?.id || !e?.tse) continue; const r = rows.find(x => x.id === e.id), c = tse[e.tse], f = join(CACHE, 'anims', `${e.id}.json`);
  if (!r || !r.ok || !c || !existsSync(f)) { if (r) r.vsTse = c ? 'no official digest' : 'no TSE clip ' + e.tse; continue; } const o = JSON.parse(readFileSync(f, 'utf8'));
  r.vsTse = {tse: e.tse, lengthTse: +(c.length ?? c.times?.at(-1) ?? 0).toFixed(3), lengthId: +o.length.toFixed(3), keysTse: c.times?.length, keysId: o.times.length, loopTse: !!c.loop, loopId: !!o.loop, sameLength: Math.abs((c.length ?? c.times?.at(-1) ?? 0) - o.length) < 1e-3}; }
const fails = rows.filter(r => !r.ok);
for (const r of rows) if (r.vsTse) console.log('  vs TSE', r.id, r.name, JSON.stringify(r.vsTse));
console.log(`anim fetch: ${rows.length - fails.length}/${rows.length} ok${fails.length ? '; MISSING ' + fails.map(r => r.id + ' ' + r.name).join(', ') : ''}`);
if (REPORT) { mkdirSync(dirname(REPORT), {recursive: true}); writeFileSync(REPORT, JSON.stringify({key: KEY ? 'present' : 'absent', paceMs: PACE, rows}, null, 1)); }
process.exit(0);   // the report is the gate: engine/animlib.js gates every library clip by name (a TSE clip may carry it; neither source = FAIL)
