// scripts/v2/searope-world-build.js — raw export (scripts/v2/searope-world.js) -> stories/sea-rope/board/world.json in BOARD scene-local studs. Pure maths, no engine.
//   node scripts/v2/searope-world-build.js renders/world/raw.json stories/sea-rope/board/world.json
// Board frame (engine/sealayout.js): board (x, y, z) -> hero hull frame X = side (B/2 + z), Y = deckY + y, Z = zA + bowSign x -> world through the hero group's matrixWorld.
import {readFileSync, writeFileSync} from 'node:fs';
const [inp, outp] = process.argv.slice(2), R = JSON.parse(readFileSync(inp, 'utf8')), W = R.raw, F = W.F, r2 = v => +v.toFixed(2), D = 180 / Math.PI;
const mul = (M, p) => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]];
const rot = (M, d) => [M[0] * d[0] + M[4] * d[1] + M[8] * d[2], M[1] * d[0] + M[5] * d[1] + M[9] * d[2], M[2] * d[0] + M[6] * d[1] + M[10] * d[2]];
const inv = M => { const m = M, a = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]], t = [m[12], m[13], m[14]];   // rigid (rotation + translation, maybe uniform scale)
  const s2 = a[0][0] ** 2 + a[1][0] ** 2 + a[2][0] ** 2, at = [[a[0][0], a[1][0], a[2][0]], [a[0][1], a[1][1], a[2][1]], [a[0][2], a[1][2], a[2][2]]].map(r => r.map(x => x / s2)), nt = at.map(r => -(r[0] * t[0] + r[1] * t[1] + r[2] * t[2]));
  return [at[0][0], at[1][0], at[2][0], 0, at[0][1], at[1][1], at[2][1], 0, at[0][2], at[1][2], at[2][2], 0, nt[0], nt[1], nt[2], 1]; };
const HW = W.heroMW, HI = inv(HW), side = F.side, B = F.B, zA = F.zA, bs = F.bowSign, deckY = F.deckY;
const hull2b = h => [(h[2] - zA) * bs, h[1] - deckY, side * h[0] - B / 2], world2b = w => hull2b(mul(HI, w)), b2world = b => mul(HW, [side * (B / 2 + b[2]), deckY + b[1], zA + bs * b[0]]);
const dirB = dw => { const h = rot(HI, dw); return [bs * h[2], h[1], side * h[0]]; }, yawOf = d => +(Math.atan2(d[0], d[2]) * D).toFixed(2);
// the board -> world matrix (column-major 4x4, three.js order): world = HW x hull(board); hull(board) = A board + t with A = [[0,0,side],[0,1,0],[bs,0,0]] (rows X, Y, Z), t = (side B/2, deckY, zA)
const A = [[0, 0, side], [0, 1, 0], [bs, 0, 0]], t = [side * B / 2, deckY, zA];
const Hh = [A[0][0], A[1][0], A[2][0], 0, A[0][1], A[1][1], A[2][1], 0, A[0][2], A[1][2], A[2][2], 0, t[0], t[1], t[2], 1];
const mm = (P, Q) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += P[k * 4 + r] * Q[c * 4 + k]; return o; };
const toWorld = mm(HW, Hh).map(v => +v.toFixed(5));
const waterB = (() => { const o = [HW[12], 0, HW[14]]; return r2(world2b(o)[1]); })();
const ships = Object.fromEntries(W.ships.map(s => [s.i, s]));
const shipB = (s, p) => hull2b(mul(HI, mul(s.mw, p)));   // ship-local point -> board
const dirShip = (s, d) => dirB(rot(s.mw, d));
// ---- hull / deck / masts / sails / rails / castle / props classification of one real ship (ship-local boxes; deck level = md.deckY)
function classify(s) {
  const out = {hull: [], masts: [], sails: [], rails: [], castle: [], props: []}, dk = s.deckY;
  s.parts.forEach((q, k) => { const sz = q.max.map((v, a) => v - q.min[a]), c = q.min.map((v, a) => (v + q.max[a]) / 2), xz = Math.max(sz[0], sz[2]), h = sz[1], spar = false;   // masts / yards now come from s.spars (cell-column analysis, scripts/v2/searope-world.js), not from the (merged) mesh components
    const box = {id: `${s.i}:${k}`, centre: shipB(s, c).map(r2), size: sz.map(r2), yaw: yawOf(dirShip(s, [0, 0, 1])), y0: r2(shipB(s, [c[0], q.min[1], c[2]])[1]), y1: r2(shipB(s, [c[0], q.max[1], c[2]])[1])};
    if (q.sail) out.sails.push(box); else if (spar) out.masts.push(box); else if (q.min[1] < dk - .5) out.hull.push(box);
    else if (sz[2] > 8 && sz[0] < 1.6 && q.max[1] <= dk + 4.8) out.rails.push(box); else if (q.max[1] - dk > 3.5 && xz > 4) out.castle.push(box); else out.props.push(box); });
  const sp = s.spars, Y = shipB(s, [0, s.deckY, 0])[1] - s.deckY;
  if (sp) { out.masts = sp.masts.map((m, k) => { const c = [m.c[0], (m.y0 + m.y1) / 2, m.c[1]], b = shipB(s, c); return {id: `${s.i}:mast${k}`, centre: b.map(r2), size: [r2(2 * m.r), r2(m.y1 - m.y0), r2(2 * m.r)], yaw: yawOf(dirShip(s, [0, 0, 1])), y0: r2(shipB(s, [c[0], m.y0, c[2]])[1]), y1: r2(shipB(s, [c[0], m.y1, c[2]])[1]), top: r2(shipB(s, [c[0], m.y1, c[2]])[1]), cells: m.cells}; });
    out.yards = sp.yards.map((q, k) => { const c = q.min.map((v, a) => (v + q.max[a]) / 2), sz = q.max.map((v, a) => v - q.min[a]); return {id: `${s.i}:yard${k}`, centre: shipB(s, c).map(r2), size: sz.map(r2), yaw: yawOf(dirShip(s, [0, 0, 1])), y0: r2(shipB(s, [c[0], q.min[1], c[2]])[1]), y1: r2(shipB(s, [c[0], q.max[1], c[2]])[1])}; }); out.sparsInfo = {yardsTotal: sp.yardsTotal, cellsAbove: sp.cellsAbove}; } else out.yards = [];
  void Y; return out; }
