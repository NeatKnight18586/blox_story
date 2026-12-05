// engine/fixtures/fleet/fleet.js — SHIP-1b FLEET KIT lookdev (farm job `fleet`; code = glue, shots.json = data). The 3 owner-picked Roblox ships UNTOUCHED
// (geometry + colours + maps exactly as digested from the farm cache, D6) at one uniform scale each (scripts/v2/fleet-prep.js → items/<id>.ship.json),
// on the parts/shipkit.js side-by-side spiral, floating on parts/ocean.js (floatPose + a varied bob), full model only for the ships nearest the camera
// (LOD = the same merged geometry, vertex-clustered), ADDED objects only (lanterns, rope lines, washing lines, net hammocks, flags, R6 placeholders).
// window.__fleet = {shots, stats, render(i, w, h) → ms, png(i, w, h), flight: {fps, frames, png(n, w, h)}, float(t), ready}
import * as T from 'three';
import {createOcean, floatPose, OCEAN} from '../../../parts/ocean.js';
import {FLEET} from '../../../parts/fleet.js';
import {SHIPKIT, shipFleet, hullFrame, clusterDecimate, lodNear, bobAt, FLAGS} from '../../../parts/shipkit.js';
import {loadItem, robloxTexture} from '../../roblox.js';
import {halo} from '../../look4.js';
import {createPost} from '../../lookv3.js';
import {LOOK5, dof5} from '../../look5.js';

