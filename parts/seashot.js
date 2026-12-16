// parts/seashot.js — SHOT KIT in the fleet world (opt-in `cam.shot` in parts/seawire.js; the pure math is engine/shotkit.js).
//   cam.shot {type, subjects: [name], anchor?, angle {yaw, el}, framing {fov, fill, part, anchorH}, move {kind, k, dir}, dur, beat: 'story' | 'spectacle', lt?}
// SUBJECTS (world AABBs, three Box3 of the live objects at time t): cast ids (HERO, SISTER, KNOTMASTER, CREW01..12: kind 'actor') · ship:hero · ship:nb · ship:<i> · fleet (every hull) ·
//   kraken (the arm, only while krakenAt shows it) · knot:<id> · rope:<id> · prop:<deck id> (deck_<id>, e.g. prop:babyNet). A name that resolves to nothing is a hard FAIL (rep.missing), never a stand-in.
// DEOCCLUDER ctx.test(pose): rays from the camera to sample points of every subject (box centre, upper third, head for actors); the first visible mesh hit must belong to the subject;
//   clearance = parts/seagate.js clearance (26 rays, double-sided, 2 studs). Huge meshes (ocean / sky, bounding radius > 1500 studs) are not geometry for either test.
// GATE (measured on the solved camera, reported in SEA.shots[id]): silhouette share of all subjects + unoccluded share (parts/seagate.js measureView), clearance, the anchor's
//   and every character's frame-height fraction (shotkit heightFrac on the projected Box3).
import {solveShot, heightFrac, SHOT_TYPES, isGroupShot, groupRule} from '../engine/shotkit.js';

