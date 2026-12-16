// engine/aerial.js — AERIAL PERSPECTIVE (opt-in look preset; HOOK-WORLD-2, owner 2026-12-10 scale rule 2): ONE haze model for every shot of an episode, never per
// tile. Far AND high things go paler / bluer and lower in contrast: the haze's extinction grows with the distance travelled and with the altitude of the path
// (density ρ(y) = rho0 + rho1 · clamp(y, 0, ymax): an art-directed "atmosphere that thickens upward", so a colossal thing dissolves into the sky as it climbs);
// the in-scattered colour is the SKY's own: `lo` = the HDRI's horizon band, `hi` = its band at ~15–30° elevation (both measured from the one HDRI by the caller),
// blended by the point's height (h0 → h1). Far terrain therefore melts into the horizon colour of the same HDRI: no hard ground / sky line.
//   aerialOD(c, p, P) / aerialT(c, p, P, k)   pure (Node-testable): optical depth / transmittance from the camera c to the point p
//   AERIAL_GLSL                               the same maths in GLSL: aerialMix(col, p, c, A, lo, hi, H)  (A = vec4(rho0, rho1, ymax, k), H = vec2(h0, h1));
//                                             aerialMix3 / aerialTr3 take B = vec4(d0, y0, wc, wp) too (HW3 presets); aerialMix3c / aerialTr3c also
//                                             C = vec4(near0, near1, nearY0, nearY1): the clear bubble round a high lens (preset lastfloor3c, HOOK PREVIS)
//   installAerial(T, scene, {preset, lo, hi}) → {set(k), k, P, lo, hi, uniforms()}  replaces three's fog chunks (this page only: call before the first render)
//                                               so EVERY fog-enabled material (standard, basic, instanced, skinned, sprites) gets the same haze; k = 0 → off
//                                               (identical pixels to no haze), k = 1 → the preset. Custom shaders (parts/cloudvol.js decks) take uniforms().
// HOOK-WORLD-3 opt-in preset fields (all default to the HW2 model, identical numbers): d0 = a NEAR-CLEAR distance (the path length counts as
// Leff = L − d0·(1 − e^(−L/d0)): ≈ L²/2d0 near the lens, ≈ L − d0 far away: ~no haze within the first few hundred studs), y0 = the height the "thickening upward"
// starts at (below it the air is clear), w = [wc, wp] the weights of the camera's / the point's height in the height term (HW2: the path average [.5, .5]).
export const AERIAL = {
  // THE LAST FLOOR (stories/last-floor): ~20 % haze on the stalk's foot from the ladder-wide distance (~1.4–2.1 k studs), ~50 % at its top, far hills 65–90 % → horizon
  lastfloor: {rho0: 1.4e-4, rho1: 3.5e-7, ymax: 2400, h: [0, 1300]},
  // HOOK-WORLD-3 (owner 2026-12-10, after HW2: "the near stalk SOLID, haze only with distance and height"): ONE preset for every shot of the episode. Clear within
  // a few hundred studs of the lens (d0 = 600: ~3 % at 500 studs) and below the Mist deck (y0 = 200, under its base); the height term follows the POINT (a high
  // camera does not fog the ground under it): the stalk above the Mist deck ~40–95 % from the worm's-eye, the White / Gold decks from the ground mostly haze,
  // the far land from Rain height ~30 % at 4 k studs → ~80 % at 17 k (the horizon fades, never one flat band).
  lastfloor3: {rho0: 1.0e-4, rho1: 1.3e-5, ymax: 2400, h: [0, 1300], d0: 600, y0: 200, w: [0, 1]},
  // HOOK PREVIS (owner 2026-12-10, row 3 'the near stalk solid at Rain height'): lastfloor3 + a CLEAR BUBBLE round the lens, measured by the DISTANCE FROM THE
  // CAMERA: the optical depth × g, g = 1 − open(c.y) · (1 − smoothstep(near[0], near[1], L)); open(c.y) = smoothstep(nearY[0], nearY[1], camera height). So a lens
  // up at Rain height (~400 studs) sees the stalk beside it solid (no haze within near[0] = 320 studs, full haze again from near[1] = 1400), while a lens on the
  // ground (c.y ≤ nearY[0] = 150: every row-1 / row-2 camera) gets g = 1 EXACTLY = lastfloor3 (same numbers; the bubble is closed). The far land, the high decks
  // and the far stalk keep the lastfloor3 haze. Opt-in: only installAerial(…, {preset: 'lastfloor3c'}) uses it.
  lastfloor3c: {rho0: 1.0e-4, rho1: 1.3e-5, ymax: 2400, h: [0, 1300], d0: 600, y0: 200, w: [0, 1], near: [320, 1400], nearY: [150, 350]},
  // HOOK PREVIS 2 (owner 2026-12-10, row 3: "the decks FLOATING, haze between the decks and the ground", "the far landscape fading into haze"): lastfloor3c +
  // (1) a LOW GROUND-HAZE LAYER: extra density rho2 · e^(−y / Hs) (real air: densest at the ground), integrated exactly along the ray (analytic ∫ e^(−y(t)/Hs) dt),
  // (2) the "thickening upward" term (rho1, the row-1 art direction: the stalk dissolving as it climbs, seen from the GROUND) faded out for a HIGH lens: measured
  // from Gold height it made every deck hazier than the ground under it (inverted aerial perspective: the decks read as snow ON the ground).
  // Both × the clear bubble's own openness open(c.y): a lens on the ground (c.y ≤ nearY[0], every row-1 / row-2 camera) gets lastfloor3 EXACTLY (open = 0).
  // Opt-in: only installAerial(…, {preset: 'lastfloor3g'}).
  lastfloor3g: {rho0: 1.0e-4, rho1: 1.3e-5, ymax: 2400, h: [0, 1300], d0: 600, y0: 200, w: [0, 1], near: [320, 1400], nearY: [150, 350], low: [1.1e-3, 170]},
  // HOOK PREVIS 3 (owner 2026-12-11, row 3: "haze grows toward the horizon only; the ground below keeps its colour"): lastfloor3g with the haze carried by the
  // LOW layer (real air: densest at the ground) instead of the flat rho0 term. Looking from Gold height (~1 k studs) the optical depth to a ground point is
  // ≈ rho2 · Hs / sin(depression): straight down ~.1 (the fields below keep ~90 % of their colour), at 5–6° depression (the far land, ~10 k studs) ~1 + the
  // rho0 term → the horizon fades out. rho0 drops to 3e-5 (the flat term no longer greys the near drop). Same model, same shader (aerialMix3g); a lens on the
  // ground (c.y ≤ nearY[0]) gets the lastfloor3 model with rho0 3e-5 — this preset is for the row-3 page only (rows 1–2 keep lastfloor3, R1a untouched).
  // Opt-in: only installAerial(…, {preset: 'lastfloor3h'}).
  lastfloor3h: {rho0: 3.0e-5, rho1: 1.3e-5, ymax: 2400, h: [0, 1300], d0: 600, y0: 200, w: [0, 1], near: [320, 1400], nearY: [150, 350], low: [1.0e-3, 100]},
  // HOOK PREVIS 4 (owner 2026-12-11, row 3: "lastfloor3h removes ~2/3 of the ground's colourfulness straight down, more than its own maths predicts"). MEASURED
  // (scripts: hookworld &diag=1, the colour lab): the shader IS the maths: the linear transmittance read back from the HDR target equals aerialT to 3 decimals
  // (applied ONCE, blended in LINEAR HDR before the tone map, distance + heights in WORLD space). The error was the PREDICTION: "T = .9 keeps ~90 % of the colour"
  // is wrong when the in-scattered radiance La (the HDRI's horizon band, ~.7) is ~10x the sunlit ground's radiance Lg: a veil keeps the ground's contrast /
  // chroma by Koschmieder, kept = T·Lg / (T·Lg + (1 − T)·La) (aerialKept below), so T = .83 keeps only ~.3. lastfloor3k = lastfloor3h with the haze re-solved by
  // that rule: the LOW layer thinned (rho2 1e-3 → 3.5e-4: the near drop T ≈ .92 at 45° down from Gold height) and the flat term carrying the horizon fade with a
  // long near-clear distance (d0 600 → 3000: Leff ≈ L²/2d0 for the first km, ≈ L − 3000 far away), so the far land still fades (T ≈ .27 at 5° down, .10 at 3°).
  // Same shader (aerialMix3g), same HDRI band colours. Opt-in: only installAerial(…, {preset: 'lastfloor3k'}) (the row-3 page). lastfloor3k2 = the stronger
  // candidate of the same rule (lab). Diagnostic presets (the colour lab's A/B, never on a sheet tile): lastfloor3h_srgb = 3h blended in DISPLAY space (test b),
  // lastfloor3h_hi = 3h with the in-scatter colour = the HDRI's 14–28° band (sky-blue) instead of the horizon band (test c; the fixture reads `band`).
  lastfloor3k: {rho0: 1.0e-4, rho1: 1.3e-5, ymax: 2400, h: [0, 1300], d0: 3000, y0: 200, w: [0, 1], near: [320, 1400], nearY: [150, 350], low: [3.5e-4, 100]},
  lastfloor3k2: {rho0: 1.2e-4, rho1: 1.3e-5, ymax: 2400, h: [0, 1300], d0: 4000, y0: 200, w: [0, 1], near: [320, 1400], nearY: [150, 350], low: [2.0e-4, 100]},
  lastfloor3h_srgb: {rho0: 3.0e-5, rho1: 1.3e-5, ymax: 2400, h: [0, 1300], d0: 600, y0: 200, w: [0, 1], near: [320, 1400], nearY: [150, 350], low: [1.0e-3, 100], srgbBlend: true},
  lastfloor3h_hi: {rho0: 3.0e-5, rho1: 1.3e-5, ymax: 2400, h: [0, 1300], d0: 600, y0: 200, w: [0, 1], near: [320, 1400], nearY: [150, 350], low: [1.0e-3, 100], band: 'hi'},
};
// HOOK PREVIS 4: the colour a veil keeps (Koschmieder): transmittance T over a ground of radiance Lg seen through in-scattered radiance La → the ground's own
// contrast / chroma that survives (1 = all, 0 = none). Pure; used by the colour lab's report and the preset's design note above.
export const aerialKept = (T, Lg, La) => { const a = T * Lg, b = (1 - T) * La; return a + b > 0 ? a / (a + b) : 0; };
const B4 = P => [P.d0 ?? 0, P.y0 ?? 0, P.w?.[0] ?? .5, P.w?.[1] ?? .5];
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the clear bubble (lastfloor3c): 1 = no bubble (every preset without `near`, and any lens at or below nearY[0])
export function aerialBubble(c, L, P) { if (!P.near) return 1; const o = smoothstep(P.nearY[0], P.nearY[1], c[1]); return o === 0 ? 1 : 1 - o * (1 - smoothstep(P.near[0], P.near[1], L)); }
export function aerialOD(c, p, P) { const L = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), [d0, y0, wc, wp] = B4(P), cl = y => Math.min(P.ymax, Math.max(0, y - y0)), hk = P.low ? 1 - smoothstep(P.nearY[0], P.nearY[1], c[1]) : 1;
  const Le = d0 > 0 ? L - d0 * (1 - Math.exp(-L / d0)) : L;
  return Le * (P.rho0 + hk * P.rho1 * (wc * cl(c[1]) + wp * cl(p[1]))) * aerialBubble(c, L, P); }
