// scripts/v2/deer-thumbs.js — renders the Deer thumbnail frames (engine/fixtures/deer/thumbs-tN-{day,night}.json) → renders/deer/thumb-tN-{sil,sil0,night}.png (540×960);
// scripts/v2/deer-thumbs.py composes review/99nights/deer-thumbs.png.   node scripts/v2/deer-thumbs.js [--only 3]
import {mkdirSync, writeFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
const argv = process.argv.slice(2), only = argv.includes('--only') ? Number(argv[argv.indexOf('--only') + 1]) : null, OUT = 'renders/deer';
mkdirSync(OUT, {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), stats = {};
try {
  for (let i = 1; i <= 6; i++) { if (only && only !== i) continue;
    for (const [scene, frames] of [['day', [['sil', 30], ['sil0', 90]]], ['night', [['night', 30]]]]) {
      const p = await browser.newPage({viewport: {width: 360, height: 640}}), errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(`engine/fixtures/deer/thumbs-t${i}-${scene}.json`)}&aa=1`); await p.waitForFunction(() => window.__episode || window.__error, null, {timeout: 300000});
      if (errs.length) throw Error(errs.join('; '));
      for (const [nm, f] of frames) { const r = await p.evaluate(([f, w, h]) => window.__episode.renderFrame(f, w, h), [f, 540, 960]); if (errs.length) throw Error(errs.join('; '));
        writeFileSync(`${OUT}/thumb-t${i}-${nm}.png`, Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64'));
        stats[`t${i}-${nm}`] = {ms: Math.round(r.ms), tris: r.triangles, deerTris: Math.round((await p.evaluate(() => window.__episode.creature6?.tris()))?.DEER ?? 0)}; console.log('t' + i, nm, Math.round(r.ms), 'ms', r.triangles, 'tris'); }
      await p.close(); } }
  writeFileSync(`${OUT}/thumb-stats.json`, JSON.stringify(stats, null, 1));
} finally { await browser.close(); await server.close(); }
