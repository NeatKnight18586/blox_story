// scripts/v2/movesheet.js — R2b MOVEMENT review (engine/fixtures/move): review/move/move-sheet.png (every played Roblox clip + every spring story pose,
// 4 frames each, the hero and one crowd actor, ≤ 1600 px), review/move/move-test.mp4 (10 s, 60 fps, 540×960 phone clip in the golden plaza: the hero
// walks in, stops, a spring pose on a word, waves; the crowd idles), review/move/move-test-sheet.png (1 cell / s) + review/move/move.json (gates:
// R6 joints on every rendered frame, the pure move gate scripts/v2/movegate.js, crowd ≤ 10 % moving, character surface, clips found).
// Roblox clips + face pack come from the gitignored cache (D6): run on the farm (request line `movesheet`).
//   node scripts/v2/movesheet.js [--out review/move] [--frames renders/move-clip] [--no-clip] [--clip-frames 600]
import {writeFileSync, mkdirSync, rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {moveGate} from './movegate.js';
import {judgeCam, rootSpeed} from './camgate.js';
import {deltaE2000} from '../../avatar-style/deltae.js';
import {JOINT_GAP, JOINT_PEN} from '../../engine/r6.js';
import {readFileSync as _rf} from 'node:fs';
const SWEATER_T = (() => { try { return JSON.parse(_rf('cast/hero.json', 'utf8')).HERO.targets?.sweater; } catch { return null; } })() ?? '#8F98BA';   // D16: the hero cast's rendered sweater colour
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'review/move'), FR = arg('--frames', 'renders/move-clip'), NOCLIP = process.argv.includes('--no-clip'), ONLY_SIDE = process.argv.includes('--side-only'), NF = +arg('--clip-frames', 600);
mkdirSync(OUT, {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), R = {gate: moveGate()};
const errs = page => { const e = []; page.on('pageerror', x => e.push(x.message)); page.on('console', m => m.type() === 'error' && !/404|Failed to load resource/.test(m.text()) && e.push(m.text())); return e; };
try {
  { const page = await browser.newPage({viewport: {width: 400, height: 400}}), e = errs(page);
    await page.goto(`${server.url}/engine/fixtures/move/index.html?mode=sheet`); await page.waitForFunction(() => window.__move || null, null, {timeout: 600000});
    const t0 = Date.now(), png = await page.evaluate(() => window.__move.sheet(8, 200, 128, 14));
    writeFileSync(`${OUT}/move-sheet.png`, Buffer.from(png.split(',')[1], 'base64'));
    R.sheet = await page.evaluate(() => ({items: window.__move.items, have: window.__move.have, sources: window.__move.sources, pack: window.__move.pack, gates: window.__move.gates, surface: window.__move.surface()}));
    R.sheet.seconds = (Date.now() - t0) / 1000; R.sheet.errors = e.slice(0, 5); await page.close(); }
  { const page = await browser.newPage({viewport: {width: 400, height: 400}}), e = errs(page);   // R2b2: walk-side.png (before / after, 12 frames, side view)
    await page.goto(`${server.url}/engine/fixtures/move/index.html?mode=side`); await page.waitForFunction(() => window.__move || null, null, {timeout: 600000});
    const png = await page.evaluate(() => window.__move.sheet()); writeFileSync(`${OUT}/walk-side.png`, Buffer.from(png.split(',')[1], 'base64'));
    R.side = await page.evaluate(() => ({runs: window.__move.runs, gates: window.__move.gates})); R.side.errors = e.slice(0, 5); await page.close(); }
  if (ONLY_SIDE) throw Object.assign(new Error('side only'), {sideOnly: true});
  if (!NOCLIP) { const page = await browser.newPage({viewport: {width: 540, height: 960}}), e = errs(page);
    await page.goto(`${server.url}/engine/fixtures/move/index.html?mode=clip`); await page.waitForFunction(() => window.__move || null, null, {timeout: 1800000});
    rmSync(FR, {recursive: true, force: true}); mkdirSync(FR, {recursive: true}); const t0 = Date.now(), n = Math.min(NF, await page.evaluate(() => window.__move.clip.frames));
    for (let f = 0; f < n; f++) { const png = await page.evaluate(f => window.__move.clip.png(f, 540, 960), f); writeFileSync(`${FR}/F${String(f).padStart(4, '0')}.png`, Buffer.from(png.split(',')[1], 'base64')); if (f % 60 === 0) console.log('frame', f, ((Date.now() - t0) / 1000).toFixed(0), 's'); }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '60', '-i', `${FR}/F%04d.png`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', `${OUT}/move-test.mp4`]);
    const sweaterPx = await page.evaluate(() => window.__move.clip.sweater(300, 540, 960));   // R2c: the sweater under look5 at 5 s (the hero faces the camera)
    R.clip = await page.evaluate(() => ({have: window.__move.have, pack: window.__move.pack, fallbacks: window.__move.fallbacks, gates: window.__move.gates, crowdMax: window.__move.crowdMax(), cap: window.__move.cap, walk: window.__move.walk, cams: window.__move.clip.cams(), root: window.__move.clip.root(),
      timeline: window.__move.log().filter(x => x.n % 30 === 0).map(x => `${(x.n / 60).toFixed(1)} ${x.clip}${x.posing ? ' +pose' : ''} ${x.face}`)}));
    R.clip.sweater = {fillK: await page.evaluate(() => window.__move.clip.fillK), ...sweaterPx, target: SWEATER_T, deltaE: sweaterPx?.hex ? +deltaE2000(sweaterPx.hex, SWEATER_T).toFixed(2) : null}; R.clip.frames = n; R.clip.seconds = (Date.now() - t0) / 1000; R.clip.errors = e.slice(0, 5); await page.close(); }
} catch (e) { if (!e.sideOnly) throw e; } finally { await browser.close(); server.close?.(); }
const jg = Math.max(R.sheet?.gates.gap ?? 0, R.clip?.gates.gap ?? 0), jp = Math.max(R.sheet?.gates.pen ?? 0, R.clip?.gates.pen ?? 0);
R.pass = {joints: jg <= JOINT_GAP && jp <= JOINT_PEN, moveGate: R.gate.pass, surface: !(R.sheet?.surface.bad.length) && !!R.sheet?.surface.faceDecalIsPack, clips: (R.sheet?.have.length ?? 0) >= 11,
  crowd: !R.clip || R.clip.crowdMax <= R.clip.cap, sweater: !R.clip || (R.clip.sweater.deltaE != null && R.clip.sweater.deltaE <= 6), camera: !R.clip || (judgeCam(R.clip.cams).pass && rootSpeed(R.clip.root.x, R.clip.root.cruise).pass), pack: !!R.sheet?.pack.loaded && !R.sheet.pack.missing.length};
writeFileSync(`${OUT}/move.json`, JSON.stringify(R, null, 1));
const P = k => (R.pass[k] ? 'PASS' : 'FAIL') + ' ' + k;
console.log([P('joints') + ` (every rendered frame: gap ${jg.toFixed(4)}, pen ${jp.toFixed(4)})`, P('moveGate') + ` (slide ${JSON.stringify(R.gate.slide)})`, P('surface'), P('clips') + ` (${R.sheet?.have.length})`, P('crowd') + ` (${R.clip?.crowdMax}/${R.clip?.cap})`, P('camera') + ` (camera position + aim continuous, root speed constant)`, P('sweater') + ` (dE ${R.clip?.sweater?.deltaE} vs #8F98BA, ≤ 6)`, P('pack') + ` (visemes ${R.sheet?.pack.visemes?.length})`].join('\n'));
