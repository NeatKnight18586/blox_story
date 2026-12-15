// engine/cand5.js — CHARACTER HEAD KIT (C1 candidate, D16 hero, SEA-ROPE cast): a Roblox hair + a Roblox hat worn over it (+ optional extra head accessories) on a classic R6 head.
// Items come from the R1 cache (engine/roblox.js loadItem; never committed, D6). Geometry is in the head frame (head centre = origin, studs);
// the kit group rides the head pivot with the inverse pivot scale (as the hero2 kit) and is named 'hero2_head' so the camera solves / gates treat it like a head kit.
// Fit (opt-in `hatFit: {solve: true, faces, facesInfo}`, engine/hatfit5.js): the face's real pixels (brows + eyes of every gated expression) are sample points; the hat pose (lift + tilt back)
// is SOLVED until none is hidden from a fan of cameras, the hair is pushed down / scaled ≤ 8 % under the hat, then the hair triangles that still poke through the hat or stand in front of the face are dropped.
// Everything is reported in the returned `rep` (rep.hatFit.pass); nothing is hidden.
import {HEAD} from '../avatar-style/body.js';
import {faceMaterial6} from '../avatar-style/faces6.js';
import {loadItem, robloxHair, fitHairUnderHat, hatSeat, hatTop} from './roblox.js';
import {faceSamples, solveHat, hiddenSamples, pokingTriangles, dropTriangles} from './hatfit5.js';

export async function attachCandidateHead(T, base, actor, cand) {
  const rep = {missing: [], hair: null, hat: null, extras: [], fit: null, seat: null}, kit = new T.Group(); kit.name = 'hero2_head'; kit.position.y = HEAD.centre;
  const s = actor.pivots.head.scale; kit.scale.set(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1));
  const ex = cand.extras ?? [];
  const [hi, ai, ...xi] = await Promise.all([cand.robloxHair ? loadItem(base, cand.robloxHair.id) : null, cand.robloxHat ? loadItem(base, cand.robloxHat.id) : null, ...ex.map(e => loadItem(base, e.id))]);
  if (cand.robloxHair && !(hi?.ok && hi.mesh)) rep.missing.push(cand.robloxHair.id); if (cand.robloxHat && !(ai?.ok && ai.mesh)) rep.missing.push(cand.robloxHat.id);
  const mesh = (it, role, name) => { const h = robloxHair(T, base, it, {role, candidate: true}), m = new T.Mesh(h.geo, h.mat); m.name = name; m.castShadow = m.receiveShadow = true; return m; };
  let hair = null, hat = null; const extras = [];
  if (hi?.ok && hi.mesh) { hair = mesh(hi, 'hair', 'cand_hair'); rep.hair = {id: hi.id, name: hi.name, tris: hi.tris}; }
  if (ai?.ok && ai.mesh) { hat = mesh(ai, 'accessory', 'cand_hat'); hat.scale.setScalar(cand.robloxHat.scale ?? 1); hat.position.y = cand.robloxHat.lift ?? 0; if (cand.robloxHat.roll) { hat.userData.roll = -cand.robloxHat.roll * Math.PI / 180; hat.rotation.z = hat.userData.roll; } hat.updateMatrix(); rep.hat = {id: ai.id, name: ai.name, tris: ai.tris}; }
  ex.forEach((e, i) => { const it = xi[i]; if (it?.ok && it.mesh) { const m = mesh(it, 'accessory', 'cand_extra' + i); if (e.scale) m.scale.setScalar(e.scale); if (e.lift) m.position.y = e.lift; m.updateMatrix(); extras.push(m); rep.extras.push({id: it.id, name: it.name}); } else rep.missing.push(e.id); });
  if (hair && hat) {   // first fit of the hair under the hat (positions in the head frame, the hat's own lift included)
    const hp = hair.geometry.attributes.position.array, tp = Float32Array.from(hat.geometry.attributes.position.array), hs = hat.scale.x; for (let i = 0; i < tp.length; i += 3) { tp[i] *= hs; tp[i + 1] = tp[i + 1] * hs + hat.position.y; tp[i + 2] *= hs; }
    const f = fitHairUnderHat(hp, tp, cand.fit ?? {}); rep.fit = f; rep.seat = hatSeat(tp);
    hair.position.y = -f.drop; hair.scale.setScalar(f.scale); hair.updateMatrix();
  } else if (hat) rep.seat = hatSeat(hat.geometry.attributes.position.array);
  if (hair) kit.add(hair); if (hat) kit.add(hat); for (const m of extras) kit.add(m); actor.pivots.head.add(kit); actor.candKit = {kit, hair, hat, extras}; kit.updateMatrixWorld(true);
  if ((hat || hair || extras.length) && cand.hatFit?.solve) solveFit(T, actor, cand, rep, kit, hair, hat, extras);
  return rep;
}

