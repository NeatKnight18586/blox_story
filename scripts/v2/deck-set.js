// scripts/v2/deck-set.js — SEA-ROPE STORY SET render (owner method change 2026-12-10): the DECK set (stories/sea-rope/sets.json) through engine/episode.html (renderFrameSea, the fleet world, the real cast):
// hero + sister + captain on per-frame marks; REFERENCE-MATCH frames A-E (+ 3 alternates) composed from screen terms (engine/shotkit.js setupCamera ONE / TWO / GROUP / SCALE)
// all lit by the camera-relative art-directed rig (parts/seastage.js setRig); one episode exposure. Every frame is MEASURED (per-character height %, face visible, body unoccluded, camera clearance); luma is read by the join.
//   node scripts/v2/deck-set.js --out renders/ds [--w 540 --h 960] [--shard i/N] [--only DS-01,SPI-01]
// Writes <out>/<ID>.png + <out>/ds-<i>.json {frames: {id: {...}}, set: enter report, rig, cast, errors}. Join: scripts/v2/deck-set-join.py.
import {writeFileSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {decodePng} from './png.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/ds'), W = +arg('w', 540), H = +arg('h', 960), [si, sn] = arg('shard', '0/1').split('/').map(Number), only = arg('only', '').split(',').filter(Boolean);
const EP = JSON.parse(readFileSync('stories/sea-rope/episode.json', 'utf8')), SETS = JSON.parse(readFileSync('stories/sea-rope/sets.json', 'utf8')), SET = SETS.sets[0], LIGHT = SETS.light;
const {seaFlights, shots, ...world} = EP; void seaFlights; void shots;
const spec = {...world, labels: false, shots: [{id: 'S1', at: 0, move: 'static-drift', duration: EP.end, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}],
  seaCast: {kit: 'store6', strict: true, open: true, yaw: 180, hideStandIns: true, extras: ['TODDLER', 'KID01', 'KID02', 'KID03']}, seaStages: {file: 'stories/sea-rope/stages.json', sets: 'stories/sea-rope/sets.json'}};
spec.deck = (EP.deck ?? []).filter(d => d.prop !== 'blindfold');
const tasks = SET.frames.filter(f => !only.length || only.includes(f.id)), lo = Math.floor(si * tasks.length / sn), hi = Math.floor((si + 1) * tasks.length / sn), mine = tasks.slice(lo, hi);
const krFr = mine.find(f => f.kraken); if (krFr) spec.krakenAt = [{t0: SET.t - 1, t1: SET.t + 1, tau0: krFr.kraken.tau ?? 1.2, rate: 0}];   // frames with a kraken: the arm posed at a fixed arm clock (a pure function of t)
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const rel = `stories/sea-rope/smoke/ds-${si}.json`; writeFileSync(rel, JSON.stringify(spec));
const server = await startServer(process.cwd()), browser = await launch(), res = {}, errors = []; let setRep = null, spiRep = null, castRep = null, rigRep = null;
const p = await browser.newPage({viewport: {width: 360, height: 640}}); p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest/.test(r.url()) && errors.push('404 ' + r.url()));
const fps = EP.fps ?? 60, png = async () => Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64');
const rigOf = tod => ({mode: LIGHT.mode, keyOff: LIGHT.keyOff, keyEl: LIGHT.keyEl, fillOff: LIGHT.fillOff, fillEl: LIGHT.fillEl, rimOff: LIGHT.rimOff, rimEl: LIGHT.rimEl, rimPow: LIGHT.rimPow, ...LIGHT[tod]});
const warm = async (t, light) => { await p.evaluate(([light]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {p: [0, 60, 120], t: [0, 0, 0], fov: 50, light}}; }, [light]); await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [Math.round(t * fps), W, H]); };

