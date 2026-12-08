// scripts/v2/searope-anim.js — SEA-ROPE animatic / previs frames, rendered THROUGH engine/episode.html (renderFrameSea: the flight rail's chained camera, the fleet world, stand-in cast).
//   node scripts/v2/searope-anim.js --spec stories/sea-rope/episode.json --out renders/sa [--w 540 --h 960] [--fps 60]
//        [--shard i/N]            contiguous frame range i of N over the whole video (every frame; the 60 fps animatic)
//        [--frames 0,60,120]      explicit frames       [--rows]  one frame per lock row (its SYNC word onset + 0.10 s), file R<row>.png (the previs)
//        [--step k]               every k-th frame      [--dup n]  re-render frame n after a seek (stateless gate)
// Writes <out>/F<frame 5 digits>.png (or R<row>.png) + <out>/anim-<shard>.json {frame: {ms, clear, row, flight}} (clearance = min studs from the camera to any hull / sail / crew / rope after the push).
import {writeFileSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; }, has = k => A.includes('--' + k);
const specPath = arg('spec', 'stories/sea-rope/episode.json'), out = arg('out', 'renders/sa'), W = +arg('w', 540), H = +arg('h', 960), [si, sn] = arg('shard', '0/1').split('/').map(Number), step = +arg('step', 1);
const spec = JSON.parse(readFileSync(specPath, 'utf8')), fps = spec.fps ?? 60, total = Math.round(spec.end * fps);
let frames = [];
if (has('rows')) { const [ri, rn] = arg('rowshard', '0/1').split('/').map(Number); let k = 0; for (const f of spec.seaFlights ?? []) for (const s of f.stops) if (k++ % rn === ri) frames.push({n: Math.min(total - 1, Math.round((s.t) * fps)), name: `R${String(s.row).padStart(2, '0')}`}); }
else if (arg('frames', '')) frames = arg('frames').split(',').map(n => ({n: +n, name: `F${String(n).padStart(5, '0')}`}));
else { const a = Math.floor(total * si / sn), b = Math.floor(total * (si + 1) / sn); for (let n = a; n < b; n += step) frames.push({n, name: `F${String(n).padStart(5, '0')}`}); }
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const rel = `stories/sea-rope/smoke/anim-${si}.json`; writeFileSync(rel, JSON.stringify(spec));
const server = await startServer(process.cwd()), browser = await launch(), res = {}, errors = [];
const p = await browser.newPage({viewport: {width: 360, height: 640}}); p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest/.test(r.url()) && errors.push('404 ' + r.url()));
await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000});
const shoot = async n => { const r = await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [n, W, H]); return {r, png: Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64')}; };
if (frames.length) { await shoot(frames[0].n); }   // warm-up draw (the HDRI / env finish loading before the first kept frame; the same in every shard)
const T0 = Date.now();
for (const f of frames) { try { const {r, png} = await shoot(f.n); writeFileSync(`${out}/${f.name}.png`, png); res[f.n] = {name: f.name, ms: Math.round(r.ms), clear: r.clear?.clear ?? null, moved: r.clear?.moved ?? 0, row: r.clear?.row ?? null, flight: r.clear?.flight ?? null, sea: r.sea, bytes: png.length}; }
  catch (e) { res[f.n] = {name: f.name, error: String(e.message).slice(0, 200)}; console.log('FAIL', f.n, e.message.slice(0, 160)); } }
if (arg('dup', '')) { const n = +arg('dup'), f = frames.find(q => q.n === n) ?? {n, name: `F${String(n).padStart(5, '0')}`}; await shoot(Math.max(0, n - 37)); const {png} = await shoot(n); writeFileSync(`${out}/DUP_${f.name}.png`, png); }
writeFileSync(`${out}/anim-${si}.json`, JSON.stringify({shard: `${si}/${sn}`, frames: res, errors: errors.slice(0, 5), spf: +((Date.now() - T0) / 1000 / Math.max(1, frames.length)).toFixed(2)}, null, 1));
console.log(`shard ${si}/${sn}: ${Object.keys(res).length} frames, ${((Date.now() - T0) / 1000 / Math.max(1, frames.length)).toFixed(2)} s/frame, errors ${errors.length}`);
await browser.close(); server.close?.(); rmSync(rel, {force: true});
const bad = Object.values(res).filter(r => r.error || !(r.bytes > W * H / 80)); process.exit(bad.length || !frames.length || errors.length ? 1 : 0);
