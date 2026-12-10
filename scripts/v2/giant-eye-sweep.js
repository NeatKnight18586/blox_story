// scripts/v2/giant-eye-sweep.js — POLISH 2 (D1) eye-core candidates: ONE page load, the hook (HOOK_POWER frame C, full-res eye mask) + the
// XN close-up through the post, per candidate core {red, cap} (the same transform giant-pose.js applies globally). Look-dev only.
//   node scripts/v2/giant-eye-sweep.js '[{"red":.6,"cap":1.2}, ...]' [--out renders/sunset-giant/eyesweep] [--close-cam eye]
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {allTop, partTop} from './giant-blockout.js';
import {holdAt} from './giant-pose-lib.js';
import {build} from './giant-pose.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/sunset-giant/eyesweep'), DIR = 'stories/sunset-game/blockout', CANDS = JSON.parse(process.argv[2]);
const JOBS = (arg('--jobs', 'HOOK_POWER:C,XN:close')).split(',').map(s => s.split(':'));
mkdirSync(OUT, {recursive: true});
const J = f => JSON.parse(readFileSync(`${DIR}/${f}.json`, 'utf8'));
const prep = v0 => { const v = holdAt(v0, v0.holdT ?? 0); return {...v, _top: allTop(v0.topRef ? J(v0.topRef) : v0), _massTop: Math.max(...v.parts.filter(p => p.mass).map(partTop))}; };
const server = await startServer(process.cwd()), browser = await launch(), res = {};
const save = (name, url) => writeFileSync(`${OUT}/${name}`, Buffer.from(url.split(',')[1], 'base64'));
try {
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent('stories/sunset-game/lookdev/frame0.json')}&aa=1`);
  await page.waitForFunction(() => window.__episode, null, {timeout: 900000});
  for (const [ci, core] of CANDS.entries()) for (const [id, kind] of JOBS) {
    const v = J(id), want = {C: kind === 'C', close: kind === 'close', closePost: true, eyeMaskC: true, eyeCore: core, closeCam: arg('--close-cam', null)};
    const face = J(v.face), bm = core?._brow; if (bm) for (const b of face.blobs) if (b.n === 'brow') for (const k of ['a', 'b']) b[k] = [b[k][0], b[k][1] + bm[1], b[k][2] + bm[0]];   // look-dev: brow overhang test {_brow: [dz, dy]}
    const r = await page.evaluate(build, {v: prep(v), face, want}).catch(e => { throw Error(id + ': ' + e.message + '\n' + errs.join('\n')); });
    const tag = `c${ci}-${id}`;
    if (want.C) { save(`${tag}-C.png`, r.png.C); save(`${tag}-E.png`, r.png.E); save(`${tag}.masks.png`, r.masks.png); r.masks.png = `${tag}.masks.png`; writeFileSync(`${OUT}/${tag}.masks.json`, JSON.stringify(r.masks)); }
    if (want.close) { save(`${tag}-close.png`, r.close.png); save(`${tag}-close.eyes.png`, r.close.eyes); }
    res[tag] = {core, close: r.close ? {eyeP: r.close.eyeP, marks: r.close.marks, size: r.close.size, cam: r.close.cam} : null}; console.log(tag, JSON.stringify(core));
  }
} finally { await browser.close(); await server.close(); }
writeFileSync(`${OUT}/sweep.json`, JSON.stringify(res, null, 1));
