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
//   The patch slides along the rail (choosePatch, pure) to hold as many of the needs as possible (hammock, washing line, a mast base, barrels, 3 open actor marks, camera + sight-line clearance of the props); every need that is NOT
//   met is REPORTED by name (never faked). FIXED SETUPS (engine/shotkit.js setupCamera: MED / CU / WIDE, composed from screen terms, no solver) are computed from the actors' real eye positions;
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
// where along the rail the set stands. Hull-local frame: the rail at x = railX, the set's inside = -side. Set frame: a = camera-right (+z * side), b = toward the rail (+x * side). Returns the best z0 (centre of the patch along the hull)
// and the report of every need: {z0, score, needs: {name: bool}, why: [...], cams: [{id, p, clear}]}. items = [{name, min, max}] hull-local boxes (hammock, washingLine); masts = [[x, z]]; barrels = [[x, z]];
// marks = [{id, a, b}] set-frame offsets of the group; fits(x, z) = the figure fits there (open deck); camOffs = [{id, a, b}] set-frame camera offsets (nominal MED / CU / WIDE x yaw variants); eyeY / camY heights above the deck.
export function choosePatch({side = 1, railX, size = [14, 10], zRange, items = [], masts = [], barrels = [], marks, fits, camOffs = [], eyeY = 4.4, camY = 3.7, groupIn = 4.5, reach = 4, step = .5, clearMin = 2.3, deckY = 0}) {
  const xg = railX - side * groupIn, hx = [Math.min(railX, railX - side * size[1]), Math.max(railX, railX - side * size[1])]; let best = null;
  for (let z0 = zRange[0]; z0 <= zRange[1] + 1e-9; z0 += step) {
    const zs = [z0 - size[0] / 2, z0 + size[0] / 2], needs = {rail: true}, why = [];
    for (const it of items) { const b = {min: [it.min[0], 0, it.min[2]], max: [it.max[0], 0, it.max[2]]}; needs[it.name] = overlaps2(b, hx[0] - .5, hx[1] + .5, zs[0] - .5, zs[1] + .5); if (!needs[it.name]) why.push(it.name + ' outside the patch'); }
    needs.mastBase = masts.some(([x, z]) => x >= hx[0] - reach && x <= hx[1] + reach && z >= zs[0] - reach && z <= zs[1] + reach); if (!needs.mastBase) why.push('no mast base within ' + reach + ' studs of the patch');
    needs.barrels = barrels.some(([x, z]) => x >= hx[0] && x <= hx[1] && z >= zs[0] && z <= zs[1]); if (!needs.barrels) why.push('no barrel in the patch');
    const mk = marks.map(m => ({id: m.id, x: xg + side * m.b, z: z0 + side * m.a})); needs.marks = mk.every(m => fits(m.x, m.z)); if (!needs.marks) why.push('actor mark not open: ' + mk.filter(m => !fits(m.x, m.z)).map(m => m.id).join(','));
    const cams = camOffs.map(c => { const p = [xg + side * c.b, deckY + camY, z0 + side * c.a], clear = Math.min(99, ...items.map(it => distBox(p, it))); let blocked = false;
      for (const m of mk) for (const it of items) if (segHitsBox(p, [m.x, deckY + eyeY, m.z], it)) blocked = true; return {id: c.id, p, clear: +clear.toFixed(2), blocked}; });
    needs.camClear = cams.every(c => c.clear >= clearMin && !c.blocked); if (!needs.camClear) why.push('camera too close to / behind a prop: ' + cams.filter(c => c.clear < clearMin || c.blocked).map(c => c.id).join(','));
    const hard = needs.marks ? 1 : 0, sc = hard * 1000 + Object.values(needs).filter(Boolean).length * 100 + (needs.camClear ? 50 : 0) - Math.abs(z0 - (zRange[0] + zRange[1]) / 2) * .01;
    if (!best || sc > best.score) best = {z0, score: sc, needs, why, cams, group: [xg, z0]}; }
  return best;
}
// the set-frame offsets of a camera for a setup distance and yaw variant (degrees): a = right, b = toward the rail; the camera stands `dist` studs from the group centre on the interior side, turned by yaw round it
export const camOffset = (dist, yaw) => ({a: -dist * Math.sin(yaw * Math.PI / 180), b: -dist * Math.cos(yaw * Math.PI / 180)});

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
  const restore = () => { for (const f of undo) f(); undo = []; };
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
  async function enter(id, t = 0) {
    const stage = stageById(id); if (!stage) throw Error('stage: unknown ' + id);
    restore(); const rep = {id, marks: {}, fails: [], fade: {parts: 0, dressing: 0, list: []}, light: {raiseTo, rig}, hidden: []};
    C.placeShips(t, {shadows: false}); SEA.frame?.(t, null); C.scene.updateMatrixWorld(true);
    if (stage.set) return enterSet(stage, rep, t);   // STORY SET: its own actor layout, camera setups, head-height clip (below)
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
    const all = setActors(set, set.actors.map(m => m.actor)), sub = frame.setup === 'CU' ? all.filter(a => a.id === (frame.subject ?? set.actors[0].actor)) : all;
    if (!sub.length) throw Error(`set ${setId} frame ${frame.id}: CU subject ${frame.subject} is not on the set`);
    const f = sub[0].facing, r = setupCamera(frame.setup, sub, {facing: f, yawVariant: frame.yaw ?? 0, aspect: W / H, spec: set.setups?.[frame.setup] ?? null});
    return {...r, actors: sub.map(a => a.id), inputs: sub.map(a => ({id: a.id, eyes: a.eyes.map(v => +v.toFixed(4)), headH: +a.headH.toFixed(4), feetY: +a.feetY.toFixed(4), facing: a.facing.map(v => +v.toFixed(6))})), spec: {setup: frame.setup, yaw: frame.yaw ?? 0, aspect: W / H}};
  }
  async function enterSet(stage, rep) {
    const set = stage.set, S = shipOf(set.ship), side = sideOf(S), ctrl = {};
    if (!S) { rep.fails.push('set ' + set.id + ': no ship ' + set.ship); reports[set.id] = rep; return rep; }
    const B = S.B ?? S.md?.dims?.B; if (!(B > 0)) { rep.fails.push('set ' + set.id + ': the ship has no beam (S.B)'); reports[set.id] = rep; return rep; }
    const railX = side * B / 2, inSet = new Set(set.actors.map(m => m.actor)); void ctrl;
    for (const [aid, a] of Object.entries(actors)) { const was = {vis: a.root.visible, parent: a.root.parent, pos: a.root.position.clone(), ry: a.root.rotation.y}; undo.push(() => { was.parent?.add(a.root); a.root.position.copy(was.pos); a.root.rotation.y = was.ry; a.root.visible = was.vis; });
      if (!inSet.has(aid)) { a.root.visible = false; rep.hidden.push(aid); } }
    C.scene.updateMatrixWorld(true);
    // the set's own things, in hull-local boxes: deck props (hammock, washing line), mast bases, barrels
    const boxOf = o => { const bb = new T.Box3().setFromObject(o), pts = []; for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) pts.push(S.group.worldToLocal(new T.Vector3(x, y, z)));
      return {min: [0, 1, 2].map(k => Math.min(...pts.map(p => [p.x, p.y, p.z][k]))), max: [0, 1, 2].map(k => Math.max(...pts.map(p => [p.x, p.y, p.z][k])))}; };
    const items = [], fails = [];
    for (const [name, obj] of [['hammock', 'deck_hammock'], ['washingLine', 'deck_washingLine']]) { const o = C.scene.getObjectByName(obj); if (!o) { fails.push(`${name}: ${obj} is not in the scene`); continue; } items.push({name, ...boxOf(o)}); }
    const masts = [], rails = [], deckY = S.md.deckY; S.full.traverse(o => { if (!o.isMesh || !o.geometry.index) return; const P = partsOf(o, deckY);
      for (let c = 0; c < P.n; c++) { const b = P.bb[c]; if (isMastBase(b, deckY)) masts.push([(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2]);
        if (Math.abs((b.min[0] + b.max[0]) / 2 - railX) < 2.2 && b.max[2] - b.min[2] >= 6 && b.min[1] > deckY - .2 && b.min[1] < deckY + 5) rails.push(c); } });
    const barrels = S.group.children.filter(ch => ch.geometry?.type === 'CylinderGeometry' && Math.abs((ch.geometry.parameters?.height ?? 0) - 2.4) < 1e-6).map(ch => [ch.position.x, ch.position.z]);
    const zs = [S.md.xz(-.6, 0)[1], S.md.xz(.6, 0)[1]], zRange = [Math.min(...zs) + set.size[0] / 2, Math.max(...zs) - set.size[0] / 2];
    const camOffs = ['MED', 'CU'].flatMap(k => [-1, 1].map(sg => { const q = set.setups?.[k]?.nominalDist ?? ({MED: 8, CU: 4.3})[k]; return {id: k + sg, ...camOffset(q, sg * (set.yaw ?? 25))}; }));
    const open = (x, z) => !!openAt(S, x, z);
    const best = choosePatch({side, railX, size: set.size, zRange, items, masts, barrels, marks: set.actors.map(m => ({id: m.actor, a: m.a, b: m.b})), fits: open, camOffs, deckY, groupIn: set.groupIn ?? 4.5, camY: set.camY ?? 3.7, eyeY: set.eyeY ?? 4.4});
    const unmet = []; for (const f of fails) unmet.push(f); for (const [k, v] of Object.entries(best.needs)) if (!v) unmet.push(k + ': ' + (best.why.find(w => w.startsWith(k) || (k === 'camClear' && w.startsWith('camera')) || (k === 'mastBase' && w.startsWith('no mast')) || (k === 'barrels' && w.startsWith('no barrel')) || (k === 'marks' && w.startsWith('actor mark'))) ?? 'not met'));
    if (!rails.length) unmet.push('rail: no rail part found along x ' + railX.toFixed(1));
    const [xg, z0] = best.group, edge = C.gapEdge(z0, side, other(S)), gap = +(((edge - railX) * side).toFixed(2));
    if (!(Math.abs(gap - (set.gap?.target ?? 6)) <= (set.gap?.tol ?? 3))) unmet.push(`nbRail: the neighbour's hull starts ${gap} studs across the gap (asked ${set.gap?.target ?? 6} +- ${set.gap?.tol ?? 3})`);
    rep.set = {id: set.id, ship: set.ship, side, railX: +railX.toFixed(2), z0, group: [xg, z0].map(v => +v.toFixed(2)), gap, items: items.map(i => ({name: i.name, min: i.min.map(v => +v.toFixed(1)), max: i.max.map(v => +v.toFixed(1))})), masts: masts.length, mastNearest: masts.length ? +Math.min(...masts.map(([x, z]) => Math.hypot(x - xg, z - z0))).toFixed(1) : null, barrels: barrels.length, railParts: rails.length, needs: best.needs, cams: best.cams, unmet};
    rep.unmet = unmet;   // REPORTED by name (the join paints them red on the sheet); the frames still render so the owner sees what the set holds
    // actors on the set marks, facing the camera side (the interior): exact positions, never moved silently
    for (const m of set.actors) { const a = actors[m.actor], x = xg + side * m.b, z = z0 + side * m.a, f = openAt(S, x, z);
      if (!a || !f) { rep.fails.push(`set mark ${m.actor}: ${a ? 'no open deck spot at the exact set position (' + x.toFixed(1) + ', ' + z.toFixed(1) + ')' : 'actor not built'}`); if (a) a.root.visible = false; continue; }
      S.group.add(a.root); a.root.position.set(f.x, f.y, f.z); a.root.visible = true; a.root.rotation.y = -side * Math.PI / 2;
      const cr = crewOf(m.actor); if (cr) { cr.x = f.x; cr.y = f.y; cr.z = f.z; }
      rep.marks[m.actor] = {actor: m.actor, ship: set.ship, x: +f.x.toFixed(2), y: +f.y.toFixed(2), z: +f.z.toFixed(2), a: m.a, b: m.b}; }
    C.scene.updateMatrixWorld(true);
    if (rep.fails.length) { reports[set.id] = rep; return rep; }   // a set that is not built is REPORTED, with the actors where they stand; no frames are composed on top of a broken set
    const W = 540, H = 960, poses = [];
    for (const fr of set.frames.filter(q => q.setup)) { const r = setCams(set.id, fr, W, H), R = resolveSubjects(T, SEA, FX, C.scene, r.actors); poses.push({id: fr.id, P: new T.Vector3(...r.cam.position), boxes: R.subjects.map(q => q.box)}); }
    dress(stage, poses, rep, {clipH: set.clipH ?? 6, zoneR: set.zoneR ?? 30, centre: [xg, z0]}); rep.poses = poses.length; reports[set.id] = rep; return rep;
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
        each[e.id] = {inFrame, face: e.face, body: e.unocc, cut: e.cut, height: +heightFrac(cam, q.box, A).toFixed(3), eyes: {x: +s.x.toFixed(3), y: +s.y.toFixed(3)}, num: r.numbers.actors[e.id] ?? null}; } }
    finally { huge.forEach(o => { o.visible = true; }); }
    return {id: frame.id, setup: frame.setup, yaw: frame.yaw ?? 0, light: frame.light, clear, each, numbers: {dist: r.numbers.dist, roll: r.numbers.roll, err: r.numbers.err, horizon: r.numbers.horizon, camY: r.numbers.camY, cam: r.numbers.cam}};
  }
  const screenOfEyes = (cam, eyes, A) => projectPt(cam, eyes, A);
  const projectPt = (cam, p, A) => { const f = new T.Vector3(...cam.target).sub(new T.Vector3(...cam.position)).normalize(), rr = new T.Vector3().crossVectors(f, new T.Vector3(0, 1, 0)).normalize(), u = new T.Vector3().crossVectors(rr, f), e = new T.Vector3(...p).sub(new T.Vector3(...cam.position)), z = e.dot(f), ty = Math.tan(cam.fov * D / 2);
    return {x: (e.dot(rr) / z / (ty * A) + 1) / 2, y: (1 - e.dot(u) / z / ty) / 2, z}; };
  // art-directed rig: set the camera-relative rig (setRig(null) restores the sun-relative STAGES-1 rig)
  function setRig(o) {
    if (!o) { RU.rigM.value.set(0, 0, 0, 0); RU.rigK.value.set(rig.key, rig.keyEl * D, 0, 0); RU.rigF.value.set(rig.fill, rig.fillEl * D, rig.fillOff * D, 0); RU.rigR.value.set(rig.rim, rig.rimEl * D, rig.rimOff * D, rig.rimPow); RU.rigKC.value.set(1, 1, 1); RU.rigRC.value.set(1, 1, 1); return; }
    RU.rigM.value.set(o.mode === 'camera' ? 1 : 0, (o.keyOff ?? 45) * D, 0, 0); RU.rigK.value.set(o.key, (o.keyEl ?? 45) * D, 0, 0); RU.rigF.value.set(o.fill, (o.fillEl ?? 15) * D, (o.fillOff ?? 95) * D, 0); RU.rigR.value.set(o.rim, (o.rimEl ?? 30) * D, (o.rimOff ?? 225) * D, o.rimPow ?? 2.5);
    RU.rigKC.value.set(...(o.keyCol ?? [1, 1, 1])); RU.rigRC.value.set(...(o.rimCol ?? [1, 1, 1])); }
  SEA.stage = {data: file, sets, enter, setCams, measureSet, setRig, camShot: (sid, cid) => { const s = stageById(sid); return camShot(s, s.cams.find(c => c.id === cid)); }, rig: {...rig, materials: rigged.size, skipped: skipped.slice(0, 8), fails: () => rigFails}, raiseTo, reports, errors};
  return SEA.stage;
}
