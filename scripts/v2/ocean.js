// scripts/v2/ocean.js — SEA-1 OCEAN KIT renders (engine/fixtures/ocean): the 6 review stills at 1080×1920 (s/frame timed after a warm-up render) and/or
// the 6 s 60 fps dive (frames + per-frame camera poses / medium state for scripts/v2/oceangate.js).
//   node scripts/v2/ocean.js [--stills renders/ocean] [--only S1] [--w 1080 --h 1920] [--flight renders/ocean-flight --fw 540 --fh 960 --range 0-360] [--json review/sea/ocean.json]
//     [--water renders/ocean-water]   SEA-1b: every still again as OPEN WATER only (no hulls / lanterns / props), 390 × 693 = phone size (the water-detail check)
//     [--waterbig renders/ocean-waterbig --waterbig-id T1_duskHigh]  SEA-1d: that shot as open water at --w x --h (tile-repeat check, the sheet's 2x crop)
//     [--stateless 150,420]          SEA-1b: each listed dive frame rendered ALONE in a fresh page vs the same frame after its 6 predecessors in another
//                                    fresh page: the pixels must be identical (ripples + every water effect are pure functions of t: shards can run in parallel)
import {writeFileSync, mkdirSync, existsSync, readFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const STILLS = arg('--stills', null), ONLY = arg('--only', null), W = +arg('--w', 1080), H = +arg('--h', 1920), FLIGHT = arg('--flight', null), FW = +arg('--fw', 540), FH = +arg('--fh', 960);
const WBIG = arg('--waterbig', null), WBIG_ID = arg('--waterbig-id', 'T1_duskHigh');   // SEA-1d: one shot as open water at full size (the tile-repeat check, the 2x crop)
const RANGE = (arg('--range', null) ?? '0-1000000').split('-').map(Number), JSON_OUT = arg('--json', null), WATER = arg('--water', null), STATELESS = arg('--stateless', null);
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
  if (WATER) { mkdirSync(WATER, {recursive: true}); const ids = await page.evaluate(() => window.__ocean.shots.map(s => s.id)); report.water = [];
    for (let i = 0; i < ids.length; i++) { if (ONLY && !ids[i].startsWith(ONLY)) continue; const r = await page.evaluate(([i]) => window.__ocean.png(i, 390, 693, {water: true}), [i]);
      writeFileSync(`${WATER}/${ids[i]}.png`, Buffer.from(r.png.split(',')[1], 'base64')); report.water.push({id: ids[i], w: 390, h: 693, cam: r.cam}); } console.log('water-only stills', report.water.length); }
  if (WBIG) { mkdirSync(WBIG, {recursive: true}); const i = await page.evaluate(id => window.__ocean.shots.findIndex(s => s.id === id), WBIG_ID); const r = await page.evaluate(([i, w, h]) => window.__ocean.png(i, w, h, {water: true}), [i, W, H]);
    writeFileSync(`${WBIG}/${WBIG_ID}.png`, Buffer.from(r.png.split(',')[1], 'base64')); console.log('open water full size', WBIG_ID, W, 'x', H); }
  if (STATELESS) { const open = async () => { const p = await browser.newPage({viewport: {width: 360, height: 640}}); await p.goto(`${server.url}/engine/fixtures/ocean/index.html`); await p.waitForFunction(() => window.__ocean?.ready || null, null, {timeout: 600000}); return p; };
    report.stateless = []; const SW = 270, SH = 480;
    for (const n of STATELESS.split(',').map(Number)) { const a = await open(), b = await open();
      const alone = await a.evaluate(([n, w, h]) => window.__ocean.flight.png(n, w, h), [n, SW, SH]);
      for (let k = Math.max(0, n - 6); k < n; k++) await b.evaluate(([k, w, h]) => window.__ocean.flight.png(k, w, h), [k, SW, SH]);
      const seq = await b.evaluate(([n, w, h]) => window.__ocean.flight.png(n, w, h), [n, SW, SH]); await a.close(); await b.close();
      const pa = await page.evaluate(async ([x, y]) => { const px = async u => { const im = new Image(); im.src = u; await im.decode(); const c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
        const A = await px(x), B = await px(y); let diff = 0, maxd = 0; for (let i = 0; i < A.length; i++) { const d = Math.abs(A[i] - B[i]); if (d) diff++; maxd = Math.max(maxd, d); } return {diff, maxd, n: A.length}; }, [alone.png, seq.png]);
      report.stateless.push({frame: n, w: SW, h: SH, differingChannels: pa.diff, maxDiff: pa.maxd, identical: pa.diff === 0}); console.log('stateless frame', n, pa.diff === 0 ? 'IDENTICAL' : `DIFFERS ${pa.diff} channels (max ${pa.maxd})`); } }
  report.errors = errors.slice(0, 8);
} finally { await browser.close(); await server.close(); }
if (JSON_OUT) { mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true}); writeFileSync(JSON_OUT, JSON.stringify(report, null, 1)); }
console.log(JSON.stringify({stats: report.stats, errors: report.errors}));
