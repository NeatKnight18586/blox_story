// engine/crowd5.js — S1b crowd kit for look5 (owner review 2026-12-03: "400 tilted confetti boxes"). Opt-in; look5.buildCrowd is unchanged.
//   · formation with a reason: the crowd faces a target (the Governor's Hall) in loose staggered rows, denser at the back, every
//     footprint ≥ `gap` studs from its neighbours; the `turnBack` rows nearest the back look back over the shoulder (at the hero);
//   · classic lathe heads (avatar-style/body.js headGeometry) with a curved classic-face decal, real sculpted hair meshes
//     (avatar-style/hair4.js, mid tier, ≥ 6 styles, instanced per style), no box hats;
//   · clothes from outfit combos (≥ 8 shirt/pant pairs) with procedural fabric maps (jersey, plaid, stripe, oxford, fleece, wool
//     twill, denim, chino, corduroy, canvas — our own canvas textures: weave albedo + normal), muted (HSL sat ≤ .45);
//   · fabric5(): the same fabrics on an actor's clothing materials by colour (the hero's real cast outfit: charcoal wool jacket,
//     royal-blue knit strip, sage chino trousers, leather shoes); skin untouched.
// S2b (owner 2026-12-03, STUDY_VOLZE V10): characters are smooth solid-colour plastic with ZERO surface texture. buildCrowd5 builds solid materials by default
// (`fabrics: true` = the S1b woven fabrics, opt-in), hair meshes carry no vertex shading (one solid colour each), crowd colours are solid classic Roblox colours
// (crowdRows `colors: 'classic'`, HSL sat .35–.70). fabric5 / vinyl5 stay as opt-in flags (golden shots.json hero.fabric / hero.vinyl) and are never applied by default.
// Pure helpers (Node-testable) first; browser builders take the three module as T.
import {LOOK5, muted, rng, memberParts, R6P, hexToHsl, hslToHex} from './look5.js';
import {crowdDetail, crowdPaintTextures, atlasUV, DIMS, toneGain} from './paint5.js';   // H1d: clothing PAINT (solid base + ~30 % one small printed detail), opt-in `paint`

