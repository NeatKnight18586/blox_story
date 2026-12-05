// parts/shipkit.js — SHIP-1b FLEET KIT (owner-approved 2026-12-04). Pure maths, no three (Node-testable; the fixture engine/fixtures/fleet + scripts/v2/fleet-prep.js use it).
// Owner decisions: the ships are 3 Roblox Creator Store models used UNTOUCHED (no recolour / kitbash / restyle), cache only (D6): uniform scale, placement,
// heading, bob / sway, and ADDED objects on top (lanterns, rope lines, washing lines, net hammocks, flags, deck clutter, people) only.
//   · measureShip(item, keep)  → long axis, bow end, deck height + deck length / beam, waterline, overall size (studs, Roblox axes) from the digested item
//   · scaleFor(m)              → one uniform factor so the deck is SHIPKIT.deckTarget studs long (≥ 15 R6 end to end = ≥ 75 studs)
//   · splitClusters / pickWhiteSail → 453235568 holds TWO ships: keep only the white-sail one (drop the Black Pearl half)
//   · archSpiral(P, dims)      → the fleet on an Archimedean spiral whose pitch = beam + gap: neighbours across a turn lie SIDE BY SIDE
//   · fleetRopes / assignModels / dressing → ≥ 3 ropes per ship at varied angles (no spokes), no two roped neighbours share a model, varied added objects
//   · clusterDecimate          → the far-ship LOD (vertex clustering: same silhouette + colours, fewer triangles); lodNear → which ships draw in full
export const SHIPKIT = {
  models: [
    {id: 6456929842, key: 'working', name: 'Working Pirate Ship', role: 'hero'},
    {id: 7137210839, key: 'pirate', name: 'Pirate ship'},
    {id: 453235568, key: 'whitesail', name: 'white-sail ship of 453235568', pick: 'whiteSail'},
  ],
  r6: 5, deckMin: 75, deckTarget: 78,   // studs per standing R6 end to end (2 legs + arms ≈ 4 wide + a 1-stud gap); 15 × 5 = 75
  lod: {near: 4, cells: 70},            // full model for the `near` ships nearest the camera; others clustered on a grid of L / cells
};

