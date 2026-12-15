// engine/fixtures/lastfloor/cast.js — THE LAST FLOOR CAST look-dev (driven by scripts/v2/lf-cast.js). Built on the sea-rope cast fixture (engine/fixtures/cast/cast.js on
// claude/gallant-ptolemy-j8rs30): the SAME character path the episode uses = engine/cast5.js buildCastActor, STRICT (a missing asset throws AssetMissing naming its ids,
// never a default body), the Face Pack as the face set (D11), the hero = cast/hero-beanie.json through heroCastEntry (same hair + Red Bear Beanie + hat fit).
// Light: a soft sky + one sun key, AgX (lookv3 GRADE_GLSL), as the sea-rope cast turntable (look-dev only; the episode lights them with its one HDRI + sun).
// window.__lfcast:
//   await show(list)            list = [{entry, name, x}] → builds every actor (strict), places it at x (front = +z, faces the camera); returns the build reports
//   png(mode, i, w, h)          mode 'group' (everyone full body, front) | 'body' (actor i full body) | 'body34' (CAST 4: actor i full body, 3/4 view 35°) | 'bust' (actor i head + chest, front; CAST 2 scarf strip) | 'face' (actor i head close-up, 12° off front) → PNG data URL
//   audit(i)                    character-surface audit + face visibility of actor i (engine/cast5.js auditCast) + its height
//   visibility(i, listed)       CAST 3 gate: every listed hair / hat / extra / scarf draws pixels in its region (mask render) → {items, pass, fails}
//   itemColour(i, role)         CAST 4: the listed hair / hat of actor i, its own visible pixels in the lit face CU: red share + mean colour (Dad's hat: no red; Mom's hair: ash-grey)
//   colourStats(i)              actor i alone on flat grey, front: figure pixels, strong-red share (hue ≤ 20° or ≥ 340°, S > .3, .2 < L < .85: calibrated so the hero's red beanie counts after AgX), mean hue / sat / light
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {GRADE_GLSL} from '../../lookv3.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6} from '../../../avatar-style/faces6.js';
import {loadItem} from '../../roblox.js';
import {buildCastActor, auditCast} from '../../cast5.js';