// the low ground-haze layer (lastfloor3g): rho2 · ∫ e^(−y/Hs) dt along the ray c → p (exact), × open(c.y); 0 for every preset without `low`
export function aerialLowOD(c, p, P) { if (!P.low) return 0; const o = smoothstep(P.nearY[0], P.nearY[1], c[1]); if (o === 0) return 0; const [rho2, Hs] = P.low, L = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]);
  const yc = Math.max(0, c[1]), yp = Math.max(0, p[1]), dy = yp - yc, I = Math.abs(dy) < 1e-2 * Hs ? L * Math.exp(-(yc + yp) / (2 * Hs)) : L * Hs * (Math.exp(-yc / Hs) - Math.exp(-yp / Hs)) / dy; return o * rho2 * I; }
export const aerialT = (c, p, P, k = 1) => Math.exp(-k * (aerialOD(c, p, P) + aerialLowOD(c, p, P)));

export const AERIAL_GLSL = `
vec3 aerialMix(vec3 col, vec3 p, vec3 c, vec4 A, vec3 lo, vec3 hi, vec2 H) {
  float L = length(p - c), od = A.w * L * (A.x + A.y * 0.5 * (clamp(c.y, 0.0, A.z) + clamp(p.y, 0.0, A.z)));
  return mix(mix(lo, hi, smoothstep(H.x, H.y, p.y)), col, exp(-od)); }
float aerialTr(vec3 p, vec3 c, vec4 A) { float L = length(p - c); return exp(-A.w * L * (A.x + A.y * 0.5 * (clamp(c.y, 0.0, A.z) + clamp(p.y, 0.0, A.z)))); }
vec3 aerialHz(vec3 p, vec3 lo, vec3 hi, vec2 H) { return mix(lo, hi, smoothstep(H.x, H.y, p.y)); }
// HOOK-WORLD-3: the same with the opt-in fields B = vec4(d0, y0, wc, wp) (B = (0, 0, .5, .5) = the functions above)
float aerialOD3(vec3 p, vec3 c, vec4 A, vec4 B) { float L = length(p - c), Le = L - B.x * (1.0 - exp(-L / max(B.x, 1e-3)));
  return A.w * Le * (A.x + A.y * (B.z * clamp(c.y - B.y, 0.0, A.z) + B.w * clamp(p.y - B.y, 0.0, A.z))); }
vec3 aerialMix3(vec3 col, vec3 p, vec3 c, vec4 A, vec4 B, vec3 lo, vec3 hi, vec2 H) { return mix(mix(lo, hi, smoothstep(H.x, H.y, p.y)), col, exp(-aerialOD3(p, c, A, B))); }
float aerialTr3(vec3 p, vec3 c, vec4 A, vec4 B) { return exp(-aerialOD3(p, c, A, B)); }
// HOOK PREVIS (lastfloor3c): the clear bubble C = vec4(near0, near1, nearY0, nearY1) round the lens (g = 1 when the lens is at or below nearY0)
float aerialBub(vec3 p, vec3 c, vec4 C) { float o = smoothstep(C.z, C.w, c.y); return 1.0 - o * (1.0 - smoothstep(C.x, C.y, length(p - c))); }
vec3 aerialMix3c(vec3 col, vec3 p, vec3 c, vec4 A, vec4 B, vec4 C, vec3 lo, vec3 hi, vec2 H) { return mix(mix(lo, hi, smoothstep(H.x, H.y, p.y)), col, exp(-aerialOD3(p, c, A, B) * aerialBub(p, c, C))); }
float aerialTr3c(vec3 p, vec3 c, vec4 A, vec4 B, vec4 C) { return exp(-aerialOD3(p, c, A, B) * aerialBub(p, c, C)); }
// HOOK PREVIS 2 (lastfloor3g): the low ground-haze layer G = vec2(rho2, Hs) (G.x = 0: none), × the bubble's openness; k = A.w
float aerialLowOD(vec3 p, vec3 c, vec4 A, vec4 C, vec2 G) { float o = smoothstep(C.z, C.w, c.y); if (o <= 0.0 || G.x <= 0.0) return 0.0; float L = length(p - c), yc = max(c.y, 0.0), yp = max(p.y, 0.0), dy = yp - yc;
  float I = abs(dy) < 0.01 * G.y ? L * exp(-(yc + yp) / (2.0 * G.y)) : L * G.y * (exp(-yc / G.y) - exp(-yp / G.y)) / dy; return A.w * o * G.x * I; }
vec3 aerialMix3g(vec3 col, vec3 p, vec3 c, vec4 A, vec4 B, vec4 C, vec2 G, vec3 lo, vec3 hi, vec2 H) { vec4 Aq = vec4(A.x, A.y * (1.0 - smoothstep(C.z, C.w, c.y)), A.z, A.w);
  return mix(mix(lo, hi, smoothstep(H.x, H.y, p.y)), col, exp(-aerialOD3(p, c, Aq, B) * aerialBub(p, c, C) - aerialLowOD(p, c, A, C, G))); }
// HOOK PREVIS 4 colour lab, test (b) ONLY (preset srgbBlend): the same transmittance, blended in display (sRGB-encoded) space instead of linear
vec3 aerialMix3gS(vec3 col, vec3 p, vec3 c, vec4 A, vec4 B, vec4 C, vec2 G, vec3 lo, vec3 hi, vec2 H) { vec4 Aq = vec4(A.x, A.y * (1.0 - smoothstep(C.z, C.w, c.y)), A.z, A.w);
  float tr = exp(-aerialOD3(p, c, Aq, B) * aerialBub(p, c, C) - aerialLowOD(p, c, A, C, G)); vec3 hz = mix(lo, hi, smoothstep(H.x, H.y, p.y)), e = vec3(1.0 / 2.2);
  return pow(mix(pow(max(hz, 0.0), e), pow(max(col, 0.0), e), tr), vec3(2.2)); }`;

