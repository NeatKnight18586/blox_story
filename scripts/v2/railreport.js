// scripts/v2/railreport.js — CAMERA V2 flight rail report for a format 8 spec (engine/flight.js through engine/episode.js, the real scene's
// clearance): per flight shot the stops (arrival, camY, fov, drift, framing error, clearance), segments (speed, whip, arc), path-check warnings and
// clearance fixes, the per-frame camera (60 Hz path + motion-blur flag + screen speed) and the actors' marks at every arrival.
//   node scripts/v2/railreport.js --spec <episode.json> --out <rail.json>      (then: python3 scripts/v2/railmap.py <rail.json> <rail-path.png>)
import {writeFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; }, spec = arg('spec'), out = arg('out');
if (!spec || !out) { console.error('usage: railreport.js --spec <episode.json> --out <rail.json>'); process.exit(2); }
const server = await startServer(process.cwd()), b = await launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(spec)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 180000});
const r = await p.evaluate(() => { const E = window.__episode, F = E.flight; if (!F) return null; const shots = F.shots(), res = {fps: E.FPS, frames: E.FRAMES, shots: []};
  for (const s of shots) { const cams = []; for (let n = s.start; n < s.start + s.frames; n++) cams.push(F.cam(n)); const rep = F.report(s.id);
    res.shots.push({...s, report: rep, path: cams.map(c => c.position.map(v => +v.toFixed(3))), blur: cams.map((c, i) => c.blur ? s.start + i : -1).filter(n => n >= 0), speed: cams.map(c => +c.speed.toFixed(4)),
      marks: rep.stops.map(st => ({t: st.arrive, marks: F.marks(s.start + Math.round(st.arrive * E.FPS))}))}); }
  return res; });
if (!r) { console.error('not a format 8 flight spec'); process.exit(1); }
r.spec = spec; r.blurred = r.shots.reduce((a, s) => a + s.blur.length, 0); r.warnings = r.shots.flatMap(s => s.report.warnings.map(w => `${s.id}: ${w}`)); r.log = r.shots.flatMap(s => s.report.log.map(w => `${s.id}: ${w}`));
writeFileSync(out, JSON.stringify(r)); console.log(JSON.stringify({out, shots: r.shots.length, frames: r.frames, blurred: r.blurred, warnings: r.warnings, clearanceFixes: r.log}, null, 1));
if (errs.length) console.error(errs.join('\n'));
await b.close(); process.exit(0);
