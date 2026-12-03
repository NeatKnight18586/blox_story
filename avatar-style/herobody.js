// avatar-style/herobody.js — HERO v2 BODY kits (docs/hero/HERO_V2.md BODY; opt-in preset `bodyKit: 'hero2'` = Casual (shipped) | 'hero2-hoodie' (library), Actor v5 / R6).
// Casual first (see below); the hoodie kit that follows is kept as an opt-in library part:
// White hoodie (hood roll round the back of the neck + a hood drape down the back, 2 drawstrings with aglets, a raised kangaroo pocket
// with a groove outline, ribbed hem, NO star), arms in 3 bands (white upper from regions, butter-yellow lower from regions, white cuff
// ring added here), wide-leg black-charcoal cargo pants (flared shell, a cargo pocket + flap on each outer thigh, 3 geometry folds per leg)
// and chunky white sneakers (rounded toe, darker sole line). Every piece is a CHILD of its R6 part (torso / arm / leg), so it moves
// rigidly with the part and can never gap from it. V10: solid colours, one material per colour, no maps, no vertex colours.
// Pure helpers first (BODY, flare): Node-testable.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const BODY2 = {
  white: '#F1ECEB', yellow: '#F6CF68', string: '#EAE4E3', aglet: '#D9D3D2', groove: '#D8D1D0', hem: '#E8E2E1',
  pants: '#2E2A2B', pantsFlap: '#383334', fold: '#262324', shoe: '#F1F0F2', sole: '#DAD8DC',
};
// geometry numbers (studs, part-local; torso 2×2×1, limbs 1×2×1, origin = part centre, +z = front)
export const BODY = {
  hoodRoll: {R: .56, tube: .19, arc: 1.5 * Math.PI, y: 1.03, z: -.02, squash: .78},   // horizontal roll, open toward the face
  hoodDrape: {w: 1.34, h: .98, d: .26, r: .12, y: .5, z: -.5 - .07},                    // hood lying on the upper back
  pocket: {w: 1.34, h: .6, d: .1, y: -.46, z: .5 + .04, frame: .034},
  hem: {w: 2.06, h: .2, d: 1.06, y: -.9},
  string: {r: .026, len: .56, x: .21, y: .93, z: .535, splay: 6},
  cuff: {w: 1.1, h: .34, d: 1.1, y: -.83},
  pants: {top: 1.06, hemW: 1.46, h: 1.62, y: .17, depth: 1.04, hemD: 1.34, r: .1},          // flared shell, hem at y = -.64 (covers the sneaker top at -.58)
  cargo: {w: .17, h: .56, d: .66, y: .3, flapH: .2, flapY: .62},
  sneaker: {w: 1.08, h: .46, d: 1.5, y: -.77, z: .16, r: .17, soleH: .13},
};
// flared rounded box (pure geometry): width / depth interpolate top → hem along y
export function flaredBox({top, hemW, h, depth, hemD, r}) {
  const g = new RoundedBoxGeometry(1, h, 1, 3, r / 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = (h / 2 - p.getY(i)) / h, w = top + (hemW - top) * t, d = depth + (hemD - depth) * t; p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * d); }   // unit box (±.5) × the section size
  g.computeVertexNormals(); return g;
}
const mats = new Map();
const mat = (name, color) => { const k = name + color; if (!mats.has(k)) { const m = new T.MeshStandardMaterial({color, roughness: .58, metalness: 0}); m.name = name; mats.set(k, m); } return mats.get(k); };
const mesh = (g, m, name, at = [0, 0, 0]) => { const o = new T.Mesh(g, m); o.name = name; o.position.set(...at); o.castShadow = true; o.receiveShadow = true; o.userData.noBevel = true; return o; };
const rb = (w, h, d, r, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));

