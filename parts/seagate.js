// parts/seagate.js — CAST-3 VISIBILITY GATE + camera candidates + open deck spots + rail lean (opt-in, mounted by parts/seawire.js `cam.gate`, parts/seacast.js `cfg.open` / `cfg.lean`).
// LESSONS 2: every review frame passes the gate: subject silhouette >= 25 % of the frame (>= 8 % for a crowd / fleet wide), >= 90 % of its pixels unoccluded (depth test = a ray through
// every sampled silhouette pixel must hit the subject first), camera >= 2 studs from all geometry (26 rays, double-sided: a camera inside a wall / mast reads 0). A failing view is REPORTED
// with its numbers (the join fails the gate), never switched off. PURE helpers (verdict / score / pickBest / candidates / openSpotGrid) are node-tested with fakes (tests/v2/seagate.test.js).
// three's Sprite.raycast needs raycaster.camera (CAST-3 run 1 crashed every frame without it): every ray here carries the view camera
import {groupRule} from '../engine/shotkit.js';
export const ctx = {camera: null};
const ray = T => { const r = new T.Raycaster(); r.camera = ctx.camera; return r; };
export const RULE = {sil: .25, unocc: .9, clear: 2};
export const WIDE_RULE = {sil: .08, unocc: .9, clear: 2};

// ---- pure ---------------------------------------------------------------------------------------------------------------------------------------------------------------------
export function verdict(m, rule = RULE) {
  if (m.groupMode) { const g = groupRule(m), f = [...g.fails]; if (!(m.clear >= rule.clear)) f.push(`camera ${(m.clear ?? 0).toFixed(2)} studs from geometry < ${rule.clear}`); return {pass: !f.length, fails: f}; }   // GROUP VISIBILITY RULE (owner 2026-12-09)
  const fails = []; if (!(m.sil >= rule.sil)) fails.push(`silhouette ${(100 * (m.sil ?? 0)).toFixed(1)} % < ${100 * rule.sil} %`);
  if (!(m.unocc >= rule.unocc)) fails.push(`unoccluded ${(100 * (m.unocc ?? 0)).toFixed(1)} % < ${100 * rule.unocc} %`);
  if (!(m.clear >= rule.clear)) fails.push(`camera ${(m.clear ?? 0).toFixed(2)} studs from geometry < ${rule.clear}`);
  // CAST-4 (opt-in, m.each present only when the view asked for it): EVERY subject on its own is visible and nobody covers anyone (the other subjects count as occluders)
  for (const e of m.each ?? []) { if (!(e.unocc >= rule.unocc)) fails.push(`${e.id}: unoccluded ${(100 * (e.unocc ?? 0)).toFixed(1)} % < ${100 * rule.unocc} % (covered by ${(e.occluders ?? []).join(', ') || '?'})`); if (!(e.sil >= (rule.eachSil ?? .02))) fails.push(`${e.id}: silhouette ${(100 * (e.sil ?? 0)).toFixed(1)} % < ${100 * (rule.eachSil ?? .02)} %`); }
  return {pass: !fails.length, fails};
}
export const score = m => (m.unocc ?? 0) * Math.min(m.sil ?? 0, .5) + .02 * Math.min(m.clear ?? 0, 4);
// passing candidates first (best score), else the best score of the failing ones (it is still REPORTED as failing)
export function pickBest(list, rule = RULE) {
  if (!list.length) return null; const rated = list.map(c => ({...c, v: verdict(c.m, rule)})); const pass = rated.filter(c => c.v.pass), pool = pass.length ? pass : rated;
  return pool.reduce((a, b) => (score(b.m) > score(a.m) ? b : a)); }
