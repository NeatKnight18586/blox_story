// parts/beanstalk.js — RIG-1 BEANSTALK KIT (opt-in; nothing loads it unless asked). "THE LAST FLOOR": one colossal bean stalk from the Roots to the Last Floor.
// ONE CODE PATH (LESSONS 7): the stalk IS the kraken arm chain (parts/kraken.js armSpec / radiusAt / fkJoints / helixJoints / spine / surfaceAt on the rig bones of
// parts/kraken-arm.json, "Octopus rig" by Dirk.z, CC-BY-4.0, credited in docs/LIBRARY.md) stood upright at stalk scale. Nothing of the kraken's look is reused:
// no suckers, no eye, no skin, no water. kraken.js is imported, never changed.
//   · shape: 17 rig bones × STALK.scale.sub joints, L = lengthK × deckL studs, base radius = beam / 2, one gentle continuous taper (kraken cone mode, tipR floor),
//     a round cross-section (the rig ring clamped to STALK.scale.round) + shallow lengthwise fibre ridges (render part);
//   · surface: Poly Haven CC0 bark (assets/realism.json slot `stalk_bark`, scripts/v2/fetch-assets.py) tinted green-brown (STALK.bark.tint), look5 PBR;
//   · leaves: one big leaf per cloud tier (a platform just under the tier) + the FIRST LEAF near the ground + small leaves between (phyllotaxis 137.5°), on the surface;
//   · vine: a thin second vine spirals the stalk = kraken helixJoints in the stalk's rest frame, mapped onto the posed stalk (it rides the lean / bend);
//   · cloud tiers: five discs (Mist, Rain, White, Gold, Last Floor) centred on the chain at their arc s, normal = the chain tangent there → they tilt with the lean;
//   · motion: presets as DATA (STALK.motion: still, lean, sway (wind), bend (load at the top), straighten) blended by a timeline, pure in t (LESSONS 10).
// Pure part (Node-testable): STALK, stalkSpec, vineSpec, stalkParams, stalkJoints, stalkStill, stalkSpine, tierFrames, leafLayout, leafPlace, vineRest, vinePoints, tipOffset.
// Render part (three): createStalk(T, {arm, patch, bark}) → {group, spec, set(J) → {F, tiers, leaves, vine}, materials}.
import * as cloudVol from './cloudvol.js';
import {armSpec, radiusAt, profileAt, fkJoints, helixJoints, spine, surfaceAt, EASE} from './kraken.js';

export const STALK = {
  // L = 12 × 100 = 1200 studs (the hero R6 ≈ 5 studs: ~230 hero heights), base Ø 48 studs, gentle taper (≈ .5 × the base radius under the Last Floor), never below tipR.
  // Scale set by the cloud giant (~300 studs, palm ≥ 6 × the kid): his arms must close round the stalk under the Last Floor (row 37), so the top stays ≥ Ø 20.
  scale: {deckL: 100, lengthK: 12, beam: 48, sub: 4, cone: .28, tipR: 6, tipFrom: .7, round: [.97, 1.03]},
  mesh: {rings: 480, seg: 96, ridges: 11, ridgeK: .035, uvAround: 4},
  bark: {slot: 'stalk_bark', tint: '#9aa877', roughness: .92, normalScale: 1.1, envMapIntensity: 1},   // green-brown: the CC0 bark albedo × a moss-green multiply (material colour, no grade)
  // five cloud tiers ringing the stalk (names = the story's clouds; colour read only from tint, no labels)
  tiers: [
    {name: 'mist',  s: .20, r: 130, tint: '#c3c8cc'},
    {name: 'rain',  s: .38, r: 150, tint: '#a9b3bd'},
    {name: 'white', s: .56, r: 160, tint: '#f4f4f2'},
    {name: 'gold',  s: .74, r: 150, tint: '#f1dcaa'},
    {name: 'last',  s: .92, r: 120, tint: '#fbfbfa'},
  ],
  cloud: {layers: 3, thick: 8, puffs: 90, puffR: [5, 11], opacity: .92},
  // HOOK-WORLD-2 DECKS (opt-in `createStalk(T, {clouds: 'decks'})`, parts/cloudvol.js deckTier; owner scale rule 4): per tier a WIDE THIN deck: a = half-width to each
  // side, front / back = reach from the axis toward / away from the deck axis (setDeckAxis: this world turns `back` away from the Roots' ladder-wide side), each
  // higher deck smaller; clear sky between the tiers from the ladder wide (front kept short so a lower deck's near rim stays under the next deck's far rim).
  decks: {mist: {a: 760, front: 165, back: 470, H: 36}, rain: {a: 640, front: 150, back: 420, H: 32}, white: {a: 540, front: 130, back: 300, H: 30}, gold: {a: 440, front: 115, back: 250, H: 28}, last: {a: 340, front: 95, back: 200, H: 26}},
  // RIG-3 SOFT CLOUD TIERS (opt-in `createStalk(T, {clouds: 'soft'})`, default with the tangle): each tier = layered soft billboards (fbm puff alpha, lit top / shaded
  // bottom baked in the sprite, + a per-puff sun term from the ONE sun: sun side bright, far side cool grey), normals = world up so the deck RECEIVES the sun's
  // shadows (the giant's shadow), never casts; turned to the camera + sorted back to front each frame (`updateClouds(camera, sunDir)`). Ring from just outside the
  // bundle to rK × the tier r; still rides the spine joint at the tier's arc s (tilts with the lean).
  // + DECKS: 2 stacked horizontal sheets (fbm wisps with holes, faded at the rim) under the puffs, so a tier reads as one soft cloud LAYER (and catches a shadow).
  softCloud: {rK: 2.3, puffs: 110, size: [70, 150], thick: 34, layers: [-.25, .3, .75], lit: '#ffffff', shade: '#a9b3c0', ambient: .6, opacity: .85, tex: 256, tintK: .6,
    decks: [{y: -.45, rK: 1.05, seed: 3, cover: .34, opacity: .9}, {y: .1, rK: .92, seed: 9, cover: .42, opacity: .75}], deckTex: 512},
  leaves: {bigLen: 40, smallLen: [9, 16], perGap: 7, firstS: .005, below: .012, golden: 137.508, colour: '#4d6a2c', vein: '#6f8a43', back: '#5e7a3a', roughness: .6},
  // BEANSTALK v2 (owner 2026-12-09, opt-in `createStalk(T, {braid: true})`): a BRAIDED stalk = 8–14 stems twisted round ONE hidden spine (the chain above). Each stem is a
  // kraken-arm sweep on helixJoints round the spine axis with its own radius r, ring distance rho (× the local bundle radius), phase (deg), twist (turns over the
  // stalk; sign = handedness) and taper (cone exponent). `peel`: a thin stem leaves the bundle between s0 and s1 (out × bundle radius) and rejoins. Dark crevices:
  // a near-black core tube (core × bundle radius) fills the gaps between the stems. Bark UVs at stem scale (tile studs per texture repeat, square texels).
  braid: {
    stems: [
      {rho: 0.71, r: 0.29, phase: 0,   turns: 5.6, taper: .18}, {rho: 0.73, r: 0.25, phase: 47,  turns: 5.75, taper: .25}, {rho: 0.70, r: 0.28, phase: 90,  turns: 5.5, taper: .2},
      {rho: 0.74, r: 0.24, phase: 136, turns: 5.8, taper: .3},  {rho: 0.71, r: 0.29, phase: 180, turns: 5.6, taper: .16}, {rho: 0.73, r: 0.25, phase: 226, turns: 5.7, taper: .28},
      {rho: 0.70, r: 0.27, phase: 270, turns: 5.5, taper: .22}, {rho: 0.74, r: 0.23, phase: 314, turns: 5.8, taper: .34},
      {rho: .27, r: .22, phase: 30,  turns: 5.6, taper: .2},  {rho: .27, r: .21, phase: 150, turns: 5.6, taper: .2},  {rho: .27, r: .22, phase: 270, turns: 5.6, taper: .2},   // inner ring
      {rho: .98, r: .12, phase: 20,  turns: -2.2, taper: .35, peel: {s0: .07, s1: .16, out: .9}},   // thin stems on the outside, the other hand: they cross the braid
      {rho: .98, r: .10, phase: 150, turns: -2.8, taper: .4, peel: {s0: .27, s1: .33, out: .7}},
      {rho: .97, r: .11, phase: 255, turns: 3.4,  taper: .3, peel: {s0: .45, s1: .52, out: .8}},
    ],
    core: .52, coreTint: '#2b2a1d', tint: '#9aa877', thinTint: '#8a9a66', stopS: .965, flare: {k: .5, s: .03}, y0: -6,
    sub: 16, lengthK: 17, lump: [.06, .035], mesh: {seg: 26, step: 3}, tile: 13,
    tendril: {len: .9, r: .35, curl: 1.6, seg: 18, side: 7},   // small leaves sit on curly tendrils (len × leaf length)
  },
  // BEANSTALK v3 (owner 2026-12-09 "exactly like my picture", opt-in `createStalk(T, {tangle: true})`): a NATURAL, IRREGULAR TANGLE, not a braid. Real-plant
  // references (no film frame): strangler fig, wisteria trunks, banyan aerial roots. The hidden SPINE is the same kraken chain (lean / sway / bend / straighten act on it
  // only; every stem is stored in the spine's own frame, so it follows); the bundle is COLOSSAL (base Ø ≈ 210 studs flaring to ≈ 330 at the roots, ≈ 70 under the Last
  // Floor; houses at its foot look small). Seeded and pure (farm shards match): `seed` → the same tangle everywhere.
  //   stems: big / med / thin counts (thickness × the bundle radius R(s)); each wanders (angle + radius noise, not a helix), some LOOP out and back in, some SPLIT from a
  //   parent and MERGE into another, thin ones KNOT (wrap a few turns round a thick host); `hang` aerial roots drop loose from the bundle (banyan), `dangle` = small vines.
  tangle: {
    seed: 7, scale: {beam: 210, cone: .42, tipR: 11, round: [1, 1]}, core: .42, coreTint: '#1f1c14', tint: '#8d9a6c', thinTint: '#7f8f5c', moss: '#5f7d32', dark: .16,
    stems: {big: 3, med: 8, thin: 6}, r: {big: [.36, .46], med: [.17, .25], thin: [.07, .11]}, rho: {big: [.42, .62], med: [.6, .92], thin: [.85, 1.12]},
    wander: {turns: [-.9, .9], amp: [.35, .9], rhoAmp: .16, freq: [2, 7]}, loops: 5, loop: {out: [.35, .8], len: [.03, .08]},
    splits: 3, merges: 3, blend: .045, knots: 4, knot: {turns: [1.6, 2.8], len: [.04, .08]},
    hang: 6, hangLen: [.05, .14], dangle: 12, dangleLen: [.02, .06], flare: {k: .55, s: .06, r: .35},
    stopS: .975, margin: .04, samples: 520, mesh: {seg: 22}, gnarl: [.1, .05], tile: 26,
    tendril: {len: .9, r: .35, curl: 1.6, seg: 18, side: 7}, leafK: 1.7, leafOut: .18,
  },
  vine: {lengthK: 19, beam: 4.5, cone: .3, tipR: .8, sub: 16, pitchK: 40, stopS: .955, gap: .55},   // vine radius × gap = how far its axis sits outside the bark
  // FK parameter poses (kraken fkJoints vocabulary): lean (deg from vertical toward yaw), curl (total bend deg toward the top, weights (i+1)^bias), twist, sway (deg,
  // travelling wave per bone; the stalk has 68 bones so a tenth of a degree is a visible wind), swayHz. out = 1 always: the whole stalk stands above the ground.
  motion: {
    rest:       {to: {lean: 0, curl: 0, bias: 2, twist: 0, sway: 0, swayHz: .12}},
    still:      {dur: 1, ease: 'inOut', to: {lean: 0, curl: 0, sway: 0}},
    lean:       {dur: 3, ease: 'inOut', to: {lean: 4, sway: .03}},                // the year's lean: pose {lean: deg} (C1 birthday photos: 2°, 4°, 7° …)
    sway:       {dur: 2, ease: 'inOut', to: {sway: .05, swayHz: .1}},           // wind; a climbing day = a bigger sway (C3)
    bend:       {dur: 2.5, ease: 'inOut', to: {curl: 24, bias: 3.4, sway: .05}},  // load at the top (Crest's palace, the crisis): the top bows over
    straighten: {dur: 4, ease: 'out', to: {lean: 0, curl: 0, sway: .02}},         // the payoff: back to straight
  },
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, f) => a + (b - a) * f;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- specs (pure): the kraken armSpec at stalk / vine scale
export const stalkSpec = (arm, o = {}) => armSpec(arm, {...STALK.scale, ...o});
export const vineSpec = (arm, o = {}) => { const V = {...STALK.vine, ...o}; return armSpec(arm, {deckL: 100, lengthK: V.lengthK, beam: V.beam, cone: V.cone, tipR: V.tipR, sub: V.sub, tipFrom: .7, round: [1, 1]}); };

