// engine/hatfit5.js — D16 HERO ACCESSORY FIT (owner 2026-12-04): hair never through the beanie, brows + eyes fully visible under the brim.
// The face to protect is the REAL face decal: its opaque pixels (brows + eyes, not the mouth) become sample points on the head front (pure: `faceSamples`),
// and every candidate hat pose (lift, tilt back) is judged by rays from a fan of camera directions (browser: `hiddenSamples`). Nothing is hand-tuned:
//   solveHat      the cheapest (lift, tilt) from a grid with ZERO hidden samples (else the best found, reported as a FAIL)
//   cullHair      drops the hair triangles that poke through the hat's surface or stand between a camera and a face sample (the hat hides the rest)
// Pure parts are node-testable (tests/v2/hatfit.test.js); the ray parts need three + a DOM-free scene only.
import {HEAD, headFrontZ} from '../avatar-style/body.js';

export const DECAL = {W: 2 * HEAD.radius, H: 2 * HEAD.halfHeight};   // the face decal plane (avatar-style/faces5.js decalGeometry5), kit frame = head centre at the origin
// opaque rows → bands separated by ≥ gap empty rows: [{y0, y1}] top → bottom
export function rowBands(rows, gap = 10) {
  const out = []; let cur = null, empty = 0;
  rows.forEach((n, y) => { if (n > 0) { if (!cur) out.push(cur = {y0: y, y1: y}); else cur.y1 = y; empty = 0; } else if (cur && ++empty >= gap) cur = null; });
  return out;
}
// alpha plane (w × h, 0..255, row 0 = top of the canvas) → sample points in the kit frame [{p: [x, y, z], kind: 'brow' | 'eye', px, py}] (every opaque pixel on a `stride` grid
// outside the lowest band = the mouth). A face with 3 bands = brows, eyes, mouth; with 2 = eyes (+ brows), mouth; 1 band = all kept.
export function faceSamples(alpha, w, h, {stride = 18, drop = 0, thr = 128} = {}) {
  const rows = new Array(h).fill(0); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha[y * w + x] >= thr) rows[y]++;
  const bands = rowBands(rows, Math.max(6, Math.round(h * .012))), keep = bands.length >= 2 ? bands.slice(0, -1) : bands, out = [];
  keep.forEach((b, bi) => { const kind = keep.length >= 2 && bi === 0 ? 'brow' : 'eye';
    for (let y = b.y0; y <= b.y1; y += stride) for (let x = 0; x < w; x += stride) if (alpha[y * w + x] >= thr) {
      const u = (x + .5) / w, v = 1 - (y + .5) / h, X = (u - .5) * DECAL.W, Y = (v - .5) * DECAL.H - drop, Z = headFrontZ(X * .985) + .02;
      out.push({p: [+X.toFixed(4), +Y.toFixed(4), +Z.toFixed(4)], kind, px: x, py: y}); } });
  return {samples: out, bands: bands.map(b => [b.y0, b.y1]), counts: {brow: out.filter(s => s.kind === 'brow').length, eye: out.filter(s => s.kind === 'eye').length}};
}
// camera fan: yaws × elevations (deg) at distance D from the head centre (the lineup / golden / close-up cameras all live inside it)
export const FAN = {yaws: [-55, -28, 0, 28, 55], elevs: [-8, 6, 16], D: 6.4};
export const fanDirs = (fan = FAN) => fan.yaws.flatMap(y => fan.elevs.map(e => { const a = y * Math.PI / 180, b = e * Math.PI / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; }));

