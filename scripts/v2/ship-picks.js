// scripts/v2/ship-picks.js — SHIP-1a owner picks: the given Roblox ship ids (cache, D6), one ship per tile at 1080 px wide, 3/4 view filling the frame, two lights (our dusk look,
// flat daylight). One sheet per ship (a 1080 px tile cannot sit beside another inside 1600 px): review/sea/ship-picks-<n>.png = dusk over daylight, ≤ 1600 px per side, label strip on the margin only.
//   node scripts/v2/ship-picks.js --ids 6456929842,7137210839,453235568,1271490565
import {writeFileSync, mkdirSync, readFileSync, existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const IDS = arg('--ids', '').split(',').filter(Boolean).map(Number), W = 1080, H = 760, TILES = 'renders/ships-picks';
mkdirSync(TILES, {recursive: true}); mkdirSync('renders/cache/ships', {recursive: true}); mkdirSync('review/sea', {recursive: true});
const names = {}; try { for (const r of JSON.parse(readFileSync('review/sea/ship-candidates.json', 'utf8')).ranked) names[r.id] = r; } catch {}
writeFileSync('renders/cache/ships/picks.json', JSON.stringify(IDS.map(id => ({id, kind: 'roblox', name: names[id]?.name ?? ''}))));
const server = await startServer(process.cwd()), browser = await launch(), errors = []; let R;
try {
  const page = await browser.newPage({viewport: {width: 400, height: 400}}); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.url}/engine/fixtures/ship/index.html?picks=1`); await page.waitForFunction(() => window.__ship || null, null, {timeout: 600000});
  R = await page.evaluate(() => window.__ship.items);
  for (let i = 0; i < R.length; i++) { if (R[i].missing) continue; for (const k of ['dusk', 'day']) { const png = await page.evaluate(([i, k, w, h]) => window.__ship.shot(i, k, w, h), [i, k, W, H]); writeFileSync(`${TILES}/${i}-${k}.png`, Buffer.from(png.split(',')[1], 'base64')); } }
} finally { await browser.close(); await server.close(); }
writeFileSync(`${TILES}/items.json`, JSON.stringify({tiles: TILES, items: R.map(({group, ...r}) => r)}));
execFileSync('python3', ['scripts/v2/ship-picks.py', `${TILES}/items.json`, 'review/sea'], {stdio: 'inherit'});
console.log(`picks ${R.filter(r => !r.missing).length}/${R.length}; errors ${errors.length}`, errors.slice(0, 3).join(' | '));