// ---- timeline (pure): seq = [{preset, t0, dur?, pose?}] → the FK parameters at t. Each segment eases from the previous segment's end pose to its own.
const paramsOf = seg => ({...STALK.motion.rest.to, ...(STALK.motion[seg.preset]?.to ?? {}), ...(seg.pose ?? {})});
export function stalkParams(seq, t) {
  if (!seq?.length) return {...STALK.motion.rest.to};
  for (const s of seq) if (!STALK.motion[s.preset]) throw new Error('beanstalk: unknown motion preset ' + s.preset);
  let k = 0; while (k + 1 < seq.length && t >= seq[k + 1].t0) k++;
  const seg = seq[k], M = STALK.motion[seg.preset], to = paramsOf(seg); if (k === 0 && t >= seg.t0) return to;
  if (t < seg.t0) return paramsOf({preset: 'rest'});   // before the first segment: rest
  const from = paramsOf(seq[k - 1]), u = clamp((t - seg.t0) / (seg.dur ?? M.dur ?? 1)), e = (EASE[seg.ease ?? M.ease] ?? EASE.inOut)(u), p = {};
  for (const key of Object.keys(to)) p[key] = lerp(from[key] ?? to[key], to[key], e);
  return p;
}
// the joints at t: kraken fkJoints with out = 1 (the base on the ground at y = ground, the whole chain above it)
export function stalkJoints(spec, seq, t, {anchor = [0, 0], yaw = 0, ground = 0} = {}) { return fkJoints(spec, {...stalkParams(seq, t), out: 1}, {anchor, yaw, wl: ground, t}); }
// a still pose as a one-segment sequence (look-dev, birthday photos): stalkStill({lean: 4})
export const stalkStill = (pose = {}) => [{preset: 'still', t0: -1e6, pose}];

// ---- the swept spine (pure): kraken spine(spec, J) = the centre line (centripetal Catmull-Rom through the joints) + radius per ring. The stalk has no underside,
// so its ring frames are re-derived by parallel transport from world +x (kraken's curvature-following normal is undefined on a perfectly straight chain, and would
// turn the bark and the vine whenever the lean changes): the same bark / leaf / vine angle θ sits at the same place at lean 0, 4 and 8°.
export function stalkSpine(spec, J, rings = STALK.mesh.rings) {
  const F = spine(spec, J, rings); let n = null;
  for (const f of F) { const t = f.t, ref = n ?? (Math.abs(t[0]) > .9 ? [0, 0, 1] : [1, 0, 0]); n = nrm(sub(ref, mul(t, dot(ref, t)))); f.n = n; f.b = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]]; }
  return F;
}
// ---- frames on the swept spine F (stalkSpine) at arc fraction s (pure)
function frameAt(F, s) { const x = clamp(s) * (F.length - 1), i = Math.min(F.length - 2, Math.floor(x)), f = x - i, A = F[i], B = F[i + 1];
  return {c: add(A.c, mul(sub(B.c, A.c), f)), t: nrm(add(mul(A.t, 1 - f), mul(B.t, f))), n: nrm(add(mul(A.n, 1 - f), mul(B.n, f))), r: lerp(A.r, B.r, f), s}; }
// the cloud tiers: centre on the chain, normal = the chain tangent (they tilt with the lean); tiltDeg = the angle from level
export function tierFrames(F, tiers = STALK.tiers) { return tiers.map(T0 => { const f = frameAt(F, T0.s); return {...T0, c: f.c, normal: f.t, rStalk: f.r, tiltDeg: Math.acos(clamp(f.t[1], -1, 1)) * 180 / Math.PI}; }); }

