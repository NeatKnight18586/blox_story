// engine/fixtures/greek2/greek2.js — GREEK-2 stage: real imported assets only (LESSONS 5), look5 light = ONE CC0 pure-sky HDRI (environment + drawn sky) + ONE sun at the HDRI's own sun direction + ONE exposure
// (tod.json preset `use`, LESSONS 8); no per-shot gains. Same actor code path as the cast fixture (store6 + r6genuine); creatures / props / sets = the roblox prop digest AS-IS (engine/roblox.js robloxProp).
// window.__g: async build(spec) -> report;  shot(cam, w, h) -> {png, gate};  pick(cands, w, h, o) -> best gated shot;  info()
//   spec = {hero: entry, items: [{key, kind: 'actor'|'prop', entry | id, statue?, height?}], mode: 'pair' | 'set'}
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GRADE_GLSL} from '../../lookv3.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6} from '../../../avatar-style/faces6.js';
import {loadItem, robloxProp} from '../../roblox.js';
import {buildStoreCastActor} from '../../store6.js';
import {paintActor, CREW} from '../../paint5.js';

const base = new URL('../../../', import.meta.url), q = new URLSearchParams(location.search);
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .1, 4000), errors = [];
const TOD = await (await fetch(new URL('engine/fixtures/fleet/tod.json', base))).json(), PRE = TOD.presets[q.get('tod') ?? TOD.use], EXPO = PRE.exposure ?? 1;
// ---- ONE HDRI (environment + sky) + ONE sun ------------------------------------------------------------------------------------------------------------------------
const ENV = {sunU: 0, sunEl: 30, sunColor: '#fff3e2', info: null};
{ const man = await fetch(new URL('renders/cache/assets/manifest.json', base)).then(r => (r.ok ? r.json() : null)).catch(() => null), h = man?.hdri?.[PRE.slot];
  if (!h) errors.push('no HDRI in the CC0 cache for slot ' + PRE.slot); else {
    const {HDRLoader} = await import('three/addons/loaders/HDRLoader.js'), tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL(`renders/cache/assets/${h.id}/${h.file}`, base).href);
    const im = tx.image, w = im.width, hh = im.height, ch = im.data.length / (w * hh), D = im.data, f = v => T.DataUtils.fromHalfFloat(v); let best = -1, bx = 0, by = 0;
    for (let y = 0; y < hh; y++) { const el = (.5 - (y + .5) / hh) * Math.PI; if (Math.abs(el) > 1.4) continue; for (let x = 0; x < w; x++) { const o = (y * w + x) * ch, l = f(D[o]) + f(D[o + 1]) + f(D[o + 2]); if (l > best) { best = l; bx = x; by = y; } } }
    const sun = [0, 0, 0]; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = Math.min(hh - 1, Math.max(0, by + dy)), xx = (bx + dx + w) % w, o = (yy * w + xx) * ch; for (let c = 0; c < 3; c++) sun[c] += f(D[o + c]); }
    const mx = Math.max(...sun, 1e-6); ENV.sunColor = '#' + new T.Color().setRGB(...sun.map(v => Math.min(1, v / mx)), T.LinearSRGBColorSpace).getHexString(); ENV.sunU = (bx + .5) / w; ENV.sunEl = Math.max(8, (.5 - (by + .5) / hh) * 180);
    // clamp the sun disc out of the environment (counted once: the directional light), then PMREM
    const out = new Uint16Array(D.length), cl = T.DataUtils.toHalfFloat(12); for (let i = 0; i < D.length; i++) out[i] = (i % ch) < 3 && f(D[i]) > 12 ? cl : D[i];
    const dt = new T.DataTexture(out, w, hh, tx.format, tx.type); dt.colorSpace = T.LinearSRGBColorSpace; dt.flipY = tx.flipY; dt.minFilter = dt.magFilter = T.LinearFilter; dt.generateMipmaps = false; dt.needsUpdate = true;
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(dt).texture; dt.mapping = T.EquirectangularReflectionMapping; scene.background = dt; scene.environmentIntensity = 1; scene.backgroundIntensity = 1;
    ENV.info = {slot: PRE.slot, id: h.id, file: h.file, w, h: hh, sunU: +ENV.sunU.toFixed(3), sunEl: +ENV.sunEl.toFixed(1), exposure: EXPO}; } }