// the first n candidate cameras (yaw offsets x distance scales x elevation steps) that pass `quickOk(yaw, el, dist)` (free sight line + clearance), nearest to the asked camera first
export function candidates(base, {quickOk, n = 4, offs = [0, 25, -25, 50, -50, 80, -80, 110, -110, 140, -140, 180], scales = [1, .85, .7, .55], dEls = [0, 8, 16]}) {
  const out = []; for (const k of scales) for (const dEl of dEls) for (const o of offs) { if (out.length >= n) return out; const y = base.yaw + o, e = base.el + dEl, d = base.dist * k; if (quickOk(y, e, d)) out.push({yaw: y, el: e, dist: d, off: o, scale: k}); }
  return out; }
// an open 3 x 3 stud spot: nothing between the floor and `top` studs above it in any of the grid cells (blocked(x, z, y0, y1) = the fleet world's column test)
export function openSpotGrid(blocked, x, y, z, {half = 1.5, step = .75, lo = .25, top = 6.5} = {}) {
  for (let dx = -half; dx <= half + 1e-9; dx += step) for (let dz = -half; dz <= half + 1e-9; dz += step) if (blocked(x + dx, z + dz, y + lo, y + top)) return false;
  return true; }
// shoulder angle (degrees from hanging down) that puts the hand tips at the rail top: tipY = shoulderY - L cos(a)
export function leanAngle(shoulderY, railY, armLen) { const c = (shoulderY - railY) / armLen; return Math.abs(c) <= 1 ? Math.acos(c) * 180 / Math.PI : null; }
// the facing of an actor that stands side-on to the rail: the hull-frame yaw (deg) that turns its forward (+z) toward +x (side = +1) or -x (side = -1)
export const faceSide = side => side * 90;

// ---- browser (needs three) -----------------------------------------------------------------------------------------------------------------------------------------------
export const visChain = o => { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; };
const DIRS = (() => { const d = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) { const L = Math.hypot(x, y, z); d.push([x / L, y / L, z / L]); } return d; })();
// distance from a point to the nearest visible non-subject mesh within `far` (26 rays, materials double-sided so that a camera INSIDE a closed wall reads ~0); Infinity = clear
export function clearance(T, group, P, mine, far = 2) {
  const mats = new Set(); group.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m) mats.add(m); }); const side = new Map([...mats].map(m => [m, m.side])); for (const m of mats) m.side = T.DoubleSide;
  const rc = ray(T); rc.near = 0; rc.far = far; let best = Infinity;
  try { for (const d of DIRS) { rc.set(P, new T.Vector3(...d)); for (const h of rc.intersectObject(group, true)) { if (!h.object.isMesh || !visChain(h.object) || mine(h.object)) continue; best = Math.min(best, h.distance); break; } } }
  finally { for (const [m, s] of side) m.side = s; }
  return best; }
// is the straight line head -> camera free of visible non-subject meshes (ignoring the last .4 stud at the head)
export function sightFree(T, group, G, P, mine) {
  const dir = P.clone().sub(G), far = dir.length(), rc = ray(T); rc.set(G, dir.normalize()); rc.near = 0; rc.far = far;
  return !rc.intersectObject(group, true).some(h => h.distance < far - .4 && h.object.isMesh && visChain(h.object) && !mine(h.object)); }