// ---- leaves (pure): layout in (s, θ, size); placement on the posed surface
export function leafLayout(spec, tiers = STALK.tiers, o = STALK.leaves) {
  const out = [], G = o.golden * Math.PI / 180; let th = .4, k = 0;
  const big = s => { out.push({s, th, len: o.bigLen, big: true, k: k++}); th += G; };
  big(o.firstS);   // the FIRST LEAF: barely off the ground (row 2)
  const ss = [o.firstS, ...tiers.map(q => q.s - o.below)];
  for (let i = 0; i < tiers.length; i++) {
    const a = ss[i], b = ss[i + 1];
    for (let j = 1; j <= o.perGap; j++) { const s = a + (b - a) * j / (o.perGap + 1), r = radiusAt(spec, s) / spec.R0, f = ((k * 7919) % 97) / 97;   // deterministic size jitter
      out.push({s, th, len: lerp(o.smallLen[0], o.smallLen[1], f) * (.7 + .3 * r), big: false, k: k++}); th += G; }
    big(b);   // one big leaf per tier, just under the cloud
  }
  return out;
}
// attach point on the bark (kraken surfaceAt), the blade direction (radial out, lifted 18°) and the stalk tangent there
export function leafPlace(spec, F, L) {
  const p = surfaceAt(spec, F, L.s, L.th, 0), f = frameAt(F, L.s), radial = nrm(sub(sub(p, f.c), mul(f.t, dot(sub(p, f.c), f.t)))), lift = 18 * Math.PI / 180;
  return {p, out: nrm(add(mul(radial, Math.cos(lift)), mul(f.t, Math.sin(lift)))), up: f.t, radial, len: L.len, big: L.big, s: L.s};
}

// ---- the vine (pure): kraken helixJoints round the stalk axis in the REST frame (straight, vertical, axis at the origin), then mapped onto the posed spine:
// a rest point (x, y, z) → arc s = y / L, angle θ round the axis → the posed bark at (s, θ) + the vine's own radius × gap (it rides the lean and the bend).
export function vineRest(spec, vspec, o = STALK.vine) {
  const {helix} = helixJoints(vspec, {at: [0, 0], y0: 0, r: spec.R0, from: [1, 0], dir: 1}, {startS: 0, pitchK: o.pitchK, squeeze: 0});
  return helix.map(([x, y, z]) => ({s: y / spec.L, th: Math.atan2(z, x)})).filter(q => q.s <= o.stopS);
}
export function vinePoints(spec, vspec, F, rest, o = STALK.vine) {
  return rest.map((q, i) => { const vr = radiusAt(vspec, i / Math.max(1, rest.length - 1)); return {p: surfaceAt(spec, F, q.s, q.th, vr * o.gap), r: vr, s: q.s}; });
}
// the top's horizontal offset from the base (studs) — the lean you read on screen
export function tipOffset(J) { const a = J[0], b = J[J.length - 1]; return Math.hypot(b[0] - a[0], b[2] - a[2]); }

// ---- BRAID (pure, BEANSTALK v2): the stems round the hidden spine -----------------------------------------------------------------------------------------------
const sm = x => x * x * (3 - 2 * x), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// each stem: its own kraken armSpec (length lengthK × 100 studs, base Ø = 2 r × the spine's R0, its own cone taper) + the helix pitchK that gives `turns` over the stalk
export function braidStems(arm, spec, o = STALK.braid) {
  return o.stems.map((st, i) => { const beam = 2 * st.r * spec.R0, sspec = armSpec(arm, {deckL: 100, lengthK: o.lengthK, beam, cone: st.taper, tipR: beam * .12, sub: o.sub, tipFrom: .7, round: [1, 1]});
    let rbar = 0; for (let k = 0; k <= 40; k++) rbar += radiusAt(sspec, k / 40 * spec.L / sspec.L) / 41;   // the stem's mean radius over the stalk's height (helix pitch = pitchK × 2 r)
    const pitchK = spec.L / (Math.abs(st.turns) * 2 * rbar); return {...st, i, thin: st.r < .2, sspec, pitchK}; });
}
// the stem in the REST frame: kraken helixJoints round a vertical axis at the origin (radius rho × R0, start angle = phase, hand = sign(turns)) → [{s, th}] (s = height / L)
export function stemRest(spec, stem, o = STALK.braid) {
  const ph = stem.phase * Math.PI / 180, {helix} = helixJoints(stem.sspec, {at: [0, 0], y0: o.y0, r: stem.rho * spec.R0, from: [Math.cos(ph), Math.sin(ph)], dir: Math.sign(stem.turns) || 1}, {startS: 0, pitchK: stem.pitchK, squeeze: 0});
  const out = []; for (const [x, y, z] of helix) { const s = y / spec.L; out.push({s, th: Math.atan2(z, x)}); if (s > o.stopS) break; } return out;
}
// distance of the stem axis from the spine axis and the stem radius at height s (studs): both scale with the bundle radius (the spine's radiusAt), the root flare
// spreads the stems at the ground, a peel bows a stem out and back
export function stemOffset(spec, stem, s, o = STALK.braid) { const R = radiusAt(spec, clamp(s)), fl = 1 + o.flare.k * sm(clamp(1 - s / o.flare.s)), p = stem.peel;
  const bow = p && s > p.s0 && s < p.s1 ? p.out * Math.sin(Math.PI * (s - p.s0) / (p.s1 - p.s0)) ** 2 : 0; return R * (stem.rho * fl + bow); }
export function stemRadius(spec, stem, s, o = STALK.braid) { const R = radiusAt(spec, clamp(s)), cap = sm(clamp((o.stopS - s) / .012)); return Math.max(.05, R * stem.r * Math.pow(clamp(1 - s * .8, .2, 1), stem.taper) * (.25 + .75 * cap)); }
// a frame on the posed spine at s with its binormal (the same parallel-transported n, b as the stalk's bark)
export function braidFrame(F, s) { const f = frameAt(F, s); return {...f, b: cross(f.t, f.n)}; }
// the posed stem: every rest (s, θ) at its distance d in the spine frame at s → the stem's centre line + radius (it rides the lean / bend / sway of the spine)
export function stemPoints(spec, F, stem, rest, o = STALK.braid) {
  return rest.map(q => { const f = braidFrame(F, q.s), d = stemOffset(spec, stem, q.s, o), c = Math.cos(q.th), sn = Math.sin(q.th);
    return {p: add(f.c, add(mul(f.n, d * c), mul(f.b, d * sn))), r: stemRadius(spec, stem, q.s, o), s: q.s, th: q.th, d}; });
}
// clearance: the smallest (distance from a stem's axis point to the spine's centre line − the stem radius) over every stem point (> 0: no stem cuts the spine)
export function braidClearance(F, stemsPts) {
  let min = Infinity, at = null; const C = F.map(f => f.c);
  for (const [k, P] of stemsPts.entries()) for (const q of P) { if (q.s < 0) continue; let best = Infinity; const j0 = Math.max(0, Math.round(clamp(q.s) * (C.length - 1)) - 6), j1 = Math.min(C.length - 2, j0 + 12);
    for (let j = j0; j <= j1; j++) { const a = C[j], ab = sub(C[j + 1], a), u = clamp(dot(sub(q.p, a), ab) / (dot(ab, ab) || 1)); best = Math.min(best, len(sub(q.p, add(a, mul(ab, u))))); }
    const g = best - q.r; if (g < min) { min = g; at = {stem: k, s: +q.s.toFixed(3)}; } }
  return {min, at};
}
// a small leaf's tendril (pure): from the bark at (s, θ) out along the leaf direction with a curl; the leaf sits on its end
export function tendrilPath(L, o = STALK.braid.tendril) {
  const n = o.seg, out = [], side = nrm(cross(L.up, L.out)), l = L.len * o.len;
  for (let k = 0; k <= n; k++) { const u = k / n, a = o.curl * Math.PI * u, w = l * .12 * Math.sin(a) * u;
    out.push(add(L.p, add(mul(L.out, l * u), add(mul(side, w), mul(L.up, l * (.25 * u * u - .08 * Math.sin(a * .5))))))); }
  return out;
}

