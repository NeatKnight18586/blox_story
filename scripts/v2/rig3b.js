// scripts/v2/rig3b.js — RIG-3b fix-pass renders (THE LAST FLOOR; engine/fixtures/lastfloor/rig3b.html, farm request word `rig3b`): F1–F3, the F4 head-turn strip
// (F4a–F4f), F5, the F6 row-19 strip (F6a–F6c) at 540 × 960 + per-tile gates; then the SHARD check: F4d rendered ALONE in a fresh page must match F4d from the
// run (max channel diff ≤ 2/255, LESSONS 10), and the SPRING gate: the beard tip swing in the turn ≤ 8° (and it moves at all).
// + the per-tile gates (visibility, clearance, whole-in-frame, the hook-wide stalk width, DRESSED cloth share, the T12 shadow share, the T10/T11 fog gate)
// + the fixture's asset report (CC0 slots, hero Roblox items, giant GLB). Missing assets are errors naming the id; their tiles are skipped, never faked.
//   node scripts/v2/rig3b.js [--out renders/rig3b] [--json review/last-floor/rig3b-gates.json] [--only F1,F4d] [--w 540 --h 960]   (RIG3B_DEV=1: local smoke test)
// then: python3 scripts/v2/rig3b-sheet.py --v1 guide (sheet ≤ 1600 px + lookmetrics per tile as a GUIDE + the gate verdicts)
import {writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/rig3b'), JSON_OUT = arg('--json', 'review/last-floor/rig3b-gates.json'), ONLY = arg('--only', null), W = +arg('--w', 540), H = +arg('--h', 960);
mkdirSync(OUT, {recursive: true}); mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), rep = {tiles: [], errors: []};
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), perr = []; page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
  page.on('response', r => r.status() >= 400 && perr.push(`${r.status()} ${r.url().replace(server.url, '')}`));
  const t0 = Date.now(); await page.goto(`${server.url}/engine/fixtures/lastfloor/rig3b.html${process.env.RIG3B_DEV ? "?dev=1" + (process.env.RIG3B_DEV.length > 1 ? "&" + process.env.RIG3B_DEV : "") : ""}`);
  await page.waitForFunction(() => window.__rig3b?.ready || null, null, {timeout: 600000}).catch(e => { console.error(perr.join('\n')); throw e; });
  rep.loadSeconds = (Date.now() - t0) / 1000; Object.assign(rep, await page.evaluate(() => ({info: window.__rig3b.info, fixtureErrors: window.__rig3b.errors, titles: window.__rig3b.titles})));
  console.log('info', JSON.stringify(rep.info)); for (const e of rep.fixtureErrors) console.log('FAIL asset:', e);
  for (const id of await page.evaluate(() => window.__rig3b.tiles)) { if (ONLY && !ONLY.split(',').includes(id)) continue;
    const r = await page.evaluate(([id, w, h]) => { try { return window.__rig3b.render(id, w, h); } catch (e) { return {id, error: e.message + ' ' + (e.stack ?? '').split('\n')[1]}; } }, [id, W, H]);
    if (r.png) { writeFileSync(`${OUT}/${id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
    rep.tiles.push(r); console.log(id, r.error ? 'ERROR ' + r.error : r.skipped ? 'SKIPPED ' + r.skipped : (r.gate.pass ? 'gate PASS ' : 'gate FAIL ') + JSON.stringify({gate: r.gate, extra: r.extra})); }
  // the SHARD check: F4d alone in a fresh page (nothing rendered before it) vs F4d inside the run
  const inRun = rep.tiles.find(t => t.id === 'F4d' && !t.error && !t.skipped);
  if (inRun && !ONLY) { const p2 = await browser.newPage({viewport: {width: 360, height: 640}}); await p2.goto(page.url()); await p2.waitForFunction(() => window.__rig3b?.ready || null, null, {timeout: 600000});
    const a = await p2.evaluate(([w, h]) => window.__rig3b.render('F4d', w, h), [W, H]), b = 'data:image/png;base64,' + (await import('node:fs')).readFileSync(`${OUT}/F4d.png`).toString('base64');
    const d = await p2.evaluate(async ([u1, u2]) => { const im = async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const A = await im(u1), B = await im(u2); let m = 0, n = 0; for (let i = 0; i < A.length; i++) { const q = Math.abs(A[i] - B[i]); if (q > m) m = q; if (q > 2) n++; } return {maxDiff: m, over2: n, same: u1 === u2}; }, [a.png, b]);
    rep.shard = {tile: 'F4d', ...d, tipAlone: a.extra?.springs?.tipSideDeg ?? null, tipInRun: inRun.extra?.springs?.tipSideDeg ?? null, pass: d.maxDiff <= 2 && a.extra?.springs?.tipSideDeg === inRun.extra?.springs?.tipSideDeg};
    console.log('shard', JSON.stringify(rep.shard)); await p2.close(); }
  const strip = rep.tiles.filter(t => /^F4/.test(t.id) && t.extra?.springs); if (strip.length) { const tips = strip.map(t => t.extra.springs.tipSideDeg), mx = Math.max(...tips.map(Math.abs));
    rep.springs = {tips, maxTipDeg: +mx.toFixed(2), limit: 8, pass: mx <= 8 && mx >= .5}; console.log('springs', JSON.stringify(rep.springs)); }
  rep.errors = perr.slice(0, 20);
} finally { await browser.close(); await server.close(); }
rep.rendered = rep.tiles.filter(t => !t.error && !t.skipped).length; rep.gatesPass = rep.tiles.filter(t => t.gate?.pass).length; rep.allPass = rep.gatesPass === rep.tiles.length && (rep.shard?.pass ?? false) && (rep.springs?.pass ?? false);
writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); console.log('rendered', rep.rendered, 'of', rep.tiles.length, 'gates pass', rep.gatesPass, 'shard', rep.shard?.pass, 'springs', rep.springs?.pass, 'ALL', rep.allPass);
process.exit(rep.rendered ? 0 : 1);
