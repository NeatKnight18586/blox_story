// scripts/v2/hookworld-towns.js — HOOK-WORLD town discovery previews (farm request word `hookworld discover`): reads <cache>/towns.json (roblox-fetch --towns-discover),
// renders every digested candidate UNTOUCHED (engine/fixtures/lastfloor/towns.html, views A high 3/4 + B eye level, 400 × 400) and writes the numbers
// (ids, names, creators, flags, sizes; no geometry) to review/last-floor/towns-discover.json. Then: python3 scripts/v2/hookworld-towns-sheet.py
//   node scripts/v2/hookworld-towns.js [--cache assets/roblox] [--out renders/towns] [--json review/last-floor/towns-discover.json]
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const CACHE = arg('--cache', 'assets/roblox'), OUT = arg('--out', 'renders/towns'), JSON_OUT = arg('--json', 'review/last-floor/towns-discover.json');
mkdirSync(OUT, {recursive: true}); mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true});
const disc = JSON.parse(readFileSync(`${CACHE}/towns.json`, 'utf8')), ok = disc.candidates.filter(c => c.ok), rep = {tries: disc.tries, candidates: disc.candidates, renders: [], errors: []};
const server = await startServer(process.cwd()), browser = await launch();
try {
  const page = await browser.newPage({viewport: {width: 400, height: 400}}), perr = []; page.on('pageerror', e => perr.push(e.message));
  await page.goto(`${server.url}/engine/fixtures/lastfloor/towns.html?ids=${ok.map(c => c.id).join(',')}`);
  await page.waitForFunction(() => window.__towns?.ready || null, null, {timeout: 900000});
  rep.fixtureErrors = await page.evaluate(() => window.__towns.errors);
  for (const c of ok) for (const v of ['A', 'B']) { const r = await page.evaluate(([id, v]) => { try { return window.__towns.render(id, v, 400, 400); } catch (e) { return {id, view: v, error: e.message}; } }, [c.id, v]);
    if (r.png) { writeFileSync(`${OUT}/${c.id}-${v}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; } rep.renders.push(r); console.log(c.id, v, r.error ?? r.skipped ?? 'ok', JSON.stringify(r.size ?? '')); }
  rep.errors = perr.slice(0, 20);
} finally { await browser.close(); await server.close(); }
writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); console.log('candidates', disc.candidates.length, 'digested', ok.length, 'renders', rep.renders.filter(r => !r.error && !r.skipped).length);
