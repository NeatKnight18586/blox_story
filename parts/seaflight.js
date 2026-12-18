// parts/seaflight.js — SEA-ROPE CAMERA FLIGHTS (opt-in; mounted by parts/seawire.js when a spec carries `seaFlights`).
// One flight = ONE continuous chained move (Volze camera rules): a pose per row, each landing 0.10 s before the row's SYNC word, joined by a C1 time-parametrised
// Catmull-Rom (position + look-at) with the fov eased per segment. Everything is a pure function of t: a stop is stored as OFFSETS from its subject's world anchor
// (the anchor is re-evaluated at the frame time, so a hull-riding shot rides the hull), the sun azimuth is one number per flight, and nothing is carried between frames.
//   spec.seaFlights  [{id, t0, t1, join: 'cut' | 'whip' | 'chain', light: 'dusk' | 'night' | 'morning', fog?, sunOff?, stops: [{t, row, word, k, ...kind params}]}]
//   stop kinds (k):  town {az, el, r, off}            XW over the whole fleet (az from the hero's radial direction; r × the town radius)
//                    ship {who, az, el, d}            a hull (who = 'hero' | 'nb' | i; az from the hull's bow; d × its length)
//                    crew {who, az, el, d, up}        a stand-in's head (who = 'hero' | 'minnow' | 'km' | 'crew:k'); camera in front of the face at `az`
//                    deck {u, v, h, az, el, d}        a point on the hero deck (hull frame)
//                    knot {end: 'hero' | 'nb', az, el, d}  the tie's knot (parts/seawire.js 'tie' prop)
//                    horizon {az, el}                 from the hero's deck out to the fog wall (away from the town centre)
//                    water {who, az, d, h}            waterline of a hull (the rope into the water)
//                    clip {clip, n0, dur}             a fixture clip drawn whole (kraken motion / dive / whirl): the chain breaks here
//   size: 'XW' | 'CU' | 'ECU' → fov 62 / 34 / 26 and the framing share; the camera is pushed out until clearance ≥ SEAFLIGHT.clear studs (hulls, sails, crew, ropes) at every frame.
const D = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const SEAFLIGHT = {arrive: .10, clear: 2.0, fov: {XW: 62, CU: 34, ECU: 26}, whip: .25, sunOff: 38};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = a => Math.hypot(a[0], a[1], a[2]);

// ---- pure: C1 Catmull-Rom through (time, vec3) control points, uniform tangents in time (never stops, never overshoots a segment's time) ---------------------------------------
export function chain3(T, P, t) {   // T: ascending times, P: vec3 per time
  const n = T.length; if (n === 1 || t <= T[0]) return P[0].slice(); if (t >= T[n - 1]) return P[n - 1].slice();
  let i = 0; while (i < n - 2 && t > T[i + 1]) i++;
  const t0 = T[i], t1 = T[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u, p0 = P[i], p1 = P[i + 1];
  const m = (k, j) => { const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), dt = T[b] - T[a] || 1; return mul(sub(P[b], P[a]), .6 / dt); };   // tension: .6 of the Catmull-Rom tangent (no wide overshoot between far stops)   // finite-difference tangent (per second)
  const m0 = m(i), m1 = m(i + 1), a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, c = -2 * u3 + 3 * u2, d = u3 - u2;
  return [0, 1, 2].map(q => a * p0[q] + b * h * m0[q] + c * p1[q] + d * h * m1[q]);
}
export const chain1 = (T, V, t) => chain3(T, V.map(v => [v, 0, 0]), t)[0];
export const fovOf = size => SEAFLIGHT.fov[size] ?? 40;

