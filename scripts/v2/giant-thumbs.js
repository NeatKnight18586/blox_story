// scripts/v2/giant-thumbs.js — F3 THE GIANT: renders the six silhouette candidates LOCALLY (no farm).
//   per candidate (540×960): a = pure black silhouette vs the dusk sky, b = lit on festivalPlaza at dusk with an R6 kid at its feet,
//   m = giant-only mask (black, kid + world hidden), g = giant flat magenta in the full scene (occlusion test) → <out>/c<N>-{a,b,m,g}.png + c<N>.json
//   (R6 gap gate + eye position). Gates are scored by scripts/v2/giant-sheet.py.   node scripts/v2/giant-thumbs.js [--only 3] [--out renders/giant]
// Whole-body fit (spec `fit`: lean = pitch about the feet, sx/sy/sz = root scale squeeze, head = head-pivot scale) is applied just before every
// draw by wrapping renderer.render; no limb pivot is ever moved, so the R6 body stays one connected figure (the gap gate below proves it).
import {mkdirSync, writeFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {CANDIDATES} from './giant-spec.js';
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const OUT = arg('out', 'renders/giant'), only = arg('only') ? Number(arg('only')) : null, W = 540, H = 960;
mkdirSync(OUT, {recursive: true});
const server = await startServer(process.cwd()), browser = await launch();
const save = (f, url) => writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
try {
  for (const cand of CANDIDATES) { if (only && only !== cand.n) continue;
    const p = await browser.newPage({viewport: {width: W / 2, height: H / 2}}), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(`engine/fixtures/giant/c${cand.n}.json`)}&aa=1`); await p.waitForFunction(() => window.__episode || window.__error, null, {timeout: 300000});
    if (errs.length) throw Error(errs.join('; '));
    await p.evaluate(fit => {
      const E = window.__episode, d = E.debug, st = window.__gs = {fit, saved: new Map(), vis: new Map()};
      d.scene.traverse(o => { if (o.name === 'giant') st.g = o; if (o.name === 'kid') st.kid = o; });
      let basic = null; st.g.traverse(o => { if (o.isMesh && o.material.isMeshBasicMaterial && !basic) basic = o.material; });
      st.Basic = basic.constructor;
      const r0 = d.renderer.render.bind(d.renderer);
      d.renderer.render = (s, c) => { const g = st.g; st.base ??= {s: g.scale.clone()}; const f = st.fit;
        g.scale.set(st.base.s.x * (f.sx ?? 1), st.base.s.y * (f.sy ?? 1), st.base.s.z * (f.sz ?? 1)); g.rotation.order = 'YXZ'; g.rotation.x = (f.lean ?? 0) * Math.PI / 180;
        if (f.head) { g.traverse(o => { if (o.name === 'head' && o.parent === g) { st.hs ??= o.scale.clone(); o.scale.copy(st.hs).multiplyScalar(f.head); } }); }
        r0(s, c); };
    }, cand.fit ?? {});
    const draw = async mode => { await p.evaluate(mode => {
      const st = window.__gs, E = window.__episode, sc = E.debug.scene, g = st.g;
      for (const [o, m] of st.saved) o.material = m; st.saved.clear(); for (const [o, v] of st.vis) o.visible = v; st.vis.clear();
      const flat = col => new st.Basic({color: col, toneMapped: false}), black = flat('#000000'), mag = flat('#ff00ff');
      const paint = (root, m) => root.traverse(o => { if (o.isMesh) { st.saved.set(o, o.material); o.material = m; } });
      if (mode === 'sil' || mode === 'mask') { paint(g, black); if (mode === 'sil') paint(st.kid, black);
        for (const c of sc.children) { const keep = c === g || (mode === 'sil' && c === st.kid) || c.isLight || c.type === 'Object3D' || ['sky', 'clouds', 'clouds4'].includes(c.name); if (!keep) { st.vis.set(c, c.visible); c.visible = false; } } }
      if (mode === 'mag') paint(g, mag);
      E.renderFrame(2, 540, 960); }, mode);
      return p.evaluate(() => document.querySelector('canvas').toDataURL('image/png')); };
    save(`${OUT}/c${cand.n}-b.png`, await draw('lit')); save(`${OUT}/c${cand.n}-a.png`, await draw('sil')); save(`${OUT}/c${cand.n}-m.png`, await draw('mask')); save(`${OUT}/c${cand.n}-g.png`, await draw('mag'));
    await draw('lit');
    const info = await p.evaluate(() => {   // gap gate (every limb touches the torso, world boxes) + eye projection
      const st = window.__gs, g = st.g, E = window.__episode, cam = E.debug.camera; g.updateMatrixWorld(true);
      const box = (n, par) => { let m = null; g.traverse(o => { if (o.isMesh && o.name === n && (!par || o.parent.name === par)) m = o; }); return m; };
      const B = m => { const b = new st.g.constructor().position.constructor; return null; };
      const bx = m => { let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox, M = m.matrixWorld.elements;
        for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) { const w = [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]]; for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], w[k]); mx[k] = Math.max(mx[k], w[k]); } } return [mn, mx]; };
      const tor = bx(box('torso')), gaps = {};
      for (const n of ['head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']) { const q = bx(box(n)); gaps[n] = +Math.max(0, ...[0, 1, 2].map(k => Math.max(q[0][k] - tor[1][k], tor[0][k] - q[1][k]))).toFixed(3); }
      let eye = null; g.traverse(o => { if (o.name === 'acc_giEye') eye = o; });
      const ep = eye.localToWorld(eye.parent.worldToLocal(eye.getWorldPosition(eye.position.clone())).set(0, .6, .6)); const v = ep.clone().project(cam);
      let top = -1e9, bot = 1e9; for (const o of [tor, bx(box('head')), bx(box('leftLeg'))]) { top = Math.max(top, o[1][1]); bot = Math.min(bot, o[0][1]); }
      return {gaps, eyeNdc: [v.x, v.y, v.z], eyeWorld: ep.toArray(), top, bot, scale: g.scale.toArray(), tris: E.renderFrame(2, 54, 96).triangles}; });
    info.errs = errs.slice(0, 3); writeFileSync(`${OUT}/c${cand.n}.json`, JSON.stringify(info, null, 1)); console.log('c' + cand.n, JSON.stringify(info.gaps), 'eyeNdc', info.eyeNdc.map(x => +x.toFixed(2)).join(','), 'height', (info.top - info.bot).toFixed(1));
    await p.close(); }
} finally { await browser.close(); await server.close(); }
