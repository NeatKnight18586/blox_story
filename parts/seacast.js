// parts/seacast.js — SEA-ROPE CAST on the REAL hero deck (opt-in `spec.seaCast`, mounted by parts/seawire.js after the fleet world): the cast of cast/searope.json (hero, sister, Knotmaster,
// 12 crew) in their real Roblox outfits replaces the stand-in R6 crew of the hero ship. Crew slots keep the flight rail's references: 0 = hero, 1 = sister, 4 = Knotmaster (parts/seaflight.js crewOf).
//   spec.seaCast {file: 'cast/searope.json', only: ['HERO', ...] (the others hidden), group: ['HERO', 'SISTER', 'KNOTMASTER'] (stand side by side next to the hero's spot), faces: 'pack' | 'drawn'}
//   window.__episode.sea.cast = {actors: {id → actor}, slots: [id], report: {id → build report}, spots, gate}
import {buildCastActor, heroCastEntry} from '../engine/cast5.js';
import {loadItem} from '../engine/roblox.js';
import {samplePose, applyPoseSample} from '../engine/poses.js';

export const SLOTS = ['HERO', 'SISTER', 'CREW01', 'CREW02', 'KNOTMASTER', 'CREW03', 'CREW04', 'CREW05', 'CREW06', 'CREW07', 'CREW08', 'CREW09', 'CREW10', 'CREW11', 'CREW12'];
// deck spots (hull frame): greedy over a u × v grid of figFits(ry = 0), spacing relaxed until n spots exist. Pure in (fits, xz): node-testable with fakes.
export function pickSpots(xz, fits, n, {us = null, vs = null, spacings = [6, 5, 4.2, 3.4]} = {}) {
  const U = us ?? Array.from({length: 19}, (_, i) => -.9 + i * .1), V = vs ?? [0, .12, -.12, .24, -.24, .36, -.36, .48, -.48, .6, -.6];
  const cand = []; for (const v of V) for (const u of U) { const [x, z] = xz(u, v), f = fits(x, z, 0); if (f) cand.push({...f, u, v}); }
  for (const sp of spacings) { const out = []; for (const c of [...cand].sort((a, b) => Math.abs(a.v) - Math.abs(b.v) || a.u - b.u)) if (out.every(o => Math.hypot(o.x - c.x, o.z - c.z) >= sp)) out.push(c); if (out.length >= n) return {spots: out.slice(0, n), spacing: sp, candidates: cand.length, cand}; }
  return {spots: [], spacing: 0, candidates: cand.length, cand};
}
export async function mountSeaCast(T, FX, SEA, spec, base) {
  const C = FX.core, cfg = spec.seaCast, rep = {errors: [], report: {}, slots: SLOTS.slice()};
  const file = await (await fetch(new URL(cfg.file ?? 'cast/searope.json', base))).json(), hero = await (await fetch(new URL('cast/hero.json', base))).json();
  if (cfg.faces !== 'drawn') { try { rep.pack = await (await import('../engine/facepack.js')).loadFacePack(base); } catch (e) { rep.errors.push('face pack: ' + e.message); } }
  const entryOf = id => (id === 'HERO' ? {...heroCastEntry(hero), ...(cfg.kit === 'store6' ? {kit: 'store6', rig: file.CAST?.HERO?.rig ?? 'r6genuine'} : {})} : file.CAST[id]);
  const captain = cfg.poses || cfg.lean ? await (await fetch(new URL('cast/captain.json', base))).json() : null;   // CAST-2 F: named captain poses (cfg.poses = {slot: poseName})
  // CAST-3 (opt-in cfg.open): a spot must be OPEN: a clear 3 x 3 stud footprint with nothing between the floor and 6.5 studs above it (no wheel, mast, wall, crate beside the figure)
  const {openSpotGrid} = await import('./seagate.js'), openFits = (x, z, ry) => { const f = C.figFits(C.hero.md, x, z, ry); return f && (!cfg.open || openSpotGrid((xx, zz, y0, y1) => C.blocked(C.hero.md, xx, zz, y0, y1), f.x, f.y, f.z, {top: 11})) ? f : null; };
  const place = pickSpots((u, v) => C.hero.md.xz(u, v), openFits, SLOTS.length); rep.spots = place.spots.length; rep.spacing = place.spacing; rep.candidates = place.candidates;
  if (place.spots.length < SLOTS.length) { rep.errors.push(`deck: only ${place.spots.length} of ${SLOTS.length} spots fit`); }
  // the stand-in crew of the hero deck goes away (their materials stay in crewMats; the figures are simply removed)
  for (const cr of C.hero.crew) cr.fig?.parent?.remove(cr.fig); C.hero.crew.length = 0;
  const builder = cfg.kit === 'store6' ? (await import('../engine/store6.js')).buildStoreCastActor : buildCastActor;
  const only = cfg.only ? new Set(cfg.only) : null, actors = {};
  for (let k = 0; k < SLOTS.length; k++) { const id = SLOTS[k], entry = entryOf(id), spot = place.spots[k]; if (!entry || !spot) { rep.errors.push('slot ' + id + (entry ? ': no spot' : ': no cast entry')); C.hero.crew.push({x: 0, y: C.hL.deckY, z: 0, fig: new T.Group()}); continue; }
    // CAST-2 (opt-in cfg.strict): a missing asset is a hard FAIL with its ids (rep.assetFails), the character is NOT drawn (never a default body); cfg.kit 'store6' = the Creator Store builder (engine/store6.js, genuine R6)
    let built; try { built = await builder(T, base, entry, {name: id, loadItem, strict: !!cfg.strict, pack: rep.pack ?? null}); } catch (e) { if (!cfg.strict) throw e; (rep.assetFails ??= {})[id] = e.missing?.map(m => m.role + ':' + m.id) ?? [String(e.message)]; rep.errors.push(String(e.message)); C.hero.crew.push({x: spot.x, y: spot.y, z: spot.z, fig: new T.Group(), id, failed: true}); continue; }
    const {a, rep: r} = built; rep.report[id] = r; applyPoseSample(a, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0});
    a.root.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; if (o.name === 'face_decal') return; o.castShadow = o.receiveShadow = true; for (const m of [].concat(o.material)) if (m && !FX.core.crewMats.has(m)) { C.OC.patch(m); FX.core.crewMats.add(m); } });
    a.root.position.set(spot.x, spot.y, spot.z); a.root.rotation.y = (cfg.yaw ?? 0) * Math.PI / 180; C.hero.group.add(a.root); C.hero.crew.push({x: spot.x, y: spot.y, z: spot.z, footErr: spot.footErr, fig: a.root, id}); actors[id] = a; if (only && !only.has(id)) a.root.visible = false;
    if (cfg.poses?.[id] && entry.captain) { const {captainPose} = await import('../engine/captain6.js'); r.pose = captainPose(a, cfg.poses[id], captain.poses); }
    if (a.weapons?.length) { const {weaponsAtRest} = await import('../engine/store6.js'); r.weaponsRest = weaponsAtRest(T, a); } }
  // CAST-5 hook cast (opt-in cfg.extras: [TODDLER, KID01, KID02, KID03]): child-scale actors of cast/searope.json (R6 scaled .55 / .8, catalog pieces), built like the slots (strict: a missing asset FAILS naming its ids), hidden until a
  // piece state (parts/seapieces.js) places them; appended to C.hero.crew AFTER the slots (the flight rail's crew indices stay)
  for (const id of cfg.extras ?? []) { const entry = file.CAST[id]; if (!entry || entry.missing) { rep.errors.push('extra ' + id + (entry?.missing ? ': ' + entry.missing : ': no cast entry')); continue; }
    let built; try { built = await builder(T, base, entry, {name: id, loadItem, strict: !!cfg.strict, pack: rep.pack ?? null}); } catch (e) { if (!cfg.strict) throw e; (rep.assetFails ??= {})[id] = e.missing?.map(m => m.role + ':' + m.id) ?? [String(e.message)]; rep.errors.push(String(e.message)); continue; }
    const {a, rep: r} = built; rep.report[id] = r; applyPoseSample(a, samplePose('idle', 0), {position: [0, 0, 0], yaw: 0});
    a.root.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; if (o.name === 'face_decal') return; o.castShadow = o.receiveShadow = true; for (const m of [].concat(o.material)) if (m && !FX.core.crewMats.has(m)) { C.OC.patch(m); FX.core.crewMats.add(m); } });
    const ex = (cfg.extras ?? []).indexOf(id), sp = only?.has(id) ? place.spots[2 + ex] : null;   // a lineup frame of one child (cfg.only): it stands on a deck spot like the crew
    a.root.visible = !!sp; if (sp) { a.root.position.set(sp.x, sp.y, sp.z); a.root.rotation.y = (cfg.yaw ?? 0) * Math.PI / 180; } C.hero.group.add(a.root); C.hero.crew.push({x: sp?.x ?? 0, y: sp?.y ?? C.hL.deckY, z: sp?.z ?? 0, fig: a.root, id, extra: true}); actors[id] = a; }
  if (cfg.group?.length) {   // the principals side by side (the phone-390 frame): CAST-3 searches the OPEN spots for a row where every figure fits (open 3 x 3, same floor height), nearest the hero's own spot first
    const h0 = C.hero.crew[0], ids = cfg.group, gap = cfg.gap ?? 3.1, xs = ids.map((_, i) => (i - (ids.length - 1) / 2) * gap); let ok = false, row = null;
    const offs = cfg.groupOffsets ?? xs.map(dx => [dx, 0]), rowAt = (cx, cz) => { const fs = offs.map(([dx, dz]) => openFits(cx + dx, cz + dz, 0)); return fs.every(Boolean) && Math.max(...fs.map(f => f.y)) - Math.min(...fs.map(f => f.y)) < .3 ? fs : null; };
    row = rowAt(h0.x, h0.z); if (!row) for (const c of [...(place.cand ?? [])].sort((a, b) => Math.hypot(a.x - h0.x, a.z - h0.z) - Math.hypot(b.x - h0.x, b.z - h0.z))) { row = rowAt(c.x, c.z); if (row) break; }
    if (!row) rep.errors.push('group: no open row of ' + ids.length + ' spots'); else { ok = true; ids.forEach((id, i) => { const f = row[i], a = actors[id]; if (!a) return; a.root.visible = true; a.root.position.set(f.x, f.y, f.z); const cr = C.hero.crew.find(c => c.id === id); if (cr) { cr.x = f.x; cr.y = f.y; cr.z = f.z; } }); }
    rep.group = {ids, ok}; }
  if (cfg.onShip) for (const [id, sh] of Object.entries(cfg.onShip)) onShip(T, C, rep, actors, id, sh, openSpotGrid);   // CAST-4 previs (opt-in): a cast member on ANOTHER deck (the sister on her own ship, at the rail facing the hero's)
  if (cfg.hideStandIns) { let n = 0; for (const sh of C.ships) if (sh !== C.hero) for (const cr of sh.crew ?? []) if (cr.fig) { cr.fig.visible = false; n++; } rep.standInsHidden = n; }   // LESSONS 5: no stand-in R6 on a review sheet
  if (cfg.lean) await leanOnRail(T, C, rep, actors, cfg.lean, captain);   // CAST-3: the captain leans on a REAL rail, both hands on its top
  SEA.cast = {actors, slots: SLOTS.slice(), report: rep.report, ...rep}; return SEA.cast;
}

