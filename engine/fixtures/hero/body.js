// engine/fixtures/hero/body.js — HERO v2 BODY turntable + face set (docs/hero/HERO_V2.md; driven by scripts/v2/herobody.js).
// cast/hero.json HERO (the shipped v2 hero) on Actor v5 + the hero2 head kit, look5 plastic (plastic5, hero accents), a soft sky + sun key, GTAO, AgX.
// window.__hero = {render(mode, angleDeg, px, face) → PNG data URL (mode 'body' full figure | 'face' head CU), surface() → character-surface audit, attach() → kit attachment audit (every kit mesh inside / touching its R6 host part), faces}
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {GRADE_GLSL} from '../../lookv3.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildActor} from '../../actors.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6, HERO_FACES} from '../../../avatar-style/faces6.js';
import {LOOK5, plastic5, MAP_SLOTS} from '../../look5.js';
import {setFace6} from '../../../avatar-style/faces6.js';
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

setFaceSet6('classic'); setDashBrows6(true);
await preloadHeroHair(new URL(HAIR_GLB, base).href + (q.get('v') ? '?v=' + q.get('v') : ''));
const cast = (await (await fetch(new URL('cast/hero.json', base))).json()).HERO;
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


const B = new T.Box3().setFromObject(hero.root), mid = B.getCenter(new T.Vector3()), H = B.max.y - B.min.y;
function place(mode, angle, px) {
  if (renderer.domElement.width !== px) { renderer.setSize(px, px, false); composer.setSize(px, px); }
  const a = angle * Math.PI / 180, face = mode === 'face', d = face ? 6.4 : 17, fov = face ? 28 : 28, tgt = face ? C.clone().add(new T.Vector3(0, .42, 0)) : new T.Vector3(mid.x, mid.y + .15, mid.z), cy = face ? C.y + .2 : mid.y + .5;
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(tgt.x + Math.sin(a) * d, cy, tgt.z + Math.cos(a) * d); camera.lookAt(tgt); camera.updateMatrixWorld();
  const k = new T.Vector3(-3.2, 6, 4.6).applyAxisAngle(new T.Vector3(0, 1, 0), a);   // the key light stays camera-relative (front-left-top), as in the reference sheet
  sun.position.copy(tgt).add(k.multiplyScalar(face ? 1 : 2.4)); sun.target.position.copy(tgt); sun.target.updateMatrixWorld();
  sun.shadow.camera.left = sun.shadow.camera.bottom = face ? -3 : -9; sun.shadow.camera.right = sun.shadow.camera.top = face ? 3 : 9; sun.shadow.camera.far = 60; sun.shadow.camera.updateProjectionMatrix();
}
function render(mode, angle, px = 780, face = null) {
  if (face) setFace6(hero, face); place(mode, angle, px); hero.heroHead.update(Number(q.get('t') ?? 0)); composer.render(); return renderer.domElement.toDataURL('image/png');
}
function surface() {
  const bad = [], seen = new Set(), R = LOOK5.plastic.roughnessRange; let n = 0, meshes = 0;
  hero.root.traverse(o => { if (!o.isMesh || o.name === 'face_decal') return; meshes++;
    for (const m of [].concat(o.material)) { if (!m || seen.has(m)) continue; seen.add(m); n++; const f = [], maps = MAP_SLOTS.filter(k => m[k]);
      if (maps.length) f.push('maps: ' + maps.join(', ')); if (m.vertexColors) f.push('vertexColors'); if (o.geometry?.attributes?.color) f.push('colour attribute');
      if (m.roughness < R[0] - 1e-6 || m.roughness > R[1] + 1e-6) f.push('roughness ' + m.roughness); if (m.metalness) f.push('metalness ' + m.metalness); if ((m.clearcoat ?? 0) > 0) f.push('clearcoat'); if ((m.specularIntensity ?? 1) > LOOK5.plastic.specularIntensity + 1e-6) f.push('specular ' + m.specularIntensity);
      if (f.length) bad.push({mesh: o.name || o.parent?.name || '?', material: m.name || m.type, fails: f}); } });
  return {materials: n, meshes, bad};
}
// attachment audit: every body-kit mesh must touch its host (distance between boxes in the R6 part's frame, studs): the part's full limb / torso box, except
// pocket details (host = the pocket panel) and cargo pockets / folds (host = the pants shell). Gate: ≤ .02.
function attach() {
  const out = [], BOX = {torso: [2, 2, 1], leftArm: [1, 2, 1], rightArm: [1, 2, 1], leftLeg: [1, 2, 1], rightLeg: [1, 2, 1]};
  for (const k of Object.keys(BOX)) { const part = hero.parts[k]; part.updateMatrixWorld(true); const inv = part.matrixWorld.clone().invert(), box = o => { o.geometry.computeBoundingBox(); return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv); };
    const full = new T.Box3(new T.Vector3(...BOX[k].map(v => -v / 2)), new T.Vector3(...BOX[k].map(v => v / 2))), find = n => { let f = null; part.traverse(o => { if (o.name === n) f = o; }); return f; };
    const pants = find('pants'), pocket = find('pocket');
    part.traverse(o => { if (!o.isMesh || o === part || !/^(hood|pocket|hoodie_hem|cuff|pants|cargo|fold|sneaker|string|aglet)/.test(o.name)) return;
      const host = /^(cargo|fold)/.test(o.name) && pants ? box(pants) : /^pocket_/.test(o.name) && pocket ? box(pocket) : /^aglet/.test(o.name) ? box(o.parent.children[0]) : full, b = box(o);
      const gap = Math.max(0, host.min.x - b.max.x, b.min.x - host.max.x, host.min.y - b.max.y, b.min.y - host.max.y, host.min.z - b.max.z, b.min.z - host.max.z);
      out.push({part: k, mesh: o.name, gap: +gap.toFixed(3)}); }); }
  return {meshes: out.length, worst: Math.max(...out.map(o => o.gap)), gaps: out.filter(o => o.gap > .02)};
}
window.__hero = {render(mode, angleDeg, px, face) → PNG data URL (mode 'body' full figure | 'face' head CU), surface() → character-surface audit, attach() → kit attachment audit (every kit mesh inside / touching its R6 host part), faces}
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {GRADE_GLSL} from '../../lookv3.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildActor} from '../../actors.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6, HERO_FACES} from '../../../avatar-style/faces6.js';
import {LOOK5, plastic5, MAP_SLOTS} from '../../look5.js';
import {setFace6} from '../../../avatar-style/faces6.js';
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

