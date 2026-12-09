// parts/hairsolid.js — SOLID HAIR BASE + EDGE CARDS (RIG-3c, owner 2026-12-10): the standard real-time hair method. A sculpted SOLID volume carries the
// mass of the hair (opaque, depth-written: no card stacks, no sorting), shaded with a strand texture + a strand-direction normal map + a root→tip colour fade
// (vertex colours) + a soft anisotropic highlight; a FEW alpha cards sit ONLY round the outline (dithered alpha), rooted inside the volume, for edge breakup.
// Kits (all opt-in, used by parts/giant2.js GIANT_V3C):
//   beardField(spec, L, hit)   pure: a full heavy spade beard as a closed slab over a (θ, y) grid round a vertical axis through the jaw (front + back sheet),
//                              fitted to the face by rays (hit = distance along a ray to the body/vest surface): on the skin it lies ON the skin; below the
//                              chin it hangs as a curtain (the front never steps back under the chin) and closes at the spade outline.
//   moustachePath(spec, L)     pure: the moustache centre line (face units), flowing from under the nose out past the mouth corners INTO the beard.
//   strandMaps(T, spec)        procedural strand albedo + height → normal map (tileable; ours, CC0-compatible: no image asset).
//   solidHairMaterial(T, maps, spec), sheetMesh / tubeMesh / cardRibbons / leafQuads (render helpers, world-space positions).
// Every map here is drawn by this file. Nothing reads the clock: geometry is a pure function of the rest pose (LESSONS 10).

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, f) => a + (b - a) * f;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// ---- pure: ray vs a triangle soup (Float32Array, 9 floats per triangle; Möller–Trumbore, both faces). → the nearest t > 0, or Infinity
export function rayTris(tri, ox, oy, oz, dx, dy, dz) { let best = Infinity;
  for (let k = 0; k < tri.length; k += 9) { const ax = tri[k], ay = tri[k + 1], az = tri[k + 2], e1x = tri[k + 3] - ax, e1y = tri[k + 4] - ay, e1z = tri[k + 5] - az, e2x = tri[k + 6] - ax, e2y = tri[k + 7] - ay, e2z = tri[k + 8] - az;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t > 1e-6 && t < best) best = t; } return best; }

// ---- pure: THE BEARD FIELD. L = {cx, zA, F, Ey, My, front}: the jaw axis (x = cx, z = zA), F = eye-to-mouth height, eye / mouth heights, the lips' front z.
// hit(ox, oy, oz, dx, dy, dz) → distance to the body (skin, shirt, vest) along the ray. Returns the grid: per vertex the front / back radius, the footprint
// weight (0 outside), the root→tip fade, and the column data. Units: world (the giant's rest pose).
export const BEARD_SOLID = {NT: 100, NY: 100, thetaMax: 112, top: {chin: -.2, cheek: .42, side: -.05, chinW: .24, cheekW: .66, smooth: 4, band: .3}, backLimit: 1.45, len: {centre: 2.05, side: .8, pow: 1},
  front: [.07, .36], back: 1.05, slope: .22, jump: .5, conv: .55, hangAfter: .45, skin: .012, dive: .025, inner: .03, clump: {n: 9, amp: .16}, tipRound: .8, smooth: 0, rootBand: 0, rootLift: .55, drape: 0, noRetreat: false, fill: 0};
