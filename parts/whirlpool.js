// parts/whirlpool.js — SEA-2 WHIRLPOOL = a PRESET on the ocean's funnel + swirl hooks (no new kit; NEXT.md WHIRLPOOL PLAN, picture lock F11). Pure (no three).
//   · funnel = a free-vortex dip inside heightAt (ocean `funnel {shape: 'vortex', core}`; the funnel as an arbitrary height displacement of the ocean, as in Levi
//     Murray's Godot "Charybdis" ocean), so ships float, tilt and circle on the REAL surface (ocean floatPose).
//   · foam arms = polar-coordinate swirl (the Hearthstone whirlpool technique) in the ocean shader (ocFunnelS.z); their turn = the spin angle ω ∫ open dt:
//     STATELESS, a pure function of t (any frame renders alone, in any shard).
//   · it spins the SAME way as the fleet spiral: parts/shipkit.js petalShip lays the arms out with θ growing from +x toward +z, the ocean swirl turns that way too.
//   · opens progressively over `open.dur` s; spray at the rim; ropes go taut one by one toward the centre + the water darkens from the middle out (the warning);
//     a faint amber kraken-eye glow deep in the funnel carries the colour, the water stays muted.
export const WHIRL = {
  dir: 1,                                  // +1 = the fleet spiral's sense (θ from +x toward +z, seen from above)
  radius: 440, depth: 140, core: .126, pow: 1.6,   // studs; SEA-2b 'bowl' funnel: depth · (1 - u)^pow, u = (√(r² + c²) - c) / (R - c), c = core · R (round bottom, ~15–20° walls at .65–.85 R)
  open: {t0: 1.2, dur: 4},                 // the funnel deepens 0 → 1 over ~4 s (smootherstep)
  spin: {omega: .3, ref: .25},             // rad/s at r = 0 is omega · (1 + c / (ref · R)); flow speed rises toward the centre: ω(r) = omega (ref R + c) / (r + ref R)
  inward: .05,                             // fraction of the radius a ship drifts in per radian of turn
  swirl: {strength: .9, radius: 260},      // the ocean's turning-water warp at full open
  arms: .9,                                // foam-arm strength at full open
  warn: {ropes: {t0: 0, step: .06, dur: .45, k: .92}, dark: {t0: 0, dur: 2.6, k: .32}},   // ropes inner → outer go taut; dark front reaches the radius at t0 + dur
  glow: {color: [1, .52, .09], k: 1},      // linear rgb × k × open (the eye deep in the core; the shader gives it HDR so it reads as an amber light)
  deepDark: .88,                           // the water darkens with the funnel depth (× open): 1 - deepDark · (h / depth)^.6
  spray: {from: .3, n: 2200, life: 1.5, speed: 20, band: [.45, .8]},   // rim spray once open ≥ from, born on the funnel wall between these fractions of the radius
  splash: {from: .3, every: .18, n: 40},
  rideMargin: .4,                          // studs: hulls ride this far above the funnel fit (covers the ship kit's bob, bobAt heave .18 + pitch / roll)
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smoother = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const openAt = (P, t) => smoother((t - P.open.t0) / P.open.dur);
// ∫0..t open(τ) dτ — closed form of the smootherstep integral (pure, exact)
export function openInt(P, t) { const d = P.open.dur, x = clamp((t - P.open.t0) / d); const I = x ** 6 - 3 * x ** 5 + 2.5 * x ** 4; return d * I + Math.max(0, t - P.open.t0 - d); }
export const core = P => P.core * P.radius;
export const omegaAt = (P, r) => P.spin.omega * (P.spin.ref * P.radius + core(P)) / (r + P.spin.ref * P.radius);
// the spin angle the shader turns the arms by (its own ω(r) profile ∝ (.25 R + c) / (r + .25 R)) = omega ∫ open
export const spinAngle = (P, t) => P.dir * P.spin.omega * openInt(P, t);
// everything the ocean needs at t: funnel + swirl + look (arms / glow / dark front / spin)
export function whirlAt(P, at, t) { const o = openAt(P, t), W = P.warn.dark, df = smooth((t - W.t0) / W.dur);
  return {open: o, funnel: {at, radius: P.radius, depth: P.depth * o, shape: 'bowl', core: core(P), pow: P.pow},
    swirl: o > 0 ? {at, strength: P.swirl.strength * o, radius: P.swirl.radius, t0: 0} : null,
    look: {arms: P.arms * smooth(o * 1.6), glow: P.glow.color.map(c => c * P.glow.k * smooth(o * 1.5)), deepDark: P.deepDark * o, dark: {front: P.radius * df, k: W.k * Math.min(1, df * 3)}, spin: spinAngle(P, t)}}; }
// a ship of the layout {at, yaw} circling the centre at t: turned by dir · ω(r0) ∫ open about the centre (the yaw turns with it), drifting in slowly
export function orbit(P, at, ship, t) { const dx = ship.at[0] - at[0], dz = ship.at[1] - at[1], r0 = Math.hypot(dx, dz), a0 = Math.atan2(dz, dx), A = openInt(P, t);
  const da = P.dir * omegaAt(P, r0) * A, r = r0 * Math.max(.5, 1 - P.inward * Math.abs(da)), a = a0 + da;
  return {at: [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r], yaw: ship.yaw - da * 180 / Math.PI, turn: da, r}; }
// rope tension 0..1 (the warning): ropes ranked by their mid radius, inner first, each going taut over warn.ropes.dur s
export function ropeTaut(P, rank, t) { const R = P.warn.ropes; return smooth((t - R.t0 - rank * R.step) / R.dur) * R.k; }
// rim spray (stateless particles): each spawns at the rim on the turning water, is thrown up + along the flow, falls under G; alpha fades with age
export function rimSpray(P, at, t, heightAt, G = 35) { const S = P.spray, o = openAt(P, t), pos = [], alpha = []; if (o < S.from) return {pos, alpha};
  const spin = spinAngle(P, t);
  for (let i = 0; i < S.n; i++) { const ph = hash(i) * S.life, age = ((t - ph) % S.life + S.life) % S.life, born = t - age; if (openAt(P, born) < S.from) continue;
    const rr = P.radius * (S.band[0] + (S.band[1] - S.band[0]) * hash(i + 7)), a = hash(i + 3) * 2 * Math.PI + spinAngle(P, born), x0 = at[0] + Math.cos(a) * rr, z0 = at[1] + Math.sin(a) * rr, y0 = heightAt(x0, z0, born);
    const v = S.speed * (.5 + .7 * hash(i + 11)) * openAt(P, born), tx = -Math.sin(a) * P.dir, tz = Math.cos(a) * P.dir, up = v * (.7 + .5 * hash(i + 13));
    pos.push(x0 + (tx * v * .8 + Math.cos(a) * v * .15) * age, y0 + up * age - .5 * G * age * age, z0 + (tz * v * .8 + Math.sin(a) * v * .15) * age);
    alpha.push((1 - age / S.life) * smooth(age / .08) * (.6 + .4 * hash(i + 17))); }
  void spin; return {pos, alpha}; }
// rim splashes for ocean.splash (stateless: the same list for any t ≥ their t0)
export function rimSplashes(P, at, t) { const S = P.splash, out = []; for (let k = 0; k < S.n; k++) { const t0 = P.open.t0 + P.open.dur * S.from + k * S.every; if (t0 > t) break;
    const a = hash(k + 41) * 2 * Math.PI + spinAngle(P, t0), rr = P.radius * (.4 + .42 * hash(k + 43)); out.push({x: at[0] + Math.cos(a) * rr, z: at[1] + Math.sin(a) * rr, strength: .6 + .8 * hash(k + 47), t0}); }
  return out; }
// the shader's arm field (same formula as ocean.js, without the break-up texture): for the stateless + direction tests
export function armsAt(P, at, x, z, t) { const dx = x - at[0], dz = z - at[1], r = Math.hypot(dx, dz), c = core(P), R = P.radius, lr = Math.log(1 + r / c), an = Math.atan2(dz, dx) - spinAngle(P, t) * (.25 * R + c) / (r + .25 * R);
  return Math.pow(.5 + .5 * Math.sin(4 * (an - 1.15 * lr)), 3) * smooth((r - c * .35) / (c * .95)) * (1 - smooth((r - .55 * R) / (.4 * R))); }