const MAST_CELLS = 30;   // a mast = a vertex-column cluster of >= 30 cells (mast + its yards / rigging); thinner clusters go to `rigging`
const splitMasts = o => { o.rigging = o.masts.filter(m => m.cells < MAST_CELLS); o.masts = o.masts.filter(m => m.cells >= MAST_CELLS).map(m => ({...m, size: [2, m.size[1], 2]})); return o; };
const Hs = ships[W.heroI], Ns = ships[W.nbI], deckOf = s => { const rows = s.deckRows, L = rows.map(r => shipB(s, [r[1], s.deckY, r[0]])), Rr = rows.map(r => shipB(s, [r[2], s.deckY, r[0]])); return [...L, ...Rr.reverse()].map(p => [r2(p[0]), r2(p[2])]); };
const real = s => { const cl = classify(s), top = s.top ? shipB(s, s.top) : null, rowsOk = s.deckRows?.length;
  return {id: 'ship' + s.i, shipI: s.i, model: s.model, centre: shipB(s, [0, s.deckY, 0]).map(r2), yaw: yawOf(dirShip(s, [0, 0, 1])), length: r2(s.overallL), hullLength: r2(s.L), beam: r2(s.B), overallBeam: r2(s.overallB),
    deckY: r2(shipB(s, [0, s.deckY, 0])[1]), mastTopY: top ? r2(top[1]) : null, deckOutline: rowsOk ? deckOf(s) : null, ...cl, partsTotal: s.partsTotal, partsKept: s.parts.length,
    dressing: (s.dressing ?? []).map((d, k) => { const c = d.min.map((v, a) => (v + d.max[a]) / 2); return {id: `${s.i}:d${k}`, name: d.name, kind: d.kind, centre: shipB(s, c).map(r2), size: d.max.map((v, a) => r2(v - d.min[a])), yaw: yawOf(dirShip(s, [0, 0, 1]))}; })}; };
