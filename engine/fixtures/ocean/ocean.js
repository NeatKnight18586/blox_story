// engine/fixtures/ocean/ocean.js — SEA-1 OCEAN KIT lookdev (parts/ocean.js on a placeholder box fleet; code = glue, shots.json = data). SEA-1b: top-down
// shots, a box hull dropping into the calm zone, a tentacle stand-in with drip rings, a splash during the dive's top-down hold; every frame stateless.
// window.__ocean = {shots, stats, render(i, w, h) → ms, png(i, w, h), cam(i), flight: {fps, frames, cam(n), png(n, w, h), state(n)}, ships(t)}
import * as T from 'three';
import {createOcean, floatPose, hullPoint, OCEAN} from '../../../parts/ocean.js';
import {spiralLayout} from '../../../parts/fleet.js';
import {halo} from '../../look4.js';
import {std} from '../../../parts/materials.js';
import {createPost} from '../../lookv3.js';
import {LOOK5, dof5} from '../../look5.js';
import {flightPath} from './flight.js';

const here = new URL('./', import.meta.url), base = new URL('../../../', import.meta.url);
const S = await (await fetch(new URL('shots.json', here))).json();
const renderer = new T.WebGLRenderer({antialias: false, preserveDrawingBuffer: true}); renderer.setPixelRatio(1);
document.body.appendChild(renderer.domElement);
const post = createPost(renderer);   // the style-lock look5 grade: AgX + agxLook, exposure 1.0, no vignette / grain (docs/STYLE_LOCK.md)
const draw = (w, h, size = null, focus = 30) => post.render(scene, camera, {w, h, exposure: 1, dofK: size ? dof5(size) : 0, focus, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true});
const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 9 / 16, .2, 6000); camera.rotation.order = 'YXZ'; scene.add(camera);
const OC = await createOcean(T, scene, renderer, S.ocean, {base}); OC.install(scene, camera);
const st = OC.state;

