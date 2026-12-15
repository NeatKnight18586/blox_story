// scripts/v2/hook-previs.js — HOOK PREVIS (SEA-ROPE PICTURE_LOCK F1–F4 = rows 1–18): every variant of stories/sea-rope/hook-shots.json rendered THROUGH engine/episode.html
// (renderFrameSea, the fleet world, dusk / night preset, the real cast of cast/searope.json on the hero deck, the sister on her own ship, knots / deck props / clue lights / kraken
// of stories/sea-rope/episode.json) with the SHOT KIT camera (parts/seashot.js: group framing + deoccluder + gate). One page per shard; the variants are dealt round-robin.
//   node scripts/v2/hook-previs.js --out renders/hp [--w 540 --h 960] [--shard i/N] [--only R01a,R04c]
// Writes <out>/R<row>_<a|b|c>.png + <out>/hp-<i>.json {id: {row, v, t, light, rendered, shot: SEA.shots report, error}}. Join: scripts/v2/hook-previs-join.py.
import {writeFileSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/hp'), W = +arg('w', 540), H = +arg('h', 960), [si, sn] = arg('shard', '0/1').split('/').map(Number), only = arg('only', '').split(',').filter(Boolean);
const EP = JSON.parse(readFileSync('stories/sea-rope/episode.json', 'utf8')), HS = JSON.parse(readFileSync('stories/sea-rope/hook-shots.json', 'utf8'));
// the episode world WITHOUT its flight rail / shot list (the shot kit is the camera here); the cast: store6, strict (a missing asset FAILS), open spots, the sister on her ship, no stand-ins
const {seaFlights, shots, ...world} = EP; void seaFlights; void shots;
const spec = {...world, labels: false, shots: [{id: 'S1', at: 0, move: 'static-drift', duration: EP.end, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}],
  seaCast: {kit: 'store6', strict: true, open: true, yaw: 180, onShip: {SISTER: 'nb'}, hideStandIns: true, extras: ['TODDLER', 'KID01', 'KID02', 'KID03']}, seaPieces: {}};   // CAST-5: child-scale cast + the hook pieces; the deck's adult blindfolds go (the blindfolded KIDS replace them)
spec.deck = (EP.deck ?? []).filter(d => d.prop !== 'blindfold');
const tasks = HS.rows.flatMap(r => r.variants.map((v, k) => ({id: `R${String(r.row).padStart(2, '0')}${'abc'[k]}`, row: r.row, k, t: r.t, light: r.light, pieces: r.pieces ?? 'none', v})));
const mine = tasks.filter((x, i) => i % sn === si && (!only.length || only.includes(x.id)));
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const rel = `stories/sea-rope/smoke/hp-${si}.json`; writeFileSync(rel, JSON.stringify(spec));
const server = await startServer(process.cwd()), browser = await launch(), res = {}, errors = [];
const p = await browser.newPage({viewport: {width: 360, height: 640}}); p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest/.test(r.url()) && errors.push('404 ' + r.url()));
let castRep = null;
try {
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000});
  castRep = await p.evaluate(() => { const c = window.__episode.sea?.cast; return c ? {errors: c.errors, assetFails: c.assetFails ?? null, onShip: c.onShip ?? null, standInsHidden: c.standInsHidden ?? null} : null; });
  const shoot = async q => { const fps = EP.fps ?? 60, n = Math.round(q.t * fps);
    await p.evaluate(([id, v, light, pc]) => { window.__episode.sea.pieces?.set(pc); window.__episode.sea.viewOverride = {t0: 0, cam: {id, light, azOff: 55, shot: v}}; }, [q.id, q.v, q.light, q.pieces]);
    const r = await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [n, W, H]);
    return {r, png: Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64')}; };
  if (mine.length) { try { await shoot(mine[0]); } catch {} }   // warm-up (HDRI / env load), the same in every shard
  for (const q of mine) { let shot = null;
    try { const {r, png} = await shoot(q); writeFileSync(`${out}/${q.id}.png`, png); shot = await p.evaluate(id => window.__episode.sea.shots?.[id] ?? null, q.id);
      res[q.id] = {row: q.row, v: 'abc'[q.k], t: q.t, light: q.light, type: q.v.type, pieces: q.pieces, pieceRep: await p.evaluate(() => ({errors: window.__episode.sea.pieces?.errors ?? null, report: window.__episode.sea.pieces?.report ?? null})), rendered: png.length > W * H / 80, bytes: png.length, ms: Math.round(r.ms), shot}; }
    catch (e) { shot = await p.evaluate(id => window.__episode.sea?.shots?.[id] ?? null, q.id).catch(() => null); res[q.id] = {row: q.row, v: 'abc'[q.k], t: q.t, light: q.light, type: q.v.type, rendered: false, error: String(e.message).slice(0, 300), shot}; }
    console.log(q.id, res[q.id].rendered ? 'rendered' : 'NOT rendered', JSON.stringify({pass: shot?.pass, fails: shot?.fails, m: shot?.m && {sil: shot.m.sil, unocc: shot.m.unocc, clear: shot.m.clear, anchorH: shot.m.anchorH}, error: res[q.id].error}).slice(0, 600)); }
} catch (e) { errors.push('page: ' + String(e.message).slice(0, 300)); }
writeFileSync(`${out}/hp-${si}.json`, JSON.stringify({shard: `${si}/${sn}`, cast: castRep, errors: errors.slice(0, 8), frames: res}, null, 1));
console.log(`shard ${si}/${sn}: ${Object.values(res).filter(r => r.rendered).length}/${mine.length} rendered, errors ${errors.length}`, errors.slice(0, 3).join(' | '));
await browser.close(); server.close?.(); rmSync(rel, {force: true});
process.exit(mine.length && Object.values(res).some(r => r.rendered) ? 0 : 1);
