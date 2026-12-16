// engine/fixtures/lastfloor/lfprops.js — BOARD v2 PREP: the five props the board needs that the kit lacked (opt-in: board v2 / clay specs, engine/fixtures/lastfloor/eplayout.js).
// Plain primitives (boxes, cylinders, spheres) in studs, no new look: wood, the blue plank, pastel balloons (never strong red: the beanie is the only red), dark bark notches.
//   ladder (row 11)  against the bark: foot on the ground/deck, top leaning into the stalk;  plank (14) a blue plank bridge;  balloons (4) 5 balloons on strings;
//   notches (21) climbing notches cut into the bark;  tub (28) the Gold roof tub that SLIDES: tubSlide(tub, k), k 0..1 (setState tubSlide).
// Every builder returns a Group whose origin = the prop's anchor (ladder: foot centre; plank: centre; balloons: the hand point; notches: the lowest notch on the bark
// surface; local +z = out of the bark / the prop's front) and userData.box = its board-size box {s: [w, h, d]} for world.json.
export const PROPS2 = {
  ladder: {len: 14, w: 1.9, rail: .28, rung: .2, step: 1.1, lean: 14, wood: '#8a6a45'},
  plank: {len: 12, w: 2.2, t: .35, col: '#4f7fb3'},
  balloons: {n: 5, r: .85, string: 6.5, cols: ['#f2c94c', '#6fb7e8', '#8fd3a8', '#b9a3e3', '#f4a261']},
  notches: {n: 9, step: 1.5, w: 1.1, h: .42, d: .5, col: '#3a2a1c', stagger: .7},
  tub: {slide: 1, drop: 7, tilt: 38},
};
const D = Math.PI / 180, mat = (T, c, o = {}) => new T.MeshStandardMaterial({color: c, roughness: .85, ...o});
const shade = (g) => { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
export function ladder(T, o = {}) { const P = {...PROPS2.ladder, ...o}, g = new T.Group(), m = mat(T, P.wood), lean = P.lean * Math.PI / 180, inner = new T.Group(); g.name = 'prop-ladder'; g.add(inner); inner.rotation.x = -lean;   // leans toward -z (into the bark)
  for (const sx of [-1, 1]) { const r = new T.Mesh(new T.BoxGeometry(P.rail, P.len, P.rail), m); r.position.set(sx * P.w / 2, P.len / 2, 0); inner.add(r); }
  for (let y = P.step * .8; y < P.len - .3; y += P.step) { const r = new T.Mesh(new T.CylinderGeometry(P.rung / 2, P.rung / 2, P.w, 8), m); r.rotation.z = Math.PI / 2; r.position.set(0, y, 0); inner.add(r); }
  g.userData.box = {s: [P.w + P.rail, P.len * Math.cos(lean), P.len * Math.sin(lean) + P.rail], c: [0, P.len * Math.cos(lean) / 2, -P.len * Math.sin(lean) / 2]}; return shade(g); }
export function plank(T, o = {}) { const P = {...PROPS2.plank, ...o}, g = new T.Group(); g.name = 'prop-plank';
  const b = new T.Mesh(new T.BoxGeometry(P.w, P.t, P.len), mat(T, P.col)); b.position.y = P.t / 2; g.add(b);
  for (const z of [-P.len / 2 + .6, P.len / 2 - .6]) { const c = new T.Mesh(new T.BoxGeometry(P.w * .96, P.t * 1.1, .25), mat(T, '#3d6590')); c.position.set(0, P.t / 2, z); g.add(c); }
  g.userData.box = {s: [P.w, P.t, P.len], c: [0, P.t / 2, 0]}; return shade(g); }
export function balloons(T, o = {}) { const P = {...PROPS2.balloons, ...o}, g = new T.Group(), sm = new T.LineBasicMaterial({color: '#e8e4da'}); g.name = 'prop-balloons';
  for (let k = 0; k < P.n; k++) { const a = (k - (P.n - 1) / 2) * .32, top = [Math.sin(a) * 2.2, P.string + Math.cos(a * 2) * .6 + (k % 2) * .5, (k % 2 ? .5 : -.4)];
    const b = new T.Mesh(new T.SphereGeometry(P.r, 16, 12), mat(T, P.cols[k % P.cols.length], {roughness: .35})); b.scale.y = 1.18; b.position.set(...top); g.add(b);
    g.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, 0), new T.Vector3(top[0], top[1] - P.r * 1.15, top[2])]), sm)); }
  g.userData.box = {s: [5.6, P.string + 2.8, 2.6], c: [0, (P.string + 2.8) / 2, 0]}; return shade(g); }
