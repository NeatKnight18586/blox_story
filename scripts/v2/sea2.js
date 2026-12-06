// scripts/v2/sea2.js — SEA-2 UNDERWATER + WHIRLPOOL renders (engine/fixtures/fleet/?sea2; farm job `sea2`, 20 shards). Prepare the fleet first (ship-real-prep.js + ocean-bake.py).
//   node scripts/v2/sea2.js [--views dir --only A_SURF,B2 --phone B2] [--dive dir --range 0-36] [--whirl dir --range 0-45 --dup 150] [--w 1080 --h 1920] [--tod use] [--json f]
// Views: A_SURF (surface from below) · A_SPLIT (waterline split) · B1 eye · B2 XW up (= the dive's last frame) · B3 rope + tentacle tip · W0 / W2 / W4 top-down · WDECK.
// Dive: 6 s 60 fps over the hero's rail, through the surface, under to B2 (D####.png). Whirl: 6 s 60 fps top-down (H####.png); --dup n renders frame n again
// as DUP_H####.png (the stateless gate: the same frame from two shards must be identical).
import {writeFileSync, mkdirSync, existsSync, readFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const VIEWS = arg('--views', null), ONLY = arg('--only', null), W = +arg('--w', 1080), H = +arg('--h', 1920), PHONE = arg('--phone', ''), DIVE = arg('--dive', null), WHIRL = arg('--whirl', null), RANGE = arg('--range', null), DUP = arg('--dup', null), JSON_OUT = arg('--json', null), TOD = arg('--tod', null);
const server = await startServer(process.cwd()), browser = await launch(), rep = JSON_OUT && existsSync(JSON_OUT) ? JSON.parse(readFileSync(JSON_OUT, 'utf8')) : {};
const save = (f, png) => writeFileSync(f, Buffer.from(png.split(',')[1], 'base64'));
let frames = 0;
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('response', r => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(server.url, '')}`));
  const t0 = Date.now(); await page.goto(`${server.url}/engine/fixtures/fleet/index.html?sea2${TOD ? '&tod=' + TOD : ''}`);
  await page.waitForFunction(() => window.__fleet?.ready || null, null, {timeout: 900000}).catch(e => { console.error(errors.join('\n')); throw e; });
  rep.loadSeconds = (Date.now() - t0) / 1000; rep.tod = await page.evaluate(() => window.__fleet.tod()); rep.kit = await page.evaluate(() => { const s = window.__fleet.sea2; return {views: s.views, sideAway: s.sideAway, fleetSense: s.fleetSense, whirl: s.whirl0}; });
  console.log('tod', JSON.stringify(rep.tod), 'fleetSense', rep.kit.fleetSense);
  const one = async (fn, args, file) => { const r = await page.evaluate(fn, args); save(file, r.png); delete r.png; frames++; return r; };
  if (VIEWS) { mkdirSync(VIEWS, {recursive: true}); rep.views = rep.views ?? [];
    for (const id of rep.kit.views) { if (ONLY && !ONLY.split(',').includes(id)) continue;
      const r = await one(([id, w, h]) => window.__fleet.sea2.png(id, w, h), [id, W, H], `${VIEWS}/${id}.png`); rep.views.push({...r, w: W, h: H}); console.log(id, JSON.stringify(r));
      if (PHONE.split(',').includes(id)) { const q = await one(([id]) => window.__fleet.sea2.png(id, 390, 693), [id], `${VIEWS}/${id}_phone.png`); rep.views.push({...q, id: id + '_phone', w: 390, h: 693}); console.log(id, 'phone 390 x 693'); } } }
  for (const [dir, key, pre] of [[DIVE, 'dive', 'D'], [WHIRL, 'whirl', 'H']]) { if (!dir) continue; mkdirSync(dir, {recursive: true});
    const N = await page.evaluate(k => window.__fleet.sea2[k].frames, key), [a, b] = RANGE ? RANGE.split('-').map(Number) : [0, N]; rep[key] = rep[key] ?? {fps: 60, frames: N, w: W, h: H, per: []};
    const list = []; for (let n = a; n < Math.min(b, N); n++) list.push([n, `${dir}/${pre}${String(n).padStart(4, '0')}.png`]); if (DUP != null) list.push([+DUP, `${dir}/DUP_${pre}${String(+DUP).padStart(4, '0')}.png`]);
    for (const [n, f] of list) { const r = await one(([k, n, w, h]) => window.__fleet.sea2[k].png(n, w, h), [key, n, W, H], f); rep[key].per.push({...r, file: f.replace(/^.*\//, '')}); if (n % 10 === 0) console.log(pre, n, JSON.stringify(r)); } }
  rep.errors = errors.slice(0, 12); if (errors.length) console.log('page errors', errors.slice(0, 5).join(' | '));
} finally { await browser.close(); await server.close(); }
rep.framesRendered = (rep.framesRendered ?? 0) + frames; console.log('frames rendered', frames);
if (JSON_OUT) { mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true}); writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); }
process.exit(frames ? 0 : 1);
