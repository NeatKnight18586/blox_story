// scripts/v2/lf-dress.js — WORLD DRESSING proof (THE LAST FLOOR): the 5 ESTABLISH frames Reel 3 opens each place with, rendered THROUGH the reel pages
// (engine/presets/lastfloor.js PAGES, the same query strings the episode loads: one code path) and their tiles EST_* (engine/fixtures/lastfloor/dress.js on
// hookworld.html, rig3c.html?world=1&dress=1 for the hug). Hard gates block (render error, missing asset named by id, black / empty frame, camera inside geometry);
// soft gates are reported. Verification, not a candidate sheet.
//   node scripts/v2/lf-dress.js [--out renders/lfdress] [--w 540 --h 960] [--only EST_ROOTS,EST_GIANT] [--dev] [--strip '&land=1'] (a DIAGNOSTIC variant: reported in dress.json `strip`)
import {writeFileSync, mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {resolveBrowser, ARGS} from './browser.js';
import {startServer} from './server.js';
import {PAGES, ESTABLISH} from '../../engine/presets/lastfloor.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/lfdress'), W = +arg('--w', 540), H = +arg('--h', 960), DEV = process.argv.includes('--dev') || !!process.env.HW_DEV, ONLY = arg('--only', null)?.split(','), STRIP = arg('--strip', null)?.split(',') ?? [];
// the browser.js launch + a bigger renderer heap (the dressed Tiers page is the heaviest page of the episode)
const launch = () => chromium.launch({executablePath: resolveBrowser().executablePath, args: [...ARGS, '--js-flags=--max-old-space-size=8192', '--disable-dev-shm-usage']});
mkdirSync(OUT, {recursive: true});
const list = ESTABLISH.filter(e => !ONLY || ONLY.includes(e.id)), byPage = {}; for (const e of list) (byPage[e.page] ??= []).push(e);
const server = await startServer(process.cwd()), rep = {tiles: [], pages: {}, errors: []};
// one page = one fresh browser (a crashed renderer never takes the other places down); a crash / lost context is retried once, then reported per tile
async function runPage(pg, ests) { const url = STRIP.reduce((u, x) => u.replace(x, ''), PAGES[pg].page) + (DEV ? '&dev=1' : ''), isRig = /rig3c/.test(url), G = isRig ? '__rig3c' : '__hookworld', browser = await launch(), out = [], perr = [];
  try { const page = await browser.newPage({viewport: {width: 360, height: 640}}); page.on('pageerror', e => perr.push(e.message)); page.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
    page.on('crash', () => perr.push('renderer crashed')); page.on('response', r => r.status() >= 400 && perr.push(`${r.status()} ${r.url().replace(server.url, '')}`)); const t0 = Date.now();
    await page.goto(`${server.url}/${url}`); await page.waitForFunction(g => window[g]?.ready || null, G, {timeout: 1800000});
    const pi = await page.evaluate(g => ({errors: window[g].errors, tiles: window[g].tiles, dress: JSON.parse(JSON.stringify(window[g].info?.dress ?? null, (k, v) => v?.isObject3D || v?.isMaterial || v?.isBufferGeometry || ArrayBuffer.isView(v) ? undefined : Array.isArray(v) && v.length > 64 ? `[${v.length} items]` : v))}), G); rep.pages[pg] = {url, load: (Date.now() - t0) / 1000, ...pi};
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
      out.push(r); console.log(e.id, hard.length ? 'HARD FAIL ' + hard.join('; ') : 'hard PASS', '| soft:', r.soft.join(' · ') || 'none', '|', JSON.stringify(r.extra ?? {}).slice(0, 1500)); }
    rep.errors.push(...perr.slice(0, 30).map(x => pg + ': ' + x)); return out; }
  catch (x) { console.log('PAGE FAIL', pg, x.message.split('\n')[0], '|', perr.slice(-6).join(' | ')); rep.errors.push(pg + ': ' + x.message.split('\n')[0], ...perr.slice(-10).map(y => pg + ': ' + y)); return null; }
  finally { await browser.close().catch(() => {}); } }
try { for (const [pg, ests] of Object.entries(byPage)) { let got = await runPage(pg, ests); if (!got) { console.log('retry', pg); got = await runPage(pg, ests); }
    rep.tiles.push(...(got ?? ests.map(e => ({id: e.tile, est: e.id, place: e.place, error: 'page failed twice: ' + pg, hard: ['render: page ' + pg + ' failed twice (see errors)'], soft: []})))); } }
finally { await server.close(); }
rep.strip = STRIP; rep.hardPass = !STRIP.length && rep.tiles.every(t => !t.hard.length) && rep.tiles.length === list.length; // the report stays small (run 49737163241: 160 MB, refused by GitHub): long arrays are counted, never dumped
const cap = (k, v) => Array.isArray(v) && v.length > 64 ? `[${v.length} items]` : typeof v === 'string' && v.length > 2000 ? v.slice(0, 2000) + '…' : v;
let js = JSON.stringify(rep, cap, 1); if (js.length > 4e6) js = JSON.stringify({...rep, pages: Object.fromEntries(Object.entries(rep.pages).map(([k, v]) => [k, {url: v.url, load: v.load, errors: v.errors}])), note: 'pages trimmed (report > 4 MB)'}, cap, 1);
writeFileSync(`${OUT}/dress.json`, js);
console.log('rendered', rep.tiles.filter(t => !t.error).length, 'of', list.length, 'hard gates', rep.hardPass ? 'PASS' : 'FAIL');
process.exit(rep.tiles.some(t => !t.error) ? 0 : 1);
