// parts/fleet.js — SEA-1d FLEET LAYOUTS as data (the sea-rope F1 spiral; the SHIP kit reuses these presets). Pure maths, no three.
// spiralLayout(P) → {ships: [{at: [x, z], yaw (deg, bow = (sin yaw, cos yaw)), r, theta, s}], ropes: [{a, b, from: [u, v, w], to: [u, v, w]}] (hull-local
// points: u forward, v port, w up from the waterline), lanterns: [{ship, at: [u, v, w]}]}.
// A LOGARITHMIC spiral r = r0 · e^(b θ) wound INWARD (bows point along the spiral toward the centre), the hulls at EVEN arc-length gaps
// (s_i = i · spacing; for a log spiral s = √(1 + b²) / b · (r − r0), so r is linear in s), b solved from `turns` so the fleet makes exactly that many turns.
export const FLEET = {
  spiralF1: {n: 45, turns: 1.75, r0: 66, spacing: 30, at: [0, 0], phase: 0, yawJitter: 3, seed: 7, L: 24, B: 8, draft: 1.3, freeboard: 2.2,
    ropes: {along: 2, across: 1, sag: .9, thick: .5, color: '#1b1612'}, lantern: [-10.6, 0, 3.8]},
  // SHIP-1b (parts/shipkit.js archSpiral / shipFleet): the 3 Roblox ships at deck ≥ 75 studs. An ARCHIMEDEAN spiral (pitch = widest beam + gapB) so the hull one
  // turn in lies side by side; even arc gaps = longest hull + gapL; ropes along + across at varied angles, ≥ 3 per ship (no spokes); hero = ship heroShip
  spiralShips: {n: 45, r0: 175, gapB: 14, gapL: 9, at: [0, 0], phase: 0, yawJitter: 2, seed: 7, heroShip: 12,
    ropes: {along: 2, across: 2, minPer: 3, sag: 2.2, thick: .45, color: '#1b1612'}},
  // SHIP-1b round 2 (owner review of run 47476386079): the SPIRAL TOWN = an arm 2 ships wide, beam to beam (gap ≈ .4 × beam), 2 turns, outer radius 250
  // (parts/shipkit.js townFleet: slots along the arm, hull-overlap test widens the gap until no hulls touch; ropes across every beam gap + along the arm)
  spiralTown: {n: 45, rows: 2, turns: 2, rOut: 250, gapK: .4, gapL: 6, at: [0, 0], phase: 0, yawJitter: 1.5, seed: 7, heroShip: 12,
    ropes: {minPer: 3, sag: 1.6, thick: .45, color: '#1b1612'}},
  // SHIP-1c (owner, exact geometry): the PETAL TOWN. Stern line on r = r0 + b·θ (r0 70), 2πb = longest hull + openWater; ships beam to beam along the arm,
  // gap 6–8 studs (exact at the sterns), bows radially OUTWARD; ropes across every gap (perGap) + a few between arms (parts/shipkit.js petalFleet)
  spiralPetal: {petal: true, n: 45, r0: 70, openWater: 40, gap: [6, 8], at: [0, 0], phase: 0, seed: 7, heroShip: 12,
    ropes: {perGap: 2, betweenEvery: 3, minPer: 3, sag: 1.2, thick: .45, color: '#1b1612'}},
};

const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// b such that n hulls at `spacing` cover `turns` turns from r0: θ_end = ln(r_end / r0) / b = 2π turns, r_end = r0 + S b / √(1 + b²) (bisection, monotone)
export function solveB(P) {
  const S = (P.n - 1) * P.spacing, th = 2 * Math.PI * P.turns, f = b => Math.log(1 + S * b / Math.sqrt(1 + b * b) / P.r0) / b - th;
  let lo = 1e-4, hi = 2; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return (lo + hi) / 2;
}
export function spiralLayout(P = FLEET.spiralF1) {
  if (typeof P === 'string') P = FLEET[P];
  const b = P.b ?? solveB(P), q = Math.sqrt(1 + b * b), R = rng(P.seed ?? 1), ships = [];
  for (let i = 0; i < P.n; i++) { const s = i * P.spacing, r = P.r0 + s * b / q, th = Math.log(r / P.r0) / b + (P.phase ?? 0);
    const x = P.at[0] + r * Math.cos(th), z = P.at[1] + r * Math.sin(th), tx = -(b * Math.cos(th) - Math.sin(th)), tz = -(b * Math.sin(th) + Math.cos(th));   // −d/dθ: inward
    ships.push({i, at: [x, z], yaw: Math.atan2(tx, tz) * 180 / Math.PI + ((R() - .5) * 2 * (P.yawJitter ?? 0)), r, theta: th, s}); }
  // ropes: `along` lines to the next hull on the spiral (bow quarters → its stern quarters) + `across` lines to the nearest hull on the next turn inward
  const ropes = [], L2 = P.L / 2, B2 = P.B / 2, w = P.freeboard * .9;
  for (let i = 0; i < P.n; i++) {
    if (i > 0) { const k = P.ropes.along; for (let j = 0; j < k; j++) { const v = k === 1 ? 0 : (j / (k - 1) * 2 - 1) * B2 * .8; ropes.push({a: i, b: i - 1, from: [L2 * .92, v, w], to: [-L2 * .92, v, w]}); } }
    const turnIn = ships[i].theta - 2 * Math.PI; let best = -1, bd = 1e9;
    for (let j = 0; j < i; j++) { const d = Math.abs(ships[j].theta - turnIn); if (d < bd) { bd = d; best = j; } }
    if (best >= 0 && bd < Math.PI / 6) for (let j = 0; j < P.ropes.across; j++) { const u = (j / Math.max(1, P.ropes.across - 1) - .5) * P.L * .55; ropes.push({a: i, b: best, from: [u, B2 * .9, w], to: [u, -B2 * .9, w], across: true}); }
  }
  // which side faces the inner turn: port (+v) if the centre lies to port of the bow
  for (const r of ropes) if (r.across) { const A = ships[r.a], c = [P.at[0] - A.at[0], P.at[1] - A.at[1]], y = A.yaw * Math.PI / 180, port = [Math.cos(y), -Math.sin(y)];
    if (c[0] * port[0] + c[1] * port[1] < 0) { r.from = [r.from[0], -r.from[1], r.from[2]]; r.to = [r.to[0], -r.to[1], r.to[2]]; } }
  const lanterns = ships.map(s => ({ship: s.i, at: P.lantern}));
  return {b, ships, ropes, lanterns, params: P};
}
// even-gap check (pure): arc length between consecutive hulls along the spiral (exact for the log spiral) and the closest hull-centre distance
export function spiralStats(Lay) {
  const S = Lay.ships, gaps = S.slice(1).map((s, i) => s.s - S[i].s); let minD = 1e9;
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) minD = Math.min(minD, Math.hypot(S[i].at[0] - S[j].at[0], S[i].at[1] - S[j].at[1]));
  const turns = (S[S.length - 1].theta - S[0].theta) / (2 * Math.PI), perShip = Array(S.length).fill(0); for (const r of Lay.ropes) { perShip[r.a]++; perShip[r.b]++; }
  return {n: S.length, turns: +turns.toFixed(3), gapMin: Math.min(...gaps), gapMax: Math.max(...gaps), minCentreDist: +minD.toFixed(2), ropesMin: Math.min(...perShip), rOuter: +S[S.length - 1].r.toFixed(1)};
}