// W-SETS 2 LIGHT TELLS THE RANK (owner-approved rule 2, 2026-12-16; opt-in: installAerial(…, {local: tierHaze(lo)})): the AIR round each tier, a shared preset
// per tier (never per shot): a horizontal SLAB of local haze y ∈ [y0, y1] (world, the tier's height at lean 0), extinction rho per stud, in-scattered radiance
// = the HDRI's own horizon band `lo` × k (k < 1: the light that reaches the shaded air under a deck) × a tint. MIST dim, cool, foggy; RAIN grey, damp; WHITE a
// clean thin veil; GOLD none (above everything, full sun). Every ray adds the slab length it crosses (exact: the segment c → p clipped to the slab), so a
// lens on Gold looking down sees the lower tiers through their own air. One model per page: the slabs are baked into the fog chunk (the hook pages never pass
// `local`: their shader text and pixels are unchanged).
export const TIERHAZE = {
  mist:  {y: [175, 340], rho: 2.6e-3, k: .42, tint: [.9, .97, 1.08]},
  rain:  {y: [400, 555], rho: 1.3e-3, k: .55, tint: [.95, .98, 1.03]},
  white: {y: [625, 770], rho: 3.0e-4, k: 1.0, tint: [1, 1, 1]},
  gold:  {y: [845, 990], rho: 0, k: 1.0, tint: [1, 1, 1]},
};
// TIERHAZE_DRESS (WORLD DRESSING, opt-in &dress=1): the same slabs, lighter and thinner, so a camera on Mist / Rain still sees the world through the air (REEL 2's
// "grey studio walls" were the slab colour at lo × .42 filling every horizontal view); Mist stays the dimmest and coolest, Rain grey-blue, White a veil, Gold clear.
export const TIERHAZE_DRESS = {
  mist:  {y: [175, 340], rho: 1.1e-3, k: .78, tint: [.93, .98, 1.06]},
  rain:  {y: [400, 555], rho: 6.0e-4, k: .86, tint: [.96, .99, 1.03]},
  white: {y: [625, 770], rho: 1.5e-4, k: 1.0, tint: [1, 1, 1]},
  gold:  {y: [845, 990], rho: 0, k: 1.0, tint: [1, 1, 1]},
};
// TIERHAZE_BOARD (BOARD REEL quick fix, opt-in &board=1 with &dress=1; PREFLIGHT "WORLD DRESSING VERDICT": the tiers read as milky soup): the dressed slabs at 1/3 density
export const TIERHAZE_BOARD = Object.fromEntries(Object.entries(TIERHAZE_DRESS).map(([k, h]) => [k, {...h, rho: +(h.rho / 3).toExponential(3)}]));
export const tierHaze = (lo, H = TIERHAZE) => Object.entries(H).filter(([, h]) => h.rho > 0).map(([name, h]) => ({name, y: [...h.y], rho: h.rho, col: [lo.r * h.k * h.tint[0], lo.g * h.k * h.tint[1], lo.b * h.k * h.tint[2]]}));
// pure twin: the slab length of the segment c → p inside [y0, y1]
export function slabLen(c, p, y) { const L = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), dy = p[1] - c[1];
  if (Math.abs(dy) < 1e-6) return c[1] >= y[0] && c[1] <= y[1] ? L : 0; const t0 = Math.min(1, Math.max(0, (y[0] - c[1]) / dy)), t1 = Math.min(1, Math.max(0, (y[1] - c[1]) / dy)); return Math.abs(t1 - t0) * L; }
