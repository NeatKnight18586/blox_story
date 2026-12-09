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
const EX = ['TODDLER', 'KID01', 'KID02', 'KID03'];   // CAST-5 hook cast (child-scale: R6 .55 / .8); appended to the hero crew AFTER the 15 slots (seaCast.extras)
const SLOTS = ['HERO', 'SISTER', 'CREW01', 'CREW02', 'KNOTMASTER', ...Array.from({length: 12 - 2}, (_, i) => 'CREW' + String(i + 3).padStart(2, '0')), ...EX];
const PR = ['HERO', 'SISTER', 'KNOTMASTER'], isPr = id => PR.includes(id);
// CAST-3 1: every lineup view is a GATED camera (parts/seagate.js through parts/seawire.js cam.gate): up to 4 candidate cameras with a free sight line + 2 studs of clearance, each MEASURED (silhouette >= 25 %,
// >= 90 % unoccluded by rays through the silhouette pixels, clearance), the best kept, every number reported (shard.json `vis` -> the join's visibility gate). Characters stand on OPEN deck spots (seaCast.open:
// a clear 3 x 3 stud footprint). `clear` (the old single sight-line push) is not used: the gate replaces it.
const SCALE = {HERO: 1, SISTER: .85, KNOTMASTER: 1.08, TODDLER: .55, KID01: .8, KID02: .8, KID03: .8};
const cam = (id, kind, o = {}) => { const k = SLOTS.indexOf(id), pr = isPr(id), sc = SCALE[id] ?? 1, c = {on: 'crew', k, light: 'dusk', azOff: 55, id: o.id, gate: {subjects: [k], rule: 'principal', n: pr ? 8 : 4}};   // CAST-4: principals get 8 candidate cameras (the sister's 3/4 had none 2 studs clear among 4)
  if (EX.includes(id)) return kind === 'face' ? {...c, yaw: 180, dist: 5.6 * sc, el: 3, up: 4.6 * sc, fov: 28, turn: -10} : {...c, yaw: 180, dist: 9 * sc, el: 4, up: 3.3 * sc, fov: 36, turn: kind === 'q34' ? -38 : 0};   // CAST-5: children: the camera scales with them
  if (kind === 'front') return pr ? {...c, yaw: 180, dist: 11.5 * sc, el: 5, up: 3.3 * sc, fov: 38, turn: 0} : {...c, yaw: 180, dist: 9, el: 4, up: 3.5, fov: 36, turn: 0};
  if (kind === 'q34') return pr ? {...c, yaw: 180, dist: 11.5 * sc, el: 6, up: 3.3 * sc, fov: 38, turn: -38} : {...c, yaw: 180, dist: 9, el: 5, up: 3.5, fov: 36, turn: -38};
  return {...c, yaw: 180, dist: 5.6 * sc, el: 3, up: 4.6 * sc, fov: 28, turn: -10}; };   // face close-up
const FR = [];
// CAST-2: the store6 kit (genuine R6, strict: a missing asset is a hard FAIL naming its ids), actors turned to the camera (yaw 180: CAST-1 showed their backs), the captain's named poses
const CAPPOSE = {front: 'stand', q34: 'hatTip', face: 'stand'}, SC = (x = {}) => ({kit: 'store6', strict: true, open: true, yaw: 180, ...x});
for (const id of SLOTS) for (const kind of ['front', 'q34', 'face']) FR.push({id: `L_${id}_${kind}`, char: id, frame: 20, spec: spec({seaCast: SC({only: [id], ...(EX.includes(id) ? {extras: EX} : {}), ...(id === 'KNOTMASTER' ? {poses: {KNOTMASTER: CAPPOSE[kind]}} : {})}), fleet: {cam: cam(id, kind, {id: `L_${id}_${kind}`})}})});
// CAST-4 (owner): the captain's lean pose is DROPPED (no lean frame)
// CAST-6 (owner pick a): STAGING = the sister (smallest) FRONT-CENTRE, the hero and the captain flanking her one step behind (groupOffsets, PR order HERO, SISTER, KNOTMASTER); this trio is a cast REVIEW crop, REPORT-ONLY (LESSONS 11)
// phone-390: hero + sister + captain with the GROUP VISIBILITY RULE (owner 2026-12-09; engine/shotkit.js groupRule): combined silhouette >= 25 %, every face 100 %, each body >= 85 %, nobody cut by the frame edge, staggered in
// depth (front / middle / back); the camera is searched front-only with higher elevations (a staggered group fills a tall 9:16 frame from above)
const GK = PR.map(i => SLOTS.indexOf(i));
// the trio is framed by the SHOT KIT (engine/shotkit.js group framing, full body, + the deoccluder) from a sweep of hull-relative yaws x 2 elevations; the join (cast-join.py) keeps the best candidate that passes the GROUP RULE
// (parts/seashot.js measures it) as L_GROUP_phone.png; if none passes the best is REPORTED failing (never switched off)
for (const el of [8, 20, 34]) for (let yaw = 0; yaw < 360; yaw += 20) { const id = `L_GROUP_phone_s${yaw}_${el}`;
  FR.push({id, char: 'GROUP', frame: 20, size: [390, 693], spec: spec({seaCast: SC({only: PR, group: PR, groupOffsets: [[-1.7, -.2], [0, 1.4], [1.7, -.2]]}), fleet: {cam: {id, light: 'dusk', azOff: 55, shot: {type: 'GROUP', subjects: PR, angle: {yaw, el}, move: {kind: 'static'}, beat: 'story', dur: 1, faceCamera: true}}}})}); }