const here = new URL('./', import.meta.url), base = new URL('../../../', import.meta.url);
const S = await (await fetch(new URL('shots.json', here))).json();
const renderer = new T.WebGLRenderer({antialias: false, preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.info.autoReset = false;
document.body.appendChild(renderer.domElement);
const post = createPost(renderer);   // the style-lock look5 grade (docs/STYLE_LOCK.md)
const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 9 / 16, .2, 8000); camera.rotation.order = 'YXZ'; scene.add(camera);
const draw = (w, h, size = null, focus = 30) => post.render(scene, camera, {w, h, exposure: 1, dofK: size ? dof5(size) : 0, focus, bloom: .5, tone: LOOK5.tone, agxLook: LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true});
const OC = await createOcean(T, scene, renderer, S.ocean, {base}); OC.install(scene, camera);
const st = OC.state, errors = [];

// ---- the 3 models: geometry in the hull frame (x port, y up from the waterline, z bow) × the uniform scale, merged by material; LOD = clustered copy
const mats = new Map();
function matFor(id, m) {
  const map = robloxTexture(T, base, m.tex), key = [id, map?.userData.src ?? '', m.color?.join(','), m.vrgb ? 'v' : '', m.neon ? 'n' : '', m.glass ? 'g' : '', m.transparency ?? 0].join('|');
  if (!mats.has(key)) { const tint = map ? (m.tint ?? [1, 1, 1]) : m.vrgb ? [1, 1, 1] : (m.color ?? [.6, .6, .6]), op = m.glass ? .45 : 1 - (m.transparency ?? 0);
    const mat = new T.MeshStandardMaterial({color: new T.Color().setRGB(...tint, T.SRGBColorSpace), map, vertexColors: !!m.vrgb, roughness: .7, metalness: 0, transparent: op < 1, opacity: op, alphaTest: map ? .3 : 0, side: T.DoubleSide});
    if (m.neon) { mat.emissive = new T.Color(1, 1, 1); mat.emissiveIntensity = .6; }
    mat.name = 'roblox-prop:' + id; mat.userData.roblox = {role: 'prop', id}; OC.patch(mat); mats.set(key, {mat, key}); }
  return mats.get(key);
}
function partGeo(m) {
  let g;
  if (m.prim) { const {shape, size, cf} = m.prim; const lr = m.prim.lowRes; g = shape === 0 ? new T.SphereGeometry(.5, lr ? 6 : 12, lr ? 4 : 8) : shape === 2 ? new T.CylinderGeometry(.5, .5, 1, lr ? 6 : 12).rotateZ(Math.PI / 2) : new T.BoxGeometry(1, 1, 1);
    if (shape === 'wedge') { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) < 0) p.setZ(i, .5); g.computeVertexNormals(); }
    g.scale(...size.map((v, i) => Math.max(.02, Math.abs(v * (m.prim.scale?.[i] ?? 1)))));   // round 1: a 0-size side = a singular normal matrix = NaN normals (black blocks through the bloom) const r = cf.rot; g.applyMatrix4(new T.Matrix4().set(r[0], r[1], r[2], cf.pos[0], r[3], r[4], r[5], cf.pos[1], r[6], r[7], r[8], cf.pos[2], 0, 0, 0, 1));
    if (!g.index) g.setIndex(Array.from({length: g.attributes.position.count}, (_, i) => i)); if (!g.attributes.color) g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); }
  else { g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(m.pos), 3)); if (m.nrm) g.setAttribute('normal', new T.BufferAttribute(new Float32Array(m.nrm), 3));
    if (m.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(m.uv), 2));
    if (m.vrgb) { const c = new Float32Array(m.vrgb.length), C = new T.Color(); for (let i = 0; i < c.length; i += 3) { C.setRGB(m.vrgb[i], m.vrgb[i + 1], m.vrgb[i + 2], T.SRGBColorSpace); c[i] = C.r; c[i + 1] = C.g; c[i + 2] = C.b; } g.setAttribute('color', new T.BufferAttribute(c, 3)); }
    g.setIndex(m.idx ?? Array.from({length: m.pos.length / 3}, (_, i) => i)); if (!m.nrm) g.computeVertexNormals(); }
  return g;
}
// concatenate indexed geometries (position, normal, uv, color always present: missing uv → 0, missing color → white)
function merge(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3).fill(1), I = new Uint32Array(ni); let v = 0, i = 0;
  for (const g of list) { const n = g.attributes.position.count; P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, v * 2); if (g.attributes.color) C.set(g.attributes.color.array, v * 3);
    const ix = g.index.array; for (let k = 0; k < ix.length; k++) I[i + k] = ix[k] + v; v += n; i += ix.length; }
  // round 1: no NaN may reach the shader (one NaN pixel spreads through the bloom mips as a black block): bad positions → 0 + their triangles dropped, bad normals → up
  const badV = new Uint8Array(nv); for (let k = 0; k < nv; k++) { if (!(isFinite(P[k * 3]) && isFinite(P[k * 3 + 1]) && isFinite(P[k * 3 + 2]))) { badV[k] = 1; P[k * 3] = P[k * 3 + 1] = P[k * 3 + 2] = 0; }
    const nx = N[k * 3], ny = N[k * 3 + 1], nz = N[k * 3 + 2], l = Math.hypot(nx, ny, nz); if (!(l > 1e-6) || !isFinite(l)) { N[k * 3] = 0; N[k * 3 + 1] = 1; N[k * 3 + 2] = 0; } else { N[k * 3] /= l; N[k * 3 + 1] /= l; N[k * 3 + 2] /= l; }
    for (let q = 0; q < 2; q++) if (!isFinite(U[k * 2 + q])) U[k * 2 + q] = 0; for (let q = 0; q < 3; q++) if (!isFinite(C[k * 3 + q])) C[k * 3 + q] = 1; }
  let w = 0; for (let k = 0; k < ni; k += 3) { if (badV[I[k]] || badV[I[k + 1]] || badV[I[k + 2]]) continue; I[w++] = I[k]; I[w++] = I[k + 1]; I[w++] = I[k + 2]; }
  merge.dropped = (merge.dropped ?? 0) + (ni - w) / 3; merge.badNormals = (merge.badNormals ?? 0);
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(P, 3)); out.setAttribute('normal', new T.BufferAttribute(N, 3)); out.setAttribute('uv', new T.BufferAttribute(U, 2)); out.setAttribute('color', new T.BufferAttribute(C, 3)); out.setIndex(new T.BufferAttribute(I.subarray(0, w), 1)); return out;
}
function lodOf(g, cell) {
  const D = clusterDecimate(g.attributes.position.array, g.index.array, cell), out = new T.BufferGeometry();
  for (const [name, k] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const src = g.attributes[name].array, a = new Float32Array(D.keep.length * k); D.keep.forEach((v, j) => { for (let q = 0; q < k; q++) a[j * k + q] = src[v * k + q]; }); out.setAttribute(name, new T.BufferAttribute(a, k)); }
  out.setIndex(D.idx); return out;
}
const models = [];
for (const S0 of SHIPKIT.models) {
  const item = await loadItem(base, S0.id), prep = await (await fetch(new URL(`assets/roblox/items/${S0.id}.ship.json`, base))).json();
  const F = hullFrame(prep.m, prep.k), M = new T.Matrix4().set(...F[0], ...F[1], ...F[2], 0, 0, 0, 1), groups = new Map();
  // round 2 LOD (owner): per PART, never below ~10 % of the triangles. Long parts (≥ 6 % of the deck: hull strakes, masts, yards, sails) stay whole, so the
  // far ship keeps its hull colour + mast / sail silhouette; small parts are vertex-clustered on a fine grid (deck / lodCells); round shapes drop resolution
  const keepSet = prep.keep ? new Set(prep.keep) : null, Ldeck = prep.m.deck * prep.k, longPart = .06 * Ldeck;
  item.meshes.forEach((m, mi) => { if (keepSet && !keepSet.has(mi)) return; const g = partGeo(m); g.applyMatrix4(M); g.computeBoundingBox(); const sz = g.boundingBox.getSize(new T.Vector3());
    const low = m.prim && (m.prim.shape === 0 || m.prim.shape === 2) ? (() => { const q = partGeo({...m, prim: {...m.prim, lowRes: true}}); q.applyMatrix4(M); return q; })() : g;
    const {mat, key} = matFor(S0.id, m); if (!groups.has(key)) groups.set(key, {mat, list: [], long: [], small: []}); const G = groups.get(key); G.list.push(g); (Math.max(sz.x, sz.y, sz.z) >= longPart ? G.long : G.small).push(low); });
  const full = new T.Group(), lod = new T.Group(); let trisFull = 0, trisLod = 0, cell = Ldeck / (S.lodCells ?? 110);
  const build = c => { const out = []; let n = 0; for (const G of groups.values()) { const parts = [...G.long]; if (G.small.length) { const sm = merge(G.small); parts.push(lodOf(sm, c)); }
    const l = merge(parts.filter(q => q.index.count)); n += l.index.count / 3; out.push([G.mat, l]); } return {out, n}; };
  for (const G of groups.values()) { const g = merge(G.list); trisFull += g.index.count / 3; const a = new T.Mesh(g, G.mat); full.add(a); }
  let L0 = build(cell); while (L0.n < .1 * trisFull && cell > .05) { cell /= 1.5; L0 = build(cell); }   // the 10 % floor
  for (const [mat, l] of L0.out) lod.add(new T.Mesh(l, mat)); trisLod = L0.n;
  full.updateMatrixWorld(true);
  // the highest point (masthead: flag + top lantern) and a deck sampler (ray down from above the rail; only up-facing hits count)
  let top = new T.Vector3(0, -1e9, 0); for (const c of full.children) { const p = c.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > top.y) top.set(p.getX(i), p.getY(i), p.getZ(i)); }
  const L = prep.m.deck * prep.k, B = prep.m.deckB * prep.k, free = prep.m.freeboard * prep.k, span = prep.m.deckSpan.map(x => x * prep.k), rc = new T.Raycaster(), cache = new Map();
  const deckAt = (u, v) => { const k = u.toFixed(2) + ',' + v.toFixed(2); if (cache.has(k)) return cache.get(k);
    const z = u >= 0 ? u * span[1] : -u * span[0], x = v * B / 2; rc.set(new T.Vector3(x, free + 7, z), new T.Vector3(0, -1, 0)); rc.far = 14;
    const hit = rc.intersectObjects(full.children, false).find(h => h.face && h.face.normal.y > .5), y = hit ? hit.point.y : free; cache.set(k, {x, y, z}); return {x, y, z}; };
  models.push({id: S0.id, key: S0.key, item, prep, full, lod, trisFull, trisLod, top, deckAt, dims: {L, B, free, draft: prep.m.draft * prep.k, overallL: prep.m.overall.L * prep.k, overallB: prep.m.overall.B * prep.k}});
}

