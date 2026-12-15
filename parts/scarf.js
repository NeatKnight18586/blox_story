// parts/scarf.js — THE LAST FLOOR tier scarf (owner decision 2026-12-11, option d; opt-in prop, nothing else changes). One soft knitted-looking scarf,
// recoloured per tier: a slim roll (CAST 3) wrapped round the R6 neck (on the shoulders, round the base of the head) + ONE short hanging end down the chest with a
// small fringe. It is a CHILD OF THE TORSO MESH, so it follows every pose the torso takes (root lean / roll / yaw, broad torso scale, actor scale).
// Knit = geometry only (rib ridges across the roll, stitch columns + rows on the end): no texture map, no glow (emissive 0), metalness 0, matte wool
// roughness, one MeshStandardMaterial per tier colour, lit by the shared look like every other part. No text, no logos.
//   SCARF_TIERS                 tier → sRGB hex (ROOTS brown, MIST grey, RAIN blue (CAST 3: bluer, apart from MIST), WHITE warm off-white, GOLD warm yellow-gold)
//   scarfTier(name)             'gold' | 'GOLD' → 'GOLD'; an unknown tier throws (a cast typo is a hard FAIL, never a default colour)
//   scarfSpec([w, h, d])        pure layout in TORSO-LOCAL studs (the torso mesh's own frame: centre at 0, top at +h/2, front = +z)
//   ringPoint(S, u, v)          a point of the roll surface (u around the neck 0..1, from the front centre; v around the tube 0..1) — pure
//   endPoint(S, s, a, b)        a point of the hanging end (s down 0..1, a across −1..1, b through the thickness −1..1) — pure
//   scarfAttach(build)          {parent: 'torso', position, rotation, scale} — where the scarf group sits (identity in the torso frame) — pure
//   buildScarf(T, tier, spec)   → THREE.Group 'scarf' (roll + end + fringe)
//   attachScarf(T, actor, tier) → {tier, hex, parent, meshes} ; adds the group to actor.parts.torso
export const SCARF_TIERS = Object.freeze({ROOTS: '#7A5A3F', MIST: '#A6AAAE', RAIN: '#6A8AB4', WHITE: '#ECE8DF', GOLD: '#D69E1A'});
export const SCARF_ROUGHNESS = .9;
export function scarfTier(name) {
  const k = String(name ?? '').trim().toUpperCase();
  if (!Object.prototype.hasOwnProperty.call(SCARF_TIERS, k)) throw Error(`scarf: unknown tier "${name}" (ROOTS | MIST | RAIN | WHITE | GOLD)`);
  return k;
}
// R6 head (avatar-style/body.js HEAD × body5 HEAD5): round in plan, radius .6, its bottom ≈ the torso top (+.01). Faces sit ≥ .3 above its bottom.
export const R6_HEAD = {r: .6, bottomAbove: .01, mouthAbove: .3};
export function scarfSpec([w, h, d] = [2, 2, 1]) {
  const top = h / 2;
  return {torso: [w, h, d], top,
    ring: {y: top + .04, ax: .74, az: .72, azF: .64, n: 3, tubeR: .095, tubeV: .105, drop: .17, ribs: 30, rib: .07, groove: .05},   // CAST 3 polish: slimmer roll (was tubeR .135 / tubeV .15: read as a neck pillow in the face CU)   // squircle path round the neck (back az, front azF); the front droops .2 onto the chest, below the chin
    end: {x: .3, yTop: top - .06, len: 1.05, w: .42, t: .12, zChest: d / 2 + .02, zTop: .68, swing: 5 * Math.PI / 180, cols: 5, col: .22, rowStep: .09, row: .05},
    fringe: {n: 5, len: .13, r: .03}};
}
const sq = (c, n) => Math.sign(c) * Math.abs(c) ** (2 / n);
// the roll's centre line at u (0 = front centre, +x at u = .25) and its outward horizontal normal
export function ringCentre(S, u) {
  const R = S.ring, a = u * 2 * Math.PI, c = Math.sin(a), s = Math.cos(a), az = q => (q >= 0 ? R.azF ?? R.az : R.az), x = R.ax * sq(c, R.n), z = az(s) * sq(s, R.n);
  const e = 1e-4, x2 = R.ax * sq(Math.sin(a + e), R.n), z2 = az(Math.cos(a + e)) * sq(Math.cos(a + e), R.n), tx = x2 - x, tz = z2 - z, L = Math.hypot(tx, tz) || 1;
  const nx = tz / L, nz = -tx / L, out = nx * x + nz * z >= 0 ? 1 : -1;   // the normal that points away from the neck
  const y = R.y - R.drop * Math.max(0, z / (R.azF ?? R.az)) ** 2;
  return {p: [x, y, z], n: [nx * out, 0, nz * out]};
}
// the knit: rib ridges across the roll + two soft diagonal wrap grooves (the roll reads as a wound band, not a tube)
const ribMod = (R, u, v) => 1 + R.rib * Math.abs(Math.sin(Math.PI * R.ribs * u)) - R.groove * Math.max(0, Math.cos(2 * Math.PI * (v + 2 * u))) ** 4;
export function ringPoint(S, u, v) {
  const R = S.ring, {p, n} = ringCentre(S, u), b = v * 2 * Math.PI, m = ribMod(R, u, v);
  return [p[0] + n[0] * Math.cos(b) * R.tubeR * m, p[1] + Math.sin(b) * R.tubeV * m, p[2] + n[2] * Math.cos(b) * R.tubeR * m];
}
// the hanging end: comes out from under the front of the roll and lies on the chest (z eases from the roll to the chest by s = .35), a little swing
export function endPoint(S, s, a, b) {
  const E = S.end, k = Math.min(1, s / .35), ease = 1 - (1 - k) ** 3;
  const zc = E.zTop + (E.zChest + E.t / 2 * (1 + E.col) - E.zTop) * ease, yc = E.yTop - s * E.len, xc = E.x + Math.sin(E.swing) * s * E.len;
  const col = 1 + E.col * Math.cos(Math.PI * E.cols * (a + 1)) ** 2 - E.col / 2, row = 1 + E.row * Math.cos(2 * Math.PI * s * E.len / E.rowStep);
  const close = Math.min(1, Math.sqrt(Math.max(0, 1 - s) / .03));   // the last 3 % rounds shut (a closed bottom edge, no open slab)
  const wa = sq(a, 6) * E.w / 2 * (1 - .06 * s) * close, tb = sq(b, 6) * E.t / 2 * col * row * close;
  return [xc + wa, yc, zc + tb];
}
export function scarfAttach(build = 'adult_m') { return {parent: 'torso', build, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1]}; }

