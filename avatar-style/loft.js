// avatar-style/loft.js — E2-A1f ORGANIC part kind `mesh: 'loft'` (opt-in, creature6 path; pure geometry, no DOM): a smooth subdivided
// tube lofted from data CROSS-SECTIONS along a SPINE, with smooth normals, uv (u around, v along) and a vertex-colour AO / tint channel.
//   spine     [[x, y, z], …] control points (Catmull-Rom; parallel-transport frames, `up` [0, 1, 0] seeds the section's +y)
//   sections  [{t, w, h, ox, oy, sq, rot}]  t ∈ 0..1 along the spine; full width / height; offset in the section plane; superellipse
//             exponent `sq` (2 = ellipse, > 2 boxier); smoothly interpolated (monotone cubic in t)
//   segs      [along, around]; `caps` true closes both ends (poles); `asym` x-scale of the +x side (slight asymmetry)
//   bumps     [{t, th°, wt, wth°, amp, mirror, asym, ao}] gaussian ridges in (t, θ) (θ 0 = +x, 90 = +y); `mirror` adds the other side;
//             `ao` darkens the bump's footprint (a groove / recess)
//   dents     [{at [x,y,z], dir [x,y,z], r, depth, ao, rim}] smooth spherical cavities pushed along −dir (sockets); `ao` darkens them;
//             `rim` raises a ring at the cavity's edge (an orbital rim)
//   noise     {amp, freq, seed} 3D value noise along the normal (weathering); cracks {n, seed, depth, width, len, ao} random walks in (t, θ)
//   colors    [{t0, t1, color, soft}] tints along t (e.g. bone finger tips); base `color` (hex); `aoK` overall AO strength;
//             `grain` fine speckle; `mottle` {amp, freq, color} low-frequency stains (weathering)
// Output: BufferGeometry {position, normal, uv, color}; `loftGeometry(p).userData.ao` = per-vertex AO (0 open … 1 deep).
import * as T from 'three';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y, z, s) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return h - Math.floor(h); };
export function vnoise(x, y, z, s = 1) {   // trilinear value noise, smooth-stepped (pure)
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, k) => a + (b - a) * k, h = (i, j, k) => hash(xi + i, yi + j, zi + k, s);
  return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w) * 2 - 1;
}
const fbm = (x, y, z, s) => vnoise(x, y, z, s) * .6 + vnoise(x * 2.1, y * 2.1, z * 2.1, s + 1) * .28 + vnoise(x * 4.3, y * 4.3, z * 4.3, s + 2) * .12;
const rng = seed => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// sections → value at t (Catmull-Rom through the keys, clamped ends)
function interp(keys, t, k, d = 0) {
  const ks = keys.filter(s => s[k] !== undefined); if (!ks.length) return d; if (ks.length === 1 || t <= ks[0].t) return ks[0][k]; if (t >= ks.at(-1).t) return ks.at(-1)[k];
  let i = 0; while (ks[i + 1].t < t) i++; const a = ks[Math.max(0, i - 1)], b = ks[i], c = ks[i + 1], e = ks[Math.min(ks.length - 1, i + 2)], u = (t - b.t) / (c.t - b.t);
  const m1 = (c[k] - a[k]) / Math.max(1e-6, c.t - a.t) * (c.t - b.t) * (i > 0 ? 1 : 0), m2 = (e[k] - b[k]) / Math.max(1e-6, e.t - b.t) * (c.t - b.t) * (i + 2 < ks.length ? 1 : 0);
  const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[k] + (u3 - u2) * m2;
}
// the spine: Catmull-Rom curve, arc-length parametrised, parallel-transport frames
function spineFrames(pts, n, up = [0, 1, 0]) {
  const P = pts.map(p => new T.Vector3(...p)), curve = P.length > 2 ? new T.CatmullRomCurve3(P, false, 'centripetal') : new T.LineCurve3(P[0], P[1]);
  const pos = [], tan = []; for (let j = 0; j <= n; j++) { const u = j / n; pos.push(curve.getPointAt(u)); tan.push(curve.getTangentAt(u).normalize()); }
  const U = new T.Vector3(...up), nor = [], bin = [];
  let N = U.clone().sub(tan[0].clone().multiplyScalar(U.dot(tan[0]))); if (N.lengthSq() < 1e-6) N = new T.Vector3(1, 0, 0).cross(tan[0]); N.normalize();
  for (let j = 0; j <= n; j++) { if (j) { const ax = tan[j - 1].clone().cross(tan[j]), s = ax.length(); if (s > 1e-6) N.applyAxisAngle(ax.normalize(), Math.asin(Math.min(1, s))); N.sub(tan[j].clone().multiplyScalar(N.dot(tan[j]))).normalize(); }
    nor.push(N.clone()); bin.push(N.clone().cross(tan[j]).normalize()); }   // section frame (right-handed): x = binormal, y = N (up), z = tangent
  return {pos, tan, nor, bin, length: curve.getLength()};
}