// ---- the fleet layout (same maths as fleet-prep.js), ships, added objects
const P = {...FLEET[S.layout ?? 'spiralTown'], ...(S.fleet ?? {})}, FL = shipFleet(P, models.map(m => ({L: m.dims.overallL, B: m.dims.B})));
const lanMat = OC.patch(new T.MeshBasicMaterial({color: '#ffd08a'})), poleMat = OC.patch(new T.MeshStandardMaterial({color: '#3b2c22', roughness: .8})), ropeMat = OC.patch(new T.MeshStandardMaterial({color: P.ropes.color, roughness: .9}));
const clothCols = ['#e8e4da', '#c9d3de', '#9fb0c4', '#d9cbb5', '#b7c2b0', '#e2d6cf'], netTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 6;
  for (let i = 0; i <= 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
const netMat = OC.patch(new T.MeshStandardMaterial({color: '#b49a74', map: netTex, alphaTest: .4, side: T.DoubleSide, roughness: .9}));
const box = (sx, sy, sz, mat) => new T.Mesh(new T.BoxGeometry(sx, sy, sz), mat);
function sagLine(a, b, sag, thick, mat, seg = 8) { const g = new T.Group(); let prev = a.clone();
  for (let s = 1; s <= seg; s++) { const f = s / seg, p = a.clone().lerp(b, f); p.y -= sag * 4 * f * (1 - f); const d = p.clone().sub(prev), m = box(thick, thick, d.length() + thick * .5, mat); m.position.copy(prev).addScaledVector(d, .5); m.lookAt(p); g.add(m); prev = p; }
  return g; }
function dressShip(sh, md, d) {
  const g = new T.Group(), lan = [];
  for (const l of d.lanterns) { let p;
    if (l.kind === 'mast') p = md.top.clone().add(new T.Vector3(0, 1.2, 0));
    else if (l.kind === 'high') { const q = md.deckAt(l.u, l.v); const pole = box(.35, 6, .35, poleMat); pole.position.set(q.x, q.y + 3, q.z); g.add(pole); p = new T.Vector3(q.x, q.y + 6.4, q.z); }
    else { const q = md.deckAt(l.u, Math.sign(l.v) * .88); p = new T.Vector3(q.x, q.y + 2, q.z); }
    const b = box(.7, .9, .7, lanMat); b.position.copy(p); g.add(b); const h = halo([0, 0, 0], '#ffb35c', l.kind === 'rail' ? 3.4 : 5, .7); h.position.copy(p); g.add(h); lan.push({p, box: b, h, kind: l.kind}); }
  if (d.washing) { const a = md.deckAt(d.washU[0], .7), b = md.deckAt(d.washU[1], -.7), A = new T.Vector3(a.x, a.y + 5, a.z), Bv = new T.Vector3(b.x, b.y + 5, b.z);
    for (const q of [A, Bv]) { const post = box(.3, 5, .3, poleMat); post.position.set(q.x, q.y - 2.5, q.z); g.add(post); }
    g.add(sagLine(A, Bv, .8, .12, ropeMat, 6));
    const n = 4 + (d.lanSet % 3); for (let k = 0; k < n; k++) { const f = (k + .7) / (n + .4), p = A.clone().lerp(Bv, f); p.y -= .8 * 4 * f * (1 - f) + .9;
      const c = new T.Mesh(new T.PlaneGeometry(1.4 + (k % 2) * .6, 1.6 + (k % 3) * .4), OC.patch(new T.MeshStandardMaterial({color: clothCols[(k + d.flag) % clothCols.length], side: T.DoubleSide, roughness: .95})));
      c.position.copy(p); c.lookAt(p.clone().add(new T.Vector3().subVectors(Bv, A).cross(new T.Vector3(0, 1, 0)))); g.add(c); } }
  for (let k = 0; k < d.hammocks; k++) { const u = d.hamU + k * .22, s = k % 2 ? 1 : -1, a = md.deckAt(u, s * .85), b = md.deckAt(u + .1, s * .25);
    const geo = new T.PlaneGeometry(2.4, 6, 4, 8), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 3; p.setZ(i, -1.1 * (1 - y * y)); } geo.computeVertexNormals();
    const m = new T.Mesh(geo, netMat); m.position.set((a.x + b.x) / 2, Math.max(a.y, b.y) + 2.6, (a.z + b.z) / 2); m.lookAt(new T.Vector3(b.x, m.position.y, b.z)); m.rotateX(Math.PI / 2); g.add(m); }
  { const pole = box(.25, 4, .25, poleMat); pole.position.copy(md.top).add(new T.Vector3(0, 2, 0)); g.add(pole);
    const fl = new T.Mesh(new T.PlaneGeometry(4.5, 2.8, 6, 1), OC.patch(new T.MeshStandardMaterial({color: FLAGS[d.flag], side: T.DoubleSide, roughness: .85}))), p = fl.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, .35 * Math.sin((p.getX(i) + 2.25) * 1.3 + sh.i)); fl.position.copy(md.top).add(new T.Vector3(0, 2.6, -2.25)); fl.rotation.y = Math.PI / 2; g.add(fl); }
  sh.lanterns = lan; return g;
}
// R6 placeholders (Season 1 classic block figure: legs 2, torso 2, head 1.2 studs; no labels)
const skin = ['#e3b9a2', '#c99a7c', '#8d5f45', '#f0cdb4'], shirt = ['#6e7f99', '#a6544b', '#d8d2c4', '#4f6b58', '#3e4656'], pants = ['#3c4150', '#6b5a48', '#2f3a4a'];
function r6(k) { const g = new T.Group(), m = c => OC.patch(new T.MeshStandardMaterial({color: c, roughness: .58})), S1 = m(skin[k % 4]), Sh = m(shirt[k % 5]), Pa = m(pants[k % 3]);
  for (const [x, y, sx, sy, mat] of [[-.5, 1, 1, 2, Pa], [.5, 1, 1, 2, Pa], [0, 3, 2, 2, Sh], [-1.5, 3, 1, 2, S1], [1.5, 3, 1, 2, S1]]) { const b = box(sx, sy, 1, mat); b.position.set(x, y, 0); g.add(b); }
  const h = new T.Mesh(new T.CylinderGeometry(.62, .62, 1.2, 16), S1); h.position.set(0, 4.6, 0); g.add(h); return g; }