// ---- outfits (pure data) ------------------------------------------------------------------------------------------------------
export const SHIRT_FABRICS = ['jersey', 'plaid', 'stripe', 'oxford', 'fleece', 'wool'];
export const PANT_FABRICS = ['denim', 'chino', 'corduroy', 'canvas'];
// [shirt fabric, shirt colours, pant fabric, pant colours, sleeves]
export const OUTFITS = [
  ['jersey', ['#4a5a78', '#5d6f8c', '#3f4d66'], 'chino', ['#a8977a', '#9a8a6c'], .5],
  ['fleece', ['#8a8c8e', '#9a9893', '#74777c'], 'denim', ['#44546e', '#4d5f7a'], 1],
  ['plaid', ['#6e5048', '#5f6a4e', '#7a5a46'], 'denim', ['#3c4a60', '#34405a'], 1],
  ['wool', ['#6e4448', '#5c3c40'], 'chino', ['#4a4c52', '#55575c'], 1],
  ['oxford', ['#d8d2c4', '#c9cfd6', '#ddd5c8'], 'chino', ['#3e4658', '#47506a'], .6],
  ['stripe', ['#b49a5c', '#8a9aa8', '#a07a66'], 'denim', ['#6a7c96', '#7486a0'], 0],
  ['jersey', ['#5e7258', '#6a7a5c', '#4f6450'], 'corduroy', ['#6e5440', '#7a5e48'], .4],
  ['wool', ['#5a6068', '#4e545c'], 'denim', ['#26292e', '#2e3136'], 1],
  ['oxford', ['#b48a6e', '#a8826a'], 'canvas', ['#9c8e72', '#8e8268'], .7],
  ['fleece', ['#a88a8e', '#9c8088'], 'chino', ['#6a6c70', '#76787c'], 1],
  ['plaid', ['#4e5e72', '#56667a'], 'canvas', ['#7a6e58', '#6e644f'], 1],
  ['stripe', ['#7a8a7a', '#c0b8a8'], 'corduroy', ['#5a4a3c', '#4e4034'], .2],
];
export const HAIR_STYLES = ['messy_fringe', 'side_part', 'quiff', 'curtains', 'fade_textured', 'curly_top', 'shaggy_mop', 'long_layered', 'high_ponytail', 'wavy_bob', 'messy_bun', 'buzz'];
// HERO v2 crowd rule (docs/hero/HERO_V2.md): nobody in the crowd wears a propeller hat, a bucket hat in the hero's colours, or silver-white hair (the hero is findable at a glance).
export const HERO_RULE = {hat: false, hairMinLight: .72, hairMaxSat: .25};
export function crowdRuleViolations(members, R = HERO_RULE) {
  const hsl = c => { const n = parseInt(c.replace('#', ''), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; return {l, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0}; };
  return members.flatMap((m, i) => [...(m.hat || m.propeller ? [{i, why: 'hat'}] : []), ...(m.hairColor && hsl(m.hairColor).l >= R.hairMinLight && hsl(m.hairColor).s <= R.hairMaxSat ? [{i, why: 'silver-white hair ' + m.hairColor}] : [])]);
}
export const HAIR_COLOURS = ['#2a1f18', '#3b2a1e', '#1b1b1d', '#5e4128', '#7a5a36', '#9a7a52', '#4a3a30'];
export const CROWD_SKINS = ['#e8b98f', '#c58c5c', '#8d5a3b', '#ebc29c', '#d9a066', '#6b4630', '#e3c25a', '#e3c25a'];   // a quarter classic yellow, muted

// S2b classic Roblox colours (BrickColor-like), pushed into HSL sat .35–.70 and lightness .24–.56 by classicColour; shirts bright, trousers darker
export const CLASSIC_SHIRTS = ['#c4281c', '#0d69ac', '#f5cd30', '#4b974b', '#da8541', '#6b327c', '#008f9c', '#e29cc8', '#c06a4a', '#3a7bd5', '#9c3d3d', '#2c8c7e'];
export const CLASSIC_PANTS = ['#143c78', '#1f5a3a', '#5a4632', '#6e4c8c', '#3a3a4a', '#7a6a4a', '#2a4a6a', '#6b2a2a'];
export function classicColour(hex, range = LOOK5.crowdSatRange, light = LOOK5.crowdLight) { const [h, s, l] = hexToHsl(hex), L = Math.min(light[1], Math.max(light[0], l)); let t = 0, out;   // 8-bit rounding can step off the band on dark colours: nudge the saturation inward until the HEX is inside
  for (; t < 12; t++) { const pad = .006 + t * .006, S = Math.min(range[1] - pad, Math.max(range[0] + pad, s)); out = hslToHex([h, S, L]); const q = hexToHsl(out)[1]; if (q >= range[0] && q <= range[1]) break; } return out; }

// S2c (owner 2026-12-03): crowd palette = Volze calm, not candy. ~85 % whites / light greys / navy + mid blues / denim / browns / tans / black, skin tones varied (no yellow:
// the hero's head is the yellow), ≤ 15 % bright accents (red, yellow, green; never purple, pink, lime). Weighted bags (one draw per pick: the layout never changes);
// `calmAround` [{at: [x, z], r}] turns every accent inside the discs into a neutral (the hero is the brightest, cleanest figure: nothing saturated beside or behind him).
export const CALM = {
  shirts: [['#e8e6e0', 14], ['#b8bbbe', 12], ['#26344f', 12], ['#4a6f9e', 12], ['#46648a', 10], ['#6b4a34', 10], ['#b99a72', 10], ['#22232a', 9], ['#b03a30', 4], ['#d4ae3a', 4], ['#3e8a52', 3]],
  pants: [['#1f2026', 18], ['#25324a', 18], ['#3d5a82', 18], ['#5a4230', 14], ['#a58b66', 14], ['#6e7278', 12], ['#d6d3cb', 3], ['#3e8a52', 3]],
  accents: ['#b03a30', '#d4ae3a', '#3e8a52'], skins: ['#e8b98f', '#c58c5c', '#8d5a3b', '#ebc29c', '#d9a066', '#6b4630', '#e2b48e', '#b9835a'],
};
const bag = list => list.flatMap(([c, w]) => Array(w).fill(c));
const CALM_SHIRT_BAG = bag(CALM.shirts), CALM_PANT_BAG = bag(CALM.pants), CALM_NEUTRAL_SHIRTS = CALM.shirts.filter(([c]) => !CALM.accents.includes(c)).map(([c]) => c), CALM_NEUTRAL_PANTS = CALM.pants.filter(([c]) => !CALM.accents.includes(c)).map(([c]) => c);

// R2c D14 (owner 2026-12-04): THE HERO STANDS OUT. Crowd clothing = light and mid tones (cream, light grey, tan, sage, soft brown, muted white); no navy, no near-black tops; at most 10 % of
// the tops in the blue family, and none within `blueAround` discs (the hero's 3 m and everything in his frame): his periwinkle sweater is the only blue in view. Opt-in: crowdRows
// `colors: 'calm14'` (CALM above stays for the frozen golden history). Weights sum to 100 per bag (one draw per pick: layouts never change).
export const CALM14 = {
  shirts: [['#e6dfc8', 16], ['#c3c5c7', 15], ['#bfa27a', 15], ['#9fb094', 14], ['#9a7a5f', 14], ['#ecebe6', 14], ['#7d9bbd', 6], ['#d8c9a8', 6]],
  pants: [['#8a7b66', 18], ['#a58b66', 16], ['#c9c3b4', 16], ['#6e7278', 14], ['#7a6a58', 14], ['#8f9298', 12], ['#5f6670', 10]],
  skins: CALM.skins,
};
// blue family: hue 190–260° with saturation ≥ .12 (grey-blues count, the hero's periwinkle #8F98BA is hue 229°)
export const isBlue = hex => { const [h, s] = hexToHsl(hex); return h >= 190 && h <= 260 && s >= .12; };
const CALM14_SHIRT_BAG = bag(CALM14.shirts), CALM14_PANT_BAG = bag(CALM14.pants), CALM14_NEUTRAL = CALM14.shirts.filter(([c]) => !isBlue(c)).map(([c]) => c);

// ---- formation (pure) ---------------------------------------------------------------------------------------------------------
// Footprint of a member: the R6 shoulder line (4 studs incl. arms) × body depth (1 stud), scaled, oriented by yaw.
export const FOOT = {w: 4, d: 1};
function corners(m) { const c = Math.cos(m.yaw), s = Math.sin(m.yaw), hw = FOOT.w / 2 * m.scale, hd = FOOT.d / 2 * m.scale;
  // local x (shoulders) → world (c, -s); local z (facing) → world (s, c)   (same convention as look5.memberParts)
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [m.x + c * a * hw + s * b * hd, m.z - s * a * hw + c * b * hd]); }
const segDist = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz); };
const inside = (p, q) => { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); s += cr > 0 ? 1 : -1; } return Math.abs(s) === 4; };
// shortest distance between two members' oriented footprints (0 when they overlap)
export function footGap(a, b) {
  const A = corners(a), B = corners(b); if (A.some(p => inside(p, B)) || B.some(p => inside(p, A))) return 0;
  let d = Infinity; for (let i = 0; i < 4; i++) for (const p of B) d = Math.min(d, segDist(p, A[i], A[(i + 1) % 4]));
  for (let i = 0; i < 4; i++) for (const p of A) d = Math.min(d, segDist(p, B[i], B[(i + 1) % 4])); return d;
}
export function minGap(members) { let g = Infinity; const R = 6.5;
  for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) { const a = members[i], b = members[j]; if (Math.abs(a.x - b.x) > R || Math.abs(a.z - b.z) > R) continue; g = Math.min(g, footGap(a, b)); }
  return g; }
