// scripts/v2/giantprop-lib.js — Sunset Giant PROPORTION checker (look-dev round 4), pure maths. Input = labelled model-space point sets
// (the built model's skinned vertices grouped by their dominant bone + the stone head's block vertices), from scripts/v2/giantprop.js.
// Head unit h = head height (stone head blocks + brow ledge + jaw: top of skull → chin; crown ridge, beard, eyes excluded).
//   P1 heads tall   H / h in [7.5, 9]; H = floor (lowest foot / shin vertex) → top of the figure (max of skull top, shoulder-mass top), peaks excluded
//   P2 head sunk    skull top <= shoulder-mass top (chest + shoulder bones; peaks excluded) + 0.15 h
//   P3 top-heavy    shoulder width (x extent of the shoulder mass) >= 3.5 x head width AND >= 1.6 x hip width (pelvis bones);
//                   chest depth (z extent of the chest bone) >= 1.3 x hip depth
//   P4 legs         hip joint → floor <= 0.38 H; mean(thigh, shin) thickness >= 0.9 x upper-arm thickness
//                   (thickness = mean of the two extents perpendicular to the bone axis)
//   P5 hands        hand length (finger bones, along the forearm axis) >= 1.3 h; hand width (widest perpendicular extent) >= 1.0 h
//   P6 feet         foot length (foot bone, horizontal extent) >= 1.4 h
//   P7 arms         lowest fingertip in the hunched idle <= 0.12 H above that pose's floor (knuckle-walker reach; < 0 = below the soles)
// Rest pose = the bind skeleton + the pose layer WITHOUT the bend (parts/icegiant.js setState({rest: true})).
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function box(pts) { const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const p of pts) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); } return {min: mn, max: mx, size: mx.map((v, i) => v - mn[i])}; }
// extents of a point set in a bone frame: along = extent along axis, perp = [e1, e2] extents on two perpendicular axes
export function boneExtent(pts, axis) { const u = norm(axis), ref = Math.abs(u[1]) < .9 ? [0, 1, 0] : [1, 0, 0], v = norm(cross(u, ref)), w = cross(u, v);
  const r = [u, v, w].map(a => { let lo = Infinity, hi = -Infinity; for (const p of pts) { const d = dot(p, a); lo = Math.min(lo, d); hi = Math.max(hi, d); } return hi - lo; });
  return {along: r[0], perp: [r[1], r[2]], thick: (r[1] + r[2]) / 2, wide: Math.max(r[1], r[2])}; }
const pick = (byBone, names) => names.flatMap(n => byBone[n] ?? []);
const need = (byBone, names) => { if (!names.some(n => byBone[n]?.length)) throw Error('giantprop: no vertices on bones ' + names.join(' ')); };
export const REGIONS = {shoulder: ['chest', 'shoulderL', 'shoulderR'], chest: ['chest'], hips: ['hip', 'hipL', 'hipR'], upperArm: ['upperhandL'], thigh: ['leg1L'], shin: ['leg2L'],
  hand: ['indexf1L', 'indexf2L', 'indexf3L', 'widef1L', 'widef2L', 'widef3L', 'thumb1L', 'thumb2L', 'Thumb3L'], handR: ['indexf1R', 'indexf2R', 'indexf3R', 'widef1R', 'widef2R', 'widef3R', 'thumb1R', 'thumb2R', 'Thumb3R'], foot: ['footL']};
// rest/idle = {byBone: {boneName: [[x,y,z]...]}, headPts: [[x,y,z]...], bones: {boneName: [x,y,z]}} (model space)
export function summarise(rest, idle) {
  for (const k of ['shoulder', 'hips', 'upperArm', 'thigh', 'shin', 'hand', 'foot']) need(rest.byBone, REGIONS[k]);
  const feet = by => box(pick(by, ['footL', 'footR', 'leg2L', 'leg2R'])).min[1], floor = feet(rest.byBone), head = box(rest.headPts), h = head.size[1];
  const sh = box(pick(rest.byBone, REGIONS.shoulder)), hips = box(pick(rest.byBone, REGIONS.hips)), chest = box(pick(rest.byBone, REGIONS.chest));
  const top = Math.max(head.max[1], sh.max[1]), H = top - floor, B = rest.bones;
  const ext = (k, a, b) => boneExtent(pick(rest.byBone, REGIONS[k]), sub(B[b], B[a]));
  const ua = ext('upperArm', 'upperhandL', 'armL'), th = ext('thigh', 'leg1L', 'leg2L'), sn = ext('shin', 'leg2L', 'footL'), hand = ext('hand', 'armL', 'indexf1L');
  const foot = box(pick(rest.byBone, REGIONS.foot)), footL = foot.size[2];   // the golem faces +z
  const hipJ = (B.hipL[1] + B.hipR[1]) / 2 - floor;
  let reach = null, idleFloor = null; if (idle) { const fl = feet(idle.byBone), tips = box([...pick(idle.byBone, REGIONS.hand), ...pick(idle.byBone, REGIONS.handR)]); reach = tips.min[1] - fl; idleFloor = fl; }
  return {h, H, floor, skullTop: head.max[1], shoulderTop: sh.max[1], headW: head.size[0], shoulderW: sh.size[0], hipW: hips.size[0], chestD: chest.size[2], hipD: hips.size[2],
    hipJ, upperArmT: ua.thick, thighT: th.thick, shinT: sn.thick, handL: hand.along, handW: hand.wide, footL, reach, idleFloor};
}
const r3 = v => v === null ? null : +v.toFixed(3);
export function check(s) {
  const P = {};
  P.P1 = {headsTall: r3(s.H / s.h), pass: s.H / s.h >= 7.5 && s.H / s.h <= 9};
  P.P2 = {skullTop: r3(s.skullTop), shoulderTop: r3(s.shoulderTop), overH: r3((s.skullTop - s.shoulderTop) / s.h), pass: s.skullTop <= s.shoulderTop + .15 * s.h};
  P.P3 = {shoulderPerHead: r3(s.shoulderW / s.headW), shoulderPerHip: r3(s.shoulderW / s.hipW), chestPerHip: r3(s.chestD / s.hipD), pass: s.shoulderW >= 3.5 * s.headW && s.shoulderW >= 1.6 * s.hipW && s.chestD >= 1.3 * s.hipD};
  const legT = (s.thighT + s.shinT) / 2;
  P.P4 = {hipPerH: r3(s.hipJ / s.H), legPerArm: r3(legT / s.upperArmT), pass: s.hipJ <= .38 * s.H && legT >= .9 * s.upperArmT};
  P.P5 = {handL_h: r3(s.handL / s.h), handW_h: r3(s.handW / s.h), pass: s.handL >= 1.3 * s.h && s.handW >= 1.0 * s.h};
  P.P6 = {footL_h: r3(s.footL / s.h), pass: s.footL >= 1.4 * s.h};
  P.P7 = s.reach === null ? {reachPerH: null, pass: false, note: 'no idle pose'} : {reachPerH: r3(s.reach / s.H), pass: s.reach <= .12 * s.H};
  P.passed = Object.values(P).filter(p => p.pass).length;
  P.raw = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, r3(v)]));
  return P;
}
