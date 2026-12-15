// scripts/v2/frost-lookdev.js — B3 FROST LETTERS look-dev renders (no episode render). Frame C = stories/sunset-game/lookdev/frame0.json
// (unchanged) + the Giant built exactly as the SURFACE final (S6) via giant-pose.js build (opt-in want.keep), mouth = poseMouth.
// The letters are parts/frostletters.js (createFrost), posed each frame from a hook after the engine's last pose pass (look.update),
// MILO = kid1 (centre block; the world's own ice block grows), NOBODY = the hero.
//   node scripts/v2/frost-lookdev.js [--out renders/frost] [--only close,row2,row3,row4,guards,mp4]
// Writes PNG tiles + frost.json (times, OCR crops, cap heights, masks) for scripts/v2/frost-sheet.py.
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {build} from './giant-pose.js';
import {allTop, partTop} from './giant-blockout.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/frost'), ONLY = arg('--only', 'close,row2,row3,row4,guards,mp4').split(',');
mkdirSync(`${OUT}/mp4`, {recursive: true});
const J = f => JSON.parse(readFileSync(`stories/sunset-game/blockout/${f}.json`, 'utf8'));
const troupe = JSON.parse(readFileSync('cast/troupe-r6.json', 'utf8'));
// mid-flight = half the word's flight (flight starts when the last letter is out: at + (n-1) x 0.06)
export const MILO_AT = .2, NOBODY_AT = .2, MID = .18 + .45, MIDN = .3 + .45, MP4 = {dur: 4, fps: 60, milo: .2, nobody: 2.0, w: 540, h: 960};

