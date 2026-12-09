// scripts/v2/rig1.js — RIG-1 look-dev renders (THE LAST FLOOR; engine/fixtures/lastfloor/, farm request word `rig1`): the 14 tiles T1–T14 at 540 × 960
// + the per-tile gates (visibility: coverage + ≥ 90 % unoccluded, camera clearance ≥ 2 studs, the whole-hero frame check, the T14 shadow share)
// + the fixture's asset report (CC0 slots, hero Roblox items, giant GLB). Missing assets are errors naming the id; their tiles are skipped, never faked.
//   node scripts/v2/rig1.js [--out renders/rig1] [--json review/last-floor/rig1-gates.json] [--only T1,T6] [--w 540 --h 960]
// then: python3 scripts/v2/rig1-sheet.py (sheet ≤ 1600 px + lookmetrics per tile + the gate verdicts)
import {writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/rig1'), JSON_OUT = arg('--json', 'review/last-floor/rig1-gates.json'), ONLY = arg('--only', null), W = +arg('--w', 540), H = +arg('--h', 960);
mkdirSync(OUT, {recursive: true}); mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), rep = {tiles: [], errors: []};
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), perr = []; page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
  page.on('response', r => r.status() >= 400 && perr.push(`${r.status()} ${r.url().replace(server.url, '')}`));
  const t0 = Date.now(); await page.goto(`${server.url}/engine/fixtures/lastfloor/index.html`);
  await page.waitForFunction(() => window.__rig1?.ready || null, null, {timeout: 600000}).catch(e => { console.error(perr.join('\n')); throw e; });
  rep.loadSeconds = (Date.now() - t0) / 1000; Object.assign(rep, await page.evaluate(() => ({info: window.__rig1.info, fixtureErrors: window.__rig1.errors, titles: window.__rig1.titles})));
  console.log('info', JSON.stringify(rep.info)); for (const e of rep.fixtureErrors) console.log('FAIL asset:', e);
  for (const id of await page.evaluate(() => window.__rig1.tiles)) { if (ONLY && !ONLY.split(',').includes(id)) continue;
    const r = await page.evaluate(([id, w, h]) => { try { return window.__rig1.render(id, w, h); } catch (e) { return {id, error: e.message + ' ' + (e.stack ?? '').split('\n')[1]}; } }, [id, W, H]);
    if (r.png) { writeFileSync(`${OUT}/${id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
    rep.tiles.push(r); console.log(id, r.error ? 'ERROR ' + r.error : r.skipped ? 'SKIPPED ' + r.skipped : (r.gate.pass ? 'gate PASS ' : 'gate FAIL ') + JSON.stringify({gate: r.gate, extra: r.extra})); }
  rep.errors = perr.slice(0, 20);
} finally { await browser.close(); await server.close(); }
rep.rendered = rep.tiles.filter(t => !t.error && !t.skipped).length; rep.gatesPass = rep.tiles.filter(t => t.gate?.pass).length;
writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); console.log('rendered', rep.rendered, 'of', rep.tiles.length, 'gates pass', rep.gatesPass);
process.exit(rep.rendered ? 0 : 1);
