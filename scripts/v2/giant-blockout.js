// scripts/v2/giant-blockout.js — Sunset Giant SILHOUETTE BLOCKOUT (shape first, no surface). Each variant is DATA only:
// stories/sunset-game/blockout/V*.json, every size a RATIO of the shoulder width S (S itself in studs). This script builds the variant from
// flat-grey primitives (ellipsoids, capsules, boxes; #8a8f99) + two small pale-blue glowing eyes, drops it into camera C
// (stories/sunset-game/lookdev/frame0.json UNCHANGED: camera, fov, ridge + grip peaks, plaza, kids, hero) with the look-dev Giant,
// its avalanche and birds hidden, and renders per variant:
//   <id>-C.png      frame C (1080 x 1920)                <id>-K.png   the same camera, the Giant PURE BLACK on the sky alone
//   <id>-F.png      front model sheet: orthographic, the Giant alone on a plain sky, + ruler.json (screen px of every 0.25 S)
//   <id>.masks.*    giantread.py masks (R giant, G eyes, B sky) for M2 + M5
// and the guards: data ratios (pure, from the JSON + the solved arms) + screen guards (above-ridge share, edge crop 5 %, foreground).
//   node scripts/v2/giant-blockout.js [--only V1,V3] [--out renders/sunset-giant/blockout]
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/sunset-giant/blockout'), DIR = 'stories/sunset-game/blockout', SPEC = 'stories/sunset-game/lookdev/frame0.json';
const IDS = (arg('--only', 'V1,V2,V3,V4')).split(',');
mkdirSync(OUT, {recursive: true});

// top (max y) of one part, rotation-aware (YXZ euler in degrees, as the page builds it)
export function partTop(p) {
  const [ax, ay, az] = (p.rot ?? [0, 0, 0]).map(d => d * Math.PI / 180), cx = Math.cos(ax), sx = Math.sin(ax), cz = Math.cos(az), sz = Math.sin(az);
  // row y of R = Ry * Rx * Rz (y-row does not depend on the Y rotation)
  const ry = [cx * sz, cx * cz, -sx];
  const e = p.t === 'box' ? p.s.map(v => v / 2) : p.r;
  return p.c[1] + (p.t === 'box' ? Math.abs(ry[0]) * e[0] + Math.abs(ry[1]) * e[1] + Math.abs(ry[2]) * e[2] : Math.hypot(ry[0] * e[0], ry[1] * e[1], ry[2] * e[2]));
}
export const allTop = v => Math.max(...v.parts.map(partTop), v.head.c[1] + v.head.h / 2);

