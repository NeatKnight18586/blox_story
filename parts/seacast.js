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
  for (const sp of spacings) { const out = []; for (const c of [...cand].sort((a, b) => Math.abs(a.v) - Math.abs(b.v) || a.u - b.u)) if (out.every(o => Math.hypot(o.x - c.x, o.z - c.z) >= sp)) out.push(c); if (out.length >= n) return {spots: out.slice(0, n), spacing: sp, candidates: cand.length}; }
  return {spots: [], spacing: 0, candidates: cand.length};
}
export async function mountSeaCast(T, FX, SEA, spec, base) {
  const C = FX.core, cfg = spec.seaCast, rep = {errors: [], report: {}, slots: SLOTS.slice()};
  const file = await (await fetch(new URL(cfg.file ?? 'cast/searope.json', base))).json(), hero = await (await fetch(new URL('cast/hero.json', base))).json();
  if (cfg.faces !== 'drawn') { try { rep.pack = await (await import('../engine/facepack.js')).loadFacePack(base); } catch (e) { rep.errors.push('face pack: ' + e.message); } }
  const entryOf = id => (id === 'HERO' ? {...heroCastEntry(hero), ...(cfg.kit === 'store6' ? {kit: 'store6', rig: file.CAST?.HERO?.rig ?? 'r6genuine'} : {})} : file.CAST[id]);
  const captain = cfg.poses ? await (await fetch(new URL('cast/captain.json', base))).json() : null;   // CAST-2 F: named captain poses (cfg.poses = {slot: poseName})
  const place = pickSpots((u, v) => C.hero.md.xz(u, v), (x, z, ry) => C.figFits(C.hero.md, x, z, ry), SLOTS.length); rep.spots = place.spots.length; rep.spacing = place.spacing; rep.candidates = place.candidates;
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
  if (cfg.group?.length) {   // the three principals side by side next to the hero's spot (the phone-390 frame), each spot checked with figFits
    const h0 = C.hero.crew[0], ids = cfg.group, gap = cfg.gap ?? 3.1, xs = ids.map((_, i) => (i - (ids.length - 1) / 2) * gap); let ok = true;
    ids.forEach((id, i) => { const x = h0.x + xs[i], f = C.figFits(C.hero.md, x, h0.z, 0); if (!f) { ok = false; rep.errors.push('group: no spot for ' + id); return; } const a = actors[id]; if (!a) return; a.root.visible = true; a.root.position.set(f.x, f.y, f.z); const cr = C.hero.crew.find(c => c.id === id); if (cr) { cr.x = f.x; cr.y = f.y; cr.z = f.z; } });
    rep.group = {ids, ok}; }
  SEA.cast = {actors, slots: SLOTS.slice(), report: rep.report, ...rep}; return SEA.cast;
}
