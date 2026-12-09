// scripts/v2/stage-marks.js — SEA-ROPE STAGES + MARKS candidates (owner method 2026-12-10): every camera mark of stories/sea-rope/stages.json rendered THROUGH engine/episode.html
// (renderFrameSea, the fleet world, the real cast of cast/searope.json) on its STAGE (parts/seastage.js: actors on their actor marks, occlusion-fade dressing for all the stage's marks,
// character light rig + raised dusk sun), camera = the SHOT KIT framing of the mark (parts/seashot.js: group framing + deoccluder + gate). Kit-view stages (UNDER, WHIRL) render their
// approved SEA-2 views. The tasks are stage-major and dealt in contiguous blocks, so a shard dresses at most a couple of stages (the dressing is the same in every shard: pure in the data).
//   node scripts/v2/stage-marks.js --out renders/sm [--w 540 --h 960] [--shard i/N] [--only DECK-01,GAP-03] [--stages DECK,GAP]
// Writes <out>/<CAMID>.png + <out>/sm-<i>.json {frames: {id: {stage, rendered, shot, dist, error}}, stages: {id: enter report}, rig, cast, errors}. Join: scripts/v2/stage-marks-join.py.
import {writeFileSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/sm'), W = +arg('w', 540), H = +arg('h', 960), [si, sn] = arg('shard', '0/1').split('/').map(Number), only = arg('only', '').split(',').filter(Boolean), onlyStages = arg('stages', '').split(',').filter(Boolean);
const EP = JSON.parse(readFileSync('stories/sea-rope/episode.json', 'utf8')), ST = JSON.parse(readFileSync('stories/sea-rope/stages.json', 'utf8'));
const {seaFlights, shots, ...world} = EP; void seaFlights; void shots;
const spec = {...world, labels: false, shots: [{id: 'S1', at: 0, move: 'static-drift', duration: EP.end, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}],
  seaCast: {kit: 'store6', strict: true, open: true, yaw: 180, hideStandIns: true, extras: ['TODDLER', 'KID01', 'KID02', 'KID03']}, seaStages: {file: 'stories/sea-rope/stages.json'}};
spec.deck = (EP.deck ?? []).filter(d => d.prop !== 'blindfold');
const tasks = ST.stages.filter(s => !onlyStages.length || onlyStages.includes(s.id)).flatMap(s => s.cams.map(c => ({id: c.id, stage: s.id, t: s.t, light: s.light, c}))).filter(x => !only.length || only.includes(x.id));
const lo = Math.floor(si * tasks.length / sn), hi = Math.floor((si + 1) * tasks.length / sn), mine = tasks.slice(lo, hi);
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const rel = `stories/sea-rope/smoke/sm-${si}.json`; writeFileSync(rel, JSON.stringify(spec));
const server = await startServer(process.cwd()), browser = await launch(), res = {}, errors = [], stages = {};
const p = await browser.newPage({viewport: {width: 360, height: 640}}); p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest/.test(r.url()) && errors.push('404 ' + r.url()));
let castRep = null, rig = null;
try {
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000});
  castRep = await p.evaluate(() => { const c = window.__episode.sea?.cast; return c ? {errors: c.errors, assetFails: c.assetFails ?? null} : null; });
  rig = await p.evaluate(() => { const s = window.__episode.sea?.stage; return s ? {rig: s.rig, rigFails: s.rig.fails(), raiseTo: s.raiseTo, errors: s.errors} : null; });
  const fps = EP.fps ?? 60, png = async () => Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64');
  const warm = async q => { await p.evaluate(([light]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {p: [0, 60, 120], t: [0, 0, 0], fov: 50, light}}; }, [q.light]); await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [Math.round(q.t * fps), W, H]); };
  let cur = null;
  for (const q of mine) { let shot = null;
    try {
      if (cur !== q.stage) { await warm(q); stages[q.stage] = await p.evaluate(([id, t]) => window.__episode.sea.stage.enter(id, t).then(r => JSON.parse(JSON.stringify(r))), [q.stage, q.t]); cur = q.stage; await warm(q); }
      const n = Math.round(q.t * fps);
      if (q.c.view) await p.evaluate(v => { window.__episode.sea.viewOverride = {t0: 0, view: v}; }, q.c.view);
      else await p.evaluate(([sid, cid, light]) => { const S = window.__episode.sea; S.viewOverride = {t0: 0, cam: {id: cid, light, azOff: 55, shot: S.stage.camShot(sid, cid)}}; }, [q.stage, q.id, q.light]);
      const r = await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [n, W, H]), img = await png(); writeFileSync(`${out}/${q.id}.png`, img);
      shot = q.c.view ? null : await p.evaluate(id => window.__episode.sea.shots?.[id] ?? null, q.id);
      const dist = shot?.cam ? await p.evaluate(([cp, subs]) => { const A = window.__episode.sea.cast.actors, ds = subs.filter(n => A[n]).map(n => { const v = A[n].root.getWorldPosition(A[n].root.position.clone()); return Math.hypot(v.x - cp[0], v.y + 3 - cp[1], v.z - cp[2]); }); return ds.length ? +Math.min(...ds).toFixed(2) : null; }, [shot.cam.p, [...(q.c.subjects ?? []), ...(q.c.anchor ? [q.c.anchor] : [])]]) : null;
      res[q.id] = {stage: q.stage, t: q.t, light: q.light, type: q.c.type ?? 'KIT', view: q.c.view ?? null, beat: q.c.beat ?? 'story', subjects: q.c.subjects ?? [], anchor: q.c.anchor ?? null, rendered: img.length > W * H / 80, bytes: img.length, ms: Math.round(r.ms), shot, dist}; }
    catch (e) { shot = await p.evaluate(id => window.__episode.sea?.shots?.[id] ?? null, q.id).catch(() => null); res[q.id] = {stage: q.stage, t: q.t, light: q.light, type: q.c.type ?? 'KIT', view: q.c.view ?? null, beat: q.c.beat ?? 'story', subjects: q.c.subjects ?? [], anchor: q.c.anchor ?? null, rendered: false, error: String(e.message).slice(0, 300), shot}; }
    console.log(q.id, res[q.id].rendered ? 'rendered' : 'NOT rendered', JSON.stringify({pass: shot?.pass, fails: shot?.fails, dist: res[q.id].dist, error: res[q.id].error}).slice(0, 500)); }
} catch (e) { errors.push('page: ' + String(e.message).slice(0, 300)); }
writeFileSync(`${out}/sm-${si}.json`, JSON.stringify({shard: `${si}/${sn}`, cast: castRep, rig, stages, errors: errors.slice(0, 8), frames: res}, null, 1));
console.log(`shard ${si}/${sn}: ${Object.values(res).filter(r => r.rendered).length}/${mine.length} rendered, errors ${errors.length}`, errors.slice(0, 3).join(' | '), JSON.stringify(Object.fromEntries(Object.entries(stages).map(([k, v]) => [k, {fails: v.fails, fade: v.fade?.parts, dress: v.fade?.dressing}]))));
await browser.close(); server.close?.(); rmSync(rel, {force: true});
process.exit(mine.length && Object.values(res).some(r => r.rendered) ? 0 : 1);