// ---- pure data guards (shared, all variants). Arms are measured from the solved pose the page returns (shoulder, elbow, wrist, knuckles).
export function dataGuards(v, arms) {
  const mass = v.parts.filter(p => p.mass), massTop = Math.max(...mass.map(partTop)),
    skullTop = v.head.c[1] + v.head.h / 2, hipY = Math.max(...v.legs.map(l => l.hip[1])), torsoH = massTop - hipY;
  const eyeFront = v.head.c[2] + v.head.d / 2, browFront = eyeFront + v.brow.over;
  const g = {
    headWidth: [v.head.w, v.head.w >= .22 && v.head.w <= .28, '0.22–0.28 S'],
    headSunk: [+(massTop - skullTop).toFixed(3), massTop - skullTop >= .10 && massTop - skullTop <= .20, 'skull top 0.10–0.20 S below mass top'],
    browOver: [v.brow.over, v.brow.over >= .06, '≥ 0.06 S'],
    eyeSize: [v.eyes.r * 2, v.eyes.r * 2 <= .04, 'each ≤ 0.04 S'], eyeSep: [v.eyes.sep, v.eyes.sep >= .10, 'centres ≥ 0.10 S apart'],
    handWidth: [Math.min(...v.arms.map(a => a.hand.w)), v.arms.every(a => a.hand.w >= .30), '≥ 0.30 S'],
    armThick: [+(Math.min(...v.arms.map(a => a.r[0])) / Math.max(...v.legs.map(l => l.r[0]))).toFixed(2), v.arms.every(a => v.legs.every(l => a.r[0] >= 1.3 * l.r[0])), 'upper arm ≥ 1.3 × thigh'],
    foreVsUpper: [+(Math.min(...v.arms.map(a => a.fore / a.upper))).toFixed(2), v.arms.every(a => a.fore >= a.upper), 'forearm ≥ upper arm'],
  };
  const armLen = Math.min(...v.arms.map(a => a.upper + a.fore + a.hand.l));
  g.armVsTorso = [+(armLen / torsoH).toFixed(2), armLen >= 1.3 * torsoH, 'shoulder→knuckles ≥ 1.3 × torso height'];
  if (arms) g.reach = [arms.map(a => +a.short.toFixed(3)), arms.every(a => a.short <= .02), 'hands reach their peaks (gap ≤ 0.02 S)'];
  return {massTop: +massTop.toFixed(3), torsoH: +torsoH.toFixed(3), guards: g, pass: Object.values(g).every(x => x[1])};
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = await startServer(process.cwd()), browser = await launch(), results = {};
  try {
    const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
    await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(SPEC)}&aa=1`);
    await page.waitForFunction(() => window.__episode, null, {timeout: 900000}).catch(e => { throw Error(errs.join('\n') || e.message); });
    for (const id of IDS) {
      const v = JSON.parse(readFileSync(`${DIR}/${id}.json`, 'utf8'));
      const r = await page.evaluate(build, {...v, _top: allTop(v), _massTop: Math.max(...v.parts.filter(p => p.mass).map(partTop))});
      for (const k of ['C', 'K', 'F']) writeFileSync(`${OUT}/${id}-${k}.png`, Buffer.from(r.png[k].split(',')[1], 'base64'));
      writeFileSync(`${OUT}/${id}.masks.png`, Buffer.from(r.masks.png.split(',')[1], 'base64')); r.masks.png = `${id}.masks.png`;
      writeFileSync(`${OUT}/${id}.masks.json`, JSON.stringify(r.masks)); delete r.png; delete r.masks;
      r.data = dataGuards(v, r.arms); results[id] = r; console.log(id, JSON.stringify(r));
    }
  } finally { await browser.close(); await server.close(); }
  const prev = (() => { try { return JSON.parse(readFileSync(`${OUT}/blockout.json`, 'utf8')); } catch { return {}; } })();
  writeFileSync(`${OUT}/blockout.json`, JSON.stringify({...prev, ...results}, null, 1));
}

// ---- runs in the page (engine/episode.html, frame C loaded)
async function build(v) {
  const E = window.__episode, {scene, renderer, camera} = E.debug, T = await import('three');
  const W = 1080, H = 1920, FRAME = 12;
  E.renderFrame(FRAME, 270, 480);   // settle the frame-0 state once (cast poses, peaks)
  const under = (o, names) => { for (let p = o; p; p = p.parent) if (names.includes(p.name)) return p.name; return null; };
  const RIDGE = ['mountain', 'ridgeMountain', 'gripPeak', 'titanMountain'];
  // hide the look-dev Giant + its FX (avalanche, birds) but keep the ridge / grip peaks / location mountain exactly
  const hidden = []; scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine)) return;
    const g = under(o, ['sunsetGiant', 'giantAvalanche', 'birds']); if (g && !under(o, RIDGE)) { hidden.push([o, o.visible]); o.visible = false; } });
  scene.getObjectByName('giantBlockout')?.removeFromParent();
  const faceL = ['giantFaceKey', 'giantFaceFill'].map(n => scene.getObjectByName(n)).filter(Boolean); faceL.forEach(l => l.visible = false);   // the old head's face lights: off (one key = the scene sun + sky)

  // ---- peaks: world tops of the ridge pieces (gripPeak first), for hand targets {peak: 'grip0' | 'ridge3'}
  scene.updateMatrixWorld(true);
  const SS = window.__sunset, peaks = {}, topOf = g => { let top = null; const w = new T.Vector3(); g.traverse(m => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { w.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (!top || w.y > top.y) top = w.clone(); } }); return top; };
  SS.gripPeaks.forEach((g, i) => peaks['grip' + 'LR'[i]] = topOf(g)); SS.ridge.forEach((g, i) => peaks['ridge' + i] = topOf(g));
  // ---- placement: root on the camera axis at distance d (+ lateral), facing the camera; S studs; highest mass point at elevation topElev
  const cam = camera.position.clone(), fw = camera.getWorldDirection(new T.Vector3()); const fh = new T.Vector3(fw.x, 0, fw.z).normalize(), rt = new T.Vector3(-fh.z, 0, fh.x);
  const S = v.S, P = v.place, root = cam.clone().addScaledVector(fh, P.d).addScaledVector(rt, (P.lat ?? 0));
  root.y = cam.y + P.d * Math.tan(P.topElev * Math.PI / 180) - v._top * S;   // the highest point of the whole Giant at elevation topElev (seen from C)
  const G = new T.Group(); G.name = 'giantBlockout'; G.position.copy(root); G.rotation.y = Math.atan2(-fh.x, -fh.z); G.scale.setScalar(S); scene.add(G); G.updateMatrixWorld(true);
  const toLocal = w => G.worldToLocal(w.clone());

  const grey = new T.MeshStandardMaterial({color: '#8a8f99', roughness: .9, metalness: 0, fog: false});   // flat grey, no fog: the shape reads on its own (the sky dome sits at skyDist 890: keep every part nearer than that)
  const eyeM = new T.MeshBasicMaterial({color: '#cfe8ff', toneMapped: false}); eyeM.color.multiplyScalar(3.0);
  const eul = a => new T.Euler(...(a ?? [0, 0, 0]).map(d => d * Math.PI / 180), 'YXZ');
  const add = (geo, c, rot, name, mat = grey) => { const m = new T.Mesh(geo, mat); m.position.set(...c); if (rot) m.rotation.copy(rot); m.name = name; m.userData.part = name; G.add(m); return m; };
  const ellip = (c, r, rot, name) => { const m = add(new T.SphereGeometry(1, 40, 24), c, eul(rot), name); m.scale.set(...r); return m; };
  const box = (c, s, rot, name) => add(new T.BoxGeometry(...s), c, eul(rot), name);
  // capsule from a to b with radius ra at a, rb at b (tapered: a lathe of two spheres + cone)
  const capsule = (a, b, ra, rb, name) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B), pts = [], n = 12;
    const d = (ra - rb) / L, ang = Math.asin(Math.max(-1, Math.min(1, d)));
    for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + (Math.PI / 2 + ang) * i / n; pts.push(new T.Vector2(Math.cos(t) * ra, Math.sin(t) * ra)); }
    for (let i = 0; i <= n; i++) { const t = ang + (Math.PI / 2 - ang) * i / n; pts.push(new T.Vector2(Math.cos(t) * rb, L + Math.sin(t) * rb)); }
    const g = new T.LatheGeometry(pts, 32); const m = new T.Mesh(g, grey); m.position.copy(A); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.name = name; m.userData.part = name; G.add(m); return m; };

  for (const p of v.parts) p.t === 'box' ? box(p.c, p.s, p.rot, p.n) : ellip(p.c, p.r, p.rot, p.n);
  // legs: hip → knee → ankle (+ foot box); short and thick
  for (const [i, l] of v.legs.entries()) { const knee = l.knee, ank = l.ankle; capsule(l.hip, knee, l.r[0], l.r[1], 'thigh' + i); capsule(knee, ank, l.r[1], l.r[1] * .85, 'shin' + i);
    box([ank[0], ank[1] - l.r[1] * .5, ank[2] + .06], [l.r[1] * 2.2, l.r[1] * 1.1, l.r[1] * 3], [0, 0, 0], 'foot' + i); }
  // head + brow + eyes
  const h = v.head; ellip(h.c, [h.w / 2, h.h / 2, h.d / 2], h.rot, 'head');
  const eyeZ = h.c[2] + h.d / 2 - .015, eyeY = h.c[1] + (h.eyeY ?? .0);
  box([h.c[0], eyeY + v.brow.h / 2 + v.eyes.r * .6, eyeZ + v.brow.over / 2 + .01], [h.w * (v.brow.wide ?? 1.08), v.brow.h, v.brow.over + .05], [v.brow.tilt ?? -8, 0, 0], 'brow');
  if (h.jaw) box(h.jaw.c, h.jaw.s, h.jaw.rot, 'jaw');
  const eyes = [-1, 1].map(sx => { const m = add(new T.SphereGeometry(v.eyes.r, 16, 12), [h.c[0] + sx * v.eyes.sep / 2, eyeY, eyeZ], null, 'giantEye', eyeM); m.name = 'giantEye'; return m; });

  // arms: shoulder → elbow → wrist, 2-bone IK onto the hand target (a peak top, + the hand's own half height), pole = elbow direction
  const arms = [];
  for (const a of v.arms) {
    const Sh = new T.Vector3(...a.shoulder); let Tg;
    if (a.to.peak) { const pw = peaks[a.to.peak]; if (!pw) throw Error('no peak ' + a.to.peak + ' in ' + Object.keys(peaks)); Tg = toLocal(pw).add(new T.Vector3(...(a.to.off ?? [0, 0, 0]))); Tg.y += a.hand.h / 2 - (a.to.sink ?? .02); }
    else Tg = new T.Vector3(...a.to.p);
    // wrist = target pulled back by the hand length along the shoulder→target direction (flattened): knuckles land on the target
    const dirH = Tg.clone().sub(Sh); dirH.y = 0; dirH.normalize();
    const Wr = Tg.clone().addScaledVector(dirH, -a.hand.l / 2);
    const d = Sh.distanceTo(Wr), L1 = a.upper, L2 = a.fore, reach = L1 + L2; let El, short = 0;
    const u = Wr.clone().sub(Sh).normalize();
    if (d >= reach) { short = d - reach; El = Sh.clone().addScaledVector(u, L1); Wr.copy(Sh).addScaledVector(u, reach); }
    else { const x = (d * d + L1 * L1 - L2 * L2) / (2 * d), y = Math.sqrt(Math.max(0, L1 * L1 - x * x)); const pole = new T.Vector3(...a.pole); pole.addScaledVector(u, -pole.dot(u)).normalize();
      El = Sh.clone().addScaledVector(u, x).addScaledVector(pole, y); }
    capsule(Sh.toArray(), El.toArray(), a.r[0], a.r[1], 'upperArm'); capsule(El.toArray(), Wr.toArray(), a.r[1] * 1.05, a.r[2], 'forearm');
    // the hand: a broad flat box from the wrist toward the knuckles, palm down (knuckle-walker fist / planted hand)
    const hd = Tg.clone().sub(Wr); const hm = box(Wr.clone().add(Tg).multiplyScalar(.5).toArray(), [a.hand.w, a.hand.h, Math.max(a.hand.l, hd.length())], null, 'hand');
    hm.rotation.set(0, Math.atan2(hd.x, hd.z), 0); hm.rotateX(-Math.atan2(hd.y, Math.hypot(hd.x, hd.z)));
    arms.push({short, shoulder: Sh.toArray().map(n => +n.toFixed(3)), elbow: El.toArray().map(n => +n.toFixed(3)), wrist: Wr.toArray().map(n => +n.toFixed(3)), target: Tg.toArray().map(n => +n.toFixed(3))});
  }
  G.updateMatrixWorld(true);
  const isG = o => { for (let p = o; p; p = p.parent) if (p === G) return true; return false; };
  const isRidge = o => !!under(o, RIDGE);
  const isArm = o => isG(o) && ['upperArm', 'forearm', 'hand'].includes(o.name);

  // ---- C: the frame
  E.renderFrame(FRAME, W, H); const pngC = renderer.domElement.toDataURL('image/png');

  // ---- id passes (depth-tested), at w x h
  const pass = (w, hh, sel, flip = true) => { const rtg = new T.WebGLRenderTarget(w, hh), px = new Uint8Array(w * hh * 4), white = new T.MeshBasicMaterial({color: '#fff'}), black = new T.MeshBasicMaterial({color: '#000'}), saved = [];
    scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; saved.push([o, o.material, o.visible]); if (!o.visible) return; const k = sel(o);
      if (k === 'w') o.material = white; else if (k === 'k') o.material = black; else o.visible = false; });
    const bg = scene.background, fog = scene.fog; scene.background = new T.Color('#000'); scene.fog = null; renderer.setRenderTarget(rtg); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rtg, 0, 0, w, hh, px); renderer.setRenderTarget(null);
    scene.background = bg; scene.fog = fog; for (const [o, m, vv] of saved) { o.material = m; o.visible = vv; } rtg.dispose();
    const out = new Uint8Array(w * hh); for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) out[y * w + x] = px[((hh - 1 - y) * w + x) * 4] > 127 ? 1 : 0; return out; };
  const occ = o => !(o.isPoints || o.isLine || o.isSprite || o.material?.transparent);
  const w4 = W / 4, h4 = H / 4, cnt = a => a.reduce((s, x) => s + x, 0);
  const vis = cnt(pass(w4, h4, o => isG(o) ? 'w' : occ(o) ? 'k' : null)), ridgeOnly = cnt(pass(w4, h4, o => isG(o) ? 'w' : isRidge(o) ? 'k' : null)), alone = cnt(pass(w4, h4, o => isG(o) ? 'w' : null));
  // edge crop: arms + hands alone (no occluders) must keep a 5 % margin on every side of the frame, and nothing of them may be off-frame
  const armAlone = pass(w4, h4, o => isArm(o) ? 'w' : null); let edge = 0; const mx = Math.round(w4 * .05), my = Math.round(h4 * .05);
  for (let y = 0; y < h4; y++) for (let x = 0; x < w4; x++) if (armAlone[y * w4 + x] && (x < mx || x >= w4 - mx || y < my || y >= h4 - my)) edge++;
  const v3 = new T.Vector3(); let offFrame = 0; G.traverse(o => { if (!isArm(o)) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v3.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(camera); if (Math.abs(v3.x) > 1 || Math.abs(v3.y) > 1) offFrame++; } });

  // masks for giantread (390 wide): R giant, G eyes, B sky
  const mw = 390, mh = Math.round(390 * H / W);
  const gI = pass(mw, mh, o => isG(o) ? 'w' : occ(o) ? 'k' : null), eI = pass(mw, mh, o => o.name === 'giantEye' ? 'w' : occ(o) ? 'k' : null), anyI = pass(mw, mh, o => o.isMesh ? 'w' : null);
  const cv = document.createElement('canvas'); cv.width = mw; cv.height = mh; const cx = cv.getContext('2d'), idt = cx.createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) { idt.data[i * 4] = gI[i] * 255; idt.data[i * 4 + 1] = eI[i] * 255; idt.data[i * 4 + 2] = 255 - anyI[i] * 255; idt.data[i * 4 + 3] = 255; } cx.putImageData(idt, 0, 0);
  const fb = [Infinity, Infinity, -Infinity, -Infinity]; G.traverse(o => { if (!o.isMesh || !['head', 'brow', 'jaw'].includes(o.userData.part)) return; const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(camera); const x = (v3.x + 1) / 2 * mw, y = (1 - v3.y) / 2 * mh; fb[0] = Math.min(fb[0], x); fb[1] = Math.min(fb[1], y); fb[2] = Math.max(fb[2], x); fb[3] = Math.max(fb[3], y); } });
  const masks = {size: [mw, mh], png: cv.toDataURL('image/png'), faceBox: fb.map(n => +n.toFixed(1)), plaza: .3, birds: null};

  // ---- K: same camera, the Giant pure black on the sky alone (every other mesh hidden except the sky dome)
  const isSky = o => !!under(o, ['sky', 'skyDome']);
  const blackM = new T.MeshBasicMaterial({color: '#000', fog: false}), sv = []; scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; sv.push([o, o.material, o.visible]); if (isG(o)) o.material = blackM; else if (!isSky(o)) o.visible = false; });
  renderer.setRenderTarget(null); renderer.setSize(W, H, false); renderer.render(scene, camera); const pngK = renderer.domElement.toDataURL('image/png');
  // ---- F: front model sheet, orthographic along the Giant's own +z, the Giant grey alone on a plain sky
  for (const [o, m] of sv) { o.material = m; if (!isG(o)) o.visible = false; }
  const fogK = scene.fog, bgK = scene.background; scene.fog = null; scene.background = new T.Color('#b4c6dc');
  const FW = 720, FH = 960, fwdW = new T.Vector3(0, 0, 1).applyQuaternion(G.quaternion), lc = G.localToWorld(new T.Vector3(0, 0, 0));
  const oc = new T.OrthographicCamera(-1, 1, 1, -1, 1, 40000); oc.position.copy(lc).addScaledVector(fwdW, 8000); oc.up.set(0, 1, 0); oc.lookAt(lc); oc.updateMatrixWorld(true);
  const ext = [Infinity, Infinity, -Infinity, -Infinity], vc = new T.Vector3(); G.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { vc.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(oc.matrixWorldInverse); ext[0] = Math.min(ext[0], vc.x); ext[1] = Math.min(ext[1], vc.y); ext[2] = Math.max(ext[2], vc.x); ext[3] = Math.max(ext[3], vc.y); } });
  ext[1] = Math.min(ext[1], 0); const cxm = (ext[0] + ext[2]) / 2, cym = (ext[1] + ext[3]) / 2; let hw = (ext[2] - ext[0]) / 2 * 1.12, hh2 = (ext[3] - ext[1]) / 2 * 1.12; if (hw / hh2 > FW / FH) hh2 = hw * FH / FW; else hw = hh2 * FW / FH; hw += 0.12 * hw;   // + room on the left for the ruler
  oc.left = cxm - hw - .1 * hw; oc.right = cxm + hw - .1 * hw; oc.top = cym + hh2; oc.bottom = cym - hh2; oc.updateProjectionMatrix();
  const key = new T.DirectionalLight('#ffffff', 2.4); key.position.copy(lc).addScaledVector(fwdW, 3000).add(new T.Vector3(0, 2500, 0)).addScaledVector(new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), fwdW), 1500); key.target.position.copy(lc); scene.add(key, key.target);
  renderer.setSize(FW, FH, false); renderer.render(scene, oc); const pngF = renderer.domElement.toDataURL('image/png'); key.removeFromParent(); key.target.removeFromParent(); scene.background = bgK;
  const ruler = []; for (let k = 0; k <= 8; k++) { const w = G.localToWorld(new T.Vector3(0, k * .25, 0)).project(oc); ruler.push([k * .25, +((1 - w.y) / 2 * FH).toFixed(1)]); }
  const topY = +((1 - G.localToWorld(new T.Vector3(0, v._massTop, 0)).project(oc).y) / 2 * FH).toFixed(1);
  const rx = [-.5, .5].map(xx => +(((G.localToWorld(new T.Vector3(xx, 0, 0)).project(oc).x + 1) / 2) * FW).toFixed(1));
  scene.fog = fogK; for (const [o, m, vv] of sv) { o.material = m; o.visible = vv; }
  G.removeFromParent(); for (const [o, vv] of hidden) o.visible = vv; faceL.forEach(l => l.visible = true);
  return {png: {C: pngC, K: pngK, F: pngF}, masks, arms, peaks: Object.fromEntries(Object.entries(peaks).map(([k, p]) => [k, toLocal(p).toArray().map(n => +n.toFixed(2))])),
    root: root.toArray().map(n => +n.toFixed(1)), screen: {aboveRidge: +(vis / (w4 * h4)).toFixed(4), foreground: +(ridgeOnly ? vis / ridgeOnly : 0).toFixed(3), ofWhole: +(alone ? ridgeOnly / alone : 0).toFixed(3), armEdgePx: edge, armOffFrameVerts: offFrame},
    ruler: {y: ruler, x: rx, top: topY, size: [FW, FH]}};
}
