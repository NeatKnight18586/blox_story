// scripts/v2/ywa-previs-shard.js — YWA-PREVIS-1 HOOK previs, one shard: the rows of stories/you-win-again/hook.json rendered through engine/fixtures/greek5 (real assets, look5) with the SHOT KIT camera (9:16).
//   node scripts/v2/ywa-previs-shard.js --out renders/ywa --rows 1,2,3 [--only 1a,2a] [--w 540 --h 960] [--local]
// Writes R<row><variant>.png + shard.json {id: {row, variant, gate, fails, sol, cam, heights, faces, ...}}. --local = plain-colour dummy actors (greek5 ?local=1): a LOCAL FRAMING loop only, never a farm sheet.
// Needs cast/greek2.json + cast/greek3.json + the Roblox cache + the CC0 caches (renders/cache/assets + renders/cache/theatre). A missing asset = hard FAIL naming it (LESSONS 4).
import {writeFileSync, readFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {heroCastEntry} from '../../engine/cast5.js';
import {crowdMix} from '../../engine/castvariants.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; }, LOCAL = A.includes('--local');
const out = arg('out', 'renders/ywa'), rows = arg('rows', '').split(',').filter(Boolean).map(Number), only = arg('only', '').split(',').filter(Boolean), W = +arg('w', 540), H = +arg('h', 960);
const res = {_meta: {rows, only, local: LOCAL, w: W, h: H}}, b64 = u => Buffer.from(u.split(',')[1], 'base64');
mkdirSync(out, {recursive: true});
let code = 0;
try {
  const hook = JSON.parse(readFileSync('stories/you-win-again/hook.json', 'utf8')), G2 = JSON.parse(readFileSync('cast/greek2.json', 'utf8')), G3 = JSON.parse(readFileSync('cast/greek3.json', 'utf8'));
  const t3 = k => { const t = G3.TILES.find(x => x.key === k); if (!t?.ok || !t.entry) throw Error(`GREEK-3 tile ${k} ${t?.label ?? ''} not imported (hard FAIL): ${t?.why ?? 'missing'}`); return t; };
  const hero = {...heroCastEntry({HERO: G2.HERO}), kit: 'store6', rig: 'r6genuine'}, folk = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'].map(k => t3(k).entry), mix = crowdMix(folk), pet = G3.TILES.find(x => x.key === 'PET'), v = k => { const x = mix.variants.find(y => y.key === k); if (!x) throw Error('crowd variant ' + k); return x.entry; };
  const zeus = G3.TILES.find(x => x.key === 'ZEUS'); if (!zeus?.ok || !zeus.entry) throw Error('GREEK-3 tile ZEUS not imported (hard FAIL)');
  const mino = G3.TILES.find(x => x.key === 'MINO'); if (!mino?.ok || !mino.id) throw Error('GREEK-3 tile MINO not imported (hard FAIL)');
  const spec = {hero, mae: t3('MA').entry, mom: t3('OA').entry, teacher: v('T4'), kids: ['K2', 'K3', 'K5', 'K6'].map(v), folk: ['T1', 'T2', 'T3', 'T5'].map(v), mix: {variants: mix.variants.map(x => ({entry: x.entry, scale: x.scale, kid: x.kid, young: x.young, key: x.key})), bushy: mix.bushy, youngShare: mix.youngShare},
    actors: {medusa: t3('MED2').entry}, pet: {id: pet?.id ?? 100153507472972, longest: pet?.longest ?? 2.3}, temple: LOCAL ? undefined : {id: 2858677739, height: 14},
    previs: {hook, zeus: zeus.entry, zeusScale: 1.2, jar: {id: 73534949077766, hgt: 2.6}, mino: {id: mino.id, height: 8.5}}};
  const server = await startServer(process.cwd()), browser = await launch(), page = await browser.newPage({viewport: {width: W, height: H}});
  page.on('pageerror', e => (res._pageErrors ??= []).push(String(e.message).slice(0, 300))); page.on('console', m => m.type() === 'error' && (res._console ??= []).push(m.text().slice(0, 200)));
  page.on('response', r => r.status() === 404 && !/favicon/.test(r.url()) && (res._404 ??= []).push(r.url().replace(server.url, '')));
  page.setDefaultTimeout(1800000);
  await page.goto(`${server.url}/engine/fixtures/greek5/index.html${LOCAL ? '?local=1' : ''}`); await page.waitForFunction(() => window.__g5, null, {timeout: 900000});
  const t0 = Date.now(), rep = await page.evaluate(s => window.__g5.build(s), spec); res._build = rep; res._info = await page.evaluate(() => window.__g5.info()); res._buildSec = Math.round((Date.now() - t0) / 1000);
  console.log('build', JSON.stringify({errors: rep.errors, materials: rep.materials, env: res._info.env, previs: rep.previs, axe: rep.axe, store: rep.store?.missing, medusa: rep.medusa, tris: rep.tris, sec: res._buildSec}));
  if (rep.errors?.length) throw Error('asset_loaded FAIL ' + rep.errors.join('; '));
  if (!LOCAL && rep.store?.missing?.length) throw Error('store props missing (hard FAIL): ' + rep.store.missing.join('; '));
  for (const r of hook.rows) { if (rows.length && !rows.includes(r.row)) continue;
    for (const vv of r.variants) { const id = `${r.row}${vv.k}`; if (only.length && !only.includes(id)) continue; const t = Date.now();
      try { const o = await page.evaluate(([n, k, w, h]) => window.__g5.previs(n, k, {w, h}), [r.row, vv.k, W, H]); const name = `R${String(r.row).padStart(2, '0')}${vv.k}`;
        if (o.png) writeFileSync(`${out}/${name}.png`, b64(o.png)); const {png, ...rest} = o; res[id] = {file: o.png ? `${name}.png` : null, ...rest, sec: Math.round((Date.now() - t) / 1000)};
        console.log(id, o.pass ? 'GATE PASS' : 'GATE FAIL', JSON.stringify({fails: o.fails, cam: o.cam?.label, covered: o.gate?.covered, clear: o.gate?.clearance, heights: o.heights, sun: o.sunAngle, slide: o.sol?.slide, sec: res[id].sec}).slice(0, 700)); if (!o.pass) code = 1;
      } catch (e) { res[id] = {error: String(e.message ?? e).slice(0, 500)}; console.log(id, 'ERROR', res[id].error); code = 1; } } }
  await browser.close(); server.close?.();
} catch (e) { res._error = String(e.message ?? e).slice(0, 600); console.log('ERROR', res._error); code = 1; }
writeFileSync(`${out}/shard.json`, JSON.stringify(res, null, 1));
process.exit(code);
