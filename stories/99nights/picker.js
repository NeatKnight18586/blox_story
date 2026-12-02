// stories/99nights/picker.js — SHOT PICKER rows for "99 Nights" (story-local data): one entry per PICTURE_LOCK row = the frame to judge, the place,
// the MUST SEE subject (cast name | anchor), the insert object, the group, the action point. Then scripts/v2/shotpick.js renders 6 candidates per row,
// scores them and pre-picks; scripts/v2/picksheet.py draws review/99nights/picks-N.png.
//   node stories/99nights/previs.js && node stories/99nights/picker.js && node scripts/v2/shotpick.js --rows stories/99nights/build/pick-rows.json
//   && python3 scripts/v2/picksheet.py --rows stories/99nights/build/pick-rows.json --out review/99nights/picks
import {readFileSync, writeFileSync} from 'node:fs';
import {SETS, TENTS, TENT_FIRES, CLIFF_Y, GLOW_FAR, EDGE_PATH} from './world.js';
const D2R = Math.PI / 180;

const D = 'stories/99nights', F = 60, r3 = v => +v.toFixed(3);
const spec = JSON.parse(readFileSync(`${D}/episode.json`, 'utf8')), see = JSON.parse(readFileSync(`${D}/build/see.json`, 'utf8'));
const LOCK = JSON.parse(readFileSync(`${D}/build/lock2brief.json`, 'utf8')).rows, END = spec.end;
const [CX, CZ] = SETS.camp, [VX, VZ] = SETS.cave, [KX, KZ] = SETS.cliff, [TX, TZ] = SETS.tree;
// MUST SEE objects (world.js anchors + previs.js AP): p = the point, H = its size (studs), face = the side it shows (x, z), from = a fixed viewpoint for the insert
const t0 = TENTS[0], hm = [(t0.x * .72 + t0.x + 6) / 2, (t0.z * .72 + 1 + t0.z + 24) / 2], tl = Math.hypot(t0.x, t0.z);
const AN = {board: {p: [5.87, 5.3, -9.96], H: 3.2, face: [-.342, -.94]}, axeCamp: {p: [-8.6, .45, 3.2], H: 1.6}, axeCave: {p: [VX + 3.9, .45, VZ - 7.3], H: 1.6},
  hoof: {p: [hm[0], .3, hm[1]], H: 2.5, face: [(t0.x * .72 - hm[0]) / 30, 1]}, tent0: {p: [t0.x * .93, 2.2, t0.z * .93], H: 4.5, face: [-t0.x / tl, -t0.z / tl]},
  tentfire0: {p: [TENT_FIRES[0][0], .6, TENT_FIRES[0][2]], H: 2.2}, tents3: {p: [(TENTS[1].x + TENTS[2].x + TENTS[3].x) / 3, 2.2, (TENTS[1].z + TENTS[2].z + TENTS[3].z) / 3], H: 9},
  trunk: {p: [TX + 4.2, 4, TZ], H: 7, face: [-1, 0]}, campfire: {p: [CX, .8, CZ], H: 2.5}, bonfire: {p: [VX, 5, VZ], H: 12},
  glowFar: {p: GLOW_FAR, H: 30, from: [KX + 4, CLIFF_Y + 4, KZ + 2]}, glowAhead: {p: GLOW_FAR, H: 30, from: [GLOW_FAR[0] - 36, 4, GLOW_FAR[2] - 66]}, waveFires: {p: [340, 1.5, 110], H: 60, from: [KX, CLIFF_Y + 9, KZ - 6]},
  // E1 (every noun gets a frame): the marshmallow sticks planted by the fire (world.js), Lulu's sleeping bag (tent 1)
  marshmallow: {p: [4.3, 1.8, 6.3], H: 1.8, face: [1, -.3], elev: 22}   /* the marshmallow ends of the 3 planted sticks (world.js: base (2.9…3.6, 3.4…5.0), lean .55, yaw −72…−54°) */, sleepingBag: (() => { const t1 = TENTS[1], a = t1.yaw * Math.PI / 180; return {p: [r3(t1.x + Math.sin(a) * 3.4), .5, r3(t1.z + Math.cos(a) * 3.4)], H: 2.6}; })()};