export function notches(T, o = {}) { const P = {...PROPS2.notches, ...o}, g = new T.Group(), m = mat(T, P.col, {roughness: 1}); g.name = 'prop-notches';
  for (let k = 0; k < P.n; k++) { const n = new T.Mesh(new T.BoxGeometry(P.w, P.h, P.d), m); n.position.set((k % 2 ? 1 : -1) * P.stagger / 2, k * P.step, -P.d * .35); n.rotation.x = .25; g.add(n);
    const lip = new T.Mesh(new T.BoxGeometry(P.w * 1.1, .12, .3), mat(T, '#6b5236')); lip.position.set(n.position.x, n.position.y - P.h / 2, .05); g.add(lip); }
  g.userData.box = {s: [P.w + P.stagger, (P.n - 1) * P.step + P.h, P.d], c: [0, (P.n - 1) * P.step / 2, 0]}; return shade(g); }
// the Gold roof tub slides: k 0..1 along `dir` (world, horizontal: palace centre -> tub) over `run` studs to the roof edge, tipping, then drops `drop` studs (pure in k)
export function tubPose(k, {run, drop = PROPS2.tub.drop, tilt = PROPS2.tub.tilt} = {}) { k = Math.min(1, Math.max(0, k)); const s = Math.min(1, k / .7), f = Math.max(0, (k - .7) / .3);
  return {along: run * (s * s * (3 - 2 * s)) + f * 1.5, down: drop * f * f, tiltDeg: tilt * Math.max(0, (k - .55) / .45)}; }
export function tubSlide(T, tub, k, ctx) { const st = tub.userData.slide ??= {p: tub.position.clone(), r: tub.rotation.clone()}; const P = tubPose(k, ctx), par = tub.parent;
  const dw = new T.Vector3(...ctx.dir).normalize(), dl = par ? dw.clone().transformDirection(par.matrixWorld.clone().invert()) : dw, s = par ? par.getWorldScale(new T.Vector3()).x : 1;
  tub.position.copy(st.p).addScaledVector(dl.setY(0).normalize(), P.along / s); tub.position.y = st.p.y - P.down / s; tub.rotation.copy(st.r);
  tub.rotateOnWorldAxis(new T.Vector3(dw.z, 0, -dw.x).normalize(), P.tiltDeg * Math.PI / 180); tub.updateMatrixWorld(true); return P; }
// the giant's smile (opt-in face for the board's giant 'smile'): the mouth-corner / cheek bones moved up + out, the lower lids up (squint), in WORLD studs (k 0..1); reset with giantSmile(g, 0)
export const GIANT_SMILE = {up: 1.6, out: .9, lift: .8, squint: -.35, jaw: 0, bones: {corner: ['risorius02L', 'risorius03L', 'risorius02R', 'risorius03R', 'oris06L', 'oris06R', 'oris07L', 'oris07R'], lift: ['levator05L', 'levator05R', 'levator06L', 'levator06R', 'levator04L', 'levator04R'], squint: ['orbicularis04L', 'orbicularis04R', 'oculi01L', 'oculi01R']}};
export function giantSmile(T, giant, k = 1) { const sk = giant.skeleton ?? (() => { let s = null; giant.group.traverse(o => { if (o.isSkinnedMesh && !s) s = o.skeleton; }); return s; })(); if (!sk) return {moved: 0};
  const H = 1, by = n => sk.bones.find(b => b.name === n), head = by('head'); if (!head) return {moved: 0}; head.updateWorldMatrix(true, true); const hc = head.getWorldPosition(new T.Vector3()); let moved = 0;
  const jaw = by('jaw'); if (jaw) { const r0 = jaw.userData.restRot ??= jaw.quaternion.clone(); jaw.quaternion.copy(r0); if (k > 0 && GIANT_SMILE.jaw) jaw.rotateX(GIANT_SMILE.jaw * D * k); }   // the mouth a little open (a laugh, not a grimace)
  for (const [list, up, out] of [[GIANT_SMILE.bones.corner, GIANT_SMILE.up, GIANT_SMILE.out], [GIANT_SMILE.bones.lift, GIANT_SMILE.lift, 0], [GIANT_SMILE.bones.squint, GIANT_SMILE.squint, 0]]) for (const n of list) { const b = by(n); if (!b) continue;
    const rest = b.userData.restPos ??= b.position.clone(); b.position.copy(rest); if (k <= 0) { moved++; continue; } b.updateWorldMatrix(true, false);
    const w = b.getWorldPosition(new T.Vector3()), side = new T.Vector3(w.x - hc.x, 0, w.z - hc.z); if (side.lengthSq() > 1e-9) side.normalize();
    const dW = new T.Vector3(0, up * H * k, 0).addScaledVector(side, out * H * k), inv = b.parent.matrixWorld.clone().invert(), a = w.clone().applyMatrix4(inv), c = w.clone().add(dW).applyMatrix4(inv);
    b.position.add(c.sub(a)); moved++; }
  giant.group.updateMatrixWorld(true); return {moved}; }
