// parts/seastage.js — SEA-ROPE STAGES + MARKS (opt-in `spec.seaStages`, mounted by parts/seawire.js after the cast; owner method 2026-12-10: TV "stages and marks").
// A STAGE (stories/sea-rope/stages.json) = a permanent, dressed, pre-lit place: numbered CAMERA MARKS (cams: STAGE-NN) + ACTOR MARKS (A1..) that the owner approves once;
// every shot afterwards = stage + camera mark + actors on actor marks + animation (no per-shot camera solving).
//   spec.seaStages {file: 'stories/sea-rope/stages.json', raiseTo?: deg, rig?: {...}}   SEA.stage = {data, enter(id, t) → report, camOf(id) → cam.shot, rig, reports}
// ENTER (pure in the stage data + the world; the same in every shard):
//   1 ACTOR MARKS: each mark's actor stands on the OPEN deck spot nearest hull-frame (u, v) of its ship (C.figFits + seagate openSpotGrid: a clear 3 x 3 stud footprint, 7 studs of headroom), floor by the
//     fixture's deck raycast; v sign: +1 = the rail toward the other ship of the pair; face 'other' / 'away' / degrees. A mark with no open spot within 4 studs is a FAIL naming it (never moved silently).
//     Actors not on a mark are hidden for the stage (marks review: subjects only). A stage cam that names a missing actor is a FAIL (seashot resolveSubjects).
//   2 DRESSING (occlusion fade, TV "wild walls"): every ship mesh within 260 studs is split into connected parts (union-find on its triangles); a part is FADE-ABLE unless it is the hull / deck
//     (reaches below the deck level and is not a thin tall mast, or is a flat piece at deck level, or is the floor under an actor mark). The BASE pose of every camera mark of the stage (shotkit
//     solveShot, no deoccluder) casts rays to its subjects' sample points + 26 clearance rays (2.2 studs): every fade-able part hit is HIDDEN for the whole stage (its triangles leave the
//     index of this ship's own geometry copy); deck dressing (lanterns, flags, crates, lines: direct children of the ship group) hit the same way is hidden whole. Never hidden: cast figures,
//     deck_* props (MUST SEE), knots, the hull / deck. The list is reported (SEA.stage.reports[id].fade) and undone on the next enter.
//   3 LIGHT (owner-approved opt-in): the CHARACTER LIGHT RIG on every cast material, identical everywhere: key from the sun side (sun azimuth, keyEl), fill (sun azimuth + fillOff), rim (sun
//     azimuth + rimOff, fresnel^rimPow), all scaled by the scene's own sun colour (OC ocKeyCol / pi, the same units as the sun): a shader term on the characters only (no extra scene light,
//     nothing camera-attached); the DUSK sun raised to raiseTo deg (engine/fixtures/fleet/world.js ENV.raiseTo: key + drawn HDRI sky + HDRI env tilted together); night = moon + lanterns.
// Camera-mark yaw is hull-frame (0 = +u end, +90 = toward the other ship, -90 = out over open water), turned to world yaw by the ship's own orientation here; stages without a ship use world yaw.
import {resolveSubjects} from './seashot.js';
import {solveShot} from '../engine/shotkit.js';

