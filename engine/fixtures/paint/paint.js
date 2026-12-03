// engine/fixtures/paint/paint.js — H1d review fixture: the painted Casual hero (cast/hero-casual.json) turned to any yaw, same plastic + paint path as the golden set.
import * as T from 'three';
import {buildActor} from '../../actors.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6} from '../../../avatar-style/faces6.js';
import {LOOK5, plastic5} from '../../look5.js';
import {paintActor, paintJudge, CASUAL} from '../../paint5.js';
import {MAP_SLOTS} from '../../look5.js';

const base = new URL('../../../', import.meta.url), q = new URLSearchParams(location.search);
const heroCast = (await (await fetch(new URL('cast/hero-casual.json', base))).json()).HERO;
setFaceSet6('classic');
const hero = buildActor({...heroCast, faceStyle: 'v6', face: 'smile'}, 'hero');
applyPoseSample(hero, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0});
const info = await plastic5(T, hero.root, {hero: true}); Object.assign(info, paintActor(T, hero.root, null, CASUAL));
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
const scene = new T.Scene(); scene.background = new T.Color('#b9c6e4');
scene.add(new T.HemisphereLight('#ffffff', '#c4cde6', 1.6)); const sun = new T.DirectionalLight('#fff4e6', 2.2); sun.position.set(-6, 12, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -8, right: 8, top: 8, bottom: -8}); scene.add(sun);
const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({color: '#aebbdc', roughness: 1})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
scene.add(hero.root); const box = new T.Box3().setFromObject(hero.root), H = box.max.y - box.min.y, camera = new T.PerspectiveCamera(28, 1, .1, 200);
function render(yawDeg, w, h) {
  renderer.setSize(w, h, false); hero.root.rotation.y = yawDeg * Math.PI / 180; camera.aspect = w / h; const d = H * 1.5 / Math.tan(camera.fov * Math.PI / 360) * .62; camera.position.set(0, box.min.y + H * .52, d); camera.lookAt(0, box.min.y + H * .5, 0); camera.updateProjectionMatrix();
  renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png');
}
function audit() {   // the same paint rule as the golden surface gate
  const out = []; hero.root.traverse(o => { if (!o.isMesh || o.name === 'face_decal') return; const m = o.material; if (!m?.map?.userData?.paint) { if (MAP_SLOTS.some(k => m?.[k])) out.push({mesh: o.name, fails: ['non-paint map']}); return; }
    const im = m.map.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0);
    out.push({mesh: o.name, size: [c.width, c.height], roughness: m.roughness, specular: m.specularIntensity, ...paintJudge(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height)}); });
  return out;
}
window.__paint = {render, audit, stats: {...info, height: +H.toFixed(2)}};