// placeholder box fleet: a spiral of hulls (scale + floating only; the SHIP kit is build-list item 2)
const F = S.fleet, rnd = (() => { let a = F.seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
const woods = ['#4f3a2b', '#5a4230', '#463428', '#5e4634', '#523e31'], sails = ['#d9d0bd', '#cfc6b2', '#e0d8c6', '#bfb39c'];
const mat = c => OC.patch(new T.MeshStandardMaterial({color: c, roughness: .8, metalness: 0}));
const plank = c => { const m = std('woodPlanks', c).clone(); m.envMap = null; return OC.patch(m); };
const uvScale = (g, su, sv) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; };
const ships = [];
function makeShip(at, yaw, speed = 0, L = null) {
  const sh = {at: [...at], at0: [...at], yaw, L: L ?? F.L * (.85 + .3 * rnd()), B: F.B, draft: F.draft, free: F.freeboard, speed}, g = new T.Group();
  const hull = new T.Mesh(uvScale(new T.BoxGeometry(sh.B, sh.draft + sh.free, sh.L), sh.L / 6, (sh.draft + sh.free) / 3), plank(woods[Math.floor(rnd() * woods.length)])); hull.position.y = (sh.free - sh.draft) / 2; g.add(hull);
  const bow = new T.Mesh(new T.CylinderGeometry(0, sh.B / 2, sh.B * .9, 4, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(1, (sh.draft + sh.free) / sh.B * 1.41, 1), hull.material); bow.position.set(0, hull.position.y, sh.L / 2 + sh.B * .45 - .01); g.add(bow);
  const house = new T.Mesh(new T.BoxGeometry(sh.B * .7, 2.4, sh.L * .25), mat('#8b7058')); house.position.set(0, sh.free + 1.2, -sh.L * .3); g.add(house);
  const mastH = 14 + 6 * rnd(), mast = new T.Mesh(new T.BoxGeometry(.5, mastH, .5), mat('#4d3b2c')); mast.position.set(0, sh.free + mastH / 2, sh.L * .08); g.add(mast);
  const sail = new T.Mesh(new T.BoxGeometry(sh.B * 1.1, mastH * .55, .12), mat(sails[Math.floor(rnd() * sails.length)])); sail.position.set(0, sh.free + mastH * .55, sh.L * .08 + .4); g.add(sail);
  // placeholder rigging (scale + density only; the SHIP kit replaces it): 4 shrouds + fore / back stays as thin boxes from the masthead
  const top = new T.Vector3(0, sh.free + mastH - .4, sh.L * .08), rope = mat('#2b2420');
  for (const end of [[sh.B / 2, sh.free, sh.L * .08 + 2], [-sh.B / 2, sh.free, sh.L * .08 + 2], [sh.B / 2, sh.free, sh.L * .08 - 3], [-sh.B / 2, sh.free, sh.L * .08 - 3], [0, sh.free + .6, sh.L / 2 + sh.B * .8], [0, sh.free + 1, -sh.L / 2 + .3]]) {
    const e = new T.Vector3(...end), d = e.clone().sub(top), m = new T.Mesh(new T.BoxGeometry(.09, .09, d.length()), rope); m.position.copy(top).addScaledVector(d, .5); m.lookAt(e.clone().add(g.position)); g.add(m); m.lookAt(e); }
  sh.lanterns = (F.layout ? [[lanAt[1], lanAt[2], lanAt[0]]] : [[0, sh.free + 2.8, -sh.L / 2 + .6], [sh.B / 2 - .3, sh.free + 1, sh.L * .3]]).map(p => { const box = new T.Mesh(new T.BoxGeometry(.45, .6, .45), new T.MeshBasicMaterial({color: '#ffd08a'})); OC.patch(box.material); box.position.set(...p); g.add(box);
    const h = halo([0, 0, 0], '#ffb35c', 3.2, .7); h.position.set(...p); g.add(h); return {p, box, h}; });
  sh.group = g; scene.add(g); ships.push(sh); return sh;
}
// SEA-1d: `fleet.layout` = a parts/fleet.js preset (the F1 spiral: even gaps, bows along the spiral, rope lines, one lantern per ship); else the SEA-1 spiral
const LAY = F.layout ? spiralLayout(F.layout) : null, lanAt = LAY ? LAY.params.lantern : null;
if (LAY) { Object.assign(F, {L: LAY.params.L, B: LAY.params.B, draft: LAY.params.draft, freeboard: LAY.params.freeboard}); for (const s of LAY.ships) makeShip(s.at, s.yaw, 0, LAY.params.L); }
else for (let i = 0; i < F.n; i++) { const a = i * F.da, r = F.r0 + i * F.dr; makeShip([Math.cos(a) * r, Math.sin(a) * r], (-a * 180 / Math.PI) + (rnd() - .5) * 20); }
// rope lines between neighbours: each rope = 2 thin dark boxes sagging to a midpoint, re-posed every frame from the two floating hulls (stateless)
const RP = LAY?.params.ropes, ropeMesh = LAY ? new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat(RP.color), LAY.ropes.length * 2) : null;
if (ropeMesh) { ropeMesh.frustumCulled = false; scene.add(ropeMesh); }
const _m = new T.Matrix4(), _q = new T.Quaternion(), _z = new T.Vector3(0, 0, 1);
function placeRopes() { if (!ropeMesh) return; let k = 0;
  for (const r of LAY.ropes) { const A = ships[r.a], B = ships[r.b], pa = new T.Vector3(...hullPoint({...A, yaw: A.yawNow ?? A.yaw}, A.pose, ...r.from)), pb = new T.Vector3(...hullPoint({...B, yaw: B.yawNow ?? B.yaw}, B.pose, ...r.to));
    const mid = pa.clone().add(pb).multiplyScalar(.5); mid.y -= RP.sag;
    for (const [p, q] of [[pa, mid], [mid, pb]]) { const d = q.clone().sub(p), l = d.length(); _q.setFromUnitVectors(_z, d.normalize()); _m.compose(p.clone().add(q).multiplyScalar(.5), _q, new T.Vector3(RP.thick, RP.thick, l)); ropeMesh.setMatrixAt(k++, _m); } }
  ropeMesh.instanceMatrix.needsUpdate = true; }
const drifter = F.drifter ? makeShip(F.drifter.at, F.drifter.yaw, F.drifter.speed) : null;
// SEA-1b: a box hull that drops into the calm water (`drop` shots) and a tentacle stand-in (a cylinder lifting out, `tentacle` shots); both hidden otherwise
const dropper = F.dropper ? makeShip(F.dropper.at, F.dropper.yaw, 0, F.dropper.L) : null; if (dropper) { dropper.bob = false; dropper.group.visible = false; }
const tent = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 28, 1).translate(0, -.5, 0), OC.patch(new T.MeshStandardMaterial({color: '#6b3f5e', roughness: .35, metalness: 0}))); tent.visible = false; scene.add(tent);
let drop = null, tentacle = null;
const sm5 = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// the drop as closed form (stateless): free fall from h0 until tI, then a damped plunge / bounce about the float pose; the ring events it sheds
function dropOffset(t) { const D = drop, a = t - D.tI; if (a < 0) { const tf = Math.sqrt(2 * D.h0 / 35); return D.h0 - .5 * 35 * Math.max(0, t - (D.tI - tf)) ** 2 + (a < -tf ? 0 : 0); } return -1.3 * Math.sin(4.2 * a) * Math.exp(-1.6 * a); }
function dropSplashes(sh) { const D = drop, y = sh.yaw * Math.PI / 180, fx = Math.sin(y), fz = Math.cos(y), u = sh.L / 2;
  return [{x: sh.at[0], z: sh.at[1], t0: D.tI, strength: 3.2}, {x: sh.at[0] + fx * u, z: sh.at[1] + fz * u, t0: D.tI + .04, strength: 1.8}, {x: sh.at[0] - fx * u, z: sh.at[1] - fz * u, t0: D.tI + .06, strength: 1.8},
    {x: sh.at[0], z: sh.at[1], t0: D.tI + .75, strength: .9}]; }