const D = Math.PI / 180;
export const RIG = {key: .55, keyEl: 35, fill: .22, fillOff: 110, fillEl: 15, rim: .9, rimOff: 180, rimEl: 30, rimPow: 2.5};
// ---- pure helpers (node-tested: tests/v2/seastage.test.js) ------------------------------------------------------------------------------------------------------------------
// union-find over an index buffer: comp[tri] = the connected part of each triangle (shared vertex = same part)
export function triComponents(index, nVerts) {
  const p = new Int32Array(nVerts); for (let i = 0; i < nVerts; i++) p[i] = i;
  const f = x => { while (p[x] !== x) { p[x] = p[p[x]]; x = p[x]; } return x; };
  for (let i = 0; i < index.length; i += 3) { const a = f(index[i]), b = f(index[i + 1]), c = f(index[i + 2]); p[b] = a; p[f(c)] = a; }
  const ids = new Map(), comp = new Int32Array(index.length / 3); for (let t = 0; t < comp.length; t++) { const r = f(index[t * 3]); if (!ids.has(r)) ids.set(r, ids.size); comp[t] = ids.get(r); }
  return {comp, n: ids.size};
}
// is a part (hull-frame box) the hull / deck? below the deck and not a thin tall spar, or a flat piece at deck level
export function protectedPart(b, deckY) {
  const xz = Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]), h = b.max[1] - b.min[1], spar = xz < 3 && h > 6;
  return (b.min[1] < deckY - .5 && !spar) || b.max[1] < deckY + .6;
}
// hull-frame camera yaw (0 = +u end, +90 = toward the other ship) → the local direction angle phi (from +z toward +x): the other ship lies on the side `side` (+1 = +x)
export const localYaw = (yaw, side) => (side >= 0 ? yaw : -yaw);
// the index buffer without the hidden triangles
export function keepIndex(index, comp, hidden) { const out = []; for (let t = 0; t < comp.length; t++) if (!hidden.has(comp[t])) out.push(index[t * 3], index[t * 3 + 1], index[t * 3 + 2]); return out; }
// a stage's data check (the file is data the owner edits): ids unique, every cam names a type or a kit view, every actor mark an actor + a ship
export function checkStages(file, {types = ['DRONE_WIDE', 'GROUP', 'CLOSE', 'DETAIL', 'TOPDOWN'], actors = null} = {}) {
  const fails = [], ids = new Set();
  for (const s of file.stages ?? []) { if (ids.has(s.id)) fails.push('stage id twice: ' + s.id); ids.add(s.id);
    const marks = new Set((s.actorMarks ?? []).map(m => m.id));
    for (const m of s.actorMarks ?? []) { if (!m.actor || !['hero', 'nb'].includes(m.ship)) fails.push(`${s.id} ${m.id}: actor + ship hero|nb needed`); if (actors && !actors.includes(m.actor)) fails.push(`${s.id} ${m.id}: unknown actor ${m.actor}`); }
    for (const c of s.cams ?? []) { if (ids.has(c.id)) fails.push('cam id twice: ' + c.id); ids.add(c.id);
      if (c.view) continue; if (!types.includes(c.type)) fails.push(`${c.id}: unknown type ${c.type}`);
      const onStage = new Set((s.actorMarks ?? []).map(m => m.actor)); for (const n of [...(c.subjects ?? []), ...(c.anchor ? [c.anchor] : [])]) if (/^[A-Z]/.test(n) && !onStage.has(n)) fails.push(`${c.id}: ${n} is on no actor mark of ${s.id}`); }
    void marks; }
  return {pass: !fails.length, fails};
}