// places: centre, radius, ground y; `est` = an owner-approved world camera for the establishing candidate (cliff / wave)
const PL = {camp: {c: [CX, 0, CZ], r: 15, g: 0, maxR: 25}, tree: {c: [TX + 2, 0, TZ], r: 12, g: 0}, cliff: {c: [KX, CLIFF_Y, KZ], r: 14, g: CLIFF_Y, est: {position: [KX - 6, CLIFF_Y + 9, KZ - 16], target: [KX + 14, CLIFF_Y - 6, KZ + 120], lens: 22}},
  wave: {c: [340, 0, 110], r: 60, g: CLIFF_Y, est: {position: [KX, CLIFF_Y + 14, KZ - 10], target: [345, 0, 120], lens: 22}},
  trail: {c: [GLOW_FAR[0] - 30, 0, GLOW_FAR[2] - 50], r: 12, g: 0}, cave: {c: [VX, 0, VZ], r: 13, g: 0, maxR: 17, view: [0, 1], est: {position: [VX + 3, 7.5, VZ + 15], target: [VX, 5.5, VZ - 6], lens: 20}}, forest: {c: [-14, 0, 11], r: 12, g: 0}, edge: {c: [-18, 0, 38], r: 12, g: 0}};
// row → place, subject (MUST SEE), insert (E), group (F), action (D looks toward it)
const R = {
  1: {pl: 'camp', s: 'hero', ins: 'campfire', grp: ['hero', 'lulu', 'e0', 'e1', 'e2'], act: 'campfire'}, 2: {pl: 'camp', s: 'DEER', ins: 'face:DEER', act: 'DEER'},
  3: {pl: 'camp', s: 'anchor:tent0', ins: 'marshmallow'}, 4: {pl: 'tree', s: 'anchor:trunk', ins: 'trunk'}, 5: {pl: 'camp', s: 'hero', grp: ['hero', 'lulu', 'e0', 'e1', 'e2', 'e3'], ins: 'face:lulu', act: 'campfire'},
  6: {pl: 'camp', s: 'kevin', ins: 'face:kevin', act: 'campfire'}, 7: {pl: 'camp', s: 'hero', ins: 'face:hero', act: 'campfire'}, 8: {pl: 'camp', s: 'hero', ins: 'face:hero', act: 'campfire'},
  9: {pl: 'camp', s: 'lulu', ins: 'sleepingBag', act: 'campfire'}, 10: {pl: 'camp', s: 'anchor:tentfire0', ins: 'board', act: 'tentfire0'}, 11: {pl: 'camp', s: 'DEER', ins: 'face:DEER', act: 'DEER'},
  12: {pl: 'camp', s: 'anchor:hoof', ins: 'hoof'}, 13: {pl: 'camp', s: 'kevin', ins: 'board', act: 'campfire'}, 14: {pl: 'camp', s: 'kevin', ins: 'axeCamp', act: 'campfire'},
  15: {pl: 'camp', s: 'anchor:tents3', ins: 'board'}, 16: {pl: 'camp', s: 'hero', ins: 'face:hero', act: 'glowCampDir'}, 17: {pl: 'cliff', s: 'anchor:glowFar', ins: 'glowFar'},
  18: {pl: 'camp', s: 'hero', ins: 'board', act: 'campfire'}, 19: {pl: 'wave', s: 'anchor:waveFires', ins: 'waveFires'}, 20: {pl: 'camp', s: 'lulu', ins: 'face:lulu', act: 'campfire'},
  21: {pl: 'camp', s: 'DEER', ins: 'face:DEER', act: 'DEER'}, 22: {pl: 'camp', s: 'DEER', grp: ['DEER', 'lulu'], ins: 'face:lulu', act: 'DEER'}, 23: {pl: 'camp', s: 'DEER', ins: 'face:DEER', act: 'DEER'},
  24: {pl: 'camp', s: 'e0', grp: ['e0', 'e1', 'e2', 'e3', 'e4', 'e5'], ins: 'face:e0', act: 'campfire'}, 25: {pl: 'camp', s: 'hero', ins: 'face:hero', act: 'heroAhead'},
  26: {pl: 'trail', s: 'hero', ins: 'glowAhead', act: 'glowFar'}, 27: {pl: 'cave', s: 'anchor:bonfire', ins: 'bonfire'}, 28: {pl: 'cave', s: 'mia', grp: ['mia', 'kevin', 'e0', 'e1', 'e2', 'hero'], ins: 'face:mia', act: 'bonfire'},
  29: {pl: 'cave', s: 'lulu', grp: ['lulu', 'mia', 'kevin', 'e0', 'e1'], ins: 'face:lulu', act: 'bonfire'}, 30: {pl: 'cave', s: 'kevin', ins: 'face:kevin', act: 'bonfire'},
  31: {pl: 'cave', s: 'DEER', grp: ['DEER', 'mia', 'kevin', 'lulu'], ins: 'face:DEER', act: 'bonfire'}, 32: {pl: 'forest', s: 'DEER', grp: ['DEER', 'e1'], ins: 'face:e1', act: 'DEER'},
  33: {pl: 'cave', s: 'DEER', ins: 'axeCave', act: 'axeCave'}, 34: {pl: 'cave', s: 'anchor:bonfire', ins: 'bonfire'}, 35: {pl: 'cave', s: 'hero', grp: ['hero', 'e0', 'e1', 'e2'], ins: 'face:hero', act: 'bonfire'},
  36: {pl: 'cave', s: 'anchor:bonfire', ins: 'bonfire', grp: ['hero', 'e0', 'e1', 'e2']}, 37: {pl: 'cave', s: 'DEER', ins: 'face:DEER', act: 'DEER'},
  38: {pl: 'edge', s: 'hero', grp: ['hero', 'e0', 'e1', 'e2', 'e3', 'e4'], ins: 'board', act: 'heroAhead'}, 39: {pl: 'camp', s: 'DEER', ins: 'feet:DEER', act: 'DEER'},
  40: {pl: 'camp', s: 'DEER', grp: ['hero', 'lulu', 'DEER'], ins: 'face:DEER', act: 'DEER'}, 41: {pl: 'camp', s: 'hero', grp: ['hero', 'kevin', 'lulu', 'DEER'], ins: 'marshmallow', act: 'DEER'},
  42: {pl: 'camp', s: 'hero', grp: ['hero', 'DEER'], ins: 'face:DEER', act: 'DEER'}};
