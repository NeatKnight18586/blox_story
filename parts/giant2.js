// parts/giant2.js — GIANT DESIGN v2 (stories/last-floor/RIG_SCOUT.md, owner 2026-12-09), opt-in: createGiant(T, gltf, {G: GIANT_V2, bark}) (parts/giant.js calls dressV2).
// Our own design, no film reference: a muscular labourer, slightly stooped (centuries of holding the stalk); a weathered old farmer's face (deep wrinkles, a big
// crooked nose broken long ago = the GLB's base face, one old scar across the brow, sun-browned skin with pores and dirt in the creases, deep-set kind eyes,
// one lid lower); a thick tangled grey-brown beard + hair as HAIR CARDS (layered alpha strand strips, alpha-TESTED with depth write: no sorting, no shell look)
// with a few leaf bits caught in it; a patched leather tunic + wide belt over a linen shirt with rolled sleeves; bark plates + vines GROWN on his forearms and
// shoulders (the stalk's own CC0 bark material). Scariness 5/10: no snarl, teeth, warts or gore. Mist = SOFT FOG (unlit particles that fade near geometry by
// depth; never additive, never brighter than the sky behind them).
// The GLB (scripts/v2/giant.py --v2) carries the body, the base face, the 3 face variants (nose + brow morphs) and the second body take (morph bodyB). This file
// adds, per variant, the beard SHAPE (card morphs), so the 3 faces differ at a glance in silhouette (nose, brow, beard). Every map here is drawn by this file
// (procedural canvas: ours, CC0-compatible); the only image assets are the GLB's MakeHuman CC0 textures and the Poly Haven CC0 bark (assets/LICENSES.md).
// Pure part (Node-testable): GIANT_V2, beardLen, beardDir, fogLayout, fogGate. Render part: dressV2(T, kit, ctx) → the kit + {setBody, fog, dress, ...}.

import {solidGiantHair, scarAcrossBrow, vestLeather} from './giant2solid.js';

const D = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, f) => a + (b - a) * f, sm = x => x * x * (3 - 2 * x);

export const GIANT_V2 = {
  v2: true, height: 330, kidH: 5.2, palmK: 6, variants: ['faceA', 'faceB', 'faceC'], bodies: ['A', 'B'], shadowLayer: 2,
  // skin: the CC0 skin texture's own shading (luma) re-coloured sun-brown; wrap diffuse + a warm sss tint (the v1 kit shader), less sheen than v1 (weathered)
  skin: {tan: '#94694f', tanDeep: '#6a4a37', keep: .18, tint: '#ffffff', roughness: .66, sheen: .1, wrapDiffuseOnly: true, sheenColor: '#ffd8c0', sheenRoughness: .7, specularIntensity: .25, wrap: .32, sss: '#c8704e', sssK: .2, envMapIntensity: .9,
    normalScale: .7, map: 2048, pores: .55, dirt: .4},
  // face detail in FACE UNITS (a = toward his left eye, b = up; eye line b = 0, mouth b = -1): wrinkles (grooves in the normal map + darker dirt), the scar
  face: {wrinkle: 1, scar: {from: [.28, .30], to: [.50, -.40], w: .04}},
  hair: {tint: '#ffffff', roughness: .74, alphaTest: .42,   // (v1 field names kept: the v1 material pass reads them)
    colours: ['#8e8576', '#6c6356', '#a89f8f', '#544b40', '#c2b9a8', '#7a6f5f'], beardCards: 1500, scalpCards: 950, browCards: 0, seg: 6, leafK: .05,
    beardW: .26, scalpW: .34, scalpLen: [.55, .95], under: '#3a3129'},
  // beard shapes per face variant (× F = eye-to-mouth height): len at the chin centre, side = len at the jaw corner (× len), spread (outward splay), point (tips
  // converge on the centre line), fork (two points), curl (the tip's lift); so the three read apart as black silhouettes
  beards: {faceA: {len: 1.35, side: .75, spread: .45, point: 0, fork: 0, curl: .05, note: 'broad full spade'},
           faceB: {len: 2.3, side: .35, spread: -.1, point: .8, fork: 0, curl: 0, note: 'long pointed'},
           faceC: {len: .85, side: .95, spread: .75, point: 0, fork: .5, curl: .12, note: 'short wide forked'}},
  stoop: {A: 18, B: 9, neckBack: .8},   // deg the spine bows forward (spread over spine05 → spine01); the neck takes back neckBack of it so he still looks ahead
  outfit: {leather: '#6a4a31', leatherDark: '#4a3322', patch: ['#7b5a3c', '#5a3d27', '#86674a', '#4d3826'], stitch: '#d9c9a3', linen: '#b8ab92', belt: '#3a2a1c', buckle: '#8d7d5a',
    hem: .385, beltY: .505, beltW: .028, thick: .007, flare: .05, roughness: .78},
  barkGrowth: {forearm: [.18, .98], shoulderR: .085, thick: .006, gap: .16, cell: 7, vines: 3, vineR: .0045, tint: '#8f9a70'},
  mist: {colour: '#eef1f6', opacity: 0, anchors: []},   // v1 mist cards OFF (they caught the sun: RIG-1 glowing dots); v2 = fog below
  fog: {colour: '#dfe5ec', alpha: .24, size: [.05, .11], soft: .04, near: .12, light: .55, anchors: [['wrist.R', 14, .07], ['lowerarm02.R', 8, .06], ['wrist.L', 10, .07], ['lowerarm02.L', 6, .06], ['spine03', 10, .14], ['pelvis.L', 6, .12], ['pelvis.R', 6, .12]], drift: .015},
  poses: {
    rest: {},
    openHand: {right: {hand: [-.12, .55, .26], palm: [0, 1, 0], curl: 8}},
    hug: {left: {hand: [.035, .62, .17], curl: 70}, right: {hand: [-.035, .63, .17], curl: 70}},
  },
};

// RIG-3 (opt-in, owner 2026-12-09: face A only): the same kit with the outfit fixed (O.v3: one smoothed vest from the shirt, spine-rigid, darker leather that
// never reads as skin, the body + shirt under it dropped, the shirt recoloured linen / trousers) and the scar ACROSS the brow (a diagonal cut over the brow ridge,
// forehead → outer eye corner, not a forehead line). The hug opens wider for the tangle (hands further apart and forward: the RIG-3 stalk is thicker).
export const GIANT_V3 = {...GIANT_V2, variants: ['faceA', 'faceB', 'faceC'],
  outfit: {...GIANT_V2.outfit, v3: true, leather: '#4e331f', leatherDark: '#33210f', patch: ['#6e4a2a', '#3f2a18', '#7d5a38', '#2f2014'], stitch: '#cdbb8e', linen: '#c9bc9e', trousers: '#4d4236',
    smooth: 16, vestW: 1.12, ease: .004, thick: .011},
  face: {...GIANT_V2.face, scar: {from: [.2, .36], to: [.6, -.34], w: .065, alpha: .75}},
  fog: {...GIANT_V2.fog, alpha: .32, size: [.06, .14], anchors: [['wrist.R', 20, .08], ['lowerarm02.R', 10, .07], ['wrist.L', 14, .08], ['lowerarm02.L', 8, .07], ['spine03', 8, .14], ['pelvis.L', 4, .12], ['pelvis.R', 4, .12]]},   // RIG-3: the fog round the hand reads (still soft: the fog gate holds)
  poses: {...GIANT_V2.poses, hugWide: {left: {hand: [.11, .6, .25], curl: 60}, right: {hand: [-.11, .61, .25], curl: 60}}},
};

// RIG-3b (opt-in, owner 2026-12-09, the short fix pass before the lock): the vest without the pocket / rivet fins and with a clean edge over the shirt (O.v3b),
// the shoulder bark on a spherical UV; the beard groom + spring bones and the RIG-2 fog density are added below (hair.groom, springs, fog).
export const GIANT_V3B = {...GIANT_V3,
  outfit: {...GIANT_V3.outfit, v3b: true, minIsland: .12, edgeSmooth: 12},
  // groom: 2.5× fewer beard cards, ~1.8× wider, tapered to a point (taper), lifted off the skin in layers (loft × H) for a full, heavy mass; darker roots
  // (rootDark at the root → 1 at the tip, fadePow); anisotropic highlight (aniso); dithered alpha between dither[0] and dither[1]. The side hair: the same, lighter.
  hair: {...GIANT_V3.hair, groom: {beardCards: 600, scalpCards: 620, beardW: .46, scalpW: .34, mustDark: .72, scalpLift: .06, scalpLenK: .8, scalpDark: .82, lenK: 1.05, taper: .7, converge: .5, base: '#8f877a', unify: .65, loft: .0025, rootDark: .42, fadePow: .75, strands: 260,
    aniso: .5, spec: .3, sheen: .12, roughness: .6, dither: [.2, .7]}},
  springs: {},   // BEARD_SPRINGS defaults (5 bones, dt 1/240, f0 1 Hz, ζ .75)
  fog: {...GIANT_V2.fog, light: .36},   // T10: back to the RIG-2 density (alpha .24, puffs .05–.11 H, RIG-2 anchors): RIG-3's denser fog read brighter than the farm sky (fog gate)
};

// RIG-3c (opt-in, owner 2026-12-10, the hair-only pass, then the giant LOCK): the all-cards beard / moustache / side + back hair are replaced by SOLID BASE
// volumes + edge cards (parts/hairsolid.js, parts/giant2solid.js: hair.solid), driven by the same spring bones (hairSpringRig: the RIG-3b bones + weight
// formula, applied to the base AND its cards); the brow scar ACROSS the left brow (face.scar.brow: a short diagonal + a break in the brow hair, the
// forehead streak gone); the vest's patched-leather texture (outfit.v3c: CC0 leather grain + procedural patches / stitches / scuffs, worn edges). Rig, body,
// face A, vest SHAPE and spring math unchanged.
export const GIANT_V3C = {...GIANT_V3B,
  hair: {...GIANT_V3B.hair, solid: {seed: 31, axisBack: 1.3, tile: 1.6, shadowPush: .25, colour: {root: '#2b241e', mid: '#6b6153', tip: '#a1968a'},
    beard: {smooth: 10, fill: 40, drape: .12, noRetreat: true, clump: {n: 9, amp: .05}, rootBand: .45, rootLift: .55, thetaMax: 98, backLimit: 1.25}, moustacheLip: true, moustacheFlow: true, moustacheOffset: true, moustache: {lump: .07},
    scalp: {axisBack: .9, fall: .4, min: .018, thick: .15, top: .95, topBack: .35, soft: .2, dive: .02, lump: .3, ear: [-.05, -.1, .5, .4], tone: .55, hem: .05, hemRag: .16, nape: .25, strands: {clumps: 24, groove: .2, grooveDark: .1, seed: 9}}, strands: {S: 1024, strands: 1500, clumps: 10},
    material: {roughness: .62, aniso: .45, spec: .3, sheen: .14, normalScale: .9}, cards: {band: .55, beard: 140, surface: 0, moustache: 5, mLen: [.1, .14], scalp: 220, minFade: .3, sideLat: .05},
    leaves: {beard: 6, scalp: 3, size: .13, colour: '#34491f'}}},
  face: {...GIANT_V3B.face, scar: {brow: true, at: .6, dx: .07, up: .06, down: .2, w: .035, gap: .05, colour: '168,122,100', alpha: .5, rim: .3, depth: .3}},
  outfit: {...GIANT_V3B.outfit, v3c: true, grain: 14, bump: 3, grainBump: .6, scuffs: 220, roughness: .86, noRoughMap: true, env: .5, stitchCol: '#bba67c', stitchStep: 1.6, stitchLen: 1.1, stitchW: .3,
    wear: {dark: .35, band: .025}, patchTones: ['#5c3d24', '#3c2817', '#6b4a2c', '#46301e', '#57392a'],
    patches: [[.44, .7, .075, .17], [.585, .5, .06, .13], [.3, .6, .05, .14], [.19, .42, .06, .16], [.53, .13, .065, .13]],
    seams: [[[.25, .3], [.25, .97]], [[.75, .3], [.75, .97]], [[.33, .87], [.42, .85], [.5, .845], [.58, .85], [.67, .87]]]},
};

// RIG-3d (opt-in, owner 2026-12-10, the TINY FIX after the giant LOCK; nothing else changes): no scalp edge cards rooted round the ears (the spiky dark
// tufts at both ears: hair.solid.cards.earClear = the ear ellipse of scalpFringe grown ×√k; the other cards keep their random draws, so every other card is
// unchanged), and the shoulder bark plates solid + darker (barkGrowth.shoulder3d: no crack-mask holes showing the white shirt = the "broken tile" look).
export const GIANT_V3D = {...GIANT_V3C,
  hair: {...GIANT_V3C.hair, solid: {...GIANT_V3C.hair.solid, cards: {...GIANT_V3C.hair.solid.cards, earClear: 1.8}}},
  barkGrowth: {...GIANT_V3C.barkGrowth, shoulder3d: {tint: '#5d6646', env: .55}},
};

