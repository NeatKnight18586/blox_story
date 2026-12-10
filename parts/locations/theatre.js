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
          columns: 6, colR: .5, lintel: .4},   // fix round: engaged half-columns on the stage's front wall, full height, under a thin lintel
  skene: {w: 34, d: 2, h: 12, doors: 3, doorW: 3.2, doorH: 6.5, doorSpan: 9, frame: .45, columns: [-16.1, -12.4, 12.4, 16.1], colR: .55, pediment: {w: 16, h: 2.4}},   // 4 columns flank the side doors (clear of Medusa's hair)
  paraskenia: {from: 15, to: 34.6, front: -20.6, back: -25},   // the two side wings at stage height (the statue rows stand on them)
  statues: {n: 10, scale: .55, plinth: {w: 2.4, d: 2, h: 1}, gap: 1.5, wingFrom: 17.4, z: -22.5, beanie: 6},   // ONE spaced row a wing (5 + 5), each statue on its own 1-stud plinth
  marks: {medusa: [0, -15.2, 0], challenger: [11.6, -14.9, -90], zeus: [-12.2, -14.9, 70], orchestra: [0, 2.5, 180]},   // [x, z, yawDeg]; y = the floor under the mark
  medusaHeight: 12.5,   // owner 2026-12-09: Medusa's TOTAL height (snake hair included) = 2.5 x a 5-stud character
  hill: {slope: .32, maxY: 78, sideFall: 80, noise: 2.6, reach: 700, maxSlopeDeg: 30, ridge: {r: 560, w: 330, h: [50, 115]}},   // final round: every slope <= 30 deg (no sheer walls)
  trees: {olives: 70, clusters: 13, perCluster: [6, 10], spread: [1.4, 3.6], cypressH: [20, 30], seed: 11, tint: '#6f8460'},   // final round: denser clusters, darker green (a tint on the CC0 card)
  ground: {pick: 'G2'},   // the far-ground CC0 candidate (scripts/v2/theatre-cc0.py GROUND: G1 warm earth, G2 dry grass, G3 grass + rock), picked by picture
  // final round (owner): sun 32 deg high from the cavea side, 65 deg off the stage axis (T2 crowd faces + T4 stage front lit front / side), warm ~4500 K; one HDRI + one sun + one exposure
  light: {sunPhiDeg: -65, sunElDeg: 32, sunColor: '#ffd9b4', sunIntensity: 3.8, envIntensity: .42, exposure: 1.12},
  // warm haze on the far ground only (the terrain + tree cards): starts beyond the cavea's back wall, the ridge reads as a silhouette
  haze: {from: 12, to: 560, max: .72, color: '#e6cfb2', power: 1.15},   // from = metres beyond caveaOuter
  // the sundial = the episode's clock: a front step before the stage (stage-left), a marble gnomon, 3 carved lines to the step's front edge; sundial(t) = the shadow tip
  sundial: {x: -9, w: 8, d: 3, h: 1.2, gnomon: {h: 1.7, len: 1.5, t: .4}, lines: [-38, 0, 38], lineW: .09, T: 60},
  crowd: {n: 300, spacing: 2.2, every: 2, seed: 5, headYawDeg: 28},
  // GREEK-5 (opt-in, buildTheatre({disc: true})): a round marble SUNDIAL DISC on the orchestra floor, readable from straight above: 3 carved radial lines, a small gnomon at the centre; the shadow tip lands on line 1 / 2 / 3 at t = 0 / T/2 / T
  sundialDisc: {x: -9, z: -8.2, r: 2.5, h: .42, lines: [-38, 0, 38], lineW: .1, gnomon: {h: .9, w: .28, len: .9}, tipR: .86, T: 60},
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
// statueSlot(i), i = 1..n: ONE row a wing on the paraskenia, left wing 1..n/2 (outer -> inner), right wing n/2+1..n (inner -> outer); slot `beanie` (6) = the right wing's inner statue.
// each statue on its own plinth (w x d x h), plinths `gap` apart; pos = the plinth top centre
export function statueSlot(i, P = THEATRE) {
  const S = P.statues, half = S.n / 2; if (!(i >= 1 && i <= S.n)) throw Error('statue slot 1..' + S.n);
  const right = i > half, j = right ? i - half - 1 : half - i, pitch = S.plinth.w + S.gap, x = (right ? 1 : -1) * (S.wingFrom + j * pitch);
  return {i, pos: [+x.toFixed(3), P.stage.h + S.plinth.h, S.z], yaw: 0, scale: S.scale, beanie: i === S.beanie, wing: right ? 'R' : 'L', plinth: {...S.plinth, at: [+x.toFixed(3), P.stage.h, S.z]}};
}
// sundial(t, P): the dial's shadow at time t (s): a pure function of t (LESSONS 10). The shadow sweeps from the first carved line (t = 0) to the last (t = T);
// {base, tip, angleDeg (from +z, toward +x), len, frac (0..1), line (the nearest carved line 0..2)}. step: the front step box {x0, x1, z0, z1, h}.
export function sundialStep(P = THEATRE) { const S = P.sundial, z0 = P.stage.front; return {x0: S.x - S.w / 2, x1: S.x + S.w / 2, z0, z1: z0 + S.d, h: S.h}; }
export function sundial(t, P = THEATRE) {
  const S = P.sundial, st = sundialStep(P), f = Math.min(1, Math.max(0, t / S.T)), a = S.lines[0] + (S.lines.at(-1) - S.lines[0]) * f;
  const base = [S.x, S.h, st.z0 + .35], len = lineLen(a, P), tip = [base[0] + len * Math.sin(a * D), S.h, base[2] + len * Math.cos(a * D)];
  let line = 0; S.lines.forEach((l, i) => { if (Math.abs(l - a) < Math.abs(S.lines[line] - a)) line = i; });
  return {base, tip: tip.map(v => +v.toFixed(4)), angleDeg: +a.toFixed(3), len: +len.toFixed(4), frac: +f.toFixed(4), line};
}
// sundialDisc(t, P): the round disc's shadow (GREEK-5), a pure function of t: the shadow runs from the gnomon's foot (disc centre) at angleDeg (from +z toward +x, line 0 at t = 0, line 2 at t = T) to tipR * r;
// {centre: [x, topY, z], tip, angleDeg, len, frac, line (nearest carved line 0..2)}
export function sundialDisc(t, P = THEATRE) {
  const S = P.sundialDisc, f = Math.min(1, Math.max(0, t / S.T)), a = S.lines[0] + (S.lines.at(-1) - S.lines[0]) * f, len = S.r * S.tipR, c = [S.x, S.h, S.z];
  let line = 0; S.lines.forEach((l, i) => { if (Math.abs(l - a) < Math.abs(S.lines[line] - a)) line = i; });
  return {centre: c, tip: [+(c[0] + len * Math.sin(a * D)).toFixed(4), S.h, +(c[2] + len * Math.cos(a * D)).toFixed(4)], angleDeg: +a.toFixed(3), len: +len.toFixed(4), frac: +f.toFixed(4), line};
}
// a carved line at angle a runs from the gnomon's foot to the step's front edge (the step down to the orchestra), .15 short of it
function lineLen(a, P = THEATRE) { const S = P.sundial, st = sundialStep(P), bz = st.z0 + .35, c = Math.cos(a * D), sx = Math.sin(a * D);
  let L = (st.z1 - .15 - bz) / Math.max(c, 1e-6); if (sx > 1e-6) L = Math.min(L, (st.x1 - .15 - S.x) / sx); if (sx < -1e-6) L = Math.min(L, (st.x0 + .15 - S.x) / sx); return L; }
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
// hillY(x, z): the terrain height. Inside the cavea footprint 0 (the solid rows stand there); behind it the hill keeps the cavea's own rake then rises (slope) to a crest;
// the flanks (|theta| > half arc) fall off into a low embankment; the orchestra / stage / skene / paraskenia ground (and a margin) stays flat at 0; a distant ridge ring (ridge.r) gives the silhouette.
export function hillY(x, z, P = THEATRE) {
  const H = P.hill, r = Math.hypot(x, z), th = Math.atan2(x, z) / D, a = Math.abs(th), ha = halfArc(P), Ro = caveaOuter(P), c = P.cavea, maxS = Math.tan((H.maxSlopeDeg ?? 30) * D);
  const rake = r <= c.r0 ? 0 : Math.min(c.h0 + c.riser * (r - c.r0) / c.tread, rows(P).at(-1).top + .6), behind = r > Ro ? Math.min((r - Ro) * H.slope, 52) : 0;
  let y = (rake - 1.4 * (1 - smooth(Ro - 4, Ro, r)) + behind) * (1 - smooth(ha, ha + H.sideFall, a));
  if (r > Ro || a > ha) y += H.noise * vnoise(x, z) * smooth(Ro - 6, Ro + 20, r);
  const R = H.ridge; if (R) { const k = smooth(R.r - R.w, R.r, r), crest = R.h[0] + (R.h[1] - R.h[0]) * (.5 + .5 * Math.sin(th * D * 3 + 1.1) * .6 + .5 * Math.sin(th * D * 7) * .4); y = Math.max(y, k * crest); }
  if (r < Ro + .5 && a <= ha + 1.5) return 0;   // under the rows (hidden by the solid cavea)
  // the flat ground (orchestra + the stage / skene / paraskenia apron) eases into the slopes over a band wide enough to keep every slope <= maxSlopeDeg (no sheer walls)
  const st = P.stage, sk = P.skene, pk = P.paraskenia, half = Math.max(sk.w / 2, pk?.to ?? 0) + 4, z0 = st.front - st.d - sk.d - 6, z1 = st.front + 2;
  const dRect = Math.hypot(Math.max(0, Math.abs(x) - half), Math.max(0, z0 - z, z - z1)), dOrch = Math.max(0, r - (P.orchestra.r + P.orchestra.ring + 1.5)) + 600 * (1 - smooth(ha, ha + 40, a)),   // the orchestra eases only toward the open sides (parodoi)
    d = Math.min(dRect, dOrch);
  y = Math.max(-1, y); const band = Math.max(5, 2.6 * Math.max(0, y) / maxS); y *= smooth(0, band, d);
  return +Math.max(-1, Math.min(H.maxY + (R ? R.h[1] : 0), y)).toFixed(3);
}
// tree spots (impostor cards): olives scattered on the hill behind / beside the cavea; cypress in CLUSTERS (3-7 trees, 20-30 studs = 3.5-5 x the hero) on the rim, the flanks
// and behind the skene; [{kind, pos, h, cluster?}]
export function treeSpots(P = THEATRE) {
  const T = P.trees, out = [], Ro = caveaOuter(P), ha = halfArc(P), u = (s, i) => hash(T.seed + s, i) / 4294967296;
  for (let i = 0; i < T.olives; i++) { const th = (u(0, i) * 2 - 1) * (ha + 30), r = Ro + 8 + u(1, i) * 120; const x = +(r * Math.sin(th * D)).toFixed(2), z = +(r * Math.cos(th * D)).toFixed(2); out.push({kind: 'olive', pos: [x, hillY(x, z, P), z], h: +(6 + u(2, i) * 3).toFixed(2)}); }
  for (let c = 0; c < T.clusters; c++) { let cx, cz; const back = c >= T.clusters - 3;
    if (!back) { const th = -ha - 10 + (2 * ha + 20) * (c + .5 * u(3, c)) / (T.clusters - 3), r = Ro + 9 + u(4, c) * 26; cx = r * Math.sin(th * D); cz = r * Math.cos(th * D); }
    else { const k = c - (T.clusters - 3); cx = -46 + k * 46 + (u(5, c) - .5) * 12; cz = P.stage.front - P.stage.d - P.skene.d - 22 - u(6, c) * 18; }
    const n = T.perCluster[0] + (hash(T.seed + 8, c) % (T.perCluster[1] - T.perCluster[0] + 1));
    for (let i = 0; i < n; i++) { const a = u(9, c * 16 + i) * 2 * Math.PI, rr = (T.spread?.[0] ?? 2.2) + u(10, c * 16 + i) * ((T.spread?.[1] ?? 7.7) - (T.spread?.[0] ?? 2.2)), x = +(cx + Math.cos(a) * rr).toFixed(2), z = +(cz + Math.sin(a) * rr).toFixed(2);
      out.push({kind: 'cypress', cluster: c, pos: [x, hillY(x, z, P), z], h: +(T.cypressH[0] + u(11, c * 16 + i) * (T.cypressH[1] - T.cypressH[0])).toFixed(2)}); } }
  return out;
}
// the whole set's bounding radius (cameras, shadow box)
export const setRadius = (P = THEATRE) => caveaOuter(P) + 6;