// ---- browser ------------------------------------------------------------------------------------------------------------------------------------------------------------------
export async function mountStages(T, FX, SEA, spec, base) {
  const C = FX.core, cfg = spec.seaStages, file = await (await fetch(new URL(cfg.file ?? 'stories/sea-rope/stages.json', base))).json();
  const rig = {...RIG, ...(file.light?.rig ?? {}), ...(cfg.rig ?? {})}, raiseTo = cfg.raiseTo ?? file.light?.raiseTo ?? null, errors = [], reports = {};
  if (raiseTo != null) { if (!C.ENV) errors.push('stage light: world.js ENV missing (no sun raise)'); else C.ENV.raiseTo = raiseTo; }
  // ---- 3 the character light rig (shader term on the cast materials only) ----
  const U = C.OC.uniforms, RU = {rigK: {value: new T.Vector4(rig.key, rig.keyEl * D, 0, 0)}, rigF: {value: new T.Vector4(rig.fill, rig.fillEl * D, rig.fillOff * D, 0)}, rigR: {value: new T.Vector4(rig.rim, rig.rimEl * D, rig.rimOff * D, rig.rimPow)}};
  const RIG_GLSL = `
    { vec3 kw = normalize(rigSunDir); float ka = atan(kw.x, kw.z); vec3 rigCol = rigSunCol * .3183099;
      vec3 dK = normalize((viewMatrix * vec4(cos(rigK.y) * sin(ka), sin(rigK.y), cos(rigK.y) * cos(ka), 0.)).xyz);
      vec3 dF = normalize((viewMatrix * vec4(cos(rigF.y) * sin(ka + rigF.z), sin(rigF.y), cos(rigF.y) * cos(ka + rigF.z), 0.)).xyz);
      vec3 dR = normalize((viewMatrix * vec4(cos(rigR.y) * sin(ka + rigR.z), sin(rigR.y), cos(rigR.y) * cos(ka + rigR.z), 0.)).xyz);
      vec3 nV = normalize(normal), vV = normalize(vViewPosition);
      outgoingLight += diffuseColor.rgb * rigCol * (rigK.x * max(dot(nV, dK), 0.) + rigF.x * max(dot(nV, dF), 0.)) + rigCol * rigR.x * pow(1. - clamp(abs(dot(nV, vV)), 0., 1.), rigR.w) * max(dot(nV, dR), 0.); }
    #include <opaque_fragment>`;
  const rigged = new Set(), skipped = []; let rigFails = 0;
  const rigMat = m => { if (!m || rigged.has(m)) return; rigged.add(m); if (!(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) { skipped.push(m.type + ':' + (m.name || '?')); return; }
    const prev = m.onBeforeCompile, pk = m.customProgramCacheKey?.bind(m);
    m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); if (!s.fragmentShader.includes('#include <opaque_fragment>')) { rigFails++; errors.push('rig: no opaque_fragment in ' + m.type); return; }
      Object.assign(s.uniforms, RU, {rigSunDir: U.ocKeyDir, rigSunCol: U.ocKeyCol});
      s.fragmentShader = 'uniform vec4 rigK; uniform vec4 rigF; uniform vec4 rigR; uniform vec3 rigSunDir; uniform vec3 rigSunCol;\n' + s.fragmentShader.replace('#include <opaque_fragment>', RIG_GLSL); };
    m.customProgramCacheKey = () => (pk ? pk() : '') + '|stageRig'; m.needsUpdate = true; };
  const actors = SEA.cast?.actors ?? {}; if (!Object.keys(actors).length) errors.push('stages: no cast mounted (spec.seaCast)');
  for (const a of Object.values(actors)) a.root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) rigMat(m); });
  // ---- helpers ----
  const shipOf = k => (k === 'nb' ? C.nb : k === 'hero' ? C.hero : null), other = S => (S === C.hero ? C.nb : C.hero);
  const sideOf = S => Math.sign(S.group.worldToLocal(other(S).group.position.clone()).x) || 1;
  const crewOf = id => C.hero.crew.find(c => c.id === id);
  const {openSpotGrid} = await import('./seagate.js');
  const openAt = (S, x, z) => { const f = C.figFits(S.md, x, z, 0); return f && openSpotGrid((xx, zz, y0, y1) => C.blocked(S.md, xx, zz, y0, y1), f.x, f.y, f.z, {top: 7}) ? f : null; };
  const worldYaw = (S, yaw) => { if (!S) return yaw; const phi = localYaw(yaw, sideOf(S)) * D, v = new T.Vector3(Math.sin(phi), 0, Math.cos(phi)).applyQuaternion(S.group.getWorldQuaternion(new T.Quaternion())); return Math.atan2(v.x, v.z) / D; };
  const stageById = id => file.stages.find(s => s.id === id);
  const camShot = (stage, c) => { const S = shipOf(stage.ship); return {type: c.type, subjects: c.subjects, ...(c.anchor ? {anchor: c.anchor} : {}), angle: {yaw: worldYaw(S, c.yaw), el: c.el}, ...(c.framing ? {framing: c.framing} : {}), move: {kind: 'static'}, beat: c.beat ?? 'story', dur: 1}; };
  // ---- dressing state (undone on the next enter) ----
  let undo = [];
  const restore = () => { for (const f of undo) f(); undo = []; };
  const compCache = new WeakMap();
  const partsOf = (mesh, deckY) => { let P = compCache.get(mesh.geometry); if (P) return P; const g = mesh.geometry, ix = g.index.array, {comp, n} = triComponents(ix, g.attributes.position.count), pos = g.attributes.position.array, bb = Array.from({length: n}, () => ({min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9]}));
    for (let t = 0; t < comp.length; t++) { const b = bb[comp[t]]; for (let j = 0; j < 3; j++) { const v = ix[t * 3 + j] * 3; for (let q = 0; q < 3; q++) { const x = pos[v + q]; if (x < b.min[q]) b.min[q] = x; if (x > b.max[q]) b.max[q] = x; } } }
    P = {comp, n, bb, prot: bb.map(b => protectedPart(b, deckY))}; compCache.set(mesh.geometry, P); return P; };

  async function enter(id, t = 0) {
    const stage = stageById(id); if (!stage) throw Error('stage: unknown ' + id);
    restore(); const rep = {id, marks: {}, fails: [], fade: {parts: 0, dressing: 0, list: []}, light: {raiseTo, rig}, hidden: []};
    C.placeShips(t, {shadows: false}); SEA.frame?.(t, null); C.scene.updateMatrixWorld(true);
    // 1 actor marks
    const onMark = new Set((stage.actorMarks ?? []).map(m => m.actor));
    for (const [aid, a] of Object.entries(actors)) { const was = {vis: a.root.visible, parent: a.root.parent, pos: a.root.position.clone(), ry: a.root.rotation.y}; undo.push(() => { was.parent?.add(a.root); a.root.position.copy(was.pos); a.root.rotation.y = was.ry; a.root.visible = was.vis; });
      if (!onMark.has(aid)) { a.root.visible = false; rep.hidden.push(aid); } }
    for (const m of stage.actorMarks ?? []) { const a = actors[m.actor], S = shipOf(m.ship); if (!a || !S) { rep.fails.push(`mark ${m.id}: ${a ? 'no ship ' + m.ship : 'actor ' + m.actor + ' not built'}`); continue; }
      const side = sideOf(S), [x0, z0] = S.md.xz(m.u, m.v * side); let f = null, best = 1e9;
      for (let r = 0; r <= 4.01 && !f; r += .5) for (let k = 0; k < Math.max(1, Math.round(r * 6)); k++) { const an = k / Math.max(1, Math.round(r * 6)) * 2 * Math.PI, q = openAt(S, x0 + r * Math.cos(an), z0 + r * Math.sin(an)); if (q) { const d = Math.hypot(q.x - x0, q.z - z0); if (d < best) { best = d; f = q; } } }
      if (!f) { rep.fails.push(`mark ${m.id} (${m.actor}): no open deck spot within 4 studs of u ${m.u} v ${m.v}`); a.root.visible = false; continue; }
      S.group.add(a.root); a.root.position.set(f.x, f.y, f.z); a.root.visible = true;
      a.root.rotation.y = m.face === 'other' ? side * Math.PI / 2 : m.face === 'away' ? -side * Math.PI / 2 : (+m.face || 0) * D;
      const cr = crewOf(m.actor); if (cr) { cr.x = f.x; cr.y = f.y; cr.z = f.z; }
      rep.marks[m.id] = {actor: m.actor, ship: m.ship, x: +f.x.toFixed(2), y: +f.y.toFixed(2), z: +f.z.toFixed(2), off: +best.toFixed(2)}; }
    C.scene.updateMatrixWorld(true);
    if (!(stage.cams ?? []).some(c => !c.view)) { reports[id] = rep; return rep; }   // kit-view stage: the kit's own cameras, nothing to dress
    // 2 base poses of every camera mark (no deoccluder): the stage is dressed for ALL its marks
    const W = 540, H = 960, poses = [];
    for (const c of stage.cams) { if (c.view) continue; const sh = camShot(stage, c), names = [...new Set([...sh.subjects, ...(sh.anchor ? [sh.anchor] : [])])], R = resolveSubjects(T, SEA, FX, C.scene, names);
      if (R.missing.length) { rep.fails.push(`${c.id}: subject not in the scene: ${R.missing.join(', ')}`); continue; }
      const S = solveShot(sh, R.subjects, {aspect: W / H}), p = S.sample(0); poses.push({id: c.id, P: new T.Vector3(...p.position), boxes: R.subjects.map(q => q.box)}); }
    const S0 = shipOf(stage.ship) ?? C.hero, cen = S0.group.getWorldPosition(new T.Vector3());
    const ships = C.ships.filter(s => s.group.getWorldPosition(new T.Vector3()).distanceTo(cen) < 260);
    const never = new Set(); for (const a of Object.values(actors)) a.root.traverse(o => never.add(o)); C.scene.traverse(o => { if (/^(deck_|knot_)/.test(o.name)) o.traverse(q => never.add(q)); });
    const prot = new Map();   // mesh → Set(protected parts under the actor marks)
    const rc = new T.Raycaster(); rc.camera = C.camera;
    const meshes = []; for (const s of ships) s.full.traverse(o => { if (o.isMesh) meshes.push({o, s}); });
    const dress = []; for (const s of ships) for (const ch of s.group.children) if (ch !== s.full && ch !== s.lod && !never.has(ch)) dress.push({o: ch, s});
    for (const m of Object.values(rep.marks)) { const S = shipOf(m.ship), o = S.group.localToWorld(new T.Vector3(m.x, m.y + 1, m.z)); rc.set(o, new T.Vector3(0, -1, 0)); rc.near = 0; rc.far = 3;
      for (const h of rc.intersectObjects(meshes.map(q => q.o), false)) { const q = meshes.find(z => z.o === h.object), P = partsOf(h.object, q.s.md.deckY); (prot.get(h.object) ?? prot.set(h.object, new Set()).get(h.object)).add(P.comp[h.faceIndex]); break; } }
    const hide = new Map(), hideDress = new Set(), DIRS = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) DIRS.push(new T.Vector3(x, y, z).normalize());
    const mark = (hits, far) => { for (const h of hits) { if (h.distance > far) break; const o = h.object; if (never.has(o)) continue;
        const q = meshes.find(z => z.o === o); if (q) { const P = partsOf(o, q.s.md.deckY), c = P.comp[h.faceIndex]; if (P.prot[c] || prot.get(o)?.has(c)) continue; (hide.get(o) ?? hide.set(o, new Set()).get(o)).add(c); continue; }
        const d = dress.find(z => { for (let p = o; p; p = p.parent) if (p === z.o) return true; return false; }); if (d) hideDress.add(d.o); } };
    const targets = [...meshes.map(q => q.o), ...dress.map(q => q.o)];
    for (const ps of poses) { for (const b of ps.boxes) for (const fx of [.3, .7]) for (const fy of [.15, .5, .9]) for (const fz of [.3, .7]) {
        const Q = new T.Vector3(b.min[0] + (b.max[0] - b.min[0]) * fx, b.min[1] + (b.max[1] - b.min[1]) * fy, b.min[2] + (b.max[2] - b.min[2]) * fz), dir = Q.clone().sub(ps.P), far = dir.length() - .3; if (far <= 0) continue;
        rc.set(ps.P, dir.normalize()); rc.near = 0; rc.far = far; mark(rc.intersectObjects(targets, true), far); }
      for (const d of DIRS) { rc.set(ps.P, d); rc.near = 0; rc.far = 2.2; mark(rc.intersectObjects(targets, true), 2.2); } }
    // apply: this ship's own geometry copy without the hidden parts; dressing objects hidden whole
    for (const [o, set] of hide) { const q = meshes.find(z => z.o === o), P = partsOf(o, q.s.md.deckY), g0 = o.geometry, g = g0.clone(); g.setIndex(keepIndex(g0.index.array, P.comp, set)); o.geometry = g; undo.push(() => { o.geometry = g0; g.dispose(); });
      rep.fade.parts += set.size; for (const c of set) { const b = P.bb[c]; rep.fade.list.push({ship: q.s.i, part: c, centre: b.min.map((v, k) => +((v + b.max[k]) / 2).toFixed(1)), size: b.min.map((v, k) => +(b.max[k] - v).toFixed(1))}); } }
    for (const o of hideDress) { const v = o.visible; o.visible = false; undo.push(() => { o.visible = v; }); rep.fade.dressing++; }
    rep.fade.list = rep.fade.list.slice(0, 60); rep.poses = poses.length; reports[id] = rep; return rep;
  }
  SEA.stage = {data: file, enter, camShot: (sid, cid) => { const s = stageById(sid); return camShot(s, s.cams.find(c => c.id === cid)); }, rig: {...rig, materials: rigged.size, skipped: skipped.slice(0, 8), fails: () => rigFails}, raiseTo, reports, errors};
  return SEA.stage;
}
