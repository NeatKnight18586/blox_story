// parts/locations/house.js — GREEK-5 HO GREEK HOUSE KIT (You Win Again): ONE warm interior = DINING ROOM (table, 4 stools, 4 clay plates, an oil lamp) + BEDROOM (bed, pillow, a bronze hand MIRROR on a stand with a real
// planar reflection, a candle that burns down as a pure function of t) + a DOORWAY between them; a window in each room (PICTURE_LOCK rows 18-31, 49, 71-73). Day = sun + window; night = the same set, a cool moon through
// the window + the warm lamp, never too dark (HOUSE.night). Frame: y = 0 floor, the house spans x -8..8 (dining x < 0, bedroom x > 0), z -5 (back wall, windows) .. +5 (open side = the camera); no roof (the sun comes in over the walls).
// R6 actors face +z at yaw 0. One preset (HOUSE) -> pure layout (marks, stools, plates, candle) + buildHouse(T, {mats, Reflector}). Lights are practical: lamp + candle (point), window + moon (spot); the sun is the fixture's one sun.
import {makePrims} from './prims.js';
export const HOUSE = {
  room: {x0: -8, x1: 8, zBack: -5, zFront: 5, h: 8, wall: .6, floor: .3},
  door: {x: 0, z: 0, w: 3.6, h: 6.6},   // the doorway in the dividing wall (x = 0)
  windows: [{x: -4, w: 4, y0: 3.1, y1: 6.7}, {x: 4.2, w: 3.4, y0: 3.1, y1: 6.7}],   // in the back wall (dining, bedroom)
  table: {x: -4, z: -1, w: 6, d: 3.2, h: 2.5}, stools: [[-5.6, -3.1], [-2.4, -3.1], [-5.6, 1.1], [-2.4, 1.1]], stoolH: 1.55,
  bed: {x0: 4.3, x1: 7.6, z0: -4.5, z1: 2.4, h: 1.5, mattress: .55},
  mirror: {x: 1.9, z: -4.35, standH: 3.0, r: .95, tilt: -.12},   // bronze disc on a post, facing +z
  candle: {x: 3.35, z: -4.3, tableH: 2.1, h: .9, burnT: 60},
  lamp: {x: -4, z: -1, y: 2.5},
  marks: {mom: [-4, 2.7, 180], maeDining: [-.9, -1.1, 90], heroStool: [-2.4, 1.1, 180], heroBed: [5.9, -1.4, 270], petPillow: [6.0, -3.6, 0], maeFloor: [2.6, -.4, 90], maeMirror: [1.9, -2.5, 180], heroDoor: [0, 0, 90], maeDoor: [3.2, 0.6, 270], petSill: [4.2, 0, -4.3]},   // [x, z, yawDeg]
  light: {day: {sunColor: '#ffe2b8', windowColor: '#cfe2ff', windowI: 55, lampI: 12, candleI: 4, envScale: 1.8}, night: {sunScale: .15, moonColor: '#9db6ff', moonI: 60, lampI: 26, candleI: 8, exposureGain: 1.5, envScale: .55}},   // night: moon through the window + lamp, exposure gain keeps it readable
};
const D = Math.PI / 180;
// mark(name): heroBed y = the mattress top
export function mark(name, P = HOUSE) { const m = P.marks[name]; if (!m) throw Error('unknown house mark ' + name); const bed = name === 'heroBed' ? P.bed.h + P.bed.mattress - .25 : 0; return {pos: [m[0], bed, m[1]], yaw: +(m[2] * D).toFixed(5)}; }
export const stoolSpots = (P = HOUSE) => P.stools.map(([x, z], i) => ({i, pos: [x, 0, z], seat: P.stoolH, facing: z < P.table.z ? 0 : Math.PI}));   // facing the table
export const plateSpots = (P = HOUSE) => P.stools.map(([x, z], i) => ({i, pos: [x, P.table.h + .04, z + (z < P.table.z ? 1.0 : -1.0)], r: .6}));
export const bedBox = (P = HOUSE) => ({...P.bed, cx: (P.bed.x0 + P.bed.x1) / 2, cz: (P.bed.z0 + P.bed.z1) / 2});
// the candle burns down as a pure function of t: height from 1 x h to .3 x h over burnT s (LESSONS 10); the flame flickers (sin of t), never random
export function candleAt(t, P = HOUSE) { const C = P.candle, f = Math.min(1, Math.max(0, t / C.burnT)), h = C.h * (1 - .7 * f); return {h: +h.toFixed(4), frac: +f.toFixed(4), top: [C.x, C.tableH + h, C.z], flicker: +(1 + .08 * Math.sin(t * 9.1) + .05 * Math.sin(t * 23.3)).toFixed(4)}; }
export const inRoom = (x, z, P = HOUSE) => x > P.room.x0 + P.room.wall && x < P.room.x1 - P.room.wall && z > P.room.zBack + P.room.wall / 2 && z < P.room.zFront;
const flat = (T, c, o = {}) => new T.MeshStandardMaterial({color: c, roughness: o.rough ?? .85, metalness: o.metal ?? 0, side: T.DoubleSide});
export function buildHouse(T, {mats, P = HOUSE, Reflector = null, tile = 6} = {}) {
  for (const k of ['wall', 'floor', 'wood', 'marble']) if (!mats?.[k]) throw Error(`house: material ${k} missing (hard FAIL, LESSONS 4)`);
  const group = new T.Group(); group.name = 'house'; const p = makePrims(T, group, {tile}), R = P.room, W = R.wall, ch = R.h;
  const clay = flat(T, '#b5693f'), linen = flat(T, '#efe6d2'), wool = flat(T, '#b0452e'), olive = flat(T, '#6d7a45'), bronze = flat(T, '#b98a4b', {rough: .35, metal: .75}), wax = flat(T, '#f1e6c8');
  // floor, rug, walls (back wall with 2 window holes, dividing wall with the doorway, 2 end walls); the open +z side = the camera, an optional cutaway wall `front` (hidden)
  p.box(0, -R.floor / 2, 0, R.x1 - R.x0 + W * 2, R.floor, R.zFront - R.zBack + W, mats.floor, {cls: 'house', name: 'floor'});
  p.box(-4, .02, -1, 7, .06, 5, wool, {cls: 'house', tiled: false}); p.box(-4, .05, -1, 6.2, .06, 4.2, flat(T, '#d8c38a'), {cls: 'house', tiled: false});
  const wallSeg = (x0, x1, y0, y1, z, mat) => p.box((x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, W, mat, {cls: 'house'});
  { const xs = [R.x0 - W / 2]; let x = R.x0 - W / 2; for (const w of P.windows) { const a = w.x - w.w / 2, b = w.x + w.w / 2; wallSeg(x, a, 0, ch, R.zBack, mats.wall); wallSeg(a, b, 0, w.y0, R.zBack, mats.wall); wallSeg(a, b, w.y1, ch, R.zBack, mats.wall);
      p.box((a + b) / 2, w.y0 - .08, R.zBack + .12, w.w + .5, .16, .5, mats.marble, {cls: 'house'});   // sill
      for (const sx of [a - .09, b + .09]) p.box(sx, (w.y0 + w.y1) / 2, R.zBack + .1, .18, w.y1 - w.y0, .4, mats.wood, {cls: 'house'}); p.box((a + b) / 2, w.y1 + .09, R.zBack + .1, w.w + .4, .18, .4, mats.wood, {cls: 'house'}); x = b; }
    wallSeg(x, R.x1 + W / 2, 0, ch, R.zBack, mats.wall); }
  p.box(R.x0 - W / 2, ch / 2, 0, W, ch, R.zFront - R.zBack + W, mats.wall, {cls: 'house'}); p.box(R.x1 + W / 2, ch / 2, 0, W, ch, R.zFront - R.zBack + W, mats.wall, {cls: 'house'});
  { const d = P.door, z0 = R.zBack - W / 2, z1 = d.z - d.w / 2, z2 = d.z + d.w / 2, z3 = R.zFront; const seg = (a, b, y0, y1) => p.box(0, (y0 + y1) / 2, (a + b) / 2, W, y1 - y0, b - a, mats.wall, {cls: 'house'}); seg(z0, z1, 0, ch); seg(z2, z3, 0, ch); seg(z1, z2, d.h, ch);
    for (const sz of [z1 - .12, z2 + .12]) p.box(0, d.h / 2, sz, W + .3, d.h, .24, mats.wood, {cls: 'house'}); p.box(0, d.h + .12, d.z, W + .3, .24, d.w + .5, mats.wood, {cls: 'house'}); }
  const front = new T.Group(); front.name = 'house:frontWall'; front.visible = false; group.add(front); { const q = makePrims(T, front, {tile}); q.box(0, ch / 2, R.zFront, R.x1 - R.x0 + W * 2, ch, W, mats.wall, {cls: 'house'}); }
  // dining: table (top + 4 legs), 4 stools, 4 clay plates + a jug, the oil lamp
  const Tb = P.table; p.box(Tb.x, Tb.h - .15, Tb.z, Tb.w, .3, Tb.d, mats.wood, {cls: 'table'}); for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(Tb.x + sx * (Tb.w / 2 - .35), (Tb.h - .3) / 2, Tb.z + sz * (Tb.d / 2 - .35), .4, Tb.h - .3, .4, mats.wood, {cls: 'table'});
  for (const s of stoolSpots(P)) { p.cyl(s.pos[0], P.stoolH - .2, s.pos[2], .85, .25, mats.wood, {cls: 'house', seg: 16}); for (const a of [0, 1, 2]) { const an = a * 2.094 + .5; p.cyl(s.pos[0] + Math.cos(an) * .5, 0, s.pos[2] + Math.sin(an) * .5, .1, P.stoolH - .2, mats.wood, {cls: 'house', seg: 6}); } }
  const plates = plateSpots(P).map(s => p.cyl(s.pos[0], s.pos[1], s.pos[2], s.r, .1, clay, {rt: s.r * .8, seg: 24, cls: 'plate', name: 'plate' + s.i}));
  p.cyl(Tb.x + 1.2, Tb.h, Tb.z - .2, .4, .9, clay, {rt: .26, seg: 12, cls: 'house'}); p.sph(Tb.x + 1.2, Tb.h + 1.0, Tb.z - .2, .22, clay, {seg: 8, cls: 'house'});
  const L = P.lamp; p.cyl(L.x, L.y, L.z, .45, .22, clay, {rt: .3, seg: 12, cls: 'house'}); p.sph(L.x + .35, L.y + .25, L.z, .13, flat(T, '#ffd890', {rough: .5}), {seg: 8, cls: 'house', shadow: false}).material.emissive = new T.Color('#ff9a30');
  // bedroom: bed (frame, mattress, sheet, pillow, a folded blanket), mirror on a stand, candle on a small table
  const Bd = bedBox(P); p.box(Bd.cx, Bd.h / 2 - .25, Bd.cz, Bd.x1 - Bd.x0, Bd.h - .5, Bd.z1 - Bd.z0, mats.wood, {cls: 'bed'}); for (const [x, z] of [[Bd.x0 + .2, Bd.z0 + .2], [Bd.x1 - .2, Bd.z0 + .2], [Bd.x0 + .2, Bd.z1 - .2], [Bd.x1 - .2, Bd.z1 - .2]]) p.box(x, .6, z, .45, 1.2, .45, mats.wood, {cls: 'bed'});
  p.box(Bd.cx, Bd.h + P.bed.mattress / 2 - .25, Bd.cz, Bd.x1 - Bd.x0 - .3, P.bed.mattress, Bd.z1 - Bd.z0 - .3, linen, {cls: 'bed', tiled: false});
  p.box(Bd.cx, Bd.h + P.bed.mattress + .03, Bd.cz + 1.2, Bd.x1 - Bd.x0 - .4, .1, Bd.z1 - Bd.z0 - 2.9, flat(T, '#d9c9a4'), {cls: 'bed', tiled: false});
  const pil = p.sph(Bd.cx, Bd.h + P.bed.mattress + .25, Bd.z0 + .95, .9, linen, {sx: 1.4, sy: .45, sz: 1.0, seg: 16, cls: 'pillow', tiled: false, name: 'pillow'});
  p.box(Bd.cx, Bd.h - .1, Bd.z0 - .1, Bd.x1 - Bd.x0, 2.2, .3, mats.wood, {cls: 'bed'});   // headboard
  const M = P.mirror; p.cyl(M.x, 0, M.z, .45, .3, mats.wood, {cls: 'mirror', seg: 12}); p.cyl(M.x, .3, M.z, .09, M.standH - .3, bronze, {cls: 'mirror', seg: 8}); { const ring = new T.TorusGeometry(M.r + .07, .08, 8, 40); ring.rotateX(M.tilt); ring.translate(M.x, M.standH + M.r - .02, M.z - .05); p.add(ring, bronze, {cls: 'mirror', tiled: false}); }   // a bronze rim round the disc
  let mirrorMesh; { const geo = new T.CircleGeometry(M.r, 40);
    if (Reflector) { mirrorMesh = new Reflector(geo, {color: 0xd9c08c, textureWidth: 768, textureHeight: 768, clipBias: .003}); } else { mirrorMesh = new T.Mesh(geo, bronze); }
    mirrorMesh.position.set(M.x, M.standH + M.r - .02, M.z - .03); mirrorMesh.rotation.x = M.tilt; mirrorMesh.userData.cls = 'mirrorface'; mirrorMesh.name = 'mirror:bronze'; group.add(mirrorMesh); }
  const C = P.candle; p.box(C.x, C.tableH / 2 - .1, C.z, 1.6, C.tableH, 1.2, mats.wood, {cls: 'house'}); p.cyl(C.x, C.tableH, C.z, .3, .08, bronze, {cls: 'house', seg: 12});
  const candle = p.cyl(C.x, 0, C.z, .17, 1, wax, {cls: 'candle', seg: 10, name: 'candle'}); candle.position.y = C.tableH + .04; candle.geometry.translate(0, -.5, 0); candle.geometry.translate(0, .5, 0);   // origin at its base; scale.y = height
  const flame = new T.Mesh(new T.SphereGeometry(.15, 10, 8), new T.MeshBasicMaterial({color: '#ffcc66'})); flame.scale.set(1, 1.8, 1); flame.userData.cls = 'flame'; group.add(flame);
  // practical lights
  const lamp = new T.PointLight('#ffb15c', 0, 22, 1.4); lamp.position.set(L.x, L.y + .9, L.z); lamp.castShadow = false; group.add(lamp);
  const candleL = new T.PointLight('#ffa850', 0, 12, 1.5); group.add(candleL);
  const win = new T.SpotLight('#cfe2ff', 0, 40, 1.2, .9, 1.2); win.position.set(P.windows[1].x - 1, 6, R.zBack - 6); win.target.position.set(P.windows[1].x + 1, 1.2, 1); group.add(win, win.target);
  const winD = new T.SpotLight('#cfe2ff', 0, 40, 1.2, .9, 1.2); winD.position.set(P.windows[0].x + 1, 6, R.zBack - 6); winD.target.position.set(P.windows[0].x - 1, 1.2, 1); group.add(winD, winD.target);
  const apply = (night, t = 0) => { const Lt = P.light, d = Lt.day, n = Lt.night, cd = candleAt(t, P); candle.scale.y = cd.h; flame.position.set(...cd.top).y += .12; flame.scale.set(cd.flicker, 1.8 * cd.flicker, cd.flicker);
    lamp.intensity = night ? n.lampI : d.lampI; candleL.position.set(C.x, cd.top[1] + .5, C.z); candleL.intensity = (night ? n.candleI : d.candleI) * cd.flicker;
    for (const s of [win, winD]) { s.color.set(night ? n.moonColor : d.windowColor); s.intensity = night ? n.moonI : d.windowI; } return {night, candle: cd}; };
  apply(false, 0);
  let tris = 0; group.traverse(o => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; });
  return {group, front, apply, mirror: mirrorMesh, plates, pillow: pil, candle, flame, lights: {lamp, candle: candleL, windows: [win, winD]}, stats: {tris: Math.round(tris)}};
}
