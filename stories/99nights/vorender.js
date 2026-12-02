// stories/99nights/vorender.js [--rows 2,11] [--w 360 --h 640] — renders the vo-sheet frame(s) of every row (build/see.json) from its set's spec (build/previs-<set>.json)
// into build/vo/<row><tag>.png. Then: python3 stories/99nights/vosheet.py (cells + shots.json) → python3 scripts/v2/sheet.py … → review/99nights/vo-sheet*.png
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {startServer} from '../../scripts/v2/server.js';
import {launch} from '../../scripts/v2/browser.js';
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const D = 'stories/99nights', OUT = `${D}/build/vo`, w = +arg('w', 360), h = +arg('h', 640), only = arg('rows') ? new Set(arg('rows').split(',').map(Number)) : null;
mkdirSync(OUT, {recursive: true});
const see = JSON.parse(readFileSync(`${D}/build/see.json`, 'utf8')).filter(s => !only || only.has(s.row));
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
      writeFileSync(`${OUT}/r${String(s.row).padStart(2, '0')}${s.tag}.png`, png); console.log(`row ${s.row}${s.tag} f${s.frame} ${set}`);
    }
    if (errs.length) console.log('page errors: ' + [...new Set(errs)].slice(0, 4).join(' | '));
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
