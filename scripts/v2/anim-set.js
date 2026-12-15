// scripts/v2/anim-set.js — SEA-ROPE ANIMATION REVIEW (keyword `anim`, 20 shards): the real cast on the dressed DECK set (deck-set.js method, same rig / exposure rules)
// playing the animation library (engine/animlib.js: Roblox default R6 clips from the farm cache + authored acting poses) on the approved golden camera DS-Ad (frame DS-Ad of
// stories/sea-rope/sets.json, composition setup ONE, solved from the subject's own eyes / feet at rest).
//   SHEET frames (19): hero idle x3, hero walk cycle x4 (in place), sister wave x3, captain point x3, crew cheer x3, hero pull-rope x3 — each on the DS-Ad composition of ITS subject
//   VIDEO frames (360 = 6 s @ 60 fps, 540x960): ONE fixed camera (DS-Ad composition, head 0.07 so the walk is visible): the hero walks in (Roblox walk, constant ground speed),
//   stops to idle, then waves. Every pose is a pure function of t (shard seams are re-rendered and compared by the join).
//   node scripts/v2/anim-set.js --out renders/anim [--w 540 --h 960] --shard i/N
// Writes <out>/S-XX.png, V-NNNN.png, SEAM-NNNN.png, anim-<i>.json {clips, gaps, frames, measure, errors}. Join: scripts/v2/anim-join.py.
import {writeFileSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {decodePng} from './png.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/anim'), W = +arg('w', 540), H = +arg('h', 960), [si, sn] = arg('shard', '0/1').split('/').map(Number);
const EP = JSON.parse(readFileSync('stories/sea-rope/episode.json', 'utf8')), SETS = JSON.parse(readFileSync('stories/sea-rope/sets.json', 'utf8')), BASE = SETS.sets[0], LIGHT = SETS.light;
const {seaFlights, shots, ...world} = EP; void seaFlights; void shots;
const FPS = 60, VN = 360, PER = Math.ceil(VN / sn);

// ---- the plan: sheet frames + video frames -------------------------------------------------------------------------------------------------------------------------
const AD = BASE.frames.find(f => f.id === 'DS-Ad'); if (!AD) throw Error('golden frame DS-Ad is not in sets.json');
const OTHERS = {HERO: [[8, 1.6], [9.8, 1], [11.2, .8]], SISTER: [[-5.5, 1], [5.5, 1.5], [9.5, 1]], KNOTMASTER: [[5.5, 1], [-5.5, 1.5], [9.5, 1]], CREW01: [[-5.5, 1], [5.5, 1.5], [9.5, 1]]};
const ACTORS = ['HERO', 'SISTER', 'KNOTMASTER', 'CREW01'];
const marksFor = (subj, far = false) => { const o = {}; const rest = ACTORS.filter(x => x !== subj); o[subj] = {a: 0, b: 0, turn: 0}; rest.forEach((x, i) => { const [a, b] = (far ? OTHERS.HERO : OTHERS[subj])[i]; o[x] = {a, b, turn: 0}; }); return o; };
const frameOf = (id, subj, spec = null, far = false) => ({...AD, id, n: 0, subjects: [subj], marks: marksFor(subj, far), ...(spec ? {spec: {...AD.spec, ...spec}} : {}), golden: 'DS-Ad composition (anim review)'});
const SHEET = [   // [id, actor, label, track(s), times]
  ...[0, 1.3, 2.6].map((t, i) => ({id: `S-${String(i).padStart(2, '0')}`, row: 'hero idle', actor: 'HERO', track: [[0, 'rbx_idle']], t})),
  ...[0, .25, .5, .75].map((u, i) => ({id: `S-${String(3 + i).padStart(2, '0')}`, row: 'hero walk cycle', actor: 'HERO', track: [[0, 'rbx_walk']], t: u, loopU: true})),
  ...[.45, .65, .85].map((t, i) => ({id: `S-${String(7 + i).padStart(2, '0')}`, row: 'sister wave', actor: 'SISTER', track: [[0, 'rbx_idle'], [.1, 'rbx_wave', {blend: .2}]], t})),
  ...[.2, .5, 1.2].map((t, i) => ({id: `S-${String(10 + i).padStart(2, '0')}`, row: 'captain point', actor: 'KNOTMASTER', track: [[0, 'rbx_idle'], [.1, 'rbx_point', {blend: .2}]], t})),
  ...[.45, .65, .85].map((t, i) => ({id: `S-${String(13 + i).padStart(2, '0')}`, row: 'crew cheer', actor: 'CREW01', track: [[0, 'rbx_idle'], [.1, 'rbx_cheer', {blend: .2}]], t})),
  ...[.4, .75, 1.1].map((t, i) => ({id: `S-${String(16 + i).padStart(2, '0')}`, row: 'hero pull rope', actor: 'HERO', track: [[0, 'rbx_idle'], [.1, 'pull_rope', {blend: .2}]], t}))];