export function beardField(spec, L, hit) { const S = {...BEARD_SOLID, ...spec}, {cx, zA, F, Ey, My, front} = L, NT = S.NT, NY = S.NY, D = Math.PI / 180, Rfar = 5 * F;
  const yHi = Ey + .35 * F, yLo = My - (S.len.centre + .25) * F, th = [], ys = [];
  for (let i = 0; i < NT; i++) th.push(lerp(-S.thetaMax, S.thetaMax, i / (NT - 1)) * D); for (let j = 0; j < NY; j++) ys.push(lerp(yHi, yLo, j / (NY - 1)));
  const Rs = new Float32Array(NT * NY), dyy = (yHi - yLo) / (NY - 1);
  for (let i = 0; i < NT; i++) { const s = Math.sin(th[i]), c = Math.cos(th[i]); for (let j = 0; j < NY; j++) { const t = hit(cx + s * Rfar, ys[j], zA + c * Rfar, -s, 0, -c); Rs[j * NT + i] = Number.isFinite(t) ? Rfar - t : 0; } }
  // per column: the skin at mouth height → |x| and the depth behind the lips (face units) → the top line (under the lower lip at the centre, the cheek line,
  // the sideburn rising to the side hair), the side limit (the ear) and the spade tip
  const jm = ys.reduce((b, y, j) => Math.abs(y - My) < Math.abs(ys[b] - My) ? j : b, 0), col = [];
  for (let i = 0; i < NT; i++) { const R = Rs[jm * NT + i], s = Math.sin(th[i]), c = Math.cos(th[i]), dx = Math.abs(s * R) / F, dz = (front - (zA + c * R)) / F;
    const cheek = smooth(S.top.chinW, S.top.cheekW, dx), side = smooth(1.0, 1.45, dz);
    const top = My + F * lerp(lerp(S.top.chin, S.top.cheek, cheek), (Ey - My) / F + S.top.side, side);
    const u = Math.abs(th[i]) < Math.PI / 2 ? Math.abs(Math.sin(th[i])) : 1, tip = My - F * (S.len.side + (S.len.centre - S.len.side) * Math.pow(1 - Math.pow(u, S.len.pow), S.tipRound));
    col.push({dx, dz, top, tip, wSide: smooth(S.backLimit, S.backLimit - .3, dz) * smooth(S.thetaMax * D, S.thetaMax * D * .9, Math.abs(th[i]))}); }
  { const t0 = col.map(c => c.top), r = S.top.smooth; for (let i = 0; i < NT; i++) { let a = 0, n = 0; for (let q = -r; q <= r; q++) { const k = i + q; if (k < 0 || k >= NT) continue; const wq = 1 - Math.abs(q) / (r + 1); a += t0[k] * wq; n += wq; } col[i].top = a / n; } }   // no stair-steps in the cheek line
  // the core surface: on the skin it is the skin; where the beard leaves the skin it HANGS (gravity): each column keeps its x (narrowing toward the spade
  // point, conv), drifts back a little (slope) and rests on whatever rises in front of the chest (the body's front surface at that x, y: zFront)
  const Rf = new Float32Array(NT * NY), Rb = new Float32Array(NT * NY), RC = new Float32Array(NT * NY), PC = new Float32Array(NT * NY * 3), w = new Float32Array(NT * NY), fade = new Float32Array(NT * NY), hang = new Uint8Array(NT * NY);
  const zFront = (x, y) => { const t = hit(x, y, front + 5 * F, 0, 0, -1); return Number.isFinite(t) ? front + 5 * F - t : -Infinity; }, tipC = My - S.len.centre * F;
  for (let i = 0; i < NT; i++) { const C = col[i], s = Math.sin(th[i]), c = Math.cos(th[i]); let Rc = 0, h0 = null;
    for (let j = 0; j < NY; j++) { const y = ys[j], k = j * NT + i, rs = Rs[k];
      if (!h0) { if (y > C.top - S.hangAfter * F || j === 0) Rc = rs; else {   /* through its top band the beard lies ON the skin (never hangs off the lower lip) */ const cur = S.noRetreat ? Rc : Rc - S.slope * dyy;   /* (opt-in noRetreat) a skin that curls in under the jaw starts the hang: the core never follows it inward (a dent that self-shadowed) */ if (rs >= cur && rs - Rc < S.jump * F) Rc = rs; else h0 = {x: cx + s * Rc, z: zA + c * Rc, y: ys[j - 1], R: Rc}; } }
      if (h0) { hang[k] = 1; const f = clamp((h0.y - y) / Math.max(1e-6, h0.y - tipC)), x = cx + (h0.x - cx) * (1 - S.conv * Math.pow(f, 1.3)), zc = h0.z - S.slope * (h0.y - y) * Math.max(0, c), z = Math.max(zc, zFront(x, y) + S.skin * F, S.drape > 0 && hang[k - NT] ? PC[(k - NT) * 3 + 2] - S.drape * dyy : -Infinity);   // (opt-in drape) once the chest pushes it forward the curtain falls on, never folds back in under the pec (that fold self-shadowed as a dark hole)
        PC.set([x, y, z], k * 3); Rc = (x - cx) * s + (z - zA) * c; }   // (the radius along this column's direction: offsets stay along n(θ))
      else PC.set([cx + s * Rc, y, zA + c * Rc], k * 3);
      RC[k] = Rc; } }
  // (opt-in, S.smooth > 0) SMOOTH THE CORE SURFACE: neighbouring columns leave the skin at different heights, so the raw core steps (ledges / terraces along
  // the jaw that read as dark blocks at 3/4). A few Laplacian passes over the grid (x, z; y fixed), then nothing inside the skin (on-skin points) or behind
  // where it hung (hanging points keep z ≥ their raw z, which already rested on the chest).
  if (S.smooth > 0) { const P0 = PC.slice(), P1 = new Float32Array(PC.length);
    for (let it = 0; it < S.smooth; it++) { P1.set(PC);
      for (let j = 0; j < NY; j++) for (let i = 0; i < NT; i++) { const k = j * NT + i; let ax = 0, az = 0, n = 0;
        for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const a = i + di, b = j + dj; if (a < 0 || a >= NT || b < 0 || b >= NY) continue; const q = (b * NT + a) * 3; ax += P1[q]; az += P1[q + 2]; n++; }
        PC[k * 3] = lerp(P1[k * 3], ax / n, .5); PC[k * 3 + 2] = lerp(P1[k * 3 + 2], az / n, .5); } }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NT; i++) { const k = j * NT + i, s = Math.sin(th[i]), c = Math.cos(th[i]);
      if (hang[k]) { PC[k * 3 + 2] = Math.max(PC[k * 3 + 2], P0[k * 3 + 2]); RC[k] = (PC[k * 3] - cx) * s + (PC[k * 3 + 2] - zA) * c; }
      else { let R = (PC[k * 3] - cx) * s + (PC[k * 3 + 2] - zA) * c; R = Math.max(R, Rs[k]); RC[k] = R; PC[k * 3] = cx + s * R; PC[k * 3 + 2] = zA + c * R; } } }
  for (let i = 0; i < NT; i++) { const C = col[i];
    for (let j = 0; j < NY; j++) { const y = ys[j], k = j * NT + i, rs = Rs[k], Rc = RC[k];
      const tipY = C.tip + F * .06 * Math.sin(th[i] * 23 + 2) * (1 - Math.abs(th[i]) / (S.thetaMax * D));   // a slightly ragged spade edge (the cards finish it)
      const wv = smooth(C.top, C.top - S.top.band * F, y) * smooth(tipY, tipY + .55 * F, y) * C.wSide; w[k] = wv;
      const yf = (My - y) / F, cl = 1 + S.clump.amp * Math.sin(th[i] * S.clump.n * 2.3 + 1.1 + yf * .9) * Math.sin(th[i] * S.clump.n * .9 + .4 - yf * .6);   // rope-like clumps that twist a little as they fall
      const tf = lerp(S.front[0], S.front[1], smooth(C.top, My - .7 * F, y)) * F * cl, tb = S.back * F * smooth(tipY, tipY + .6 * F, y);
      Rf[k] = hang[k] ? Rc + S.skin * F * (wv > 0 ? 1 : 0) + wv * tf : Rc + lerp(-S.dive, S.skin, smooth(0, .2, wv)) * F + wv * tf;   // on the skin the edge DIVES under it: the hairline is the soft skin / hair crossing, no ledge
      Rb[k] = hang[k] ? (wv > 0 ? Math.min(Rf[k] - .01 * F, Rc - S.skin * F - wv * tb) : Rc) : (wv > 0 ? Math.min(Rf[k] - .01 * F, Math.max(Rc - S.skin * F - wv * tb, rs - S.inner * F)) : rs - S.inner * F);
      fade[k] = clamp((C.top - y) / Math.max(1e-6, C.top - C.tip)); if (S.rootBand) fade[k] = Math.max(fade[k], S.rootLift * smooth(0, S.rootBand * F, C.top - y)); } }   // (opt-in) dark only at the roots, not down a whole long sideburn
  // (opt-in, S.fill > 0) FILL THE DENTS of the front surface: a heavy beard bridges the hollows it lies over (the groove under the lower lip, the jaw's turn
  // into the curtain) instead of following them; each pass lifts a point to its neighbours' mean where that is higher (never lowers: bumps stay).
  if (S.fill > 0) { const tmp = new Float32Array(Rf.length);
    for (let it = 0; it < S.fill; it++) { tmp.set(Rf); for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NT - 1; i++) { const k = j * NT + i; if (w[k] <= 0) continue;
      const m = (tmp[k - 1] + tmp[k + 1] + tmp[k - NT] + tmp[k + NT]) / 4; if (m > tmp[k]) Rf[k] = lerp(tmp[k], m, w[k]); } } }
  return {NT, NY, th, ys, Rs, Rf, Rb, RC, PC, w, fade, hang, col, axis: [cx, zA], yHi, yLo, dy: dyy};
}
// the grid → world xyz at radius R along the column's direction n(θ) (the core point + n · (R − core radius))
export const fieldPos = (G, i, j, R) => { const k = j * G.NT + i, d = R - G.RC[k], s = Math.sin(G.th[i]), c = Math.cos(G.th[i]); return [G.PC[k * 3] + s * d, G.ys[j], G.PC[k * 3 + 2] + c * d]; };

