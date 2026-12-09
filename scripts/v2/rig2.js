// scripts/v2/rig2.js — RIG-2 look-dev renders (THE LAST FLOOR; engine/fixtures/lastfloor/rig2.html, farm request word `rig2`): the 15 tiles T1–T15 at 540 × 960
// + the per-tile gates (visibility, clearance, whole-in-frame, the T15 shadow share, the T13/T14 fog gate) + D.png = the RIG-1 hero port (diagnostic, part 0)
// + the fixture's asset report (CC0 slots, hero Roblox items, giant GLB). Missing assets are errors naming the id; their tiles are skipped, never faked.
//   node scripts/v2/rig2.js [--out renders/rig2] [--json review/last-floor/rig2-gates.json] [--only T1,T6] [--w 540 --h 960]
// then: python3 scripts/v2/rig2-sheet.py (sheet ≤ 1600 px + lookmetrics per tile + the gate verdicts)
import {writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/rig2'), JSON_OUT = arg('--json', 'review/last-floor/rig2-gates.json'), ONLY = arg('--only', null), W = +arg('--w', 540), H = +arg('--h', 960);
mkdirSync(OUT, {recursive: true}); mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), rep = {tiles: [], errors: []};
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), perr = []; page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
  page.on('response', r => r.status() >= 400 && perr.push(`${r.status()} ${r.url().replace(server.url, '')}`));
  const t0 = Date.now(); await page.goto(`${server.url}/engine/fixtures/lastfloor/rig2.html${process.env.RIG2_DEV ? "?dev=1" + (process.env.RIG2_DEV.length > 1 ? "&" + process.env.RIG2_DEV : "") : ""}`);
  await page.waitForFunction(() => window.__rig2?.ready || null, null, {timeout: 600000}).catch(e => { console.error(perr.join('\n')); throw e; });
  rep.loadSeconds = (Date.now() - t0) / 1000; Object.assign(rep, await page.evaluate(() => ({info: window.__rig2.info, fixtureErrors: window.__rig2.errors, titles: window.__rig2.titles})));
  console.log('info', JSON.stringify(rep.info)); for (const e of rep.fixtureErrors) console.log('FAIL asset:', e);
  for (const id of await page.evaluate(() => window.__rig2.tiles)) { if (ONLY && !ONLY.split(',').includes(id)) continue;
    const r = await page.evaluate(([id, w, h]) => { try { return window.__rig2.render(id, w, h); } catch (e) { return {id, error: e.message + ' ' + (e.stack ?? '').split('\n')[1]}; } }, [id, W, H]);
    if (r.png) { writeFileSync(`${OUT}/${id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
    rep.tiles.push(r); console.log(id, r.error ? 'ERROR ' + r.error : r.skipped ? 'SKIPPED ' + r.skipped : (r.gate.pass ? 'gate PASS ' : 'gate FAIL ') + JSON.stringify({gate: r.gate, extra: r.extra})); }
  if (!ONLY || ONLY.split(',').includes('D')) { const png = await page.evaluate(([w, h]) => window.__rig2.renderPort(w, h), [W, H]); if (png) { writeFileSync(`${OUT}/D.png`, Buffer.from(png.split(',')[1], 'base64')); console.log('D (RIG-1 hero port, diagnostic) rendered'); } }
  rep.errors = perr.slice(0, 20);
} finally { await browser.close(); await server.close(); }
rep.rendered = rep.tiles.filter(t => !t.error && !t.skipped).length; rep.gatesPass = rep.tiles.filter(t => t.gate?.pass).length;
writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); console.log('rendered', rep.rendered, 'of', rep.tiles.length, 'gates pass', rep.gatesPass);
process.exit(rep.rendered ? 0 : 1);