const ships = FL.ships.map((s, i) => { const md = models[FL.models[i]], full = md.full.clone(), lod = md.lod.clone(), g = new T.Group(); g.add(full, lod);
  const sh = {i, at: s.at, yaw: s.yaw, model: FL.models[i], md, full, lod, group: g, L: md.dims.L, B: md.dims.B, draft: md.dims.draft, free: md.dims.free, speed: 0};
  g.add(dressShip(sh, md, FL.dress[i])); scene.add(g); return sh; });
const hero = ships[P.heroShip];
{ const D = hero.md; for (let k = 0; k < 10; k++) { const u = -.72 + 1.44 * k / 9, v = (k % 2 ? .3 : -.3) + (k % 3 - 1) * .08, q = D.deckAt(u, v), f = r6(k); f.position.set(q.x, q.y, q.z); f.rotation.y = (k * 1.7) % 6.28; hero.group.add(f); } }
// ropes: catenary segments, instanced, re-posed every frame from the two floating hulls (stateless)
const SEG = 8, ropeMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), ropeMat, FL.ropes.length * SEG); ropeMesh.frustumCulled = false; scene.add(ropeMesh);
const ropeEnds = FL.ropes.map(r => { const A = ships[r.a], B = ships[r.b], qa = A.md.deckAt(r.from[0], r.from[1]), qb = B.md.deckAt(r.to[0], r.to[1]); return {A, B, la: new T.Vector3(qa.x, qa.y + 1.3, qa.z), lb: new T.Vector3(qb.x, qb.y + 1.3, qb.z)}; });
const _m = new T.Matrix4(), _q = new T.Quaternion(), _z = new T.Vector3(0, 0, 1), _s = new T.Vector3();
function placeRopes() { let k = 0;
  for (const e of ropeEnds) { const a = e.A.group.localToWorld(e.la.clone()), b = e.B.group.localToWorld(e.lb.clone()), len = a.distanceTo(b), sag = P.ropes.sag + .035 * len; let prev = a;
    for (let s = 1; s <= SEG; s++) { const f = s / SEG, p = a.clone().lerp(b, f); p.y -= sag * 4 * f * (1 - f); const d = p.clone().sub(prev), l = d.length();
      _q.setFromUnitVectors(_z, d.normalize()); _m.compose(prev.clone().add(p).multiplyScalar(.5), _q, _s.set(P.ropes.thick, P.ropes.thick, l + P.ropes.thick * .4)); ropeMesh.setMatrixAt(k++, _m); prev = p; } }
  ropeMesh.instanceMatrix.needsUpdate = true; }