// ---- TANGLE (pure, BEANSTALK v3): stems in the spine frame, seeded --------------------------------------------------------------------------------------------
// a seeded PRNG (mulberry32): the same seed → the same tangle on every shard
export function tangleRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rr = (R, [a, b]) => a + (b - a) * R();
// the stem definitions (pure, seeded): kind big | med | thin | hang | dangle, thickness, base angle + radius, wander terms, loops, split / merge / knot links
export function tangleStems(o = STALK.tangle) {
  const R = tangleRng(o.seed), out = [], n = o.stems, kinds = [...Array(n.big).fill('big'), ...Array(n.med).fill('med'), ...Array(n.thin).fill('thin')];
  kinds.forEach((kind, i) => { const th0 = (i / kinds.length) * 2 * Math.PI + (R() - .5) * .9, waves = [];
    for (let k = 0; k < 3; k++) waves.push({f: rr(R, o.wander.freq), a: rr(R, o.wander.amp) / (k + 1), ph: R() * 2 * Math.PI, rf: rr(R, o.wander.freq) * 1.3, ra: o.wander.rhoAmp * (R() * .8 + .2) / (k + 1), rph: R() * 2 * Math.PI});
    out.push({i, kind, r: rr(R, o.r[kind]), rho: rr(R, o.rho[kind]), th0, turns: rr(R, o.wander.turns), waves, loops: [], s0: 0, s1: o.stopS - (kind === 'thin' ? .05 + R() * .25 : R() * .02)}); });
  const pick = (f) => { const c = out.filter(f); return c[Math.floor(R() * c.length)]; };
  for (let k = 0; k < o.loops; k++) { const st = pick(q => q.kind !== 'big'), a = .06 + R() * .78; st.loops.push({a, b: a + rr(R, o.loop.len), out: rr(R, o.loop.out)}); }
  // splits: a med / thin stem is born out of a big / med parent at s0 and peels away; merges: it ends by joining another stem at s1
  for (let k = 0; k < o.splits; k++) { const st = pick(q => q.kind !== 'big' && !q.from && q.s0 === 0), par = pick(q => q.kind !== 'thin' && q !== st); st.s0 = .04 + R() * .55; st.from = par.i; }
  for (let k = 0; k < o.merges; k++) { const st = pick(q => q.kind !== 'big' && !q.into), tgt = pick(q => q.kind !== 'thin' && q !== st && q.i !== st.from); st.s1 = Math.max(st.s0 + .2, Math.min(o.stopS - .02, .3 + R() * .6)); st.into = tgt.i; }
  // knots: a thin stem wraps a few turns round a thick host over a short span
  for (let k = 0; k < o.knots; k++) { const st = pick(q => q.kind === 'thin' && !q.knot), host = pick(q => q.kind !== 'thin'); if (!st) break; const a = Math.max(st.s0 + .06, .05 + R() * .7), len = rr(R, o.knot.len);
    if (a + len < st.s1 - .03) st.knot = {host: host.i, a, b: a + len, turns: rr(R, o.knot.turns) * (R() < .5 ? -1 : 1), ph: R() * 2 * Math.PI}; }
  // loose ends: aerial roots (hang, thick-ish, some reach the ground) + small dangling vines, both hung from a stem
  for (let k = 0; k < o.hang + o.dangle; k++) { const hang = k < o.hang, host = pick(q => q.kind === 'big' || q.kind === 'med'), s = hang ? .03 + R() * .5 : .05 + R() * .85;
    out.push({i: out.length, kind: hang ? 'hang' : 'dangle', host: host.i, s, r: hang ? .05 + R() * .04 : .012 + R() * .01, len: rr(R, hang ? o.hangLen : o.dangleLen), out: .3 + R() * .5, side: (R() - .5) * 1.4}); }
  return out;
}
// one stem's own path in the spine frame at s (studs): angle + radius wander + loops + the root flare; radius r (studs)
const smt = x => x * x * (3 - 2 * x);
function ownAt(spec, st, s, o) { const R = radiusAt(spec, clamp(s)); let th = st.th0 + st.turns * 2 * Math.PI * s, rho = st.rho;
  for (const w of st.waves) { th += w.a * Math.sin(w.f * 2 * Math.PI * s + w.ph); rho += w.ra * Math.sin(w.rf * 2 * Math.PI * s + w.rph); }
  for (const L of st.loops) if (s > L.a && s < L.b) rho += L.out * Math.sin(Math.PI * (s - L.a) / (L.b - L.a)) ** 2;
  const fl = 1 + o.flare.k * smt(clamp(1 - s / o.flare.s)), d = rho * R * fl;
  const r = R * st.r * (1 + o.flare.r * smt(clamp(1 - s / o.flare.s))) * (.82 + .18 * Math.sin(5.3 * s * 2 * Math.PI + st.th0 * 3));
  return {x: d * Math.cos(th), y: d * Math.sin(th), r, R}; }
// the stems' rest samples [{s, x, y, r}] in the spine frame (pure): split / merge / knot blends, pushed clear of the hidden core, capped ends
export function tangleRest(spec, stems = tangleStems(), o = STALK.tangle) {
  const byI = new Map(stems.map(q => [q.i, q]));
  const at = (st, s, depth = 0) => { let P = ownAt(spec, st, s, o);
    if (depth < 3 && st.from != null && s < st.s0 + o.blend) { const q = at(byI.get(st.from), s, depth + 1), u = smt(clamp((s - st.s0) / o.blend)); P = {...P, x: lerp(q.x, P.x, u), y: lerp(q.y, P.y, u), r: P.r * lerp(.45, 1, u)}; }
    if (depth < 3 && st.into != null && s > st.s1 - o.blend) { const q = at(byI.get(st.into), s, depth + 1), u = smt(clamp((s - (st.s1 - o.blend)) / o.blend)); P = {...P, x: lerp(P.x, q.x, u), y: lerp(P.y, q.y, u), r: P.r * lerp(1, .5, u)}; }
    if (depth < 3 && st.knot && s > st.knot.a - .015 && s < st.knot.b + .015) { const K = st.knot, h = at(byI.get(K.host), s, depth + 1), ph = K.ph + K.turns * 2 * Math.PI * clamp((s - K.a) / (K.b - K.a)), w = (h.r + P.r) * 1.02;
      const u = smt(clamp((s - (K.a - .015)) / .015)) * smt(clamp(((K.b + .015) - s) / .015)); P = {...P, x: lerp(P.x, h.x + w * Math.cos(ph), u), y: lerp(P.y, h.y + w * Math.sin(ph), u)}; }
    return P; };
  const clear = (P, R) => { const d = Math.hypot(P.x, P.y), need = o.core * R + P.r + o.margin * R; if (d >= need) return P; const k = need / Math.max(1e-6, d); return {...P, x: d > 1e-6 ? P.x * k : need, y: P.y * k}; };
  return stems.map(st => {
    if (st.kind === 'hang' || st.kind === 'dangle') {   // a loose end hung from its host at s: out from the bundle, then down (gravity in the stalk's frame), tapering to a tip
      const N = st.kind === 'hang' ? 70 : 36, h0 = at(byI.get(st.host), st.s), d0 = Math.hypot(h0.x, h0.y) || 1, ox = h0.x / d0, oy = h0.y / d0, sx = -oy * st.side, sy = ox * st.side, R0 = h0.R, pts = [];
      for (let k = 0; k <= N; k++) { const u = k / N, s = st.s - st.len * u, out = (h0.r + R0 * st.r) + R0 * st.out * Math.sin(Math.PI * Math.min(1, u * 1.6) / 2) * (1 - .35 * u), x = h0.x + ox * out + sx * R0 * .25 * u * u, y = h0.y + oy * out + sy * R0 * .25 * u * u;
        pts.push(clear({s, x, y, r: R0 * st.r * (1 - .85 * u) + .15}, radiusAt(spec, clamp(s)))); }
      return pts; }
    const N = Math.max(40, Math.round((st.s1 - st.s0) * o.samples * (st.knot ? 1.8 : 1))), pts = [];
    for (let k = 0; k <= N; k++) { const s = lerp(st.s0, st.s1, k / N), P = at(st, s), cap = smt(clamp((st.s1 - s) / .01)) * (st.from != null ? 1 : 1); pts.push(clear({s, x: P.x, y: P.y, r: Math.max(.2, P.r * (.3 + .7 * cap))}, P.R)); }
    return pts; });
}
// posed: every rest (s, x, y) placed in the spine frame at s (n, b = the bark's parallel-transported frame) → it rides the lean / bend / sway
export function tanglePoints(F, rest) { return rest.map(P => P.map(q => { const f = braidFrame(F, q.s); return {p: add(f.c, add(mul(f.n, q.x), mul(f.b, q.y))), r: q.r, s: q.s, x: q.x, y: q.y}; })); }
// clearance from the hidden core: min over every stem point of (distance to the spine centre line − stem radius − core radius) (≥ 0: nothing cuts the core)
export function tangleClearance(spec, F, posed, o = STALK.tangle) { let min = Infinity, at = null; const C = F.map(f => f.c);
  for (const [k, P] of posed.entries()) for (const q of P) { const j0 = Math.max(0, Math.round(clamp(q.s) * (C.length - 1)) - 6), j1 = Math.min(C.length - 2, j0 + 12); let best = Infinity;
    for (let j = j0; j <= j1; j++) { const a = C[j], ab = sub(C[j + 1], a), u = clamp(dot(sub(q.p, a), ab) / (dot(ab, ab) || 1)); best = Math.min(best, len(sub(q.p, add(a, mul(ab, u))))); }
    const g = best - q.r - o.core * radiusAt(spec, clamp(q.s)); if (g < min) { min = g; at = {stem: k, s: +q.s.toFixed(3)}; } }
  return {min, at}; }