// pure twin of the shader: col (linear) seen through the slabs → the composited colour (transmittance e^(−Σ od), in-scatter = the od-weighted slab colours)
export function localHazeMix(col, c, p, slabs) { let od = 0, s = [0, 0, 0]; for (const h of slabs) { const o = h.rho * slabLen(c, p, h.y); od += o; for (let i = 0; i < 3; i++) s[i] += o * h.col[i]; }
  if (od <= 0) return [...col]; const T = Math.exp(-od); return col.map((v, i) => v * T + s[i] / od * (1 - T)); }
const localGLSL = slabs => `
float slabLen(vec3 c, vec3 p, vec2 y) { float L = length(p - c), dy = p.y - c.y; if (abs(dy) < 1e-6) return (c.y >= y.x && c.y <= y.y) ? L : 0.0;
  float t0 = clamp((y.x - c.y) / dy, 0.0, 1.0), t1 = clamp((y.y - c.y) / dy, 0.0, 1.0); return abs(t1 - t0) * L; }
vec3 localHaze(vec3 col, vec3 p, vec3 c) { float od = 0.0, o; vec3 s = vec3(0.0);
${slabs.map(h => `  o = ${Number(h.rho).toExponential(6)} * slabLen(c, p, vec2(${Number(h.y[0]).toExponential(6)}, ${Number(h.y[1]).toExponential(6)})); od += o; s += o * vec3(${h.col.map(v => Number(v).toExponential(6)).join(', ')});`).join('\n')}
  if (od <= 0.0) return col; float tr = exp(-od); return col * tr + s / od * (1.0 - tr); }`;
