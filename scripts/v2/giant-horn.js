// scripts/v2/giant-horn.js — PURE ram-horn curve for the Sunset Giant (Caprinae: argali / bighorn). No three import: node tests + the page.
// A horn is a tapered tube along a planar spiral (the curl, in the head's side plane y-z) that flares outward in x.
// The curl is built from its TANGENT: heading psi starts at psi0 (deg; 0 = forward +z, 90 = up) and turns up -> back -> down -> forward,
// `turns` full rotations of the tangent in total, curvature tightening toward the tip (gain g). The whole curve is scaled so the curl's
// outer diameter (curve +- tube radius, in y-z) = dia, and flared so 2 x max(x + r) = width (head + both horns). Sizes in S, HEAD-LOCAL
// (origin = head.c, +z toward camera C, +x screen right; the authored horn is the +x one, the other is its mirror).
//   spec = {turns, psi0, g, dia, width, root: [x, y, z], r0, rTip, rings, ringH, flare, tipFlare}
// Owner 2026-12-10: turns 0.8 (supersedes the 1.1–1.3 of the brief: a horn that rises from the brow and sweeps back points forward
// beside the cheek after ~0.8 turn), tip pointing forward with a slight outward flare.
export function hornCurve(h, n = 260) {
  const turns = h.turns ?? .8, psi0 = (h.psi0 ?? 90) * Math.PI / 180, g = h.g ?? 1.2, r0 = h.r0 ?? .025, rT = h.rTip ?? .011;
  const rad = u => { let r = rT + (r0 - rT) * Math.pow(1 - u, .9); const R = h.rings ?? 14, uEnd = .88;
    if (u < uEnd && R) { const b = Math.max(0, Math.cos(2 * Math.PI * R * u / uEnd)); r *= 1 + (h.ringH ?? .07) * Math.pow(b, 6); } return r; };
  const plane = L => { const Th = turns * 2 * Math.PI, k0 = Th / (L * (1 + g / 2)), pts = []; let z = 0, y = 0, psi = psi0;
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push([z, y, psi, u]); const ds = L / n; psi += k0 * (1 + g * u) * ds; z += Math.cos(psi) * ds; y += Math.sin(psi) * ds; } return pts; };
  const extent = pts => { let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (const [z, y, , u] of pts) { const r = rad(u); lo = [Math.min(lo[0], z - r), Math.min(lo[1], y - r)]; hi = [Math.max(hi[0], z + r), Math.max(hi[1], y + r)]; } return Math.max(hi[0] - lo[0], hi[1] - lo[1]); };
  let a = .05, b = 2; for (let it = 0; it < 50; it++) { const m = (a + b) / 2; if (extent(plane(m)) > (h.dia ?? .16)) b = m; else a = m; }
  const L = (a + b) / 2, pl = plane(L), root = h.root ?? [.075, .02, .05], fl = h.flare ?? 2;
  const tf = h.tipFlare ?? .05, xs = u => (1 - Math.pow(1 - u, fl)) * (1 - tf) + tf * Math.pow(Math.max(0, (u - .8) / .2), 2);   // ease-out flare + a slight outward kick at the tip
  let xMax = .2;
  const widthAt = xm => 2 * Math.max(...pl.map(([, , , u]) => root[0] + (xm - root[0]) * xs(u) + rad(u)));
  let lo = root[0], hi = 1; for (let it = 0; it < 50; it++) { const m = (lo + hi) / 2; if (widthAt(m) > (h.width ?? .55)) hi = m; else lo = m; } xMax = (lo + hi) / 2;
  return {L: +L.toFixed(4), pts: pl.map(([z, y, , u]) => ({p: [root[0] + (xMax - root[0]) * xs(u), root[1] + y, root[2] + z], r: rad(u), u}))};
}

// guards on the curve (head-local, before any head rotation)
// h.target (opt-in, owner SURFACE brief): {dia, root, notUp} replaces the default targets (curl 0.16, root 0.05, top 0.14); width is then
// reported only (it follows from the thicker tube), ring count + tip + sweep guards unchanged
export function hornGuards(h, c = hornCurve(h)) {
  const TG = {dia: .16, root: .05, notUp: .14, ...(h.target ?? {})}, tol = h.target ? {dia: .02, root: .01} : {dia: .02, root: .006};
  const P = c.pts, n = P.length; let wind = 0;
  const ang = []; for (let i = 1; i < n; i++) ang.push(Math.atan2(P[i].p[1] - P[i - 1].p[1], P[i].p[2] - P[i - 1].p[2]));
  for (let i = 1; i < ang.length; i++) { let d = ang[i] - ang[i - 1]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; wind += d; }
  let zl = Infinity, zh = -Infinity, yl = Infinity, yh = -Infinity, wx = 0;
  for (const q of P) { zl = Math.min(zl, q.p[2] - q.r); zh = Math.max(zh, q.p[2] + q.r); yl = Math.min(yl, q.p[1] - q.r); yh = Math.max(yh, q.p[1] + q.r); wx = Math.max(wx, q.p[0] + q.r); }
  const t = P[n - 1].p.map((v, k) => v - P[n - 6].p[k]), tl = Math.hypot(...t), tip = t.map(v => +(v / tl).toFixed(2));
  // rings = raised bands: local maxima of r(u) above the smooth taper
  let rings = 0; for (let i = 1; i < n - 1; i++) if (P[i].r > P[i - 1].r && P[i].r >= P[i + 1].r && P[i].u < .9) rings++;
  const turns = +(wind / (2 * Math.PI)).toFixed(2), dia = +Math.max(zh - zl, yh - yl).toFixed(3), width = +(2 * wx).toFixed(3);
  const g = {
    turns: [turns, Math.abs(turns - .8) <= .05, 'superseded by owner (0.8): brief said 1.1–1.3 turns (tangent winding in the side plane)', 'superseded'],
    curlDia: [dia, Math.abs(dia - TG.dia) <= tol.dia, `outer diameter ≈ ${TG.dia} S`],
    width: [width, h.target ? true : Math.abs(width - .55) <= .03, h.target ? 'head + horns width (reported)' : 'head + horns ≈ 0.55 S'],
    rootDia: [+(2 * P[0].r).toFixed(3), Math.abs(2 * P[0].r - TG.root) <= tol.root, `root ≈ ${TG.root} S`],
    rings: [rings, rings >= 12 && rings <= 16, '12–16 growth rings'],
    tipForward: [tip, tip[2] > Math.abs(tip[1]) && tip[2] > Math.abs(tip[0]), 'tip points forward (+z dominant)'],
    sweepsBack: [+(Math.min(...P.map(q => q.p[2]))).toFixed(3), Math.min(...P.map(q => q.p[2])) < P[0].p[2] - .08, 'curl passes behind the root (sweeps back)'],
    notUp: [+(yh).toFixed(3), yh <= TG.notUp, `horn top ≤ ${TG.notUp} S above head centre (never points up)`],
  };
  return {guards: g, pass: Object.values(g).every(x => x[1])};
}
