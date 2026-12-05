// scripts/v2/kraken-scan.js — KRAKEN-1a: score the discovered Creator Store models as KRAKEN candidates and shortlist 8 (pure `analyse`, CLI reads the cache only).
//   node scripts/v2/kraken-scan.js [--cache assets/roblox] [--n 8] [--out review/sea/kraken-shortlist.json]
// Criteria (owner): separate tentacle parts (riggable / curlable) · an eye part we can light · readable silhouette · triangle budget.
// Numbers + names only are written (D6: no Roblox geometry leaves the cache).
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
const TENT = /tentac|appendage|limb|\barm\b|arm[_ ]?\d|\bleg\b|tail|segment|\bseg\d|tip\b|curl/i, EYE = /eye|pupil|iris|cornea|retina/i;
const NEON = 288;   // Enum.Material.Neon
function bboxOf(m) {
  if (m.pos?.length) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.pos[i + k]); hi[k] = Math.max(hi[k], m.pos[i + k]); } return {lo, hi}; }
  if (m.prim) { const {size, cf} = m.prim, r = cf.rot, h = [0, 1, 2].map(i => (Math.abs(r[i * 3]) * size[0] + Math.abs(r[i * 3 + 1]) * size[1] + Math.abs(r[i * 3 + 2]) * size[2]) / 2); return {lo: cf.pos.map((c, i) => c - h[i]), hi: cf.pos.map((c, i) => c + h[i])}; }
  return null;
}
export function analyse(item) {
  const ms = item.meshes ?? [], boxes = ms.map(bboxOf), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  boxes.forEach(b => b && [0, 1, 2].forEach(k => { lo[k] = Math.min(lo[k], b.lo[k]); hi[k] = Math.max(hi[k], b.hi[k]); }));
  const size = hi.map((h, k) => h - lo[k]), tris = (item.tris ?? 0) + ms.reduce((a, m) => a + (m.prim ? (m.prim.shape === 0 ? 192 : m.prim.shape === 2 ? 80 : 12) : 0), 0);   // primitive parts: box 12, sphere 192, cylinder 80 triangles drawn
  const ext = boxes.map(b => b ? [0, 1, 2].map(k => b.hi[k] - b.lo[k]) : [0, 0, 0]);
  const named = ms.map((m, i) => TENT.test(m.name ?? '') && !EYE.test(m.name ?? '') ? i : -1).filter(i => i >= 0);
  // elongated parts (longest side >= 3x the middle side, and >= 12 % of the model) that are not eyes: a limb even when it is not named
  const elong = ext.map((e, i) => { const s = [...e].sort((a, b) => b - a); return s[0] >= 3 * Math.max(s[1], 1e-3) && s[0] >= .12 * Math.max(...size) && !EYE.test(ms[i].name ?? '') ? i : -1; }).filter(i => i >= 0);
  const tentIdx = named.length >= 3 ? named : elong.length >= 6 ? elong : named.length ? named : [];
  const eyeIdx = ms.findIndex(m => EYE.test(m.name ?? '')), neonIdx = ms.findIndex(m => m.material === NEON || m.neon);
  const eye = eyeIdx >= 0 ? eyeIdx : neonIdx;
  const biggest = ms.reduce((a, m, i) => Math.max(a, m.idx ? m.idx.length / 3 : 0), 0), oneBlob = tris > 0 && biggest / tris > .85 && tentIdx.length < 3;
  const horiz = Math.max(size[0], size[2]), spread = horiz / Math.max(size[1], 1e-3);
  const sep = tentIdx.length >= 6 ? 1 : tentIdx.length >= 3 ? .6 : tentIdx.length ? .25 : 0;
  const silhouette = Math.min(1, spread / 1.2) * (ms.length >= 5 ? 1 : .5);   // a wide, many-part body reads as a monster from the side
  const triScore = tris <= 0 ? 0 : tris <= 60000 ? 1 : tris <= 150000 ? .7 : tris <= 300000 ? .3 : 0;
  const score = 3 * sep + 2 * (eye >= 0 ? (eyeIdx >= 0 ? 1 : .6) : 0) + 1.5 * silhouette + 1.5 * triScore - (oneBlob ? 2 : 0);
  return {parts: ms.length, tris, size: size.map(v => +v.toFixed(1)), tentacleParts: tentIdx.length, tentIdx: tentIdx.slice(0, 40), separateTentacles: tentIdx.length >= 3, eye: eye >= 0 ? {idx: eye, name: ms[eye].name, byName: eyeIdx >= 0} : null, oneBlob, spread: +spread.toFixed(2), score: +score.toFixed(2)};
}
export function shortlist(rows, n = 8) { return rows.filter(r => r.ok).sort((a, b) => b.score - a.score || a.tris - b.tris).slice(0, n); }
if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, CACHE = arg('--cache', 'assets/roblox'), N = +arg('--n', 8), OUT = arg('--out', 'review/sea/kraken-shortlist.json');
  const C = JSON.parse(readFileSync(`${CACHE}/candidates.json`, 'utf8')), rows = [], seen = new Set();
  for (const p of C.prop) { if (seen.has(p.id)) continue; seen.add(p.id); const f = `${CACHE}/items/${p.id}.json`;
    if (p.type != null && p.type !== 10) { rows.push({id: p.id, name: p.name, creator: p.creator, keyword: p.keyword, ok: false, why: 'not a model (type ' + p.type + ')'}); continue; }
    if (!existsSync(f)) { rows.push({id: p.id, name: p.name, creator: p.creator, keyword: p.keyword, ok: false, why: 'not downloaded'}); continue; }
    const it = JSON.parse(readFileSync(f, 'utf8')); if (!it.ok || !(it.meshes?.length)) { rows.push({id: p.id, name: p.name, creator: p.creator, keyword: p.keyword, ok: false, why: it.why ?? 'empty'}); continue; }
    rows.push({id: p.id, name: p.name ?? it.name, creator: p.creator, keyword: p.keyword, ok: true, ...analyse(it)}); }
  const top = shortlist(rows, N); mkdirSync(OUT.replace(/\/[^/]+$/, ''), {recursive: true});
  writeFileSync(OUT, JSON.stringify({keywords: [...new Set(C.prop.map(p => p.keyword))], found: C.prop.length, tries: C.tries, scanned: rows.length, usable: rows.filter(r => r.ok).length, shortlist: top, rejected: rows.filter(r => !r.ok).map(({id, name, why}) => ({id, name, why}))}, null, 1));
  console.log(`scanned ${rows.length}, usable ${rows.filter(r => r.ok).length}; shortlist:`); for (const r of top) console.log(`  ${r.id}  ${String(r.name).slice(0, 34).padEnd(34)} tris ${r.tris}  parts ${r.parts}  tentacles ${r.tentacleParts}  eye ${r.eye?.name ?? '-'}  score ${r.score}`);
  const ids = top.map(r => r.id); if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `ids=${JSON.stringify(ids)}\n`, {flag: 'a'});
  if (!ids.length) { console.error('no usable candidate'); process.exit(1); }
}