const hero = splitMasts(real(Hs)), sister = splitMasts(real(Ns));
// ---- dock checks (owner 2026-12-17): hulls / castles / masts of the two ships must not intersect (axis-aligned in the board frame: same yaw), and the deck-height difference
const solid = o => [...o.hull, ...o.castle, ...o.masts, ...o.rails].map(b => ({id: b.id, cat: o.hull.includes(b) ? 'hull' : o.castle.includes(b) ? 'castle' : o.masts.includes(b) ? 'mast' : 'rail', lo: [0, 1, 2].map(a => b.centre[a] - b.size[a === 0 ? 0 : a === 1 ? 1 : 2] / 2), hi: [0, 1, 2].map(a => b.centre[a] + b.size[a === 0 ? 0 : a === 1 ? 1 : 2] / 2)}));
// boxes are {centre (board), size [across-keel, h, along-keel]}; for yaw 90 the keel runs along board x: across = z, along = x
const alongX = o => Math.abs(Math.sin((o.hull[0]?.yaw ?? 90) * Math.PI / 180)) > .7, aab = (o, b) => alongX(o) ? {lo: [b.centre[0] - b.size[2] / 2, b.centre[1] - b.size[1] / 2, b.centre[2] - b.size[0] / 2], hi: [b.centre[0] + b.size[2] / 2, b.centre[1] + b.size[1] / 2, b.centre[2] + b.size[0] / 2]} : {lo: [b.centre[0] - b.size[0] / 2, b.centre[1] - b.size[1] / 2, b.centre[2] - b.size[2] / 2], hi: [b.centre[0] + b.size[0] / 2, b.centre[1] + b.size[1] / 2, b.centre[2] + b.size[2] / 2]};
const sol = o => [['hull', o.hull], ['castle', o.castle], ['mast', o.masts], ['rail', o.rails], ['yard', o.yards]].flatMap(([cat, L]) => L.map(b => ({id: b.id, cat, ...aab(o, b)})));
const SH = sol(hero), SN = sol(sister), hits = [];
for (const a of SH) for (const b of SN) if ([0, 1, 2].every(k => a.lo[k] < b.hi[k] && b.lo[k] < a.hi[k])) hits.push([a.id, a.cat, b.id, b.cat]);
const dock = {on: !!W.dock?.on, params: W.dock ?? null, solidBoxes: [SH.length, SN.length], intersections: hits.length, intersectionList: hits.slice(0, 30), deckYHero: hero.deckY, deckYSister: sister.deckY, deckDifference: r2(sister.deckY - hero.deckY),
  mastTops: {hero: hero.masts.map(m => m.top), sister: sister.masts.map(m => m.top)}};