const base = new URL('../../../', import.meta.url), q = new URLSearchParams(location.search);
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, .1, 200), pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .4;
const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256; { const g = sky.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#6fa6e8'); gr.addColorStop(.6, '#a9cdf2'); gr.addColorStop(1, '#dfe9f3'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); }
const skyT = new T.CanvasTexture(sky); skyT.colorSpace = T.SRGBColorSpace; scene.background = skyT; scene.add(new T.HemisphereLight('#e4f0ff', '#c4b2a3', 1.4));
const sun = new T.DirectionalLight('#fff3e2', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -.0004; sun.shadow.normalBias = .01; scene.add(sun, sun.target);
const floor = new T.Mesh(new T.CircleGeometry(40, 48), new T.MeshStandardMaterial({color: '#b9b6a2', roughness: .9})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const composer = new EffectComposer(renderer), rp = new RenderPass(scene, camera), grade = new ShaderPass({uniforms: {tDiffuse: {value: null}, uExp: {value: Number(q.get('exp') ?? 1.1)}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uExp; varying vec2 vUv;\n${GRADE_GLSL}\nvoid main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * uExp; gl_FragColor = vec4(toSRGB(agxTM(c)), 1.); }`}); composer.addPass(rp); composer.addPass(grade);

setFaceSet6('classic'); setDashBrows6(true);
let FP = null; try { FP = await (await import('../../facepack.js')).loadFacePack(base); } catch (e) { FP = {error: String(e), names: [], loaded: 0}; }
let cast = [];   // [{a, rep, x, scale}]
async function show(list) {
  for (const c of cast) scene.remove(c.a.root); cast = [];
  const reps = [];
  for (const {entry, name = 'cast', x = 0} of list) {
    const r = await buildCastActor(T, base, entry, {name, loadItem, strict: true, pack: FP});   // throws AssetMissing (naming the ids) on any missing part
    applyPoseSample(r.a, samplePose('idle', 0), {position: [x, 0, 0], yaw: 0}); scene.add(r.a.root); r.a.root.updateMatrixWorld(true);
    cast.push({a: r.a, rep: r.rep, x, scale: entry.preset?.scale ?? 1}); reps.push(r.rep);
  }
  await mapsReady();   // CAST 3 fix (run 49449602098): never shoot before every texture has arrived
  return reps;
}
// CAST 3 (run 49449602098: Mom / Dad / the 13-year-old came out BALD in the first pair tile, hats missing, while the face CU and the gate, taken later, showed them):
// Roblox hair / hat maps load asynchronously (engine/roblox.js robloxTexture → TextureLoader) and their materials use alphaTest .5, so until a first-time map arrives
// the empty texture's alpha 0 discards the whole item. Wait for every map of every built actor; one that never loads is a hard FAIL naming its source (LESSONS 4).
async function mapsReady(timeoutMs = 30000) {
  const pending = () => { const l = []; for (const c of cast) c.a.root.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { const t = m?.map; if (t && !(t.image && (t.image.width ?? 0) > 0)) l.push(t.userData?.src ?? t.uuid); } }); return [...new Set(l)]; };
  const t0 = performance.now(); let p = pending();
  while (p.length && performance.now() - t0 < timeoutMs) { await new Promise(r => setTimeout(r, 50)); p = pending(); }
  if (p.length) throw Error('asset_loaded FAIL: texture never loaded: ' + p.join(', '));
  for (const c of cast) c.a.root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.map) m.map.needsUpdate = true; });
}
function frameBox(B, w, h, pad = 1.05) {   // fit a box from the front (yaw 0), a little above eye level
  const c = B.getCenter(new T.Vector3()), s = B.getSize(new T.Vector3()), f = camera.fov * Math.PI / 180, asp = w / h;
  const dV = (s.y * pad / 2) / Math.tan(f / 2), dH = (s.x * pad / 2) / (Math.tan(f / 2) * asp), d = Math.max(dV, dH) + s.z / 2;
  camera.position.set(c.x, c.y + .6, c.z + d); camera.lookAt(c); return c;
}
function place(mode, i, w, h) {
  if (renderer.domElement.width !== w || renderer.domElement.height !== h) { renderer.setSize(w, h, false); composer.setSize(w, h); }
  camera.aspect = w / h; camera.fov = 28; camera.updateProjectionMatrix(); let tgt;
  if (mode === 'face') { const c = cast[i], hy = (4.6 + .05) * c.scale, a = 12 * Math.PI / 180, d = 7.4 * c.scale; tgt = new T.Vector3(c.x, hy + .1 * c.scale, 0);
    camera.position.set(c.x + Math.sin(a) * d, hy + .25 * c.scale, Math.cos(a) * d); camera.lookAt(tgt); }
  else if (mode === 'bust') { const B = new T.Box3().expandByObject(cast[i].a.root), y0 = B.min.y + (B.max.y - B.min.y) * .42; B.min.y = y0; tgt = frameBox(B, w, h, 1.12); }   // CAST 2: head + chest (the scarf strip)
  else { const B = new T.Box3(); (mode === 'body' ? [cast[i]] : cast).forEach(c => B.expandByObject(c.a.root)); tgt = frameBox(B, w, h); }
  if (mode === 'body34') { const B = new T.Box3().expandByObject(cast[i].a.root), c = B.getCenter(new T.Vector3()), r = B.getSize(new T.Vector3()); r.x = r.z = Math.max(r.x, r.z); B.setFromCenterAndSize(c, r);   // CAST 4: 3/4 full body (35° to the actor's left, its right side lit)
    tgt = frameBox(B, w, h, 1.08); const a = 35 * Math.PI / 180, dx = camera.position.x - tgt.x, dz = camera.position.z - tgt.z; camera.position.set(tgt.x + dx * Math.cos(a) + dz * Math.sin(a), camera.position.y, tgt.z - dx * Math.sin(a) + dz * Math.cos(a)); camera.lookAt(tgt); }
  camera.updateMatrixWorld();
  const k = new T.Vector3(-3.2, 6, 4.6); sun.position.copy(tgt).add(k.multiplyScalar(2.6)); sun.target.position.copy(tgt); sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, {left: -12, right: 12, top: 12, bottom: -12, near: .5, far: 80}); sun.shadow.camera.updateProjectionMatrix();
}
function png(mode = 'group', i = 0, w = 480, h = 640) {
  const vis = cast.map(c => c.a.root.visible); if (mode === 'body' || mode === 'body34' || mode === 'face' || mode === 'bust') cast.forEach((c, k) => { c.a.root.visible = k === i || mode === 'face'; });
  place(mode, i, w, h); composer.render(); const u = renderer.domElement.toDataURL('image/png'); cast.forEach((c, k) => { c.a.root.visible = vis[k]; }); return u;
}
function audit(i) { const c = cast[i]; return {...auditCast(T, c.a, c.rep), assets: c.rep?.assets ?? null, pack: FP ? {loaded: FP.loaded ?? 0, missing: FP.missing ?? [], error: FP.error ?? null} : null}; }
function colourStats(i, w = 360, h = 640) {
  const bg = new T.Color('#7a7a7a'), old = [scene.background, floor.visible, cast.map(c => c.a.root.visible)]; scene.background = bg; floor.visible = false; cast.forEach((c, k) => { c.a.root.visible = k === i; });
  place('body', i, w, h); composer.render();
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', {willReadFrequently: true}); g.drawImage(renderer.domElement, 0, 0); const d = g.getImageData(0, 0, w, h).data;
  const bc = [d[0], d[1], d[2]]; /* the background as rendered (tone-mapped) = the top-left pixel */ let n = 0, red = 0, sh = 0, ss = 0, sl = 0, sx = 0, sy = 0;
  for (let p = 0; p < d.length; p += 4) { const r = d[p], gg = d[p + 1], bb = d[p + 2]; if (Math.abs(r - bc[0]) + Math.abs(gg - bc[1]) + Math.abs(bb - bc[2]) < 18) continue; n++;
    const mx = Math.max(r, gg, bb) / 255, mn = Math.min(r, gg, bb) / 255, l = (mx + mn) / 2, s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
    let hh = 0; if (mx !== mn) { const R = r / 255, G = gg / 255, B = bb / 255, dd = mx - mn; hh = mx === R ? 60 * (((G - B) / dd) % 6) : mx === G ? 60 * ((B - R) / dd + 2) : 60 * ((R - G) / dd + 4); if (hh < 0) hh += 360; }
    if ((hh <= 20 || hh >= 340) && s > .3 && l > .2 && l < .85) red++; ss += s; sl += l; sx += Math.cos(hh * Math.PI / 180) * s; sy += Math.sin(hh * Math.PI / 180) * s; }
  scene.background = old[0]; floor.visible = old[1]; cast.forEach((c, k) => { c.a.root.visible = old[2][k]; });
  return {pixels: n, redShare: +(red / (n || 1)).toFixed(4), meanSat: +(ss / (n || 1)).toFixed(3), meanLight: +(sl / (n || 1)).toFixed(3), hue: +((Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360).toFixed(0)};
}
// CAST 3 VISIBILITY GATE (owner 2026-12-15: Crest b's hair 7193386173 loaded with no error and drew nothing): every listed hair / hat / extra + the scarf of actor i is
// drawn flat white, everything else flat black (the depth test keeps: hair inside the head draws nothing), from the face close-up camera (head items) and the
// bust camera (the scarf). share = item pixels / frame pixels; also inside the item's expected region (the head box, widened 1.6x, up to 1.2 heads above / the torso top).
function maskShare(i, mode, items, region) {
  const w = 300, h = 300, keep = new Map(), white = new T.MeshBasicMaterial({color: '#ffffff'}), black = new T.MeshBasicMaterial({color: '#000000'}), set = new Set(items);
  scene.traverse(o => { if (o.isMesh) { keep.set(o, o.material); o.material = set.has(o) ? white : black; } });
  const old = [scene.background, floor.visible, cast.map(c => c.a.root.visible), scene.environment]; scene.background = new T.Color('#000000'); floor.visible = false; cast.forEach((c, k) => { c.a.root.visible = k === i; });
  place(mode, i, w, h); renderer.render(scene, camera);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', {willReadFrequently: true}); g.drawImage(renderer.domElement, 0, 0); const d = g.getImageData(0, 0, w, h).data;
  // the expected region in screen px (project the region box corners)
  let x0 = w, y0 = h, x1 = 0, y1 = 0; const v = new T.Vector3();
  for (const X of [region.min.x, region.max.x]) for (const Y of [region.min.y, region.max.y]) for (const Z of [region.min.z, region.max.z]) { v.set(X, Y, Z).project(camera); const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
  let n = 0, inR = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (d[(y * w + x) * 4] < 128) continue; n++; if (x >= x0 && x <= x1 && y >= y0 && y <= y1) inR++; }
  for (const [o, m] of keep) o.material = m; scene.background = old[0]; floor.visible = old[1]; cast.forEach((c, k) => { c.a.root.visible = old[2][k]; });
  return {px: n, share: +(n / (w * h)).toFixed(4), inRegion: inR, regionShare: +(inR / Math.max(1, (Math.min(w, x1) - Math.max(0, x0)) * (Math.min(h, y1) - Math.max(0, y0)))).toFixed(4)};
}
const meshesOf = o => { const l = []; o?.traverse?.(x => { if (x.isMesh) l.push(x); }); return l; };
const trisOf = o => { let t = 0; for (const m of meshesOf(o)) t += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; return t; };
function visibility(i, listed = {}) {
  const c = cast[i], a = c.a, ck = a.candKit ?? {}, out = []; a.root.updateMatrixWorld(true);
  const head = a.parts?.head; if (!head) throw Error('visibility: actor has no head part');
  const HB = new T.Box3().setFromObject(head, true), hs = HB.getSize(new T.Vector3()), hc = HB.getCenter(new T.Vector3());
  const headR = new T.Box3(new T.Vector3(hc.x - hs.x * .8, HB.min.y - hs.y * .6, hc.z - hs.z * .8), new T.Vector3(hc.x + hs.x * .8, HB.max.y + hs.y * 1.2, hc.z + hs.z * .8));
  const add = (role, id, obj, mode, region) => { if (!obj) { out.push({role, id: String(id), loaded: false, px: 0, pass: false, why: 'not built (no mesh)'}); return; }
    const r = maskShare(i, mode, meshesOf(obj), region), maps = meshesOf(obj).flatMap(m => [].concat(m.material)).filter(m => m?.map), mapsLoaded = maps.every(m => (m.map.image?.width ?? 0) > 0);
    out.push({role, id: String(id), loaded: true, tris: Math.round(trisOf(obj)), mapsLoaded, ...r, pass: mapsLoaded && r.inRegion > 0 && r.regionShare >= .01}); };   // a map not loaded = not drawn in a shot (alphaTest)
  if (listed.hair) add('hair', listed.hair, ck.hair, 'face', headR);
  if (listed.hat) add('hat', listed.hat, ck.hat, 'face', headR);
  (listed.extras ?? []).forEach((id, k) => add('extra', id, ck.extras?.[k], 'face', headR));
  if (listed.scarf) { const sc = a.attachments?.scarf, TB = new T.Box3().setFromObject(a.parts.torso), ts = TB.getSize(new T.Vector3());
    add('scarf', listed.scarf, sc, 'bust', new T.Box3(new T.Vector3(TB.min.x - ts.x * .1, TB.min.y + ts.y * .3, TB.min.z - ts.z), new T.Vector3(TB.max.x + ts.x * .1, TB.max.y + ts.y * .25, TB.max.z + ts.z))); }
  return {items: out, pass: out.every(x => x.pass), fails: out.filter(x => !x.pass).map(x => `${x.role} ${x.id}`)};
}
// CAST 4 ITEM COLOUR (owner 2026-12-15: Dad's hat must carry NO red): the listed item's own visible pixels (the mask of maskShare, depth-tested) read from the
// normal lit render from the face close-up camera; red share with the colourStats rule (hue <= 20 or >= 340, S > .3, .2 < L < .85) + the mean colour / lightness.
function itemColour(i, role) {
  const c = cast[i], ck = c.a.candKit ?? {}, obj = role === 'hair' ? ck.hair : role === 'hat' ? ck.hat : null; if (!obj) return {role, built: false};
  const w = 300, h = 300, items = new Set(meshesOf(obj)), keep = new Map(), white = new T.MeshBasicMaterial({color: '#ffffff'}), black = new T.MeshBasicMaterial({color: '#000000'});
  const read = () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', {willReadFrequently: true}); g.drawImage(renderer.domElement, 0, 0); return g.getImageData(0, 0, w, h).data; };
  const old = [scene.background, floor.visible, cast.map(x => x.a.root.visible)]; floor.visible = false; cast.forEach((x, k) => { x.a.root.visible = k === i; });
  scene.traverse(o => { if (o.isMesh) { keep.set(o, o.material); o.material = items.has(o) ? white : black; } }); scene.background = new T.Color('#000000'); place('face', i, w, h); renderer.render(scene, camera); const M = read();
  for (const [o, m] of keep) o.material = m; scene.background = new T.Color('#7a7a7a'); place('face', i, w, h); composer.render(); const d = read();
  scene.background = old[0]; floor.visible = old[1]; cast.forEach((x, k) => { x.a.root.visible = old[2][k]; });
  let n = 0, red = 0, sr = 0, sg = 0, sb = 0, sl = 0, ss = 0;
  for (let p = 0; p < d.length; p += 4) { if (M[p] < 128) continue; n++; const r = d[p], gg = d[p + 1], bb = d[p + 2]; sr += r; sg += gg; sb += bb;
    const mx = Math.max(r, gg, bb) / 255, mn = Math.min(r, gg, bb) / 255, l = (mx + mn) / 2, s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); let hh = 0;
    if (mx !== mn) { const R = r / 255, G = gg / 255, B = bb / 255, dd = mx - mn; hh = mx === R ? 60 * (((G - B) / dd) % 6) : mx === G ? 60 * ((B - R) / dd + 2) : 60 * ((R - G) / dd + 4); if (hh < 0) hh += 360; }
    if ((hh <= 20 || hh >= 340) && s > .3 && l > .2 && l < .85) red++; sl += l; ss += s; }
  const hex = v => Math.round(v / (n || 1)).toString(16).padStart(2, '0');
  return {role, built: true, px: n, redShare: +(red / (n || 1)).toFixed(4), mean: '#' + hex(sr) + hex(sg) + hex(sb), meanLight: +(sl / (n || 1)).toFixed(3), meanSat: +(ss / (n || 1)).toFixed(3)};
}
// CAST 3 wardrobe swatch: a garment flat on the template (parts/wardrobe.js layerImage, the pixels the cast wears) → PNG data URL
async function swatch(L) { const W = await import('../../../parts/wardrobe.js'); return W.imageCanvas(W.layerImage(L)).toDataURL('image/png'); }
window.__lfcast = {show, png, audit, colourStats, visibility, itemColour, swatch, pack: FP ? {loaded: FP.loaded ?? 0, names: FP.names ?? [], missing: FP.missing ?? []} : null};