// ---- consolidated pass (owner + director, PRODUCTION §E) ----
// E1: the named object's insert IS the pick on these beats (row 38: see OVERRIDE)
const FORCE_E = [3, 4, 9, 10, 13, 14, 15, 18, 33, 41], FRAME_TAG = {14: 'b'};   // 14b: Kevin's empty spot, the axe left behind
// E2 + E5: row 1 = ONE crane (≤ 4 s) high over the forest → down into the camp → a TOP-DOWN on the kids' circle round the fire with one empty log seat (the log at (3.4, 5.0));
// row 40 reuses the SAME top-down camera: the Deer kneels at that seat. Both cameras identical (TOPDOWN).
const TOPDOWN = {position: [1.8, 23.4, -4.5], target: [1.8, 0, 9], lens: 30, label: 'top-down 60° closer (kids ≥ 12 %, Deer head in frame)'};   // ~60° down (owner)
const CRANE0 = {position: [35, 42, 75], target: [0, 3, 0], lens: 24, label: 'crane start'}, CRANE1 = {position: [18, 31, 38], target: [1, 1.5, 1.8], lens: 30, label: 'crane mid'};
// E6: row 21 = hooves in the fog → slow tilt up to the red eyes against the pale horizon band (same camera, tilt + lens); row 37 = eyes ECU in darkness (per-shot look v3RobloxEyes)
const REVEAL0 = {aimOf: 'DEER', at: 'feet', d: 20, h: 4, rot: 15, lens: 85, look: 'v3RobloxReveal', label: 'hooves rim-lit (tilt start)'}, REVEAL1 = {aimOf: 'DEER', at: 'eyes', d: 20, h: 4, rot: 15, lens: 50, look: 'v3RobloxReveal', label: 'eyes (tilt end)'};   // both in darkness: a silhouette against the pale band, eyes glowing
const EYES = {aimOf: 'face:DEER', at: 'eyes', d: 6, h: 'eyes', rot: 55, lens: 60,   /* from the side away from the bonfire: never through the flames */ look: 'v3RobloxEyes', label: 'eyes ECU, dark'};
// E2 hook (director pass 2): THREE authored cranes, high over the forest → down into the camp → ending on the OPEN half-circle (previs.js E11 blocking:
// open side east) with the fire in front, the kids' faces lit and visible, tents behind; every sampled path frame must pass R1 / R2 (shotpick `cranes`)
const CRANES = [
  {label: 'hook E', from: {position: [4.8, 12.5, 12.6], target: [-8.5, 16.3, .5], lens: 30}, via: {position: [10, 14, 20], target: [-5, 12.5, -.5], lens: 28}, to: {position: [13, 14, 23], target: [-3, 9.5, -.75], lens: 28}},
  {label: 'hook A', from: {position: [9.5, 12, 2.5], target: [-8.5, 16.3, .5], lens: 30}, via: {position: [16, 14, 3.5], target: [-8, 12, .5], lens: 26}, to: {position: [21, 15.75, 4.25], target: [-7.25, 10.75, .5], lens: 25}},
  {label: 'hook B', from: {position: [8, 12.5, -3], target: [-8.5, 16, 0], lens: 30}, via: {position: [15, 15, -4], target: [-8, 12, 0], lens: 26}, to: {position: [24, 18, -5], target: [-6, 9.5, 0], lens: 24}},
  {label: 'hook C', from: {position: [9, 13, 6], target: [-8.5, 16.5, 0], lens: 32}, via: {position: [19, 16, 8], target: [-8, 12, 0], lens: 27}, to: {position: [30, 20, 9], target: [-6.5, 9, 0], lens: 22}}];