// silhouette + occlusion of `roots` as seen by `camera` (already aimed, aspect set): a mask render (subject meshes alone on their own layer, white on clear) at 1/4 size, then one ray through each of <= `samples` mask pixels
export function measureView(T, {renderer, scene, camera, group}, roots, w, h, {samples = 160} = {}) {
  const rw = Math.max(32, Math.round(w / 4)), rh = Math.max(32, Math.round(h / 4)), meshes = [], mineSet = new Set();
  for (const r of roots) r.traverse(o => { if (o.isMesh && visChain(o)) { meshes.push(o); mineSet.add(o); } });
  const rt = new T.WebGLRenderTarget(rw, rh), buf = new Uint8Array(rw * rh * 4), prev = {rt: renderer.getRenderTarget(), mat: scene.overrideMaterial, bg: scene.background, fog: scene.fog, lay: camera.layers.mask, col: renderer.getClearColor(new T.Color()), al: renderer.getClearAlpha(), au: renderer.shadowMap.autoUpdate, aspect: camera.aspect};
  const saved = meshes.map(o => o.layers.mask), ov = new T.MeshBasicMaterial({color: 0xffffff});
  try { camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); meshes.forEach(o => o.layers.set(5)); camera.layers.set(5); scene.overrideMaterial = ov; scene.background = null; scene.fog = null; renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, rw, rh, buf); }
  finally { meshes.forEach((o, i) => { o.layers.mask = saved[i]; }); camera.layers.mask = prev.lay; scene.overrideMaterial = prev.mat; scene.background = prev.bg; scene.fog = prev.fog; renderer.shadowMap.autoUpdate = prev.au; renderer.setRenderTarget(prev.rt); renderer.setClearColor(prev.col, prev.al); camera.aspect = prev.aspect; camera.updateProjectionMatrix(); rt.dispose(); ov.dispose(); }
  const px = []; let n = 0; for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) if (buf[(j * rw + i) * 4 + 3] > 128) { n++; px.push([i, j]); }
  const sil = n / (rw * rh); if (!n) return {sil: 0, unocc: 0, samples: 0, occluders: []};
  const step = Math.max(1, Math.floor(px.length / samples)), rc = ray(T), occ = {}; let seen = 0, blocked = 0; camera.updateMatrixWorld(true);
  for (let k = 0; k < px.length; k += step) { const [i, j] = px[k]; rc.setFromCamera({x: (i + .5) / rw * 2 - 1, y: (j + .5) / rh * 2 - 1}, camera); seen++;
    const f = rc.intersectObject(group, true).find(q => q.object.isMesh && visChain(q.object)); if (f && !mineSet.has(f.object)) { blocked++; const nm = f.object.name || f.object.parent?.name || f.object.material?.name || 'mesh'; occ[nm] = (occ[nm] ?? 0) + 1; } }
  return {sil: +sil.toFixed(4), unocc: +(1 - blocked / seen).toFixed(4), samples: seen, occluders: Object.entries(occ).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + ' x' + v)}; }

// GROUP VISIBILITY RULE measures (owner 2026-12-09; engine/shotkit.js groupRule): per actor {face: share of its face decal NOT covered (rays through the decal's silhouette), unocc: its body (the other
// actors count as occluders), cut: any bounding-box corner outside the frame / behind the camera, depth: studs from the camera along the view axis}; the group's combined silhouette is measured by the caller.
// actors = {id: [root objects]}. Needs the camera aimed + scene matrices updated. Returns {each, depths}. A missing face decal is face 0 (never assumed visible).
export function measureGroup(T, ctx, actors, w, h) {
  const cam = ctx.camera, P0 = cam.getWorldPosition(new T.Vector3()), view = cam.getWorldDirection(new T.Vector3()), each = [];
  for (const [id, rt] of Object.entries(actors)) { const face = []; rt.forEach(r => r.traverse(o => { if (o.name === 'face_decal' && o.isMesh && visChain(o)) face.push(o); }));
    const body = measureView(T, ctx, rt, w, h), fc = face.length ? featuresVisible(T, ctx, face) : {unocc: 0, sil: 0}, bb = new T.Box3(); rt.forEach(r => bb.expandByObject(r));
    const pts = [bb.min.x, bb.max.x].flatMap(x => [bb.min.y, bb.max.y].flatMap(y => [bb.min.z, bb.max.z].map(z => new T.Vector3(x, y, z)))), cut = pts.some(p => !(p.clone().sub(P0).dot(view) > 0) || Math.abs(p.clone().project(cam).x) > 1 || Math.abs(p.clone().project(cam).y) > 1);
    each.push({id, face: fc.unocc, faceFeatures: fc.features ?? null, faceGrid: face.length ? faceVisible(T, ctx, face).unocc : 0, faceSil: fc.sil, unocc: body.unocc, sil: body.sil, cut, occluders: body.occluders, depth: +bb.getCenter(new T.Vector3()).sub(P0).dot(view).toFixed(2)}); }
  return {each, depths: each.map(e => e.depth)};
}

