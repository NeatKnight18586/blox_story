// parts/locations/agora.js — GREEK-5 AG AGORA STREET KIT (You Win Again): a ~60-stud street between temple fronts, a STOA (colonnade + benches + lectern = the outdoor school), a chariot-bus stop
// (chariot + 2 horses = ONE prop), market stalls, a Blink Day banner between two columns, a wooden signpost pointing the WRONG way (PICTURE_LOCK rows 7-17).
// Frame: y = 0 is the street, the street runs along x (-30..30), centre z = 0; the stoa + stalls + temples stand on -z (behind), the camera side is +z. R6 actors face +z at yaw 0 (a character ~5 studs).
// One preset (AGORA) -> pure layout (marks, bench seats, stalls, column spots, chariot path as a pure function of t) + one builder buildAgora(T, {mats}). Light = the theatre's (sun 32, warm haze): parts/locations/theatre.js THEATRE.light.
// A missing material is the caller's hard FAIL (LESSONS 4); nothing is invented here but our own primitives (box / cylinder / prism).
import {makePrims} from './prims.js';
export const AGORA = {
  street: {x0: -30, x1: 30, w: 14, curb: .35},
  stoa: {x0: -29, x1: -5, zFront: -8, depth: 5.5, h: 7.4, cols: 8, colR: .55, roof: .7},
  benches: {rows: 2, perRow: 3, x0: -22, dx: 4.4, z0: -4.6, dz: 2.6, w: 3.6, d: .8, h: 1.5},   // face -z (toward the lectern under the stoa)
  lectern: {x: -17.5, z: -7.2, h: 3.1},
  temples: [{x: -14, z: -26, cols: 6, w: 18, h: 12, d: 8}, {x: 20, z: -28, store: 'G346', cols: 6, w: 18, h: 12, d: 8}],   // backdrop temple fronts; G346 (Athenian Temple, store 2858677739) is swapped in by the fixture when it is cached
  stalls: [{x: 2, z: -8.6, awning: ['#b9553a', '#efe3c9']}, {x: 8.4, z: -8.6, awning: ['#3f6f8f', '#efe3c9']}, {x: 14.8, z: -8.6, awning: ['#c8a23a', '#efe3c9']}],
  banner: {between: [5, 7], w: 5.8, h: 3.2, y: 4.5},   // hung between two stoa columns (index in 0..cols-1, 2 bays apart) -> x from colX()
  signpost: {x: 3.2, z: 5.6, h: 6.2, pointsTo: -1},   // the theatre is to +x; the arrow points -x (the wrong way)
  busStop: {x: 17, z: 4.6, sign: 3.8},
  chariot: {z: 2.2, speed: 13, x0: 40, x1: -40, wheelR: 1.1},   // rolls along -x at z = chariot.z
  marks: {hero: [10, 3.6, 0], teacher: [-17.5, -6.3, 0], zeus: [-1, 0.5, 0], mino: [-26, 3, 0], petBench: [-17, -3.2, 0], heroStoa: [-21.4, -3.5, 180]},   // [x, z, yawDeg]
  light: {sunPhiDeg: -65, sunElDeg: 32},
};
const D = Math.PI / 180;
export const colX = (i, P = AGORA) => { const S = P.stoa; return +(S.x0 + (S.x1 - S.x0) * i / (S.cols - 1)).toFixed(3); };
export const streetLength = (P = AGORA) => P.street.x1 - P.street.x0;
export function mark(name, P = AGORA) { const m = P.marks[name]; if (!m) throw Error('unknown agora mark ' + name); return {pos: [m[0], 0, m[1]], yaw: +(m[2] * D).toFixed(5)}; }
// benches face -z; seats: 2 per bench, sitting on the bench top (seat surface y = h); [{pos, yaw (facing the lectern = PI), bench, row}]
export function benchSeats(P = AGORA) { const B = P.benches, out = []; for (let r = 0; r < B.rows; r++) for (let k = 0; k < B.perRow; k++) for (const s of [-1, 1])
  out.push({pos: [+(B.x0 + k * B.dx + s * B.w * .25).toFixed(3), B.h, +(B.z0 + r * B.dz).toFixed(3)], yaw: Math.PI, bench: r * B.perRow + k, row: r}); return out; }
