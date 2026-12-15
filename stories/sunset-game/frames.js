// stories/sunset-game/frames.js — sunset-game PREVIS stills (adapted from stories/tuft/frames.js + scripts/v2/frost-lookdev.js; one code path:
// the engine page engine/episode.html, the Giant kit scripts/v2/giant-pose.js build(), the frost letters kit parts/frostletters.js).
// One page per PICTURE_LOCK row (spec stories/sunset-game/build/previs/spec-NN.json from stage.py); the still = the spec's previs.frame.
//   Giant rows: the named pose (stories/sunset-game/blockout/<PRESET>.json) is built by giant-pose.js build() from frame C's camera
//   (shot C, frame 12). Kit cameras (shoulder / plaza / ecu) render through the kit's own shot path (want.shot, frame C post);
//   frameC = the engine's frame 12 (camera C, the locked hook camera). Everything else: the row shot's engine template (camera 'cine'),
//   or a camtpl palette / insert solve in the page (cameras are never typed: solved from the posed cast / props / the Giant kit).
//   Frost letters: createFrost (frost-lookdev setup, same resolve), posed after the engine's last pass (look.update hook).
//   [PLACEHOLDER] stand-ins: plain grey boxes labelled with their name (only rows that allow one).
//   node stories/sunset-game/frames.js [--rows 1,2,...] [--out stories/sunset-game/previs] [--w 540 --h 960]
import {mkdirSync, writeFileSync, readFileSync, existsSync} from 'node:fs';
import {startServer} from '../../scripts/v2/server.js';
import {launch} from '../../scripts/v2/browser.js';
import {build} from '../../scripts/v2/giant-pose.js';
import {allTop, partTop} from '../../scripts/v2/giant-blockout.js';
import {holdAt} from '../../scripts/v2/giant-pose-lib.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'stories/sunset-game/previs'), W = +arg('--w', 540), H = +arg('--h', 960), SPECS = 'stories/sunset-game/build/previs';
const STAGE = JSON.parse(readFileSync('stories/sunset-game/stage.json', 'utf8'));
const ROWS = arg('--rows', Object.keys(STAGE.rows).join(',')).split(',');
const J = f => JSON.parse(readFileSync(`stories/sunset-game/blockout/${f}.json`, 'utf8'));
const prep = v0 => { const v = holdAt(v0, v0.holdT ?? 0); return {...v, _top: allTop(v0.topRef ? J(v0.topRef) : v0), _massTop: Math.max(...v.parts.filter(p => p.mass).map(partTop))}; };
const KIT = {shoulder: 'LEAN_DOWN', plaza: 'TIRED_HUNCH', ecu: 'EYE_ECU'};   // the kit's own story cameras (the preset that owns each)
mkdirSync(OUT, {recursive: true});

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = await startServer(process.cwd()), browser = await launch(), log = {};
  const logPath = `${OUT}/frames.json`; const prev = existsSync(logPath) ? JSON.parse(readFileSync(logPath, 'utf8')) : {};
  try {
    for (const n of ROWS) {
      const t0 = Date.now(), specPath = `${SPECS}/spec-${String(n).padStart(2, '0')}.json`, spec = JSON.parse(readFileSync(specPath, 'utf8')), P = spec.previs, cam = P.cam;
      const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
      page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
      page.on('response', r => { if (r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url().replace(server.url, '')); });
      try {
        await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(specPath)}&aa=1`);
        await page.waitForFunction(() => window.__episode, null, {timeout: 900000}).catch(e => { throw Error(errs.join('\n') || e.message); });
        let png = null, info = {};
        const kitShot = cam.giant && KIT[cam.giant] && !P.frost && !cam.who;   // shoulder on another actor (cam.who) / with frost: the same kit formula, solved here
        if (P.giant) {
          const v = J(P.giant), shotSrc = kitShot ? (v.shot ?? J(KIT[cam.giant]).shot) : null;
          const want = kitShot ? {shot: {...shotSrc, size: [W, H]}} : {keep: true};
          const r = await page.evaluate(build, {v: prep({...v, ...(P.it != null && v.itMark ? {itMark: {...v.itMark, t: P.it}} : {})}), face: J(v.face), want}).catch(e => { throw Error(e.message + '\n' + errs.join('\n')); });
          if (kitShot) { png = r.shots[0].png; info.kit = {kind: shotSrc.kind, preset: v.shot ? P.giant : KIT[cam.giant], face: r.shots[0].face ? {occ: r.shots[0].face.occ ?? null} : null}; }
        }
        if (!png) { const r = await page.evaluate(still, {P, W, H, kitCam: cam.giant && KIT[cam.giant] ? J(KIT[cam.giant]).shot : null, troupeFile: 'cast/troupe-r6.json'}).catch(e => { throw Error(e.message + '\n' + errs.join('\n')); }); png = r.png; delete r.png; info = {...info, ...r}; }
        if (errs.length) info.errors = errs;
        writeFileSync(`${OUT}/row-${String(n).padStart(2, '0')}.png`, Buffer.from(png.split(',')[1], 'base64'));
        log[n] = {...info, sec: +((Date.now() - t0) / 1000).toFixed(1)}; console.log(n, JSON.stringify(log[n]).slice(0, 300));
      } catch (e) { log[n] = {fail: String(e.message).slice(0, 400)}; console.log(n, 'FAIL', log[n].fail); }
      finally { await page.close(); }
    }
  } finally { await browser.close(); await server.close(); }
  writeFileSync(logPath, JSON.stringify({...prev, ...log}, null, 1));
}

// ---- runs in the page: dress the row (Giant visibility, ice, melt, placeholders, frost) and render its still
export async function still({P, W, H, kitCam = null, dressOnly = false}) {
  const E = window.__episode, {scene, renderer, camera, look} = E.debug, T = await import('three'), CT = await import('/engine/camtpl.js');
  const K = window.__giantKeep, SS = window.__sunset, roots = E.castRoots(), info = {};
  const under = (o, names) => { for (let p = o; p; p = p.parent) if (names.includes(p.name)) return true; return false; };
  // the world's own (superseded look-dev) Giant mesh never shows: the named pose (giant-pose build) is the Giant; rows with no Giant hide both
  scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && under(o, ['sunsetGiant', 'giantAvalanche', 'birds']) && !under(o, ['mountain', 'ridgeMountain', 'gripPeak', 'titanMountain'])) o.visible = false; });
  E.renderFrame(P.frame, W, H);   // pose the cast at the still's time
  // ice: each block is the world's own iceBlock built at its actor's mark; melt (row 58) lowers them
  const blocks = SS?.blocks ?? [];
  blocks.forEach((b, i) => { if (P.melt != null) b.scale.y = 1 - P.melt; });
  // placeholders (only where the row allows one): plain grey box, its name painted on every face
  for (const [name, x, y, z, w, h, d, actor] of P.ph ?? []) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const cx = cv.getContext('2d'); cx.fillStyle = '#8c8f94'; cx.fillRect(0, 0, 512, 256);
    cx.fillStyle = '#1b1d21'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const words = name.split(' '), lines = []; let cur = '';
    for (const wd of words) { if ((cur + ' ' + wd).trim().length > 10) { lines.push(cur.trim()); cur = wd; } else cur += ' ' + wd; } lines.push(cur.trim());
    let fs = 150; cx.font = `bold ${fs}px sans-serif`; const wMax = Math.max(...lines.map(l => cx.measureText(l).width)); fs = Math.floor(Math.min(fs * 460 / wMax, 220 / lines.length)); cx.font = `bold ${fs}px sans-serif`;
    lines.forEach((l, i) => cx.fillText(l, 256, 128 + (i - (lines.length - 1) / 2) * fs * 1.1));
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({color: '#ffffff', map: tex, roughness: .9, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .35})); m.name = 'placeholder:' + name;
    if (actor) { let fd = null; roots[actor].traverse(o => { if (o.name === 'face_decal') fd = o; }); const p = fd.getWorldPosition(new T.Vector3()), q = fd.getWorldQuaternion(new T.Quaternion()), fw = new T.Vector3(0, 0, 1).applyQuaternion(q);
      m.position.copy(p).addScaledVector(fw, .35 + d / 2).add(new T.Vector3(0, -.32, 0)); m.quaternion.copy(q); }
    else m.position.set(P.street[0] + x, y, P.street[2] + z);
    m.userData.live = true; scene.add(m); info.placeholder = (info.placeholder ?? []).concat(name);
  }
  if (dressOnly) return {};
  // camera: the row shot's template (engine) unless the row solves its own here (palette / insert / Giant kit camera with frost)
  let ov = null; const aspect = W / H, v3 = new T.Vector3();
  const footOf = a => { const r = roots[a].position; return [r.x, r.y, r.z]; };
  if (P.cam.palette === 'topDown') { const names = Object.keys(roots).filter(k => roots[k]), c = new T.Box3().setFromObject(roots[P.cam.subject]).getCenter(new T.Vector3()).setY(roots[P.cam.subject].position.y).toArray(); let r = P.cam.r ?? 3.2;
    for (const k of names) { const f = footOf(k); r = Math.max(r, Math.hypot(f[0] - c[0], f[2] - c[2]) + 2.6); }
    for (const b of blocks) if (b.visible) r = Math.max(r, Math.hypot(b.position.x - c[0], b.position.z - c[2]) + 2.6);
    const s = CT.solvePalette('topDown', {pattern: {centre: c, r}}, {aspect, bearing: 300}); ov = {position: s.position, target: s.target, fov: s.fov, up: s.up}; info.cam = {palette: 'topDown', r: +r.toFixed(1)}; }
  if (P.cam.insert) { const m = scene.getObjectByName('placeholder:' + P.cam.insert), bb = new T.Box3().setFromObject(m), c = bb.getCenter(new T.Vector3()), Hh = Math.max(bb.max.y - bb.min.y, (bb.max.x - bb.min.x) * .8);
    const fy = Math.atan2(...(() => { const n = new T.Vector3(0, 0, 1).applyQuaternion(m.quaternion); return [n.x, n.z]; })()) * 180 / Math.PI;
    const s = CT.solvePose({id: 'INSERT', tpl: {kind: 'insert', prop: 'ph', yaw: fy}}, 0, {fps: 24, aspect, propAt: () => ({centre: c.toArray(), H: Hh})}, {swing: 0, pull: 1});
    ov = {position: s.position, target: s.target, fov: s.fov}; info.cam = {tpl: 'insert', prop: P.cam.insert}; }
  if (K && (P.cam.giant === 'mouth' || (P.cam.giant === 'shoulder' && kitCam))) {
    const eyes = K.eyes.map(e => new T.Vector3(...e)), eyeMid = eyes[0].clone().add(eyes[1]).multiplyScalar(.5), mouth = new T.Vector3(...K.mouth);
    E.renderFrame(12, W, H); const cam = camera.position.clone();   // frame C's camera (shot C)
    if (P.cam.giant === 'mouth') {   // the kit's ECU grammar (frame C's own camera zoomed: the hook's angle, light, fog, post) widened from the eyes to the mouth
      const tgt = mouth.clone().lerp(eyeMid, .45), span = eyeMid.distanceTo(mouth) * 2.6, d = cam.distanceTo(tgt); ov = {position: cam.toArray(), target: tgt.toArray(), fov: 2 * Math.atan(span / 2 / d) * 180 / Math.PI}; info.cam = {giant: 'mouth (ecu grammar, frame C zoomed)'}; }
    else { const sh = kitCam, heroR = roots[P.cam.who ?? 'hero'], hb = new T.Box3().setFromObject(heroR), hh = hb.max.y - hb.min.y, hp = heroR.position.clone(), headW = new T.Vector3(hp.x, hb.min.y + hh * (sh.headAt ?? .78), hp.z);   // giant-pose.js 'shoulder' (copied)
      const u = (sh.alongC ? headW.clone().sub(cam) : eyeMid.clone().sub(headW)).setY(0).normalize(), sd = new T.Vector3(-u.z, 0, u.x), back = sh.backFrac ? sh.backFrac * Math.hypot(headW.x - cam.x, headW.z - cam.z) : sh.back ?? 5;
      const pos = headW.clone().addScaledVector(u, -back).addScaledVector(sd, sh.side ?? 1.6).add(new T.Vector3(0, sh.up ?? .4, 0)), fov = sh.fov ?? 40;
      const dd = eyeMid.clone().sub(pos), ang = Math.atan((.5 - (sh.eyesY ?? .3)) * 2 * Math.tan(fov * Math.PI / 360)), ax = new T.Vector3().crossVectors(dd, new T.Vector3(0, 1, 0)).normalize();
      ov = {position: pos.toArray(), target: pos.clone().add(dd.applyAxisAngle(ax, -ang)).toArray(), fov}; info.cam = {giant: 'shoulder (kit, ' + sh.name + ') on ' + (P.cam.who ?? 'hero')}; } }
  if (K) K.eyeM.uniforms.uC.value.setRGB(...K.tint.map(x => x * K.gain * K.gainC), T.LinearSRGBColorSpace);   // the eyes as frame C renders them
  // frost letters (frost-lookdev setup, same resolve; MILO hit grows the target's own block, crumble breaks round the hero)
  let frost = null, ft = null;
  if (P.frost && K) { const FL = await import('/parts/frostletters.js'), {D, font} = await FL.preloadFrost(new URL('/', location.href)), F = P.frost;
    const toward = (p, q) => new T.Vector3(q[0] - p.x, 0, q[2] - p.z).normalize(), headTop = id => new T.Box3().setFromObject(roots[id]).max.y;
    const point = id => { if (id === 'giantMouth') return K.mouth; const r = roots[id].position, h = headTop(id) - r.y, d = toward(r, K.mouth); return F.mode === 'crumble' ? [r.x + d.x * .2, r.y + h * .62, r.z + d.z * .2] : [r.x + d.x * .7, r.y + h * .6, r.z + d.z * .7]; };
    const ev = FL.frostCall({word: F.word, to: F.to, at: 0, mode: F.mode, fps: 60}, D), L = ev.letters, last = L[L.length - 1];
    ft = {leave: last.start + .1, mid: .63, impact: (ev.impactFrame ?? 0) / 60, closed: ((ev.blockFrames ?? [0, 0, 0])[2] ?? 0) / 60 + .08, split: (L[Math.min(5, L.length - 1)].break ?? 0) + .02, fall: (last.break ?? 0) + .2}[F.at];
    const bi = P.ice.indexOf(F.to);
    blocks.forEach(b => { b.visible = true; if (b.userData.frostRest) b.scale.y = b.userData.frostRest; });
    frost = FL.createFrost({scene, D, font, style: D.chosen, events: [ev], fps: 60, resolve: {point, block: id => (bi >= 0 ? blocks[bi] : null), blink: () => {}, hero: id => { const r = roots[id].position; return [r.x, r.y, r.z]; }}});
    info.frost = {word: F.word, mode: F.mode, at: F.at, t: +ft.toFixed(3)}; }
  const apply = () => { if (!ov) return; camera.position.set(...ov.position); camera.up.set(...(ov.up ?? [0, 1, 0])); camera.lookAt(new T.Vector3(...ov.target)); camera.fov = ov.fov; camera.aspect = W / H; };
  const P0 = camera.updateProjectionMatrix; camera.updateProjectionMatrix = function () { apply(); P0.call(this); };
  const lu = look.update; look.update = function (...a) { const r = lu.apply(this, a); if (ov) { apply(); P0.call(camera); camera.updateMatrixWorld(true); } frost?.update(ft, camera, H); return r; };
  try { E.renderFrame(P.frame, W, H); } finally { camera.updateProjectionMatrix = P0; look.update = lu; }
  if (!info.cam) info.cam = P.cam.giant === 'frameC' ? {giant: 'frameC (shot C)'} : {tpl: E.tpl?.state?.last ?? null};
  return {...info, png: renderer.domElement.toDataURL('image/png')};
}
