// scripts/v2/cast-shard.js — SEA-ROPE CAST frames (D16/D17), one farm shard of N. Needs assets/roblox/pirates.json (farm cache) + cast/searope.json (cast-pick.py).
//   node scripts/v2/cast-shard.js --out renders/cast [--shard i/N] [--only id,id]   → <out>/<id>.png + <out>/shard.json
// A) LINEUP (engine/episode.html, the wired path: spec.seaCast on the REAL hero deck, dusk syferfontein, look5): one frame per character (front / 3/4 / face close-up, principals full body,
//    crew waist-up) + the phone-390 group frame (hero + sister + Knotmaster, 390 × 693). Tasks are dealt round-robin over the shards.
// B) CANDIDATES (engine/fixtures/cast, ?pack=0): every numbered catalog item on an R6 (shirt / pants = body, hats / accessories = head close-up) + audits (surface, face visibility, saturation) per character.
// Join + sheets: scripts/v2/cast-join.py.
import {writeFileSync, readFileSync, existsSync, mkdirSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {heroCastEntry} from '../../engine/cast5.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/cast'), W = +arg('w', 540), H = +arg('h', 960), [si, sn] = arg('shard', '0/1').split('/').map(Number), only = arg('only', '').split(',').filter(Boolean);
const OC0 = {sea: 'calm', fft: {bake: 'renders/cache/ocean/fft-7'}, maxLanterns: 64, look: {sat: .62, palette: 'volze', sea1e: true}};
const spec = (extra = {}) => ({slug: 'sea-cast', fps: 30, format: 8, labels: false, world: 'stories/sea-rope/world.js', look: 'day', end: 3, cast: {}, shots: [{id: 'S1', at: 0, move: 'static-drift', duration: 3, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}], ...extra});
const SLOTS = ['HERO', 'SISTER', 'CREW01', 'CREW02', 'KNOTMASTER', ...Array.from({length: 12 - 2}, (_, i) => 'CREW' + String(i + 3).padStart(2, '0'))];
const PR = ['HERO', 'SISTER', 'KNOTMASTER'], isPr = id => PR.includes(id);
const cam = (id, kind) => { const k = SLOTS.indexOf(id), pr = isPr(id), c = {on: 'crew', k, light: 'dusk', azOff: 55};
  if (kind === 'front') return pr ? {...c, yaw: 180, dist: 17, el: 5, up: 3.4, fov: 38} : {...c, yaw: 180, dist: 10.5, el: 4, up: 3.6, fov: 36};
  if (kind === 'q34') return pr ? {...c, yaw: 140, dist: 17, el: 6, up: 3.4, fov: 38} : {...c, yaw: 140, dist: 10.5, el: 5, up: 3.6, fov: 36};
  return {...c, yaw: 168, dist: 5.2, el: 3, up: 4.7, fov: 26}; };   // face close-up
const FR = [];
for (const id of SLOTS) for (const kind of ['front', 'q34', 'face']) FR.push({id: `L_${id}_${kind}`, char: id, frame: 20, spec: spec({seaCast: {only: [id]}, fleet: {cam: cam(id, kind)}})});
FR.push({id: 'L_GROUP_phone', char: 'GROUP', frame: 20, size: [390, 693], spec: spec({seaCast: {only: PR, group: PR}, fleet: {cam: {on: 'crew', k: 0, yaw: 180, dist: 19, el: 4, up: 3.2, fov: 40, light: 'dusk', azOff: 55}}})});
FR.push({id: 'L_ALL_wide', char: 'ALL', frame: 20, spec: spec({seaCast: {}, fleet: {cam: {on: 'deck', u: 0, v: 0, h: 4, dist: 46, el: 22, yaw: 200, fov: 40, light: 'dusk', azOff: 55}}})});
const cache = 'assets/roblox/pirates.json', items = existsSync(cache) ? JSON.parse(readFileSync(cache, 'utf8')).items.filter(r => r.ok) : [];
const BASE = {tier: 'hero', body: 'v5', hair: null, faceStyle: 'v6', build: 'adult_m', scale: 1, skin: '#D9A98B', face: 'neutral'};
const entryOf = r => r.kind === 'shirt' || r.kind === 'tshirt' ? {preset: BASE, shirt: r.id} : r.kind === 'pants' ? {preset: BASE, pants: r.id} : {preset: BASE, hat: {id: r.id, scale: 1, lift: 0}, hatFit: {solve: false}};
const CF = items.map(r => ({n: r.n, r, view: r.kind === 'shirt' || r.kind === 'pants' || r.kind === 'tshirt' ? 'body' : 'head'}));
const tasks = [...FR.map(f => ({t: 'frame', f})), ...CF.map(c => ({t: 'cand', c}))], mine = tasks.filter((x, i) => i % sn === si && (!only.length || only.includes(x.f?.id ?? 'c' + x.c.n)));
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), res = {};
const b64 = u => Buffer.from(u.split(',')[1], 'base64');
const wireSea = async f => { const rel = `stories/sea-rope/smoke/cast_${f.id}.json`; writeFileSync(rel, JSON.stringify(f.spec)); const [w, h] = f.size ?? [W, H];
  const p = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest/.test(r.url()) && errors.push('404 ' + r.url()));
  try { await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000});
    for (let k = 0; k < 2; k++) await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [f.frame, w, h]);
    const r = await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [f.frame, w, h]), png = b64(await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png')));
    writeFileSync(`${out}/${f.id}.png`, png);
    const cast = await p.evaluate(() => { const c = window.__episode.sea?.cast; return c ? {errors: c.errors, group: c.group ?? null, slots: c.slots, report: c.report} : null; });
    res[f.id] = {rendered: png.length > w * h / 50, bytes: png.length, ms: Math.round(r.ms), errors: errors.slice(0, 3), cast, seaErrors: await p.evaluate(() => window.__episode.sea?.errors ?? null)};
  } catch (e) { res[f.id] = {rendered: false, error: String(e.message).slice(0, 300), errors: errors.slice(0, 3)}; }
  console.log(f.id, JSON.stringify({...res[f.id], cast: undefined})); await p.close(); rmSync(rel, {force: true}); };
