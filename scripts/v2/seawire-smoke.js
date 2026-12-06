// scripts/v2/seawire-smoke.js — SEA-ROPE WIRE smoke: one frame per wired spec key through engine/episode.html (NOT the fixture).
// node scripts/v2/seawire-smoke.js [--out dir] [--only a,b] [--w 540 --h 960] → <out>/<key>.png + smoke.json (frames rendered, console errors, ocean/sea state)
import {writeFileSync, mkdirSync, readFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'review/sea-rope/smoke'), W = +arg('w', 540), H = +arg('h', 960), only = arg('only', '').split(',').filter(Boolean);
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const cam = (p, t, fov = 60) => ({id: 'S1', at: 0, move: 'static-drift', duration: 2, from: {position: p, target: t, fov}, size: 'wide', see: []});
const base = (o = {}, shot = {}) => ({slug: 'sea-smoke', fps: 30, format: 6, labels: false, world: 'stories/sea-rope/world.js', look: 'day', end: 2, cast: {}, ocean: {...OC0, light: 'dusk'}, shots: [{...cam([0, 14, 60], [0, 8, 0]), ...shot}], ...o});
const OC0 = {sea: 'swell', fft: {bake: 'renders/cache/ocean/fft-7'}, maxLanterns: 64, look: {sat: .62, palette: 'volze', sea1e: true}};   // the farm's ocean spec (fleet fixture shots.json): the FFT shading bake (ocean-bake.py)
const SPECS = {
  plain: base({}, cam([60, 70, 160], [0, 0, 0], 55)),
  tod: base({tod: {light: 'night', az: 200}}, cam([0, 6, 30], [0, 6, 0])),
  fleet2: base({fleet: {layout: 'spiralF1', n: 3, noMesh: true}, ocean: {...OC0, sea: 'calm', light: 'dusk'}}, cam([60, 70, 160], [0, 0, 0], 55)),
  fleet3: base({fleet: {layout: 'spiralF1', n: 3, noRopes: true}, ocean: {...OC0, sea: 'calm', light: 'dusk'}}, cam([60, 70, 160], [0, 0, 0], 55)),
  fleet1: base({fleet: {layout: 'spiralF1', n: 3}, ocean: {...OC0, sea: 'calm', light: 'dusk'}}, cam([60, 70, 160], [0, 0, 0], 55)),
  fleet: base({fleet: {layout: 'spiralF1', n: 12, heroShip: 2}, ocean: {...OC0, sea: 'calm', light: 'dusk'}}, cam([60, 70, 160], [0, 0, 0], 55)),
  kraken: base({kraken: {arms: [{preset: 'rise', at: [0, 0], t: 0, yaw: 0}, {preset: 'curl', at: [30, 10], t: 0, yaw: 90}], eye: {at: [-40, 0, 0], open: 1}}}, cam([-10, 30, 120], [0, 20, 0], 60)),
  under: base({under: {}, ocean: {...OC0, light: 'dusk'}}, cam([0, -8, 40], [0, -4, 0], 60)),
  whirl: base({whirl: {at: [0, 0], radius: 300, open: {t0: 0, dur: 1.5}}, fleet: {layout: 'spiralF1', n: 10}, ocean: {...OC0, light: 'dusk', funnel: {at: [0, 0], radius: 300, depth: 0}}}, {...cam([0, 260, 330], [0, 0, 0], 60), duration: 3}),
  clue: base({clue: {az: 180, spread: 14, n: 4, wide: {t0: 1, dur: 1, n: 41, spread: 70}}, ocean: {...OC0, light: 'night', sea: 'calm'}}, cam([0, 70, 20], [0, 0, -300], 70)),
  knots: base({knots: [{id: 'perfect', kind: 'overhand', state: 'perfect', at: [-2, 6, 0]}, {id: 'lumpy', kind: 'overhand', state: 'lumpy', seed: 2, at: [2, 6, 0]}]}, cam([0, 6.4, 12], [0, 6, 0], 40)),
  props: base({props: [{id: 'pot', set: 'seaprops', prop: 'soupPot', p: {line: {a: [-6, 7, 0], b: [6, 7, 0]}, run: {t0: 0, t1: 2}}, pos: [[0, [0, 0, 0]]]}, {id: 'plank', set: 'seaprops', prop: 'gangplank', p: {a: [-5, 3, 0], b: [5, 3, 0]}, pos: [[0, [0, 0, 6]]]}]}, cam([0, 7, 22], [0, 5, 0], 45)),
};
const server = await startServer(process.cwd()), browser = await launch(), res = {};
for (const [key, spec] of Object.entries(SPECS)) {
  if (only.length && !only.includes(key)) continue;
  const rel = `stories/sea-rope/smoke/${key}.json`; writeFileSync(rel, JSON.stringify(spec, null, 1));
  const p = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon/.test(r.url()) && errors.push('404 ' + r.url())); p.on('console', m => m.type() === 'error' && !/status of 404/.test(m.text()) && errors.push(m.text()));   // favicon 404 is the static server's, not the page's
  try { await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 120000});
    const r = await p.evaluate(([f, w, h]) => window.__episode.renderFrame(f, w, h), [+arg('frame', 20), W, H]), url = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png')), png = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(`${out}/${key}.png`, png); res[key] = {rendered: png.length > W * H / 50, bytes: png.length, ms: r.ms, tris: r.triangles, errors: errors.slice(0, 3), sea: await p.evaluate(() => window.__episode.sea?.errors ?? null)};
  } catch (e) { res[key] = {rendered: false, error: String(e.message).slice(0, 300), errors: errors.slice(0, 3)}; }
  console.log(key, JSON.stringify(res[key])); await p.close();
}
writeFileSync(`${out}/smoke.json`, JSON.stringify(res, null, 1)); await browser.close(); server.close?.();
process.exit(Object.values(res).every(r => r.rendered && !r.errors?.length) ? 0 : 1);
