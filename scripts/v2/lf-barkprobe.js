// scripts/v2/lf-barkprobe.js — BOARD v3 (THE LAST FLOOR): the page's own bark radius (eplayout.js barkProbe = the ray barkStand / place use for climbers) on a board
// grid (azimuth 1°, height 1 stud) for the climb scenes -> stories/last-floor/board/bark3.json. world.json's `out` is the vertex hull (stems included); on the roots the page's
// ray can sit 10-60 studs inside it (clay v3 round 1), so lf-board3.js puts climber marks on THIS radius when the file is there (farm; --dev = local stand-ins, never committed).
//   node scripts/v2/lf-barkprobe.js [--dev]
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {withPage, arg} from './lfpage.js';
import {segmentPlan} from './segments.js';
import {layoutSpecLF} from '../../engine/lflayout.js';

const DEV = process.argv.includes('--dev'), OUT = arg('--out', DEV ? 'stories/last-floor/build/bark3-dev.json' : 'stories/last-floor/board/bark3.json');
const GRID = {RT: {az: [140, 220], y: [0, 70]}, SK: {az: [150, 210], y: [235, 290]}, 'TI-gold': {az: [150, 210], y: [0, 40]}};
const range = ([a, b], s = 1) => Array.from({length: Math.floor((b - a) / s) + 1}, (_, i) => a + i * s);
const layout = JSON.parse(readFileSync('stories/last-floor/board/layout3.json', 'utf8')), {spec} = layoutSpecLF(layout, JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8')), {slug: 'last-floor', hideNear: 6, townFaces: true});
mkdirSync('stories/last-floor/build/bark', {recursive: true}); writeFileSync('stories/last-floor/build/bark/spec.json', JSON.stringify(spec)); const segs = segmentPlan('stories/last-floor/build/bark/spec.json').segments;
const out = {note: 'page bark radius r[yi][ai] (board studs from the axis; null = no hit) at az = az0 + ai, y = y0 + yi (scripts/v2/lf-barkprobe.js)', scenes: {}};
for (const [sc, g] of Object.entries(GRID)) {
  const loc = spec.shots.find(s => s.lay?.scene === sc)?.loc, seg = segs.find(q => q.loc === loc); if (!seg) { console.log(`bark probe ${sc}: no page`); continue; }
  const azs = range(g.az), ys = range(g.y);
  const r = await withPage(seg, page => page.evaluate(([sc, azs, ys]) => ys.map(y => window.__episode.barkProbe(sc, azs.map(az => ({az, y})))), [sc, azs, ys]), {dev: DEV}).catch(e => { console.log(`bark probe ${sc}: ${e.message.slice(0, 200)}`); return null; });
  if (r) { out.scenes[sc] = {az0: g.az[0], y0: g.y[0], r}; console.log(`bark probe ${sc}: ${azs.length} x ${ys.length} points, ${r.flat().filter(v => v == null).length} misses`); } }
writeFileSync(OUT, JSON.stringify(out) + '\n'); console.log('->', OUT);
