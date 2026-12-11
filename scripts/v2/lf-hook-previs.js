// scripts/v2/lf-hook-previs.js — HOOK PREVIS (THE LAST FLOOR, PICTURE_LOCK rows 1–3; the plan stories/last-floor/hook-shots.json), modelled on the sea-rope
// previs format (scripts/v2/hook-previs.js): every variant rendered THROUGH the HOOK-WORLD-3 page (engine/fixtures/lastfloor/hookworld.html?set=hp, the same
// world, kits and gates) at its SYNC frame + a 3-frame MOTION STRIP (u = 0 / .5 / 1) for every variant that moves. Two page loads: rows 1–2 (haze lastfloor3 =
// the approved R1a) and row 3 (PREVIS 2: &haze=lastfloor3g&land=1&cshadow=1: the clear bubble + the low ground haze round the high lens, the far land, the decks'
// cloud shadow). Missing assets = FAIL naming the id (never faked). PREVIS 2 farm: 4 shards via --only (assets.yml jobs lfhp2 / lfhp2collect, keyword lfhookprevis2).
// PREVIS 4: --lab = the COLOUR LAB instead: one page per hook-shots.json `lab` entry {tag, q, only} (no strips), frames <out>/<id>@<tag>.png, tiles carry `lab: tag`.
//   node scripts/v2/lf-hook-previs.js [--lab] [--labOnly H0G0,H1G1] [--out renders/lfhp] [--json review/last-floor/hook-previs-raw.json] [--w 540 --h 960] [--only R1a,R3b]   (HW_DEV=1: local smoke)
// then: python3 scripts/v2/lf-hook-previs-join.py (sheet review/last-floor/hook-previs.png, hook-previs.json, hookprevis.txt)
import {writeFileSync, mkdirSync, readFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/lfhp'), JSON_OUT = arg('--json', 'review/last-floor/hook-previs-raw.json'), ONLY = arg('--only', null)?.split(','), W = +arg('--w', 540), H = +arg('--h', 960);
const HS = JSON.parse(readFileSync('stories/last-floor/hook-shots.json', 'utf8')), TOWN = String(JSON.parse(readFileSync('data/roblox.json', 'utf8')).towns.filter(t => t.use)[0].id);
mkdirSync(OUT, {recursive: true}); mkdirSync(JSON_OUT.replace(/\/[^/]+$/, ''), {recursive: true});
const LAB = process.argv.includes('--lab'), LABONLY = arg('--labOnly', null)?.split(',');
const PAGES = LAB ? (HS.lab ?? []).filter(e => !LABONLY || LABONLY.includes(e.tag)).map(e => ({rows: [3], q: e.q, tag: e.tag, only: e.only, note: e.note}))
  : [{rows: [1, 2], q: ''}, {rows: [3], q: HS.pages?.['3'] ?? '&haze=lastfloor3g&land=1&cshadow=1'}];   // PREVIS 3: the row-3 page query from the plan (hook-shots.json pages)
const server = await startServer(process.cwd()), browser = await launch(), rep = {plan: 'stories/last-floor/hook-shots.json', pages: [], tiles: [], strips: [], errors: []};
try {
  for (const PG of PAGES) { const ids = HS.rows.filter(r => PG.rows.includes(r.row)).flatMap(r => r.variants.map(v => ({id: v.id, moves: !PG.tag && v.move.kind !== 'static'}))).filter(x => (!ONLY || ONLY.includes(x.id)) && (!PG.only || PG.only.includes(x.id))); if (!ids.length) continue;
    const FN = id => PG.tag ? `${id}@${PG.tag}` : id;
    if (!PG.tag && HS.faceGate && PG.rows.includes(2) && ids.some(x => /^R2/.test(x.id))) ids.unshift({id: HS.faceGate.ref.tile, moves: false});   // PREVIS 3: the face reference first (the live calibration of the row-2 face gate)
    const page = await browser.newPage({viewport: {width: 360, height: 640}}), perr = []; page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
    page.on('response', r => r.status() >= 400 && perr.push(`${r.status()} ${r.url().replace(server.url, '')}`));
    const t0 = Date.now(); await page.goto(`${server.url}/engine/fixtures/lastfloor/hookworld.html?set=hp&towns=${TOWN}&rows=${PG.rows.join(',')}${PG.q}${process.env.HW_DEV ? '&dev=1' + (process.env.HW_DEV.length > 1 ? '&' + process.env.HW_DEV : '') : ''}`);
    await page.waitForFunction(() => window.__hookworld?.ready || null, null, {timeout: 1500000}).catch(e => { console.error(perr.join('\n')); throw e; });
    const P = {rows: PG.rows, query: PG.q, ...(PG.tag ? {lab: PG.tag, note: PG.note} : {}), loadSeconds: (Date.now() - t0) / 1000, ...(await page.evaluate(() => ({info: window.__hookworld.info, fixtureErrors: window.__hookworld.errors, hp: window.__hookworld.hp})))};
    rep.pages.push(P); console.log('page rows', PG.rows.join(','), 'info', JSON.stringify(P.info).slice(0, 600)); for (const e of P.fixtureErrors) console.log('FAIL asset:', e);
    for (const {id, moves} of ids) {   // the variant at its SYNC frame (the order of the plan: R1a first, as in HOOK-WORLD-3), then its strip
      const ts = Date.now(), r = await page.evaluate(([id, w, h]) => { try { return window.__hookworld.render(id, w, h); } catch (e) { return {id, error: e.message + ' ' + (e.stack ?? '').split('\n')[1]}; } }, [id, W, H]);
      r.seconds = (Date.now() - ts) / 1000; if (r.png) { writeFileSync(`${OUT}/${FN(id)}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; } if (PG.tag) r.lab = PG.tag;
      rep.tiles.push(r); console.log(FN(id), r.error ? 'ERROR ' + r.error : r.skipped ? 'SKIPPED ' + r.skipped : (r.gate.pass ? 'gate PASS ' : 'gate FAIL ') + JSON.stringify({gate: r.gate, extra: r.extra}).slice(0, 2500));
      if (!moves) continue;
      for (const [k, u] of [[0, 0], [1, .5], [2, 1]]) { const s = await page.evaluate(([id, w, h, u]) => { try { return window.__hookworld.renderStrip(id, w, h, u); } catch (e) { return {id, u, error: e.message}; } }, [id, W, H, u]);
        if (s.png) { writeFileSync(`${OUT}/${id}_m${k}.png`, Buffer.from(s.png.split(',')[1], 'base64')); delete s.png; } rep.strips.push(s); console.log(` ${id} strip u=${u}`, s.error ?? (s.gate?.pass ? 'PASS' : 'FAIL ' + JSON.stringify(s.gate))); } }
    rep.errors.push(...perr.slice(0, 20)); await page.close(); }
} finally { await browser.close(); await server.close(); }
rep.rendered = rep.tiles.filter(t => !t.error && !t.skipped).length; rep.gatesPass = rep.tiles.filter(t => t.gate?.pass).length;
writeFileSync(JSON_OUT, JSON.stringify(rep, null, 1)); console.log('rendered', rep.rendered, 'of', rep.tiles.length, 'gates pass', rep.gatesPass, 'strip frames', rep.strips.filter(s => !s.error && !s.skipped).length);
process.exit(rep.rendered ? 0 : 1);