// drips falling off the rising cylinder: hashed angles + times after tS (pure in t)
const h1 = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
function tentSplashes() { const C = tentacle, out = [{x: C.at[0], z: C.at[1], t0: C.tS, strength: 1.8}];
  for (let k = 0; k < 40; k++) { const tk = C.tS + .25 + k * .11 + h1(k) * .08, a = h1(k + .5) * Math.PI * 2, r = C.r + .2 + h1(k + .25) * 1.4; out.push({x: C.at[0] + Math.cos(a) * r, z: C.at[1] + Math.sin(a) * r, t0: tk, strength: .28 + .3 * h1(k + .75)}); }
  return out; }
function setDrama(s, t) { drop = s?.drop ?? null; tentacle = s?.tentacle ?? null; OC.clearSplashes();
  for (const e of s?.splashes ?? []) OC.splash(e.at[0], e.at[1], e.strength ?? 1, e.t0 ?? 0);
  if (dropper) { dropper.group.visible = !!drop; }
  tent.visible = !!tentacle;
  if (tentacle) { const C = tentacle, top = Math.max(0, C.v * (t - C.tS)), lean = .25 * sm5((t - C.tS) / 2); tent.scale.set(C.r, Math.max(top, .01) + 6, C.r); tent.position.set(C.at[0], st.level + top, C.at[1]); tent.rotation.set(lean, 0, lean * .5); tentSplashes().forEach(e => OC.splash(e.x, e.z, e.strength, e.t0)); }
}
OC.setShips(ships);
const E = new T.Euler(0, 0, 0, 'YXZ');
function placeShips(t) {
  const lan = [], cp0 = camera.position; st.centre = [Math.round(cp0.x / 2) * 2, Math.round(cp0.z / 2) * 2];   // SEA-1d stateless: the poses read heightAt with THIS frame's centre (OC.update's snap)
  for (const sh of ships) {
    if (sh.speed) { const y = sh.yaw * Math.PI / 180; sh.at = [sh.at0[0] + Math.sin(y) * sh.speed * t, sh.at0[1] + Math.cos(y) * sh.speed * t]; }
    if (st.swirl?.strength > 0) { const [vx, vz] = st.swirlAt(sh.at0[0], sh.at0[1]), r = Math.hypot(sh.at0[0] - st.swirl.at[0], sh.at0[1] - st.swirl.at[1]), w = Math.hypot(vx, vz) / Math.max(r, 1), a0 = Math.atan2(sh.at0[1] - st.swirl.at[1], sh.at0[0] - st.swirl.at[0]), a = a0 + w * (t - (st.swirl.t0 ?? 0));
      if (!sh.speed) { sh.at = [st.swirl.at[0] + Math.cos(a) * r, st.swirl.at[1] + Math.sin(a) * r]; sh.yawNow = sh.yaw - (a - a0) * 180 / Math.PI; } }
    else { if (!sh.speed) sh.at = [...sh.at0]; sh.yawNow = sh.yaw; }
    if (sh === dropper && !drop) continue;
    const s2 = {...sh, yaw: sh.yawNow ?? sh.yaw}, p = floatPose(st, s2, t);
    if (sh === dropper) p.y += dropOffset(t);
    sh.pose = p; sh.group.position.set(sh.at[0], p.y, sh.at[1]); E.set(-p.pitch, s2.yaw * Math.PI / 180, p.roll, 'YXZ');
    // hull-local axes: +z forward (u), +x port (v); pitch bow-up = rotation about x (negative), roll port-up = about z
    sh.group.rotation.copy(E);
    for (const l of sh.lanterns) { const w = l.box.getWorldPosition(new T.Vector3()); lan.push({p: w.toArray(), color: '#ffb766', I: 1}); }
  }
  placeRopes();
  OC.setShips(ships.filter(s => s !== dropper || (drop && t >= drop.tI)));
  if (drop && dropper && t >= drop.tI) dropSplashes(dropper).forEach(e => OC.splash(e.x, e.z, e.strength, e.t0));
  const cp = camera.position; lan.sort((a, b) => Math.hypot(a.p[0] - cp.x, a.p[2] - cp.z) - Math.hypot(b.p[0] - cp.x, b.p[2] - cp.z)); OC.setLanterns(lan);
  scene.updateMatrixWorld(true);
}
const lightNow = {name: null};
async function useLight(name, fog = null) { const key = name + JSON.stringify(fog); if (lightNow.name !== key) { await OC.setLight(fog ? {...OCEAN.lights[name], base: name, fog: {...OCEAN.lights[name].fog, ...fog}} : name); lightNow.name = key; }
  const night = name === 'night'; for (const sh of ships) for (const l of sh.lanterns) { l.h.material.opacity = night ? .95 : name === 'dusk' ? .6 : .25; l.box.material.color.set(night ? '#ffe0a8' : '#e8c48a'); } }