export const stallSpots = (P = AGORA) => P.stalls.map((s, i) => ({i, pos: [s.x, 0, s.z], w: 5, d: 3.2, awning: s.awning}));
// the chariot path: x(t) from x0 to x1 at `speed`, a pure function of t (LESSONS 10); facing -x; wheel angle = distance / wheelR
export function chariotAt(t, P = AGORA) { const C = P.chariot, dir = Math.sign(C.x1 - C.x0), x = C.x0 + dir * C.speed * Math.max(0, t), done = (x - C.x1) * dir >= 0;
  return {pos: [+(done ? C.x1 : x).toFixed(4), 0, C.z], yaw: dir < 0 ? -Math.PI / 2 : Math.PI / 2, wheel: +((C.speed * Math.max(0, t)) / C.wheelR).toFixed(4), done}; }
// dust puffs behind the chariot at time t: n spheres, a pure function of t (positions + radius + opacity); the fixture draws them
export function dustAt(t, P = AGORA, n = 7) { const c = chariotAt(t, P), dir = Math.sign(P.chariot.x1 - P.chariot.x0), out = [];
  for (let i = 0; i < n; i++) { const age = (i + 1) * .18, tt = t - age; if (tt < 0) continue; const q = chariotAt(tt, P); out.push({pos: [q.pos[0] - dir * .6, .5 + age * .9, q.pos[2] + (i % 2 ? .5 : -.5) * age], r: +(.55 + age * .9).toFixed(3), opacity: +Math.max(0, .5 - age * .38).toFixed(3)}); } return out; }
// where the street's far ends and backdrops are (for cameras + the fog): {minX, maxX, minZ, maxZ}
export const extent = (P = AGORA) => ({minX: P.street.x0 - 6, maxX: P.street.x1 + 6, minZ: Math.min(...P.temples.map(t => t.z - t.d)) - 4, maxZ: P.street.w / 2 + 6});

// ---- builders --------------------------------------------------------------------------------------------------------------------------------------------------------------------
const flat = (T, c, o = {}) => new T.MeshStandardMaterial({color: c, roughness: o.rough ?? .85, metalness: o.metal ?? 0, side: o.side ?? T.FrontSide, ...o.extra});
function column(p, x, z, r, h, marble, base = 0) { p.box(x, base + .2, z, r * 2.6, .4, r * 2.6, marble, {cls: 'agora'}); p.cyl(x, base + .4, z, r, h - .9, marble, {rt: r * .86, seg: 16, cls: 'agora'}); p.box(x, base + h - .25, z, r * 2.8, .5, r * 2.8, marble, {cls: 'agora'}); }
function templeFront(p, t, mats, skip) {
  const {x, z, cols, w, h, d} = t, steps = 3; for (let i = 0; i < steps; i++) p.box(x, i * .35 + .175, z + 1 + (steps - i) * .4, w + 1 - i * .6, .35, d + (steps - i) * .8, mats.stone, {cls: 'agora'});
  const y0 = steps * .35, ch = h - 2.2; for (let i = 0; i < cols; i++) column(p, x - w / 2 + .9 + (w - 1.8) * i / (cols - 1), z + d / 2 - .6, .62, ch, mats.marble, y0);
  p.box(x, y0 + ch + .45, z + d / 2 - .6, w + .4, .9, 1.9, mats.marble, {cls: 'agora'});   // entablature
  p.prism(x, y0 + ch + .9, z + d / 2 - 1.55, w + .6, 2.6, 1.9, mats.marble, {cls: 'agora'});   // pediment
  p.box(x, y0 + ch / 2, z - d / 2 + .3, w - 1.6, ch, .6, mats.stone, {cls: 'agora'});   // the cella wall behind the columns
  p.box(x, y0 + 2.2, z - d / 2 + .65, 3.2, 4.4, .12, mats.wood, {cls: 'agora'}); }   // the temple door