// Rows facing `face` [x, z], from the front row z = rect.z0 (nearest the target) to the back z = rect.z1; row pitch eases from
// `pitch[0]` (front, loose) to `pitch[1]` (back, dense); seats along a row every `seat[0]` → `seat[1]` studs (× scale), alternate rows
// staggered by half a seat; small jitter; a seat is dropped unless its footprint clears every placed one by `gap`, the `avoid` discs
// and the rect. Everyone faces the target along the row axis, turned `aim` toward it. turnBack = {rows, share}: in the last `rows` rows that share looks back (yaw toward `lookBack` [x, z]).
// S2 (owner decision 2026-12-03): mode 'crowd' = a BACKGROUND crowd packed shoulder to shoulder: gap 0.3 studs (never an intersection,
// footGap > 0), tighter rows / seats and smaller jitter (CROWD_MODE); the default mode 'staged' keeps the 1.2-stud gap for acting groups (E11).
export const CROWD_MODE = {staged: {gap: 1.2, pitch: [3.3, 2.3], seat: [6.0, 5.2], jitter: [.07, .35, .16]}, crowd: {gap: .3, pitch: [1.55, 1.45], seat: [4.4, 4.25], jitter: [.03, .08, .08]}};
export function crowdRows({mode = 'staged', colors = 'calm', calmAround = [], blueAround = [], satRange = LOOK5.crowdSatRange, n = 9999, rect, face, gap = CROWD_MODE[mode].gap, pitch = CROWD_MODE[mode].pitch, seat = CROWD_MODE[mode].seat, jitter = CROWD_MODE[mode].jitter, scale = [.86, 1], avoid = [], seed = 5, turnBack = null, lookBack = null, aim = .12, poses = null, sat = LOOK5.crowdSat, paint = false}) {
  const R = rng(seed), out = [], pick = a => a[Math.floor(R() * a.length)], c14 = colors === 'calm14';
  const P = poses ?? {idle: 6, cheer: 2, wave: 1, point: 1, phone: 1, hips: 1}, bag = Object.entries(P).flatMap(([k, w]) => Array(w).fill(k));
  const depth = rect.z1 - rect.z0; let z = rect.z0 + 1, row = 0; const rowsZ = [];
  while (z < rect.z1 - .5) { rowsZ.push(z); const k = (z - rect.z0) / depth; z += pitch[0] + (pitch[1] - pitch[0]) * k; }
  const nearby = []; const grid = new Map(), key = (x, z) => `${Math.floor(x / 7)},${Math.floor(z / 7)}`;
  const neighbours = m => { const out2 = []; const gx = Math.floor(m.x / 7), gz = Math.floor(m.z / 7); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out2.push(...(grid.get(`${gx + a},${gz + b}`) ?? [])); return out2; };
  for (const rz of rowsZ) {
    const k = (rz - rect.z0) / depth, step = seat[0] + (seat[1] - seat[0]) * k, off = (row % 2) * step / 2 + (R() - .5) * step * .3, back = turnBack && row >= rowsZ.length - turnBack.rows;
    for (let x = rect.x0 + step / 2 + off; x < rect.x1 - step / 4; x += step) {
      const s = +(scale[0] + R() * (scale[1] - scale[0])).toFixed(3), px = x + (R() - .5) * step * jitter[0], pz = rz + (R() - .5) * jitter[1];
      const turn = back && R() < turnBack.share;
      const to = turn && lookBack ? lookBack : face, full = Math.atan2(to[0] - px, to[1] - pz), axis = Math.atan2(face[0] - (rect.x0 + rect.x1) / 2, face[1] - rz);
      // rows square to the target: everyone faces the row axis, turned `aim` of the way toward the target itself (keeps the rows clear)
      const ax = turn ? axis + Math.PI : axis;   // turned: about face, square to the row, then `aim` toward lookBack
      const yaw = ax + aim * Math.atan2(Math.sin(full - ax), Math.cos(full - ax)) + (R() - .5) * jitter[2];
      const fit = pick(OUTFITS), hairless = R() < .08;
      const m = {x: +px.toFixed(3), z: +pz.toFixed(3), yaw: +yaw.toFixed(4), scale: s, row, pose: turn ? 'idle' : pick(bag), turned: !!turn,
        skin: pick(colors === 'calm' || c14 ? CALM.skins : CROWD_SKINS), shirtFab: fit[0], shirt: c14 ? pick(CALM14_SHIRT_BAG) : colors === 'calm' ? pick(CALM_SHIRT_BAG) : colors === 'classic' ? classicColour(pick(CLASSIC_SHIRTS), satRange) : muted(pick(fit[1]), sat), pantFab: fit[2], pants: c14 ? pick(CALM14_PANT_BAG) : colors === 'calm' ? pick(CALM_PANT_BAG) : colors === 'classic' ? classicColour(pick(CLASSIC_PANTS), satRange) : muted(pick(fit[3]), sat), sleeve: R() < fit[4],
        hairStyle: hairless ? null : pick(HAIR_STYLES), hairColor: pick(HAIR_COLOURS), hair: null, hat: false};
      if (colors === 'calm' && calmAround.some(a => Math.hypot(m.x - a.at[0], m.z - a.at[1]) < a.r)) { const k = out.length; if (CALM.accents.includes(m.shirt)) m.shirt = CALM_NEUTRAL_SHIRTS[k % CALM_NEUTRAL_SHIRTS.length]; if (CALM.accents.includes(m.pants)) m.pants = CALM_NEUTRAL_PANTS[k % CALM_NEUTRAL_PANTS.length]; }
      if (c14 && isBlue(m.shirt) && blueAround.some(a => Math.hypot(m.x - a.at[0], m.z - a.at[1]) < a.r)) m.shirt = CALM14_NEUTRAL[out.length % CALM14_NEUTRAL.length];   // D14: no blue top near the hero or in his frame
      m.accent = c14 ? isBlue(m.shirt) : colors === 'calm' && (CALM.accents.includes(m.shirt) || CALM.accents.includes(m.pants));
      const cs = corners(m);
      if (cs.some(([cx, cz]) => cx < rect.x0 || cx > rect.x1 || cz < rect.z0 || cz > rect.z1)) continue;
      if (avoid.some(a => cs.concat([[m.x, m.z]]).some(([cx, cz]) => Math.hypot(cx - a.at[0], cz - a.at[1]) < a.r))) continue;
      if (neighbours(m).some(o => footGap(m, o) < gap)) continue;
      out.push(m); const kk = key(m.x, m.z); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(m); nearby.push(m);
    }
    row++;
  }
  // keep the n nearest the target (front first) when over budget
  const res = out.length > n ? out.sort((a, b) => a.z - b.z).slice(0, n) : out;
  if (paint) res.forEach((m, i) => { m.paint = crowdDetail(i, seed); });   // H1d (opt-in): own hash, never the layout RNG, so layouts are unchanged
  return res;
}
// Assembly check (owner: "any gap or tilt = fix memberParts"), in studs / degrees: every joint point measured back from the part
// matrices (limb centre + its local up axis × hang) vs where it belongs (hips on the torso bottom, shoulders on the torso sides .5
// below the top, neck on the torso top), the resting arm top vs the torso top, and head + torso uprightness.
export function memberJoints(m) {
  const P = memberParts({...m, hair: null}), s = m.scale, c = Math.cos(m.yaw), sn = Math.sin(m.yaw);
  const W = (lx, ly, lz) => [m.x + (c * lx + sn * lz) * s, ly * s, m.z + (-sn * lx + c * lz) * s];
  const along = (a, k) => [a[12] + a[4] * k, a[13] + a[5] * k, a[14] + a[6] * k];   // centre + k × the scaled local-y axis
  const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const J = {legL: [W(-.5, 2, 0), .5], legR: [W(.5, 2, 0), .5], armL: [W(-1.5, 3.5, 0), .25], armR: [W(1.5, 3.5, 0), .25]};   // [joint, hang / limb height]
  let gap = 0; for (const [k, [j, h]] of Object.entries(J)) gap = Math.max(gap, d(along(P[k], h), j));
  gap = Math.max(gap, d(along(P.head, -.5), W(0, 4, 0)), d(along(P.torso, -.5), W(0, 2, 0)), d(along(P.torso, .5), W(0, 4, 0)));
  const rest = memberParts({...m, pose: 'idle', hair: null}); gap = Math.max(gap, Math.abs(along(rest.armL, .5)[1] - 4 * s), Math.abs(along(rest.armR, .5)[1] - 4 * s));
  const up = a => Math.acos(Math.min(1, a[5] / Math.hypot(a[4], a[5], a[6]))) * 180 / Math.PI;
  return {gap: +gap.toFixed(4), tilt: +Math.max(up(P.head), up(P.torso)).toFixed(3)};
}