const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---- triangles of a digested item (scripts/v2/roblox-fetch.js digestModel: meshes with pos/idx, or prim boxes {shape, size, cf}) ------------------
// → {tri: Float64Array(9 per triangle, Roblox world studs), mesh: Int32Array (mesh index per triangle)}
export function primTris(prim) {
  const [sx, sy, sz] = prim.size.map((v, i) => v * (prim.scale?.[i] ?? 1) / 2), r = prim.cf.rot, p = prim.cf.pos, out = [];
  const W = (x, y, z) => [r[0] * x + r[1] * y + r[2] * z + p[0], r[3] * x + r[4] * y + r[5] * z + p[1], r[6] * x + r[7] * y + r[8] * z + p[2]];
  const c = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([a, b, d]) => W(a * sx, b * sy, d * sz));
  for (const [a, b, d] of [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]]) out.push(...c[a], ...c[b], ...c[d]);
  return out;
}
export function itemTris(item, keep = null) {
  const T = [], M = [];
  (item.meshes ?? []).forEach((m, mi) => {
    if (keep && !keep.includes(mi)) return;
    if (m.prim) { const t = primTris(m.prim); for (let i = 0; i < t.length; i += 9) { T.push(...t.slice(i, i + 9)); M.push(mi); } return; }
    const P = m.pos, I = m.idx ?? Array.from({length: P.length / 3}, (_, i) => i);
    for (let i = 0; i + 2 < I.length; i += 3) { for (const v of [I[i], I[i + 1], I[i + 2]]) T.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); M.push(mi); }
  });
  return {tri: Float64Array.from(T), mesh: Int32Array.from(M)};
}
const triInfo = (t, i) => { const o = i * 9, ux = t[o + 3] - t[o], uy = t[o + 4] - t[o + 1], uz = t[o + 5] - t[o + 2], vx = t[o + 6] - t[o], vy = t[o + 7] - t[o + 1], vz = t[o + 8] - t[o + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
  return {area: l / 2, ny: l > 0 ? ny / l : 0, c: [(t[o] + t[o + 3] + t[o + 6]) / 3, (t[o + 1] + t[o + 4] + t[o + 7]) / 3, (t[o + 2] + t[o + 5] + t[o + 8]) / 3]}; };
// weighted quantile of values v (weights w)
export function wq(v, w, q) { const o = v.map((x, i) => [x, w[i]]).sort((a, b) => a[0] - b[0]), S = o.reduce((s, x) => s + x[1], 0); let a = 0; for (const [x, k] of o) { a += k; if (a >= q * S) return x; } return o.at(-1)?.[0] ?? 0; }

// ---- measure: deck = the largest band of up-facing area in the lower 60 % of the model; long axis = area-weighted PCA of the hull band;
// bow = the end with the larger overhang beyond the deck (bowsprit / figurehead), ties → the end WITHOUT the raised stern deck
export function measureShip(item, keep = null) {
  const {tri} = itemTris(item, keep), n = tri.length / 9, I = Array.from({length: n}, (_, i) => triInfo(tri, i));
  let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < tri.length; i += 3) { y0 = Math.min(y0, tri[i]); y1 = Math.max(y1, tri[i]); }
  const H = y1 - y0, bins = 60, up = new Float64Array(bins), bw = H / bins;
  for (const t of I) if (Math.abs(t.ny) > .85) { const b = Math.min(bins - 1, Math.floor((t.c[1] - y0) / bw)); up[b] += t.area; }
  let best = -1, bi = 0; for (let b = Math.floor(bins * .06); b < bins * .6; b++) { const a = up[b] + .5 * ((up[b - 1] ?? 0) + (up[b + 1] ?? 0)); if (a > best) { best = a; bi = b; } }
  const deckY = y0 + (bi + .5) * bw;
  // long axis: PCA of the hull band (y ≤ deck + 2), exact triangle second moments (∫ p pᵀ dA = A / 12 · (Σ vᵢvᵢᵀ + s sᵀ), s = Σ vᵢ)
  let sw = 0, mx = 0, mz = 0, Sxx = 0, Szz = 0, Sxz = 0;
  I.forEach((t, k) => { if (t.c[1] > deckY + 2 || !t.area) return; const o = k * 9, X = [tri[o], tri[o + 3], tri[o + 6]], Z = [tri[o + 2], tri[o + 5], tri[o + 8]], sx = X[0] + X[1] + X[2], sz = Z[0] + Z[1] + Z[2];
    sw += t.area; mx += t.area * t.c[0]; mz += t.area * t.c[2];
    Sxx += t.area / 12 * (X[0] * X[0] + X[1] * X[1] + X[2] * X[2] + sx * sx); Szz += t.area / 12 * (Z[0] * Z[0] + Z[1] * Z[1] + Z[2] * Z[2] + sz * sz); Sxz += t.area / 12 * (X[0] * Z[0] + X[1] * Z[1] + X[2] * Z[2] + sx * sz); });
  mx /= sw || 1; mz /= sw || 1; const cxx = Sxx / (sw || 1) - mx * mx, czz = Szz / (sw || 1) - mz * mz, cxz = Sxz / (sw || 1) - mx * mz;
  const ang = .5 * Math.atan2(2 * cxz, cxx - czz); let f = [Math.cos(ang), Math.sin(ang)];   // unit (x, z) along the long axis
  const along = p => (p[0] - mx) * f[0] + (p[2] - mz) * f[1], across = p => (p[0] - mx) * f[1] - (p[2] - mz) * f[0];
  // deck extent: the VERTICES of the up-facing deck triangles (area / 3 each), 2 %–98 % weighted quantiles (thin spars carry too little area to count)
  const da = [], dw = [], dc = [];
  I.forEach((t, k) => { if (Math.abs(t.ny) <= .85 || Math.abs(t.c[1] - deckY) >= Math.max(1.5, 3 * bw)) return; for (let j = 0; j < 3; j++) { const p = [tri[k * 9 + j * 3], 0, tri[k * 9 + j * 3 + 2]]; da.push(along(p)); dc.push(across(p)); dw.push(t.area / 3); } });
  let dMin = wq(da, dw, .02), dMax = wq(da, dw, .98);
  let aMin = Infinity, aMax = -Infinity, cMin = Infinity, cMax = -Infinity;
  for (let i = 0; i < tri.length; i += 3) { const p = [tri[i], tri[i + 1], tri[i + 2]], a = along(p), c = across(p); aMin = Math.min(aMin, a); aMax = Math.max(aMax, a); cMin = Math.min(cMin, c); cMax = Math.max(cMax, c); }
  // raised stern: up-facing area ≥ 2.5 studs above the deck, its mean position along the axis
  let rs = 0, ra = 0; for (const t of I) if (Math.abs(t.ny) > .85 && t.c[1] > deckY + 2.5 && t.c[1] < deckY + .35 * H) { rs += t.area; ra += t.area * along(t.c); }
  const overBow = (aMax - dMax) - (dMin - aMin), stern = rs > 0 ? ra / rs : 0;
  const sign = Math.abs(overBow) > .02 * (aMax - aMin) ? Math.sign(overBow) : (stern !== 0 ? -Math.sign(stern) : 1);
  if (sign < 0) { f = [-f[0], -f[1]]; [dMin, dMax] = [-dMax, -dMin]; [aMin, aMax] = [-aMax, -aMin]; [cMin, cMax] = [-cMax, -cMin]; }
  const deckB = wq(dc, dw, .98) - wq(dc, dw, .02), waterY = y0 + .4 * (deckY - y0), centreA = (dMin + dMax) / 2;   // the hull frame centres on the DECK (floating, ropes, LOD use it)
  const r2 = x => +x.toFixed(2);
  return {tris: n, heading: r2(Math.atan2(f[1], f[0]) * 180 / Math.PI), f: f.map(v => +v.toFixed(5)), centre: [r2(mx + f[0] * centreA), r2(waterY), r2(mz + f[1] * centreA)],
    bowBy: overBow !== 0 && Math.abs(overBow) > .02 * (aMax - aMin) ? 'overhang' : 'stern deck', overall: {L: r2(aMax - aMin), B: r2(cMax - cMin), H: r2(H)},
    deck: r2(dMax - dMin), deckB: r2(Math.abs(deckB)), deckY: r2(deckY), y0: r2(y0), waterY: r2(waterY), draft: r2(waterY - y0), freeboard: r2(deckY - waterY), deckSpan: [r2(dMin - centreA), r2(dMax - centreA)]};
}
// one uniform scale: the deck exactly deckTarget studs long (never below deckMin)
export function scaleFor(m, target = SHIPKIT.deckTarget) { return +(Math.max(target, SHIPKIT.deckMin) / Math.max(m.deck, 1e-6)).toFixed(4); }
export const r6Fit = (deckLen, r6 = SHIPKIT.r6) => Math.floor(deckLen / r6 + 1e-9);
// the hull frame: a Roblox point → hull-local (x port, y up from the waterline, z bow), times k. Rows of the 3 × 4 matrix (scaled).
export function hullFrame(m, k = 1) { const [fx, fz] = m.f, [cx, cy, cz] = m.centre;
  return [[fz * k, 0, -fx * k, -(fz * cx - fx * cz) * k], [0, k, 0, -cy * k], [fx * k, 0, fz * k, -(fx * cx + fz * cz) * k]]; }
