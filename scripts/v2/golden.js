// scripts/v2/golden.js — S1 LOOK golden set (docs/STUDY_VOLZE.md §9): renders the four 1080×1920 stills of engine/fixtures/golden
// (look5: CC0 PBR plaza, HDRI sky, instanced crowd, hyperreal spectacle bust, AgX + DOF), s/frame per still (warm-up + n timed frames),
// G2 head fraction, build stats (fallbacks = maps/models the farm cache did not have) → <stills>/G*.png + <out>/golden.json.
//   node scripts/v2/golden.js [--frames 54,174,324 | --range 0-90] [--only NONE (no stills)] [--out review/golden] [--stills renders/golden] [--n 3] [--w 1080 --h 1920] [--flight renders/golden-flight --mp4 review/golden/S2-flight.mp4]
// S2: --flight renders the G5 flight (engine/fixtures/golden shots.json `flight`: 270×480, 60 fps, motion-blurred transitions) to <dir>/F0000.png…
// and, with --mp4, encodes it (ffmpeg, H.264 yuv420p, crf 18); golden.json gets the palette numbers of every still + the flight's blur frames.
import {writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {launch} from './browser.js';
import {startServer} from './server.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const FLIGHT_DIR = arg('--flight', null), MP4 = arg('--mp4', null), OUT = arg('--out', 'review/golden'), STILLS = arg('--stills', 'renders/golden'), N = +arg('--n', 3), W = +arg('--w', 1080), H = +arg('--h', 1920), ONLY = arg('--only', null), FRAMES = arg('--frames', null)?.split(',').map(Number) ?? null, RANGE = (arg('--range', null) ?? '0-1000000').split('-').map(Number);
mkdirSync(OUT, {recursive: true}); mkdirSync(STILLS, {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), report = {w: W, h: H, shots: []};
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const t0 = Date.now();
  await page.goto(`${server.url}/engine/fixtures/golden/index.html`); await page.waitForFunction(() => window.__golden || null, null, {timeout: 1800000});
  report.loadSeconds = (Date.now() - t0) / 1000;
  const info = await page.evaluate(() => ({stats: window.__golden.stats, shots: window.__golden.shots.map(s => s.id)}));
  report.build = info.stats;
  for (let i = 0; i < info.shots.length; i++) {
    if (ONLY && !info.shots[i].startsWith(ONLY)) continue;
    const r = await page.evaluate(([i, n, w, h]) => { const G = window.__golden; G.render(i, w, h); const ms = []; for (let k = 0; k < n; k++) ms.push(G.render(i, w, h)); const f = G.frame(i, w, h);
      return {ms, pos: f.pos, look: f.look, tris: G.triangles(), headFrac: G.headFrac(i)}; }, [i, N, W, H]);
    const png = await page.evaluate(([i, w, h]) => window.__golden.png(i, w, h), [i, W, H]);
    writeFileSync(`${STILLS}/${info.shots[i]}.png`, Buffer.from(png.split(',')[1], 'base64'));
    const sf = r.ms.reduce((a, b) => a + b, 0) / r.ms.length / 1000;
    const pal = await page.evaluate(i => window.__golden.palette(i), i);
    report.shots.push({shot: info.shots[i], sPerFrame: +sf.toFixed(3), pos: r.pos, look: r.look, triangles: Math.round(r.tris), ...(info.shots[i].startsWith('G2') ? {headFrac: r.headFrac} : {}), ...(pal ? {palette: {kind: pal.kind, fov: pal.fov, dof: pal.dof, fails: pal.fails, measure: Object.fromEntries(Object.entries(pal.measure).filter(([k]) => !['body', 'anchor', 'layerNames'].includes(k)).map(([k, v]) => k === 'head' ? [k, {x0: v.x0, x1: v.x1, y0: v.y0, y1: v.y1}] : [k, v]))}} : {})});
    console.log(info.shots[i], 's/frame', sf.toFixed(3), info.shots[i].startsWith('G2') ? 'headFrac ' + r.headFrac : '');
  }
  if (await page.evaluate(() => !!window.__golden.flight)) {   // R2c: the G5 camera poses per frame + the segments (scripts/v2/camgate.js), the hero fill calibration, always recorded
    const F0 = await page.evaluate(() => ({fps: window.__golden.flight.fps, frames: window.__golden.flight.frames}));
    report.flightCams = {fps: F0.fps, frames: F0.frames, segs: await page.evaluate(() => window.__golden.flight.segs.map(g => ({id: g.id, move: g.move ?? null, t: g.t}))), cams: await page.evaluate(N => Array.from({length: N}, (_, n) => window.__golden.flight.cam(n)), F0.frames)};
  }
  report.heroFill = await page.evaluate(() => window.__golden.fill);
  if (FLIGHT_DIR) {
    mkdirSync(FLIGHT_DIR, {recursive: true}); const F = await page.evaluate(() => ({fps: window.__golden.flight.fps, frames: window.__golden.flight.frames})), t1 = Date.now(), blur = [];
    const idx = FRAMES ?? Array.from({length: F.frames}, (_, n) => n).filter(n => n >= RANGE[0] && n < RANGE[1]);   // R2c farm: --frames 54,174,324 (golden:check) or --range 0-90 (one shard of the parallel flight render)
    for (const n of idx) { const r = await page.evaluate(n => window.__golden.flight.png(n, 270, 480), n); writeFileSync(`${FLIGHT_DIR}/F${String(n).padStart(4, '0')}.png`, Buffer.from(r.png.split(',')[1], 'base64')); if (r.blur) blur.push([n, r.sub]); }
    report.flight = {fps: F.fps, frames: F.frames, w: 270, h: 480, seconds: (Date.now() - t1) / 1000, blurFrames: blur.length, blur};
    console.log('flight', F.frames, 'frames', report.flight.seconds, 's', blur.length, 'blurred');
    if (MP4) { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(F.fps), '-i', `${FLIGHT_DIR}/F%04d.png`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', MP4]); report.flight.mp4 = MP4; }
  }
  report.errors = errors.slice(0, 8);
} finally { await browser.close(); await server.close(); }
writeFileSync(`${OUT}/golden.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify({fallbacks: report.build?.fallbacks, props: report.build?.props, crowd: report.build?.crowd, errors: report.errors}));
