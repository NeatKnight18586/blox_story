// scripts/v2/skytest.js — KRAKEN-1d SKY TEST: H4 (the fleet's HERO34) and D1 (the kraken's pinned D) under each time-of-day preset of
// engine/fixtures/fleet/tod.json (?tod=<preset>: one CC0 pure-sky HDRI = environment + drawn sky, its sun, one exposure, thin horizon fog) + F3 night under the night preset.
//   node scripts/v2/skytest.js --out renders/sky [--presets belfast,qwantani_late,...] [--night moonrise] [--w 1080 --h 1920] [--json renders/sky/sky.json]
// Frames: <preset>_H4.png, <preset>_D1.png, <night>_F3night.png. scripts/v2/skytest-sheet.py scores them with lookmetrics and builds review/sea/sky-test.png.
import {writeFileSync, mkdirSync, readFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const TOD = JSON.parse(readFileSync('engine/fixtures/fleet/tod.json', 'utf8')), OUT = arg('--out', 'renders/sky'), W = +arg('--w', 1080), H = +arg('--h', 1920), JSON_OUT = arg('--json', `${OUT}/sky.json`);
const PRESETS = (arg('--presets', null) ?? Object.keys(TOD.presets).filter(k => !TOD.presets[k].night).join(',')).split(',').filter(Boolean), NIGHT = arg('--night', TOD.night);
const server = await startServer(process.cwd()), browser = await launch(), rep = {w: W, h: H, frames: []}, save = (f, png) => writeFileSync(f, Buffer.from(png.split(',')[1], 'base64'));
mkdirSync(OUT, {recursive: true}); let frames = 0;
async function page(tod) { const p = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(`${server.url}/engine/fixtures/fleet/index.html?kraken&tod=${tod}`); await p.waitForFunction(() => window.__fleet?.ready || null, null, {timeout: 900000}); return {p, errors}; }
try {
  for (const tod of [...PRESETS, ...(NIGHT ? [NIGHT] : [])]) { const {p, errors} = await page(tod), info = await p.evaluate(() => window.__fleet.tod()), night = tod === NIGHT && !PRESETS.includes(tod);
    const jobs = night ? [['F3night', 'F1_night']] : [['H4', 'HERO34'], ['D1', 'D']];
    for (const [tag, id] of jobs) { const t0 = Date.now();
      const r = id === 'D' ? await p.evaluate(([w, h]) => window.__fleet.kraken.png('D', w, h), [W, H]) : await p.evaluate(([id, w, h]) => window.__fleet.png(window.__fleet.shots.findIndex(s => s.id === id), w, h), [id, W, H]);
      save(`${OUT}/${tod}_${tag}.png`, r.png); delete r.png; frames++; rep.frames.push({tod, tag, id, night, s: (Date.now() - t0) / 1000, look: r.look ?? null, luma: r.luma ?? null, sea: r.sea ?? null, tod_info: info}); console.log(tod, tag, 'ok', ((Date.now() - t0) / 1000).toFixed(1), 's'); }
    if (errors.length) console.log('page errors', tod, errors.slice(0, 3).join(' | ')); rep.errors = [...(rep.errors ?? []), ...errors.slice(0, 4)]; await p.close(); }
} finally { await browser.close(); await server.close(); }
rep.framesRendered = frames; writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); console.log('frames rendered', frames); process.exit(frames ? 0 : 1);