// ---- fabrics (browser, canvas) ------------------------------------------------------------------------------------------------
const FAB = {};
// greyscale weave height h(x, y) ∈ [0, 1] on a 256² tile + an albedo pattern a(x, y) (1 = the instance colour), per kind
function fabricField(kind, N, R) {
  const h = new Float32Array(N * N), a = new Float32Array(N * N).fill(1), noise = Array.from({length: 64 * 64}, () => R());
  const nz = (x, y, f) => { const u = x / N * f, v = y / N * f, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, G = (p, q) => noise[((q % 64 + 64) % 64) * 64 + ((p % 64 + 64) % 64)];
    const A = G(i, j) + (G(i + 1, j) - G(i, j)) * fu, B = G(i, j + 1) + (G(i + 1, j + 1) - G(i, j + 1)) * fu; return A + (B - A) * fv; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, n1 = nz(x, y, 32), n2 = nz(x, y, 8); let H = .5, A = 1;
    if (kind === 'jersey') { const col = x % 8, row = y % 6; H = .5 + .45 * Math.sin(Math.PI * (col < 4 ? (col + row * .5) / 4 : (8 - col + row * .5) / 4)); A = .9 + .1 * n1; }
    if (kind === 'fleece') { H = .3 + .7 * nz(x, y, 48) * nz(x + 31, y + 17, 20); A = .86 + .2 * n2; }
    if (kind === 'wool' || kind === 'chino' || kind === 'denim') { const p = kind === 'chino' ? 5 : 6, t = ((x + y) % p) / p; H = .5 + .5 * Math.sin(t * Math.PI * 2) * (kind === 'chino' ? .6 : 1);
      A = kind === 'denim' ? .78 + .3 * (t < .35 ? 1 : 0) * (.5 + n1) : kind === 'wool' ? .82 + .26 * nz(x, y, 64) : .92 + .08 * n1; }
    if (kind === 'oxford') { const bx = Math.floor(x / 3) % 2, by = Math.floor(y / 3) % 2; H = bx ^ by ? .8 : .3; A = bx ^ by ? 1.04 : .9; }
    if (kind === 'canvas') { H = ((x % 4 < 2) ^ (y % 4 < 2)) ? .75 : .35; A = .9 + .14 * n2; }
    if (kind === 'corduroy') { H = .5 + .5 * Math.cos((x % 10) / 10 * Math.PI * 2); A = .88 + .14 * H; }
    if (kind === 'plaid') { const s1 = (x % 64) < 14, s2 = (y % 64) < 14, t1 = (x % 64) > 40 && (x % 64) < 44, t2 = (y % 64) > 40 && (y % 64) < 44, t = ((x + y) % 4) / 4;
      H = .5 + .4 * Math.sin(t * Math.PI * 2); A = (s1 && s2 ? .55 : s1 || s2 ? .76 : 1) * (t1 || t2 ? 1.22 : 1); }
    if (kind === 'stripe') { const c = y % 32; H = .5 + .4 * Math.sin(((x + y) % 4) / 4 * Math.PI * 2); A = c < 9 ? 1.22 : c < 11 ? .7 : .92 + .05 * n1; }
    if (kind === 'leather') { H = .5 + .5 * nz(x, y, 40); A = .9 + .12 * n2; }
    h[i] = H; a[i] = A * (.95 + .1 * (n2 - .5));
  }
  return {h, a};
}
export function fabricTextures(T, kind) {
  if (FAB[kind]) return FAB[kind];
  const N = 256, {h, a} = fabricField(kind, N, rng(17 + kind.length * 7 + kind.charCodeAt(0)));
  const mk = fill => { const c = document.createElement('canvas'); c.width = c.height = N; const ctx = c.getContext('2d'), im = ctx.createImageData(N, N); fill(im.data); ctx.putImageData(im, 0, 0); return c; };
  const albedo = mk(d => { for (let i = 0; i < N * N; i++) { const v = Math.min(255, Math.round(205 * a[i])); d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v; d[4 * i + 3] = 255; } });
  const H = (x, y) => h[((y + N) % N) * N + ((x + N) % N)], k = kind === 'leather' ? 1.2 : 2.6;
  const normal = mk(d => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = 4 * (y * N + x);
    d[i] = (-dx / l * .5 + .5) * 255; d[i + 1] = (dy / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255; } });
  const map = new T.CanvasTexture(albedo), nmap = new T.CanvasTexture(normal);
  map.colorSpace = T.SRGBColorSpace; nmap.colorSpace = T.NoColorSpace; for (const t of [map, nmap]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; }
  return (FAB[kind] = {map, normalMap: nmap, roughness: {leather: .5, jersey: .82, fleece: .95, wool: .9, denim: .85, chino: .85, oxford: .8, canvas: .9, corduroy: .9, plaid: .88, stripe: .84}[kind] ?? .85});
}
// 1/(mean albedo) so a fabric keeps the instance colour's brightness on average (albedo canvas mean ≈ 205/255 × a)
const GAIN = 255 / 205;
function fabricMaterial(T, kind, repeat = 3) {
  const F = fabricTextures(T, kind), map = F.map.clone(), nm = F.normalMap.clone(); map.repeat.set(repeat, repeat); nm.repeat.set(repeat, repeat); map.needsUpdate = nm.needsUpdate = true;
  const m = new T.MeshStandardMaterial({map, normalMap: nm, normalScale: new T.Vector2(.7, .7), roughness: F.roughness, metalness: 0, envMapIntensity: .9});
  m.color.setScalar(GAIN); m.name = 'fabric:' + kind; return m;
}
// Fabric on an actor's clothing materials by colour: map = {'#2b2d33': 'wool', …} (hex, case-free); skin colours are left plastic.
export function fabric5(T, root, map, {repeat = 2.5, normal = .8} = {}) {   // S2: normal (opt-in) deepens the weave
  const want = Object.fromEntries(Object.entries(map).map(([k, v]) => [k.toLowerCase().replace('#', ''), v])), done = new Map(); let n = 0;
  root.traverse(o => { if (!o.isMesh || o.name === 'face_decal') return;
    const swap = m => { if (!m?.isMeshStandardMaterial || !m.color) return m; const k = want[m.color.getHexString()]; if (!k) return m;
      if (!done.has(m)) { const F = fabricTextures(T, k), c = m.clone(), mp = F.map.clone(), nm = F.normalMap.clone(); mp.repeat.set(repeat, repeat); nm.repeat.set(repeat, repeat); mp.needsUpdate = nm.needsUpdate = true;
        Object.assign(c, {map: mp, normalMap: nm, roughness: F.roughness, metalness: 0}); c.normalScale = new T.Vector2(normal, normal); c.color.multiplyScalar(GAIN); c.name = 'fabric:' + k; c.needsUpdate = true; done.set(m, c); n++; }
      return done.get(m); };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material); });
  return {fabrics: n};
}

