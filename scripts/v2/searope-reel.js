// scripts/v2/searope-reel.js — SEA-ROPE REEL (farm keyword `reel`, 20 shards): the low-res 60 fps animatic of stories/sea-rope/episode.json (brief2spec REEL mode: spec.seaReel.shots).
// Every shot is a PRESET (engine/seapresets.js): a DECK shot = the golden deck camera (DS-Ad / DS-A2d / DS-B / DS-C / DS-E2, composed from the subject's own eyes by engine/shotkit.js setupCamera, the dressed
// deck set, the real cast on their marks, animlib clips from the shot's verbs, ONE episode exposure); a SPECTACLE shot = an approved fleet / kraken / dive / whirlpool camera (stills are rendered once and held, clips play).
// Same render path as scripts/v2/anim-set.js (deck) and scripts/v2/searope-match.js (views); every pose is a pure function of t (shard seams are re-rendered and compared by the join).
//   node scripts/v2/searope-reel.js --out renders/rl [--w 540 --h 960] --shard i/N [--seams]
// Writes <out>/F<frame 5 digits>.png (every frame of the shard's range; held stills are copies) + <out>/rl-<i>.json {frames, shots, gates, cast, lib, errors}. Join: scripts/v2/searope-reel-join.py.
// HARD gates (block): black / empty frame · missing asset or clip (named by id) · camera inside geometry (clearance < 0.3 studs) · detached limbs (joint gap > 0.01 studs). Everything else is REPORTED.
import {writeFileSync, mkdirSync, readFileSync, rmSync, copyFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {decodePng} from './png.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/rl'), W = +arg('w', 540), H = +arg('h', 960), [si, sn] = arg('shard', '0/1').split('/').map(Number);
const EP = JSON.parse(readFileSync('stories/sea-rope/episode.json', 'utf8')), SETS = JSON.parse(readFileSync('stories/sea-rope/sets.json', 'utf8')), BASE = SETS.sets[0], LIGHT = SETS.light;
const {seaFlights, shots: _s, seaReel, seaCast, seaStages, ...world} = EP; void seaFlights; void _s; void seaCast; void seaStages;
const FPS = 60, TOTAL = Math.round(EP.end * FPS), SHOTS = seaReel.shots.map((s, k, all) => ({...s, f0: Math.round(s.t0 * FPS), f1: k + 1 < all.length ? Math.round(all[k + 1].t0 * FPS) : TOTAL}));
const shotOf = n => SHOTS.findLast(s => n >= s.f0), a0 = Math.floor(TOTAL * si / sn), a1 = Math.floor(TOTAL * (si + 1) / sn), seamN = si > 0 ? a0 - 1 : null;
const mine = []; for (let n = a0; n < a1; n++) mine.push(n); if (seamN != null) mine.push(seamN);   // the frame before this shard's range is re-rendered: the join compares it with the previous shard's last frame
const deckN = mine.filter(n => shotOf(n)?.kind === 'deck'), viewN = mine.filter(n => shotOf(n)?.kind === 'view');
const STUB = [{id: 'S1', at: 0, move: 'static-drift', duration: EP.end, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}];
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), res = {frames: {}, shots: {}, gates: {black: [], gaps: 0, clearMin: null, clearFails: [], assets: []}}, errors = [];
const png = p => async () => Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64');
const statsOf = b => { const im = decodePng(b); let s = 0, s2 = 0; const n = im.w * im.h; for (let k = 0; k < n; k++) { const y = (.299 * im.rgb[k * 3] + .587 * im.rgb[k * 3 + 1] + .114 * im.rgb[k * 3 + 2]) / 255; s += y; s2 += y * y; } const m = s / n; return {luma: +m.toFixed(4), std: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(4)}; };
const nameOf = n => n === seamN ? `SEAM${String(n).padStart(5, '0')}` : `F${String(n).padStart(5, '0')}`;   // the seam frame (the one before this shard's range) never overwrites the previous shard's last frame
const keep = (n, img, extra = {}) => { writeFileSync(`${out}/${nameOf(n)}.png`, img); const st = statsOf(img); res.frames[n] = {shot: shotOf(n).id, ...st, bytes: img.length, ...extra};
  if (st.luma < .03 || st.std < .012 || img.length < W * H / 80) res.gates.black.push({frame: n, shot: shotOf(n).id, ...st}); return st; };
const open = async (spec, tag) => { const rel = `stories/sea-rope/smoke/reel-${tag}-${si}.json`; writeFileSync(rel, JSON.stringify(spec)); const p = await browser.newPage({viewport: {width: 360, height: 640}});
  p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest|assets\/roblox\/anims/.test(r.url()) && errors.push('404 ' + r.url()));
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000}); return {p, rel}; };
const T0 = Date.now(); let nRendered = 0;

