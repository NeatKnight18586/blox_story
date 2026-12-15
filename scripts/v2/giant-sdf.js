// scripts/v2/giant-sdf.js — PURE smooth-sculpt kit for the Sunset Giant V1.5 blockout (no three import: runs in node tests and in the page).
// A FORM is an ordered list of blobs, each a signed-distance primitive, combined in list order:
//   op 'u' = smooth union (k = blend radius), op 's' = smooth subtraction (sockets, nostrils, the mouth groove).
//   t 'e' = ellipsoid {c, r, rot?}   t 'c' = round cone / capsule {a, b, ra, rb}
// Every size is a ratio of the shoulder width S. Face blobs live in HEAD-LOCAL coords (origin = the body's head.c, +z = toward camera C).
// `mirror: true` adds the x-mirrored twin (the authored blob is the giant's screen-right side, x > 0).
// Expressions are data: {blobName: {dc, dr, da, db, dra, drb}} deltas, mirrored with the blob.

export const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const ssub = (d, s, k) => -smin(-d, s, k);   // d minus s, smoothed

// rotation (degrees, YXZ euler as three builds it) → the inverse 3x3 (rows) used to bring a point into the blob's frame
export function invRot(rot) {
  if (!rot || (!rot[0] && !rot[1] && !rot[2])) return null;
  const [x, y, z] = rot.map(d => d * Math.PI / 180), cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  // R = Ry * Rx * Rz ; inverse = transpose
  const R = [
    [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx],
    [cx * sz, cx * cz, -sx],
    [-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx]];
  return [[R[0][0], R[1][0], R[2][0]], [R[0][1], R[1][1], R[2][1]], [R[0][2], R[1][2], R[2][2]]];
}

export function sdEllipsoid(px, py, pz, b) {
  let x = px - b.c[0], y = py - b.c[1], z = pz - b.c[2];
  if (b._inv) { const m = b._inv, X = m[0][0] * x + m[0][1] * y + m[0][2] * z, Y = m[1][0] * x + m[1][1] * y + m[1][2] * z, Z = m[2][0] * x + m[2][1] * y + m[2][2] * z; x = X; y = Y; z = Z; }
  const r = b.r, k0 = Math.hypot(x / r[0], y / r[1], z / r[2]), k1 = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
}
// round cone (iq), a → b, radii ra → rb
export function sdRoundCone(px, py, pz, b) {
  const [ax, ay, az] = b.a, bx = b.b[0] - ax, by = b.b[1] - ay, bz = b.b[2] - az, x = px - ax, y = py - ay, z = pz - az;
  const r1 = b.ra, r2 = b.rb, l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const yv = x * bx + y * by + z * bz, zv = yv - l2;
  const qx = x * l2 - bx * yv, qy = y * l2 - by * yv, qz = z * l2 - bz * yv, x2 = qx * qx + qy * qy + qz * qz, y2 = yv * yv * l2, z2 = zv * zv * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zv) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - r1;
}
export const sdBlob = (x, y, z, b) => b.t === 'c' ? sdRoundCone(x, y, z, b) : sdEllipsoid(x, y, z, b);

// face.pitch (degrees, + = the face tips DOWN toward the plaza / camera C) rotates every face blob, the eyes and the marks about the head centre
export const pitchPt = (p, deg) => { if (!deg) return p; const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; };
const add3 = (a, d) => d ? a.map((v, i) => v + d[i]) : a;
const mx = v => v && [-v[0], v[1], v[2]];
const mrot = r => r && [r[0], -r[1], -r[2]];
// apply one expression's deltas, then expand mirrors; offset = head.c (face blobs → body-local coords)
export function expandFace(face, expr = 'neutral', offset = [0, 0, 0]) {
  const ex = (face.expr ?? {})[expr] ?? {}; if (expr !== 'neutral' && !face.expr?.[expr]) throw Error(`face ${face.id}: no expression ${expr}`);
  const out = [];
  for (const b0 of face.blobs) {
    const d = ex[b0.n] ?? {}, b = {...b0};
    if (b.t === 'c') { b.a = add3(b.a, d.da); b.b = add3(b.b, d.db); b.ra += d.dra ?? 0; b.rb += d.drb ?? 0; }
    else { b.c = add3(b.c, d.dc); b.r = add3(b.r, d.dr); if (d.drot) b.rot = add3(b.rot ?? [0, 0, 0], d.drot); }
    const twins = [b]; if (b.mirror) twins.push(b.t === 'c' ? {...b, n: b.n + 'M', a: mx(b.a), b: mx(b.b)} : {...b, n: b.n + 'M', c: mx(b.c), rot: mrot(b.rot)});
    const P = face.pitch ?? 0;
    for (const t of twins) out.push(t.t === 'c' ? {...t, a: add3(pitchPt(t.a, P), offset), b: add3(pitchPt(t.b, P), offset)}
      : {...t, c: add3(pitchPt(t.c, P), offset), rot: P ? [(t.rot?.[0] ?? 0) + P, t.rot?.[1] ?? 0, t.rot?.[2] ?? 0] : t.rot});
  }
  return out;
}
// marks (recognizable-test landmarks) after the expression: [name, body-local point]; mirrored marks give L + R
export function faceMarks(face, expr = 'neutral', offset = [0, 0, 0]) {
  const ex = ((face.expr ?? {})[expr] ?? {})._marks ?? {}, out = {};
  for (const [k, p] of Object.entries(face.marks)) { const q = add3(p, ex[k]); const P = face.pitch ?? 0; out[k] = (k === 'browShadow' || k === 'eye' ? [q, mx(q)] : [q]).map(r => add3(pitchPt(r, P), offset)); }
  return out;
}

