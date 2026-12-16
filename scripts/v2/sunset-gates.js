// scripts/v2/sunset-gates.js — SUNSET GAME fix round: EVERY-FRAME gates on the reel spec (one page per location, the render pages themselves).
//   node scripts/v2/sunset-gates.js --spec stories/sunset-game/episode.json [--w 108 --h 192] [--vis-every 6] [--out review/sunset-game/gates2.json] [--from a --to b]
// Per frame (renderFrame at a small size; the pose + camera are the render's own):
//   HARD camera-in-geometry: six axis rays from the camera; inside = back faces in ≥ 4 of 6, or an opaque mesh nearer than 0.12 studs
//   HARD detached limbs: an R6 limb's centre farther than its own half-diagonal + 0.35 studs (× scale) from the torso box
//   HARD missing assets: page errors, console errors, HTTP ≥ 400 responses (named)
//   SOFT pops: an actor pivot (or the root) turning > 30° between two frames of the same cut (actors on screen only)
//   SOFT foot slide: a foot (leg box bottom) in ground contact on two frames moving > 0.05 studs between them (actors on screen only)
//   SOFT MUST-SEE (every --vis-every frames): the cut's `mustSee` share of the frame + unoccluded share (sunset-probe.js measure)
// Black / empty frames and held (static) frames are judged on the rendered PNGs (scripts/v2/sunset-pngcheck.py).
import {readFileSync, writeFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {layoutShots, totalFrames} from '../../engine/timeline.js';
import {segmentPlan} from './segments.js';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const specPath = arg('spec', 'stories/sunset-game/episode.json'), W = +arg('w', 108), H = +arg('h', 192), VE = +arg('vis-every', 6), outPath = arg('out', 'review/sunset-game/gates2.json');
const spec = JSON.parse(readFileSync(specPath, 'utf8')), shots = layoutShots(spec), total = totalFrames(shots), from = +arg('from', 0), to = Math.min(+arg('to', total), total);
const shotOf = f => shots.findLast(s => f >= s.start);
const server = await startServer(process.cwd()), browser = await launch(), {segments} = segmentPlan(specPath);
const res = {spec: specPath, frames: [from, to], inside: [], gaps: [], pops: [], slides: [], vis: [], assets: [], perShot: {}};
try {
  for (const seg of segments) {
    const list = []; for (let f = from; f < to; f++) if (!seg.shotIds || seg.shotIds.has(shotOf(f).id)) list.push(f); if (!list.length) continue;
    const page = await browser.newPage({viewport: {width: 360, height: 640}}), errs = [];
    page.on('pageerror', e => errs.push('pageerror ' + e.message.slice(0, 200))); page.on('console', m => { if (m.type() === 'error' && !m.location().url?.endsWith('/favicon.ico')) errs.push('console ' + m.text().slice(0, 200)); });
    page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errs.push(`HTTP ${r.status()} ${r.url().slice(-140)}`); });
    await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(seg.specPath)}&aa=0`);
    await page.waitForFunction(() => window.__episode, null, {timeout: Number(process.env.EP_BOOT_MS) || 1800000});
    await page.evaluate(async () => {
      const T = await import('three'), E = window.__episode, {scene, renderer, camera} = E.debug, roots = E.castRoots();
      const vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }, under = (o, r) => { for (let p = o; p; p = p.parent) if (p === r) return true; return false; };
      const ray = new T.Raycaster(); ray.camera = E.debug.camera; const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(d => new T.Vector3(...d)), prev = {};
      const rootOf = n => roots[n] ?? scene.getObjectByName(n) ?? scene.getObjectByName('giantPose:' + n) ?? scene.getObjectByName('sunsetProp:' + n);
      const white = new T.MeshBasicMaterial({color: '#ffffff'}), black = new T.MeshBasicMaterial({color: '#000000'});
      window.__gate = (f, W, H, see, doVis, shotId) => {
        E.renderFrame(f, W, H); scene.updateMatrixWorld(true); const out = {f};
        // camera in geometry
        let back = 0, near = null; const solid = q => q.object.isMesh && vis(q.object) && !q.object.isSprite && !q.object.material?.transparent && q.object.material?.visible !== false;
        for (const d of dirs) { ray.set(camera.position, d); ray.near = 0; ray.far = 300; const h = ray.intersectObjects(scene.children, true).find(solid); if (!h) continue;
          if (h.distance < .12) near = near ?? (h.object.name || h.object.parent?.name || '?');
          if (h.face && h.object.material?.side !== T.DoubleSide) { const nw = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (nw.dot(d) > 0) back++; } }
        if (back >= 4 || near) out.inside = near ? `near ${near}` : `back faces ${back}/6`;
        // actors on screen: limbs, pops, feet
        const fr = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        out.gaps = []; out.pops = []; out.slides = [];
        for (const [n, r] of Object.entries(roots)) {
          if (!r || !vis(r)) { delete prev[n]; continue; }
          const parts = {}; r.traverse(o => { if (o.isMesh && /^(torso|leftarm|rightarm|leftleg|rightleg)$/i.test(o.name) && !parts[o.name.toLowerCase()]) parts[o.name.toLowerCase()] = o; });
          if (!parts.torso) continue; const tb = new T.Box3().setFromObject(parts.torso); if (!fr.intersectsBox(tb)) { delete prev[n]; continue; }
          const k = r.scale.x || 1;
          for (const [pn, o] of Object.entries(parts)) { if (pn === 'torso' || !vis(o)) continue; const b = new T.Box3().setFromObject(o), d = tb.distanceToPoint(b.getCenter(new T.Vector3())) - b.getSize(new T.Vector3()).length() / 2; if (d > .35 * k) out.gaps.push(`${n}.${pn} +${d.toFixed(2)}`); }
          const q = {root: r.getWorldQuaternion(new T.Quaternion())}; r.traverse(o => { if (/^(head|leftShoulder|rightShoulder|leftHip|rightHip|waist)$/.test(o.name) && !q[o.name]) q[o.name] = o.quaternion.clone(); });
          const feet = {}; for (const ln of ['leftleg', 'rightleg']) { const o = parts[ln]; if (!o?.geometry) continue; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox, p = new T.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2).applyMatrix4(o.matrixWorld); feet[ln] = p; }
          const pv = prev[n];
          if (pv && pv.shot === shotId) {
            for (const [jn, qq] of Object.entries(q)) { const a = pv.q[jn]; if (!a) continue; const deg = 2 * Math.acos(Math.min(1, Math.abs(a.dot(qq)))) * 180 / Math.PI; if (deg > 30) out.pops.push(`${n}.${jn} ${deg.toFixed(0)}°`); }
            for (const [ln, p] of Object.entries(feet)) { const a = pv.feet[ln]; if (!a) continue; const gy = 0; if (p.y < gy + .12 && a.y < gy + .12) { const d = Math.hypot(p.x - a.x, p.z - a.z); if (d > .05 * k) out.slides.push(`${n}.${ln} ${d.toFixed(3)}`); } }
          }
          prev[n] = {shot: shotId, q, feet};
        }
        if (doVis) {
          const subs = see.map(rootOf).filter(Boolean), isSub = o => subs.some(r => under(o, r)), saved = [], gl = renderer.getContext();
          const count = () => { renderer.render(scene, camera); const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); let c = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) c++; return c; };
          const bg = scene.background, fog = scene.fog; scene.background = new T.Color('#000000'); scene.fog = null;
          scene.traverse(o => { if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return; saved.push([o, o.material, o.visible]); if (!o.visible) return;
            if (isSub(o) && o.isMesh && !(o.material?.transparent && (o.material.opacity ?? 1) < .5)) o.material = white; else if (o.isMesh && !o.material?.transparent) o.material = black; else o.visible = false; });
          const v = count(); scene.traverse(o => { if (o.isMesh && o.material === black) o.visible = false; }); const all = count();
          for (const [o, m, vv] of saved) { o.material = m; o.visible = vv; } scene.background = bg; scene.fog = fog;
          out.vis = {area: +(v / (W * H)).toFixed(4), unocc: all ? +(v / all).toFixed(3) : 0, missing: see.filter(x => !rootOf(x) || !vis(rootOf(x)))};
        }
        return out;
      };
    });
    for (const f of list) {
      const s = shotOf(f), see = s.mustSee ?? s.see ?? [s.subject].filter(Boolean), doVis = (f - s.start) % VE === 2 || f === s.start + s.frames - 1;
      const o = await page.evaluate(([f, W, H, see, doVis, id]) => window.__gate(f, W, H, see, doVis, id), [f, W, H, see, doVis, s.id]);
      const ps = res.perShot[s.id] ??= {inside: 0, gaps: 0, pops: 0, slides: 0, vis: []};
      if (o.inside) { res.inside.push({f, shot: s.id, why: o.inside}); ps.inside++; }
      if (o.gaps.length) { res.gaps.push({f, shot: s.id, gaps: o.gaps}); ps.gaps++; }
      if (o.pops.length) { res.pops.push({f, shot: s.id, pops: o.pops}); ps.pops++; }
      if (o.slides.length) { res.slides.push({f, shot: s.id, slides: o.slides}); ps.slides++; }
      if (o.vis) { res.vis.push({f, shot: s.id, ...o.vis}); ps.vis.push([f, o.vis.area, o.vis.unocc]); }
      if (f % 300 === 0) { console.log(`frame ${f} (${s.id})`); writeFileSync(outPath, JSON.stringify(res) + '\n'); }
    }
    if (errs.length) res.assets.push({seg: seg.loc, errors: [...new Set(errs)].slice(0, 60)});
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
writeFileSync(outPath, JSON.stringify(res) + '\n');
console.log(`gates: inside ${res.inside.length} frames, gaps ${res.gaps.length}, pops ${res.pops.length}, slides ${res.slides.length}, asset/page errors ${res.assets.reduce((a, s) => a + s.errors.length, 0)}`);
