// engine/fixtures/candidate/cand.js — C1 CHARACTER CANDIDATE turntable (driven by scripts/v2/candidate.js): ?who=cand (cast/candidates/beanie.json) or ?who=hero (cast/hero.json) under the SAME rig, light and grade, so the review compares like with like.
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
import {paintMapFails, paintCanvas, paintTexture, partPaint, DIMS, HERO_PARTS, CREW} from '../../paint5.js';
import {attachCandidateHead} from '../../cand5.js';
import {hiddenSamples} from '../../hatfit5.js';
import {robloxMapAllowed} from '../../roblox.js';
import {faceItems6} from '../../../avatar-style/faces6.js';
import {setFace6} from '../../../avatar-style/faces6.js';
import {preloadHeroHair, HAIR_GLB} from '../../../avatar-style/herohead.js';

const HEAD_CENTRE = .58;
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
const WHO = q.get('who') === 'hero' ? 'hero' : 'cand', fetchJson = async p => { try { const r = await fetch(new URL(p, base) + '?v=' + (q.get('v') ?? '')); return r.ok ? r.json() : null; } catch { return null; } };
let cast, rep = null, colour = await fetchJson('review/candidates/colour.json');   // colour.json: calibrated paint + the exposure both figures are shown under
if (WHO === 'hero') { await preloadHeroHair(new URL(HAIR_GLB, base).href); cast = (await fetchJson('cast/hero-bucket.json')).HERO; }
else { cast = (await fetchJson('cast/candidates/beanie.json')).CAND; if (colour?.material) cast = {...cast, paintSpec: {...cast.paintSpec, ...colour.material.paint}, skin: colour.material.skin ?? cast.skin}; }
const hero = buildActor({...cast, faceStyle: 'v6', face: cast.face ?? 'neutral'}, WHO);
applyPoseSample(hero, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0});
await plastic5(T, hero.root, {hero: true}); scene.add(hero.root);
if (WHO === 'cand') rep = await attachCandidateHead(T, base, hero, cast);   // after plastic5: the Roblox maps are kept (candidate flag)
hero.root.updateMatrixWorld(true);
const kit = WHO === 'hero' ? hero.heroHead.kit : hero.candKit.kit, C = kit.getWorldPosition(new T.Vector3());   // head centre (world)
if (q.get('hide')) { const re = new RegExp(q.get('hide')); kit.traverse(o => { if (o.isMesh && re.test(o.name)) o.visible = false; }); }   // debug: ?hide=<mesh name regex>

const composer = new EffectComposer(renderer), rp = new RenderPass(scene, camera), ao = new GTAOPass(scene, camera, 512, 512);
ao.updateGtaoMaterial({radius: .35, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 16}); ao.updatePdMaterial({lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16}); ao.blendIntensity = .75;
// the look5 grade (engine/lookv3.js AgX + LOOK5.agxLook), exposure as the golden stills
const grade = new ShaderPass({uniforms: {tDiffuse: {value: null}, uExp: {value: Number(q.get('exp') ?? colour?.exp ?? 1.1)}, uAgxPunch: {value: 0}, uAgxLook: {value: new T.Vector3(LOOK5.agxLook.gain, LOOK5.agxLook.power, LOOK5.agxLook.sat)}},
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
  if (face) setFace6(hero, face); place(mode, angle, px); hero.heroHead?.update(Number(q.get('t') ?? 0)); composer.render(); return renderer.domElement.toDataURL('image/png');
}
function surface() {
  const bad = [], seen = new Set(), paints = [], R = LOOK5.plastic.roughnessRange; let n = 0, meshes = 0;
  hero.root.traverse(o => { if (!o.isMesh || o.name === 'face_decal') return; meshes++;
    for (const m of [].concat(o.material)) { if (!m || seen.has(m)) continue; seen.add(m); n++; const f = [], maps = MAP_SLOTS.filter(k => m[k] && !(k === 'map' && m.map.userData?.paint) && !robloxMapAllowed(m, k, {hero: true}));
      if (m.map?.userData?.paint) { const r = paintMapFails(m.map); paints.push({mesh: o.name, colours: r.colours, noise: r.noise}); for (const x of r.fails) f.push('paint: ' + x); }   // H1d: paint rule on the real pixels
      if (maps.length) f.push('maps: ' + maps.join(', ')); if (m.vertexColors) f.push('vertexColors'); if (o.geometry?.attributes?.color) f.push('colour attribute');
      if (m.roughness < R[0] - 1e-6 || m.roughness > R[1] + 1e-6) f.push('roughness ' + m.roughness); if (m.metalness) f.push('metalness ' + m.metalness); if ((m.clearcoat ?? 0) > 0) f.push('clearcoat'); if ((m.specularIntensity ?? 1) > LOOK5.plastic.specularIntensity + 1e-6) f.push('specular ' + m.specularIntensity);
      if (m.userData?.roblox && WHO === 'hero') f.push('roblox item on the hero (D7)'); if (f.length) bad.push({mesh: o.name || o.parent?.name || '?', material: m.name || m.type, fails: f}); } });
  return {materials: n, meshes, bad, paints};
}
// attachment audit: every body-kit mesh must touch its host (distance between boxes in the R6 part's frame, studs): the part's full limb / torso box, except
// pocket details (host = the pocket panel) and cargo pockets / folds (host = the pants shell). Gate: ≤ .02.
function attach() {
  const out = [], BOX = {torso: [2, 2, 1], leftArm: [1, 2, 1], rightArm: [1, 2, 1], leftLeg: [1, 2, 1], rightLeg: [1, 2, 1]};
  for (const k of Object.keys(BOX)) { const part = hero.parts[k]; part.updateMatrixWorld(true); const inv = part.matrixWorld.clone().invert(), box = o => { o.geometry.computeBoundingBox(); return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv); };
    const full = new T.Box3(new T.Vector3(...BOX[k].map(v => -v / 2)), new T.Vector3(...BOX[k].map(v => v / 2))), find = n => { let f = null; part.traverse(o => { if (o.name === n) f = o; }); return f; };
    const pants = find('pants'), pocket = find('pocket');
    part.traverse(o => { if (!o.isMesh || o === part || !/^(hood|pocket|hoodie_hem|cuff|collar|pants|cargo|fold|sneaker|string|aglet)/.test(o.name)) return;
      const host = /^(cargo|fold)/.test(o.name) && pants ? box(pants) : /^pocket_/.test(o.name) && pocket ? box(pocket) : /^aglet/.test(o.name) ? box(o.parent.children[0]) : full, b = box(o);
      const gap = Math.max(0, host.min.x - b.max.x, b.min.x - host.max.x, host.min.y - b.max.y, b.min.y - host.max.y, host.min.z - b.max.z, b.min.z - host.max.z);
      out.push({part: k, mesh: o.name, gap: +gap.toFixed(3)}); }); }
  return {meshes: out.length, worst: out.length ? Math.max(...out.map(o => o.gap)) : 0, gaps: out.filter(o => o.gap > .02)};
}
// ---- C1: colour calibration + anchors (scripts/v2/candidate.js) ----------------------------------------------------------------------
// repaint the clothing atlases from a spec (paint5 'crew') without touching geometry; skin recolours the head block (+ hands via the spec)
function setSpec(spec) { const P = {...CREW, ...spec}; hero.root.traverse(o => { const part = HERO_PARTS[o.name]; if (!part || !o.isMesh) return; const m = o.material; m.map?.dispose?.(); m.map = paintTexture(T, paintCanvas(partPaint(part, P), DIMS[part])); m.needsUpdate = true; }); }
function setSkin(hex) { for (const m of [].concat(hero.parts.head.material)) m.color.set(hex); }
// 3D → pixel anchors on the lit front of the current view (render() first): part-local (x, y, z) on the +Z face
const ANCH = {sweater: ['torso', .45, .3, .5], trim: ['torso', 0, .915, .5], cuff: ['rightArm', 0, -.55, .5], skin: ['rightArm', 0, -.82, .5], pants: ['leftLeg', 0, .3, .5], shoe: ['leftLeg', 0, -.775, .5], sole: ['leftLeg', 0, -.95, .5]};
function anchors(px) { const out = {}; for (const [k, [part, x, y, z]] of Object.entries(ANCH)) { const p = hero.parts[part].localToWorld(new T.Vector3(x, y, z)).project(camera); out[k] = [Math.round((p.x * .5 + .5) * px), Math.round((-p.y * .5 + .5) * px)]; }
  { const p = kit.localToWorld(new T.Vector3(-.42, -.2, .55 * Math.sqrt(1 - (.42 / .6) ** 2) + .01)).project(camera); out.head = [Math.round((p.x * .5 + .5) * px), Math.round((-p.y * .5 + .5) * px)]; } return out; }
