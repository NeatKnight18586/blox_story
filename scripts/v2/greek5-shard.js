// scripts/v2/greek5-shard.js — GREEK-5 set tiles (engine/fixtures/greek5: AG agora + HO house + the theatre with the review fixes; real assets only, look5 = one HDRI + one sun + one exposure).
//   node scripts/v2/greek5-shard.js --out renders/greek5 --tiles AG1,AG2   tiles -> <TILE>[abc].png + shard.json (gate per tile, LESSONS 2)
// Needs cast/greek2.json + cast/greek3.json + the Roblox cache + the CC0 caches (renders/cache/assets + renders/cache/theatre). A missing asset = hard FAIL naming it (LESSONS 4).
import {writeFileSync, readFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {heroCastEntry} from '../../engine/cast5.js';
import {crowdMix} from '../../engine/castvariants.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/greek5'), tiles = arg('tiles', '').split(',').filter(Boolean);
const res = {_meta: {tiles}}, b64 = u => Buffer.from(u.split(',')[1], 'base64');
mkdirSync(out, {recursive: true});
let code = 0;
try {
  const G2 = JSON.parse(readFileSync('cast/greek2.json', 'utf8')), G3 = JSON.parse(readFileSync('cast/greek3.json', 'utf8'));
  const t3 = k => { const t = G3.TILES.find(x => x.key === k); if (!t?.ok || !t.entry) throw Error(`GREEK-3 tile ${k} ${t?.label ?? ''} not imported (hard FAIL): ${t?.why ?? 'missing'}`); return t; };
  const hero = {...heroCastEntry({HERO: G2.HERO}), kit: 'store6', rig: 'r6genuine'}, folk = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'].map(k => t3(k).entry), mix = crowdMix(folk), pet = G3.TILES.find(x => x.key === 'PET'), v = k => { const x = mix.variants.find(y => y.key === k); if (!x) throw Error('crowd variant ' + k); return x.entry; };
  const spec = {hero, mae: t3('MA').entry, mom: t3('OA').entry, teacher: v('T4'), kids: ['K2', 'K3', 'K5', 'K6'].map(v), folk: ['T1', 'T2', 'T3', 'T5'].map(v), mix: {variants: mix.variants.map(x => ({entry: x.entry, scale: x.scale, kid: x.kid, young: x.young, key: x.key})), bushy: mix.bushy, youngShare: mix.youngShare},
    actors: {medusa: t3('MED2').entry}, pet: {id: pet?.id ?? 100153507472972, longest: pet?.longest ?? 2.3}, temple: {id: 2858677739, height: 14}};   // G346 Athenian Temple (store 2858677739, prop digest) = the 2nd backdrop temple
  const server = await startServer(process.cwd()), browser = await launch(), page = await browser.newPage({viewport: {width: 960, height: 540}});
  page.on('pageerror', e => (res._pageErrors ??= []).push(String(e.message).slice(0, 300))); page.on('console', m => m.type() === 'error' && (res._console ??= []).push(m.text().slice(0, 200)));
  page.on('response', r => r.status() === 404 && !/favicon/.test(r.url()) && (res._404 ??= []).push(r.url().replace(server.url, '')));
  page.setDefaultTimeout(1800000);
  await page.goto(`${server.url}/engine/fixtures/greek5/index.html`); await page.waitForFunction(() => window.__g5, null, {timeout: 900000});
  const t0 = Date.now(), rep = await page.evaluate(s => window.__g5.build(s), spec); res._build = rep; res._info = await page.evaluate(() => window.__g5.info()); res._buildSec = Math.round((Date.now() - t0) / 1000);
  console.log('build', JSON.stringify({errors: rep.errors, materials: rep.materials, env: res._info.env, agora: rep.agora, house: rep.house, temple: rep.temple, templeNote: rep.templeNote, crowd: rep.crowd, medusa: rep.medusa, pet: rep.pet, store: rep.store, tris: rep.tris, sec: res._buildSec}));
  if (rep.errors?.length) throw Error('asset_loaded FAIL ' + rep.errors.join('; '));
  for (const name of tiles) { const t = Date.now(); try {
      const r = await page.evaluate(n => { const o = window.__g5.tile(n); return {png: o.png ?? null, pngs: o.pngs ?? null, states: o.states ?? null, gate: o.gate, cam: o.cam, tried: o.tried}; }, name);
      if (r.pngs) r.pngs.forEach((u, i) => writeFileSync(`${out}/${name}${'abc'[i]}.png`, b64(u))); else writeFileSync(`${out}/${name}.png`, b64(r.png));
      res[name] = {file: r.pngs ? null : `${name}.png`, files: r.pngs ? r.pngs.map((_, i) => `${name}${'abc'[i]}.png`) : null, states: r.states, gate: r.gate, cam: r.cam, tried: r.tried, sec: Math.round((Date.now() - t) / 1000)};
      console.log(name, r.gate.pass ? 'GATE PASS' : 'GATE FAIL', JSON.stringify({covered: r.gate.covered, unocc: r.gate.unoccluded, clear: r.gate.clearance, px: r.gate.pixels, cam: r.cam.label, tried: r.tried.length, sec: res[name].sec}));
      if (!r.gate.pass) code = 1;
    } catch (e) { res[name] = {error: String(e.message ?? e).slice(0, 500)}; console.log(name, 'ERROR', res[name].error); code = 1; } }
  await browser.close(); server.close?.();
} catch (e) { res._error = String(e.message ?? e).slice(0, 600); console.log('ERROR', res._error); code = 1; }
writeFileSync(`${out}/shard.json`, JSON.stringify(res, null, 1));
process.exit(code);
