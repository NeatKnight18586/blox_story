// scripts/v2/lf-sets2.js — W-SETS 2 look-dev frames (THE LAST FLOOR; stories/last-floor/PROMPT-SETS2.md), rendered THROUGH the hook-world page
// (engine/fixtures/lastfloor/hookworld.html?set=sets&w2=1: the same world, sun, HDRI, exposure and gates as the approved hook; engine/fixtures/lastfloor/sets2.js).
// The candidates come from the W-SETS 2 shortlist (scripts/v2/lf-sets2-pick.py → --cands JSON {tiers: {mist: [{id}, …], …}}); nothing is pinned (LESSONS 19).
//   node scripts/v2/lf-sets2.js --cands renders/lfsets2prep/sets2-candidates.json --shard mist|rain|white|gold|ladder|tilt [--out renders/lfsets2] [--w 540 --h 960]
// Shards: <tier> = <TIER>_W<k> (drone wide per candidate; MIST: one wide of the set built from the family) + <TIER>_G (group view); ladder = LADDER_MIST/RAIN/WHITE/GOLD;
// tilt = TILT_0 / TILT_8 / TILT_B. Missing assets = FAIL naming the id.
import {writeFileSync, mkdirSync, readFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHARD = arg('--shard', 'mist'), OUT = arg('--out', 'renders/lfsets2'), JSON_OUT = arg('--json', OUT + `/raw-${SHARD}.json`), W = +arg('--w', 540), H = +arg('--h', 960);
const C = JSON.parse(readFileSync(arg('--cands', 'renders/lfsets2prep/sets2-candidates.json'), 'utf8')), HS = JSON.parse(readFileSync('stories/last-floor/hook-shots.json', 'utf8'));
const TOWN = String(JSON.parse(readFileSync('data/roblox.json', 'utf8')).towns.filter(t => t.use)[0].id), NAMES = {mist: 'MIST', rain: 'RAIN', white: 'WHITE', gold: 'GOLD'};
mkdirSync(OUT, {recursive: true});
const sets = Object.keys(NAMES).map(t => `${t}:${(C.tiers?.[t] ?? []).map(c => c.id).join(',')}`).join(';');
const ids = process.env.IDS ? process.env.IDS.split(',') : SHARD === 'tilt' ? ['TILT_0', 'TILT_8', 'TILT_B'] : SHARD === 'ladder' ? Object.values(NAMES).map(n => 'LADDER_' + n)
  : SHARD === 'mist' ? ['MIST_W1', 'MIST_G'] : [...(C.tiers?.[SHARD] ?? []).map((_, k) => `${NAMES[SHARD]}_W${k + 1}`), `${NAMES[SHARD]}_G`];
const Q = (HS.pages?.['3'] ?? '').replace(/&cshadow=1/, '');   // the row-3 page's look (haze lastfloor3k2, green4 ground, the far land); no volume-deck shadow proxies (the islands cast their own)
const server = await startServer(process.cwd()), browser = await launch(), rep = {shard: SHARD, query: null, tiles: [], errors: [], cands: C.tiers ?? {}};
try { const page = await browser.newPage({viewport: {width: 360, height: 640}}), perr = []; page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
  page.on('response', r => r.status() >= 400 && perr.push(`${r.status()} ${r.url().replace(server.url, '')}`));
  rep.query = `set=sets&w2=1&towns=${TOWN}&sets=${sets}${Q}${process.env.HW_DEV ? '&dev=1' + (process.env.HW_Q ?? '') : ''}`; const t0 = Date.now();
  await page.goto(`${server.url}/engine/fixtures/lastfloor/hookworld.html?${rep.query}`);
  await page.waitForFunction(() => window.__hookworld?.ready || null, null, {timeout: 1500000}).catch(e => { console.error(perr.join('\n')); throw e; });
  Object.assign(rep, {loadSeconds: (Date.now() - t0) / 1000, ...(await page.evaluate(() => ({info: window.__hookworld.info, fixtureErrors: window.__hookworld.errors, tilesOnPage: window.__hookworld.tiles})))});
  console.log('info', JSON.stringify(rep.info?.sets ?? {}).slice(0, 1200)); for (const e of rep.fixtureErrors) console.log('FAIL asset:', e);
  for (const id of ids) { const ts = Date.now(), r = await page.evaluate(([id, w, h]) => { try { return window.__hookworld.tiles.includes(id) ? window.__hookworld.render(id, w, h) : {id, skipped: 'no such tile (candidate missing)'}; } catch (e) { return {id, error: e.message + ' ' + (e.stack ?? '').split('\n')[1]}; } }, [id, W, H]);
    r.seconds = (Date.now() - ts) / 1000; if (r.png) { writeFileSync(`${OUT}/${id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
    rep.tiles.push(r); console.log(id, r.error ? 'ERROR ' + r.error : r.skipped ? 'SKIPPED ' + r.skipped : (r.gate.pass ? 'gate PASS ' : 'gate FAIL ') + JSON.stringify({gate: r.gate, extra: r.extra}).slice(0, 3000)); }
  rep.errors.push(...perr.slice(0, 30)); await page.close();
} finally { await browser.close(); await server.close(); }
rep.rendered = rep.tiles.filter(t => !t.error && !t.skipped).length; rep.gatesPass = rep.tiles.filter(t => t.gate?.pass).length;
writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); console.log('rendered', rep.rendered, 'of', rep.tiles.length, 'gates pass', rep.gatesPass);
process.exit(rep.rendered ? 0 : 1);