// ---- pure: the beard shape. root (dx, dz in F units: |x from the centre line|, height above the mouth) → card length (× F) and its direction tweaks
export function beardLen(B, dx, dz) {
  const c = 1 - clamp(dx / .95), lenC = B.len * lerp(B.side, 1, Math.pow(c, B.point ? 1.6 : .8));   // longest at the chin centre, `side` at the jaw corner
  const fork = B.fork ? 1 - B.fork * Math.exp(-((dx - 0) ** 2) / .02) * .45 : 1;                    // a fork: the centre line a little shorter than both sides
  const must = dz > 0 ? .3 : 1;                                                                     // the moustache hangs short over the lip
  return Math.max(.12, lenC * fork * must);
}
// direction (x = outward sign, y = up, z = forward) for a root at signed dx: down, out by spread, in toward the centre by point, a little forward
export function beardDir(B, sdx, dz) { const out = B.spread * clamp(sdx / .9, -1, 1) * .55, pin = -B.point * clamp(sdx / .9, -1, 1) * .45; return [out + pin, -1, dz > 0 ? .15 : .32]; }
// fog puffs: deterministic per anchor (bone, count, size × height) → [{bone, k, off: [x, y, z] (× height), size, phase}]
export function fogLayout(G = GIANT_V2) { const out = []; let sd = 17; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (const [bone, n, r] of G.fog.anchors) for (let k = 0; k < n; k++) { const a = rnd() * 2 * Math.PI, z = rnd() * 2 - 1, q = Math.sqrt(1 - z * z), rr = r * Math.cbrt(rnd());
    out.push({bone, k, off: [Math.cos(a) * q * rr, z * rr * .7, Math.sin(a) * q * rr], size: lerp(G.fog.size[0], G.fog.size[1], rnd()), phase: rnd() * 2 * Math.PI}); } return out; }
// the fog gate (RIG-2): inside the region round the hands, no 5 × 5 cluster of pixels brighter than the sky there (luma, 0..255); sky = pixels with no geometry
export function fogGate(luma, sky, w, h, region, skyLuma = luma) {   // skyLuma: the reference frame (the same frame without the fog)
  const [x0, y0, x1, y1] = region.map(Math.round); let skyN = 0, skyS = 0, skyMax = 0, worst = 0, at = null; const S = [];
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) { const i = y * w + x; if (sky[i]) { skyN++; skyS += skyLuma[i]; S.push(skyLuma[i]); } }
  S.sort((a, b) => a - b); const skyRef = S.length >= 20 ? S[Math.floor(S.length * .95)] : null;
  if (skyRef == null) { for (let i = 0; i < w * h; i++) if (sky[i]) S.push(skyLuma[i]); S.sort((a, b) => a - b); }
  const ref = skyRef ?? (S.length ? S[Math.floor(S.length * .95)] : 255);
  for (let y = Math.max(2, y0); y < Math.min(h - 2, y1); y++) for (let x = Math.max(2, x0); x < Math.min(w - 2, x1); x++) { let m = 255; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) m = Math.min(m, luma[(y + dy) * w + x + dx]);
    if (m > worst) { worst = m; at = [x, y]; } }
  return {skyRef: ref, skyLocal: skyRef != null, worstCluster: worst, at, pass: worst <= ref + 2};
}

// ---- pure: BEARD SPRING BONES (RIG-3b, opt-in G.springs). K bones hang down the beard; per axis (side = swing toward the giant's +x, fore = toward +z)
// each bone's absolute angle θk follows its parent's (θ−1 = the head) through a damped spring, and the chin's own acceleration (the head turning about the
// neck, breathing) swings the first bone like a pendulum (−a / L): the beard lags, overshoots a little and settles; a slight two-sine wind on top.
// STATELESS IN t (LESSONS 10): beardSim re-simulates from the shot start (t = 0) at the fixed step dt for any t, so a farm shard that renders frame t alone
// gets exactly the angles of frame t inside a full run; beardRunner is the same arithmetic stepping forward (the in-run path), the test proves them equal.
// motion(t) → {yaw, pitch} (deg) = the head's turn in the shot. Units: F (eye-to-mouth height) for lengths, radians out.
export const BEARD_SPRINGS = {K: 5, dt: 1 / 240, f0: 1, fall: .05, zeta: .75, gain: .45, chin: 1.6, seg: .5, breath: {hz: .22, amp: .035}, wind: {amp: .15, hz: [.31, .73]}, maxTipDeg: 8};
export function beardDrive(S, motion, t) { const m = motion(t), y = (m.yaw ?? 0) * D, p = (m.pitch ?? 0) * D, b = S.breath.amp * Math.sin(2 * Math.PI * S.breath.hz * t);
  return [S.chin * Math.sin(y), S.chin * (1 - Math.cos(y)) + S.chin * Math.sin(p) + b]; }
function beardInit(S) { return {n: 0, th: [new Float64Array(S.K), new Float64Array(S.K)], om: [new Float64Array(S.K), new Float64Array(S.K)]}; }
function beardStep(S, motion, st) { const dt = S.dt, t = st.n * dt, x0 = beardDrive(S, motion, t - dt), x1 = beardDrive(S, motion, t), x2 = beardDrive(S, motion, t + dt);
  for (let ax = 0; ax < 2; ax++) { const acc = (x2[ax] - 2 * x1[ax] + x0[ax]) / (dt * dt), th = st.th[ax], om = st.om[ax];
    for (let k = 0; k < S.K; k++) { const w = 2 * Math.PI * S.f0 * (1 - S.fall * k), pt = k ? th[k - 1] : 0, po = k ? om[k - 1] : 0;
      const wind = S.wind.amp * D * (Math.sin(2 * Math.PI * S.wind.hz[0] * t + k * .7 + ax * 1.9) + .6 * Math.sin(2 * Math.PI * S.wind.hz[1] * t + k * 1.3 + ax * .4)) * (ax ? .4 : 1);
      const a = -w * w * (th[k] - pt - wind) - 2 * S.zeta * w * (om[k] - po) - (k ? 0 : S.gain * acc / S.seg); om[k] += a * dt; th[k] += om[k] * dt; } }
  st.n++; return st; }
const beardCopy = st => ({n: st.n, th: st.th.map(a => Float64Array.from(a)), om: st.om.map(a => Float64Array.from(a))});
function beardOut(S, a, b, f) { const out = []; for (let k = 0; k < S.K; k++) { const sd = lerp(a.th[0][k], b.th[0][k], f), fo = lerp(a.th[1][k], b.th[1][k], f), ps = k ? lerp(a.th[0][k - 1], b.th[0][k - 1], f) : 0, pf = k ? lerp(a.th[1][k - 1], b.th[1][k - 1], f) : 0;
  out.push({side: sd - ps, fore: fo - pf, absSide: sd, absFore: fo}); } return out; }
export function beardSim(S, motion, t) { const n = Math.max(0, Math.floor(t / S.dt + 1e-9)), f = Math.max(0, t / S.dt - n); let st = beardInit(S); while (st.n < n) beardStep(S, motion, st);
  const a = beardCopy(st); beardStep(S, motion, st); return beardOut(S, a, st, f); }
export function beardRunner(S, motion) { let st = beardInit(S), prev = null;
  return {at(t) { const n = Math.max(0, Math.floor(t / S.dt + 1e-9)), f = Math.max(0, t / S.dt - n); if (prev && n + 1 < st.n) { st = beardInit(S); prev = null; }   // backwards: restart from the shot start
    while (st.n < n + 1) { prev = beardCopy(st); beardStep(S, motion, st); } return beardOut(S, prev, st, f); }}; }
// the look-dev head turn (F4): 0 → yaw° between t0 and t1 (smoothstep), then held; the beard keeps moving after the head stops
export const headTurn = (yaw = 30, t0 = .2, t1 = 1.2) => t => ({yaw: yaw * sm(clamp((t - t0) / (t1 - t0))), pitch: 0});

// the mesh islands of an indexed geometry (connected by shared vertex index): islands below `minShare` of the vertex count are marked (pockets, straps, rivets)
export function islandsOf(index, nVerts) { const par = new Int32Array(nVerts); for (let i = 0; i < nVerts; i++) par[i] = i; const f = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let t = 0; t < index.length; t += 3) for (const [a, b] of [[index[t], index[t + 1]], [index[t + 1], index[t + 2]]]) { const ra = f(a), rb = f(b); if (ra !== rb) par[ra] = rb; }
  const root = new Int32Array(nVerts), size = new Map(); for (let i = 0; i < nVerts; i++) { root[i] = f(i); size.set(root[i], (size.get(root[i]) ?? 0) + 1); } return {root, size}; }
export function smallIslandMask(index, nVerts, minShare) { const {root, size} = islandsOf(index, nVerts), lim = minShare * nVerts, mask = new Uint8Array(nVerts); let dropped = 0, droppedVerts = 0;
  for (const [, n] of size) if (n < lim) { dropped++; droppedVerts += n; } for (let i = 0; i < nVerts; i++) mask[i] = size.get(root[i]) < lim ? 1 : 0; return {mask, islands: size.size, dropped, droppedVerts}; }
function smallIslands(g, minShare) { return smallIslandMask(g.index.array, g.attributes.position.count, minShare); }

