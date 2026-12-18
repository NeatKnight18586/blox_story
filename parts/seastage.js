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
// STORY SETS (opt-in `seaStages.sets`, stories/sea-rope/sets.json; owner method change 2026-12-10): a character-scale SET on the real hero deck = a 14 x 10-stud patch flush to the rail + the neighbour's rail across the gap, with every
//   fade-able part above head height (sails, rigging, yards, flags) hidden inside the set zone (the hull, the deck, the masts, the rails, the barrels, the hammock, the washing line stay; the fleet + sky stay as BACKDROP).
//   v2 (owner 2026-12-10 'BUILD the set, film-style; do not carve it from the real ship'): the set is BUILT, standalone, in set space (buildSet below): planked deck, 2 rails, a mast base, barrels / crates, the hammock + washing line props and a
//   NEIGHBOUR FLAT (hull side + rail 6 studs across the gap; a set-only cheat, the fleet layout stays frozen), placed on the hero ship's deck height with the real hero geometry inside its bounds hidden; the real fleet + sky stay beyond as BACKDROP. FIXED SETUPS (engine/shotkit.js setupCamera: MED / CU / WIDE, composed from screen terms, no solver) are computed from the actors' real eye positions;
//   LIGHT RIG PER SETUP: setRig({mode: 'camera'...}) turns the character rig camera-relative (key camera-left 45 deg above, fill camera-right, warm / cool rim from behind), one episode exposure.
// Camera-mark yaw is hull-frame (0 = +u end, +90 = toward the other ship, -90 = out over open water), turned to world yaw by the ship's own orientation here; stages without a ship use world yaw.
import {resolveSubjects, makeTest} from './seashot.js';
import {solveShot, setupCamera, heightFrac, R6} from '../engine/shotkit.js';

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

// ---- STORY SET pure helpers (node-tested: tests/v2/seaset.test.js) ----------------------------------------------------------------------------------------------------------------
// hide rule of the set zone: a part that is not the hull / deck and not a mast-like spar and rises above head height (deck + clipH) inside the zone radius is hidden
export const isSpar = b => Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]) < 3 && (b.max[1] - b.min[1]) > 6;
export function setHides(b, deckY, clipH, planDist, zoneR) { return planDist <= zoneR && !protectedPart(b, deckY) && !isSpar(b) && b.max[1] > deckY + clipH; }
// a mast BASE = a spar that reaches down to the deck
export const isMastBase = (b, deckY) => isSpar(b) && b.min[1] < deckY + 1.5 && b.max[1] > deckY + 6;
const overlaps2 = (b, x0, x1, z0, z1) => b.max[0] >= x0 && b.min[0] <= x1 && b.max[2] >= z0 && b.min[2] <= z1;
const segHitsBox = (p, q, b) => { let t0 = 0, t1 = 1; for (let k = 0; k < 3; k++) { const d = q[k] - p[k]; if (Math.abs(d) < 1e-9) { if (p[k] < b.min[k] || p[k] > b.max[k]) return false; } else { let a = (b.min[k] - p[k]) / d, c = (b.max[k] - p[k]) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return false; } } return true; };
const distBox = (p, b) => Math.hypot(...[0, 1, 2].map(k => Math.max(b.min[k] - p[k], 0, p[k] - b.max[k])));

