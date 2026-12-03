// engine/cand5.js — C1 CHARACTER CANDIDATE kit (opt-in; cast/candidates/*.json): a Roblox hair + a Roblox hat worn over it on a classic R6 head.
// Items come from the R1 cache (engine/roblox.js loadItem; never committed, D6). Geometry is in the head frame (head centre = origin, studs);
// the kit group rides the head pivot with the inverse pivot scale (as the hero2 kit) and is named 'hero2_head' so the camera solves / gates treat it like a head kit.
// Fit: the hair is pushed down / scaled ≤ 8 % until no vertex pokes through the hat (roblox.js fitHairUnderHat); the hat's seat is measured (rim wraps the head, no gap).
import {HEAD} from '../avatar-style/body.js';
import {loadItem, robloxHair, toOurAxes, fitHairUnderHat, hatSeat} from './roblox.js';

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
  if (hair) kit.add(hair); if (hat) kit.add(hat); actor.pivots.head.add(kit); actor.candKit = {kit, hair, hat};
  return rep;
}
