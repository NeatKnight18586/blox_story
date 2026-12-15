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
export async function build({v, face, want}) {
  const E = window.__episode, {scene, renderer, camera} = E.debug, T = await import('three');
  const {MarchingCubes} = await import('three/addons/objects/MarchingCubes.js'), SDF = await import('/scripts/v2/giant-sdf.js'), PL = await import('/scripts/v2/giant-pose-lib.js');
  const W = 1080, H = 1920, FRAME = 12;
  E.renderFrame(FRAME, 270, 480);
  const under = (o, names) => { for (let p = o; p; p = p.parent) if (names.includes(p.name)) return p.name; return null; };
  const RIDGE = ['mountain', 'ridgeMountain', 'gripPeak', 'titanMountain'];
  const hidden = []; scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine)) return;
    const g = under(o, ['sunsetGiant', 'giantAvalanche', 'birds']); if (g && !under(o, RIDGE)) { hidden.push([o, o.visible]); o.visible = false; } });
  scene.getObjectByName('giantBlockout')?.removeFromParent();
  // opt-in v.ridge {ky} (SURFACE brief): the ridge line lowered by scaling every ridge / location / grip-peak mountain's height about its
  // base (camera, plaza, kids, hero untouched); restored at the end of the job
  const ridgeS = []; if (v.ridge) scene.traverse(o => { if (RIDGE.includes(o.name) && !(o.parent && under(o.parent, RIDGE))) { ridgeS.push([o, o.scale.y]); o.scale.y *= v.ridge.ky ?? 1; } });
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
  const eul = a => new T.Euler(...(a ?? [0, 0, 0]).map(d => d * Math.PI / 180), 'YXZ');
  const add = (geo, c, rot, name, mat = grey) => { const m = new T.Mesh(geo, mat); m.position.set(...c); if (rot) m.rotation.copy(rot); m.name = name; m.userData.part = name; G.add(m); return m; };
  const box = (c, s, rot, name) => add(new T.BoxGeometry(...s), c, eul(rot), name);
  const capsule = (a, b, ra, rb, name) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B), pts = [], n = 12;
    const d = (ra - rb) / L, ang = Math.asin(Math.max(-1, Math.min(1, d)));
    for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + (Math.PI / 2 + ang) * i / n; pts.push(new T.Vector2(Math.cos(t) * ra, Math.sin(t) * ra)); }
    for (let i = 0; i <= n; i++) { const t = ang + (Math.PI / 2 - ang) * i / n; pts.push(new T.Vector2(Math.cos(t) * rb, L + Math.sin(t) * rb)); }
    const g = new T.LatheGeometry(pts, 32); const m = new T.Mesh(g, grey); m.position.copy(A); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.name = name; m.userData.part = name; G.add(m); return m; };

  // ---- the smooth sculpt (torso + neck + head + face, head-rotated)
  const blobs = PL.buildPoseForm(v, face, v.expr ?? 'neutral'), hc = v.head.c;
  const FB = face.box ?? {lo: [-.2, -.32, -.16], hi: [.2, .17, .26]};
  const fine = {c: FB.lo.map((l, k) => hc[k] + (l + FB.hi[k]) / 2), h: FB.lo.map((l, k) => (FB.hi[k] - l) / 2)};
  const all = SDF.formBounds(blobs, .05);
  const mcMesh = (size, dom, carve, name, polys) => { const mc = new MarchingCubes(size, grey, false, false, polys); mc.isolation = 0;
    SDF.fillField(mc.field, size, dom.c, dom.h, blobs, carve); mc.update(); mc.position.set(...dom.c); mc.scale.set(...dom.h); mc.name = name; mc.userData.part = name; mc.frustumCulled = false; G.add(mc); return mc; };
  const coarse = mcMesh(v.res?.coarse ?? 112, all, {c: fine.c, h: fine.h.map(x => x - .025)}, 'torsoForm', 300000);
  const headM = mcMesh(face.res ?? 136, fine, null, 'headForm', 400000);
  for (const m of [coarse, headM]) if (m.count / 3 > (m === coarse ? 300000 : 400000)) throw Error('marching cubes buffer too small: ' + m.name);

  for (const [i, l] of v.legs.entries()) { const knee = l.knee, ank = l.ankle; capsule(l.hip, knee, l.r[0], l.r[1], 'thigh' + i); capsule(knee, ank, l.r[1], l.r[1] * .85, 'shin' + i);
    box([ank[0], ank[1] - l.r[1] * .5, ank[2] + (l.footZ ?? .06)], [l.r[1] * 2.2, l.r[1] * 1.1, l.r[1] * 3], l.footRot ?? [0, 0, 0], 'foot' + i); }

  // ---- horns: tapered ringed tubes along the spiral (parallel-transport frames), blunt rounded tip
  const horns = PL.poseHorns(v);
  for (const hn of horns) {
    const P3 = hn.pts.map(q => new T.Vector3(...q.p)), n = P3.length, seg = 24, pos = [], nor = [], idx = [];
    const tan = P3.map((p, i) => P3[Math.min(n - 1, i + 1)].clone().sub(P3[Math.max(0, i - 1)]).normalize());
    let N = new T.Vector3(0, 1, 0).cross(tan[0]).normalize(); if (N.lengthSq() < .1) N = new T.Vector3(1, 0, 0);
    for (let i = 0; i < n; i++) { if (i) { const ax = tan[i - 1].clone().cross(tan[i]); const s = ax.length(); if (s > 1e-6) N.applyAxisAngle(ax.normalize(), Math.asin(Math.min(1, s))); }
      const B = tan[i].clone().cross(N).normalize(), Nn = B.clone().cross(tan[i]).normalize(); N.copy(Nn);
      for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, d = Nn.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); pos.push(...P3[i].clone().addScaledVector(d, hn.pts[i].r).toArray()); nor.push(...d.toArray()); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, grey); m.name = 'horn'; m.userData.part = 'horn'; G.add(m);
    add(new T.SphereGeometry(hn.pts[n - 1].r, 20, 14), P3[n - 1].toArray(), null, 'horn');   // blunt tip
  }

  // ---- the eyes: glowing core (no white, no flat disc): colour = tint x gain x falloff(facing), a cool shade on the upper rim (the brow's
  // shadow side), + a soft additive halo sprite at the eye centre (the eye sphere itself hides the halo's middle: only the glow ring shows)
  const ev = {tint: [.62, 1.0, 1.6], gain: 1, edge: .3, ...(v.eyes ?? {})};
  // POLISH 2 (owner D1): ONE global eye-core transform for every job and camera (hook included; no per-shot setting): the core colour's WEAKEST
  // channel (red for the blue eyes, blue for the gold KIND eyes) is scaled by core.red and the colour is capped hue-preserving at core.cap on its largest channel, so the post's tone map keeps it blue
  // instead of clipping to white; the rim falloff + the brow shade (uTop) apply after the cap, so the top edge stays darker than the core
  // owner D1 (option A): DEFAULT for every job and camera = {red .3, cap 2.6}; want.eyeCore overrides it for look-dev sweeps only (null = the old
  // shader). top / topLo = the brow's shadow on the eye's upper part (material: strength, onset on the eye's local height), also global.
  const EYE_CORE = {red: .3, cap: 2.6, top: .6, topLo: .2, topHi: .9, browAO: 0, browW: .02}, core = want.eyeCore === undefined ? EYE_CORE : want.eyeCore && {...EYE_CORE, ...want.eyeCore};
  const eyeM = new T.ShaderMaterial({uniforms: {uC: {value: new T.Color().setRGB(...ev.tint.map(x => x * ev.gain), T.LinearSRGBColorSpace)}, uEdge: {value: ev.edge}, uTop: {value: core?.top ?? ev.top ?? .6}, uTopLo: {value: core?.topLo ?? .2}, uTopHi: {value: core?.topHi ?? .9}, uAO: {value: new T.Vector2(core?.browAO ?? 0, core?.browW ?? .02)}, uCore: {value: new T.Vector3(core ? 1 : 0, core?.red ?? 1, core?.cap ?? 1e9)}},
    vertexShader: 'attribute float aBrow; varying float vBrow; varying vec3 vN; varying vec3 vV; varying vec3 vO; void main(){ vBrow = aBrow; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vO = normalize(position); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uEdge; uniform float uTop; uniform float uTopLo; uniform float uTopHi; uniform vec2 uAO; uniform vec3 uCore; varying float vBrow; varying vec3 vN; varying vec3 vV; varying vec3 vO; void main(){ float f = clamp(dot(normalize(vN), normalize(vV)), 0., 1.); float k = mix(uEdge, 1., smoothstep(.4, .95, f)); k *= 1. - uTop * smoothstep(uTopLo, uTopHi, vO.y); k *= 1. - uAO.x * (1. - smoothstep(0., uAO.y, vBrow)); vec3 c = uC; if (uCore.x > .5) { float mn = min(c.r, min(c.g, c.b)); if (c.r <= mn) c.r *= uCore.y; else if (c.b <= mn) c.b *= uCore.y; else c.g *= uCore.y; c *= min(1., uCore.z / max(c.r, max(c.g, c.b))); } gl_FragColor = vec4(c * k, 1.);\n#include <colorspace_fragment>\n}',
    toneMapped: false});
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(.6, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const eyeC = PL.poseEyes(v, face), er = v.eyeR ?? face.eyes.r, halos = [];
  const eyeGeo = c => { const g = new T.SphereGeometry(er, 32, 24), p = g.attributes.position, a = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) a[i] = Math.max(0, SDF.sdForm(blobs, c[0] + p.getX(i), c[1] + p.getY(i), c[2] + p.getZ(i)));   // distance to the form (brow overhang + socket wall)
    g.setAttribute('aBrow', new T.BufferAttribute(a, 1)); return g; };
  const eyes = eyeC.map(c => { const m = add(eyeGeo(c), c, null, 'giantEye', eyeM); m.name = 'giantEye';
    const sm = new T.SpriteMaterial({map: halo, color: new T.Color().setRGB(...ev.tint.map(x => x * ev.gain * (ev.halo ?? .5)), T.LinearSRGBColorSpace), blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, transparent: true});
    const s = new T.Sprite(sm); s.position.set(c[0], c[1], c[2] + er * (ev.haloFwd ?? 0)); s.scale.setScalar(er * (ev.haloSize ?? 4.5)); s.name = 'eyeHalo'; G.add(s); halos.push(s); return m; });

  const arms = [];
  for (const a of v.arms) {
    const Sh = new T.Vector3(...a.shoulder); let Tg;
    if (a.to.peak) { const pw = peaks[a.to.peak]; if (!pw) throw Error('no peak ' + a.to.peak); Tg = toLocal(pw).add(new T.Vector3(...(a.to.off ?? [0, 0, 0]))); Tg.y += a.hand.h / 2 - (a.to.sink ?? .02); }
    else if (a.to.ridgeAt) {   // POLISH opt-in: the hand rests on the ridge surface at local (x, z) (raycast down onto the ridge meshes)
      const RM = []; scene.traverse(o => { if (o.isMesh && under(o, RIDGE)) RM.push(o); }); const w0 = G.localToWorld(new T.Vector3(a.to.ridgeAt[0], 3, a.to.ridgeAt[1])), rc = new T.Raycaster(w0, new T.Vector3(0, -1, 0));
      const h = rc.intersectObjects(RM, false)[0]; if (!h) throw Error('ridgeAt: no ridge under ' + a.to.ridgeAt); Tg = toLocal(h.point); Tg.y += a.hand.h / 2 - (a.to.sink ?? .02); }
    else Tg = new T.Vector3(...a.to.p);
    const dirH = Tg.clone().sub(Sh); if (a.hang) dirH.set(0, 0, 1); dirH.y = 0; dirH.normalize();
    const Wr = a.hang ? Tg.clone().add(new T.Vector3(0, a.hand.l / 2, 0)) : Tg.clone().addScaledVector(dirH, -a.hand.l / 2);
    const d = Sh.distanceTo(Wr), L1 = a.upper, L2 = a.fore, reach = L1 + L2; let El, short = 0;
    const u = Wr.clone().sub(Sh).normalize();
    if (d >= reach) { short = d - reach; El = Sh.clone().addScaledVector(u, L1); Wr.copy(Sh).addScaledVector(u, reach); }
    else { const x = (d * d + L1 * L1 - L2 * L2) / (2 * d), y = Math.sqrt(Math.max(0, L1 * L1 - x * x)); const pole = new T.Vector3(...a.pole); pole.addScaledVector(u, -pole.dot(u)).normalize();
      El = Sh.clone().addScaledVector(u, x).addScaledVector(pole, y); }
    capsule(Sh.toArray(), El.toArray(), a.r[0], a.r[1], 'upperArm'); capsule(El.toArray(), Wr.toArray(), a.r[1] * 1.05, a.r[2], 'forearm');
    const hd = a.hang ? Wr.clone().sub(El).normalize().multiplyScalar(a.hand.l) : Tg.clone().sub(Wr), hc2 = a.hang ? Wr.clone().addScaledVector(hd, .5) : Wr.clone().add(Tg).multiplyScalar(.5);
    const hm = box(hc2.toArray(), [a.hand.w, a.hand.h, Math.max(a.hand.l, hd.length())], null, 'hand');
    hm.rotation.set(0, Math.atan2(hd.x, hd.z), 0); hm.rotateX(-Math.atan2(hd.y, Math.hypot(hd.x, hd.z)));
    arms.push({side: a.side, short, shoulder: Sh.toArray().map(n => +n.toFixed(3)), elbow: El.toArray().map(n => +n.toFixed(3)), wrist: Wr.toArray().map(n => +n.toFixed(3)), target: Tg.toArray().map(n => +n.toFixed(3))});
  }
  G.updateMatrixWorld(true);
  // POLISH: render any camera through the engine's own frame path (E.renderFrame: look, fog, cinelook HDR → bloom → grade) by posing the
  // scene camera inside its updateProjectionMatrix for one frame (the engine is not changed; the shot's own camera is simply replaced)
  const shootPost = (pos, tgt, fov, w, h) => { const P0 = camera.updateProjectionMatrix;
    camera.updateProjectionMatrix = function () { this.position.copy(pos); this.up.set(0, 1, 0); this.lookAt(tgt); this.fov = fov; this.aspect = w / h; P0.call(this); };
    try { E.renderFrame(FRAME, w, h); } finally { camera.updateProjectionMatrix = P0; } camera.updateMatrixWorld(true); return renderer.domElement.toDataURL('image/png'); };
  // POLISH limb guard: no arm may intersect the body (smooth-sculpt SDF incl. head + face), a leg, the other arm, or the ridge. Sampled along
  // each arm capsule (the shoulder socket, first 25 % of the upper arm, is the joint and exempt; so is the hand's own contact target, the last
  // 12 % of the forearm when the hand rests on something). clearance = SDF - radius (S units, - = inside).
  const limbs = (() => { const RM = []; scene.traverse(o => { if (o.isMesh && under(o, RIDGE) && o.visible !== false) RM.push(o); });
    const rc = new T.Raycaster(), lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), out = [];
    for (const [ai, a] of arms.entries()) { const A = v.arms[ai], rr = A.r, segs = [[a.shoulder, a.elbow, rr[0], rr[1], .25, 1], [a.elbow, a.wrist, rr[1], rr[2], 0, A.to.peak || A.to.p ? .88 : 1]];
      let body = Infinity, ridge = Infinity, leg = Infinity, other = Infinity; const worst = {};
      for (const [p0, p1, r0, r1, t0, t1] of segs) for (let k = 0; k <= 16; k++) { const t = t0 + (t1 - t0) * k / 16, p = lerp(p0, p1, t), r = r0 + (r1 - r0) * t;
        if (Math.hypot(p[0] - a.shoulder[0], p[1] - a.shoulder[1], p[2] - a.shoulder[2]) < (A.socket ?? .34)) continue;   // the shoulder socket (deltoid r + upper-arm r) is the joint
        { const sd = SDF.sdForm(blobs, ...p) - r; if (sd < body) { body = sd; worst.body = [+t.toFixed(2), p0 === a.shoulder ? 'upper' : 'fore']; } }
        const w = G.localToWorld(new T.Vector3(...p)); rc.set(new T.Vector3(w.x, w.y + 4000, w.z), new T.Vector3(0, -1, 0)); const h = rc.intersectObjects(RM, false)[0];
        if (h && (w.y - h.point.y) / S - r < ridge) { ridge = (w.y - h.point.y) / S - r; worst.ridge = [+t.toFixed(2), p0 === a.shoulder ? 'upper' : 'fore']; }
        for (const l of v.legs) { leg = Math.min(leg, PL.segDist(p0, p1, l.hip, l.knee) - Math.max(r0, r1) - l.r[0], PL.segDist(p0, p1, l.knee, l.ankle) - Math.max(r0, r1) - l.r[1]); } }
      const o = arms[1 - ai]; if (o) other = Math.min(PL.segDist(a.elbow, a.wrist, o.elbow, o.wrist), PL.segDist(a.shoulder, a.elbow, o.elbow, o.wrist), PL.segDist(a.elbow, a.wrist, o.shoulder, o.elbow)) - rr[1] - v.arms[1 - ai].r[1];
      out.push({side: A.side, body: +body.toFixed(4), ridge: ridge === Infinity ? null : +ridge.toFixed(4), leg: +leg.toFixed(4), otherArm: +other.toFixed(4), worst}); }
    return out; })();
  // opt-in v.surface (SURFACE brief): materials + FX on the same grey form (scripts/v2/giant-surface-lib.js); FX meshes carry userData.fx
  let surf = null; if (v.surface) { const SL = await import('/scripts/v2/giant-surface-lib.js'); surf = await SL.applySurface({T, E, scene, camera, G, v, face, blobs, SDF, grey, coarse, headM, eyes, arms, horns: PL.poseHorns(v), S}); G.updateMatrixWorld(true); }
  const isG = o => { for (let p = o; p; p = p.parent) if (p === G) return true; return false; };
  const isArmN = o => ['upperArm', 'forearm', 'hand'].includes(o.name);
  const out = {limbs, arms, root: root.toArray().map(n => +n.toFixed(1)), png: {}, peaks: Object.fromEntries(Object.entries(peaks).map(([k, p]) => [k, toLocal(p).toArray().map(n => +n.toFixed(3))]))};
  const v3 = new T.Vector3();

  if (want.C) {
    // frame C goes through the engine's HDR post (bloom + tone map): the eyes emit x gainC there; the close-up path renders LDR direct
    eyeM.uniforms.uC.value.setRGB(...ev.tint.map(x => x * ev.gain * (ev.gainC ?? 1)), T.LinearSRGBColorSpace);
    E.renderFrame(FRAME, W, H); out.png.C = renderer.domElement.toDataURL('image/png'); camera.updateMatrixWorld(true);
    // screen guards: head (cranium + face blobs, from the fine mesh labelled by nearest blob), horns, eyes, arms per side
    const headCls = new Set(['cranium', ...blobs.filter(b => face.blobs.some(f => b.n.startsWith(f.n)) && !b.n.startsWith('neck') && !b.n.startsWith('beardLow')).map(b => b.n)]);
    const box2 = () => [Infinity, Infinity, -Infinity, -Infinity], grow = (b, x, y) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); };
    const hb = box2(), hornB = box2(); { const p = headM.geometry.attributes.position;
      for (let i = 0; i < headM.count; i += 3) { v3.fromBufferAttribute(p, i).applyMatrix4(headM.matrixWorld); const l = G.worldToLocal(v3.clone()); if (!headCls.has(SDF.nearestBlob(blobs, l.x, l.y, l.z))) continue;
        v3.project(camera); grow(hb, (v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H); } }
    G.traverse(o => { if (o.name !== 'horn') return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(camera); grow(hornB, (v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H); } });
    const eyeS = eyes.map(e => { e.getWorldPosition(v3).project(camera); return [+((v3.x + 1) / 2 * W).toFixed(1), +((1 - v3.y) / 2 * H).toFixed(1)]; });
    // per-arm off-frame share: the arm meshes were added in order upperArm, forearm, hand per arm
    const armMeshes = G.children.filter(isArmN), perArm = [armMeshes.slice(0, 3), armMeshes.slice(3, 6)].map(ms => { let off = 0, tot = 0;
      for (const o of ms) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) { v3.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(camera); tot++; if (Math.abs(v3.x) > 1 || Math.abs(v3.y) > 1) off++; } } return +(off / tot).toFixed(3); });
    halos.forEach(s => s.visible = false);
    const pass = (w, hh, sel) => { const rtg = new T.WebGLRenderTarget(w, hh), px = new Uint8Array(w * hh * 4), white = new T.MeshBasicMaterial({color: '#fff'}), black = new T.MeshBasicMaterial({color: '#000'}), saved = [];
      scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; saved.push([o, o.material, o.visible]); if (!o.visible) return; const k = sel(o);
        if (k === 'w') o.material = white; else if (k === 'k') o.material = black; else if (k !== 'm') o.visible = false; });
      const bg = scene.background, fog = scene.fog; scene.background = new T.Color('#000'); scene.fog = null; renderer.setRenderTarget(rtg); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rtg, 0, 0, w, hh, px); renderer.setRenderTarget(null);
      scene.background = bg; scene.fog = fog; for (const [o, m, vv] of saved) { o.material = m; o.visible = vv; } rtg.dispose();
      const o2 = new Uint8Array(w * hh); for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) o2[y * w + x] = px[((hh - 1 - y) * w + x) * 4] > 127 ? 1 : 0; return o2; };
    const occ = o => !(o.isPoints || o.isLine || o.isSprite || o.material?.transparent);
    const w4 = W / 4, h4 = H / 4, cnt = a => a.reduce((s, x) => s + x, 0);
    const vis = cnt(pass(w4, h4, o => isG(o) ? 'w' : occ(o) ? 'k' : null));
    out.screen = {aboveRidge: +(vis / (w4 * h4)).toFixed(4), head: hb.map(n => +n.toFixed(1)), headTopFrac: +(hb[1] / H).toFixed(4), horns: horns.length ? hornB.map(n => +n.toFixed(1)) : null,
      eyes: eyeS, eyesFromTop: +(eyeS.reduce((s, e) => s + e[1], 0) / 2 / H).toFixed(4), armOffFrame: perArm, W, H};
    const mw = 390, mh = Math.round(390 * H / W);
    const gI = pass(mw, mh, o => isG(o) ? 'w' : occ(o) ? 'k' : null), eI = pass(mw, mh, o => o.name === 'giantEye' ? 'w' : occ(o) ? 'k' : null), anyI = pass(mw, mh, o => o.isMesh ? 'w' : null);
    const cv = document.createElement('canvas'); cv.width = mw; cv.height = mh; const cx = cv.getContext('2d'), idt = cx.createImageData(mw, mh);
    for (let i = 0; i < mw * mh; i++) { idt.data[i * 4] = gI[i] * 255; idt.data[i * 4 + 1] = eI[i] * 255; idt.data[i * 4 + 2] = 255 - anyI[i] * 255; idt.data[i * 4 + 3] = 255; } cx.putImageData(idt, 0, 0);
    if (want.eyeMaskC) {   // POLISH 2 opt-in: full-res eye mask of frame C (depth-tested), for the eye guards + the outside-the-eyes diff
      const eF = pass(W, H, o => o.name === 'giantEye' ? 'w' : occ(o) ? 'k' : null), ec = document.createElement('canvas'); ec.width = W; ec.height = H; const ex = ec.getContext('2d'), ed = ex.createImageData(W, H);
      for (let i = 0; i < W * H; i++) { ed.data[i * 4] = ed.data[i * 4 + 1] = ed.data[i * 4 + 2] = eF[i] * 255; ed.data[i * 4 + 3] = 255; } ex.putImageData(ed, 0, 0); out.png.E = ec.toDataURL('image/png'); }
    out.masks = {size: [mw, mh], png: cv.toDataURL('image/png'), faceBox: hb.map((n, k) => +(n * mw / W).toFixed(1)), plaza: .3, birds: null};
    if (v.ridge || v.surface) {   // opt-in: ridge line (median top of the ridge meshes alone, centre 60 % of columns), body mask (Giant without FX; FX hidden), stone share
      const rI = pass(mw, mh, o => under(o, RIDGE) ? 'w' : null), tops = [];
      for (let x = Math.round(mw * .2); x < Math.round(mw * .8); x++) for (let y = 0; y < mh; y++) if (rI[y * mw + x]) { tops.push(y); break; }
      tops.sort((a, b) => a - b); out.screen.ridgeLine = tops.length ? +(tops[tops.length >> 1] / mh).toFixed(4) : null;
      const bI = pass(mw, mh, o => isG(o) && !o.userData.fx ? 'w' : o.userData.fx ? null : occ(o) ? 'k' : null), bc = document.createElement('canvas'); bc.width = mw; bc.height = mh;
      const bx = bc.getContext('2d'), bd = bx.createImageData(mw, mh); for (let i = 0; i < mw * mh; i++) { bd.data[i * 4] = bd.data[i * 4 + 1] = bd.data[i * 4 + 2] = bI[i] * 255; bd.data[i * 4 + 3] = 255; } bx.putImageData(bd, 0, 0); out.body = bc.toDataURL('image/png');
      if (surf) { surf.maskMode(true); const sI = pass(mw, mh, o => isG(o) && !o.userData.fx ? (o.userData.sfStone ? 'm' : 'k') : o.userData.fx ? null : occ(o) ? 'k' : null); surf.maskMode(false);
        out.screen.stone = +(cnt(sI) / Math.max(1, cnt(bI))).toFixed(4); out.masks.birds = surf.birdSpans?.(camera, W, H, mw) ?? null; }
    }
    const isSky = o => !!under(o, ['sky', 'skyDome']);
    const blackM = new T.MeshBasicMaterial({color: '#000', fog: false, side: T.DoubleSide}), sv = []; scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; sv.push([o, o.material, o.visible]); if (isG(o) && !o.isSprite) o.material = blackM; else if (!isSky(o)) o.visible = false; });
    renderer.setRenderTarget(null); renderer.setSize(W, H, false); renderer.render(scene, camera); out.png.K = renderer.domElement.toDataURL('image/png');
    for (const [o, m, vv] of sv) { o.material = m; o.visible = vv; }
    halos.forEach(s => s.visible = true);
    eyeM.uniforms.uC.value.setRGB(...ev.tint.map(x => x * ev.gain), T.LinearSRGBColorSpace);
  }

  // ---- close-up: head + shoulders, 3/4 front (yaw 20°), a little below eye level, wide enough for the horns (same camera with or without)
  if (want.close) {
    const CW = 780, yaw = 20 * Math.PI / 180, el = -6 * Math.PI / 180, dist = 1.25, tgt = [hc[0], hc[1] - .06, hc[2] + .06];
    const cl = new T.PerspectiveCamera(30, 1, 1, 20000), dir = new T.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
    cl.position.copy(G.localToWorld(new T.Vector3(...tgt).addScaledVector(dir, dist))); cl.up.set(0, 1, 0); cl.lookAt(G.localToWorld(new T.Vector3(...tgt))); cl.updateMatrixWorld(true);
    let camInfo = null;
    if (want.closeCam === 'eye') {   // POLISH 2 (owner D3) opt-in: EYE-LEVEL emotional close-up: camera height = the eyes' mid height, 3/4 at yaw 20°, aimed at the
      // middle of [beard top = mouth mark - .04 S, cranium top + .02 S] (pitch must stay within ±5°), fov fitted to that span x 1.15
      const mk = PL.poseMarks(v, face, v.expr ?? 'neutral'), em = eyeC[0].map((x, i) => (x + eyeC[1][i]) / 2), lo = mk.mouth[0][1] - .04, hi = hc[1] + v.head.h / 2 + .02, D2 = 1.0;
      const pos = [em[0] + Math.sin(yaw) * D2, em[1], em[2] + Math.cos(yaw) * D2], tg = [em[0], (lo + hi) / 2, em[2]];
      const pitch = Math.atan2(tg[1] - pos[1], Math.hypot(tg[0] - pos[0], tg[2] - pos[2])) * 180 / Math.PI;
      if (Math.abs(pitch) > 5) throw Error('closeCam eye: pitch ' + pitch.toFixed(1) + ' outside ±5°');
      cl.fov = 2 * Math.atan((hi - lo) * 1.15 / 2 / D2) * 180 / Math.PI; cl.updateProjectionMatrix();
      cl.position.copy(G.localToWorld(new T.Vector3(...pos))); cl.lookAt(G.localToWorld(new T.Vector3(...tg))); cl.updateMatrixWorld(true);
      tgt.splice(0, 3, ...tg); camInfo = {heightMinusEyeS: +(pos[1] - em[1]).toFixed(4), pitchDeg: +pitch.toFixed(2), yawDeg: 20, fov: +cl.fov.toFixed(2), span: [+lo.toFixed(3), +hi.toFixed(3)]}; }
    renderer.setRenderTarget(null); renderer.setSize(CW, CW, false); renderer.render(scene, cl); let png = renderer.domElement.toDataURL('image/png'), ldr = null;
    if (want.closePost) { ldr = png; eyeM.uniforms.uC.value.setRGB(...ev.tint.map(x => x * ev.gain * (ev.gainC ?? 1)), T.LinearSRGBColorSpace);
      png = shootPost(cl.position, G.localToWorld(new T.Vector3(...tgt)), cl.fov, CW, CW); eyeM.uniforms.uC.value.setRGB(...ev.tint.map(x => x * ev.gain), T.LinearSRGBColorSpace); renderer.setSize(CW, CW, false); }
    // eye id mask (depth-tested against the Giant): R = eye 0, G = eye 1
    const saved = []; const m0 = new T.MeshBasicMaterial({color: '#f00'}), m1 = new T.MeshBasicMaterial({color: '#0f0'}), mk = new T.MeshBasicMaterial({color: '#000'});
    scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; saved.push([o, o.material, o.visible]); if (o === eyes[0]) o.material = m0; else if (o === eyes[1]) o.material = m1; else if (isG(o) && o.isMesh) o.material = mk; else o.visible = false; });
    const bg = scene.background, fog = scene.fog; scene.background = new T.Color('#000'); scene.fog = null; renderer.render(scene, cl); const eyesPng = renderer.domElement.toDataURL('image/png');
    scene.background = bg; scene.fog = fog; for (const [o, m, vv] of saved) { o.material = m; o.visible = vv; }
    const proj = p => { const w = p.clone().project(cl); return [(w.x + 1) / 2 * CW, (1 - w.y) / 2 * CW]; };
    const right = new T.Vector3().setFromMatrixColumn(cl.matrixWorld, 0);
    const eyeP = eyes.map(e => { const c = e.getWorldPosition(new T.Vector3()), a = proj(c), b = proj(c.clone().addScaledVector(right, er * S)); return {c: a.map(n => +n.toFixed(1)), r: +Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1)}; });
    const mk2 = PL.poseMarks(v, face, v.expr ?? 'neutral'), marks = Object.fromEntries(Object.entries(mk2).map(([k, ps]) => [k, ps.map(q => proj(G.localToWorld(new T.Vector3(...q))).map(n => +n.toFixed(1)))]));
    if (camInfo) { const rc = new T.Raycaster(), hits = []; for (const e of eyes) { const c = e.getWorldPosition(new T.Vector3()); rc.set(cl.position, c.clone().sub(cl.position).normalize()); rc.far = cl.position.distanceTo(c) + 1;
      const ms = []; scene.traverse(o => { if (o.isMesh && o.visible) ms.push(o); }); hits.push(rc.intersectObjects(ms, false).slice(0, 4).map(h => [h.object.name || h.object.type, h.object.parent?.name, +h.distance.toFixed(1), !!h.object.material?.transparent])); } camInfo.rayToEyes = hits; }   // what the eye-level camera sees first on the line to each eye
    out.close = {png, ldr, eyes: eyesPng, eyeP, marks, size: CW, post: !!want.closePost, cam: camInfo};
    renderer.setSize(W, H, false);
  }
  // ---- POLISH story shot (opt-in v.shot): kind 'shoulder' = a two-shot from behind the hero's shoulder (camera back / side / up of the hero's
  // head, aimed so the Giant's eyes sit at eyesY of the frame height); kind 'plaza' = a medium shot from the plaza (from camera C moved lat
  // studs sideways + up, fov fitted to the Giant's local y range fit[0..1] with margin). Rendered through the engine post (shootPost).
  // POLISH 2 opt-ins: want.shot may be an ARRAY (candidate cameras in one build → out.shots, out.shot = the first); per shot sh.faceGuard
  // (what covers the Giant's face box: the Giant alone vs everything in front, sprites + lines included) and the gaze (angle between the
  // head's forward and the line from the eyes to the hero's head, + the headRot that would aim at it); v.itMark (owner D4) = frost letters
  // (parts/frostletters.js makeFrostWord, itMarkAt) formed on the beard front, facing the shot camera, + letter masks (visible, flat).
  if (want.shot) { const SW0 = 1080, SH0 = 1920, shots = Array.isArray(want.shot) ? want.shot : [want.shot]; out.shots = [];
    const FL = v.itMark ? await import('/parts/frostletters.js') : null, FR = FL ? await FL.preloadFrost(new URL('/', location.href)) : null;
    for (const sh of shots) { const SW = sh.size?.[0] ?? SW0, SH = sh.size?.[1] ?? SH0;   // POLISH 3 opt-in: sh.size [w, h] (the eye ECU is a landscape strip)
      eyeM.uniforms.uC.value.setRGB(...ev.tint.map(x => x * ev.gain * (ev.gainC ?? 1)), T.LinearSRGBColorSpace);
    const eyeW = eyes.map(e => e.getWorldPosition(new T.Vector3())), eyeMid = eyeW[0].clone().add(eyeW[1]).multiplyScalar(.5);
    const heroR = E.castRoots().hero, heroBox = new T.Box3().setFromObject(heroR), heroH = heroBox.max.y - heroBox.min.y; let pos, tgt, fov = sh.fov ?? 40;
    if (sh.kind === 'shoulder') { const hp = heroR.position.clone(), headW = new T.Vector3(hp.x, heroBox.min.y + heroH * (sh.headAt ?? .78), hp.z), u = (sh.alongC ? headW.clone().sub(cam) : eyeMid.clone().sub(headW)).setY(0).normalize(), sd = new T.Vector3(-u.z, 0, u.x);   // alongC: behind the hero on camera C's clear sight line
      const back = sh.backFrac ? sh.backFrac * Math.hypot(headW.x - cam.x, headW.z - cam.z) : sh.back ?? 5;   // POLISH 2: backFrac = a fraction of the hero → camera C distance (alongC)
      pos = headW.clone().addScaledVector(u, -back).addScaledVector(sd, sh.side ?? 1.6).add(new T.Vector3(0, sh.up ?? .4, 0)); if (sh.absY !== undefined) pos.y = cam.y + sh.absY;
      const d = eyeMid.clone().sub(pos), ang = Math.atan((.5 - (sh.eyesY ?? .3)) * 2 * Math.tan(fov * Math.PI / 360)), ax = new T.Vector3().crossVectors(d, new T.Vector3(0, 1, 0)).normalize();
      tgt = pos.clone().add(d.applyAxisAngle(ax, -ang));
      if (sh.screenX) { const rr = new T.Vector3().crossVectors(d, new T.Vector3(0, 1, 0)).normalize(); tgt.addScaledVector(rr, -Math.tan(sh.screenX * fov * Math.PI / 180 * SW / SH) * d.length()); } }   // POLISH 2: the eyes moved off-centre by screenX (frac of the hfov)
    else if (sh.kind === 'ecu') {   // POLISH 3 (owner D5) opt-in: EXTREME CLOSE-UP of both glowing eyes + the brow only = frame C's own camera zoomed in (a near camera on the
      // eyes -> C line sits inside the nose; the zoom keeps the hook's angle, light, fog and post, so the eyes read exactly as in the hook): pos = frame C (sh.dist x the
      // eyes -> C distance), aimed at the eyes' mid point lifted by lift x the eye radius, fov fitted to the eye span x pad (aspect from sh.size)
      const sep = eyeW[0].distanceTo(eyeW[1]), erW = er * S, dC = cam.distanceTo(eyeMid) * (sh.dist ?? 1); pos = eyeMid.clone().addScaledVector(cam.clone().sub(eyeMid).normalize(), dC);
      tgt = eyeMid.clone().add(new T.Vector3(0, (sh.lift ?? .5) * erW, 0)); const hf = 2 * Math.atan((sep + 2 * erW) * (sh.pad ?? 1.25) / 2 / dC); fov = 2 * Math.atan(Math.tan(hf / 2) * SH / SW) * 180 / Math.PI; }
    else { const c0 = cam.clone(), fwd = eyeMid.clone().sub(c0).setY(0).normalize(), sd = new T.Vector3(-fwd.z, 0, fwd.x); pos = c0.addScaledVector(sd, sh.lat ?? 0).add(new T.Vector3(0, sh.up ?? 0, 0));
      const lo = G.localToWorld(new T.Vector3(0, sh.fit[0], v.head.c[2])), hi = G.localToWorld(new T.Vector3(0, sh.fit[1], v.head.c[2])), mid = lo.clone().add(hi).multiplyScalar(.5);
      const a0 = Math.atan2(lo.y - pos.y, Math.hypot(lo.x - pos.x, lo.z - pos.z)), a1 = Math.atan2(hi.y - pos.y, Math.hypot(hi.x - pos.x, hi.z - pos.z));
      fov = (a1 - a0) * 180 / Math.PI * (sh.margin ?? 1.15); tgt = mid; }
    // owner D4: the frost word on the beard front (local beard-front point, head-rotated), facing this camera, grown by itMarkAt
    let word = null, itS = null; if (v.itMark) { const M = v.itMark, ev2 = FL.itMark({at: 0, word: M.word ?? 'IT', style: M.style ?? 'L3'}); itS = FL.itMarkAt(ev2, M.t ?? 1);
      const lp = PL.poseMouth(v, {...face, mouthAt: M.at ?? [0, -.175, .2]}, 0), wp = G.localToWorld(new T.Vector3(...lp));
      word = FL.makeFrostWord(ev2.word, ev2.style, {D: FR.D, font: FR.font, cap: (M.cap ?? .07) * S}); word.group.position.copy(wp); word.group.lookAt(pos); word.group.scale.setScalar(itS.on ? itS.scale : 1e-4);
      word.group.traverse(o => { for (const m of [].concat(o.material ?? [])) { const u = m.userData?.frost; if (u?.uRimC) { u.uRimC.value.multiplyScalar(itS.glow * (M.rim ?? 1)); } if (m.emissiveIntensity !== undefined) m.emissiveIntensity *= (.35 + .65 * itS.glow) * (M.emissive ?? 1);
        if (M.white && m.emissive && !m.transparent) { const W1 = new T.Color(1, 1, 1); m.color.lerp(W1, M.white); m.emissive.lerp(W1, M.white); if (M.albedo) m.color.multiplyScalar(M.albedo); if (u?.uRimC) u.uRimC.value.lerp(W1, M.white); } } });   // POLISH 3 (owner D4) opt-in M.white (0..1) / M.albedo: the snow face of the letters whiter (colour, emissive core, rim)   // M.rim / M.emissive: the mark's glow level (data)
      scene.add(word.group); word.group.updateMatrixWorld(true); }
    const png = shootPost(pos, tgt, fov, SW, SH); eyeM.uniforms.uC.value.setRGB(...ev.tint.map(x => x * ev.gain), T.LinearSRGBColorSpace);
    const pr = w => { const q = w.clone().project(camera); return [+((q.x + 1) / 2 * SW).toFixed(1), +((1 - q.y) / 2 * SH).toFixed(1)]; };
    // masks at 390: R = Giant (visible), G = eyes, B = hero
    const mw = 390, mh = Math.round(390 * SH / SW), sv = [], isHero = o => { for (let p = o; p; p = p.parent) if (p === heroR) return true; return false; };
    const isWord = o => { if (!word) return false; for (let p = o; p; p = p.parent) if (p === word.group) return true; return false; };
    const mR = new T.MeshBasicMaterial({color: '#f00'}), mG = new T.MeshBasicMaterial({color: '#0f0'}), mB = new T.MeshBasicMaterial({color: '#00f'}), mK = new T.MeshBasicMaterial({color: '#000'}), mW = new T.MeshBasicMaterial({color: '#fff'});
    const sK = new T.SpriteMaterial({color: '#000'}), lK = new T.LineBasicMaterial({color: '#000'}), pK = new T.PointsMaterial({color: '#000', size: 2, sizeAttenuation: false});
    const mpass = sel => { const rt = new T.WebGLRenderTarget(mw, mh), px = new Uint8Array(mw * mh * 4), sv2 = [];
      scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; sv2.push([o, o.material, o.visible]); if (!o.visible) return; const m = sel(o); if (m) { if (o.isSprite && m.isSpriteMaterial) { const sm = m.clone(); sm.map = o.material.map; sm.alphaTest = .25; o.material = sm; } else o.material = m; } else o.visible = false; });
      const bg = scene.background, fg0 = scene.fog; scene.background = new T.Color('#000'); scene.fog = null; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, mw, mh, px); renderer.setRenderTarget(null);
      scene.background = bg; scene.fog = fg0; for (const [o, m, vv] of sv2) { o.material = m; o.visible = vv; } rt.dispose();
      const flip = new Uint8Array(mw * mh * 4); for (let y = 0; y < mh; y++) flip.set(px.subarray((mh - 1 - y) * mw * 4, (mh - y) * mw * 4), y * mw * 4); return flip; };
    const toPng = px => { const mc = document.createElement('canvas'); mc.width = mw; mc.height = mh; const mx = mc.getContext('2d'), md = mx.createImageData(mw, mh); md.data.set(px); for (let i = 3; i < md.data.length; i += 4) md.data[i] = 255; mx.putImageData(md, 0, 0); return mc.toDataURL('image/png'); };
    const masksPx = mpass(o => o.name === 'giantEye' ? mG : isG(o) && o.isMesh ? mR : isHero(o) && o.isMesh ? mB : isWord(o) && o.isMesh ? mW : o.isMesh && !o.material?.transparent && !under(o, ['sky', 'skyDome']) ? mK : null);
    let clear = Infinity; { const rc = new T.Raycaster(), ms = []; scene.traverse(o => { if (o.isMesh && o.visible && !o.isInstancedMesh && !under(o, ['sky', 'skyDome']) && !isWord(o)) ms.push(o); });
      for (const dv of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { rc.set(pos, new T.Vector3(...dv)); rc.far = 50; const h = rc.intersectObjects(ms, false)[0]; if (h) clear = Math.min(clear, h.distance); } }
    const res = {png, masks: toPng(masksPx), kind: sh.kind, cam: {pos: pos.toArray().map(n => +n.toFixed(2)), tgt: tgt.toArray().map(n => +n.toFixed(2)), fov: +fov.toFixed(2)}, W: SW, H: SH,
      heroToC: +Math.hypot(heroR.position.x - cam.x, heroR.position.z - cam.z).toFixed(1), camCY: +cam.y.toFixed(1), heroY: +heroBox.min.y.toFixed(1), eyes: eyeW.map(pr), eyeWorldY: +eyeMid.y.toFixed(1), plazaY: 0, heroH: +heroH.toFixed(2), eyesHeroHeights: +(eyeMid.y / heroH).toFixed(2), heroBox: [pr(heroBox.min), pr(heroBox.max)], clearance: clear === Infinity ? null : +clear.toFixed(2), name: sh.name ?? null};
    if (sh.kind === 'ecu') { const rg = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), erW = er * S; res.ecu = {eyeWidthFrac: eyeW.map(e => { const a = pr(e.clone().addScaledVector(rg, -erW)), b = pr(e.clone().addScaledVector(rg, erW)); return +(Math.hypot(b[0] - a[0], b[1] - a[1]) / SW).toFixed(3); }), size: [SW, SH]}; }
    { const d = new T.Vector3(...pos.toArray()).sub(eyeMid).normalize(); res.camPitch = +(Math.asin(-d.y) * 180 / Math.PI).toFixed(1); }
    if (sh.faceGuard) {   // the Giant's face box (eyes + mouth marks, padded) in the 390 mask: Giant-alone silhouette vs visible Giant; anything else in front = occluder
      const mk = PL.poseMarks(v, face, v.expr ?? 'neutral'), fp = [...eyeW.map(pr), ...['mouth', 'browShadow', 'mouthCorner'].flatMap(k => (mk[k] ?? []).map(q => pr(G.localToWorld(new T.Vector3(...q)))))].map(([x, y]) => [x * mw / SW, y * mh / SH]);
      const xs = fp.map(p => p[0]), ys = fp.map(p => p[1]), bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys), fb = [Math.min(...xs) - bw * .25, Math.min(...ys) - bh * .35, Math.max(...xs) + bw * .25, Math.max(...ys)].map(Math.round);   // the face = brow to mouth (no padding below the mouth: the beard is not the face)
      const alone = mpass(o => isG(o) && (o.isMesh) ? mW : null), all = mpass(o => isG(o) ? (o.isMesh ? mW : null) : o.isMesh && !under(o, ['sky', 'skyDome']) ? mK : o.isSprite ? sK : o.isLine ? lK : o.isPoints ? pK : null);
      let gs = 0, occ = 0; for (let y = Math.max(0, fb[1]); y < Math.min(mh, fb[3]); y++) for (let x = Math.max(0, fb[0]); x < Math.min(mw, fb[2]); x++) { const i = (y * mw + x) * 4; if (alone[i] > 127) { gs++; if (all[i] < 127) occ++; } }
      const om = new Uint8Array(mw * mh * 4); for (let i = 0; i < mw * mh; i++) { om[i * 4] = alone[i * 4] > 127 ? 90 : 0; om[i * 4 + 1] = alone[i * 4] > 127 && all[i * 4] < 127 ? 255 : 0; }
      res.face = {box390: fb, giantPx: gs, occludedPx: occ, occluded: +(occ / Math.max(1, gs)).toFixed(4), mask: toPng(om)}; }
    { const hh = new T.Vector3(heroR.position.x, heroBox.max.y - heroH * .2, heroR.position.z), Mh = PL.headMatrix(v.headRot), fl = new T.Vector3(Mh[0][2], Mh[1][2], Mh[2][2]).normalize();
      const fw = fl.clone().transformDirection(G.matrixWorld), toH = hh.clone().sub(eyeMid).normalize(), eL = G.worldToLocal(eyeMid.clone()), hL = G.worldToLocal(hh.clone()), dl = hL.clone().sub(eL);
      res.gaze = {deg: +(fw.angleTo(toH) * 180 / Math.PI).toFixed(1), aimHeadRot: {pitch: +(Math.atan2(-dl.y, Math.hypot(dl.x, dl.z)) * 180 / Math.PI).toFixed(1), yaw: +(Math.atan2(dl.x, dl.z) * 180 / Math.PI).toFixed(1)}}; }
    if (word) {   // letter masks at 390: visible (depth-tested) + flat (the letters alone); cap height px, facing angle
      const vis = mpass(o => isWord(o) && o.isMesh ? mW : o.isMesh && !o.material?.transparent && !under(o, ['sky', 'skyDome']) ? mK : null), flat = mpass(o => isWord(o) && o.isMesh ? mW : null);
      const capPx = word.letters.map(L => { const a = pr(L.localToWorld(new T.Vector3(0, -word.cap / 2, 0))), b = pr(L.localToWorld(new T.Vector3(0, word.cap / 2, 0))); return +(Math.hypot(b[0] - a[0], b[1] - a[1]) * mw / SW).toFixed(1); });
      const nW = new T.Vector3(0, 0, 1).applyQuaternion(word.group.getWorldQuaternion(new T.Quaternion())), toC = pos.clone().sub(word.group.getWorldPosition(new T.Vector3())).normalize();
      res.word = {vis: toPng(vis), flat: toPng(flat), capPx390: capPx, faceDeg: +(nW.angleTo(toC) * 180 / Math.PI).toFixed(1), it: itS};
      word.group.removeFromParent(); }
    out.shots.push(res); }
    out.shot = out.shots[0]; }
  if (want.keep) {   // opt-in (B3 FROST LETTERS look-dev): keep the built Giant in the scene; window.__giantKeep = {G, mouth (world), restore()}
    const mo = G.localToWorld(new T.Vector3(...PL.poseMouth(v, face))); window.__giantKeep = {G, S, mouth: mo.toArray(), eyes: eyes.map(e => e.getWorldPosition(new T.Vector3()).toArray()), surf, eyeM, gainC: ev.gainC ?? 1, tint: ev.tint, gain: ev.gain,
      restore() { if (surf) surf.dispose(); G.removeFromParent(); for (const [o, vv] of hidden) o.visible = vv; faceL.forEach(l => l.visible = true); for (const [o, y] of ridgeS) o.scale.y = y; }};
    out.mouth = mo.toArray(); if (surf) out.surface = surf.info; return out; }
  if (surf) { out.surface = surf.info; surf.dispose(); }
  G.removeFromParent(); for (const [o, vv] of hidden) o.visible = vv; faceL.forEach(l => l.visible = true); for (const [o, y] of ridgeS) o.scale.y = y;
  return out;
}