// ---- three.js ---------------------------------------------------------------------------------------------------------------------------------------------------------
function gridGeometry(T, U, V, f, {wrapU = false, wrapV = false, flip = false} = {}) {   // a (U × V) surface grid → indexed BufferGeometry (smooth normals; wrapped seams share vertices)
  const nu = wrapU ? U : U + 1, nv = wrapV ? V : V + 1, pos = new Float32Array(nu * nv * 3), idx = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) pos.set(f(i / U, j / V), (i * nv + j) * 3);
  const at = (i, j) => (i % nu) * nv + (j % nv);
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); flip ? idx.push(a, b, d, b, c, d) : idx.push(a, d, b, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const mats = new Map();
export function scarfMaterial(T, tier) {
  const k = scarfTier(tier); if (!mats.has(k)) { const m = new T.MeshStandardMaterial({color: new T.Color(SCARF_TIERS[k]), roughness: SCARF_ROUGHNESS, metalness: 0, name: 'scarf_' + k});
    m.userData.scarf = k; mats.set(k, m); }
  return mats.get(k);
}
export function buildScarf(T, tier, S = scarfSpec()) {
  const k = scarfTier(tier), m = scarfMaterial(T, k), g = new T.Group(); g.name = 'scarf'; g.userData.scarf = k;
  const roll = new T.Mesh(gridGeometry(T, 240, 18, (u, v) => ringPoint(S, u, v), {wrapU: true, wrapV: true, flip: true}), m); roll.name = 'scarf_roll';
  // the end: a slab swept down the chest (rounded-rectangle section); its bottom rounds shut (endPoint close), its top hides inside the roll
  const sec = t => { const a = t * 2 * Math.PI; return [Math.cos(a), Math.sin(a)]; };
  const end = new T.Mesh(gridGeometry(T, 60, 32, (s, t) => { const [a, b] = sec(t); return endPoint(S, s, a, b); }, {wrapV: true}), m); end.name = 'scarf_end'; end.geometry.userData.noBevel = true;
  g.add(roll, end);
  const fr = new T.CylinderGeometry(S.fringe.r, S.fringe.r * .8, S.fringe.len, 6);
  for (let i = 0; i < S.fringe.n; i++) { const a = -0.8 + 1.6 * i / (S.fringe.n - 1), p = endPoint(S, .97, a, 0), q = new T.Mesh(fr, m); q.name = 'scarf_fringe'; q.position.set(p[0], p[1] - S.fringe.len / 2 + .01, p[2]); g.add(q); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.noBevel = true; } });
  return g;
}
export function attachScarf(T, actor, tier) {
  const k = scarfTier(tier), torso = actor?.parts?.torso; if (!torso) throw Error('scarf: actor has no torso part');
  torso.geometry.computeBoundingBox(); const bb = torso.geometry.boundingBox, size = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z];
  const S = scarfSpec(size), A = scarfAttach(actor.build), g = buildScarf(T, k, S); g.position.set(...A.position); g.rotation.set(...A.rotation); g.scale.set(...A.scale);
  const old = torso.getObjectByName('scarf'); if (old) torso.remove(old);
  torso.add(g); actor.attachments ??= {}; actor.attachments.scarf = g;
  let meshes = 0; g.traverse(o => { if (o.isMesh) meshes++; });
  return {tier: k, hex: SCARF_TIERS[k], parent: 'torso', size: size.map(x => +x.toFixed(3)), meshes};
}