// ---- gap between the hero's rail and the sister's rail along z at x = 0 (board): the outline extents
const zr = o => { const z = o.deckOutline.filter(p => Math.abs(p[0]) < 3).map(p => p[1]); return z.length ? [Math.min(...z), Math.max(...z)] : null; };
const hz = zr(hero), nz = zr(sister);
const fleet = W.ships.map(s => { const top = s.top ? shipB(s, s.top) : null, c = shipB(s, [0, s.deckY, 0]); return {id: 'ship' + s.i, shipI: s.i, centre: c.map(r2), yaw: yawOf(dirShip(s, [0, 0, 1])), length: r2(s.overallL), beam: r2(s.overallB), deckY: r2(c[1]), mastTopY: top ? r2(top[1]) : null, role: s.i === W.heroI ? 'hero' : s.i === W.nbI ? 'sister' : 'fleet'}; });
const marks = W.marks.map(m => { const s = ships[m.shipI], b = shipB(s, m.local); return {stage: m.stage, id: m.id, actor: m.actor, ship: m.ship, pos: b.map(r2), floor: m.floor, u: m.u, v: m.v}; });
const aabbB = (mn, mx) => { const pts = []; for (const x of [mn[0], mx[0]]) for (const y of [mn[1], mx[1]]) for (const z of [mn[2], mx[2]]) pts.push(world2b([x, y, z])); const lo = [0, 1, 2].map(a => Math.min(...pts.map(p => p[a]))), hi = [0, 1, 2].map(a => Math.max(...pts.map(p => p[a]))); return {centre: lo.map((v, a) => r2((v + hi[a]) / 2)), size: lo.map((v, a) => r2(hi[a] - v)), min: lo.map(r2), max: hi.map(r2)}; };
const PINS = JSON.parse(readFileSync('engine/fixtures/fleet/kraken-pins.json', 'utf8'));
const camB = (pos, tgt, fov) => ({pos: world2b(pos).map(r2), look: world2b(tgt).map(r2), vfov: fov});
const kraken = {}; for (const [v, k] of [['D1', 'D'], ['M1', 'M'], ['E1', 'E']]) { const pin = PINS[k], live = W.kraken[v]; kraken[v] = {camera: camB(pin.pos, pin.tgt, pin.fov), ...(pin.anchor ? {anchorWorld: pin.anchor, anchorBoard: world2b([pin.anchor[0], 0, pin.anchor[1]]).map(r2), yaw: pin.yaw} : {}), parts: live?.meshes ? live.meshes.map(m => ({name: m.name, ...aabbB(m.min, m.max)})) : null, error: live?.error ?? null, note: live?.note ?? null}; }
const center = W.spiral.at, cB = world2b([center[0], 0, center[1]]).map(r2);
const cast = Object.fromEntries(Object.entries(W.cast).map(([id, c]) => [id, {height: c.height, width: c.width, depth: c.depth, scaleY: c.scaleY, build: c.build}]));
const bcam = id => { const c = W.cams[id]; if (!c || c.error) return {error: c?.error ?? 'missing'}; const q = c.q, [x, y, z, w] = q, f = [-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))]; return {pos: world2b(c.pos).map(r2), dirBoard: dirB(f).map(r2), vfov: c.fov}; };
const OUT = {
  _doc: 'SEA-ROPE WORLD EXPORT (docs/STORYBOARD.md): the REAL sets the layout reel renders (parts/seastage.js enterLayout: the real hero ship + the real fleet, board scene-local studs), exported by scripts/v2/searope-world.js + searope-world-build.js. Boxes: {id, centre, size [across-keel w, h, along-keel l], yaw} (yaw 0 = facing +z; size is in the ship\'s own axes). Frame: origin = hero rail point abeam the HERO deck mark; x = along the hero keel toward the bow; y up, 0 = hero deck top; z = across the gap to the sister\'s ship.',
  frame: {origin: 'hero ship rail point abeam the HERO deck mark (stages.json A1)', x: 'along the hero keel toward the bow', y: 'up, 0 = hero deck top', z: 'across the gap toward the sister\'s ship', yaw0: 'facing +z', mirror: !!F.flip,
    hull: {side: F.side, beamB: F.B, zA: F.zA, bowSign: F.bowSign, deckY: F.deckY}, toWorld, toWorldNote: 'column-major 4x4 (three.js order): world = toWorld x [x y z 1]; the world is the board\'s MIRROR IMAGE when mirror = true (the renderer flips the finished frame)'},
  waterY: waterB, hero, sister, fleet, spiral: {centre: cB, centreWorld: center, ships: W.ships.length, layout: 'spiralPetal', params: W.spiral.petal},
  whirlpool: {centre: cB, radius: W.whirl.radius, depth: W.whirl.depth, core: W.whirl.core, note: 'the whirlpool opens at the spiral centre (engine/fixtures/fleet/sea2.js C = fleetP.at)'},
  kraken, cams: {B2: bcam('B2'), F11: bcam('W4')}, marks, cast, castMarksUsed: R.marks,
  extras: {cleatHero: [0.6, 1.0, r2(R.edges.hero - .2)], cleatSister: [0.6, 1.0, r2(R.edges.sister + .2)], note: 'DOCKED world: the cleats sit .2 inside each rail (engine/sealayout.js CLEAT_H / CLEAT_S still hold the old 6-stud-gap numbers -z -0.2 / 6.2 -: the reel must read these). Old note:'+ 'engine/sealayout.js CLEAT_H / CLEAT_S (board x, y, z) — rope ends of the layout reel; nets / washline are placed by the layout (extrasOf) on the board numbers'},
  gap: W.dock?.on ? {heroRailZ: r2(R.edges.hero), sisterRailZ: r2(R.edges.sister), width: r2(R.edges.sister - R.edges.hero), deckRasterWidth: hz && nz ? r2(nz[0] - hz[1]) : null, note: 'rail = the outermost non-sail vertex in the rail band (deck + .8 .. + 3.5, mid-ship third) of each ship; deckRasterWidth = the walkable deck raster edges (deckOutline), 1-2 studs wider'} : hz && nz ? {heroRailZ: hz[1], sisterRailZ: nz[0], width: r2(nz[0] - hz[1])} : null,
  dock, edges: R.edges, minnowMark: {pos: [0, sister.deckY, R.marks.find(m => m.id === 'SISTER').pos[2]], note: 'on her rail, opposite the HERO mark (board x = 0)'}, heroMark: {pos: R.marks.find(m => m.id === 'HERO').pos},
  counts: {heroYards: hero.yards.length, sisterYards: sister.yards.length, fleetShips: fleet.length, heroHull: hero.hull.length, heroMasts: hero.masts.length, heroSails: hero.sails.length, heroRails: hero.rails.length, heroCastle: hero.castle.length, heroProps: hero.props.length, heroDressing: hero.dressing.length,
    sisterHull: sister.hull.length, sisterMasts: sister.masts.length, sisterSails: sister.sails.length, sisterRails: sister.rails.length, sisterCastle: sister.castle.length, sisterProps: sister.props.length, sisterDressing: sister.dressing.length,
    marks: marks.length, castActors: Object.keys(cast).length, krakenParts: Object.values(kraken).reduce((n, k) => n + (k.parts?.length ?? 0), 0)},
  frames: R.frames, cams3: R.cams, boardMarks: R.marks, errors: R.errors};
writeFileSync(outp, JSON.stringify(OUT, null, 1)); console.log(JSON.stringify({counts: OUT.counts, waterY: OUT.waterY, gap: OUT.gap, mirror: OUT.frame.mirror, spiral: OUT.spiral.centre}));