// ---- render part -----------------------------------------------------------------------------------------------------------------------------------------------
export function dressV2(T, kit, {G = GIANT_V2, patch = m => m, bark = null, leather = null, bonesRaw, rest, W, rotateWorld}) {
  const {group, meshes, bones} = kit, rep = kit.report, V3 = (...a) => new T.Vector3(...a);
  group.updateMatrixWorld(true);
  const body = meshes.find(m => m.isSkinnedMesh && /body/i.test(m.name)) ?? meshes.find(m => m.isSkinnedMesh && m.geometry.attributes.position.count > 5000);
  if (!body) throw new Error('giant v2: no skinned body mesh in the GLB');
  for (const m of meshes) if (/beard|giant_hair|short0/i.test(m.name)) { m.visible = false; m.userData.v1only = true; }   // the RIG-1 GLB's shell beard + mesh hair (dev only)
  const clothes = meshes.find(m => /clothes|worksuit|casualsuit/i.test(m.name)) ?? null;
  const skel = body.skeleton, bi = name => { const b = bones.get(name); return b ? skel.bones.indexOf(b) : -1; };
  const H = G.height, toLocal = p => body.worldToLocal(p.clone()), dirLocal = (p, d) => toLocal(p.clone().add(d)).sub(toLocal(p)).normalize();
  // ---- landmarks (rest pose, world = group space): eyes, the lip ring, F = eye-to-mouth height
  const eL = W(bones.get('eye.L')), eR = W(bones.get('eye.R')), E = eL.clone().add(eR).multiplyScalar(.5), oris = [...bonesRaw.keys()].filter(k => /^oris/.test(k)).map(k => W(bonesRaw.get(k)));
  const M = oris.reduce((a, p) => a.add(p), V3(0, 0, 0)).multiplyScalar(1 / Math.max(1, oris.length)), front = Math.max(...oris.map(p => p.z)), F = E.y - M.y, cx = E.x, headB = W(bones.get('head'));
  const info = {F: +F.toFixed(2), eye: E.toArray().map(v => +v.toFixed(1)), mouth: M.toArray().map(v => +v.toFixed(1))}; rep.v2 = info;
  // body vertex data (local + world at rest), normals, uvs, skin weights, morphs
  const BG = body.geometry, BP = BG.attributes.position, BN = BG.attributes.normal, BU = BG.attributes.uv, SI = BG.attributes.skinIndex, SW = BG.attributes.skinWeight, NB = BP.count;
  const morphNames = Object.keys(body.morphTargetDictionary ?? {}), morphs = BG.morphAttributes.position ?? [], rel = BG.morphTargetsRelative;
  const wpos = new Float32Array(NB * 3); { const v = V3(0, 0, 0); for (let i = 0; i < NB; i++) { v.fromBufferAttribute(BP, i); body.localToWorld(v); wpos.set([v.x, v.y, v.z], i * 3); } }
  const WP = i => V3(wpos[i * 3], wpos[i * 3 + 1], wpos[i * 3 + 2]);
  const wOf = (i, b) => { let w = 0; for (let k = 0; k < 4; k++) if (SI.getComponent(i, k) === b) w += SW.getComponent(i, k); return w; };
  const headI = bi('head'), jawI = bi('jaw');
  const inBeard = p => { const dx = Math.abs(p.x - cx), dz = p.y - M.y, dy = front - p.z;
    if (dz > .24 * F || p.y < M.y - 1.55 * F) return false; if (dy > 1.45 * F) return false; if (p.y < M.y - .8 * F && dy > .9 * F) return false;
    if (dz > .06 * F && dx > .55 * F) return false; if (dx > 1.05 * F) return false; const lip = (dz / (.16 * F)) ** 2 + (dx / (.42 * F)) ** 2 < 1 && dy < .35 * F; return !lip; };
  const inScalp = (p, i) => { if (wOf(i, headI) < .5) return false; const back = p.z < E.z - .55 * F, hair = .95 + .55 * clamp((p.z - (E.z - .9 * F)) / (.9 * F));   // receding at the front
    return p.y > E.y + hair * F || (back && p.y > M.y + .15 * F) || (Math.abs(p.x - cx) > .78 * F && p.y > E.y + .1 * F && p.z < E.z - .25 * F); };
  const beardV = [], scalpV = [], HSo = G.hair.solid; for (let i = 0; i < NB; i++) { const p = WP(i); if (inBeard(p)) beardV.push(i); else if (inScalp(p, i)) scalpV.push(i); }
  info.beardVerts = beardV.length; info.scalpVerts = scalpV.length;
  if (beardV.length < 60 || scalpV.length < 60) throw new Error(`giant v2: hair regions too small (beard ${beardV.length}, scalp ${scalpV.length} verts)`);

  // ---- SKIN: sun-browned albedo (the texture's own luma) + dirt + the hair underlayer, and a detail normal map (pores everywhere, wrinkles + scar on the face)
  const skinMesh = body, oldMat = [].concat(skinMesh.material)[0], img = oldMat.map?.image;
  if (!img) throw new Error('giant v2: the body skin texture is missing in the GLB');
  const MS = G.skin.map, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const uvOf = i => [BU.getX(i), BU.getY(i)];   // glTF uv: v down (flipY = false textures)
  // the face frame in UV: eyes + mouth landmark vertices (nearest body vertex to the bone)
  const nearest = p => { let best = 1e18, bi2 = 0; for (let i = 0; i < NB; i++) { const d = (wpos[i * 3] - p.x) ** 2 + (wpos[i * 3 + 1] - p.y) ** 2 + (wpos[i * 3 + 2] - p.z) ** 2; if (d < best) { best = d; bi2 = i; } } return bi2; };
  const frontOf = p => V3(p.x, p.y, p.z + .02 * H);   // the skin in front of a bone
  const uEL = uvOf(nearest(frontOf(eL))), uER = uvOf(nearest(frontOf(eR))), uM = uvOf(nearest(V3(M.x, M.y, front + .01 * H)));
  const uE = [(uEL[0] + uER[0]) / 2, (uEL[1] + uER[1]) / 2], fU = Math.hypot(uE[0] - uM[0], uE[1] - uM[1]), ex = [(uEL[0] - uER[0]), (uEL[1] - uER[1])], exl = Math.hypot(...ex), exn = [ex[0] / exl, ex[1] / exl];
  const upn = [(uE[0] - uM[0]) / fU, (uE[1] - uM[1]) / fU];
  const FU = (a, b, S) => [(uE[0] + (exn[0] * a + upn[0] * b) * fU) * S, (uE[1] + (exn[1] * a + upn[1] * b) * fU) * S];   // face units → canvas px
  info.faceUV = {eyeL: uEL.map(v => +v.toFixed(3)), eyeR: uER.map(v => +v.toFixed(3)), mouth: uM.map(v => +v.toFixed(3)), fU: +fU.toFixed(3)};
  let sd = 9; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  // wrinkle strokes in face units: [points…], depth (0..1), width (face units)
  const WR = []; const wr = (pts, d, w) => WR.push({pts, d, w});
  for (const [k, b] of [.5, .68, .86, 1.04].entries()) { const pts = []; for (let a = -.85; a <= .86; a += .1) pts.push([a, b + .04 * Math.sin(a * 3 + k) - .07 * a * a]); wr(pts, .9 - k * .1, .028); }
  for (const s of [-1, 1]) { wr([[s * .13, .2], [s * .11, .34], [s * .12, .46]], .8, .025);   // frown lines
    for (const t of [-.12, 0, .12]) wr([[s * .78, .02 + t * .3], [s * .9, .02 + t * .9], [s * 1.02, .02 + t * 1.6]], .85, .02);   // crow's feet
    wr([[s * .26, -.36], [s * .4, -.62], [s * .5, -.9], [s * .52, -1.15]], 1, .04);   // nasolabial folds
    wr([[s * .25, -.17], [s * .45, -.24], [s * .66, -.17]], .6, .025);  // under-eye bags
    wr([[s * .3, -1.2], [s * .36, -1.45]], .6, .03); }                  // marionette lines
  const Ssc = G.face.scar;
  // albedo canvas (the texture size), height canvas (MS) → normal canvas
  const AW = img.width, AH = img.height, ac = cv(AW, AH), ax = ac.getContext('2d', {willReadFrequently: true}); ax.drawImage(img, 0, 0); const AI = ax.getImageData(0, 0, AW, AH), A = AI.data;
  { let ml = 0, n = 0; for (let i = 0; i < A.length; i += 16) { const l = .3 * A[i] + .59 * A[i + 1] + .11 * A[i + 2]; if (l > 20) { ml += l; n++; } } ml /= Math.max(1, n);
    const t1 = new T.Color(G.skin.tan), t2 = new T.Color(G.skin.tanDeep), K = G.skin.keep;
    for (let i = 0; i < A.length; i += 4) { const l = .3 * A[i] + .59 * A[i + 1] + .11 * A[i + 2], f = clamp(l / ml, .55, 1.3), x = (i / 4) % AW, y = Math.floor(i / 4 / AW);
      const nse = .5 + .5 * Math.sin(x * .07 + Math.sin(y * .05) * 3) * Math.sin(y * .09 + x * .013), deep = clamp(1.25 - f) * .8 + nse * .25;
      for (let c = 0; c < 3; c++) { const tc = lerp(t1.toArray()[c], t2.toArray()[c], clamp(deep)) * 255 * f; A[i + c] = clamp(A[i + c] * K + tc * (1 - K), 0, 255); } } }
  ax.putImageData(AI, 0, 0);
  // dirt (multiply, soft blotches) + wrinkle creases darker + the scar paler/pinker + the hair underlayer (beard + scalp triangles painted dark grey-brown)
  ax.globalCompositeOperation = 'multiply'; for (let k = 0; k < 900 * G.skin.dirt; k++) { const x = rnd() * AW, y = rnd() * AH, r = 2 + rnd() * 10; ax.fillStyle = `rgba(110,82,58,${.12 + rnd() * .18})`; ax.beginPath(); ax.arc(x, y, r, 0, 7); ax.fill(); }
  const stroke = (g, S, w, style) => { for (const s of WR) { g.strokeStyle = style(s); g.lineWidth = Math.max(1, s.w * fU * S * w); g.lineCap = 'round'; g.beginPath(); s.pts.forEach((p, k) => { const [x, y] = FU(p[0], p[1], S); k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); } };
  ax.filter = 'blur(1.5px)'; stroke(ax, AW, 1.0, s => `rgba(92,64,44,${.3 * s.d})`); ax.filter = 'none';
  ax.globalCompositeOperation = 'source-over';
  if (!Ssc.brow) { const [x0, y0] = FU(...Ssc.from, AW), [x1, y1] = FU(...Ssc.to, AW); ax.strokeStyle = `rgba(150,98,84,${Ssc.alpha ?? .5})`; ax.lineWidth = Math.max(2, Ssc.w * fU * AW); ax.lineCap = 'round'; ax.beginPath(); ax.moveTo(x0, y0); ax.quadraticCurveTo((x0 + x1) / 2 + 4, (y0 + y1) / 2, x1, y1); ax.stroke(); }
  const idx = BG.index.array, inB = new Uint8Array(NB); for (const i of beardV) inB[i] = 1; for (const i of scalpV) inB[i] = 2;
  if (!HSo) ax.fillStyle = G.hair.under; if (!HSo) for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (!inB[a] || !inB[b] || !inB[c]) continue; ax.beginPath(); for (const [k, v] of [a, b, c].entries()) { const [u, w] = uvOf(v); k ? ax.lineTo(u * AW, w * AH) : ax.moveTo(u * AW, w * AH); } ax.closePath(); ax.fill(); }
  const albedo = new T.CanvasTexture(ac); albedo.colorSpace = T.SRGBColorSpace; albedo.flipY = false; albedo.anisotropy = 8;
  // height → normal (pores: fine value noise everywhere; wrinkles = grooves; scar = a raised ridge)
  const hc = cv(MS, MS), hx = hc.getContext('2d', {willReadFrequently: true}); hx.fillStyle = '#808080'; hx.fillRect(0, 0, MS, MS);
  { const HI = hx.getImageData(0, 0, MS, MS), Hd = HI.data; for (let i = 0; i < Hd.length; i += 4) { const v = 128 + (rnd() - .5) * 70 * G.skin.pores; Hd[i] = Hd[i + 1] = Hd[i + 2] = v; } hx.putImageData(HI, 0, 0); hx.filter = 'blur(.8px)'; hx.drawImage(hc, 0, 0); hx.filter = 'none';
    for (let k = 0; k < 2200; k++) { const x = rnd() * MS, y = rnd() * MS; hx.fillStyle = `rgba(60,60,60,${.25 + rnd() * .3})`; hx.beginPath(); hx.arc(x, y, .9 + rnd() * 1.6, 0, 7); hx.fill(); } }   // pores
  hx.filter = 'blur(5px)'; stroke(hx, MS, 1.6, s => `rgba(0,0,0,${.55 * s.d * G.face.wrinkle})`); hx.filter = 'none';   // soft grooves: a steep groove catches the sky as a white streak
  if (Ssc.brow) scarAcrossBrow(T, {G, body, meshes, eL, cx, F, albedoCtx: ax, AW, AH, heightCtx: hx, MS, info});   // RIG-3c: across the left brow (see giant2solid.js)
  else { const [x0, y0] = FU(...Ssc.from, MS), [x1, y1] = FU(...Ssc.to, MS); hx.filter = 'blur(2px)'; hx.strokeStyle = 'rgba(255,255,255,.6)'; hx.lineWidth = Math.max(3, Ssc.w * fU * MS); hx.beginPath(); hx.moveTo(x0, y0); hx.quadraticCurveTo((x0 + x1) / 2 + 8, (y0 + y1) / 2, x1, y1); hx.stroke();
    hx.strokeStyle = 'rgba(0,0,0,.8)'; hx.lineWidth = Math.max(1, Ssc.w * fU * MS * .3); hx.stroke(); hx.filter = 'none'; }
  const nc = cv(MS, MS), nx = nc.getContext('2d'); { const Hd = hx.getImageData(0, 0, MS, MS).data, NI = nx.createImageData(MS, MS), N = NI.data, h = (x, y) => Hd[(((y + MS) % MS) * MS + ((x + MS) % MS)) * 4] / 255, k = 3.5;
    for (let y = 0; y < MS; y++) for (let x = 0; x < MS; x++) { const dx = (h(x + 1, y) - h(x - 1, y)) * k, dy = (h(x, y + 1) - h(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * MS + x) * 4;
      N[i] = (-dx / l * .5 + .5) * 255; N[i + 1] = (-dy / l * .5 + .5) * 255; N[i + 2] = (1 / l * .5 + .5) * 255; N[i + 3] = 255; } nx.putImageData(NI, 0, 0); }
  const nmap = new T.CanvasTexture(nc); nmap.flipY = false; nmap.anisotropy = 8; nmap.wrapS = nmap.wrapT = T.RepeatWrapping;
  { const m = [].concat(skinMesh.material)[0]; m.map = albedo; m.normalMap = nmap; m.normalScale = new T.Vector2(G.skin.normalScale, G.skin.normalScale); m.color = new T.Color(G.skin.tint); m.needsUpdate = true; }
  for (const m of meshes) if (/eyebrow/i.test(m.name)) { const mm = [].concat(m.material)[0]; if (mm.color) mm.color.set('#5a5045'); }   // the brows: grey-brown, darker than the beard

  // ---- HAIR CARDS: strand atlas (8 columns; 6–7 carry leaf bits), one skinned mesh for beard + scalp, root skin weights + root morph deltas + per-variant beard shape
  const GR = G.hair.groom ?? null;   // RIG-3b groom (opt-in): fewer, bigger, TAPERED clumps; each atlas column = one clump of ~150 strands converging to a tip
  const atlas = (() => { const S = 1024, c = cv(S, S), x = c.getContext('2d'), cols = 8, cw = S / cols; x.clearRect(0, 0, S, S);
    for (let col = 0; col < cols; col++) { const leafy = col >= 6, x0 = col * cw;
      if (GR) { const tipX = x0 + cw * (.4 + .2 * rnd()), tipY = S * (.02 + .06 * rnd());
        for (let k = 0; k < GR.strands; k++) { const rx = x0 + cw * (.04 + .92 * rnd()), stop = rnd() < .6 ? .35 + .65 * rnd() : 1, tx = lerp(rx, tipX + (rnd() - .5) * cw * .3, GR.converge), ty = lerp(S, tipY, stop), wv = (rnd() - .5) * cw * .22;
          const hl = leafy ? 40 + rnd() * 22 : (rnd() < .25 ? 30 : 58) + rnd() * 36, sa = rnd() * 6 + 5, al = .3 + .55 * rnd(), gr = x.createLinearGradient(rx, S, tx, ty);   // each strand fades out over its last 35 % (feathered tips)
          gr.addColorStop(0, `hsla(35,${sa}%,${hl}%,${al})`); gr.addColorStop(.65, `hsla(35,${sa}%,${hl}%,${al})`); gr.addColorStop(1, `hsla(35,${sa}%,${hl}%,0)`); x.strokeStyle = gr; x.globalAlpha = 1; x.lineWidth = .6 + rnd() * 1.3; x.lineCap = 'round';
          x.beginPath(); x.moveTo(rx, S); x.bezierCurveTo(rx + wv, lerp(S, ty, .35), lerp(rx, tx, .7) - wv, lerp(S, ty, .7), tx, ty); x.stroke(); }
        x.globalAlpha = 1; }
      else for (let k = 0; k < 70; k++) { const sx = x0 + cw * (.1 + .8 * rnd()), len = S * (.55 + .45 * rnd()), bend = (rnd() - .5) * cw * .5, wav = (rnd() - .5) * cw * .25;
        const g = leafy ? ['#8e8576', '#6c6356', '#a89f8f', '#544b40'][k % 4] : `hsl(35,6%,${70 + rnd() * 22}%)`; x.strokeStyle = g; x.globalAlpha = .55 + .45 * rnd(); x.lineWidth = 1 + rnd() * 2.4; x.lineCap = 'round';
        x.beginPath(); x.moveTo(sx, S); x.bezierCurveTo(sx + wav, S - len * .35, sx + bend - wav, S - len * .7, sx + bend, S - len); x.stroke(); }
      x.globalAlpha = 1;
      if (leafy) for (let k = 0; k < 2; k++) { const lx = x0 + cw * (.3 + .4 * rnd()), ly = S * (GR ? .62 + .25 * rnd() : .35 + .35 * rnd()),   /* groom: the leaf sits in the mass near the root, never alone at a faded tip */ r = cw * (.16 + .08 * rnd()); x.save(); x.translate(lx, ly); x.rotate((rnd() - .5) * 2);
        x.fillStyle = rnd() < .5 ? '#5d6b36' : '#7a6a3a'; x.beginPath(); x.moveTo(0, -r * 1.5); x.quadraticCurveTo(r, 0, 0, r * 1.5); x.quadraticCurveTo(-r, 0, 0, -r * 1.5); x.fill(); x.strokeStyle = '#3f4a22'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -r * 1.4); x.lineTo(0, r * 1.4); x.stroke(); x.restore(); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const HC = G.hair, seg = HC.seg, cards = [];   // {root vertex, kind, w, col, colour, jitter}
  const pick = (list, n, kind) => { for (let k = 0; k < n; k++) { const i = list[Math.floor(rnd() * list.length)]; cards.push({i, kind, j: [rnd() - .5, rnd() - .5], r: rnd(), r2: rnd(), r3: rnd()}); } };
  const SOLID = HC.solid ?? null;   // RIG-3c: the solid base replaces the all-cards hair (its own edge cards are built after the outfit)
  if (!SOLID) { pick(beardV, GR?.beardCards ?? HC.beardCards, 'beard'); pick(scalpV, GR?.scalpCards ?? HC.scalpCards, 'scalp'); }
  const nV = cards.length * (seg + 1) * 2, CP = new Float32Array(nV * 3), CN = new Float32Array(nV * 3), CU = new Float32Array(nV * 2), CC = new Float32Array(nV * 3), CI = new Uint16Array(nV * 4), CW = new Float32Array(nV * 4), CIdx = [];
  const variantPos = (i, vi) => { const p = V3(BP.getX(i), BP.getY(i), BP.getZ(i)); if (vi >= 0 && morphs[vi]) { const m = morphs[vi]; p.add(V3(m.getX(i), m.getY(i), m.getZ(i))); } return p; };   // body-local
  const shapes = {base: null}; const vIdx = n => morphNames.indexOf(n);
  const build = (variant, out) => {   // card positions (body-local) for a variant's body + its beard shape
    const B = G.beards[variant] ?? G.beards.faceA, vi = vIdx(variant); let o = 0;
    for (const c of cards) { const i = c.i, p0 = variantPos(i, vi), nW = V3(BN.getX(i), BN.getY(i), BN.getZ(i)).transformDirection(body.matrixWorld), wp = WP(i);
      const sdx = (wp.x - cx) / F, dz = (wp.y - M.y) / F; let dir, len, wid;
      if (c.kind === 'beard') { const bd = beardDir(B, sdx, dz); len = beardLen(B, Math.abs(sdx), dz) * F * (.75 + .5 * c.r) * (GR?.lenK ?? 1); dir = V3(bd[0] + c.j[0] * .3, bd[1], bd[2] + c.j[1] * .2).normalize().lerp(nW, .25).normalize(); wid = (GR?.beardW ?? HC.beardW) * F * (.7 + .6 * c.r2); }
      else { const fr = clamp((wp.z - (E.z - .7 * F)) / (.7 * F)), back = V3(0, lerp(-.45, .55, fr), -1).normalize(); /* the hairline sweeps up + back, the back of the head falls down */ dir = back.clone().sub(nW.clone().multiplyScalar(back.dot(nW))).normalize().lerp(nW, GR ? GR.scalpLift : .22).add(V3(c.j[0] * (GR ? .25 : .5), 0, 0)).normalize(); len = lerp(HC.scalpLen[0], HC.scalpLen[1], c.r) * F * (GR?.scalpLenK ?? 1); wid = (GR?.scalpW ?? HC.scalpW) * F * (.7 + .6 * c.r2); }
      const side = V3().crossVectors(dir, nW).normalize().applyAxisAngle(dir, (c.r3 - .5) * 1.1), root = wp.clone().addScaledVector(nW, (.0008 + (GR ? GR.loft * c.r3 : 0)) * H).add(V3(c.j[0], 0, c.j[1]).multiplyScalar(.004 * H));
      let pos = root.clone(), d = dir.clone();
      for (let s = 0; s <= seg; s++) { const u = s / seg, wdt = GR ? wid * Math.max(.06, 1 - GR.taper * (c.kind === 'beard' && dz > 0 ? .45 : 1) * Math.pow(u, 1.4)) : wid * (1 - .55 * u);
        for (const sgn of [-1, 1]) { const pw = pos.clone().addScaledVector(side, sgn * wdt / 2), pl = body.worldToLocal(pw); if (vi >= 0) pl.add(variantPos(i, vi).sub(V3(BP.getX(i), BP.getY(i), BP.getZ(i)))); out.set([pl.x, pl.y, pl.z], o * 3); o++; }
        d.add(V3(0, c.kind === 'beard' ? -.25 - B.curl : -.18, c.kind === 'beard' ? B.curl * .6 : 0).multiplyScalar(1 / seg)).normalize(); pos.addScaledVector(d, len / seg); } } };
  shapes.base = new Float32Array(nV * 3); build('faceA', shapes.base); CP.set(shapes.base);
  { let o = 0; for (const [ci, c] of cards.entries()) { const i = c.i, n = V3(BN.getX(i), BN.getY(i), BN.getZ(i)), col = c.kind === 'beard' ? (c.r < HC.leafK ? 6 + (ci % 2) : ci % 6) : (c.r < HC.leafK * .6 ? 6 : ci % 6), colour = col >= 6 ? new T.Color('#ffffff') : new T.Color(HC.colours[ci % HC.colours.length]);
      const must = GR && c.kind === 'beard' && WP(i).y > M.y, vK = must ? .45 : 1, dk = must ? GR.mustDark : GR && c.kind === 'scalp' ? GR.scalpDark : 1;   // groom: a moustache card shows only the root half of a clump (no tiny white fan = no "teeth") and is darker
      for (let s = 0; s <= seg; s++) for (const sgn of [-1, 1]) { CN.set([n.x, n.y, n.z], o * 3); CU.set([(col + (sgn < 0 ? .02 : .98)) / 8, s / seg * vK], o * 2);
        const fade = GR && col < 6 ? lerp(GR.rootDark, 1, Math.pow(s / seg, GR.fadePow)) : 1, cc = GR && col < 6 ? colour.clone().lerp(new T.Color(GR.base), GR.unify) : colour; CC.set(cc.toArray().map(v => v * fade * dk), o * 3);
        for (let k = 0; k < 4; k++) { CI[o * 4 + k] = SI.getComponent(i, k); CW[o * 4 + k] = SW.getComponent(i, k); } o++; }
      const b0 = ci * (seg + 1) * 2; for (let s = 0; s < seg; s++) { const a = b0 + s * 2; CIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } }
  const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.BufferAttribute(CP, 3)); cg.setAttribute('normal', new T.BufferAttribute(CN, 3)); cg.setAttribute('uv', new T.BufferAttribute(CU, 2)); cg.setAttribute('color', new T.BufferAttribute(CC, 3));
  cg.setAttribute('skinIndex', new T.Uint16BufferAttribute(CI, 4)); cg.setAttribute('skinWeight', new T.BufferAttribute(CW, 4)); cg.setIndex(CIdx);
  if (GR) { const TG = new Float32Array(nV * 4), st = 2, row = (seg + 1) * 2; for (let c = 0; c < cards.length; c++) for (let s = 0; s <= seg; s++) for (let q = 0; q < 2; q++) {   // the strand direction (root → tip): a stable tangent for the anisotropic highlight
      const o = c * row + s * st + q, a = c * row + Math.max(0, s - 1) * st + q, b = c * row + Math.min(seg, s + 1) * st + q, dx = CP[b * 3] - CP[a * 3], dy = CP[b * 3 + 1] - CP[a * 3 + 1], dz = CP[b * 3 + 2] - CP[a * 3 + 2], l = Math.hypot(dx, dy, dz) || 1;
      TG.set([dx / l, dy / l, dz / l, 1], o * 4); } cg.setAttribute('tangent', new T.BufferAttribute(TG, 4)); }
  cg.morphTargetsRelative = true; cg.morphAttributes.position = G.variants.map(v => { const a = new Float32Array(nV * 3); build(v, a); for (let k = 0; k < a.length; k++) a[k] -= shapes.base[k]; return new T.BufferAttribute(a, 3); });
  const hairMat = GR ? patch(groomMaterial(T, atlas, GR, HC)) : patch(new T.MeshStandardMaterial({map: atlas, vertexColors: true, alphaTest: HC.alphaTest, side: T.DoubleSide, roughness: HC.roughness, metalness: 0, envMapIntensity: .8}));
  const hairCards = new T.SkinnedMesh(cg, hairMat); hairCards.name = 'giant_haircards'; hairCards.frustumCulled = false; hairCards.castShadow = hairCards.receiveShadow = true;
  body.parent.add(hairCards); hairCards.position.copy(body.position); hairCards.quaternion.copy(body.quaternion); hairCards.scale.copy(body.scale); hairCards.bind(skel, body.bindMatrix);
  hairCards.morphTargetDictionary = Object.fromEntries(G.variants.map((v, k) => [v, k])); hairCards.morphTargetInfluences = G.variants.map(() => 0);
  meshes.push(hairCards); info.cards = {beard: GR?.beardCards ?? HC.beardCards, scalp: GR?.scalpCards ?? HC.scalpCards, tris: CIdx.length / 3, groom: !!GR};
  let springs = G.springs && !SOLID ? beardSpringBones(T, {G, S: {...BEARD_SPRINGS, ...G.springs}, body, skel, bones, hairCards, cards, seg, F, E, M, cx, front, CW, CI, info}) : null;

  // ---- variants + body takes + the stoop
  let variant = G.variants[0], take = 'A';
  function applyMorphs() { for (const m of meshes) if (m.morphTargetDictionary) for (const [n, i] of Object.entries(m.morphTargetDictionary)) m.morphTargetInfluences[i] = n === variant ? 1 : n === 'bodyB' ? (take === 'B' ? 1 : 0) : 0; }
  const setVariant = v => { variant = v; applyMorphs(); }, setBody = b => { take = b; applyMorphs(); };
  info.bodyB = morphNames.includes('bodyB');
  function stoop() { const deg = G.stoop[take] ?? 0, sp = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].filter(n => bones.has(n)); if (!deg || !sp.length) return;
    group.updateMatrixWorld(true); const lat = group.localToWorld(V3(1, 0, 0)).sub(group.localToWorld(V3(0, 0, 0))).normalize();
    for (const n of sp) rotateWorld(bones.get(n), new T.Quaternion().setFromAxisAngle(lat, deg / sp.length * D));
    for (const n of ['neck01', 'neck02'].filter(n => bones.has(n))) rotateWorld(bones.get(n), new T.Quaternion().setFromAxisAngle(lat, -deg * G.stoop.neckBack / 2 * D)); }
  function pose(name) { kit.resetPose(); springs?.rest(); stoop(); const P = G.poses[name] ?? {}, out = {};
    for (const s of ['left', 'right']) { const q = P[s]; if (!q) continue; out[s] = kit.armIK(s, q.hand); if (q.palm) kit.palmTo(s, q.palm); if (q.curl) kit.curlFingers(s, q.curl); }
    group.updateMatrixWorld(true); return out; }

  const dressed = dressOutfit(T, {G, patch, bark, leather, body, clothes, skel, bones, bi, W, H, rnd, group, meshes, info, E, F, cx});
  let solid = null; if (SOLID) { hairCards.parent.remove(hairCards); meshes.splice(meshes.indexOf(hairCards), 1); delete info.cards;   // (empty: no card was picked)
    solid = solidGiantHair(T, {G, patch, body, clothes, out: dressed, beardV, scalpV, E, M, F, cx, front, H, info, meshes, groomMaterial: () => groomMaterial(T, null, GR, HC)});
    if (G.springs) springs = hairSpringRig(T, {S: {...BEARD_SPRINGS, ...G.springs}, body, skel, bones, F, M, cx, front, all: [...solid.spring, ...solid.still], spring: solid.spring, info}); }
  const fog = makeFog(T, {G, bones, W, H, group});
  setVariant(variant); pose('rest');
  // the head turn (RIG-3b look-dev): yaw (deg, + = toward the giant's left) about the world up, 40 % in the neck, 60 % in the head; call after pose()
  function turnHead(yawDeg = 0) { if (!yawDeg) return; group.updateMatrixWorld(true); const up = V3(0, 1, 0);
    for (const [n, k] of [['neck01', .2], ['neck02', .2], ['head', .6]]) if (bones.has(n)) rotateWorld(bones.get(n), new T.Quaternion().setFromAxisAngle(up, yawDeg * k * D)); group.updateMatrixWorld(true); }
  return {...kit, setVariant, setBody, pose, stoop, fog, hairCards: SOLID ? null : hairCards, solidHair: solid, dressed, F, springs, turnHead, get variant() { return variant; }, get take() { return take; }};
}

// ---- RIG-3b groom material: the strand atlas on a physical material with a soft ANISOTROPIC highlight along the strands (three's anisotropy on an explicit
// per-vertex tangent = the strand direction root → tip; derivative tangents blew up on the thin tapered tips into a white blob) and DITHERED alpha: the alpha test threshold is an interleaved-gradient noise per pixel between dither[0] and dither[1]
// (no sorting, depth written, the edge coverage fades like alpha; FXAA in the post smooths the stipple). Deterministic per pixel (no time term).
function groomMaterial(T, atlas, GR, HC) { const m = new T.MeshPhysicalMaterial({map: atlas, vertexColors: true, alphaTest: .5, side: T.DoubleSide, roughness: GR.roughness ?? HC.roughness, metalness: 0, envMapIntensity: .8,
    anisotropy: GR.aniso, anisotropyRotation: 0, specularIntensity: GR.spec ?? .5, sheen: GR.sheen ?? 0, sheenColor: new T.Color('#e8dccb'), sheenRoughness: .5});
  const [lo, hi] = GR.dither; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal); nonPerturbedNormal = normal;   // a hair card is lit from the skin normal on both faces (a back face must not go dark)').replace('#include <alphatest_fragment>',
    `float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (diffuseColor.a < mix(${lo.toFixed(3)}, ${hi.toFixed(3)}, ign)) discard;`); };
  m.customProgramCacheKey = () => 'groom' + lo + hi; return m; }