// CAST-3 6: the captain leans on the ship's own rail (C.railAt = the top of the rail found in the hull's geometry), side-on to it facing outboard; the shoulder angle is SOLVED so the hand tips land on the rail top, the
// body is moved so they sit over it, and the result is MEASURED (ray from each hand tip straight down: the rail top must be within .3 stud below it). A missing rail / unreachable height is rep.errors, never a pretend lean.
//   cfg.lean {id: 'KNOTMASTER', u: .3, side: 1}
async function leanOnRail(T, C, rep, actors, L, captain) {
  const id = L.id ?? 'KNOTMASTER', a = actors[id], cr = C.hero.crew.find(c => c.id === id); if (!a || !cr) { rep.errors.push('lean: no actor ' + id); return; }
  const {captainPose} = await import('../engine/captain6.js'), {leanAngle, faceSide, visChain} = await import('./seagate.js'), side = L.side ?? 1;
  let rail = null; for (const u of [L.u ?? .3, .25, .35, .2, .4, .15, .45, .1, .5, 0, -.1, -.2, -.3]) { const r = C.railAt(C.hero.md, u, side); if (r?.how === 'rail') { rail = {...r, u}; break; } }
  if (!rail) { rep.errors.push('lean: no rail found on side ' + side); return; }
  const f = C.walk(C.hero.md, rail.x - side * 1.6, rail.z); if (!f) { rep.errors.push('lean: no walkable deck beside the rail at z=' + rail.z.toFixed(1)); return; }
  a.root.visible = true; a.root.rotation.y = faceSide(side) * Math.PI / 180; a.root.position.set(f.x, f.y, f.z); cr.x = f.x; cr.y = f.y; cr.z = f.z;
  const hands = () => { a.root.updateMatrixWorld(true); return ['leftArm', 'rightArm'].map(k => { const part = a.parts[k], pv = new T.Vector3(); a.pivots[k === 'leftArm' ? 'leftShoulder' : 'rightShoulder'].getWorldPosition(pv); let best = null, bd = -1;
    part.traverse(o => { if (!o.isMesh) return; const pos = o.geometry.attributes.position, v = new T.Vector3(); for (let i = 0; i < pos.count; i += 3) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); const d = v.distanceTo(pv); if (d > bd) { bd = d; best = v.clone(); } } }); return {tip: best, shoulder: pv, len: bd}; }); };
  const pose = th => captainPose(a, 'lean', {...captain.poses, lean: {...captain.poses.lean, rootPitch: 0, pivots: {leftShoulder: [-th, 0, -4], rightShoulder: [-th, 0, 4], head: [-8, 0, 0]}}});
  const railW = C.hero.group.localToWorld(new T.Vector3(rail.x, rail.y, rail.z)); let best = null;
  for (let th = 20; th <= 120; th += 4) { pose(th); const H = hands(), err = Math.abs(H[0].tip.y - railW.y - .03); if (!best || err < best.err) best = {th, err}; }
  pose(best.th); let H = hands(); const mid = H[0].tip.clone().add(H[1].tip).multiplyScalar(.5), railTarget = C.hero.group.localToWorld(new T.Vector3(rail.x - side * .05, rail.y, rail.z)), mv = C.hero.group.worldToLocal(mid.clone()), tg = C.hero.group.worldToLocal(railTarget.clone());
  a.root.position.x += tg.x - mv.x; cr.x = a.root.position.x; H = hands();
  const rc = new T.Raycaster(); rc.camera = C.camera;
  const gapsOf = () => hands().map(h => { const o = h.tip.clone(); o.y += .35; rc.set(o, new T.Vector3(0, -1, 0)); rc.far = 1; const hit = rc.intersectObject(C.hero.group, true).find(q => q.object.isMesh && visChain(q.object) && !(() => { for (let p = q.object; p; p = p.parent) if (p === a.root) return true; return false; })()); return hit ? +(hit.distance - .35).toFixed(3) : null; });
  const z0 = a.root.position.z; let bestZ = z0, bestW = 9; for (let dz = -2; dz <= 2.001; dz += .25) { a.root.position.z = z0 + dz; const g = gapsOf(), w = g.some(v => v == null) ? 9 : Math.max(...g.map(Math.abs)); if (w < bestW) { bestW = w; bestZ = z0 + dz; } }
  a.root.position.z = bestZ; cr.z = bestZ; H = hands();
  const gaps = gapsOf(), _unused = H.map(h => { const o = h.tip.clone(); o.y += .35; rc.set(o, new T.Vector3(0, -1, 0)); rc.far = 1; const hit = rc.intersectObject(C.hero.group, true).find(q => q.object.isMesh && visChain(q.object) && !(() => { for (let p = q.object; p; p = p.parent) if (p === a.root) return true; return false; })()); return hit ? +(hit.distance - .35).toFixed(3) : null; });
  rep.lean = {id, rail: {x: +rail.x.toFixed(2), y: +rail.y.toFixed(2), z: +rail.z.toFixed(2), u: rail.u, side}, shoulderDeg: best.th, angleErr: +best.err.toFixed(3), handGaps: gaps, pass: gaps.every(g => g != null && Math.abs(g) <= .3), rule: 'both hand tips within .3 stud of the rail top'};
  if (!rep.lean.pass) rep.errors.push('lean: hands do not touch the rail ' + JSON.stringify(gaps));
}

