// scripts/v2/lf-cast.js — THE LAST FLOOR CAST look-dev frames (farm). Reads cast/lastfloor.json (scripts/v2/lf-cast-pick.py) + cast/hero-beanie.json, drives
// engine/fixtures/lastfloor/cast.html (engine/cast5.js buildCastActor, STRICT: a missing asset throws AssetMissing naming its ids, never a default body; Face Pack faces).
//   node scripts/v2/lf-cast.js [--out renders/lfcast] [--json renders/lfcast/raw-cast.json]
// Per look (role x a/b/c): <ROLE>_<v>_pair.png (the hero beside the candidate, full body, front), <ROLE>_<v>_body.png (the candidate alone, full body, front),
// <ROLE>_<v>_face.png (head close-up) + the build report, the surface / face audit and the colour stats on flat grey. Hero: HERO_body.png, HERO_face.png + the same numbers.
// CAST 2: entry.scarf = the tier scarf (engine/cast5.js → parts/scarf.js); entry.scarfOption → the look again WITH that scarf (<ROLE>_<v>_scarf_pair / _face);
// the scarf strip SCARF_<TIER>.png = the 5 tiers on one kid look (head + chest).
// CAST 3: entry.wardrobe = our wardrobe kit (parts/wardrobe.js); every look carries `visibility` (each listed hair / hat / extra / scarf draws pixels in its region, else a hard FAIL naming the id).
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
// CAST 3 visibility gate: what the entry LISTS (the ids the owner reads on the sheet) — each must draw pixels in its region (engine/fixtures/lastfloor/cast.js visibility)
const listed = e => ({hair: e.hair?.id ?? null, hat: e.hat?.id ?? null, extras: (e.extras ?? []).map(x => x.id), scarf: e.scarf ?? null});
await page.goto(`${server.url}/engine/fixtures/lastfloor/cast.html`); await page.waitForFunction(() => window.__lfcast, null, {timeout: 240000});
rep.pack = await page.evaluate(() => window.__lfcast.pack);
const shot = async (id, mode, i, w, h) => { writeFileSync(`${OUT}/${id}.png`, b64(await page.evaluate(([m, i, w, h]) => window.__lfcast.png(m, i, w, h), [mode, i, w, h]))); };
// the hero alone (the reference: same path, same light)
try { const r = await page.evaluate(l => window.__lfcast.show(l), [{entry: HERO, name: 'hero', x: 0}]);
  await shot('HERO_body', 'body', 0, 300, 480); await shot('HERO_face', 'face', 0, 300, 300); await shot('HERO_body34', 'body34', 0, 300, 480);
  const heroHair = await page.evaluate(() => window.__lfcast.itemColour(0, 'hair'));
  rep.hero = {build: {assets: r[0].assets ?? null, head: r[0].head ? {missing: r[0].head.missing, hatFit: r[0].head.hatFit?.pass ?? null} : null}, audit: await page.evaluate(() => window.__lfcast.audit(0)), colour: await page.evaluate(() => window.__lfcast.colourStats(0)),
    visibility: await page.evaluate(l => window.__lfcast.visibility(0, l), listed(HERO)), hairColour: heroHair};
} catch (e) { rep.hero = {error: String(e.message ?? e).slice(0, 400)}; }
console.log('HERO', JSON.stringify(rep.hero).slice(0, 400));
for (const [role, R] of Object.entries(CAST.roles)) for (const [v, entry] of Object.entries(R.variants)) {
  const id = `${role}_${v}`, t0 = Date.now(), errs0 = perr.length;
  if (entry.retired) { rep.looks[id] = {rendered: false, retired: entry.retired}; continue; }   // CAST 4: the owner picked look a; b / c are data only
  if (entry.missing) { rep.looks[id] = {rendered: false, fail: 'asset_loaded FAIL ' + id + ': ' + entry.missing}; console.log(id, rep.looks[id].fail); continue; }
  try {
    const r = await page.evaluate(l => window.__lfcast.show(l), [{entry: HERO, name: 'hero', x: -2.25}, {entry, name: id, x: 2.25}]);
    const vis = await page.evaluate(l => window.__lfcast.visibility(1, l), listed(entry));   // CAST 3 fix: measured in the state the tiles are shot in (before them)
    await shot(`${id}_pair`, 'group', 0, 400, 400); await shot(`${id}_body`, 'body', 1, 300, 480); await shot(`${id}_face`, 'face', 1, 300, 300); await shot(`${id}_body34`, 'body34', 1, 300, 480);   // CAST 4: + the 3/4 full body
    const items = {hair: entry.hair ? await page.evaluate(() => window.__lfcast.itemColour(1, 'hair')) : null, hat: entry.hat ? await page.evaluate(() => window.__lfcast.itemColour(1, 'hat')) : null};   // CAST 4: the item's own pixels
    rep.looks[id] = {rendered: true, scarf: r[1].scarf ?? null, build: {assets: r[1].assets ?? null, cloth: r[1].cloth ?? null, head: r[1].head ? {missing: r[1].head.missing, hair: r[1].head.hair?.id ?? null, hat: r[1].head.hat?.id ?? null, extras: (r[1].head.extras ?? []).map(x => x.id), hatFit: r[1].head.hatFit ?? null} : null},
      audit: await page.evaluate(() => window.__lfcast.audit(1)), colour: await page.evaluate(() => window.__lfcast.colourStats(1)), visibility: vis, items, ms: Date.now() - t0, errors: perr.slice(errs0, errs0 + 4)};
  } catch (e) { rep.looks[id] = {rendered: false, fail: String(e.message ?? e).slice(0, 400), errors: perr.slice(errs0, errs0 + 4)}; }
  console.log(id, rep.looks[id].rendered ? 'rendered' : 'FAIL', JSON.stringify({fail: rep.looks[id].fail, colour: rep.looks[id].colour, face: rep.looks[id].audit?.face, bad: rep.looks[id].audit?.bad?.length, visible: rep.looks[id].visibility?.items?.map(x => `${x.role} ${x.id} ${x.pass ? 'OK' : 'INVISIBLE'} ${x.regionShare ?? ''}`)}).slice(0, 600));
}
// CAST 2: Mom / Dad / the 13-year-old, look a, shown again WITH the ROOTS tier scarf (entry.scarfOption; Mark decides) — <ROLE>_a_scarf_pair.png / _face.png
for (const [role, R] of Object.entries(CAST.roles)) for (const [v, entry] of Object.entries(R.variants)) {
  if (!entry.scarfOption || entry.retired) continue; const id = `${role}_${v}_scarf`;
  if (entry.missing || !rep.looks[`${role}_${v}`]?.rendered) { rep.looks[id] = {rendered: false, fail: 'the look without the scarf did not render (' + (entry.missing ?? rep.looks[`${role}_${v}`]?.fail ?? 'no report') + ')'}; console.log(id, 'FAIL', rep.looks[id].fail); continue; }
  try { const r = await page.evaluate(l => window.__lfcast.show(l), [{entry: HERO, name: 'hero', x: -2.25}, {entry: {...entry, scarf: entry.scarfOption}, name: id, x: 2.25}]);
    await shot(`${id}_pair`, 'group', 0, 400, 400); await shot(`${id}_face`, 'face', 1, 300, 300);
    rep.looks[id] = {rendered: true, scarf: r[1].scarf ?? null, audit: await page.evaluate(() => window.__lfcast.audit(1)), colour: await page.evaluate(() => window.__lfcast.colourStats(1)), visibility: await page.evaluate(l => window.__lfcast.visibility(1, l), listed({...entry, scarf: entry.scarfOption}))};
  } catch (e) { rep.looks[id] = {rendered: false, fail: String(e.message ?? e).slice(0, 400)}; }
  console.log(id, rep.looks[id].rendered ? 'rendered ' + JSON.stringify(rep.looks[id].scarf) : 'FAIL ' + rep.looks[id].fail);
}
// CAST 2 scarf strip: the 5 tier colours on ONE kid (the first kid look that rendered: the 13-year-old, then the Gold kid, then Crest) — SCARF_<TIER>.png (head + chest)
{ const TIERS = ['ROOTS', 'MIST', 'RAIN', 'WHITE', 'GOLD'], pick = ['NEW13', 'GOLDKID', 'CREST'].flatMap(r => ['a', 'b', 'c'].map(v => [r, v])).find(([r, v]) => rep.looks[`${r}_${v}`]?.rendered);
  rep.scarfStrip = {kid: pick ? pick.join('_') : null, tiers: {}};
  if (!pick) { rep.scarfStrip.fail = 'no kid look rendered: no scarf strip (no stand-in body)'; console.log('SCARF strip FAIL', rep.scarfStrip.fail); }
  else for (const t of TIERS) {
    try { const entry = {...CAST.roles[pick[0]].variants[pick[1]], scarf: t}, r = await page.evaluate(l => window.__lfcast.show(l), [{entry, name: 'scarf_' + t, x: 0}]);
      await shot(`SCARF_${t}`, 'bust', 0, 300, 300); rep.scarfStrip.tiers[t] = {rendered: true, scarf: r[0].scarf ?? null, colour: await page.evaluate(() => window.__lfcast.colourStats(0))};
    } catch (e) { rep.scarfStrip.tiers[t] = {rendered: false, fail: String(e.message ?? e).slice(0, 300)}; }
    console.log('SCARF', t, JSON.stringify(rep.scarfStrip.tiers[t]).slice(0, 300)); }
}
// CAST 3: the cast-wide distinct gate from the wardrobe's own measure (parts/wardrobe.js measureOutfit): top dE2000 >= 10 between any two looks of different roles, no shared hair item
{ const {measureOutfit} = await import('../../parts/wardrobe.js'), {deltaE2000} = await import('../../avatar-style/deltae.js'), L = [];
  for (const [role, R] of Object.entries(CAST.roles)) for (const [v, e] of Object.entries(R.variants)) if (e.wardrobe && !e.retired) L.push({id: role + v, role, top: measureOutfit(e.wardrobe).top, hair: e.hair?.id != null ? String(e.hair.id) : null});
  const pairs = []; for (const a of L) for (const b of L) if (a.role < b.role) pairs.push({a: a.id, b: b.id, topDE: +deltaE2000(a.top, b.top).toFixed(1), sameHair: !!(a.hair && a.hair === b.hair)});
  const mn = pairs.reduce((m, p) => (!m || p.topDE < m.topDE ? p : m), null);
  rep.distinct = {minTopDE: mn, need: 'top dE2000 >= 10 between any two looks of different roles, no shared hair item', sameHair: pairs.filter(p => p.sameHair), pass: !!pairs.length && mn.topDE >= 10 && !pairs.some(p => p.sameHair)};
  console.log('distinct', JSON.stringify(rep.distinct).slice(0, 300)); }
