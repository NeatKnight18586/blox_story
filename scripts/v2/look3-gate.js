// scripts/v2/look3-gate.js — LOOK V3 review frames + measures (owner 2026-12-02). Renders the look3 test scenes (engine/fixtures/look3/) at
// 1080×1920 into renders/look3/<scene>/f<n>.png, the outline-per-class strip (look3-day, classic outline restricted to one class at a time),
// and times every scene (s/frame on sampled frames, the first frame of a page = shader compile and blur frames excluded) → review/look3/look3-measures.json.
//   node scripts/v2/look3-gate.js [--only day,night,…] [--time 0|1] [--every 8]
import {mkdirSync, writeFileSync, readFileSync, existsSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const MF = arg('measures', 'review/look3/look3-measures.json'), ROOT = arg('out', 'renders/look3'), only = arg('only') ? arg('only').split(',') : null, TIME = arg('time', '1') === '1', EVERY = +arg('every', 8), W = 1080, H = 1920;
const SCENES = {   // scene → review frames (60 fps)
  day: {spec: 'look3-day', frames: [40, 190, 262, 330], strips: [[190, ['characters']], [40, ['props', 'ground']]]},
  dayB: {spec: 'look3-dayB', frames: [40, 190, 330]},
  night: {spec: 'look3-night', frames: [40, 190, 262, 330]},
  rain: {spec: 'look3-rain', frames: [190, 252, 276, 300]},
  hook: {spec: 'look3-hook', frames: [190]},
  headDay: {spec: 'look3-head-day', frames: [150, 300]},
  headFire: {spec: 'look3-head-fire', frames: [150, 300]},
  town: {spec: 'look3-town', frames: [60], strips: [[60, ['buildings']]]},
  townB: {spec: 'look3-townB', frames: [60]},
  faces: {spec: 'look3-faces', frames: [15, 45, 75, 105, 135, 165, 195, 225]},
};
const OUT = ROOT, M = existsSync(MF) ? JSON.parse(readFileSync(MF, 'utf8')) : {scenes: {}};
const server = await startServer(process.cwd()), browser = await launch();
try {
  for (const [key, S] of Object.entries(SCENES)) {
    if (only && !only.includes(key)) continue;
    const dir = `${OUT}/${key}`; mkdirSync(dir, {recursive: true});
    const p = await browser.newPage({viewport: {width: 360, height: 640}}), errs = []; p.on('pageerror', e => errs.push(e.message));
    const t0 = Date.now(); await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(`engine/fixtures/look3/${S.spec}.json`)}&aa=1`); await p.waitForFunction(() => window.__episode, null, {timeout: 300000});
    const load = (Date.now() - t0) / 1000, grab = async (f, name) => { const r = await p.evaluate(([f, w, h]) => window.__episode.renderFrame(f, w, h), [f, W, H]);
      const png = Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64'); writeFileSync(`${dir}/${name ?? 'f' + f}.png`, png);
      const v3 = await p.evaluate(() => window.__episode.v3?.last?.() ?? null); if (errs.length) throw Error(S.spec + ': ' + errs.join('; ')); return {f, ms: Math.round(r.ms), blur: r.blur ?? 0, tris: r.drawnTriangles, calls: r.calls, v3}; };
    const first = await grab(S.frames[0]); const rows = [first];
    for (const f of S.frames.slice(1)) rows.push(await grab(f));
    const rec = {spec: S.spec, load, firstFrameMs: first.ms, frames: rows, hero: await p.evaluate(() => window.__episode.v3?.hero ?? null)};
    if (S.strips) { rec.strip = {};
      for (const [f, classes] of S.strips) for (const cls of classes) { await p.evaluate(c => window.__episode.v3.setOutline('classic', c), cls); rec.strip[cls] = await grab(f, `strip-${cls}`); }
      await p.evaluate(() => window.__episode.v3.setOutline('off', null)); }
    if (TIME) { const total = await p.evaluate(() => window.__episode.FRAMES ?? null), n = total ?? 384, times = [];
      for (let f = 1; f < n; f += EVERY) { const r = await p.evaluate(([f, w, h]) => window.__episode.renderFrame(f, w, h), [f, W, H]); await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png').length);
        times.push({f, ms: r.ms, blur: r.blur ?? 0}); }
      const nb = times.filter(x => !x.blur), avg = a => a.length ? +(a.reduce((s, x) => s + x.ms, 0) / a.length / 1000).toFixed(3) : null;
      rec.timing = {sampled: times.length, every: EVERY, secPerFrame: avg(nb), secPerFrameWithBlur: avg(times), blurFrames: times.length - nb.length, maxNonBlur: +(Math.max(...nb.map(x => x.ms)) / 1000).toFixed(3)}; }
    M.scenes[key] = rec; console.log(key, JSON.stringify({load, first: first.ms, timing: rec.timing ?? null, frames: rows.map(r => [r.f, r.ms, r.v3?.dof])}));
    await p.close(); writeFileSync(MF, JSON.stringify(M, null, 1));
  }
} finally { await browser.close(); await server.close(); }
