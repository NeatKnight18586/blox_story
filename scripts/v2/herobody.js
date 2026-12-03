// scripts/v2/herobody.js — HERO v2 BODY + FACES gates and stills (docs/hero/HERO_V2.md BODY + Face set; engine/fixtures/hero/body.html):
//   body stills (front 0 / 3-4 45 / side 90 / back 180) → <stills>/B000.png …, the 6 expressions (head CU) → <stills>/F-<face>.png,
//   gates: character surface (look5 plastic: no maps / vertex colours, whole hero incl. hat, hair, clothes), kit attachment (every hoodie / pants /
//   sneaker mesh touches its R6 host part: no gap > .02 studs), R6 joints (scripts/v2/joints.js), brow formula (dash length / thickness / gap) → <out>/body.json
//   node scripts/v2/herobody.js [--out review/hero] [--stills renders/hero] [--px 780]
// then: python3 scripts/v2/herobody-sheet.py (review/hero/hero-turntable.png, faces.png)
import {writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {jointsReport} from './joints.js';
import {browReport} from './herobrows.js';
import {faceItems6, setFaceSet6, setDashBrows6, HERO_FACES, FACE_NAMES6, DASH} from '../../avatar-style/faces6.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'review/hero'), STILLS = arg('--stills', 'renders/hero'), PX = +arg('--px', 780), ANGLES = [0, 45, 90, 180];
mkdirSync(OUT, {recursive: true}); mkdirSync(STILLS, {recursive: true});
const R = {};
// brow formula gate (pure): every face in the library has two dash brows, length 1.6 × eye width, thickness .45 ×, gap ≈ one eye height, never touching the eye
setFaceSet6('classic'); setDashBrows6(true);
const NAMES = [...new Set([...HERO_FACES, 'neutral', ...FACE_NAMES6])], bad = [];
for (const n of NAMES) { const brows = faceItems6(n).filter(i => i.kind === 'brow'), eyes = faceItems6(n).filter(i => i.kind === 'eye');
  if (brows.length !== 2) { bad.push(n + ': ' + brows.length + ' brows'); continue; }
  const span = it => Math.hypot(it.line[1][0] - it.line[0][0], it.line[1][1] - it.line[0][1]);
  for (const b of brows) { const len = span(b) + b.w, ew = DASH.eyeW * .8;   // box scale K = .8
    if (Math.abs(len - DASH.len * ew) > 1e-3 || Math.abs(b.w - DASH.thick * ew) > 1e-3) bad.push(n + ': dash size');
    const by = Math.min(...b.line.map(p => p[1])) - b.w / 2, ey = Math.max(...eyes.flatMap(e => e.line ? e.line.map(p => p[1] + e.w / 2) : e.pts?.map(p => p[1]) ?? []));
    if (by <= ey + 1e-4) bad.push(n + ': brow touches the eye'); } }
R.brows = {faces: NAMES.length, bad};
R.browHair = browReport();   // no brow / eye sample hidden by hair or hat from any turntable angle (owner H1b review)
const server = await startServer(process.cwd()), browser = await launch();
try {
  const page = await browser.newPage({viewport: {width: 400, height: 400}}), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.url}/engine/fixtures/hero/body.html?v=${Date.now()}`); await page.waitForFunction(() => window.__hero || null, null, {timeout: 600000});
  R.surface = await page.evaluate(() => window.__hero.surface()); R.attach = await page.evaluate(() => window.__hero.attach());
  const save = (png, f) => writeFileSync(`${STILLS}/${f}.png`, Buffer.from(png.split(',')[1], 'base64'));
  for (const a of ANGLES) save(await page.evaluate(([a, px]) => window.__hero.render('body', a, px, 'neutral'), [a, PX]), `B${String(a).padStart(3, '0')}`);
  for (const f of HERO_FACES) save(await page.evaluate(([f, px]) => window.__hero.render('face', 0, px, f), [f, PX]), `F-${f}`);
  save(await page.evaluate(px => window.__hero.render('face', 0, px, 'neutral'), PX), 'F-neutral');
  if (errors.length) R.errors = errors;
} finally { await browser.close(); server.close?.(); }
const j = jointsReport(); R.joints = {pass: j.pass, maxGap: j.maxGap, maxPen: j.maxPen, maxPopDeg: j.maxPopDeg};
R.gates = {surface: !R.surface.bad.length, attach: !R.attach.gaps.length, joints: R.joints.pass, brows: !R.brows.bad.length, browsClear: R.browHair.pass};
R.pass = Object.values(R.gates).every(Boolean);
writeFileSync(`${OUT}/body.json`, JSON.stringify(R, null, 1));
console.log(`${R.gates.surface ? 'PASS' : 'FAIL'} character surface (${R.surface.materials} materials, ${R.surface.bad.length} bad)`, R.surface.bad.slice(0, 3));
console.log(`${R.gates.attach ? 'PASS' : 'FAIL'} kit attachment (${R.attach.meshes} meshes, worst gap ${R.attach.worst})`, R.attach.gaps.slice(0, 5));
console.log(`${R.gates.joints ? 'PASS' : 'FAIL'} R6 joints (gap ${R.joints.maxGap}, pen ${R.joints.maxPen})`);
console.log(`${R.gates.brows ? 'PASS' : 'FAIL'} dash brows on ${R.brows.faces} faces`, R.brows.bad.slice(0, 5));
if (R.errors) console.log('page errors:', R.errors.slice(0, 5));
console.log(`${R.gates.browsClear ? 'PASS' : 'FAIL'} hero brows + eyes clear of hair / hat (worst hidden fraction brow ${R.browHair.worstHiddenFraction.brow}, eye ${R.browHair.worstHiddenFraction.eye}; faceDrop ${R.browHair.drop})`);
process.exit(R.pass ? 0 : 1);
