// scripts/v2/facesheet.js — R2a D11 FACE SHEET (engine/fixtures/faces): review/faces/face-sheet.png = every mapped expression of AltiWyre's Face Pack on the HERO's head
// (390 px tiles, 4 columns), review/faces/face-crowd.png = 6 crowd heads (Roblox hair, our paint) each in a different expression, review/faces/facesheet.json = the
// mapping + the gates (character surface, pack loaded, nothing missing). The images come from the gitignored cache (D6): the farm has them, a local run without the cache says so.
//   node scripts/v2/facesheet.js [--out review/faces] [--px 390]
import {writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {jointsReport} from './joints.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'review/faces'), PX = +arg('--px', 390), COLS = +arg('--cols', 4), VIS = process.argv.includes('--visemes'); ; mkdirSync(OUT, {recursive: true});   // R2b: --visemes adds the mouth-flap mouths
const server = await startServer(process.cwd()), browser = await launch();
try {
  const page = await browser.newPage({viewport: {width: 400, height: 400}}), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  await page.goto(`${server.url}/engine/fixtures/faces/index.html${VIS ? '?visemes=1' : ''}`); await page.waitForFunction(() => window.__faces || null, null, {timeout: 600000});
  const info = await page.evaluate(() => ({names: window.__faces.names, missing: window.__faces.missing, hairs: window.__faces.hairs}));
  const heroSheet = await page.evaluate(async ([px, cols]) => { const F = window.__faces, tiles = []; for (const n of F.names) tiles.push({label: 'hero · ' + n, png: F.hero(n, px)}); return {png: await F.sheet(tiles, px, cols), surface: F.surface()}; }, [PX, COLS]);
  const order = ['neutral', 'happy', 'worried', 'scared', 'shocked', 'smug', 'determined', 'sad', 'angry'].filter(n => info.names.includes(n)), pick = i => order.length ? order[i % order.length] : info.names[i % info.names.length];
  const crowdPng = await page.evaluate(async ([px, picks]) => { const F = window.__faces, tiles = []; for (let i = 0; i < 6; i++) tiles.push({label: `crowd ${i + 1} · ${picks[i]}`, png: await F.crowd(i, picks[i], px)}); return F.sheet(tiles, px, 3); }, [PX, Array.from({length: 6}, (_, i) => pick(i))]);
  writeFileSync(`${OUT}/face-sheet.png`, Buffer.from(heroSheet.png.split(',')[1], 'base64')); writeFileSync(`${OUT}/face-crowd.png`, Buffer.from(crowdPng.split(',')[1], 'base64'));
  const R_missing = info.missing.filter(m => !m.startsWith('vis:') || VIS);
  const R = {names: info.names, missing: R_missing, crowdHairs: info.hairs, surface: heroSheet.surface, errors: errors.slice(0, 5), pass: {packLoaded: info.names.length > 0 && !R_missing.length, surface: !heroSheet.surface.bad.length && heroSheet.surface.faceDecalIsPack}};
  const j = jointsReport(); R.joints = {pass: j.pass, maxGap: j.maxGap, maxPen: j.maxPen}; R.pass.joints = j.pass;
  writeFileSync(`${OUT}/facesheet.json`, JSON.stringify(R, null, 1)); console.log(`${R.pass.packLoaded ? 'PASS' : 'FAIL'} face pack loaded (${info.names.length} expressions, ${info.missing.length} missing)`, `${R.pass.surface ? 'PASS' : 'FAIL'} character surface (face decal = pack texture)`, `${j.pass ? 'PASS' : 'FAIL'} R6 joints (gap ${j.maxGap}, pen ${j.maxPen})`);
} finally { await browser.close(); server.close?.(); }
