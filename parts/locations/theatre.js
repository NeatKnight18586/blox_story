// parts/locations/theatre.js — GREEK-4 THEATRE KIT (You Win Again): a data-driven Greek theatre after the Theatre of Epidaurus, compressed "movie-set" to R6 scale (a character ≈ 5 studs).
// One preset object (THEATRE, every number a default parameter) -> pure layout maths (seats, marks, statue slots, aisle paths, hillside height, tree spots; tests/v2/theatre.test.js)
// + one three.js builder `buildTheatre(T, {mats, P})` (the caller passes the CC0 materials: stone / ring / earth; nothing is invented here, a missing material is the caller's hard FAIL).
// Frame: the orchestra centre is the origin, y = 0 is the orchestra floor; the cavea is centred on +z (theta = 0), the stage + skene sit on -z. theta is measured from +z toward +x.
// A person facing the orchestra centre from theta has yaw = theta + PI (R6 actors face +z at yaw 0). Everything is static or a pure function of t (LESSONS 10).

export const THEATRE = {
  orchestra: {r: 14, ring: 1, ringH: .3},
  cavea: {arcDeg: 200, r0: 16, tread: 2.4, riser: 1.2, h0: 1.0, lowerRows: 12, diazoma: 3, upperRows: 8, wallT: 1.4, wallUp: .9},
  aisles: {lower: 7, upper: 11, width: 1.6},
  stage: {w: 30, d: 11, h: 3, front: -14,   // d: the brief said 6; 11 so Medusa's snake hair (≈ 10 studs behind her at 12.5 tall) clears the skene (GREEK-4 local test)
          columns: 6, colR: .42},
  skene: {w: 34, d: 2, h: 12, doors: 3, doorW: 3.2, doorH: 6.5, doorSpan: 9},
  statues: {n: 10, scale: .55, wingFrom: 9.4, step: 2.2, front: -23.4, back: -24.4, plinthH: [.45, 1.2], beanie: 6},
  marks: {medusa: [0, -15.2, 0], challenger: [11.6, -14.9, -90], zeus: [-12.2, -14.9, 70], orchestra: [0, 2.5, 180]},   // [x, z, yawDeg]; y = the floor under the mark
  medusaHeight: 12.5,   // owner 2026-12-09: Medusa's TOTAL height (snake hair included) = 2.5 x a 5-stud character
  hill: {slope: .22, maxY: 62, sideFall: 50, noise: 2.2, reach: 260},
  trees: {olives: 70, cypress: 34, seed: 11},
  crowd: {n: 300, spacing: 2.2, every: 2, seed: 5, headYawDeg: 28},
};
const D = Math.PI / 180;
export const deg = D;

// ---- rows -----------------------------------------------------------------------------------------------------------------------------------------------------------------
// row k (0..lowerRows+upperRows-1): {k, section, inner, outer, top}; lower i: inner = r0 + tread * i, top = h0 + riser * i; the diazoma (a walkway `diazoma` wide at the
// lower section's top height) follows; the upper rows continue the same tread / riser.
export function rows(P = THEATRE) {
  const c = P.cavea, out = [];
  for (let i = 0; i < c.lowerRows; i++) out.push({k: i, section: 'lower', inner: c.r0 + c.tread * i, outer: c.r0 + c.tread * (i + 1), top: c.h0 + c.riser * i});
  const L = out[out.length - 1], dz = {inner: L.outer, outer: L.outer + c.diazoma, top: L.top};
  for (let j = 0; j < c.upperRows; j++) out.push({k: c.lowerRows + j, section: 'upper', inner: dz.outer + c.tread * j, outer: dz.outer + c.tread * (j + 1), top: L.top + c.riser * (j + 1)});
  return out;
}
export function diazoma(P = THEATRE) { const R = rows(P), L = R[P.cavea.lowerRows - 1]; return {inner: L.outer, outer: L.outer + P.cavea.diazoma, top: L.top}; }
export const caveaOuter = (P = THEATRE) => rows(P).at(-1).outer;
export const halfArc = (P = THEATRE) => P.cavea.arcDeg / 2;
// aisle centre angles (deg): `n` stairways split the arc into n + 1 equal wedges
export function aisleAngles(section, P = THEATRE) { const n = P.aisles[section], h = halfArc(P); return Array.from({length: n}, (_, k) => -h + (2 * h) * (k + 1) / (n + 1)); }
// wedges of one row between its section's aisles: [[fromDeg, toDeg], ...] (the aisle gap = width at the row's mid radius)
export function wedges(row, P = THEATRE) {
  const h = halfArc(P), A = aisleAngles(row.section, P), g = (P.aisles.width / 2) / ((row.inner + row.outer) / 2) / D, out = []; let a = -h;
  for (const x of A) { out.push([a, x - g]); a = x + g; } out.push([a, h]); return out;
}
export const polar = (r, thDeg, y = 0) => [+(r * Math.sin(thDeg * D)).toFixed(4), +y.toFixed(4), +(r * Math.cos(thDeg * D)).toFixed(4)];
export const yawToCentre = thDeg => { let y = thDeg * D + Math.PI; while (y > Math.PI) y -= 2 * Math.PI; return +y.toFixed(5); };