if (import.meta.url === `file://${process.argv[1]}`) {
  const v = J('S6'), prep = {...v, _top: allTop(v), _massTop: Math.max(...v.parts.filter(p => p.mass).map(partTop))};
  const server = await startServer(process.cwd()), browser = await launch(), out = {};
  const save = (name, url) => writeFileSync(`${OUT}/${name}`, Buffer.from(url.split(',')[1], 'base64'));
  try {
    const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error') console.log('page:', m.text().slice(0, 300)); });
    await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent('stories/sunset-game/lookdev/frame0.json')}&aa=1`);
    await page.waitForFunction(() => window.__episode, null, {timeout: 900000});
    const r0 = await page.evaluate(build, {v: prep, face: J(v.face), want: {keep: true}}).catch(e => { throw Error(e.message + '\n' + errs.join('\n')); });
    const kidSlot = troupe[JSON.parse(readFileSync('stories/sunset-game/lookdev/frame0.json', 'utf8')).cast.kid1.troupe] ?? {};
    await page.evaluate(setup, {kid: {skin: kidSlot.skin, browStyle: kidSlot.browStyle ?? null, tier: kidSlot.tier ?? 'hero'}}).catch(e => { throw Error(e.message + '\n' + errs.join('\n')); });
    out.mouth = r0.mouth;
    const R = (o) => page.evaluate(o2 => window.__frost.render(o2), o).catch(e => { throw Error(e.message + '\n' + errs.join('\n')); });
    const keep = (name, r) => { save(name, r.png); delete r.png; for (const k of Object.keys(r)) if (typeof r[k] === 'string' && r[k].startsWith('data:image')) { save(name.replace('.png', `.${k}.png`), r[k]); r[k] = name.replace('.png', `.${k}.png`); } return r; };
    if (ONLY.includes('close')) for (const st of ['L1', 'L2', 'L3']) { out['close' + st] = keep(`close-${st}.png`, await R({style: st, events: [['MILO', 'kid1', MILO_AT, 'hit']], t: MILO_AT + MID, w: 520, h: 520, cam: 'close', ocr: true})); console.log('close', st); }
    if (ONLY.includes('row2')) { out.row2 = {}; for (const [k, t] of Object.entries({spill: MILO_AT + .12, arc1: MILO_AT + .45, arc2: MILO_AT + MID, approach: MILO_AT + .96, hit: MILO_AT + 1.12, closed: MILO_AT + 1.3})) {
      out.row2[k] = keep(`row2-${k}.png`, await R({events: [['MILO', 'kid1', MILO_AT, 'hit']], t, w: 390, h: 693, ocr: k === 'arc2'})); console.log('row2', k, JSON.stringify(out.row2[k].ocr ?? '')); } }
    if (ONLY.includes('row3')) { out.row3 = {}; const ev = await page.evaluate(a => window.__frost.call(...a), ['MILO', 'kid1', MILO_AT, 'hit']);
      const fr = {snap1: ev.blockFrames[0], snap2: ev.blockFrames[1], snap3: ev.blockFrames[2], impact: ev.impactFrame, blink: Math.round(ev.blink[0] * 60) + 1};
      for (const [k, f] of Object.entries(fr)) { out.row3[k] = keep(`row3-${k}.png`, await R({events: [['MILO', 'kid1', MILO_AT, 'hit']], t: f / 60, w: 320, h: 400, cam: 'kid'})); out.row3[k].frame = f; console.log('row3', k, f); } out.row3.ev = ev; }
    if (ONLY.includes('row4')) { out.row4 = {}; const ev = await page.evaluate(a => window.__frost.call(...a), ['NOBODY', 'hero', NOBODY_AT, 'crumble']); out.row4.ev = ev;
      const ts = {crack: ev.letters[2].crack + .05, split: ev.letters[5].break + .02, fall1: ev.letters[5].break + .2, fall2: ev.letters[5].break + .42, settled: ev.letters[5].break + .66};
      for (const [k, t] of Object.entries(ts)) { out.row4[k] = keep(`row4-${k}.png`, await R({events: [['NOBODY', 'hero', NOBODY_AT, 'crumble']], t, w: 390, h: 693, untouched: true})); console.log('row4', k, JSON.stringify(out.row4[k].hero ?? '')); } }
    if (ONLY.includes('guards')) { out.guards = {};
      out.guards.miloMid = keep('guard-milo-390.png', await R({events: [['MILO', 'kid1', MILO_AT, 'hit']], t: MILO_AT + MID, w: 390, h: 693, ocr: true}));
      out.guards.nobodyMid = keep('guard-nobody-390.png', await R({events: [['NOBODY', 'hero', NOBODY_AT, 'crumble']], t: NOBODY_AT + MIDN, w: 390, h: 693, ocr: true}));
      out.guards.miloBright = keep('guard-milo-1080.png', await R({events: [['MILO', 'kid1', MILO_AT, 'hit']], t: MILO_AT + MID, w: 1080, h: 1920, masks: true}));
      out.guards.nobodyBright = keep('guard-nobody-1080.png', await R({events: [['NOBODY', 'hero', NOBODY_AT, 'crumble']], t: NOBODY_AT + MIDN, w: 1080, h: 1920, masks: true}));
      const ev = await page.evaluate(a => window.__frost.call(...a), ['MILO', 'kid1', MILO_AT, 'hit']); out.guards.timing = {ev, flashSeen: []};
      for (let f = ev.impactFrame - 2; f <= ev.impactFrame + 2; f++) { const r = await R({events: [['MILO', 'kid1', MILO_AT, 'hit']], t: f / 60, w: 216, h: 384, noPng: true}); out.guards.timing.flashSeen.push([f, r.flash]); }
      console.log('guards', JSON.stringify(out.guards.timing.flashSeen)); }
    if (ONLY.includes('mp4')) { const n = Math.round(MP4.dur * MP4.fps); out.mp4 = {frames: n};
      for (let f = 0; f < n; f++) { const r = await R({events: [['MILO', 'kid1', MP4.milo, 'hit'], ['NOBODY', 'hero', MP4.nobody, 'crumble']], t: f / MP4.fps, w: MP4.w, h: MP4.h}); save(`mp4/f${String(f).padStart(4, '0')}.png`, r.png); if (f % 30 === 0) console.log('mp4', f); } }
  } finally { await browser.close(); await server.close(); }
  const prev = (() => { try { return JSON.parse(readFileSync(`${OUT}/frost.json`, 'utf8')); } catch { return {}; } })();
  writeFileSync(`${OUT}/frost.json`, JSON.stringify({...prev, ...out}, null, 1));
}

// ---- runs in the page (frame C loaded, the Giant kept): window.__frost.render({style, events, t, w, h, cam, ocr, masks})
export async function setup({kid}) {
  const E = window.__episode, {scene, renderer, camera, look} = E.debug, T = await import('three'), FL = await import('/parts/frostletters.js'), F6 = await import('/avatar-style/faces6.js');
  const K = window.__giantKeep, base = new URL('/', location.href), {D, font} = await FL.preloadFrost(base), FRAME = 12;
  K.eyeM.uniforms.uC.value.setRGB(...K.tint.map(x => x * K.gain * K.gainC), T.LinearSRGBColorSpace);   // frame C: the eyes as giant-pose renders C
  const roots = E.castRoots(), blocks = window.__sunset.blocks, blockOf = {kid0: 0, kid1: 1, kid2: 2};
  const headTop = id => new T.Box3().setFromObject(roots[id]).max.y;
  // the target: the kid's back (chest height, 0.6 studs behind the torso, toward the Giant); the hero's chest
  const toward = (p, q) => { const d = new T.Vector3(q[0] - p.x, 0, q[2] - p.z).normalize(); return d; };
  const point = id => { if (id === 'giantMouth') return K.mouth; const r = roots[id].position, h = headTop(id) - r.y, d = toward(r, K.mouth);
    return id === 'hero' ? [r.x + d.x * .2, r.y + h * .62, r.z + d.z * .2] : [r.x + d.x * .7, r.y + h * .6, r.z + d.z * .7]; };
  const decal = id => { let m = null; roots[id].traverse(o => { if (o.name === 'face_decal') m = o; }); return m; };
  const blinkSt = {};
  const blink = (id, on) => { const m = decal(id); if (!m) throw Error('no face decal on ' + id); const s = blinkSt[id] ??= {mat: null};
    if (on) { s.mat ??= m.material; const y = m.position.y; F6.setFace6({faceLayer: m, tier: kid.tier, skin: kid.skin, browStyle: kid.browStyle}, 'shock', {blink: true}); m.position.y = y; }
    else if (s.mat) { m.material = s.mat; s.mat = null; } };
  let hook = null; const lu = look.update.bind(look); look.update = (...a) => { const r = lu(...a); hook?.(); return r; };
  let cur = null; const W = {style: null, key: null};
  const call = (word, to, at, mode) => FL.frostCall({word, to, at, mode, fps: 60}, D);
  const camC = () => { E.renderFrame(FRAME, 270, 480); return {p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov}; };
  const C0 = camC();
  // MILO's own block starts open (hidden) and is grown by the kit; the hero has none
  const v3 = new T.Vector3();
  const proj = (p, w, h) => { v3.set(...p).project(camera); return [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h, v3.z]; };
  function closeCam(kind, st, t) {   // row 1: the word mid-flight, 3/4 (20° off the letters' facing); row 3: kid1 close-up, front 3/4
    if (kind === 'close') { const ls = st.letters.filter(l => l.on && l.word === 'MILO'), c = ls.reduce((a, l) => a.add(new T.Vector3(...l.pos)), new T.Vector3()).multiplyScalar(1 / ls.length);
      const dir = C0.p.clone().sub(c).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), 20 * Math.PI / 180), wide = D.layout.cap * 4 * .82 + D.layout.cap * .3;
      const d = wide / .78 / (2 * Math.tan(15 * Math.PI / 180)); camera.position.copy(c).addScaledVector(dir, d); camera.fov = 30; camera.up.set(0, 1, 0); camera.lookAt(c); }
    else { const r = roots.kid1.position, h = headTop('kid1') - r.y, dir = new T.Vector3(C0.p.x - r.x, 0, C0.p.z - r.z).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), -12 * Math.PI / 180);
      const c = new T.Vector3(r.x, r.y + h * .55, r.z); camera.position.copy(c).addScaledVector(dir, 11).add(new T.Vector3(0, .6, 0)); camera.fov = 38; camera.up.set(0, 1, 0); camera.lookAt(c); }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); }
  function pass(w, h, sel) {   // id mask: 'w' white, 'k' black (occluder), else hidden; returns Uint8 0/1 (top row first)
    const rtg = new T.WebGLRenderTarget(w, h), px = new Uint8Array(w * h * 4), white = new T.MeshBasicMaterial({color: '#fff'}), black = new T.MeshBasicMaterial({color: '#000'}), wp = new T.PointsMaterial({color: '#fff', size: 3, sizeAttenuation: false}), saved = [];
    scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; saved.push([o, o.material, o.visible]); if (!o.visible) return; const k = sel(o);
      if (k === 'w') o.material = o.isPoints ? o.material : white; else if (k === 'k') o.material = black; else o.visible = false; });
    const bg = scene.background, fog = scene.fog; scene.background = new T.Color('#000'); scene.fog = null; renderer.setRenderTarget(rtg); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rtg, 0, 0, w, h, px); renderer.setRenderTarget(null);
    scene.background = bg; scene.fog = fog; for (const [o, m, vv] of saved) { o.material = m; o.visible = vv; } rtg.dispose();
    const o2 = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o2[y * w + x] = px[((h - 1 - y) * w + x) * 4] > 60 ? 1 : 0; return o2; }
  const toPng = (m, w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'), id = cx.createImageData(w, h); for (let i = 0; i < w * h; i++) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = m[i] * 255; id.data[i * 4 + 3] = 255; } cx.putImageData(id, 0, 0); return cv.toDataURL('image/png'); };
  const under = (o, f) => { for (let p = o; p; p = p.parent) if (f(p)) return true; return false; };
  window.__frost = {D, call, render({style = D.chosen, events, t, w, h, cam = null, ocr = false, masks = false, noPng = false, untouched = false}) {
    const key = JSON.stringify([style, events]);
    if (W.key !== key) { cur?.dispose(); blocks.forEach(b => { b.visible = true; if (b.userData.frostRest) b.scale.y = b.userData.frostRest; });
      const evs = events.map(e => call(...e)); cur = FL.createFrost({scene, D, font, style, events: evs, fps: 60, resolve: {point, block: id => blocks[blockOf[id]] ?? null, blink, hero: id => { const r = roots[id].position; return [r.x, r.y, r.z]; }}}); W.key = key; cur.evs = evs; }
    let st = null;
    hook = () => { camera.position.copy(C0.p); camera.quaternion.copy(C0.q); camera.fov = C0.fov; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
      st = cur.update(t, camera, h);   // the letters face camera C (and the word axis comes from C)
      if (cam) { closeCam(cam, st, t); st = cur.update(t, camera, h, {faceFrom: C0.p}); } };
    E.renderFrame(FRAME, w, h); hook = null;
    const res = {t, flash: st.flash, blink: !!st.blink}; if (!noPng) res.png = renderer.domElement.toDataURL('image/png');
    scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    // per-letter screen boxes + cap height (px) at this size, word box
    const isL = o => under(o, p => p.name?.startsWith?.('frostLetter:'));
    res.letters = []; for (const it of cur.items) it.w.letters.forEach((L, i) => { if (!L.visible) return; const a = proj(L.localToWorld(new T.Vector3(0, -it.w.cap / 2, 0)).toArray(), w, h), b = proj(L.localToWorld(new T.Vector3(0, it.w.cap / 2, 0)).toArray(), w, h);
      const bb = new T.Box3().setFromObject(L), cs = []; for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) cs.push(proj([x, y, z], w, h));
      const n = new T.Vector3(0, 0, 1).applyQuaternion(L.getWorldQuaternion(new T.Quaternion())), toC = C0.p.clone().sub(L.getWorldPosition(new T.Vector3())).normalize();
      res.letters.push({word: it.ev.word, i, ch: it.ev.word[i], capPx: +Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1), box: [Math.min(...cs.map(c => c[0])), Math.min(...cs.map(c => c[1])), Math.max(...cs.map(c => c[0])), Math.max(...cs.map(c => c[1]))].map(x => +x.toFixed(1)), faceDeg: +(Math.acos(Math.min(1, n.dot(toC))) * 180 / Math.PI).toFixed(1)}); });
    if (untouched) { const hr = roots.hero.position, top = new T.Box3().setFromObject(roots.hero).max.y; let minD = Infinity, n = 0, p = new T.Vector3(); const m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3();
      const chk = () => { if (p.y > top + .5) return; minD = Math.min(minD, Math.hypot(p.x - hr.x, p.z - hr.z)); n++; };   // horizontal distance to the hero's axis, for debris below his head top
      for (const it of cur.items) { if (!it.chunks) continue; for (let k = 0; k < it.chunks.count; k++) { it.chunks.getMatrixAt(k, m4); m4.decompose(p, q, s); if (s.x < 1e-3) continue; chk(); }
        const P = it.flakes.geometry.attributes.position.array, A = it.flakes.geometry.attributes.alpha.array; for (let k = 0; k < A.length; k++) { if (A[k] < .01) continue; p.set(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); chk(); } }
      res.hero = {minAxisDist: n ? +minD.toFixed(2) : null, near: n}; }
    if (masks) { const isEye = o => o.name === 'giantEye', occ = o => !(o.isPoints || o.isLine || o.isSprite || o.material?.transparent);
      res.letterMask = toPng(pass(w, h, o => isL(o) && o.isMesh ? 'w' : occ(o) ? 'k' : null), w, h); res.eyeMask = toPng(pass(w, h, o => isEye(o) ? 'w' : occ(o) ? 'k' : null), w, h); }
    if (ocr) res.ocrBox = res.letters.length ? [Math.min(...res.letters.map(l => l.box[0])), Math.min(...res.letters.map(l => l.box[1])), Math.max(...res.letters.map(l => l.box[2])), Math.max(...res.letters.map(l => l.box[3]))] : null;
    return res; }};
}