function solveFit(T, actor, cand, rep, kit, hair, hat, extras) {
  const decal = actor.faceLayer, hf = rep.hatFit = {pass: false}, tier = actor.tier === 'hero' ? 'hero' : 'mid', drop = decal ? HEAD.centre - decal.position.y : 0;
  const names = cand.hatFit.faces ?? ['neutral'], info = cand.hatFit.facesInfo ?? [];   // gated faces (every one must be clear) + faces only reported (raised brows: shocked / scared)
  const grab = f => { const img = faceMaterial6(f, tier, actor.skin, {browStyle: actor.browStyle ?? null})?.map?.image; if (!img) return null; const w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, w, h); const px = g.getImageData(0, 0, w, h).data, A = new Uint8Array(w * h); for (let i = 0; i < A.length; i++) A[i] = px[i * 4 + 3];
    let st = Math.max(8, Math.round(w / 40)), S = faceSamples(A, w, h, {stride: st, drop}); while (S.samples.length > 90) S = faceSamples(A, w, h, {stride: st = Math.round(st * 1.25), drop}); return S; };
  if (!decal) { hf.why = 'no face decal (set the face before the kit)'; return; }
  const per = names.map(grab), S = {samples: per.flatMap(x => x?.samples ?? []), counts: {brow: 0, eye: 0}, bands: per[0]?.bands}; for (const x of S.samples) S.counts[x.kind]++;
  if (!S.samples.length) { hf.why = 'face images not readable'; return; }
  const infoS = info.map(grab).flatMap(x => x?.samples ?? []); hf.faces = names; hf.facesInfo = info; hf.samples = S.counts; hf.bands = S.bands;
  if (hat) { const base = hat.position.y, sol = solveHat(T, kit, hat, S.samples, {base, lifts: cand.hatFit.lifts ?? null, tilts: cand.hatFit.tilts ?? undefined}); Object.assign(hf, {lift: sol.lift, tilt: sol.tilt, hatHidden: sol.hidden, tried: sol.tried}); }
  if (hair) {   // hair under the solved hat: push / scale (existing fit), then cut what still pokes through, then what stands in front of a face sample
    if (hat) { const hp = hair.geometry.attributes.position.array, tp = Float32Array.from(hat.geometry.attributes.position.array), v = new T.Vector3(); hat.updateMatrix();
      for (let i = 0; i < tp.length; i += 3) { v.set(tp[i], tp[i + 1], tp[i + 2]).applyMatrix4(hat.matrix); tp[i] = v.x; tp[i + 1] = v.y; tp[i + 2] = v.z; }
      const f = fitHairUnderHat(hp, tp, cand.fit ?? {}); rep.fit = f; rep.seat = hatSeat(tp); hair.position.y = -f.drop; hair.scale.setScalar(f.scale); hair.updateMatrix();
      hf.poked = dropTriangles(hair.geometry, pokingTriangles(T, hair, hat, hatTop, {clear: cand.fit?.clear ?? .03})); }
    hf.hairFront = 0;
    for (let pass = 0; pass < 4; pass++) { hair.updateMatrixWorld(true); const r = hiddenSamples(T, kit, S.samples, [hair], {collect: true}); if (!r.hiddenSamples.size) break; hf.hairFront += dropTriangles(hair.geometry, r.blocked.get(hair) ?? new Set()); }
    if (hat) { const after = pokingTriangles(T, hair, hat, hatTop, {clear: cand.fit?.clear ?? .03}); rep.fit.after = {...rep.fit.after, pokes: after.size, worst: 0}; rep.fit.pass = after.size === 0; } }
  const occ = [hat, hair].filter(Boolean), fin = occ.length ? hiddenSamples(T, kit, S.samples, occ) : {brow: [0, S.counts.brow], eye: [0, S.counts.eye]}; hf.hidden = {brow: fin.brow, eye: fin.eye};
  const withX = extras.length ? hiddenSamples(T, kit, S.samples, [...occ, ...extras]) : fin; hf.withPieces = {brow: withX.brow, eye: withX.eye}; const half = ([h, n]) => h <= Math.ceil(n * .55);
  hf.pass = !fin.brow[0] && !fin.eye[0] && half(withX.brow) && half(withX.eye) && (!(hat && hair) || !!rep.fit?.pass); hf.seat = rep.seat;   // FACE PIECES: <= 55 % of the eye / brow samples (one eye + its brow), hat + hair: none
  if (infoS.length) { const r = hiddenSamples(T, kit, infoS, occ); hf.infoHidden = {brow: r.brow, eye: r.eye}; }
  actor.candKit.samples = S.samples;
}
