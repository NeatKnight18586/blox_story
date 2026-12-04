// scripts/v2/camcurves.js — R2c review/move/cam-curves.png data (owner 2026-12-04): the CAMERA speed and the ROOT speed over time of the move test, BEFORE (R2b2: the per-step root
// pulses, the raw-root follow camera) and AFTER (R2c: constant ground speed, the steady proxy camera). Pure node (the Roblox clips come from the farm cache, D6): the same walk,
// the same 0.2 → 2.0 s gait request, the same camera numbers as engine/fixtures/move/move.js.   node scripts/v2/camcurves.js [--out review/move]   then scripts/v2/camcurves.py draws the PNG.
import {writeFileSync, mkdirSync} from 'node:fs';
import {gait} from '../../engine/rbxclips.js';
import {steadyProxy, deadStuds, STEADY} from '../../engine/steadycam.js';
import {loadRbx2} from './smoothgate.js';

const FPS = 60, DUR = 10, MARK0 = -2, a = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, OUT = a('--out', 'review/move');
const frameH = 2 * 19 * Math.tan(40 * Math.PI / 360);
function curves(reg, steady) {
  const g = gait(reg, 'rbx_walk', {t0: .2, t1: 2.0}), start = MARK0 - g.D, x = t => start + g.travel(t);
  const prox = steady ? steadyProxy(t => [x(t), 0, 0], DUR, {dead: deadStuds(frameH, 9 / 16, STEADY.dead)}) : null;
  const cam = t => (steady ? prox.at(t)[0] : Math.max(start + 4.5, Math.min(MARK0, x(t)))) + .4;
  const root = [], camV = [], off = [];
  for (let f = 1; f < DUR * FPS; f++) { const t = f / FPS; root.push(+((x(t) - x(t - 1 / FPS)) * FPS).toFixed(4)); camV.push(+((cam(t) - cam(t - 1 / FPS)) * FPS).toFixed(4)); off.push(+(x(t) - (cam(t) - .4)).toFixed(3)); }
  return {root, cam: camV, heroOffsetFromCentre: off, D: +g.D.toFixed(2), ts: +g.ts.toFixed(3), tStop: +g.tStop.toFixed(3)};
}
const before = loadRbx2({r2b2: true}), after = loadRbx2({});
if (!before.found) { console.log('no Roblox clips in the cache (farm only, D6): nothing to draw'); process.exit(1); }
const R = {fps: FPS, dur: DUR, before: curves(before.reg, false), after: curves(after.reg, true)};
const dev = v => { const m = v.slice(60, 100); const mean = m.reduce((s, x) => s + x, 0) / m.length; return Math.max(...m.map(x => Math.abs(x - mean) / mean)); };
R.summary = {rootCruiseDeviationBefore: +dev(R.before.root).toFixed(4), rootCruiseDeviationAfter: +dev(R.after.root).toFixed(4), maxCamSpeedBefore: +Math.max(...R.before.cam).toFixed(2), maxCamSpeedAfter: +Math.max(...R.after.cam).toFixed(2),
  maxCamAccelBefore: +Math.max(...R.before.cam.slice(1).map((v, i) => Math.abs(v - R.before.cam[i]) * FPS)).toFixed(2), maxCamAccelAfter: +Math.max(...R.after.cam.slice(1).map((v, i) => Math.abs(v - R.after.cam[i]) * FPS)).toFixed(2)};
mkdirSync(OUT, {recursive: true}); writeFileSync(`${OUT}/cam-curves.json`, JSON.stringify(R)); console.log('cam-curves.json', JSON.stringify(R.summary));