// ---- browser ------------------------------------------------------------------------------------------------------------------------------------------------------------------
export async function mountStages(T, FX, SEA, spec, base) {
  const C = FX.core, cfg = spec.seaStages, file = await (await fetch(new URL(cfg.file ?? 'stories/sea-rope/stages.json', base))).json();
  const sets = cfg.sets ? await (await fetch(new URL(cfg.sets, base))).json() : null;   // STORY SETS (opt-in): stories/sea-rope/sets.json
  const rig = {...RIG, ...(file.light?.rig ?? {}), ...(cfg.rig ?? {})}, raiseTo = cfg.raiseTo ?? file.light?.raiseTo ?? null, errors = [], reports = {};
  if (raiseTo != null) { if (!C.ENV) errors.push('stage light: world.js ENV missing (no sun raise)'); else C.ENV.raiseTo = raiseTo; }
  // ---- 3 the character light rig (shader term on the cast materials only) ----
  const U = C.OC.uniforms, RU = {rigK: {value: new T.Vector4(rig.key, rig.keyEl * D, 0, 0)}, rigF: {value: new T.Vector4(rig.fill, rig.fillEl * D, rig.fillOff * D, 0)}, rigR: {value: new T.Vector4(rig.rim, rig.rimEl * D, rig.rimOff * D, rig.rimPow)},
    rigM: {value: new T.Vector4(0, 0, 0, 0)}, rigKC: {value: new T.Vector3(1, 1, 1)}, rigRC: {value: new T.Vector3(1, 1, 1)}};   // rigM.x = 0: sun-relative (STAGES-1, unchanged); 1: CAMERA-relative art-directed rig (story sets)
  const RIG_GLSL = `
    { vec3 kw = normalize(rigSunDir); float ka = atan(kw.x, kw.z); vec3 rigCol = rigSunCol * .3183099; vec3 rimCol = rigCol * rigRC;
      if (rigM.x > .5) { vec3 cf = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); ka = atan(cf.x, cf.z) + 3.14159265 - rigM.y; rigCol = rigKC * .3183099; rimCol = rigRC * .3183099; }
      vec3 dK = normalize((viewMatrix * vec4(cos(rigK.y) * sin(ka), sin(rigK.y), cos(rigK.y) * cos(ka), 0.)).xyz);
      vec3 dF = normalize((viewMatrix * vec4(cos(rigF.y) * sin(ka + rigF.z), sin(rigF.y), cos(rigF.y) * cos(ka + rigF.z), 0.)).xyz);
      vec3 dR = normalize((viewMatrix * vec4(cos(rigR.y) * sin(ka + rigR.z), sin(rigR.y), cos(rigR.y) * cos(ka + rigR.z), 0.)).xyz);
      vec3 nV = normalize(normal), vV = normalize(vViewPosition);
      outgoingLight += diffuseColor.rgb * rigCol * (rigK.x * max(dot(nV, dK), 0.) + rigF.x * max(dot(nV, dF), 0.)) + rimCol * rigR.x * pow(1. - clamp(abs(dot(nV, vV)), 0., 1.), rigR.w) * max(dot(nV, dR), 0.); }
    #include <opaque_fragment>`;
  const rigged = new Set(), skipped = []; let rigFails = 0;
  const rigMat = m => { if (!m || rigged.has(m)) return; rigged.add(m); if (!(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) { skipped.push(m.type + ':' + (m.name || '?')); return; }
    const prev = m.onBeforeCompile, pk = m.customProgramCacheKey?.bind(m);
    m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); if (!s.fragmentShader.includes('#include <opaque_fragment>')) { rigFails++; errors.push('rig: no opaque_fragment in ' + m.type); return; }
      Object.assign(s.uniforms, RU, {rigSunDir: U.ocKeyDir, rigSunCol: U.ocKeyCol});
      s.fragmentShader = 'uniform vec4 rigK; uniform vec4 rigF; uniform vec4 rigR; uniform vec4 rigM; uniform vec3 rigKC; uniform vec3 rigRC; uniform vec3 rigSunDir; uniform vec3 rigSunCol;\n' + s.fragmentShader.replace('#include <opaque_fragment>', RIG_GLSL); };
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
  const setById = id => sets?.sets?.find(x => x.id === id);
  const stageById = id => file.stages.find(s => s.id === id) ?? (setById(id) ? {id, name: setById(id).name, set: setById(id), ship: setById(id).ship, actorMarks: [], cams: []} : null);
  const camShot = (stage, c) => { const S = shipOf(stage.ship); return {type: c.type, subjects: c.subjects, ...(c.anchor ? {anchor: c.anchor} : {}), angle: {yaw: worldYaw(S, c.yaw), el: c.el}, ...(c.framing ? {framing: c.framing} : {}), move: {kind: 'static'}, beat: c.beat ?? 'story', dur: 1}; };
  // ---- dressing state (undone on the next enter) ----
  let undo = [];
  const restore = () => { for (const f of undo.reverse()) f(); undo = []; };   // LIFO: a later change (the dressing's geometry copy) is undone before the earlier one (the set's)
  const compCache = new WeakMap();
  const partsOf = (mesh, deckY) => { let P = compCache.get(mesh.geometry); if (P) return P; const g = mesh.geometry, ix = g.index.array, {comp, n} = triComponents(ix, g.attributes.position.count), pos = g.attributes.position.array, bb = Array.from({length: n}, () => ({min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9]}));
    for (let t = 0; t < comp.length; t++) { const b = bb[comp[t]]; for (let j = 0; j < 3; j++) { const v = ix[t * 3 + j] * 3; for (let q = 0; q < 3; q++) { const x = pos[v + q]; if (x < b.min[q]) b.min[q] = x; if (x > b.max[q]) b.max[q] = x; } } }
    P = {comp, n, bb, prot: bb.map(b => protectedPart(b, deckY))}; compCache.set(mesh.geometry, P); return P; };

  // the occlusion-fade dressing of a stage (every camera pose of `poses` keeps a free sight line to its subjects + 2.2 studs of air); `clip` (story sets only) adds the head-height clip of the zone
  function dress(stage, poses, rep, clip) {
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
    if (clip) {   // STORY SET: everything fade-able above head height inside the zone goes (sails, rigging, yards, flags); hull / deck / masts / rails / low clutter stay
      const dY = q => q.s.md.deckY, hs = S0.group.getWorldPosition(new T.Vector3()); void hs;
      for (const q of meshes) { const P = partsOf(q.o, dY(q)); for (let c = 0; c < P.n; c++) { const b = P.bb[c], cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, w = q.s.group.localToWorld(new T.Vector3(cx, 0, cz)), l = S0.group.worldToLocal(w), pd = Math.hypot(l.x - clip.centre[0], l.z - clip.centre[1]);
          if (setHides(b, dY(q), clip.clipH, pd, clip.zoneR) && !prot.get(q.o)?.has(c) && !never.has(q.o)) (hide.get(q.o) ?? hide.set(q.o, new Set()).get(q.o)).add(c); } }
      for (const d of dress) { const bb = new T.Box3().setFromObject(d.o), wy = d.s.group.localToWorld(new T.Vector3(0, dY(d), 0)).y, l = S0.group.worldToLocal(bb.getCenter(new T.Vector3()));
        if (!bb.isEmpty() && bb.min.y > wy + clip.clipH && Math.hypot(l.x - clip.centre[0], l.z - clip.centre[1]) <= clip.zoneR) hideDress.add(d.o); }
      rep.clip = {clipH: clip.clipH, zoneR: clip.zoneR, centre: clip.centre.map(v => +v.toFixed(2)), parts: [...hide.values()].reduce((n, x) => n + x.size, 0), dressing: hideDress.size}; }
    const targets = [...meshes.map(q => q.o), ...dress.map(q => q.o)];
    for (const ps of poses) { for (const b of ps.boxes) for (const fx of [.3, .7]) for (const fy of [.15, .5, .9]) for (const fz of [.3, .7]) {
        const Q = new T.Vector3(b.min[0] + (b.max[0] - b.min[0]) * fx, b.min[1] + (b.max[1] - b.min[1]) * fy, b.min[2] + (b.max[2] - b.min[2]) * fz), dir = Q.clone().sub(ps.P), far = dir.length() - .3; if (far <= 0) continue;
        rc.set(ps.P, dir.normalize()); rc.near = 0; rc.far = far; mark(rc.intersectObjects(targets, true), far); }
      for (const d of DIRS) { rc.set(ps.P, d); rc.near = 0; rc.far = 2.2; mark(rc.intersectObjects(targets, true), 2.2); } }
    // apply: this ship's own geometry copy without the hidden parts; dressing objects hidden whole
    for (const [o, set] of hide) { const q = meshes.find(z => z.o === o), P = partsOf(o, q.s.md.deckY), g0 = o.geometry, g = g0.clone(); g.setIndex(keepIndex(g0.index.array, P.comp, set)); o.geometry = g; undo.push(() => { o.geometry = g0; g.dispose(); });
      rep.fade.parts += set.size; for (const c of set) { const b = P.bb[c]; rep.fade.list.push({ship: q.s.i, part: c, centre: b.min.map((v, k) => +((v + b.max[k]) / 2).toFixed(1)), size: b.min.map((v, k) => +(b.max[k] - v).toFixed(1))}); } }
    for (const o of hideDress) { const v = o.visible; o.visible = false; undo.push(() => { o.visible = v; }); rep.fade.dressing++; }
    rep.fade.list = rep.fade.list.slice(0, 60);
  }
  async function enter(id, t = 0, frame = null) {
    const stage = stageById(id); if (!stage) throw Error('stage: unknown ' + id);
    restore(); const rep = {id, marks: {}, fails: [], fade: {parts: 0, dressing: 0, list: []}, light: {raiseTo, rig}, hidden: []};
    C.placeShips(t, {shadows: false}); SEA.frame?.(t, null); C.scene.updateMatrixWorld(true);
    if (stage.set) return enterSet(stage, rep, t, frame);   // STORY SET: its own actor layout, camera setups, head-height clip (below)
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
    dress(stage, poses, rep, null); rep.poses = poses.length; reports[id] = rep; return rep;
  }

  // ================================================================ STORY SETS ================================================================
  const eyesOf = a => { let e = null; a.root.traverse(o => { if (!e && o.name === 'face_decal' && o.isMesh) e = new T.Box3().setFromObject(o).getCenter(new T.Vector3()).toArray(); }); return e; };
  // the actors of the set as the shot kit wants them: world eye point (the face decal), the head height scaled to the figure, the feet, + the horizontal facing
  function setActors(set, ids) {
    return ids.map(id => { const a = actors[id]; if (!a) throw Error('set ' + set.id + ': actor ' + id + ' not built'); const eyes = eyesOf(a); if (!eyes) throw Error('set ' + set.id + ': ' + id + ' has no face_decal (no eye point)');
      const feet = a.root.getWorldPosition(new T.Vector3()), q = a.root.getWorldQuaternion(new T.Quaternion()), f = new T.Vector3(0, 0, 1).applyQuaternion(q), scale = (eyes[1] - feet.y) / (R6.head + R6.torso + 2 - R6.eyeBelowTop);
      return {id, eyes, headH: R6.head * scale, feetY: feet.y, facing: [f.x, f.z], scale}; });
  }
  // one frame of the set: the fixed setup composed from screen terms (engine/shotkit.js setupCamera) from the actors' real positions; no solver, no search
  function setCams(setId, frame, W = 540, H = 960) {
    const set = setById(setId); if (!set) throw Error('set: unknown ' + setId);
    const all = setActors(set, set.actors.map(m => m.actor)), sub = frame.subjects ? frame.subjects.map(id => all.find(a => a.id === id)).filter(Boolean) : frame.setup === 'CU' ? all.filter(a => a.id === (frame.subject ?? set.actors[0].actor)) : all;
    if (!sub.length) throw Error(`set ${setId} frame ${frame.id}: CU subject ${frame.subject} is not on the set`);
    const th = Math.atan2(sub[0].facing[0], sub[0].facing[1]) - (frame.marks?.[sub[0].id]?.turn ?? 0) * D, f = [Math.sin(th), Math.cos(th)], r = setupCamera(frame.setup, sub, {facing: f, yawVariant: frame.yaw ?? 0, aspect: W / H, spec: {...(set.setups?.[frame.setup] ?? {}), ...(frame.spec ?? {})}});   // the camera aims from the interior direction: the first actor's world facing with its own turn taken out (a turned actor must not turn the camera)
    return {...r, actors: sub.map(a => a.id), inputs: sub.map(a => ({id: a.id, eyes: a.eyes.map(v => +v.toFixed(4)), headH: +a.headH.toFixed(4), feetY: +a.feetY.toFixed(4), facing: a.facing.map(v => +v.toFixed(6))})), spec: {setup: frame.setup, yaw: frame.yaw ?? 0, aspect: W / H}};
  }
  // ---- BUILD the set (standalone, set space) --------------------------------------------------------------------------------------------------------------------------
  // Set space: a = camera-right (hull +z * side), b = toward the rail (hull +x * side), y up from the set floor F. The deck patch is size[0] (a) x size[1] (b) studs, its rail edge on the hero's own rail line,
  // placed at the hero ship's deck height at hull z0. Every part is axis-aligned in the hull frame (no group rotation, no handedness traps).
  async function buildSet(set, S, side, rep, frame = null) {
    const CLOTH = ['#2f8f9d', '#e0a83a', '#3a6fb5', '#d98ab0', '#6fae5a', '#8c5ab0', '#f2efe6', '#e07a3a'];   // colourful cloth tints: teal, mustard, blue, pink, green, violet, white, orange (no strong red: the hero's beanie is the only one)
    const v2 = !!frame?.dress;   // opt-in per frame (frame.dress): the dressed set (colourful washing lines, rope coils, nets, more crates / barrels, a taller neighbour hull); frames without it build EXACTLY as before (the golden shots)
    const sp = await import('./seaprops.js'); sp.usePBR(C.heroTex, m => C.OC.patch(m));
    const nbS = other(S), B = S.B, railX = side * B / 2, [LA, LB] = set.size, xc = railX - side * LB / 2, z0 = set.z0, fl = C.walk(S.md, xc, z0), F = (fl?.y ?? S.md.deckY) + (set.lift ?? .12);
    const X = b => xc + side * b, Z = a => z0 + side * a, nm = {};
    const woodOf = (Sh, key, rep_) => { let m = null; Sh.full.traverse(o => { if (!m && o.isMesh) for (const mm of [].concat(o.material)) if (!m && mm?.map && C.isWoodMaterial(mm.name)) m = mm; });
      if (m) { rep.set.wood[key] = 'ship material ' + (m.name || '?'); return m; } rep.set.wood[key] = "PM.wood (the hero's own wood texture set, heroTex.wood): no named hull wood material on this ship"; return sp.PM.wood(); };
    const woodHero = woodOf(S, 'deck'), woodNb = woodOf(nbS, 'flat');
    const mk = (src, rep2, tint) => { const m = src.clone(); for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) { m[k] = m[k].clone(); m[k].wrapS = m[k].wrapT = T.RepeatWrapping; m[k].repeat.set(...rep2); m[k].needsUpdate = true; } if (tint && m.color) m.color.multiplyScalar(tint); return C.OC.patch(m); };
    const grp = new T.Group(); grp.name = 'deck_set'; S.group.add(grp);   // name: the stage dressing never hides a deck_* object
    const cnt = {planks: 0, rails: 0, posts: 0, barrels: 0, crates: 0, mast: 0, hammock: 0, washingLine: 0, flatStrakes: 0};
    const put = (m, shadow = true) => { m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; grp.add(m); return m; };
    const box = (a0, a1, b0, b1, y0, y1, mat) => { const xa = X(b0), xb = X(b1), za = Z(a0), zb = Z(a1); return put(new T.Mesh(new T.BoxGeometry(Math.abs(xb - xa), y1 - y0, Math.abs(zb - za)), mat), true).translateX((xa + xb) / 2).translateY(F + (y0 + y1) / 2).translateZ((za + zb) / 2); };
    const rnd = (i, k = 1) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
    // deck planks (run along a), 1 stud wide, a thin slab under the top so no real deck level shows through
    for (let i = 0; i < LB; i++) { box(-LA / 2, LA / 2, -LB / 2 + i, -LB / 2 + i + .98, -.6, 0, mk(woodHero, [3, 1], .88 + .12 * rnd(i))); cnt.planks++; }
    // rails: along the rail edge (b = +LB/2) and the stage-right end (a = +LA/2): posts every 2 studs, a top bar and a mid bar
    const railMat = mk(woodHero, [2, 1], .9), rb = LB / 2, ra = LA / 2;
    for (let a = -ra; a <= ra + 1e-6; a += 2) { box(a - .15, a + .15, rb - .3, rb, 0, 3, railMat); cnt.posts++; }
    box(-ra, ra, rb - .35, rb + .05, 2.8, 3.1, railMat); box(-ra, ra, rb - .3, rb, 1.4, 1.6, railMat); cnt.rails++;
    for (let b = -rb; b <= rb - 1.9; b += 2.5) { box(ra - .3, ra, b - .15, b + .15, 0, 3, railMat); cnt.posts++; }
    box(ra - .35, ra + .05, -rb, rb, 2.8, 3.1, railMat); box(ra - .3, ra, -rb, rb, 1.4, 1.6, railMat); cnt.rails++;
    // the NEIGHBOUR FLAT: a cut section of a hull side + rail, `gap` studs across the gap from our rail, wood of the neighbour ship; it reaches down toward the sea so a high camera sees a hull, not a floating panel
    const bf = rb + (set.gap ?? 6), flatMat = mk(woodNb, [4, 1], .78);
    const fT = frame?.flatH ? frame.flatH : 4, nbm = [];   // the top of the neighbour flat (4 = the old rail height); frame.flatH is read by every frame (the golden frames carry none); nbm = the flat's meshes (REEL: the sister's ship drifts off, parts/sealine.js)
    if (sets?.nbFlat !== false) {   // opt-in sets.json nbFlat:false (sea-rope, owner 2026-12-17): the REAL sister's ship stands across the gap, no neighbour-flat cheat
    for (let y = -13.5, i = 0; y < fT - 1; y += 1.5, i++) { nbm.push(box(-ra, ra, bf - .25, bf + .25, y, y + 1.5, mk(woodNb, [4, 1], .72 + .12 * rnd(i, 5)))); cnt.flatStrakes++; }
    for (let a = -ra; a <= ra + 1e-6; a += 2) { nbm.push(box(a - .15, a + .15, bf - .25, bf + .1, fT - 1, fT, flatMat)); cnt.posts++; }
    nbm.push(box(-ra, ra, bf - .3, bf + .15, fT - .1, fT + .2, flatMat)); cnt.rails++;
    // REEL (opt-in frame.nbDeck {depth}): the SISTER'S SHIP = a planked deck patch behind the neighbour flat, at our deck level, so a character can stand on it (the flat's rail is then lowered with frame.flatH)
    if (frame?.nbDeck) { const dp = frame.nbDeck.depth ?? 8; for (let i = 0; i < dp; i++) nbm.push(box(-ra, ra, bf + .3 + i, bf + 1.28 + i, -.6, 0, mk(woodNb, [3, 1], .8 + .1 * rnd(i, 3)))); cnt.nbDeck = dp; }
    if (fT > 6) { const dk = mk(woodNb, [1, 1], .35); for (let y = 2; y < fT - 2; y += 3.2) for (let a = -ra + 1.5; a < ra; a += 3) box(a - .45, a + .45, bf - .4, bf - .22, y, y + .9, dk);   // gun ports / dark wales: the hull reads as a hull
      box(-ra, ra, bf - .38, bf - .2, fT * .5, fT * .5 + .35, dk); }
    }
    // the mast base at the back (stage-left, beside the rail): a stump with a collar
    { const g = new T.Mesh(new T.CylinderGeometry(.85, .95, 8.5, 14), mk(woodHero, [2, 2], .95)); g.position.set(X(set.mast?.b ?? 3.4), F + 4.25, Z(set.mast?.a ?? -4.2)); put(g); const c = new T.Mesh(new T.CylinderGeometry(1.15, 1.15, .35, 14), railMat); c.position.set(g.position.x, F + .2, g.position.z); put(c); cnt.mast++; }
    // barrels + crates: the existing deck-prop materials (the fixture's own barrelMat / crateMat)
    for (const q of set.barrels ?? []) { const m = new T.Mesh(new T.CylinderGeometry(.9, .9, 2.4, 14), C.barrelMat); m.position.set(X(q.b), F + 1.2, Z(q.a)); m.rotation.y = rnd(q.a, 9) * 3; put(m); cnt.barrels++; }
    for (const q of set.crates ?? []) { const m = new T.Mesh(new T.BoxGeometry(1.9, 1.9, 1.9), C.crateMat); m.position.set(X(q.b), F + .95, Z(q.a)); m.rotation.y = rnd(q.a, 4) * 1.2; put(m); cnt.crates++; }
    // the hammock and the washing line (parts/seaprops.js, slung between two posts like the deck props of parts/seawire.js), frozen at the set time
    const slung = (kind, A, Bq, H, P0) => { const aA = [X(A.b), Z(A.a)], bB = [X(Bq.b), Z(Bq.a)], L = Math.hypot(bB[0] - aA[0], bB[1] - aA[1]), g = new T.Group(); g.position.set((aA[0] + bB[0]) / 2, F, (aA[1] + bB[1]) / 2); g.rotation.y = Math.atan2(-(bB[1] - aA[1]), bB[0] - aA[0]);
      const prop = kind === 'washingLine' ? sp.SEAPROPS.washingLine({...P0, a: [-L / 2, H, 0], b: [L / 2, H, 0]}) : sp.SEAPROPS.hammock({...P0, len: Math.max(2, L - .8)}); if (kind === 'hammock') prop.position.y = H; g.add(prop); prop.userData.anim?.(set.t ?? 0);
      for (const sg of [-1, 1]) { const post = new T.Mesh(new T.CylinderGeometry(.16, .2, H + .3, 10), sp.PM.wood()); post.position.set(sg * L / 2, (H + .3) / 2, 0); post.castShadow = true; g.add(post); }
      g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } }); grp.add(g); cnt[kind]++; };
    if (set.hammock) slung('hammock', set.hammock.A, set.hammock.B, set.hammock.h ?? 3.2, {w: 2.2});
    if (set.washingLine && !frame?.noLine) slung('washingLine', set.washingLine.A, set.washingLine.B, set.washingLine.h ?? 6.6, v2 ? {items: 9, seed: 5, cols: CLOTH, stripes: [1, 5]} : {});
    if (v2) { slung('washingLine', {a: -9, b: 12.0}, {a: 9, b: 12.0}, 5.9, {items: 10, seed: 11, cols: CLOTH.slice().reverse(), stripes: [2, 6]});
      if (frame.dress === 'dense') slung('washingLine', {a: -9, b: 12.9}, {a: 9, b: 12.9}, 4.7, {items: 11, seed: 17, cols: CLOTH.slice(3).concat(CLOTH.slice(0, 3)), stripes: [0, 4, 8]});
      const coil = (a, b, n = 2) => { const m = new T.MeshStandardMaterial({color: '#b89a6a', roughness: .95}); C.OC.patch(m); for (let k = 0; k < n; k++) { const t = new T.Mesh(new T.TorusGeometry(.62 - k * .04, .16, 8, 22), m); t.rotation.x = Math.PI / 2; t.position.set(X(b), F + .17 + k * .3, Z(a)); put(t, false); } cnt.coils = (cnt.coils ?? 0) + 1; };
      for (const q of [[-2.4, 12.7, 3], [1.4, 12.9, 2], [8.0, 11.0, 3], [-8.6, 10.6, 2]]) coil(q[0], q[1], q[2]);
      const net = (a0, a1, y0, y1) => { const m = new T.MeshStandardMaterial({color: '#a88c5c', roughness: .95}); C.OC.patch(m); const nb = rb - .42; for (let a = a0; a <= a1 + 1e-6; a += .55) box(a - .03, a + .03, nb - .03, nb + .03, y0, y1, m); for (let y = y0; y <= y1 + 1e-6; y += .5) box(a0, a1, nb - .03, nb + .03, y - .03, y + .03, m); cnt.nets = (cnt.nets ?? 0) + 1; };
      net(-7.2, -3.6, .3, 2.8); net(3.8, 7.4, .3, 2.8);
      for (const q of [[-6.4, 12.3], [7.8, 12.1], [-9.6, 11.2]]) { const m = new T.Mesh(new T.CylinderGeometry(.9, .9, 2.4, 14), C.barrelMat); m.position.set(X(q[1]), F + 1.2, Z(q[0])); m.rotation.y = rnd(q[0], 9) * 3; put(m); cnt.barrels++; }
      for (const q of [[5.4, 12.6, 0], [5.5, 12.6, 1.9], [-8.0, 12.2, 0], [9.8, 10.4, 0]]) { const m = new T.Mesh(new T.BoxGeometry(1.9, 1.9, 1.9), C.crateMat); m.position.set(X(q[1]), F + .95 + q[2], Z(q[0])); m.rotation.y = rnd(q[0], 4) * 1.2; put(m); cnt.crates++; } }
    // practical LANTERNS (coloured emissive cores + a soft additive glow, set.lanterns [{a, b, y, col, sc?}]; frames with frame.dress add warm ones inside their own frame, see frameDress): visible lights in the set, no scene lights, nothing camera-attached
    let glowTex = null, darkM = null;
    const lantern = q => { if (!glowTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64); glowTex = new T.CanvasTexture(cv); darkM = new T.MeshStandardMaterial({color: 0x2a2018, roughness: .8}); }
      const g = new T.Group(); g.position.set(X(q.b), F + q.y, Z(q.a)); if (q.sc) g.scale.setScalar(q.sc); const col = new T.Color(...q.col);
      const core = new T.Mesh(new T.CylinderGeometry(.2, .2, .5, 12), new T.MeshBasicMaterial({color: col})); g.add(core); const cap = new T.Mesh(new T.ConeGeometry(.3, .22, 12), darkM); cap.position.y = .36; g.add(cap); const base = new T.Mesh(new T.CylinderGeometry(.25, .25, .08, 12), darkM); base.position.y = -.28; g.add(base);
      const glow = new T.Sprite(new T.SpriteMaterial({map: glowTex, color: col, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: .85})); glow.scale.set(2.4, 2.4, 1); g.add(glow);
      g.traverse(o => { o.frustumCulled = false; }); grp.add(g); g.updateMatrixWorld(true); cnt.lanterns = (cnt.lanterns ?? 0) + 1; return g; };
    for (const q of set.lanterns ?? []) lantern(q);
    grp.updateMatrixWorld(true); undo.push(() => { grp.parent?.remove(grp); grp.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); });
    // HIDE the real hero geometry inside the set's bounds: triangles whose centroid lies in the footprint column (+ margin) at or above the real deck, and the deck dressing (crates, barrels, flags) in it
    const mA = LA / 2 + .3, mB = LB / 2 + .3, hid = {tris: 0, dressing: 0, meshes: 0};
    S.full.traverse(o => { if (!o.isMesh || !o.geometry.index || !o.geometry.attributes.position) return; const g0 = o.geometry, ix = g0.index.array, ps = g0.attributes.position.array, keep = [];
      for (let t = 0; t < ix.length; t += 3) { const i0 = ix[t] * 3, i1 = ix[t + 1] * 3, i2 = ix[t + 2] * 3, cx = (ps[i0] + ps[i1] + ps[i2]) / 3, cy = (ps[i0 + 1] + ps[i1 + 1] + ps[i2 + 1]) / 3, cz = (ps[i0 + 2] + ps[i1 + 2] + ps[i2 + 2]) / 3, a = (cz - z0) * side, b = (cx - xc) * side;
        if (Math.abs(a) <= mA && b >= -mB && b <= mB && cy > F - .12 - .45) hid.tris++; else keep.push(ix[t], ix[t + 1], ix[t + 2]); }
      if (keep.length !== ix.length) { const g = g0.clone(); g.setIndex(keep); o.geometry = g; hid.meshes++; undo.push(() => { o.geometry = g0; g.dispose(); }); } });
    for (const ch of S.group.children) { if (ch === S.full || ch === S.lod || ch === grp || ch.name?.startsWith('deck_')) continue; const l = new T.Vector3(); ch.getWorldPosition(l); S.group.worldToLocal(l);
      if (Math.abs((l.z - z0) * side) <= mA + 1 && (l.x - xc) * side >= -mB - 1 && (l.x - xc) * side <= mB + 1 && l.y > F - 1) { const v = ch.visible; ch.visible = false; undo.push(() => { ch.visible = v; }); hid.dressing++; } }
    rep.set = {...rep.set, id: set.id, ship: set.ship, side, railX: +railX.toFixed(2), xc: +xc.toFixed(2), z0, floorY: +F.toFixed(2), floorFrom: fl ? 'deck hit at the set centre' : 'ship md.deckY (no deck hit at the set centre)', size: set.size, gap: set.gap ?? 6, built: cnt, hidden: hid};
    return {xc, z0, F, X, Z, lantern, put, grp, rb, bf, LA, LB, rnd, nbm, side, S};
  }
  // FRAME DRESS (opt-in frame.dress; deck-set match 2026-12-10): from THIS frame's solved camera, (1) 2-3 WARM lanterns on the rail / neighbour-hull posts that land inside the frame, clear of the actors, scaled with distance so they read; (2) low props (crates, barrels,
  // rope coils) on the floor in the lower frame so little bare planking shows: a prop is only placed where its base lands below every actor's feet line on screen or clear of the actors in x. Pure in the frame data (no clock, no Math.random).
  function frameDress(set, frame, G, side) {
    const r = setCams(set.id, frame, 540, 960), cam = {position: r.cam.position, target: r.cam.target, fov: r.cam.fov}, A = 540 / 960, th = Math.tan(cam.fov * D / 2);
    const P = new T.Vector3(...cam.position), f = new T.Vector3(...cam.target).sub(P).normalize(), rr = new T.Vector3().crossVectors(f, new T.Vector3(0, 1, 0)).normalize(), u = new T.Vector3().crossVectors(rr, f);
    // WORLD FIX (frame.worldFix): the set is built in the hero ship's GROUP frame while the solved camera is in WORLD coordinates; the first dressed frames (the golden ones) projected group-frame points with the world camera (nothing landed in frame: no lanterns, no props) and are frozen that way.
    const gw = frame.worldFix ? shipOf(set.ship).group : null, toW = a => (gw ? gw.localToWorld(new T.Vector3(...a)).toArray() : a), Pl = gw ? gw.worldToLocal(P.clone()) : P, dirL = d => (gw ? gw.worldToLocal(P.clone().add(d)).sub(Pl) : d);
    const proj = p => projectPt(cam, p, A), act = Object.entries(r.numbers.actors).map(([id, n]) => ({id, x: n.x, hw: 1.15 / (2 * n.depth * th * A) + .03, foot: n.eyeY + 4.65 * n.head / 1.2, top: n.eyeY - .55 * n.head / 1.2}));
    const free = (x, pad = 0) => act.every(q => Math.abs(x - q.x) > q.hw + pad), footMax = Math.max(...act.map(q => q.foot));
    const out = {lanterns: [], props: []}, fT = frame.flatH ?? 4;
    const cand = []; for (let a = -G.LA / 2; a <= G.LA / 2 + 1e-6; a += 2) { cand.push({a, b: G.rb - .15, y: 3.5}); if (!frame.flatH) cand.push({a, b: G.bf - .1, y: fT + .35}); }
    if (frame.flatH) for (let a = -G.LA / 2 + 1.5; a < G.LA / 2; a += 3) for (const y of [4.6, 7.2, 9.8]) if (y < fT - 1) cand.push({a, b: G.bf - .55, y});
    const seen = cand.map(q => { const w = [G.X(q.b), G.F + q.y, G.Z(q.a)], s = proj(toW(w)); return {...q, s}; }).filter(q => q.s.z > 0 && q.s.x > .1 && q.s.x < .9 && q.s.y > .06 && q.s.y < .8 && free(q.s.x, .02));
    const WARM = [[1, .62, .2], [1, .78, .32], [1, .5, .16]], used = new Set(), dense = frame.dress === 'dense';
    if (frame.lanternsV2) {   // LANTERNS v2: hung in FRONT of the cloth line (plane b = 11.5), at screen points in the upper background, clear of the actors (x) or above their heads; each with a cord up to the line; every one logged
      const hang = (xS, yS, k) => { const ray = dirL(f.clone().add(rr.clone().multiplyScalar((2 * xS - 1) * th * A)).add(u.clone().multiplyScalar((1 - 2 * yS) * th))), bw = G.X(11.5), t = (bw - Pl.x) / ray.x; if (!(t > 0)) return null; const w = Pl.clone().add(ray.clone().multiplyScalar(t)); w.y = Math.min(G.F + 5.4, Math.max(G.F + 3.8, w.y)); return w; };
      const headTop = Math.min(...act.map(q => q.top)); let k2 = 0;
      for (const [xS, yS] of [[.13, .27], [.87, .27], [.5, .14], [.3, .2], [.7, .2]]) { if (out.lanterns.filter(q => q.v2).length >= 3) break; const w = hang(xS, yS, k2); if (!w) continue; const s1 = proj(toW([w.x, w.y, w.z])); if (!(s1.z > 0 && s1.x > .06 && s1.x < .94 && s1.y > .05 && s1.y < .7)) continue; if (!(free(s1.x, .02) || s1.y < headTop - .06)) continue;
        const a = (w.z - G.Z(0)) * side, b = (w.x - G.X(0)) * side, g = G.lantern({a, b, y: w.y - G.F, col: WARM[k2 % 3], sc: Math.min(2.6, Math.max(1.3, s1.z / 9))}); const cord = new T.Mesh(new T.CylinderGeometry(.03, .03, 2, 6), new T.MeshBasicMaterial({color: 0x3a2a18})); cord.position.copy(g.position); cord.position.y += 1.3; G.put(cord, false); k2++;
        out.lanterns.push({v2: true, set: {a: +a.toFixed(2), b: +b.toFixed(2), y: +(w.y - G.F).toFixed(2)}, world: toW([w.x, w.y, w.z]).map(v => +v.toFixed(2)), screen: {x: +s1.x.toFixed(3), y: +s1.y.toFixed(3)}, inFrame: true}); } }
    for (const q of set.lanterns ?? []) { const w = [G.X(q.b), G.F + q.y, G.Z(q.a)], s1 = proj(toW(w)); out.lanterns.push({static: true, set: {a: q.a, b: q.b, y: q.y}, world: toW(w).map(v => +v.toFixed(2)), screen: {x: +s1.x.toFixed(3), y: +s1.y.toFixed(3)}, inFrame: s1.z > 0 && s1.x > 0 && s1.x < 1 && s1.y > 0 && s1.y < 1}); }   // every lantern of the set: where it is and whether this frame sees it
    if (!frame.lanternsV2) [.16, .5, .84].forEach((tx, k) => { const best = seen.filter(q => !used.has(q)).sort((p, q) => Math.abs(p.s.x - tx) - Math.abs(q.s.x - tx))[0]; if (!best) return; used.add(best); G.lantern({a: best.a, b: best.b, y: best.y, col: WARM[k], sc: Math.min(2.6, Math.max(1, best.s.z / 11))}); out.lanterns.push({placed: true, set: {a: best.a, b: best.b, y: best.y}, screen: {x: +best.s.x.toFixed(3), y: +best.s.y.toFixed(3)}, inFrame: true}); });
    const mk = new T.MeshStandardMaterial({color: '#b89a6a', roughness: .95}); C.OC.patch(mk);
    const marks = set.actors.map(m => { const q = frame.marks?.[m.actor] ?? m; return [q.a ?? m.a, (set.size[1] / 2 - (set.groupIn ?? 4.5)) + (q.b ?? m.b)]; }), taken = [];
    let k = 0; const ROWS = dense ? [.64, .69, .74, .79, .84, .89, .94, .99] : [.66, .74, .82, .90, .97], COLS = dense ? [.07, .2, .34, .5, .66, .8, .93] : [.12, .32, .5, .68, .88], sep = dense ? 1.05 : 1.5;
    for (const yS of ROWS) for (const xS of COLS) { k++; const xx = xS + (Math.round(yS * 100) % 2 ? .07 : -.03) + G.rnd(k, 2) * .06 - .03;
      const ray = dirL(f.clone().add(rr.clone().multiplyScalar((2 * xx - 1) * th * A)).add(u.clone().multiplyScalar((1 - 2 * yS) * th))); if (!(ray.y < -1e-4)) continue; const t = (G.F - Pl.y) / ray.y, w = Pl.clone().add(ray.multiplyScalar(t));
      const a = (w.z - G.Z(0)) * side, b = (w.x - G.X(0)) * side; if (Math.abs(a) > G.LA / 2 - 1.2 || b < -G.LB / 2 + 1.2 || b > G.rb - 3) continue;
      if (marks.some(m => Math.hypot(m[0] - a, m[1] - b) < 1.9) || taken.some(q => Math.hypot(q[0] - a, q[1] - b) < sep) || (dense && Pl.distanceTo(w) < 3.6)) continue;
      const s0 = proj(toW([w.x, G.F, w.z])); if (!(s0.y > footMax + .03 || free(s0.x, .05))) continue; taken.push([a, b]);
      const kind = dense && Math.abs(xS - .5) > .38 ? 4 : Math.floor(G.rnd(k, 7) * 4);
      if (kind === 4) { const m = new T.Mesh(new T.CylinderGeometry(.9, .9, 2.4, 14), C.barrelMat); m.position.set(w.x, G.F + 1.2, w.z); G.put(m); const c2 = new T.Mesh(new T.BoxGeometry(1.5, 1.5, 1.5), C.crateMat); c2.position.set(w.x, G.F + 3.15, w.z); c2.rotation.y = G.rnd(k, 4) * 1.5; G.put(c2); }   // frame-edge stack: a barrel with a crate on it
      else if (kind === 0) { const m = new T.Mesh(new T.BoxGeometry(1.4, 1.4, 1.4), C.crateMat); m.position.set(w.x, G.F + .7, w.z); m.rotation.y = G.rnd(k, 4) * 1.5; G.put(m); }
      else if (kind === 1) { const m = new T.Mesh(new T.CylinderGeometry(.65, .65, 1.8, 14), C.barrelMat); m.position.set(w.x, G.F + .9, w.z); G.put(m); }
      else { for (let i = 0; i < (kind === 2 ? 3 : 2); i++) { const c = new T.Mesh(new T.TorusGeometry(.6 - i * .04, .16, 8, 22), mk); c.rotation.x = Math.PI / 2; c.position.set(w.x, G.F + .17 + i * .3, w.z); G.put(c, false); } }
      out.props.push({a: +a.toFixed(1), b: +b.toFixed(1), kind}); }
    return out;
  }
  let lastG = null;   // REEL: the built set's frame (X / Z / F, the neighbour flat meshes) for parts/sealine.js
  async function enterSet(stage, rep, t = 0, frame = null) {   // frame (opt-in): this frame's own actor marks (frame.marks {ACTOR: {a, b, turn}}) and clip (frame.clip {clipH, zoneR}); poses of this frame only
    const set = stage.set, S = shipOf(set.ship), side = sideOf(S);
    if (!S) { rep.fails.push('set ' + set.id + ': no ship ' + set.ship); reports[set.id] = rep; return rep; }
    if (!(S.B > 0)) { rep.fails.push('set ' + set.id + ': the ship has no beam (S.B)'); reports[set.id] = rep; return rep; }
    const inSet = new Set(set.actors.map(m => m.actor));
    for (const [aid, a] of Object.entries(actors)) { const was = {vis: a.root.visible, parent: a.root.parent, pos: a.root.position.clone(), ry: a.root.rotation.y}; undo.push(() => { was.parent?.add(a.root); a.root.position.copy(was.pos); a.root.rotation.y = was.ry; a.root.visible = was.vis; });
      if (!inSet.has(aid)) { a.root.visible = false; rep.hidden.push(aid); } }
    rep.set = {wood: {}}; let G;
    try { G = await buildSet(set, S, side, rep, frame); } catch (e) { rep.fails.push('set ' + set.id + ' build: ' + String(e.message).slice(0, 300)); reports[set.id] = rep; return rep; }
    lastG = G;
    // actor marks in SET coordinates (open deck by construction), facing the camera side (the interior)
    const gb = (set.size[1] / 2 - (set.groupIn ?? 4.5));   // the group centre, b from the patch centre
    for (const m of set.actors) { const a = actors[m.actor]; if (!a) { rep.fails.push(`set mark ${m.actor}: actor not built`); continue; }
      const mk = {...m, ...(frame?.marks?.[m.actor] ?? {})}; S.group.add(a.root); a.root.position.set(G.X(gb + mk.b), G.F, G.Z(mk.a)); a.root.visible = true; a.root.rotation.y = -side * Math.PI / 2 + (mk.turn ?? 0) * D;   // turn: degrees toward the camera's right
      const cr = crewOf(m.actor); if (cr) { cr.x = a.root.position.x; cr.y = G.F; cr.z = a.root.position.z; }
      rep.marks[m.actor] = {actor: m.actor, ship: set.ship, x: +a.root.position.x.toFixed(2), y: +G.F.toFixed(2), z: +a.root.position.z.toFixed(2), a: mk.a, b: gb + mk.b, turn: mk.turn ?? 0}; }
    C.scene.updateMatrixWorld(true);
    if (rep.fails.length) { reports[set.id] = rep; return rep; }
    if (frame?.dress) { try { rep.dressed = frameDress(set, frame, G, side); } catch (e) { rep.fails.push('frame dress ' + frame.id + ': ' + String(e.message).slice(0, 300)); reports[set.id] = rep; return rep; } C.scene.updateMatrixWorld(true); }
    const W = 540, H = 960, poses = [];
    for (const fr of (frame ? [frame] : set.frames).filter(q => q.setup)) { const r = setCams(set.id, fr, W, H), R = resolveSubjects(T, SEA, FX, C.scene, r.actors); poses.push({id: fr.id, P: new T.Vector3(...r.cam.position), boxes: R.subjects.map(q => q.box)}); }
    dress(stage, poses, rep, {clipH: frame?.clip?.clipH ?? set.clipH ?? 6, zoneR: frame?.clip?.zoneR ?? set.zoneR ?? 30, centre: [G.xc, G.z0]}); rep.poses = poses.length; reports[set.id] = rep; return rep;
  }
  // the numbers of one rendered set frame (after renderFrameSea left the camera on its pose): per character height % of the frame (full box + head-to-waist), face visible, body unoccluded, camera clearance
  async function measureSet(setId, frame, w, h) {
    const G = await import('./seagate.js'), set = setById(setId), r = setCams(setId, frame, w, h), cam = {position: r.cam.position, target: r.cam.target, fov: r.cam.fov}, A = w / h;
    G.ctx.camera = C.camera; C.scene.updateMatrixWorld(true);
    const R = resolveSubjects(T, SEA, FX, C.scene, r.actors), ctx = {renderer: C.renderer, scene: C.scene, camera: C.camera, group: C.scene}, huge = [];
    C.scene.traverse(o => { if (o.isMesh && o.visible && (o.geometry.boundingSphere?.radius ?? 0) * Math.max(o.scale.x, o.scale.y, o.scale.z) > 1500) huge.push(o); }); huge.forEach(o => { o.visible = false; });
    const each = {}; let clear = null;
    try { const test = makeTest(T, C.scene, C.camera, R.roots); clear = +test({position: cam.position}).clear.toFixed(2);
      const M = G.measureGroup(T, ctx, Object.fromEntries(r.actors.map(id => [id, R.roots[id]])), w, h);
      for (const e of M.each) { const q = R.subjects.find(x => x.name === e.id), eyes = setActors(set, [e.id])[0].eyes, s = screenOfEyes(cam, eyes, A), inFrame = s.z > 0 && s.x >= 0 && s.x <= 1 && s.y >= 0 && s.y <= 1;
        each[e.id] = {inFrame, face: e.face, features: e.faceFeatures ?? null, faceGrid: e.faceGrid ?? null, body: e.unocc, cut: e.cut, height: +heightFrac(cam, q.box, A).toFixed(3), eyes: {x: +s.x.toFixed(3), y: +s.y.toFixed(3)}, num: r.numbers.actors[e.id] ?? null}; } }
    finally { huge.forEach(o => { o.visible = true; }); }
    return {id: frame.id, setup: frame.setup, yaw: frame.yaw ?? 0, light: frame.light, clear, each, numbers: {dist: r.numbers.dist, roll: r.numbers.roll, err: r.numbers.err, horizon: r.numbers.horizon, camY: r.numbers.camY, cam: r.numbers.cam}};
  }
  // REEL: face / body numbers of any actors in the frame the renderer LAST drew (call it after renderFrameSea: the camera is then on its pose; the old reel measured before the first render and read 0.00)
  async function measureView(ids, w, h) { const G = await import('./seagate.js'); G.ctx.camera = C.camera; C.scene.updateMatrixWorld(true);
    const R = resolveSubjects(T, SEA, FX, C.scene, ids), ctx = {renderer: C.renderer, scene: C.scene, camera: C.camera, group: C.scene}, huge = [];
    C.scene.traverse(o => { if (o.isMesh && o.visible && (o.geometry.boundingSphere?.radius ?? 0) * Math.max(o.scale.x, o.scale.y, o.scale.z) > 1500) huge.push(o); }); huge.forEach(o => { o.visible = false; });
    try { const M = G.measureGroup(T, ctx, Object.fromEntries(ids.map(id => [id, R.roots[id]])), w, h); return M.each.map(e => ({id: e.id, face: e.face, features: e.faceFeatures ?? null, body: e.unocc, cut: e.cut})); } finally { huge.forEach(o => { o.visible = true; }); } }
  const screenOfEyes = (cam, eyes, A) => projectPt(cam, eyes, A);
  const projectPt = (cam, p, A) => { const f = new T.Vector3(...cam.target).sub(new T.Vector3(...cam.position)).normalize(), rr = new T.Vector3().crossVectors(f, new T.Vector3(0, 1, 0)).normalize(), u = new T.Vector3().crossVectors(rr, f), e = new T.Vector3(...p).sub(new T.Vector3(...cam.position)), z = e.dot(f), ty = Math.tan(cam.fov * D / 2);
    return {x: (e.dot(rr) / z / (ty * A) + 1) / 2, y: (1 - e.dot(u) / z / ty) / 2, z}; };
  // the ONE episode exposure (core EXPO, the same number for every frame); returns the previous value
  const setExposure = v => { const o = C.EXPO.v; if (v != null) C.EXPO.v = v; return o; };
  // art-directed rig: set the camera-relative rig (setRig(null) restores the sun-relative STAGES-1 rig)
  function setRig(o) {
    if (!o) { RU.rigM.value.set(0, 0, 0, 0); RU.rigK.value.set(rig.key, rig.keyEl * D, 0, 0); RU.rigF.value.set(rig.fill, rig.fillEl * D, rig.fillOff * D, 0); RU.rigR.value.set(rig.rim, rig.rimEl * D, rig.rimOff * D, rig.rimPow); RU.rigKC.value.set(1, 1, 1); RU.rigRC.value.set(1, 1, 1); return; }
    RU.rigM.value.set(o.mode === 'camera' ? 1 : 0, (o.keyOff ?? 45) * D, 0, 0); RU.rigK.value.set(o.key, (o.keyEl ?? 45) * D, 0, 0); RU.rigF.value.set(o.fill, (o.fillEl ?? 15) * D, (o.fillOff ?? 95) * D, 0); RU.rigR.value.set(o.rim, (o.rimEl ?? 30) * D, (o.rimOff ?? 225) * D, o.rimPow ?? 2.5);
    RU.rigKC.value.set(...(o.keyCol ?? [1, 1, 1])); RU.rigRC.value.set(...(o.rimCol ?? [1, 1, 1])); }
  // REEL (custom set cameras): the camera clearance of a world position in the built set (the same test as measureSet: the nearest visible geometry, the actors excluded)
  const clearAt = (position, ids = []) => { C.scene.updateMatrixWorld(true); const R = resolveSubjects(T, SEA, FX, C.scene, ids), huge = [];
    C.scene.traverse(o => { if (o.isMesh && o.visible && (o.geometry.boundingSphere?.radius ?? 0) * Math.max(o.scale.x, o.scale.y, o.scale.z) > 1500) huge.push(o); }); huge.forEach(o => { o.visible = false; });
    try { return +makeTest(T, C.scene, C.camera, R.roots)({position}).clear.toFixed(2); } finally { huge.forEach(o => { o.visible = true; }); } };
  // ================================================================ LAYOUT (opt-in; docs/STORYBOARD.md, engine/sealayout.js) ================================================================
  // The reel's LAYOUT camera mode: the REAL hero ship + the REAL fleet (no story set), the cast on the board's marks. enterLayout(t, cast) places the cast (board scene studs -> the hero hull frame by ONE anchor
  // transform: x = keel toward the bow, z = across the gap, y = up from the deck), parents each actor to the real ship whose deck is under its mark (the sister on HER ship, the mothers on the next ship) and
  // returns the frame F; layoutDress(poses) then hides what blocks the lens (the same occlusion-fade dressing the sets use, no head-height clip), so the camera stays EXACTLY on the board's numbers.
  async function enterLayout(t, cast) {
    const L = await import('../engine/sealayout.js');
    restore(); const rep = {id: 'LAYOUT', marks: {}, fails: [], fade: {parts: 0, dressing: 0, list: []}, light: {raiseTo, rig}, hidden: [], placed: {}};
    C.placeShips(t, {shadows: false}); SEA.frame?.(t, null); C.scene.updateMatrixWorld(true);
    const S = C.hero, side = sideOf(S), zs = [S.md.xz(-1, 0)[1], S.md.xz(1, 0)[1]], F = {...L.frameOf({side, B: S.B, zA: (zs[0] + zs[1]) / 2, bowSign: 1}), deckY: S.md.deckY};   // hull frame: z = bow (md.xz: u > 0 = the bow)
    const inCast = new Set(cast.map(c => c.id));
    for (const [aid, a] of Object.entries(actors)) { const was = {vis: a.root.visible, parent: a.root.parent, pos: a.root.position.clone(), ry: a.root.rotation.y}; undo.push(() => { was.parent?.add(a.root); a.root.position.copy(was.pos); a.root.rotation.y = was.ry; a.root.visible = was.vis; });
      if (!inCast.has(aid)) { a.root.visible = false; rep.hidden.push(aid); } }
    const others = C.ships.filter(x => x !== S);
    for (const c of cast) { const a = actors[c.id]; if (!a) { rep.fails.push(`layout: actor ${c.id} not built`); continue; }
      const h = L.toHull(F, c.pos), hp = new T.Vector3(h[0], F.deckY + h[1], h[2]), w = S.group.localToWorld(hp.clone());
      let host = S, local = hp.clone(), ground = null, kind = 'floating';
      const cand = [S, ...others.slice().sort((p, q) => p.group.position.distanceTo(w) - q.group.position.distanceTo(w)).slice(0, 6)];
      for (const sh of cand) { const l = sh === S ? hp.clone() : sh.group.worldToLocal(w.clone()), g = C.walk(sh.md, l.x, l.z); if (g && Math.abs(g.y - l.y) < 7) { host = sh; ground = g; local = new T.Vector3(l.x, c.pos[1] > .5 ? l.y : g.y, l.z); kind = sh === S ? 'hero deck' : sh === C.nb ? 'nb deck' : 'ship ' + sh.i + ' deck'; break; } }
      const yh = L.yawHull(F, c.yaw) * D, dw = new T.Vector3(Math.sin(yh), 0, Math.cos(yh)).transformDirection(S.group.matrixWorld), dl = dw.clone().transformDirection(host.group.matrixWorld.clone().invert());
      host.group.add(a.root); a.root.position.copy(local); a.root.rotation.set(0, Math.atan2(dl.x, dl.z), 0); a.root.visible = true; if (c.face) a.root.userData.layoutFace = c.face;
      rep.placed[c.id] = {kind, host: host === S ? 'hero' : host === C.nb ? 'nb' : 'ship' + host.i, local: local.toArray().map(v => +v.toFixed(2)), hull: [h[0], F.deckY + h[1], h[2]].map(v => +v.toFixed(2)), dy: ground ? +(local.y - hp.y).toFixed(2) : null}; }
    C.scene.updateMatrixWorld(true);
    // the story's frame for parts/sealine.js (board x = a, board z = b): P([a, b, y]) = (X(b), deck + y, Z(a)) in the hero hull frame
    lastG = {S, grp: S.group, side, F: F.deckY, xc: 0, z0: F.zA, X: b => side * (F.B / 2 + b), Z: a => F.zA + F.bowSign * a, lantern: () => new T.Group(), put: () => {}, nbm: [], rnd: () => .5, LA: 1e3, LB: 1e3, rb: 1e3, layout: F};
    reports.LAYOUT = rep; return {rep, F};
  }
  // poses = [{p: [x, y, z] in the hero hull frame, ids: [actor ids it must see]}]; dresses the stage for every pose (a free sight line to each actor + 2.2 studs of air around the camera)
  function layoutDress(poses, rep = reports.LAYOUT) {
    const P = poses.map(q => ({P: C.hero.group.localToWorld(new T.Vector3(...q.p)), boxes: q.ids.map(id => actors[id]).filter(a => a?.root.visible).map(a => { const b = new T.Box3().setFromObject(a.root); return {min: b.min.toArray(), max: b.max.toArray()}; })}));
    for (const [id, m] of Object.entries(rep.placed)) if (m.host === 'hero' || m.host === 'nb') rep.marks[id] = {actor: id, ship: m.host, x: m.local[0], y: m.local[1], z: m.local[2]};
    dress({ship: 'hero'}, P, rep, null); C.scene.updateMatrixWorld(true); return rep.fade;
  }
  SEA.stage = {data: file, sets, enter, enterLayout, layoutDress, last: () => lastG, measureView, clearAt, setCams, measureSet, setRig, setExposure, camShot: (sid, cid) => { const s = stageById(sid); return camShot(s, s.cams.find(c => c.id === cid)); }, rig: {...rig, materials: rigged.size, skipped: skipped.slice(0, 8), fails: () => rigFails}, raiseTo, reports, errors};
  return SEA.stage;
}