export const applyFrame = (F, p) => F.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + r[3]);

// ---- 453235568: two ships in one model. Split the parts into horizontal clusters (gaps in the union of part spans along x or z), keep the whitest sails
export function splitClusters(item) {
  const parts = (item.meshes ?? []).map((m, i) => { const {tri} = itemTris({meshes: [m]}); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, ym = 0, a = 0;
    for (let k = 0; k < tri.length / 9; k++) { const t = triInfo(tri, k); a += t.area; ym += t.area * t.c[1]; } for (let j = 0; j < tri.length; j += 3) { x0 = Math.min(x0, tri[j]); x1 = Math.max(x1, tri[j]); z0 = Math.min(z0, tri[j + 2]); z1 = Math.max(z1, tri[j + 2]); }
    return {i, x: [x0, x1], z: [z0, z1], area: a, y: a ? ym / a : 0, color: m.color ?? [1, 1, 1], parent: m.parent ?? '', name: m.name ?? ''}; }).filter(p => p.area > 0 && isFinite(p.x[0]));
  let bestSplit = null;
  for (const ax of ['x', 'z']) { const s = [...parts].sort((a, b) => a[ax][0] - b[ax][0]); let reach = -Infinity;
    for (let j = 0; j < s.length - 1; j++) { reach = Math.max(reach, s[j][ax][1]); const gap = s[j + 1][ax][0] - reach;
      if (gap > 2) { const A = s.slice(0, j + 1), B = s.slice(j + 1), bal = Math.min(A.reduce((q, p) => q + p.area, 0), B.reduce((q, p) => q + p.area, 0));
        if (!bestSplit || bal > bestSplit.bal) bestSplit = {ax, gap: +gap.toFixed(2), bal, groups: [A, B]}; } } }
  const groups = bestSplit ? bestSplit.groups : [parts];
  const clusters = groups.map(g => { const ymid = g.reduce((q, p) => q + p.area * p.y, 0) / g.reduce((q, p) => q + p.area, 0), hi = g.filter(p => p.y > ymid), ha = hi.reduce((q, p) => q + p.area, 0) || 1;
    const lum = hi.reduce((q, p) => q + p.area * (.2126 * p.color[0] + .7152 * p.color[1] + .0722 * p.color[2]), 0) / ha;
    return {meshes: g.map(p => p.i).sort((a, b) => a - b), area: +g.reduce((q, p) => q + p.area, 0).toFixed(1), sailLum: +lum.toFixed(3), parents: [...new Set(g.map(p => p.parent).filter(Boolean))].slice(0, 6)}; });
  return {axis: bestSplit?.ax ?? null, gap: bestSplit?.gap ?? 0, clusters};
}
// keep the white-sail ship: a cluster whose model name says Pearl is dropped first; else the brightest sails (area-weighted luminance of the upper parts)
export function pickWhiteSail(item) {
  const S = splitClusters(item); if (S.clusters.length < 2) return {keep: S.clusters[0]?.meshes ?? [], why: 'one cluster', split: S};
  const named = S.clusters.filter(c => !c.parents.some(p => /pearl/i.test(p)));
  const pool = named.length && named.length < S.clusters.length ? named : S.clusters, best = [...pool].sort((a, b) => b.sailLum - a.sailLum)[0];
  return {keep: best.meshes, why: pool === named && named.length < S.clusters.length ? 'Black Pearl named, dropped' : 'whitest sails', split: S};
}