// ---- RIG-3b BEARD SPRING BONES (render part): K bones from the chin down the beard (children of `head`, no rotation of their own: their axes = the head's),
// the beard cards re-weighted from their root skin weights to the chain by depth below the chin; at(t, motion) sets each bone's local swing from beardSim.
function beardSpringBones(T, {S, body, skel, bones, hairCards, cards, seg, F, E, M, cx, front, CW, CI, info}) {
  const V3 = (...a) => new T.Vector3(...a), head = bones.get('head'); if (!head) throw new Error('giant v3b springs: no head bone');
  body.updateMatrixWorld(true); head.updateMatrixWorld(true);
  const dir = V3(0, -1, .3).normalize(), P0 = V3(cx, M.y - .2 * F, front - .4 * F), segL = S.seg * F, B = [];
  for (let k = 0; k < S.K; k++) { const b = new T.Bone(); b.name = 'beard' + k; const pw = P0.clone().addScaledVector(dir, k * segL), par = k ? B[k - 1] : head; par.updateMatrixWorld(true); b.position.copy(par.worldToLocal(pw.clone())); par.add(b); b.updateMatrixWorld(true); B.push(b); }
  const hi = skel.bones.indexOf(head), inv = B.map(b => b.matrixWorld.clone().invert().multiply(head.matrixWorld).multiply(skel.boneInverses[hi]));
  const sk2 = new T.Skeleton([...skel.bones, ...B], [...skel.boneInverses, ...inv]), b0 = skel.bones.length; hairCards.bind(sk2, body.bindMatrix);
  // weights: depth d below the chin along the chain → bones a, a+1; blended in over the first .35 F with the root weights (the moustache stays on the face)
  const P = hairCards.geometry.attributes.position, SIa = hairCards.geometry.attributes.skinIndex, SWa = hairCards.geometry.attributes.skinWeight, v = V3(0, 0, 0); let nB = 0;
  for (const [ci, c] of cards.entries()) { if (c.kind !== 'beard') continue; for (let o = ci * (seg + 1) * 2; o < (ci + 1) * (seg + 1) * 2; o++) { body.localToWorld(v.fromBufferAttribute(P, o));
    const d = v.clone().sub(P0).dot(dir), ws = clamp(d / (.35 * F)) * clamp((M.y - v.y) / (.25 * F) + .3); if (ws <= 0) continue;
    const kf = clamp(d / segL, 0, S.K - 1), a = Math.min(S.K - 2, Math.floor(kf)), f = kf - a, r = [0, 1, 2, 3].map(q => [SIa.getComponent(o, q), SWa.getComponent(o, q)]).sort((x, y) => y[1] - x[1]).slice(0, 2), rs = r[0][1] + r[1][1] || 1;
    SIa.setXYZW(o, r[0][0], r[1][0], b0 + a, b0 + a + 1); SWa.setXYZW(o, (1 - ws) * r[0][1] / rs, (1 - ws) * r[1][1] / rs, ws * (1 - f), ws * f); nB++; } }
  SIa.needsUpdate = SWa.needsUpdate = true;
  // the swing axes in head-local space: the giant's forward (+z) and side (+x) at dress time (the rest pose, group unrotated)
  const hp = head.getWorldPosition(V3()), hl = head.worldToLocal(hp.clone()), fwdH = head.worldToLocal(hp.clone().add(V3(0, 0, 1))).sub(hl).normalize(), latH = head.worldToLocal(hp.clone().add(V3(1, 0, 0))).sub(hl).normalize();
  const nk = bones.get('neck01'), chin = nk ? Math.hypot(P0.x - nk.getWorldPosition(V3()).x, P0.z - nk.getWorldPosition(V3()).z) / F : S.chin, SS = {...S, chin: +chin.toFixed(3)};
  info.springs = {bones: S.K, verts: nB, chin: SS.chin, seg: S.seg, dt: S.dt};
  const qa = new T.Quaternion(), qb = new T.Quaternion();
  function apply(A) { A.forEach((x, k) => { qa.setFromAxisAngle(fwdH, x.side); qb.setFromAxisAngle(latH, -x.fore); B[k].quaternion.copy(qa.multiply(qb)); }); }   // + side → tip to +x, + fore → tip forward
  return {bones: B, spec: SS, rest() { for (const b of B) b.quaternion.identity(); },
    at(t, motion) { const A = beardSim(SS, motion, t); apply(A); const tip = A[S.K - 1]; return {tipSideDeg: +(tip.absSide / D).toFixed(3), tipForeDeg: +(tip.absFore / D).toFixed(3), angles: A}; }, apply}; }