export function buildChariot(T, {mats} = {}) {   // ONE prop facing +z: a two-wheeled car + a yoke + 2 horses; the fixture rotates it onto chariotAt(t).yaw
  const g = new T.Group(); g.name = 'chariot'; const p = makePrims(T, g, {tile: 3}), bronze = flat(T, '#b98a4b', {rough: .5, metal: .6}), wood = mats.wood, chest = flat(T, '#8a5a36'), bay = flat(T, '#6b4429'), mane = flat(T, '#2c2018'), R = AGORA.chariot.wheelR;
  p.box(0, R + .5, -1.2, 2.6, .35, 2.4, wood, {cls: 'prop'}); p.box(-1.3, R + 1.2, -1.2, .2, 1.4, 2.4, wood, {cls: 'prop'}); p.box(1.3, R + 1.2, -1.2, .2, 1.4, 2.4, wood, {cls: 'prop'}); p.box(0, R + 1.2, -2.35, 2.6, 1.4, .2, wood, {cls: 'prop'});   // floor + 3 sides
  p.box(0, R + .5, 1.2, .3, .3, 4.4, wood, {cls: 'prop'});   // the pole to the yoke
  g.userData.wheels = []; for (const s of [-1, 1]) { const w = new T.Group(); w.position.set(s * 1.55, R, -1.2); g.add(w); const q = makePrims(T, w, {tile: 3}); q.cyl(0, -.12, 0, R, .24, wood, {rx: 0, rz: Math.PI / 2, seg: 20, cls: 'prop', to: w}); q.box(0, 0, 0, .3, R * 2, .22, bronze, {cls: 'prop', to: w}); q.box(0, 0, 0, .3, .22, R * 2, bronze, {cls: 'prop', to: w}); q.box(0, 0, 0, .3, R * 1.4, .18, bronze, {rx: .7, cls: 'prop', to: w}); g.userData.wheels.push(w); }
  for (const s of [-1, 1]) { const x = s * 1.2, z = 3.6;   // horse: body, neck, head, 4 legs, tail, mane
    p.box(x, 2.8, z, 1.5, 1.7, 3.4, s < 0 ? chest : bay, {cls: 'prop'}); p.box(x, 4.0, z + 1.8, .8, 2.2, .9, s < 0 ? chest : bay, {rx: -.5, cls: 'prop'}); p.box(x, 4.95, z + 2.65, .7, .75, 1.5, s < 0 ? chest : bay, {rx: .25, cls: 'prop'});
    p.box(x, 4.55, z + 1.5, .22, 1.3, .6, mane, {rx: -.5, cls: 'prop'}); p.box(x, 3.1, z - 1.9, .3, 1.5, .3, mane, {rx: .5, cls: 'prop'});
    for (const [lx, lz] of [[-.5, 1.2], [.5, 1.2], [-.5, -1.2], [.5, -1.2]]) p.box(x + lx, 1.0, z + lz, .38, 2.0, .38, s < 0 ? chest : bay, {cls: 'prop'}); }
  p.box(0, 4.3, 3.4, 3.2, .18, .35, wood, {cls: 'prop'}); return g; }