// ONE episode exposure: calibrated once on the reference frame (sets.json exposure.ref: dusk MED) to its target luma, then the SAME number is used by every frame (dusk, night, SPI-01).
// Pure in the data (every shard repeats the same steps on the same frame), never per shot.
async function calibrate(stageId, t) {
  const E = SET.exposure, ref = SET.frames.find(f => f.id === E.ref), trace = []; let e = E.start;
  const c = await p.evaluate(([sid, f]) => window.__episode.sea.stage.setCams(sid, f, 540, 960), [SET.id, ref]);
  await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(ref.light));
  await p.evaluate(([cid, light, cam]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {id: cid, light, azOff: 55, p: cam.position, t: cam.target, fov: cam.fov}}; }, [ref.id, ref.light, c.cam]);
  for (let i = 0; i <= E.steps; i++) {
    await p.evaluate(v => window.__episode.sea.stage.setExposure(v), e); await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [Math.round(t * fps), W, H]);
    const im = decodePng(await png()); let sum = 0; for (let k = 0; k < im.w * im.h; k++) sum += .299 * im.rgb[k * 3] + .587 * im.rgb[k * 3 + 1] + .114 * im.rgb[k * 3 + 2]; const L = sum / (im.w * im.h) / 255; trace.push({exposure: +e.toFixed(3), luma: +L.toFixed(3)});
    if (Math.abs(L - E.target) < .01 || i === E.steps) break; e = Math.min(E.max, Math.max(E.min, e * Math.pow(E.target / L, .9))); }
  return {exposure: e, trace};
}
try {
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000});
  castRep = await p.evaluate(() => { const c = window.__episode.sea?.cast; return c ? {errors: c.errors, assetFails: c.assetFails ?? null} : null; });
  rigRep = await p.evaluate(() => { const s = window.__episode.sea?.stage; return s ? {rig: s.rig, rigFails: s.rig.fails(), raiseTo: s.raiseTo, errors: s.errors} : null; });
  let cur = null, expo = null;
  for (const q of mine) { let r = null;
    try {
      const t = q.stage ? ST_T(q.stage) : SET.t, n = Math.round(t * fps), stageId = q.stage ?? SET.id;
      if (cur !== stageId + ':' + q.id) { await warm(t, 'dusk'); const rep = await p.evaluate(([id, t, fr]) => window.__episode.sea.stage.enter(id, t, fr).then(r => JSON.parse(JSON.stringify(r))), [stageId, t, q.stage ? null : q]); if (q.stage) spiRep = rep; else setRep = rep; cur = stageId + ':' + q.id; await warm(t, 'dusk');
        if (!q.stage && rep.fails?.length) throw Error('set not built: ' + rep.fails.join(' | ').slice(0, 400)); }
      if (!expo) { const other = q.stage || q.id !== SET.exposure.ref, refFr = SET.frames.find(f => f.id === SET.exposure.ref);   // the exposure is calibrated on the reference frame WITH ITS OWN marks (every shard repeats the same steps), then this frame's marks are entered again
        if (other) { await p.evaluate(([sid, t, fr]) => window.__episode.sea.stage.enter(sid, t, fr).then(() => 1), [SET.id, SET.t, refFr]); await warm(SET.t, 'dusk'); }
        expo = await calibrate(SET.id, SET.t);
        if (other) { await p.evaluate(([sid, t, fr]) => window.__episode.sea.stage.enter(sid, t, fr).then(() => 1), [stageId, t, q.stage ? null : q]); await warm(t, 'dusk'); } }
      await p.evaluate(v => window.__episode.sea.stage.setExposure(v), expo.exposure);
      await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(q.light));   // the rig of THIS frame's light (identical across the set)
      let shot = null, meas = null, inputs = null;
      if (q.stage) { await p.evaluate(([sid, cid, light]) => { const S = window.__episode.sea; S.viewOverride = {t0: 0, cam: {id: cid, light, azOff: 55, shot: S.stage.camShot(sid, cid)}}; }, [q.stage, q.cam, q.light]); }
      else { const c = await p.evaluate(([sid, f]) => window.__episode.sea.stage.setCams(sid, f, 540, 960), [SET.id, q]); shot = c.numbers; inputs = c.inputs; await p.evaluate(([cid, light, cam]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {id: cid, light, azOff: 55, p: cam.position, t: cam.target, fov: cam.fov}}; }, [q.id, q.light, c.cam]); }
      // PER-SHOT EXPOSURE TRIM (owner 2026-12-10): the base exposure stays; a frame outside the luma band is trimmed by EXPOSURE ONLY, within +-0.5 stop of the base (no grade, no gain, no light change) until it lands in the band
      const t0 = Date.now(), lumaOf = b => { const im = decodePng(b); let sum = 0; for (let k = 0; k < im.w * im.h; k++) sum += .299 * im.rgb[k * 3] + .587 * im.rgb[k * 3 + 1] + .114 * im.rgb[k * 3 + 2]; return sum / (im.w * im.h) / 255; };
      const lo = expo.exposure * Math.pow(2, -.5), hi = expo.exposure * Math.pow(2, .5), trim = []; let ex = expo.exposure, img = null;
      for (let it = 0; it < 5; it++) { await p.evaluate(v => window.__episode.sea.stage.setExposure(v), ex); await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [n, W, H]); img = await png(); const L = lumaOf(img); trim.push({exposure: +ex.toFixed(3), luma: +L.toFixed(3)});
        if ((L >= .42 && L <= .55) || it === 4) break; const nx = Math.min(hi, Math.max(lo, ex * Math.pow(.485 / L, .9))); if (Math.abs(nx - ex) < 1e-3) break; ex = nx; }
      expo.trim = trim; expo.used = ex; expo.stops = +Math.log2(ex / expo.exposure).toFixed(3); writeFileSync(`${out}/${q.id}.png`, img);
      if (q.stage) shot = await p.evaluate(id => window.__episode.sea.shots?.[id] ?? null, q.cam); else meas = await p.evaluate(([sid, f, w, h]) => window.__episode.sea.stage.measureSet(sid, f, w, h), [SET.id, q, W, H]);
      r = {dressed: q.stage ? null : (setRep?.dressed ?? null), built: q.stage ? null : (setRep?.set?.built ?? null), n: q.n, setup: q.setup ?? 'KIT', yaw: q.yaw ?? null, light: q.light, rendered: img.length > W * H / 80, bytes: img.length, ms: Date.now() - t0, numbers: q.stage ? null : shot, inputs, shot: q.stage ? shot : null, measured: meas}; }
    catch (e) { r = {n: q.n, setup: q.setup ?? 'KIT', yaw: q.yaw ?? null, light: q.light, rendered: false, error: String(e.message).slice(0, 500)}; }
    if (r) r.exposure = {...expo}; res[q.id] = r; console.log(q.id, r.rendered ? 'rendered' : 'NOT rendered', JSON.stringify({err: r.error, pass: r.shot?.pass, fails: r.shot?.fails, each: r.measured && Object.fromEntries(Object.entries(r.measured.each).map(([k, v]) => [k, [v.height, v.face]])), clear: r.measured?.clear}).slice(0, 600)); }
} catch (e) { errors.push('page: ' + String(e.message).slice(0, 300)); }
function ST_T(id) { return JSON.parse(readFileSync('stories/sea-rope/stages.json', 'utf8')).stages.find(s => s.id === id).t; }
writeFileSync(`${out}/ds-${si}.json`, JSON.stringify({shard: `${si}/${sn}`, cast: castRep, rig: rigRep, set: setRep, spiral: spiRep, errors: errors.slice(0, 8), frames: res}, null, 1));
console.log(`shard ${si}/${sn}: ${Object.values(res).filter(r => r.rendered).length}/${mine.length} rendered, errors ${errors.length}`, errors.slice(0, 3).join(' | '));
await browser.close(); server.close?.(); rmSync(rel, {force: true});
process.exit(mine.length && Object.values(res).some(r => r.rendered) ? 0 : 1);