const AUTHORED = (n, f0) => ({1: {cranes: CRANES}, 40: {custom: {F: TOPDOWN}, force: 'F'},
  21: {custom: {A: REVEAL0, B: REVEAL1}, force: 'B', stops: [['A', r3(f0 / F + .15)], ['B', null]]}, 37: {custom: {E: EYES}, force: 'E'},
  38: {}})[n] ?? (FORCE_E.includes(n) ? {force: 'E'} : {});
// ---- DIRECTOR RE-BLOCK candidates (2026-12-02): rows 9, 11, 13, 14, 15, 22, 26, 28, 29, 31, 35, 37, 38, 40, 42 (previs.js re-block; all hard rules apply) ----
const X = (...L) => Object.fromEntries(L.map((p, i) => ['X' + (i + 1), p]));
const unit = v => { const l = Math.hypot(v[0], v[2]) || 1; return [v[0] / l, 0, v[2] / l]; };
const REDO = (() => { const t1 = TENTS[1], bag = [t1.x + Math.sin(t1.yaw * D2R) * 3.4, 0, t1.z + Math.cos(t1.yaw * D2R) * 3.4], toF = unit([-bag[0], 0, -bag[2]]), owl = [bag[0] + 1.6, 6.6, bag[2] - 2.4];
  const t0 = TENTS[0], out0 = unit([t0.x, 0, t0.z]), deer11 = [t0.x + 5.5, 15.4, t0.z + 17.5], mid15 = [1, 2, 3].map(i => TENTS[i]).reduce((a, t) => [a[0] + t.x / 3, 0, a[2] + t.z / 3], [0, 0, 0]), u15 = unit(mid15);
  const [[pax, paz], [pbx, pbz]] = EDGE_PATH, pl = Math.hypot(pbx - pax, pbz - paz), pd = [(pbx - pax) / pl, (pbz - paz) / pl], along = k => [pax + pd[0] * k, paz + pd[1] * k];
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), side = (p, d, k) => [p[0] + d[1] * k, p[1], p[2] - d[0] * k];
  const caveC = [VX, 0, 13.5];
  return {
    1: {subject: 'DEER', group: ['hero', 'lulu', 'e0', 'e1', 'e2', 'DEER'], lights: [{at: [-18, 23, 4], i: .6, range: 16, color: [.7, .82, 1], fade: {from: .35, to: 1, dur: 2.8}}, {at: [-18, 23, -4], i: .6, range: 16, color: [.7, .82, 1], fade: {from: .35, to: 1, dur: 2.8}}]},
    9: {subject: 'lulu', custom: X(...[0, 16, -16].map(r => { const dir = [toF[0] * Math.cos(r * D2R) + toF[2] * Math.sin(r * D2R), 0, -toF[0] * Math.sin(r * D2R) + toF[2] * Math.cos(r * D2R)];
      return {position: [bag[0] + dir[0] * 6.5, 2.6, bag[2] + dir[2] * 6.5], target: mix([bag[0], 2.4, bag[2]], owl, .32), lens: 28, label: `Lulu + owl ${r}°`}; }))},
    11: {subject: 'eyes:DEER', unlit: true, custom: X(...[[5, 0, 35], [5, 3, 35], [5, -3, 35], [7, 1.8, 32], [7, -4.5, 32], [4, -1.8, 38], [9, 6, 30], [9, -6, 30]].map(([d, sd, lens]) => { const c = side([t0.x - out0[0] * d, 3.0, t0.z - out0[2] * d], out0, sd); return {position: c, target: deer11, lens, label: `eyes in the trees ${d}`}; }))},
    12: {subject: 'anchor:hoof', custom: X({position: [4.543, 1.8, 26.422], target: [5.709, 0, 24.445], lens: 24, label: 'farm C'}, {position: [4.543, 2.6, 27.4], target: [5.2, 0, 21], lens: 24, label: 'tilt 1'}, {position: [4.5, 3.2, 28], target: [4.8, 0, 20], lens: 26, label: 'tilt 2'}, {position: [5.2, 2.2, 28.5], target: [4.4, 0, 19], lens: 24, label: 'tilt 3'})},
    13: {subject: 'kevin', custom: X(...[[6, 0], [7.5, 20], [7.5, -20]].map(([d, rot]) => ({aimOf: 'kevin', at: 'eyes', d, h: 2.8, rot, lens: 30, label: `Kevin asleep ${rot}°`})))},
    14: {sameAs: 13},
    15: {subject: 'anchor:tents3', custom: X(...[[4, 5.2, 24], [6, 6.5, 22], [2.5, 4.2, 26]].map(([back, h, lens]) => ({position: [-u15[0] * back, h, -u15[2] * back], target: [mid15[0], 2.2, mid15[2]], lens, label: `three tents ${lens}mm`})))},
    22: {subject: 'face:lulu', custom: X(...[0, 1.8, -1.2].flatMap(dh => Array.from({length: 12}, (_, k) => k * 30 - 180).map(rot => ({aimOf: 'face:lulu', at: 'eyes', d: 7, h: 'eyes', dh, rot, lens: 35, label: `Lulu cradled ${rot}° ${dh > 0 ? 'high' : dh < 0 ? 'low' : ''}`}))))},   // a full sweep: the checks find her face
    26: {custom: X(...[[192, 4, 4.4], [168, 4, 4.4], [180, 6, 5.2]].map(([rot, d, h]) => ({aimOf: 'hero', at: 'eyes', d, h, rot, lens: 28, lookAt: [GLOW_FAR[0], 9, GLOW_FAR[2]], label: `OTS to the glow ${rot}°`})))},
    28: {subject: 'mia', custom: X(...[[0, 6, 24], [-5, 5, 26], [5, 6.5, 24]].map(([dx, h, lens]) => ({position: [VX + dx, h, 27], target: [VX + dx * .3, 3, caveC[2] - 1], lens, label: `half-circle from the mouth ${dx}`})))},
    29: {subject: 'lulu', custom: X(...[[0, 6, 24], [-5, 5, 26], [5, 6.5, 24]].map(([dx, h, lens]) => ({position: [VX + dx, h, 27], target: [VX + dx * .3, 3, caveC[2] - 1], lens, label: `sticks up ${dx}`})))},
    30: {subject: 'kevin', custom: X(...[[3.8, 0, 24], [3.8, 10, 24], [3.8, -10, 24], [4.2, 0, 26], [4.2, 12, 26], [4.2, -12, 26], [4, 0, 22], [4.6, 0, 26]].map(([d, rot, lens]) => ({aimOf: 'kevin', at: 'eyes', d, h: 'eyes', dh: -.2, rot, lens, lookAt: [-256.6, 3.0, 6.2], label: `Kevin MCU sticks ${d} ${rot}° ${lens}mm`})))},
    31: {subject: 'DEER', group: ['DEER', 'mia', 'kevin', 'lulu', 'e0'], faceLums: ['mia', 'kevin', 'lulu'], faceLumMin: .30, lights: [{at: [VX, 4, 21], i: 20, range: 14, color: [1, .76, .5]}, {at: [VX + 3, 3, -3], i: 70, range: 11, color: [1, .76, .5]}], custom: X(...[[0, 6, 24], [-6, 5, 24], [6, 7, 22]].map(([dx, h, lens]) => ({position: [VX + dx, h, 28], target: [VX + 4, 5.5, 6], lens, label: `Deer behind the circle ${dx}`})))},
    35: {subject: 'hero', unlit: true, group: ['hero', 'e0', 'e1', 'e2', 'DEER'], custom: X(...[[8, 3.2, 3, -4, 4.2, 10, 28], [9, 3.4, 4, -4, 4.4, 9, 28], [10, 3.6, 5, -5, 4.6, 9, 26], [9, 3.4, 4, -4, 4.4, 7, 28], [9, 3.4, 4, -2, 4.4, 7, 30]].map(([cx, h, cz, tx, ty, tz, lens]) => { const k = 1.2, c = [cx, h, cz], t = [tx, ty, tz], q = c.map((v, i) => t[i] + (v - t[i]) * k); return {position: [VX + q[0], q[1], VZ + q[2]], target: [VX + tx, ty, VZ + tz], lens, label: `log line pulled back 20 % ${cx} ${cz} ${lens}mm`}; }))},
    37: {subject: 'DEER', lights: [{at: [-257, 22, -12.5], i: 6, range: 9, color: [1, .82, .55]}, {at: [-263, 17, -11], i: 4, range: 8, color: [1, .82, .55]}, {at: [-251, 17, -11], i: 4, range: 8, color: [1, .82, .55]}],
      custom: X(...[[9, 0, 18, 34], [10, 0, 19.5, 34], [11, 0, 21, 34], [10, 0, 18, 30], [12, 0, 19, 30], [9, 2.5, 18, 34], [9, -2.5, 18, 34], [11, 0, 18, 36]].map(([d, sd, y, lens]) => ({position: [-257 + sd, y, -7.1 + d], target: [-257, 17.6, -7.1], lens, look: 'v3RobloxEyes', label: `medium CU antlers ${d} ${sd} ${y} ${lens}mm`})))},
    38: {subject: 'hero', group: ['hero', 'e0', 'e1', 'e2', 'e3', 'e4'], custom: X(...[[23, 0, 3.4, 30], [25, 1.5, 3.8, 34], [21, -1.5, 3.2, 28]].map(([k, sd, h, lens]) => { const c = along(k), tg = along(9);
      return {position: [c[0] + pd[1] * sd, h, c[1] - pd[0] * sd], target: [tg[0], 3.4, tg[1]], lens, label: `path toward camera ${lens}mm`}; }))},
    40: {custom: {F: {position: [3.8, 11, -17], target: [3.4, 6.5, 5], lens: 24, label: 'rhyme from the fire side'}, F2: {position: [3.8, 13, -19], target: [3.4, 6, 5], lens: 26, label: 'rhyme b'}, F3: {position: [3.8, 9, -14], target: [3.4, 6.5, 5], lens: 22, label: 'rhyme c'}, F4: {position: [-4, 12.5, -17], target: [3.4, 6.2, 5], lens: 24, label: 'rhyme d'}, F5: {position: [-6, 13, -15], target: [3.4, 6.2, 5], lens: 24, label: 'rhyme e'}, F6: {position: [11, 13, -18], target: [3.4, 6, 5], lens: 24, label: 'rhyme f'}}, force: 'F', lights: [{at: [3.4, 9, 2], i: 3, range: 14, color: [1, .76, .5]}, {at: [3.4, 4, 3], i: 2.5, range: 9, color: [1, .76, .5]}]},
    42: {react: {kid: 'hero', head: .24, headroom: .1, kidX: .12, deerX: -.08}, lights: [{at: [.2, 5.2, 1.6], i: 1.3, range: 10, color: [1, .76, .5]}]}}; })();