// ---- pure: the moustache centre line (one side; mirror for the other), face units: dx right of the centre line, dy above the mouth centre; r = [half height,
// half depth] (× F). It starts under the nose, arcs out over the upper lip, droops past the mouth corner and ends INSIDE the beard (the beard's cheek top is
// above it there), so the moustache flows into the beard.
export const MOUSTACHE = {pts: [[0, .28], [.16, .27], [.32, .225], [.46, .11], [.56, -.06], [.63, -.3], [.67, -.6]], r: [[.12, .06], [.145, .07], [.15, .072], [.135, .068], [.12, .062], [.11, .058], [.1, .055]], lump: .22, n: 26, bury: .3};
export function moustachePath(spec = MOUSTACHE) { const P = spec.pts, R = spec.r, out = [];   // Catmull-Rom through the points, n samples per side
  const cr = (a, b, c, d, t) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  for (let k = 0; k <= spec.n; k++) { const f = k / spec.n * (P.length - 1), s = Math.min(P.length - 2, Math.floor(f)), t = f - s, g = q => P[Math.max(0, Math.min(P.length - 1, q))];
    const x = cr(g(s - 1)[0], g(s)[0], g(s + 1)[0], g(s + 2)[0], t), y = cr(g(s - 1)[1], g(s)[1], g(s + 1)[1], g(s + 2)[1], t), rh = lerp(R[s][0], R[s + 1][0], t), rd = lerp(R[s][1], R[s + 1][1], t);
    const lump = 1 + spec.lump * (.6 * Math.sin(k * 2.1) * Math.sin(k * .7 + 1) + .4 * Math.sin(k * 3.7 + 2));   // uneven clumps along the moustache (never one stiff band)
    out.push({x, y, rh: rh * lump, rd, u: k / spec.n}); } return out; }

