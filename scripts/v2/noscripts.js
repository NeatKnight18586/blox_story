// scripts/v2/noscripts.js — CAST-2 gate no_scripts_imported: scan every Creator Store digest in the farm cache (store/*.json, items/s*.json) for a script class or a Source
// property; report the per-model dropped counts (store-import.js stripTree). Writes the gate JSON; never prints file content.
//   node scripts/v2/noscripts.js [--cache assets/roblox] [--out renders/castprep/noscripts.json]
import {readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
import {join, dirname} from 'node:path';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : d; };
const cache = arg('--cache', 'assets/roblox'), out = arg('--out', 'renders/castprep/noscripts.json');
const files = [...(existsSync(join(cache, 'store')) ? readdirSync(join(cache, 'store')).map(f => join(cache, 'store', f)) : []), ...(existsSync(join(cache, 'items')) ? readdirSync(join(cache, 'items')).filter(f => /^s\d+_\d+\.json$/.test(f)).map(f => join(cache, 'items', f)) : [])];
const bad = /"(Script|LocalScript|ModuleScript)"|"(Source|LinkedSource)"\s*:/, hits = [], dropped = {};
for (const f of files) { const t = readFileSync(f, 'utf8'); let j = null; try { j = JSON.parse(t); } catch {} if (j && typeof j === 'object') delete j.dropped; if (bad.test(j ? JSON.stringify(j) : t)) hits.push(f.split('/').slice(-2).join('/'));   // `dropped` = the counts of what stripTree removed (its keys are class names) if (f.includes('/store/') && !f.endsWith('index.json')) { try { const d = JSON.parse(t); dropped[d.id] = d.dropped ?? {}; } catch {} } }
const rep = {pass: files.length > 0 && !hits.length, files: files.length, hits, dropped};
mkdirSync(dirname(out), {recursive: true}); writeFileSync(out, JSON.stringify(rep, null, 1)); console.log((rep.pass ? 'PASS' : 'FAIL') + ' no_scripts_imported', files.length, 'digests', hits.length ? 'hits ' + hits.join(', ') : '');
