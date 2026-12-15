// scripts/v2/giant-v15.js — Sunset Giant V1.5 BODY + FACE BLOCKOUT (grey shape, no surface). Data only:
//   stories/sunset-game/blockout/V15{a,b,c}.json  bodies (V1 schema, sizes in S; `face` names the face file)
//   stories/sunset-game/blockout/F{1,2,3}.json    faces: smooth sculpt blobs + 3 expressions (scripts/v2/giant-sdf.js)
// The torso + neck + head are ONE smooth signed-distance form (ellipsoids / round cones, smooth union + smooth subtraction), polygonised with
// three/addons MarchingCubes: a coarse mesh for the torso, a fine mesh for the head box (the coarse one is carved out under it). Arms + legs are
// tapered capsules (IK onto the ridge peaks) as in giant-blockout.js. Frame C (stories/sunset-game/lookdev/frame0.json) UNCHANGED.
// Renders per job:  body <V> (face F1 neutral): <V>-C.png, <V>-K.png (pure black on the sky), <V>.masks.png/json, hump guard
//                   face <F> on V15b:            <F>-C.png + masks       close <F> <expr>: <F>-<expr>.png (head + shoulders, 3/4 front, below eye level) + marks
//   node scripts/v2/giant-v15.js [--bodies V15a,V15b,V15c] [--faces F1,F2,F3] [--exprs neutral,tired,kind] [--out renders/sunset-giant/v15]
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {allTop, partTop, dataGuards} from './giant-blockout.js';
import {browOver} from './giant-sdf.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/sunset-giant/v15'), DIR = 'stories/sunset-game/blockout', SPEC = 'stories/sunset-game/lookdev/frame0.json';
const list = (k, d) => { const s = arg(k, d); return s === '-' ? [] : s.split(','); };
const BODIES = list('--bodies', 'V15a,V15b,V15c'), FACES = list('--faces', 'F1,F2,F3'), EXPRS = list('--exprs', 'neutral,tired,kind'), FACE_BODY = arg('--faceBody', 'V15b');
mkdirSync(OUT, {recursive: true});
const J = f => JSON.parse(readFileSync(`${DIR}/${f}.json`, 'utf8'));
const faceGuardView = (v, face) => ({...v, brow: {over: browOver(v, face)}, eyes: {r: face.eyes.r, sep: 2 * face.eyes.c[0]}});
const prep = v => ({...v, _top: allTop(v), _massTop: Math.max(...v.parts.filter(p => p.mass).map(partTop))});

