// scripts/v2/greek3-shard.js — GREEK-3 episode cast, one farm shard of N. The SAME stage + gates as GREEK-2 (engine/fixtures/greek2: real imported assets only, look5 = one HDRI + one sun + one exposure,
// store6 actors, face-pixel hat/hair fit); every tile = front + 3/4 with the red-bear-beanie hero beside for scale, each view MEASURED (subject bbox >= 25 %, >= 90 % unoccluded, camera >= 2 studs from geometry).
//   node scripts/v2/greek3-shard.js --out renders/greek3 [--shard i/N] [--only KEY,KEY]     needs cast/greek3.json (scripts/v2/greek3-entries.js) + the farm cache
// A tile that did not load / whose hair is off the head / whose weapon was not found is an ERROR naming it (LESSONS 4): nothing is drawn in its place.
import {writeFileSync, readFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {heroCastEntry} from '../../engine/cast5.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/greek3'), [si, sn] = arg('shard', '0/1').split('/').map(Number), only = arg('only', '').split(',').filter(Boolean);
const G = JSON.parse(readFileSync('cast/greek3.json', 'utf8')), hero = {...heroCastEntry({HERO: G.HERO}), kit: 'store6', rig: 'r6genuine'};
const AXE = 'axe|blade|weapon|hammer|club|mace|spear|sword';
const T = G.TILES.map(t => !t.ok ? {key: t.key, n: t.n, id: t.key, label: t.label, hard: t.why}
  : {key: t.key, n: t.n, id: t.key, label: t.label, views: ['front', 'q34'], spec: {hero, mode: 'pair', gap: t.beside ? 1.5 : undefined,
      items: [t.kind === 'prop' ? {key: t.key, kind: 'prop', id: t.id, hideRe: t.noWeapon ? AXE : undefined, hideGrey: !!t.noWeapon, longest: t.longest} : {key: t.key, kind: 'actor', entry: t.entry, hairCheck: !!t.hairCheck}]}});
const mine = T.filter((t, i) => i % sn === si && (!only.length || only.includes(t.key)));
mkdirSync(out, {recursive: true}); const server = await startServer(process.cwd()), browser = await launch(), res = {}, b64 = u => Buffer.from(u.split(',')[1], 'base64');
let page = null;
const open = async () => { if (page) return page; page = await browser.newPage({viewport: {width: 640, height: 640}}); page.on('pageerror', e => (res._pageErrors ??= []).push(String(e.message).slice(0, 300))); page.on('response', r => r.status() === 404 && !/favicon/.test(r.url()) && (res._404 ??= []).push(r.url().replace(server.url, '')));
  await page.goto(`${server.url}/engine/fixtures/greek2/index.html`); await page.waitForFunction(() => window.__g, null, {timeout: 600000}); return page; };
for (const t of mine) {
  const rec = res[t.key] = {key: t.key, n: t.n, id: t.id, label: t.label ?? null, views: {}};
  if (t.hard) { rec.error = 'asset_loaded FAIL ' + t.hard; console.log(t.key, rec.error); continue; }
  try { const p = await open(), rep = await p.evaluate(s => window.__g.build(s), t.spec); rec.build = rep; rec.info = await p.evaluate(() => window.__g.info());
    if (rep.errors?.length) { rec.error = 'FAIL ' + rep.errors.join('; '); console.log(t.key, rec.error); }   // reported, and the views are still drawn below so the tile can be LOOKED at (the sheet marks it FAIL)
    for (const v of t.views) { const tag = `${t.key}_${v}`, r = await p.evaluate(([v, w, h]) => window.__g.view(v, w, h), [v, 520, 520]);
      writeFileSync(`${out}/${tag}.png`, b64(r.png)); rec.views[v] = {file: `${tag}.png`, gate: r.gate, tried: r.tried, chosen: r.chosen, label: r.label, cam: r.cam};
      console.log(tag, r.gate.pass ? 'GATE PASS' : 'GATE FAIL', JSON.stringify({covered: r.gate.covered, unocc: r.gate.subject.unoccluded, hero: r.gate.hero.unoccluded, clear: r.gate.clearance, tried: r.tried})); }
  } catch (e) { rec.error = String(e.message ?? e).slice(0, 500); console.log(t.key, 'ERROR', rec.error); }
}
writeFileSync(`${out}/shard.json`, JSON.stringify(res, null, 1)); await browser.close(); server.close?.();
const bad = Object.values(res).filter(r => r.key && (r.error || Object.values(r.views).some(v => !v.gate?.pass))); if (bad.length) console.log('PROBLEMS', bad.map(b => b.key + (b.error ? ' ERROR' : ' GATE')).join(', '));
process.exit(mine.length ? 0 : 1);
