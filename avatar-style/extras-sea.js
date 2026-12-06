// avatar-style/extras-sea.js — SEA-ROPE head accessory (opt-in, merged additively in accessories.js): blindfold = a cloth band over the eyes (head-pivot coordinates,
// centre y .58, front z ≈ .55), a knot at the back of the head and two tails; `o.sway` t-less: tails hang, no state. R6 only, no text.
import * as T from 'three';
import {HEAD} from './body.js';
const cloth = c => new T.MeshStandardMaterial({color: c, roughness: .92, metalness: 0, side: T.DoubleSide});
export function blindfold(o = {}) {
  const g = new T.Group(), m = cloth(o.color ?? '#d8d0c0'), y = HEAD.centre + .08, h = o.h ?? .36;
  const band = new T.Mesh(new T.CylinderGeometry(o.r ?? .62, o.r ?? .62, h, 28, 1, true), m); band.scale.set(1.0, 1, .98); band.position.set(0, y, 0); band.castShadow = true; g.add(band);   // slightly proud of the head box (half width .55)
  const knot = new T.Mesh(new T.SphereGeometry(.14, 10, 8), m); knot.position.set(0, y, -.64); knot.scale.set(1.2, 1, .8); g.add(knot);
  for (const s of [-1, 1]) { const t = new T.Mesh(new T.BoxGeometry(.13, .62, .035), m); t.position.set(s * .1, y - .36, -.68); t.rotation.set(.12, 0, s * .22); g.add(t); }
  return g;
}
export const ACCESSORIES_SEA = {blindfold}, HEAD_SEA = ['blindfold'];