// no eye / brow sample hidden by the hair or the hat from yaws ±60° (the decal sits on the head front: z ≈ .55 √(1 − (x/.6)²) + .008); raycast against the kit
function eyesClear(yaws = [-60, -45, -30, -15, 0, 15, 30, 45, 60]) {
  if (WHO === 'cand' && hero.candKit?.samples?.length) { const occ = [hero.candKit.hat, hero.candKit.hair].filter(Boolean), r = hiddenSamples(T, kit, hero.candKit.samples, occ); return {brow: r.brow, eye: r.eye, rays: r.rays, by: 'face pixels (engine/hatfit5.js)'}; }   // D16: the real face pixels, 15 camera directions
  const items = faceItems6('neutral', {browStyle: cast.browStyle}), occ = []; kit.traverse(o => { if (o.isMesh) occ.push(o); }); const rc = new T.Raycaster(), res = {brow: [0, 0], eye: [0, 0]}, drop = cast.faceDrop ?? 0, mats = occ.map(o => o.material);
  occ.forEach(o => { o.material = new T.MeshBasicMaterial({side: T.DoubleSide}); }); hero.root.updateMatrixWorld(true); const hw = kit.getWorldPosition(new T.Vector3());
  for (const it of items.filter(i => i.kind === 'brow' || i.kind === 'eye')) { const [a, b] = it.line, k = it.kind;
    for (let i = 0; i <= 8; i++) { const x = (a[0] + (b[0] - a[0]) * i / 8) * 1.2, y = (a[1] + (b[1] - a[1]) * i / 8) * 1.2 - drop, z = .55 * Math.sqrt(Math.max(0, 1 - (x / .6) ** 2)) + .008, P = kit.localToWorld(new T.Vector3(x, y, z));
      for (const yaw of yaws) { const A = yaw * Math.PI / 180, cam = new T.Vector3(hw.x + Math.sin(A) * 6.4, P.y + .2, hw.z + Math.cos(A) * 6.4), d = P.clone().sub(cam), L = d.length(); rc.set(cam, d.normalize()); rc.far = L - .01; res[k][1]++; if (rc.intersectObjects(occ, true).length) res[k][0]++; } } }
  occ.forEach((o, i) => { o.material = mats[i]; }); return res;
}
function info() { const B2 = new T.Box3().setFromObject(hero.root); return {who: WHO, height: +(B2.max.y - B2.min.y).toFixed(2), rep, colour: colour ? true : false}; }
function setExp(v) { grade.uniforms.uExp.value = v; }
window.__hero = {setExp, render, surface, attach, faces: HERO_FACES, setSpec, setSkin, anchors, eyesClear, info, who: WHO, kit, T, hero};