const E = new T.Euler(0, 0, 0, 'YXZ');
function placeShips(t, o = {}) {
  const cp = camera.position; st.centre = [Math.round(cp.x / 2) * 2, Math.round(cp.z / 2) * 2];
  const near = lodNear(ships, [cp.x, cp.y, cp.z], S.lodNear ?? SHIPKIT.lod.near, 0), lan = [];   // round 2 (owner): the 3–5 nearest always full
  OC.setHullRefl(o.hullRefl !== false); OC.setCheapRefl(!!o.cheapRefl); OC.setReach(o.reach?.[0], o.reach?.[1]);
  for (const sh of ships) { const p = floatPose(st, sh, t), b = bobAt(sh.i, t); sh.pose = {y: p.y + b.heave, pitch: p.pitch + b.pitch, roll: p.roll + b.roll}; sh.yawNow = sh.yaw;
    sh.group.position.set(sh.at[0], sh.pose.y, sh.at[1]); E.set(-sh.pose.pitch, sh.yaw * Math.PI / 180, sh.pose.roll, 'YXZ'); sh.group.rotation.copy(E);
    const f = near.has(sh.i); sh.full.visible = f; sh.lod.visible = !f; }
  scene.updateMatrixWorld(true);
  for (const sh of ships) for (const l of sh.lanterns) if (o.lanterns !== 'high' || l.kind !== 'rail') lan.push({p: l.box.getWorldPosition(new T.Vector3()).toArray(), color: '#ffb766', I: l.kind === 'rail' ? .8 : 1.1});
  lan.sort((a, b) => Math.hypot(a.p[0] - cp.x, a.p[2] - cp.z) - Math.hypot(b.p[0] - cp.x, b.p[2] - cp.z)); OC.setLanterns(lan); OC.setShips(ships);
  placeRopes(); scene.updateMatrixWorld(true); return near;
}
const fill = new T.DirectionalLight('#c3cde0', 0); scene.add(fill); scene.add(fill.target);
const FILL = {dusk: {I: 1.1, az: 68, el: 28}, night: {I: .3, az: 330, el: 40}, morning: {I: .5, az: 292, el: 30}};
const lightNow = {name: null};
async function useLight(name, fog = null) { const key = name + JSON.stringify(fog); if (lightNow.name !== key) { await OC.setLight(fog ? {...OCEAN.lights[name], base: name, fog: {...OCEAN.lights[name].fog, ...fog}} : name); lightNow.name = key; }
  { const F = FILL[name] ?? FILL.dusk, a = F.az * Math.PI / 180, e = F.el * Math.PI / 180; fill.intensity = F.I; fill.position.set(Math.sin(a) * Math.cos(e) * 500, Math.sin(e) * 500, Math.cos(a) * Math.cos(e) * 500); }
  const night = name === 'night'; for (const sh of ships) for (const l of sh.lanterns) { l.h.material.opacity = night ? .95 : name === 'dusk' ? .6 : .25; l.box.material.color.set(night ? '#ffe0a8' : '#e8c48a'); } }
