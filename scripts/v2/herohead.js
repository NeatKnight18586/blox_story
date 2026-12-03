// scripts/v2/herohead.js — HERO v2 HEAD gate + turntable (docs/hero/HERO_V2.md HEAD; engine/fixtures/hero):
//   8 CU angles of cast/hero-v2.json HERO (0 = front, 45 … 315 orbiting toward the hero's left) → <stills>/A000.png …,
//   gates: character surface (look5 plastic, no maps / vertex colours), hair fit (every clump within .02 studs of head / shell / hat;
//   head skin in the must-be-covered zone visible at no angle; no eye sample hidden by hair or hat), hair GLB ≤ 4k triangles and
//   map-free, R6 joints (scripts/v2/joints.js) → <out>/head.json; FAIL = exit 1.
//   node scripts/v2/herohead.js [--out review/hero] [--stills renders/hero] [--px 780]
// then: python3 scripts/v2/herohead-sheet.py (review/hero/head-turntable.png, 390 px tiles beside the reference crops)
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {readGlb, triCount, hairFit, HAIR_GLB, HAIR_BUDGET} from '../../avatar-style/herohead.js';
import {jointsReport} from './joints.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'review/hero'), STILLS = arg('--stills', 'renders/hero'), PX = +arg('--px', 780), ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
const SKIN_MAX = 6;   // px at 390 (AA specks on silhouette edges)
mkdirSync(OUT, {recursive: true}); mkdirSync(STILLS, {recursive: true});

const glb = readGlb(readFileSync(HAIR_GLB)), R = {glb: {file: HAIR_GLB, meshes: glb.meshes.map(m => ({name: m.name, material: m.material, triangles: triCount(m), attributes: m.attributes})), textures: glb.textures, images: glb.images}};
R.glb.triangles = R.glb.meshes.reduce((a, m) => a + m.triangles, 0);
R.glb.pass = R.glb.triangles <= HAIR_BUDGET && !glb.textures && !glb.images && glb.meshes.every(m => !m.attributes.some(k => /COLOR|TEXCOORD/.test(k)));
R.fit = hairFit(glb);
const server = await startServer(process.cwd()), browser = await launch();
try {
  const page = await browser.newPage({viewport: {width: 400, height: 400}}), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.url}/engine/fixtures/hero/index.html?v=${Date.now()}`); await page.waitForFunction(() => window.__hero || null, null, {timeout: 600000});
  R.surface = await page.evaluate(() => window.__hero.surface()); R.tris = await page.evaluate(() => window.__hero.tris());
  R.angles = [];
  for (const a of ANGLES) {
    const png = await page.evaluate(([a, px]) => window.__hero.render(a, px), [a, PX]);
    writeFileSync(`${STILLS}/A${String(a).padStart(3, '0')}.png`, Buffer.from(png.split(',')[1], 'base64'));
    const skin = await page.evaluate(a => window.__hero.skin(a, 390), a), eyes = await page.evaluate(a => window.__hero.eyes(a), a);
    R.angles.push({angle: a, skinCovered: skin.covered, headPx: skin.headPx, eyesFacing: eyes.facing, eyesCovered: eyes.covered});
  }
  if (errors.length) R.errors = errors;
} finally { await browser.close(); server.close?.(); }
const j = jointsReport(); R.joints = {pass: j.pass, maxGap: j.maxGap, maxPen: j.maxPen, maxPopDeg: j.maxPopDeg};
R.gates = {
  surface: !R.surface.bad.length,
  hairFit: R.fit.pass && R.angles.every(a => a.skinCovered <= SKIN_MAX && a.eyesCovered === 0),
  hairGlb: R.glb.pass,
  joints: R.joints.pass,
};
R.pass = Object.values(R.gates).every(Boolean);
writeFileSync(`${OUT}/head.json`, JSON.stringify(R, null, 1));
console.log(`${R.gates.surface ? 'PASS' : 'FAIL'} character surface (${R.surface.materials} materials, ${R.surface.bad.length} bad)`);
console.log(`${R.gates.hairFit ? 'PASS' : 'FAIL'} hair fit: ${R.fit.clumps} clumps, worst gap ${R.fit.worst}, skin px ${R.angles.map(a => a.skinCovered).join('/')}, eyes covered ${R.angles.map(a => a.eyesCovered + '/' + a.eyesFacing).join(' ')}`);
console.log(`${R.gates.hairGlb ? 'PASS' : 'FAIL'} hair GLB ${R.glb.triangles} tris (≤ ${HAIR_BUDGET}), hat ${R.tris.hat} tris`);
console.log(`${R.gates.joints ? 'PASS' : 'FAIL'} R6 joints (gap ${R.joints.maxGap}, pen ${R.joints.maxPen})`);
if (R.errors) console.log('page errors:', R.errors.slice(0, 5));
process.exit(R.pass ? 0 : 1);