// ---- seats --------------------------------------------------------------------------------------------------------------------------------------------------------------
// seats({rows, fromDeg, toDeg, spacing}) -> [{pos: [x, top, z] (the seat surface under the sitter's hips), yaw (facing the orchestra centre), row, deg}]
// a seat sits `back` studs in front of the riser behind it; seats closer than (aisle width / 2 + clear) to an aisle centre line are skipped.
export function seats({rows: want = null, fromDeg = null, toDeg = null, spacing = THEATRE.crowd.spacing, back = .35, clear = 1.0} = {}, P = THEATRE) {
  const R = rows(P), h = halfArc(P), out = [], a0 = fromDeg ?? -h, a1 = toDeg ?? h;
  for (const row of R) { if (want && !want.includes(row.k)) continue;
    const r = row.outer - back - .75, A = aisleAngles(row.section, P), step = spacing / r / D, n = Math.floor((a1 - a0) / step);
    const off = ((a1 - a0) - n * step) / 2;
    for (let s = 0; s <= n; s++) { const th = a0 + off + s * step; if (Math.abs(th) > h - (1.2 / r / D)) continue;
      if (A.some(x => Math.abs(th - x) * D * r < P.aisles.width / 2 + clear)) continue;
      out.push({pos: polar(r, th, row.top), yaw: yawToCentre(th), row: row.k, deg: +th.toFixed(3), s}); } }
  return out;
}
// the crowd: every `every`-th seat (staggered by row parity, so the townsfolk keep a shoulder gap), bottom rows first, n members; variant + head turn are seeded and pure
export function crowdSeats({n = THEATRE.crowd.n, every = THEATRE.crowd.every, seed = THEATRE.crowd.seed, variants = 3, headYawDeg = THEATRE.crowd.headYawDeg, skip = []} = {}, P = THEATRE) {
  const all = seats({}, P), out = [];
  for (const s of all) { if ((s.s + s.row) % every) continue; if (skip.some(([x, z, r]) => Math.hypot(s.pos[0] - x, s.pos[2] - z) < r)) continue; out.push(s); if (out.length >= n) break; }
  return out.map((s, i) => { const h = hash(seed, i); return {...s, variant: h % variants, headYaw: +(((hash(seed + 7, i) % 1000) / 999 - .5) * 2 * headYawDeg * D).toFixed(4), mirror: (h >> 3) & 1}; });
}
export function hash(seed, i) { let x = (seed * 374761393 + i * 668265263) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; return (x ^ (x >>> 16)) >>> 0; }
export function capacity(P = THEATRE) { return seats({}, P).length; }