// ---- RIG-3c SPRING RIG for the solid hair: the SAME bones (beardSpringBones: K bones from the chin down, children of `head`) and the SAME weight formula
// (depth below the chin along the chain, blended in over the first .35 F; the moustache stays on the face), applied to every spring mesh: the solid beard,
// the moustache, their edge cards and leaves move as one. The side / back hair binds to the same skeleton with its head weights (no swing).
function hairSpringRig(T, {S, body, skel, bones, F, M, cx, front, all, spring, info}) {
  const V3 = (...a) => new T.Vector3(...a), head = bones.get('head'); if (!head) throw new Error('giant v3c springs: no head bone');
  body.updateMatrixWorld(true); head.updateMatrixWorld(true);
  const dir = V3(0, -1, .3).normalize(), P0 = V3(cx, M.y - .2 * F, front - .4 * F), segL = S.seg * F, B = [];
  for (let k = 0; k < S.K; k++) { const b = new T.Bone(); b.name = 'beard' + k; const pw = P0.clone().addScaledVector(dir, k * segL), par = k ? B[k - 1] : head; par.updateMatrixWorld(true); b.position.copy(par.worldToLocal(pw.clone())); par.add(b); b.updateMatrixWorld(true); B.push(b); }
  const hi = skel.bones.indexOf(head), inv = B.map(b => b.matrixWorld.clone().invert().multiply(head.matrixWorld).multiply(skel.boneInverses[hi]));
  const sk2 = new T.Skeleton([...skel.bones, ...B], [...skel.boneInverses, ...inv]), b0 = skel.bones.length; for (const m of all) m.bind(sk2, body.bindMatrix);
  const v = V3(0, 0, 0); let nB = 0;
  for (const m of spring) { const P = m.geometry.attributes.position, SIa = m.geometry.attributes.skinIndex, SWa = m.geometry.attributes.skinWeight;
    for (let o = 0; o < P.count; o++) { body.localToWorld(v.fromBufferAttribute(P, o));
      const d = v.clone().sub(P0).dot(dir), ws = clamp(d / (.35 * F)) * clamp((M.y - v.y) / (.25 * F) + .3); if (ws <= 0) continue;
      const kf = clamp(d / segL, 0, S.K - 1), a = Math.min(S.K - 2, Math.floor(kf)), f = kf - a, r = [0, 1, 2, 3].map(q => [SIa.getComponent(o, q), SWa.getComponent(o, q)]).sort((x, y) => y[1] - x[1]).slice(0, 2), rs = r[0][1] + r[1][1] || 1;
      SIa.setXYZW(o, r[0][0], r[1][0], b0 + a, b0 + a + 1); SWa.setXYZW(o, (1 - ws) * r[0][1] / rs, (1 - ws) * r[1][1] / rs, ws * (1 - f), ws * f); nB++; }
    SIa.needsUpdate = SWa.needsUpdate = true; }
  const hp = head.getWorldPosition(V3()), hl = head.worldToLocal(hp.clone()), fwdH = head.worldToLocal(hp.clone().add(V3(0, 0, 1))).sub(hl).normalize(), latH = head.worldToLocal(hp.clone().add(V3(1, 0, 0))).sub(hl).normalize();
  const nk = bones.get('neck01'), chin = nk ? Math.hypot(P0.x - nk.getWorldPosition(V3()).x, P0.z - nk.getWorldPosition(V3()).z) / F : S.chin, SS = {...S, chin: +chin.toFixed(3)};
  info.springs = {bones: S.K, verts: nB, chin: SS.chin, seg: S.seg, dt: S.dt, meshes: spring.map(m => m.name)};
  const qa = new T.Quaternion(), qb = new T.Quaternion();
  function apply(A) { A.forEach((x, k) => { qa.setFromAxisAngle(fwdH, x.side); qb.setFromAxisAngle(latH, -x.fore); B[k].quaternion.copy(qa.multiply(qb)); }); }
  return {bones: B, spec: SS, rest() { for (const b of B) b.quaternion.identity(); },
    at(t, motion) { const A = beardSim(SS, motion, t); apply(A); const tip = A[S.K - 1]; return {tipSideDeg: +(tip.absSide / D).toFixed(3), tipForeDeg: +(tip.absFore / D).toFixed(3), angles: A}; }, apply}; }

