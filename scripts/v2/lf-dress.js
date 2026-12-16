// scripts/v2/lf-dress.js — WORLD DRESSING proof (THE LAST FLOOR): the 5 ESTABLISH frames Reel 3 opens each place with, rendered THROUGH the reel pages
// (engine/presets/lastfloor.js PAGES, the same query strings the episode loads: one code path) and their tiles EST_* (engine/fixtures/lastfloor/dress.js on
// hookworld.html, rig3c.html?world=1&dress=1 for the hug). Hard gates block (render error, missing asset named by id, black / empty frame, camera inside geometry);
// soft gates are reported. Verification, not a candidate sheet.
//   node scripts/v2/lf-dress.js [--out renders/lfdress] [--w 540 --h 960] [--only EST_ROOTS,EST_GIANT] [--dev]
import {writeFileSync, mkdirSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {PAGES, ESTABLISH} from '../../engine/presets/lastfloor.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/lfdress'), W = +arg('--w', 540), H = +arg('--h', 960), DEV = process.argv.includes('--dev') || !!process.env.HW_DEV, ONLY = arg('--only', null)?.split(',');
mkdirSync(OUT, {recursive: true});
const list = ESTABLISH.filter(e => !ONLY || ONLY.includes(e.id)), byPage = {}; for (const e of list) (byPage[e.page] ??= []).push(e);
const server = await startServer(process.cwd()), browser = await launch(), rep = {tiles: [], pages: {}, errors: []};
try { for (const [pg, ests] of Object.entries(byPage)) { const url = PAGES[pg].page + (DEV ? '&dev=1' : ''), isRig = /rig3c/.test(url), G = isRig ? '__rig3c' : '__hookworld';
    const page = await browser.newPage({viewport: {width: 360, height: 640}}), perr = []; page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
    page.on('response', r => r.status() >= 400 && perr.push(`${r.status()} ${r.url().replace(server.url, '')}`)); const t0 = Date.now();
    await page.goto(`${server.url}/${url}`); await page.waitForFunction(g => window[g]?.ready || null, G, {timeout: 1800000}).catch(e => { console.error(perr.join('\n')); throw e; });
    const pi = await page.evaluate(g => ({errors: window[g].errors, tiles: window[g].tiles, dress: window[g].info?.dress ?? null}), G); rep.pages[pg] = {url, load: (Date.now() - t0) / 1000, ...pi};
    for (const e of pi.errors) console.log('FAIL asset / page error:', pg, e);
    for (const e of ests) { const ts = Date.now(), r = await page.evaluate(([g, id, w, h]) => { try { return window[g].tiles.includes(id) ? window[g].render(id, w, h) : {id, error: 'no such tile on the page'}; } catch (x) { return {id, error: x.message + ' ' + (x.stack ?? '').split('\n').slice(0, 3).join(' | ')}; } }, [G, e.tile, W, H]);
      r.est = e.id; r.place = e.place; r.seconds = (Date.now() - ts) / 1000; r.pageErrors = pi.errors;
      if (r.png && !r.gate?.luma) r.gate = {...(r.gate ?? {}), luma: await page.evaluate(async src => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = 96; c.height = 160;
        const x = c.getContext('2d'); x.drawImage(im, 0, 0, 96, 160); const d = x.getImageData(0, 0, 96, 160).data; let s = 0, s2 = 0; const n = d.length / 4;
        for (let i = 0; i < d.length; i += 4) { const l = (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) / 255; s += l; s2 += l * l; } const m = s / n; return {mean: +m.toFixed(3), std: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(3), pass: true}; }, r.png)};
      if (r.png) { writeFileSync(`${OUT}/${e.id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
      const hard = []; if (r.error) hard.push('render: ' + r.error); if (pi.errors.length) hard.push(...pi.errors.map(x => 'page: ' + x));
      const L = r.gate?.luma; if (L && (L.mean < .04 || L.std < .012)) hard.push(`black / empty frame (luma ${L.mean}, std ${L.std})`);
      const cl = r.gate?.clear?.min; if (typeof cl === 'number' && cl < .3) hard.push(`camera inside geometry (${cl} stud)`);
      r.hard = hard; r.soft = Object.entries(r.gate ?? {}).filter(([k, g]) => k !== 'pass' && g?.pass === false).map(([k, g]) => `${k}: ${JSON.stringify(g).slice(0, 220)}`);
      rep.tiles.push(r); console.log(e.id, hard.length ? 'HARD FAIL ' + hard.join('; ') : 'hard PASS', '| soft:', r.soft.join(' · ') || 'none', '|', JSON.stringify(r.extra ?? {}).slice(0, 1500)); }
    rep.errors.push(...perr.slice(0, 30).map(x => pg + ': ' + x)); await page.close(); } }
finally { await browser.close(); await server.close(); }
rep.hardPass = rep.tiles.every(t => !t.hard.length) && rep.tiles.length === list.length; writeFileSync(`${OUT}/dress.json`, JSON.stringify(rep, null, 1));
console.log('rendered', rep.tiles.filter(t => !t.error).length, 'of', list.length, 'hard gates', rep.hardPass ? 'PASS' : 'FAIL');
process.exit(rep.tiles.some(t => !t.error) ? 0 : 1);