// ---- stage marks, statue slots, aisle paths --------------------------------------------------------------------------------------------------------------------------------
// stageMark(name) -> {pos: [x, y, z], yaw}: 'medusa' (stage centre), 'challenger' (stage right, facing Medusa), 'zeus' (stage left, toward Medusa), 'orchestra' (the kid in the orchestra, facing the stage)
export function stageMark(name, P = THEATRE) {
  const m = P.marks[name]; if (!m) throw Error('unknown stage mark ' + name);
  const onStage = name !== 'orchestra', y = onStage ? P.stage.h : 0;
  return {pos: [m[0], y, m[1]], yaw: +(m[2] * D).toFixed(5), onStage};
}
// statueSlot(i), i = 1..n: two wings of n/2 behind the marks (front tier 3 + back tier 2 a wing, on stepped plinths), slot `beanie` (6) = the first of the right wing's front tier
export function statueSlot(i, P = THEATRE) {
  const S = P.statues, half = S.n / 2; if (!(i >= 1 && i <= S.n)) throw Error('statue slot 1..' + S.n);
  const right = i > half, k = right ? i - half - 1 : half - i, front = k < 3, j = front ? k : k - 3, sx = right ? 1 : -1;
  const x = sx * (S.wingFrom + (front ? j * S.step : (j + .5) * S.step)), z = front ? S.front : S.back, y = P.stage.h + S.plinthH[front ? 0 : 1];
  return {i, pos: [+x.toFixed(3), +y.toFixed(3), z], yaw: 0, scale: S.scale, beanie: i === S.beanie, wing: right ? 'R' : 'L', tier: front ? 'front' : 'back'};
}
// aislePath(k): k = 0..lower-1 the lower stairways (orchestra walkway -> diazoma), k = lower..lower+upper-1 the upper ones (diazoma -> top); one point per half-riser step (centre of its tread)
export function aislePath(k, P = THEATRE) {
  const nl = P.aisles.lower, sec = k < nl ? 'lower' : 'upper', A = aisleAngles(sec, P), th = A[sec === 'lower' ? k : k - nl]; if (th == null) throw Error('aisle 0..' + (nl + P.aisles.upper - 1));
  const R = rows(P).filter(r => r.section === sec), pts = [], half = P.cavea.tread / 2, dz = diazoma(P);
  if (sec === 'lower') pts.push(polar(P.cavea.r0 - .5, th, 0)); else pts.push(polar((dz.inner + dz.outer) / 2, th, dz.top));
  for (const r of R) { pts.push(polar(r.inner + half / 2, th, r.top - P.cavea.riser / 2)); pts.push(polar(r.inner + half * 1.5, th, r.top)); }
  return {k, section: sec, deg: th, points: pts};
}
// the half-riser aisle steps of one row: [{r0, r1, top}] (2 per row)
export const aisleSteps = (row, P = THEATRE) => [{r0: row.inner, r1: row.inner + P.cavea.tread / 2, top: row.top - P.cavea.riser / 2}, {r0: row.inner + P.cavea.tread / 2, r1: row.outer, top: row.top}];