// CAST 4 gates (owner fixes 2026-12-15): Dad a's hat carries no red (its own pixels: red share <= .002); Mom a's hair is soft ash-grey / light (its own pixels:
// mean lightness >= .45, mean saturation <= .25: grey / silver family like the hero's, not golden or brown); the 13-year-old's moss tunic vs Crest's sage (dE2000 >= 10).
{ const {measureOutfit} = await import('../../parts/wardrobe.js'), {deltaE2000} = await import('../../avatar-style/deltae.js'), L = rep.looks, g = {};
  const dh = L.DAD_a?.items?.hat; g.dadHatNoRed = {id: CAST.roles.DAD.variants.a.hat?.id ?? null, ...(dh ?? {}), need: 'hat red share <= .002', pass: !!dh?.built && dh.px > 0 && dh.redShare <= .002};
  const mh = L.MOM_a?.items?.hair, hh = rep.hero?.hairColour; g.momHairAsh = {id: CAST.roles.MOM.variants.a.hair?.id ?? null, ...(mh ?? {}), hero: hh ?? null, vsHeroDE: mh?.mean && hh?.mean ? +deltaE2000(mh.mean, hh.mean).toFixed(1) : null,
    need: 'hair mean lightness >= .45 and saturation <= .25', pass: !!mh?.built && mh.px > 0 && mh.meanLight >= .45 && mh.meanSat <= .25};
  const n = measureOutfit(CAST.roles.NEW13.variants.a.wardrobe).top, c = measureOutfit(CAST.roles.CREST.variants.a.wardrobe).top;
  g.new13Moss = {top: n, crest: c, dE: +deltaE2000(n, c).toFixed(1), skinDE: +deltaE2000(n, CAST.roles.NEW13.variants.a.preset.skin).toFixed(1), need: 'dE2000 vs Crest sage >= 10', pass: deltaE2000(n, c) >= 10};
  g.pass = g.dadHatNoRed.pass && g.momHairAsh.pass && g.new13Moss.pass; rep.cast4 = g; console.log('cast4', JSON.stringify(g).slice(0, 900)); }
rep.errors = perr.slice(0, 20);
writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); await browser.close(); server.close?.();
