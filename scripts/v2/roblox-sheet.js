// scripts/v2/roblox-sheet.js — R1 ROBLOX review material (engine/fixtures/roblox): every curated Roblox hair on a classic R6 crowd head
// and every curated prop at its real-world height next to a crowd kid, tiles 390 × 390 (phone size), composed by roblox-sheet.py into
// review/roblox/hair-sheet.png + props.png (≤ 1600 px wide, names under each tile), plus review/roblox/items.json (tones, sizes, the
// character-surface audit of the hair kids, the R6 clip list). Items come from the gitignored cache assets/roblox/ (D6).
//   node scripts/v2/roblox-sheet.js [--out review/roblox] [--tiles renders/roblox] [--candidates]
import {writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {launch} from './browser.js';
import {startServer} from './server.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, CAND = process.argv.includes('--candidates') ? (process.argv[process.argv.indexOf('--candidates') + 1] === 'hair' ? 'hair' : '1') : null;
const OUT = arg('--out', 'review/roblox'), TILES = arg('--tiles', 'renders/roblox'), S = 390;
mkdirSync(OUT, {recursive: true}); mkdirSync(`${TILES}/hair`, {recursive: true}); mkdirSync(`${TILES}/props`, {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), errors = [];
let R;
try {
  const page = await browser.newPage({viewport: {width: 400, height: 400}}); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.url}/engine/fixtures/roblox/index.html${CAND ? '?candidates=' + CAND : ''}`); await page.waitForFunction(() => window.__rbx || null, null, {timeout: 600000});
  R = await page.evaluate(() => ({hairs: window.__rbx.hairs, props: window.__rbx.props, clips: window.__rbx.clips, surface: window.__rbx.surface()}));
  for (let i = 0; i < R.hairs.length; i++) {
    const png = await page.evaluate(([i, s]) => window.__rbx.hair(i, s, s), [i, S]); writeFileSync(`${TILES}/hair/${i}.png`, Buffer.from(png.split(',')[1], 'base64'));
    R.hairs[i].tone = await page.evaluate(i => window.__rbx.tone(i), i); R.hairs[i].tile = `${TILES}/hair/${i}.png`;
  }
  for (let i = 0; i < R.props.length; i++) { const png = await page.evaluate(([i, s]) => window.__rbx.prop(i, s, s), [i, S]); if (!png) continue; writeFileSync(`${TILES}/props/${i}.png`, Buffer.from(png.split(',')[1], 'base64')); R.props[i].tile = `${TILES}/props/${i}.png`; }
} finally { await browser.close(); await server.close(); }
R.errors = errors.slice(0, 8); R.tile = S;
writeFileSync(`${OUT}/items.json`, JSON.stringify(R, null, 1));
execFileSync('python3', ['scripts/v2/roblox-sheet.py', `${OUT}/items.json`, OUT], {stdio: 'inherit'});
console.log(`hairs ${R.hairs.length}, props ${R.props.filter(p => p.tile).length}/${R.props.length}, clips ${R.clips.length}; surface ${R.surface.bad.length ? 'FAIL ' + JSON.stringify(R.surface.bad.slice(0, 3)) : 'PASS'} (${R.surface.materials} materials); errors ${errors.length}`);
