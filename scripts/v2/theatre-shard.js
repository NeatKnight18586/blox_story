// scripts/v2/theatre-shard.js — GREEK-4 theatre look-dev frames (engine/fixtures/theatre: real assets only, look5 = one HDRI + one sun + one exposure).
//   node scripts/v2/theatre-shard.js --out renders/theatre/H1-t16 --hdri H1 --tiles T1,T6   tiles under HDRI candidate H1 -> T*.png + shard.json (gate per tile, LESSONS 2)
// Stone = C2 city_stone (owner pick, fix round). Needs cast/greek2.json + the Roblox cache + the CC0 caches (renders/cache/assets + renders/cache/theatre from
// scripts/v2/theatre-cc0.py: 3 warm HDRIs, grass, wood). A missing asset = hard FAIL naming it (LESSONS 4).
import {writeFileSync, readFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {heroCastEntry} from '../../engine/cast5.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; }, has = k => A.includes('--' + k);
const out = arg('out', 'renders/theatre'), tiles = arg('tiles', '').split(',').filter(Boolean), hdri = arg('hdri', 'H1');
const G = JSON.parse(readFileSync('cast/greek2.json', 'utf8')), hero = {...heroCastEntry({HERO: G.HERO}), kit: 'store6', rig: 'r6genuine'};
const need = n => { const a = G.ACTORS.find(x => x.n === n); if (!a?.ok || !a.entry) throw Error(`GREEK-2 actor #${n} ${a?.name ?? ''} ${a?.id ?? ''} not imported (hard FAIL)`); return a.entry; };
const res = {_meta: {hdri, tiles}}, b64 = u => Buffer.from(u.split(',')[1], 'base64');
mkdirSync(out, {recursive: true});
let code = 0;
try {
  const G3 = JSON.parse(readFileSync('cast/greek3.json', 'utf8')), t3 = k => { const t = G3.TILES.find(x => x.key === k); if (!t?.ok || !t.entry) throw Error(`GREEK-3 tile ${k} ${t?.label ?? ''} not imported (hard FAIL): ${t?.why ?? 'missing'}`); return t.entry; };
  const actors = {medusa: t3('MED2'), zeus: need(3), folk: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'].map(t3)};   // Medusa = GREEK-3 MED2 (2.5x), Zeus (owner), crowd = the 6 GREEK-3 townsfolk   // M1 Medusa (owner), Zeus (owner), townsfolk G247 / G206 / G245 (GREEK-3 remixes do not exist yet: owner 2026-12-09)
  const server = await startServer(process.cwd()), browser = await launch(), page = await browser.newPage({viewport: {width: 960, height: 540}});
  page.on('pageerror', e => (res._pageErrors ??= []).push(String(e.message).slice(0, 300))); page.on('console', m => m.type() === 'error' && (res._console ??= []).push(m.text().slice(0, 200)));
  page.on('response', r => r.status() === 404 && !/favicon/.test(r.url()) && (res._404 ??= []).push(r.url().replace(server.url, '')));
  page.setDefaultTimeout(1800000);
  await page.goto(`${server.url}/engine/fixtures/theatre/index.html?hdri=${hdri}`); await page.waitForFunction(() => window.__th, null, {timeout: 900000});
  const t0 = Date.now(), rep = await page.evaluate(s => window.__th.build(s), {hero, actors}); res._build = rep; res._info = await page.evaluate(() => window.__th.info()); res._buildSec = Math.round((Date.now() - t0) / 1000);
  console.log('build', JSON.stringify({errors: rep.errors, materials: rep.materials, env: res._info.env, sundial: rep.sundial, statues: rep.statueCheck, trees: rep.trees, medusa: rep.medusa, tris: rep.tris, sec: res._buildSec}));
  if (rep.errors?.length) throw Error('asset_loaded FAIL ' + rep.errors.join('; '));
  {
    let T1raw = null;
    for (const name of tiles) { const t = Date.now(); try {
        const r = await page.evaluate(([n, raw]) => { const o = window.__th.tile(n, n === 'T1' ? {w: 1920, h: 1080} : n === 'T6' ? {cam: raw} : {}); return {png: o.png, pngs: o.pngs ?? null, states: o.states ?? null, gate: o.gate, cam: o.cam, raw: o.raw ?? null, tried: o.tried}; }, [name, T1raw]);
        if (name === 'T1') T1raw = r.raw;
        if (name === 'T6' && !T1raw) throw Error('T6 needs T1 in the same shard');
        if (r.pngs) r.pngs.forEach((u, i) => writeFileSync(`${out}/${name}${'abc'[i]}.png`, b64(u))); else writeFileSync(`${out}/${name}.png`, b64(r.png));
        res[name] = {file: r.pngs ? null : `${name}.png`, files: r.pngs ? r.pngs.map((_, i) => `${name}${'abc'[i]}.png`) : null, states: r.states, gate: r.gate, cam: r.cam, tried: r.tried, sec: Math.round((Date.now() - t) / 1000)};
        console.log(name, r.gate.pass ? 'GATE PASS' : 'GATE FAIL', JSON.stringify({covered: r.gate.covered, unocc: r.gate.unoccluded, clear: r.gate.clearance, cam: r.cam.label, tried: Array.isArray(r.tried) ? r.tried.length : r.tried, sec: res[name].sec}));
        if (!r.gate.pass) code = 1;
      } catch (e) { res[name] = {error: String(e.message ?? e).slice(0, 500)}; console.log(name, 'ERROR', res[name].error); code = 1; } }
  }
  await browser.close(); server.close?.();
} catch (e) { res._error = String(e.message ?? e).slice(0, 600); console.log('ERROR', res._error); code = 1; }
writeFileSync(`${out}/shard.json`, JSON.stringify(res, null, 1));
process.exit(code);