// ---- the outfit + the bark growth (render part) ------------------------------------------------------------------------------------------------------------------
// geometry-only region tests against the rest skeleton (works on skinned and unskinned meshes): the distance to a bone segment and the position along it
function segInfo(p, a, b) { const ab = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), -.5, 1.5), q = a.clone().addScaledVector(ab, clamp(t)); return {t, d: p.distanceTo(q), q}; }
function dressOutfit(T, ctx) {
  const {G, patch, bark, leather: cc0Leather, body, clothes, skel, bones, bi, W, H, rnd, group, meshes, info} = ctx, O = G.outfit, BGv = G.barkGrowth, V3 = (...a) => new T.Vector3(...a), out = {};
  const sideArm = s => ({sh: W(bones.get('upperarm01.' + s)), el: W(bones.get('lowerarm01.' + s)), wr: W(bones.get('wrist.' + s)), cl: W(bones.get('shoulder01.' + s) ?? bones.get('clavicle.' + s))});
  const arms = {L: sideArm('L'), R: sideArm('R')}, pelvis = W(bones.get('spine05') ?? bones.get('root')), chest = W(bones.get('spine02') ?? bones.get('spine03')), neck = W(bones.get('neck01'));
  const isForearm = p => { for (const s of ['L', 'R']) { const A = arms[s], q = segInfo(p, A.el, A.wr); if (q.t > BGv.forearm[0] && q.t < BGv.forearm[1] && q.d < .06 * H) return s; } return null; };
  const isHand = p => { for (const s of ['L', 'R']) { const A = arms[s], q = segInfo(p, A.wr, A.wr.clone().add(A.wr.clone().sub(A.el).multiplyScalar(.75))); if (q.t > -.1 && q.d < .07 * H) return s; } return null; };
  const isArm = p => { for (const s of ['L', 'R']) { const A = arms[s], q = segInfo(p, A.sh, A.el), q2 = segInfo(p, A.el, A.wr); if ((q.t > .12 && q.t <= 1.05 && q.d < .07 * H) || (q2.t >= 0 && q2.d < .065 * H)) return s; } return null; };
  // 1. the sleeves roll up: the clothes' triangles on the forearms are dropped (+ a rolled cuff ring at the elbow)
  if (clothes) { const g = clothes.geometry, P = g.attributes.position, ix = g.index.array, keep = [], v = V3(0, 0, 0), fa = new Uint8Array(P.count); clothes.updateMatrixWorld(true);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); clothes.localToWorld(v); const s = isForearm(v); if (s) { const q = segInfo(v, arms[s].el, arms[s].wr); fa[i] = q.t > .12 ? 1 : 0; } }
    for (let t = 0; t < ix.length; t += 3) if (!(fa[ix[t]] && fa[ix[t + 1]] && fa[ix[t + 2]])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    info.sleeveTrisCut = (ix.length - keep.length) / 3; g.setIndex(keep);
    const cm = [].concat(clothes.material)[0]; if (cm.color) cm.color.set(O.linen); }
  // helpers: a skinned mesh in the body's space; a ring hull (around an axis point, at heights, radius from nearby vertices) for skirt / belt / cuffs
  const skinnedFrom = (geo, mat, name, rigid = null) => { const n = geo.attributes.position.count;
    if (rigid != null) { const SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4); for (let i = 0; i < n; i++) { SI[i * 4] = rigid; SW[i * 4] = 1; } geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(SW, 4)); }
    const m = new T.SkinnedMesh(geo, mat); m.name = name; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; body.parent.add(m); m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale); m.bind(skel, body.bindMatrix); meshes.push(m); return m; };
  const src = [body, clothes].filter(Boolean).map(m => { const P = m.geometry.attributes.position, pts = []; const v = V3(0, 0, 0); m.updateMatrixWorld(true); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); pts.push(m.localToWorld(v.clone())); } return pts; }).flat();
  const ringR = (c, y, dy, ang, excl = p => isArm(p) || isHand(p)) => { let r = 0; for (const p of src) { if (Math.abs(p.y - y) > dy || (excl && excl(p))) continue; const a = Math.atan2(p.z - c.z, p.x - c.x), da = Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang))); if (da < .2) r = Math.max(r, Math.hypot(p.x - c.x, p.z - c.z)); } return r; };
  // 2. leather canvas: patches (other tones), stitches round every patch, creases; + a height → normal map
  const leather = (() => { const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = O.leather; x.fillRect(0, 0, S, S);
    for (let k = 0; k < 2500; k++) { x.fillStyle = `rgba(${rnd() < .5 ? '40,28,18' : '140,110,80'},${.05 + rnd() * .08})`; x.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 30, 1 + rnd() * 4); }
    const patches = []; for (let k = 0; k < 7; k++) { const w = 90 + rnd() * 160, h = 60 + rnd() * 140, px = rnd() * (S - w), py = rnd() * (S - h); patches.push([px, py, w, h]); x.fillStyle = O.patch[k % O.patch.length]; x.globalAlpha = .92; x.fillRect(px, py, w, h); x.globalAlpha = 1;
      for (let j = 0; j < 60; j++) { x.fillStyle = `rgba(30,20,12,${.08 + rnd() * .1})`; x.fillRect(px + rnd() * w, py + rnd() * h, 2 + rnd() * 14, 1 + rnd() * 3); }
      x.strokeStyle = O.stitch; x.lineWidth = 2.2; x.setLineDash([7, 6]); x.strokeRect(px + 6, py + 6, w - 12, h - 12); x.setLineDash([]); x.strokeStyle = 'rgba(25,16,10,.7)'; x.lineWidth = 2; x.strokeRect(px, py, w, h); }
    x.strokeStyle = O.stitch; x.lineWidth = 2.4; x.setLineDash([8, 7]); for (const yy of [S * .25, S * .62]) { x.beginPath(); x.moveTo(0, yy); x.lineTo(S, yy + 6); x.stroke(); } x.setLineDash([]);   // seams
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; })();
  const leatherMat = patch(new T.MeshStandardMaterial({map: leather, roughness: O.roughness, metalness: 0, envMapIntensity: .7, side: T.DoubleSide}));
  // 3. the tunic: a shell over the torso (body + shirt vertices near the spine, never the arms or the neck), offset out, cylindrical UV round the spine; the skirt to the hem = a ring hull
  const hemY = O.hem * H, beltY = O.beltY * H, neckY = neck.y - .015 * H, axis = V3(pelvis.x, 0, pelvis.z);
  // RIG-3 (opt-in O.v3, GIANT_V3): RIG-2's tunic was two skin-tight shells (body + shirt, each offset) that crossed each other and copied the pecs / abs, in a
  // leather close to the tanned skin, and its shoulder vertices kept ARM weights (the hug stretched them into flaps) → it read as a bare, lumpy chest. v3: ONE shell
  // from the shirt only, smoothed (no anatomy), a vest (cut short of the shoulder joints), weighted to the SPINE chain only (rigid under any arm pose); the body skin
  // and the shirt under it are dropped (nothing to poke through), the shirt is recoloured from its own shading (no blue denim map) and eased out on the sleeves.
  const V3T = !!O.v3, chestHalf = .5 * arms.L.sh.distanceTo(arms.R.sh) * (O.vestW ?? .78);
  const inVest = p => p.y > beltY - .01 * H && p.y < neckY && !isArm(p) && !isHand(p) && (!V3T || Math.abs(p.x - pelvis.x) < chestHalf);
  // RIG-3b (opt-in O.v3b): the MakeHuman worksuit is 11 mesh islands: shirt, bib front, back, 2 chest POCKETS (343 verts each), 2 straps, 3 rivets, a label.
  // v3 built the vest shell from all of them: the pockets / rivets became folded fins (the "horns"). v3b keeps only the big islands (≥ O.minIsland of the
  // verts) and drops the small ones from the shirt too; the vest takes every triangle with ANY vertex in the vest region (one ring past the shirt cut, so the
  // stair-stepped cut edge of the shirt is always under leather), and its boundary loop is smoothed (no zig-zag edge).
  const V3B = !!O.v3b, small = clothes && V3B ? smallIslands(clothes.geometry, O.minIsland ?? .08) : null; if (small) { info.v3b = {islands: small.islands, dropped: small.dropped, droppedVerts: small.droppedVerts}; ctx.small = small.mask; }
  { const tris = [], pos = [], uv = [], sk = [], sw = [], map = new Map(), wy = [], wv = [];
    for (const m of V3T ? [clothes ?? body] : [body, clothes].filter(Boolean)) { const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, ix = g.index.array, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, v = V3(0, 0, 0), ok = new Uint8Array(P.count), wp = [];
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const p = m.localToWorld(v.clone()); wp.push(p); ok[i] = inVest(p) ? 1 : 0; }
      const nm = new T.Matrix3().getNormalMatrix(m.matrixWorld);
      const okT = (a, b, c) => V3B && m === clothes ? !small.mask[a] && !small.mask[b] && !small.mask[c] && (ok[a] || ok[b] || ok[c]) && ![a, b, c].some(i => isHand(wp[i])) : ok[a] && ok[b] && ok[c];
      for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (!okT(a, b, c)) continue;
        for (const i of [a, b, c]) { const key = V3T ? `${Math.round(wp[i].x * 20)}_${Math.round(wp[i].y * 20)}_${Math.round(wp[i].z * 20)}` : m.uuid + i; if (!map.has(key)) { const n = V3(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize(), p = wp[i].clone().addScaledVector(n, O.thick * H), lp = body.worldToLocal(p);
            map.set(key, pos.length / 3); pos.push(lp.x, lp.y, lp.z); const pw = wp[i].clone().addScaledVector(n, O.thick * H); wy.push(pw.y); wv.push(pw);   /* worldToLocal(p) mutated p: keep a world copy */ const ang = Math.atan2(p.z - axis.z, p.x - axis.x); uv.push(ang / (2 * Math.PI) * 3, p.y / (.12 * H));
            for (let k = 0; k < 4; k++) { sk.push(SI ? SI.getComponent(i, k) : (k ? 0 : bi('spine03'))); sw.push(SI ? SW.getComponent(i, k) : (k ? 0 : 1)); } } tris.push(map.get(key)); } } }
    if (V3T) { const nV = pos.length / 3, nb = Array.from({length: nV}, () => new Set()), edge = new Map();   // Laplacian smoothing (boundary kept): no pecs, no folds
      for (let t = 0; t < tris.length; t += 3) for (const [a, b] of [[tris[t], tris[t + 1]], [tris[t + 1], tris[t + 2]], [tris[t + 2], tris[t]]]) { nb[a].add(b); nb[b].add(a); const k = a < b ? a + '_' + b : b + '_' + a; edge.set(k, (edge.get(k) ?? 0) + 1); }
      const bnd = new Uint8Array(nV); for (const [k, n] of edge) if (n === 1) for (const i of k.split('_')) bnd[+i] = 1;
      // a stiff leather vest drapes OVER the chest: in (angle round the spine axis, height) the radius is the max of the shirt there, dilated + blurred, never inside
      // the shirt (the dips between pecs / abs fill in; a smoothing pass alone keeps such low-frequency lumps)
      const NA = 40, NY = 18, grid = new Float32Array(NA * NY), cell = p => { const a = (Math.atan2(p.z - axis.z, p.x - axis.x) / (2 * Math.PI) + 1) % 1, y = clamp((p.y - beltY) / (neckY - beltY), 0, .9999); return [Math.floor(a * NA) % NA, Math.floor(y * NY), a * NA, y * NY]; };
      for (const p of wv) { const [i, j] = cell(p), r = Math.hypot(p.x - axis.x, p.z - axis.z); grid[j * NA + i] = Math.max(grid[j * NA + i], r); }
      for (let pass = 0; pass < 3; pass++) { const g0 = grid.slice(); for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) { let m = 0, sm2 = 0, c = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const jj = j + dj; if (jj < 0 || jj >= NY) continue; const v = g0[jj * NA + (i + di + NA) % NA]; if (!v) continue; m = Math.max(m, v); sm2 += v; c++; }
          grid[j * NA + i] = c ? (pass === 0 ? m : lerp(g0[j * NA + i] || sm2 / c, sm2 / c, .7)) : 0; } }
      const at = (fa, fy) => { const i0 = Math.floor(fa - .5), j0 = clamp(Math.floor(fy - .5), 0, NY - 2), u = fa - .5 - i0, v = clamp(fy - .5 - j0), G = (i, j) => grid[j * NA + ((i % NA) + NA) % NA];
        return lerp(lerp(G(i0, j0), G(i0 + 1, j0), u), lerp(G(i0, j0 + 1), G(i0 + 1, j0 + 1), u), v); };
      wv.forEach((p, i) => { if (bnd[i]) return; const [, , fa, fy] = cell(p), r0 = Math.hypot(p.x - axis.x, p.z - axis.z), r = Math.max(r0, at(fa, fy)), k = r / Math.max(1e-6, r0);
        const q = V3(axis.x + (p.x - axis.x) * k, p.y, axis.z + (p.z - axis.z) * k), lp = body.worldToLocal(q); pos[i * 3] = lp.x; pos[i * 3 + 1] = lp.y; pos[i * 3 + 2] = lp.z; });
      const hull = pos.slice();
      for (let it = 0; it < (O.smooth ?? 10); it++) { const q = pos.slice(), k = it % 2 ? -.53 : .5;   // then a light Taubin pass (no shrink) for the triangle-scale noise
        for (let i = 0; i < nV; i++) { if (bnd[i] || !nb[i].size) continue; let x = 0, y = 0, z = 0; for (const j of nb[i]) { x += q[j * 3]; y += q[j * 3 + 1]; z += q[j * 3 + 2]; } const c = nb[i].size;
          pos[i * 3] = lerp(q[i * 3], x / c, k); pos[i * 3 + 1] = lerp(q[i * 3 + 1], y / c, k); pos[i * 3 + 2] = lerp(q[i * 3 + 2], z / c, k); } }
      { const lim = .015 * H / body.getWorldScale(V3(1, 1, 1)).x; let fixed = 0;   // a welded seam vertex with odd neighbours can run away: never more than 1.5 % H from the hull
        for (let i = 0; i < nV; i++) { const dx = pos[i * 3] - hull[i * 3], dy = pos[i * 3 + 1] - hull[i * 3 + 1], dz = pos[i * 3 + 2] - hull[i * 3 + 2]; if (Math.hypot(dx, dy, dz) > lim) { pos[i * 3] = hull[i * 3]; pos[i * 3 + 1] = hull[i * 3 + 1]; pos[i * 3 + 2] = hull[i * 3 + 2]; fixed++; } } info.vestRunaway = fixed; }
      if (V3B) { const bn = Array.from({length: nV}, () => []); for (const [k, n] of edge) if (n === 1) { const [a, b] = k.split('_').map(Number); bn[a].push(b); bn[b].push(a); }
        let moved = 0;   // body-local: smooth each boundary loop (1-D Laplacian along it), never inward
        const loc0 = pos.slice(); for (let it = 0; it < (O.edgeSmooth ?? 12); it++) { const q = pos.slice();
          for (let i = 0; i < nV; i++) { if (!bnd[i] || bn[i].length !== 2) continue; const [a, b] = bn[i]; for (let c = 0; c < 3; c++) pos[i * 3 + c] = lerp(q[i * 3 + c], (q[a * 3 + c] + q[b * 3 + c]) / 2, .5); } }
        const ax0 = body.worldToLocal(axis.clone()), ay = body.worldToLocal(axis.clone().add(V3(0, 1, 0))).sub(ax0).normalize();
        for (let i = 0; i < nV; i++) { if (!bnd[i]) continue; const p = V3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), p0 = V3(loc0[i * 3], loc0[i * 3 + 1], loc0[i * 3 + 2]);
          const rad = v => { const d = v.clone().sub(ax0); return d.sub(ay.clone().multiplyScalar(d.dot(ay))); }, rp = rad(p), r1 = rp.length(), rr = rad(p0).length();
          if (r1 < rr && r1 > 1e-6) { p.add(rp.multiplyScalar(rr / r1 - 1)); pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; } if (p.distanceTo(p0) > 1e-6) moved++; }
        info.v3b.edgeSmoothed = moved; }
      // spine-only weights by height (rest pose): the vest is rigid on the spine chain, so a raised / hugging arm never drags it
      const chain = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01'].filter(n => bones.has(n) && bi(n) >= 0).map(n => ({i: bi(n), y: W(bones.get(n)).y}));
      for (let i = 0; i < nV; i++) { const y = wy[i]; let a = chain[0], b = chain[0], f = 0; for (let k = 0; k < chain.length - 1; k++) if (y >= chain[k].y) { a = chain[k]; b = chain[k + 1]; f = clamp((y - a.y) / Math.max(1e-6, b.y - a.y)); }
        sk.splice(i * 4, 4, a.i, b.i, 0, 0); sw.splice(i * 4, 4, 1 - f, f, 0, 0); }
      info.vest = {verts: nV, boundary: bnd.reduce((a, b) => a + b, 0), chain: chain.length, smooth: O.smooth ?? 10, src: clothes ? "shirt" : "body"}; }
    // the skirt: rings from the belt down to the hem, radius = the widest hip / thigh vertex in that direction × (1 + flare)
    const RS = 48, YS = 7, base = pos.length / 3, sp = bi('spine05') >= 0 ? bi('spine05') : 0;
    for (let yk = 0; yk < YS; yk++) { const y = lerp(beltY, hemY, yk / (YS - 1));
      for (let k = 0; k <= RS; k++) { const a = k / RS * 2 * Math.PI, r = Math.max(.05 * H, ringR(axis, y, .02 * H, a)) * (1.04 + O.flare * yk / (YS - 1)) + O.thick * H, p = V3(axis.x + Math.cos(a) * r, y, axis.z + Math.sin(a) * r), lp = body.worldToLocal(p);
        pos.push(lp.x, lp.y, lp.z); uv.push(k / RS * 3, y / (.12 * H)); sk.push(sp, 0, 0, 0); sw.push(1, 0, 0, 0); } }
    for (let yk = 0; yk < YS - 1; yk++) for (let k = 0; k < RS; k++) { const a = base + yk * (RS + 1) + k, b = a + RS + 1; tris.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(sk, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); g.setIndex(tris); g.computeVertexNormals();
    out.tunic = skinnedFrom(g, leatherMat, 'giant_tunic'); info.tunicTris = tris.length / 3;
    if (O.v3c) info.vest3c = vestLeather(T, {O, tunic: out.tunic, body, H, axis, hemY, neckY, leather: cc0Leather, rnd, patch}); }   // RIG-3c: the patched-leather texture (shape unchanged)
  // 4. the wide belt (a ring hull at beltY, dark leather) + a buckle; rolled cuffs at the elbows (linen rings)
  const ring = (c, y, h, rOf, mat, name, rigid) => { const RS = 48, pos = [], uv = [], ix = [];
    for (const [j, yy] of [y - h / 2, y + h / 2].entries()) for (let k = 0; k <= RS; k++) { const a = k / RS * 2 * Math.PI, r = rOf(a, yy), lp = body.worldToLocal(V3(c.x + Math.cos(a) * r, yy, c.z + Math.sin(a) * r)); pos.push(lp.x, lp.y, lp.z); uv.push(k / RS * 4, j); }
    for (let k = 0; k < RS; k++) ix.push(k, k + RS + 1, k + 1, k + 1, k + RS + 1, k + RS + 2);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return skinnedFrom(g, mat, name, rigid); };
  const beltMat = patch(new T.MeshStandardMaterial({color: O.belt, map: leather, roughness: .7, metalness: 0, side: T.DoubleSide}));
  out.belt = ring(axis, beltY, O.beltW * H, (a, y) => Math.max(.05 * H, ringR(axis, y, .02 * H, a)) * 1.06 + O.thick * H * 2.2, beltMat, 'giant_belt', bi('spine05') >= 0 ? bi('spine05') : 0);
  { const r = ringR(axis, beltY, .02 * H, Math.PI / 2) * 1.06 + O.thick * H * 3, bx = new T.BoxGeometry(.045 * H, O.beltW * H * 1.1, .008 * H).translate(axis.x, beltY, axis.z + r), BPp = bx.attributes.position;
    for (let i = 0; i < BPp.count; i++) { const lp = body.worldToLocal(V3(BPp.getX(i), BPp.getY(i), BPp.getZ(i))); BPp.setXYZ(i, lp.x, lp.y, lp.z); } bx.computeVertexNormals(); out.buckle = skinnedFrom(bx, patch(new T.MeshStandardMaterial({color: O.buckle, roughness: .5, metalness: .3})), 'giant_buckle', bi('spine05') >= 0 ? bi('spine05') : 0); }
  // 5. BARK GROWTH: shells of the bare forearm skin + the shoulder tops, offset out, cut into plates (a Voronoi crack mask → alphaTest) with the STALK's bark material
  //    + thin vines spiralling the forearms (rigid on the forearm bone)
  if (!bark?.map) throw new Error('giant v2: the bark growth needs the stalk bark textures (assets/realism.json slot stalk_bark)');
  const crack = (() => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), I = x.createImageData(S, S), pts = []; for (let k = 0; k < BGv.cell * BGv.cell; k++) pts.push([rnd() * S, rnd() * S]);
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) { let d1 = 1e9, d2 = 1e9; for (const [px, py] of pts) for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const d = Math.hypot(xx - px - ox, y - py - oy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      const e = (d2 - d1) / (S / BGv.cell), v = e < BGv.gap * .5 ? 0 : 255, i = (y * S + xx) * 4; I.data.set([v, v, v, 255], i); } x.putImageData(I, 0, 0);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
  const barkMat = patch(new T.MeshStandardMaterial({map: bark.map, normalMap: bark.normalMap ?? null, roughnessMap: bark.roughnessMap ?? null, alphaMap: crack, alphaTest: .5, color: new T.Color(BGv.tint), roughness: .92, metalness: 0, side: T.DoubleSide}));
  { const pos = [], uv = [], sk = [], sw = [], tris = [], map = new Map(), g0 = body.geometry, P = g0.attributes.position, N = g0.attributes.normal, ix = g0.index.array, SI = g0.attributes.skinIndex, SW = g0.attributes.skinWeight, v = V3(0, 0, 0), ok = new Uint8Array(P.count), wp = [];
    const nm = new T.Matrix3().getNormalMatrix(body.matrixWorld);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const p = body.localToWorld(v.clone()); wp.push(p); const fa = isForearm(p); let sh = false;
      for (const s of ['L', 'R']) { const A = arms[s]; if (p.distanceTo(A.sh) < BGv.shoulderR * H && p.y > A.sh.y - .01 * H) sh = true; } ok[i] = fa || sh ? 1 : 0; }
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (!(ok[a] && ok[b] && ok[c])) continue;
      for (const i of [a, b, c]) { if (!map.has(i)) { const n = V3(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize(), sh2 = ['L', 'R'].some(q => wp[i].distanceTo(arms[q].sh) < BGv.shoulderR * H), nz = .5 + .5 * Math.sin(wp[i].x * .21 + Math.sin(wp[i].y * .17) * 2) * Math.sin(wp[i].z * .19 + wp[i].y * .07), p = wp[i].clone().addScaledVector(n, BGv.thick * H * (sh2 ? 2.4 : 1.4) * (.55 + .9 * nz)), lp = body.worldToLocal(p);
          map.set(i, pos.length / 3); pos.push(lp.x, lp.y, lp.z); const s = isForearm(wp[i]) ?? (wp[i].x > 0 ? 'L' : 'R'), A = arms[s], ax2 = A.wr.clone().sub(A.el).normalize(), q = segInfo(wp[i], A.el, A.wr), rad = wp[i].clone().sub(q.q), ang = Math.atan2(rad.dot(V3(0, 1, 0).cross(ax2).normalize()), rad.y);
          uv.push(ang / (2 * Math.PI) * 3, q.t * A.el.distanceTo(A.wr) / 13); for (let k = 0; k < 4; k++) { sk.push(SI.getComponent(i, k)); sw.push(SW.getComponent(i, k)); } } tris.push(map.get(i)); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(sk, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); g.setIndex(tris); g.computeVertexNormals();
    out.bark = skinnedFrom(g, barkMat, 'giant_bark'); info.barkTris = tris.length / 3; }
  { const vm = patch(new T.MeshStandardMaterial({map: bark.map, normalMap: bark.normalMap ?? null, color: new T.Color('#6f8250'), roughness: .85, metalness: 0}));
    const g0 = body.geometry, P0 = g0.attributes.position, SI0 = g0.attributes.skinIndex, SW0 = g0.attributes.skinWeight, v0 = V3(0, 0, 0);
    for (const s of ['L', 'R']) { const A = arms[s], axv = A.wr.clone().sub(A.el), L = axv.length(), ax2 = axv.clone().normalize(), up = V3(0, 1, 0).sub(ax2.clone().multiplyScalar(ax2.y)).normalize(), sd2 = V3().crossVectors(ax2, up);
      // the bare forearm skin of this side: (u along the forearm, angle round it, radius, vertex) — the vines lie ON it and take its skin weights
      const fp = []; for (let i = 0; i < P0.count; i++) { v0.fromBufferAttribute(P0, i); const p = body.localToWorld(v0.clone()); if (isForearm(p) !== s) continue; const q = segInfo(p, A.el, A.wr), d = p.clone().sub(q.q); fp.push({u: q.t, a: Math.atan2(d.dot(sd2), d.dot(up)), r: d.length(), i}); }
      if (fp.length < 30) { info['vines' + s] = 'no bare forearm skin'; continue; }
      const surf = (u, a) => { let best = null, bd = 1e9; for (const f of fp) { const da = Math.atan2(Math.sin(f.a - a), Math.cos(f.a - a)), d = ((f.u - u) * L) ** 2 + (da * f.r) ** 2; if (d < bd) { bd = d; best = f; } } return best; };
      for (let k = 0; k < BGv.vines; k++) { const pts = [], ph = k * 2.1 + (s === 'L' ? 0 : 1), turns = 1.2 + k * .45; for (let j = 0; j <= 40; j++) { const u = lerp(.08, .95, j / 40), a = ph + u * turns * 2 * Math.PI, f = surf(u, a), r = (f?.r ?? .03 * H) + BGv.vineR * H * .8;
          pts.push(A.el.clone().addScaledVector(ax2, u * L).addScaledVector(up, Math.cos(a) * r).addScaledVector(sd2, Math.sin(a) * r)); }
        const tg = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, BGv.vineR * H, 6, false), P = tg.attributes.position, n = P.count, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { const w = V3(P.getX(i), P.getY(i), P.getZ(i)), q = segInfo(w, A.el, A.wr), d = w.clone().sub(q.q), f = surf(q.t, Math.atan2(d.dot(sd2), d.dot(up)));
          for (let c = 0; c < 4; c++) { SI[i * 4 + c] = SI0.getComponent(f.i, c); SW[i * 4 + c] = SW0.getComponent(f.i, c); } const lp = body.worldToLocal(w); P.setXYZ(i, lp.x, lp.y, lp.z); }
        tg.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); tg.setAttribute('skinWeight', new T.BufferAttribute(SW, 4)); tg.computeVertexNormals(); skinnedFrom(tg, vm, `giant_vine_${s}${k}`); } } }
  if (V3T) dressV3Under(T, {O, H, body, clothes, inVest, beltY, out, info, V3, barkMat, skinnedFrom, arms, BGv, small: ctx.small ?? null});
  return out;
}
// RIG-3 (O.v3): under the vest nothing may show or poke through: the body skin + the shirt torso triangles under the vest are dropped (kept in `out.torsoProbe`
// for the bare-skin gate: a hidden copy the fixture renders to prove the vest covers it), the shirt is recoloured from its own shading (linen above the belt,
// trousers below: no blue denim map) and eased out along its normals so the muscular arms never cut through the sleeves.
function dressV3Under(T, {O, H, body, clothes, inVest, beltY, out, info, V3, barkMat, skinnedFrom, arms, BGv, small}) {
  const cut = (m, probe) => { const g = m.geometry, P = g.attributes.position, ix = g.index.array, v = V3(0, 0, 0), ok = new Uint8Array(P.count), keep = [], gone = [];
    m.updateMatrixWorld(true); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); ok[i] = inVest(m.localToWorld(v)) ? 1 : 0; }
    for (let t = 0; t < ix.length; t += 3) ((ok[ix[t]] && ok[ix[t + 1]] && ok[ix[t + 2]]) || (small && m === clothes && (small[ix[t]] || small[ix[t + 1]] || small[ix[t + 2]])) ? gone : keep).push(ix[t], ix[t + 1], ix[t + 2]);
    if (probe) { const pg = g.clone(); pg.setIndex(gone.slice()); const pm = new T.SkinnedMesh(pg, new T.MeshBasicMaterial({color: '#ff00ff'})); pm.name = 'giant_torsoProbe'; pm.visible = false; pm.frustumCulled = false;
      pm.morphTargetInfluences = m.morphTargetInfluences; pm.morphTargetDictionary = m.morphTargetDictionary; m.parent.add(pm); pm.position.copy(m.position); pm.quaternion.copy(m.quaternion); pm.scale.copy(m.scale); pm.bind(m.skeleton, m.bindMatrix); out.torsoProbe = pm; }
    g.setIndex(keep); return gone.length / 3; };
  // ROOT CAUSE of RIG-2's floating cloth: giant.py deletes the body skin under the clothes and THEN gives every shirt vertex the weights of its nearest REMAINING body
  // vertex (hands, forearms, neck, feet): the sleeves + trousers followed the wrong bones as soon as an arm moved. v3 re-skins the shirt to the skeleton itself:
  // each vertex takes the 2 nearest limb / spine bone SEGMENTS (rest pose), weights ∝ 1 / d⁴ (no finger / face bones).
  if (clothes) { const CG = clothes.geometry, CP = CG.attributes.position, CSI = CG.attributes.skinIndex, CSW = CG.attributes.skinWeight, sk = clothes.skeleton, v = V3(0, 0, 0);
    clothes.updateMatrixWorld(true); const segs = [];
    for (const [i, b] of sk.bones.entries()) { if (!/^(spine0[1-5]|neck01|clavicle|shoulder01|upperarm0[12]|lowerarm0[12]|pelvis|upperleg0[12]|lowerleg0[12]|root)/.test(b.name.replace(/[LR]$/, ''))) continue;
      const c = b.children.find(q => q.isBone); if (!c) continue; segs.push({i, a: b.getWorldPosition(V3()), b: c.getWorldPosition(V3()), n: b.name}); }
    const near = p => segs.map(sg => { const ab = sg.b.clone().sub(sg.a), t = clamp(p.clone().sub(sg.a).dot(ab) / Math.max(1e-9, ab.lengthSq())); return {i: sg.i, d: p.distanceTo(sg.a.clone().addScaledVector(ab, t)) + 1e-3 * H}; }).sort((x, y) => x.d - y.d);
    for (let k = 0; k < CP.count; k++) { const p = clothes.localToWorld(v.fromBufferAttribute(CP, k).clone()), nn = near(p).slice(0, 2), w = nn.map(q => 1 / q.d ** 4), sw = w[0] + w[1];
      CSI.setXYZW(k, nn[0].i, nn[1].i, 0, 0); CSW.setXYZW(k, w[0] / sw, w[1] / sw, 0, 0); }
    CSI.needsUpdate = CSW.needsUpdate = true; info.v3w = {shirtReskinned: CP.count, segments: segs.length};
    // shoulder bark plates: the GLB has no shoulder skin (deleted under the shirt), so the plates grow on the SHIRT's shoulder tops, above the vest, same bark + crack mask
    const N = CG.attributes.normal, ix = CG.index.array, nm = new T.Matrix3().getNormalMatrix(clothes.matrixWorld), ok = new Uint8Array(CP.count), wp = [], pos = [], uv = [], skI = [], skW = [], tris = [], map = new Map();
    for (let i = 0; i < CP.count; i++) { const p = clothes.localToWorld(v.fromBufferAttribute(CP, i).clone()); wp.push(p); ok[i] = ['L', 'R'].some(q => p.distanceTo(arms[q].sh) < (BGv.shoulderR3 ?? .1) * H && p.y > arms[q].sh.y - .005 * H) ? 1 : 0; }
    for (let t = 0; t < ix.length; t += 3) { const tri = [ix[t], ix[t + 1], ix[t + 2]]; if (!tri.every(i => ok[i])) continue;
      for (const i of tri) { if (!map.has(i)) { const n = V3(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize(), pw = wp[i].clone().addScaledVector(n, (O.thick + .007) * H), lp = body.worldToLocal(pw.clone());
          map.set(i, pos.length / 3); pos.push(lp.x, lp.y, lp.z);
          if (O.v3b) { const q = wp[i].distanceTo(arms.L.sh) < wp[i].distanceTo(arms.R.sh) ? arms.L.sh : arms.R.sh, d = wp[i].clone().sub(q), R = (BGv.shoulderR3 ?? .1) * H;   // v3b: spherical UV round the shoulder joint (v3's planar x/z map streaked into vertical fringes on the arm side)
            uv.push(Math.atan2(d.z, d.x) * R / 13, Math.acos(clamp(d.y / Math.max(1e-6, d.length()), -1, 1)) * R / 13); } else uv.push(wp[i].x / 13, wp[i].z / 13 + wp[i].y / 26); for (let c = 0; c < 4; c++) { skI.push(CSI.getComponent(i, c)); skW.push(CSW.getComponent(i, c)); } } tris.push(map.get(i)); } }
    if (tris.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(skI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(skW, 4)); g.setIndex(tris); g.computeVertexNormals();
      // (opt-in BGv.shoulder3d, RIG-3d) the shoulder plates in their own SOLID, darker bark material: the crack-mask holes showed the white linen shirt through
      // every gap (the white "broken tile" look in profile); the forearm bark keeps barkMat unchanged
      const S3 = BGv.shoulder3d, sMat = S3 ? (() => { const m = barkMat.clone(); m.alphaMap = null; m.alphaTest = 0; m.color = new T.Color(S3.tint); m.envMapIntensity = S3.env ?? 1; m.roughness = S3.roughness ?? m.roughness; if (barkMat.onBeforeCompile) m.onBeforeCompile = barkMat.onBeforeCompile; m.needsUpdate = true; return m; })() : barkMat;
      out.barkShoulders = skinnedFrom(g, sMat, 'giant_bark_shoulders'); } info.v3w.shoulderBarkTris = tris.length / 3; if (BGv.shoulder3d) info.v3w.shoulder3d = {...BGv.shoulder3d}; }
  info.v3 = {bodyTrisUnderVest: cut(body, true)};
  if (!clothes) return;
  info.v3.shirtTrisUnderVest = cut(clothes, false);
  const g = clothes.geometry, P = g.attributes.position, N = g.attributes.normal, n = P.count, col = new Float32Array(n * 3), v = V3(0, 0, 0), nm = new T.Matrix3().getNormalMatrix(clothes.matrixWorld);
  const lin = new T.Color(O.linen), tr = new T.Color(O.trousers ?? '#4a4036'), ease = (O.ease ?? .004) * H;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); const w = clothes.localToWorld(v.clone()), c = w.y > beltY - .02 * H ? lin : tr; col.set([c.r, c.g, c.b], i * 3);
    const nn = V3(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize(), lp = clothes.worldToLocal(w.addScaledVector(nn, ease)); P.setXYZ(i, lp.x, lp.y, lp.z); }
  P.needsUpdate = true; g.setAttribute('color', new T.BufferAttribute(col, 3));
  const cm = [].concat(clothes.material)[0], img = cm.map?.image;
  if (img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const I = x.getImageData(0, 0, c.width, c.height), d = I.data; let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; const mean = sum / (d.length / 4) || 1;
    for (let i = 0; i < d.length; i += 4) { const l = clamp((.3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]) / mean, .45, 1.25) * 200; d[i] = d[i + 1] = d[i + 2] = l; }
    x.putImageData(I, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.flipY = cm.map.flipY; t.wrapS = cm.map.wrapS; t.wrapT = cm.map.wrapT; cm.map = t; }
  cm.color = new T.Color('#ffffff'); cm.vertexColors = true; cm.needsUpdate = true; info.v3.shirt = {recolour: !!img, ease: +(ease).toFixed(2)};
}
// the limb surface radius round axis point q in direction angle a (max distance of nearby source points in that direction), for the vines
function radialAt(src, q, ax, a, up, sd, maxR = 25) { let r = 0; for (const p of src) { const d = p.clone().sub(q), along = d.dot(ax); if (Math.abs(along) > 2.5) continue; const x = d.dot(up), y = d.dot(sd), ang = Math.atan2(y, x), da = Math.abs(Math.atan2(Math.sin(ang - a), Math.cos(ang - a))), rr = Math.hypot(x, y); if (da < .35 && rr < maxR) r = Math.max(r, rr); } return r; }

