// scripts/v2/searope-sheet.js — SEA-ROPE props sheet frames, rendered THROUGH engine/episode.html (the wired path: spec.fleet {cam} + spec.knots + spec.deck), not the fixture.
//   node scripts/v2/searope-sheet.js --out renders/sr [--shard i/N] [--w 540 --h 960] [--only id,id]   → <out>/<id>.png + <out>/shard.json (frames rendered, console errors, knot size gate)
// Frames: knot states ECU (reef perfect / reef lumpy / open / slip ×3 / cut / figure-8), rope twitch ×3, the phone-390 pair (perfect vs lumpy reef, 390 × 693) with the screen bounding boxes
// (gate: perfect ≤ 0.6 × lumpy), and the props IN CONTEXT ON THE REAL HERO DECK (Poly Haven ship, CC0 wood / canvas / iron props): soup pot, gangplank, hammock, net + baby, washing line,
// blindfold on an R6 head, + a wide of the deck. Join + sheet: scripts/v2/searope-sheet.py.
import {writeFileSync, mkdirSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/sr'), W = +arg('w', 540), H = +arg('h', 960), [si, sn] = arg('shard', '0/1').split('/').map(Number), only = arg('only', '').split(',').filter(Boolean);
const OC0 = {sea: 'calm', fft: {bake: 'renders/cache/ocean/fft-7'}, maxLanterns: 64, look: {sat: .62, palette: 'volze', sea1e: true}};
const spec = (extra = {}) => ({slug: 'sea-smoke', fps: 30, format: 8, labels: false, world: 'stories/sea-rope/world.js', look: 'day', end: 3, cast: {}, shots: [{id: 'S1', at: 0, move: 'static-drift', duration: 3, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}], ...extra});
const KN = [1500, 5, 0];   // knots hang in open water east of the fleet (nothing else in frame but sea + sky)
const kcam = (o, fov = 32, extra = {}) => ({fleet: {cam: {p: [KN[0] + o[0], KN[1] + o[1], KN[2] + o[2]], t: KN, fov, light: 'dusk', azOff: 55, ...extra}}});
const K = (id, k, o = [0, 1.2, 9], fov = 30, frame = 12, ex = {}) => ({id, frame, spec: spec({...kcam(o, fov), knots: [{id, at: KN, ...k}], ...ex})});
const deck = (id, items, cam, frame = 20) => ({id, frame, spec: spec({fleet: {cam: {on: 'deck', light: 'dusk', azOff: 55, fov: 42, ...cam}}, deck: items})});
const FR = [
  K('k_perfect', {kind: 'reef', state: 'perfect'}, [2, 1, 6]), K('k_lumpy', {kind: 'reef', state: 'lumpy', seed: 2}, [3.5, 1.8, 12.5]), K('k_open', {kind: 'overhand', state: 'open', open: .8, seed: 4}, [0, 1.2, 9]),
  K('k_slip0', {kind: 'overhand', state: 'slip', t0: 0}, [0, 1.2, 9], 30, 1), K('k_slip1', {kind: 'overhand', state: 'slip', t0: 0}, [0, 1.2, 9], 30, 13), K('k_slip2', {kind: 'overhand', state: 'slip', t0: 0}, [0, 1.2, 9], 30, 25),
  K('k_cut', {state: 'cut', seed: 5}, [0, .8, 4.4]), K('k_fig8', {kind: 'figure8', state: 'perfect'}, [0, 1.2, 9]),
  ...[[0, 6], [1, 20], [2, 31]].map(([k, f]) => ({id: 'tw' + k, frame: f, spec: spec({...kcam([0, 1, 11], 34), knots: [{id: 'r', at: [0, 0, 0], rope: {a: [KN[0] - 2.8, KN[1], KN[2]], b: [KN[0] + 2.8, KN[1] + .4, KN[2]], slack: 1, sag: .8, twitch: {n: 2, t0: .5, every: .5, dur: .3, amp: .7}}}]})})),
  // the phone pair: perfect above, lumpy below (390 x 693), same camera, same rope; screen boxes are gated
  {id: 'pair', frame: 12, size: [390, 693], spec: spec({...kcam([3, 0, 15], 36, {azOff: 55}), knots: [{id: 'perfect', kind: 'reef', state: 'perfect', at: [KN[0], KN[1] + 3.2, KN[2]]}, {id: 'lumpy', kind: 'reef', state: 'lumpy', seed: 2, at: [KN[0], KN[1] - 2.6, KN[2]]}]})},
  // props in context on the real hero deck (fractions u along the hull, v across; the fixture's own deck raycast finds the free spots)
  deck('p_pot', [{prop: 'soupPot', fit: {u: -.35, v: .5, h: 6.5}, fit2: {u: -.35, v: -.5, h: 6.5}, p: {run: {t0: 0, t1: 2.5, from: .15, to: .85}}}], {u: -.35, v: 0, h: 3.6, dist: 24, el: 14, yaw: 90}),
  deck('p_plank', [{prop: 'gangplank', bridge: .25, p: {w: 2.6}}], {u: .25, v: .75, h: 2, dist: 18, el: 22, yaw: 40}),
  deck('p_hammock', [{prop: 'hammock', fit: {u: .55, v: .45, h: 4}, fit2: {u: .55, v: -.45, h: 4}, p: {w: 2.2}}], {u: .55, v: 0, h: 2.6, dist: 17, el: 18, yaw: 90}),
  deck('p_net', [{prop: 'babyNet', fit: {u: -.62, v: .45, h: 6}, fit2: {u: -.62, v: -.45, h: 6}}], {u: -.62, v: 0, h: 3.4, dist: 15, el: 14, yaw: 90}),
  deck('p_line', [{prop: 'washingLine', fit: {u: .32, v: .5, h: 6.5}, fit2: {u: .32, v: -.5, h: 6.5}, p: {items: 6}}], {u: .32, v: 0, h: 3.6, dist: 24, el: 12, yaw: 90}),
  {id: 'p_blind', frame: 20, spec: spec({fleet: {cam: {on: 'crew', k: 2, dist: 7.5, el: 8, yaw: 150, light: 'dusk', azOff: 55, fov: 30}}, deck: [{prop: 'blindfold', crew: 2}]})},
  deck('p_wide', [{prop: 'soupPot', fit: {u: -.35, v: .5, h: 6.5}, fit2: {u: -.35, v: -.5, h: 6.5}}, {prop: 'gangplank', bridge: .25}, {prop: 'hammock', fit: {u: .55, v: .45, h: 4}, fit2: {u: .55, v: -.45, h: 4}}, {prop: 'babyNet', fit: {u: -.62, v: .45, h: 6}, fit2: {u: -.62, v: -.45, h: 6}},
    {prop: 'washingLine', fit: {u: .32, v: .5, h: 6.5}, fit2: {u: .32, v: -.5, h: 6.5}}, {prop: 'blindfold', crew: 2}], {u: 0, v: 0, h: 4, dist: 70, el: 30, yaw: 20}, 20),
  {id: 's_clue', frame: 0, spec: spec({clue: {az: 180, spread: 14, n: 4, wide: {t0: 1, dur: 1, n: 41, spread: 70}}, ocean: {...OC0, light: 'night'}, shots: [{id: 'S1', at: 0, move: 'static-drift', duration: 3, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}]}), sync: true},
];
const mine = FR.filter((f, i) => i % sn === si && (!only.length || only.includes(f.id)));
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), res = {};
const shoot = async (p, f, w, h) => { for (let k = 0; k < 2 && !f.sync; k++) await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [f.frame, w, h]);   // warm-up draw: the sky / HDRI / env finish loading before the frame that is kept (same state in every shard)
  const r = await p.evaluate(([n, w, h, sync]) => sync ? window.__episode.renderFrame(n, w, h) : window.__episode.renderFrameSea(n, w, h), [f.frame, w, h, !!f.sync]); return {r, png: Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64')}; };
for (const f of mine) {
  const rel = `stories/sea-rope/smoke/${f.id}.json`; writeFileSync(rel, JSON.stringify(f.spec)); const [w, h] = f.size ?? [W, H];
  const p = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest/.test(r.url()) && errors.push('404 ' + r.url()));
  try { await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000});
    const {r, png} = await shoot(p, f, w, h); writeFileSync(`${out}/${f.id}.png`, png); res[f.id] = {rendered: png.length > w * h / 50, bytes: png.length, ms: Math.round(r.ms), errors: errors.slice(0, 3), sea: await p.evaluate(() => window.__episode.sea?.errors ?? null)};
    if (f.id === 'pair') { const b = await p.evaluate(([w, h]) => ({perfect: window.__episode.sea.knotScreenBox('perfect', w, h), lumpy: window.__episode.sea.knotScreenBox('lumpy', w, h)}), [w, h]); res.pair.box = b; res.pair.ratio = {w: +(b.perfect.w / b.lumpy.w).toFixed(3), h: +(b.perfect.h / b.lumpy.h).toFixed(3), area: +(b.perfect.area / b.lumpy.area).toFixed(3)}; res.pair.pass = Math.max(res.pair.ratio.w, res.pair.ratio.h, res.pair.ratio.area) <= .6; }
  } catch (e) { res[f.id] = {rendered: false, error: String(e.message).slice(0, 300), errors: errors.slice(0, 3)}; }
  console.log(f.id, JSON.stringify(res[f.id])); await p.close(); rmSync(rel, {force: true});
}
// stateless gate: a frame rendered again in this shard after a seek elsewhere is identical (farm shards cross-render)
if (arg('dup', '')) { const id = arg('dup', ''), f = FR.find(q => q.id === id); if (f) { const rel = `stories/sea-rope/smoke/${id}.json`; writeFileSync(rel, JSON.stringify(f.spec)); const p = await browser.newPage({viewport: {width: 360, height: 640}}), [w, h] = f.size ?? [W, H];
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000});
  await shoot(p, {...f, frame: 3}, w, h); const {png} = await shoot(p, f, w, h); writeFileSync(`${out}/DUP_${id}.png`, png); await p.close(); rmSync(rel, {force: true}); } }
writeFileSync(`${out}/shard.json`, JSON.stringify(res, null, 1)); await browser.close(); server.close?.();
const bad = Object.entries(res).filter(([, r]) => !r.rendered || r.errors?.length || r.pass === false); if (bad.length) console.log('PROBLEMS', JSON.stringify(bad)); process.exit(bad.length || !mine.length ? 1 : 0);
