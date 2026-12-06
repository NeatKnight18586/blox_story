// scripts/v2/searope-sheet.js — SEA-ROPE props sheet frames, rendered THROUGH engine/episode.html (the wired path, not the fixture).
//   node scripts/v2/searope-sheet.js --out renders/sr [--shard i/N] [--w 540 --h 960] [--only id,id]   → <out>/<id>.png + <out>/shard.json (frames rendered, console errors)
// Frames: knot states ECU (perfect / lumpy / open / slip ×3 / cut), rope twitch ×3, each prop in context on a stand-in fleet deck at dusk, one frame per wired spec key
// (tod, fleet, kraken, under, whirl, clue) and the phone pair (lumpy vs perfect). Join + sheet: scripts/v2/searope-sheet.py.
import {writeFileSync, mkdirSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {shipFleet} from '../../parts/shipkit.js';
import {FLEET} from '../../parts/fleet.js';
import {FLEET_DIMS} from '../../parts/seawire.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/sr'), W = +arg('w', 540), H = +arg('h', 960), [si, sn] = arg('shard', '0/1').split('/').map(Number), only = arg('only', '').split(',').filter(Boolean), D = Math.PI / 180;
const OC0 = {sea: 'calm', fft: {bake: 'renders/cache/ocean/fft-7'}, maxLanterns: 64, look: {sat: .62, palette: 'volze', sea1e: true}};   // the farm's ocean spec; the bake = scripts/v2/ocean-bake.py
const spec = (o, p, t, fov, extra = {}) => ({slug: 'sea-smoke', fps: 30, format: 6, labels: false, world: 'stories/sea-rope/world.js', look: 'day', end: 3, cast: {}, ocean: {...OC0, light: 'dusk'}, shots: [{id: 'S1', at: 0, move: 'static-drift', duration: 3, from: {position: p, target: t, fov}, size: 'wide', see: []}], ...o, ...extra});
const az = (p, t, off = 55) => (Math.atan2(t[0] - p[0], t[2] - p[2]) / D + 180 + off + 360) % 360;   // sun beside / behind the lens
const K = (id, k, p, t, fov = 32, frame = 12, o = {}) => ({id, frame, spec: spec({tod: {light: 'dusk', az: az(p, t)}, knots: [{id, at: [0, 6, 0], ...k}], ...o}, p, t, fov)});
const lit = {light: 'dusk'};
// the stand-in deck: the hero ship of a 6-ship petal fleet; props placed in its local frame (x port, y up, z bow)
const FL = shipFleet({...FLEET.spiralPetal, n: 6, heroShip: 2}, FLEET_DIMS), hs = FL.ships[2], yw = hs.yaw * D, loc = (x, y, z) => [hs.at[0] + Math.sin(yw) * z + Math.cos(yw) * x, y, hs.at[1] + Math.cos(yw) * z - Math.sin(yw) * x];
const deck = (id, prop, p, local, cam) => { const at = loc(...local), c = loc(...cam), t = [at[0], at[1] + 1.2, at[2]]; return {id, frame: 20, spec: spec({tod: {light: 'dusk', az: az(c, t)}, fleet: {layout: 'spiralPetal', n: 6, heroShip: 2}, props: [{id, set: 'seaprops', prop, p, pos: [[0, at]], rot: [[0, [0, hs.yaw, 0]]]}]}, c, t, 40)}; };
const line = {a: [-6, 6.4, 0], b: [6, 6.4, 0], slack: 1, sag: 1.2};
const FR = [
  K('k_perfect', {kind: 'overhand', state: 'perfect'}, [7.5, 7.4, 15], [0, 6, 0]), K('k_lumpy', {kind: 'overhand', state: 'lumpy', seed: 2}, [8.5, 7.6, 17], [0, 6, 0]), K('k_open', {kind: 'overhand', state: 'open', open: .8, seed: 3}, [10, 8, 21], [0, 6.4, 0]),
  K('k_slip0', {kind: 'overhand', state: 'slip', t0: 0}, [8.5, 7.6, 17], [0, 6, 0], 32, 1), K('k_slip1', {kind: 'overhand', state: 'slip', t0: 0}, [8.5, 7.6, 17], [0, 6, 0], 32, 13), K('k_slip2', {kind: 'overhand', state: 'slip', t0: 0}, [8.5, 7.6, 17], [0, 6, 0], 32, 25),
  K('k_cut', {state: 'cut', seed: 5}, [2.6, 6.5, 6.2], [0, 6, 0], 30), K('k_fig8', {kind: 'figure8', state: 'perfect'}, [7.5, 7.4, 15], [0, 6, 0]),
  ...[[0, 6], [1, 20], [2, 31]].map(([k, f]) => ({id: 'tw' + k, frame: f, spec: spec({tod: {light: 'dusk', az: 150}, knots: [{id: 'r', rope: {a: [-2.8, 6.2, 0], b: [2.8, 6.6, 0], slack: 1, sag: .8, twitch: {n: 2, t0: .5, every: .55, dur: .3, amp: .5}}, r: .1, at: [0, 0, 0]}]}, [0, 6.6, 9], [0, 6, 0], 38)})),
  {id: 'pair', frame: 12, spec: spec({tod: {light: 'dusk', az: 150}, knots: [{id: 'perfect', kind: 'overhand', state: 'perfect', at: [-3.6, 6, 0]}, {id: 'lumpy', kind: 'overhand', state: 'lumpy', seed: 2, at: [3.9, 6, 0]}]}, [0, 7.4, 26], [0, 6, 0], 38)},
  deck('p_pot', 'soupPot', {line: {a: [-4, 5.4, 0], b: [4, 5.4, 0], slack: 1, sag: .8}, run: {t0: 0, t1: 2.5}}, [0, 0, -8], [0, 5.2, -19]), deck('p_plank', 'gangplank', {a: [-6, 0, 0], b: [6, 0, 0]}, [0, 3.4, -8], [0, 6.5, -22]), deck('p_hammock', 'hammock', {}, [0, 5.4, -8], [0, 6.2, -18]),
  deck('p_net', 'babyNet', {}, [0, 7, -8], [0, 7, -17]), deck('p_line', 'washingLine', {a: [-4, 6, 0], b: [4, 6, 0]}, [0, 0, -8], [0, 6, -19]),
  {id: 's_tod', frame: 0, spec: spec({tod: {light: 'night', az: 200}}, [0, 8, 30], [0, 6, 0], 60)}, {id: 's_fleet', frame: 30, spec: spec({fleet: {layout: 'spiralF1', n: 12, heroShip: 2}, tod: {light: 'dusk', az: 20}}, [60, 70, 160], [0, 0, 0], 55)},
  {id: 's_kraken', frame: 40, spec: spec({kraken: {arms: [{preset: 'rise', at: [0, 0], t: 0, yaw: 0}, {preset: 'curl', at: [30, 10], t: 0, yaw: 90}], eye: {at: [-40, 0, 0], open: 1}}, tod: {light: 'dusk', az: 40}}, [-10, 30, 120], [0, 20, 0], 60)},
  {id: 's_under', frame: 10, spec: spec({under: {}, tod: {light: 'dusk', az: 20}}, [0, -8, 40], [0, -4, 0], 60)}, {id: 's_whirl', frame: 80, spec: spec({whirl: {at: [0, 0], radius: 300, open: {t0: 0, dur: 1.5}}, fleet: {layout: 'spiralF1', n: 10}, ocean: {...OC0, light: 'dusk', funnel: {at: [0, 0], radius: 300, depth: 0}}}, [0, 260, 330], [0, 0, 0], 60)},
  {id: 's_clue', frame: 0, spec: spec({clue: {az: 180, spread: 14, n: 4, wide: {t0: 1, dur: 1, n: 41, spread: 70}}, ocean: {...OC0, light: 'night'}}, [0, 70, 20], [0, 0, -300], 70)},
];
const mine = FR.filter((f, i) => i % sn === si && (!only.length || only.includes(f.id)));
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), res = {};
for (const f of mine) {
  const rel = `stories/sea-rope/smoke/${f.id}.json`; writeFileSync(rel, JSON.stringify(f.spec));
  const p = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon/.test(r.url()) && errors.push('404 ' + r.url()));
  try { await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 90000});
    const r = await p.evaluate(([n, w, h]) => window.__episode.renderFrame(n, w, h), [f.frame, W, H]), png = Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64');
    writeFileSync(`${out}/${f.id}.png`, png); res[f.id] = {rendered: png.length > W * H / 50, bytes: png.length, ms: Math.round(r.ms), errors: errors.slice(0, 3)};
    if (f.id === 'k_perfect' || f.id === 'k_lumpy') { const b = await p.evaluate(() => { const E = window.__episode.sea; return E ? E.errors : null; }); res[f.id].sea = b; }
  } catch (e) { res[f.id] = {rendered: false, error: String(e.message).slice(0, 300), errors: errors.slice(0, 3)}; }
  console.log(f.id, JSON.stringify(res[f.id])); await p.close(); rmSync(rel, {force: true});
}
// stateless gate (farm shards cross-render): any frame rendered again in this shard is byte-identical
if (arg('dup', '')) { const id = arg('dup', ''), f = FR.find(q => q.id === id); if (f) { const rel = `stories/sea-rope/smoke/${id}.json`; writeFileSync(rel, JSON.stringify(f.spec)); const p = await browser.newPage({viewport: {width: 360, height: 640}});
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 90000});
  await p.evaluate(([n, w, h]) => window.__episode.renderFrame(n, w, h), [3, W, H]); await p.evaluate(([n, w, h]) => window.__episode.renderFrame(n, w, h), [f.frame, W, H]);   // seek elsewhere first
  const png = Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64'); writeFileSync(`${out}/DUP_${id}.png`, png); await p.close(); rmSync(rel, {force: true}); } }
writeFileSync(`${out}/shard.json`, JSON.stringify(res, null, 1)); await browser.close(); server.close?.();
const bad = Object.entries(res).filter(([, r]) => !r.rendered || r.errors?.length); if (bad.length) console.log('PROBLEMS', JSON.stringify(bad)); process.exit(bad.length || !mine.length ? 1 : 0);