// ---- the fleet: an Archimedean spiral r = r0 + pitch · θ / 2π wound INWARD (bows along the spiral toward the centre), hulls at even arc gaps;
// pitch = beam + gapB, so the hull one turn in lies beside each ship (side by side), not 200 studs away as on the log spiral of the box placeholder
export function archSpiral(P, dims) {
  const L = dims.L, B = dims.B, pitch = P.pitch ?? B + P.gapB, spacing = P.spacing ?? L + P.gapL, R = rng(P.seed ?? 7), ships = [], c = pitch / (2 * Math.PI);
  let th = 0, s = 0;   // arc length ds = √(r² + c²) dθ, stepped finely
  for (let i = 0; i < P.n; i++) {
    const target = i * spacing; while (s < target) { const r = P.r0 + c * th, d = .002; s += Math.sqrt(r * r + c * c) * d; th += d; }
    const r = P.r0 + c * th, a = th + (P.phase ?? 0), x = P.at[0] + r * Math.cos(a), z = P.at[1] + r * Math.sin(a);
    const tx = -(c * Math.cos(a) - r * Math.sin(a)), tz = -(c * Math.sin(a) + r * Math.cos(a));   // −d/dθ: the bow points inward along the spiral
    ships.push({i, at: [x, z], yaw: Math.atan2(tx, tz) * 180 / Math.PI + (R() - .5) * 2 * (P.yawJitter ?? 0), r, theta: a, s: target});
  }
  return {ships, pitch, spacing, turns: +(th / (2 * Math.PI)).toFixed(3), rOuter: +ships.at(-1).r.toFixed(1)};
}
const yawV = d => { const y = d * Math.PI / 180; return {f: [Math.sin(y), Math.cos(y)], p: [Math.cos(y), -Math.sin(y)]}; };   // forward, port (x, z)
// ropes in hull FRACTIONS (from/to: [u ∈ −1…1 of half length, v ∈ −1…1 of half beam (+ port), w = deck rail]): `along` to the next hull on the spiral,
// `across` to the nearest hull one turn in (side by side); endpoints jittered along the hull so the lines cross at varied angles; ≥ minPer per ship
export function fleetRopes(ships, P) {
  const R = rng((P.seed ?? 7) * 31 + 3), ropes = [], key = new Set(), add = (a, b, r) => { ropes.push({a, b, ...r}); key.add(Math.min(a, b) + ':' + Math.max(a, b)); };
  const sideTo = (A, B) => { const {p} = yawV(A.yaw), d = [B.at[0] - A.at[0], B.at[1] - A.at[1]]; return Math.sign(d[0] * p[0] + d[1] * p[1]) || 1; };
  for (let i = 1; i < ships.length; i++) { const k = P.ropes?.along ?? 2;
    for (let j = 0; j < k; j++) { const v = (j - (k - 1) / 2) * 1.2 + (R() - .5) * .5; add(i, i - 1, {kind: 'along', from: [.92, v, 1], to: [-.88 + R() * .25, -v * (.5 + R() * .8), 1]}); } }
  const turn = 2 * Math.PI;
  for (let i = 0; i < ships.length; i++) { const A = ships[i]; let best = -1, bd = 1e9;
    for (let j = 0; j < i; j++) { const d = Math.abs(ships[j].theta - (A.theta - turn)); if (d < bd) { bd = d; best = j; } }
    if (best < 0 || bd > Math.PI / 3) continue; const B = ships[best], sa = sideTo(A, B), sb = sideTo(B, A), k = P.ropes?.across ?? 2;
    for (let j = 0; j < k; j++) { const u = -.6 + 1.2 * (j + R() * .6) / k, du = (R() - .5) * .9; add(i, best, {kind: 'across', from: [u, sa * .95, 1], to: [Math.max(-.9, Math.min(.9, u + du)), sb * .95, 1]}); } }
  // fix-up: every ship ≥ minPer ropes (the spiral ends): an extra line to the nearest hull it is not tied to yet
  const per = () => { const c = Array(ships.length).fill(0); for (const r of ropes) { c[r.a]++; c[r.b]++; } return c; };
  let c = per(); for (let i = 0; i < ships.length; i++) while (c[i] < (P.ropes?.minPer ?? 3)) {
    const A = ships[i], o = ships.map((B, j) => ({j, d: Math.hypot(B.at[0] - A.at[0], B.at[1] - A.at[1])})).filter(x => x.j !== i).sort((a, b) => a.d - b.d);
    const pick = o.find(x => !key.has(Math.min(i, x.j) + ':' + Math.max(i, x.j))) ?? o[0], B = ships[pick.j];
    add(i, pick.j, {kind: 'extra', from: [(R() - .5) * 1.2, sideTo(A, B) * .95, 1], to: [(R() - .5) * 1.2, sideTo(B, A) * .95, 1]}); c = per(); }
  return ropes;
}
// world direction of each rope (for the no-spokes check): the angle between the rope and the line to the fleet centre, per rope
export function ropeWorld(ships, dims, r) { const A = ships[r.a], B = ships[r.b], da = dims[r.a] ?? dims, db = dims[r.b] ?? dims;
  const pt = (S, d, q) => { const {f, p} = yawV(S.yaw), u = q[0] * d.L / 2, v = q[1] * d.B / 2; return [S.at[0] + f[0] * u + p[0] * v, S.at[1] + f[1] * u + p[1] * v]; };
  return [pt(A, da, r.from), pt(B, db, r.to)]; }