// ================================================================ SPECTACLE shots: the fleet / kraken / dive / whirlpool cameras (a page without the deck set) ================================================================
async function viewPart() {
  if (!viewN.length) return; const spec = {...world, labels: false, shots: STUB, fleet: {}, kraken: {}, under: {}, whirl: {}, tod: 'use'}; delete spec.deck; delete spec.knots; delete spec.clue; delete spec.krakenAt;
  const {p, rel} = await open(spec, 'v');
  const draw = (n, w, h) => p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [n, w, h]);
  const setView = s => p.evaluate(s => { window.__episode.sea.viewOverride = s.clip ? {t0: s.t0, clip: s.clip, n0: s.n0 ?? 0} : {t0: 0, view: s.view}; }, s);
  const first = SHOTS.find(s => s.kind === 'view' && viewN.some(n => shotOf(n)?.id === s.id)); await setView(first); await draw(viewN[0], 64, 112);   // warm-up (HDRI / env finish loading)
  const held = {};   // still shot → the first rendered frame of this shard (every other frame of the shot is a copy)
  for (const n of viewN) { const s = shotOf(n); try {
    if (!s.clip && held[s.id] != null) { copyFileSync(`${out}/${nameOf(held[s.id])}.png`, `${out}/${nameOf(n)}.png`); res.frames[n] = {...res.frames[held[s.id]], copyOf: held[s.id]}; continue; }
    await setView(s); const ms = Date.now(); await draw(n, W, H); const img = await png(p)(); keep(n, img, {ms: Date.now() - ms}); nRendered++; if (!s.clip) held[s.id] = n; res.shots[s.id] ??= {kind: 'view', camera: s.camera, world: s.world};
  } catch (e) { res.frames[n] = {shot: s.id, error: String(e.message).slice(0, 300)}; errors.push(`${s.id} ${s.camera} frame ${n}: ${String(e.message).slice(0, 200)}`); res.gates.assets.push(`${s.camera}: ${String(e.message).slice(0, 120)}`); } }
  await p.close(); rmSync(rel, {force: true});
}