// R4 (insert read): the world object behind each insert anchor (picker masks it), and the small practical lights that make the failing inserts read (owner: rows 12, 13, 14b, 33, 41)
AN.board.whole = 'bottom-ok';   // row 13: the board fully in frame ("NIGHT 30" readable)
const OBJ = {board: ['tallyBoard', 3], axeCamp: ['axe', 2.5], axeCave: ['axe', 5], hoof: ['hoofprints', 30], tent0: ['tent', 2.5], tents3: ['tent', 9], trunk: ['flyerTree', 4], marshmallow: ['marshmallowStick', 4], sleepingBag: ['sleepingBag', 2.5]};
for (const [k, [obj, objR]] of Object.entries(OBJ)) Object.assign(AN[k], {obj, objR});
const WARM = [1, .8, .55], LIGHTS = {12: [{at: [AN.hoof.p[0], 2.4, AN.hoof.p[2]], i: 3.6, range: 12, color: WARM}], 13: [{at: [5.36, 5.6, -11.4], i: 2.4, range: 4.5, color: WARM}],
  14: [{at: [-8.6, 1.8, 3.2], i: 2.6, range: 4, color: WARM}], 33: [{at: [VX + 3.9, 1.8, VZ - 7.3], i: 2.6, range: 4, color: WARM}], 41: [{at: [5.3, 2.8, 5.8], i: 2.2, range: 3.5, color: WARM}],
  21: [{at: [-9.2, 1.0, 1.4], i: 3.2, range: 4.5, color: [.7, .82, 1]}]};   // 21: the cool rim behind the hooves (camera on the +x side)
