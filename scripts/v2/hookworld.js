// scripts/v2/hookworld.js — HOOK-WORLD look-dev renders (THE LAST FLOOR; engine/fixtures/lastfloor/hookworld.html, farm request word `hookworld`): tiles W1–W9 at 540 × 960
// + the per-tile gates (visibility, clearance, whole-in-frame, the ladder-wide stalk width + hero height, the town reads small, K-CLOUD clearance + white-out, the shot-kit solve)
// + the fixture's asset report (CC0 slots, hero Roblox items, giant GLB). Missing assets are errors naming the id; their tiles are skipped, never faked.
//   node scripts/v2/hookworld.js [--set hw2] [--out renders/hookworld] [--json review/last-floor/hookworld-gates.json] [--only W1,W7] [--w 540 --h 960] (town ids from data/roblox.json `towns`; HW_DEV=1: local smoke test)
// then: python3 scripts/v2/hookworld-sheet.py (sheet ≤ 1600 px + lookmetrics per tile as a GUIDE + the gate verdicts)
import {writeFileSync, mkdirSync, readFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/hookworld'), JSON_OUT = arg('--json', 'review/last-floor/hookworld-gates.json'), ONLY = arg('--only', null), W = +arg('--w', 540), H = +arg('--h', 960);
const SET = arg('--set', null);   // --set hw2 = HOOK-WORLD-2 (tiles H1–H6: the five scale rules; the owner's town W1 = the first `towns` entry only); --set hw3 = HOOK-WORLD-3 (R1a–R1c, R1n, R3a, R3b)
const TOWN_LIST = JSON.parse(readFileSync('data/roblox.json', 'utf8')).towns.filter(t => t.use).map(t => t.id);
const TOWNS = process.env.HW_TOWNS ?? (SET === 'hw2' || SET === 'hw3' ? String(TOWN_LIST[0]) : TOWN_LIST.join(','));
mkdirSync(OUT, {recursive: true}); mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), rep = {tiles: [], errors: []};
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), perr = []; page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
  page.on('response', r => r.status() >= 400 && perr.push(`${r.status()} ${r.url().replace(server.url, '')}`));
  const t0 = Date.now(); await page.goto(`${server.url}/engine/fixtures/lastfloor/hookworld.html?towns=${TOWNS}${SET ? '&set=' + SET : ''}${process.env.HW_DEV ? "&dev=1" + (process.env.HW_DEV.length > 1 ? "&" + process.env.HW_DEV : "") : ""}`);
  await page.waitForFunction(() => window.__hookworld?.ready || null, null, {timeout: 1200000}).catch(e => { console.error(perr.join('\n')); throw e; });
  rep.loadSeconds = (Date.now() - t0) / 1000; Object.assign(rep, await page.evaluate(() => ({info: window.__hookworld.info, fixtureErrors: window.__hookworld.errors, titles: window.__hookworld.titles})));
  console.log('info', JSON.stringify(rep.info)); for (const e of rep.fixtureErrors) console.log('FAIL asset:', e);
  for (const id of await page.evaluate(() => window.__hookworld.tiles)) { if (ONLY && !ONLY.split(',').includes(id)) continue;
    const ts = Date.now(), r = await page.evaluate(([id, w, h]) => { try { return window.__hookworld.render(id, w, h); } catch (e) { return {id, error: e.message + ' ' + (e.stack ?? '').split('\n')[1]}; } }, [id, W, H]);
    r.seconds = (Date.now() - ts) / 1000; if (r.png) { writeFileSync(`${OUT}/${id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
    rep.tiles.push(r); console.log(id, r.error ? 'ERROR ' + r.error : r.skipped ? 'SKIPPED ' + r.skipped : (r.gate.pass ? 'gate PASS ' : 'gate FAIL ') + JSON.stringify({gate: r.gate, extra: r.extra})); }
  rep.errors = perr.slice(0, 20);
} finally { await browser.close(); await server.close(); }
rep.rendered = rep.tiles.filter(t => !t.error && !t.skipped).length; rep.gatesPass = rep.tiles.filter(t => t.gate?.pass).length;
writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); console.log('rendered', rep.rendered, 'of', rep.tiles.length, 'gates pass', rep.gatesPass);
process.exit(rep.rendered ? 0 : 1);
