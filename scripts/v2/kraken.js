// scripts/v2/kraken.js — KRAKEN-1b renders (engine/fixtures/fleet/?kraken; farm job `kraken`, 20 shards). The fleet must be prepared first (ship-real-prep.js + ocean-bake.py).
//   node scripts/v2/kraken.js [--views renders/k] [--only TT0,D] [--w 1080 --h 1920] [--phone D] [--motion renders/km --range 0-18] [--json renders/k/x.json] [--synthetic-ok]
// Views: TT0-3 turntable · MACRO suckers · EYE_OPEN / EYE_BLINK / EYE_LOOK · D (H4 framing + arm beside the hero, crew sat vs kraken sat) · E (wrap round the neighbour's mast).
// Cams (--cams dir [--cw 270 --ch 480] [--cam-kinds G]): the measured candidates per shot (1c: D, M = motion, E, now pinned; 1d: G = the scale frame, 4).
// Motion: 6 s, 60 fps, rise → curl → wrap → sink (frames M####.png) with per-frame crossings / foam / splashes / hull gate.
import {writeFileSync, mkdirSync, existsSync, readFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const VIEWS = arg('--views', null), ONLY = arg('--only', null), W = +arg('--w', 1080), H = +arg('--h', 1920), PHONE = arg('--phone', ''), MOTION = arg('--motion', null), CAMS = arg('--cams', null), CW = +arg('--cw', 270), CH = +arg('--ch', 480), RANGE = arg('--range', null), JSON_OUT = arg('--json', null);
const server = await startServer(process.cwd()), browser = await launch(), rep = JSON_OUT && existsSync(JSON_OUT) ? JSON.parse(readFileSync(JSON_OUT, 'utf8')) : {};
const save = (f, png) => writeFileSync(f, Buffer.from(png.split(',')[1], 'base64'));
let rc = 0, frames = 0;
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); else if (m.text().startsWith('KRK')) console.log(m.text()); }); page.on('response', r => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(server.url, '')}`));
  const t0 = Date.now(); const TOD = arg('--tod', null); await page.goto(`${server.url}/engine/fixtures/fleet/index.html?kraken${TOD ? '&tod=' + TOD : ''}${process.argv.includes('--seadebug') ? '&seadebug' : ''}`);
  await page.waitForFunction(() => window.__fleet?.ready || null, null, {timeout: 900000}).catch(e => { console.error(errors.join('\n')); throw e; });
  rep.loadSeconds = (Date.now() - t0) / 1000; rep.kit = await page.evaluate(() => { const k = window.__fleet.kraken; return {spec: k.spec, mast: k.mast, places: k.places, views: k.views, solve: k.solve}; }); console.log('kit', JSON.stringify(rep.kit));
  rep.fleetErrors = await page.evaluate(() => window.__fleet.stats.errors); rep.tod = await page.evaluate(() => window.__fleet.tod()); console.log('tod', JSON.stringify(rep.tod));
  if (VIEWS) { mkdirSync(VIEWS, {recursive: true}); rep.views = rep.views ?? [];
    for (const id of rep.kit.views) { if (ONLY && !ONLY.split(',').includes(id)) continue;
      const r = await page.evaluate(([id, w, h]) => window.__fleet.kraken.png(id, w, h), [id, W, H]); save(`${VIEWS}/${id}.png`, r.png); delete r.png; frames++; rep.views.push({...r, w: W, h: H}); console.log(id, JSON.stringify(r));
      if (PHONE.split(',').includes(id)) { const q = await page.evaluate(([id]) => window.__fleet.kraken.png(id, 390, 693), [id]); save(`${VIEWS}/${id}_phone.png`, q.png); frames++; console.log(id, 'phone 390 x 693'); } } }
  // KRAKEN-1c: the 6 measured camera candidates of each shot, rendered shaded (C_<kind><k>.png) + their coverage
  if (CAMS) { mkdirSync(CAMS, {recursive: true}); rep.cams = [];
    for (const kind of (arg('--cam-kinds', 'G')).split(',')) for (let k = 0; k < 6; k++) { const r = await page.evaluate(([kind, k, w, h]) => window.__fleet.kraken.cand(kind, k, w, h), [kind, k, CW, CH]); if (!r) continue;
      save(`${CAMS}/C_${kind}${k + 1}.png`, r.png); delete r.png; frames++; rep.cams.push(r); console.log('cam', kind, k + 1, JSON.stringify(r)); }
    rep.camPicks = await page.evaluate(() => window.__fleet.kraken.cams()); }
  if (MOTION) { mkdirSync(MOTION, {recursive: true}); const N = await page.evaluate(() => window.__fleet.kraken.motion.frames), [a, b] = RANGE ? RANGE.split('-').map(Number) : [0, N]; rep.motion = rep.motion ?? {fps: 60, frames: N, w: W, h: H, per: []};
    for (let n = a; n < Math.min(b, N); n++) { const r = await page.evaluate(([n, w, h]) => window.__fleet.kraken.motion.png(n, w, h), [n, W, H]); save(`${MOTION}/M${String(n).padStart(4, '0')}.png`, r.png); delete r.png; frames++; rep.motion.per.push({n, ...r}); if (n % 10 === 0) console.log('M', n, JSON.stringify(r)); } }
  rep.errors = errors.slice(0, 12); if (errors.length) console.log('page errors', errors.slice(0, 5).join(' | '));
} finally { await browser.close(); await server.close(); }
rep.framesRendered = (rep.framesRendered ?? 0) + frames; console.log('frames rendered', frames);
if (JSON_OUT) { mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true}); writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); }
if (!frames) rc = 1; process.exit(rc);
