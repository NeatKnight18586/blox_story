// scripts/v2/reel-shards.js — split a multi-location episode into ≤ N farm render shards (REEL 1). Each shard = ONE location page
// (render.js --loc) and a frame range; the frames of a location are cut into chunks proportional to its share of the episode.
//   node scripts/v2/reel-shards.js --spec stories/<slug>/episode.json [--n 20] [--every 2]   → prints the matrix JSON ({include: [...]})
import {readFileSync} from 'node:fs';
import {layoutShots, totalFrames} from '../../engine/timeline.js';

export function reelShards(spec, {n = 20, every = 1} = {}) {
  const shots = layoutShots(spec), total = totalFrames(shots), locOf = f => { const s = shots.findLast(q => f >= q.start); return s.loc ?? spec.locations?.[0] ?? null; };
  const byLoc = new Map(); for (let f = 0; f < total; f += every) { const L = locOf(f); if (!byLoc.has(L)) byLoc.set(L, []); byLoc.get(L).push(f); }
  const all = [...byLoc.values()].reduce((a, v) => a + v.length, 0), locs = [...byLoc.keys()];
  const k = Object.fromEntries(locs.map(L => [L, 1])); let left = n - locs.length;   // one shard per location, the rest by frame count (largest remainder first)
  while (left-- > 0) { const L = locs.reduce((b, L) => byLoc.get(L).length / (k[L] + 1) > byLoc.get(b).length / (k[b] + 1) ? L : b, locs[0]); k[L]++; }
  const include = []; for (const L of locs) { const fr = byLoc.get(L), m = Math.min(k[L], fr.length), size = Math.ceil(fr.length / m);
    for (let i = 0; i < m; i++) { const part = fr.slice(i * size, (i + 1) * size); if (!part.length) continue; include.push({name: `${L}-${i + 1}`, loc: L, from: part[0], to: part.at(-1) + 1, frames: part.length}); } }
  return {include, total, every, rendered: all};
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
  const spec = JSON.parse(readFileSync(arg('spec'), 'utf8')), r = reelShards(spec, {n: Number(arg('n', 20)), every: Number(arg('every', 1))});
  console.log(JSON.stringify({include: r.include}));
  console.error(`${r.include.length} shards, ${r.rendered} frames of ${r.total} (every ${r.every})`);
}
