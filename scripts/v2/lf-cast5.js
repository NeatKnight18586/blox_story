// scripts/v2/lf-cast5.js — THE LAST FLOOR CAST 5 candidate renders (farm word lfcast5; owner 2026-12-15, LESSONS 19: see before you pin).
// docs/archive/last-floor-cast5-candidates.json lists numbered hat candidates for DAD a and hair candidates for MOM a. Each is rendered ON that look (the cast file is NOT changed,
// nothing is pinned): <ROLE>_<n>_pair.png (hero beside the look, front, full body), <ROLE>_<n>_face.png (face CU) + the gates: build (strict, a missing asset = hard FAIL naming its id),
// maps loaded, visible (every listed hair / hat draws pixels in its region), face (brow + eye samples not hidden, engine/cast5.js auditCast), the item's own colour (red share, mean).
//   node scripts/v2/lf-cast5.js [--out renders/lfcast] [--json renders/lfcast/raw-cast5.json]
import {writeFileSync, readFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {heroCastEntry} from '../../engine/cast5.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/lfcast'), JSON_OUT = arg('--json', OUT + '/raw-cast5.json');
mkdirSync(OUT, {recursive: true});
const CAST = JSON.parse(readFileSync('cast/lastfloor.json', 'utf8')), CAND = JSON.parse(readFileSync('docs/archive/last-floor-cast5-candidates.json', 'utf8'));
const HERO = {...heroCastEntry(JSON.parse(readFileSync('cast/hero-beanie.json', 'utf8'))), name: 'hero'};
const server = await startServer(process.cwd()), browser = await launch(), rep = {hero: null, cands: {}, errors: []};
const page = await browser.newPage({viewport: {width: 480, height: 640}}), perr = [];
page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
page.on('response', r => { if (r.status() === 404 && !/favicon/.test(r.url())) perr.push('404 ' + r.url()); });
const b64 = u => Buffer.from(u.split(',')[1], 'base64');
await page.goto(`${server.url}/engine/fixtures/lastfloor/cast.html`); await page.waitForFunction(() => window.__lfcast, null, {timeout: 240000});
const shot = async (id, mode, i, w, h) => writeFileSync(`${OUT}/${id}.png`, b64(await page.evaluate(([m, i, w, h]) => window.__lfcast.png(m, i, w, h), [mode, i, w, h])));
for (const [role, C] of Object.entries(CAND)) {
  if (role.startsWith('_')) continue;
  const base = CAST.roles[role].variants[C.base];
  for (const it of C.items) {
    const id = `${role}_${it.n}`, entry = {...base, [C.slot]: {id: it.id, name: 'candidate ' + it.n}}, t0 = Date.now(), e0 = perr.length;
    try {
      const r = await page.evaluate(l => window.__lfcast.show(l), [{entry: HERO, name: 'hero', x: -2.25}, {entry, name: id, x: 2.25}]);   // strict: AssetMissing names the id; maps waited for
      const listed = {hair: entry.hair?.id ?? null, hat: entry.hat?.id ?? null, extras: [], scarf: null};
      const vis = await page.evaluate(l => window.__lfcast.visibility(1, l), listed);
      await shot(`${id}_pair`, 'group', 0, 400, 400); await shot(`${id}_face`, 'face', 1, 300, 300);
      const au = await page.evaluate(() => window.__lfcast.audit(1));
      rep.cands[id] = {rendered: true, role, n: it.n, id: it.id, slot: C.slot, note: it.note ?? null, visibility: vis, audit: {bad: au.bad, face: au.face}, item: await page.evaluate(s => window.__lfcast.itemColour(1, s), C.slot),
        build: {missing: (r[1].head?.missing ?? []).concat(r[1].assets?.missing ?? []), hatFit: r[1].head?.hatFit ?? null}, ms: Date.now() - t0, errors: perr.slice(e0, e0 + 4)};
    } catch (e) { rep.cands[id] = {rendered: false, role, n: it.n, id: it.id, slot: C.slot, fail: String(e.message ?? e).slice(0, 400)}; }
    const c = rep.cands[id]; console.log(id, it.id, c.rendered ? 'rendered' : 'FAIL ' + c.fail, c.rendered ? JSON.stringify({vis: c.visibility.items.map(x => `${x.role} ${x.pass ? 'OK' : 'INVISIBLE'} ${x.regionShare}`), face: c.audit.face, item: c.item}).slice(0, 400) : '');
  }
}
rep.errors = perr.slice(0, 20); writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); await browser.close(); server.close?.();