// ---- three.js builder ----------------------------------------------------------------------------------------------------------------------------------------------------
// buildTheatre(T, {mats: {stone, ring, wood, terrain}, P, tile}) -> {group, tagged: {cavea, orchestra, stage, skene, plinths, columns, doors, terrain}, stats}
// the terrain is one indexed polar mesh with a `grassMix` attribute (0 = packed earth near the theatre, 1 = dry grass) for the caller's terrain material
// geometry: annular sectors (top + riser + outer + ends) with world-planar UVs (`tile` studs a texture repeat), merged one mesh per material and part.
export function buildTheatre(T, {mats, P = THEATRE, tile = 7, segDeg = 2, disc = false} = {}) {
  const G = {stone: {cavea: [], stage: [], skene: []}, ring: {orchestra: [], plinths: [], columns: [], gnomon: [], dial: []}, wood: {doors: [], dial: []}};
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
  const tri = (arr, a, b, c) => { let n = cross(sub(b, a), sub(c, a)); if (Math.hypot(...n) < 1e-9) return; n = norm(n); const m = [(a[0] + b[0] + c[0]) / 3 - IN[0], (a[1] + b[1] + c[1]) / 3 - IN[1], (a[2] + b[2] + c[2]) / 3 - IN[2]]; if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) { n = n.map(v => -v); [b, c] = [c, b]; } for (const p of [a, b, c]) arr.push({p, n}); };
  const cyl = (arr, cx, cz, r, y0, y1, n = 14) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI, p = (t, y) => [cx + r * Math.sin(t), y, cz + r * Math.cos(t)]; IN = [cx, (y0 + y1) / 2, cz]; quad(arr, p(a, y0), p(b, y0), p(b, y1), p(a, y1)); IN = [cx, y1 - 1, cz]; tri(arr, p(a, y1), p(b, y1), [cx, y1, cz]); } };
  // orchestra floor + white ring
  const O = P.orchestra; { const n = 90; IN = [0, -1, 0]; for (let i = 0; i < n; i++) { const a = i / n * 360 - 180, b = (i + 1) / n * 360 - 180, p = (r, t, y) => [r * Math.sin(t * D), y, r * Math.cos(t * D)]; tri(G.stone.cavea, [0, .02, 0], p(O.r, b, .02), p(O.r, a, .02)); } }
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
  // stage platform + its front wall dressing: engaged half-columns (full height) under a thin lintel
  const S = P.stage, zf = S.front, zb = S.front - S.d; box(G.stone.stage, -S.w / 2, S.w / 2, 0, S.h, zb, zf);
  const halfCyl = (arr, cx, cz, r, y0, y1, n = 10) => { IN = [cx, (y0 + y1) / 2, cz - .01]; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / n * Math.PI, b = -Math.PI / 2 + (i + 1) / n * Math.PI, p = (t, y) => [cx + r * Math.sin(t), y, cz + r * Math.cos(t)]; quad(arr, p(a, y0), p(b, y0), p(b, y1), p(a, y1)); } };
  for (let i = 0; i < S.columns; i++) { const x = -S.w / 2 + 2.5 + (S.w - 5) * i / (S.columns - 1); halfCyl(G.ring.columns, x, zf, S.colR, 0, S.h - S.lintel); }
  box(G.ring.columns, -S.w / 2, S.w / 2, S.h - S.lintel, S.h, zf - .02, zf + S.colR + .08);
  // paraskenia (the side wings at stage height)
  const PK = P.paraskenia; if (PK) for (const sg of [-1, 1]) box(G.stone.stage, Math.min(sg * PK.from, sg * PK.to), Math.max(sg * PK.from, sg * PK.to), 0, S.h, PK.back, PK.front);
  // skene: a wall with 3 doorways, each framed (marble jambs + lintel) and closed by a dark wood door set into the wall; 4 columns; cornice + a low pediment over the centre
  const K = P.skene, kz1 = zb, kz0 = zb - K.d, top = S.h + K.h, xs = Array.from({length: K.doors}, (_, i) => (i - (K.doors - 1) / 2) * K.doorSpan), fr = K.frame;
  { let x = -K.w / 2; for (const cx of xs) { box(G.stone.skene, x, cx - K.doorW / 2, 0, top, kz0, kz1); box(G.stone.skene, cx - K.doorW / 2, cx + K.doorW / 2, S.h + K.doorH, top, kz0, kz1); box(G.stone.skene, cx - K.doorW / 2, cx + K.doorW / 2, 0, S.h, kz0, kz1); x = cx + K.doorW / 2;
      box(G.wood.doors, cx - K.doorW / 2, cx + K.doorW / 2, S.h, S.h + K.doorH, kz0 + .3, kz1 - .35);
      for (const sx of [-1, 1]) box(G.ring.columns, cx + sx * (K.doorW / 2 + fr / 2) - fr / 2, cx + sx * (K.doorW / 2 + fr / 2) + fr / 2, S.h, S.h + K.doorH + fr, kz1 - .05, kz1 + .25);
      box(G.ring.columns, cx - K.doorW / 2 - fr, cx + K.doorW / 2 + fr, S.h + K.doorH, S.h + K.doorH + fr, kz1 - .05, kz1 + .3); }
    box(G.stone.skene, x, K.w / 2, 0, top, kz0, kz1); }
  box(G.stone.skene, -K.w / 2 - .3, K.w / 2 + .3, top, top + .6, kz0 - .3, kz1 + .3);   // cornice
  for (const cx of K.columns) { cyl(G.ring.columns, cx, kz1 + K.colR + .15, K.colR, S.h, top, 16); box(G.ring.columns, cx - K.colR - .15, cx + K.colR + .15, S.h, S.h + .3, kz1 + .05, kz1 + 2 * K.colR + .3); }
  { const pw = K.pediment.w / 2, ph = K.pediment.h, y0 = top + .6, za = kz0 - .3, zb2 = kz1 + .3, zm = (za + zb2) / 2; IN = [0, y0 + ph / 3, zm];   // triangular prism, ridge along x
    quad(G.stone.skene, [-pw, y0, zb2], [pw, y0, zb2], [pw, y0 + ph, zm], [-pw, y0 + ph, zm]); quad(G.stone.skene, [-pw, y0, za], [pw, y0, za], [pw, y0 + ph, zm], [-pw, y0 + ph, zm]);
    tri(G.stone.skene, [-pw, y0, za], [-pw, y0, zb2], [-pw, y0 + ph, zm]); tri(G.stone.skene, [pw, y0, za], [pw, y0, zb2], [pw, y0 + ph, zm]); }
  // statue plinths: one per statue (ring marble)
  for (let i = 1; i <= P.statues.n; i++) { const pl = statueSlot(i, P).plinth; box(G.ring.plinths, pl.at[0] - pl.w / 2, pl.at[0] + pl.w / 2, pl.at[1], pl.at[1] + pl.h, pl.at[2] - pl.d / 2, pl.at[2] + pl.d / 2); }
  // the sundial: the front step (stage stone), the gnomon (a marble fin, tall end at the back), 3 carved lines (dark inlay)
  if (P.sundial) { const SD = P.sundial, st = sundialStep(P); box(G.stone.stage, st.x0, st.x1, 0, st.h, st.z0, st.z1);
    const g = SD.gnomon, bz = st.z0 + .35, x0 = SD.x - g.t / 2, x1 = SD.x + g.t / 2, y = st.h; IN = [SD.x, y + g.h / 3, bz + g.len / 3];
    const A = [bz, y], B = [bz + g.len, y], C = [bz, y + g.h], q3 = (p, q, r, xx) => [[xx, p[1], p[0]], [xx, q[1], q[0]], [xx, r[1], r[0]]];
    tri(G.ring.gnomon, ...q3(A, B, C, x0)); tri(G.ring.gnomon, ...q3(A, B, C, x1));
    quad(G.ring.gnomon, [x0, y, bz], [x1, y, bz], [x1, y + g.h, bz], [x0, y + g.h, bz]); quad(G.ring.gnomon, [x0, y, bz + g.len], [x1, y, bz + g.len], [x1, y + g.h, bz], [x0, y + g.h, bz]);
    quad(G.ring.gnomon, [x0, y, bz], [x1, y, bz], [x1, y, bz + g.len], [x0, y, bz + g.len]);
    for (const a of SD.lines) { const L = lineLen(a, P), w = SD.lineW / 2, s = Math.sin(a * D), c = Math.cos(a * D), px = c * w, pz = -s * w, e = [SD.x + s * L, bz + c * L], y1 = y + .03; IN = [SD.x + s * L / 2, y, bz + c * L / 2];
      quad(G.wood.dial, [SD.x - px, y1, bz - pz], [SD.x + px, y1, bz + pz], [e[0] + px, y1, e[1] + pz], [e[0] - px, y1, e[1] - pz]); } }
  // GREEK-5 opt-in: the round marble sundial disc on the orchestra floor (a cylinder of marble, 3 carved dark lines on top, a small marble fin at the centre)
  if (disc && P.sundialDisc) { const SD = P.sundialDisc, n = 48, y = SD.h; IN = [SD.x, y / 2, SD.z]; const pt = (a, r, yy) => [SD.x + r * Math.sin(a), yy, SD.z + r * Math.cos(a)];
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI; tri(G.ring.dial, [SD.x, y, SD.z], pt(b, SD.r, y), pt(a, SD.r, y)); quad(G.ring.dial, pt(a, SD.r, 0), pt(b, SD.r, 0), pt(b, SD.r, y), pt(a, SD.r, y)); }
    for (const a of SD.lines) { const s = Math.sin(a * D), c = Math.cos(a * D), w = SD.lineW / 2, px = c * w, pz = -s * w, e = [SD.x + s * SD.r * .97, SD.z + c * SD.r * .97], y1 = y + .02; IN = [SD.x, y, SD.z];
      quad(G.wood.dial, [SD.x - px, y1, SD.z - pz], [SD.x + px, y1, SD.z + pz], [e[0] + px, y1, e[1] + pz], [e[0] - px, y1, e[1] - pz]); }
    { const g = SD.gnomon; box(G.ring.gnomon, SD.x - g.w / 2, SD.x + g.w / 2, y, y + g.h, SD.z - g.len / 2, SD.z + .05); } }
  // -> meshes
  const group = new T.Group(); group.name = 'theatre'; const tagged = {}; let tris = 0;
  for (const [mk, parts] of Object.entries(G)) for (const [part, arr] of Object.entries(parts)) { if (!arr.length) continue;
    const pos = new Float32Array(arr.length * 3), nor = new Float32Array(arr.length * 3), uv = new Float32Array(arr.length * 2);
    arr.forEach(({p, n}, i) => { pos.set(p, i * 3); nor.set(n, i * 3); const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); const u = ay >= ax && ay >= az ? [p[0], p[2]] : ax >= az ? [p[2], p[1]] : [p[0], p[1]]; uv[i * 2] = u[0] / tile; uv[i * 2 + 1] = u[1] / tile; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const m = new T.Mesh(g, mats[mk]); m.name = `theatre:${part}:${mk}`; m.castShadow = true; m.receiveShadow = true; m.userData.tag = part; group.add(m); (tagged[part] ??= []).push(m); tris += arr.length / 3; }
  // terrain: indexed polar mesh (smooth normals), rings growing outward to the ridge; `mix` 0 = packed earth (near the theatre), 1 = dry grass
  { const Hh = P.hill, rs = [0]; let r = 0, dr = 1.6; while (r < Hh.reach) { r += dr; rs.push(+r.toFixed(3)); if (r > 80) dr = Math.min(dr * 1.045, 18); } const nt = 180, Ro = caveaOuter(P);
    const pos = [], uv = [], mix = [], idx = [];
    for (const rr of rs) for (let k = 0; k < nt; k++) { const a = k / nt * 2 * Math.PI, x = rr * Math.sin(a), z = rr * Math.cos(a), y = hillY(x, z, P); pos.push(x, y, z); uv.push(x / (tile * 1.7), z / (tile * 1.7));
      mix.push(Math.min(1, Math.max(0, smooth(Ro + 2, Ro + 26, rr) * (.8 + .35 * vnoise(x * 1.7, z * 1.7)) + (rr > 30 && rr < Ro && Math.abs(Math.atan2(x, z) / D) > halfArc(P) + 6 ? .55 : 0)))); }
    for (let i = 0; i < rs.length - 1; i++) for (let k = 0; k < nt; k++) { const a = i * nt + k, b = i * nt + (k + 1) % nt, c = (i + 1) * nt + (k + 1) % nt, d = (i + 1) * nt + k; idx.push(a, d, c, a, c, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('grassMix', new T.Float32BufferAttribute(mix, 1)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mats.terrain); m.name = 'theatre:terrain'; m.receiveShadow = true; m.castShadow = true; m.userData.tag = 'terrain'; group.add(m); tagged.terrain = [m]; tris += idx.length / 3; }
  return {group, tagged, stats: {tris, rows: R.length, capacity: capacity(P), aisles: P.aisles.lower + P.aisles.upper}};
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