setFaceSet6('classic'); setDashBrows6(true);
await preloadHeroHair(new URL(HAIR_GLB, base).href + (q.get('v') ? '?v=' + q.get('v') : ''));
const cast = (await (await fetch(new URL('cast/hero.json', base))).json()).HERO;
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


const B = new T.Box3().setFromObject(hero.root), mid = B.getCenter(new T.Vector3()), H = B.max.y - B.min.y;
function place(mode, angle, px) {
  if (renderer.domElement.width !== px) { renderer.setSize(px, px, false); composer.setSize(px, px); }
  const a = angle * Math.PI / 180, face = mode === 'face', d = face ? 6.4 : 17, fov = face ? 28 : 28, tgt = face ? C.clone().add(new T.Vector3(0, .42, 0)) : new T.Vector3(mid.x, mid.y + .15, mid.z), cy = face ? C.y + .2 : mid.y + .5;
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(tgt.x + Math.sin(a) * d, cy, tgt.z + Math.cos(a) * d); camera.lookAt(tgt); camera.updateMatrixWorld();
  const k = new T.Vector3(-3.2, 6, 4.6).applyAxisAngle(new T.Vector3(0, 1, 0), a);   // the key light stays camera-relative (front-left-top), as in the reference sheet
  sun.position.copy(tgt).add(k.multiplyScalar(face ? 1 : 2.4)); sun.target.position.copy(tgt); sun.target.updateMatrixWorld();
  sun.shadow.camera.left = sun.shadow.camera.bottom = face ? -3 : -9; sun.shadow.camera.right = sun.shadow.camera.top = face ? 3 : 9; sun.shadow.camera.far = 60; sun.shadow.camera.updateProjectionMatrix();
}
function render(mode, angle, px = 780, face = null) {
  if (face) setFace6(hero, face); place(mode, angle, px); hero.heroHead.update(Number(q.get('t') ?? 0)); composer.render(); return renderer.domElement.toDataURL('image/png');
}
function surface() {
  const bad = [], seen = new Set(), R = LOOK5.plastic.roughnessRange; let n = 0, meshes = 0;
  hero.root.traverse(o => { if (!o.isMesh || o.name === 'face_decal') return; meshes++;
    for (const m of [].concat(o.material)) { if (!m || seen.has(m)) continue; seen.add(m); n++; const f = [], maps = MAP_SLOTS.filter(k => m[k]);
      if (maps.length) f.push('maps: ' + maps.join(', ')); if (m.vertexColors) f.push('vertexColors'); if (o.geometry?.attributes?.color) f.push('colour attribute');
      if (m.roughness < R[0] - 1e-6 || m.roughness > R[1] + 1e-6) f.push('roughness ' + m.roughness); if (m.metalness) f.push('metalness ' + m.metalness); if ((m.clearcoat ?? 0) > 0) f.push('clearcoat'); if ((m.specularIntensity ?? 1) > LOOK5.plastic.specularIntensity + 1e-6) f.push('specular ' + m.specularIntensity);
      if (f.length) bad.push({mesh: o.name || o.parent?.name || '?', material: m.name || m.type, fails: f}); } });
  return {materials: n, meshes, bad};
}
// attachment audit: every kit mesh of the body (children of an R6 part) must lie inside / touch its host part's box (expanded .02): max distance from the host box, in studs
function attach() {
  const out = [], host = {torso: hero.parts.torso, leftArm: hero.parts.leftArm, rightArm: hero.parts.rightArm, leftLeg: hero.parts.leftLeg, rightLeg: hero.parts.rightLeg};
  for (const [k, part] of Object.entries(host)) { part.updateMatrixWorld(true); part.geometry.computeBoundingBox(); const hb = part.geometry.boundingBox.clone(), inv = part.matrixWorld.clone().invert();
    part.traverse(o => { if (!o.isMesh || o === part || o.name === 'face_decal' || !/^(hood|pocket|hoodie_hem|cuff|pants|cargo|fold|sneaker|string|aglet)/.test(o.name)) return;
      o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv), gap = Math.max(0, hb.min.x - b.max.x, b.min.x - hb.max.x, hb.min.y - b.max.y, b.min.y - hb.max.y, hb.min.z - b.max.z, b.min.z - hb.max.z);
      out.push({part: k, mesh: o.name, gap: +gap.toFixed(3)}); }); }
  const worst = Math.max(...out.map(o => o.gap)); return {meshes: out.length, worst, gaps: out.filter(o => o.gap > .02)};
}
// brow shell probe: where the hair fringe's front surface sits at brow height (kit-local studs, +z = front): first hit of a ray along -z at (x, y)
function hairFront(ys = [.2, .26, .3, .34, .38], xs = [-.2, -.135, 0, .135, .2]) {
  const rc = new T.Raycaster(), blockers = []; kit.traverse(o => { if (o.isMesh) blockers.push(o); }); kit.updateMatrixWorld(true); const out = {};
  for (const y of ys) out[y] = xs.map(x => { const p = kit.localToWorld(new T.Vector3(x, y, 3)), q = kit.localToWorld(new T.Vector3(x, y, 2)); rc.set(p, q.sub(p).normalize().negate().negate()); rc.far = 10;
    const dir = kit.localToWorld(new T.Vector3(x, y, 2)).sub(kit.localToWorld(new T.Vector3(x, y, 3))).normalize(); rc.set(p, dir); const h = rc.intersectObjects(blockers, false)[0]; return h ? +kit.worldToLocal(h.point.clone()).z.toFixed(3) : null; });
  return out;
}
window.__hero = {hairFront, render, surface, attach, faces: HERO_FACES};
