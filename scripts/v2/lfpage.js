// scripts/v2/lfpage.js — BOARD v2 PREP shared loader (THE LAST FLOOR): a board layout.json -> a CLAY spec (engine/lflayout.js layoutSpecLF {clay: true}: one base cut per
// board shot, the board camera even on shots 1–3, the v2 face map / props / cloud clear / MATCH GATE on) -> one segment per page (parts/locations/lfb*.json, the reel's own
// pages: one code path) -> the page opened in the real engine. Used by scripts/v2/lf-world-export.js and scripts/v2/lf-clay.js. --dev = local smoke test only (stand-ins).
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {resolveBrowser, ARGS} from './browser.js';
import {startServer} from './server.js';
import {segmentPlan} from './segments.js';
import {layoutSpecLF} from '../../engine/lflayout.js';

export const PAGE_SCENES = {lfbBase: ['RT'], lfbTiers: ['SK', 'TI-mist', 'TI-rain', 'TI-white', 'TI-gold'], lfbSky: ['LF']};
export function claySpec(layoutPath, {story = 'last-floor', only = null, cues: cues0 = null, name = 'clay', clayHooks = false, hideNear = null, townFaces = false, patch = null} = {}) {   // CLAY v2b (opt-in): clayHooks / hideNear (engine/lflayout.js), patch(spec) before it is written
  const layout = typeof layoutPath === 'string' ? JSON.parse(readFileSync(layoutPath, 'utf8')) : layoutPath, cues = cues0 ?? JSON.parse(readFileSync(`stories/${story}/cues.json`, 'utf8'));
  const {spec, errors} = layoutSpecLF(layout, cues, {slug: story, clay: true, clayHooks, hideNear, townFaces}); if (errors.length) throw new Error('clay spec: ' + errors.join('; '));
  if (only) { const keep = new Set(only); spec.shots = spec.shots.filter(s => keep.has(s.lay.n)); spec.locations = [...new Set(spec.shots.map(s => s.loc))]; }
  if (patch) patch(spec);
  const dir = `stories/${story}/build/${name}`; mkdirSync(dir, {recursive: true}); const p = `${dir}/${name}.json`; writeFileSync(p, JSON.stringify(spec, null, 1));
  return {layout, spec, specPath: p, segments: segmentPlan(p).segments};
}
// every page a fresh browser (a crashed renderer never takes the others down); fn(page, info) runs with window.__episode ready
export async function withPage(seg, fn, {dev = false, heap = 8192} = {}) {
  const server = await startServer(process.cwd()), b = resolveBrowser(), browser = await chromium.launch({executablePath: b.executablePath, args: [...ARGS, `--js-flags=--max-old-space-size=${heap}`, '--disable-dev-shm-usage']}), perr = [];
  try { const page = await browser.newPage({viewport: {width: 360, height: 640}}); page.on('pageerror', e => perr.push(e.message)); page.on('crash', () => perr.push('renderer crashed'));
    const t0 = Date.now(); await page.goto(`${server.url}/${seg.page}${dev ? '&dev=1' : ''}&ep=${encodeURIComponent(seg.specPath)}&aa=0`);
    await page.waitForFunction(() => window.__episode || document.title === 'error', null, {timeout: 1800000});
    const info = await page.evaluate(() => ({ok: !!window.__episode?.v2, errors: window.__hookworld?.errors ?? window.__rig3c?.errors ?? [], have: window.__hookworld?.info?.have ?? window.__rig3c?.info?.have ?? null}));
    info.loadS = +((Date.now() - t0) / 1000).toFixed(1); info.pageErrors = perr; if (!info.ok) throw new Error(`${seg.loc}: page failed: ${[...info.errors, ...perr].join('; ').slice(0, 600)}`);
    return await fn(page, info); }
  finally { await browser.close().catch(() => {}); await server.close(); }
}
// synthetic cues for a board that has no voice (proof boards): every shot's vo spoken one word per second, in order
export function synthCues(layout) { let t = 0; const lines = layout.shots.map(s => ({words: s.vo.split(/\s+/).map(w => { const o = {w, start: t, end: t + .9}; t += 1; return o; })})); return {lines, duration: t, synthetic: true}; }
export const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
