// scripts/v2/deer-sheet.js — THE DEER sheet frames (E2-A1): renders the panel frames of engine/fixtures/deer/deer-{night,day}.json
// (engine/fixtures/deer/panels.json) → renders/deer/<scene>-<frame>.png + renders/deer/stats.json (ms per frame, scene triangles,
// the Deer's own triangles, carry contact). scripts/v2/deer-sheet.py composes review/99nights/deer-sheet.png (≤ 1600 px).
//   node scripts/v2/deer-sheet.js [--w 540 --h 960] [--only night|day]
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const W = Number(arg('w', 540)), H = Number(arg('h', 960)), OUT = 'renders/deer', only = arg('only', null), frames = arg('frames', null);
const PANELS = JSON.parse(readFileSync('engine/fixtures/deer/panels.json', 'utf8'));
mkdirSync(OUT, {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), stats = {w: W, h: H, scenes: {}};
try {
  for (const scene of ['night', 'day']) { if (only && only !== scene) continue;
    const p = await browser.newPage({viewport: {width: 360, height: 640}}), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(`engine/fixtures/deer/deer-${scene}.json`)}&aa=1`); await p.waitForFunction(() => window.__episode || window.__error, null, {timeout: 300000});
    if (errs.length) throw Error(errs.join('; '));
    const st = stats.scenes[scene] = {frames: {}, deerTris: await p.evaluate(() => window.__episode.creature6?.tris())};
    for (const [label, f] of PANELS[scene]) { if (frames && !frames.split(',').includes(String(f))) continue;
      const r = await p.evaluate(([f, w, h]) => window.__episode.renderFrame(f, w, h), [f, W, H]); if (errs.length) throw Error(errs.join('; '));
      writeFileSync(`${OUT}/${scene}-${f}.png`, Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64'));
      st.frames[f] = {label, ms: Math.round(r.ms), triangles: r.triangles, calls: r.calls, carried: await p.evaluate(() => window.__episode.creature6?.carried())};
      console.log(scene, f, label, Math.round(r.ms), 'ms', r.triangles, 'tris'); }
    await p.close(); }
  writeFileSync(`${OUT}/stats${only ? '-' + only : ''}.json`, JSON.stringify(stats, null, 1));
} finally { await browser.close(); await server.close(); }
