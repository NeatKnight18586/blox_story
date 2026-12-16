// engine/fixtures/greek5/greek5.js — GREEK-5 look-dev stage: the AG agora kit + HO house kit (parts/locations/agora.js, house.js) + the theatre kit's stage (parts/locations/theatre.js) with the review fixes
// (round marble sundial disc, slim pointed cypress, crowd hair mix with kids), real assets only (LESSONS 5): CC0 materials, Roblox cast through store6 r6genuine, the G346 Athenian Temple store model as the second backdrop,
// the pet snake G292 (prop digest) with open / closed eye decals. Light = look5 EXACTLY as the theatre stage: ONE HDRI (H1) + ONE sun (THEATRE.light: 32 deg, warm) + ONE exposure; the world is turned by one fixed PSI;
// HO adds only practical lamps (lamp, candle, window, moon) and its night variant swaps the sun for the moon (never too dark: HOUSE.light.night.exposureGain). A missing asset is a hard FAIL naming it (LESSONS 4).
// window.__g5: async build(spec) -> report;  tile(name, opts) -> {png | pngs, states, gate, cam};  info()
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {BokehPass} from 'three/addons/postprocessing/BokehPass.js';
import {GRADE_GLSL} from '../../lookv3.js';
import {samplePose, applyPoseSample, blendPoses} from '../../poses.js';
import {setFaceSet6, setDashBrows6, setFace6} from '../../../avatar-style/faces6.js';
import {loadItem, robloxProp} from '../../roblox.js';
import {buildStoreCastActor} from '../../store6.js';
import {paintActor, CREW} from '../../paint5.js';
import {THEATRE, buildTheatre, crowdSeats, stageMark, treeSpots, caveaOuter, sundialDisc, statueSlot, aislePath, seats} from '../../../parts/locations/theatre.js';
import {solveShot, viewDir, heightFrac, groupRule, isGroupShot, SHOT_TYPES, unionBox} from '../../shotkit.js';   // YWA hook previs (opt-in spec.previs)
import {AGORA, buildAgora, buildChariot, mark as agoraMark, benchSeats, chariotAt, dustAt, colX, extent} from '../../../parts/locations/agora.js';
import {HOUSE, buildHouse, mark as houseMark, plateSpots, candleAt} from '../../../parts/locations/house.js';
import {cypressCard} from '../../../parts/locations/cypress.js';
import {kidOf, MEDUSA_FACES, petEyes, youngShareOf} from '../../castvariants.js';
import {solvePanel, aimHold, heightClass, aimAngles, basis as pBasis, project as pProject, sizeFrac, D as PD} from '../../panelcam.js';   // YWA-REEL-3 panel camera (opt-in view.panel)
import {applyFx} from '../../mangafx.js';

const base = new URL('../../../', import.meta.url), q = new URLSearchParams(location.search), D = Math.PI / 180, LOCAL = q.get('local') === '1';   // LOCAL = plain colours + dummy R6 actors: a local FRAMING check only (LESSONS 5: never a farm sheet)
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 16 / 9, .1, 6000), errors = [];
const LP = THEATRE.light, HKEY = q.get('hdri') ?? 'H1', GKEY = q.get('ground') ?? THEATRE.ground?.pick ?? 'G2', EXPO0 = LP.exposure ?? 1;
const MAN = await fetch(new URL('renders/cache/assets/manifest.json', base)).then(r => (r.ok ? r.json() : null)).catch(() => null);
const TM = await fetch(new URL('renders/cache/theatre/manifest.json', base)).then(r => (r.ok ? r.json() : null)).catch(() => null);
if (!LOCAL && !MAN) errors.push('no CC0 manifest (renders/cache/assets/manifest.json)'); if (!LOCAL && !TM) errors.push('no theatre CC0 manifest (renders/cache/theatre/manifest.json)');
// ---- ONE HDRI (env + sky) + ONE sun: the theatre stage's block, unchanged ------------------------------------------------------------------------------------------------------
const ENV = {sunU: 0, sunEl: 30, sunColor: '#fff3e2', info: null};
if (LOCAL) { scene.background = new T.Color('#a9c6e4'); scene.add(new T.HemisphereLight('#dfe9ff', '#9a8a6a', 1.6)); } else { const h = TM?.hdri?.[HKEY];
  if (!h || h.error || !h.file) errors.push(`no HDRI ${HKEY} in the theatre CC0 cache` + (h?.error ? ': ' + h.error : '')); else {
    const {HDRLoader} = await import('three/addons/loaders/HDRLoader.js'), tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL(`${h.dir}/${h.id}/${h.file}`, base).href);
    const im = tx.image, w = im.width, hh = im.height, ch = im.data.length / (w * hh), Dd = im.data, f = v => T.DataUtils.fromHalfFloat(v); let best = -1, bx = 0, by = 0;
    for (let y = 0; y < hh; y++) { const el = (.5 - (y + .5) / hh) * Math.PI; if (Math.abs(el) > 1.4) continue; for (let x = 0; x < w; x++) { const o = (y * w + x) * ch, l = f(Dd[o]) + f(Dd[o + 1]) + f(Dd[o + 2]); if (l > best) { best = l; bx = x; by = y; } } }
    const sun = [0, 0, 0]; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = Math.min(hh - 1, Math.max(0, by + dy)), xx = (bx + dx + w) % w, o = (yy * w + xx) * ch; for (let c = 0; c < 3; c++) sun[c] += f(Dd[o + c]); }
    const mx = Math.max(...sun, 1e-6); ENV.sunColor = '#' + new T.Color().setRGB(...sun.map(v => Math.min(1, v / mx)), T.LinearSRGBColorSpace).getHexString(); ENV.sunU = (bx + .5) / w; ENV.sunEl = Math.max(8, (.5 - (by + .5) / hh) * 180);
    const out = new Uint16Array(Dd.length), cl = T.DataUtils.toHalfFloat(12); for (let i = 0; i < Dd.length; i++) out[i] = (i % ch) < 3 && f(Dd[i]) > 12 ? cl : Dd[i];
    const dt = new T.DataTexture(out, w, hh, tx.format, tx.type); dt.colorSpace = T.LinearSRGBColorSpace; dt.flipY = tx.flipY; dt.minFilter = dt.magFilter = T.LinearFilter; dt.generateMipmaps = false; dt.needsUpdate = true;
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(dt).texture; dt.mapping = T.EquirectangularReflectionMapping; scene.background = dt; scene.environmentIntensity = 1; scene.backgroundIntensity = 1;
    ENV.info = {key: HKEY, id: h.id, name: h.name, file: h.file, w, h: hh, sunU: +ENV.sunU.toFixed(3), sunEl: +ENV.sunEl.toFixed(1), exposure: EXPO0}; } }
