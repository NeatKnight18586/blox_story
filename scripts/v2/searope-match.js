// scripts/v2/searope-match.js — SEA-ROPE MATCH GATE: the same view through the fleet FIXTURE page and through engine/episode.html (spec.fleet / kraken / under / whirl), mean abs pixel difference ≤ 2/255.
//   node scripts/v2/searope-match.js --out renders/match [--w 540 --h 960] [--only H4,D5,D1,B2,F11] [--tod use]   → <out>/<id>_fix.png, <id>_epi.png, match_<ids>.json
// Views: H4 = fixture HERO34 · D5 = DECK · D1 = kraken view D · B2 = SEA-2 underwater B2 · F11 = SEA-2 whirl W4. Each side runs in a FRESH page (no shared state); the episode side is a spec with one view.
import {writeFileSync, mkdirSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/match'), W = +arg('w', 540), H = +arg('h', 960), only = arg('only', '').split(',').filter(Boolean), TOD = arg('tod', 'use');   // tod.json 'use' = the approved sky + sun (both sides)
const OC0 = {sea: 'calm', fft: {bake: 'renders/cache/ocean/fft-7'}, maxLanterns: 64, look: {sat: .62, palette: 'volze', sea1e: true}};
const VIEWS = [{id: 'H4', key: 'fleet', fix: 'fleet', fixId: 'HERO34', q: ''}, {id: 'D5', key: 'fleet', fix: 'fleet', fixId: 'DECK', q: ''}, {id: 'D1', key: 'kraken', fix: 'kraken', fixId: 'D', q: 'kraken'},
  {id: 'B2', key: 'under', fix: 'sea2', fixId: 'B2', q: 'sea2'}, {id: 'F11', key: 'whirl', fix: 'sea2', fixId: 'W4', q: 'sea2'}].filter(v => !only.length || only.includes(v.id));
const server = await startServer(process.cwd()), browser = await launch(), res = {}, save = (f, png) => writeFileSync(f, Buffer.from(png.split(',')[1], 'base64'));
mkdirSync(out, {recursive: true});
const open = async (url, errors) => { const p = await browser.newPage({viewport: {width: 360, height: 640}}); p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest/.test(r.url()) && errors.push('404 ' + r.url())); await p.goto(url); return p; };
for (const v of VIEWS) {
  const errors = [], q = [v.q, TOD && `tod=${TOD}`].filter(Boolean).join('&'); let fixPng = null, epiPng = null;
  try {
    let p = await open(`${server.url}/engine/fixtures/fleet/index.html${q ? '?' + q : ''}`, errors); await p.waitForFunction(() => window.__fleet?.ready || null, null, {timeout: 900000});
    fixPng = await p.evaluate(async ([f, id, w, h]) => { const F = window.__fleet; if (f === 'fleet') await F.render(F.shots.findIndex(s => s.id === id), w, h); else await F[f].png(id, w, h); return document.querySelector('canvas').toDataURL('image/png'); }, [v.fix, v.fixId, W, H]); save(`${out}/${v.id}_fix.png`, fixPng); await p.close();
    const spec = {slug: 'sea-match', fps: 30, format: 8, labels: false, world: 'stories/sea-rope/world.js', look: 'day', end: 2, cast: {}, ...(TOD ? {tod: TOD} : {}), [v.key]: {view: v.id}, shots: [{id: 'S1', at: 0, move: 'static-drift', duration: 2, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}]};
    if (v.key === 'whirl' || v.key === 'under') spec.under = spec.under ?? {}; if (v.key === 'whirl') spec.whirl = {view: v.id}; if (v.key === 'under') spec.under = {view: v.id};
    const rel = `stories/sea-rope/smoke/match_${v.id}.json`; mkdirSync('stories/sea-rope/smoke', {recursive: true}); writeFileSync(rel, JSON.stringify(spec));
    p = await open(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`, errors); await p.waitForFunction(() => window.__episode, null, {timeout: 900000});
    await p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [0, W, H]); epiPng = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png')); save(`${out}/${v.id}_epi.png`, epiPng); await p.close(); rmSync(rel, {force: true});
    const d = await (async () => { const pg = await browser.newPage(); const r = await pg.evaluate(async ([a, b]) => { const L = async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const [x, y] = [await L(a), await L(b)]; let s = 0, n = 0, mx = 0; for (let k = 0; k < x.length; k += 4) for (let c = 0; c < 3; c++) { const e = Math.abs(x[k + c] - y[k + c]); s += e; mx = Math.max(mx, e); n++; } return {mean: s / n, max: mx}; }, [fixPng, epiPng]); await pg.close(); return r; })();
    res[v.id] = {mean: +d.mean.toFixed(3), max: d.max, pass: d.mean <= 2, rendered: true, errors: errors.slice(0, 3)};
  } catch (e) { res[v.id] = {pass: false, rendered: !!fixPng, error: String(e.message).slice(0, 300), errors: errors.slice(0, 3)}; }
  console.log(v.id, JSON.stringify(res[v.id]));
}
writeFileSync(`${out}/match_${only.join('-') || 'all'}.json`, JSON.stringify(res, null, 1)); await browser.close(); server.close?.();
const bad = Object.entries(res).filter(([, r]) => !r.pass); if (bad.length) console.log('MATCH FAIL', JSON.stringify(bad)); process.exit(bad.length || !VIEWS.length ? 1 : 0);