// ---- hillside + trees ----------------------------------------------------------------------------------------------------------------------------------------------------
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const vnoise = (x, z) => { const s = Math.sin(x * .061 + z * .023) * .55 + Math.sin(x * .017 - z * .049 + 1.7) * .9 + Math.sin(x * .13 + z * .11) * .2; return s; };
// hillY(x, z): the terrain height. Inside the cavea footprint 0 (the solid rows stand there); behind it the hill keeps the cavea's own rake then rises gently;
// the flanks (|theta| > half arc) fall off into a low embankment; the orchestra / stage / skene ground (and a margin) stays flat at 0.
export function hillY(x, z, P = THEATRE) {
  const H = P.hill, r = Math.hypot(x, z), th = Math.atan2(x, z) / D, a = Math.abs(th), ha = halfArc(P), Ro = caveaOuter(P), c = P.cavea;
  const rake = r <= c.r0 ? 0 : Math.min(c.h0 + c.riser * (r - c.r0) / c.tread, rows(P).at(-1).top + .6), behind = r > Ro ? (r - Ro) * H.slope : 0;
  let y = (rake - (r < Ro ? 1.4 : 0) + behind) * (1 - smooth(ha, ha + H.sideFall, a));
  if (r > Ro || a > ha) y += H.noise * vnoise(x, z) * smooth(Ro - 6, Ro + 20, r);
  if (r < Ro + .5 && a <= ha + 1.5) y = 0;   // under the rows
  const st = P.stage, sk = P.skene, nearStage = Math.abs(x) < sk.w / 2 + 8 && z < st.front + 2 && z > st.front - st.d - sk.d - 10;
  if (r < P.orchestra.r + P.orchestra.ring + 1.5 || nearStage) y = 0;
  return +Math.max(-1, Math.min(H.maxY, y)).toFixed(3);
}
// tree spots (impostor cards): olives scattered on the hill behind / beside the cavea, cypress as a loose line on the rim + behind the skene; [{kind, pos, h, w}]
export function treeSpots(P = THEATRE) {
  const T = P.trees, out = [], Ro = caveaOuter(P), ha = halfArc(P);
  for (let i = 0; i < T.olives; i++) { const u = hash(T.seed, i) / 4294967296, v = hash(T.seed + 1, i) / 4294967296, th = (u * 2 - 1) * (ha + 30), r = Ro + 6 + v * 110; const x = +(r * Math.sin(th * D)).toFixed(2), z = +(r * Math.cos(th * D)).toFixed(2); out.push({kind: 'olive', pos: [x, hillY(x, z, P), z], h: +(7 + (hash(T.seed + 2, i) % 100) / 100 * 4).toFixed(2)}); }
  for (let i = 0; i < T.cypress; i++) { let x, z; if (i < T.cypress * .6) { const th = -ha - 8 + (2 * ha + 16) * (i / (T.cypress * .6)) + ((hash(T.seed + 3, i) % 100) / 100 - .5) * 4, r = Ro + 4 + (hash(T.seed + 4, i) % 100) / 100 * 8; x = r * Math.sin(th * D); z = r * Math.cos(th * D); }
    else { const k = i - Math.ceil(T.cypress * .6); x = -40 + k * 6.5 + ((hash(T.seed + 5, i) % 100) / 100 - .5) * 3; z = P.stage.front - P.stage.d - P.skene.d - 12 - (hash(T.seed + 6, i) % 100) / 100 * 14; }
    x = +x.toFixed(2); z = +z.toFixed(2); out.push({kind: 'cypress', pos: [x, hillY(x, z, P), z], h: +(16 + (hash(T.seed + 7, i) % 100) / 100 * 8).toFixed(2)}); }
  return out;
}
// the whole set's bounding radius (cameras, shadow box)
export const setRadius = (P = THEATRE) => caveaOuter(P) + 6;