export function spokeStats(ships, dims, ropes, at = [0, 0]) {
  const angs = ropes.map(r => { const [p, q] = ropeWorld(ships, dims, r), d = [q[0] - p[0], q[1] - p[1]], m = [(p[0] + q[0]) / 2 - at[0], (p[1] + q[1]) / 2 - at[1]];
    const c = Math.abs(d[0] * m[0] + d[1] * m[1]) / (Math.hypot(...d) * Math.hypot(...m) || 1); return Math.acos(Math.min(1, c)) * 180 / Math.PI; });
  const radial = angs.filter(a => a < 8).length, hist = [0, 0, 0, 0, 0, 0]; for (const a of angs) hist[Math.min(5, Math.floor(a / 15))]++;
  return {ropes: angs.length, radialShare: +(radial / Math.max(1, angs.length)).toFixed(3), hist15: hist};   // radial = within 8° of pointing at the centre
}
// 3 models, no two roped neighbours alike: start i mod 3 along the spiral, then greedy repair over the rope graph (DSatur order), then a check
export function assignModels(n, ropes, k = 3, heroAt = null) {
  const adj = Array.from({length: n}, () => new Set()); for (const r of ropes) if (r.a !== r.b) { adj[r.a].add(r.b); adj[r.b].add(r.a); }
  const sh = heroAt != null ? (k - (heroAt % k)) % k : 0, pref = i => (i + sh) % k, m = Array(n).fill(-1);
  // exact colouring: backtracking in spiral order, each ship tries its preferred model first (alternation along the spiral), a budget keeps it bounded
  let budget = 2e5; const order = [...Array(n).keys()]; if (heroAt != null) { order.splice(order.indexOf(heroAt), 1); order.unshift(heroAt); }
  const go = d => { if (d === n) return true; if (--budget < 0) return false; const i = order[d];
    const cs = i === heroAt ? [0] : [pref(i), ...[...Array(k).keys()].filter(c => c !== pref(i))];
    for (const c of cs) { if ([...adj[i]].some(j => m[j] === c)) continue; m[i] = c; if (go(d + 1)) return true; } m[i] = -1; return false; };
  if (go(0)) return m;
  // no exact colouring within budget (a 4-clique in the rope graph): greedy, fewest clashes; neighbourClashes reports them
  for (let i = 0; i < n; i++) { if (m[i] >= 0) continue; const cnt = [...Array(k).keys()].map(c => [...adj[i]].filter(j => m[j] === c).length); m[i] = cnt.indexOf(Math.min(...cnt)); }
  return m;
}
export const neighbourClashes = (models, ropes) => ropes.filter(r => models[r.a] === models[r.b]).map(r => [r.a, r.b]);
// added objects per ship (fractions of the deck): lantern spots (one HIGH = stern rail top / masthead, seen from above), a washing line, hammock nets, a flag.
// Neighbours never share the same combo (combo key = lantern set + washing + hammocks + flag colour).
export const FLAGS = ['#b8352d', '#2f4f8f', '#d8b23a', '#2d6b4a', '#e8e2d2', '#6b3a72'];
export function dressing(n, ropes, seed = 11) {
  const R = rng(seed), adj = Array.from({length: n}, () => new Set()); for (const r of ropes) { adj[r.a].add(r.b); adj[r.b].add(r.a); }
  const lanSets = [[[-.92, 0, 'high'], [.55, .8, 'rail']], [[-.92, 0, 'high'], [.1, -.8, 'rail'], [.7, .8, 'rail']], [[.05, 0, 'mast'], [-.6, .8, 'rail']], [[-.92, 0, 'high'], [.4, 0, 'mast']], [[.05, 0, 'mast'], [-.85, -.6, 'rail'], [.6, .6, 'rail']]];
  const out = [], keyOf = d => [d.lanSet, d.washing ? 1 : 0, d.hammocks, d.flag].join('|');
  for (let i = 0; i < n; i++) { let d, tries = 0;
    do { d = {lanSet: Math.floor(R() * lanSets.length), washing: R() < .6, washU: [-.45 + R() * .2, .1 + R() * .3], hammocks: Math.floor(R() * 3), hamU: -.2 + R() * .4, flag: Math.floor(R() * FLAGS.length)}; tries++; }
    while (tries < 40 && [...adj[i]].some(j => j < i && keyOf(out[j]) === keyOf(d)));
    d.lanterns = lanSets[d.lanSet].map(([u, v, kind]) => ({u, v, kind})); if (!d.lanterns.some(l => l.kind !== 'rail')) d.lanterns.push({u: -.92, v: 0, kind: 'high'}); d.key = keyOf(d); out.push(d); }
  return out;
}
// varied bob on top of the floating pose: per-ship phase + rate (small heave studs, roll / pitch rad); pure in t
export function bobAt(i, t, seed = 3) { const h = x => { const v = Math.sin((i + 1) * 12.9898 + x * 78.233 + seed) * 43758.5453; return v - Math.floor(v); };
  const ph = h(1) * 6.283, w = .55 + .35 * h(2); return {heave: .18 * Math.sin(w * t + ph), roll: .012 * Math.sin(w * .8 * t + ph * 1.7), pitch: .006 * Math.sin(w * 1.1 * t + ph * .6)}; }