// ---- render: procedural strand maps (tileable both ways). Albedo = near-neutral strands (the vertex colours give the hue + the root→tip fade), height =
// raised strands + grooves between clumps → a strand-direction normal map (the bumps run ACROSS u, so the light breaks along the strands).
export function strandMaps(T, {S = 1024, strands = 2000, clumps = 13, seed = 5, wave = 6, groove = .28, grooveDark = .2} = {}) {
  const rnd = rng(seed), cv = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const ac = cv(), ax = ac.getContext('2d'), hc = cv(), hx = hc.getContext('2d', {willReadFrequently: true});
  ax.fillStyle = 'rgb(150,145,138)'; ax.fillRect(0, 0, S, S); hx.fillStyle = 'rgb(110,110,110)'; hx.fillRect(0, 0, S, S);
  const cx0 = []; for (let c = 0; c < clumps; c++) cx0.push(((c + .5) / clumps + (rnd() - .5) * .4 / clumps) * S);
  const path = (g, x0, amp, n, ph, lw, style) => { for (const off of [-S, 0, S]) { g.strokeStyle = style; g.lineWidth = lw; g.beginPath();
    for (let y = -4; y <= S + 4; y += 8) { const x = x0 + off + amp * Math.sin(2 * Math.PI * (y / S) * n + ph); y < 0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); } };
  // grooves between the clumps (dark, low)
  for (const x0 of cx0) { const ph = rnd() * 6, n = 1 + Math.floor(rnd() * 2), x = x0 + S / clumps / 2 + (rnd() - .5) * S / clumps * .4, gw = S / clumps * groove * (.5 + rnd()), gd = grooveDark * (.5 + rnd());
    ax.filter = 'blur(7px)'; path(ax, x, wave * 2.5, n, ph, gw, `rgba(40,34,28,${gd})`); ax.filter = 'none'; hx.filter = 'blur(9px)'; path(hx, x, wave * 2.5, n, ph, gw * 1.2, `rgba(0,0,0,${.4 + gd})`); hx.filter = 'none'; }
  for (let k = 0; k < strands; k++) { const c = cx0[Math.floor(rnd() * clumps)], x0 = c + (rnd() - .5) * S / clumps * .9, n = 1 + Math.floor(rnd() * 3), ph = rnd() * 6, amp = wave * (.4 + rnd());
    const l = 120 + rnd() * 135, warm = rnd() * 12; path(ax, x0, amp, n, ph, .6 + rnd() * 1.4, `rgba(${l + warm},${l + warm * .6},${l},${.35 + rnd() * .5})`);
    const h = 150 + rnd() * 105; path(hx, x0, amp, n, ph, 1 + rnd() * 1.5, `rgba(${h},${h},${h},${.4 + rnd() * .4})`); }
  hx.filter = 'blur(.7px)'; hx.drawImage(hc, 0, 0); hx.filter = 'none';
  const nc = cv(), nx = nc.getContext('2d'), Hd = hx.getImageData(0, 0, S, S).data, NI = nx.createImageData(S, S), N = NI.data, h = (x, y) => Hd[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255, k = 4;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = (h(x + 1, y) - h(x - 1, y)) * k, dy = (h(x, y + 1) - h(x, y - 1)) * k * .35, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
    N[i] = (-dx / l * .5 + .5) * 255; N[i + 1] = (-dy / l * .5 + .5) * 255; N[i + 2] = (1 / l * .5 + .5) * 255; N[i + 3] = 255; } nx.putImageData(NI, 0, 0);
  const map = new T.CanvasTexture(ac), nmap = new T.CanvasTexture(nc); map.colorSpace = T.SRGBColorSpace;
  for (const t of [map, nmap]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; } return {map, normalMap: nmap, canvas: ac}; }