// ---- browser (three) -----------------------------------------------------------------------------------------------------------------
// hidden: for every sample, the number of fan directions whose ray to the sample is blocked by one of `occ` (meshes). → {brow: [hidden, total], eye: [...], rays, blocked: Map(mesh → Set(face))}
export function hiddenSamples(T, kit, samples, occ, {fan = FAN, collect = false} = {}) {
  let root = kit; while (root.parent) root = root.parent; root.updateMatrixWorld(true);   // the whole chain: the head pivot's scale / pose must be current
  const rc = new T.Raycaster(), dirs = fanDirs(fan), res = {brow: [0, 0], eye: [0, 0], rays: 0}, blocked = new Map(), hitSet = new Set(), cams = dirs.map(d => kit.localToWorld(new T.Vector3(...d).multiplyScalar(fan.D)));   // cameras in the KIT frame (head centre = origin)
  for (const s of samples) { const P = kit.localToWorld(new T.Vector3(...s.p)); let hid = false;
    for (const cam of cams) { const v = P.clone().sub(cam), L = v.length(); rc.set(cam, v.normalize()); rc.far = L - .004; res.rays++;
      const hits = rc.intersectObjects(occ, false); if (hits.length) { hid = true; if (collect) for (const h of hits) { let m = blocked.get(h.object); if (!m) blocked.set(h.object, m = new Set()); m.add(h.faceIndex); } } }
    res[s.kind][1]++; if (hid) { res[s.kind][0]++; hitSet.add(s); } }
  res.blocked = blocked; res.hiddenSamples = hitSet; return res;
}
// a hat pose: lift (studs, on top of the kit's own position), tilt back (deg: the front edge rises, the back edge drops), about the head centre
export function poseHat(hat, base, lift, tiltDeg) { hat.position.y = base + lift; hat.rotation.x = -tiltDeg * Math.PI / 180; hat.rotation.z = hat.userData?.roll ?? 0; hat.updateMatrix(); }   // roll (opt-in hat.userData.roll, rad) = worn at an angle, kept through the solve
export function solveHat(T, kit, hat, samples, {base = 0, lifts = null, tilts = [0, 2, 4, 6, 8, 10, 12, 14, 16], fan = FAN} = {}) {
  const L = lifts ?? Array.from({length: 17}, (_, i) => +(i * .025).toFixed(3)), tried = []; let best = null;
  for (const lift of L) for (const tilt of tilts) {
    poseHat(hat, base, lift, tilt); const r = hiddenSamples(T, kit, samples, [hat], {fan}), hidden = r.brow[0] + r.eye[0], cost = lift * 10 + tilt * .06;
    tried.push({lift, tilt, hidden}); if (!best || hidden < best.hidden || (hidden === best.hidden && cost < best.cost)) best = {lift, tilt, hidden, cost, brow: r.brow, eye: r.eye};
    if (hidden === 0) break; }   // grid is ordered by growing lift: the first clear pose per lift, cheapest tilt first
  // the first lift with a clear pose can still be improved by a smaller tilt at the same lift: the loop above already tries tilt ascending, so the first clear (lift, tilt) wins
  poseHat(hat, base, best.lift, best.tilt); return {...best, pass: best.hidden === 0, tried: tried.length};
}
// remove triangles from a BufferGeometry (indexed) → count removed
export function dropTriangles(geo, faces) {
  if (!faces.size) return 0; const idx = geo.index.array, keep = []; for (let f = 0; f < idx.length / 3; f++) if (!faces.has(f)) keep.push(idx[f * 3], idx[f * 3 + 1], idx[f * 3 + 2]);
  const n = idx.length / 3 - keep.length / 3; geo.setIndex(keep); return n;
}
// hair triangles that poke through the hat: a hair vertex (kit frame) pokes when it is higher than the hat's outer height field at its (x, z) minus `clear`
// (engine/roblox.js hatTop: the max y of the hat's own vertices per cell, transformed by the hat's pose). Returns the Set of triangle indices to drop.
export function pokingTriangles(T, hair, hat, hatTop, {clear = .03} = {}) {
  hat.updateMatrix(); hair.updateMatrix(); const hp = hat.geometry.attributes.position, tp = new Float32Array(hp.count * 3), v = new T.Vector3();
  for (let i = 0; i < hp.count; i++) { v.fromBufferAttribute(hp, i).applyMatrix4(hat.matrix); tp.set([v.x, v.y, v.z], i * 3); }
  const top = hatTop(tp), pos = hair.geometry.attributes.position, idx = hair.geometry.index.array, bad = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(hair.matrix); const t = top(v.x, v.z); if (t != null && v.y > t - clear) bad[i] = 1; }
  const out = new Set(); for (let f = 0; f < idx.length / 3; f++) if (bad[idx[f * 3]] || bad[idx[f * 3 + 1]] || bad[idx[f * 3 + 2]]) out.add(f); return out;
}
