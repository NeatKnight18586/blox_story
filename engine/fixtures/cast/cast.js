// engine/fixtures/cast/cast.js — SEA-ROPE cast fixture (driven by scripts/v2/cast-shard.js): one R6 character (a cast entry) or one catalog item on an R6, lit like the character turntable
// (soft sky + sun key, look5 AgX), the Face Pack as the face set (?pack=0 = the drawn classic faces). window.__cast:
//   await show({entry, name})   build + place the actor (cast entry: preset, hair, hat, extras, shirt, pants, paint, hatFit); returns the build report
//   png(view, angle, px, w?, h?)   view 'body' | 'torso' (waist up) | 'head' → PNG data URL (angle = yaw deg: 0 front, 45 three-quarter)
//   audit() the character-surface audit + face visibility; satStats() the figure saturation on flat grey
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {GRADE_GLSL} from '../../lookv3.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6} from '../../../avatar-style/faces6.js';
import {LOOK5, MAP_SLOTS} from '../../look5.js';
import {paintMapFails} from '../../paint5.js';
import {robloxMapAllowed, loadItem} from '../../roblox.js';
import {buildCastActor, auditCast} from '../../cast5.js';
import {buildStoreCastActor, weaponsAtRest, r6Gaps} from '../../store6.js';
import {captainPose} from '../../captain6.js';
import {hiddenSamples} from '../../hatfit5.js';

const base = new URL('../../../', import.meta.url), q = new URLSearchParams(location.search);
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, .1, 100), pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .4;
const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256; { const g = sky.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#6fa6e8'); gr.addColorStop(.6, '#a9cdf2'); gr.addColorStop(1, '#dfe9f3'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); }
const skyT = new T.CanvasTexture(sky); skyT.colorSpace = T.SRGBColorSpace; scene.background = skyT; scene.add(new T.HemisphereLight('#e4f0ff', '#c4b2a3', 1.4));
const sun = new T.DirectionalLight('#fff3e2', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -.0004; sun.shadow.normalBias = .01; scene.add(sun, sun.target);
const floor = new T.Mesh(new T.CircleGeometry(30, 48), new T.MeshStandardMaterial({color: '#c9c2b4', roughness: .9})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const composer = new EffectComposer(renderer), rp = new RenderPass(scene, camera), grade = new ShaderPass({uniforms: {tDiffuse: {value: null}, uExp: {value: Number(q.get('exp') ?? 1.1)}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uExp; varying vec2 vUv;\n${GRADE_GLSL}\nvoid main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * uExp; gl_FragColor = vec4(toSRGB(agxTM(c)), 1.); }`}); composer.addPass(rp); composer.addPass(grade);

setFaceSet6('classic'); setDashBrows6(true);
let FP = null; if (q.get('pack') !== '0') { try { FP = await (await import('../../facepack.js')).loadFacePack(base); } catch (e) { FP = {error: String(e)}; } }
let cur = null, rep = null;
async function show({entry, name = 'cast', strict = null, pose = null, poses = null}) {
  if (cur) { scene.remove(cur.root); cur = null; }
  // CAST-2: store6 recipes (genuine R6) through the store builder, strict by default (a missing asset throws, naming its ids: never a default body)
  const r = entry.kit === 'store6' ? await buildStoreCastActor(T, base, entry, {name, loadItem, strict: strict !== false, pack: FP}) : await buildCastActor(T, base, entry, {name, loadItem, strict: !!strict, pack: FP}); cur = r.a; rep = r.rep; applyPoseSample(cur, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0});
  if (pose && poses) rep.pose = captainPose(cur, pose, poses); scene.add(cur.root); cur.root.updateMatrixWorld(true);
  return rep;
}
function place(view, angle, w, h) {
  if (renderer.domElement.width !== w || renderer.domElement.height !== h) { renderer.setSize(w, h, false); composer.setSize(w, h); }
  const B = new T.Box3().setFromObject(cur.root), top = B.max.y, sc = cur.root.scale.y || 1, a = angle * Math.PI / 180, headY = (4.6 + .0) * sc;
  const asp = w / h; camera.aspect = asp; let tgt, d, fov = 28;
  if (view === 'head') { tgt = new T.Vector3(0, headY + .15, 0); d = 7.2; fov = 28; } else if (view === 'torso') { tgt = new T.Vector3(0, headY - 1.5 * sc, 0); d = 17; fov = 28; } else { tgt = new T.Vector3(0, top / 2 + .05, 0); d = Math.max(top * 2.9, 17) * (asp < .7 ? 1.12 : 1); fov = 28; }
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(tgt.x + Math.sin(a) * d, tgt.y + (view === 'body' ? .5 : .2), tgt.z + Math.cos(a) * d); camera.lookAt(tgt); camera.updateMatrixWorld();
  const k = new T.Vector3(-3.2, 6, 4.6).applyAxisAngle(new T.Vector3(0, 1, 0), a); sun.position.copy(tgt).add(k.multiplyScalar(2.4)); sun.target.position.copy(tgt); sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 9, bottom: -9, near: .5, far: 60}); sun.shadow.camera.updateProjectionMatrix();
}
function png(view = 'body', angle = 0, w = 480, h = 640) { place(view, angle, w, h); composer.render(); return renderer.domElement.toDataURL('image/png'); }
function audit() { return {...auditCast(T, cur, rep), weaponsRest: weaponsAtRest(T, cur), r6: rep?.r6 ?? null, assets: rep?.assets ?? null, pack: FP ? {loaded: FP.loaded ?? 0, missing: FP.missing ?? [], error: FP.error ?? null} : null}; }
// colour stats of the lit figure on a flat grey: saturation p98 / mean over the figure pixels, the share of strongly coloured pixels (the hero must be the most saturated figure, D14)
function satStats(w = 360, h = 640) {
  const bg = new T.Color('#7a7a7a'), old = [scene.background, floor.visible]; scene.background = bg; floor.visible = false; place('body', 0, w, h); composer.render();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(renderer.domElement, 0, 0); const d = g.getImageData(0, 0, w, h).data;
  const b = bg.clone().convertLinearToSRGB(), bgc = [Math.round(b.r * 255), Math.round(b.g * 255), Math.round(b.b * 255)], S = []; let strong = 0;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], bb = d[i + 2]; if (Math.abs(r - bgc[0]) + Math.abs(gg - bgc[1]) + Math.abs(bb - bgc[2]) < 18) continue; const mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb); if (mx < 40) continue; const s = (mx - mn) / mx; S.push(s); if (s > .5) strong++; }
  scene.background = old[0]; floor.visible = old[1]; S.sort((x, y) => x - y); return {pixels: S.length, p98: +(S[Math.floor(S.length * .98)] ?? 0).toFixed(3), mean: +(S.reduce((x, y) => x + y, 0) / (S.length || 1)).toFixed(3), strongShare: +(strong / (S.length || 1)).toFixed(4)};
}
window.__cast = {show, png, audit, satStats, T};