export function buildAgora(T, {mats, P = AGORA, tile = 7, skipStore = []} = {}) {
  for (const k of ['stone', 'marble', 'wood', 'ground']) if (!mats?.[k]) throw Error(`agora: material ${k} missing (hard FAIL, LESSONS 4)`);
  const group = new T.Group(); group.name = 'agora'; const p = makePrims(T, group, {tile}), stats = {}, tagged = {};
  const cloth = {linen: flat(T, '#e8dcc2'), red: flat(T, '#b9553a'), ochre: flat(T, '#c8a23a'), blue: flat(T, '#3f6f8f'), clay: flat(T, '#a8613c'), olive: flat(T, '#6d7a45'), dark: flat(T, '#3a2c20')};
  const S = P.street, len = S.x1 - S.x0;
  // street (packed earth) + curbs + the far ground apron
  p.box((S.x0 + S.x1) / 2, -.2, 0, len + 12, .4, S.w, mats.ground, {cls: 'agora', tiled: true, name: 'street'}); p.box((S.x0 + S.x1) / 2, -.45, -12, len + 80, .3, 60, mats.ground, {cls: 'agora', name: 'apron'});
  for (const sz of [-1, 1]) p.box((S.x0 + S.x1) / 2, S.curb / 2 - .05, sz * (S.w / 2 + .3), len + 12, S.curb, .6, mats.stone, {cls: 'agora'});
  // temple fronts (backdrop). A temple flagged `store` is skipped when opts.skipStore holds its pick (the fixture places the cached store model instead).
  for (const t of P.temples) if (!t.store || !skipStore.includes(t.store)) templeFront(p, t, mats, null);
  // the stoa: back wall, floor, roof slab, colonnade, 2 rows of bench in FRONT, a lectern under the roof
  const A = P.stoa, zb = A.zFront - A.depth; p.box((A.x0 + A.x1) / 2, .15, (A.zFront + zb) / 2, A.x1 - A.x0 + 3, .3, A.depth + 1, mats.stone, {cls: 'agora'});
  p.box((A.x0 + A.x1) / 2, A.h / 2, zb, A.x1 - A.x0 + 2, A.h, .7, mats.stone, {cls: 'agora'});
  p.box((A.x0 + A.x1) / 2, A.h + .15, (A.zFront + zb) / 2, A.x1 - A.x0 + 3, A.roof, A.depth + 1.4, mats.marble, {cls: 'agora'}); p.prism((A.x0 + A.x1) / 2, A.h + A.roof, zb - .2, A.x1 - A.x0 + 3, 1.4, A.depth + 1.6, flat(T, '#b4673f'), {cls: 'agora'});
  for (let i = 0; i < A.cols; i++) column(p, colX(i, P), A.zFront, A.colR, A.h, mats.marble, .3);
  const B = P.benches; for (let r = 0; r < B.rows; r++) for (let k = 0; k < B.perRow; k++) { const x = B.x0 + k * B.dx, z = B.z0 + r * B.dz; p.box(x, B.h - .1, z, B.w, .24, B.d, mats.wood, {cls: 'agora'}); for (const sx of [-1, 1]) p.box(x + sx * (B.w / 2 - .25), (B.h - .2) / 2, z, .24, B.h - .2, B.d - .1, mats.stone, {cls: 'agora'}); }
  { const L = P.lectern; p.box(L.x, L.h / 2, L.z, 1.5, L.h, 1.1, mats.wood, {cls: 'agora'}); p.box(L.x, L.h + .05, L.z + .1, 1.9, .14, 1.4, mats.wood, {cls: 'agora', rx: -.25}); }
  // market stalls: 4 posts, a striped awning (2 colours), a counter, jars + crates
  for (const s of stallSpots(P)) { const [x, , z] = s.pos, [c1, c2] = s.awning.map(c => flat(T, c, {side: T.DoubleSide}));
    for (const px of [-2.3, 2.3]) for (const pz of [-1.4, 1.4]) p.cyl(x + px, 0, z + pz, .13, 5, mats.wood, {cls: 'agora', seg: 8});
    for (let k = 0; k < 6; k++) p.box(x - 2.1 + k * .84, 5.1 + (k % 1) * 0, z, .84, .12, 3.4, k % 2 ? c2 : c1, {cls: 'agora', rx: .14, tiled: false}); p.box(x, 1.5, z + .9, 4.4, .2, 1.2, mats.wood, {cls: 'agora'}); p.box(x, .75, z + .9, 4.2, 1.5, 1.0, mats.wood, {cls: 'agora'});
    for (let k = 0; k < 4; k++) { const jx = x - 1.5 + k * 1, mat = [cloth.clay, cloth.olive, cloth.ochre, cloth.red][(k + s.i) % 4]; p.cyl(jx, 1.6, z + .9, .38, .8, mat, {rt: .26, seg: 10, cls: 'agora'}); p.sph(jx, 2.5, z + .9, .2, mat, {seg: 8, cls: 'agora'}); }
    p.box(x - 1.9, .5, z - .9, 1, 1, 1, mats.wood, {cls: 'agora'}); p.box(x + 1.7, .45, z - .9, 1.2, .9, 1, mats.wood, {cls: 'agora'}); }
  // the Blink Day banner between two stoa columns: a hanging cloth with an open-eye emblem (canvas texture) + two cords
  { const [a, b] = P.banner.between, xa = colX(a, P), xb = colX(b, P), cx = (xa + xb) / 2, w = Math.min(P.banner.w, Math.abs(xb - xa) - 1.1), cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
    g.fillStyle = '#e8d9b4'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#b9553a'; g.fillRect(0, 0, 512, 22); g.fillRect(0, 234, 512, 22);
    g.fillStyle = '#fff'; g.strokeStyle = '#2a1d14'; g.lineWidth = 9; g.beginPath(); g.moveTo(130, 128); g.quadraticCurveTo(256, 20, 382, 128); g.quadraticCurveTo(256, 236, 130, 128); g.fill(); g.stroke(); g.fillStyle = '#3f6f8f'; g.beginPath(); g.arc(256, 128, 40, 0, 6.283); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(256, 128, 18, 0, 6.283); g.fill();
    g.fillStyle = '#2a1d14'; g.font = 'bold 40px serif'; g.textAlign = 'center'; g.fillText('BLINK DAY', 256, 62 - 20); const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.PlaneGeometry(w, P.banner.h), new T.MeshStandardMaterial({map: tex, roughness: .9, side: T.DoubleSide})); m.position.set(cx, P.banner.y, A.zFront + .5); m.castShadow = m.receiveShadow = true; m.userData.cls = 'banner'; m.name = 'banner:blinkday'; group.add(m); tagged.banner = m;
    p.box(cx, P.banner.y + P.banner.h / 2 + .1, A.zFront + .5, w + .4, .12, .12, mats.wood, {cls: 'agora'}); }
  // the signpost: a post + an arrow board pointing the WRONG way (-x) with a small painted theatre emblem (3 arches)
  { const G = P.signpost, cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const g = cv.getContext('2d'); g.fillStyle = '#d8b878'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#3a2418'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 90);
    g.fillStyle = '#7a3a24'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(80 + i * 48, 66, 20, Math.PI, 0); g.lineTo(100 + i * 48, 78); g.lineTo(60 + i * 48, 78); g.fill(); } g.fillRect(52, 74, 150, 8);
    p.cyl(G.x, 0, G.z, .22, G.h, mats.wood, {cls: 'sign', seg: 8}); const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; const dir = G.pointsTo;
    const sh = new T.Shape(); sh.moveTo(-2.1, -.55); sh.lineTo(1.3, -.55); sh.lineTo(1.3, -.95); sh.lineTo(2.5, 0); sh.lineTo(1.3, .95); sh.lineTo(1.3, .55); sh.lineTo(-2.1, .55); sh.closePath();
    const ag = new T.ShapeGeometry(sh), uvs = ag.attributes.position, uv = new Float32Array(uvs.count * 2); for (let i = 0; i < uvs.count; i++) { uv[i * 2] = (uvs.getX(i) + 2.1) / 4.6; uv[i * 2 + 1] = (uvs.getY(i) + .95) / 1.9; } ag.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const board = new T.Mesh(ag, new T.MeshStandardMaterial({map: tex, roughness: .8, side: T.DoubleSide})); board.scale.x = dir; board.position.set(G.x + dir * .1, G.h - 1.1, G.z + .28); board.castShadow = true; board.userData.cls = 'sign'; board.name = 'signpost:arrow'; group.add(board); tagged.sign = board; }
  // the chariot-bus stop: a stone bench, a post with a round bronze disc, a small awning; the chariot itself = buildChariot (the fixture moves it)
  { const Bs = P.busStop; p.box(Bs.x, .7, Bs.z - 1.4, 4.6, .3, 1.1, mats.stone, {cls: 'agora'}); for (const sx of [-1, 1]) p.box(Bs.x + sx * 2, .35, Bs.z - 1.4, .4, .7, 1, mats.stone, {cls: 'agora'});
    p.cyl(Bs.x + 3, 0, Bs.z - 1.4, .18, Bs.sign, mats.wood, {cls: 'agora', seg: 8}); p.cyl(Bs.x + 3, Bs.sign - .15, Bs.z - 1.2, .85, .14, flat(T, '#b98a4b', {rough: .45, metal: .6}), {cls: 'agora', rx: Math.PI / 2, seg: 24}); }
  let tris = 0; group.traverse(o => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; }); stats.tris = Math.round(tris); return {group, tagged, stats};
}