const ACT = {campfire: AN.campfire.p, tentfire0: AN.tentfire0.p, glowFar: GLOW_FAR, bonfire: AN.bonfire.p, axeCave: AN.axeCave.p, glowCampDir: [-30, 3, -60]};
// the lock's camera intent → preferred candidate types (tie-break only; the auto-score decides)
const preferOf = cam => { const c = cam.toLowerCase(), out = [];
  for (const [re, t] of [[/ecu|crash|push-in cu|\bcu\b/, 'E'], [/establish/, 'A'], [/two|three-shot|group|around the circle|along the line|lateral/, 'F'], [/low/, 'C'], [/follow|behind/, 'D'], [/mcu|`frame`|frame/, 'B'], [/glide|drift|push|reveal|whip|crane/, 'F']]) if (re.test(c) && !out.includes(t)) out.push(t);
  return out.slice(0, 2); };
const frames = LOCK.map((r, i) => [Math.round(r.start * F), i + 1 < LOCK.length ? Math.round(LOCK[i + 1].start * F) : Math.round(END * F)]);
const dawn = new Set(see.filter(s => s.set === 'camp-dawn').map(s => s.row)), cave = new Set(see.filter(s => /^cave/.test(s.set)).map(s => s.row));
// each row's judged frame leaves room for every candidate frame (shotpick KEYS + crane samples)
const rows = LOCK.map((L, i) => { const n = L.n, r = R[n], ss = see.filter(s => s.row === n), pick = ss.find(s => FRAME_TAG[n] ? s.tag === FRAME_TAG[n] : s.actors?.length) ?? ss.at(-1), [f0, f1] = frames[i];
  const frame = Math.max(f0, Math.min(f1 - 1 - (14 + (AUTHORED(n, f0).cranes?.length ?? 0) * 5 + Object.keys(REDO[n]?.custom ?? {}).length + Object.keys(REDO[REDO[n]?.sameAs]?.custom ?? {}).length), pick.frame)), act = r.act && r.act !== 'DEER' && r.act !== 'heroAhead' ? ACT[r.act] : null;
  return {row: n, frame, f0, f1, t: r3(frame / F), vo: L.line, must: L['must see'], place: r.pl, ...PL[r.pl], subject: r.s, insert: r.ins.includes(':') ? r.ins : 'anchor:' + r.ins, group: r.grp ?? null, prefer: preferOf(L['camera (flight / stop)'] ?? ''), action: act ?? r.act ?? null,
    ...(dawn.has(n) ? {hookLight: true, look4: 'v3RobloxDawn'} : {}), ...(cave.has(n) ? {look: 'v3RobloxCave'} : {}), set: pick.set, ...au(n, f0, frame)}; });
function au(n, f0, frame) { const a = {...AUTHORED(n, f0), ...(REDO[n] ?? {})}; const lt = [...(LIGHTS[n] ?? []), ...(REDO[n]?.lights ?? [])]; if (lt.length) a.lights = lt; else delete a.lights; if (a.stops) a.stops = a.stops.map(([t, at]) => [t, at ?? r3(frame / F)]); return a; }
writeFileSync(`${D}/build/pick-rows.json`, JSON.stringify({spec: `${D}/episode.json`, out: `${D}/build/pick`, review: 'review/99nights', anchors: AN, eyesK: {DEER: .74}, allowBack: [25, 26], rows}, null, 1) + '\n');
console.log(rows.length, 'rows →', `${D}/build/pick-rows.json`);
