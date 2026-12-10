// scripts/v2/rig3c.js — RIG-3c hair-pass renders (THE LAST FLOOR; engine/fixtures/lastfloor/rig3c.html, farm request word `rig3c`): H1–H5, H7, H8 and the H6
// head-turn strip (H6a–H6f) at 540 × 960 + per-tile gates; then the SHARD check: H6d rendered ALONE in a fresh page must match H6d from the run (max channel
// diff ≤ 2/255, LESSONS 10), and the SPRING gate: the beard tip swing in the turn ≤ 8° (and it moves at all). Missing assets are errors naming the id.
//   node scripts/v2/rig3c.js [--out renders/rig3c] [--json review/last-floor/rig3c-gates.json] [--only H1,H6d] [--w 540 --h 960]   (RIG3C_DEV=1: local smoke test)
// then: python3 scripts/v2/rig3c-sheet.py (sheet ≤ 1600 px, RIG-3b F1 alongside as "before", lookmetrics per tile as a GUIDE + the gate verdicts)
import {writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/rig3c'), JSON_OUT = arg('--json', 'review/last-floor/rig3c-gates.json'), ONLY = arg('--only', null), W = +arg('--w', 540), H = +arg('--h', 960);
// (opt-in, RIG-3d) --giant v3d: the fixture's GIANT_V3D (the tiny fix); --shard: run the shard check even with --only (it needs H6d in the list)
const GQ = arg('--giant', null), SHARD = process.argv.includes('--shard');
mkdirSync(OUT, {recursive: true}); mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), rep = {tiles: [], errors: []};
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), perr = []; page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
  page.on('response', r => r.status() >= 400 && perr.push(`${r.status()} ${r.url().replace(server.url, '')}`));
  const t0 = Date.now(); const QS = [process.env.RIG3C_DEV ? "dev=1" + (process.env.RIG3C_DEV.length > 1 ? "&" + process.env.RIG3C_DEV : "") : "", GQ ? "giant=" + GQ : ""].filter(Boolean).join("&");
  await page.goto(`${server.url}/engine/fixtures/lastfloor/rig3c.html${QS ? "?" + QS : ""}`);
  await page.waitForFunction(() => window.__rig3c?.ready || null, null, {timeout: 600000}).catch(e => { console.error(perr.join('\n')); throw e; });
  rep.loadSeconds = (Date.now() - t0) / 1000; Object.assign(rep, await page.evaluate(() => ({info: window.__rig3c.info, fixtureErrors: window.__rig3c.errors, titles: window.__rig3c.titles})));
  console.log('info', JSON.stringify(rep.info)); for (const e of rep.fixtureErrors) console.log('FAIL asset:', e);
  for (const id of await page.evaluate(() => window.__rig3c.tiles)) { if (ONLY && !ONLY.split(',').includes(id)) continue;
    const r = await page.evaluate(([id, w, h]) => { try { return window.__rig3c.render(id, w, h); } catch (e) { return {id, error: e.message + ' ' + (e.stack ?? '').split('\n')[1]}; } }, [id, W, H]);
    if (r.png) { writeFileSync(`${OUT}/${id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
    rep.tiles.push(r); console.log(id, r.error ? 'ERROR ' + r.error : r.skipped ? 'SKIPPED ' + r.skipped : (r.gate.pass ? 'gate PASS ' : 'gate FAIL ') + JSON.stringify({gate: r.gate, extra: r.extra})); }
  // the SHARD check: H6d alone in a fresh page (nothing rendered before it) vs H6d inside the run
  const inRun = rep.tiles.find(t => t.id === 'H6d' && !t.error && !t.skipped);
  if (inRun && (!ONLY || SHARD)) { const p2 = await browser.newPage({viewport: {width: 360, height: 640}}); await p2.goto(page.url()); await p2.waitForFunction(() => window.__rig3c?.ready || null, null, {timeout: 600000});
    const a = await p2.evaluate(([w, h]) => window.__rig3c.render('H6d', w, h), [W, H]), b = 'data:image/png;base64,' + (await import('node:fs')).readFileSync(`${OUT}/H6d.png`).toString('base64');
    const d = await p2.evaluate(async ([u1, u2]) => { const im = async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const A = await im(u1), B = await im(u2); let m = 0, n = 0; for (let i = 0; i < A.length; i++) { const q = Math.abs(A[i] - B[i]); if (q > m) m = q; if (q > 2) n++; } return {maxDiff: m, over2: n, same: u1 === u2}; }, [a.png, b]);
    rep.shard = {tile: 'H6d', ...d, tipAlone: a.extra?.springs?.tipSideDeg ?? null, tipInRun: inRun.extra?.springs?.tipSideDeg ?? null, pass: d.maxDiff <= 2 && a.extra?.springs?.tipSideDeg === inRun.extra?.springs?.tipSideDeg};
    console.log('shard', JSON.stringify(rep.shard)); await p2.close(); }
  const strip = rep.tiles.filter(t => /^H6/.test(t.id) && t.extra?.springs); if (strip.length) { const tips = strip.map(t => t.extra.springs.tipSideDeg), mx = Math.max(...tips.map(Math.abs));
    rep.springs = {tips, maxTipDeg: +mx.toFixed(2), limit: 8, pass: mx <= 8 && mx >= .5}; console.log('springs', JSON.stringify(rep.springs)); }
  rep.errors = perr.slice(0, 20);
} finally { await browser.close(); await server.close(); }
rep.rendered = rep.tiles.filter(t => !t.error && !t.skipped).length; rep.gatesPass = rep.tiles.filter(t => t.gate?.pass).length; rep.allPass = rep.gatesPass === rep.tiles.length && (rep.shard?.pass ?? false) && (rep.springs?.pass ?? false);
writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); console.log('rendered', rep.rendered, 'of', rep.tiles.length, 'gates pass', rep.gatesPass, 'shard', rep.shard?.pass, 'springs', rep.springs?.pass, 'ALL', rep.allPass);
process.exit(rep.rendered ? 0 : 1);