const VIDEO_FRAME = frameOf('ANIM-V', 'HERO', {head: 0.07}, true);
const mySheet = SHEET[si] && si < SHEET.length ? SHEET[si] : null, v0 = si * PER, v1 = Math.min(VN, v0 + PER), seam = si > 0 ? v0 - 1 : null;

// ---- derived set file: the deck set + CREW01 on the marks; every sheet frame / the video frame is passed to stage.enter explicitly --------------------------------------
const SET = {...BASE, actors: [...BASE.actors, {actor: 'CREW01', a: -10.5, b: 0}], frames: [...BASE.frames, ...SHEET.map(s => frameOf(s.id, s.actor)), VIDEO_FRAME]};
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const setsRel = `stories/sea-rope/smoke/anim-sets-${si}.json`; writeFileSync(setsRel, JSON.stringify({...SETS, sets: [SET, ...SETS.sets.slice(1)]}));
const spec = {...world, labels: false, shots: [{id: 'S1', at: 0, move: 'static-drift', duration: EP.end, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}],
  seaCast: {kit: 'store6', strict: true, open: true, yaw: 180, hideStandIns: true, extras: ['TODDLER', 'KID01', 'KID02', 'KID03']}, seaStages: {file: 'stories/sea-rope/stages.json', sets: setsRel}};
spec.deck = (EP.deck ?? []).filter(d => d.prop !== 'blindfold');
const rel = `stories/sea-rope/smoke/anim-${si}.json`; writeFileSync(rel, JSON.stringify(spec));

