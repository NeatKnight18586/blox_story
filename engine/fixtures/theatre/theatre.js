// engine/fixtures/theatre/theatre.js — GREEK-4 THEATRE look-dev stage: the theatre kit (parts/locations/theatre.js) + real assets only (LESSONS 5):
// Poly Haven CC0 materials (limestone / weathered marble / packed earth candidates) + CC0 tree models rendered to impostor cards, GREEK-2 imports through store6 r6genuine
// (Medusa = GREEK-3 MED2 2.5x, Zeus, the 6 townsfolk T1-T6 = the instanced seated crowd, marble statues on townsfolk bodies + the red-beanie hero body in marble, the hero).
// Light = look5: ONE CC0 pure-sky HDRI (environment + drawn sky) + ONE sun at the HDRI's own sun + ONE exposure (the GREEK-2 stage's light block, same tod.json preset; LESSONS 8);
// the cameras are chosen with the sun beside / behind them (LESSONS 13). A missing asset is a hard FAIL naming it (LESSONS 4).
// GREEK-4 final round: stone = C2 city_stone; light = H1 (lonely_road_afternoon_puresky, renders/cache/theatre via scripts/v2/theatre-cc0.py) + ONE sun from the theatre preset
// (THEATRE.light: 32 deg high, from the cavea side 65 deg off the stage axis, warm ~4500 K; the world is turned so the HDRI's own sun azimuth sits there) + ONE exposure;
// warm haze on the far ground only (THEATRE.haze); ground = CC0 earth blended into the picked CC0 ground candidate (?ground=G#); trees = filled crossed double cards;
// the sundial's shadow = a decal from sundial(t) (pure function of t).
// window.__th: async build({hero, actors: {medusa, zeus, folk: [e x6]}}) -> report;  tile(name, opts) -> {png, gate, cam};  info()
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GRADE_GLSL} from '../../lookv3.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6} from '../../../avatar-style/faces6.js';
import {loadItem} from '../../roblox.js';
import {buildStoreCastActor} from '../../store6.js';
import {paintActor, CREW} from '../../paint5.js';
import {THEATRE, buildTheatre, crowdSeats, stageMark, statueSlot, treeSpots, rows, caveaOuter, sundial} from '../../../parts/locations/theatre.js';

const base = new URL('../../../', import.meta.url), q = new URLSearchParams(location.search), D = Math.PI / 180;
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 16 / 9, .1, 6000), errors = [];
const LP = THEATRE.light, HKEY = q.get('hdri') ?? 'H1', EXPO = +(q.get('exposure') ?? LP.exposure ?? 1), GKEY = q.get('ground') ?? THEATRE.ground?.pick ?? 'G2';
const MAN = await fetch(new URL('renders/cache/assets/manifest.json', base)).then(r => (r.ok ? r.json() : null)).catch(() => null);
const TM = await fetch(new URL('renders/cache/theatre/manifest.json', base)).then(r => (r.ok ? r.json() : null)).catch(() => null);
if (!MAN) errors.push('no CC0 manifest (renders/cache/assets/manifest.json)'); if (!TM) errors.push('no theatre CC0 manifest (renders/cache/theatre/manifest.json)');
// ---- ONE HDRI (environment + sky) + ONE sun: the GREEK-2 stage's block (engine/fixtures/greek2/greek2.js), unchanged ----------------------------------------------------
const ENV = {sunU: 0, sunEl: 30, sunColor: '#fff3e2', info: null};
{ const h = TM?.hdri?.[HKEY];
  if (!h || h.error || !h.file) errors.push(`no HDRI ${HKEY} in the theatre CC0 cache` + (h?.error ? ': ' + h.error : '')); else {
    const {HDRLoader} = await import('three/addons/loaders/HDRLoader.js'), tx = await new HDRLoader().setDataType(T.HalfFloatType).loadAsync(new URL(`${h.dir}/${h.id}/${h.file}`, base).href);
    const im = tx.image, w = im.width, hh = im.height, ch = im.data.length / (w * hh), Dd = im.data, f = v => T.DataUtils.fromHalfFloat(v); let best = -1, bx = 0, by = 0;
    for (let y = 0; y < hh; y++) { const el = (.5 - (y + .5) / hh) * Math.PI; if (Math.abs(el) > 1.4) continue; for (let x = 0; x < w; x++) { const o = (y * w + x) * ch, l = f(Dd[o]) + f(Dd[o + 1]) + f(Dd[o + 2]); if (l > best) { best = l; bx = x; by = y; } } }
    const sun = [0, 0, 0]; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = Math.min(hh - 1, Math.max(0, by + dy)), xx = (bx + dx + w) % w, o = (yy * w + xx) * ch; for (let c = 0; c < 3; c++) sun[c] += f(Dd[o + c]); }
    const mx = Math.max(...sun, 1e-6); ENV.sunColor = '#' + new T.Color().setRGB(...sun.map(v => Math.min(1, v / mx)), T.LinearSRGBColorSpace).getHexString(); ENV.sunU = (bx + .5) / w; ENV.sunEl = Math.max(8, (.5 - (by + .5) / hh) * 180);
    const out = new Uint16Array(Dd.length), cl = T.DataUtils.toHalfFloat(12); for (let i = 0; i < Dd.length; i++) out[i] = (i % ch) < 3 && f(Dd[i]) > 12 ? cl : Dd[i];
    const dt = new T.DataTexture(out, w, hh, tx.format, tx.type); dt.colorSpace = T.LinearSRGBColorSpace; dt.flipY = tx.flipY; dt.minFilter = dt.magFilter = T.LinearFilter; dt.generateMipmaps = false; dt.needsUpdate = true;
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(dt).texture; dt.mapping = T.EquirectangularReflectionMapping; scene.background = dt; scene.environmentIntensity = 1; scene.backgroundIntensity = 1;
    ENV.info = {key: HKEY, id: h.id, name: h.name, file: h.file, w, h: hh, sunU: +ENV.sunU.toFixed(3), sunEl: +ENV.sunEl.toFixed(1), exposure: EXPO}; } }
