// scripts/v2/theatre-shard.js — GREEK-4 theatre look-dev frames (engine/fixtures/theatre: real assets only, look5 = one HDRI + one sun + one exposure).
//   node scripts/v2/theatre-shard.js --out renders/theatre --mat                       the 4 stone material candidates on T1's drone-wide camera (640 x 360 each) -> mat-C1..C4.png + mat.json
//   node scripts/v2/theatre-shard.js --out renders/theatre --tiles T1,T6 --pick pick.json   tiles with the picked stone -> T*.png + shard.json (gate per tile, LESSONS 2)
// Needs cast/greek2.json (GREEK-2 recipes) + the Roblox cache (greek2 list) + the CC0 cache (assets/realism.json, theatre_* slots). A missing asset = hard FAIL naming it (LESSONS 4).
import {writeFileSync, readFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {heroCastEntry} from '../../engine/cast5.js';
export const STONES = {C1: 'theatre_limestone', C2: 'city_stone', C3: 'theatre_weathered', C4: 'theatre_marble'};
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; }, has = k => A.includes('--' + k);
const out = arg('out', 'renders/theatre'), tiles = arg('tiles', '').split(',').filter(Boolean), pickFile = arg('pick', null);
const G = JSON.parse(readFileSync('cast/greek2.json', 'utf8')), hero = {...heroCastEntry({HERO: G.HERO}), kit: 'store6', rig: 'r6genuine'};
const need = n => { const a = G.ACTORS.find(x => x.n === n); if (!a?.ok || !a.entry) throw Error(`GREEK-2 actor #${n} ${a?.name ?? ''} ${a?.id ?? ''} not imported (hard FAIL)`); return a.entry; };
const res = {_meta: {mode: has('mat') ? 'mat' : 'tiles', tiles}}, b64 = u => Buffer.from(u.split(',')[1], 'base64');
mkdirSync(out, {recursive: true});
let code = 0;
try {
  const actors = {medusa: need(1), zeus: need(3), folk: [need(7), need(8), need(9)]};   // M1 Medusa (owner), Zeus (owner), townsfolk G247 / G206 / G245 (GREEK-3 remixes do not exist yet: owner 2026-12-09)
  const pick = pickFile ? JSON.parse(readFileSync(pickFile, 'utf8')) : null, stone = has('mat') ? STONES.C1 : (pick?.slot ?? arg('stone', null));
  if (!stone) throw Error('no stone material: --pick pick.json or --stone <slot> (the candidate sheet decides, LESSONS 9)');
  const server = await startServer(process.cwd()), browser = await launch(), page = await browser.newPage({viewport: {width: 960, height: 540}});
  page.on('pageerror', e => (res._pageErrors ??= []).push(String(e.message).slice(0, 300))); page.on('console', m => m.type() === 'error' && (res._console ??= []).push(m.text().slice(0, 200)));
  page.on('response', r => r.status() === 404 && !/favicon/.test(r.url()) && (res._404 ??= []).push(r.url().replace(server.url, '')));
  page.setDefaultTimeout(1800000);
  await page.goto(`${server.url}/engine/fixtures/theatre/index.html`); await page.waitForFunction(() => window.__th, null, {timeout: 900000});
  const t0 = Date.now(), rep = await page.evaluate(s => window.__th.build(s), {hero, actors, stone}); res._build = rep; res._info = await page.evaluate(() => window.__th.info()); res._buildSec = Math.round((Date.now() - t0) / 1000);
  console.log('build', JSON.stringify({errors: rep.errors, materials: rep.materials, crowd: rep.crowd, medusa: rep.medusa, tris: rep.tris, sec: res._buildSec}));
  if (rep.errors?.length) throw Error('asset_loaded FAIL ' + rep.errors.join('; '));
  if (has('mat')) {
    const t1 = await page.evaluate(() => { const r = window.__th.tile('T1', {w: 640, h: 360}); window.__T1 = r.raw; return {gate: r.gate, cam: r.cam, tried: r.tried.length}; }); res.T1cam = t1;
    for (const [k, slot] of Object.entries(STONES)) { try { const id = await page.evaluate(s => window.__th.setStone(s), slot), png = await page.evaluate(() => window.__th.render(window.__T1, 640, 360));
        writeFileSync(`${out}/mat-${k}.png`, b64(png)); res[k] = {slot, id, file: `mat-${k}.png`}; console.log(k, slot, id); }
      catch (e) { res[k] = {slot, error: 'asset_loaded FAIL ' + String(e.message ?? e).slice(0, 300)}; console.log(k, res[k].error); code = 1; } }
  } else {
    let T1raw = null;
    for (const name of tiles) { const t = Date.now(); try {
        const r = await page.evaluate(([n, raw]) => { const o = window.__th.tile(n, n === 'T1' ? {w: 1920, h: 1080} : n === 'T6' ? {cam: raw} : {}); return {png: o.png, gate: o.gate, cam: o.cam, raw: o.raw ?? null, tried: o.tried}; }, [name, T1raw]);
        if (name === 'T1') T1raw = r.raw;
        if (name === 'T6' && !T1raw) throw Error('T6 needs T1 in the same shard');
        writeFileSync(`${out}/${name}.png`, b64(r.png)); res[name] = {file: `${name}.png`, gate: r.gate, cam: r.cam, tried: r.tried, sec: Math.round((Date.now() - t) / 1000)};
        console.log(name, r.gate.pass ? 'GATE PASS' : 'GATE FAIL', JSON.stringify({covered: r.gate.covered, unocc: r.gate.unoccluded, clear: r.gate.clearance, cam: r.cam.label, tried: Array.isArray(r.tried) ? r.tried.length : r.tried, sec: res[name].sec}));
        if (!r.gate.pass) code = 1;
      } catch (e) { res[name] = {error: String(e.message ?? e).slice(0, 500)}; console.log(name, 'ERROR', res[name].error); code = 1; } }
  }
  await browser.close(); server.close?.();
} catch (e) { res._error = String(e.message ?? e).slice(0, 600); console.log('ERROR', res._error); code = 1; }
writeFileSync(`${out}/shard.json`, JSON.stringify(res, null, 1));
process.exit(code);
