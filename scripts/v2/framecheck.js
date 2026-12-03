// S2 CAMERA (owner D2, 2026-12-03): the lowWide targets below are RETIRED → reported as WARN; FAIL stays for establish / crash, dwell, hold, background,
// pan, pass-bys, and is added for the face cut by a frame edge + an untextured / single-colour blob > 15 % (blobShare). `--golden` = the S2 golden check (framecheck5.js).
// npm run v2:framecheck -- --spec <format 8 episode.json> [--out <json>]   (L1-FIX, owner 2026-12-01) MEASURED framing of every flight stop's ARRIVAL frame.
//   frame / reveal stop (actor): the rendered subject box (readMeasure): height share 45–65 %, face (head box centre) in the upper third, headroom ≥ 10 %;
//     plus the camera numbers (distance 5–8, camera height 2.5–3.2, pitch −10…+10°, lens 28–35 mm equivalent at the arrival (owner 2026-12-01), a second element behind the subject, no lens inside 4 studs of a face).
//   establish stop: altitude 12–22, pitch 20–35° down, horizon in the top 15–30 %, the whole place inside the frame.
//   crash stop: the declared target centred, ≥ 2.5 studs over the ground, ≤ 10 % of the frame is ground.
//   L1-FIX 2 (owner review): DWELL (the subject is still on screen 0.5 s after its arrival), NO DEAD ENDING (the camera moves ≥ 2 % of its distance in every 0.5 s: report.hold), BACKGROUND
//   (every framed frame: ≤ 75 % of the non-subject pixels are ground, ≥ 50 % of the top 30 % is not), PASS-BYS (measured per frame: another body nearer than the subject covers ≤ 35 %, ≤ 0.35 s per run,
//   never touches the face box, blurred when > 15 %).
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

export const BG = {ground: .75, top: .5}, PASS = {share: .35, dur: .35, blurShare: .15, min: .05};
export const bgJudge = b => { const f = []; if (!b) return ['background not measured']; if (b.ground > BG.ground + 1e-9) f.push(`ground fills ${(b.ground * 100).toFixed(0)} % behind the subject (≤ ${BG.ground * 100} %)`); if (b.topNonGround < BG.top - 1e-9) f.push(`only ${(b.topNonGround * 100).toFixed(0)} % of the top 30 % is background (≥ ${BG.top * 100} %)`); return f; };
// frames: [{t, cover, face, blur}] at one fps → the pass-by runs and the failures
export function passJudge(frames, fps) {
  const runs = []; let cur = null;
  for (const f of frames) { if (f.cover >= PASS.min) { if (!cur) { cur = {t0: f.t, max: 0, face: false, blur: true, n: 0}; runs.push(cur); } cur.max = Math.max(cur.max, f.cover); cur.face ||= f.face; if (f.cover > PASS.blurShare && !f.blur) cur.blur = false; cur.n++; cur.t1 = f.t; } else cur = null; }
  for (const r of runs) { r.dur = +((r.n) / fps).toFixed(3); r.fails = [r.max > PASS.share + 1e-9 && `covers ${(r.max * 100).toFixed(0)} % (≤ ${PASS.share * 100})`, r.dur > PASS.dur + 1e-9 && `lasts ${r.dur} s (≤ ${PASS.dur})`, r.face && 'touches the face box', r.max > PASS.blurShare && !r.blur && 'not motion-blurred'].filter(Boolean); }
  return runs;
}