// the whole fleet from the measured (scaled) model sizes: dims[m] = {L, B} per model
export function shipFleet(P, dims) {
  const D = {L: Math.max(...dims.map(d => d.L)), B: Math.max(...dims.map(d => d.B))}, sp = archSpiral(P, D), ropes0 = fleetRopes(sp.ships, P);
  const models = assignModels(sp.ships.length, ropes0, dims.length, P.heroShip ?? null), sd = models.map(m => dims[m]);
  return {...sp, ropes: ropes0, models, dims: sd, dress: dressing(sp.ships.length, ropes0, P.seed ?? 11), clashes: neighbourClashes(models, ropes0), spokes: spokeStats(sp.ships, sd, ropes0, P.at)};
}
// floating test (pure): each hull at its float pose + bob, keel points (−draft) under the water and deck points (+freeboard) above it, over `secs` s
export function floatCheck(o, ships, dims, {floatPose, hullPoint, heightAt}, {secs = 20, dt = 2.5} = {}) {
  let checks = 0, bad = 0, minClear = Infinity, minSub = Infinity;
  for (let t = 0; t < secs; t += dt) ships.forEach((s, i) => { const d = dims[i], sh = {at: s.at, yaw: s.yaw, L: d.L, B: d.B}; o.centre = s.at; const p = floatPose(o, sh, t), b = bobAt(i, t), q = {y: p.y + b.heave, pitch: p.pitch + b.pitch, roll: p.roll + b.roll};
    for (const [u, v] of [[.45, .45], [-.45, -.45], [0, .45], [.45, 0], [-.45, .45]]) { const U = u * d.L, V = v * d.B, k = hullPoint(sh, q, U, V, -d.draft), e = hullPoint(sh, q, U, V, d.free);
      const sub = heightAt(o, k[0], k[2], t) - k[1], clear = e[1] - heightAt(o, e[0], e[2], t); checks++; minSub = Math.min(minSub, sub); minClear = Math.min(minClear, clear); if (sub <= 0 || clear <= 0) bad++; } });
  return {checks, bad, minKeelDepth: +minSub.toFixed(2), minDeckClear: +minClear.toFixed(2)};
}
export const ropesPerShip = (n, ropes) => { const c = Array(n).fill(0); for (const r of ropes) { c[r.a]++; c[r.b]++; } return c; };

