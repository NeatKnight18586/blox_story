import {writeFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
const n = process.argv[2] ?? '1';
const server = await startServer(process.cwd()), browser = await launch();
try {
  const p = await browser.newPage({viewport: {width: 270, height: 480}}), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(`engine/fixtures/giant/c${n}.json`)}&aa=1`); await p.waitForFunction(() => window.__episode || window.__error, null, {timeout: 300000});
  console.log('errs', errs.slice(0, 5));
  const r = await p.evaluate(() => window.__episode.renderFrame(2, 540, 960)); console.log(r.ms, r.triangles);
  writeFileSync(`/tmp/claude-0/s/621442696839/scratchpad/probe${n}.png`, Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64'));
  console.log(await p.evaluate(() => { const d = window.__episode.debug; return d.scene.children.map(o => o.type + ':' + (o.name || '') + ':' + (o.children?.length ?? 0)).join(' | '); }));
  console.log(errs.slice(0, 5));
} finally { await browser.close(); await server.close(); }