// ---- three.js builder ----------------------------------------------------------------------------------------------------------------------------------------------------
// buildTheatre(T, {mats: {stone, ring, earth, dark}, P, tile}) -> {group, tagged: {cavea, orchestra, stage, skene, plinths, terrain}, stats}
// geometry: annular sectors (top + riser + outer + ends) with world-planar UVs (`tile` studs a texture repeat), merged one mesh per material and part.
export function buildTheatre(T, {mats, P = THEATRE, tile = 7, segDeg = 2} = {}) {
  const G = {stone: {cavea: [], stage: [], skene: [], plinths: []}, ring: {orchestra: [], plinths: []}, earth: {terrain: []}, dark: {skene: []}};
  let IN = [0, 0, 0];   // the current solid's inside point: every quad is wound + lit facing away from it
  const quad = (arr, a, b, c, d) => { let n = cross(sub(d, a), sub(b, a)); const m = [(a[0] + c[0]) / 2 - IN[0], (a[1] + c[1]) / 2 - IN[1], (a[2] + c[2]) / 2 - IN[2]];
    if (Math.hypot(...n) < 1e-9) return; n = norm(n); if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) { n = n.map(v => -v); [b, d] = [d, b]; } for (const p of [a, d, c, a, c, b]) arr.push({p, n}); };
  // annular sector solid: r0..r1, th0..th1 (deg), y0..y1
  const sector = (arr, r0, r1, t0, t1, y0, y1) => { const tm = (t0 + t1) / 2 * D, rm = (r0 + r1) / 2; IN = [rm * Math.sin(tm), (y0 + y1) / 2, rm * Math.cos(tm)]; if (r0 < 1e-6) IN = [0, (y0 + y1) / 2, 0]; const n = Math.max(1, Math.ceil((t1 - t0) / segDeg)), P2 = (r, t, y) => [r * Math.sin(t * D), y, r * Math.cos(t * D)];
    for (let s = 0; s < n; s++) { const a = t0 + (t1 - t0) * s / n, b = t0 + (t1 - t0) * (s + 1) / n;
      quad(arr, P2(r0, a, y1), P2(r0, b, y1), P2(r1, b, y1), P2(r1, a, y1));   // top
      quad(arr, P2(r0, b, y0), P2(r0, b, y1), P2(r0, a, y1), P2(r0, a, y0));   // inner riser (faces the orchestra)
      quad(arr, P2(r1, a, y0), P2(r1, a, y1), P2(r1, b, y1), P2(r1, b, y0)); }   // outer
    quad(arr, P2(r0, t0, y0), P2(r0, t0, y1), P2(r1, t0, y1), P2(r1, t0, y0)); quad(arr, P2(r1, t1, y0), P2(r1, t1, y1), P2(r0, t1, y1), P2(r0, t1, y0)); };
  const box = (arr, x0, x1, y0, y1, z0, z1) => { IN = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; const v = (x, y, z) => [x, y, z];
    quad(arr, v(x0, y1, z0), v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0)); quad(arr, v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1)); quad(arr, v(x1, y0, z0), v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0));
    quad(arr, v(x1, y0, z1), v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1)); quad(arr, v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0)); quad(arr, v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1)); };
  const cyl = (arr, cx, cz, r, y0, y1, n = 14) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI, p = (t, y) => [cx + r * Math.sin(t), y, cz + r * Math.cos(t)]; quad(arr, p(a, y0), p(b, y0), p(b, y1), p(a, y1)); quad(arr, p(a, y1), p(b, y1), [cx, y1, cz], [cx, y1, cz]); } };
  // orchestra floor + white ring
  const O = P.orchestra; { const n = 90; for (let i = 0; i < n; i++) { const a = i / n * 360 - 180, b = (i + 1) / n * 360 - 180, p = (r, t, y) => [r * Math.sin(t * D), y, r * Math.cos(t * D)]; quad(G.stone.cavea, [0, .02, 0], [0, .02, 0], p(O.r, b, .02), p(O.r, a, .02)); } }
  sector(G.ring.orchestra, O.r, O.r + O.ring, -180, 180, -.2, O.ringH);
  // the walkway between the ring and row 0 (stone, flush)
  sector(G.stone.cavea, O.r + O.ring, P.cavea.r0, -halfArc(P), halfArc(P), -.2, .04);
  // rows: wedges between the aisles + the half-riser aisle steps in the gaps
  const R = rows(P), dzm = diazoma(P);
  for (const row of R) { const W = wedges(row, P); for (const [a, b] of W) sector(G.stone.cavea, row.inner, row.outer, a, b, 0, row.top);
    for (let i = 0; i < W.length - 1; i++) for (const st of aisleSteps(row, P)) sector(G.stone.cavea, st.r0, st.r1, W[i][1], W[i + 1][0], 0, st.top); }
  sector(G.stone.cavea, dzm.inner, dzm.outer, -halfArc(P), halfArc(P), 0, dzm.top);
  // retaining walls closing both ends: stepped blocks a little higher than each row, just outside the arc
  const C = P.cavea; for (const sgn of [-1, 1]) for (const row of [{inner: O.r + O.ring, outer: C.r0, top: .4}, ...R, {...dzm}]) { const rm = (row.inner + row.outer) / 2, w = C.wallT / rm / D, t0 = sgn * halfArc(P), t1 = t0 + sgn * w; sector(G.stone.cavea, row.inner, row.outer + .02, Math.min(t0, t1), Math.max(t0, t1), 0, row.top + C.wallUp); }
  // stage platform + the columns on its front face
  const S = P.stage, zf = S.front, zb = S.front - S.d; box(G.stone.stage, -S.w / 2, S.w / 2, 0, S.h, zb, zf);
  for (let i = 0; i < S.columns; i++) { const x = -S.w / 2 + 2.5 + (S.w - 5) * i / (S.columns - 1); cyl(G.ring.plinths, x, zf + S.colR * .6, S.colR, 0, S.h); box(G.ring.plinths, x - .62, x + .62, S.h - .02, S.h + .14, zf - .4, zf + 1.1); }
  // skene: a wall with doorways (blocks around the holes) + dark rooms behind each door
  const K = P.skene, kz1 = zb, kz0 = zb - K.d, top = S.h + K.h, xs = Array.from({length: K.doors}, (_, i) => (i - (K.doors - 1) / 2) * K.doorSpan);
  { let x = -K.w / 2; for (const cx of xs) { box(G.stone.skene, x, cx - K.doorW / 2, 0, top, kz0, kz1); box(G.stone.skene, cx - K.doorW / 2, cx + K.doorW / 2, S.h + K.doorH, top, kz0, kz1); x = cx + K.doorW / 2; box(G.dark.skene, cx - K.doorW / 2 - .1, cx + K.doorW / 2 + .1, S.h, S.h + K.doorH + .1, kz0 - 3, kz0 - .01); } box(G.stone.skene, x, K.w / 2, 0, top, kz0, kz1); }
  box(G.stone.skene, -K.w / 2 - .3, K.w / 2 + .3, top, top + .6, kz0 - .3, kz1 + .3);   // cornice
  box(G.stone.skene, -K.w / 2 + .2, K.w / 2 - .2, 0, top - .2, kz0 - 3.2, kz0 - .02);  // the back block (closes the door rooms)
  // statue plinths (ring marble): stepped, one per tier per wing
  const SS = P.statues; for (const sgn of [-1, 1]) { const x0 = sgn * (SS.wingFrom - 1.2), x1 = sgn * Math.min(S.w / 2, SS.wingFrom + 2 * SS.step + 1.15);
    box(G.ring.plinths, Math.min(x0, x1), Math.max(x0, x1), S.h, S.h + SS.plinthH[0], SS.front - .9, SS.front + .9); box(G.ring.plinths, Math.min(x0, x1), Math.max(x0, x1), S.h, S.h + SS.plinthH[1], zb, SS.back + .7); }
  // hillside terrain (polar-ish grid over the visible area only: behind and beside the cavea, the stage flanks)
  { const Hh = P.hill, step = 3.2, x0 = -Hh.reach, x1 = Hh.reach, z0 = -90, z1 = Hh.reach, nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), Y = (i, j) => { const x = x0 + i * step, z = z0 + j * step; return [x, hillY(x, z, P), z]; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = Y(i, j); IN = [a[0] + step / 2, Math.min(a[1], Y(i + 1, j + 1)[1]) - 50, a[2] + step / 2]; quad(G.earth.terrain, Y(i, j), Y(i, j + 1), Y(i + 1, j + 1), Y(i + 1, j)); } }
  // -> meshes
  const group = new T.Group(); group.name = 'theatre'; const tagged = {}; let tris = 0;
  for (const [mk, parts] of Object.entries(G)) for (const [part, arr] of Object.entries(parts)) { if (!arr.length) continue;
    const pos = new Float32Array(arr.length * 3), nor = new Float32Array(arr.length * 3), uv = new Float32Array(arr.length * 2);
    arr.forEach(({p, n}, i) => { pos.set(p, i * 3); nor.set(n, i * 3); const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); const u = ay >= ax && ay >= az ? [p[0], p[2]] : ax >= az ? [p[2], p[1]] : [p[0], p[1]]; uv[i * 2] = u[0] / tile; uv[i * 2 + 1] = u[1] / tile; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    if (mk === 'earth') g.computeVertexNormals();
    const m = new T.Mesh(g, mats[mk]); m.name = `theatre:${part}:${mk}`; m.castShadow = mk !== 'earth'; m.receiveShadow = true; m.userData.tag = part; group.add(m); (tagged[part] ??= []).push(m); tris += arr.length / 3; }
  return {group, tagged, stats: {tris, rows: R.length, capacity: capacity(P), aisles: P.aisles.lower + P.aisles.upper}};
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