// ---- LOD: vertex clustering on a grid (cell studs) → the kept representative vertex per cell + re-indexed triangles (degenerates + duplicates dropped)
export function clusterDecimate(P, idx, cell) {
  const n = P.length / 3, I = idx ?? Array.from({length: n}, (_, i) => i), cellOf = new Map(), rep = new Int32Array(n), keep = [];
  for (let v = 0; v < n; v++) { const k = Math.floor(P[v * 3] / cell) + ',' + Math.floor(P[v * 3 + 1] / cell) + ',' + Math.floor(P[v * 3 + 2] / cell);
    let r = cellOf.get(k); if (r == null) { r = keep.length; keep.push(v); cellOf.set(k, r); } rep[v] = r; }
  const out = [], seen = new Set();
  for (let i = 0; i + 2 < I.length; i += 3) { const a = rep[I[i]], b = rep[I[i + 1]], c = rep[I[i + 2]]; if (a === b || b === c || a === c) continue;
    const s = [a, b, c].sort((x, y) => x - y).join(','); if (seen.has(s)) continue; seen.add(s); out.push(a, b, c); }
  return {keep, idx: out};
}
// which ships draw in full: the `near` nearest the camera point (x, z), plus any ship within `reach` studs
export function lodNear(ships, cam, near = SHIPKIT.lod.near, reach = 0) {
  const o = ships.map((s, i) => ({i, d: Math.hypot(s.at[0] - cam[0], s.at[1] - cam[2])})).sort((a, b) => a.d - b.d);
  return new Set(o.filter((x, k) => k < near || x.d < reach).map(x => x.i));
}