// ---- SOFT FOG (render part): camera-facing puffs on bones; unlit; alpha fades where the puff meets geometry (depth of the scene behind it) and near the lens;
// normal blending (never additive). fog.update(camera, depthTexture, w, h, t) each frame (the fixture renders the scene depth first, fog hidden).
function makeFog(T, {G, bones, W, H, group}) {
  const L = fogLayout(G).filter(q => bones.has(q.bone)), n = L.length, geo = new T.InstancedBufferGeometry(); geo.copy(new T.PlaneGeometry(1, 1)); geo.instanceCount = n;
  const off = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n); geo.setAttribute('iOff', new T.InstancedBufferAttribute(off, 3)); geo.setAttribute('iSize', new T.InstancedBufferAttribute(size, 1)); geo.setAttribute('iPh', new T.InstancedBufferAttribute(ph, 1));
  const mat = new T.ShaderMaterial({transparent: true, depthWrite: false, depthTest: true, blending: T.NormalBlending, toneMapped: true,
    uniforms: {tDepth: {value: null}, uRes: {value: new T.Vector2(1, 1)}, uNear: {value: .3}, uFar: {value: 2e4}, uSoft: {value: G.fog.soft * H}, uNearF: {value: (G.fog.near ?? G.fog.soft) * H}, uCol: {value: new T.Color(G.fog.colour).multiplyScalar(G.fog.light)}, uAlpha: {value: G.fog.alpha}, uHasDepth: {value: 0}},
    vertexShader: `attribute vec3 iOff; attribute float iSize; attribute float iPh; varying vec2 vUv; varying float vZ; varying float vPh;
      void main(){ vUv = uv; vPh = iPh; vec4 mv = viewMatrix * vec4(iOff, 1.0); mv.xy += position.xy * iSize; vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `#include <packing>
      uniform sampler2D tDepth; uniform vec2 uRes; uniform float uNear, uFar, uSoft, uNearF, uAlpha, uHasDepth; uniform vec3 uCol; varying vec2 vUv; varying float vZ; varying float vPh;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 c = vUv - 0.5; float r = length(c) * 2.0; float n = vn(c * 3.0 + vPh * 7.0) * 0.6 + vn(c * 7.0 - vPh * 3.0) * 0.4; float a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.6);
        float soft = 1.0; if (uHasDepth > 0.5) { float d = texture2D(tDepth, gl_FragCoord.xy / uRes).x; float sz = -perspectiveDepthToViewZ(d, uNear, uFar); soft = clamp((sz - vZ) / uSoft, 0.0, 1.0); }
        float nearFade = clamp((vZ - uNearF) / uNearF, 0.0, 1.0);   /* no veil over the lens: puffs near the camera fade out */ gl_FragColor = vec4(uCol, a * uAlpha * soft * nearFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh = new T.Mesh(geo, mat); mesh.name = 'giant-fog'; mesh.frustumCulled = false; mesh.renderOrder = 6; group.add(mesh);
  // the fog lives in world space: the group's matrix is undone in update (offsets written in world units)
  mesh.matrixAutoUpdate = false;
  function update(camera, depthTex = null, w = 1, h = 1, t = 0) { group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(); mesh.matrix.copy(inv); mesh.matrixWorldNeedsUpdate = true;
    L.forEach((q, i) => { const p = W(bones.get(q.bone)); const dr = G.fog.drift * H; p.add(new T.Vector3(q.off[0] * H + Math.sin(t * .3 + q.phase) * dr, q.off[1] * H + Math.sin(t * .2 + q.phase * 1.3) * dr * .5, q.off[2] * H + Math.cos(t * .25 + q.phase) * dr));
      off.set([p.x, p.y, p.z], i * 3); size[i] = q.size * H; ph[i] = q.phase; });
    geo.attributes.iOff.needsUpdate = geo.attributes.iSize.needsUpdate = geo.attributes.iPh.needsUpdate = true;
    mat.uniforms.tDepth.value = depthTex; mat.uniforms.uHasDepth.value = depthTex ? 1 : 0; mat.uniforms.uRes.value.set(w, h); mat.uniforms.uNear.value = camera.near; mat.uniforms.uFar.value = camera.far; }
  return {mesh, update, layout: L};
}
