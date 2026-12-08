// engine/cand5.js — C1 CHARACTER CANDIDATE kit (opt-in; cast/candidates/*.json): a Roblox hair + a Roblox hat worn over it on a classic R6 head.
// Items come from the R1 cache (engine/roblox.js loadItem; never committed, D6). Geometry is in the head frame (head centre = origin, studs);
// the kit group rides the head pivot with the inverse pivot scale (as the hero2 kit) and is named 'hero2_head' so the camera solves / gates treat it like a head kit.
// Fit: the hair is pushed down / scaled ≤ 8 % until no vertex pokes through the hat (roblox.js fitHairUnderHat); the hat's seat is measured (rim wraps the head, no gap).
import {HEAD} from '../avatar-style/body.js';
import {faceMaterial6} from '../avatar-style/faces6.js';
import {loadItem, robloxHair, toOurAxes, fitHairUnderHat, hatSeat, hatTop} from './roblox.js';
import {faceSamples, solveHat, poseHat, hiddenSamples, pokingTriangles, dropTriangles} from './hatfit5.js';

export async function attachCandidateHead(T, base, actor, cand) {
  const rep = {missing: [], hair: null, hat: null, fit: null, seat: null}, kit = new T.Group(); kit.name = 'hero2_head'; kit.position.y = HEAD.centre;
  const s = actor.pivots.head.scale; kit.scale.set(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1));
  const [hi, ai] = await Promise.all([cand.robloxHair ? loadItem(base, cand.robloxHair.id) : null, cand.robloxHat ? loadItem(base, cand.robloxHat.id) : null]);
  if (cand.robloxHair && !(hi?.ok && hi.mesh)) rep.missing.push(cand.robloxHair.id); if (cand.robloxHat && !(ai?.ok && ai.mesh)) rep.missing.push(cand.robloxHat.id);
  let hair = null, hat = null;
  if (hi?.ok && hi.mesh) { const h = robloxHair(T, base, hi, {role: 'hair', candidate: true}); hair = new T.Mesh(h.geo, h.mat); hair.name = 'cand_hair'; hair.castShadow = hair.receiveShadow = true; rep.hair = {id: hi.id, name: hi.name, tris: hi.tris}; }
  if (ai?.ok && ai.mesh) { const h = robloxHair(T, base, ai, {role: 'accessory', candidate: true}); hat = new T.Mesh(h.geo, h.mat); hat.name = 'cand_hat'; hat.castShadow = hat.receiveShadow = true; hat.scale.setScalar(cand.robloxHat.scale ?? 1); hat.position.y = cand.robloxHat.lift ?? 0; rep.hat = {id: ai.id, name: ai.name, tris: ai.tris}; }
  if (hair && hat) {   // fit the hair under the hat (positions in the head frame, the hat's own lift included)
    const hp = hair.geometry.attributes.position.array, tp = Float32Array.from(hat.geometry.attributes.position.array), hs = hat.scale.x; for (let i = 0; i < tp.length; i += 3) { tp[i] *= hs; tp[i + 1] = tp[i + 1] * hs + hat.position.y; tp[i + 2] *= hs; }
    const f = fitHairUnderHat(hp, tp, cand.fit ?? {}); rep.fit = f; rep.seat = hatSeat(tp);
    hair.position.y = -f.drop; hair.scale.setScalar(f.scale);
  } else if (hat) rep.seat = hatSeat(hat.geometry.attributes.position.array);
  if (hair) kit.add(hair); if (hat) kit.add(hat); actor.pivots.head.add(kit); actor.candKit = {kit, hair, hat}; kit.updateMatrixWorld(true);
  // D16 (owner): hair never through the beanie, brows + eyes fully visible under the brim. The face's real pixels are the samples (engine/hatfit5.js); the hat pose is SOLVED
  // (lift + tilt back), then the hair triangles that poke through the hat / stand in front of the face are dropped. Reported, never hidden: rep.hatFit.pass.
  if (hat && cand.hatFit?.solve) {
    const decal = actor.faceLayer, hf = rep.hatFit = {pass: false}, tier = actor.tier === 'hero' ? 'hero' : 'mid', drop = decal ? HEAD.centre - decal.position.y : 0;
    const names = cand.hatFit.faces ?? ['neutral'], info = cand.hatFit.facesInfo ?? [];   // gated faces (every one must be clear) + faces only reported (raised brows: shocked / scared)
    const grab = f => { const img = faceMaterial6(f, tier, actor.skin, {browStyle: actor.browStyle ?? null})?.map?.image; if (!img) return null; const w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, w, h); const px = g.getImageData(0, 0, w, h).data, A = new Uint8Array(w * h); for (let i = 0; i < A.length; i++) A[i] = px[i * 4 + 3];
      let st = Math.max(8, Math.round(w / 40)), S = faceSamples(A, w, h, {stride: st, drop}); while (S.samples.length > 90) S = faceSamples(A, w, h, {stride: st = Math.round(st * 1.25), drop}); return S; };
    if (!decal) hf.why = 'no face decal (set the face before the kit)';
    else {
      const per = names.map(grab), S = {samples: per.flatMap(x => x?.samples ?? []), counts: {brow: 0, eye: 0}, bands: per[0]?.bands}; for (const x of S.samples) S.counts[x.kind]++;
      if (!S.samples.length) hf.why = 'face images not readable';
      const infoS = info.map(grab).flatMap(x => x?.samples ?? []); hf.faces = names; hf.facesInfo = info;
      hf.samples = S.counts; hf.bands = S.bands; const base = hat.position.y;
      const sol = solveHat(T, kit, hat, S.samples, {base, lifts: cand.hatFit.lifts ?? null, tilts: cand.hatFit.tilts ?? undefined}); Object.assign(hf, {lift: sol.lift, tilt: sol.tilt, hatHidden: sol.hidden, tried: sol.tried});
      if (hair) {   // hair under the solved hat: push / scale (existing fit), then cut what still pokes through, then what stands in front of a face sample
        const hp = hair.geometry.attributes.position.array, tp = Float32Array.from(hat.geometry.attributes.position.array), v = new T.Vector3(); hat.updateMatrix();
        for (let i = 0; i < tp.length; i += 3) { v.set(tp[i], tp[i + 1], tp[i + 2]).applyMatrix4(hat.matrix); tp[i] = v.x; tp[i + 1] = v.y; tp[i + 2] = v.z; }
        const f = fitHairUnderHat(hp, tp, cand.fit ?? {}); rep.fit = f; rep.seat = hatSeat(tp); hair.position.y = -f.drop; hair.scale.setScalar(f.scale); hair.updateMatrix();
        hf.poked = dropTriangles(hair.geometry, pokingTriangles(T, hair, hat, hatTop, {clear: cand.fit?.clear ?? .03})); hf.hairFront = 0;
        for (let pass = 0; pass < 4; pass++) { hair.updateMatrixWorld(true); const r = hiddenSamples(T, kit, S.samples, [hair], {collect: true}); if (!r.hiddenSamples.size) break; hf.hairFront += dropTriangles(hair.geometry, r.blocked.get(hair) ?? new Set()); }
        const after = pokingTriangles(T, hair, hat, hatTop, {clear: cand.fit?.clear ?? .03}); rep.fit.after = {...rep.fit.after, pokes: after.size, worst: 0}; rep.fit.pass = after.size === 0; }
      hat.updateMatrixWorld(true); const fin = hiddenSamples(T, kit, S.samples, [hat, ...(hair ? [hair] : [])]); hf.hidden = {brow: fin.brow, eye: fin.eye}; hf.pass = !fin.brow[0] && !fin.eye[0] && (!hair || rep.fit.pass); hf.seat = rep.seat;
      if (infoS.length) { const r = hiddenSamples(T, kit, infoS, [hat, ...(hair ? [hair] : [])]); hf.infoHidden = {brow: r.brow, eye: r.eye}; }
      actor.candKit.samples = S.samples; }
    return rep;
  }
  return rep;
}
