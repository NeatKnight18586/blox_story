// scripts/v2/lf-cast.js — THE LAST FLOOR CAST look-dev frames (farm). Reads cast/lastfloor.json (scripts/v2/lf-cast-pick.py) + cast/hero-beanie.json, drives
// engine/fixtures/lastfloor/cast.html (engine/cast5.js buildCastActor, STRICT: a missing asset throws AssetMissing naming its ids, never a default body; Face Pack faces).
//   node scripts/v2/lf-cast.js [--out renders/lfcast] [--json renders/lfcast/raw-cast.json]
// Per look (role x a/b/c): <ROLE>_<v>_pair.png (the hero beside the candidate, full body, front), <ROLE>_<v>_body.png (the candidate alone, full body, front),
// <ROLE>_<v>_face.png (head close-up) + the build report, the surface / face audit and the colour stats on flat grey. Hero: HERO_body.png, HERO_face.png + the same numbers.
import {writeFileSync, readFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {heroCastEntry} from '../../engine/cast5.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/lfcast'), JSON_OUT = arg('--json', OUT + '/raw-cast.json'), CASTF = arg('--cast', 'cast/lastfloor.json');
mkdirSync(OUT, {recursive: true});
const CAST = JSON.parse(readFileSync(CASTF, 'utf8')), HERO = {...heroCastEntry(JSON.parse(readFileSync('cast/hero-beanie.json', 'utf8'))), name: 'hero'};
const server = await startServer(process.cwd()), browser = await launch(), rep = {hero: null, looks: {}, errors: []};
const page = await browser.newPage({viewport: {width: 480, height: 640}}), perr = [];
page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
page.on('response', r => { if (r.status() === 404 && !/favicon/.test(r.url())) perr.push('404 ' + r.url()); });
const b64 = u => Buffer.from(u.split(',')[1], 'base64');
await page.goto(`${server.url}/engine/fixtures/lastfloor/cast.html`); await page.waitForFunction(() => window.__lfcast, null, {timeout: 240000});
rep.pack = await page.evaluate(() => window.__lfcast.pack);
const shot = async (id, mode, i, w, h) => { writeFileSync(`${OUT}/${id}.png`, b64(await page.evaluate(([m, i, w, h]) => window.__lfcast.png(m, i, w, h), [mode, i, w, h]))); };
// the hero alone (the reference: same path, same light)
try { const r = await page.evaluate(l => window.__lfcast.show(l), [{entry: HERO, name: 'hero', x: 0}]);
  await shot('HERO_body', 'body', 0, 300, 480); await shot('HERO_face', 'face', 0, 300, 300);
  rep.hero = {build: {assets: r[0].assets ?? null, head: r[0].head ? {missing: r[0].head.missing, hatFit: r[0].head.hatFit?.pass ?? null} : null}, audit: await page.evaluate(() => window.__lfcast.audit(0)), colour: await page.evaluate(() => window.__lfcast.colourStats(0))};
} catch (e) { rep.hero = {error: String(e.message ?? e).slice(0, 400)}; }
console.log('HERO', JSON.stringify(rep.hero).slice(0, 400));
for (const [role, R] of Object.entries(CAST.roles)) for (const [v, entry] of Object.entries(R.variants)) {
  const id = `${role}_${v}`, t0 = Date.now(), errs0 = perr.length;
  if (entry.missing) { rep.looks[id] = {rendered: false, fail: 'asset_loaded FAIL ' + id + ': ' + entry.missing}; console.log(id, rep.looks[id].fail); continue; }
  try {
    const r = await page.evaluate(l => window.__lfcast.show(l), [{entry: HERO, name: 'hero', x: -2.25}, {entry, name: id, x: 2.25}]);
    await shot(`${id}_pair`, 'group', 0, 400, 400); await shot(`${id}_body`, 'body', 1, 300, 480); await shot(`${id}_face`, 'face', 1, 300, 300);
    rep.looks[id] = {rendered: true, build: {assets: r[1].assets ?? null, cloth: r[1].cloth ?? null, head: r[1].head ? {missing: r[1].head.missing, hair: r[1].head.hair?.id ?? null, hat: r[1].head.hat?.id ?? null, extras: (r[1].head.extras ?? []).map(x => x.id), hatFit: r[1].head.hatFit ?? null} : null},
      audit: await page.evaluate(() => window.__lfcast.audit(1)), colour: await page.evaluate(() => window.__lfcast.colourStats(1)), ms: Date.now() - t0, errors: perr.slice(errs0, errs0 + 4)};
  } catch (e) { rep.looks[id] = {rendered: false, fail: String(e.message ?? e).slice(0, 400), errors: perr.slice(errs0, errs0 + 4)}; }
  console.log(id, rep.looks[id].rendered ? 'rendered' : 'FAIL', JSON.stringify({fail: rep.looks[id].fail, colour: rep.looks[id].colour, face: rep.looks[id].audit?.face, bad: rep.looks[id].audit?.bad?.length}).slice(0, 400));
}
rep.errors = perr.slice(0, 20);
writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); await browser.close(); server.close?.();