// the solid base material: strand maps + vertex colours (root→tip fade) + a soft ANISOTROPIC highlight across the strands (per-vertex tangent = across the
// strands, as the normal map's u axis), sheen for the soft grey rim. Opaque: depth written, no sorting.
export function solidHairMaterial(T, maps, {roughness = .62, aniso = .45, spec = .3, sheen = .14, normalScale = .9, env = .75} = {}) {
  return new T.MeshPhysicalMaterial({map: maps.map, normalMap: maps.normalMap, normalScale: new T.Vector2(normalScale, normalScale), vertexColors: true, side: T.DoubleSide, roughness, metalness: 0, envMapIntensity: env,
    anisotropy: aniso, anisotropyRotation: 0, specularIntensity: spec, sheen, sheenColor: new T.Color('#e6dccd'), sheenRoughness: .55}); }

// ---- render: geometry builders (world-space; the caller converts to the body's local space + skins)
// a grid sheet → {pos, uv, col, tan, idx}; cells kept by keep(i, j) (on the cell's lower-left vertex), flip reverses the winding
export function gridSheet(NT, NY, P, UV, C, TG, keep, flip = false, base = 0) { const idx = [];
  for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NT - 1; i++) { if (!keep(i, j)) continue; const a = base + j * NT + i, b = a + 1, c = a + NT, d = c + 1; flip ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  return idx; }
