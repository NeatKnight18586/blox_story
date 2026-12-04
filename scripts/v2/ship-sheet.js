// scripts/v2/ship-sheet.js — SHIP-1a: render engine/fixtures/ship (every candidate, dusk, 3/4 + 70° oblique at the F1 scale) and compose review/sea/ship-candidates.png
// (≤ 1600 px wide; labels on the sheet margin only: id, name, tris, parts, textures / meshes, reusable parts). Needs renders/cache/ships/list.json (ship-shortlist.js).
//   node scripts/v2/ship-sheet.js [--out review/sea/ship-candidates.png] [--tiles renders/ships]
import {writeFileSync, mkdirSync, readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'review/sea/ship-candidates.png'), TILES = arg('--tiles', 'renders/ships'), W = 280, H = 240;
mkdirSync(TILES, {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), errors = []; let R;
try {
  const page = await browser.newPage({viewport: {width: 400, height: 400}}); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.url}/engine/fixtures/ship/index.html`); await page.waitForFunction(() => window.__ship || null, null, {timeout: 600000});
  R = await page.evaluate(() => window.__ship.items);
  for (let i = 0; i < R.length; i++) { if (R[i].missing) continue; for (const k of ['q', 'f1']) { const png = await page.evaluate(([i, k, w, h]) => window.__ship.shot(i, k, w, h), [i, k, W, H]); writeFileSync(`${TILES}/${i}-${k}.png`, Buffer.from(png.split(',')[1], 'base64')); } }
} finally { await browser.close(); await server.close(); }
writeFileSync(`${TILES}/items.json`, JSON.stringify({tiles: TILES, W, H, items: R, errors: errors.slice(0, 8)}, null, 1));
execFileSync('python3', ['scripts/v2/ship-sheet.py', `${TILES}/items.json`, OUT], {stdio: 'inherit'});
console.log(`ships ${R.filter(r => !r.missing).length}/${R.length} rendered; errors ${errors.length}`, errors.slice(0, 3).join(' | '));