// the whole cast (a wide: 8 % of the frame, the crowd / fleet rule)
FR.push({id: 'L_ALL_wide', char: 'ALL', frame: 20, spec: spec({seaCast: SC({}), fleet: {cam: {on: 'crew', k: 0, up: 2, dist: 36, el: 22, yaw: 200, fov: 44, light: 'dusk', azOff: 55, turn: 0, id: 'L_ALL_wide', gate: {subjects: SLOTS.map((_, i) => i), rule: 'wide', n: 6}}}})});
// B) SOURCES: every imported Creator Store model AS-IS (cast/searope.json SOURCES = its whole recipe, written by cast-remix.py), front + 3/4, through the fixture (?pack=0, strict)
const CASTF = existsSync('cast/searope.json') ? JSON.parse(readFileSync('cast/searope.json', 'utf8')) : {CAST: {}, SOURCES: {}};
const CF = Object.values(CASTF.SOURCES ?? {}).flatMap(e => [{n: e.n, r: e, view: 'body', angle: 0, tag: 'f'}, {n: e.n, r: e, view: 'body', angle: 40, tag: 'q'}]);
const SC6 = (CASTF.SISTER_CANDIDATES ?? []).map(c => ({n: c.n, r: c.entry, view: 'body', angle: 0, tag: 'sis', id: `C_SISTER_${c.n}`}));   // CAST-3 5: the 6 sister outfits on an R6 (review/cast/sister-candidates.png)
const tasks = [...FR.map(f => ({t: 'frame', f})), ...CF.map(c => ({t: 'cand', c})), ...SC6.map(c => ({t: 'cand', c}))], mine = tasks.filter((x, i) => i % sn === si && (!only.length || only.includes(x.f?.id ?? x.c.id ?? `S_${x.c.n}_${x.c.tag}`)));
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), res = {};
const b64 = u => Buffer.from(u.split(',')[1], 'base64');
const wireSea = async f => { const rel = `stories/sea-rope/smoke/cast_${f.id}.json`; writeFileSync(rel, JSON.stringify(f.spec)); const [w, h] = f.size ?? [W, H];
  const p = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest/.test(r.url()) && errors.push('404 ' + r.url()));
  try { await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 240000});   // CAST-1: a scene that never initialised cost 15 min per frame
    for (let k = 0; k < 2; k++) await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [f.frame, w, h]);
    const r = await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [f.frame, w, h]), png = b64(await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png')));
    writeFileSync(`${out}/${f.id}.png`, png);
    const cast = await p.evaluate(() => { const c = window.__episode.sea?.cast; return c ? {errors: c.errors, group: c.group ?? null, slots: c.slots, report: c.report, assetFails: c.assetFails ?? null, lean: c.lean ?? null} : null; });
    const vis = await p.evaluate(() => window.__episode.sea?.gates ?? null), shot = await p.evaluate(id => window.__episode.sea?.shots?.[id] ?? null, f.id);
    res[f.id] = {shot, vis: vis?.[f.id] ?? null, rendered: png.length > w * h / 50, bytes: png.length, ms: Math.round(r.ms), errors: errors.slice(0, 3), cast, seaErrors: await p.evaluate(() => window.__episode.sea?.errors ?? null), camPick: await p.evaluate(() => window.__episode.sea?.camPicks ?? null), camErrors: await p.evaluate(() => window.__episode.sea?.camErrors ?? null)};
  } catch (e) { res[f.id] = {rendered: false, error: String(e.message).slice(0, 300), errors: errors.slice(0, 3)}; }
  console.log(f.id, JSON.stringify({...res[f.id], cast: undefined})); await p.close(); rmSync(rel, {force: true}); };