// ---- render part (three) ------------------------------------------------------------------------------------------------------------------------------------------
// bark = {map, normalMap, roughnessMap} THREE textures from the CC0 cache (strict: createStalk throws naming the slot when a map is missing; LESSONS 4)
export function createStalk(T, {arm, patch = m => m, bark, opts = {}, braid = false, tangle = false, clouds = null} = {}) {
  if (!bark?.map || !bark?.normalMap) throw new Error('beanstalk: bark textures missing (assets/realism.json slot ' + STALK.bark.slot + ')');
  const TG = tangle ? {...STALK.tangle, ...(tangle === true ? {} : tangle)} : null; if (TG) braid = false;   // v3 tangle replaces the braid
  const spec = stalkSpec(arm, {...(TG ? TG.scale : {}), ...(opts.scale ?? {})}), vspec = vineSpec(arm, opts.vine), group = new T.Group(); group.name = 'beanstalk';
  const B = STALK.bark, M = STALK.mesh, BR = {...STALK.braid, ...(braid === true ? {} : braid || {})};
  for (const t of [bark.map, bark.normalMap, bark.roughnessMap].filter(Boolean)) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; }
  const barkMat = patch(new T.MeshStandardMaterial({map: bark.map, normalMap: bark.normalMap, roughnessMap: bark.roughnessMap ?? null, color: new T.Color(B.tint), roughness: B.roughness, metalness: 0,
    normalScale: new T.Vector2(B.normalScale, B.normalScale), envMapIntensity: B.envMapIntensity}));
  // ---- the stalk tube (rings × seg), swept on the kraken spine each set(J); radius = radiusAt × profileAt × (1 + fibre ridges)
  const RN = M.rings, SG = M.seg, nv = RN * (SG + 1), pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [], rf = new Float32Array(nv);
  { let vcum = 0; for (let r = 0; r < RN; r++) { const s = r / (RN - 1); if (r) vcum += spec.L / (RN - 1) / radiusAt(spec, s);
      for (let k = 0; k <= SG; k++) { const i = r * (SG + 1) + k, th = k / SG * 2 * Math.PI; uv[i * 2] = k / SG * M.uvAround; uv[i * 2 + 1] = vcum * M.uvAround / (2 * Math.PI);
        rf[i] = (TG ? TG.core : braid ? BR.core : 1) * profileAt(spec, s, th) * (1 + M.ridgeK * Math.sin(M.ridges * th + 2.1 * Math.sin(s * 9.3)) * (.6 + .4 * Math.sin(s * 41 + k * .7))); } } }
  for (let r = 0; r < RN - 1; r++) for (let k = 0; k < SG; k++) { const a = r * (SG + 1) + k, b = a + SG + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nv * 3), 3)); g.setIndex(idx);
  const coreMat = braid || TG ? patch(new T.MeshStandardMaterial({map: bark.map, normalMap: bark.normalMap, roughnessMap: bark.roughnessMap ?? null, color: new T.Color(TG ? TG.coreTint : BR.coreTint), roughness: 1, metalness: 0, envMapIntensity: TG ? .2 : .35})) : null;
  const core = new T.Mesh(g, braid || TG ? coreMat : barkMat); core.name = braid || TG ? 'stalk-core' : 'stalk'; core.frustumCulled = false;
  // BRAID: the stems (one swept tube each, rings = the stem's helix joints), bark UVs at stem scale (tile studs per repeat round + along: square texels)
  const stems = braid ? braidStems(arm, spec, BR) : [], stemRests = stems.map(st => stemRest(spec, st, BR)), SGs = BR.mesh.seg, stemMeshes = [];
  const thinMat = braid || TG ? patch(new T.MeshStandardMaterial({map: bark.map, normalMap: bark.normalMap, roughnessMap: bark.roughnessMap ?? null, color: new T.Color(BR.thinTint), roughness: B.roughness, metalness: 0, normalScale: new T.Vector2(B.normalScale, B.normalScale), envMapIntensity: B.envMapIntensity})) : null;
  if (braid) barkMat.color.set(BR.tint); if (TG) { barkMat.color.set(TG.tint); thinMat.color.set(TG.thinTint); barkMat.vertexColors = thinMat.vertexColors = true; }
  stems.forEach((st, si) => { const rest = stemRests[si], RNs = rest.length, nvs = RNs * (SGs + 1), P = new Float32Array(nvs * 3), U = new Float32Array(nvs * 2), I = [], lumps = new Float32Array(nvs);
    const r0 = stemRadius(spec, st, Math.max(0, rest[0].s), BR), around = Math.max(1, Math.round(2 * Math.PI * r0 / BR.tile)); let v = 0;
    for (let r = 0; r < RNs; r++) { const q = rest[r], rr = stemRadius(spec, st, Math.max(0, q.s), BR);
      if (r) { const p = rest[r - 1], d = stemOffset(spec, st, Math.max(0, q.s), BR), dth = Math.atan2(Math.sin(q.th - p.th), Math.cos(q.th - p.th)); v += Math.hypot((q.s - p.s) * spec.L, d * dth) / (2 * Math.PI * rr) * around; }
      for (let k = 0; k <= SGs; k++) { const i = r * (SGs + 1) + k, ph = k / SGs * 2 * Math.PI; U[i * 2] = k / SGs * around; U[i * 2 + 1] = v;
        lumps[i] = 1 + BR.lump[0] * Math.sin(3 * ph + si * 1.7 + q.s * 7) + BR.lump[1] * Math.sin(7 * ph + si + q.s * 23); } }
    for (let r = 0; r < RNs - 1; r++) for (let k = 0; k < SGs; k++) { const a = r * (SGs + 1) + k, b = a + SGs + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const gs = new T.BufferGeometry(); gs.setAttribute('position', new T.BufferAttribute(P, 3)); gs.setAttribute('uv', new T.BufferAttribute(U, 2)); gs.setAttribute('normal', new T.BufferAttribute(new Float32Array(nvs * 3), 3)); gs.setIndex(I);
    const m = new T.Mesh(gs, st.thin ? thinMat : barkMat); m.name = 'stem' + si; m.frustumCulled = false; m.userData = {lumps, RNs}; stemMeshes.push(m); });
  // TANGLE (v3): one swept tube per stem / aerial root / dangling vine on its rest samples; gnarl = low-frequency lumps + burls; vertex colour = crevice darkness
  // (faces turned into the bundle and stems deep inside it go near-black) × moss patches (green on the outward / upward faces); bark UVs at stem scale (tile studs)
  const tangleDefs = TG ? tangleStems(TG) : [], tRest = TG ? tangleRest(spec, tangleDefs, TG) : [];
  function buildTangle() { tRest.forEach((rest, si) => { const st = tangleDefs[si], SGs = st.kind === 'dangle' ? 6 : st.kind === 'thin' || st.kind === 'hang' ? 12 : TG.mesh.seg, RNs = rest.length, nvs = RNs * (SGs + 1);
      const P = new Float32Array(nvs * 3), U = new Float32Array(nvs * 2), I = [], lumps = new Float32Array(nvs), Cc = new Float32Array(nvs * 3); let v = 0; const rbar = rest.reduce((a, q) => a + q.r, 0) / RNs, around = Math.max(1, Math.round(2 * Math.PI * rbar / TG.tile));
      const nz = (a, b, c) => Math.sin(a * 1.7 + c) * Math.sin(b * 2.3 + a * .4 + c * 1.3) * .6 + Math.sin(a * 4.1 + b * 3.7 + c) * .4;
      for (let r = 0; r < RNs; r++) { const q = rest[r]; if (r) { const p = rest[r - 1]; v += Math.hypot((q.s - p.s) * spec.L, q.x - p.x, q.y - p.y) / TG.tile; }
        for (let k = 0; k <= SGs; k++) { const i = r * (SGs + 1) + k, ph = k / SGs * 2 * Math.PI, z = q.s * spec.L / Math.max(6, q.r * 2.5);
          U[i * 2] = k / SGs * around; U[i * 2 + 1] = v; lumps[i] = Math.max(.6, 1 + TG.gnarl[0] * nz(z, ph * 1.5, si) + TG.gnarl[1] * nz(z * 3.1, ph * 4, si * 1.7) + .22 * Math.max(0, nz(z * .6, ph, si * 3) - .55) * 3); } }
      for (let r = 0; r < RNs - 1; r++) for (let k = 0; k < SGs; k++) { const a = r * (SGs + 1) + k, b = a + SGs + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }   // wound so the normals face OUT (the sweep's frame turns the other way to the braid's)
      const gs = new T.BufferGeometry(); gs.setAttribute('position', new T.BufferAttribute(P, 3)); gs.setAttribute('uv', new T.BufferAttribute(U, 2)); gs.setAttribute('normal', new T.BufferAttribute(new Float32Array(nvs * 3), 3)); gs.setAttribute('color', new T.BufferAttribute(Cc, 3)); gs.setIndex(I);
      const m = new T.Mesh(gs, st.kind === 'big' || st.kind === 'med' ? barkMat : thinMat); m.name = 'stem' + si + '-' + st.kind; m.frustumCulled = false; m.userData = {lumps, RNs, SGs, coloured: false}; stemMeshes.push(m); }); }
  function setTangle(F) { const posed = tanglePoints(F, tRest), moss = new T.Color(TG.moss), w = new T.Color('#ffffff'), tmp = new T.Color();
    stemMeshes.forEach((m, si) => { const pts = posed[si], SGs = m.userData.SGs, A = m.geometry.attributes;
      sweep(A.position.array, pts.map(q => q.p), pts.map(q => q.r), SGs, r => { const q = pts[r]; return [q.x, q.y, 0].some(Number.isNaN) ? [1, 0, 0] : sub(q.p, braidFrame(F, clamp(q.s)).c); }, m.userData.lumps);
      A.position.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
      if (m.userData.coloured) return; m.userData.coloured = true; const Pp = A.position.array, C = A.color.array;   // colours once: the tangle is rigid in the spine frame
      for (let r = 0; r < pts.length; r++) { const q = pts[r], f = braidFrame(F, clamp(q.s)), R = radiusAt(spec, clamp(q.s)), rad = nrm(sub(q.p, f.c)), depth = clamp((Math.hypot(q.x, q.y) - TG.core * R) / ((1 - TG.core) * R));
        for (let k = 0; k <= SGs; k++) { const i = r * (SGs + 1) + k, dir = nrm(sub([Pp[i * 3], Pp[i * 3 + 1], Pp[i * 3 + 2]], q.p)), face = dot(dir, rad);
          const lit = clamp(.35 + .65 * smt(clamp(face * .5 + .5)) * (.6 + .4 * depth)), dark = lerp(TG.dark, 1, lit);
          const mz = Math.sin(q.s * 61 + si * 2.1 + k * .9) * Math.sin(q.s * 23 - k * .4 + si) + .4 * Math.sin(q.s * 140 + k * 1.3), mk = smt(clamp((mz - .15) / .5)) * clamp(face + .2) * .85;
          tmp.copy(w).lerp(moss, mk).multiplyScalar(dark); C[i * 3] = tmp.r; C[i * 3 + 1] = tmp.g; C[i * 3 + 2] = tmp.b; } }
      A.color.needsUpdate = true; });
    return posed; }
  // the tube sweep (stems + tendrils): ring centres C, radii Rr, a reference direction per ring (the bark seam), parallel transport between rings
  function sweep(Parr, C, Rr, SG, ref, lumps = null) { let n = null;
    for (let r = 0; r < C.length; r++) { const t = nrm(sub(C[Math.min(C.length - 1, r + 1)], C[Math.max(0, r - 1)])), rf0 = n ?? ref(r); n = nrm(sub(rf0, mul(t, dot(rf0, t)))); const b = cross(t, n);
      for (let k = 0; k <= SG; k++) { const ph = k / SG * 2 * Math.PI, i = r * (SG + 1) + k, rr = Rr[r] * (lumps ? lumps[i] : 1), c = Math.cos(ph), s2 = Math.sin(ph); for (let q = 0; q < 3; q++) Parr[i * 3 + q] = C[r][q] + (n[q] * c + b[q] * s2) * rr; } } }
  if (TG) buildTangle();
  const stalk = braid || TG ? new T.Group() : core; if (braid || TG) { stalk.add(core, ...stemMeshes); } stalk.name = 'stalk'; stalk.frustumCulled = false; group.add(stalk);
  // tendrils (small leaves): one merged tube geometry, rebuilt per set()
  const TD = TG ? TG.tendril : BR.tendril, tendrilMat = braid || TG ? thinMat : null; let tendrils = null;
  // ---- the vine: a tube through vinePoints (same bark, darker + greener)
  const vineMat = patch(new T.MeshStandardMaterial({map: bark.map, normalMap: bark.normalMap, roughnessMap: bark.roughnessMap ?? null, color: new T.Color('#7f9560'), roughness: B.roughness, metalness: 0, normalScale: new T.Vector2(.8, .8), envMapIntensity: B.envMapIntensity}));
  const vineRestPts = vineRest(spec, vspec), VS = 10; let vine = null;
  // ---- leaves: one blade geometry (bean leaf: heart-ovate, pointed tip, cupped, midrib + veins in a canvas normal / colour map), instanced
  const leafCanvas = (() => { const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), L = STALK.leaves;
    x.fillStyle = L.colour; x.fillRect(0, 0, W, H); x.strokeStyle = L.vein; x.lineCap = 'round';
    x.lineWidth = 10; x.beginPath(); x.moveTo(W / 2, H); x.lineTo(W / 2, 0); x.stroke();   // midrib (v = along the blade)
    x.lineWidth = 4; for (let k = 1; k <= 7; k++) { const y = H - k * H / 8.3; for (const sgn of [-1, 1]) { x.beginPath(); x.moveTo(W / 2, y); x.quadraticCurveTo(W / 2 + sgn * W * .2, y - 30, W / 2 + sgn * W * .46, y - 70); x.stroke(); } }
    let sd = 3; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; x.globalAlpha = .08; for (let k = 0; k < 900; k++) { x.fillStyle = rnd() < .5 ? '#2f4419' : '#86a258'; x.fillRect(rnd() * W, rnd() * H, 3 + rnd() * 9, 3 + rnd() * 9); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const leafGeo = (() => { const NU = 24, NV = 28, P = [], U = [], I = [];   // blade along +x (0..1), width ±w(x) along z, cupped (y) and drooping toward the tip
    for (let j = 0; j <= NV; j++) { const x = j / NV, w = .42 * Math.pow(Math.sin(Math.PI * Math.min(1, x * 1.08)), .85) * (1 - .25 * x) + (x < .06 ? .05 * (1 - x / .06) : 0);
      for (let i = 0; i <= NU; i++) { const v = i / NU * 2 - 1, z = v * w, y = .12 * v * v * w * 2 - .16 * x * x; P.push(x, y, z); U.push(i / NU, x); } }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals(); return q; })();
  const leafMat = patch(new T.MeshStandardMaterial({map: leafCanvas, color: '#ffffff', roughness: STALK.leaves.roughness, metalness: 0, side: T.DoubleSide, envMapIntensity: .9}));
  const layout = leafLayout(spec), leaves = new T.InstancedMesh(leafGeo, leafMat, layout.length); leaves.name = 'leaves'; leaves.frustumCulled = false; group.add(leaves);
  // a petiole (short stem) per leaf, instanced
  const petGeo = new T.CylinderGeometry(.5, .7, 1, 10, 1).translate(0, .5, 0), pets = new T.InstancedMesh(petGeo, vineMat, layout.length); pets.frustumCulled = false; group.add(pets);
  // ---- cloud tiers: stacked soft discs (radial alpha + noise) + puffs on the rim; each tier is a group oriented by its frame
  const cloudTex = (() => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S);
    const hash = (i, j) => { const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); }, vn = (u, v) => { const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, s = q => q * q * (3 - 2 * q);
      return lerp(lerp(hash(i, j), hash(i + 1, j), s(fu)), lerp(hash(i, j + 1), hash(i + 1, j + 1), s(fu)), s(fv)); };
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) { const u = xx / S * 2 - 1, v = yy / S * 2 - 1, r = Math.hypot(u, v); let n = 0, a = .5, f = 4; for (let o = 0; o < 5; o++) { n += a * vn(u * f + 9, v * f + 3); a *= .5; f *= 2; }
      const edge = 1 - clamp((r - .55 - .3 * (n - .5)) / .3), al = clamp(edge * (.55 + .7 * n)), i = (yy * S + xx) * 4, gv = Math.round(al * 255); im.data.set([gv, gv, gv, 255], i); }
    x.putImageData(im, 0, 0); return new T.CanvasTexture(c); })();
  const SOFT = clouds === 'soft' || (clouds == null && !!TG), DECKS = clouds === 'decks', VOL = clouds === 'volume' || DECKS;   // HOOK-WORLD-2: 'decks' = wide thin layers (cloudvol deckTier)   // HOOK-WORLD: 'volume' = parts/cloudvol.js (one soft ray-marched layer per tier, opt-in)
  const C = STALK.cloud, tierGroups = VOL ? volTiers() : SOFT ? softTiers() : STALK.tiers.map((q, ti) => { const tg = new T.Group(); tg.name = 'tier-' + q.name;
    const mat = patch(new T.MeshStandardMaterial({color: q.tint, roughness: 1, metalness: 0, transparent: true, alphaMap: cloudTex, opacity: C.opacity, depthWrite: false, side: T.DoubleSide, envMapIntensity: 1.1}));
    for (let l = 0; l < C.layers; l++) { const d = new T.Mesh(new T.CircleGeometry(q.r * (1 - l * .12), 96).rotateX(-Math.PI / 2), mat); d.position.y = (l - (C.layers - 1) / 2) * C.thick; d.rotation.y = l * 1.7; d.renderOrder = 3; tg.add(d); }
    const pm = patch(new T.MeshStandardMaterial({color: q.tint, roughness: 1, metalness: 0, envMapIntensity: 1.1})), pg = new T.IcosahedronGeometry(1, 3), puffs = new T.InstancedMesh(pg, pm, C.puffs), m4 = new T.Matrix4();
    let sd = 11 + ti * 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < C.puffs; k++) { const a = rnd() * 2 * Math.PI, rr = q.r * (.45 + .5 * Math.sqrt(rnd())), R = lerp(C.puffR[0], C.puffR[1], rnd()) * (q.r / 50);
      m4.compose(new T.Vector3(Math.cos(a) * rr, (rnd() - .4) * C.thick, Math.sin(a) * rr), new T.Quaternion(), new T.Vector3(R * 1.3, R * .45, R)); puffs.setMatrixAt(k, m4); }
    puffs.frustumCulled = false; tg.add(puffs); group.add(tg); return tg; });
  function volTiers() { const CV = cloudVol.CLOUDVOL; return STALK.tiers.map((q, ti) => { const tg = new T.Group(); tg.name = 'tier-' + q.name;
      const v = DECKS ? cloudVol.deckTier(T, {rIn: radiusAt(spec, q.s) * .62, ...STALK.decks[q.name], seed: 3 + ti * 11, tint: new T.Color(q.tint).lerp(new T.Color('#ffffff'), .75)})
        : cloudVol.cloudTier(T, {rIn: radiusAt(spec, q.s) * .62, R1: q.r * CV.rK, H: CV.H, seed: 3 + ti * 11, tint: new T.Color(q.tint).lerp(new T.Color('#ffffff'), .75)});
      v.mesh.name = 'cloudvol-' + q.name; tg.add(v.mesh); tg.userData.vol = v.params; group.add(tg); return tg; }); }
  function softTiers() { const SC = STALK.softCloud, S = SC.tex, cvs = document.createElement('canvas'); cvs.width = cvs.height = S; const x = cvs.getContext('2d'), im = x.createImageData(S, S);
    const hash = (i, j) => { const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); }, vn = (u, v) => { const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, q = t => t * t * (3 - 2 * t);
      return lerp(lerp(hash(i, j), hash(i + 1, j), q(fu)), lerp(hash(i, j + 1), hash(i + 1, j + 1), q(fu)), q(fv)); };
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) { const u = xx / S * 2 - 1, v = yy / S * 2 - 1; let n = 0, a = .5, f = 3; for (let o = 0; o < 5; o++) { n += a * vn(u * f + 17, v * f + 5); a *= .5; f *= 2.03; }
      const r = Math.hypot(u, v * 1.15), edge = clamp(1 - (r - .15 - .45 * (n - .35)) / .5), al = clamp(edge * edge * edge * (.5 + .8 * n)), shade = clamp(.62 + .38 * (-v * .8 + .5) + .25 * (n - .5));   // top lit, bottom shaded
      const i = (yy * S + xx) * 4, g = Math.round(255 * shade); im.data.set([g, g, Math.min(255, g + 6), Math.round(255 * al)], i); }
    x.putImageData(im, 0, 0); const tex = new T.CanvasTexture(cvs); tex.colorSpace = T.SRGBColorSpace;
    const mat = patch(new T.MeshLambertMaterial({map: tex, transparent: true, opacity: SC.opacity, depthWrite: false, side: T.DoubleSide, alphaTest: .02}));
    mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize( ( inverse( mat3( modelMatrix ) * mat3( instanceMatrix ) ) * vec3( 0.0, 1.0, 0.0 ) ) );'); };
    mat.customProgramCacheKey = () => 'softcloud-up';
    return STALK.tiers.map((q, ti) => { const tg = new T.Group(); tg.name = 'tier-' + q.name; const R = tangleRng(101 + ti * 13), N = SC.puffs, R1 = q.r * SC.rK, rIn = radiusAt(spec, q.s) * 1.05, list = [];
      for (let k = 0; k < N; k++) { const a = R() * 2 * Math.PI, rr2 = lerp(rIn, R1 * .92, Math.pow(R(), .85)), L = SC.layers[k % SC.layers.length], sz = lerp(SC.size[0], SC.size[1], R()) * (1 - .35 * (rr2 - rIn) / (R1 - rIn)) * (q.r / 140);
        list.push({p: [Math.cos(a) * rr2, L * SC.thick + (R() - .5) * SC.thick * .5, Math.sin(a) * rr2], sz, a}); }
      const im2 = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, N); im2.name = 'cloud-' + q.name; im2.frustumCulled = false; im2.receiveShadow = true; im2.castShadow = false; im2.renderOrder = 3;
      im2.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3); im2.userData = {list, tint: new T.Color(q.tint).lerp(new T.Color('#ffffff'), SC.tintK)}; tg.add(im2);
      SC.decks.forEach((dk, di) => { const dm = patch(new T.MeshLambertMaterial({map: deckTex(dk), color: new T.Color(q.tint).lerp(new T.Color('#ffffff'), SC.tintK), transparent: true, opacity: dk.opacity, depthWrite: false, side: T.DoubleSide, alphaTest: .02}));
        const d = new T.Mesh(new T.RingGeometry(rIn, R1 * dk.rK, 96, 4).rotateX(-Math.PI / 2), dm); d.geometry.attributes.uv.array.forEach((v, i, A) => { const P = d.geometry.attributes.position.array, k = i >> 1; A[i] = (i & 1 ? -P[k * 3 + 2] : P[k * 3]) / (2 * R1 * dk.rK) + .5; });
        d.name = 'cloud-' + q.name + '-deck' + di; d.position.y = dk.y * SC.thick; d.rotation.y = ti * 1.3 + di * 2.1; d.receiveShadow = true; d.castShadow = false; d.renderOrder = 2; tg.add(d); });
      group.add(tg); return tg; });
    // a deck sheet: fbm wisps (holes where the noise is low), faded to nothing at the rim; white, the sun does the shading (normal up)
    function deckTex(dk) { const S = SC.deckTex, c = document.createElement('canvas'); c.width = c.height = S; const x2 = c.getContext('2d'), id = x2.createImageData(S, S);
      for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) { const u = xx / S * 2 - 1, v = yy / S * 2 - 1; let n = 0, a = .5, fq = 4; for (let o = 0; o < 6; o++) { n += a * vn(u * fq + 31 * dk.seed, v * fq - 7 * dk.seed); a *= .5; fq *= 2.07; }
        const r = Math.hypot(u, v), rim = clamp((1 - r) / .3), al = clamp((n - dk.cover) / .28) * rim * rim, g = Math.round(255 * clamp(.86 + .3 * (n - .5))), i = (yy * S + xx) * 4; id.data.set([g, g, Math.min(255, g + 4), Math.round(255 * al)], i); }
      x2.putImageData(id, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; } }
  const _cq = new T.Quaternion(), _tq = new T.Quaternion(), _cm = new T.Matrix4(), _cv = new T.Vector3(), _cs = new T.Vector3(), _cc = new T.Color(), _lit = new T.Color(STALK.softCloud.lit), _sh = new T.Color(STALK.softCloud.shade);
  // turn the puffs to the camera, shade them by the one sun, sort back to front (soft tiers only; call before each render)
  function updateClouds(camera, sunDir, vo = {}) { if (VOL) { for (const tg of tierGroups) cloudVol.updateVolume(T, tg.children[0], camera, {sunDir, ...vo}); return; } if (!SOFT) return; const SC = STALK.softCloud;
    for (const tg of tierGroups) { tg.updateMatrixWorld(true); const im2 = tg.children[0], {list, tint} = im2.userData; tg.getWorldQuaternion(_tq); _cq.copy(_tq).invert().multiply(camera.quaternion);
      const camL = tg.worldToLocal(camera.position.clone()), sunL = sunDir ? sunDir.clone().applyQuaternion(_tq.clone().invert()).normalize() : new T.Vector3(0, 1, 0);
      const order = list.map((q, k) => [k, -((q.p[0] - camL.x) ** 2 + (q.p[1] - camL.y) ** 2 + (q.p[2] - camL.z) ** 2)]).sort((a, b) => a[1] - b[1]);
      order.forEach(([k], j) => { const q = list[k], dl = Math.hypot(q.p[0], q.p[2]) || 1, outx = q.p[0] / dl, outz = q.p[2] / dl, sunSide = outx * sunL.x + outz * sunL.z, up = q.p[1] / SC.thick;
        const t = clamp(SC.ambient + .3 * sunSide + .25 * up); _cc.copy(_sh).lerp(_lit, t).multiply(tint);
        _cm.compose(_cv.set(...q.p), _cq, _cs.set(q.sz * 1.5, q.sz, 1)); im2.setMatrixAt(j, _cm); im2.setColorAt(j, _cc); });
      im2.instanceMatrix.needsUpdate = true; im2.instanceColor.needsUpdate = true; } }
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _y = new T.Vector3(0, 1, 0), _x = new T.Vector3(1, 0, 0);
  function set(J) {
    const F = stalkSpine(spec, J, RN);
    for (let r = 0; r < RN; r++) { const f = F[r]; for (let k = 0; k <= SG; k++) { const th = k / SG * 2 * Math.PI, i = r * (SG + 1) + k, rr = f.r * rf[i], c = Math.cos(th), s = Math.sin(th);
        for (let q = 0; q < 3; q++) pos[i * 3 + q] = f.c[q] + (f.n[q] * c + f.b[q] * s) * rr; } }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    { const N = g.attributes.normal.array; for (let r = 0; r < RN; r++) { const a0 = r * (SG + 1) * 3, a1 = (r * (SG + 1) + SG) * 3; for (let c = 0; c < 3; c++) { const v = (N[a0 + c] + N[a1 + c]) / 2; N[a0 + c] = N[a1 + c] = v; } } g.attributes.normal.needsUpdate = true; }
    g.computeBoundingSphere();
    // braid stems: posed on the spine (they follow lean / bend / sway)
    const stemPts = stems.map((st, si) => stemPoints(spec, F, st, stemRests[si], BR));
    if (!TG) stemMeshes.forEach((m, si) => { const pts = stemPts[si], C = pts.map(q => q.p), f0 = braidFrame(F, 0); sweep(m.geometry.attributes.position.array, C, pts.map(q => q.r), SGs, r => { const f = braidFrame(F, clamp(pts[r].s)); return sub(pts[r].p, f.c); }, m.userData.lumps);
      m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); });
    // vine (the single vine of RIG-1; the braid's thin stems replace it)
    const vp = braid || TG ? [] : vinePoints(spec, vspec, F, vineRestPts); if (vine) { group.remove(vine); vine.geometry.dispose(); vine = null; }
    const tposed = TG ? setTangle(F) : null;
    if (!braid && !TG) { const curve = new T.CatmullRomCurve3(vp.map(q => new T.Vector3(...q.p))), segs = vp.length * 2, tg = new T.TubeGeometry(curve, segs, 1, VS, false), P = tg.attributes.position, Nn = tg.attributes.normal;
      for (let i = 0; i <= segs; i++) { const f = i / segs, r = radiusAt(vspec, f) * (vp.length - 1) / Math.max(1, vp.length - 1), c = curve.getPointAt(f); for (let k = 0; k <= VS; k++) { const j = i * (VS + 1) + k; P.setXYZ(j, c.x + Nn.getX(j) * r, c.y + Nn.getY(j) * r, c.z + Nn.getZ(j) * r); } }
      P.needsUpdate = true; tg.computeBoundingSphere(); vine = new T.Mesh(tg, vineMat); vine.name = 'vine'; vine.frustumCulled = false; group.add(vine); }
    // leaves: blade +x → out, blade normal ≈ the plane spanned by out and the stalk tangent's horizontal side
    let placed = layout.map(L => leafPlace(spec, F, L));
    if (TG) placed = placed.map(L => ({...L, p: add(L.p, mul(L.radial, TG.leafOut * radiusAt(spec, L.s) + radiusAt(spec, L.s) * (1 - TG.core) * .55)), len: L.len * TG.leafK}));   // on the tangle's outside
    if (braid || TG) {   // small leaves ride tendrils: the leaf moves to the tendril's end; one merged tube for all tendrils
      if (tendrils) { group.remove(tendrils); tendrils.geometry.dispose(); }
      const paths = placed.map(L => L.big ? null : tendrilPath(L, TD)), SGt = TD.side, rings = TD.seg + 1, nT = paths.filter(Boolean).length, PT = new Float32Array(nT * rings * (SGt + 1) * 3), IT = [];
      let o2 = 0; paths.forEach((pp, li) => { if (!pp) return; const L = placed[li], R0t = Math.max(.15, L.len * .03 * TD.r / .35), sub2 = new Float32Array(rings * (SGt + 1) * 3);
        sweep(sub2, pp, pp.map((_, k) => R0t * (1 - .6 * k / TD.seg)), SGt, () => L.up); PT.set(sub2, o2 * rings * (SGt + 1) * 3);
        for (let r = 0; r < rings - 1; r++) for (let k = 0; k < SGt; k++) { const a = o2 * rings * (SGt + 1) + r * (SGt + 1) + k, b = a + SGt + 1; IT.push(a, b, a + 1, a + 1, b, b + 1); }
        placed[li] = {...L, p: pp[pp.length - 1], out: nrm(add(L.out, mul(nrm(sub(pp[pp.length - 1], pp[pp.length - 3])), .5)))}; o2++; });
      const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(PT, 3)); tg.setIndex(IT); tg.computeVertexNormals();
      tendrils = new T.Mesh(tg, tendrilMat); tendrils.name = 'tendrils'; tendrils.frustumCulled = false; group.add(tendrils); }
    placed.forEach((L, i) => { const o = new T.Vector3(...L.out), side = new T.Vector3().crossVectors(new T.Vector3(...L.up), o).normalize(), up = new T.Vector3().crossVectors(o, side).normalize();
      const basis = new T.Matrix4().makeBasis(o, up, side.negate()); _q.setFromRotationMatrix(basis);
      _m.compose(new T.Vector3(...L.p).addScaledVector(o, -.4), _q, new T.Vector3(L.len, L.len, L.len)); leaves.setMatrixAt(i, _m);
      const pl = Math.max(1, L.len * .14), pr = Math.max(.12, L.len * .025); _q.setFromUnitVectors(_y, o); _m.compose(new T.Vector3(...L.p).addScaledVector(o, -.6), _q, new T.Vector3(pr, pl + .6, pr)); pets.setMatrixAt(i, _m); });
    leaves.instanceMatrix.needsUpdate = true; pets.instanceMatrix.needsUpdate = true;
    // cloud tiers
    const tf = tierFrames(F); tf.forEach((q, i) => { tierGroups[i].position.set(...q.c); tierGroups[i].quaternion.setFromUnitVectors(_y, new T.Vector3(...q.normal)); });
    return {F, tiers: tf, leaves: placed, vine: vp, stems: TG ? tposed : stemPts};
  }
  return {group, spec, vspec, set, stalk, leaves, tiers: tierGroups, layout, stems: TG ? tangleDefs : stems, stemMeshes, core, braid: !!braid, tangle: !!TG, tangleRest: TG ? tRest : null, updateClouds, softClouds: SOFT, volClouds: VOL, deckClouds: DECKS, materials: {barkMat, vineMat, leafMat, coreMat, thinMat}, get vine() { return vine; }, get tendrils() { return tendrils; }};
}