const box3 = (T, objs) => { const b = new T.Box3(); for (const o of objs) if (o) { o.updateMatrixWorld(true); b.expandByObject(o); } return b.isEmpty() ? null : {min: b.min.toArray(), max: b.max.toArray()}; };
export function resolveSubjects(T, SEA, FX, scene, names) {
  const C = FX.core, out = [], miss = [], roots = {};
  for (const n of names) { let objs = null, kind = 'thing';
    const cr = C.hero.crew.find(c => c.id === n);
    if (cr?.fig && !cr.failed) { objs = [cr.fig]; kind = 'actor'; }
    else if (n === 'ship:hero') objs = [C.hero.group]; else if (n === 'ship:nb') objs = [C.nb.group];
    else if (/^ship:\d+$/.test(n)) objs = [C.ships[+n.slice(5)]?.group];
    else if (n === 'fleet') objs = C.ships.map(s => s.group);
    else if (n === 'kraken') objs = FX.kraken?.group && FX.kraken.group.visible !== false ? [FX.kraken.group] : null;
    else if (n.startsWith('knot:')) objs = [scene.getObjectByName('knot_' + n.slice(5))];
    else if (n.startsWith('rope:')) objs = [SEA.ropes?.[n.slice(5)]?.root];
    else if (n === 'piece:drift') objs = [SEA.pieces?.drift?.ship?.group]; else if (n === 'piece:rope') objs = [SEA.pieces?.ropeRoot?.()];   // CAST-5 hook pieces (parts/seapieces.js)
    else if (n.startsWith('prop:')) objs = [scene.getObjectByName('deck_' + n.slice(5))];
    objs = (objs ?? []).filter(o => o && o.visible !== false);
    const b = objs.length ? box3(T, objs) : null; if (!b) { miss.push(n); continue; }
    out.push({name: n, box: b, kind}); roots[n] = objs; }
  return {subjects: out, missing: miss, roots};
}
const vis = o => { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; };
const DIRS = (() => { const d = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) { const L = Math.hypot(x, y, z); d.push([x / L, y / L, z / L]); } return d; })();
export function makeTest(T, scene, camera, roots) {
  const solid = []; scene.traverse(o => { if (!o.isMesh || !vis(o)) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if ((o.geometry.boundingSphere?.radius ?? 0) * Math.max(o.scale.x, o.scale.y, o.scale.z) > 1500) return; solid.push(o); });
  const grp = {traverse: f => solid.forEach(f)}, rc = new T.Raycaster(); rc.camera = camera;
  const points = n => { const objs = roots[n], b = new T.Box3(); objs.forEach(o => b.expandByObject(o)); const c = b.getCenter(new T.Vector3()), h = b.max.y - b.min.y;
    return [c, new T.Vector3(c.x, b.min.y + .8 * h, c.z), new T.Vector3(c.x, b.min.y + .35 * h, c.z)]; };
  const owner = (o, n) => { for (let p = o; p; p = p.parent) if (roots[n].includes(p)) return true; return false; };
  return pose => { const P = new T.Vector3(...pose.position), blocked = [];
    for (const n of Object.keys(roots)) { let hidden = 0; const pts = points(n);
      for (const q of pts) { const d = q.clone().sub(P), far = d.length(); rc.set(P, d.normalize()); rc.near = 0; rc.far = far + .5; const h = rc.intersectObjects(solid, false).find(x => vis(x.object)); if (h && !owner(h.object, n) && h.distance < far - .3) hidden++; }
      if (hidden > pts.length / 2) blocked.push(n); }
    return {blocked, clear: Math.min(99, clearOf(P))}; };
  // clearance: 26 rays, every material double-sided for the test (a camera INSIDE a closed hull reads ~0), subjects included (the camera keeps 2 studs from the hero too)
  function clearOf(P, far = 4) { const mats = new Set(); solid.forEach(o => [].concat(o.material).forEach(m => m && mats.add(m))); const side = new Map([...mats].map(m => [m, m.side])); mats.forEach(m => { m.side = T.DoubleSide; });
    let best = Infinity; try { for (const d of DIRS) { rc.set(P, new T.Vector3(...d)); rc.near = 0; rc.far = far; const h = rc.intersectObjects(solid, false).find(x => vis(x.object)); if (h) best = Math.min(best, h.distance); } } finally { side.forEach((v, m) => { m.side = v; }); }
    return best; }
}
// solve + measure one shot view; e.cam.shot → e.cam = {p, t, fov, light, ...} (world coordinates at this t); the report lands in SEA.shots[id]
export async function shotPick(T, SEA, FX, renderer, e, t, w, h) {
  const G = await import('./seagate.js'), C = FX.core, c = e.cam, s = c.shot, id = c.id ?? 'shot', rep = {id, group: false, type: s.type, subjects: s.subjects, anchor: s.anchor ?? null, beat: s.beat ?? 'story', size: SHOT_TYPES[s.type]?.size ?? null};
  G.ctx.camera = C.camera; C.placeShips(t, {shadows: false}); SEA.frame?.(t, null); C.scene.updateMatrixWorld(true);
  const names = [...new Set([...(s.subjects ?? []), ...(s.anchor ? [s.anchor] : [])])], R = resolveSubjects(T, SEA, FX, C.scene, names);
  if (R.missing.length) { rep.pass = false; rep.fails = ['subject not in the scene: ' + R.missing.join(', ')]; rep.missing = R.missing; (SEA.shots ??= {})[id] = rep; throw Error(`shot ${id}: subject not in the scene: ${R.missing.join(', ')}`); }   // no stand-in camera, no frame
  let test = makeTest(T, C.scene, C.camera, R.roots), S = solveShot(s, R.subjects, {aspect: w / h, test});
  if (s.faceCamera && S.sample) {   // opt-in shot.faceCamera: the actors turn to the camera they are framed by (a posed group: faces visible from any framing angle); solved twice (the boxes follow the turn)
    for (let pass = 0; pass < 2; pass++) { const cp = new T.Vector3(...S.sample(0).position);
      for (const n of s.subjects) { const q = R.subjects.find(x => x.name === n); if (q?.kind !== 'actor') continue; for (const o of R.roots[n]) { const l = o.parent.worldToLocal(cp.clone()); o.rotation.y = Math.atan2(l.x - o.position.x, l.z - o.position.z); } }
      C.scene.updateMatrixWorld(true); const R2 = resolveSubjects(T, SEA, FX, C.scene, names); R.subjects = R2.subjects; R.roots = R2.roots; test = makeTest(T, C.scene, C.camera, R.roots); S = solveShot(s, R.subjects, {aspect: w / h, test}); } }
  rep.solve = {ok: S.ok, why: S.why, slide: +(S.slide ?? 0).toFixed(2), tried: S.tried?.length ?? 0};
  const pose = S.sample(s.lt ?? 0); C.aim(pose.position, pose.target, pose.fov); C.placeShips(t, {shadows: false}); C.aim(pose.position, pose.target, pose.fov); C.scene.updateMatrixWorld(true);
  const roots = names.filter(n => s.subjects.includes(n)).flatMap(n => R.roots[n]), ctx = {renderer, scene: C.scene, camera: C.camera, group: C.scene};
  const huge = []; C.scene.traverse(o => { if (o.isMesh && o.visible && (o.geometry.boundingSphere?.radius ?? 0) * Math.max(o.scale.x, o.scale.y, o.scale.z) > 1500) huge.push(o); });   // ocean / sky: not occluders (a hull's waterline is not "covered")
  huge.forEach(o => { o.visible = false; }); let m, aU = null; const cam = {position: pose.position, target: pose.target, fov: pose.fov};
  try { m = G.measureView(T, ctx, roots, w, h); if (s.anchor) aU = G.measureView(T, ctx, R.roots[s.anchor], w, h).unocc; } finally { huge.forEach(o => { o.visible = true; }); }
  void cam;
  m.clear = +test(pose).clear.toFixed(2); const box = n => R.subjects.find(q => q.name === n)?.box;
  m.chars = Object.fromEntries(R.subjects.filter(q => q.kind === 'actor' && s.subjects.includes(q.name)).map(q => [q.name, +heightFrac(cam, q.box, w / h).toFixed(3)]));
  if (s.anchor) { m.anchorH = +heightFrac(cam, box(s.anchor), w / h).toFixed(3); m.anchorUnocc = aU; }
  // GROUP VISIBILITY RULE (owner 2026-12-09; engine/shotkit.js groupRule): 2+ characters in frame → combined silhouette, every FACE 100 %, each body >= 85 %, nobody cut by the frame edge, staggered in depth
  let grp = null; if (isGroupShot(s, R.subjects)) { const ids = s.subjects.filter(n => R.subjects.find(q => q.name === n)?.kind === 'actor');
    huge.forEach(o => { o.visible = false; }); try { Object.assign(m, G.measureGroup(T, ctx, Object.fromEntries(ids.map(n => [n, R.roots[n]])), w, h)); } finally { huge.forEach(o => { o.visible = true; }); }
    const gv = groupRule(m); grp = {pass: gv.pass, fails: gv.fails}; }
  const epic = s.beat === 'spectacle', rule = epic ? G.WIDE_RULE : G.RULE, v = grp ? {pass: !grp.fails.length && m.clear >= G.RULE.clear, fails: [...grp.fails, ...(m.clear >= G.RULE.clear ? [] : [`camera ${(m.clear ?? 0).toFixed(2)} studs from geometry < ${G.RULE.clear}`])]} : G.verdict(m, rule), fails = [...v.fails];
  if (!S.ok) fails.push(S.why);
  if (epic && !(m.anchorH >= 1 / 6)) fails.push(`anchor ${s.anchor ?? 'none'} ${(100 * (m.anchorH ?? 0)).toFixed(0)} % of the frame height < 17 %`);
  if (epic && s.anchor && !(m.anchorUnocc >= .9)) fails.push(`anchor ${s.anchor} unoccluded ${(100 * (m.anchorUnocc ?? 0)).toFixed(0)} % < 90 %`);
  if (!epic) for (const [n, hf] of Object.entries(m.chars)) if (s.type !== 'CLOSE' && s.type !== 'DETAIL' && !(hf >= 1 / 6)) fails.push(`${n} ${(100 * hf).toFixed(0)} % of the frame height < 17 %`);
  rep.group = !!grp; Object.assign(rep, {m, pass: !fails.length, fails, cam: {p: pose.position.map(x => +x.toFixed(2)), t: pose.target.map(x => +x.toFixed(2)), fov: +pose.fov.toFixed(1)}, score: (m.unocc ?? 0) * Math.min(m.sil ?? 0, .5) + .02 * Math.min(m.clear ?? 0, 4) + (m.anchorH ?? 0) * .2});
  (SEA.shots ??= {})[id] = rep; e.cam = {...c, shot: null, _shot: true, p: pose.position, t: pose.target, fov: pose.fov, focus: c.focus}; return rep;
}
