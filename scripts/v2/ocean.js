// scripts/v2/ocean.js — SEA-1 OCEAN KIT renders (engine/fixtures/ocean): the 6 review stills at 1080×1920 (s/frame timed after a warm-up render) and/or
// the 6 s 60 fps dive (frames + per-frame camera poses / medium state for scripts/v2/oceangate.js).
//   node scripts/v2/ocean.js [--stills renders/ocean] [--only S1] [--w 1080 --h 1920] [--flight renders/ocean-flight --fw 540 --fh 960 --range 0-360] [--json review/sea/ocean.json]
import {writeFileSync, mkdirSync, existsSync, readFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const STILLS = arg('--stills', null), ONLY = arg('--only', null), W = +arg('--w', 1080), H = +arg('--h', 1920), FLIGHT = arg('--flight', null), FW = +arg('--fw', 540), FH = +arg('--fh', 960);
const RANGE = (arg('--range', null) ?? '0-1000000').split('-').map(Number), JSON_OUT = arg('--json', null);
const server = await startServer(process.cwd()), browser = await launch();
const report = JSON_OUT && existsSync(JSON_OUT) ? JSON.parse(readFileSync(JSON_OUT, 'utf8')) : {};
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const t0 = Date.now(); await page.goto(`${server.url}/engine/fixtures/ocean/index.html`);
  await page.waitForFunction(() => window.__ocean?.ready || null, null, {timeout: 600000}).catch(e => { console.error(errors.join('\n')); throw e; });
  report.loadSeconds = (Date.now() - t0) / 1000; report.stats = await page.evaluate(() => window.__ocean.stats);
  if (STILLS) { mkdirSync(STILLS, {recursive: true}); report.stills = [];
    const ids = await page.evaluate(() => window.__ocean.shots.map(s => s.id));
    for (let i = 0; i < ids.length; i++) { if (ONLY && !ids[i].startsWith(ONLY)) continue;
      await page.evaluate(([i, w, h]) => window.__ocean.render(i, w, h), [i, W, H]); const ms = await page.evaluate(([i, w, h]) => window.__ocean.render(i, w, h), [i, W, H]);
      const r = await page.evaluate(([i, w, h]) => window.__ocean.png(i, w, h), [i, W, H]); writeFileSync(`${STILLS}/${ids[i]}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
      report.stills.push({id: ids[i], w: W, h: H, sPerFrame: +(ms / 1000).toFixed(3), cam: r.cam}); console.log(ids[i], 's/frame', (ms / 1000).toFixed(3), JSON.stringify(r.cam.under)); } }
  if (FLIGHT) { mkdirSync(FLIGHT, {recursive: true}); const F = await page.evaluate(() => ({fps: window.__ocean.flight.fps, frames: window.__ocean.flight.frames})), t1 = Date.now();
    report.flight = {...F, w: FW, h: FH, cams: await page.evaluate(N => Array.from({length: N}, (_, n) => window.__ocean.flight.cam(n)), F.frames), state: report.flight?.state ?? {}};
    for (let n = Math.max(0, RANGE[0]); n < Math.min(F.frames, RANGE[1]); n++) { const r = await page.evaluate(([n, w, h]) => window.__ocean.flight.png(n, w, h), [n, FW, FH]);
      writeFileSync(`${FLIGHT}/F${String(n).padStart(4, '0')}.png`, Buffer.from(r.png.split(',')[1], 'base64')); report.flight.state[n] = {t: r.t, d: +r.d.toFixed(3), mode: r.mode}; }
    report.flight.seconds = (Date.now() - t1) / 1000; console.log('flight frames', RANGE.join('-'), report.flight.seconds, 's'); }
  report.errors = errors.slice(0, 8);
} finally { await browser.close(); await server.close(); }
if (JSON_OUT) { mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true}); writeFileSync(JSON_OUT, JSON.stringify(report, null, 1)); }
console.log(JSON.stringify({stats: report.stats, errors: report.errors}));