let fx = null;
const fixture = async () => { if (fx) return fx; fx = await browser.newPage({viewport: {width: 480, height: 640}}); fx.on('pageerror', e => (res._fixtureErrors ??= []).push(e.message)); await fx.goto(`${server.url}/engine/fixtures/cast/index.html?pack=0`); await fx.waitForFunction(() => window.__cast, null, {timeout: 600000}); return fx; };
const cand = async ({n, r, view}) => { const id = 'C_' + String(n).padStart(3, '0'); try { const p = await fixture(), rep = await p.evaluate(e => window.__cast.show({entry: e, name: 'c'}), entryOf(r)); const png = b64(await p.evaluate(v => window.__cast.png(v, v === 'head' ? 25 : 0, 480, 640), view));
    writeFileSync(`${out}/${id}.png`, png); res[id] = {rendered: png.length > 4000, n, id: r.id, name: r.name, kind: r.kind, rep: {missing: rep.head?.missing ?? [], cloth: rep.cloth ?? null, hatFit: rep.head?.hatFit ?? null}, audit: await p.evaluate(() => window.__cast.audit())};
  } catch (e) { res[id] = {rendered: false, n, error: String(e.message).slice(0, 300)}; } console.log(id, res[id].rendered); };
// the character audits (surface gate, face visibility, saturation on flat grey): one set per shard 0 only (cheap, deterministic)
const audits = async () => { const f = JSON.parse(readFileSync('cast/searope.json', 'utf8')), hero = JSON.parse(readFileSync('cast/hero.json', 'utf8')), p = await fixture(); res._audit = {};
  for (const id of SLOTS) { const e = id === 'HERO' ? heroCastEntry(hero) : f.CAST[id];   // CAST-2 A: the HERO block (CAST-1 passed the whole file = a bare default body) if (!e || e.missing) { res._audit[id] = {missing: e?.missing ?? 'no entry'}; continue; }
    try { const rep = await p.evaluate(x => window.__cast.show({entry: x, name: 'a'}), e); res._audit[id] = {audit: await p.evaluate(() => window.__cast.audit()), sat: await p.evaluate(() => window.__cast.satStats()), skin: e.preset?.skin};
      if (id === 'HERO') for (const [v, a, k] of [['head', 0, 'hero_head_front'], ['head', 35, 'hero_head_q34'], ['head', -35, 'hero_head_q34b']]) writeFileSync(`${out}/${k}.png`, b64(await p.evaluate(([v, a]) => window.__cast.png(v, a, 640, 640), [v, a])));
    } catch (er) { res._audit[id] = {error: String(er.message).slice(0, 300)}; } } };
for (const t of mine) { if (t.t === 'frame') await wireSea(t.f); else await cand(t.c); }
if (si === 0 && !only.length && existsSync('cast/searope.json')) await audits();
writeFileSync(`${out}/shard.json`, JSON.stringify(res, null, 1)); await browser.close(); server.close?.();
const bad = Object.entries(res).filter(([k, r]) => !k.startsWith('_') && (!r.rendered || r.errors?.length)); if (bad.length) console.log('PROBLEMS', JSON.stringify(bad).slice(0, 1500)); process.exit(mine.length ? 0 : 1);