// HDRI azimuth of the sun in world space: equirect u -> azimuth (three: u = atan2(dir.z, dir.x)/2pi + .5)
const sunAz = (ENV.sunU - .5) * 2 * Math.PI, sunDir = new T.Vector3(Math.cos(sunAz) * Math.cos(ENV.sunEl * Math.PI / 180), Math.sin(ENV.sunEl * Math.PI / 180), Math.sin(sunAz) * Math.cos(ENV.sunEl * Math.PI / 180));
const sun = new T.DirectionalLight(ENV.sunColor, 2.4); sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sun.shadow.radius = 3; scene.add(sun, sun.target);
const ground = new T.Mesh(new T.CircleGeometry(1500, 64), new T.MeshStandardMaterial({color: '#bdb5a5', roughness: .92})); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.userData.tag = 'ground'; scene.add(ground);
const composer = new EffectComposer(renderer), rp = new RenderPass(scene, camera), grade = new ShaderPass({uniforms: {tDiffuse: {value: null}, uExp: {value: EXPO}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uExp; varying vec2 vUv;\n${GRADE_GLSL}\nvoid main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * uExp; gl_FragColor = vec4(toSRGB(agxTM(c)), 1.); }`}); composer.addPass(rp); composer.addPass(grade);
setFaceSet6('classic'); setDashBrows6(true);
let FP = null; if (q.get('pack') !== '0') { try { FP = await (await import('../../facepack.js')).loadFacePack(base); } catch (e) { FP = {error: String(e)}; errors.push('face pack: ' + e); } }

// ---- build -----------------------------------------------------------------------------------------------------------------------------------------------------------------
const stage = new T.Group(); scene.add(stage); const actors = new Map(), cur = {mode: 'pair', heroSpot: null, setBox: null};
const STONE = new T.MeshStandardMaterial({color: '#b9b6ae', roughness: .86, metalness: 0}); STONE.name = 'marble-statue';
function mergeByMaterial(root) {   // 30k+ parts -> one mesh per material (as-is geometry, one draw call per material)
  root.updateMatrixWorld(true); const by = new Map(), drop = [];
  root.traverse(o => { if (!o.isMesh) return; let g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals(); if (g.index) g = g.toNonIndexed?.() ?? g; (by.get(o.material) ?? by.set(o.material, []).get(o.material)).push(g); drop.push(o); });
  for (const o of drop) o.parent?.remove(o); let n = 0;
  for (const [mat, gs] of by) { const m = new T.Mesh(mergeGeometries(gs.map(g => (g.index ? g.toNonIndexed() : g)), false), mat); m.castShadow = m.receiveShadow = true; root.add(m); n += gs.length; }
  return n;
}
// GREEK-3 (opt-in per item): `hairCheck` = measure the hair on the head (width vs head width <= 2.2x, no gap / float) and scale an over-wide wig down about the head centre; `hideRe` = remove the prop parts whose name matches (the minotaur's axe),
// every name reported so a miss is read from shard.json; `longest` = the prop's longest side in studs (the pet at cat size)
function hairReport(a, root, errors, key) {
  const ck = a.candKit, hair = ck?.hair; if (!hair) { errors.push(key + ': hair mesh missing (hard FAIL)'); return {error: 'no hair mesh'}; }
  root.updateMatrixWorld(true); const head = new T.Box3().setFromObject(a.parts.head ?? a.pivots.head), hs = head.getSize(new T.Vector3()), box = () => new T.Box3().setFromObject(hair), sz = () => box().getSize(new T.Vector3());
  const before = sz(), ratio0 = before.x / hs.x; let scaled = 1; if (ratio0 > 2.2) { scaled = 2.2 / ratio0 * .98; hair.scale.multiplyScalar(scaled); hair.updateMatrix(); root.updateMatrixWorld(true); }
  const hb = box(), s2 = hb.getSize(new T.Vector3()), hc = head.getCenter(new T.Vector3()), hcen = hb.getCenter(new T.Vector3());
  const rep = {headW: +hs.x.toFixed(2), headH: +hs.y.toFixed(2), hairW: +s2.x.toFixed(2), hairD: +s2.z.toFixed(2), hairH: +s2.y.toFixed(2), widthRatio: +(s2.x / hs.x).toFixed(2), widthBefore: +ratio0.toFixed(2), scaledBy: +scaled.toFixed(3),
    bottomBelowHeadTop: +(head.max.y - hb.min.y).toFixed(2), centreOffsetX: +(hcen.x - hc.x).toFixed(2), centreOffsetZ: +(hcen.z - hc.z).toFixed(2), tris: hair.geometry.index ? hair.geometry.index.count / 3 : hair.geometry.attributes.position.count / 3};
  rep.onHead = rep.bottomBelowHeadTop >= hs.y * .25 && Math.abs(rep.centreOffsetX) <= hs.x * .6 && Math.abs(rep.centreOffsetZ) <= hs.x * .8; rep.widthOk = rep.widthRatio <= 2.2; if (!rep.onHead) errors.push(key + ': hair not seated on the head ' + JSON.stringify(rep)); if (!rep.widthOk) errors.push(key + ': hair wider than 2.2x head ' + rep.widthRatio); return rep; }
// the minotaur's parts are all named Part / Handle / Union (run 1 partNames), so the axe is found by NAME first, then by COLOUR + POSITION: an untextured, nearly grey (cool metal) part below 80 % of the height
// (the horn tips are grey too, up high); every hidden / kept grey part and the colour census are reported so the choice can be read from shard.json
function hideParts(obj, re, repAll, key, grey = false) {
  obj.updateMatrixWorld(true); const B0 = new T.Box3().setFromObject(obj), H = B0.max.y - B0.min.y, names = {}, census = {}, drop = [], why = {};
  obj.traverse(o => { if (!o.isMesh) return; const n = o.name || 'part'; names[n] = (names[n] ?? 0) + 1; const c = o.material?.color, map = o.material?.map, b = new T.Box3().setFromObject(o), cy = (b.min.y + b.max.y) / 2 - B0.min.y, hex = c ? '#' + c.getHexString() : 'none';
    const mx = c ? Math.max(c.r, c.g, c.b) : 0, spread = c && mx > 1e-4 ? (mx - Math.min(c.r, c.g, c.b)) / mx : 1, isGrey = !!c && !map && spread < .3; census[hex + (map ? ' map' : '') + (isGrey ? ' grey' : '')] = (census[hex + (map ? ' map' : '') + (isGrey ? ' grey' : '')] ?? 0) + 1;
    if (re.test(n)) { drop.push(o); why[o.uuid] = 'name'; } else if (grey && isGrey && cy < .8 * H) { drop.push(o); why[o.uuid] = 'grey ' + hex + ' y' + (cy / H).toFixed(2); } });
  const total = Object.values(names).reduce((a, b) => a + b, 0); for (const o of drop) o.parent?.remove(o);
  (repAll.partNames ??= {})[key] = {names: Object.entries(names).sort((x, y) => y[1] - x[1]).slice(0, 40), census: Object.entries(census).sort((x, y) => y[1] - x[1]).slice(0, 24), hidden: drop.length, of: total, why: Object.values(why).slice(0, 40)};
  if (!drop.length) repAll.errors.push(key + ': no part matched (axe not identified, see partNames)'); else if (drop.length > .35 * total) repAll.errors.push(key + `: ${drop.length} of ${total} parts hidden (> 35 %), the rule is too wide`);
  obj.updateMatrixWorld(true); const b = new T.Box3().setFromObject(obj), c = b.getCenter(new T.Vector3()); obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b.min.y; obj.userData.size = b.getSize(new T.Vector3()).toArray();
  return drop.length; }
async function build(spec) {
  stage.rotation.y = 0; for (const c of [...stage.children]) stage.remove(c); cur.mode = spec.mode; cur.heroSpot = null; const rep = {items: {}, errors: []};
  const actor = async (key, entry, name) => { if (!actors.has(key)) { try { const r = await buildStoreCastActor(T, base, entry, {name, loadItem, strict: true, pack: FP}); if (entry.hero && entry.preset?.paint === 'crew') paintActor(T, r.a.root, null, CREW);   /* the hero's flat paint outfit (cream crewneck, forest pants), as cand_beanie */ applyPoseSample(r.a, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0}); actors.set(key, r); } catch (e) { return {error: String(e.message ?? e).slice(0, 400)}; } }
    const r = actors.get(key); r.a.root.position.set(0, 0, 0); r.a.root.rotation.set(0, 0, 0); r.a.root.updateMatrixWorld(true); return {a: r.a, rep: r.rep, root: r.a.root}; };
  const hero = spec.hero ? await actor('HERO', spec.hero, 'hero') : null; if (hero?.error) rep.errors.push('HERO: ' + hero.error);
  const things = [];
  for (const it of spec.items) { let obj = null, r = {};
    if (it.kind === 'actor') { const x = await actor(it.key, it.entry, it.key); if (x.error) { rep.items[it.key] = {error: x.error}; rep.errors.push(it.key + ': ' + x.error); continue; } obj = x.root; r = {rep: {assets: x.rep.assets ?? null, r6: x.rep.r6 ?? null, weapons: x.rep.weapons ?? [], bodyAcc: x.rep.bodyAcc ?? [], head: x.rep.head?.hatFit ?? null, hair: it.hairCheck ? hairReport(x.a, x.root, rep.errors, it.key) : undefined}}; }
    else { const d = await loadItem(base, it.id); if (!d?.ok || !d.meshes?.length) { rep.items[it.key] = {error: `prop ${it.id} not in the cache (hard FAIL, LESSONS 4)`}; rep.errors.push(`prop ${it.id} missing`); continue; }
      obj = robloxProp(T, base, d, {height: it.height ?? null}); if (it.hideRe) r.hidden = hideParts(obj, new RegExp(it.hideRe, 'i'), rep, it.key, it.hideGrey); if (it.longest) { const m0 = Math.max(...obj.userData.size); obj.scale.setScalar(it.longest / m0); obj.userData.size = obj.userData.size.map(v => v * it.longest / m0); } const merged = it.merge ? mergeByMaterial(obj) : 0; r = {parts: d.meshes.length, merged, size: obj.userData.size?.map(v => +v.toFixed(1)), tris: d.tris ?? null}; }
    if (it.statue) obj.traverse(o => { if (o.isMesh) { o.material = STONE; o.castShadow = o.receiveShadow = true; } });
    obj.userData.tag = 'subject'; things.push({it, obj}); rep.items[it.key] = {ok: true, ...r}; }
  if (hero?.root) hero.root.userData.tag = 'hero';
  // layout: pair = subject at the origin, the hero beside it (viewer's left), same ground
  if (spec.mode === 'set') { const set = things[0]?.obj; if (set) stage.add(set); stage.updateMatrixWorld(true); const hp = await heroSpot(set); if (hero?.root) { hero.root.position.set(hp.x, hp.y, hp.z); stage.add(hero.root); } rep.heroSpot = hp; cur.heroSpot = hp; }
  else { const s = things[0]?.obj; if (s) stage.add(s); stage.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(s ?? new T.Group()); if (hero?.root) { hero.root.position.set(bb.min.x - (spec.gap ?? 2.6), 0, 0); stage.add(hero.root); } }
  stage.updateMatrixWorld(true); const all = new T.Box3().setFromObject(stage); rep.box = {min: all.min.toArray().map(v => +v.toFixed(1)), max: all.max.toArray().map(v => +v.toFixed(1))};
  const sb = new T.Box3().setFromObject(things[0]?.obj ?? stage); rep.subjectSize = sb.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2));
  if (hero?.root) rep.heroSize = new T.Box3().setFromObject(hero.root).getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2));
  const meshes = []; stage.traverse(o => o.isMesh && meshes.push(o)); rep.meshes = meshes.length; cur.setBox = spec.mode === 'set' ? new T.Box3().setFromObject(things[0].obj) : null; return rep;
}
// the standing spot for the hero in a set: nearest-to-centre open floor (an up-facing surface with >= 7 studs of head room above it and >= 2 studs of free space around)
const rc = new T.Raycaster();
async function heroSpot(set) {
  const targets = []; set.traverse(o => o.isMesh && targets.push(o)); const B = new T.Box3().setFromObject(set), c = B.getCenter(new T.Vector3()), top = B.max.y + 10;
  const hits = (o, d, far = 4000) => { rc.set(o, d); rc.far = far; return rc.intersectObjects(targets, false); };
  const floorAt = (x, z) => { const hs = hits(new T.Vector3(x, top, z), new T.Vector3(0, -1, 0)).filter(h => (h.face?.normal.clone().transformDirection(h.object.matrixWorld).y ?? 1) > .5).map(h => h.point.y).sort((a, b) => a - b);
    for (let i = 0; i < hs.length; i++) { const above = hits(new T.Vector3(x, hs[i] + .05, z), new T.Vector3(0, 1, 0), 7.2); if (!above.length) return hs[i]; } return hs.length ? null : 0; };   // the LOWEST up-facing surface with 7 studs of head room: the ground / the temple floor, never the roof
  const free = (x, y, z) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, d = new T.Vector3(Math.cos(a), 0, Math.sin(a)); for (const h of [1.2, 3.2]) if (hits(new T.Vector3(x, y + h, z), d, 2.2).length) return false; } return true; };
  const R = Math.max(B.max.x - B.min.x, B.max.z - B.min.z) / 2;
  let tries = 0; for (let r = 0; r <= R && tries < 160; r += 1.5) for (let k = 0; k < (r ? Math.max(8, Math.round(r * 1.2)) : 1); k++) { tries++; const a = (k / Math.max(8, Math.round(r * 1.2))) * Math.PI * 2, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = floorAt(x, z); if (y != null && free(x, y, z)) return {x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), fromCentre: +r.toFixed(1)}; }
  return {x: c.x, y: 0, z: c.z, fromCentre: 0, fallback: true};
}

// ---- shots + gates ---------------------------------------------------------------------------------------------------------------------------------------------------------
function aim(cam, w, h) {
  stage.rotation.y = cam.psi ?? 0; stage.updateMatrixWorld(true);
  if (renderer.domElement.width !== w || renderer.domElement.height !== h) { renderer.setSize(w, h, false); composer.setSize(w, h); }
  camera.aspect = w / h; camera.fov = cam.fov ?? 30; camera.near = cam.near ?? .1; camera.far = 6000; camera.position.fromArray(cam.pos); camera.lookAt(...cam.target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const tg = new T.Vector3(...cam.target), R = cam.shadowR ?? 14; sun.position.copy(tg).addScaledVector(sunDir, R * 6); sun.target.position.copy(tg); sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, {left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 14}); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(R > 40 ? 4096 : 2048, R > 40 ? 4096 : 2048); sun.shadow.map?.dispose(); sun.shadow.map = null;
}
// ID pass (flat colours: subject red, hero green, the rest blue, ground hidden unless `ground`): pixel counts per class and the subject's silhouette bounding box
const ID = {subject: new T.MeshBasicMaterial({color: 0xff0000, side: T.DoubleSide}), hero: new T.MeshBasicMaterial({color: 0x00ff00, side: T.DoubleSide}), other: new T.MeshBasicMaterial({color: 0x0000ff, side: T.DoubleSide})};
function idPass(w, h, hide = []) {
  const saved = [], tagOf = o => { for (let p = o; p; p = p.parent) if (p.userData?.tag) return p.userData.tag; return 'other'; };
  stage.traverse(o => { if (!o.isMesh) return; const t = tagOf(o); saved.push([o, o.material, o.visible]); o.material = ID[t] ?? ID.other; if (hide.includes(t)) o.visible = false; });
  const gv = ground.visible, gm = ground.material, bg = scene.background, env = scene.environment; ground.material = ID.other; ground.visible = !hide.includes('ground'); scene.background = new T.Color(0); scene.environment = null;
  renderer.render(scene, camera); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(renderer.domElement, 0, 0); const d = g.getImageData(0, 0, w, h).data;
  for (const [o, m, v] of saved) { o.material = m; o.visible = v; } ground.material = gm; ground.visible = gv; scene.background = bg; scene.environment = env;
  const n = {subject: 0, hero: 0, other: 0}, box = {subject: [w, h, 0, 0], hero: [w, h, 0, 0]};
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2]; const k = r > 180 && gg < 80 && b < 80 ? 'subject' : gg > 180 && r < 80 && b < 80 ? 'hero' : b > 180 && r < 80 && gg < 80 ? 'other' : null; if (!k) continue; n[k]++; if (box[k]) { const bb = box[k]; bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); } }
  return {n, box};
}
const DIRS = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) DIRS.push(new T.Vector3(x, y, z).normalize());
function clearance(pos, targets) { let m = Infinity; for (const d of DIRS) { rc.set(pos, d); rc.far = 40; const h = rc.intersectObjects(targets, false)[0]; if (h) m = Math.min(m, h.distance); } return m; }
function measure(cam, w, h, rule) {
  aim(cam, w, h); const A = idPass(w, h), B = idPass(w, h, ['other', 'hero', 'ground']), Hh = idPass(w, h, ['other', 'subject', 'ground']), tot = w * h;
  const bbArea = b => (b[2] >= b[0] ? (b[2] - b[0] + 1) * (b[3] - b[1] + 1) / tot : 0), group = [Math.min(A.box.subject[0], A.box.hero[0]), Math.min(A.box.subject[1], A.box.hero[1]), Math.max(A.box.subject[2], A.box.hero[2]), Math.max(A.box.subject[3], A.box.hero[3])];
  const targets = []; stage.traverse(o => o.isMesh && targets.push(o)); targets.push(ground);
  const subj = {silhouette: +(A.n.subject / tot).toFixed(4), bbox: +bbArea(A.box.subject).toFixed(4), unoccluded: B.n.subject ? +(A.n.subject / B.n.subject).toFixed(3) : 0, pixels: A.n.subject};
  const her = {bbox: +bbArea(A.box.hero).toFixed(4), unoccluded: Hh.n.hero ? +(A.n.hero / Hh.n.hero).toFixed(3) : null, heightFrac: A.box.hero[2] >= A.box.hero[0] ? +((A.box.hero[3] - A.box.hero[1] + 1) / h).toFixed(3) : 0, pixels: A.n.hero};
  const isSet = rule === 'set' || rule === 'setwide', covered = isSet ? subj.bbox : +bbArea(group).toFixed(4), seen = covered >= .25 && subj.unoccluded >= .9 && (her.pixels ? her.unoccluded >= .9 && (rule !== 'set' || her.heightFrac >= .02) : true) && A.n.subject > 0;
  const clear = seen ? clearance(camera.position, targets) : null, pass = seen && clear >= 2;   // the camera clearance (26 rays) only when the sight lines already pass (a 30k-part set is slow to ray-cast)
  return {pass, rule, covered, subject: subj, hero: her, clearance: clear == null ? null : +clear.toFixed(2), setShare: +(A.n.subject / tot).toFixed(4), frameShare: +((A.n.subject + A.n.hero + A.n.other) / tot).toFixed(3)};
}
function shot(cam, w, h) { aim(cam, w, h); composer.render(); return renderer.domElement.toDataURL('image/png'); }
// try candidate cameras in order; keep the first that passes, else the best (highest coverage); every number reported
function pick(cands, w, h, {rule = 'pair', best = false} = {}) {
  const tried = []; let win = null;
  for (const [i, cam] of cands.entries()) { const m = measure(cam, w, h, rule); tried.push({i, label: cam.label ?? null, ...m}); if (m.pass && !best) { win = {i, cam, m}; break; } if (!win || (m.pass && !win.m.pass) || (m.pass === win.m.pass && (best ? m.setShare : m.covered) > (best ? win.m.setShare : win.m.covered))) win = {i, cam, m}; }
  return {png: shot(win.cam, w, h), gate: win.m, chosen: win.i, label: win.cam.label ?? null, tried: tried.length, cam: {pos: win.cam.pos.map(v => +v.toFixed(2)), target: win.cam.target.map(v => +v.toFixed(2)), fov: win.cam.fov}};
}

// ---- candidate cameras (pair: stage frame -> world by the stage yaw psi; set: world) ----------------------------------------------------------------------------------
function candidates(kind, w, h) {
  const D = Math.PI / 180, asp = w / h, out = [];
  if (cur.mode === 'pair') {   // the stage turned so that the camera sits at world azimuth sunAz + off (the sun beside / behind it) while looking at the subject from stage angle a (0 front, 40 three-quarter)
    stage.rotation.y = 0; stage.updateMatrixWorld(true); const B = new T.Box3().setFromObject(stage), c = B.getCenter(new T.Vector3()), sz = B.getSize(new T.Vector3()), a = (kind === 'front' ? 0 : 40) * D, fov = 30, t = Math.tan(fov / 2 * D);
    for (const off of [35, -35, 0, 60, -60]) for (const [el, mg] of [[6, 1.12], [10, 1.28], [4, 1.5]]) { const phi = sunAz + off * D, psi = Math.PI / 2 - phi - a, hy = sz.y / 2, hx = Math.max(sz.x, sz.z) / 2 + .6, d = Math.max(hy / t, hx / (t * asp)) * mg + Math.max(sz.x, sz.z) / 2;
      const dv = new T.Vector3(Math.sin(a) * Math.cos(el * D), Math.sin(el * D), Math.cos(a) * Math.cos(el * D)), pos = c.clone().addScaledVector(dv, d); pos.y += .2;
      const Ry = v => new T.Vector3(v.x * Math.cos(psi) + v.z * Math.sin(psi), v.y, -v.x * Math.sin(psi) + v.z * Math.cos(psi));
      out.push({label: `off${off} el${el} x${mg}`, psi, fov, pos: Ry(pos).toArray(), target: Ry(c.clone().setY(c.y + .1)).toArray(), shadowR: Math.max(8, sz.length())}); }
    return out; }
  const B = cur.setBox, c = B.getCenter(new T.Vector3()), R = B.getSize(new T.Vector3()).length() / 2, dv = (phi, el) => new T.Vector3(Math.cos(phi) * Math.cos(el * D), Math.sin(el * D), Math.sin(phi) * Math.cos(el * D));
  if (kind === 'wide') { const fov = 40, t = Math.sin(fov / 2 * D); for (const off of [35, -35, 0, 70, -70, 110, -110]) for (const [el, mg] of [[32, 1.0], [26, .8], [38, .65], [20, .55]]) { const phi = sunAz + off * D, d = R / t * mg, v = dv(phi, el).multiplyScalar(d).add(c); out.push({label: `off${off} el${el} x${mg}`, fov, pos: v.toArray(), target: c.toArray(), shadowR: R * 1.1}); } return out; }
  const hp = cur.heroSpot, fov = 55;
  for (const off of [35, -35, 0, 60, -60, 90, -90, 140, -140]) for (const r of [14, 22, 32, 46]) { const phi = sunAz + off * D; out.push({label: `off${off} r${r}`, fov, pos: [hp.x + Math.cos(phi) * r, hp.y + 3.4, hp.z + Math.sin(phi) * r], target: [hp.x, hp.y + 3.0, hp.z], shadowR: Math.max(30, r * 1.6)}); }
  return out;
}
function view(kind, w, h) { return pick(candidates(kind, w, h), w, h, {rule: cur.mode === 'set' ? (kind === 'wide' ? 'setwide' : 'set') : 'pair', best: cur.mode === 'set' && kind === 'ground'}); }
// the sun azimuth in the stage frame (cameras sit with the sun beside / behind them)
const info = () => ({env: ENV.info, sun: {az: +(sunAz * 180 / Math.PI).toFixed(1), el: +ENV.sunEl.toFixed(1), color: ENV.sunColor}, exposure: EXPO, errors, pack: FP ? {loaded: FP.loaded ?? 0, missing: FP.missing ?? [], error: FP.error ?? null} : null});
window.__g = {build, view, shot, pick, measure, info, T, sunAz: () => sunAz, box: () => new T.Box3().setFromObject(stage)};
