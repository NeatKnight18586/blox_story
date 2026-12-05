// scripts/v2/kraken.js — KRAKEN-1a: render ONE candidate (3/4 + close-up) from engine/fixtures/kraken. One farm shard per candidate.
//   node scripts/v2/kraken.js --id <modelId> [--out renders/kraken] [--w 780 --h 600 --cw 780 --ch 380]
import {writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ID = arg('--id'), OUT = arg('--out', 'renders/kraken'), W = +arg('--w', 780), H = +arg('--h', 600), CW = +arg('--cw', 780), CH = +arg('--ch', 380);
if (!ID) { console.error('--id required'); process.exit(2); }
const server = await startServer(process.cwd()), browser = await launch(); let rc = 0;
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.url}/engine/fixtures/kraken/index.html?id=${ID}`);
  await page.waitForFunction(() => window.__kraken?.ready || null, null, {timeout: 600000}).catch(e => { console.error(errors.join('\n')); throw e; });
  mkdirSync(OUT, {recursive: true}); const info = await page.evaluate(() => window.__kraken.info);
  for (const [kind, w, h] of [['34', W, H], ['close', CW, CH]]) { const png = await page.evaluate(([k, w, h]) => window.__kraken.render(k, w, h), [kind, w, h]); writeFileSync(`${OUT}/${ID}_${kind}.png`, Buffer.from(png.split(',')[1], 'base64')); }
  writeFileSync(`${OUT}/${ID}.json`, JSON.stringify({...info, errors: errors.slice(0, 8)})); console.log('kraken', ID, JSON.stringify(info), errors.length ? 'page errors: ' + errors.slice(0, 3).join(' | ') : '');
} catch (e) { console.error(e.message); rc = 1; } finally { await browser.close(); await server.close(); }
process.exit(rc);