// cards: ribbons (seg segments) from a root along dir, drooping by `droop` (gravity) → arrays; list item {root:[3], dir:[3], nrm:[3], len, w, col (atlas column 0..7), c0:[3], c1:[3]}
export function cardRibbons(list, {seg = 5, taper = .75, droop = .25, cols = 8} = {}) { const n = list.length * (seg + 1) * 2, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), tan = new Float32Array(n * 4), idx = [];
  let o = 0; for (const [ci, c] of list.entries()) { let p = c.root.slice(), d = c.dir.slice(); const sx = d[1] * c.nrm[2] - d[2] * c.nrm[1], sy = d[2] * c.nrm[0] - d[0] * c.nrm[2], sz = d[0] * c.nrm[1] - d[1] * c.nrm[0], sl = Math.hypot(sx, sy, sz) || 1, side = [sx / sl, sy / sl, sz / sl];
    const ring = []; for (let s = 0; s <= seg; s++) { ring.push([p.slice(), d.slice()]); d = [d[0], d[1] - droop / seg, d[2]]; const dl = Math.hypot(...d); d = d.map(v => v / dl); p = p.map((v, k) => v + d[k] * c.len / seg); }
    for (let s = 0; s <= seg; s++) { const u = s / seg, wd = c.w * Math.max(.07, 1 - taper * Math.pow(u, 1.3)), [q, dd] = ring[s], f = Math.pow(u, .75);
      for (const sg of [-1, 1]) { pos.set([q[0] + side[0] * sg * wd / 2, q[1] + side[1] * sg * wd / 2, q[2] + side[2] * sg * wd / 2], o * 3); uv.set([(c.col + (sg < 0 ? .03 : .97)) / cols, u], o * 2);
        col.set([lerp(c.c0[0], c.c1[0], f), lerp(c.c0[1], c.c1[1], f), lerp(c.c0[2], c.c1[2], f)], o * 3); tan.set([dd[0], dd[1], dd[2], 1], o * 4); o++; } }
    const b0 = ci * (seg + 1) * 2; for (let s = 0; s < seg; s++) { const a = b0 + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  return {pos, uv, col, tan, idx}; }
// the edge-card atlas: 8 columns, each one tapered clump of fine strands converging to a tip, fading over the last third (soft dithered edge)
export function clumpAtlas(T, {S = 1024, strands = 220, converge = .55, seed = 21} = {}) { const rnd = rng(seed), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), cols = 8, cw = S / cols;
  for (let col = 0; col < cols; col++) { const x0 = col * cw, tipX = x0 + cw * (.4 + .2 * rnd()), tipY = S * (.02 + .06 * rnd());
    for (let k = 0; k < strands; k++) { const rx = x0 + cw * (.05 + .9 * rnd()), stop = rnd() < .55 ? .3 + .7 * rnd() : 1, tx = lerp(rx, tipX + (rnd() - .5) * cw * .3, converge), ty = lerp(S, tipY, stop), wv = (rnd() - .5) * cw * .2;
      const l = 42 + rnd() * 34, a = .35 + .55 * rnd(), g = x.createLinearGradient(rx, S, tx, ty); g.addColorStop(0, `hsla(35,7%,${l}%,${a})`); g.addColorStop(.6, `hsla(35,7%,${l}%,${a})`); g.addColorStop(1, `hsla(35,7%,${l}%,0)`);
      x.strokeStyle = g; x.lineWidth = .6 + rnd() * 1.3; x.lineCap = 'round'; x.beginPath(); x.moveTo(rx, S); x.bezierCurveTo(rx + wv, lerp(S, ty, .35), lerp(rx, tx, .7) - wv, lerp(S, ty, .7), tx, ty); x.stroke(); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
// leaf bits: a small dark-green leaf (alpha cut-out) on a quad; list item {c:[3], nrm:[3], up:[3], s} → arrays
export function leafCanvasTexture(T, {S = 128} = {}) { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.translate(S / 2, S / 2);
  x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(0, -S * .46); x.quadraticCurveTo(S * .34, -S * .05, 0, S * .46); x.quadraticCurveTo(-S * .34, -S * .05, 0, -S * .46); x.fill();
  x.strokeStyle = 'rgba(120,120,120,1)'; x.lineWidth = S * .025; x.beginPath(); x.moveTo(0, -S * .42); x.lineTo(0, S * .44); x.stroke();
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const y = -S * .25 + k * S * .14; x.beginPath(); x.moveTo(0, y); x.lineTo(s * S * .17, y - S * .08); x.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
export function leafQuads(list) { const pos = [], uv = [], nrm = [], idx = [];
  for (const [k, L] of list.entries()) { const [n, u] = [L.nrm, L.up], r = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]], b = k * 4;
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...[0, 1, 2].map(q => L.c[q] + r[q] * a * L.s * .5 + u[q] * c * L.s)); uv.push((a + 1) / 2, (c + 1) / 2); nrm.push(...n); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } return {pos, uv, nrm, idx}; }