// the FACE test: a 7 x 5 grid over the middle 70 % of the face decal's plane (the features; the decal quad's rim is blank skin); a point is seen when the first thing the camera ray hits is at (or within .08 stud of) the point = the decal itself / the head surface it lies on; a hat brim,
// hair, an arm or a rail in front of it hits first and hides it. (measureView with the decal alone was blocked by its own head mesh.)
// FACE GATE v2 (owner 2026-12-10): "both eyes and the mouth fully visible" (a hat or hair may cover the brow and the forehead). Feature boxes in the decal's own frame (u 0 = left .. 1 = right, v 0 = top .. 1 = bottom): the two eyes
// and the mouth; each is sampled on a 3 x 3 grid with the same first-hit test as faceVisible. The face passes when EVERY feature has all its samples seen.
export const FACE_FEATURES = {eyeL: {u: [.2, .42], v: [.34, .52]}, eyeR: {u: [.58, .8], v: [.34, .52]}, mouth: {u: [.38, .62], v: [.62, .78]}};
export const featurePoints = (f, n = 3) => { const o = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) o.push({u: f.u[0] + (f.u[1] - f.u[0]) * (i + .5) / n, v: f.v[0] + (f.v[1] - f.v[0]) * (j + .5) / n}); return o; };
export function featuresVisible(T, ctx, decals) {
  const cam = ctx.camera, P = cam.getWorldPosition(new T.Vector3()), rc = ray(T), per = {}; for (const k of Object.keys(FACE_FEATURES)) per[k] = {seen: 0, tot: 0};
  for (const d of decals) { d.updateWorldMatrix(true, false); if (!d.geometry.boundingBox) d.geometry.computeBoundingBox(); const b = d.geometry.boundingBox;
    for (const [k, f] of Object.entries(FACE_FEATURES)) for (const q of featurePoints(f)) { const p = new T.Vector3(b.min.x + (b.max.x - b.min.x) * q.u, b.max.y - (b.max.y - b.min.y) * q.v, (b.min.z + b.max.z) / 2).applyMatrix4(d.matrixWorld), dir = p.clone().sub(P), far = dir.length(); rc.set(P, dir.normalize()); rc.near = 0; rc.far = far + .3;
      const hit = rc.intersectObject(ctx.group, true).find(h => h.object.isMesh && visChain(h.object) && !(h.object.geometry.boundingSphere?.radius > 1500)); per[k].tot++; if (!hit || hit.distance >= far - .08 || hit.object === d) per[k].seen++; } }
  const share = Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.tot ? +(v.seen / v.tot).toFixed(4) : 0]));
  return {unocc: Math.min(...Object.values(share)), features: share, sil: 1};   // unocc = the worst feature (1 = every feature fully visible)
}
export function faceVisible(T, ctx, decals) {
  const cam = ctx.camera, P = cam.getWorldPosition(new T.Vector3()), rc = ray(T); let seen = 0, tot = 0;
  for (const d of decals) { d.updateWorldMatrix(true, false); if (!d.geometry.boundingBox) d.geometry.computeBoundingBox(); const b = d.geometry.boundingBox;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { const p = new T.Vector3(b.min.x + (b.max.x - b.min.x) * (.15 + .7 * (i + .5) / 7), b.min.y + (b.max.y - b.min.y) * (.15 + .7 * (j + .5) / 5), (b.min.z + b.max.z) / 2).applyMatrix4(d.matrixWorld), dir = p.clone().sub(P), far = dir.length(); rc.set(P, dir.normalize()); rc.near = 0; rc.far = far + .3;
      const hit = rc.intersectObject(ctx.group, true).find(q => q.object.isMesh && visChain(q.object) && !(q.object.geometry.boundingSphere?.radius > 1500)); tot++; if (!hit || hit.distance >= far - .08 || hit.object === d) seen++; } }
  return {unocc: tot ? +(seen / tot).toFixed(4) : 0, sil: tot ? 1 : 0};
}