if (LP.sunElDeg != null) { ENV.hdriSunEl = ENV.sunEl; ENV.sunEl = LP.sunElDeg; if (LP.sunColor) ENV.sunColor = LP.sunColor; if (ENV.info) Object.assign(ENV.info, {hdriSunEl: +ENV.hdriSunEl.toFixed(1), sunEl: LP.sunElDeg, sunColor: ENV.sunColor}); }
if (LP.envIntensity != null) scene.environmentIntensity = LP.envIntensity;
const sunAz = (ENV.sunU - .5) * 2 * Math.PI, sunDir = new T.Vector3(Math.cos(sunAz) * Math.cos(ENV.sunEl * D), Math.sin(ENV.sunEl * D), Math.sin(sunAz) * Math.cos(ENV.sunEl * D));
const sun = new T.DirectionalLight(ENV.sunColor, LP.sunIntensity ?? 2.4); sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 3; scene.add(sun, sun.target);
const composer = new EffectComposer(renderer), rp = new RenderPass(scene, camera), grade = new ShaderPass({uniforms: {tDiffuse: {value: null}, uExp: {value: EXPO}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uExp; varying vec2 vUv;\n${GRADE_GLSL}\nvoid main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * uExp; gl_FragColor = vec4(toSRGB(agxTM(c)), 1.); }`}); composer.addPass(rp); composer.addPass(grade);
setFaceSet6('classic'); setDashBrows6(true);
let FP = null; try { FP = await (await import('../../facepack.js')).loadFacePack(base); } catch (e) { FP = {error: String(e)}; errors.push('face pack: ' + e); }

// ---- CC0 materials (Poly Haven, the farm cache) --------------------------------------------------------------------------------------------------------------------------
const TL = new T.TextureLoader(), matCache = new Map();
async function cc0(slot, theatre = false) {
  if (matCache.has(slot)) return matCache.get(slot);
  const e = theatre ? (slot.startsWith('ground:') ? TM?.ground?.[slot.slice(7)] : TM?.[slot]) : MAN?.materials?.[slot]; if (!e || e.error || !e.maps) throw Error(`CC0 material slot ${slot} not in the ${theatre ? 'theatre ' : ''}cache (hard FAIL, LESSONS 4)` + (e?.error ? ': ' + e.error : ''));
  const dir = theatre ? e.dir : 'renders/cache/assets';
  const ld = async (k, srgb) => { const f = e.maps?.[k]; if (!f) return null; const t = await TL.loadAsync(new URL(`${dir}/${e.id}/${f}`, base).href); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const [map, normalMap, roughnessMap] = await Promise.all([ld('albedo', true), ld('normal'), ld('rough')]); if (!map) throw Error(`CC0 material ${slot} (${e.id}) has no albedo map`);
  const mat = new T.MeshStandardMaterial({map, normalMap, roughnessMap, roughness: 1, metalness: 0, side: T.DoubleSide}); mat.name = `cc0:${slot}:${e.id}`;
  const r = {slot, id: e.id, mat}; matCache.set(slot, r); return r;
}
// warm haze on the far ground only (THEATRE.haze, opt-in to this stage): mix toward the haze colour by the world radius beyond the cavea's back wall
const HZ = THEATRE.haze, HZC = HZ ? new T.Color(HZ.color) : null;   // Color(hex) = linear working colour
function hazeify(m) { if (!HZ) return m; const prev = m.onBeforeCompile, k0 = caveaOuter() + HZ.from;
  m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); Object.assign(sh.uniforms, {hz0: {value: k0}, hz1: {value: HZ.to}, hzMax: {value: HZ.max}, hzPow: {value: HZ.power ?? 1}, hzCol: {value: HZC.clone().multiplyScalar(HZ.gain ?? 1)}});
    sh.vertexShader = 'varying vec3 vHzW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 hzW = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n hzW = instanceMatrix * hzW;\n#endif\n vHzW = (modelMatrix * hzW).xyz;');
    sh.fragmentShader = 'uniform float hz0, hz1, hzMax, hzPow; uniform vec3 hzCol; varying vec3 vHzW;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n float hzK = hzMax * pow(clamp((length(vHzW.xz) - hz0) / (hz1 - hz0), 0., 1.), hzPow);\n gl_FragColor.rgb = mix(gl_FragColor.rgb, hzCol, hzK);'); };
  const key = m.customProgramCacheKey?.() ?? ''; m.customProgramCacheKey = () => key + '|haze'; return m; }
// terrain: the CC0 packed-earth material, its albedo blended into the CC0 grass albedo by the kit's per-vertex grassMix (0 earth .. 1 grass)
function terrainMat(earth, grass) {
  const m = earth.mat.clone(); m.name = `terrain:${earth.id}+${grass.id}`; const gm = grass.mat.map;
  m.onBeforeCompile = sh => { sh.uniforms.gMap = {value: gm};
    sh.vertexShader = 'attribute float grassMix;\nvarying float vGrass;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vGrass = grassMix;');
    sh.fragmentShader = 'uniform sampler2D gMap;\nvarying float vGrass;\n' + sh.fragmentShader.replace('#include <map_fragment>',
      '#ifdef USE_MAP\n vec4 sampledDiffuseColor = mix(texture2D(map, vMapUv), texture2D(gMap, vMapUv * .8), clamp(vGrass, 0., 1.));\n diffuseColor *= sampledDiffuseColor;\n#endif'); };
  m.customProgramCacheKey = () => 'theatre-terrain'; return hazeify(m); }
const STONE = new T.MeshStandardMaterial({color: '#b9b6ae', roughness: .86, metalness: 0}); STONE.name = 'marble-statue';   // = the GREEK-2 statue material (one marble material)

// ---- tree impostor cards (CC0 glTF rendered once to a card texture) -----------------------------------------------------------------------------------------------------
async function impostor(slot, {squash = 1, W = 256, H = 512, fill = 1} = {}) {
  const m = MAN?.models?.[slot]; if (!m) throw Error(`CC0 model slot ${slot} not in the cache (hard FAIL)`);
  const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js'), g = (await new GLTFLoader().loadAsync(new URL(`renders/cache/assets/${m.id}/${m.file}`, base).href)).scene;
  g.scale.set(squash, 1, squash); const sc = new T.Scene(); sc.add(g); for (let i = 1; i < fill; i++) { const c = g.clone(); c.rotation.y = i * 2 * Math.PI / fill * .5 + i * .7; c.scale.set(squash * (1 - .06 * i), 1 - .03 * i, squash * (1 - .06 * i)); sc.add(c); } sc.environment = scene.environment; sc.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(sc), sz = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), hw = Math.max(sz.x, sz.z) / 2, hh = sz.y / 2, asp = W / H;
  const half = Math.max(hh, hw / asp), cam = new T.OrthographicCamera(-half * asp, half * asp, half, -half, .1, 1000); cam.position.set(c.x, c.y, c.z + 200); cam.lookAt(c); cam.updateMatrixWorld();
  const l = new T.DirectionalLight(ENV.sunColor, 2.2); l.position.set(c.x + 80, c.y + 120, c.z + 160); sc.add(l);
  const rt = new T.WebGLRenderTarget(W, H, {samples: 4}); const cc = renderer.getClearColor(new T.Color()), ca = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
  const cardW = 2 * half * asp, cardH = 2 * half, yb = c.y - half - b.min.y;   // the card's bottom sits below the model's base by yb
  return {slot, id: m.id, tex: rt.texture, aspect: cardW / cardH, base: yb / cardH, size: sz.toArray().map(v => +v.toFixed(2))};
}
function cardForest(imp, spots, {pairs = 1, tint = null} = {}) {
  const qa = new T.PlaneGeometry(imp.aspect, 1).translate(0, .5 - imp.base, 0), geo = mergeGeometries(Array.from({length: 2 * pairs}, (_, i) => qa.clone().rotateY(i * Math.PI / (2 * pairs))));
  const nrm = geo.attributes.normal; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
  const mat = hazeify(new T.MeshStandardMaterial({map: imp.tex, alphaTest: .3, side: T.DoubleSide, roughness: .9, color: tint ?? '#ffffff'})); mat.name = 'card:' + imp.slot;
  const im = new T.InstancedMesh(geo, mat, spots.length), M = new T.Matrix4(); spots.forEach((s, i) => { M.compose(new T.Vector3(...s.pos).setY(s.pos[1] - .3), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (i * 2.399) % (2 * Math.PI)), new T.Vector3(s.h, s.h, s.h)); im.setMatrixAt(i, M); });
  im.userData.cls = 'ignore'; im.name = 'trees:' + imp.slot; return im;
}

// ---- actors ---------------------------------------------------------------------------------------------------------------------------------------------------------------
const actorCache = new Map();
// GREEK-3 rule (same numbers as engine/fixtures/greek2 hairReport): a wig is never wider than 2.2x the head (the G2 Medusa wig is 2.5x raw), scaled about the head centre
function capWig(a) { const hair = a.candKit?.hair; if (!hair || hair.userData.capped) return; hair.userData.capped = 1; a.root.updateMatrixWorld(true);
  const hw = new T.Box3().setFromObject(a.parts.head ?? a.pivots.head).getSize(new T.Vector3()).x, ww = new T.Box3().setFromObject(hair).getSize(new T.Vector3()).x;
  if (ww / hw > 2.2) { hair.scale.multiplyScalar(2.2 / (ww / hw) * .98); hair.updateMatrix(); a.root.updateMatrixWorld(true); } }
// cypress = a tall NARROW dark-green column with a rounded top (Greek), drawn once to a card texture: many small overlapping leaf strokes inside a column envelope, sunlit on one side
function cypressCard() {
  const W = 96, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let sd = 7; const u = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const hw = t => (t < .13 ? Math.sqrt(Math.max(0, 1 - ((.13 - t) / .13) ** 2)) : t > .93 ? .55 + (1 - t) / .07 * .45 : 1) * (.4 + .03 * Math.sin(t * 9));   // half-width as a fraction of the card
  for (let i = 0; i < 7000; i++) { const t = .02 + u() * .97, w = hw(t), x = .5 + (u() * 2 - 1) * w, lit = Math.max(0, Math.min(1, .5 + (x - .5) / (2 * w + 1e-6) * .9 + (u() - .5) * .5)), l = 12 + lit * 17 + u() * 5;
    g.fillStyle = `hsl(${104 + u() * 14},${34 + u() * 10}%,${l}%)`; g.beginPath(); g.ellipse(x * W, t * H, 2.5 + u() * 3, 5 + u() * 7, (u() - .5) * 1.2, 0, 6.283); g.fill(); }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; return {slot: 'cypress_column', id: 'procedural column card', tex, aspect: W / H, base: 0, size: [W / H, 1, W / H]};
}
async function actor(key, entry, {pose = 'idle'} = {}) {
  if (!actorCache.has(key)) actorCache.set(key, (async () => { const r = await buildStoreCastActor(T, base, entry, {name: key, loadItem, strict: true, pack: FP}); if (entry.hero && entry.preset?.paint === 'crew') paintActor(T, r.a.root, null, CREW); return r; })());
  const r = await actorCache.get(key); capWig(r.a); applyPoseSample(r.a, samplePose(pose, 0), {position: [0, 0, 0], yaw: 0}); r.a.root.updateMatrixWorld(true); return r;
}
// one seated townsfolk -> merged body + head geometry per material (root frame / head-pivot frame), for one InstancedMesh each
function bakeSeated(a) {
  a.root.updateMatrixWorld(true); const inv = a.root.matrixWorld.clone().invert(), hp = a.pivots.head, hInv = hp.matrixWorld.clone().invert(), out = {body: new Map(), head: new Map()};
  const inHead = o => { for (let p = o; p; p = p.parent) if (p === hp) return true; return false; };
  a.root.traverse(o => { if (!o.isMesh || !o.visible) return; const head = inHead(o), M = (head ? hInv : inv).clone().multiply(o.matrixWorld); let g = o.geometry.clone().applyMatrix4(M);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (!g.attributes.normal) g.computeVertexNormals();
    g = g.index ? g.toNonIndexed() : g; const bag = out[head ? 'head' : 'body']; for (const m of [].concat(o.material)) (bag.get(m) ?? bag.set(m, []).get(m)).push(g); });
  const pivot = new T.Vector3().setFromMatrixPosition(hp.matrixWorld).applyMatrix4(inv);
  return {body: [...out.body].map(([m, gs]) => ({mat: m, geo: mergeGeometries(gs, false)})), head: [...out.head].map(([m, gs]) => ({mat: m, geo: mergeGeometries(gs, false)})), pivot};
}
function crowdMeshes(bakes, members) {
  const group = new T.Group(); group.name = 'crowd'; const M = new T.Matrix4(), H = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0); let tris = 0;
  bakes.forEach((b, v) => { const mine = members.filter(m => m.variant === v); if (!mine.length) return;
    for (const part of ['body', 'head']) for (const {mat, geo} of b[part]) { const im = new T.InstancedMesh(geo, mat, mine.length); im.castShadow = im.receiveShadow = true; im.userData.cls = 'crowd';
      mine.forEach((m, i) => { M.compose(new T.Vector3(m.pos[0], m.pos[1] - 1.5, m.pos[2]), Q.setFromAxisAngle(Y, m.yaw), new T.Vector3(1, 1, 1));
        if (part === 'head') { H.makeTranslation(b.pivot.x, b.pivot.y, b.pivot.z).multiply(new T.Matrix4().makeRotationY(m.headYaw)); M.multiply(H); } im.setMatrixAt(i, M); });
      im.computeBoundingSphere(); group.add(im); tris += (geo.attributes.position.count / 3) * mine.length; } });
  return {group, tris};
}
// the sundial's shadow: a dark wedge decal on the front step from the gnomon's foot to sundial(t).tip (pure function of t, LESSONS 10)
function dialDecal() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(9 * 2), 3)); g.setIndex([0, 1, 2, 3, 4, 5]);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({color: '#120e0a', transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2})); m.name = 'sundial:shadow'; m.userData.cls = 'sundial'; m.renderOrder = 2; return m; }
function setT(t) { const d = sundial(t), a = d.angleDeg * D, w = THEATRE.sundial.gnomon.t * .9, px = Math.cos(a) * w, pz = -Math.sin(a) * w, y = d.base[1] + .05, b = d.base, tp = d.tip, mid = [b[0] + (tp[0] - b[0]) * .82, b[2] + (tp[2] - b[2]) * .82];
  const P = S.dial.geometry.attributes.position; [[b[0] - px, y, b[2] - pz], [mid[0] - px * .6, y, mid[1] - pz * .6], [mid[0] + px * .6, y, mid[1] + pz * .6], [b[0] - px, y, b[2] - pz], [mid[0] + px * .6, y, mid[1] + pz * .6], [b[0] + px, y, b[2] + pz]].forEach((v, i) => P.setXYZ(i, ...v));
  // the tip: a short taper from mid to the tip
  P.needsUpdate = true; S.dial.geometry.computeBoundingSphere(); S.dialT = t; S.tip ??= (() => { const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); const tm = new T.Mesh(tg, S.dial.material); tm.userData.cls = 'sundial'; tm.renderOrder = 2; world.add(tm); return tm; })();
  const TP = S.tip.geometry.attributes.position; TP.setXYZ(0, mid[0] - px * .6, y, mid[1] - pz * .6); TP.setXYZ(1, tp[0], y, tp[2]); TP.setXYZ(2, mid[0] + px * .6, y, mid[1] + pz * .6); TP.needsUpdate = true; S.tip.geometry.computeBoundingSphere(); return d; }
const place = (root, pos, yaw, scale = 1) => { root.scale.setScalar(scale); root.position.set(...pos); root.rotation.set(0, yaw, 0); root.updateMatrixWorld(true); };

// ---- build ----------------------------------------------------------------------------------------------------------------------------------------------------------------
const world = new T.Group(); world.name = 'world'; scene.add(world); const S = {};
async function build(spec) {
  const rep = {errors: [...errors], items: {}};
  try {
    const stone = await cc0('city_stone'), ring = await cc0('theatre_marble'), earth = await cc0('theatre_earth'), grass = await cc0('ground:' + GKEY, true), wood = await cc0('wood', true);
    const th = buildTheatre(T, {mats: {stone: stone.mat, ring: ring.mat, wood: wood.mat, terrain: terrainMat(earth, grass)}}); world.add(th.group); S.th = th; S.stone = stone;
    for (const [part, ms] of Object.entries(th.tagged)) for (const m of ms) m.userData.cls = ['gnomon', 'dial'].includes(part) ? 'sundial' : ['stage', 'skene', 'plinths', 'columns', 'doors'].includes(part) ? 'stageset' : 'other';
    for (const m of th.tagged.gnomon ?? []) m.castShadow = false;   // the dial's shadow is the decal below (a pure function of t), not the sun's
    S.dial = dialDecal(); world.add(S.dial); setT(0);
    rep.materials = {stone: stone.id, ring: ring.id, earth: earth.id, ground: `${GKEY} ${grass.id}`, wood: wood.id}; rep.kit = th.stats;
    // trees
    const spots = treeSpots(), cyp = cypressCard(), oli = await impostor('city_bush_round', {fill: 2});
    world.add(cardForest(cyp, spots.filter(s => s.kind === 'cypress'), {pairs: 2}), cardForest(oli, spots.filter(s => s.kind === 'olive'), {pairs: 1, tint: THEATRE.trees.tint})); rep.trees = {cypress: {id: cyp.id, n: spots.filter(s => s.kind === 'cypress').length, h: [Math.min(...spots.filter(s => s.kind === 'cypress').map(s => s.h)), Math.max(...spots.filter(s => s.kind === 'cypress').map(s => s.h))].map(v => +v.toFixed(1))}, olive: {id: oli.id, n: spots.filter(s => s.kind === 'olive').length}};
    // Medusa (total height = THEATRE.medusaHeight), Zeus, the hero
    const med = await actor('medusa', spec.actors.medusa); { const b = new T.Box3().setFromObject(med.a.root), h = b.max.y - b.min.y, k = THEATRE.medusaHeight / h, m = stageMark('medusa'); place(med.a.root, m.pos, m.yaw, k * med.a.root.scale.x);   /* the entry's own 2.5x is kept: k is measured WITH it (run 48432357402: place() reset it, Medusa stood 5 tall) */ med.a.root.userData.cls = 'medusa'; world.add(med.a.root);
      const bb = new T.Box3().setFromObject(med.a.root); rep.medusa = {scale: +k.toFixed(3), size: bb.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2)), box: [bb.min.toArray(), bb.max.toArray()].map(a => a.map(v => +v.toFixed(2)))}; S.med = med; }
    const zeus = await actor('zeus', spec.actors.zeus); { const m = stageMark('zeus'); place(zeus.a.root, m.pos, m.yaw, spec.zeusScale ?? 1.2); zeus.a.root.userData.cls = 'zeus'; world.add(zeus.a.root); S.zeus = zeus; }
    const hero = await actor('hero', spec.hero); hero.a.root.userData.cls = 'hero'; world.add(hero.a.root); S.hero = hero; heroAt('orchestra');
    // the crowd: the 6 GREEK-3 townsfolk T1-T6, seated, one InstancedMesh per part + material
    const bakes = []; for (const [i, e] of spec.actors.folk.entries()) { const f = await actor('folk' + i, e, {pose: 'sit'}); bakes.push(bakeSeated(f.a)); applyPoseSample(f.a, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0}); }
    const members = crowdSeats({variants: bakes.length}), cr = crowdMeshes(bakes, members); world.add(cr.group); S.crowd = cr.group; rep.crowd = {n: members.length, variants: bakes.length, rows: [Math.min(...members.map(m => m.row)), Math.max(...members.map(m => m.row))], tris: Math.round(cr.tris)};
    // statues: one marble material on townsfolk bodies (slots cycle the 3 folk), slot 6 = the red-beanie hero body in marble (no red)
    rep.statues = [];
    for (let i = 1; i <= THEATRE.statues.n; i++) { const s = statueSlot(i), fi = (i - 1) % spec.actors.folk.length, src = await actor('statue' + i, s.beanie ? spec.hero : spec.actors.folk[fi]), c = src.a.root;   // its own build (never a clone)
      c.traverse(o => { if (o.isMesh) { o.material = STONE; o.castShadow = o.receiveShadow = true; } }); place(c, s.pos, s.yaw, s.scale); c.userData.cls = s.beanie ? 'beanie' : s.wing === 'R' ? 'statuesR' : 'statuesL'; world.add(c);
      rep.statues.push({i, body: s.beanie ? 'hero (beanie)' : 'folk' + fi, h: +new T.Box3().setFromObject(c).getSize(new T.Vector3()).y.toFixed(2)}); }
    { const sb = []; world.traverse(o => { if (['statuesL', 'statuesR', 'beanie'].includes(o.userData?.cls)) sb.push(new T.Box3().setFromObject(o)); }); sb.sort((a, b) => a.min.x - b.min.x);
      const pl = (th.tagged.plinths ?? []).map(m => new T.Box3().setFromObject(m)), cols = new T.Box3(); for (const m of th.tagged.columns ?? []) cols.expandByObject(m);
      let gap = Infinity, hits = 0; for (let i = 0; i + 1 < sb.length; i++) { gap = Math.min(gap, sb[i + 1].min.x - sb[i].max.x); if (sb[i].intersectsBox(sb[i + 1])) hits++; }
      const ps = THEATRE.statues, slots = Array.from({length: ps.n}, (_, i) => statueSlot(i + 1)); let pgap = Infinity; const xs = slots.map(s => s.plinth.at[0]).sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i++) { const g = xs[i + 1] - xs[i] - ps.plinth.w; if (xs[i + 1] * xs[i] > 0) pgap = Math.min(pgap, g); }
      rep.statueCheck = {n: sb.length, minBoxGap: +gap.toFixed(2), boxHits: hits, minPlinthGap: +pgap.toFixed(2), plinths: pl.length,
        overhang: +Math.max(...sb.map((b, i) => { const s = slots.find(t => Math.abs(t.pos[0] - (b.min.x + b.max.x) / 2) < 1.6); if (!s) return 9; return Math.max(0, s.pos[0] - ps.plinth.w / 2 - b.min.x, b.max.x - s.pos[0] - ps.plinth.w / 2, s.pos[2] - ps.plinth.d / 2 - b.min.z, b.max.z - s.pos[2] - ps.plinth.d / 2); })).toFixed(2)}; }
    heroAt('orchestra');
    // clashes (box level): Medusa vs the skene, the statues, the marks
    const mb = new T.Box3().setFromObject(S.med.a.root), sk = new T.Box3(); for (const m of th.tagged.skene) sk.expandByObject(m); const ov = mb.clone().intersect(sk);
    rep.medusa.skeneOverlap = ov.isEmpty() ? 0 : +ov.getSize(new T.Vector3()).z.toFixed(2);
    rep.sundial = [0, THEATRE.sundial.T / 2, THEATRE.sundial.T].map(t => sundial(t));
    world.updateMatrixWorld(true); let tris = 0; world.traverse(o => { if (o.isMesh && o.geometry) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); rep.tris = Math.round(tris);
  } catch (e) { rep.errors.push(String(e.message ?? e).slice(0, 500)); }
  return rep;
}
function heroAt(mark) { const m = stageMark(mark === 'challenger' ? 'challenger' : 'orchestra'); place(S.hero.a.root, m.pos, m.yaw, 1); }

// ---- cameras: theatre frame -> world (the theatre is turned by psi so the sun sits beside / behind the camera) --------------------------------------------------------------
const phi = (x, z) => Math.atan2(x, z), sunPhi = phi(sunDir.x, sunDir.z);
const rotY = (v, a) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
function aim(cam, w, h) {
  world.rotation.y = cam.psi; world.updateMatrixWorld(true);
  if (renderer.domElement.width !== w || renderer.domElement.height !== h) { renderer.setSize(w, h, false); composer.setSize(w, h); }
  camera.aspect = cam.aspect ?? w / h; camera.fov = cam.fov; camera.near = .1; camera.far = 6000; camera.position.fromArray(rotY(cam.pos, cam.psi)); camera.lookAt(...rotY(cam.target, cam.psi));
  if (cam.view) camera.setViewOffset(...cam.view); else camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const tg = new T.Vector3(...rotY(cam.target, cam.psi)), R = cam.shadowR ?? 40; sun.position.copy(tg).addScaledVector(sunDir, R * 4); sun.target.position.copy(tg); sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, {left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 10}); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(4096, 4096); sun.shadow.map?.dispose(); sun.shadow.map = null;
}
// psi for a camera looking along v (theatre frame) with the sun `off` degrees round from straight behind it (0 = behind, +-45 = behind-beside)
const PSI = sunPhi - THEATRE.light.sunPhiDeg * D;   // ONE fixed theatre turn for every tile: in the theatre frame the sun stands at sunPhiDeg (behind the skene, stage-left)
const sunT = new T.Vector3(...rotY(sunDir.toArray(), -PSI));   // the sun direction in the theatre frame
// the angle (deg) between a camera's horizontal view direction and the horizontal direction to the sun: 180 = sun straight behind, 90 = beside, < 70 = into the sun
const sunAngle = (pos, target) => { const v = [target[0] - pos[0], target[2] - pos[2]], a = Math.abs(((phi(v[0], v[1]) - THEATRE.light.sunPhiDeg * D) / D % 360 + 540) % 360 - 180); return +a.toFixed(1); };
// group framing: the distance along -dir at which every point fits the frame with `margin`
function fitDistance(pts, centre, dir, fov, aspect, margin) {
  const c = new T.PerspectiveCamera(fov, aspect, .1, 6000), ok = d => { c.position.copy(centre).addScaledVector(dir, -d); c.lookAt(centre); c.updateMatrixWorld(); c.updateProjectionMatrix(); return pts.every(p => { const v = p.clone().project(c); return v.z < 1 && Math.abs(v.x) * margin <= 1 && Math.abs(v.y) * margin <= 1; }); };
  let lo = 1, hi = 3000; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } return hi;
}
function fitFov(pts, pos, target, aspect, margin) { const c = new T.PerspectiveCamera(40, aspect, .1, 6000); c.position.copy(pos); const ok = f => { c.fov = f; c.lookAt(target); c.updateProjectionMatrix(); c.updateMatrixWorld(); return pts.every(p => { const v = p.clone().project(c); return v.z < 1 && Math.abs(v.x) * margin <= 1 && Math.abs(v.y) * margin <= 1; }); };
  let lo = 5, hi = 120; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } return hi; }
const boxPts = b => { const o = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) o.push(new T.Vector3(x, y, z)); return o; };
function boxOf(cls) { world.rotation.y = 0; world.updateMatrixWorld(true); const b = new T.Box3(); world.traverse(o => { if (o.userData?.cls === cls) b.expandByObject(o); }); return b; }

// ---- ID pass + gates -------------------------------------------------------------------------------------------------------------------------------------------------------
const PAL = {medusa: [255, 0, 0], hero: [0, 255, 0], zeus: [0, 0, 255], crowd: [255, 255, 0], statuesR: [255, 0, 255], beanie: [0, 255, 255], statuesL: [255, 128, 0], stageset: [128, 0, 255], sundial: [255, 255, 255], other: [128, 128, 128]};
const IDM = Object.fromEntries(Object.entries(PAL).map(([k, c]) => [k, new T.MeshBasicMaterial({color: new T.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, T.SRGBColorSpace), side: T.DoubleSide})]));
const clsOf = o => { for (let p = o; p; p = p.parent) if (p.userData?.cls) return p.userData.cls; return 'other'; };
function idPass(w, h, {only = null, hide = []} = {}) {
  const saved = []; world.traverse(o => { if (!o.isMesh) return; const c = clsOf(o); saved.push([o, o.material, o.visible]); if (c === 'ignore' || hide.includes(c) || (only && !only.includes(c))) { o.visible = false; return; } o.material = IDM[c] ?? IDM.other; });
  const bg = scene.background, env = scene.environment; scene.background = new T.Color(0); scene.environment = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
  renderer.render(scene, camera); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', {willReadFrequently: true}); g.drawImage(renderer.domElement, 0, 0); const d = g.getImageData(0, 0, w, h).data;
  for (const [o, m, v] of saved) { o.material = m; o.visible = v; } scene.background = bg; scene.environment = env; renderer.shadowMap.enabled = sm;
  const n = {}, box = {}, keys = Object.keys(PAL); for (const k of keys) { n[k] = 0; box[k] = [w, h, -1, -1]; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; let k = null; for (const kk of keys) { const c = PAL[kk]; if (Math.abs(d[i] - c[0]) < 40 && Math.abs(d[i + 1] - c[1]) < 40 && Math.abs(d[i + 2] - c[2]) < 40) { k = kk; break; } } if (!k) continue; n[k]++; const b = box[k]; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
  return {n, box};
}
const rc = new T.Raycaster(), DIRS = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) DIRS.push(new T.Vector3(x, y, z).normalize());
function clearance(hide = []) { const targets = []; world.traverse(o => { if (o.isMesh && o.visible) { const c = clsOf(o); if (c !== 'ignore' && !hide.includes(c)) targets.push(o); } }); let m = Infinity;
  for (const dd of DIRS) { rc.set(camera.position, dd); rc.far = 60; const hh = rc.intersectObjects(targets, false)[0]; if (hh) m = Math.min(m, hh.distance); } return m; }
// rule = {union: [cls], min: share, unocc: [cls], hide: [cls]}
function measure(cam, w, h, rule) {
  aim(cam, w, h); const hide = rule.hide ?? [], A = idPass(w, h, {hide}), tot = w * h, u = [w, h, -1, -1];
  for (const k of rule.union) { const b = A.box[k]; if (b[2] < 0) continue; u[0] = Math.min(u[0], b[0]); u[1] = Math.min(u[1], b[1]); u[2] = Math.max(u[2], b[2]); u[3] = Math.max(u[3], b[3]); }
  const covered = u[2] >= 0 ? (u[2] - u[0] + 1) * (u[3] - u[1] + 1) / tot : 0, unocc = {};
  for (const k of rule.unocc) { const iso = idPass(w, h, {only: [k]}); unocc[k] = iso.n[k] ? +(A.n[k] / iso.n[k]).toFixed(3) : 0; }
  const px = Object.fromEntries(Object.keys(PAL).filter(k => A.n[k]).map(k => [k, A.n[k]])), hpx = Object.fromEntries(Object.keys(PAL).filter(k => A.box[k][2] >= 0).map(k => [k, +((A.box[k][3] - A.box[k][1] + 1) / h).toFixed(3)]));
  const seen = covered >= rule.min && rule.unocc.every(k => unocc[k] >= .9) && rule.union.some(k => A.n[k] > 0);
  const clear = seen ? clearance(hide) : null, pass = seen && clear >= 2;
  return {pass, rule: {min: rule.min, union: rule.union, unocc: rule.unocc, hide}, covered: +covered.toFixed(4), unoccluded: unocc, clearance: clear == null ? null : +clear.toFixed(2), pixels: px, heightFrac: hpx};
}
function render(cam, w, h, hide = []) { aim(cam, w, h); const saved = []; world.traverse(o => { if (o.isMesh && hide.includes(clsOf(o))) { saved.push(o); o.visible = false; } }); composer.render(); const png = renderer.domElement.toDataURL('image/png'); for (const o of saved) o.visible = true; return png; }
function pick(cands, mw, mh, rule) { const tried = []; let win = null;
  for (const [i, cam] of cands.entries()) { const m = measure(cam, mw, mh, rule); tried.push({i, label: cam.label, pass: m.pass, covered: m.covered, unocc: m.unoccluded, clear: m.clearance}); if (m.pass) { win = {i, cam, m}; break; } if (!win || m.covered > win.m.covered) win = {i, cam, m}; }
  return {win, tried}; }

// ---- the six tiles ------------------------------------------------------------------------------------------------------------------------------------------------------------
const V = (...a) => new T.Vector3(...a);
// every candidate keeps the one fixed turn; those with the sun in front of the camera (< 70 deg) are dropped, the rest are tried sun-behind-beside (135 deg) first
function sunSort(out, min = 55) { for (const c of out) { c.psi = PSI; c.sunAngle = sunAngle(c.pos, c.target); } return out.filter(c => c.sunAngle >= min).sort((a, b) => Math.abs(a.sunAngle - 135) - Math.abs(b.sunAngle - 135) || a.rank - b.rank); }
// T4 (the group on the stage, the sun behind the skene) may turn to 50 deg (sun beside-front, a rim): a side view hides the far member behind Medusa's hair
function tileCands(name) { return sunSort(tileCands0(name).map((c, i) => ({...c, rank: i})), name === 'T4' ? 50 : 55); }
function tileCands0(name) {
  const out = [], asp = 16 / 9, Ro = caveaOuter();
  const med = boxOf('medusa'), zeus = boxOf('zeus'), hero = boxOf('hero'), stg = boxOf('stageset');
  if (name === 'T1') {   // DRONE WIDE: the whole theatre (cavea rim + stage + skene) from high on the stage side, looking into the bowl
    const pts = [...boxPts(stg), ...boxPts(med)]; for (let a = -100; a <= 100; a += 10) pts.push(V(Ro * Math.sin(a * D), rows().at(-1).top + 4, Ro * Math.cos(a * D)));
    const centre = V(0, 9, 18); for (const az of [-20, -10, -30, 0, -45, 15, 180, 160, -160, 140, -140, 125, -125, 95, -95, 65, -65]) for (const el of [34, 44, 26]) { const dir = V(-Math.sin(az * D) * Math.cos(el * D), -Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)), fov = 40, d = fitDistance(pts, centre, dir, fov, asp, 1.03), pos = centre.clone().addScaledVector(dir, -d);
      out.push({label: `az${az} el${el}`, fov, pos: pos.toArray(), target: centre.toArray(), shadowR: Ro + 10}); } }
  if (name === 'T2') {   // MEDUSA POV: from her eyes on the stage up the cavea (Medusa hidden: the camera is her)
    const m = stageMark('medusa'), eye = S.med.a.pivots.head.getWorldPosition(new T.Vector3()); world.rotation.y = 0; world.updateMatrixWorld(true); S.med.a.pivots.head.getWorldPosition(eye);
    const pos = [m.pos[0], eye.y + .3, m.pos[2] + .6]; for (const ty of [12, 9, 16]) for (const fov of [62, 72, 54]) for (const tx of [0, 12, -12]) { const target = [tx, ty, 40]; out.push({label: `eye ty${ty} fov${fov} tx${tx}`, fov, pos, target, hide: ['medusa'], shadowR: Ro + 10}); } }
  if (name === 'T3') {   // HERO POV from the top tier, down to the stage
    const top = rows().at(-1), r = top.outer - 1.1, pts = [...boxPts(stg), ...boxPts(med)], target = stg.getCenter(new T.Vector3()).setY(8);
    for (const a of [-40, -55, -30, -68, -20, -80, 0]) { const pos = V(r * Math.sin(a * D), top.top + 3.3, r * Math.cos(a * D)), fov = fitFov(pts, pos, target, asp, 1.06); out.push({label: `top a${a}`, fov: +fov.toFixed(2), pos: pos.toArray(), target: target.toArray(), shadowR: 60}); } }
  if (name === 'T4') {   // GROUP: the hero (challenger mark) + Medusa + Zeus on the stage, the whole group framed (Cinemachine target-group maths)
    const pts = [...boxPts(med), ...boxPts(zeus), ...boxPts(hero)], centre = med.clone().union(zeus).union(hero).getCenter(new T.Vector3());
    for (const az of [-30, -20, -40, -10, -55, 0, 10]) for (const el of [9, 15, 5, 24]) { const dir = V(-Math.sin(az * D) * Math.cos(el * D), -Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)), fov = 38, d = fitDistance(pts, centre, dir, fov, asp, 1.1), pos = centre.clone().addScaledVector(dir, -d);
      out.push({label: `az${az} el${el}`, fov, pos: pos.toArray(), target: centre.toArray(), shadowR: 32}); } }
  if (name === 'T7') {   // the SUNDIAL close-up (3 clock states composed by tile())
    const sd = THEATRE.sundial, c = V(sd.x, sd.h + .5, THEATRE.stage.front + sd.d / 2);
    for (const az of [-20, -35, -5, 10]) for (const el of [52, 62, 44]) { const dir = V(-Math.sin(az * D) * Math.cos(el * D), -Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)), fov = 30, pos = c.clone().addScaledVector(dir, -9);
      out.push({label: `dial az${az} el${el}`, fov, pos: pos.toArray(), target: c.toArray(), shadowR: 10}); } }
  if (name === 'T5') {   // DETAIL: the right-wing statue row with the beanie statue (slot 6)
    const b = boxOf('statuesR').union(boxOf('beanie')), pts = boxPts(b), centre = b.getCenter(new T.Vector3());
    for (const az of [-60, -75, -45, -30, -10, 10, 30]) for (const el of [10, 16, 4]) { const dir = V(-Math.sin(az * D) * Math.cos(el * D), -Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)), fov = 30, d = fitDistance(pts, centre, dir, fov, asp, 1.12), pos = centre.clone().addScaledVector(dir, -d);
      out.push({label: `az${az} el${el}`, fov, pos: pos.toArray(), target: centre.toArray(), shadowR: 18}); } }
  return out;
}
const RULES = {T1: {union: ['crowd', 'medusa', 'hero'], min: .08, unocc: ['medusa', 'hero']}, T2: {union: ['crowd'], min: .25, unocc: ['crowd'], hide: ['medusa']},
  T3: {union: ['stageset', 'medusa', 'zeus', 'statuesL', 'statuesR', 'beanie'], min: .25, unocc: ['medusa']}, T4: {union: ['hero', 'medusa', 'zeus'], min: .25, unocc: ['hero', 'medusa', 'zeus']},
  T5: {union: ['statuesR', 'beanie'], min: .25, unocc: ['statuesR', 'beanie']}, T6: {union: ['medusa', 'hero'], min: .18, unocc: ['medusa', 'hero']}, T7: {union: ['sundial'], min: .2, unocc: ['sundial']}};
// tile(name, {w, h, cam}) -> {png, gate, cam, tried}. T6 = the phone-390 crop of T1's camera (a 9:16 view offset of the same projection), so it needs T1's cam.
function tile(name, {w = 960, h = 540, cam = null} = {}) {
  heroAt(name === 'T4' ? 'challenger' : 'orchestra');
  if (name === 'T6') { const full = [1920, 1080]; aim({...cam, view: null}, full[0], full[1]);
    const pts = [...boxPts(boxOf('medusa')), ...boxPts(boxOf('hero'))]; world.rotation.y = cam.psi; world.updateMatrixWorld(true); aim({...cam, view: null}, full[0], full[1]);
    const sp = pts.map(v => new T.Vector3(...rotY(v.toArray(), cam.psi)).project(camera)).map(v => [(v.x + 1) / 2 * full[0], (1 - v.y) / 2 * full[1]]);
    const bx = [Math.min(...sp.map(v => v[0])), Math.min(...sp.map(v => v[1])), Math.max(...sp.map(v => v[0])), Math.max(...sp.map(v => v[1]))], bw = bx[2] - bx[0], bh = bx[3] - bx[1];
    let ch = Math.sqrt(bw * bh / .26 * 16 / 9); ch = Math.min(full[1], Math.max(ch, bh * 1.1, bw * 1.1 * 16 / 9)); const cw = ch * 9 / 16;
    const x = Math.max(0, Math.min(full[0] - cw, (bx[0] + bx[2]) / 2 - cw / 2)), y = Math.max(0, Math.min(full[1] - ch, (bx[1] + bx[3]) / 2 - ch / 2));
    const crop = [x, y, cw, ch].map(v => Math.round(v)), c6 = {...cam, aspect: full[0] / full[1], fov: cam.fov, view: [full[0], full[1], ...crop], label: `T1 crop ${crop.join(',')}`};
    const m = measure(c6, 390, 693, RULES.T6); return {png: render(c6, 390, 693), gate: m, cam: {...camOut(c6), crop}, tried: 1}; }
  if (name === 'T7') { const sd = THEATRE.sundial, {win, tried} = pick(tileCands('T7'), 480, 270, RULES.T7), ts = [0, sd.T / 2, sd.T], cv = document.createElement('canvas'), w3 = Math.round(w / 3); cv.width = w3 * 3; cv.height = h; const g2 = cv.getContext('2d'); const states = [];
    for (const [i, t] of ts.entries()) { const d = setT(t), im = new Image(); const png = render(win.cam, w3, h); states.push({t, line: d.line, angleDeg: d.angleDeg, tip: d.tip}); S._t7 = S._t7 ?? []; S._t7[i] = png; }
    setT(0); return {pngs: S._t7, w3, h, gate: win.m, cam: camOut(win.cam), raw: win.cam, tried, states}; }
  const {win, tried} = pick(tileCands(name), 480, 270, RULES[name]);
  const extra = name === 'T5' ? {beanieHeightPx: Math.round((win.m.heightFrac.beanie ?? 0) * h)} : {};
  return {png: render(win.cam, w, h, RULES[name].hide ?? []), gate: {...win.m, ...extra}, cam: camOut(win.cam), raw: win.cam, tried};
}
const camOut = c => ({label: c.label, pos: c.pos.map(v => +(+v).toFixed(2)), target: c.target.map(v => +(+v).toFixed(2)), fov: c.fov, psiDeg: +(c.psi / D).toFixed(1), sunAngle: c.sunAngle ?? sunAngle(c.pos, c.target)});
const info = () => ({env: ENV.info, sun: {phiDeg: +(sunPhi / D).toFixed(1), el: +ENV.sunEl.toFixed(1), color: ENV.sunColor, theatrePhiDeg: THEATRE.light.sunPhiDeg, psiDeg: +(PSI / D).toFixed(1)}, exposure: EXPO, errors, pack: FP ? {loaded: FP.loaded ?? 0, missing: (FP.missing ?? []).length, error: FP.error ?? null} : null});
window.__th = {build, tile, render, info, setT, T};