if (LP.sunElDeg != null) { ENV.hdriSunEl = ENV.sunEl; ENV.sunEl = LP.sunElDeg; if (LP.sunColor) ENV.sunColor = LP.sunColor; if (ENV.info) Object.assign(ENV.info, {hdriSunEl: +ENV.hdriSunEl.toFixed(1), sunEl: LP.sunElDeg, sunColor: ENV.sunColor}); }
const ENV_I = LP.envIntensity ?? 1; scene.environmentIntensity = ENV_I;
const sunAz = (ENV.sunU - .5) * 2 * Math.PI, sunDir = new T.Vector3(Math.cos(sunAz) * Math.cos(ENV.sunEl * D), Math.sin(ENV.sunEl * D), Math.sin(sunAz) * Math.cos(ENV.sunEl * D));
const SUN_I = LP.sunIntensity ?? 2.4, sun = new T.DirectionalLight(ENV.sunColor, SUN_I); sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 3; scene.add(sun, sun.target);
const uExp = {value: EXPO0}, uWarm = {value: 0}, composer = new EffectComposer(renderer), rp = new RenderPass(scene, camera), grade = new ShaderPass({uniforms: {tDiffuse: {value: null}, uExp, uWarm},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uExp; uniform float uWarm; varying vec2 vUv;\n${GRADE_GLSL}\nvoid main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * uExp * mix(vec3(1.), vec3(1.05, 1.0, .9), uWarm); gl_FragColor = vec4(toSRGB(agxTM(c)), 1.); }`}); const bloomPass = new UnrealBloomPass(new T.Vector2(270, 480), .1, .5, 1.6), bokehPass = new BokehPass(scene, camera, {focus: 20, aperture: .0009, maxblur: .012}); bloomPass.enabled = bokehPass.enabled = false;   // reel v2 (owner C6): bloom + shallow DOF, on for the reel's frames only (the tiles / previs never turn them on)
  composer.addPass(rp); composer.addPass(bokehPass); composer.addPass(bloomPass); composer.addPass(grade);
setFaceSet6('classic'); setDashBrows6(true);
let FP = null; if (!LOCAL) try { FP = await (await import('../../facepack.js')).loadFacePack(base); } catch (e) { FP = {error: String(e)}; errors.push('face pack: ' + e); }

// ---- CC0 materials ------------------------------------------------------------------------------------------------------------------------------------------------------------
const TL = new T.TextureLoader(), matCache = new Map();
async function cc0(slot, theatre = false) {
  if (matCache.has(slot)) return matCache.get(slot);
  if (LOCAL) { const col = {city_stone: '#d8c9a8', theatre_marble: '#ece6da', theatre_earth: '#b79b72', wood: '#8a6238'}[slot] ?? '#8c9a5a', r = {slot, id: 'local', mat: new T.MeshStandardMaterial({color: col, roughness: .9, side: T.DoubleSide})}; matCache.set(slot, r); return r; }
  const e = theatre ? (slot.startsWith('ground:') ? TM?.ground?.[slot.slice(7)] : TM?.[slot]) : MAN?.materials?.[slot]; if (!e || e.error || !e.maps) throw Error(`CC0 material slot ${slot} not in the ${theatre ? 'theatre ' : ''}cache (hard FAIL, LESSONS 4)` + (e?.error ? ': ' + e.error : ''));
  const dir = theatre ? e.dir : 'renders/cache/assets';
  const ld = async (k, srgb) => { const f = e.maps?.[k]; if (!f) return null; const t = await TL.loadAsync(new URL(`${dir}/${e.id}/${f}`, base).href); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const [map, normalMap, roughnessMap] = await Promise.all([ld('albedo', true), ld('normal'), ld('rough')]); if (!map) throw Error(`CC0 material ${slot} (${e.id}) has no albedo map`);
  const mat = new T.MeshStandardMaterial({map, normalMap, roughnessMap, roughness: 1, metalness: 0, side: T.DoubleSide}); mat.name = `cc0:${slot}:${e.id}`; const r = {slot, id: e.id, mat}; matCache.set(slot, r); return r;
}
const HZ = THEATRE.haze, HZC = new T.Color(HZ.color);   // warm haze on the far ground only (the theatre's), distance from the world origin
function hazeify(m, k0, k1) { const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); Object.assign(sh.uniforms, {hz0: {value: k0}, hz1: {value: k1}, hzMax: {value: HZ.max}, hzPow: {value: HZ.power ?? 1}, hzCol: {value: HZC.clone()}});
    sh.vertexShader = 'varying vec3 vHzW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 hzW = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n hzW = instanceMatrix * hzW;\n#endif\n vHzW = (modelMatrix * hzW).xyz;');
    sh.fragmentShader = 'uniform float hz0, hz1, hzMax, hzPow; uniform vec3 hzCol; varying vec3 vHzW;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n float hzK = hzMax * pow(clamp((length(vHzW.xz) - hz0) / (hz1 - hz0), 0., 1.), hzPow);\n gl_FragColor.rgb = mix(gl_FragColor.rgb, hzCol, hzK);'); };
  const key = m.customProgramCacheKey?.() ?? ''; m.customProgramCacheKey = () => key + '|haze' + k0; return m; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function terrainMat(earth, grass) { const m = earth.mat.clone(), gm = grass.mat.map;
  m.onBeforeCompile = sh => { sh.uniforms.gMap = {value: gm}; sh.vertexShader = 'attribute float grassMix;\nvarying float vGrass;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vGrass = grassMix;');
    sh.fragmentShader = 'uniform sampler2D gMap;\nvarying float vGrass;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n vec4 sampledDiffuseColor = mix(texture2D(map, vMapUv), texture2D(gMap, vMapUv * .8), clamp(vGrass, 0., 1.));\n diffuseColor *= sampledDiffuseColor;\n#endif'); };
  m.customProgramCacheKey = () => 'g5-terrain'; return hazeify(m, caveaOuter() + HZ.from, caveaOuter() + HZ.from + HZ.to); }
const STONE = new T.MeshStandardMaterial({color: '#b9b6ae', roughness: .86, metalness: 0});

// ---- actors -------------------------------------------------------------------------------------------------------------------------------------------------------------------
function dummyActor(entry) {   // LOCAL stand-in: a plain-colour R6 body (same pivots + rest layout as the store cast), sized by the entry's scale
  const root = new T.Group(), col = new T.Color().setHSL(((entry?.preset?.skin?.length ?? 3) * .137 + (entry?.hat?.id ?? entry?.hair?.id ?? 7) % 10 * .09) % 1, .45, .5), mat = new T.MeshStandardMaterial({color: col, roughness: .8}), skin = new T.MeshStandardMaterial({color: '#e2b98f', roughness: .8});
  const box = (m, sz, at, par) => { const x = new T.Mesh(new T.BoxGeometry(...sz), m); x.position.set(...at); x.castShadow = x.receiveShadow = true; par.add(x); return x; };
  box(mat, [2, 2, 1], [0, 3, 0], root); const pv = {}, rest = {head: [0, 4, 0], leftShoulder: [-1.5, 4, 0], rightShoulder: [1.5, 4, 0], leftHip: [-.5, 2, 0], rightHip: [.5, 2, 0]};
  for (const k of Object.keys(rest)) { pv[k] = new T.Group(); pv[k].position.set(...rest[k]); root.add(pv[k]); }
  box(skin, [2, 1, 1], [0, .5, 0], pv.head); box(skin, [1, 2, 1], [0, -1, 0], pv.leftShoulder); box(skin, [1, 2, 1], [0, -1, 0], pv.rightShoulder); box(mat, [1, 2, 1], [0, -1, 0], pv.leftHip); box(mat, [1, 2, 1], [0, -1, 0], pv.rightHip);
  const nose = box(skin, [.3, .3, .3], [0, .5, .6], pv.head); nose.name = 'face'; root.scale.setScalar(entry?.preset?.scale ?? 1); return {root, pivots: pv, restPositions: rest, parts: {head: pv.head}}; }
function localSnake() { const g = new T.Group(), m = new T.MeshStandardMaterial({color: '#4f9a8a'}); for (let i = 0; i < 9; i++) { const a = i * .75, x = new T.Mesh(new T.SphereGeometry(.3, 10, 8), m); x.position.set(Math.cos(a) * (.8 - i * .05), .3 + (i > 6 ? .45 * (i - 6) : 0), Math.sin(a) * (.8 - i * .05)); g.add(x); } const h = new T.Mesh(new T.BoxGeometry(.55, .4, .7), m); h.position.set(-.7, 1.55, -.3); g.add(h); const tg = new T.Mesh(new T.BoxGeometry(.1, .05, .3), new T.MeshStandardMaterial({color: '#e58aa0'})); tg.position.set(-.7, 1.5, -.85); g.add(tg); g.userData.size = [1.9, 1.9, 1.9]; return g; }
const actorCache = new Map(), A = {};   // A[name] = {a, root, cls}
async function actor(key, entry, {pose = 'idle', ground = false} = {}) {
  if (LOCAL) { if (!actorCache.has(key)) actorCache.set(key, {a: dummyActor(entry), loc: true}); const r = actorCache.get(key); applyPoseSample(r.a, samplePose(pose, 0, ground ? {ground: true} : {}), {position: [0, 0, 0], yaw: 0}); r.a.root.updateMatrixWorld(true); return r; }
  if (!actorCache.has(key)) actorCache.set(key, (async () => { const r = await buildStoreCastActor(T, base, entry, {name: key, loadItem, strict: true, pack: FP}); if (entry.hero && entry.preset?.paint === 'crew') paintActor(T, r.a.root, null, CREW); return r; })());
  const r = await actorCache.get(key); applyPoseSample(r.a, samplePose(pose, 0, ground ? {ground: true} : {}), {position: [0, 0, 0], yaw: 0}); r.a.root.updateMatrixWorld(true); return r;
}
const place = (root, pos, yaw, scale = null) => { if (scale != null) root.scale.setScalar(scale); root.position.set(...pos); root.rotation.set(0, yaw, 0); root.updateMatrixWorld(true); };
function bakeSeated(a) {   // the theatre fixture's baker: one townsfolk -> merged body + head geometry per material
  a.root.updateMatrixWorld(true); const inv = a.root.matrixWorld.clone().invert(), hp = a.pivots.head, hInv = hp.matrixWorld.clone().invert(), out = {body: new Map(), head: new Map()};
  const inHead = o => { for (let p = o; p; p = p.parent) if (p === hp) return true; return false; };
  a.root.traverse(o => { if (!o.isMesh || !o.visible) return; const head = inHead(o), M = (head ? hInv : inv).clone().multiply(o.matrixWorld); let g = o.geometry.clone().applyMatrix4(M);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (!g.attributes.normal) g.computeVertexNormals();
    g = g.index ? g.toNonIndexed() : g; const bag = out[head ? 'head' : 'body']; for (const m of [].concat(o.material)) (bag.get(m) ?? bag.set(m, []).get(m)).push(g); });
  const pivot = new T.Vector3().setFromMatrixPosition(hp.matrixWorld).applyMatrix4(inv);
  return {body: [...out.body].map(([m, gs]) => ({mat: m, geo: mergeGeometries(gs, false)})), head: [...out.head].map(([m, gs]) => ({mat: m, geo: mergeGeometries(gs, false)})), pivot}; }
let CROWD = null;   // reel v2: the crowd's instance records (crowdAnim re-writes the matrices as a pure function of t)
function crowdMeshes(bakes, scales, members) {   // as the theatre's, with a per-variant uniform scale (kids 0.7) about the root, sitting on the seat
  const group = new T.Group(); group.name = 'crowd'; const items = []; const M = new T.Matrix4(), H = new T.Matrix4(), Qn = new T.Quaternion(), Y = new T.Vector3(0, 1, 0); let tris = 0;
  bakes.forEach((b, v) => { const mine = members.filter(m => m.variant === v); if (!mine.length) return; const s = scales[v];
    for (const part of ['body', 'head']) for (const {mat, geo} of b[part]) { const im = new T.InstancedMesh(geo, mat, mine.length); im.castShadow = im.receiveShadow = true; im.userData.cls = 'crowd';
      mine.forEach((m, i) => { M.compose(new T.Vector3(m.pos[0], m.pos[1] - 1.5 * s, m.pos[2]), Qn.setFromAxisAngle(Y, m.yaw), new T.Vector3(s, s, s));
        if (part === 'head') { H.makeTranslation(b.pivot.x, b.pivot.y, b.pivot.z).multiply(new T.Matrix4().makeRotationY(m.headYaw)); M.multiply(H); } im.setMatrixAt(i, M); });
      im.computeBoundingSphere(); im.frustumCulled = false; items.push({im, part, mine, s, b}); group.add(im); tris += (geo.attributes.position.count / 3) * mine.length; } });
  CROWD = {items, members}; return {group, tris}; }
// the PET: eye decals (open / closed) on the pet's head end; a blink = swap. The head end = the end of the longest axis whose bounding slice is thicker; the decals sit on its upper front.
function petBlinkKit(pet, spec, hold) {   // the HEAD = the highest meshes of the coil (the raised head); forward = from the coil's centre to the head; the eyes sit on the head's top-front
  pet.updateMatrixWorld(true); hold.updateMatrixWorld(true); const b = new T.Box3().setFromObject(pet), sz = b.getSize(new T.Vector3()), cen = b.getCenter(new T.Vector3()), hb = new T.Box3(), parts = [];
  pet.traverse(o => { if (o.isMesh) parts.push(new T.Box3().setFromObject(o)); }); for (const x of parts) if (x.max.y >= b.max.y - sz.y * .14) hb.union(x);
  const hs = hb.getSize(new T.Vector3()), hc = hb.getCenter(new T.Vector3()); let fx = hc.x - cen.x, fz = hc.z - cen.z; const fl = Math.hypot(fx, fz); if (fl < .12) { fx = 0; fz = 1; } else { fx /= fl; fz /= fl; }
  const hw = Math.max(.1, Math.min(hs.x, hs.z)), E = petEyes([sz.x, sz.y, sz.z]), r = Math.max(.06, Math.min(.2, hw * .2)), sp = hw * .27, open = new T.Group(), closed = new T.Group(); open.name = 'pet:eyes:open'; closed.name = 'pet:eyes:closed';
  const dm = {depthTest: false, side: T.FrontSide}, white = new T.MeshBasicMaterial({color: E.open.white, ...dm}), pupil = new T.MeshBasicMaterial({color: E.open.pupil, ...dm}), lid = new T.MeshBasicMaterial({color: E.closed.line, ...dm});
  for (const s of [-1, 1]) { const e = new T.Mesh(new T.CircleGeometry(r, 20), white), p2 = new T.Mesh(new T.CircleGeometry(r * .55, 16), pupil); p2.position.z = .003; e.add(p2); const l = new T.Mesh(new T.PlaneGeometry(r * 1.9, r * .24), lid); for (const m of [e, l]) m.position.set(s * sp, 0, 0); e.renderOrder = 6; p2.renderOrder = 7; l.renderOrder = 7; open.add(e); closed.add(l); }
  const kit = new T.Group(); kit.add(open, closed); kit.userData.cls = 'pet'; const yaw = Math.atan2(fx, fz), off = Math.max(hs.x, hs.z) * .22;
  kit.position.set(hc.x + fx * off, hb.max.y + .02, hc.z + fz * off); kit.rotation.set(-Math.PI / 2 + .5, yaw, 0, 'YXZ'); hold.add(kit);   // in the hold group (unscaled), where the box was measured
  const swap = on => { open.visible = on === 'open'; closed.visible = on !== 'open'; }; swap('open'); return {kit, swap, info: {head: hc.toArray().map(v => +v.toFixed(2)), headSize: hs.toArray().map(v => +v.toFixed(2)), fwdYaw: +yaw.toFixed(3), r: +r.toFixed(3), parts: parts.length}}; }

// fitStore(g, {len | hgt, flat, long: 'z'}): a store prop measured, never assumed: the thinnest axis up when `flat` (a hand mirror lies on the bed), the long axis along z with the high end (horses) at +z when long:'z', scaled to `len` (the longer horizontal side) or `hgt`, centred on the origin, standing on y = 0
function fitStore(g, {len = null, hgt = null, flat = false, long = null} = {}) {
  const w = new T.Group(); w.add(g); const bb = () => { w.updateMatrixWorld(true); return new T.Box3().setFromObject(w); };
  let sz = bb().getSize(new T.Vector3());
  if (flat) { if (sz.x <= sz.y && sz.x <= sz.z) g.rotation.z = Math.PI / 2; else if (sz.z <= sz.y && sz.z <= sz.x) g.rotation.x = Math.PI / 2; sz = bb().getSize(new T.Vector3()); }
  if (long === 'z') { if (sz.x > sz.z) { g.rotation.y = Math.PI / 2; sz = bb().getSize(new T.Vector3()); }
    const b = bb(), mid = (b.min.z + b.max.z) / 2, hi = [], lo = []; w.traverse(o => { if (o.isMesh) { const x = new T.Box3().setFromObject(o); (((x.min.z + x.max.z) / 2 > mid) ? hi : lo).push(x.max.y); } });
    const mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length); if (mean(lo) > mean(hi)) { g.rotation.y += Math.PI; } }
  const k = len ? len / Math.max(sz.x, sz.z) : hgt ? hgt / sz.y : 1; w.scale.setScalar(k); const b = bb(), c = b.getCenter(new T.Vector3()); g.position.set(-c.x / k + g.position.x, -b.min.y / k + g.position.y, -c.z / k + g.position.z); return w; }
// ---- build ---------------------------------------------------------------------------------------------------------------------------------------------------------------------
const world = new T.Group(); world.name = 'world'; scene.add(world); const W = {AG: new T.Group(), HO: new T.Group(), TH: new T.Group()}, S = {}; for (const [k, g] of Object.entries(W)) { g.name = k; world.add(g); }
const rotY = (v, a) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
const phi = (x, z) => Math.atan2(x, z), sunPhi = phi(sunDir.x, sunDir.z), PSI = sunPhi - LP.sunPhiDeg * D;   // ONE fixed turn for every tile: the sun stands at THEATRE.light.sunPhiDeg in the set frame
async function build(spec) {
  const rep = {errors: [...errors], items: {}};
  try {
    const stone = await cc0('city_stone'), marble = await cc0('theatre_marble'), earth = await cc0('theatre_earth'), grass = await cc0('ground:' + GKEY, true), wood = await cc0('wood', true);
    const wall = stone.mat.clone(); wall.color = new T.Color('#e9dcc2'); const floor = wood.mat.clone(), ground = hazeify(earth.mat.clone(), 70, 520);
    rep.materials = {stone: stone.id, marble: marble.id, earth: earth.id, ground: `${GKEY} ${grass.id}`, wood: wood.id};
    // AG: the agora; the G346 Athenian Temple (store model, prop digest) replaces the 2nd primitive temple when it loads
    let skip = [], temple = null;
    if (spec.temple) { try { const d = await loadItem(base, spec.temple.id); if (d?.ok && d.meshes?.length) { temple = robloxProp(T, base, d, {height: spec.temple.height ?? 14}); skip = ['G346']; } else rep.templeNote = `store temple ${spec.temple.id} not in the cache (own temple front used)`; } catch (e) { rep.templeNote = String(e).slice(0, 160); } }
    const ag = buildAgora(T, {mats: {stone: stone.mat, marble: marble.mat, wood: wood.mat, ground}, skipStore: skip}); W.AG.add(ag.group); S.ag = ag; rep.agora = ag.stats;
    { const gm = ground.clone(); for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap']) if (gm[k]) { gm[k] = gm[k].clone(); gm[k].wrapS = gm[k].wrapT = T.RepeatWrapping; gm[k].repeat.set(70, 70); gm[k].needsUpdate = true; }   // reel v2 (owner fix B8): the agora ground continues to the horizon (no sky / water band under the street at the set's edge)
      const pl = new T.Mesh(new T.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), gm); pl.position.y = -.62; pl.receiveShadow = true; pl.userData.cls = 'ignore'; W.AG.add(pl); }
    if (temple) { const t = AGORA.temples.find(x => x.store); temple.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(temple), c = bb.getCenter(new T.Vector3()); temple.position.set(t.x - c.x, -bb.min.y, t.z - c.z); temple.userData.cls = 'agora'; temple.traverse(o => { o.castShadow = o.receiveShadow = true; }); W.AG.add(temple); rep.temple = {id: spec.temple.id, size: bb.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(1))}; }
    let chariot = buildChariot(T, {mats: {wood: wood.mat}}); chariot.userData.cls = 'prop';
    const own = new T.Box3().setFromObject(chariot).getSize(new T.Vector3()); rep.store = {used: [], missing: []};
    const stub = role => { if (!/chariot/.test(role)) return null; const g = new T.Group(), m = new T.MeshStandardMaterial({color: '#7a5a3a'}); const c = new T.Mesh(new T.BoxGeometry(4.5, 1.2, 4.6), m); c.position.set(0, 1.2, -2.6); const h = new T.Mesh(new T.BoxGeometry(1.4, 3.2, 3.2), m); h.position.set(0, 1.6, 2.6); g.add(c, h); return g; };
    const sp = async (id, role, o) => { try { if (LOCAL && stub(role)) { const w = fitStore(stub(role), o); w.userData.cls = o.cls ?? 'agora'; w.traverse(x => { x.castShadow = x.receiveShadow = true; }); return w; } const d = await loadItem(base, id); if (!d?.ok || !d.meshes?.length) throw Error('not in the cache (hard FAIL, LESSONS 4)'); const w = fitStore(robloxProp(T, base, d, {height: null}), o); w.userData.cls = o.cls ?? 'agora'; w.traverse(x => { x.castShadow = x.receiveShadow = true; }); rep.store.used.push({id, role, size: new T.Box3().setFromObject(w).getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2))}); return w; } catch (e) { rep.store.missing.push(`${role} ${id}: ${String(e.message ?? e).slice(0, 120)}`); return null; } };
    { const w = await sp(spec.store?.chariot ?? 11889362267, 'chariot G122', {len: Math.max(own.x, own.z), long: 'z', cls: 'prop'}); if (w) { w.userData.wheels = []; chariot = w; } }   // the store chariot + 2 horses replaces the box one
    S.agDress = [];
    { const w = await sp(spec.store?.house ?? 633342608, 'house G19', {hgt: 7.5}); if (w) { w.position.set(2, 0, -16.5); W.AG.add(w); S.agDress.push(w); } }
    for (const [i, x] of [.4, 7, 13.2].entries()) { const w = await sp(spec.store?.amphora ?? 73534949077766, 'amphora G61', {hgt: 2.3}); if (w) { w.position.set(x, 0, -7.2); w.rotation.y = i * 2.1; W.AG.add(w); S.agDress.push(w); } } W.AG.add(chariot); S.chariot = chariot; S.dust = []; for (let i = 0; i < 7; i++) { const m = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({color: '#c9b38f', transparent: true, opacity: .4, depthWrite: false})); m.userData.cls = 'ignore'; m.visible = false; W.AG.add(m); S.dust.push(m); }
    const cyp = cypressCard(T), cs = treeSpots().filter(s => s.kind === 'cypress'); S.cyp = cyp;
    { const qa = new T.PlaneGeometry(cyp.aspect, 1).translate(0, .5, 0), geo = mergeGeometries([qa.clone(), qa.clone().rotateY(Math.PI / 2)]); const nr = geo.attributes.normal; for (let i = 0; i < nr.count; i++) nr.setXYZ(i, 0, 1, 0);
      const mat = hazeify(new T.MeshStandardMaterial({map: cyp.tex, alphaTest: .3, side: T.DoubleSide, roughness: .9}), 70, 520), spots = []; for (let i = 0; i < 14; i++) spots.push({x: -36 + i * 5.6 + (i % 3) * 1.1, z: -34 - (i % 4) * 3.2, h: 22 + (i % 5) * 2.6});
      const im = new T.InstancedMesh(geo, mat, spots.length), M = new T.Matrix4(); spots.forEach((s, i) => { M.compose(new T.Vector3(s.x, -.3, s.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), i * 2.399), new T.Vector3(s.h, s.h, s.h)); im.setMatrixAt(i, M); }); im.userData.cls = 'ignore'; W.AG.add(im); rep.cypress = {id: cyp.id, n: spots.length}; }
    // HO: the house (Reflector mirror)
    const ho = buildHouse(T, {mats: {wall, floor, wood: wood.mat, marble: marble.mat}, Reflector}); W.HO.add(ho.group); S.ho = ho; { const w = await sp(spec.store?.mirror ?? 99168734403554, 'hand mirror G174', {len: 1.5, flat: true, cls: 'house'}); if (w) { w.position.set(6.6, HOUSE.bed.h + HOUSE.bed.mattress, 1.3); w.rotation.y = .5; W.HO.add(w); } } rep.house = ho.stats; ho.mirror.userData.cls = 'mirrorface'; S.mirrorProxy = new T.Mesh(ho.mirror.geometry, new T.MeshBasicMaterial()); S.mirrorProxy.position.copy(ho.mirror.position); S.mirrorProxy.rotation.copy(ho.mirror.rotation); S.mirrorProxy.userData.cls = 'mirrorface'; S.mirrorProxy.visible = false; ho.group.add(S.mirrorProxy);
    // TH: the theatre with the disc dial, the young crowd, the stage; trees
    const th = buildTheatre(T, {mats: {stone: stone.mat, ring: marble.mat, wood: wood.mat, terrain: terrainMat(earth, grass)}, disc: true}); W.TH.add(th.group); S.th = th;
    for (const [part, ms] of Object.entries(th.tagged)) for (const m of ms) m.userData.cls = ['gnomon', 'dial'].includes(part) ? 'sundial' : ['stage', 'skene', 'plinths', 'columns', 'doors'].includes(part) ? 'stageset' : 'other';
    for (const m of th.tagged.gnomon ?? []) m.castShadow = false;
    { const sd = THEATRE.sundialDisc, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(18), 3)); g.setIndex([0, 1, 2, 3, 4, 5]); const m = new T.Mesh(g, new T.MeshBasicMaterial({color: '#120e0a', transparent: true, opacity: .82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2})); m.name = 'sundial:shadow'; m.userData.cls = 'sundial'; m.renderOrder = 2; W.TH.add(m); S.dial = m; setDial(0); void sd; }
    { const qa = new T.PlaneGeometry(cyp.aspect, 1).translate(0, .5, 0), geo = mergeGeometries([qa.clone(), qa.clone().rotateY(Math.PI / 2)]), nr = geo.attributes.normal; for (let i = 0; i < nr.count; i++) nr.setXYZ(i, 0, 1, 0);
      const mat = hazeify(new T.MeshStandardMaterial({map: cyp.tex, alphaTest: .3, side: T.DoubleSide, roughness: .9}), caveaOuter() + HZ.from, caveaOuter() + HZ.from + HZ.to), im = new T.InstancedMesh(geo, mat, cs.length), M = new T.Matrix4();
      cs.forEach((s, i) => { M.compose(new T.Vector3(s.pos[0], s.pos[1] - .3, s.pos[2]), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (i * 2.399) % 6.283), new T.Vector3(s.h, s.h, s.h)); im.setMatrixAt(i, M); }); im.userData.cls = 'ignore'; W.TH.add(im); rep.cypressTheatre = cs.length; }
    // Medusa (total height THEATRE.medusaHeight, the entry's own 2.5x kept) on the stage
    const med = await actor('medusa', spec.actors.medusa); { const b = new T.Box3().setFromObject(med.a.root), h = b.max.y - b.min.y, k = THEATRE.medusaHeight / h, m = stageMark('medusa'); place(med.a.root, m.pos, m.yaw, k * med.a.root.scale.x); med.a.root.userData.cls = 'medusa'; W.TH.add(med.a.root);
      const bb = new T.Box3().setFromObject(med.a.root); rep.medusa = {size: bb.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2))}; A.medusa = {a: med.a, root: med.a.root, cls: 'medusa', scale: med.a.root.scale.x}; }
    // the young crowd: the mix variants seated (kids 0.7), one InstancedMesh per part + material
    const bakes = [], scales = []; for (const [i, v] of spec.mix.variants.entries()) { const f = await actor('crowd' + i, v.entry, {pose: 'sit'}); bakes.push(bakeSeated(f.a)); scales.push(v.scale); applyPoseSample(f.a, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0}); }
    const members = crowdSeats({variants: bakes.length}), cr = crowdMeshes(bakes, scales, members); W.TH.add(cr.group); rep.crowd = {n: members.length, variants: bakes.length, kids: scales.filter(s => s < 1).length, youngShare: youngShareOf(members, spec.mix.variants), bushy: spec.mix.bushy, tris: Math.round(cr.tris)};
    // the cast: HERO, MAE, MOM, TEACHER, the stoa kids + street folk (standing), HERO-KID, MAE-KID, the pet
    const mk = async (name, entry, o = {}) => { const r = await actor(name, entry, o); r.a.root.userData.cls = o.cls ?? name; r.a.root.visible = false; (o.world ?? W.AG).add(r.a.root); A[name] = {a: r.a, rep: r.rep, root: r.a.root, cls: o.cls ?? name, scale: r.a.root.scale.x}; return r; };
    await mk('hero', spec.hero, {cls: 'hero'}); await mk('mae', spec.mae, {cls: 'mae'}); await mk('mom', spec.mom, {cls: 'mom'}); await mk('teacher', spec.teacher, {cls: 'teacher'});
    for (const [i, k] of spec.kids.entries()) await mk('kid' + i, k, {cls: 'kid', pose: 'sit', ground: true});
    for (const [i, k] of spec.folk.entries()) await mk('folk' + i, k, {cls: 'crowd'});
    await mk('heroKid', kidOf(spec.hero), {cls: 'kidpair', world: W.TH}); await mk('maeKid', kidOf(spec.mae), {cls: 'kidpair', world: W.TH});
    { const d = LOCAL ? {ok: true, meshes: [1]} : await loadItem(base, spec.pet.id); if (!d?.ok || !d.meshes?.length) { rep.errors.push(`prop ${spec.pet.id} (pet) not in the cache (hard FAIL, LESSONS 4)`); } else { const pet = LOCAL ? localSnake() : robloxProp(T, base, d, {height: null}); const m0 = Math.max(...pet.userData.size); pet.scale.setScalar(spec.pet.longest / m0); pet.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(pet), c = bb.getCenter(new T.Vector3()); const hold = new T.Group(); pet.position.set(-c.x, -bb.min.y, -c.z); hold.add(pet); hold.updateMatrixWorld(true); hold.userData.cls = 'pet'; hold.visible = false; W.HO.add(hold); S.pet = {hold, pet, ...petBlinkKit(pet, spec.pet, hold)}; rep.pet = {size: bb.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2)), ...S.pet.info}; } }
    if (spec.previs) await buildPrevis(spec, rep);   // YWA-PREVIS-1 (opt-in): Zeus, the statue row, the name jar, the Minotaur
    world.updateMatrixWorld(true); let tris = 0; world.traverse(o => { if (o.isMesh && o.geometry) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); rep.tris = Math.round(tris);
  } catch (e) { rep.errors.push(String(e.message ?? e).slice(0, 500)); }
  return rep;
}
function setDial(t) { const d = sundialDisc(t), a = d.angleDeg * D, w = THEATRE.sundialDisc.gnomon.w * .8, px = Math.cos(a) * w, pz = -Math.sin(a) * w, y = d.centre[1] + .06, b = d.centre, tp = d.tip, mid = [b[0] + (tp[0] - b[0]) * .8, b[2] + (tp[2] - b[2]) * .8];
  const P = S.dial.geometry.attributes.position; [[b[0] - px, y, b[2] - pz], [mid[0] - px * .55, y, mid[1] - pz * .55], [mid[0] + px * .55, y, mid[1] + pz * .55], [b[0] - px, y, b[2] - pz], [mid[0] + px * .55, y, mid[1] + pz * .55], [b[0] + px, y, b[2] + pz]].forEach((v, i) => P.setXYZ(i, ...v)); P.needsUpdate = true; S.dial.geometry.computeBoundingSphere();
  S.tip ??= (() => { const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); const tm = new T.Mesh(tg, S.dial.material); tm.userData.cls = 'sundial'; tm.renderOrder = 2; W.TH.add(tm); return tm; })();
  const TP = S.tip.geometry.attributes.position; TP.setXYZ(0, mid[0] - px * .55, y, mid[1] - pz * .55); TP.setXYZ(1, tp[0], y, tp[2]); TP.setXYZ(2, mid[0] + px * .55, y, mid[1] + pz * .55); TP.needsUpdate = true; S.tip.geometry.computeBoundingSphere(); return d; }

// ---- scene setup per tile ------------------------------------------------------------------------------------------------------------------------------------------------------
let curSet = 'AG';   // the set group the actors stand in (an actor left in a hidden set group = 0 % visible: GREEK-5 run 2 HO4/6/7)
function show(set, {night = false, t = 0} = {}) {
  curSet = set;
  for (const [k, g] of Object.entries(W)) g.visible = k === set; for (const a of Object.values(A)) a.root.visible = false; if (S.pet) S.pet.hold.visible = false;
  sun.intensity = SUN_I * (night && set === 'HO' ? HOUSE.light.night.sunScale : 1); sun.color.set(night && set === 'HO' ? HOUSE.light.night.moonColor : ENV.sunColor);
  scene.environmentIntensity = ENV_I * (set === 'HO' ? (night ? HOUSE.light.night.envScale : HOUSE.light.day.envScale ?? 1) : 1);  uExp.value = EXPO0 * (night && set === 'HO' ? HOUSE.light.night.exposureGain : 1); if (set === 'HO') S.ho.apply(night, t); }
// stand(name, pos, yaw, pose, opts): place an actor with a pose (applyPoseSample sets position + yaw, so place AFTER posing is wrong; the pose carries the origin). A seated pose uses {ground: true} (dy -1.5 x scale), pos = the seat surface.
const stand = (name, pos, yaw, pose = 'idle', opts = {}) => { const a = A[name]; if (a.root.parent !== W[curSet]) W[curSet].add(a.root); applyPoseSample(a.a, samplePose(pose, 0, opts), {position: pos, yaw}); a.root.visible = true; a.root.updateMatrixWorld(true); return a; };
const sit = (name, pos, yaw) => stand(name, pos, yaw, 'sit', {ground: true});
const standMark = (name, m, pose = 'idle', opts = {}) => stand(name, m.pos, m.yaw, pose, opts);
function chariotSet(t) { const c = chariotAt(t); S.chariot.position.set(...c.pos); S.chariot.rotation.set(0, c.yaw, 0); S.chariot.visible = true; S.chariot.userData.wheels.forEach(w => { w.rotation.x = c.wheel; }); const dd = dustAt(t); S.dust.forEach((m, i) => { const d = dd[i]; m.visible = !!d; if (d) { m.position.set(...d.pos); m.scale.setScalar(d.r); m.material.opacity = d.opacity; } }); return c; }
const petOnPillow = closed => { const pm = houseMark('petPillow'); S.pet.hold.position.set(pm.pos[0], HOUSE.bed.h + HOUSE.bed.mattress + .5, pm.pos[2] + .5); S.pet.hold.rotation.set(0, -S.pet.info.fwdYaw, 0); S.pet.hold.visible = true; S.pet.swap(closed ? 'closed' : 'open'); S.pet.hold.updateMatrixWorld(true); };
const tilePlan = {
  AG1: () => { show('AG'); chariotSet(1.2); standMark('hero', agoraMark('hero')); [[-3, 2.2, 90], [6.5, 4.4, -90], [-9, 1.2, 0], [22, 1.4, 180]].forEach(([x, z, y], i) => stand('folk' + i, [x, 0, z], y * D)); },
  AG2: () => { show('AG'); S.chariot.visible = false; standMark('teacher', agoraMark('teacher')); const seats = benchSeats(); [0, 1, 4, 5].forEach((si, i) => sit('kid' + i, seats[si].pos, seats[si].yaw)); sit('hero', seats[10].pos, seats[10].yaw); },
  AG3: () => { show('AG'); const c = chariotSet(1.9); world.rotation.y = 0; world.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(S.chariot); stand('hero', [bb.min.x - 2.1, 0, c.pos[2] + 1.2], Math.PI * .85); },
  HO4: () => { show('HO'); standMark('mom', houseMark('mom')); standMark('mae', houseMark('maeDining')); },
  HO5: night => { show('HO', {night, t: night ? 40 : 0}); const hb = houseMark('heroBed'), mf = houseMark('maeFloor'); sit('hero', hb.pos, hb.yaw); sit('mae', mf.pos, mf.yaw); if (night && S.pet) petOnPillow(false); },
  HO7: () => { show('HO', {t: 0}); standMark('mae', houseMark('maeMirror')); },
  PET: closed => { show('HO', {night: true, t: 40}); petOnPillow(closed); },
  TH8: () => show('TH'),
  TH11: () => show('TH'),
  TH9: moved => { show('TH'); const m = stageMark('medusa'); A.medusa.root.visible = true; if (!LOCAL) setFace6(A.medusa.a, moved ? MEDUSA_FACES.moved : MEDUSA_FACES.calm); stand('heroKid', [m.pos[0] - 4.4, m.pos[1], m.pos[2] + .5], .12); stand('maeKid', [m.pos[0] - 6.4, m.pos[1], m.pos[2] + .7], .1); },
};
const boxOf = cls => { world.rotation.y = 0; world.updateMatrixWorld(true); const b = new T.Box3(); world.traverse(o => { if (o.visible && o.userData?.cls === cls && (o.isMesh || o.isGroup || o.isObject3D)) { let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) vis = false; if (vis) b.expandByObject(o); } }); return b; };
const boxPts = b => { const o = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) o.push(new T.Vector3(x, y, z)); return o; };
const V = (...a) => new T.Vector3(...a);
// ---- camera + gates (the theatre stage's: group framing, ID pass, visibility + clearance) -------------------------------------------------------------------------------------
function aim(cam, w, h) { world.rotation.y = PSI; world.updateMatrixWorld(true);
  if (renderer.domElement.width !== w || renderer.domElement.height !== h) { renderer.setSize(w, h, false); composer.setSize(w, h); }
  camera.aspect = w / h; camera.fov = cam.fov; camera.near = .1; camera.far = 6000; camera.position.fromArray(rotY(cam.pos, PSI)); camera.up.set(0, 1, 0); camera.lookAt(...rotY(cam.target, PSI)); if (cam.roll) camera.rotateZ(cam.roll * D); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const tg = new T.Vector3(...rotY(cam.target, PSI)), R = cam.shadowR ?? 30; sun.position.copy(tg).addScaledVector(sunDir, R * 4); sun.target.position.copy(tg); sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, {left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 10}); sun.shadow.camera.updateProjectionMatrix(); if (cam.shadowMap) { if (sun.shadow.mapSize.x !== cam.shadowMap) { sun.shadow.mapSize.set(cam.shadowMap, cam.shadowMap); sun.shadow.map?.dispose(); sun.shadow.map = null; } } else { sun.shadow.mapSize.set(4096, 4096); sun.shadow.map?.dispose(); sun.shadow.map = null; } }   // cam.shadowMap (opt-in, YWA reel): a fixed map re-used frame to frame
function fitDistance(pts, centre, dir, fov, aspect, margin) { const c = new T.PerspectiveCamera(fov, aspect, .1, 6000), ok = d => { c.position.copy(centre).addScaledVector(dir, -d); c.lookAt(centre); c.updateMatrixWorld(); c.updateProjectionMatrix(); return pts.every(p => { const v = p.clone().project(c); return v.z < 1 && Math.abs(v.x) * margin <= 1 && Math.abs(v.y) * margin <= 1; }); };
  let lo = 1, hi = 3000; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } return hi; }
const sunAngle = (pos, target) => { const v = [target[0] - pos[0], target[2] - pos[2]], a = Math.abs(((phi(v[0], v[1]) - LP.sunPhiDeg * D) / D % 360 + 540) % 360 - 180); return +a.toFixed(1); };
// group candidates: every (azimuth, elevation) fits the listed classes' union box, margin = framing size; the sun is beside / behind (>= minSun) where the set is lit by it
function groupCands(classes, {azs, els, fov = 36, margin = 1.12, shadowR = 24, minSun = 50, centreY = null, extra = []} = {}) {
  const b = new T.Box3(); for (const c of classes) { const x = boxOf(c); if (!x.isEmpty()) b.union(x); } if (b.isEmpty()) return []; const pts = boxPts(b), centre = b.getCenter(new T.Vector3()); if (centreY != null) centre.y = centreY; const out = [];
  for (const az of azs) for (const el of els) { const dir = V(-Math.sin(az * D) * Math.cos(el * D), -Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)), d = fitDistance(pts, centre, dir, fov, 16 / 9, margin), pos = centre.clone().addScaledVector(dir, -d); out.push({label: `az${az} el${el}`, fov, pos: pos.toArray(), target: centre.toArray(), shadowR, sunAngle: sunAngle(pos.toArray(), centre.toArray())}); }
  return [...out.filter(c => c.sunAngle >= minSun).sort((a, b) => Math.abs(a.sunAngle - 135) - Math.abs(b.sunAngle - 135)), ...out.filter(c => c.sunAngle < minSun), ...extra]; }
const PAL = {hero: [0, 255, 0], mae: [255, 0, 0], mom: [0, 0, 255], teacher: [255, 255, 0], kid: [255, 0, 255], kidpair: [0, 255, 255], crowd: [255, 128, 0], pet: [128, 255, 0], medusa: [255, 64, 64], banner: [128, 0, 255], prop: [255, 255, 255], plate: [0, 128, 255], table: [200, 100, 50], mirrorface: [255, 190, 190], sundial: [250, 250, 120], agora: [128, 128, 128], house: [96, 96, 96], bed: [140, 90, 160], stageset: [100, 100, 160], sign: [90, 160, 90], other: [64, 64, 64]};
const IDM = Object.fromEntries(Object.entries(PAL).map(([k, c]) => [k, new T.MeshBasicMaterial({color: new T.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, T.SRGBColorSpace), side: T.DoubleSide})]));
const clsOf = o => { for (let p = o; p; p = p.parent) if (p.userData?.cls) return p.userData.cls; return 'other'; };
function idPass(w, h, {only = null, hide = []} = {}) {
  const rf = S.ho?.mirror, rfWas = rf?.visible, px = S.mirrorProxy; if (rf && px) { px.visible = rfWas && W.HO.visible && (!only || only.includes('mirrorface')) && !hide.includes('mirrorface'); rf.visible = false; px.material = IDM.mirrorface; }   // a Reflector's onBeforeRender needs its own shader: a plain disc stands in for it in the ID pass
  const saved = []; world.traverse(o => { if (!o.isMesh || o === px || o === rf) return; const c = clsOf(o); saved.push([o, o.material, o.visible]); if (c === 'ignore' || hide.includes(c) || (only && !only.includes(c))) { o.visible = false; return; } o.material = IDM[c] ?? IDM.other; });
  const bg = scene.background, env = scene.environment; scene.background = new T.Color(0); scene.environment = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
  renderer.render(scene, camera); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', {willReadFrequently: true}); g.drawImage(renderer.domElement, 0, 0); const d = g.getImageData(0, 0, w, h).data;
  for (const [o, m, v] of saved) { o.material = m; o.visible = v; } if (rf && px) { rf.visible = rfWas; px.visible = false; } scene.background = bg; scene.environment = env; renderer.shadowMap.enabled = sm;
  const n = {}, box = {}, keys = Object.keys(PAL); for (const k of keys) { n[k] = 0; box[k] = [w, h, -1, -1]; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; let k = null; for (const kk of keys) { const c = PAL[kk]; if (Math.abs(d[i] - c[0]) < 24 && Math.abs(d[i + 1] - c[1]) < 24 && Math.abs(d[i + 2] - c[2]) < 24) { k = kk; break; } } if (!k) continue; n[k]++; const b = box[k]; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
  return {n, box}; }
const rc = new T.Raycaster(), DIRS = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) DIRS.push(new T.Vector3(x, y, z).normalize());
function clearance(hide = []) { const targets = []; world.traverse(o => { if (o.isMesh && o.visible) { let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) vis = false; const c = clsOf(o); if (vis && c !== 'ignore' && c !== 'mirrorface' && !hide.includes(c)) targets.push(o); } }); let m = Infinity;
  for (const dd of DIRS) { rc.set(camera.position, dd); rc.far = 60; const hh = rc.intersectObjects(targets, false)[0]; if (hh) m = Math.min(m, hh.distance); } return m; }
function measure(cam, w, h, rule) {
  aim(cam, w, h); const hide = rule.hide ?? [], A0 = idPass(w, h, {hide}), tot = w * h, u = [w, h, -1, -1];
  for (const k of rule.union) { const b = A0.box[k]; if (b[2] < 0) continue; u[0] = Math.min(u[0], b[0]); u[1] = Math.min(u[1], b[1]); u[2] = Math.max(u[2], b[2]); u[3] = Math.max(u[3], b[3]); }
  const covered = u[2] >= 0 ? (u[2] - u[0] + 1) * (u[3] - u[1] + 1) / tot : 0, unocc = {};
  for (const k of rule.unocc) { const iso = idPass(w, h, {only: [k]}); unocc[k] = iso.n[k] ? +(A0.n[k] / iso.n[k]).toFixed(3) : 0; }
  const px = Object.fromEntries(Object.keys(PAL).filter(k => A0.n[k]).map(k => [k, A0.n[k]])), seen = covered >= rule.min && rule.unocc.every(k => unocc[k] >= .9) && rule.union.some(k => A0.n[k] > 0) && (rule.need ?? []).every(k => (A0.n[k] ?? 0) > (rule.needPx ?? 40));
  const clear = seen ? clearance(hide) : null, pass = seen && clear >= 2;
  return {pass, rule: {min: rule.min, union: rule.union, unocc: rule.unocc, hide, need: rule.need ?? []}, covered: +covered.toFixed(4), unoccluded: unocc, clearance: clear == null ? null : +clear.toFixed(2), pixels: px}; }
function render(cam, w, h) { aim(cam, w, h); composer.render(); return renderer.domElement.toDataURL('image/png'); }
function pick(cands, mw, mh, rule) { const tried = []; let win = null;
  for (const [i, cam] of cands.entries()) { const m = measure(cam, mw, mh, rule); tried.push({i, label: cam.label, pass: m.pass, covered: m.covered, unocc: m.unoccluded, clear: m.clearance}); if (m.pass) { win = {i, cam, m}; break; } if (!win || m.covered > win.m.covered) win = {i, cam, m}; }
  return {win, tried}; }
const AZ = [0, 180, -150, 150, -120, 120, -90, 90, -60, 60, -30, 30];
const camOut = c => ({label: c.label, pos: c.pos.map(v => +(+v).toFixed(2)), target: c.target.map(v => +(+v).toFixed(2)), fov: c.fov, sunAngle: c.sunAngle ?? sunAngle(c.pos, c.target)});
const RULES = {
  AG1: {union: ['hero', 'crowd', 'banner', 'prop'], min: .08, unocc: ['hero'], need: ['banner']}, AG2: {union: ['teacher', 'hero', 'kid'], min: .25, unocc: ['teacher', 'hero']}, AG3: {union: ['hero', 'prop'], min: .25, unocc: ['hero', 'prop']},
  HO4: {union: ['mom', 'mae', 'table', 'plate'], min: .25, unocc: ['mom', 'mae'], need: ['plate']}, HO5: {union: ['mae', 'hero'], min: .25, unocc: ['mae', 'hero']}, HO6: {union: ['mae', 'hero', 'pet'], min: .25, unocc: ['mae', 'hero']},
  HO7: {union: ['mae', 'mirrorface'], min: .25, unocc: ['mae', 'mirrorface'], need: ['mirrorface']}, TH8: {union: ['sundial'], min: .2, unocc: ['sundial']}, TH9: {union: ['kidpair', 'medusa'], min: .25, unocc: ['kidpair', 'medusa']}, PET: {union: ['pet'], min: .25, unocc: ['pet']}, TH11: {union: ['crowd'], min: .25, unocc: ['crowd']},
};
function candsFor(name) {
  if (name === 'AG1') { const e = extent(), c = V(-2, 4, -2), pts = [V(e.minX + 6, 0, e.minZ + 18), V(e.maxX - 6, 0, e.minZ + 18), V(e.minX + 6, 9, 8), V(e.maxX - 6, 9, 8), ...boxPts(boxOf('hero')), ...boxPts(boxOf('banner'))], out = [];
    for (const az of [-20, 10, -35, 25, 0, 40, -50]) for (const el of [32, 24, 40]) { const dir = V(-Math.sin(az * D) * Math.cos(el * D), -Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)), d = fitDistance(pts, c, dir, 42, 16 / 9, 1.04), pos = c.clone().addScaledVector(dir, -d); out.push({label: `az${az} el${el}`, fov: 42, pos: pos.toArray(), target: c.toArray(), shadowR: 55, sunAngle: sunAngle(pos.toArray(), c.toArray())}); }
    return [...out.filter(c => c.sunAngle >= 50), ...out.filter(c => c.sunAngle < 50)]; }
  if (name === 'AG2') return groupCands(['teacher', 'hero', 'kid'], {azs: [0, 15, -15, 30, -30, 45, -45, 60, -60, 90, -90], els: [8, 14, 4, 20], fov: 34, margin: 1.12});
  if (name === 'AG3') return groupCands(['hero', 'prop'], {azs: [0, -15, 15, -30, 30, -45, 45, -60, 60], els: [8, 14, 4], fov: 36, margin: 1.1, shadowR: 28});
  if (name === 'HO4') { const out = []; for (const [dx, y, z, fov] of [[0, 6.6, 17, 36], [0, 7.4, 16, 38], [-1, 6.4, 15, 40], [0, 8.4, 15, 40], [-1, 5.6, 13, 44], [-1, 6.4, 13, 48], [-1.4, 6, 12, 50], [0, 7, 12, 46], [-1, 8, 12, 50], [-2, 6.4, 11, 52], [-1.5, 7, 12, 56]]) out.push({label: `dine dx${dx} z${z}`, fov, pos: [-3.7 + dx, y, z], target: [-3.7, 3.1, -1.4], shadowR: 14, sunAngle: 100}); return out; }
  if (name === 'HO5' || name === 'HO6') return groupCands(name === 'HO6' ? ['mae', 'hero', 'pet'] : ['mae', 'hero'], {azs: [0, 20, -20, 160, 180, -160, 40, -40, 90, -90], els: [12, 18, 6, 26], fov: 30, margin: 1.0, minSun: 0, shadowR: 14});
  if (name === 'HO7') { const out = []; for (const [x, y, z, fov] of [[5, 4.2, 3.5, 34], [4.4, 4.6, 4.5, 34], [5.6, 4, 2.6, 32], [3.6, 4.4, 4, 36], [6, 4.8, 5, 34]]) out.push({label: `mirror cam ${x},${z} fov${fov}`, fov, pos: [x, y, z], target: [1.3, 3.5, -3.3], shadowR: 12, sunAngle: 180}); return out; }
  if (name === 'TH11') { const m = stageMark('medusa'), out = []; for (const ty of [14, 10, 18]) for (const fov of [58, 48, 66]) for (const tx of [0, 14, -14]) out.push({label: `crowd ty${ty} fov${fov} tx${tx}`, fov, pos: [m.pos[0], 5.4, m.pos[2] + 1.5], target: [tx, ty, 42], shadowR: 60, sunAngle: 100}); return out; }
  if (name === 'TH8') { const sd = THEATRE.sundialDisc, c = V(sd.x, sd.h, sd.z), out = []; for (const [h, fov] of [[11.5, 34], [13, 30], [9.8, 44]]) out.push({label: `topdown h${h}`, fov, pos: [c.x + .001, h, c.z - .02], target: c.toArray(), shadowR: 9, sunAngle: 180}); return out; }
  if (name === 'TH9') return groupCands(['kidpair', 'medusa'], {azs: [0, 12, -12, 25, -25, 40, -40, 55, -55], els: [6, 12, 3, 18], fov: 40, margin: 1.1, shadowR: 24, minSun: 40});
  if (name === 'PET') { world.rotation.y = 0; world.updateMatrixWorld(true); const b = new T.Box3().setFromObject(S.pet.hold), c = b.getCenter(new T.Vector3()), out = []; for (const az of [0, 20, -20, 40, -40, 60, -60, 90, -90]) for (const el of [30, 40, 22]) { const dir = V(-Math.sin(az * D) * Math.cos(el * D), -Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)), d = fitDistance(boxPts(b), c, dir, 22, 16 / 9, .8), pos = c.clone().addScaledVector(dir, -d); out.push({label: `pet az${az} el${el}`, fov: 22, pos: pos.toArray(), target: c.toArray(), shadowR: 8, sunAngle: 180}); } return out; }
  throw Error('unknown tile ' + name);
}
// tile(name, {w, h}) -> {png | pngs, states, gate, cam, tried}. Multi-state tiles (sundial 3, Medusa calm/moved, pet open/closed) keep ONE camera and swap the state.
function tile(name, {w = 960, h = 540} = {}) {
  const cl = {AG1: () => tilePlan.AG1(), AG2: () => tilePlan.AG2(), AG3: () => tilePlan.AG3(), HO4: () => tilePlan.HO4(), HO5: () => tilePlan.HO5(false), HO6: () => tilePlan.HO5(true), HO7: () => tilePlan.HO7(), TH8: () => tilePlan.TH8(), TH11: () => tilePlan.TH11(), TH9: () => tilePlan.TH9(false), PET: () => tilePlan.PET(false)};
  cl[name](); if (name === 'TH8') setDial(0); const {win, tried} = pick(candsFor(name), 480, 270, RULES[name]);
  if (name === 'TH8') { const ts = [0, THEATRE.sundialDisc.T / 2, THEATRE.sundialDisc.T], pngs = [], states = []; for (const t of ts) { const d = setDial(t); states.push({t, line: d.line, angleDeg: d.angleDeg, tip: d.tip}); pngs.push(render(win.cam, w, h)); } setDial(0); return {pngs, states, gate: win.m, cam: camOut(win.cam), tried}; }
  if (name === 'TH9') { const pngs = [render(win.cam, w, h)]; tilePlan.TH9(true); pngs.push(render(win.cam, w, h)); const m2 = measure(win.cam, 480, 270, RULES.TH9); return {pngs, states: [{face: MEDUSA_FACES.calm}, {face: MEDUSA_FACES.moved, gate: m2.pass}], gate: win.m.pass && !m2.pass ? m2 : win.m, cam: camOut(win.cam), tried}; }
  if (name === 'PET') { const pngs = [render(win.cam, w, h)]; tilePlan.PET(true); pngs.push(render(win.cam, w, h)); const m2 = measure(win.cam, 480, 270, RULES.PET); return {pngs, states: [{eyes: 'open'}, {eyes: 'closed'}], gate: win.m.pass && !m2.pass ? m2 : win.m, cam: camOut(win.cam), tried}; }
  if (name === 'AG1') chariotSet(1.2);
  return {png: render(win.cam, w, h), gate: win.m, cam: camOut(win.cam), tried};
}
const info = () => ({env: ENV.info, sun: {phiDeg: +(sunPhi / D).toFixed(1), el: +ENV.sunEl.toFixed(1), color: ENV.sunColor, psiDeg: +(PSI / D).toFixed(1)}, exposure: EXPO0, errors, pack: FP ? {loaded: FP.loaded ?? 0, missing: (FP.missing ?? []).length, error: FP.error ?? null} : null});
// ---- YWA HOOK PREVIS (YWA-PREVIS-1, opt-in: build(spec with spec.previs) + window.__g5.previs(row, variant)) -----------------------------------------------------------------------------
// The PICTURE_LOCK hook rows 1-12 (stories/you-win-again/hook.json) rendered through THIS stage (same look5 light, same assets as the GREEK-5 sets) with the SHOT KIT camera (engine/shotkit.js:
// group framing + deoccluder + group rule, 9:16). Adds only: Zeus (GREEK-2 #3, 1.2x), the 10 marble statues + the beanie statue on the theatre's plinths, the name jar (store amphora on a stand),
// the Minotaur prop (axe removed by name / grey, as greek2's hideParts), staging per row, and the gate. A missing asset = hard FAIL naming its id (LESSONS 4); LOCAL stand-ins never reach a farm sheet (LESSONS 5).
for (const [k, c] of Object.entries({zeus: [255, 0, 128], jar: [60, 255, 140], mino: [200, 0, 255], statuesR: [255, 200, 120], statuesL: [120, 200, 255], beanie: [255, 120, 200]})) { PAL[k] = c; IDM[k] = new T.MeshBasicMaterial({color: new T.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, T.SRGBColorSpace), side: T.DoubleSide}); }
const PV = {hook: null, spec: null};
function hideAxe(obj, rep) {
  obj.updateMatrixWorld(true); const B0 = new T.Box3().setFromObject(obj), H = B0.max.y - B0.min.y, drop = [], re = /axe|blade|weapon|hammer|club|mace|spear|sword/i; let total = 0;
  obj.traverse(o => { if (!o.isMesh) return; total++; const c = o.material?.color, map = o.material?.map, b = new T.Box3().setFromObject(o), cy = (b.min.y + b.max.y) / 2 - B0.min.y, mx = c ? Math.max(c.r, c.g, c.b) : 0, spread = c && mx > 1e-4 ? (mx - Math.min(c.r, c.g, c.b)) / mx : 1;
    if (re.test(o.name || '') || (c && !map && spread < .3 && cy < .8 * H)) drop.push(o); });
  for (const o of drop) o.parent?.remove(o);
  if (!drop.length) rep.errors.push('mino: no axe part matched (hard FAIL)'); else if (drop.length > .35 * total) rep.errors.push(`mino: ${drop.length} of ${total} parts hidden (> 35 %)`);
  obj.updateMatrixWorld(true); const b = new T.Box3().setFromObject(obj), c = b.getCenter(new T.Vector3()); obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b.min.y; rep.axe = {hidden: drop.length, of: total}; }
async function buildPrevis(spec, rep) {
  const P = spec.previs, R = rep.previs = {statues: [], axe: null}; PV.hook = P.hook; PV.spec = spec;
  const marble = await cc0('theatre_marble');
  { const r = await actor('zeus', P.zeus); r.a.root.scale.setScalar(P.zeusScale ?? 1.2); r.a.root.userData.cls = 'zeus'; r.a.root.visible = false; W.AG.add(r.a.root); A.zeus = {a: r.a, root: r.a.root, cls: 'zeus', scale: r.a.root.scale.x}; }
  const SPOSE = P.statuePoses ?? ['idle', 'shrug', 'thinker', 'idle', 'point', 'idle', 'wave', 'idle', 'sit', 'idle'];   // natural kid poses from the pose library (hands at sides, one waving, one sitting on the plinth edge, ...)
  for (let i = 1; i <= THEATRE.statues.n; i++) { const s = statueSlot(i), fi = (i - 1) % spec.folk.length, r = await actor('statue' + i, s.beanie ? spec.hero : spec.folk[fi]), c = r.a.root;   // each statue its own build (never a clone); the beanie statue = the hero body in marble (no red)
    c.traverse(o => { if (o.isMesh) { o.material = marble.mat; o.castShadow = o.receiveShadow = true; } }); place(c, s.pos, s.yaw, s.scale); const pn = SPOSE[i - 1] ?? 'idle', sit = pn === 'sit', yw = s.yaw + (((i * 37) % 7) - 3) * .09;
    applyPoseSample(r.a, samplePose(pn, 0, sit ? {ground: true} : {}), {position: [s.pos[0], s.pos[1], s.pos[2] + (sit ? s.plinth.d / 2 - .25 : 0)], yaw: yw}); c.updateMatrixWorld(true);
    c.userData.cls = s.beanie ? 'beanie' : s.wing === 'R' ? 'statuesR' : 'statuesL'; W.TH.add(c); (S.statueRoots ??= []).push(c); R.statues.push({i, beanie: !!s.beanie, pose: pn}); }
  { const grp = new T.Group(); grp.name = 'jar'; grp.userData.cls = 'jar'; let vessel;
    if (LOCAL) { vessel = new T.Mesh(new T.LatheGeometry([[.001, 0], [.5, .05], [.9, .5], [.8, 1.1], [.35, 1.4], [.4, 1.6]].map(([x, y]) => new T.Vector2(x, y)), 16), new T.MeshStandardMaterial({color: '#b8683a'})); vessel.scale.setScalar(1.6); }
    else { const d = await loadItem(base, P.jar.id); if (!d?.ok || !d.meshes?.length) throw Error(`prop ${P.jar.id} (name jar) not in the cache (hard FAIL, LESSONS 4)`); vessel = fitStore(robloxProp(T, base, d, {}), {hgt: P.jar.hgt ?? 2.6}); }
    vessel.traverse(o => { o.castShadow = o.receiveShadow = true; }); const ped = new T.Mesh(new T.BoxGeometry(1.9, 2, 1.9), marble.mat); ped.position.y = 1; ped.castShadow = ped.receiveShadow = true; grp.add(vessel, ped); grp.visible = false; W.TH.add(grp); S.jar = {grp, vessel, ped}; }
  { let g; if (LOCAL) { g = new T.Group(); const m = new T.Mesh(new T.BoxGeometry(3.4, 8, 2.6), new T.MeshStandardMaterial({color: '#6a4a3a'})); m.position.y = 4; g.add(m); }
    else { const d = await loadItem(base, P.mino.id); if (!d?.ok || !d.meshes?.length) throw Error(`prop ${P.mino.id} (Minotaur) not in the cache (hard FAIL, LESSONS 4)`); g = robloxProp(T, base, d, {height: P.mino.height ?? 8.5}); hideAxe(g, rep); R.axe = rep.axe; }
    g.traverse(o => { o.castShadow = o.receiveShadow = true; }); g.userData.cls = 'mino'; g.visible = false; W.AG.add(g); S.mino = g; }
}
// roots of a subject: actors by id (their R6 root), things by class (the highest visible object of that class)
const visChain = o => { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; };
function rootsOfCls(cls) { const out = []; const walk = o => { if (o.userData?.cls === cls && visChain(o)) { out.push(o); return; } for (const c of o.children) walk(c); }; walk(world); return out; }
const SUBJ = {MEDUSA: {actors: ['medusa']}, 'HERO-KID': {actors: ['heroKid']}, ZEUS: {actors: ['zeus']}, HERO: {actors: ['hero']}, FOLK: {actors: ['folk0', 'folk1', 'folk2', 'folk3']}, CROWD: {cls: ['crowd']}, 'CROWD-FRONT': {cls: ['crowd'], fixed: {min: [-12, 1, 14], max: [12, 6, 20]}},   // the first tier rows above the orchestra (a framing volume: the packed tiers in the frame)
   STATUES: {cls: ['statuesL', 'statuesR', 'beanie']}, 'STATUES-R': {cls: ['statuesR', 'beanie']},
  JAR: {cls: ['jar']}, BANNER: {cls: ['banner']}, SIGN: {cls: ['sign']}, MINO: {cls: ['mino']}, 'MEDUSA-HAIR': {actors: ['medusa'], slice: [.86, .98], xf: .3}};
function subjectsFor(names) {
  world.rotation.y = 0; world.updateMatrixWorld(true); const out = [];
  for (const n of names) { const d = SUBJ[n]; if (!d) throw Error('previs: unknown subject ' + n);
    if (d.actors) { for (const id of d.actors) { const a = A[id]; if (!a || !visChain(a.root)) continue; const b = new T.Box3().setFromObject(a.root); if (b.isEmpty()) continue; if (d.slice) { const h = b.max.y - b.min.y, y0 = b.min.y; b.min.y = y0 + h * d.slice[0]; b.max.y = y0 + h * d.slice[1]; if (d.xf) { const cx = (b.min.x + b.max.x) / 2, hw = (b.max.x - b.min.x) * d.xf / 2; b.min.x = cx - hw; b.max.x = cx + hw; } }
        out.push({name: d.actors.length > 1 ? n + ':' + id : n, group: n, box: {min: b.min.toArray(), max: b.max.toArray()}, kind: d.slice ? 'thing' : 'actor', roots: [a.root], actor: id, classes: [a.cls]}); } }
    else { const roots = d.cls.flatMap(rootsOfCls); if (!roots.length) continue; const b = new T.Box3(); if (d.fixed) b.set(new T.Vector3(...d.fixed.min), new T.Vector3(...d.fixed.max)); else roots.forEach(o => b.expandByObject(o)); out.push({name: n, group: n, box: {min: b.min.toArray(), max: b.max.toArray()}, kind: 'thing', roots, classes: d.cls}); } }
  return out;
}
function applyStage(st) {
  world.rotation.y = 0; world.updateMatrixWorld(true); show(st.set); const crowd = W.TH.children.find(c => c.name === 'crowd'); if (crowd) crowd.visible = !st.hideCrowd;
  if (S.jar) { S.jar.grp.visible = false; if (S.jar.grp.parent !== W.TH && S.jar.grp.parent !== W.AG) W[curSet].add(S.jar.grp); } if (S.mino) S.mino.visible = false;
  if (S.chariot) S.chariot.visible = !st.hideChariot && S.chariot.visible; if (st.hideChariot) for (const m of S.dust ?? []) m.visible = false;
  for (const o of Object.values(A)) { o.base ??= o.root.scale.x; o.root.scale.setScalar(o.base); }
  for (const a of st.actors ?? []) { const o = A[a.id]; if (!o) throw Error('previs: no actor ' + a.id); if (o.root.parent !== W[curSet]) W[curSet].add(o.root);
    if (a.mult) o.root.scale.setScalar(o.base * a.mult);
    applyPoseSample(o.a, samplePose(a.pose ?? 'idle', a.t ?? 0, {}), {position: a.at, yaw: (a.yaw ?? 0) * D}); o.root.visible = true; o.root.updateMatrixWorld(true);
    if (!LOCAL && a.face) setFace6(o.a, a.face, {blink: !!a.blink}); }
  for (const p of st.props ?? []) { if (p.id === 'jar') { const j = S.jar; j.grp.visible = true; if (j.grp.parent !== W[curSet]) W[curSet].add(j.grp); j.ped.visible = !!p.stand; j.vessel.position.y = p.stand ? 2 : 0;
      if (p.hold) { const h = A[p.hold], tips = ['leftShoulder', 'rightShoulder'].map(k => h.a.pivots[k].localToWorld(new T.Vector3(0, -2, 0))), mid = tips[0].clone().add(tips[1]).multiplyScalar(.5), hs = h.root.scale.x; j.vessel.position.y = -1.25; j.vessel.scale.setScalar(1); j.grp.position.copy(mid); j.grp.position.y += .15 * hs; j.grp.rotation.set((p.tilt ?? 0) * D, 0, 0); }   // HELD: the jar sits at the midpoint of his two hand tips (a pure function of the pose)
      else { j.grp.position.set(...p.at); j.grp.rotation.set(0, 0, (p.tilt ?? 0) * D); } j.grp.updateMatrixWorld(true); }
    else if (p.id === 'mino') { const m = S.mino; m.visible = true; m.position.set(...p.at); m.rotation.set(0, (p.yaw ?? 0) * D, 0); m.updateMatrixWorld(true); } }
  world.rotation.y = 0; world.updateMatrixWorld(true);
}
// ray tests for the deoccluder (shotkit ctx.test): a subject is blocked when >= 2 of its 3 sample points are hidden by a mesh that is not its own; clear = the nearest geometry in 26 directions
function makeTest(subs) {
  const solid = []; world.traverse(o => { if (o.isMesh && visChain(o) && clsOf(o) !== 'ignore' && clsOf(o) !== 'mirrorface') solid.push(o); }); const rc2 = new T.Raycaster(), own = (o, s) => { for (let p = o; p; p = p.parent) if (s.roots.includes(p)) return true; return false; };
  return pose => { const Pp = new T.Vector3(...pose.position), blocked = [];
    for (const s of subs) { const b = s.box, c = [(b.min[0] + b.max[0]) / 2, 0, (b.min[2] + b.max[2]) / 2], h = b.max[1] - b.min[1]; let hid = 0;
      for (const f of [.5, .8, .35]) { const q = new T.Vector3(c[0], b.min[1] + f * h, c[2]), d = q.clone().sub(Pp), far = d.length(); rc2.set(Pp, d.normalize()); rc2.near = 0; rc2.far = far + .5; const hit = rc2.intersectObjects(solid, false)[0]; if (hit && !own(hit.object, s) && hit.distance < far - .3) hid++; }
      if (hid >= 2) blocked.push(s.name); }
    let m = Infinity; for (const dd of DIRS) { rc2.set(Pp, dd); rc2.near = 0; rc2.far = 60; const hh = rc2.intersectObjects(solid, false)[0]; if (hh) m = Math.min(m, hh.distance); }
    return {blocked, clear: m}; };
}
// FACE visibility (group rule: 100 %): 5 rays to the face (centre, +-0.3 head width, +-0.25 head height), the first hit must belong to the actor; facing = the actor's forward . direction to the camera
function faceCheck(s, camPos, solid) {
  const a = A[s.actor]; if (!a) return null; world.rotation.y = 0; world.updateMatrixWorld(true); const hp = a.a.pivots.head.getWorldPosition(new T.Vector3()), sc = a.root.scale.x, hs = 1.2 * sc, cp = new T.Vector3(...camPos), up = new T.Vector3(0, 1, 0), c0 = hp.clone().addScaledVector(up, .6 * sc);
  const toCam = cp.clone().sub(c0).normalize(), right = new T.Vector3().crossVectors(up, toCam).normalize(), pts = [c0, c0.clone().addScaledVector(right, .3 * hs), c0.clone().addScaledVector(right, -.3 * hs), c0.clone().addScaledVector(up, .25 * hs), c0.clone().addScaledVector(up, -.25 * hs)];
  let ok = 0; const rc2 = new T.Raycaster(); for (const q of pts) { const d = q.clone().sub(cp), far = d.length(); rc2.set(cp, d.normalize()); rc2.near = 0; rc2.far = far + .5; const hit = rc2.intersectObjects(solid, false)[0]; let mine = true; if (hit && hit.distance < far - .15) { mine = false; for (let p = hit.object; p; p = p.parent) if (p === a.root) mine = true; } if (mine) ok++; }
  const yaw = a.root.rotation.y, fwd = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), facing = +fwd.dot(new T.Vector3(toCam.x, 0, toCam.z).normalize()).toFixed(2);
  return {id: s.actor, face: ok / pts.length, facing}; }
const solidList = () => { const o = []; world.traverse(m => { if (m.isMesh && visChain(m) && clsOf(m) !== 'ignore' && clsOf(m) !== 'mirrorface') o.push(m); }); return o; };
function previs(rowNo, vk, {w = 540, h = 960} = {}) {
  const row = PV.hook.rows.find(r => r.row === rowNo), v = row.variants.find(x => x.k === vk); if (!row || !v) throw Error(`previs: no row ${rowNo} variant ${vk}`);
  const stage = v.stage ?? row.stage; applyStage(stage); const subs = subjectsFor(v.subjects ?? row.subjects), names = subs.map(s => s.name), aspect = w / h;
  const missing = (v.subjects ?? row.subjects).filter(n => !subs.some(s => s.group === n)); if (missing.length) return {error: 'subjects not in the scene: ' + missing.join(', '), fails: ['subjects missing: ' + missing.join(', ')], pass: false};
  const shot = {type: row.shot, subjects: names, framing: v.framing, angle: v.angle, move: v.move, dur: v.dur, beat: v.beat ?? row.beat, anchor: v.anchor ? subs.find(s => s.group === v.anchor)?.name : undefined}, test = makeTest(subs), sol = v.cam ? {ok: true, slide: 0, tried: [], why: null, sample: () => ({position: v.cam.pos, target: v.cam.target, fov: v.cam.fov})} : solveShot(shot, subs, {aspect, test, deocc: {clear: 2.6}});
  const lt = v.lt ?? (v.move?.kind === 'static' ? 0 : v.dur / 2), pose = sol.sample(lt), dist = Math.hypot(...pose.position.map((p, i) => p - pose.target[i])), cam = {pos: pose.position, target: pose.target, fov: pose.fov, shadowR: Math.min(90, Math.max(16, dist * .9 + 10)), sunAngle: sunAngle(pose.position, pose.target)};
  if (stage.kidCorner) { const kc = stage.kidCorner, o = A.heroKid, c3 = new T.PerspectiveCamera(pose.fov, aspect, .1, 6000); c3.position.fromArray(pose.position); c3.lookAt(...pose.target); c3.updateMatrixWorld(); c3.updateProjectionMatrix();
    const hh = new T.Box3().setFromObject(o.root).getSize(new T.Vector3()).y, dir = new T.Vector3(kc.ndc[0], kc.ndc[1], .5).unproject(c3).sub(c3.position).normalize(), Pk = c3.position.clone().addScaledVector(dir, kc.dist);
    applyPoseSample(o.a, samplePose('idle', 0, {}), {position: [Pk.x, Pk.y - hh, Pk.z], yaw: kc.yaw * D}); o.root.visible = true; o.root.updateMatrixWorld(true); }   // the kid's beanie edge in the lower corner: his head top lands at the asked screen point
  const cls = [...new Set(subs.flatMap(s => s.classes))], g = {...row.gate, ...(v.gate ?? {})}, rule = {union: cls, min: g.min, unocc: (g.unocc ?? []).filter(k => cls.includes(k) || true), need: g.need ?? [], needPx: g.needPx ?? 40, hide: g.hide ?? []};
  const fails = []; if (!sol.ok) fails.push(sol.why);
  const solid = solidList(), group = isGroupShot(shot, subs), actorSubs = subs.filter(s => s.kind === 'actor' && s.actor), faces = actorSubs.map(s => faceCheck(s, pose.position, solid)).filter(Boolean);
  const mw = 270, mh = Math.round(270 / aspect), m = measure(cam, mw, mh, rule); if (!m.pass) fails.push(`visibility: covered ${m.covered}, unoccluded ${JSON.stringify(m.unoccluded)}, clearance ${m.clearance}, need ${JSON.stringify(rule.need)}`);
  const need = new Set([...(g.faces ?? []), ...(group ? actorSubs.map(s => s.actor) : [])]); for (const f of faces) if (need.has(f.id) && (f.face < .995 || f.facing < -.15)) fails.push(`face ${f.id}: ${(f.face * 100).toFixed(0)} % visible, facing ${f.facing}`);
  for (const [id, mn] of Object.entries(g.minH ?? {})) { const s2 = subs.find(x => x.actor === id), hv = s2 ? heightFrac({position: pose.position, target: pose.target, fov: pose.fov}, s2.box, aspect) : 0; if (!(hv >= mn)) fails.push(`${id}: ${(hv * 100).toFixed(1)} % of the frame height < ${(mn * 100).toFixed(1)} %`); }
  { const c4 = new T.PerspectiveCamera(pose.fov, aspect, .1, 6000); c4.position.fromArray(pose.position); c4.lookAt(...pose.target); c4.updateMatrixWorld(); c4.updateProjectionMatrix();
    for (const id of g.whole ?? []) { const s2 = subs.find(x => x.actor === id); if (!s2) continue; const b = s2.box; let cut = false; for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) { const q = new T.Vector3(x, y, z).project(c4); if (q.z > 1 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) cut = true; } if (cut) fails.push(`${id} is cropped by the frame edge`); }
    if (g.noEdge) { const ex = extent(), cp = pose.position; for (const [px, pz] of [[0, 0]]) void px, pz; const out = [[-1, -1], [1, -1], [0, -1], [-1, -.6], [1, -.6]].filter(([nx, ny]) => { const dd = new T.Vector3(nx, ny, .5).unproject(c4).sub(c4.position).normalize(); if (dd.y >= -1e-3) return false; const t = (0 - cp[1]) / dd.y, gx = cp[0] + dd.x * t, gz = cp[2] + dd.z * t; return gz > ex.maxZ || gx < ex.minX || gx > ex.maxX || gz < ex.minZ; }); if (out.length) fails.push('set edge in frame (the ground ends inside the view)'); } }
  const heights = {}; if (['GROUP', 'DRONE_WIDE'].includes(row.shot)) for (const s of actorSubs) heights[s.actor] = +heightFrac({position: pose.position, target: pose.target, fov: pose.fov}, s.box, aspect).toFixed(3);
  if (group) { const each = actorSubs.map(s => { const f = faces.find(x => x.id === s.actor), iso = idPass(mw, mh, {only: s.classes}), tot = iso.n[s.classes[0]] ?? 0; return {id: s.actor, face: f?.face ?? 0, unocc: m.unoccluded[s.classes[0]] ?? (tot ? 1 : 0), cut: false}; });
    const depths = actorSubs.map(s => { const c = [(s.box.min[0] + s.box.max[0]) / 2, (s.box.min[1] + s.box.max[1]) / 2, (s.box.min[2] + s.box.max[2]) / 2], f = [pose.target[0] - pose.position[0], pose.target[1] - pose.position[1], pose.target[2] - pose.position[2]], L = Math.hypot(...f); return ((c[0] - pose.position[0]) * f[0] + (c[1] - pose.position[1]) * f[1] + (c[2] - pose.position[2]) * f[2]) / L; });
    const gr = groupRule({sil: m.covered, each, depths}); if (!gr.pass) fails.push(...gr.fails.map(x => 'group rule: ' + x)); }
  const png = render(cam, w, h); world.rotation.y = 0;
  return {png, pass: !fails.length, fails, gate: m, sol: {ok: sol.ok, slide: sol.slide, tried: sol.tried.length, why: sol.why}, cam: camOut(cam), lt, size: SHOT_TYPES[row.shot].size, shot: row.shot, beat: row.beat, heights, faces, sunAngle: cam.sunAngle, subjects: names};
}

// ---- YWA REEL (YWA-REEL-1, opt-in: build(spec with spec.previs) + window.__g5.reelSolve(shot, w, h) / reelFrame(shot, lt, w, h)) ---------------------------------------------------------
// One reel SHOT = {id, dur, views: [{from, type, subjects, angle, framing, move, cam, stage}]} as written by scripts/v2/ywa-reel-spec.js (engine/ywapresets.js). A frame = the view's stage at u (actors / faces / pet eyes / chariot /
// dial / candle are pure functions of u = the position inside the view) + the SHOT KIT camera solved ONCE per view (engine/shotkit.js solveShot: group framing + deoccluder, then angle fallbacks) + the same render path as the previs.
// HARD gates here: camera clearance < 0.3 studs (inside geometry) or the first subject hidden behind a non-own mesh at u = 0 / .5 / 1 (a camera behind a building). Everything else is reported.
Object.assign(SUBJ, {MAE: {actors: ['mae']}, MOM: {actors: ['mom']}, TEACHER: {actors: ['teacher']}, 'MAE-KID': {actors: ['maeKid']}, KIDS: {actors: ['kid0', 'kid1', 'kid2', 'kid3']}, PET: {cls: ['pet']}, SUNDIAL: {cls: ['sundial']}, BEANIE: {cls: ['beanie']},
  TABLE: {cls: ['table']}, MIRROR: {cls: ['mirrorface']}, CHARIOT: {cls: ['prop']}, 'MEDUSA-UP': {actors: ['medusa'], slice: [.3, 1]}, 'MEDUSA-FACE': {actors: ['medusa'], slice: [.52, .8], xf: .5}, 'HERO-FEET': {actors: ['hero'], slice: [0, .3]}, 'HERO-HAND': {actors: ['hero'], slice: [.3, .6], xf: .3}, 'MAE-HAND': {actors: ['mae'], slice: [.3, .62], xf: .5}, 'MOM-FACE': {actors: ['mom'], slice: [.55, .95], xf: .6}, 'HERO-FACE': {actors: ['hero'], slice: [.6, 1], xf: .6}, 'MAE-FACE': {actors: ['mae'], slice: [.6, 1], xf: .6}});
const clamp01 = x => Math.min(1, Math.max(0, x)), ease = x => { const t = clamp01(x); return t * t * (3 - 2 * t); }, lerp = (a, b, k) => a + (b - a) * k;
const REFP = {TH: stageMark, AG: agoraMark, HO: houseMark};
function refPos(r, o = {}) {   // 'TH:medusa' | 'AG:hero' | 'HO:heroBed' | 'AISLE:k:i' | 'SEAT:row:s' | [x, y, z] -> {pos, yaw}
  if (Array.isArray(r)) return {pos: r, yaw: 0};
  const [k, a, b] = String(r).split(':');
  if (k === 'AISLE') return {pos: aislePath(+a).points[+b].slice(), yaw: 0};
  if (k === 'SEAT') { const s = seats({rows: [+a]}).find(x => x.s === +b) ?? seats({rows: [+a]})[0]; return {pos: s.pos.slice(), yaw: s.yaw}; }
  if (k === 'AG' && o.bench != null) { const s = benchSeats()[o.bench]; return {pos: s.pos.slice(), yaw: s.yaw}; }
  const m = REFP[k]?.(a); if (!m) throw Error('reel: unknown mark ' + r); return {pos: m.pos.slice(), yaw: m.yaw};
}
const at4 = (list, u) => { let cur = list?.[0]; for (const e of list ?? []) if (e[0] <= u + 1e-9) cur = e; return cur; };   // the last [t, ...] with t <= u
const REEL = {solved: new Map(), blink: .14}, FXLOCAL = q.get('fx') === '1', boxCentre = b => [0, 1, 2].map(i => (b.min[i] + b.max[i]) / 2);
// ---- reel v2 LIFE (YWA-FIX-1): every layer below is a pure function of t (shard seams stay equal) ----------------------------------------------------------------------------------------
const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
const SM = x => { const t = clamp01(x); return t * t * (3 - 2 * t); }, hash01 = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 10007) / 10007; };
function lifeLayer(s, lt, id, a, pose) {   // idle sway on everyone: breathing, weight shift, a slow head turn + nod, arms hanging loose (a pose's own arms stay; this rides on top)
  const ph = hash01(id) * 6.283, k = (a.sway ?? 1) * (pose === 'walk' ? .35 : 1);
  s.root.roll += k * .024 * Math.sin(lt * 1.3 + ph); s.root.dy += k * .03 * Math.sin(lt * 2.1 + ph * .7); s.root.lean += k * .016 * Math.sin(lt * .9 + ph * 1.3);
  s.pivots.head[1] += k * (a.look ? .12 : .3) * Math.sin(lt * .8 + ph * 1.9); s.pivots.head[0] += k * .06 * Math.sin(lt * 1.7 + ph);
  s.pivots.leftShoulder[2] -= k * .04 * (1 + Math.sin(lt * 1.9 + ph)); s.pivots.rightShoulder[2] += k * .04 * (1 + Math.sin(lt * 1.9 + ph + 1)); }
const ACTS = {nod: (s, w) => { s.pivots.head[0] += .4 * w; s.root.lean += .07 * w; }, hop: (s, w) => { s.root.dy += .9 * Math.sin(Math.PI * w); }, turnL: (s, w) => { s.pivots.head[1] += 1.05 * w; }, turnR: (s, w) => { s.pivots.head[1] -= 1.05 * w; },
  lean: (s, w) => { s.root.lean += .2 * w; }, back: (s, w) => { s.root.lean -= .16 * w; s.pivots.head[0] -= .15 * w; }, shake: (s, w) => { s.pivots.head[1] += .6 * w * Math.sin(w * 18); }, tilt: (s, w) => { s.pivots.head[2] += .35 * w; }};
ACTS.headYaw = (s, w, ac) => { s.pivots.head[1] += (ac.deg ?? 70) * D * w; }; ACTS.headUp = (s, w, ac) => { s.pivots.head[0] -= (ac.deg ?? 25) * D * w; };
function actLayer(s, lt, acts) {   // acts: [{t (shot seconds, the stroke), pose, dur, lead}] landing ON the word: ramp in over `lead`, hold, ramp out; arms + head blended from the base pose
  for (const ac of acts) { const dur = ac.dur ?? 1, x = lt - (ac.t - (ac.lead ?? .22)); if (x < 0 || x > dur + .6) continue;
    const w = SM(x / (ac.lead ?? .22)) * (1 - SM((x - dur) / .3)); if (ACTS[ac.pose]) { ACTS[ac.pose](s, w, ac); continue; }
    const t2 = samplePose(ac.pose, Math.max(0, x), ac.ground ? {ground: true} : {});
    for (const q of ac.parts ?? ['leftShoulder', 'rightShoulder', 'head']) s.pivots[q] = s.pivots[q].map((v, i) => v + (t2.pivots[q][i] - v) * w);
    if (ac.root !== false) for (const q of ['lean', 'roll', 'dy']) s.root[q] += (t2.root[q] - s.root[q]) * w; } }
function crowdAnim(lt, ev = {}) {   // the theatre crowd: breathing bob + sway, every face to the stage, a head-turn wave toward ev.turn.to on ev.turn.t, a cheer bounce from ev.cheer.t, kids popping back in from ev.kids.t
  if (!CROWD) return; const Mx = new T.Matrix4(), Hx = new T.Matrix4(), Qy = new T.Quaternion(), Qr = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), Zv = new T.Vector3(0, 0, 1), P = new T.Vector3(), Sc = new T.Vector3(), Ry = new T.Matrix4(), Rx = new T.Matrix4();
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  for (const it of CROWD.items) { const {im, part, mine, s, b} = it; mine.forEach((m, i) => {
    const ph = hash01(m.pos[0].toFixed(2) + ':' + m.pos[2].toFixed(2)) * 6.283, rank = hash01('r' + i + ':' + m.pos[0].toFixed(1));
    let dy = .05 * Math.sin(lt * 1.9 + ph), roll = .03 * Math.sin(lt * 1.1 + ph * 1.7), hy = .18 * (m.headYaw ?? 0) + .2 * Math.sin(lt * .8 + ph * 1.3), nod = .04 * Math.sin(lt * 1.4 + ph), sk = 1;
    if (ev.turn) { const k = SM((lt - ev.turn.t - rank * .4) / .35); if (k > 0) { const tg = Math.atan2(ev.turn.to[0] - m.pos[0], ev.turn.to[2] - m.pos[2]), d = Math.max(-1.25, Math.min(1.25, wrap(tg - m.yaw))); hy = hy + (d - hy) * k; } }
    if (ev.cheer && lt > ev.cheer.t) { const k = SM((lt - ev.cheer.t - rank * .5) / .3); dy += k * .42 * Math.abs(Math.sin(lt * (5 + rank * 3) + ph)); roll += k * .1 * Math.sin(lt * 4 + ph); nod -= k * .12; }
    if (ev.clear) { const px = m.pos[0], py = m.pos[1] + .6 * s, pz = m.pos[2]; for (const sg of ev.clear.segs) { const ax = sg[0], ay = sg[1], az = sg[2], dx = sg[3] - ax, dy = sg[4] - ay, dz = sg[5] - az, l2 = dx * dx + dy * dy + dz * dz || 1, k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2)), ex = ax + dx * k - px, ey = ay + dy * k - py, ez = az + dz * k - pz; if (k < .96 && Math.hypot(ex, ey, ez) < ev.clear.r) { sk = .0001; break; } } }   // panel camera: the crowd members standing on the line from the camera to a panel face step out of the way
    if (ev.kids && s < 1) { const ta = ev.kids.t + rank * (ev.kids.dt ?? 1.4), k = (lt - ta) / .3; sk = k <= 0 ? .0001 : k < 1 ? SM(k) * 1.25 : k < 1.4 ? 1.25 - .25 * SM((k - 1) / .4) : 1; }
    P.set(m.pos[0], m.pos[1] - 1.5 * s + dy, m.pos[2]); Qy.setFromAxisAngle(Y, m.yaw); Qr.setFromAxisAngle(Zv, roll); Qy.multiply(Qr); Sc.setScalar(s * sk); Mx.compose(P, Qy, Sc);
    if (part === 'head') { Hx.makeTranslation(b.pivot.x, b.pivot.y, b.pivot.z); Ry.makeRotationY(hy); Rx.makeRotationX(nod); Hx.multiply(Ry).multiply(Rx); Mx.multiply(Hx); } im.setMatrixAt(i, Mx); }); im.instanceMatrix.needsUpdate = true; } }
function reelApply(st, u, lt, dur, vdur = dur) {   // u = 0..1 in the view; lt = seconds since the SHOT start (blink marks, acts, crowd events)
  world.rotation.y = 0; world.updateMatrixWorld(true);
  const kit = (o, k) => (o ? lerp(o.from, o.to, u) : k), candleT = st.candle ? lerp(st.candle.from, st.candle.to, u) : 0;
  show(st.set, {night: !!st.night, t: candleT});
  const crowd = W.TH.children.find(c => c.name === 'crowd'); if (crowd) crowd.visible = !st.hideCrowd;
  if (S.chariot) { if (st.chariot) chariotSet(kit(st.chariot, 0)); else { S.chariot.visible = false; for (const m of S.dust ?? []) m.visible = false; } }
  if (st.dial && S.dial) setDial(kit(st.dial, 0));
  { const pl = st.platesAt ? at4(st.platesAt, u)[1] : st.plates; if (pl && S.ho?.plates) S.ho.plates.forEach((p, i) => { p.visible = pl.includes(i); }); }
  for (const o of Object.values(A)) { o.base ??= o.root.scale.x; o.root.scale.setScalar(o.base); }
  const where = {};
  for (const a of st.actors ?? []) { const o = A[a.id]; if (!o) throw Error('reel: no actor ' + a.id);
    const P0 = refPos(a.at, a), P1 = a.to ? refPos(a.to) : null, w0 = a.t0 ?? 0, w1 = a.t1 ?? 1, k = P1 ? ease((u - w0) / Math.max(1e-6, w1 - w0)) : 0, off = a.off ?? [0, 0, 0];
    const pos = P0.pos.map((v, i) => v + (P1 ? (P1.pos[i] - v) * k : 0) + off[i]); where[a.id] = {a, o, pos, P0, P1, k}; }
  for (const id of Object.keys(where)) { const {a, o, pos, P0, P1, k} = where[id];
    let yaw = a.yawDeg != null ? a.yawDeg * D : P0.yaw; if (a.bench != null && a.yawDeg == null) yaw = P0.yaw;
    if (a.look) { const tg = Array.isArray(a.look) ? a.look : where[a.look]?.pos ?? A[a.look]?.root.position.toArray(); if (tg) yaw = Math.atan2(tg[0] - pos[0], tg[2] - pos[2]); }
    else if (P1 && a.yawDeg == null && k > 0 && k < 1) yaw = Math.atan2(P1.pos[0] - P0.pos[0], P1.pos[2] - P0.pos[2]);
    if (a.turn) { const tg = typeof a.turn[1] === 'string' ? (() => { const q = where[a.turn[1]]?.pos ?? A[a.turn[1]]?.root.position.toArray(); return q ? Math.atan2(q[0] - pos[0], q[2] - pos[2]) : yaw; })() : a.turn[1] * D; yaw = lerp(yaw, yaw + wrapPi(tg - yaw), ease((u - a.turn[0]) / (a.turn[2] ?? .25))); }
    if (a.look === 'chariot' && S.chariot) { const q = S.chariot.position; yaw = Math.atan2(q.x - pos[0], q.z - pos[2]); }
    const pe = a.poses ? at4(a.poses, u) : [0, a.pose ?? 'idle', false], pi = a.poses ? a.poses.indexOf(pe) : -1;
    if (o.root.parent !== W[curSet]) W[curSet].add(o.root); if (a.mult) o.root.scale.setScalar(o.base * a.mult);
    let s = samplePose(pe[1], lt, pe[2] ? {ground: true} : {}); { const sec = (u - pe[0]) * vdur; if (pi > 0 && sec < .18) { const pv = a.poses[pi - 1]; s = blendPoses(samplePose(pv[1], lt, pv[2] ? {ground: true} : {}), s, SM(sec / .18)); } } if (a.sway !== 0) lifeLayer(s, lt, id, a, pe[1]); if (a.acts) actLayer(s, lt, a.acts);
    applyPoseSample(o.a, s, {position: pos, yaw}); o.root.visible = true; o.root.updateMatrixWorld(true);
    if (!LOCAL) { o.face0 ??= o.a.a?.face ?? 'neutral'; const f = a.faces ? at4(a.faces, u) : null, fn = f?.[1] ?? o.face0, shut = /\|c$/.test(fn), blink = shut || (a.blinkAt != null && lt >= a.blinkAt && lt < a.blinkAt + REEL.blink), key = fn + (blink ? '|b' : '');   // 'face|c' = eyes closed for the whole beat (layout 'closed')
      if (o.faceKey !== key) { setFace6(o.a, fn.replace(/\|c$/, ''), {blink, blinkVector: true}); o.faceKey = key; } } }
  if (st.set === 'TH') { const cev = st.crowd ? {...st.crowd} : {}; if (st.crowdClear) cev.clear = st.crowdClear; if (cev.turn && typeof cev.turn.to === 'string') cev.turn = {...cev.turn, to: refPos(cev.turn.to).pos}; if (CROWD && !st.hideCrowd) crowdAnim(lt, cev);
    if (S.statueRoots) { const g = st.statuesGone, n = S.statueRoots.length, cnt = !g || lt < g.t0 ? 0 : Math.min(n, 1 + Math.floor((lt - g.t0) / Math.max(.01, g.t1 - g.t0) * n)), ord = g?.order ?? S.statueRoots.map((_, i) => i); S.statueRoots.forEach((c, i) => { c.visible = !ord.slice(0, cnt).includes(i); }); } }
  if (st.pet && S.pet) { const p = st.pet, P0 = refPos(p.at), P1 = p.to ? refPos(p.to) : null, k = P1 ? ease((u - (p.t0 ?? 0)) / Math.max(1e-6, (p.t1 ?? 1) - (p.t0 ?? 0))) : 0, h = S.pet.hold, moving = P1 && k > 0 && k < 1;
    if (h.parent !== W[curSet]) W[curSet].add(h); h.position.set(...P0.pos.map((v, i) => v + (P1 ? (P1.pos[i] - v) * k : 0))); if (p.lift) h.position.y += p.lift * SM((lt - p.lift0) / .5);
    if (p.on === 'medusa' && A.medusa) { const hp = A.medusa.a.pivots.head.getWorldPosition(new T.Vector3()), ms = A.medusa.root.scale.x; h.position.set(hp.x + (p.off?.[0] ?? 0), hp.y + (p.off?.[1] ?? 0) * ms, hp.z + (p.off?.[2] ?? 0)); h.parent !== W[curSet] && W[curSet].add(h); }
    const wig = (moving ? .5 : .12) * Math.sin(lt * 5.5); h.rotation.set(0, (p.yawDeg ?? 0) * D - S.pet.info.fwdYaw + wig, 0); h.visible = true; S.pet.swap(at4(p.eyes ?? [[0, 'open']], u)[1]); h.updateMatrixWorld(true); }
  for (const p of st.props ?? []) { if (p.id === 'jar' && S.jar) { const j = S.jar; j.grp.visible = true; if (j.grp.parent !== W[curSet]) W[curSet].add(j.grp); j.ped.visible = !!p.stand; j.vessel.position.y = p.stand ? 2 : 0; j.vessel.scale.setScalar(1);
      if (p.hold) { const h = A[p.hold], tips = ['leftShoulder', 'rightShoulder'].map(k2 => h.a.pivots[k2].localToWorld(new T.Vector3(0, -2, 0))), mid = tips[0].clone().add(tips[1]).multiplyScalar(.5), hs = h.root.scale.x; j.vessel.position.y = -1.25; j.grp.position.copy(mid); j.grp.position.y += .15 * hs; j.grp.rotation.set((p.tilt ?? 0) * D + (p.shake ? .22 * Math.sin(lt * 17) : 0), 0, p.shake ? .22 * Math.sin(lt * 13) : 0); }
      else { j.grp.position.set(...p.at); j.grp.rotation.set(0, 0, (p.tilt ?? 0) * D); } j.grp.updateMatrixWorld(true); }
    else if (p.id === 'mino' && S.mino) { const m = S.mino; m.visible = true; if (m.parent !== W[curSet]) W[curSet].add(m); m.position.set(...p.at); m.rotation.set(0, (p.yawDeg ?? 0) * D + (p.sweep ? p.sweep[0] * D * Math.sin(lt * p.sweep[1]) : 0), 0); m.updateMatrixWorld(true); } }
  world.rotation.y = 0; world.updateMatrixWorld(true);
}
// HO is a three-wall set, the camera side open: every tall wall piece the camera stands beyond (outside the room) is hidden for the frame
let HOFULL = false;   // layout mode: a camera beyond the room's wall hides the WHOLE wall (the low pieces under / over the windows too)
function hoWalls(camPos) { const hid = []; if (curSet === 'TH' && camPos[2] < -24.5) { world.traverse(o => { if (o.isMesh && o.visible && /^theatre:(skene|columns|doors|paraskenia|plinths)/.test(o.name) && !/plinths/.test(o.name)) { o.visible = false; hid.push(o); } }); return hid; }   // TH: a camera standing behind the skene (the open side of the stage set) sees past it
  if (!S.ho || curSet !== 'HO') return hid; const b = new T.Box3(), c = new T.Vector3(), sz = new T.Vector3();
  S.ho.group.traverse(o => { if (!o.isMesh || !o.visible) return; b.setFromObject(o); b.getSize(sz); b.getCenter(c); const ax0 = HOFULL ? (sz.x < sz.z ? 'x' : 'z') : Math.abs(c.x) > Math.abs(c.z) ? 'x' : 'z', lowWall = HOFULL && sz[ax0] <= 1 && Math.abs(c[ax0]) >= (ax0 === 'z' ? 4.3 : 7.3) && (sz.y > 1.2 || sz[ax0 === 'z' ? 'x' : 'z'] > 1.5); if (sz.y < 6.9 && !lowWall) return; const ax = ax0;
    if (Math.abs(c[ax]) < 3 || sz[ax] > 2) return; if (Math.sign(camPos[ax === 'x' ? 0 : 2] - c[ax]) === Math.sign(c[ax])) { o.visible = false; hid.push(o); } }); return hid; }
function gainCam(sol, t, vdur, g) { const p0 = sol.sample(0), p = sol.sample(Math.min(t, vdur)); return {position: p0.position.map((v, i) => v + (p.position[i] - v) * g), target: p0.target.map((v, i) => v + (p.target[i] - v) * g), fov: p.fov}; }
const AZ_ALT = [0, 25, -25, 55, -55, 90, -90, 135, -135, 180];
function reelView(shot, vi, w, h) {
  const key = `${shot.id}:${vi}:${w}x${h}`; if (REEL.solved.has(key)) return REEL.solved.get(key);
  const V0 = shot.views, view = V0[vi], from = view.from ?? 0, to = V0[vi + 1]?.from ?? 1, vdur = Math.max(.2, (to - from) * shot.dur), aspect = w / h, rec = {id: shot.id, view: vi, fails: [], hard: [], tried: []};
  const mid = from + (to - from) * .5; reelApply(view.stage, .5, mid * shot.dur, shot.dur); world.updateMatrixWorld(true);
  if (view.layout) return layoutView(shot, vi, w, h, rec, view, from, to, vdur, key);   // YWA-REEL-4 (opt-in): the layout.json camera, exactly
  if (view.panel && !view.keep) return panelView(shot, vi, w, h, rec, view, from, to, vdur, key);
  if (view.keep) view.roll = view.panel?.dutch ?? view.roll;
  let names = view.subjects.slice(); const subsAll = (() => { try { return subjectsFor(names); } catch (e) { rec.fails.push(String(e.message)); return []; } })();
  const missing = names.filter(n => !subsAll.some(s => s.group === n)); if (missing.length) rec.fails.push('subjects not in the scene: ' + missing.join(', '));
  let subs = subsAll; if (!subs.length) { subs = subjectsFor(Object.values(A).filter(o => o.root.visible).map(o => o.cls === 'medusa' ? 'MEDUSA' : null).filter(Boolean)); if (!subs.length) { rec.hard.push('no subject visible'); const r0 = {rec, sol: null, cam: null, view, vdur, from, to, subs: []}; REEL.solved.set(key, r0); return r0; } }
  const sNames = subs.map(s => s.name), test = makeTest(subs), ty = SHOT_TYPES[view.type] ?? SHOT_TYPES.GROUP, y0 = view.angle?.yaw ?? ty.yaw, el = view.angle?.el ?? ty.el, kind = view.move ?? 'static';
  if (view.ots) { const o = view.ots, hp = id => A[id].a.pivots.head.getWorldPosition(new T.Vector3()), f = hp(o.from), t = hp(o.to), d = f.clone().sub(t); d.y = 0; d.normalize(); const sd = new T.Vector3(-d.z, 0, d.x), pos = f.clone().addScaledVector(d, o.back ?? 2).addScaledVector(sd, o.side ?? .9); pos.y += o.up ?? .6; const tg = t.clone(); tg.y += o.dy ?? 0;   // over-the-shoulder: behind the FROM head, looking at the TO head (computed from the posed heads)
    view.cam = {pos: pos.toArray(), target: tg.toArray(), fov: o.fov ?? 36, end: {pos: pos.clone().addScaledVector(d, -(o.push ?? .7)).toArray(), target: tg.toArray(), fov: (o.fov ?? 36) - 3}}; }
  if (view.cam) { const c0 = view.cam, e0 = c0.end, kk = lt => ease(lt / vdur), mx = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k); REEL.solved.set(key, {rec, gain: 1, sol: {ok: true, slide: 0, sample: lt => e0 ? ({position: mx(c0.pos, e0.pos, kk(lt)), target: mx(c0.target, e0.target, kk(lt)), fov: lerp(c0.fov, e0.fov ?? c0.fov, kk(lt))}) : ({position: c0.pos, target: c0.target, fov: c0.fov})}, view, vdur, from, to, subs, test}); return REEL.solved.get(key); }
  let best = null;
  for (const dy of AZ_ALT) { const yaw = y0 + dy, shot2 = {type: view.type, subjects: sNames, framing: view.framing ?? undefined, angle: {yaw, el}, move: {kind}, dur: vdur, anchor: undefined}, sol = solveShot(shot2, subs, {aspect, test, deocc: {clear: 2.0}});
    let clear = Infinity, blocked = 0; for (const uu of [0, .5, 1]) { const p = sol.sample(uu * vdur), tt = test({position: p.position, target: p.target}); clear = Math.min(clear, tt.clear); if (tt.blocked.includes(sNames[0])) blocked++; }
    const hard = clear < .3 || blocked >= 2 || !(sol.base?.position ?? sol.sample(0).position); rec.tried.push({yaw, ok: sol.ok, clear: +clear.toFixed(2), blocked});
    const fcos = view.face && A[view.face] ? (() => { const ry = A[view.face].root.rotation.y, c0 = viewDir(yaw, 0); return c0[0] * Math.sin(ry) + c0[2] * Math.cos(ry); })() : 1, faceOk = fcos > .3; const sc = (hard ? 0 : 1000) + Math.min(clear, 6) * 10 - blocked * 50 + (sol.ok ? 100 : 0) - Math.abs(dy) * .05 + (faceOk ? 0 : -500);
    if (!best || sc > best.sc) best = {sc, sol, yaw, clear, blocked, hard}; if (!hard && sol.ok && faceOk) break; }
  rec.yaw = best.yaw; rec.clear = +best.clear.toFixed(2); rec.blocked = best.blocked; if (best.hard) rec.hard.push(best.clear < .3 ? `camera inside geometry (clearance ${rec.clear} < 0.3)` : `camera behind geometry (subject ${sNames[0]} hidden at ${best.blocked}/3 samples)`);
  // reel v2 camera: the kit's move is real but slow; the gain stretches it (a visible push / drift / orbit in every view) to the largest factor that keeps clearance >= .8 studs and the first subject unblocked
  let gain = 1; for (const g of view.gain != null ? (view.gain < 0 ? [view.gain, view.gain * .65, view.gain * .4, 1] : [view.gain]) : [3.4, 2.6, 2, 1.5]) { let ok = true; for (const uu of [0, .25, .5, .75, 1]) { const q = gainCam(best.sol, uu * vdur, vdur, g), tt = test({position: q.position, target: q.target}); if (tt.clear < .8 || tt.blocked.includes(sNames[0])) { ok = false; break; } } if (ok) { gain = g; break; } }
  rec.gain = gain; const r = {rec, sol: best.sol, gain, view, vdur, from, to, subs, test}; REEL.solved.set(key, r); return r;
}

// ---- YWA-REEL-3 PANEL CAMERA (opt-in: a view with `panel`, engine/ywapanel.js; the solver = engine/panelcam.js): every listed FACE (head centre) lands at the panel's frame fractions at its size, from its camera height, with its dutch ----
const SUBJNAME = {hero: 'HERO', heroKid: 'HERO-KID', mae: 'MAE', maeKid: 'MAE-KID', mom: 'MOM', zeus: 'ZEUS', medusa: 'MEDUSA', teacher: 'TEACHER', folk0: 'FOLK', folk1: 'FOLK', folk2: 'FOLK', folk3: 'FOLK'};
function headInfo(id) {
  world.updateMatrixWorld(true);
  const boxOf = o => new T.Box3().setFromObject(o), fw = y => new T.Vector3(Math.sin(y), 0, Math.cos(y));
  if (id === 'mino') { const m = S.mino; if (!m || !m.visible) return null; const b = boxOf(m), hh = b.max.y - b.min.y; return {id, c: new T.Vector3((b.min.x + b.max.x) / 2, b.max.y - .14 * hh, (b.min.z + b.max.z) / 2), u: .24 * hh, fwd: fw(m.rotation.y), y0: b.min.y}; }
  if (id.startsWith('statue:')) { const c = S.statueRoots?.[+id.slice(7)]; if (!c || !c.visible) return null; const b = boxOf(c), hh = b.max.y - b.min.y; return {id, c: new T.Vector3((b.min.x + b.max.x) / 2, b.max.y - .1 * hh, (b.min.z + b.max.z) / 2), u: hh / 5 * 1.1, fwd: null, y0: b.min.y}; }
  const o = A[id]; if (!o || !visChain(o.root)) return null; const sc = o.root.getWorldScale(new T.Vector3()).x, hp = o.a.pivots.head;
  return {id, c: hp.localToWorld(new T.Vector3(0, .5, 0)), u: 1.1 * sc, fwd: new T.Vector3(0, 0, 1).applyQuaternion(hp.getWorldQuaternion(new T.Quaternion())), y0: o.root.getWorldPosition(new T.Vector3()).y, sc};
}
function objInfo(kind) {
  world.updateMatrixWorld(true); const bx = (os) => { const b = new T.Box3(); os.forEach(o => b.expandByObject(o)); return b; }, wrap = b => b.isEmpty() ? null : {c: b.getCenter(new T.Vector3()), u: Math.max(b.max.x - b.min.x, b.max.z - b.min.z), y0: b.min.y};
  if (kind === 'pet') return S.pet?.hold?.visible ? wrap(bx([S.pet.hold])) : null; if (kind === 'jar') return S.jar?.grp?.visible ? wrap(bx([S.jar.grp])) : null; if (kind === 'chariot') return S.chariot?.visible ? wrap(bx([S.chariot])) : null;
  if (kind === 'banner' || kind === 'sign') return wrap(bx(rootsOfCls(kind))); if (kind === 'mirror') return S.ho?.mirror ? wrap(bx([S.ho.mirror])) : null;
  if (kind.startsWith('plate:')) { const pl = S.ho?.plates?.[+kind.slice(6)]; return pl ? wrap(bx([pl])) : null; }
  if (kind.startsWith('hand:')) { const o = A[kind.slice(5)]; if (!o) return null; const sc = o.root.getWorldScale(new T.Vector3()).x; return {c: o.a.pivots.rightShoulder.localToWorld(new T.Vector3(0, -1.6, 0)), u: sc, y0: 0}; }
  return null;
}
const PTS = [1, .86, .8, .86, .8, .86];
let GROUND = null;   // TH height map: the top of the theatre's own meshes (cavea, stage, terrain) on a 1.5-stud grid, built once
function groundFn() {
  if (!GROUND) { const ms = []; world.traverse(o => { if (o.isMesh && /^theatre:/.test(o.name)) ms.push(o); }); const rc4 = new T.Raycaster(), X0 = -90, Z0 = -70, ST = 1.5, NX = 121, NZ = 100, g = new Float32Array(NX * NZ); world.updateMatrixWorld(true);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { rc4.set(new T.Vector3(X0 + i * ST, 120, Z0 + j * ST), new T.Vector3(0, -1, 0)); rc4.far = 300; const h = rc4.intersectObjects(ms, false)[0]; g[j * NX + i] = h ? 120 - h.distance : 0; } GROUND = {g, X0, Z0, ST, NX, NZ}; }
  const G2 = GROUND; return (x, z) => { const fx = Math.min(G2.NX - 2, Math.max(0, (x - G2.X0) / G2.ST)), fz = Math.min(G2.NZ - 2, Math.max(0, (z - G2.Z0) / G2.ST)), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, v = (ii, jj) => G2.g[jj * G2.NX + ii];
    return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; };
}

function panelView(shot, vi, w, h, rec, view, from, to, vdur, key) {
  const P = view.panel, aspect = w / h, mid = from + (to - from) * .5, roll = P.dutch ?? 0, NMOVE = new Set(), TURN = new Set(); view.roll = roll;
  const gather = () => { const faces = [], objs = [], miss = []; for (const t of P.targets) { const hi = headInfo(t.id); if (!hi) { miss.push(t.id); continue; } faces.push({t, hi}); } for (const ob of P.objs ?? []) { const oi = objInfo(ob.kind); if (!oi) { miss.push(ob.kind); continue; } objs.push({ob, oi}); } return {faces, objs, miss}; };
  if (!P.keepAll && view.stage.actors) { const ids = new Set(P.targets.map(t => t.id)); view.stage.actors = view.stage.actors.filter(a => ids.has(a.id) || (P.with ?? []).includes(a.id)); reelApply(view.stage, .5, mid * shot.dur, shot.dur); world.updateMatrixWorld(true); }   // the panel shows who the board shows: nobody else stands in the way of its camera
  let G = gather(); if (G.miss.length) rec.fails.push('panel targets not in the scene: ' + G.miss.join(', '));
  if (!G.faces.length && !G.objs.length) { rec.hard.push('panel: no target visible (' + G.miss.join(', ') + ')'); return {rec, sol: null, view, vdur, from, to, subs: []}; }
  const canMove = id => { const a = view.stage.actors?.find(x => x.id === id); if (!a || P.fixed?.includes(id)) return false; if (P.arrange?.includes(id)) return true; return (Array.isArray(a.at) || /^(TH|AG):/.test(String(a.at))) && !a.to; };
  const mk = (G, {free = new Set(), move = true, loose = new Set()} = {}) => [...G.faces.map(({t, hi}) => ({free: move && t.weight >= .5 && canMove(t.id), p: hi.c.toArray(), nx: 2 * t.x - 1, ny: 1 - 2 * t.y, u: hi.u, wf: t.w, fwd: hi.fwd && !free.has(t.id) && !loose.has(t.id) && (t.weight >= .5 || t.eyes) ? hi.fwd.toArray() : null, look: t.look, w: t.weight ?? 1})),
    ...G.objs.map(({ob, oi}) => ({p: oi.c.toArray(), nx: 2 * ob.x - 1, ny: 1 - 2 * ob.y, u: oi.u, wf: null, fwd: null, look: null, w: Math.min(.4, ob.weight ?? .4)}))];   // objects: position only (their board size is art, not geometry)
  const ref = G.faces.length ? G.faces.reduce((a, b) => (b.hi.c.y - b.hi.y0 < a.hi.c.y - a.hi.y0 ? b : a)) : null, refC = ref ? ref.hi.c.y : G.objs[0].oi.c.y, y0 = ref ? ref.hi.y0 : G.objs[0].oi.y0, H = heightClass(P.cam ?? 'eye', refC, y0);
  const names = [...new Set(G.faces.map(f => SUBJNAME[f.t.id]).filter(Boolean))]; let subs = []; try { subs = subjectsFor(names); } catch (e) { rec.fails.push(String(e.message)); } let test = makeTest(subs); const first = subs[0]?.name;
  const testAt = (pos, target) => { const hid = hoWalls(pos), r = (hid.length ? makeTest(subs) : test)({position: pos, target}), solid = solidList(); let fv = 1; for (const {t} of G.faces) if (A[t.id] && t.weight >= .5 && !t.look) fv = Math.min(fv, faceCheck({actor: t.id}, pos, solid)?.face ?? 1); for (const o of hid) o.visible = true; return {clear: r.clear, fv}; };   // the FACES must be visible (rays to the head, 5 points), not the body box   // HO: the camera-side walls are hidden per frame (reelFrame), so they are not solid here either
  const applyClear = pos => { if (curSet !== 'TH' || !CROWD || view.stage.hideCrowd) return; view.stage.crowdClear = {segs: G.faces.filter(f => f.t.weight >= .5).map(f => [...pos, ...f.hi.c.toArray()]), r: 1.45}; crowdAnim(mid * shot.dur, {...(view.stage.crowd ?? {}), clear: view.stage.crowdClear}); world.updateMatrixWorld(true); };
  const pick = (tgs, starts) => { const cands = solvePanel(tgs, {aspect, roll, height: H, fov: [16, 74, P.size === 'ECU' ? 28 : 38], dist: [2, 500], freeMax: P.fmax ?? 30, ground: curSet === 'TH' ? groundFn() : null, region: curSet === 'HO' ? {x: [-7.2, 7.2], z: [-4.2, 15], y: [1, 7.4]} : null, dir: P.dir === undefined ? (curSet === 'TH' && ['WS', 'MS'].includes(P.size) ? [0, 1] : null) : P.dir, ...(starts ? {starts} : {})}); let best = null;
    for (const c of cands.slice(0, 40)) { applyClear(c.pos); const tt = testAt(c.pos, c.target), blocked = tt.fv < .6 ? 1 : 0, sc = c.cost + (tt.clear < .8 ? 40 * (.8 - Math.min(.8, tt.clear)) : 0) + blocked * 60 + (tt.clear < .3 ? 400 : 0);
      (rec.pd ??= []).push([+c.cost.toFixed(0), +tt.clear.toFixed(1), +tt.fv.toFixed(1), +c.pos[0].toFixed(0), +c.pos[1].toFixed(0), +c.pos[2].toFixed(0)]); if (!best || sc < best.sc) best = {sc, c, clear: tt.clear, blocked}; } return best; };
  // stage 1: the ARRANGEMENT + the camera (movable actors may slide on the floor; faces turned away turn to the camera)
  let best = pick(mk(G));
  const free = new Set(); if (best) for (const {t, hi} of G.faces) if (hi.fwd && !t.look && t.weight >= .5) { const to2 = new T.Vector3(...best.c.pos).sub(hi.c).setY(0).normalize(); if (hi.fwd.clone().setY(0).normalize().dot(to2) < .6) free.add(t.id); }
  if (free.size) { const b2 = pick(mk(G, {free})); if (b2) best = b2; }
  if (!best) { rec.hard.push('panel: no camera'); return {rec, sol: null, view, vdur, from, to, subs}; }
  applyClear(best.c.pos); let c = best.c; c.freeIdx?.forEach((ti, j) => { const f = G.faces[ti], st = f && view.stage.actors.find(a => a.id === f.t.id), [dx, dz] = c.shift[j]; if (!st || Math.hypot(dx, dz) < .05) return;
    const pos = Array.isArray(st.at) ? st.at.slice() : refPos(st.at).pos.slice(); st.at = [pos[0] + dx, pos[1], pos[2] + dz]; (rec.moved ??= []).push({id: f.t.id, dx: +dx.toFixed(1), dz: +dz.toFixed(1)}); });
  reelApply(view.stage, .5, mid * shot.dur, shot.dur); world.updateMatrixWorld(true); G = gather();
  { const bs1 = pBasis(c.psi, c.theta, roll), cam1 = new T.Vector3(...c.pos), r1 = new T.Vector3(...bs1.r).setY(0).normalize();
    for (const {t, hi} of G.faces) { const turn = free.has(t.id) || P.off?.[t.id] != null; const st = view.stage.actors?.find(a => a.id === t.id); if (!turn || !st || !hi.fwd) continue; TURN.add(t.id);
      const toC = cam1.clone().sub(hi.c).setY(0).normalize(), off = (P.off?.[t.id] ?? 0) * PD, dir = toC.multiplyScalar(Math.cos(off)).addScaledVector(r1, Math.sin(off)); st.yawDeg = Math.atan2(dir.x, dir.z) / PD; delete st.look; delete st.turn; } }
  reelApply(view.stage, .5, mid * shot.dur, shot.dur); world.updateMatrixWorld(true); G = gather(); test = makeTest(subs);
  // stage 2: polish the camera on the final positions (nothing moves any more)
  const b3 = pick(mk(G, {move: false, loose: new Set([...TURN].filter(id => P.off?.[id] != null))}), [c.az - .25, c.az, c.az + .25]); rec.st2 = {b3: b3 && [+b3.sc.toFixed(1), +b3.c.maxErr.toFixed(3), +b3.clear.toFixed(1), b3.blocked], b1: [+best.sc.toFixed(1), +best.c.maxErr.toFixed(3)]}; if (b3 && b3.sc <= best.sc + 30) { best = b3; c = b3.c; }
  const bs = pBasis(c.psi, c.theta, roll), cam = new T.Vector3(...c.pos), hold = [], resr = [];
  for (const {t, hi} of G.faces) { const q = pProject(c.pos, bs, c.fov, aspect, hi.c.toArray()), to2 = cam.clone().sub(hi.c).normalize(); resr.push({id: t.id, want: [t.x, t.y, t.w], got: [+((q.nx + 1) / 2).toFixed(3), +((1 - q.ny) / 2).toFixed(3), +sizeFrac(hi.u, q.z, c.fov, aspect).toFixed(3)], face: hi.fwd ? +hi.fwd.dot(to2).toFixed(2) : null, weight: t.weight, look: t.look ?? null}); if (t.weight >= .5) hold.push({p: hi.c.toArray(), nx: q.nx, ny: q.ny}); }
  for (const {ob, oi} of G.objs) { const q = pProject(c.pos, bs, c.fov, aspect, oi.c.toArray()); resr.push({id: ob.kind, want: [ob.x, ob.y, ob.w], got: [+((q.nx + 1) / 2).toFixed(3), +((1 - q.ny) / 2).toFixed(3), +sizeFrac(oi.u, q.z, c.fov, aspect).toFixed(3)], weight: Math.min(.4, ob.weight ?? .4)}); if (!hold.length) hold.push({p: oi.c.toArray(), nx: q.nx, ny: q.ny}); }
  if (!hold.length) hold.push({p: G.faces[0].hi.c.toArray(), nx: 0, ny: 0});
  const C = hold.reduce((a, x) => a.map((v, i) => v + x.p[i] / hold.length), [0, 0, 0]), pos0 = c.pos, mv = P.move ?? 'in', k0 = mv === 'in' ? .08 : mv === 'out' ? -.08 : 0, base = {psi: c.psi, theta: c.theta};
  const pcam = (u, K) => { const dd = k0 * (u - .5) * 2, pos = pos0.map((v, i) => v + (C[i] - v) * dd), sx = mv === 'pan' ? .12 * (1 - 2 * u) : 0, sy = mv === 'tilt' ? .15 * (1 - 2 * u) : 0, fov = c.fov * K;
    const a = aimHold(pos, fov, roll, aspect, hold.map(x => ({...x, nx: x.nx + sx, ny: x.ny + sy})), base); return {position: pos, target: a.target, fov}; };
  applyClear(c.pos); const pc0 = pcam(.5, 1), tt = testAt(c.pos, c.target); best.clear = tt.clear; best.blocked = tt.fv < .6 ? 1 : 0;
  rec.panel = {n: P.n, k: P.k, err: +c.maxErr.toFixed(3), res: resr, clear: +best.clear.toFixed(2), blocked: best.blocked, cam: P.cam, camY: +c.pos[1].toFixed(2), fov: +c.fov.toFixed(1), az: +(c.az / PD).toFixed(0), turned: [...TURN], insert: !!P.insert};
  rec.clear = +best.clear.toFixed(2); rec.blocked = best.blocked; rec.yaw = +(c.az / PD).toFixed(0);
  if (best.clear < .3) rec.hard.push(`camera inside geometry (clearance ${rec.clear} < 0.3)`); else if (best.blocked) rec.hard.push(`camera behind geometry (a face is hidden: visibility ${tt.fv})`);
  const r = {rec, gain: 1, pcam, sol: {ok: true, slide: 0, sample: () => ({position: pc0.position, target: pc0.target, fov: pc0.fov})}, view, vdur, from, to, subs, test, faces: G.faces.map(f => f.t.id), isPanel: true};
  REEL.solved.set(key, r); return r;
}
// manga fx masks: the subject's silhouette (white on black) from a flat-material pass
const MASKMAT = new T.MeshBasicMaterial({color: 0xffffff, toneMapped: false, fog: false});
function maskPass(id, w, h) {
  const root = A[id]?.root, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', {willReadFrequently: true}); if (!root) { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); return cv; }
  const saved = []; world.traverse(o => { if (!o.isMesh) return; let mine = false; for (let p = o; p; p = p.parent) if (p === root) { mine = true; break; } saved.push([o, o.material, o.visible]); if (mine) o.material = MASKMAT; else o.visible = false; });
  const bg = scene.background, env = scene.environment, sm = renderer.shadowMap.enabled; scene.background = new T.Color(0); scene.environment = null; renderer.shadowMap.enabled = false; renderer.render(scene, camera); g.drawImage(renderer.domElement, 0, 0, w, h);
  for (const [o, m, v] of saved) { o.material = m; o.visible = v; } scene.background = bg; scene.environment = env; renderer.shadowMap.enabled = sm; return cv;
}
// YWA-REEL-4 DE-OCCLUSION (layout mode): a set piece that stands between the exact camera and a listed face, or around the camera itself (a stall awning, a roof, a column, a wall), is hidden for the frame
// (the "camera-side walls hidden" rule, generalised). Never an actor, the crowd, or the ground / stands / stage. Returns the hidden meshes (restored by the caller); names are logged in rec.hidden.
const DEOCC_KEEP = /terrain|ground|cavea|orchestra|stage|floor|ring|hill|sky|street|curb|plinth|ridge|earth|tree|sundial|dial/i;
function deocc(camPos, faceIds) {
  const hidden = [], rc = new T.Raycaster(), o3 = new T.Vector3(...camPos), actorRoots = Object.values(A).map(a => a.root), isActor = m => { for (let q = m; q; q = q.parent) if (actorRoots.includes(q)) return true; return false; };
  const ok = m => !isActor(m) && !['crowd', 'pet', 'ignore', 'mirrorface', 'sundial', 'beanie', 'kidpair'].includes(clsOf(m)) && !DEOCC_KEEP.test(m.name || '') && !DEOCC_KEEP.test(m.parent?.name || '') && !(m.parent?.parent && DEOCC_KEEP.test(m.parent.parent.name || ''));
  const bb = new T.Box3(); world.traverse(m => { if (m.isMesh && m.visible && visChain(m) && ok(m)) { bb.setFromObject(m); if (bb.containsPoint(o3) && !m.isInstancedMesh) { m.visible = false; hidden.push(m); } } });
  for (let it = 0; it < 4; it++) { let any = false;
    for (const id of faceIds ?? []) { const hi = headInfo(id); if (!hi) continue; const d = hi.c.clone().sub(o3), far = d.length(); rc.set(o3, d.normalize()); rc.near = 0; rc.far = far;
      const all = []; world.traverse(m => { if (m.isMesh && visChain(m) && clsOf(m) !== 'ignore' && clsOf(m) !== 'mirrorface') all.push(m); }); const hit = rc.intersectObjects(all, false)[0];
      if (hit && hit.distance < far - .25 && !isActor(hit.object) && ok(hit.object)) { hit.object.visible = false; hidden.push(hit.object); any = true; } }
    if (!any) break; }
  return hidden;
}
// ---- YWA-REEL-4 LAYOUT CAMERA (opt-in: a view with `layout`, engine/ywalayout.js): the camera sits EXACTLY at layout camera.pos looking at camera.look with camera.vfov + roll (engine studs, already transformed);
// `rel` = a head-relative camera (insert / reverse) resolved from the live posed head; the move = a dolly of `dolly` x distance along the view ray over the shot; a punch = fov x fovK on the same camera.
// HARD gate only on a failed clearance: the camera is nudged along its view ray or sideways <= 1.5 studs (look + vfov kept) and the nudge is logged.
function layoutView(shot, vi, w, h, rec, view, from, to, vdur, key) {
  HOFULL = true; const L = view.layout, fail = m => { rec.hard.push(m); const r0 = {rec, sol: null, view, vdur, from, to, subs: [], isLayout: true}; REEL.solved.set(key, r0); return r0; }, V3 = (a) => new T.Vector3(...a);
  let c = {...L.cam};
  if (L.rel) { const R = L.rel, hi = headInfo(R.id); if (!hi) return fail('layout: no head for ' + R.id); const ry = A[R.id]?.root.rotation.y ?? 0, f = new T.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new T.Vector3(-f.z, 0, f.x);
    c.pos = hi.c.clone().addScaledVector(f, R.dist).addScaledVector(rt, R.side).add(new T.Vector3(0, R.up, 0)).toArray(); c.look = hi.c.clone().add(new T.Vector3(0, R.ldy, 0)).toArray(); }
  if (L.ots) { const hf = headInfo(L.ots.from), ht = headInfo(L.ots.to); if (!hf || !ht) return fail('layout: OTS heads missing'); const d = hf.c.clone().sub(ht.c); d.y = 0; d.normalize(); const sd = new T.Vector3(-d.z, 0, d.x);
    c.pos = hf.c.clone().addScaledVector(d, 1.9).addScaledVector(sd, .7).add(new T.Vector3(0, .5, 0)).toArray(); c.look = ht.c.toArray(); }
  if (L.look === 'kid') { const hk = headInfo('heroKid'); if (hk) c.look = hk.c.toArray(); }
  const names = [...new Set((shot.views[vi].subjects?.length ? shot.views[vi].subjects : Object.keys(A).filter(k => A[k].root.visible).map(k => SUBJNAME[k]).filter(Boolean)))];
  let subs = []; try { subs = subjectsFor(names.slice(0, 1)); } catch (e) { subs = []; }
  const clearAt = (pos, tg) => { const hid = hoWalls(pos); for (const o of deocc(pos, L.faces)) hid.push(o); let cl = Infinity; try { cl = makeTest(subs)({position: pos, target: tg}).clear; } finally { for (const o of hid) o.visible = true; } return cl; };
  const dollyPos = (cc, tShot) => { const p0 = V3(cc.pos), tg = V3(cc.look), dir = tg.clone().sub(p0), dist = dir.length(); dir.normalize(); return p0.addScaledVector(dir, dist * (L.dolly ?? 0) * ease(tShot / shot.dur)).toArray(); };
  const ts = [from * shot.dur, (from + (to - from) * .5) * shot.dur, to * shot.dur - .01], worst = cc => Math.min(...ts.map(t => clearAt(dollyPos(cc, t), cc.look)));
  if (curSet === 'TH' && CROWD && !view.stage.hideCrowd) { const hs = (L.faces ?? []).map(id => headInfo(id)).filter(Boolean); view.stage.crowdClear = {segs: [c.pos, ...ts.map(t => dollyPos(c, t))].flatMap(q => hs.length ? hs.map(hh => [...q, ...hh.c.toArray()]) : [[...q, ...c.look]]), r: 1.45}; crowdAnim(ts[1], {...(view.stage.crowd ?? {}), clear: view.stage.crowdClear}); world.updateMatrixWorld(true); }   // the crowd members on the camera's ray / at the camera step aside (engine crowdClear)
  const nk = shot.id + JSON.stringify([c.pos, c.look]); REEL.nudged ??= new Map(); if (REEL.nudged.has(nk)) c = {...c, pos: REEL.nudged.get(nk)};   // a punch-in reuses its base camera's nudge (same setup)
  let clear = worst(c), nudge = null;
  if (clear < .3) { const p0 = V3(c.pos), tg = V3(c.look), dir = tg.clone().sub(p0).normalize(), rt = new T.Vector3().crossVectors(dir, new T.Vector3(0, 1, 0)).normalize(), upv = new T.Vector3().crossVectors(rt, dir).normalize();   // sideways = perpendicular to the view ray (right / left / up / down)
    outer: for (const d of [.5, 1, 1.5]) for (const [k, v] of [['fwd', dir.clone().multiplyScalar(d)], ['back', dir.clone().multiplyScalar(-d)], ['left', rt.clone().multiplyScalar(-d)], ['right', rt.clone().multiplyScalar(d)], ['up', upv.clone().multiplyScalar(d)], ['down', upv.clone().multiplyScalar(-d)]]) {
      const cc = {...c, pos: p0.clone().add(v).toArray()}, cl = worst(cc); if (cl >= .3) { nudge = {d, how: k, from: c.pos.map(x => +x.toFixed(2)), to: cc.pos.map(x => +x.toFixed(2)), was: +clear.toFixed(2)}; REEL.nudged.set(nk, cc.pos); c = cc; clear = cl; break outer; } } }
  if (clear < .3) return fail(`camera inside geometry (clearance ${clear.toFixed(2)} < 0.3, no nudge <= 1.5 studs clears it)`);
  if (globalThis.__DBGLAY) { const rc = new T.Raycaster(), all = []; world.traverse(o => { if (o.isMesh && visChain(o)) all.push(o); }); const o3 = V3(c.pos), dv = V3(c.look).sub(o3).normalize(); rc.set(o3, dv); rc.near = 0; rec.dbg = rc.intersectObjects(all, false).slice(0, 4).map(h => { const path = []; for (let q2 = h.object; q2; q2 = q2.parent) path.push((q2.name || q2.type) + (clsOf(q2) ? '#' + clsOf(q2) : '')); return {d: +h.distance.toFixed(2), path: path.slice(0, 3).join('<')}; }); }
  view.roll = c.roll ?? 0; rec.clear = +clear.toFixed(2); rec.lay = {name: view.name, pos: c.pos.map(x => +x.toFixed(2)), look: c.look.map(x => +x.toFixed(2)), fov: +(c.fov * (L.fovK ?? 1)).toFixed(1), roll: c.roll ?? 0, dolly: L.dolly, nudge}; if (nudge) rec.nudge = nudge;
  const lcam = lt => { const tS = from * shot.dur + lt; return {position: dollyPos(c, tS), target: c.look, fov: c.fov * (L.fovK ?? 1)}; };
  const r = {rec, sol: {ok: true, sample: lt => lcam(lt)}, lcam, view, vdur, from, to, subs, isLayout: true, faces: L.faces ?? [], test: makeTest(subs), testAt: (pos, tg) => ({clear: clearAt(pos, tg), blocked: []})}; REEL.solved.set(key, r); return r;
}
function faceGate(r, cam) {   // per gate frame: every panel face = in frame (head centre inside), facing the camera, visible (rays); a cut with none is a faceless frame
  const out = [], pc = new T.PerspectiveCamera(cam.fov, 1, .1, 6000), solid = solidList(); pc.position.set(...cam.pos); pc.up.set(0, 1, 0); pc.lookAt(...cam.target); if (cam.roll) pc.rotateZ(cam.roll * D); pc.updateMatrixWorld(true);
  for (const id of r.faces ?? []) { const hi = headInfo(id); if (!hi) continue; pc.aspect = r.w / r.h; pc.updateProjectionMatrix(); const v = hi.c.clone().project(pc), fc = A[id] ? faceCheck({actor: id}, cam.pos, solid) : null; out.push({id, inFrame: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1, vis: fc ? +fc.face.toFixed(2) : null, facing: fc ? fc.facing : null}); }
  return out;
}
function reelSolve(shot, w, h) { const out = []; for (let vi = 0; vi < shot.views.length; vi++) { const r = reelView(shot, vi, w, h); out.push(r.rec); } world.rotation.y = 0; return out; }
function reelFrame(shot, lt, w, h, {gate = false} = {}) {
  let hiddenLog = null;
  let vi = 0; for (let k = 0; k < shot.views.length; k++) if (lt >= (shot.views[k].from ?? 0) * shot.dur - 1e-6) vi = k;
  const r = reelView(shot, vi, w, h); HOFULL = !!r.isLayout; const u = clamp01((lt - r.from * shot.dur) / Math.max(1e-6, (r.to - r.from) * shot.dur)); reelApply(r.view.stage, u, lt, shot.dur, r.vdur);
  if (!r.sol) throw Error('reel: no camera for ' + shot.id + ' view ' + vi + ': ' + r.rec.hard.join('; '));
  // reel v2 camera standard (owner C1/C2): a CUT on every stressed word = the same setup, a tighter punch-in (10-20 %), then a slow push-in (+6 %) inside the cut; push-out shots pull back instead
  const cutsAll = [...new Set([...shot.views.map(v => +((v.from ?? 0) * shot.dur).toFixed(3)), ...(shot.cuts ?? [])])].sort((a, b) => a - b); let ci = 0; for (let i = 0; i < cutsAll.length; i++) if (lt >= cutsAll[i] - 1e-6) ci = i;
  const cs = cutsAll[ci], ce = cutsAll[ci + 1] ?? shot.dur, q = clamp01((lt - cs) / Math.max(.25, ce - cs)), vs = r.from * shot.dur, jn = cutsAll.filter(c => c >= vs - .002 && c <= cs + 1e-6).length - 1, TS = r.isPanel ? PTS : [1, .87, .76, .88, .78, .7];
  const fovK = TS[Math.max(0, jn) % TS.length] * (1 - (shot.out ? -.07 : .06) * ease(q));
  const p0 = r.isLayout ? r.lcam(u * r.vdur) : r.isPanel ? r.pcam(u, fovK) : r.view.cam ? r.sol.sample(u * r.vdur) : gainCam(r.sol, u * r.vdur, r.vdur, r.gain ?? 1); const p = (r.isPanel || r.isLayout) ? p0 : {...p0, fov: p0.fov * fovK}, dist = Math.hypot(...p.position.map((v, i) => v - p.target[i])), cam = {pos: p.position, target: p.target, fov: p.fov, shadowR: Math.min(90, Math.max(16, dist * .9 + 10)), shadowMap: 2048, sunAngle: sunAngle(p.position, p.target), roll: r.view.roll ?? 0};
  const hid = hoWalls(p.position); if (r.isLayout) { const dh = deocc(p.position, r.faces); for (const o of dh) hid.push(o); if (gate && dh.length) hiddenLog = dh.map(o => (o.name || o.parent?.name || o.type) + '@' + o.position.toArray().map(v => +v.toFixed(0)).join(',')); } let facesRes = null; if (gate && r.isLayout) facesRes = faceGate({...r, w, h}, cam);
  let clear = null, blocked = null; if (gate) { const tt = (r.testAt ?? r.test)(r.testAt ? p.position : {position: p.position, target: p.target}, p.target); clear = +tt.clear.toFixed(2); blocked = tt.blocked; }
  const fx = !LOCAL || FXLOCAL; if (fx) { const fd = r.subs?.[0] ? new T.Vector3(...boxCentre(r.subs[0].box)).distanceTo(new T.Vector3(...p.position)) : dist; bokehPass.uniforms.focus.value = fd; bokehPass.uniforms.aperture.value = .0011; bokehPass.uniforms.maxblur.value = .014; bloomPass.enabled = bokehPass.enabled = true; uWarm.value = 1; }
  let dbgF = null; if (gate && globalThis.__DBGLAY && r.isLayout) { const rc = new T.Raycaster(), all = []; world.traverse(o => { if (o.isMesh && visChain(o)) all.push(o); }); const o3 = new T.Vector3(...p.position), dv = new T.Vector3(...p.target).sub(o3).normalize(); rc.set(o3, dv); rc.near = 0; dbgF = rc.intersectObjects(all, false).slice(0, 3).map(h => { const q2 = h.object, bb = new T.Box3().setFromObject(q2); return {d: +h.distance.toFixed(2), n: q2.name || q2.type, box: [...bb.min.toArray(), ...bb.max.toArray()].map(v => +v.toFixed(1)), mat: q2.material?.name || q2.material?.type}; }); }
  let ray = null; if (gate && r.isLayout) { const rc = new T.Raycaster(), o3 = new T.Vector3(...p.position), d3 = new T.Vector3(...p.target).sub(o3).normalize(); rc.set(o3, d3); rc.near = 0; const hit = rc.intersectObjects(solidList(), false)[0]; if (hit) { const path = []; for (let q2 = hit.object; q2; q2 = q2.parent) path.push(q2.name || q2.type); ray = {d: +hit.distance.toFixed(2), path: path.slice(0, 3).join('<')}; } }   // layout debug: what the view ray hits first
  let png = render(cam, w, h); const fxL = r.view.fx ?? [], fcv = fxL.length ? (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', {willReadFrequently: true}).drawImage(renderer.domElement, 0, 0, w, h); return c; })() : null, masks = {};
  if (fcv) for (const f of fxL) for (const k of [f.keep, f.mask]) if (k && !masks[k] && (f.t0 == null || lt >= f.t0) && (f.t1 == null || lt < f.t1)) masks[k] = maskPass(k, w, h);   // manga touches (engine/mangafx.js): the masks are drawn while the camera is still aimed
  bloomPass.enabled = bokehPass.enabled = false; uWarm.value = 0; for (const o of hid) o.visible = true; world.rotation.y = 0;
  if (fcv) { applyFx(fcv.getContext('2d'), w, h, fxL, lt, masks); png = fcv.toDataURL('image/png'); }
  let size = null; if (gate && r.subs?.[0]) { const pc = new T.PerspectiveCamera(cam.fov, w / h, .1, 6000); pc.position.set(...cam.pos); pc.up.set(0, 1, 0); pc.lookAt(...cam.target); if (cam.roll) pc.rotateZ(cam.roll * D); pc.updateMatrixWorld(true); pc.updateProjectionMatrix(); const b = r.subs[0].box, xs = [], ys = []; for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) { const v = new T.Vector3(x, y, z).project(pc); xs.push(v.x); ys.push(v.y); } size = {w: +((Math.min(1, Math.max(...xs)) - Math.max(-1, Math.min(...xs))) / 2).toFixed(3), h: +((Math.min(1, Math.max(...ys)) - Math.max(-1, Math.min(...ys))) / 2).toFixed(3), name: r.subs[0].name}; }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g2 = cv.getContext('2d', {willReadFrequently: true}); g2.drawImage(fcv ?? renderer.domElement, 0, 0); const px = g2.getImageData(0, 0, w, h).data; let sm = 0, s2 = 0; const np = w * h;
  for (let i = 0; i < np; i++) { const y = (.299 * px[i * 4] + .587 * px[i * 4 + 1] + .114 * px[i * 4 + 2]) / 255; sm += y; s2 += y * y; } const lm = sm / np, luma = {mean: +lm.toFixed(4), std: +Math.sqrt(Math.max(0, s2 / np - lm * lm)).toFixed(4)};
  return {png, luma, size, faces: r.isLayout ? facesRes ?? undefined : gate && r.isPanel ? faceGate({...r, w, h}, cam) : undefined, cut: ci, view: vi, u: +u.toFixed(3), cam: {pos: cam.pos.map(v => +v.toFixed(2)), target: cam.target.map(v => +v.toFixed(2)), fov: +cam.fov.toFixed(1)}, clear, blocked, ray, dbgF, hidden: hiddenLog};
}
function reelInfo() { const limbs = {}, missing = []; for (const [k, o] of Object.entries(A)) { const g = o.rep?.r6; if (g) limbs[k] = {pass: g.gaps?.pass ?? g.pass ?? null, gaps: g.gaps?.gaps ?? g.gaps ?? null}; if (o.rep?.assets?.missing?.length) missing.push(k + ': ' + o.rep.assets.missing.join(', ')); } return {limbs, missing, actors: Object.keys(A)}; }

function dbgHit(id, pos) { world.updateMatrixWorld(true); const hi = headInfo(id), cp = new T.Vector3(...pos), solid = solidList(), rc3 = new T.Raycaster(), out = [], up = new T.Vector3(0, 1, 0), sc = hi.u;
  const toCam = cp.clone().sub(hi.c).normalize(), right = new T.Vector3().crossVectors(up, toCam).normalize();
  for (const q of [hi.c, hi.c.clone().addScaledVector(right, .3 * sc), hi.c.clone().addScaledVector(right, -.3 * sc), hi.c.clone().addScaledVector(up, .25 * sc), hi.c.clone().addScaledVector(up, -.25 * sc)]) { const d = q.clone().sub(cp), far = d.length(); rc3.set(cp, d.normalize()); rc3.near = 0; rc3.far = far + .5; const hit = rc3.intersectObjects(solid, false)[0]; if (!hit) { out.push('none'); continue; } const path = []; let mine = false; for (let p = hit.object; p; p = p.parent) { path.push((p.name || p.type) + (p.userData?.cls ? '#' + p.userData.cls : '')); if (A[id] && p === A[id].root) mine = true; } out.push({far: +far.toFixed(2), dist: +hit.distance.toFixed(2), mine, path: path.slice(0, 4).join('<')}); }
  out.push({fwd: hi.fwd?.toArray().map(v => +v.toFixed(2)), c: hi.c.toArray().map(v => +v.toFixed(1)), rootYaw: A[id] ? +A[id].root.rotation.y.toFixed(2) : null}); return out; }
window.__g5 = {dbgHit, build, tile, info, T, fitStore, S, A, previs, reelSolve, reelFrame, reelInfo};