const server = await startServer(process.cwd()), browser = await launch(), res = {}, errors = []; let setRep = null, castRep = null, lib = null;
const p = await browser.newPage({viewport: {width: 360, height: 640}}); p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest|assets\/roblox\/anims/.test(r.url()) && errors.push('404 ' + r.url()));
const png = async () => Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64');
const rigOf = tod => ({mode: LIGHT.mode, keyOff: LIGHT.keyOff, keyEl: LIGHT.keyEl, fillOff: LIGHT.fillOff, fillEl: LIGHT.fillEl, rimOff: LIGHT.rimOff, rimEl: LIGHT.rimEl, rimPow: LIGHT.rimPow, ...LIGHT[tod]});
const nSet = Math.round(BASE.t * FPS);
const render = () => p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [nSet, W, H]);
const warm = async light => { await p.evaluate(([light]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {p: [0, 60, 120], t: [0, 0, 0], fov: 50, light}}; }, [light]); await render(); };
const lumaOf = b => { const im = decodePng(b); let sum = 0; for (let k = 0; k < im.w * im.h; k++) sum += .299 * im.rgb[k * 3] + .587 * im.rgb[k * 3 + 1] + .114 * im.rgb[k * 3 + 2]; return sum / (im.w * im.h) / 255; };
const enter = async fr => { await warm('dusk'); const rep = await p.evaluate(([id, t, f]) => window.__episode.sea.stage.enter(id, t, f).then(r => JSON.parse(JSON.stringify(r))), [SET.id, BASE.t, fr]); await p.evaluate(() => window.__A.reset()); await warm('dusk'); if (rep.fails?.length) throw Error('set not built: ' + rep.fails.join(' | ').slice(0, 400)); return rep; };
// ONE episode exposure: the deck-set calibration on the reference frame, then the same per-frame trim rule on the DS-Ad rest frame; every frame of this review uses that one number
async function exposureFor() {
  const E = BASE.exposure, ref = SET.frames.find(f => f.id === E.ref); let e = E.start;
  await enter(ref); const c = await p.evaluate(([sid, f]) => window.__episode.sea.stage.setCams(sid, f, 540, 960), [SET.id, ref]);
  await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(ref.light));
  await p.evaluate(([cid, light, cam]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {id: cid, light, azOff: 55, p: cam.position, t: cam.target, fov: cam.fov}}; }, [ref.id, ref.light, c.cam]);
  for (let i = 0; i <= E.steps; i++) { await p.evaluate(v => window.__episode.sea.stage.setExposure(v), e); await render(); const L = lumaOf(await png()); if (Math.abs(L - E.target) < .01 || i === E.steps) break; e = Math.min(E.max, Math.max(E.min, e * Math.pow(E.target / L, .9))); }
  return e;
}
// the page side: library + the pure-in-t posing of one actor
const PAGE = async () => {
  const L = await import('/engine/animlib.js'), AC = await import('/engine/actors.js'), R6 = await import('/engine/r6.js'), S = window.__episode.sea;
  const M = await (await fetch('/data/roblox.json')).json(), D = await (await fetch('/data/animlib.json')).json();
  const tse = await fetch('/assets/roblox/anims/r6.json').then(r => (r.ok ? r.json() : null)).catch(() => null), byId = {};
  for (const e of Object.values(M.animations.play)) if (e?.id) { const r = await fetch(`/assets/roblox/anims/${e.id}.json`); if (r.ok) byId[e.id] = await r.json(); }
  const reg = L.buildLibrary({tse, byId}, M.animations.play, D, {r2c: true}), rep = L.libraryReport(reg, D);
  rep.ids = Object.fromEntries(Object.entries(M.animations.play).filter(([n, e]) => e?.id && !n.startsWith('_')).map(([n, e]) => [n, e.id])); rep.tse = !!tse; rep.byId = Object.keys(byId);
  const rest = {}, A = {reg, rep, rest, gaps: {}};
  // the rest pose every golden camera was solved from (parts/seacast.js: applyPoseSample(samplePose('idle', 0))): enter() resets a mark's position / yaw but NOT the pose left by the previous frame, so the camera (solved from the eye points) differed per shard
  const PO = await import('/engine/poses.js');
  A.reset = () => { for (const id of ['HERO', 'SISTER', 'KNOTMASTER', 'CREW01']) { const a = S.cast.actors[id]; PO.applyPoseSample(a, PO.samplePose('idle', 0), {position: a.root.position.toArray(), yaw: a.root.rotation.y}); a.root.updateMatrixWorld(true); } };
  A.capture = id => { const a = S.cast.actors[id]; a.root.updateMatrixWorld(true); rest[id] = {pos: a.root.position.toArray(), yaw: a.root.rotation.y, k: a.root.scale.y, build: a.build ?? 'adult_m'}; return rest[id]; };
  A.pose = (id, track, t, o = {}) => { const a = S.cast.actors[id], r = rest[id], cl = L.playSample(reg, track, t, {seed: a.blinkSeed ?? 1, build: r.build});
    AC.driveActor(a, t, {keys: [[0, 'idle']], acting: () => cl.sample, origin: {position: o.pos ?? r.pos, yaw: o.yaw ?? r.yaw}, fps: 60}); a.root.updateMatrixWorld(true);
    const g = Math.max(...Object.values(R6.jointGaps(cl.sample, r.build))); A.gaps[id] = Math.max(A.gaps[id] ?? 0, g); return {clip: cl.clip, gap: g}; };
  // the hero's walk-in: local direction = the camera's right (screen left -> right), constant ground speed, the stop lands on a foot plant (rbxclips gait)
  A.walkSetup = (camPos, camTgt, o) => { const a = S.cast.actors.HERO, r = rest.HERO, par = a.root.parent; par.updateMatrixWorld(true); const e = par.matrixWorld.elements;
    const f = [camTgt[0] - camPos[0], 0, camTgt[2] - camPos[2]], fl = Math.hypot(f[0], f[2]), w = [-f[2] / fl, 0, f[0] / fl];   // right = forward x up (y up): (-fz, 0, fx) looking along -z would be +x; verify below by the screen test
    const loc = w.map((_, i) => 0).map((_, i) => w[0] * e[i * 4] + w[1] * e[i * 4 + 1] + w[2] * e[i * 4 + 2]), ll = Math.hypot(loc[0], loc[2]); const dir = [loc[0] / ll, loc[2] / ll];
    const g = L.walkIn(reg, {t0: o.t0, t1: o.t1, speed: o.speed, build: r.build}); A.g = g; A.dir = dir; A.walkYaw = Math.atan2(dir[0], dir[1]); A.tWave = o.tWave; A.tEnd = o.tEnd;
    A.vtrack = [[0, 'rbx_idle'], ...g.items, [o.tWave, 'rbx_wave', {blend: .2}], [o.tWave + 1.7, 'rbx_idle', {blend: .25}]]; return {D: g.D, speed: g.speed, tStop: g.tStop, k: r.k, dir, items: g.items.map(i => [i[0], i[1]])}; };
  A.video = (t, sign = 1) => { const r = rest.HERO, g = A.g, k = r.k, d = (g.travel(Math.min(t, g.tStop)) - g.D) * k * sign, pos = [r.pos[0] + A.dir[0] * d, r.pos[1], r.pos[2] + A.dir[1] * d];
    const u = Math.min(1, Math.max(0, (t - g.tStop) / .5)), s = u * u * (3 - 2 * u); let dy = r.yaw - A.walkYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const yaw = A.walkYaw + dy * s;
    return A.pose('HERO', A.vtrack, t, {pos, yaw}); };
  A.fp = () => { const D = window.__episode.debug, sc = D.scene, cam = D.camera, r = x => Math.round(x * 1e3) / 1e3, e = o => { o.updateWorldMatrix(true, false); const m = o.matrixWorld.elements; return [r(m[12]), r(m[13]), r(m[14])]; }, lights = [];
    sc.traverse(o => { if (o.isLight) lights.push([o.type, r(o.intensity ?? 0), ...e(o), o.castShadow ? 1 : 0, o.visible ? 1 : 0]); });
    const hero = S.cast.actors.HERO.root, par = hero.parent; par.updateWorldMatrix(true, false);
    return {cam: [...cam.position.toArray().map(r), r(cam.fov)], exposure: r(D.renderer.toneMappingExposure), stageExposure: r(S.stage.rig?.exposure ?? -1), ship: par.matrixWorld.elements.map(r), lights, actors: Object.fromEntries(['HERO', 'SISTER', 'KNOTMASTER', 'CREW01'].map(id => [id, e(S.cast.actors[id].root).concat(S.cast.actors[id].root.visible ? 1 : 0)])), view: JSON.stringify(S.viewOverride?.cam ?? null).length}; };
  window.__A = A; return rep;
};
try {
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000});
  castRep = await p.evaluate(() => { const c = window.__episode.sea?.cast; return c ? {errors: c.errors, assetFails: c.assetFails ?? null, gaps: Object.fromEntries(Object.entries(c.report ?? {}).map(([k, r]) => [k, r.r6?.gaps ?? null]))} : null; });
  lib = await p.evaluate(PAGE);
  const expo = await exposureFor(); let ex = expo;
  // DETERMINISTIC exposure (the first run showed per-shard steps: the calibration loop exits on a +-0.01 luma jitter, so shards landed on different numbers): the calibrated base is snapped to a 1/6-stop grid anchored at 1.0,
  // then the exposure of a rest frame is the grid point (within +-4 steps = +-0.67 stop of the base) whose luma is closest to 0.485 (EXPOSURE ONLY, no grade); shards that calibrate one step apart still pick the same grid point
  const grid = k => Math.pow(2, k / 6), k0 = Math.round(Math.log2(expo) * 6), expoRep = {base: +expo.toFixed(4), k0};
  async function camFor(fr, light = 'dusk') { const c = await p.evaluate(([sid, f]) => window.__episode.sea.stage.setCams(sid, f, 540, 960), [SET.id, fr]);
    await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(light)); await p.evaluate(([cid, light, cam]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {id: cid, light, azOff: 55, p: cam.position, t: cam.target, fov: cam.fov}}; }, [fr.id, light, c.cam]); return c; }
  async function pickExposure(fr) { await enter(fr); await camFor(fr); let best = null; const table = [];
    for (let k = k0 - 4; k <= k0 + 4; k++) { await p.evaluate(v => window.__episode.sea.stage.setExposure(v), grid(k)); await render(); const L = lumaOf(await png()); table.push([k, +L.toFixed(3)]); if (!best || Math.abs(L - .485) < Math.abs(best.L - .485)) best = {k, L}; }
    return {k: best.k, e: grid(best.k), luma: +best.L.toFixed(3), table}; }
  const padPick = await pickExposure(SET.frames.find(f => f.id === AD.id)); ex = padPick.e; expoRep.sheet = padPick;
  // needed clips: a missing Roblox clip is a hard FAIL naming its id (no stand-in)
  const need = new Set(['rbx_idle', 'rbx_walk', 'rbx_wave', 'rbx_point', 'rbx_cheer', 'pull_rope']), miss = lib.missing.filter(n => need.has(n));
  if (miss.length) throw Error('MISSING clips: ' + miss.map(n => `${n} (id ${lib.ids[n] ?? 'authored'})`).join(', '));
  // ---- sheet frame --------------------------------------------------------------------------------------------------------------------------------------------
  if (mySheet) { const q = mySheet, fr = SET.frames.find(f => f.id === q.id); let r;
    try { setRep = await enter(fr); const c = await camFor(fr); await p.evaluate(([id]) => window.__A.capture(id), [q.actor]); await p.evaluate(v => window.__episode.sea.stage.setExposure(v), ex);
      const T = q.loopU ? await p.evaluate(n => window.__A.reg[n].T, q.track[0][1]) * q.t : q.t, ps = await p.evaluate(([id, tr, t]) => window.__A.pose(id, tr, t), [q.actor, q.track, T]);
      const t0 = Date.now(); await render(); const img = await png(); writeFileSync(`${out}/${q.id}.png`, img);
      const meas = await p.evaluate(([sid, f, w, h]) => window.__episode.sea.stage.measureSet(sid, f, w, h), [SET.id, fr, W, H]);
      r = {row: q.row, actor: q.actor, t: T, clip: ps.clip, gap: ps.gap, rendered: img.length > W * H / 80, bytes: img.length, ms: Date.now() - t0, luma: +lumaOf(img).toFixed(3), measured: meas?.each?.[q.actor] ? {height: meas.each[q.actor].height, face: meas.each[q.actor].face, body: meas.each[q.actor].body} : null, clear: meas?.clear ?? null, cam: c.numbers ?? null};
    } catch (e) { r = {row: q.row, actor: q.actor, rendered: false, error: String(e.message).slice(0, 500)}; }
    res[q.id] = r; console.log(q.id, r.rendered ? 'rendered' : 'NOT rendered', JSON.stringify({err: r.error, gap: r.gap, luma: r.luma, m: r.measured}).slice(0, 300)); }
  // ---- video frames: ONE fixed camera, the hero walks in / idles / waves ---------------------------------------------------------------------------------------------
  try {
    const fr = SET.frames.find(f => f.id === VIDEO_FRAME.id); const vp = await pickExposure(fr); expoRep.video = vp; setRep = await enter(fr); const c = await camFor(fr); await p.evaluate(v => window.__episode.sea.stage.setExposure(v), vp.e);
    for (const id of ACTORS) await p.evaluate(id => window.__A.capture(id), id);
    const ws = await p.evaluate(([cp, ct]) => window.__A.walkSetup(cp, ct, {t0: .2, t1: 2.9, speed: 3.6, tWave: 4.0, tEnd: 6}), [c.cam.position, c.cam.target]);
    res.video = {frame: VIDEO_FRAME.id, numbers: c.numbers ?? null, cam: c.cam, walk: ws, frames: [], clips: {}, seam: seam};
    const todo = []; for (let n = v0; n < v1; n++) todo.push(['V', n]); if (seam != null) todo.push(['SEAM', seam]);
    for (const [kind, n] of todo) {
      // the actors other than the hero rest on their marks at idle (pure in t); the hero is posed at t = n / 60
      for (const id of ['SISTER', 'KNOTMASTER', 'CREW01']) await p.evaluate(([id, t]) => window.__A.pose(id, [[0, 'rbx_idle']], t), [id, n / FPS]);
      const ps = await p.evaluate(t => window.__A.video(t), n / FPS); await render(); const img = await png(); writeFileSync(`${out}/${kind}-${String(n).padStart(4, '0')}.png`, img);
      if (kind === 'SEAM' || n === v1 - 1) (res.video.fp ??= {})[kind + n] = await p.evaluate(() => window.__A.fp());
      if (kind === 'V') { res.video.frames.push([n, ps.gap, ps.clip]); res.video.clips[ps.clip] = (res.video.clips[ps.clip] ?? 0) + 1; if (n % 60 === 30 || n === v0) { const m = await p.evaluate(([sid, f, w, h]) => window.__episode.sea.stage.measureSet(sid, f, w, h), [SET.id, fr, W, H]); (res.video.measure ??= {})[n] = m?.each?.HERO ? {height: m.each.HERO.height, face: m.each.HERO.face, body: m.each.HERO.body, clear: m.clear} : null; } } }
    res.video.rendered = todo.length; res.video.range = [v0, v1];
  } catch (e) { errors.push('video: ' + String(e.message).slice(0, 400)); }
  res.exposure = expoRep; res.gaps = await p.evaluate(() => window.__A.gaps);
  if (si === 0) res.gapReport = await p.evaluate(async () => { const L = await import('/engine/animlib.js'); return L.gapReport(window.__A.reg, ['adult_m', 'youth', 'adult_f'], 30); });
} catch (e) { errors.push('page: ' + String(e.message).slice(0, 400)); }
writeFileSync(`${out}/anim-${si}.json`, JSON.stringify({shard: `${si}/${sn}`, cast: castRep, lib, set: setRep ? {dressed: setRep.dressed ?? null, fails: setRep.fails ?? null} : null, errors: errors.slice(0, 8), res}, null, 1));
const nOk = (Object.values(res).filter(r => r?.rendered === true).length) + (res.video?.rendered ?? 0);
console.log(`shard ${si}/${sn}: ${nOk} frames rendered (video ${v0}-${v1 - 1}${mySheet ? ', sheet ' + mySheet.id : ''}), errors ${errors.length}`, errors.slice(0, 3).join(' | '));
await browser.close(); server.close?.(); rmSync(rel, {force: true}); rmSync(setsRel, {force: true});
process.exit(nOk ? 0 : 1);
