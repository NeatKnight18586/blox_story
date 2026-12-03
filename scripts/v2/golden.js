// scripts/v2/golden.js — S1 LOOK golden set (docs/STUDY_VOLZE.md §9): renders the four 1080×1920 stills of engine/fixtures/golden
// (look5: CC0 PBR plaza, HDRI sky, instanced crowd, hyperreal spectacle bust, AgX + DOF), s/frame per still (warm-up + n timed frames),
// G2 head fraction, build stats (fallbacks = maps/models the farm cache did not have) → <stills>/G*.png + <out>/golden.json.
//   node scripts/v2/golden.js [--out review/golden] [--stills renders/golden] [--n 3] [--w 1080 --h 1920]
import {writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'review/golden'), STILLS = arg('--stills', 'renders/golden'), N = +arg('--n', 3), W = +arg('--w', 1080), H = +arg('--h', 1920), ONLY = arg('--only', null);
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
    report.shots.push({shot: info.shots[i], sPerFrame: +sf.toFixed(3), pos: r.pos, look: r.look, triangles: Math.round(r.tris), ...(info.shots[i].startsWith('G2') ? {headFrac: r.headFrac} : {})});
    console.log(info.shots[i], 's/frame', sf.toFixed(3), info.shots[i].startsWith('G2') ? 'headFrac ' + r.headFrac : '');
  }
  report.errors = errors.slice(0, 8);
} finally { await browser.close(); await server.close(); }
writeFileSync(`${OUT}/golden.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify({fallbacks: report.build?.fallbacks, props: report.build?.props, crowd: report.build?.crowd, errors: report.errors}));
