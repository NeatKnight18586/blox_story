// scripts/v2/fleet.js — SHIP-1b FLEET KIT renders (engine/fixtures/fleet; the farm job `fleet`, after fleet-prep.js filled the Roblox cache frames).
//   --smoke: every shot + 2 drift frames drawn at 108 x 192 and thrown away (shader compile + page errors only; no picture is kept)
//   SHIP-1c: --cands renders/fleet-cands [--cw 270 --ch 480] [--cjson review/sea/cams.json] = every numbered camera candidate (HERO34 / DECK / ROPE 9 each, F1 3) + its gate
//   SHIP-3: default = the 3 Poly Haven ships; --roblox = the Roblox ships (opt-in, the SHIP-2 picture). Shards: --only F1_dusk,DECK (stills) · --life-range 0-24 · --sat DECK (crew vs ship saturation at the still size) · --nofloat
//   node scripts/v2/fleet.js [--smoke] [--cands dir] [--stills renders/fleet] [--w 1080 --h 1920] [--phone F1_dusk] [--flight renders/fleet-flight --fw 1080 --fh 1920] [--json review/sea/fleet.json]
// Stills at w × h (s/frame timed on a second render after a warm-up, total triangles drawn), F1 again at phone width 390 px, the 4 s drift, the floating
// test as rendered (every hull's waterline vs the sea under it, 20 s) and the fixture stats (models, tris full / LOD, ropes, clashes, spokes).
import {writeFileSync, mkdirSync, existsSync, readFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OLD = process.argv.includes('--old'), ROBLOX = process.argv.includes('--roblox'), ONLY = arg('--only', null), LRANGE = arg('--life-range', null), SAT = arg('--sat', null), NOFLOAT = process.argv.includes('--nofloat'), LIFE = arg('--life', null);   // SHIP-2: --old = the SHIP-1c picture (BEFORE), --life dir = the 4 s H4 life clip frames (60 fps)
const SMOKE = process.argv.includes('--smoke'), STILLS = arg('--stills', null), W = +arg('--w', 1080), H = +arg('--h', 1920), PHONE = arg('--phone', 'F1_dusk'), FLIGHT = arg('--flight', null), FW = +arg('--fw', 1080), FH = +arg('--fh', 1920), JSON_OUT = arg('--json', null), CANDS = arg('--cands', null), CW = +arg('--cw', 270), CH = +arg('--ch', 480), CJSON = arg('--cjson', null), CKINDS = arg('--ckinds', null);
const server = await startServer(process.cwd()), browser = await launch(), rep = JSON_OUT && existsSync(JSON_OUT) ? JSON.parse(readFileSync(JSON_OUT, 'utf8')) : {};
const save = (f, png) => writeFileSync(f, Buffer.from(png.split(',')[1], 'base64'));
let rc = 0;
try {
  const page = await browser.newPage({viewport: {width: 360, height: 640}}), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text())); page.on('response', r => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(server.url, '')}`));
  const t0 = Date.now(); await page.goto(`${server.url}/engine/fixtures/fleet/index.html${OLD ? '?old' : ROBLOX ? '?roblox' : ''}`);
  await page.waitForFunction(() => window.__fleet?.ready || null, null, {timeout: 900000}).catch(e => { console.error(errors.join('\n')); throw e; });
  rep.loadSeconds = (Date.now() - t0) / 1000; rep.stats = await page.evaluate(() => window.__fleet.stats); console.log('stats', JSON.stringify(rep.stats));
  if (SMOKE) { const n = await page.evaluate(() => window.__fleet.shots.length); for (let i = 0; i < n; i++) await page.evaluate(([i]) => window.__fleet.render(i, 108, 192), [i]);
    for (const k of [0, 60]) await page.evaluate(([k]) => window.__fleet.flight.png(k, 108, 192), [k]); console.log('smoke: drew', n, 'shots + 2 drift frames at 108 x 192 (discarded)'); }
  if (CANDS) { mkdirSync(CANDS, {recursive: true}); const n = await page.evaluate(() => window.__fleet.cands), all = [];
    for (const [kind, c] of Object.entries(n).filter(([k]) => !CKINDS || CKINDS.split(',').includes(k))) for (let k = 0; k < c; k++) { const r = await page.evaluate(([kind, k, w, h]) => window.__fleet.candidate(kind, k, w, h), [kind, k, CW, CH]);
      save(`${CANDS}/${kind}_${k + 1}.png`, r.png); delete r.png; all.push(r); console.log('cand', kind, k + 1, r.pass ? 'PASS' : 'FAIL', 'clear', r.clear, 'inside', r.inside, 'subject', r.subject, r.widthShare != null ? 'width ' + r.widthShare : '', r.note); }
    rep.candidates = all; if (CJSON) { mkdirSync(CJSON.replace(/\/[^/]+$/, ''), {recursive: true}); writeFileSync(CJSON, JSON.stringify(all, null, 1)); }
    rep.stats = await page.evaluate(() => window.__fleet.stats); }
  if (STILLS) { mkdirSync(STILLS, {recursive: true}); rep.stills = [];
    const ids = await page.evaluate(() => window.__fleet.shots.map(s => s.id));
    for (let i = 0; i < ids.length; i++) { if (ONLY && !ONLY.split(',').includes(ids[i])) continue;
      await page.evaluate(([i, w, h]) => window.__fleet.render(i, w, h), [i, W, H]); const r = await page.evaluate(([i, w, h]) => window.__fleet.render(i, w, h), [i, W, H]);
      const p = await page.evaluate(([i, w, h]) => window.__fleet.png(i, w, h), [i, W, H]); save(`${STILLS}/${ids[i]}.png`, p.png);
      rep.stills.push({id: ids[i], look: p.look, picked: p.picked, gate: p.gate, repick: await page.evaluate(([i]) => window.__fleet.shots[i].repick ?? null, [i]), w: W, h: H, sPerFrame: +(r.ms / 1000).toFixed(3), tris: r.tris, calls: r.calls, fullShips: p.near, cam: p.cam}); console.log(ids[i], 's/frame', (r.ms / 1000).toFixed(3), 'tris', r.tris, 'calls', r.calls, 'full', p.near.join(','));
      if (PHONE.split(',').includes(ids[i])) { const q = await page.evaluate(([i]) => window.__fleet.png(i, 390, 693), [i]); save(`${STILLS}/${ids[i]}_phone.png`, q.png); console.log(ids[i], 'phone 390 x 693'); } } }
  if (FLIGHT) { mkdirSync(FLIGHT, {recursive: true}); const F = await page.evaluate(() => ({fps: window.__fleet.flight.fps, frames: window.__fleet.flight.frames})), t1 = Date.now(); let ms = 0, tri = 0;
    for (let n = 0; n < F.frames; n++) { const r = await page.evaluate(([n, w, h]) => window.__fleet.flight.png(n, w, h), [n, FW, FH]); save(`${FLIGHT}/F${String(n).padStart(4, '0')}.png`, r.png); ms += r.ms; tri = Math.max(tri, r.tris); }
    rep.flight = {...F, w: FW, h: FH, wallSeconds: (Date.now() - t1) / 1000, gpuSPerFrame: +(ms / F.frames / 1000).toFixed(3), maxTris: tri}; console.log('flight', JSON.stringify(rep.flight)); }
  if (SAT) { const ids = await page.evaluate(() => window.__fleet.shots.map(s => s.id)); rep.sat = []; for (const id of SAT.split(',')) { const r = await page.evaluate(([i, w, h]) => window.__fleet.sat(i, w, h), [ids.indexOf(id), W, H]); rep.sat.push(r); console.log('sat', JSON.stringify(r)); } }
  rep.grade = await page.evaluate(() => window.__fleet.grade()); console.log('grade', JSON.stringify(rep.grade));
  if (LIFE) { const [n0, n1] = LRANGE ? LRANGE.split('-').map(Number) : [0, 240]; mkdirSync(LIFE, {recursive: true}); let ms = 0; const sail = [], lk = []; for (let n = n0; n < n1; n++) { const r = await page.evaluate(([n, w, h]) => window.__fleet.life.png(n, w, h), [n, FW, FH]); save(`${LIFE}/L${String(n).padStart(4, '0')}.png`, r.png); ms += r.ms; if (r.sail) sail.push([n, r.sail.luma, r.sail.px]); if (r.lk) lk.push({n, ...r.lk}); rep.lifeExpo = r.expo; }
    rep.life = {from: n0, to: n1, frames: n1 - n0, sail, lk, fps: 60, w: FW, h: FH, gpuSPerFrame: +(ms / Math.max(1, n1 - n0) / 1000).toFixed(3)}; console.log('life', JSON.stringify(rep.life)); }
  // floating as rendered: waterline within 2.5 studs of the sea under the hull centre (the hull plane averages 15 samples), tilt < 8°
  if (!NOFLOAT) { const out = []; for (let t = 0; t < 20; t += 2.5) out.push(...await page.evaluate(t => window.__fleet.float(t), t));
    const off = out.map(s => Math.abs(s.y - s.sea)), tilt = out.map(s => Math.max(Math.abs(s.pitch), Math.abs(s.roll)) * 180 / Math.PI), bad = out.filter((s, k) => off[k] > 2.5 || tilt[k] > 8 || !isFinite(s.y));
    rep.floatRendered = {samples: out.length, maxOffset: +Math.max(...off).toFixed(3), maxTiltDeg: +Math.max(...tilt).toFixed(2), bad: bad.length, verdict: bad.length ? 'FAIL' : 'PASS'}; console.log('floating (rendered)', JSON.stringify(rep.floatRendered)); if (bad.length) rc = 1; }
  rep.errors = errors.slice(0, 12); if (errors.length) console.log('page errors', errors.slice(0, 5).join(' | '));
} finally { await browser.close(); await server.close(); }
if (JSON_OUT) { mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true}); writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); }
process.exit(rc);
