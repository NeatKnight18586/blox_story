// scripts/v2/giant-pose.js — Sunset Giant POSE + SCALE + HORNS (grey; the only colour = the two glowing eyes). Data only:
//   stories/sunset-game/blockout/P1..P4.json  power-pose variants (V1 body schema in S ratios + headRot, horns, eyes)
//   stories/sunset-game/blockout/A1..A3.json  acting arc HOOK / TWIST / PAYOFF (same schema; A1 = a copy of the chosen P)
// Same build as scripts/v2/giant-v15.js (one smooth SDF form for torso + head + face via MarchingCubes, capsule arms with 2-bone IK onto
// the ridge peaks, frame C = stories/sunset-game/lookdev/frame0.json UNCHANGED), plus: whole-head rotation (giant-pose-lib.js), ram horns
// (giant-horn.js, a tapered ringed tube), and the FIXED EYES: a glowing core (pale blue, brightness falling toward the rim, never white),
// a soft additive halo sprite behind it, set deep in the socket.
// Per job: <id>-C.png, <id>-K.png (pure black on the sky), <id>.masks.png/json (giantread: R giant, G eyes, B sky), screen guards.
// Close-ups (--close P1,P3): <id>-close.png (head + shoulders, 3/4 front) + <id>-close.eyes.png (eye id mask) + projected eye centres/radii.
//   node scripts/v2/giant-pose.js [--jobs P1,P2,P3,P4,A1,A2,A3] [--close P1,P3,P2,P4] [--out renders/sunset-giant/pose]
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {allTop, partTop} from './giant-blockout.js';
import {poseGuards, holdAt} from './giant-pose-lib.js';
import {hornGuards} from './giant-horn.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/sunset-giant/pose'), DIR = 'stories/sunset-game/blockout', SPEC = 'stories/sunset-game/lookdev/frame0.json';
const list = (k, d) => { const s = arg(k, d); return s === '-' ? [] : s.split(','); };
const JOBS = list('--jobs', 'P1,P2,P3,P4,A1,A2,A3'), CLOSE = list('--close', 'P1,P3,P2,P4'), SHOTS = list('--shots', '-');
// POLISH opt-ins: --close-post (the close-up goes through frame C's engine post: bloom + tone map, eyes x gainC; the old LDR close-up is kept
// as <id>-closeLDR.png), --shots ids (each job's v.shot story camera, through the same post: <id>-shot.png), v.holdT (idle sway, holdAt)
const CLOSE_POST = process.argv.includes('--close-post'), CLOSE_CAM = arg('--close-cam', null);   // POLISH 2: --close-cam eye = the D3 eye-level close-up
mkdirSync(OUT, {recursive: true});
const J = f => JSON.parse(readFileSync(`${DIR}/${f}.json`, 'utf8'));
const prep = v0 => { const v = holdAt(v0, v0.holdT ?? 0); return {...v, _top: allTop(v0.topRef ? J(v0.topRef) : v0), _massTop: Math.max(...v.parts.filter(p => p.mass).map(partTop))}; };   // placement from the authored pose (sway never moves the root)

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = await startServer(process.cwd()), browser = await launch(), results = {};
  const save = (name, url) => writeFileSync(`${OUT}/${name}`, Buffer.from(url.split(',')[1], 'base64'));
  try {
    const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error' || m.text().startsWith('pose')) console.log('page:', m.text().slice(0, 300)); });
    await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(SPEC)}&aa=1`);
    await page.waitForFunction(() => window.__episode, null, {timeout: 900000}).catch(e => { throw Error(errs.join('\n') || e.message); });
    for (const id of [...new Set([...JOBS, ...CLOSE, ...SHOTS])]) {
      const v = J(id), want = {C: JOBS.includes(id), close: CLOSE.includes(id), closePost: CLOSE_POST, closeCam: CLOSE_CAM, eyeMaskC: process.argv.includes('--eye-mask'), shot: SHOTS.includes(id) ? v.shot : null};
      const r = await page.evaluate(build, {v: prep(v), face: J(v.face), want}).catch(e => { throw Error(id + ': ' + e.message + '\n' + errs.join('\n')); });
      if (r.body) { save(`${id}.body.png`, r.body); delete r.body; }
      if (want.C) { if (r.png.E) save(`${id}-E.png`, r.png.E); save(`${id}-C.png`, r.png.C); save(`${id}-K.png`, r.png.K); save(`${id}.masks.png`, r.masks.png); r.masks.png = `${id}.masks.png`; writeFileSync(`${OUT}/${id}.masks.json`, JSON.stringify(r.masks)); }
      if (want.close) { save(`${id}-close.png`, r.close.png); save(`${id}-close.eyes.png`, r.close.eyes); if (r.close.ldr) save(`${id}-closeLDR.png`, r.close.ldr); delete r.close.png; delete r.close.eyes; delete r.close.ldr; }
      if (r.shots) { r.shots.forEach((sh, i) => { const sfx = i ? `-shot${i}` : '-shot'; save(`${id}${sfx}.png`, sh.png); save(`${id}${sfx}.masks.png`, sh.masks); delete sh.png; delete sh.masks;
        if (sh.face?.mask) { save(`${id}${sfx}.faceocc.png`, sh.face.mask); delete sh.face.mask; }
        if (sh.word) { save(`${id}${sfx}.word.png`, sh.word.vis); save(`${id}${sfx}.wordflat.png`, sh.word.flat); delete sh.word.vis; delete sh.word.flat; } }); r.shot = r.shots[0]; }
      r.data = {pose: poseGuards(v, partTop, v.want ?? {}), horns: v.horns ? hornGuards(v.horns) : null, reach: r.arms.map(a => +a.short.toFixed(3))};
      delete r.png; delete r.masks; results[id] = r; console.log(id, JSON.stringify({screen: r.screen, arms: r.arms.map(a => +a.short.toFixed(3))}));
    }
  } finally { await browser.close(); await server.close(); }
  const prev = (() => { try { return JSON.parse(readFileSync(`${OUT}/pose.json`, 'utf8')); } catch { return {}; } })();
  writeFileSync(`${OUT}/pose.json`, JSON.stringify({...prev, ...results}, null, 1));
}

// ---- runs in the page (engine/episode.html, frame C loaded)
export {build} from './giant-build.js';   // the page-side build lives in giant-build.js (browser-loadable, same code)