const f = v => Number(v).toExponential(6), v3 = c => `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`;
export function installAerial(T, scene, {preset = 'lastfloor', lo, hi, local = null} = {}) {
  const P = AERIAL[preset]; if (!P) throw Error('aerial: unknown preset ' + preset);
  const LO = new T.Color().copy(lo), HI = new T.Color().copy(hi), C = T.ShaderChunk;
  // three's fog chunks, re-written: the world position of the fragment (from the view-space position: works for every vertex path) and the aerial mix.
  // fogColor = lo (a live uniform), fogDensity = k (a live uniform: 0 = off); hi + the preset numbers are baked (one model per episode).
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vAerialW;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vAerialW = (inverse(viewMatrix) * vec4(mvPosition.xyz, 1.0)).xyz;\n#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vAerialW;\n #ifdef FOG_EXP2\n uniform float fogDensity;\n #else\n uniform float fogNear; uniform float fogFar;\n #endif\n${AERIAL_GLSL}\n#endif`;
  const B = B4(P), hw3 = P.d0 != null || P.y0 != null || P.w != null, CB = P.near ? [...P.near, ...P.nearY] : null;   // the HW2 / HW3 presets keep their exact shader text
  const G = P.low ? P.low : null;
  C.fog_fragment = G ? `#ifdef USE_FOG\n #ifdef FOG_EXP2\n gl_FragColor.rgb = ${P.srgbBlend ? 'aerialMix3gS' : 'aerialMix3g'}(gl_FragColor.rgb, vAerialW, cameraPosition, vec4(${f(P.rho0)}, ${f(P.rho1)}, ${f(P.ymax)}, fogDensity), vec4(${B.map(f).join(', ')}), vec4(${CB.map(f).join(', ')}), vec2(${G.map(f).join(', ')}), fogColor, ${v3(HI)}, vec2(${f(P.h[0])}, ${f(P.h[1])}));\n #endif\n#endif`
    : CB ? `#ifdef USE_FOG\n #ifdef FOG_EXP2\n gl_FragColor.rgb = aerialMix3c(gl_FragColor.rgb, vAerialW, cameraPosition, vec4(${f(P.rho0)}, ${f(P.rho1)}, ${f(P.ymax)}, fogDensity), vec4(${B.map(f).join(', ')}), vec4(${CB.map(f).join(', ')}), fogColor, ${v3(HI)}, vec2(${f(P.h[0])}, ${f(P.h[1])}));\n #endif\n#endif`
    : hw3 ? `#ifdef USE_FOG\n #ifdef FOG_EXP2\n gl_FragColor.rgb = aerialMix3(gl_FragColor.rgb, vAerialW, cameraPosition, vec4(${f(P.rho0)}, ${f(P.rho1)}, ${f(P.ymax)}, fogDensity), vec4(${B.map(f).join(', ')}), fogColor, ${v3(HI)}, vec2(${f(P.h[0])}, ${f(P.h[1])}));\n #endif\n#endif`
    : `#ifdef USE_FOG\n #ifdef FOG_EXP2\n gl_FragColor.rgb = aerialMix(gl_FragColor.rgb, vAerialW, cameraPosition, vec4(${f(P.rho0)}, ${f(P.rho1)}, ${f(P.ymax)}, fogDensity), fogColor, ${v3(HI)}, vec2(${f(P.h[0])}, ${f(P.h[1])}));\n #endif\n#endif`;
  if (local?.length) { const end = '\n #endif\n#endif'; if (!C.fog_fragment.endsWith(end)) throw Error('aerial: local haze: unexpected fog chunk');   // W-SETS 2 (opt-in): the tier slabs after the aerial mix
    C.fog_fragment = C.fog_fragment.slice(0, -end.length) + '\n gl_FragColor.rgb = localHaze(gl_FragColor.rgb, vAerialW, cameraPosition);' + end;
    C.fog_pars_fragment = C.fog_pars_fragment.replace(/\n#endif$/, localGLSL(local) + '\n#endif'); }
  scene.fog = new T.FogExp2(LO.clone(), 1);
  const api = {P, lo: LO, hi: HI, k: 1, local: local ?? null, set(k) { api.k = k; scene.fog.density = k; return api; },
    uniforms: () => ({A: new T.Vector4(P.rho0, P.rho1, P.ymax, api.k), B: new T.Vector4(...B), ...(CB ? {C: new T.Vector4(...CB)} : {}), ...(G ? {G: new T.Vector2(...G)} : {}), lo: new T.Vector3(LO.r, LO.g, LO.b), hi: new T.Vector3(HI.r, HI.g, HI.b), H: new T.Vector2(P.h[0], P.h[1])})};
  return api;
}