// ---- browser: instanced crowd -------------------------------------------------------------------------------------------------
function faceTexture(T, only = null) {   // classic smile, the look5 face (black eyes + arc), transparent; only 'brows' = the HERO v2 dash brows alone, WHITE (tinted per member by the instance colour)
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  if (only === 'brows') { const ew = 18, len = 1.6 * ew, th = .45 * ew, cy = 50 - 15 - 30 * .6 - th / 2; x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineWidth = th; for (const cx of [100, 156]) { x.beginPath(); x.moveTo(cx - (len - th) / 2, cy + 1.5); x.lineTo(cx + (len - th) / 2, cy - 1.5); x.stroke(); } }   // inner ends up ~6° (soft)
  else { x.fillStyle = '#141414'; x.beginPath(); x.ellipse(100, 50, 9, 15, 0, 0, Math.PI * 2); x.ellipse(156, 50, 9, 15, 0, 0, Math.PI * 2); x.fill();
    x.lineWidth = 8; x.lineCap = 'round'; x.strokeStyle = '#141414'; x.beginPath(); x.arc(128, 66, 30, .18 * Math.PI, .82 * Math.PI); x.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
// crowd brows: the member's hair colour, a little darker (hairless: a dark skin tone)
export const browColour = m => { const c = new (class { constructor(h) { const n = parseInt(h.replace('#', ''), 16); this.r = (n >> 16 & 255); this.g = (n >> 8 & 255); this.b = (n & 255); } })(m.hairStyle ? m.hairColor : '#4a3a30'); return '#' + [c.r, c.g, c.b].map(v => Math.round(v * .78).toString(16).padStart(2, '0')).join(''); };
// members from crowdRows → Group of InstancedMeshes: lathe heads, curved faces, hair per style, torso/arms/legs per fabric, skin arms.
// R1 (opt-in `robloxHair`: [{id, geo, mat}] from engine/roblox.js robloxHair, owner D8): each member with hair wears a real Roblox hair
// accessory picked by seed (roblox.js hairPick, own hash: layouts unchanged), welded at the classic head frame; hairless members stay bald.
export async function buildCrowd5(T, members, {bevel = LOOK5.bevel, hairTier = 'mid', fabrics = false, brows = false, paint = false, robloxHair = null, hairSeed = 5, facePack = null} = {}) {
  const {RoundedBoxGeometry} = await import('three/addons/geometries/RoundedBoxGeometry.js'), {headGeometry, HEAD} = await import('../avatar-style/body.js'), {hair4Geometry} = await import('../avatar-style/hair4.js');
  const group = new T.Group(); group.name = 'crowd5b'; const M = new T.Matrix4(), M2 = new T.Matrix4(), C = new T.Color(), C2 = new T.Color(), n = members.length;
  const plasticM = () => new T.MeshPhysicalMaterial({roughness: LOOK5.plastic.roughness, metalness: 0, envMapIntensity: LOOK5.plastic.envMapIntensity, specularIntensity: LOOK5.plastic.specularIntensity, clearcoat: 0}), cloth = (k, rep) => fabrics ? fabricMaterial(T, k, rep) : plasticM();
  const box = s => new RoundedBoxGeometry(1, 1, 1, 2, bevel * Math.min(...s) / Math.max(...s));
  const mk = (name, geo, mat, count) => { const im = new T.InstancedMesh(geo, mat, Math.max(1, count)); im.name = 'crowd5b:' + name; im.castShadow = true; im.receiveShadow = true; im.count = 0; group.add(im); return im; };
  const add = (im, mat, col) => { im.setMatrixAt(im.count, mat); im.setColorAt(im.count, col?.isColor ? col : C.set(col)); im.count++; };
  // heads: classic lathe head (head-centre origin, radius .625) — the member's head part matrix minus its box scale
  const hg = headGeometry('hero').clone(); const heads = mk('head', hg, plasticM(), n);
  const fg = new T.CylinderGeometry(HEAD.radius + .012, HEAD.radius + .012, .78, 16, 1, true, -50 * Math.PI / 180, 100 * Math.PI / 180); fg.scale(1, 1, HEAD.depth);
  const faces = mk('faces', fg, new T.MeshStandardMaterial({map: faceTexture(T), transparent: true, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}), n); faces.castShadow = false;
  // R2a D11 (opt-in `facePack: {faces: {name: image}, mix: [[name, weight]], seed}`): each member wears one face of AltiWyre's Face Pack (engine/facepack.js), picked by a seeded hash
  // from the weighted mix (mostly calm neutral); the pack faces carry their own brows, so the dash-brow layer is skipped. Layouts unchanged (own hash).
  // REEL v2B (opt-in member field `packFace`: a face name the facePack.faces map holds): that member wears THAT face (the board's per-person face); the rest keep the hash
  const fpNames = facePack ? [...facePack.mix.map(x => x[0]), ...members.map(m => m.packFace).filter(Boolean)].filter(k => facePack.faces[k]) : [], fpW = facePack ? facePack.mix.filter(x => facePack.faces[x[0]]) : [], fpTot = fpW.reduce((a, x) => a + x[1], 0);
  let fpOf = i => { let h = ((i + 1) * 2654435761 + (facePack.seed ?? 5) * 40503) >>> 0; h = ((h ^ (h >>> 15)) * 2246822519) >>> 0; let u = (h % 10007) / 10007 * fpTot; for (const [k, w] of fpW) { if (u < w) return k; u -= w; } return fpW[0][0]; };
  const fpHash = fpOf; fpOf = i => { const k = members[i].packFace; return k && facePack.faces[k] ? k : fpHash(i); };
  const fpCount = k => members.filter((m, i) => fpOf(i) === k).length, fpTex = k => { const t = new T.CanvasTexture(facePack.faces[k]); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const fpInst = facePack ? Object.fromEntries([...new Set(fpNames)].map(k => [k, mk('faces:' + k, fg, new T.MeshStandardMaterial({map: fpTex(k), transparent: true, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}), fpCount(k))])) : null;
  if (fpInst) { faces.visible = false; for (const k in fpInst) fpInst[k].castShadow = false; }
  const browInst = brows && !facePack ? mk('brows', fg, new T.MeshStandardMaterial({map: faceTexture(T, 'brows'), transparent: true, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3}), n) : null; if (browInst) browInst.castShadow = false;
  const kinds = s => [...new Set(members.map(s))];
  // H1d clothing PAINT (opt-in): torsos split by printed detail (`kind:tone`, or 'plain' = solid base); each variant owns one atlas texture (engine/paint5.js, ≥ 128 px / stud);
  // sleeves and trousers stay solid-colour paint. The instance colour tints the (grey) paint; the light tone is gained back so the shirt keeps its colour.
  const PT = paint ? crowdPaintTextures(T) : null, tk = m => paint ? (m.paint ? m.paint.kind + ':' + m.paint.tone : 'plain') : m.shirtFab, pk = m => paint ? 'solid' : m.pantFab, sk = m => paint ? 'solid' : m.shirtFab;
  const torsoGeo = () => { const g = box(R6P.torso); if (!paint) return g; return atlasUV(g.clone(), DIMS.torso); };
  const torsoMat = k => { if (!paint || k === 'plain') return cloth(k, 2); const m = plasticM(); m.map = PT.get(k); m.name = 'paint:' + k; return m; };
  const torso = Object.fromEntries(kinds(tk).map(k => [k, mk('torso:' + k, k === 'plain' || !paint ? box(R6P.torso) : torsoGeo(), torsoMat(k), members.filter(m => tk(m) === k).length)]));
  const sleeves = Object.fromEntries(kinds(sk).map(k => [k, mk('arms:' + k, box(R6P.limb), cloth(k, 1.5), 2 * members.filter(m => sk(m) === k && m.sleeve).length)]));
  const legs = Object.fromEntries(kinds(pk).map(k => [k, mk('legs:' + k, box(R6P.limb), cloth(k, 1.5), 2 * members.filter(m => pk(m) === k).length)]));
  const skinArms = mk('arms:skin', box(R6P.limb), plasticM(), 2 * members.filter(m => !m.sleeve).length);
  const hairMat = plasticM();   // S2b: one solid colour per head (the instance colour), no strand shading
  const rbx = robloxHair?.length ? (await import('./roblox.js')).hairPick : null, rbxOf = new Map();
  if (rbx) members.forEach((m, i) => { if (m.hairStyle) rbxOf.set(m, rbx(robloxHair, i, hairSeed)); });
  const rbxInst = Object.fromEntries((robloxHair ?? []).map(h => [h.id, mk('roblox-hair:' + h.id, h.geo, h.mat, [...rbxOf.values()].filter(x => x === h).length)]));
  const hair = rbx ? {} : Object.fromEntries(kinds(m => m.hairStyle).filter(Boolean).map(k => { const g = hair4Geometry(k, '#a8a8a8', hairTier).clone(); g.deleteAttribute('color'); return [k, mk('hair:' + k, g, hairMat, members.filter(m => m.hairStyle === k).length)]; }));
  members.forEach((m, mi) => {
    const P = memberParts({...m, hair: null}), s = m.scale;
    // head: rotation from the head box matrix, uniform member scale, centre .58 above the torso top (classic head pivot)
    M.fromArray(P.head); const e = M.elements; for (let c = 0; c < 3; c++) { const L = Math.hypot(e[c * 4], e[c * 4 + 1], e[c * 4 + 2]); for (let r = 0; r < 3; r++) e[c * 4 + r] *= s / L; }
    e[13] = (4 + HEAD.centre) * s; add(heads, M, m.skin); if (fpInst) add(fpInst[fpOf(mi)], M, '#ffffff'); else add(faces, M, '#ffffff'); if (browInst) add(browInst, M, browColour(rbxOf.get(m)?.tone ? {...m, hairColor: rbxOf.get(m).tone} : m)); if (rbxOf.has(m)) add(rbxInst[rbxOf.get(m).id], M, '#ffffff'); else if (m.hairStyle) add(hair[m.hairStyle], M, m.hairColor);
    M2.fromArray(P.torso); add(torso[tk(m)], M2, m.paint?.tone === 'light' ? C2.set(m.shirt).multiplyScalar(toneGain('light')) : m.shirt);
    for (const k of ['armL', 'armR']) { M2.fromArray(P[k]); if (m.sleeve) add(sleeves[sk(m)], M2, m.shirt); else add(skinArms, M2, m.skin); }
    for (const k of ['legL', 'legR']) { M2.fromArray(P[k]); add(legs[pk(m)], M2, m.pants); }
  });
  group.traverse(im => { if (!im.isInstancedMesh) return; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = false; });
  group.userData = {members: n, draws: group.children.length, hairStyles: Object.keys(hair).length, robloxHairs: rbx ? new Set([...rbxOf.values()].map(h => h.id)).size : 0, shirtFabrics: Object.keys(torso).length, pantFabrics: Object.keys(legs).length,
    outfits: new Set(members.map(m => m.shirtFab + '/' + m.pantFab + '/' + m.shirt + '/' + m.pants)).size, paint: paint ? {details: members.filter(m => m.paint).length, variants: kinds(tk).length} : null};
  return group;
}

// ---- S2: vinyl skin (opt-in) ----------------------------------------------------------------------------------------------------
// The hero's untextured plastic (head, arms, legs in skin colour) gets a real moulded-vinyl surface: low-frequency mottling + a fine
// orange-peel grain + a mid-frequency moulding grain in the albedo (±5 %), the same grain as a normal map and a roughness map with soft smudges. Breaks the CU's flat
// yellow blob (S2 blob gate: no untextured area > 15 % of the frame; V2: every visible surface carries a texture). Classic face decal untouched.
const VINYL = {};
export function vinylTextures(T, {N = 512, seed = 29} = {}) {
  if (VINYL[N]) return VINYL[N];
  const R = rng(seed), G = 64, noise = Array.from({length: G * G}, () => R());
  const nz = (x, y, f) => { const u = x / N * f, v = y / N * f, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, s = t => t * t * (3 - 2 * t), a = s(fu), b = s(fv), g = (p, q) => noise[((q % G + G) % G) * G + ((p % G + G) % G)];
    const A = g(i, j) + (g(i + 1, j) - g(i, j)) * a, B = g(i, j + 1) + (g(i + 1, j + 1) - g(i, j + 1)) * a; return A + (B - A) * b; };
  const h = new Float32Array(N * N), al = new Float32Array(N * N), ro = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, peel = .55 * nz(x, y, 64) + .3 * nz(x + 7, y + 3, 128) + .15 * nz(x, y, 32), mott = nz(x + 101, y + 57, 6) * .6 + nz(x, y, 14) * .4, grain = .6 * nz(x + 13, y + 41, 40) + .4 * nz(x + 77, y + 5, 80);
    h[i] = .6 * peel + .4 * grain; al[i] = .92 + .07 * mott + .10 * (grain - .5) + .03 * (peel - .5); ro[i] = .38 + .16 * nz(x + 33, y + 91, 9) + .05 * peel; }
  const mk = fill => { const c = document.createElement('canvas'); c.width = c.height = N; const ctx = c.getContext('2d'), im = ctx.createImageData(N, N); fill(im.data); ctx.putImageData(im, 0, 0); return c; };
  const H = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  const albedo = mk(d => { for (let i = 0; i < N * N; i++) { const v = Math.min(255, Math.round(232 * al[i])); d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v; d[4 * i + 3] = 255; } });
  const normal = mk(d => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * 3, dy = (H(x, y + 1) - H(x, y - 1)) * 3, l = Math.hypot(dx, dy, 1), i = 4 * (y * N + x);
    d[i] = (-dx / l * .5 + .5) * 255; d[i + 1] = (dy / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255; } });
  const rough = mk(d => { for (let i = 0; i < N * N; i++) { const v = Math.round(255 * ro[i]); d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v; d[4 * i + 3] = 255; } });
  const map = new T.CanvasTexture(albedo), nmap = new T.CanvasTexture(normal), rmap = new T.CanvasTexture(rough);
  map.colorSpace = T.SRGBColorSpace; nmap.colorSpace = rmap.colorSpace = T.NoColorSpace; for (const t of [map, nmap, rmap]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; }
  return (VINYL[N] = {map, normalMap: nmap, roughnessMap: rmap});
}
// vinyl on an actor's materials whose colour is one of `skins` (hex list) — or, with no list, every plain (map-less) material that
// fabric5 did not dress; the face decal is skipped. → {vinyl: n materials}
export function vinyl5(T, root, {skins = null, repeat = 1.5, normal = .35} = {}) {
  const V = vinylTextures(T), want = skins && new Set(skins.map(k => k.toLowerCase().replace('#', ''))), done = new Map();
  root.traverse(o => { if (!o.isMesh || o.name === 'face_decal') return;
    const swap = m => { if (!m?.isMeshStandardMaterial || !m.color || m.map || String(m.name).startsWith('fabric:')) return m; if (want && !want.has(m.color.getHexString())) return m;
      if (!done.has(m)) { const c = m.clone(), mp = V.map.clone(), nm = V.normalMap.clone(), rm = V.roughnessMap.clone(); for (const t of [mp, nm, rm]) { t.repeat.set(repeat, repeat); t.needsUpdate = true; }
        Object.assign(c, {map: mp, normalMap: nm, roughnessMap: rm, roughness: 1}); c.normalScale = new T.Vector2(normal, normal); c.color.multiplyScalar(255 / 232); c.name = 'vinyl'; c.needsUpdate = true; done.set(m, c); }
      return done.get(m); };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material); });
  return {vinyl: done.size};
}