export {BLOB, blobShare, faceCut} from './blob5.js';
import {BLOB, blobShare} from './blob5.js';

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; }, specPath = arg('spec');
  if (argv.includes('--golden')) { const {goldenCheck} = await import('./framecheck5.js'); const R = await goldenCheck({out: arg('out', 'review/golden/framecheck.json'), quick: argv.includes('--quick')}); process.exit(R.result === 'PASS' ? 0 : 1); }   // S2 CAMERA: the golden stills + G5 flight
  if (!specPath) { console.error('usage: framecheck.js --spec <format 8 episode.json> [--out file.json]'); process.exit(2); }
  const spec = JSON.parse(readFileSync(specPath, 'utf8')), server = await startServer(), browser = await launch(); let rows, extra;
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
    if (rows) for (const r of rows) if (['frame', 'reveal'].includes(r.type)) { const px = await page.evaluate(n => { const E = window.__episode; E.renderFrame(n, 270, 480); const src = document.querySelector('canvas'), c = document.createElement('canvas'); c.width = 270; c.height = 480; const x = c.getContext('2d'); x.drawImage(src, 0, 0, 270, 480);
        const d = x.getImageData(0, 0, 270, 480).data; let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768)); return btoa(s); }, r.frame); r.blob = blobShare(Buffer.from(px, 'base64'), 270, 480); }
    extra = await page.evaluate(() => { const E = window.__episode, F = E.flight, out = {bg: [], pass: [], dwell: [], hold: [], pan: []};
      for (const s of F.shots()) { F.cam(s.start); const rep = F.report(s.id), st = rep.stops, fps = E.FPS; out.hold.push({shot: s.id, ...rep.hold}); { const p = E.flight.pan(s.id); out.pan.push({shot: s.id, peak: p.peak, at: p.at, framed: p.framedFrames, perStop: p.perStop}); }
        st.forEach((x, k) => { if (!['frame', 'reveal'].includes(x.type) || !x.subject) return; const n0 = s.start + Math.round(x.arrive * fps), nxt = st[k + 1] ? s.start + Math.round(st[k + 1].arrive * fps) : s.start + s.frames - 1, nEnd = Math.min(s.start + s.frames - 1, k === st.length - 1 ? nxt : nxt - 18);
          const after = Math.min(nEnd, n0 + 30), sil = F.sil(after, x.subject); out.dwell.push({shot: s.id, stop: k, subject: x.subject, t: +((after - s.start) / fps).toFixed(2), onScreen: !!sil && sil.x1 > 0 && sil.x0 < 1});
          const bgF = [n0, Math.min(nEnd, n0 + 20)]; if (k === st.length - 1) for (let n = n0 + 30; n <= nEnd; n += 30) bgF.push(n); for (const n of [...new Set(bgF)]) out.bg.push({shot: s.id, stop: k, subject: x.subject, frame: n, t: +((n - s.start) / fps).toFixed(2), ...F.bg(n, x.subject)});
          const fr = []; for (let n = Math.max(s.start, n0 - 18); n <= nEnd; n += 2) { const p = F.passAt(n, x.subject); fr.push({t: +((n - s.start) / fps).toFixed(3), cover: p?.cover ?? 0, face: !!p?.face, blur: !!F.cam(n)?.blur}); } out.pass.push({shot: s.id, stop: k, subject: x.subject, frames: fr}); }); }
      return out; });
  } finally { await browser.close(); await server.close(); }
  if (!rows) { console.error('not a format 8 flight spec'); process.exit(1); }
  const fmt = v => typeof v === 'number' ? +v.toFixed(2) : v;
  // S2 (owner D2, 2026-12-03): the lowWide targets (frame stops: frameJudge + the rendered-silhouette boxJudge) are RETIRED → WARN; the face cut by a frame edge and an
  // untextured / single-colour blob > 15 % of the arrival frame are FAIL; establish / crash rows keep their FAIL judges
  for (const r of rows) { const lw = r.m?.kind === 'frame' ? [...(r.m?.fails ?? []), ...(r.box !== undefined ? boxJudge(r.box, r.head) : [])] : []; r.warn = lw;
    r.fails = r.m?.kind === 'frame' ? [] : [...(r.m?.fails ?? [])]; if (r.m?.kind === 'frame' && r.head && (r.head.y0 < 0 || r.head.y1 > 1)) r.fails.push('the face is cut by a frame edge');
    if (r.blob && !r.blob.ok) r.fails.push(`an untextured / single-colour area covers ${(r.blob.share * 100).toFixed(1)} % (≤ ${BLOB.max * 100} %)`); r.judged = !!r.m; r.ok = r.fails.length === 0; }
  for (const r of rows) console.log(`${r.ok ? (r.warn?.length ? 'WARN' : 'PASS') : r.judged ? 'FAIL' : 'n/a '} ${r.shot}#${r.stop} ${r.type.padEnd(9)} ${String(r.word ?? '').padEnd(9)} t ${r.t}  ` + (r.m ? (r.m.kind === 'frame' ? `dist ${fmt(r.m.dist)} camH ${fmt(r.m.camH)} pitch ${fmt(r.m.pitch)}° lens ${fmt(24 * 16 / 9 / (2 * Math.tan(r.m.fov * Math.PI / 360)))} mm h ${fmt(r.m.h * 100)}% (sil ${r.box ? fmt(r.box.h * 100) : '-'}%) face ${fmt(r.m.faceY * 100)}% (head ${r.head ? fmt((r.head.y0 + r.head.y1) * 50) : '-'}%) headroom ${fmt(r.m.headroom * 100)}% (sil ${r.box ? fmt(r.box.y0 * 100) : '-'}%) second ${r.m.second ?? 'NONE'}`
    : r.m.kind === 'establish' ? `alt ${fmt(r.m.alt)} pitch ${fmt(r.m.pitch)}° horizon ${fmt(r.m.horizonTop * 100)}% inside ${r.m.placeInside}` : `centre err ${fmt(r.m.centreErr * 100)}% up ${fmt(r.m.targetUp)} ground ${fmt(r.m.groundShare * 100)}% dark ${r.m.dark}`) : '(not judged: prop / dutch)') + (r.fails.length ? '\n     ' + r.fails.join('; ') : '') + (r.warn?.length ? '\n     WARN (retired lowWide) ' + r.warn.join('; ') : ''));
  const ex = {dwell: extra.dwell.map(d => ({...d, ok: d.onScreen})), hold: extra.hold.map(h => ({...h, ok: h.min >= FLIGHT.hold.min - 1e-9})), bg: extra.bg.map(b => ({...b, fails: bgJudge(b), ok: !bgJudge(b).length})),
    pan: extra.pan.map(p => ({...p, ok: p.peak <= .35 + 1e-9})), pass: extra.pass.map(p => ({shot: p.shot, stop: p.stop, subject: p.subject, runs: passJudge(p.frames, 30).map(r => ({...r, ok: !r.fails.length}))}))};
  for (const d of ex.dwell) console.log(`${d.ok ? 'PASS' : 'FAIL'} dwell ${d.shot}#${d.stop} ${d.subject}: ${d.onScreen ? 'on screen' : 'OFF-SCREEN'} at ${d.t} s (0.5 s after arrival)`);
  for (const h of ex.hold) console.log(`${h.ok ? 'PASS' : 'FAIL'} hold ${h.shot}: least camera travel in any 0.5 s window ${(h.min * 100).toFixed(1)} % of its distance at ${h.at} s (≥ ${FLIGHT.hold.min * 100} %)`);
  for (const p of ex.pan) console.log(`${p.ok ? 'PASS' : 'FAIL'} pan ${p.shot}: subject drift in the DWELL windows peaks ${(p.peak * 100).toFixed(1)} %/s at ${p.at} s over ${p.framed} frames (≤ 35 %/s; per stop ${p.perStop.filter(x => x.frames).map(x => `#${x.stop} ${(x.peak * 100).toFixed(0)}`).join(', ')})`);
  for (const b of ex.bg) if (!b.ok) console.log(`FAIL background ${b.shot}#${b.stop} ${b.subject} t ${b.t}: ${b.fails.join('; ')}`);
  console.log(`background: ${ex.bg.filter(b => b.ok).length}/${ex.bg.length} frames PASS (worst ground ${(Math.max(...ex.bg.map(b => b.ground)) * 100).toFixed(0)} %, least top-30 % background ${(Math.min(...ex.bg.map(b => b.topNonGround)) * 100).toFixed(0)} %)`);
  for (const p of ex.pass) for (const r of p.runs) console.log(`${r.ok ? 'PASS' : 'FAIL'} pass-by ${p.shot}#${p.stop} ${p.subject}: ${r.t0}–${r.t1} s covers ${(r.max * 100).toFixed(0)} % for ${r.dur} s${r.face ? ', touches the face' : ''}${r.blur ? ', blurred' : ''}${r.fails.length ? ' → ' + r.fails.join('; ') : ''}`);
  const bad = rows.filter(r => r.judged && !r.ok), o = arg('out'); const exBad = [...ex.dwell.filter(d => !d.ok), ...ex.hold.filter(h => !h.ok), ...ex.pan.filter(p => !p.ok), ...ex.bg.filter(b => !b.ok), ...ex.pass.flatMap(p => p.runs.filter(r => !r.ok))]; if (o) { mkdirSync(path.dirname(o), {recursive: true}); writeFileSync(o, JSON.stringify({spec: specPath, limits: FLIGHT.frame, rows, ...ex}, null, 1)); }
  console.log(JSON.stringify({stops: rows.length, judged: rows.filter(r => r.judged).length, fail: bad.length, extraFail: exBad.length, result: bad.length || exBad.length ? 'FAIL' : 'PASS'}));
  process.exitCode = bad.length || exBad.length ? 1 : 0;
}