let fx = null;
const fixture = async () => { if (fx) return fx; fx = await browser.newPage({viewport: {width: 480, height: 640}}); fx.on('pageerror', e => (res._fixtureErrors ??= []).push(e.message)); await fx.goto(`${server.url}/engine/fixtures/cast/index.html?pack=0`); await fx.waitForFunction(() => window.__cast, null, {timeout: 600000}); return fx; };
const cand = async ({n, r, view, angle, tag, id: cid}) => { const id = cid ?? `S_${String(n).padStart(2, '0')}_${tag}`; try { const p = await fixture(), rep = await p.evaluate(e => window.__cast.show({entry: e, name: 's', strict: true}), r); const png = b64(await p.evaluate(([v, a]) => window.__cast.png(v, a, 480, 640), [view, angle]));
    writeFileSync(`${out}/${id}.png`, png); res[id] = {rendered: png.length > 4000, n, id: r.id, name: r.name, rep: {assets: rep.assets ?? null, missing: rep.head?.missing ?? [], weapons: rep.weapons ?? [], r6: rep.r6 ?? null}, audit: tag === 'f' ? await p.evaluate(() => window.__cast.audit()) : null};
  } catch (e) { res[id] = {rendered: false, n, id: r.id, error: String(e.message).slice(0, 400)}; } console.log(id, res[id].rendered, res[id].error ?? ''); };
// the character audits (surface gate, face visibility, saturation on flat grey): one set per shard 0 only (cheap, deterministic)
const audits = async () => { const f = JSON.parse(readFileSync('cast/searope.json', 'utf8')), hero = JSON.parse(readFileSync('cast/hero.json', 'utf8')), p = await fixture(); res._audit = {};
  for (const id of SLOTS) { const e = id === 'HERO' ? {...heroCastEntry(hero), kit: 'store6', rig: 'r6genuine'} : f.CAST[id]; /* CAST-2 A: the HERO block (CAST-1 passed the whole file = a bare default body) */ if (!e || e.missing) { res._audit[id] = {missing: e?.missing ?? 'no entry'}; continue; }
    try { const rep = await p.evaluate(x => window.__cast.show({entry: x, name: 'a', strict: true}), e); res._audit[id + '_rep'] = {assets: rep.assets ?? null, weapons: rep.weapons ?? [], r6: rep.r6 ?? null, captain: rep.captain ?? null}; res._audit[id] = {audit: await p.evaluate(() => window.__cast.audit()), sat: await p.evaluate(() => window.__cast.satStats()), skin: e.preset?.skin};
      if (id === 'HERO') for (const [v, a, k] of [['head', 0, 'hero_head_front'], ['head', 35, 'hero_head_q34'], ['head', -35, 'hero_head_q34b']]) writeFileSync(`${out}/${k}.png`, b64(await p.evaluate(([v, a]) => window.__cast.png(v, a, 640, 640), [v, a])));
    } catch (er) { res._audit[id] = {error: String(er.message).slice(0, 300)}; } } };
for (const t of mine) { if (t.t === 'frame') await wireSea(t.f); else await cand(t.c); }
if (si === 0 && (!only.length || only.includes('audits')) && existsSync('cast/searope.json')) await audits();
writeFileSync(`${out}/shard.json`, JSON.stringify(res, null, 1)); await browser.close(); server.close?.();
const bad = Object.entries(res).filter(([k, r]) => !k.startsWith('_') && (!r.rendered || r.errors?.length)); if (bad.length) console.log('PROBLEMS', JSON.stringify(bad).slice(0, 1500)); process.exit(mine.length ? 0 : 1);
