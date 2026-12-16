// scripts/v2/sunset-probe.js — SUNSET GAME fix round: per-frame probe of a reel spec (one page per location, the render pages themselves).
//   node scripts/v2/sunset-probe.js --spec stories/sunset-game/episode.json [--frames a,b,c | --sync | --every K] [--w 270 --h 480]
//        [--png <dir>] [--out <json>] [--measure] [--geo]
// --sync: three frames per cut (start, the cut's sync word, end) from shot.sync (brief2spec `sync @ word`).
// --measure: MUST-SEE visibility of the cut's `see` list (union silhouette; unoccluded share: the subject drawn white, every other opaque mesh
//   black, transparent / sprite / point meshes never occlude) as a share of the frame, + the actors' limb gaps (detached-limb gate).
// --geo: camera-in-geometry probe (no extra render): six axis rays from the camera; inside = the nearest hit is a back face in ≥ 4 of 6
//   directions, or any opaque mesh closer than the near plane margin (0.12 studs).
// Read-only: never writes into the render cache.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import path from 'node:path';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {layoutShots, totalFrames} from '../../engine/timeline.js';
import {segmentPlan} from './segments.js';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; }, has = k => argv.includes(`--${k}`);
const specPath = arg('spec', 'stories/sunset-game/episode.json'), W = +arg('w', 270), H = +arg('h', 480), pngDir = arg('png'), outPath = arg('out');
const spec = JSON.parse(readFileSync(specPath, 'utf8')), fps = spec.fps ?? 30, shots = layoutShots(spec), total = totalFrames(shots);
let frames = [];
if (arg('frames')) frames = arg('frames').split(',').map(Number);
else if (has('sync')) for (const s of shots) { const a = s.start + 2, e = s.start + s.frames - 1, m = s.sync != null ? Math.min(e, s.start + Math.round(s.sync * fps)) : Math.round((a + e) / 2); frames.push(a, m, e); }
else if (arg('every')) for (let f = 0; f < total; f += +arg('every')) frames.push(f);
frames = [...new Set(frames)].filter(f => f >= 0 && f < total).sort((a, b) => a - b);
if (arg('shots')) { const ids = new Set(arg('shots').split(',')); frames = frames.filter(f => ids.has(shots.findLast(s => f >= s.start).id)); }
const shotOf = f => shots.findLast(s => f >= s.start);
if (pngDir) mkdirSync(pngDir, {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), {segments} = segmentPlan(specPath), rows = [];
try {
  for (const seg of segments) {
    const list = frames.filter(f => !seg.shotIds || seg.shotIds.has(shotOf(f).id)); if (!list.length) continue;
    const page = await browser.newPage({viewport: {width: 360, height: 640}}), errs = [], bad = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') bad.push(m.text().slice(0, 200)); });
    page.on('response', r => { if (r.status() >= 400) bad.push(`HTTP ${r.status()} ${r.url().slice(-120)}`); });
    await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(seg.specPath)}&aa=0`);
    await page.waitForFunction(() => window.__episode, null, {timeout: Number(process.env.EP_BOOT_MS) || 1800000});
    await page.evaluate(() => { window.__probeT = import('three'); });
    for (const f of list) {
      const s = shotOf(f), see = s.mustSee ?? s.see ?? [s.subject].filter(Boolean);
      const r = await page.evaluate(async ([f, W, H, see, measure, geo, where, wantPng]) => {
        const E = window.__episode, T = await window.__probeT, {scene, renderer, camera} = E.debug; E.renderFrame(f, W, H);
        const png = !wantPng || measure ? null : document.querySelector('canvas').toDataURL('image/png');
        const out = {frame: f, cam: camera.position.toArray().map(v => +v.toFixed(2))};
        const vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
        const roots = E.castRoots(), rootOf = n => roots[n] ?? scene.getObjectByName(n) ?? scene.getObjectByName('giantPose:' + n) ?? scene.getObjectByName('sunsetProp:' + n);
        const under = (o, r) => { for (let p = o; p; p = p.parent) if (p === r) return true; return false; };
        if (where) {   // world boxes + facing of the see list (camera solving)
          scene.updateMatrixWorld(true); out.where = {};
          for (const n of see) { const r = rootOf(n); if (!r) continue; const b = new T.Box3().setFromObject(r); if (b.isEmpty()) continue;
            const f = new T.Vector3(0, 0, 1).transformDirection(r.matrixWorld); const head = r.getObjectByName?.('head');
            const hp = head ? new T.Box3().setFromObject(head).getCenter(new T.Vector3()) : null;
            out.where[n] = {min: b.min.toArray().map(v => +v.toFixed(2)), max: b.max.toArray().map(v => +v.toFixed(2)), fwd: [+f.x.toFixed(2), +f.z.toFixed(2)], head: hp && hp.toArray().map(v => +v.toFixed(2)), vis: vis(r)}; }
          const d = camera.getWorldDirection(new T.Vector3()); out.camDir = d.toArray().map(v => +v.toFixed(3)); out.fov = camera.fov;
        }
        if (geo) {   // camera-in-geometry
          scene.updateMatrixWorld(true); const ray = new T.Raycaster(); ray.camera = camera; const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; let back = 0, near = null;
          const solid = q => q.object.isMesh && vis(q.object) && !q.object.isSprite && !(q.object.material?.transparent) && q.object.material?.visible !== false;
          for (const d of dirs) { ray.set(camera.position, new T.Vector3(...d)); ray.near = 0; ray.far = 400; const h = ray.intersectObjects(scene.children, true).find(solid); if (!h) continue;
            if (h.distance < .12) near = near ?? (h.object.name || h.object.parent?.name || '?');
            if (h.face) { const nw = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (nw.dot(new T.Vector3(...d)) > 0 && h.object.material?.side !== T.DoubleSide) back++; } }
          out.inside = back >= 4 || !!near; out.insideWhy = near ? `near ${near}` : back >= 4 ? `back faces ${back}/6` : null;
        }
        if (measure) {
          const white = new T.MeshBasicMaterial({color: '#ffffff'}), black = new T.MeshBasicMaterial({color: '#000000'}), gl = renderer.getContext();
          const count = () => { renderer.render(scene, camera); const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); let k = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) k++; return k; };
          const measureSet = names => { const subs = names.map(rootOf).filter(Boolean), isSub = o => subs.some(r => under(o, r)), saved = [];
          const bg = scene.background, fog = scene.fog; scene.background = new T.Color('#000000'); scene.fog = null;
          scene.traverse(o => { if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return; saved.push([o, o.material, o.visible]); if (!o.visible) return;
            if (isSub(o) && o.isMesh && !(o.material?.transparent && (o.material.opacity ?? 1) < .5)) o.material = white; else if (o.isMesh && !o.material?.transparent && !o.isSprite) o.material = black; else o.visible = false; });
          const visPx = count();
          scene.traverse(o => { if (o.isMesh && o.material === black) o.visible = false; });
          const allPx = count();
          for (const [o, m, v] of saved) { o.material = m; o.visible = v; } scene.background = bg; scene.fog = fog;
          return [+(visPx / (W * H)).toFixed(4), allPx ? +(visPx / allPx).toFixed(3) : 0]; };
          out.see = see; out.missing = see.filter(n => !rootOf(n) || !vis(rootOf(n)));
          [out.area, out.unocc] = measureSet(see); out.each = Object.fromEntries(see.map(n => [n, measureSet([n])]));
          // detached limbs: every visible R6 limb box within 0.35 studs of its torso box (scaled)
          const gaps = []; for (const [n, r] of Object.entries(roots)) { if (!r || !vis(r)) continue; const parts = {}; r.traverse(o => { if (o.isMesh && vis(o) && /^(torso|leftArm|rightArm|leftLeg|rightLeg|head)$/i.test(o.name)) parts[o.name.toLowerCase()] = o; });
            const to = parts.torso; if (!to) continue; const tb = new T.Box3().setFromObject(to), k = r.scale.x || 1;
            for (const [pn, o] of Object.entries(parts)) { if (pn === 'torso') continue; const d = tb.distanceToPoint(new T.Box3().setFromObject(o).getCenter(new T.Vector3())) - new T.Box3().setFromObject(o).getSize(new T.Vector3()).length() / 2; if (d > .35 * k) gaps.push(`${n}.${pn} ${d.toFixed(2)}`); } }
          out.gaps = gaps;
        }
        return {out, png};
      }, [f, W, H, see, has('measure'), has('geo'), has('where'), !!pngDir]);
      if (r.png && pngDir) writeFileSync(path.join(pngDir, `f${String(f).padStart(5, '0')}.png`), Buffer.from(r.png.split(',')[1], 'base64'));
      rows.push({...r.out, shot: s.id});
      if (has('verbose')) console.log(JSON.stringify(rows.at(-1)));
    }
    if (errs.length || bad.length) rows.push({seg: seg.loc, pageErrors: errs, assetErrors: [...new Set(bad)].slice(0, 40)});
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
if (outPath) writeFileSync(outPath, JSON.stringify(rows, null, 1) + '\n');
console.log(`probed ${rows.filter(r => r.frame !== undefined).length} frames${outPath ? ' -> ' + outPath : ''}`);