function buildHoodieTorso(torso) {
  const B = BODY, M = BODY2, add = o => { torso.add(o); return o; };
  const H = B.hoodRoll, tg = new T.TorusGeometry(H.R, H.tube, 14, 36, H.arc); tg.rotateX(Math.PI / 2); tg.rotateY(H.arc / 2 + Math.PI / 2);   // opening faces +z
  const roll = add(mesh(tg, mat('hoodie', M.white), 'hood_roll', [0, H.y, H.z])); roll.scale.y = H.squash;
  const D = B.hoodDrape; add(mesh(rb(D.w, D.h, D.d, D.r, 4), mat('hoodie', M.white), 'hood_drape', [0, D.y, D.z]));
  const P = B.pocket; add(mesh(rb(P.w, P.h, P.d, .05), mat('hoodie', M.white), 'pocket', [0, P.y, P.z]));
  const f = P.frame, fy = P.h + 2 * f, fx = P.w + 2 * f, fz = P.z - .012;   // groove outline: four thin darker bars hugging the raised panel
  for (const s of [-1, 1]) { add(mesh(rb(fx, f, .06, .015, 2), mat('groove', M.groove), 'pocket_groove_h', [0, P.y + s * (P.h / 2 + f / 2), fz])); add(mesh(rb(f, fy, .06, .015, 2), mat('groove', M.groove), 'pocket_groove_v', [s * (P.w / 2 + f / 2), P.y, fz])); }
  for (const s of [-1, 1]) { const sl = add(mesh(rb(.05, .3, .05, .02, 2), mat('groove', M.groove), 'pocket_slit', [s * (P.w / 2 - .17), P.y + .02, P.z + P.d / 2])); sl.rotation.z = -s * .45; }
  const E = B.hem; add(mesh(rb(E.w, E.h, E.d, .06), mat('hem', M.hem), 'hoodie_hem', [0, E.y, 0]));
  const S = B.string; for (const s of [-1, 1]) {
    const g = new T.Group(); g.name = 'drawstring'; g.position.set(s * S.x, S.y, S.z); g.rotation.z = s * S.splay * Math.PI / 180; torso.add(g);
    g.add(mesh(new T.CylinderGeometry(S.r, S.r, S.len, 10), mat('string', M.string), 'string', [0, -S.len / 2, 0]));
    g.add(mesh(new T.CylinderGeometry(S.r * 1.3, S.r * 1.15, .09, 10), mat('aglet', M.aglet), 'aglet', [0, -S.len - .035, 0])); }
}
function buildHoodieArm(arm) { const C = BODY.cuff; arm.add(mesh(rb(C.w, C.h, C.d, .06), mat('hoodie', BODY2.white), 'cuff', [0, C.y, 0])); }
function buildCargoLeg(leg, side) {   // side: -1 = the hero's right (x < 0 at rest), +1 = left; the outer thigh is the side the leg's hip sits on
  const B = BODY, M = BODY2, P = B.pants, out = side;
  leg.add(mesh(flaredBox({top: P.top, hemW: P.hemW, h: P.h, depth: P.depth, hemD: P.hemD, r: P.r}), mat('pants', M.pants), 'pants', [out * .04, P.y, 0]));
  const C = B.cargo; leg.add(mesh(rb(C.w, C.h, C.d, .05), mat('pants', M.pants), 'cargo_pocket', [out * (P.top / 2 + .04 + C.w / 2 - .02 + .04), C.y, 0]));
  leg.add(mesh(rb(C.w + .04, C.flapH, C.d + .02, .04), mat('pants_flap', M.pantsFlap), 'cargo_flap', [out * (P.top / 2 + .04 + C.w / 2 - .02 + .045), C.flapY - .03, 0]));
  const fold = (name, len, r, at, rot) => { const f = mesh(new T.CapsuleGeometry(r, len, 4, 10), mat('pants_fold', M.pants), name, at); f.rotation.set(...rot); f.scale.set(1, 1, .6); leg.add(f); };
  fold('fold_knee_front', .78, .06, [out * .02, -.02, .62], [0, 0, Math.PI / 2 + out * .12]);                 // across the front of the knee, slightly slanted
  fold('fold_knee_side', .5, .05, [out * .6, -.12, .08], [Math.PI / 2, 0, out * .1]);                          // along the outer knee
  fold('fold_hem', .84, .055, [out * .02, -.56, .66], [0, 0, Math.PI / 2 - out * .08]);                        // where the hem stacks on the shoe
  const N = B.sneaker, shoe = new T.Group(); shoe.name = 'sneaker'; leg.add(shoe);
  shoe.add(mesh(rb(N.w, N.h, N.d, N.r, 5), mat('sneaker', M.shoe), 'sneaker_upper', [0, N.y + N.soleH / 2, N.z]));
  shoe.add(mesh(rb(N.w + .03, N.soleH, N.d + .03, N.soleH / 2 - .005, 4), mat('sole', M.sole), 'sneaker_sole', [0, -1 + N.soleH / 2 + .005, N.z]));
}
// CASUAL outfit (owner H1b review, the "Casual" figure of docs/hero/ref/hero-v2-casual.png; the shipped hero): dusty periwinkle crewneck sweatshirt (torso + full-length
// sleeves from cast regions), a slightly darker ribbed collar ring + cuff rings (geometry), skin hands, straight stone-khaki pants on NORMAL R6 legs (no flare, no
// pockets, no folds: the rule for the hero and the whole cast), plain white sneakers = the classic leg bottom in white + a thin darker sole line.
// material values are calibrated so the RENDERED colour (hero turntable front, lit mid-torso) lands within ΔE2000 <= 6 of the owner's #8F98BA / #7B84A6 (scripts/v2/herocolour.js: sweater #8F98BA reads #A0A7B9 uncorrected, ΔE 7.1)
export const CASUAL = {sweat: '#808BBB', rib: '#6C77A7', target: {sweat: '#8F98BA', rib: '#7B84A6'}, hands: '#EECEBF', pants: '#CBBDB3', shoe: '#F1F0F2', sole: '#DAD8DC'};
export const CASUAL_GEO = {collar: {R: .47, tube: .075, y: 1.005, squash: .72, vDepth: .25, vHalf: .3}, cuff: {w: 1.05, h: .2, d: 1.05, y: -.64}, sole: {w: 1.02, h: .07, d: 1.04, y: -.965}};
// crewneck collar path (pure): round at the back and sides (an ellipse R × R·squash), a shallow V at the centre front: from the top-front corners (±vHalf) down to
// the apex (0, y − vDepth) lying on the torso front face. Returns closed polyline points [x, y, z] (torso frame: y = top of the torso at `y`, front face z = .5).
export function collarPath(C = CASUAL_GEO.collar, n = 40) {
  const pts = [], zf = .5 + C.tube * .55, vs = 8;
  for (let i = 0; i <= vs; i++) { const u = i / vs, x = -C.vHalf + 2 * C.vHalf * u, d = 1 - Math.abs(x) / C.vHalf; pts.push([x, C.y - C.vDepth * Math.max(0, d), zf + .02 * (1 - d)]); }   // left corner → apex → right corner, on the front face
  const f0 = Math.asin(Math.min(1, C.vHalf / C.R));   // the ellipse resumes behind the corners, over the top face
  for (let i = 1; i < n; i++) { const f = f0 + (2 * Math.PI - 2 * f0) * i / n; pts.push([Math.sin(f) * C.R, C.y, Math.cos(f) * C.R * C.squash]); }
  return pts;
}
function buildCasualTorso(torso) {
  const C = CASUAL_GEO.collar, curve = new T.CatmullRomCurve3(collarPath(C).map(p => new T.Vector3(...p)), true, 'centripetal'), g = new T.TubeGeometry(curve, 96, C.tube, 10, true);
  torso.add(mesh(g, mat('rib', CASUAL.rib), 'collar_ring', [0, 0, 0]));
}
function buildCasualArm(arm) { const C = CASUAL_GEO.cuff; arm.add(mesh(rb(C.w, C.h, C.d, .06), mat('rib', CASUAL.rib), 'cuff_ring', [0, C.y, 0])); }
function buildCasualLeg(leg) { const C = CASUAL_GEO.sole; leg.add(mesh(rb(C.w, C.h, C.d, .03, 2), mat('sole', CASUAL.sole), 'sneaker_sole', [0, C.y, 0])); }
// Mount a body kit on an actor built from cast/hero.json (Actor v5): 'hero2' = Casual (default, shipped); 'hero2-hoodie' = the opt-in white hoodie + wide cargo pants + chunky sneakers (library only).
export function attachHeroBody(a, kind = 'hero2') {
  if (a.heroBody) return a.heroBody;
  if (a.body !== 'v5') throw Error("bodyKit 'hero2': Actor v5 (classic R6) only");
  if (kind === 'hero2-hoodie') { buildHoodieTorso(a.parts.torso); for (const k of ['leftArm', 'rightArm']) buildHoodieArm(a.parts[k]); buildCargoLeg(a.parts.leftLeg, -1); buildCargoLeg(a.parts.rightLeg, 1); }
  else { buildCasualTorso(a.parts.torso); for (const k of ['leftArm', 'rightArm']) buildCasualArm(a.parts[k]); for (const k of ['leftLeg', 'rightLeg']) buildCasualLeg(a.parts[k]); }
  return (a.heroBody = {kind, parts: ['torso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']});
}
