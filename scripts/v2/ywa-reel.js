// scripts/v2/ywa-reel.js — YOU WIN AGAIN REEL (farm keyword `ywareel`, 20 shards): the low-res animatic of stories/you-win-again/episode.json (brief2spec REEL mode: spec.ywaReel.shots).
// Every shot = staged views (engine/ywapresets.js) on the greek5 stage (the TH theatre / AG agora / HO house kits + the real store6 cast, look5: ONE HDRI + ONE sun + ONE exposure) with the SHOT KIT camera;
// a frame is a pure function of t (poses, faces, chariot, dial, candle), so shard seams cannot differ. Join: scripts/v2/ywa-reel-join.py.
//   node scripts/v2/ywa-reel.js --out renders/ywa-reel [--w 270 --h 480] [--shard i/N] [--frames a-b] [--shots 1,2] [--local]
// --local = plain-colour dummy actors (greek5 ?local=1): a LOCAL framing / gate loop only, never a reel the owner sees (LESSONS 4).
// Writes <out>/F<frame 5 digits>.png + <out>/rl-<i>.json {frames: {n: {shot, view, luma, std, clear}}, shots: {id: [view gates]}, gates, build, errors}.
// HARD gates (block, exit 1): black / empty frame · missing asset (named by id) · camera inside / behind geometry (clearance < 0.3 studs, or the first subject hidden at 2 of 3 samples) · detached limbs (joint gap > 0.03 studs).
import {writeFileSync, readFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {heroCastEntry} from '../../engine/cast5.js';
import {crowdMix} from '../../engine/castvariants.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; }, LOCAL = A.includes('--local');
const out = arg('out', 'renders/ywa-reel'), W = +arg('w', 270), H = +arg('h', 480), [si, sn] = arg('shard', '0/1').split('/').map(Number), only = arg('shots', '').split(',').filter(Boolean).map(Number), range = arg('frames', null);
const EP = JSON.parse(readFileSync('stories/you-win-again/episode.json', 'utf8')), R = EP.ywaReel, FPS = R.fps, TOTAL = Math.round(R.end * FPS);
const shotAt = t => R.shots.findLast(s => t >= s.t0 - 1e-6) ?? R.shots[0];
let a0 = Math.floor(TOTAL * si / sn), a1 = Math.floor(TOTAL * (si + 1) / sn); if (range) { const [x, y] = range.split('-').map(Number); a0 = x; a1 = y + 1; }
const TRI = A.includes('--tri'), triSet = new Set(R.shots.flatMap(x => [Math.round(x.t0 * FPS), Math.min(TOTAL - 1, Math.round((x.t0 + x.sync.local) * FPS)), Math.min(TOTAL - 1, Math.round((x.t0 + x.dur) * FPS) - 1)]));   // --tri: only start / sync word / end of every shot (local checks, the motion sheet)
const mine = []; for (let n = a0; n < a1; n++) { if (only.length && !only.includes(shotAt(n / FPS).n)) continue; if (TRI && !triSet.has(n)) continue; mine.push(n); }
const res = {shard: `${si}/${sn}`, range: [a0, a1], local: LOCAL, w: W, h: H, frames: {}, shots: {}, gates: {black: [], hard: [], assets: [], limbs: []}, errors: []}, b64 = u => Buffer.from(u.split(',')[1], 'base64');
mkdirSync(out, {recursive: true});
let code = 0;
try {
  const G2 = JSON.parse(readFileSync('cast/greek2.json', 'utf8')), G3 = JSON.parse(readFileSync('cast/greek3.json', 'utf8'));
  const t3 = k => { const t = G3.TILES.find(x => x.key === k); if (!t?.ok || !t.entry) throw Error(`GREEK-3 tile ${k} ${t?.label ?? ''} not imported (hard FAIL): ${t?.why ?? 'missing'}`); return t; };
  const hero = {...heroCastEntry({HERO: G2.HERO}), kit: 'store6', rig: 'r6genuine'}, folk = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'].map(k => t3(k).entry), mix = crowdMix(folk), pet = G3.TILES.find(x => x.key === 'PET'), v = k => { const x = mix.variants.find(y => y.key === k); if (!x) throw Error('crowd variant ' + k); return x.entry; };
  const zeus = G3.TILES.find(x => x.key === 'ZEUS'); if (!zeus?.ok || !zeus.entry) throw Error('GREEK-3 tile ZEUS not imported (hard FAIL)');
  const mino = G3.TILES.find(x => x.key === 'MINO'); if (!mino?.ok || !mino.id) throw Error('GREEK-3 tile MINO not imported (hard FAIL)');
  const spec = {hero, mae: t3('MA').entry, mom: t3('OA').entry, teacher: v('T4'), kids: ['K2', 'K3', 'K5', 'K6'].map(v), folk: ['T1', 'T2', 'T3', 'T5'].map(v), mix: {variants: mix.variants.map(x => ({entry: x.entry, scale: x.scale, kid: x.kid, young: x.young, key: x.key})), bushy: mix.bushy, youngShare: mix.youngShare},
    actors: {medusa: t3('MED2').entry}, pet: {id: pet?.id ?? 100153507472972, longest: pet?.longest ?? 2.3}, temple: LOCAL ? undefined : {id: 2858677739, height: 14},
    previs: {hook: {rows: []}, zeus: zeus.entry, zeusScale: 1.2, jar: {id: 73534949077766, hgt: 2.6}, mino: {id: mino.id, height: 8.5}}};
  const server = await startServer(process.cwd()), browser = await launch(), page = await browser.newPage({viewport: {width: W, height: H}});
  page.on('pageerror', e => res.errors.push('pageerror ' + String(e.message).slice(0, 300))); page.on('response', r => r.status() === 404 && !/favicon/.test(r.url()) && res.errors.push('404 ' + r.url().replace(server.url, '')));
  page.setDefaultTimeout(1800000);
  if (process.env.DBGLAY) await page.addInitScript(() => { globalThis.__DBGLAY = true; });
  await page.goto(`${server.url}/engine/fixtures/greek5/index.html${LOCAL ? '?local=1' + (A.includes('--fx') ? '&fx=1' : '') : ''}`); await page.waitForFunction(() => window.__g5, null, {timeout: 900000});
  const t0 = Date.now(), rep = await page.evaluate(s => window.__g5.build(s), spec); res.build = {errors: rep.errors, materials: rep.materials, tris: rep.tris, sec: Math.round((Date.now() - t0) / 1000), store: rep.store, medusa: rep.medusa}; res.info = await page.evaluate(() => window.__g5.info());
  const ri = await page.evaluate(() => window.__g5.reelInfo()); res.reelInfo = ri;
  console.log('build', JSON.stringify({errors: rep.errors, env: res.info.env, tris: rep.tris, sec: res.build.sec}).slice(0, 400));
  if (rep.errors?.length) { res.gates.assets.push(...rep.errors); throw Error('asset_loaded FAIL ' + rep.errors.join('; ')); }
  if (!LOCAL && rep.store?.missing?.length) { res.gates.assets.push(...rep.store.missing); throw Error('store props missing (hard FAIL): ' + rep.store.missing.join('; ')); }
  if (ri.missing.length) res.gates.assets.push(...ri.missing);
  for (const [k, l] of Object.entries(ri.limbs)) if (l.pass === false) res.gates.limbs.push({actor: k, gaps: l.gaps});
  const shots = new Map(R.shots.map(s => [s.n, s])), solved = new Set(), T1 = Date.now(); let nDone = 0;
  for (const n of mine) { const sh = shotAt(n / FPS), lt = Math.max(0, +(n / FPS - sh.t0).toFixed(4));
    try {
      if (!solved.has(sh.n)) { solved.add(sh.n); res.shots[sh.id] = await page.evaluate(([s, w, h]) => window.__g5.reelSolve(s, w, h), [sh, W, H]); for (const g of res.shots[sh.id]) for (const x of g.hard ?? []) res.gates.hard.push({shot: sh.id, view: g.view, why: x}); }
      const r = await page.evaluate(([s, t, w, h, g]) => window.__g5.reelFrame(s, t, w, h, {gate: g}), [sh, lt, W, H, n % 5 === 0]);
      writeFileSync(`${out}/F${String(n).padStart(5, '0')}.png`, b64(r.png)); const {png, ...rest} = r; res.frames[n] = {shot: sh.id, ...rest};
      if (r.luma.mean < .03 || r.luma.std < .012) res.gates.black.push({frame: n, shot: sh.id, ...r.luma});
      if (r.clear != null && r.clear < .3) res.gates.hard.push({shot: sh.id, frame: n, why: `camera inside geometry (clearance ${r.clear} < 0.3)`});
      nDone++;
    } catch (e) { res.frames[n] = {shot: sh.id, error: String(e.message ?? e).slice(0, 300)}; res.errors.push(`${sh.id} frame ${n}: ${String(e.message ?? e).slice(0, 250)}`); } }
  res.spf = +((Date.now() - T1) / 1000 / Math.max(1, nDone)).toFixed(2); res.rendered = nDone;
  await browser.close(); server.close?.();
} catch (e) { res.errors.push(String(e.message ?? e).slice(0, 600)); }
const bad = mine.filter(n => !res.frames[n] || res.frames[n].error);
if (bad.length || res.gates.black.length || res.gates.hard.length || res.gates.assets.length || res.gates.limbs.length || res.errors.length) code = 1;
writeFileSync(`${out}/rl-${si}.json`, JSON.stringify({...res, missing: bad.length}, null, 1));
console.log(`shard ${si}/${sn}: frames ${a0}-${a1 - 1}, rendered ${res.rendered ?? 0}, missing ${bad.length}, black ${res.gates.black.length}, hard ${res.gates.hard.length}, assets ${res.gates.assets.length}, limbs ${res.gates.limbs.length}, errors ${res.errors.length}`, res.errors.slice(0, 3).join(' | '));
process.exit(code);
