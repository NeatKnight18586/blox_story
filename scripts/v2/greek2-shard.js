// scripts/v2/greek2-shard.js — GREEK-2 frames, one farm shard of N (engine/fixtures/greek2: real imported assets only, look5 = one HDRI + one sun + one exposure).
//   node scripts/v2/greek2-shard.js --out renders/greek2 [--shard i/N] [--only key,key]   needs cast/greek2.json (scripts/v2/greek2-entries.js) + the farm cache
// tasks (one per asset, dealt round-robin): CAST = every actor / creature front + 3/4 with the red-bear-beanie hero beside for scale; HERMES; STATUE = Perseus as ONE grey marble material, front + 3/4;
// SETS = one wide (high 3/4) + one ground-level view with the hero at the open centre. Every view = candidate cameras, each MEASURED (silhouette bbox >= 25 %, >= 90 % unoccluded by an ID pass,
// camera >= 2 studs from all geometry), the first / best kept, every number in shard.json `gate` (LESSONS 2). The sun sits beside / behind the camera (the stage is turned, the HDRI sun is fixed).
import {writeFileSync, readFileSync, existsSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {heroCastEntry} from '../../engine/cast5.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/greek2'), [si, sn] = arg('shard', '0/1').split('/').map(Number), only = arg('only', '').split(',').filter(Boolean);
const G = JSON.parse(readFileSync('cast/greek2.json', 'utf8')), hero = {...heroCastEntry({HERO: G.HERO}), kit: 'store6', rig: 'r6genuine'};
const T = [];   // {key, label, spec, views: [{tag, kind, ...}], hard?: reason}
const miss = x => `${x.role} ${x.id} (${x.why ?? 'did not load'})`;
for (const a of G.ACTORS) T.push(a.ok ? {key: `C${a.n}`, label: `${a.name} ${a.id}`, n: a.n, id: a.id, spec: {hero, mode: 'pair', items: [{key: `A${a.n}`, kind: 'actor', entry: a.entry}]}, views: ['front', 'q34']} : {key: `C${a.n}`, n: a.n, id: a.id, hard: miss(a)});
for (const p of G.PROPS) T.push(p.ok ? {key: `P${p.n}`, label: `${p.name} ${p.id}`, n: p.n, id: p.id, spec: {hero, mode: 'pair', items: [{key: `P${p.n}`, kind: 'prop', id: p.id}]}, views: ['front', 'q34']} : {key: `P${p.n}`, n: p.n, id: p.id, hard: miss(p)});
if (G.HERMES) T.push(G.HERMES.ok ? {key: 'HERMES', label: G.HERMES.name, n: 'H', id: G.HERMES.id, spec: {hero, mode: 'pair', items: [{key: 'HERMES', kind: 'actor', entry: G.HERMES.entry}]}, views: ['front', 'q34']} : {key: 'HERMES', n: 'H', id: G.HERMES.id, hard: miss(G.HERMES)});
{ const p = G.ACTORS.find(a => a.id === G.STATUE.id); T.push(p?.ok ? {key: 'STATUE', label: `Perseus statue ${p.id}`, n: p.n, id: p.id, spec: {hero, mode: 'pair', items: [{key: 'STATUE', kind: 'actor', entry: p.entry, statue: true}]}, views: ['front', 'q34']} : {key: 'STATUE', n: '?', id: G.STATUE.id, hard: `statue ${G.STATUE.id} (${p?.why ?? 'not an R6 character in the cache'})`}); }
for (const s of G.SETS) T.push(s.ok ? {key: `S${s.n}`, label: `${s.name} ${s.id}`, n: s.n, id: s.id, spec: {hero, mode: 'set', items: [{key: `S${s.n}`, kind: 'prop', id: s.id, merge: true}]}, views: ['wide', 'ground']} : {key: `S${s.n}`, n: s.n, id: s.id, hard: miss(s)});
const mine = T.filter((t, i) => i % sn === si && (!only.length || only.includes(t.key)));
mkdirSync(out, {recursive: true}); const server = await startServer(process.cwd()), browser = await launch(), res = {}, b64 = u => Buffer.from(u.split(',')[1], 'base64');
let page = null;
const open = async () => { if (page) return page; page = await browser.newPage({viewport: {width: 640, height: 640}}); page.on('pageerror', e => (res._pageErrors ??= []).push(String(e.message).slice(0, 300))); page.on('response', r => r.status() === 404 && !/favicon/.test(r.url()) && (res._404 ??= []).push(r.url().replace(server.url, '')));
  await page.goto(`${server.url}/engine/fixtures/greek2/index.html`); await page.waitForFunction(() => window.__g, null, {timeout: 600000}); return page; };
for (const t of mine) {
  const rec = res[t.key] = {key: t.key, n: t.n, id: t.id, label: t.label ?? null, views: {}};
  if (t.hard) { rec.error = 'asset_loaded FAIL ' + t.hard; console.log(t.key, rec.error); continue; }
  try { const p = await open(), rep = await p.evaluate(s => window.__g.build(s), t.spec); rec.build = rep; rec.info = await p.evaluate(() => window.__g.info());
    if (rep.errors?.length) { rec.error = 'asset_loaded FAIL ' + rep.errors.join('; '); console.log(t.key, rec.error); continue; }
    for (const v of t.views) { const [w, h] = t.spec.mode === 'set' ? [640, 400] : [480, 640], tag = `${t.key}_${v}`, r = await p.evaluate(([v, w, h]) => window.__g.view(v, w, h), [v, w, h]);
      writeFileSync(`${out}/${tag}.png`, b64(r.png)); rec.views[v] = {file: `${tag}.png`, gate: r.gate, tried: r.tried, chosen: r.chosen, label: r.label, cam: r.cam};
      console.log(tag, r.gate.pass ? 'GATE PASS' : 'GATE FAIL', JSON.stringify({covered: r.gate.covered, unocc: r.gate.subject.unoccluded, hero: r.gate.hero.unoccluded, clear: r.gate.clearance, tried: r.tried})); }
  } catch (e) { rec.error = String(e.message ?? e).slice(0, 500); console.log(t.key, 'ERROR', rec.error); }
}
writeFileSync(`${out}/shard.json`, JSON.stringify(res, null, 1)); await browser.close(); server.close?.();
const bad = Object.values(res).filter(r => r.key && (r.error || Object.values(r.views).some(v => !v.gate?.pass))); if (bad.length) console.log('PROBLEMS', bad.map(b => b.key + (b.error ? ' ERROR' : ' GATE')).join(', '));
process.exit(mine.length ? 0 : 1);