// the whole sculpt: body parts (ellipsoids, smooth union kBody) + the head cranium + the face blobs in order
export const faceEyes = (face, offset = [0, 0, 0]) => [1, -1].map(sx => add3(pitchPt([sx * face.eyes.c[0], face.eyes.c[1], face.eyes.c[2]], face.pitch ?? 0), offset));
export function buildForm(v, face, expr = 'neutral') {
  const h = v.head, blobs = v.parts.map(p => ({n: p.n, op: 'u', t: 'e', c: p.c, r: p.r, rot: p.rot, k: v.kBody ?? .06, mass: !!p.mass}));
  blobs.push({n: 'cranium', op: 'u', t: 'e', c: h.c, r: [h.w / 2, h.h / 2, h.d / 2], rot: h.rot, k: face.kHead ?? .05});
  blobs.push(...expandFace(face, expr, h.c));
  for (const b of blobs) if (b.t !== 'c') b._inv = invRot(b.rot);
  return blobs;
}
export function sdForm(blobs, x, y, z) {
  let d = Infinity;
  for (const b of blobs) { const s = sdBlob(x, y, z, b); d = b.op === 's' ? ssub(d, s, b.k ?? 0) : smin(d, s, b.k ?? 0); }
  return d;
}
// which blob is nearest (for 'the highest point is the hump' guard): the union blob with the smallest own distance
export function nearestBlob(blobs, x, y, z) { let best = null, bd = Infinity; for (const b of blobs) { if (b.op === 's') continue; const s = sdBlob(x, y, z, b); if (s < bd) { bd = s; best = b.n; } } return best; }

// fill a marching-cubes field (size^3, index x + y*size + z*size^2, cell i ↔ lo + (hi-lo) * i/(size-1)... as three's MarchingCubes maps it:
// local f = (i - size/2) / (size/2) in [-1, 1]  →  point = centre + half * f). field = -sdf (inside > 0), isolation 0. `carve` = a box
// (centre, half) whose inside is cut away (the coarse torso mesh leaves the head to the fine mesh).
export function fillField(field, size, centre, half, blobs, carve = null) {
  const hs = size / 2; let i = 0;
  for (let zi = 0; zi < size; zi++) { const z = centre[2] + half[2] * (zi - hs) / hs;
    for (let yi = 0; yi < size; yi++) { const y = centre[1] + half[1] * (yi - hs) / hs;
      for (let xi = 0; xi < size; xi++, i++) { const x = centre[0] + half[0] * (xi - hs) / hs;
        let d = sdForm(blobs, x, y, z);
        if (carve) { const bx = Math.abs(x - carve.c[0]) - carve.h[0], by = Math.abs(y - carve.c[1]) - carve.h[1], bz = Math.abs(z - carve.c[2]) - carve.h[2];
          const inside = Math.max(bx, by, bz); if (inside < 0) d = Math.max(d, -inside); }
        field[i] = -d; } } }
  return field;
}
// bounds of a form (union blobs only), padded
export function formBounds(blobs, pad = .04) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const b of blobs) { if (b.op === 's') continue; const pts = b.t === 'c' ? [[b.a, b.ra], [b.b, b.rb]] : [[b.c, Math.max(...b.r)]];
    for (const [c, r] of pts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], c[k] - r - pad); hi[k] = Math.max(hi[k], c[k] + r + pad); } }
  return {lo, hi, c: lo.map((v, k) => (v + hi[k]) / 2), h: lo.map((v, k) => (hi[k] - v) / 2)};
}

// the ratio guards read the SCULPTED face: brow overhang = the brow surface's front (scanned in the sculpt above the eye) minus the eye's front,
// measured in the face's own frame (pitch 0)
export function browOver(v, face) {
  const blobs = buildForm(v, {...face, pitch: 0}), e = face.eyes, hc = v.head.c, x = hc[0] + e.c[0], eyeFront = hc[2] + e.c[2] + e.r; let front = -Infinity;
  for (let dy = e.r; dy <= .08; dy += .004) { const y = hc[1] + e.c[1] + dy; for (let z = hc[2] + .4; z > eyeFront; z -= .001) if (sdForm(blobs, x, y, z) < 0) { front = Math.max(front, z); break; } }
  return +(front - eyeFront).toFixed(3);
}
