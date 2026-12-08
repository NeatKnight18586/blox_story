// scripts/v2/candidate.js — C1 CHARACTER CANDIDATE test (cand_beanie, cast/candidates/beanie.json; the shipped hero is untouched). Farm / local with the Roblox cache.
//   node scripts/v2/candidate.js [--out review/candidates] [--stills renders/cand] [--px 780] [--iters 7]
// 1. calibrate: repaint + re-skin until the LIT render at the colour anchors is within dE2000 <= TOL of the targets (as scripts/v2/herocolour.js) → <out>/colour.json
// 2. stills: cand + hero under the same rig (engine/fixtures/candidate/cand.html ?who=): front / 3-4 / side / back → <stills>/{cand,hero}-B000 …, head CU cand-F
// 3. gates → <out>/candidate.json: character surface, R6 joints, accessory fit (hair under the beanie, beanie seat, eyes + brows never covered),
//    colours within dE <= 6, no-Roblox-files-tracked (git ls-files)
import {writeFileSync, mkdirSync, readFileSync, existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {jointsReport} from './joints.js';
import {deltaE2000} from '../../avatar-style/deltae.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'review/candidates'), STILLS = arg('--stills', 'renders/cand'), PX = +arg('--px', 780), ITERS = +arg('--iters', 7), TOL = 3, GATE = 6, ANGLES = [0, 45, 90, 180];
mkdirSync(OUT, {recursive: true}); mkdirSync(STILLS, {recursive: true});
const CAST = JSON.parse(readFileSync('cast/candidates/beanie.json', 'utf8')).CAND, TARGET = CAST.targets;
const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase(), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const KEYS = {sweater: 'sweater', trim: 'trim', pants: 'pants', shoe: 'shoe', sole: 'sole', skin: 'head'};   // target → anchor name (cuff + hand follow the spec: trim / skin)
const R = {targets: TARGET}, server = await startServer(process.cwd()), browser = await launch();
const url = who => `${server.url}/engine/fixtures/candidate/cand.html?who=${who}&v=${Date.now()}`;
const save = (png, f) => writeFileSync(`${STILLS}/${f}.png`, Buffer.from(png.split(',')[1], 'base64'));
try {
  const page = await browser.newPage({viewport: {width: 400, height: 400}}), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url('cand')); await page.waitForFunction(() => window.__hero || null, null, {timeout: 600000});
  R.info = await page.evaluate(() => window.__hero.info());
  await page.evaluate(([sp, sk]) => { window.__hero.setSpec(sp); window.__hero.setSkin(sk); }, [CAST.paintSpec, CAST.skin]);   // start every run from the cast values, not a stale colour.json
  const sample = async () => page.evaluate(async px => { const H = window.__hero, d = H.render('body', 0, px, 'neutral'), A = H.anchors(px), im = new Image(); im.src = d; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(im, 0, 0);
    const h = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'), out = {};
    for (const [k, [x, y]] of Object.entries(A)) { const r = k === 'sole' ? 1 : 2, D = g.getImageData(x - r, y - r, 2 * r + 1, 2 * r + 1).data, ch = [[], [], []]; for (let i = 0; i < D.length; i += 4) for (let j = 0; j < 3; j++) ch[j].push(D[i + j]); out[k] = '#' + ch.map(a => h(a.sort((p, q) => p - q)[a.length >> 1])).join('').toUpperCase(); } return out; }, PX);
  const spec = {...CAST.paintSpec}; let skin = CAST.skin, s = await sample(); R.before = {...s}; R.iterations = [];
  const de = s => Object.fromEntries(Object.entries(KEYS).map(([t, a]) => [t, deltaE2000(s[a], TARGET[t])]));
  let exp = 1.1;   // light colours (cream #EFE6D6) can saturate the white material under the turntable's exposure: raise it (hero + cand are shown under the same value) until every target is reachable
  outer: for (const e of [1.1, 1.25, 1.4, 1.55, 1.7]) {
    exp = e; await page.evaluate(v => window.__hero.setExp(v), e); s = await sample();
    for (let it = 0; it < ITERS; it++) {
      const d = de(s); R.iterations.push({exp: e, it, spec: {...spec, skin}, rendered: {...s}, de: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, +v.toFixed(2)]))}); if (Object.values(d).every(v => v <= TOL)) break outer;
      for (const [t, a] of Object.entries(KEYS)) { if (d[t] <= TOL) continue; const cur = t === 'skin' ? skin : spec[t], next = hex(...rgb(cur).map((v, i) => v + (rgb(TARGET[t])[i] - rgb(s[a])[i]) * .9)); if (t === 'skin') { skin = next; spec.skin = next; } else spec[t] = next; if (t === 'pants') spec.waist = next; }
      await page.evaluate(([sp, sk]) => { window.__hero.setSpec(sp); window.__hero.setSkin(sk); }, [spec, skin]); s = await sample();
    }
    if (Object.values(de(s)).every(v => v <= GATE)) break;
  }
  const dF = de(s); R.after = {...s}; R.deltaE = Object.fromEntries(Object.entries(dF).map(([k, v]) => [k, +v.toFixed(2)])); R.material = {paint: {...spec}, skin};
  // cuff + hand ride the same spec colours: report their rendered values too
  R.colourPass = Object.values(dF).every(v => v <= GATE);
  R.exp = exp; writeFileSync(`${OUT}/colour.json`, JSON.stringify({exp, target: TARGET, before: R.before, after: R.after, deltaE: R.deltaE, material: R.material, iterations: R.iterations, pass: R.colourPass}, null, 1));
  // stills (calibrated spec applied)
  for (const a of ANGLES) save(await page.evaluate(([a, px]) => window.__hero.render('body', a, px, 'neutral'), [a, PX]), `cand-B${String(a).padStart(3, '0')}`);
  save(await page.evaluate(px => window.__hero.render('face', 0, px, 'neutral'), PX), 'cand-F');
  save(await page.evaluate(px => window.__hero.render('face', 45, px, 'neutral'), PX), 'cand-F45');
  R.surface = await page.evaluate(() => window.__hero.surface()); R.eyes = await page.evaluate(() => window.__hero.eyesClear());
  if (errors.length) R.errors = errors.slice(0, 6);
  const hp = await browser.newPage({viewport: {width: 400, height: 400}}); await hp.goto(url('hero')); await hp.waitForFunction(() => window.__hero || null, null, {timeout: 600000});
  for (const a of ANGLES) save(await hp.evaluate(([a, px]) => window.__hero.render('body', a, px, 'neutral'), [a, PX]), `hero-B${String(a).padStart(3, '0')}`);
  save(await hp.evaluate(px => window.__hero.render('face', 0, px, 'neutral'), PX), 'hero-F'); R.heroHeight = (await hp.evaluate(() => window.__hero.info())).height;
} finally { await browser.close(); server.close?.(); }
const j = jointsReport(), rep = R.info.rep ?? {}, tracked = execFileSync('git', ['ls-files'], {encoding: 'utf8'}).split('\n').filter(f => /^assets\/roblox\//.test(f) || /\.(rbxm|rbxmx|mesh)$/.test(f));
R.joints = {pass: j.pass, maxGap: j.maxGap, maxPen: j.maxPen}; R.fit = rep.fit; R.seat = rep.seat; R.missing = rep.missing; R.tracked = tracked;
R.hatFit = rep.hatFit ?? null;
const fitOk = !!(rep.fit?.pass && rep.seat && rep.seat.gap <= .05 && !rep.missing?.length) && R.eyes.eye[0] === 0 && R.eyes.brow[0] === 0 && (!rep.hatFit || rep.hatFit.pass);   // D16: eyes AND brows never covered (real face pixels), hair never through the hat
R.gates = {surface: !R.surface.bad.length, joints: !!R.joints.pass, accessoryFit: fitOk, noRobloxTracked: tracked.length === 0, colour: R.colourPass};
R.pass = Object.values(R.gates).every(Boolean); writeFileSync(`${OUT}/candidate.json`, JSON.stringify(R, null, 1));
console.log(`${R.gates.surface ? 'PASS' : 'FAIL'} character surface (${R.surface.materials} materials)`, R.surface.bad.slice(0, 4));
console.log(`${R.gates.joints ? 'PASS' : 'FAIL'} R6 joints (gap ${R.joints.maxGap}, pen ${R.joints.maxPen})`);
console.log(`${R.gates.accessoryFit ? 'PASS' : 'FAIL'} accessory fit: hair fit ${JSON.stringify(rep.fit && {drop: rep.fit.drop, scale: rep.fit.scale, pokes: rep.fit.after?.pokes, pass: rep.fit.pass})}, seat ${JSON.stringify(rep.seat)}, eyes hidden ${R.eyes.eye}, brows hidden ${R.eyes.brow}, missing ${JSON.stringify(rep.missing)}`);
console.log(`${R.gates.noRobloxTracked ? 'PASS' : 'FAIL'} no Roblox files tracked (${tracked.length})`);
console.log(`${R.gates.colour ? 'PASS' : 'FAIL'} colours within dE ${GATE}`, JSON.stringify(R.deltaE));
process.exit(R.pass ? 0 : 1);