// CAST-4 (opt-in seaCast.onShip {ID: 'nb'}): the actor moves to an OPEN deck spot of the neighbour ship near the rail that faces the hero ship, turned toward it; a ship without such a spot is rep.errors (never left floating)
function onShip(T, C, rep, actors, id, sh, openSpotGrid) {
  const a = actors[id], S = sh === 'nb' ? C.nb : null; if (!a || !S) { rep.errors.push(`onShip: no ${a ? 'ship ' + sh : 'actor ' + id}`); return; }
  const side = Math.sign(S.group.worldToLocal(C.hero.group.position.clone()).x) || 1; let f = null;
  for (const v of [.55, .45, .65, .35, .75, .25]) { for (const u of [0, .1, -.1, .2, -.2, .3, -.3, .4, -.4]) { const [x, z] = S.md.xz(u, side * v), q = C.figFits(S.md, x, z, 0); if (q && openSpotGrid((xx, zz, y0, y1) => C.blocked(S.md, xx, zz, y0, y1), q.x, q.y, q.z, {top: 7})) { f = q; break; } } if (f) break; }
  if (!f) { rep.errors.push(`onShip: no open spot for ${id} on ${sh}`); return; }
  S.group.add(a.root); a.root.position.set(f.x, f.y, f.z); a.root.rotation.y = side * Math.PI / 2; a.root.visible = true;
  const cr = C.hero.crew.find(c => c.id === id); if (cr) cr.onShip = sh; (rep.onShip ??= {})[id] = {ship: sh, x: +f.x.toFixed(2), y: +f.y.toFixed(2), z: +f.z.toFixed(2), side};
}
