// engine/fixtures/hero/head.js — HERO v2 HEAD turntable (docs/hero/HERO_V2.md; driven by scripts/v2/herohead.js).
// cast/hero-v2.json HERO on Actor v5 + the hero2 head kit, look5 plastic (plastic5, hero accents), a soft sky + sun key, GTAO, AgX.
// window.__hero: render(angleDeg, px) → PNG data URL (CU, head-centre orbit, 0 = face front, 90 = the hero's left side)
//                skin(angleDeg, px) → visible head pixels in the must-be-covered zone · eyes(angleDeg) → eye samples hidden by hair / hat
//                surface() → character-surface audit (same rules as the golden S2b audit) · tris() → hat / hair triangles
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {GRADE_GLSL} from '../../lookv3.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildActor} from '../../actors.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6} from '../../../avatar-style/faces6.js';
import {LOOK5, plastic5, MAP_SLOTS} from '../../look5.js';
import {preloadHeroHair, HAIR_GLB} from '../../../avatar-style/herohead.js';

const base = new URL('../../../', import.meta.url), q = new URLSearchParams(location.search);
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, .1, 100);
const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .4;
const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256; { const g = sky.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#6fa6e8'); gr.addColorStop(.6, '#a9cdf2'); gr.addColorStop(1, '#d9e6f2'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); }
const skyT = new T.CanvasTexture(sky); skyT.colorSpace = T.SRGBColorSpace; scene.background = skyT;
scene.add(new T.HemisphereLight('#e4f0ff', '#c4b2a3', 1.4));
const sun = new T.DirectionalLight('#fff3e2', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -.0004; sun.shadow.normalBias = .01;
Object.assign(sun.shadow.camera, {left: -3, right: 3, top: 3, bottom: -3, near: .5, far: 30}); scene.add(sun, sun.target);

setFaceSet6('classic');
await preloadHeroHair(new URL(HAIR_GLB, base).href + (q.get('v') ? '?v=' + q.get('v') : ''));
const cast = (await (await fetch(new URL('cast/hero-v2.json', base))).json()).HERO;
const hero = buildActor(cast, 'hero');
applyPoseSample(hero, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0});
await plastic5(T, hero.root, {hero: true}); scene.add(hero.root); hero.root.updateMatrixWorld(true);
const kit = hero.heroHead.kit, head = hero.parts.head, C = kit.getWorldPosition(new T.Vector3());   // head centre (world)
if (q.get('hide')) { const re = new RegExp(q.get('hide')); kit.traverse(o => { if (o.isMesh && re.test(o.name)) o.visible = false; }); }   // debug: ?hide=<mesh name regex>

const composer = new EffectComposer(renderer), rp = new RenderPass(scene, camera), ao = new GTAOPass(scene, camera, 512, 512);
ao.updateGtaoMaterial({radius: .35, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 16}); ao.updatePdMaterial({lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16}); ao.blendIntensity = .75;
// the look5 grade (engine/lookv3.js AgX + LOOK5.agxLook), exposure as the golden stills
const grade = new ShaderPass({uniforms: {tDiffuse: {value: null}, uExp: {value: Number(q.get('exp') ?? 1.1)}, uAgxPunch: {value: 0}, uAgxLook: {value: new T.Vector3(LOOK5.agxLook.gain, LOOK5.agxLook.power, LOOK5.agxLook.sat)}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uExp; varying vec2 vUv;\n${GRADE_GLSL}\nvoid main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * uExp; gl_FragColor = vec4(toSRGB(agxTM(c)), 1.); }`});
composer.addPass(rp); composer.addPass(ao); composer.addPass(grade);

function place(angle, px) {
  if (renderer.domElement.width !== px) { renderer.setSize(px, px, false); composer.setSize(px, px); }
  const a = angle * Math.PI / 180, d = 6.4, e = .2, tgt = C.clone().add(new T.Vector3(0, .42, 0));   // eye level, the frame holds chin → propeller
  camera.position.set(C.x + Math.sin(a) * d, C.y + e, C.z + Math.cos(a) * d); camera.lookAt(tgt); camera.updateMatrixWorld();
  const k = new T.Vector3(-3.2, 6, 4.6).applyAxisAngle(new T.Vector3(0, 1, 0), a);   // the key light stays camera-relative (front-left-top), as in the reference sheet
  sun.position.copy(C).add(k); sun.target.position.copy(C); sun.target.updateMatrixWorld();
}
function render(angle, px = 780) { place(angle, px); hero.heroHead.update(Number(q.get('t') ?? 0)); composer.render(); return renderer.domElement.toDataURL('image/png'); }

// skin probe: head pixels in the zone the hair claims (forehead above the fringe, sides above the cheek, back above the nape)
const COVER = {forehead: .26, side: {x: .42, y: -.04}, back: {z: -.12, y: -.26}};
const probe = new T.ShaderMaterial({uniforms: {inv: {value: new T.Matrix4()}}, vertexShader: 'varying vec3 vw; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vw = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform mat4 inv; varying vec3 vw; void main(){ vec3 p = (inv * vec4(vw, 1.)).xyz; bool c = p.y > ${COVER.forehead.toFixed(3)} || (abs(p.x) > ${COVER.side.x.toFixed(3)} && p.y > ${COVER.side.y.toFixed(3)}) || (p.z < ${COVER.back.z.toFixed(3)} && p.y > ${COVER.back.y.toFixed(3)});
  gl_FragColor = c ? vec4(1., 0., 0., 1.) : vec4(0., 1., 0., 1.); }`});
const black = new T.MeshBasicMaterial({color: '#000'});
function skin(angle, px = 390) {
  place(angle, px); const saved = []; scene.traverse(o => { if (o.isMesh) { saved.push([o, o.material, o.visible]); if (o.name === 'face_decal') o.visible = false; else o.material = o === head ? probe : black; } });
  probe.uniforms.inv.value.copy(kit.matrixWorld).invert(); const bg = scene.background, tm = renderer.toneMapping; scene.background = null; renderer.toneMapping = T.NoToneMapping; renderer.setClearColor('#000', 1);
  renderer.setRenderTarget(null); renderer.render(scene, camera); const gl = renderer.getContext(), buf = new Uint8Array(px * px * 4); gl.readPixels(0, 0, px, px, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  for (const [o, m, v] of saved) { o.material = m; o.visible = v; } scene.background = bg; renderer.toneMapping = tm;
  if (q.get('probe')) { const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), im = x.createImageData(px, px); for (let y = 0; y < px; y++) im.data.set(buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4); x.putImageData(im, 0, 0); window.__probe = c.toDataURL(); }
  let red = 0, all = 0; for (let i = 0; i < buf.length; i += 4) { if (buf[i] > 128) red++; if (buf[i] > 128 || buf[i + 1] > 128) all++; }
  return {covered: red, headPx: all};
}
// eye probe: rays from the camera to 4 samples on each classic eye (decal front); a sample counts as covered when hair or hat is hit first
const EYES = [-1, 1].flatMap(s => [.04, .07, .1, .12].map(y => [s * .13, y]));
const blockers = []; kit.traverse(o => { if (o.isMesh) blockers.push(o); });
function eyes(angle) {
  place(angle, 390); const rc = new T.Raycaster(), out = {facing: 0, covered: 0};
  for (const [x, y] of EYES) { const loc = new T.Vector3(x, y, .615), p = kit.localToWorld(loc.clone()), n = kit.localToWorld(new T.Vector3(x, y, 2)).sub(p).normalize(), v = camera.position.clone().sub(p);
    if (n.dot(v.clone().normalize()) < .35) continue; out.facing++;
    const dir = p.clone().sub(camera.position), dist = dir.length(); rc.set(camera.position, dir.normalize()); rc.far = dist - .01;
    if (rc.intersectObjects(blockers, false).length) out.covered++; }
  return out;
}
function surface() {
  const bad = [], seen = new Set(), R = LOOK5.plastic.roughnessRange; let n = 0, meshes = 0;
  hero.root.traverse(o => { if (!o.isMesh || o.name === 'face_decal') return; meshes++;
    for (const m of [].concat(o.material)) { if (!m || seen.has(m)) continue; seen.add(m); n++; const f = [], maps = MAP_SLOTS.filter(k => m[k]);
      if (maps.length) f.push('maps: ' + maps.join(', ')); if (m.vertexColors) f.push('vertexColors'); if (o.geometry?.attributes?.color) f.push('colour attribute');
      if (m.roughness < R[0] - 1e-6 || m.roughness > R[1] + 1e-6) f.push('roughness ' + m.roughness); if (m.metalness) f.push('metalness ' + m.metalness); if ((m.clearcoat ?? 0) > 0) f.push('clearcoat'); if ((m.specularIntensity ?? 1) > LOOK5.plastic.specularIntensity + 1e-6) f.push('specular ' + m.specularIntensity);
      if (f.length) bad.push({mesh: o.name || o.parent?.name || '?', material: m.name || m.type, fails: f}); } });
  return {materials: n, meshes, bad, kitMeshes: blockers.map(o => o.name)};
}
const tri = o => { const g = o.geometry; return (g.index ? g.index.count : g.attributes.position.count) / 3; };
function tris() { const r = {hat: 0, hair: 0}; for (const o of blockers) r[/^hair/.test(o.name) ? 'hair' : 'hat'] += tri(o); return r; }
function bounds() { const b = new T.Box3(); for (const o of blockers) b.expandByObject(o); const k = kit.worldToLocal.bind(kit); return {min: k(b.min.clone()).toArray(), max: k(b.max.clone()).toArray()}; }
window.__hero = {render, skin, eyes, surface, tris, bounds, cover: COVER};