const server = await startServer(process.cwd()), browser = await launch(), results = {bodies: {}, faces: {}, close: {}};
const save = (name, url) => writeFileSync(`${OUT}/${name}`, Buffer.from(url.split(',')[1], 'base64'));
try {
  const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error' || m.text().startsWith('v15')) console.log('page:', m.text().slice(0, 300)); });
  await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(SPEC)}&aa=1`);
  await page.waitForFunction(() => window.__episode, null, {timeout: 900000}).catch(e => { throw Error(errs.join('\n') || e.message); });
  const run = async (id, v, face, expr, want) => { const r = await page.evaluate(build, {v: prep(v), face, expr, want}).catch(e => { throw Error(id + ': ' + e.message + '\n' + errs.join('\n')); }); return r; };
  for (const id of BODIES) {
    const v = J(id), r = await run(id, v, J(v.face), 'neutral', {C: 1, K: 1});
    save(`${id}-C.png`, r.png.C); save(`${id}-K.png`, r.png.K); save(`${id}.masks.png`, r.masks.png); r.masks.png = `${id}.masks.png`;
    writeFileSync(`${OUT}/${id}.masks.json`, JSON.stringify(r.masks)); delete r.png; delete r.masks;
    r.data = dataGuards(faceGuardView(v, J(v.face)), r.arms); results.bodies[id] = r; console.log(id, JSON.stringify({screen: r.screen, hump: r.hump, data: r.data.pass, reach: r.data.guards.reach}));
  }
  for (const f of FACES) {
    const v = J(FACE_BODY), face = J(f), r = await run(f, v, face, 'neutral', {C: 1, close: EXPRS});
    save(`${f}-C.png`, r.png.C); save(`${f}.masks.png`, r.masks.png); r.masks.png = `${f}.masks.png`; writeFileSync(`${OUT}/${f}.masks.json`, JSON.stringify(r.masks));
    for (const c of r.close) { save(`${f}-${c.expr}.png`, c.png); delete c.png; results.close[`${f}-${c.expr}`] = c; }
    delete r.png; delete r.masks; delete r.close; results.faces[f] = r; console.log(f, JSON.stringify({hump: r.hump, screen: r.screen}));
  }
} finally { await browser.close(); await server.close(); }
const prev = (() => { try { return JSON.parse(readFileSync(`${OUT}/v15.json`, 'utf8')); } catch { return {}; } })();
for (const k of ['bodies', 'faces', 'close']) results[k] = {...(prev[k] ?? {}), ...results[k]};
writeFileSync(`${OUT}/v15.json`, JSON.stringify(results, null, 1));

// ---- runs in the page (engine/episode.html, frame C loaded)
async function build({v, face, expr, want}) {
  const E = window.__episode, {scene, renderer, camera} = E.debug, T = await import('three');
  const {MarchingCubes} = await import('three/addons/objects/MarchingCubes.js'), SDF = await import('/scripts/v2/giant-sdf.js');
  const W = 1080, H = 1920, FRAME = 12;
  E.renderFrame(FRAME, 270, 480);
  const under = (o, names) => { for (let p = o; p; p = p.parent) if (names.includes(p.name)) return p.name; return null; };
  const RIDGE = ['mountain', 'ridgeMountain', 'gripPeak', 'titanMountain'];
  const hidden = []; scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine)) return;
    const g = under(o, ['sunsetGiant', 'giantAvalanche', 'birds']); if (g && !under(o, RIDGE)) { hidden.push([o, o.visible]); o.visible = false; } });
  scene.getObjectByName('giantBlockout')?.removeFromParent();
  const faceL = ['giantFaceKey', 'giantFaceFill'].map(n => scene.getObjectByName(n)).filter(Boolean); faceL.forEach(l => l.visible = false);
  scene.updateMatrixWorld(true);
  const SS = window.__sunset, peaks = {}, topOf = g => { let top = null; const w = new T.Vector3(); g.traverse(m => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { w.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (!top || w.y > top.y) top = w.clone(); } }); return top; };
  SS.gripPeaks.forEach((g, i) => peaks['grip' + 'LR'[i]] = topOf(g)); SS.ridge.forEach((g, i) => peaks['ridge' + i] = topOf(g));
  const cam = camera.position.clone(), fw = camera.getWorldDirection(new T.Vector3()); const fh = new T.Vector3(fw.x, 0, fw.z).normalize(), rt = new T.Vector3(-fh.z, 0, fh.x);
  const S = v.S, P = v.place, root = cam.clone().addScaledVector(fh, P.d).addScaledVector(rt, (P.lat ?? 0));
  root.y = cam.y + P.d * Math.tan(P.topElev * Math.PI / 180) - v._top * S;
  const G = new T.Group(); G.name = 'giantBlockout'; G.position.copy(root); G.rotation.y = Math.atan2(-fh.x, -fh.z); G.scale.setScalar(S); scene.add(G); G.updateMatrixWorld(true);
  const toLocal = w => G.worldToLocal(w.clone());

  const grey = new T.MeshStandardMaterial({color: '#8a8f99', roughness: .9, metalness: 0, fog: false});
  const eyeM = new T.MeshBasicMaterial({toneMapped: false}); eyeM.color.setRGB(.8, 2.2, 2.8, T.LinearSRGBColorSpace);   // pale blue glow: shows as (0.9, 1, 1) + a blue bloom, the brightest thing but never white
  const eul = a => new T.Euler(...(a ?? [0, 0, 0]).map(d => d * Math.PI / 180), 'YXZ');
  const add = (geo, c, rot, name, mat = grey) => { const m = new T.Mesh(geo, mat); m.position.set(...c); if (rot) m.rotation.copy(rot); m.name = name; m.userData.part = name; G.add(m); return m; };
  const box = (c, s, rot, name) => add(new T.BoxGeometry(...s), c, eul(rot), name);
  const capsule = (a, b, ra, rb, name) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B), pts = [], n = 12;
    const d = (ra - rb) / L, ang = Math.asin(Math.max(-1, Math.min(1, d)));
    for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + (Math.PI / 2 + ang) * i / n; pts.push(new T.Vector2(Math.cos(t) * ra, Math.sin(t) * ra)); }
    for (let i = 0; i <= n; i++) { const t = ang + (Math.PI / 2 - ang) * i / n; pts.push(new T.Vector2(Math.cos(t) * rb, L + Math.sin(t) * rb)); }
    const g = new T.LatheGeometry(pts, 32); const m = new T.Mesh(g, grey); m.position.copy(A); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.name = name; m.userData.part = name; G.add(m); return m; };

  // ---- the smooth sculpt: torso + neck + head + face, one signed-distance form
  const blobs = SDF.buildForm(v, face, expr), hc = v.head.c;
  const FB = face.box ?? {lo: [-.2, -.32, -.16], hi: [.2, .17, .26]};
  const fine = {c: FB.lo.map((l, k) => hc[k] + (l + FB.hi[k]) / 2), h: FB.lo.map((l, k) => (FB.hi[k] - l) / 2)};
  const all = SDF.formBounds(blobs, .05);
  const mcMesh = (size, dom, carve, name, polys) => { const mc = new MarchingCubes(size, grey, false, false, polys); mc.isolation = 0;
    SDF.fillField(mc.field, size, dom.c, dom.h, blobs, carve); mc.update(); mc.position.set(...dom.c); mc.scale.set(...dom.h); mc.name = name; mc.userData.part = name; mc.frustumCulled = false; G.add(mc); return mc; };
  const t0 = performance.now();
  const coarse = mcMesh(v.res?.coarse ?? 112, all, {c: fine.c, h: fine.h.map(x => x - .025)}, 'torsoForm', 300000);
  const headM = mcMesh(face.res ?? 136, fine, null, 'headForm', 400000);
  console.log('v15 sdf ms', Math.round(performance.now() - t0), 'tris', coarse.count / 3, headM.count / 3);
  for (const m of [coarse, headM]) if (m.count / 3 > (m === coarse ? 300000 : 400000)) throw Error('marching cubes buffer too small: ' + m.name);

  for (const [i, l] of v.legs.entries()) { const knee = l.knee, ank = l.ankle; capsule(l.hip, knee, l.r[0], l.r[1], 'thigh' + i); capsule(knee, ank, l.r[1], l.r[1] * .85, 'shin' + i);
    box([ank[0], ank[1] - l.r[1] * .5, ank[2] + .06], [l.r[1] * 2.2, l.r[1] * 1.1, l.r[1] * 3], [0, 0, 0], 'foot' + i); }
  const eyes = SDF.faceEyes(face, hc).map(c => { const m = add(new T.SphereGeometry(face.eyes.r, 20, 14), c, null, 'giantEye', eyeM); m.name = 'giantEye'; return m; });

  const arms = [];
  for (const a of v.arms) {
    const Sh = new T.Vector3(...a.shoulder); let Tg;
    if (a.to.peak) { const pw = peaks[a.to.peak]; if (!pw) throw Error('no peak ' + a.to.peak); Tg = toLocal(pw).add(new T.Vector3(...(a.to.off ?? [0, 0, 0]))); Tg.y += a.hand.h / 2 - (a.to.sink ?? .02); }
    else Tg = new T.Vector3(...a.to.p);
    const dirH = Tg.clone().sub(Sh); dirH.y = 0; dirH.normalize();
    const Wr = Tg.clone().addScaledVector(dirH, -a.hand.l / 2);
    const d = Sh.distanceTo(Wr), L1 = a.upper, L2 = a.fore, reach = L1 + L2; let El, short = 0;
    const u = Wr.clone().sub(Sh).normalize();
    if (d >= reach) { short = d - reach; El = Sh.clone().addScaledVector(u, L1); Wr.copy(Sh).addScaledVector(u, reach); }
    else { const x = (d * d + L1 * L1 - L2 * L2) / (2 * d), y = Math.sqrt(Math.max(0, L1 * L1 - x * x)); const pole = new T.Vector3(...a.pole); pole.addScaledVector(u, -pole.dot(u)).normalize();
      El = Sh.clone().addScaledVector(u, x).addScaledVector(pole, y); }
    capsule(Sh.toArray(), El.toArray(), a.r[0], a.r[1], 'upperArm'); capsule(El.toArray(), Wr.toArray(), a.r[1] * 1.05, a.r[2], 'forearm');
    const hd = Tg.clone().sub(Wr); const hm = box(Wr.clone().add(Tg).multiplyScalar(.5).toArray(), [a.hand.w, a.hand.h, Math.max(a.hand.l, hd.length())], null, 'hand');
    hm.rotation.set(0, Math.atan2(hd.x, hd.z), 0); hm.rotateX(-Math.atan2(hd.y, Math.hypot(hd.x, hd.z)));
    arms.push({short, shoulder: Sh.toArray().map(n => +n.toFixed(3)), elbow: El.toArray().map(n => +n.toFixed(3)), wrist: Wr.toArray().map(n => +n.toFixed(3)), target: Tg.toArray().map(n => +n.toFixed(3))});
  }
  G.updateMatrixWorld(true);
  const isG = o => { for (let p = o; p; p = p.parent) if (p === G) return true; return false; };
  const isArm = o => isG(o) && ['upperArm', 'forearm', 'hand'].includes(o.name);
  const out = {arms, root: root.toArray().map(n => +n.toFixed(1)), png: {}};

  // ---- C
  E.renderFrame(FRAME, W, H); if (want.C) out.png.C = renderer.domElement.toDataURL('image/png');
  camera.updateMatrixWorld(true);
  // HUMP guard: the highest screen point (frame C) of every Giant vertex; the sculpt's vertices are labelled by their nearest union blob
  const v3 = new T.Vector3(), tops = {};
  const note = (cls, y) => { if (!(cls in tops) || y < tops[cls]) tops[cls] = y; };
  G.traverse(o => { if (!o.isMesh || o.name === 'giantEye') return; const p = o.geometry.attributes.position, n = o.isMarchingCubes ? o.count : p.count;
    for (let i = 0; i < n; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const loc = o.isMarchingCubes ? G.worldToLocal(v3.clone()) : null; v3.project(camera);
      if (Math.abs(v3.x) > 1.2) continue; const y = (1 - v3.y) / 2 * H;
      note(o.isMarchingCubes ? SDF.nearestBlob(blobs, loc.x, loc.y, loc.z) : o.name.replace(/\d$/, ''), y); } });
  const sorted = Object.entries(tops).sort((a, b) => a[1] - b[1]), headCls = new Set(['cranium', ...blobs.filter(b => face.blobs.some(f => b.n.startsWith(f.n))).map(b => b.n)]);
  const headTop = Math.min(...Object.entries(tops).filter(([k]) => headCls.has(k)).map(([, y]) => y));
  out.hump = {highest: sorted[0][0], y: +sorted[0][1].toFixed(1), humpY: +(tops.hump ?? NaN).toFixed(1), headY: +headTop.toFixed(1), marginPx: +(headTop - (tops.hump ?? Infinity)).toFixed(1), pass: sorted[0][0] === 'hump',
    top5: sorted.slice(0, 5).map(([k, y]) => [k, +y.toFixed(1)])};

  // ---- id passes
  const pass = (w, hh, sel, cam2 = camera) => { const rtg = new T.WebGLRenderTarget(w, hh), px = new Uint8Array(w * hh * 4), white = new T.MeshBasicMaterial({color: '#fff'}), black = new T.MeshBasicMaterial({color: '#000'}), saved = [];
    scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; saved.push([o, o.material, o.visible]); if (!o.visible) return; const k = sel(o);
      if (k === 'w') o.material = white; else if (k === 'k') o.material = black; else o.visible = false; });
    const bg = scene.background, fog = scene.fog; scene.background = new T.Color('#000'); scene.fog = null; renderer.setRenderTarget(rtg); renderer.clear(); renderer.render(scene, cam2); renderer.readRenderTargetPixels(rtg, 0, 0, w, hh, px); renderer.setRenderTarget(null);
    scene.background = bg; scene.fog = fog; for (const [o, m, vv] of saved) { o.material = m; o.visible = vv; } rtg.dispose();
    const o2 = new Uint8Array(w * hh); for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) o2[y * w + x] = px[((hh - 1 - y) * w + x) * 4] > 127 ? 1 : 0; return o2; };
  const occ = o => !(o.isPoints || o.isLine || o.isSprite || o.material?.transparent);
  const w4 = W / 4, h4 = H / 4;
  // crop: the whole Giant alone (no occluders) keeps a 5 % margin on the top, left and right (its feet are behind the ridge by design)
  const gAlone = pass(w4, h4, o => isG(o) ? 'w' : null); let edge = 0; const mx = Math.round(w4 * .05), my = Math.round(h4 * .05);
  for (let y = 0; y < h4; y++) for (let x = 0; x < w4; x++) if (gAlone[y * w4 + x] && (x < mx || x >= w4 - mx || y < my)) edge++;
  const armAlone = pass(w4, h4, o => isArm(o) ? 'w' : null); let armEdge = 0;
  for (let y = 0; y < h4; y++) for (let x = 0; x < w4; x++) if (armAlone[y * w4 + x] && (x < mx || x >= w4 - mx || y < my || y >= h4 - my)) armEdge++;
  out.screen = {edgePx: edge, armEdgePx: armEdge};

  const mw = 390, mh = Math.round(390 * H / W);
  const gI = pass(mw, mh, o => isG(o) ? 'w' : occ(o) ? 'k' : null), eI = pass(mw, mh, o => o.name === 'giantEye' ? 'w' : occ(o) ? 'k' : null), anyI = pass(mw, mh, o => o.isMesh ? 'w' : null);
  const cv = document.createElement('canvas'); cv.width = mw; cv.height = mh; const cx = cv.getContext('2d'), idt = cx.createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) { idt.data[i * 4] = gI[i] * 255; idt.data[i * 4 + 1] = eI[i] * 255; idt.data[i * 4 + 2] = 255 - anyI[i] * 255; idt.data[i * 4 + 3] = 255; } cx.putImageData(idt, 0, 0);
  const fb = [Infinity, Infinity, -Infinity, -Infinity]; { const p = headM.geometry.attributes.position; for (let i = 0; i < headM.count; i += 7) { v3.fromBufferAttribute(p, i).applyMatrix4(headM.matrixWorld); const l = G.worldToLocal(v3.clone());
    if (l.y < hc[1] - .2 || l.z < hc[2]) continue; v3.project(camera); const x = (v3.x + 1) / 2 * mw, y = (1 - v3.y) / 2 * mh; fb[0] = Math.min(fb[0], x); fb[1] = Math.min(fb[1], y); fb[2] = Math.max(fb[2], x); fb[3] = Math.max(fb[3], y); } }
  out.masks = {size: [mw, mh], png: cv.toDataURL('image/png'), faceBox: fb.map(n => +n.toFixed(1)), plaza: .3, birds: null};

  // ---- K: the Giant pure black on the sky alone
  const isSky = o => !!under(o, ['sky', 'skyDome']);
  const blackM = new T.MeshBasicMaterial({color: '#000', fog: false, side: T.DoubleSide}), sv = []; scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; sv.push([o, o.material, o.visible]); if (isG(o)) o.material = blackM; else if (!isSky(o)) o.visible = false; });
  if (want.K) { renderer.setRenderTarget(null); renderer.setSize(W, H, false); renderer.render(scene, camera); out.png.K = renderer.domElement.toDataURL('image/png'); }
  for (const [o, m, vv] of sv) { o.material = m; o.visible = vv; }

  // ---- close-ups: head + shoulders, 3/4 front (yaw 20°), camera a little below eye level (looking up 6°), same scene + sun + sky
  if (want.close) {
    out.close = [];
    const CW = 780, yaw = 20 * Math.PI / 180, el = -6 * Math.PI / 180, dist = .95, tgt = [hc[0], hc[1] - .08, hc[2] + .06];
    const cl = new T.PerspectiveCamera(30, 1, 1, 20000), dir = new T.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
    const local = new T.Vector3(...tgt).addScaledVector(dir, dist); cl.position.copy(G.localToWorld(local)); cl.up.set(0, 1, 0); cl.lookAt(G.localToWorld(new T.Vector3(...tgt))); cl.updateMatrixWorld(true);
    for (const ex of want.close) {
      if (ex !== expr) { // rebuild only the fine head mesh (+ the torso: the neck/beard blend crosses it) for this expression
        const b2 = SDF.buildForm(v, face, ex); blobs.splice(0, blobs.length, ...b2);
        SDF.fillField(headM.field, face.res ?? 136, fine.c, fine.h, blobs, null); headM.normal_cache.fill(0); headM.update();
        SDF.fillField(coarse.field, v.res?.coarse ?? 112, all.c, all.h, blobs, {c: fine.c, h: fine.h.map(x => x - .025)}); coarse.normal_cache.fill(0); coarse.update();
      }
      renderer.setRenderTarget(null); renderer.setSize(CW, CW, false); renderer.render(scene, cl); const png = renderer.domElement.toDataURL('image/png');
      const marks = SDF.faceMarks(face, ex, hc), mk = {};
      for (const [k, pts] of Object.entries(marks)) mk[k] = pts.map(p => { const w = G.localToWorld(new T.Vector3(...p)).project(cl); return [+((w.x + 1) / 2 * 390).toFixed(1), +((1 - w.y) / 2 * 390).toFixed(1)]; });
      out.close.push({expr: ex, png, marks: mk});
    }
    renderer.setSize(W, H, false);
  }
  G.removeFromParent(); for (const [o, vv] of hidden) o.visible = vv; faceL.forEach(l => l.visible = true);
  return out;
}