export function createSeaFlight(T, SEA, FX, spec) {
  const C = FX.core, flights = (spec.seaFlights ?? []).map(f => ({...f, stops: f.stops.map(s => ({...s}))})), V3 = a => new T.Vector3(...a), cache = new Map();
  const heroDir = () => { const c = C.townC.c, h = C.hero.at; return Math.atan2(h[0] - c[0], h[1] - c[1]) / D; };   // compass of the hero's ship seen from the town centre
  const shipOf = who => who === 'hero' ? C.hero : who === 'nb' || who === 'minnow' ? C.nb : typeof who === 'number' ? C.ships[who] : C.hero;
  const crewOf = who => { if (who === 'hero') return {sh: C.hero, cr: C.hero.crew[0]}; if (who === 'minnow') return {sh: C.nb, cr: C.nb.crew[0]}; if (who === 'km') return {sh: C.hero, cr: C.hero.crew[4]};
    const m = /^crew:(\d+)(?::(hero|nb))?$/.exec(String(who)); if (m) { const sh = m[2] === 'nb' ? C.nb : C.hero; return {sh, cr: sh.crew[+m[1] % sh.crew.length]}; } return {sh: C.hero, cr: C.hero.crew[0]}; };
  const dirW = (sh, az, el) => { const v = new T.Vector3(Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(az * D) * Math.cos(el * D)); return v.transformDirection(sh.group.matrixWorld).toArray(); };   // hull-frame direction → world
  const world = (sh, x, y, z) => C.W(sh, x, y, z);
  // anchor of a stop at time t (world), pure: the hull poses for t are set first
  const anchor = (s, t) => { C.placeShips(t, {shadows: false});
    switch (s.k) {
      case 'town': return [C.townC.c[0] + (s.off?.[0] ?? 0) * C.townC.R, 0, C.townC.c[1] + (s.off?.[1] ?? 0) * C.townC.R];
      case 'ship': { const sh = shipOf(s.who); return world(sh, 0, sh.md.deckY + (s.up ?? 8), (s.z ?? 0) * sh.md.dims.overallL / 2); }
      case 'crew': { const {sh, cr} = crewOf(s.who); return world(sh, cr.x, cr.y + (s.up ?? 4.3), cr.z); }
      case 'deck': { const [x, z] = C.hL.xz(s.u ?? 0, s.v ?? 0); return world(C.hero, x, C.deckYAt(x, z) + (s.h ?? 2), z); }
      case 'knot': return SEA.tieAt ? SEA.tieAt(s.end ?? 'hero', s.f, t) : world(C.hero, 0, C.hL.deckY + 3, 0);
      case 'arm': case 'eye': { const at = FX.kraken.anchors[s.k === 'eye' ? (s.who ?? 'hero') : 'nb'](); return [at[0], C.st.heightAt(at[0], at[1], t) + (s.up ?? (s.k === 'eye' ? 6 : 16)), at[1]]; }   // the kraken's arm (the fixture's motion anchor, the neighbour's side) / its eye
      case 'fix': return s.p.slice();   // an absolute world point (the knots hang in open water east of the fleet)
      case 'horizon': return world(C.hero, 0, C.hL.deckY + (s.h ?? 6), 0);
      case 'water': { const sh = shipOf(s.who); return world(sh, (s.x ?? 1) * sh.md.dims.overallB * .5, 0, (s.z ?? 0) * sh.md.dims.overallL / 2); }
      default: return [0, 0, 0]; } };
  // the unit direction FROM the anchor TO the camera (world), by kind
  const viewDir = (s, anc, t) => { const az = s.az ?? 0, el = s.el ?? 12;
    switch (s.k) {
      case 'town': { const a = (heroDir() + az) * D; return [Math.sin(a) * Math.cos(el * D), Math.sin(el * D), Math.cos(a) * Math.cos(el * D)]; }
      case 'ship': case 'water': return dirW(shipOf(s.who), az, el);
      case 'crew': { const {sh, cr} = crewOf(s.who); return dirW(sh, cr.fig.rotation.y / D + az, el); }
      case 'deck': return dirW(C.hero, az, el);
      case 'arm': case 'eye': { const c = C.townC.c, a2 = (Math.atan2(c[0] - anc[0], c[1] - anc[2]) / D + az) * D; return [Math.sin(a2) * Math.cos(el * D), Math.sin(el * D), Math.cos(a2) * Math.cos(el * D)]; }   // from the subject toward the town (the fleet behind the kraken is the scale)
      case 'fix': { const a2 = az * D; return [Math.sin(a2) * Math.cos(el * D), Math.sin(el * D), Math.cos(a2) * Math.cos(el * D)]; }
      case 'knot': return dirW(s.end === 'nb' ? C.nb : C.hero, az, el);
      default: return [0, 1, 0]; } };
  const dist = (s, size) => { const d = s.d; if (d != null) { if (s.k === 'town') return d * C.townC.R; if (s.k === 'ship') return d * shipOf(s.who).md.dims.overallL; return d; }
    return size === 'XW' ? C.townC.R * 1.9 : size === 'CU' ? 6.5 : 3.4; };
  // ---- solve a stop once (cached): offsets of the camera and of its look-at from the anchor, at the stop's own time -------------------------------------------------------------
  // The camera is PICKED from candidates (rule F4: shots are chosen, never composed blind): requested az / el / distance first, then ±az, higher el, farther d. A candidate passes when the camera is
  // ≥ SEAFLIGHT.clear + .3 studs from everything and the sight line to the subject is free of solid parts (no crew, mast, sail in front of it); the cheapest passing candidate wins.
  const solidAt = p => C.clearance(p).solid;
  function solve(s) {
    if (s._r) return s._r; const t = s.t - SEAFLIGHT.arrive, a = anchor(s, t), size = s.size ?? 'CU', fov = s.fov ?? fovOf(size), d0 = dist(s, size), under = !!s.under;
    let best = null;
    if (s.k === 'horizon') { const c = C.townC.c, hp = C.hero.at, out = Math.atan2(hp[0] - c[0], hp[1] - c[1]) + (s.az ?? 0) * D; best = {p: a, tg: [a[0] + Math.sin(out) * 1500, a[1] + (s.el ?? 4) * 22, a[2] + Math.cos(out) * 1500]}; }
    else { const free = ['town', 'fix'].includes(s.k) || s.pick === false, dAz = free ? [0] : [0, 14, -14, 28, -28, 45, -45, 70, -70, 100, -100, 140, -140, 180], dEl = free ? [0] : [0, 8, 16], dK = free ? [1] : size === 'XW' ? [1, 1.25] : [1, 1.3, 1.7];
      for (const k of dK) for (const dz of dEl) for (const da of dAz) { const v = viewDir({...s, az: (s.az ?? 0) + da, el: (s.el ?? 12) + dz}, a, t), p = add(a, mul(v, d0 * k)); if (!under && p[1] < C.st.heightAt(p[0], p[2], t) + 2.8) continue;
        const cost = Math.abs(da) * .02 + dz * .02 + (k - 1) * .6; if (best && cost >= best.cost) continue;
        let ok = free || SEA.clearAt(p) >= SEAFLIGHT.clear + .3; if (ok && !free && s.k !== 'water') for (const u of [.18, .35, .55, .75]) if (solidAt(add(p, mul(sub(a, p), u))) < .45) { ok = false; break; }
        if (ok) best = {p, tg: add(a, [0, s.tgtUp ?? 0, 0]), cost}; }
      if (!best) { const v = viewDir(s, a, t); best = {p: add(a, mul(v, d0)), tg: add(a, [0, s.tgtUp ?? 0, 0]), cost: 9, fallback: true}; } }
    s._r = {off: sub(best.p, a), toff: sub(best.tg, a), fov, size, fallback: !!best.fallback}; return s._r; }
  const t0Eff = f => f.join === 'whip' ? f.t0 - SEAFLIGHT.whip : f.t0;
  const flightAt = t => { for (let i = flights.length - 1; i >= 0; i--) if (t >= t0Eff(flights[i]) - 1e-6) return flights[i]; return flights[0]; };
  // chained stops: a 'chain' flight continues from the previous flight's last stop; a 'whip' flight HOLDS that stop until SEAFLIGHT.whip s before its own start, then flies (the whip is that one fast segment); 'cut' starts fresh
  const chainStops = f => { const k = flights.indexOf(f), prev = flights[k - 1], last = prev && chainStops(prev).filter(s => s.k !== 'clip').slice(-1)[0];
    if (!last || f.join === 'cut' || !f.join) return f.stops; if (f.join === 'whip') return [{...last, t: t0Eff(f) + SEAFLIGHT.arrive, _r: last._r}, ...f.stops]; return [last, ...f.stops]; };
  SEA.flightList = flights;
  SEA.flightLight = t => { const f = flightAt(t); return {light: f.light ?? 'dusk', fog: f.fog ?? null, id: f.id}; };
  SEA.sunAz = t => { const f = flightAt(t), s0 = f.stops.find(q => q.k !== 'clip') ?? f.stops[0]; if (!s0) return 0; const r = solve(s0), a = anchor(s0, s0.t - SEAFLIGHT.arrive), p = add(a, r.off), hd = Math.atan2(a[0] - p[0], a[2] - p[2]) / D;
    return (hd + 180 + (f.sunOff ?? SEAFLIGHT.sunOff) + 720) % 360; };
  // the camera at t: {p, t, fov, size, row, clip?}
  SEA.flightCam = t => {
    const f = flightAt(t), stops = chainStops(f).filter(s => s.k !== 'clip'), cl = f.stops.find(s => s.k === 'clip' && t >= s.t0 && t < s.t0 + s.dur);
    if (cl) return {clip: cl.clip, n0: cl.n0 ?? 0, t0: cl.t0, row: cl.row};
    if (!stops.length) return null;
    const T0 = [], P = [], G = [], F = []; let prevT = -1e9;
    for (const s of stops) { const r = solve(s), tt = Math.max(prevT + .05, s.t - SEAFLIGHT.arrive); prevT = tt; const a = anchor(s, t); T0.push(tt); P.push(add(a, r.off)); G.push(add(a, r.toff)); F.push(r.fov); }
    const pos = chain3(T0, P, t), tgt = chain3(T0, G, t);
    let fov; { const n = T0.length; if (t <= T0[0]) fov = F[0]; else if (t >= T0[n - 1]) fov = F[n - 1]; else { let i = 0; while (i < n - 2 && t > T0[i + 1]) i++; const u = sm((t - T0[i]) / (T0[i + 1] - T0[i])), k0 = Math.tan(F[i] * D / 2), k1 = Math.tan(F[i + 1] * D / 2); fov = 2 * Math.atan(k0 + (k1 - k0) * u) / D; } }
    const row = f.stops.findLast(s => t >= s.t - SEAFLIGHT.arrive - .05)?.row ?? f.stops[0]?.row;
    return {p: pos, t: tgt, fov, row, id: f.id}; };
  // ---- clearance: push the camera out of anything closer than SEAFLIGHT.clear studs (hulls, sails, crew, ropes; C.clearance caps at 3.5). Pure in (p, t). -------------------------------------------
  SEA.clearAt = p => { const c = C.clearance(p); return Math.min(c.solid, c.thin); };
  SEA.fixClear = (p, t, under = false) => { let q = p.slice(), moved = 0; if (!under) { const y = C.st.heightAt(q[0], q[2], t) + 2.6; if (q[1] < y) { moved += y - q[1]; q[1] = y; } }   // never under the surface unless the flight is `under`
    let d = SEA.clearAt(q);
    for (let it = 0; it < 8 && d < SEAFLIGHT.clear; it++) { const g = [0, 0, 0], h = .6; for (let a = 0; a < 3; a++) { const u = q.slice(), v = q.slice(); u[a] += h; v[a] -= h; g[a] = SEA.clearAt(u) - SEA.clearAt(v); }
      let l = len(g); if (l < 1e-6) { g[1] = 1; l = 1; } const step = SEAFLIGHT.clear - d + .3; q = add(q, mul(g, step / l)); moved += step; if (!under) q[1] = Math.max(q[1], C.st.heightAt(q[0], q[2], t) + 2.6); d = SEA.clearAt(q); }
    return {p: q, clear: d, moved}; };
  SEA.flightStops = () => flights.flatMap(f => f.stops.map(s => ({...s, flight: f.id})));
  return SEA;
}