function aim(pos, target, fov) { camera.position.set(...pos); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(...target); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); }
function setPitchYaw(pos, pitch, yaw, fov) { camera.position.set(...pos); camera.fov = fov; camera.rotation.set(pitch * Math.PI / 180, yaw * Math.PI / 180, 0, 'YXZ'); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); }
const W = (sh, x, y, z) => sh.group.localToWorld(new T.Vector3(x, y, z)).toArray();
const heroAcross = FL.ropes.filter(r => r.kind === 'across' && (r.a === hero.i || r.b === hero.i));
async function stage(i) {
  const s = S.shots[i]; await useLight(s.light, s.fog); OC.setSwirl(s.swirl ? {at: [0, 0], radius: 260, t0: 0, ...s.swirl} : null); const t = s.t; OC.state.t = t;
  // two passes: the camera depends on the floating hull, the LOD on the camera
  for (let pass = 0; pass < 2; pass++) {
    if (s.pyaw) setPitchYaw(s.pyaw[0], s.pyaw[1], s.pyaw[2], s.fov);
    else if (s.camLocal) aim(W(hero, ...s.camLocal), W(hero, ...s.aimLocal), s.fov);
    else if (s.deckEye) { const r = heroAcross[0], other = ships[r.a === hero.i ? r.b : r.a], side = Math.sign(hero.group.worldToLocal(other.group.position.clone()).x) || 1, q = hero.md.deckAt(s.deckEye[0], -side * .35), o2 = other.md.deckAt(s.deckEye[1], 0);
      aim(W(hero, q.x, q.y + 4.6, q.z), W(other, o2.x, o2.y + 3.5, o2.z), s.fov); }   // round 2: eye height on the real deck, across the crew to the neighbour beside
    else if (s.ropeView) { const r = heroAcross[s.ropeView[0]] ?? heroAcross[0], e = ropeEnds[FL.ropes.indexOf(r)], mine = e.A === hero ? e.la : e.lb, theirs = e.A === hero ? e.lb : e.la, other = e.A === hero ? e.B : e.A;
      // round 2 (owner): eye height on the hero's deck RAIL, outboard of the shrouds (they land on the rail), looking across the rope gap to the neighbour
      const side = Math.sign(mine.x) || 1, c = W(hero, mine.x + side * s.ropeView[1], mine.y - 1.3 + s.ropeView[2], mine.z - 3), tgt = other.group.localToWorld(theirs.clone()).toArray(); tgt[1] += 1.5; aim(c, tgt, s.fov); }
    placeShips(t, s); }
  OC.update(t, camera); return t;
}
const size = (w, h) => { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
const FLT = S.flight, sm = x => x * x * (3 - 2 * x);
function flightCam(n) { const f = n / Math.max(1, FLT.fps * FLT.seconds - 1), e = sm(f), a = FLT.from, b = FLT.to, L = (x, y) => x + (y - x) * e;
  return {p: [L(a.p[0], b.p[0]), L(a.p[1], b.p[1]), L(a.p[2], b.p[2])], pitch: L(a.pitch, b.pitch), yaw: L(a.yaw, b.yaw), t: FLT.t0 + n / FLT.fps}; }
const shot = () => renderer.domElement.toDataURL('image/png');
function tris() { return renderer.info.render.triangles; }
window.__fleet = {
  shots: S.shots,
  stats: {ships: ships.length, ropes: FL.ropes.length, turns: FL.turns, rOuter: FL.rOuter, pitch: FL.pitch, spacing: FL.spacing, models: FL.models.join(''), clashes: FL.clashes, spokes: FL.spokes,
    perModel: models.map(m => ({id: m.id, key: m.key, trisFull: m.trisFull, trisLod: m.trisLod, lodRatio: +(m.trisLod / m.trisFull).toFixed(3), materials: m.full.children.length, deck: +m.dims.L.toFixed(2), beam: +m.dims.B.toFixed(2), overallL: +m.dims.overallL.toFixed(2)})),
    droppedTris: merge.dropped ?? 0, oceanTris: OC.triangles(), fft: st.fft ? {n: st.fft.n} : null, fftFallback: st.fftFallback ?? null, skyFallback: st.skyFallback, errors},
  async render(i, w, h) { size(w, h); await stage(i); renderer.info.reset(); const t0 = performance.now(); draw(w, h, S.shots[i].size, S.shots[i].focus);
    renderer.getContext().readPixels(0, 0, 1, 1, renderer.getContext().RGBA, renderer.getContext().UNSIGNED_BYTE, new Uint8Array(4)); return {ms: performance.now() - t0, tris: tris(), calls: renderer.info.render.calls}; },
  async png(i, w, h) { size(w, h); await stage(i); renderer.info.reset(); draw(w, h, S.shots[i].size, S.shots[i].focus);
    const near = ships.filter(s => s.full.visible).map(s => s.i);
    return {png: shot(), tris: tris(), near, cam: {p: camera.position.toArray(), fwd: camera.getWorldDirection(new T.Vector3()).toArray(), fov: camera.fov}}; },
  flight: {fps: FLT.fps, frames: Math.round(FLT.seconds * FLT.fps), async png(n, w, h) { size(w, h); const c = flightCam(n); await useLight(FLT.light, FLT.fog); OC.setSwirl(FLT.swirl ? {at: [0, 0], radius: 260, t0: 0, ...FLT.swirl} : null); OC.state.t = c.t;
    setPitchYaw(c.p, c.pitch, c.yaw, FLT.fov); placeShips(c.t, FLT); OC.update(c.t, camera); renderer.info.reset(); const t0 = performance.now(); draw(w, h); const png = shot(); return {png, ms: performance.now() - t0, tris: tris()}; }},
  // floating as rendered: hull waterline vs the sea under the hull centre, every ship (fleet gate; the maths version runs in fleet-prep.js)
  float(t) { placeShips(t); return ships.map(s => ({i: s.i, model: s.model, y: s.pose.y, sea: st.heightAt(s.at[0], s.at[1], t), pitch: s.pose.pitch, roll: s.pose.roll})); },
  OC, scene, ships, ready: true,
};
