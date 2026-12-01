// npm run v2:framecheck -- --spec <format 8 episode.json> [--out <json>]   (L1-FIX, owner 2026-12-01) MEASURED framing of every flight stop's ARRIVAL frame.
//   frame / reveal stop (actor): the rendered subject box (readMeasure): height share 45–65 %, face (head box centre) in the upper third, headroom ≥ 10 %;
//     plus the camera numbers (distance 5–8, camera height 2.5–3.2, pitch −5…+8°, a second element behind the subject, no lens inside 4 studs of a face).
//   establish stop: altitude 12–22, pitch 20–35° down, horizon in the top 15–30 %, the whole place inside the frame.
//   crash stop: the declared target centred, ≥ 2.5 studs over the ground, ≤ 10 % of the frame is ground.
//   follow stop (prop): reported only. FAIL (exit 1) when any judged stop is outside its targets. Pure judges: engine/flight.js frameJudge / establishJudge / crashJudge.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import path from 'node:path';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {frameJudge, FLIGHT} from '../../engine/flight.js';

// the rendered-silhouette judge (box = the subject's pixel silhouette: engine/episode.js flightSilhouette) for the same targets (pure, tested): box {y0, y1, h} and head box {y0, y1} are fractions of the frame height from the top
export const boxJudge = (box, head, F = FLIGHT.frame) => { const f = [], pc = v => `${(v * 100).toFixed(0)} %`;
  if (!box) return ['subject box not measured'];
  if (box.h < F.h[0] - 1e-6 || box.h > F.h[1] + 1e-6) f.push(`rendered silhouette height ${pc(box.h)} (${pc(F.h[0])}–${pc(F.h[1])})`);
  if (box.y0 < F.headroom - 1e-6) f.push(`rendered headroom ${pc(box.y0)} (≥ ${pc(F.headroom)})`);
  if (head) { const fy = (head.y0 + head.y1) / 2; if (fy > F.faceTop + 1e-6) f.push(`rendered face centre at ${pc(fy)} from the top (≤ ${pc(F.faceTop)})`); } else f.push('head box not measured');
  return f; };

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; }, specPath = arg('spec');
  if (!specPath) { console.error('usage: framecheck.js --spec <format 8 episode.json> [--out file.json]'); process.exit(2); }
  const spec = JSON.parse(readFileSync(specPath, 'utf8')), server = await startServer(), browser = await launch(); let rows;
  try {
    const page = await browser.newPage({viewport: {width: 360, height: 640}}), errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(specPath)}&aa=0`);
    await page.waitForFunction(() => window.__episode || document.title === 'error', null, {timeout: 240000});
    if (errs.length) throw Error(errs.join('; '));
    rows = await page.evaluate(() => { const E = window.__episode, F = E.flight, out = []; if (!F) return null;
      for (const s of F.shots()) { F.cam(s.start); const rep = F.report(s.id); for (const st of rep.stops) { const n = s.start + Math.round(st.arrive * E.FPS), row = {shot: s.id, stop: st.i, type: st.type, word: st.word, subject: st.subject, frame: n, t: st.arrive, m: st.measure};
          if (st.measure?.kind === 'frame' && st.subject) { const r = E.readMeasure(n, {subject: st.subject}), sl = F.sil(n, st.subject); row.box = sl ? {y0: sl.top, y1: sl.bottom, h: sl.h, clipped: sl.clippedTop || sl.clippedBottom} : null; row.head = r.head?.box ? {y0: r.head.box.y0, y1: r.head.box.y1} : null; }
          out.push(row); } }
      return out; });
  } finally { await browser.close(); await server.close(); }
  if (!rows) { console.error('not a format 8 flight spec'); process.exit(1); }
  const fmt = v => typeof v === 'number' ? +v.toFixed(2) : v;
  for (const r of rows) { r.fails = [...(r.m?.fails ?? []), ...(r.m?.kind === 'frame' && r.box !== undefined ? boxJudge(r.box, r.head) : [])]; r.judged = !!r.m; r.ok = r.fails.length === 0; }
  for (const r of rows) console.log(`${r.ok ? 'PASS' : r.judged ? 'FAIL' : 'n/a '} ${r.shot}#${r.stop} ${r.type.padEnd(9)} ${String(r.word ?? '').padEnd(9)} t ${r.t}  ` + (r.m ? (r.m.kind === 'frame' ? `dist ${fmt(r.m.dist)} camH ${fmt(r.m.camH)} pitch ${fmt(r.m.pitch)}° h ${fmt(r.m.h * 100)}% (sil ${r.box ? fmt(r.box.h * 100) : '-'}%) face ${fmt(r.m.faceY * 100)}% (head ${r.head ? fmt((r.head.y0 + r.head.y1) * 50) : '-'}%) headroom ${fmt(r.m.headroom * 100)}% (sil ${r.box ? fmt(r.box.y0 * 100) : '-'}%) second ${r.m.second ?? 'NONE'}`
    : r.m.kind === 'establish' ? `alt ${fmt(r.m.alt)} pitch ${fmt(r.m.pitch)}° horizon ${fmt(r.m.horizonTop * 100)}% inside ${r.m.placeInside}` : `centre err ${fmt(r.m.centreErr * 100)}% up ${fmt(r.m.targetUp)} ground ${fmt(r.m.groundShare * 100)}% dark ${r.m.dark}`) : '(not judged: prop / dutch)') + (r.fails.length ? '\n     ' + r.fails.join('; ') : ''));
  const bad = rows.filter(r => r.judged && !r.ok), o = arg('out'); if (o) { mkdirSync(path.dirname(o), {recursive: true}); writeFileSync(o, JSON.stringify({spec: specPath, limits: FLIGHT.frame, rows}, null, 1)); }
  console.log(JSON.stringify({stops: rows.length, judged: rows.filter(r => r.judged).length, fail: bad.length, result: bad.length ? 'FAIL' : 'PASS'}));
  process.exitCode = bad.length ? 1 : 0;
}
