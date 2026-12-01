// scripts/v2/acting3-sheet.js — L3 acting proof frames (engine/fixtures/look3/acting3.json: look v3 night campfire, 4 campers on
// engine/r6clips.js clips, an arms-up close-up). 1080×1920 PNGs → renders/acting3/f<n>.png + the camper / shoulder screen points
// (renders/acting3/points.json) for scripts/v2/acting3-sheet.py (review/look3/acting-sheet.png, ≤ 1600 px).
//   node scripts/v2/acting3-sheet.js [--frames 54,132,…]
import {mkdirSync, writeFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const FR = arg('frames', '60,140,206,272,340,440').split(',').map(Number), OUT = 'renders/acting3', W = 1080, H = 1920;
mkdirSync(OUT, {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), pts = {};
try {
  const p = await browser.newPage({viewport: {width: 360, height: 640}}), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent('engine/fixtures/look3/acting3.json')}&aa=1`); await p.waitForFunction(() => window.__episode, null, {timeout: 300000});
  for (const f of FR) {
    const r = await p.evaluate(([f, w, h]) => window.__episode.renderFrame(f, w, h), [f, W, H]); if (errs.length) throw Error(errs.join('; '));
    writeFileSync(`${OUT}/f${f}.png`, Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64'));
    pts[f] = await p.evaluate(() => { const e = window.__episode; return e.screenPoints ? e.screenPoints() : null; }); console.log('frame', f, Math.round(r.ms), 'ms');
  }
  writeFileSync(`${OUT}/points.json`, JSON.stringify(pts));
} finally { await browser.close(); await server.close(); }
