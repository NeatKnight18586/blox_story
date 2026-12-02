// stories/99nights/vorender.js [--rows 2,11] [--w 360 --h 640] — renders the vo-sheet frame(s) of every row (build/see.json) from its set's spec (build/previs-<set>.json)
// into build/vo/<row><tag>.png. Then: python3 stories/99nights/vosheet.py (cells + shots.json) → python3 scripts/v2/sheet.py … → review/99nights/vo-sheet*.png
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {startServer} from '../../scripts/v2/server.js';
import {launch} from '../../scripts/v2/browser.js';
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const D = 'stories/99nights', OUT = `${D}/build/vo`, w = +arg('w', 360), h = +arg('h', 640), tune = argv.includes('--tune'), only = arg('rows') ? new Set(arg('rows').split(',').map(Number)) : null;
mkdirSync(OUT, {recursive: true});
const see = JSON.parse(readFileSync(`${D}/build/see.json`, 'utf8')).filter(s => !only || only.has(s.row));
const KEYS_F = `${D}/keys.json`, keys = existsSync(KEYS_F) ? JSON.parse(readFileSync(KEYS_F, 'utf8')) : {}, M = existsSync(`${OUT}/measure.json`) ? JSON.parse(readFileSync(`${OUT}/measure.json`, 'utf8')) : {};
const LUMA_GOAL = .42, LUMA_MIN = .35, LUMA_MAX = .7;   // owner: the MUST SEE subject's mean luminance >= .35 (0-1); the aim point sits at the frame centre, so the subject box = the centre 35 % x 35 %
const server = await startServer(), browser = await launch();
try {
  for (const set of [...new Set(see.map(s => s.set))]) {
    const page = await browser.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(`${D}/build/previs-${set}.json`)}&aa=1`);
    await page.waitForFunction(() => window.__episode || document.title === 'error', null, {timeout: 300000});
    if (!(await page.evaluate(() => !!window.__episode))) throw Error(set + ': ' + errs.join('; '));
    for (const s of see.filter(q => q.set === set)) {
      await page.evaluate(([f, W, H]) => window.__episode.renderFrame(f, W, H), [s.frame, w, h]);
      const png = Buffer.from((await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64');
      writeFileSync(`${OUT}/r${String(s.row).padStart(2, '0')}${s.tag}.png`, png);
      const luma = s.actors?.length ? await page.evaluate(([f, names]) => { const E = window.__episode, w = 180, h = 320, L = E.lumaAt(f, w, h); let a = 0, k = 0; const u = new Uint8Array(w * h); for (const n of names) { try { const m = E.actorMask(n, w, h); for (let i = 0; i < m.length; i++) if (m[i]) u[i] = 1; } catch (e) {} } for (let i = 0; i < u.length; i++) if (u[i]) { a += L[i]; k++; } E.renderFrame(f, 360, 640); return k > 20 ? a / k : -1; }, [s.frame, s.actors]) : await page.evaluate(async src => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
        const x0 = Math.floor(c.width * .325), y0 = Math.floor(c.height * .325), w = Math.floor(c.width * .35), h = Math.floor(c.height * .35), d = g.getImageData(x0, y0, w, h).data; let a = 0; for (let i = 0; i < d.length; i += 4) a += (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) / 255; return a / (d.length / 4); }, 'data:image/png;base64,' + png.toString('base64'));
      M[s.row + s.tag] = {row: s.row, tag: s.tag, set, luma: +luma.toFixed(3), keyed: !!s.key}; console.log(`row ${s.row}${s.tag} f${s.frame} ${set} luma ${luma.toFixed(2)}${s.key ? ' (keyed)' : ''}`);
      if (tune && s.key && luma >= 0 && (luma < LUMA_MIN || luma > LUMA_MAX)) keys[s.key] = +Math.min(30, Math.max(.1, (keys[s.key] ?? 1) * Math.min(4, Math.max(.4, Math.pow(LUMA_GOAL / Math.max(luma, .02), .9)))).toFixed(3));
    }
    if (errs.length) console.log('page errors: ' + [...new Set(errs)].slice(0, 4).join(' | '));
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
writeFileSync(`${OUT}/measure.json`, JSON.stringify(M, null, 1)); if (tune) writeFileSync(KEYS_F, JSON.stringify(keys, null, 1) + '\n');