export function loftGeometry(p) {
  const [NA, NR] = p.segs ?? [48, 32], S = p.sections, F = spineFrames(p.spine, NA, p.up), caps = p.caps !== false, asym = p.asym ?? 1;
  const base = new T.Color(p.color ?? '#ffffff'), aoCol = new T.Color(p.aoColor ?? '#000000'), aoK = p.aoK ?? .85, nz = p.noise, r = rng(p.cracks?.seed ?? 1);
  // cracks: random walks in (t, θ) → a list of short polyline segments (param space)
  const cracks = []; if (p.cracks) { const C = p.cracks; for (let k = 0; k < (C.n ?? 6); k++) { let t = (C.t0 ?? .05) + r() * ((C.t1 ?? .95) - (C.t0 ?? .05)), th = r() * Math.PI * 2, a = r() * Math.PI * 2;
      for (let s = 0; s < (C.steps ?? 8); s++) { a += (r() - .5) * 1.1; const t1 = t + Math.cos(a) * (C.len ?? .03), th1 = th + Math.sin(a) * (C.len ?? .03) * 6; cracks.push([t, th, t1, th1]); t = t1; th = th1; } } }
  const crackAt = (t, th) => { if (!cracks.length) return 0; const W = p.cracks.width ?? .006; let best = 1e9;
    for (const [a0, b0, a1, b1] of cracks) { const dt = a1 - a0, dth = (b1 - b0) / 6, qt = t - a0; let qth = (th - b0); qth = Math.atan2(Math.sin(qth), Math.cos(qth)) / 6;
      const L2 = dt * dt + dth * dth, u = L2 > 0 ? Math.min(1, Math.max(0, (qt * dt + qth * dth) / L2)) : 0, d = Math.hypot(qt - u * dt, qth - u * dth); if (d < best) best = d; }
    return Math.max(0, 1 - best / W); };
  const dents = (p.dents ?? []).map(d => ({...d, c: new T.Vector3(...d.at), n: new T.Vector3(...(d.dir ?? [0, 0, 1])).normalize()}));
  const P = [], UV = [], AO = [], rows = [];
  for (let j = 0; j <= NA; j++) { const t = j / NA, w = interp(S, t, 'w') / 2, h = interp(S, t, 'h') / 2, ox = interp(S, t, 'ox'), oy = interp(S, t, 'oy'), sq = interp(S, t, 'sq', 2), rt = interp(S, t, 'rot') * Math.PI / 180;
    const o = F.pos[j], X = F.bin[j], Y = F.nor[j], row = [];
    for (let i = 0; i <= NR; i++) { const th = i / NR * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), e = 2 / sq;
      let x = w * Math.sign(c) * Math.pow(Math.abs(c), e), y = h * Math.sign(s) * Math.pow(Math.abs(s), e); if (x > 0) x *= asym;
      let rad = 1, aoB = 0; for (const b of p.bumps ?? []) for (const sd of (b.mirror ? [1, -1] : [1])) { const bth = (sd > 0 ? b.th : 180 - b.th) * Math.PI / 180, dth = Math.atan2(Math.sin(th - bth), Math.cos(th - bth));
        const gk = Math.exp(-(((t - b.t) / b.wt) ** 2) - ((dth / (b.wth * Math.PI / 180)) ** 2)); rad += b.amp * (sd > 0 || !b.asym ? 1 : b.asym) * gk / Math.max(.05, Math.hypot(w, h)); if (b.ao) aoB = Math.max(aoB, b.ao * gk); }
      x *= rad; y *= rad; const cr = Math.cos(rt), sr = Math.sin(rt), xr = x * cr - y * sr + ox, yr = x * sr + y * cr + oy;
      const v = o.clone().addScaledVector(X, xr).addScaledVector(Y, yr), radial = X.clone().multiplyScalar(xr - ox).addScaledVector(Y, yr - oy).normalize();
      let ao = aoB;
      if (nz) v.addScaledVector(radial, nz.amp * fbm(v.x * nz.freq, v.y * nz.freq, v.z * nz.freq, nz.seed ?? 3) * sm(0, .04, t) * sm(1, .96, t));
      const ck = p.cracks ? crackAt(t, th) : 0; if (ck) { v.addScaledVector(radial, -(p.cracks.depth ?? .03) * ck); ao = Math.max(ao, ck * (p.cracks.ao ?? .9)); }
      for (const d of dents) { const q = v.distanceTo(d.c); if (q < d.r * 1.8) { const k = sm(d.r * 1.15, d.r * .2, q); v.addScaledVector(d.n, -d.depth * k + (d.rim ?? 0) * Math.exp(-(((q - d.r) / (d.r * .28)) ** 2))); ao = Math.max(ao, (d.ao ?? 1) * sm(d.r * 1.05, d.r * .35, q)); } }
      row.push(P.length / 3); P.push(v.x, v.y, v.z); UV.push(i / NR, t); AO.push(ao); }
    rows.push(row); }
  const idx = [];
  for (let j = 0; j < NA; j++) for (let i = 0; i < NR; i++) { const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i]; idx.push(a, b, c, a, c, d); }   // outward
  if (caps) for (const [j, flip] of [[0, true], [NA, false]]) { const ctr = [0, 0, 0]; for (let i = 0; i < NR; i++) for (let k = 0; k < 3; k++) ctr[k] += P[rows[j][i] * 3 + k] / NR;
    const tip = F.tan[j].clone().multiplyScalar((flip ? -1 : 1) * Math.min(interp(S, j / NA, 'w'), interp(S, j / NA, 'h')) * .25), c0 = P.length / 3; P.push(ctr[0] + tip.x, ctr[1] + tip.y, ctr[2] + tip.z); UV.push(.5, j / NA); AO.push(0);
    for (let i = 0; i < NR; i++) flip ? idx.push(c0, rows[j][i + 1], rows[j][i]) : idx.push(c0, rows[j][i], rows[j][i + 1]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(idx);
  g.computeVertexNormals(); fixSeam(g, rows, NR);
  // vertex colour: base tint along t (+ `colors` bands) × (1 − aoK · ao) + a faint grain from the noise
  const C = new Float32Array(AO.length * 3), tmp = new T.Color();
  for (let q = 0; q < AO.length; q++) { const t = UV[q * 2 + 1]; tmp.copy(base);
    for (const b of p.colors ?? []) { const k = sm(b.t0 - (b.soft ?? .03), b.t0 + (b.soft ?? .03), t) * (b.t1 === undefined ? 1 : sm(b.t1 + (b.soft ?? .03), b.t1 - (b.soft ?? .03), t)); if (k > 0) tmp.lerp(new T.Color(b.color), k); }
    const gr = p.grain ? 1 + p.grain * fbm(P[q * 3] * 9, P[q * 3 + 1] * 9, P[q * 3 + 2] * 9, 11) : 1;
    if (p.mottle) { const M = p.mottle, k = Math.max(0, fbm(P[q * 3] * M.freq, P[q * 3 + 1] * M.freq, P[q * 3 + 2] * M.freq, 17)) * M.amp; tmp.lerp(new T.Color(M.color), Math.min(1, k)); }
    tmp.multiplyScalar(gr).lerp(aoCol, aoK * AO[q]); C.set([tmp.r, tmp.g, tmp.b], q * 3); }
  g.setAttribute('color', new T.BufferAttribute(C, 3)); g.userData.ao = AO;
  return g;
}
// the u = 0 / u = 1 seam carries duplicate vertices: average their normals so the shading stays smooth across it
function fixSeam(g, rows, NR) { const n = g.attributes.normal;
  for (const row of rows) { const a = row[0], b = row[NR], x = (n.getX(a) + n.getX(b)) / 2, y = (n.getY(a) + n.getY(b)) / 2, z = (n.getZ(a) + n.getZ(b)) / 2, l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
