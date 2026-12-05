// scripts/v2/fleet-merge.js — farm sharding: merge the per-shard fleet.js reports (renders/fleetjson/<shard>.json) into ONE report.
//   node scripts/v2/fleet-merge.js --in renders/fleetjson --prefix a- --out review/sea/fleet.json
// stills concatenated in shot order, life = the sum of the shards' frames (s/frame = frame-weighted mean), everything else from the first shard that has it.
import {readdirSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const IN = arg('--in'), PRE = arg('--prefix', ''), OUT = arg('--out');
const files = readdirSync(IN).filter(f => f.startsWith(PRE) && f.endsWith('.json')).sort();
const reps = files.map(f => JSON.parse(readFileSync(`${IN}/${f}`, 'utf8')));
const out = {shards: files.length};
for (const r of reps) for (const [k, v] of Object.entries(r)) if (!['stills', 'life'].includes(k) && out[k] === undefined) out[k] = v;
const ORDER = ['F1_dusk', 'F1_night', 'HERO34', 'DECK', 'ROPE'];
out.stills = reps.flatMap(r => r.stills ?? []).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
const lives = reps.map(r => r.life).filter(Boolean);
if (lives.length) { const n = lives.reduce((a, l) => a + l.frames, 0); out.life = {frames: n, fps: 60, w: lives[0].w, h: lives[0].h, gpuSPerFrame: +(lives.reduce((a, l) => a + l.gpuSPerFrame * l.frames, 0) / n).toFixed(3)}; }
const errs = reps.flatMap(r => r.errors ?? []); out.errors = errs.slice(0, 12);
mkdirSync(OUT.replace(/\/[^/]+$/, ''), {recursive: true}); writeFileSync(OUT, JSON.stringify(out, null, 1)); console.log('merged', files.length, 'shards:', out.stills.length, 'stills', out.life ? out.life.frames + ' life frames' : 'no life');