// ================================================================ DECK shots: golden cameras on the dressed deck set, the real cast, animlib clips ================================================================
const ACTORS = ['HERO', 'SISTER', 'KNOTMASTER', 'CREW01'];
async function deckPart() {
  if (!deckN.length) return;
  const deckShots = SHOTS.filter(s => s.kind === 'deck' && deckN.some(n => shotOf(n)?.id === s.id));
  const frameOf = s => { const g = BASE.frames.find(f => f.id === s.tpl.id); if (!g) throw Error('golden frame ' + s.tpl.id + ' is not in sets.json'); return {...g, id: s.id, n: 0, subjects: s.subjects, marks: s.marks, light: s.light, golden: 'reel ' + s.tpl.id}; };
  const SET = {...BASE, actors: [...BASE.actors, {actor: 'CREW01', a: -10.5, b: 0}], frames: [...BASE.frames, ...deckShots.map(frameOf)]};
  const setsRel = `stories/sea-rope/smoke/reel-sets-${si}.json`; writeFileSync(setsRel, JSON.stringify({...SETS, sets: [SET, ...SETS.sets.slice(1)]}));
  const spec = {...world, labels: false, shots: STUB, seaCast: {kit: 'store6', strict: true, open: true, yaw: 180, hideStandIns: true, extras: ['TODDLER', 'KID01', 'KID02', 'KID03']}, seaStages: {file: 'stories/sea-rope/stages.json', sets: setsRel}};
  spec.deck = (EP.deck ?? []).filter(d => d.prop !== 'blindfold');
  const {p, rel} = await open(spec, 'd'), rigOf = tod => ({mode: LIGHT.mode, keyOff: LIGHT.keyOff, keyEl: LIGHT.keyEl, fillOff: LIGHT.fillOff, fillEl: LIGHT.fillEl, rimOff: LIGHT.rimOff, rimEl: LIGHT.rimEl, rimPow: LIGHT.rimPow, ...LIGHT[tod]});
  const nSet = Math.round(BASE.t * FPS), render = () => p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [nSet, W, H]), shoot = png(p);
  const warm = async light => { await p.evaluate(([light]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {p: [0, 60, 120], t: [0, 0, 0], fov: 50, light}}; }, [light]); await render(); };
  const lumaOf = b => statsOf(b).luma;
  const PAGE = async () => {   // library + the pure-in-t posing of one actor (the anim review's, scripts/v2/anim-set.js)
    const L = await import('/engine/animlib.js'), AC = await import('/engine/actors.js'), R6 = await import('/engine/r6.js'), S = window.__episode.sea, PO = await import('/engine/poses.js');
    const M = await (await fetch('/data/roblox.json')).json(), D = await (await fetch('/data/animlib.json')).json(), tse = await fetch('/assets/roblox/anims/r6.json').then(r => (r.ok ? r.json() : null)).catch(() => null), byId = {};
    for (const e of Object.values(M.animations.play)) if (e?.id) { const r = await fetch(`/assets/roblox/anims/${e.id}.json`); if (r.ok) byId[e.id] = await r.json(); }
    const reg = L.buildLibrary({tse, byId}, M.animations.play, D, {r2c: true}), rep = L.libraryReport(reg, D), rest = {}, Q = {reg, rep, rest, gaps: {}};
    rep.ids = Object.fromEntries(Object.entries(M.animations.play).filter(([n, e]) => e?.id && !n.startsWith('_')).map(([n, e]) => [n, e.id]));
    Q.reset = () => { for (const id of ['HERO', 'SISTER', 'KNOTMASTER', 'CREW01']) { const a = S.cast.actors[id]; PO.applyPoseSample(a, PO.samplePose('idle', 0), {position: a.root.position.toArray(), yaw: a.root.rotation.y}); a.root.updateMatrixWorld(true); } };   // the rest pose every golden camera was solved from
    Q.capture = id => { const a = S.cast.actors[id]; a.root.updateMatrixWorld(true); rest[id] = {pos: a.root.position.toArray(), yaw: a.root.rotation.y, k: a.root.scale.y, build: a.build ?? 'adult_m'}; return rest[id]; };
    Q.pose = (id, track, t) => { const a = S.cast.actors[id], r = rest[id], cl = L.playSample(reg, track, t, {seed: a.blinkSeed ?? 1, build: r.build});
      AC.driveActor(a, t, {keys: [[0, 'idle']], acting: () => cl.sample, origin: {position: r.pos, yaw: r.yaw}, fps: 60}); a.root.updateMatrixWorld(true);
      const g = Math.max(...Object.values(R6.jointGaps(cl.sample, r.build))); Q.gaps[id] = Math.max(Q.gaps[id] ?? 0, g); return {clip: cl.clip, gap: g}; };
    window.__A = Q; return rep;
  };
  const enter = async fr => { await warm('dusk'); const rep = await p.evaluate(([id, t, f]) => window.__episode.sea.stage.enter(id, t, f).then(r => JSON.parse(JSON.stringify(r))), [SET.id, BASE.t, fr]); await p.evaluate(() => window.__A.reset()); await warm('dusk');
    if (rep.fails?.length) throw Error('set not built: ' + rep.fails.join(' | ').slice(0, 400)); return rep; };
  const camFor = async (fr, light) => { const c = await p.evaluate(([sid, f]) => window.__episode.sea.stage.setCams(sid, f, 540, 960), [SET.id, fr]);
    await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(light)); await p.evaluate(([cid, light, cam]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {id: cid, light, azOff: 55, p: cam.position, t: cam.target, fov: cam.fov}}; }, [fr.id, light, c.cam]); return c; };
  // ONE episode exposure (the deck-set calibration on its reference frame, snapped to a 1/6-stop grid, then the grid point whose DS-Ad rest frame is closest to luma 0.485): the same number in every shard and every shot (no per-shot gain)
  async function exposureFor() { const E = BASE.exposure, ref = SET.frames.find(f => f.id === E.ref); let e = E.start; await enter(ref); const c = await camFor(ref, ref.light);
    for (let i = 0; i <= E.steps; i++) { await p.evaluate(v => window.__episode.sea.stage.setExposure(v), e); await render(); const L = lumaOf(await shoot()); if (Math.abs(L - E.target) < .01 || i === E.steps) break; e = Math.min(E.max, Math.max(E.min, e * Math.pow(E.target / L, .9))); } void c; return e; }
  try {
    const castRep = await p.evaluate(() => { const c = window.__episode.sea?.cast; return c ? {errors: c.errors, assetFails: c.assetFails ?? null} : null; }); res.cast = castRep;
    if (castRep && (castRep.errors?.length || castRep.assetFails?.length)) res.gates.assets.push(...[].concat(castRep.errors ?? [], castRep.assetFails ?? []).map(x => String(x).slice(0, 200)));
    const lib = await p.evaluate(PAGE); res.lib = {have: lib.have ?? null, missing: lib.missing ?? null, ids: lib.ids};
    const need = new Set(['rbx_idle', ...deckShots.flatMap(s => Object.values(s.tracks ?? {}).flatMap(t => t.map(k => k[1])))]), miss = (lib.missing ?? []).filter(n => need.has(n));
    if (miss.length) { res.gates.assets.push(...miss.map(n => `MISSING clip ${n} (id ${lib.ids?.[n] ?? 'authored'})`)); throw Error('MISSING clips: ' + miss.map(n => `${n} (id ${lib.ids?.[n] ?? 'authored'})`).join(', ')); }
    const expo = await exposureFor(), grid = k => Math.pow(2, k / 6), k0 = Math.round(Math.log2(expo) * 6), ad = SET.frames.find(f => f.id === 'DS-Ad'); await enter(ad); await camFor(ad, 'dusk'); let best = null;
    for (let k = k0 - 4; k <= k0 + 4; k++) { await p.evaluate(v => window.__episode.sea.stage.setExposure(v), grid(k)); await render(); const L = lumaOf(await shoot()); if (!best || Math.abs(L - .485) < Math.abs(best.L - .485)) best = {k, L}; }
    const ex = grid(best.k); res.exposure = {base: +expo.toFixed(4), k: best.k, value: +ex.toFixed(4), luma: +best.L.toFixed(3)};
    let cur = null;
    for (const n of deckN) { const s = shotOf(n), fr = SET.frames.find(f => f.id === s.id); try {
      if (cur !== s.id) { await enter(fr); const c = await camFor(fr, s.light); for (const id of ACTORS) await p.evaluate(id => window.__A.capture(id), id); await p.evaluate(v => window.__episode.sea.stage.setExposure(v), ex); cur = s.id;
        const m = await p.evaluate(([sid, f, w, h]) => window.__episode.sea.stage.measureSet(sid, f, w, h), [SET.id, fr, W, H]).catch(e => ({error: String(e.message).slice(0, 200)}));
        res.shots[s.id] = {kind: 'deck', camera: s.camera, subjects: s.subjects, light: s.light, clear: m?.clear ?? null, measured: m?.each ? Object.fromEntries(Object.entries(m.each).map(([k, v]) => [k, {height: v.height, face: v.face, body: v.body, inFrame: v.inFrame}])) : null, cam: c.cam, numbers: c.numbers ?? null, setup: fr.setup};
        if (m?.clear != null) { res.gates.clearMin = res.gates.clearMin == null ? m.clear : Math.min(res.gates.clearMin, m.clear); if (m.clear < .3) res.gates.clearFails.push({shot: s.id, clear: m.clear}); } }
      const t = n / FPS - s.t0; for (const id of ACTORS) { const ps = await p.evaluate(([id, tr, t]) => window.__A.pose(id, tr, t), [id, s.tracks?.[id] ?? [[0, 'rbx_idle']], t]); if (ps.gap > .01) res.gates.gaps = Math.max(res.gates.gaps, ps.gap); }
      const ms = Date.now(); await render(); const img = await shoot(); keep(n, img, {ms: Date.now() - ms}); nRendered++;
    } catch (e) { res.frames[n] = {shot: s.id, error: String(e.message).slice(0, 300)}; errors.push(`${s.id} frame ${n}: ${String(e.message).slice(0, 250)}`); cur = null; } }
    res.gaps = await p.evaluate(() => window.__A.gaps);
  } catch (e) { errors.push('deck: ' + String(e.message).slice(0, 400)); }
  await p.close(); rmSync(rel, {force: true}); rmSync(setsRel, {force: true});
}
try { await viewPart(); await deckPart(); } catch (e) { errors.push('page: ' + String(e.message).slice(0, 400)); }
const bad = mine.filter(n => !res.frames[n] || res.frames[n].error);
writeFileSync(`${out}/rl-${si}.json`, JSON.stringify({shard: `${si}/${sn}`, range: [a0, a1], seam: seamN, errors: errors.slice(0, 12), missing: bad.length, spf: +((Date.now() - T0) / 1000 / Math.max(1, nRendered)).toFixed(2), rendered: nRendered, ...res}, null, 1));
console.log(`shard ${si}/${sn}: frames ${a0}-${a1 - 1} (${deckN.length} deck, ${viewN.length} view), rendered ${nRendered}, missing ${bad.length}, black ${res.gates.black.length}, errors ${errors.length}`, errors.slice(0, 3).join(' | '));
await browser.close(); server.close?.();
process.exit(bad.length || errors.length ? 1 : 0);