function aimCam(pos, target, fov, up = null) { camera.position.set(...pos); camera.fov = fov; if (up) camera.up.set(...up); else camera.up.set(0, 1, 0); camera.lookAt(...target); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); }
function setPitchYaw(pos, pitch, yaw, fov) { camera.position.set(...pos); camera.fov = fov; camera.rotation.set(pitch * Math.PI / 180, yaw * Math.PI / 180, 0, 'YXZ'); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); }
// a still: light, swirl, time, camera
async function stage(i) {
  const s = S.shots[i]; await useLight(s.light, s.fog); OC.setSwirl(s.swirl ? {at: [0, 0], radius: 90, t0: 0, ...s.swirl} : null); const t = s.t; OC.state.t = t;
  setDrama(s, t); placeShips(t);
  if (s.ship != null) { const sh = ships[s.ship], s2 = {...sh, yaw: sh.yawNow ?? sh.yaw}, c = hullPoint(s2, sh.pose, ...s.camLocal), a = hullPoint(s2, sh.pose, ...s.aimLocal);
    c[1] = Math.max(c[1], st.heightAt(c[0], c[2], t) + .45); aimCam(c, a, s.fov); }
  else if (s.surface) { const [x, z] = s.surface; setPitchYaw([x, st.heightAt(x, z, t) + (s.surfaceOffset ?? 0), z], s.pitch, s.yaw, s.fov); }
  else if (s.pyaw) setPitchYaw(s.pyaw[0], s.pyaw[1], s.pyaw[2], s.fov);
  else aimCam(s.pos, s.target, s.fov, s.topDown ? [0, 0, -1] : null);
  setDrama(s, t); placeShips(t); OC.update(t, camera); return t;
}
const size = (w, h) => { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
const FL = S.flight, FLO = (await import('../../../parts/ocean.js')).oceanState({...S.ocean, swirl: {at: [0, 0], radius: 90, t0: 0, ...FL.swirl}}), flightCam = flightPath(FL, FLO);   // the dive rides the same sea
async function stageFlight(n) { await useLight(FL.light, FL.fog); OC.setSwirl({at: [0, 0], radius: 90, t0: 0, ...FL.swirl}); const t = FL.t0 + n / FL.fps, c = flightCam(n); OC.state.t = t;
  setPitchYaw(c.p, c.pitch, FL.yaw, 60); setDrama({splashes: FL.splashes}, t); placeShips(t); const cs = OC.update(t, camera); return {t, cam: c, ...cs}; }
const shot = () => renderer.domElement.toDataURL('image/png');
// open water only (the flat-area rule's water-detail check): the same shot with every hull, lantern, prop and their water marks removed
function waterOnly() { for (const sh of ships) sh.group.visible = false; if (ropeMesh) ropeMesh.visible = false; tent.visible = false; OC.setShips([]); OC.setLanterns([]); OC.clearSplashes(); OC.spray.visible = false; OC.update(OC.state.t, camera); }
function restoreShips() { for (const sh of ships) sh.group.visible = sh !== dropper; if (ropeMesh) ropeMesh.visible = true; OC.spray.visible = true; }
window.__ocean = {
  shots: S.shots, flight: {fps: FL.fps, frames: Math.round(FL.seconds * FL.fps), cam: n => flightCam(n), async png(n, w, h) { size(w, h); const s = await stageFlight(n); draw(w, h); return {png: shot(), ...s}; }},
  stats: {triangles: OC.triangles(), ships: ships.length, ropes: LAY?.ropes.length ?? 0, skyFallback: st.skyFallback, fft: st.fft ? {n: st.fft.n, frames: st.fft.frames, seed: st.fft.seed} : null, fftFallback: st.fftFallback ?? null},
  async render(i, w, h) { size(w, h); await stage(i); const t0 = performance.now(); draw(w, h, S.shots[i].size, S.shots[i].focus); renderer.getContext().readPixels(0, 0, 1, 1, renderer.getContext().RGBA, renderer.getContext().UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t0; },
  async png(i, w, h, {water = false} = {}) { size(w, h); await stage(i); if (water) waterOnly(); draw(w, h, S.shots[i].size, S.shots[i].focus);
    const r = {png: shot(), cam: {p: camera.position.toArray(), fwd: camera.getWorldDirection(new T.Vector3()).toArray(), fov: camera.fov, under: OC.cam()}, fallback: st.skyFallback}; if (water) restoreShips(); return r; },
  float(t) { placeShips(t); return ships.map(s => ({at: s.at, y: s.pose.y, pitch: s.pose.pitch, roll: s.pose.roll})); },
  OC, camera, scene, renderer, ready: true,
};
