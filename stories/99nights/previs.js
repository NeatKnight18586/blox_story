// stories/99nights/previs.js — PREVIS blocking for "99 Nights" (story-local; built assets only, no look / world polish).
// The Brief (stories/99nights/BRIEF.md, mechanical from PICTURE_LOCK.md) → scripts/v2/brief2spec.js gives the base spec (format 8 flights, cast slots, cues);
// this file adds the blocking brief2spec cannot know: cast marks per row, the Deer (creature6), fires, rain, tally board state, cameras.
//   node scripts/v2/brief2spec.js --story 99nights && node stories/99nights/previs.js
//   → episode.json (base + blocking), build/previs-<set>.json (one per set: look v3 lights only the first 4 fx3 entries), build/see.json (frame per row)
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {SETS, TENTS, TENT_FIRES, FX3, KID_SPOTS, CLIFF_Y, GLOW_FAR, GLOW_CAMP, arcSlots, CAVE_ARC, EDGE_PATH} from './world.js';
import {lensFov} from '../../engine/cine.js';

const D = 'stories/99nights', F = 60, D2R = Math.PI / 180, r3 = v => +v.toFixed(3);
mkdirSync(`${D}/build`, {recursive: true});
const LOOK = {night: 'v3RobloxNight', dawn: 'v3RobloxDawn', cave: 'v3RobloxCave'};   // PICKER pass (owner): "Roblox night" global look, no god rays, warm readable cave (engine/looks4.json)
const cur = JSON.parse(readFileSync(`${D}/episode.json`, 'utf8'));
if (/^Written by scripts\/v2\/brief2spec\.js/.test(cur.note ?? '')) writeFileSync(`${D}/build/brief2spec.json`, JSON.stringify(cur, null, 1) + '\n');
else if (!existsSync(`${D}/build/brief2spec.json`)) throw Error('run node scripts/v2/brief2spec.js --story 99nights first');
const BASE = JSON.parse(readFileSync(`${D}/build/brief2spec.json`, 'utf8')), CUES = JSON.parse(readFileSync(`${D}/cues.json`, 'utf8'));
const LOCK = JSON.parse(readFileSync(`${D}/build/lock2brief.json`, 'utf8')).rows, W = CUES.lines.flatMap(l => l.words), END = r3(CUES.duration + .5);
const norm = w => w.toLowerCase().replace(/[^\w']/g, '');
const ROWS = LOCK.map((r, i) => { const start = r.start, end = i + 1 < LOCK.length ? LOCK[i + 1].start : END, sy = norm(r.sync ?? ''), w = W.find(x => x.start >= start - .01 && x.start < end && norm(x.w) === sy);
  return {n: r.n, start, end, syncT: w?.start ?? start, line: r.line, see: r['must see'] ?? ''}; });
const R = n => ROWS[n - 1], S0 = n => R(n).start, T = n => R(n).syncT;

// ---- geometry ----
const [CX, CZ] = SETS.camp, [VX, VZ] = SETS.cave, [KX, KZ] = SETS.cliff, [TX, TZ] = SETS.tree;
const fwd = y => [Math.sin(y * D2R), Math.cos(y * D2R)], P = (x, z, y = 0) => [r3(x), r3(y), r3(z)];
const yawTo = (a, b) => r3(Math.atan2(b[0] - a[0], b[2] - a[2]) / D2R);
const look = (position, target, lens = 32) => ({position: position.map(r3), target: target.map(r3), fov: r3(lensFov(lens))});
// camera on a point c: azimuth az (0 = camera on +z of c looking -z), distance d, camera height h, aims at height ah, lens in mm
const orb = (c, az, d, h, ah, lens = 32, tx = 0) => { const f = fwd(az), r = [f[1], -f[0]]; return look([c[0] + f[0] * d + r[0] * tx, h, c[2] + f[1] * d + r[1] * tx], [c[0] + r[0] * tx, ah, c[2]], lens); };
// camera in front of a character (it faces `yaw`): d ahead, `side` to its right, height h, aims at height ah
const front = (p, yaw, {d = 4, side = 2, h = 3.4, ah = 3.6, lens = 50, tx = 0} = {}) => { const f = fwd(yaw), r = [f[1], -f[0]]; return look([p[0] + f[0] * d + r[0] * side, h, p[2] + f[1] * d + r[1] * side], [p[0] + r[0] * tx, ah, p[2] + r[1] * tx], lens); };
const seat = (a, r = 3.8) => ({pos: P(CX + Math.sin(a * D2R) * r, CZ + Math.cos(a * D2R) * r), yaw: r3(a + 180)});
const TENT = i => [TENTS[i].x, 0, TENTS[i].z];
// the Deer's firelight-edge spot (radius 12.5, furthest from every tent) and its yaw toward the fire
let best = {d: 0}; for (let a = 0; a < 360; a += 3) { const x = Math.sin(a * D2R) * 12.5, z = Math.cos(a * D2R) * 12.5, d = Math.min(...TENTS.map(t => Math.hypot(t.x - x, t.z - z))); if (d > best.d) best = {d, x, z, a}; }
const EDGE = P(best.x, best.z), EDGE_YAW = yawTo(EDGE, [0, 0, 0]);

// ---- cast: one entry per character, appearances per row ----
const CH = {}, ap = (name, base, n0, n1, pos, yaw, o = {}) => { (CH[name] ??= {...base, apps: []}).apps.push({n0, n1, pos, yaw, ...o}); };
const BC = BASE.cast, slot = n => ({troupe: BC[n].troupe, ...(BC[n].costume ? {costume: BC[n].costume} : {})});
const PC = {hero: {troupe: 'HERO'}, lulu: slot('lulu'), kevin: slot('kevin'), mia: slot('mia')};
// extras: coloured kids only (DUMMY-slot costumes CROWD / STUDENT_* / LILA are WHITE MANNEQUINS by design: the grey-kids bug of rows 32, 35, 36, 38b)
const EXD = [['RIVAL', 'DAX'], ['LITTLE', 'BITSY'], ['SECOND', 'KID'], ['RIVAL', null], ['LEAD', null], ['SECOND', null]], EX = EXD.map((_, i) => 'x' + i), EXA = [90, 130, 168, -18, 258, 338];
EX.forEach((c, i) => { PC['e' + i] = {troupe: EXD[i][0], ...(EXD[i][1] ? {costume: EXD[i][1]} : {})}; });
const campRing = (n0, n1, o = {}) => { const ks = ['lookAround', 'idle', 'cower', 'lookAround', 'idle', 'cower'], fs = ['nervous_laugh', 'neutral', 'terrified', 'neutral', 'thinking', 'nervous_laugh'];
  EX.forEach((c, i) => { const s = seat(EXA[i] + (o.rot ?? 0), 3.6 + (i % 2) * .8); ap('e' + i, PC['e' + i], n0, n1, s.pos, s.yaw, {keys: [[S0(n0), ks[i]]], faces: [[S0(n0), fs[i]]]}); }); };

const KEYS = {}, keyWins = [];   // PICKER pass: no moon key lights (keys.json / keys-anim.json deleted): the global look `v3RobloxNight` fills every face
const shots = [], props = [], clock = [], worldState = {night: [[0, 10]]}, fx3Out = {};
const shot = (n, cam, {to = null, size = 'medium', set = 'camp', look: lk, unlit = false, board = false, sub = '', seeAt = null, part2 = null, variant = null, key = null, warm = false, la = null} = {}) => shots.push({n, la, cam, to, size, set, look: lk, unlit, board, sub, seeAt, part2, variant: variant ?? set, key: key ?? (!unlit && ['camp', 'tree', 'cave'].includes(set)), warm});
// night tally board (world anchor: carved NIGHT n on the camp board at (6, -9.6); the lock cuts to it on every night jump)
const BOARD = [6, 0, -9.6], boardCam = () => look([BOARD[0] - 1.0, 3.6, BOARD[2] - 9.0], [BOARD[0], 3.5, BOARD[2]], 40);   // the board faces -z (yaw 200): read it from the -z side
const nightKeys = worldState.night; const nightAt = (n, v) => nightKeys.push([S0(n) - .001, nightKeys.at(-1)[1]], [S0(n), v]);

// =========================== rows ===========================
const HP = seat(20, 3.8), LP = seat(48, 3.4), KP = seat(-55, 3.8);
// 1 frame 0 mid-action: low glide past uneasy firelit kids, tents behind; C1 glow far behind the treeline
campRing(1, 2); ap('hero', PC.hero, 1, 2, HP.pos, HP.yaw, {faces: [[S0(1), 'nervous_laugh']]});
ap('lulu', PC.lulu, 1, 2, LP.pos, LP.yaw, {keys: [[S0(1), 'cower']], faces: [[S0(1), 'terrified']]});
shot(1, look([7.5, 1.6, 12.0], [-0.5, 2.9, -3.0], 34), {to: look([6.0, 1.6, 10.5], [-2.0, 3.0, -5.0], 34), size: 'medium', la: ['hero']});
// 2 the Deer's silhouette at the edge of the firelight, RED eyes (cropped: eyes + rack against the sky, tilt up, body dark)
ap('DEER', {}, 1, 1, EDGE, EDGE_YAW, {clips: [[S0(1), 'stillWatch']], eyes: [[S0(1), 'red']]});
ap('DEER', {}, 2, 2, EDGE, EDGE_YAW, {clips: [[S0(2), 'stopAtLight']]});
shot(2, orb(EDGE, EDGE_YAW + 20, 15.5, 1.3, 15.2, 40), {to: orb(EDGE, EDGE_YAW + 20, 15.5, 1.3, 18.8, 40), size: 'wide', unlit: true, sub: 'DEER'});
// 3 dawn: an empty tent (the wind-blown one, tent 2), flap blowing, a half-toasted marshmallow on a stick still smoking
shot(3, look([TENTS[2].x - 7.5, 2.4, TENTS[2].z - 5.5], [TENTS[2].x + 1.2, 2.0, TENTS[2].z + .2], 32), {variant: 'camp-dawn', size: 'wide', key: true});
// 4 the MISSING-flyer tree (set TREE)
shot(4, look([TX - 5, 2.8, TZ + 11], [TX + 2.6, 6.0, TZ], 40), {to: look([TX - 5, 2.8, TZ + 11], [TX + 2.6, 11.0, TZ], 40), set: 'tree', size: 'medium'});
// 5 whispering around the fire, one mimes chomping hands, Lulu clings to the hero
campRing(5, 6); ap('hero', PC.hero, 5, 9, HP.pos, HP.yaw, {faces: [[S0(5), 'neutral']]});
ap('lulu', PC.lulu, 5, 6, P(HP.pos[0] + 1.0, HP.pos[2] - .8), HP.yaw, {keys: [[S0(5), 'hug']], faces: [[S0(5), 'terrified']]});
ap('kevin', PC.kevin, 5, 8, KP.pos, KP.yaw, {keys: [[S0(5), 'hug'], [S0(6), 'idle']], faces: [[S0(5), 'warm'], [S0(6), 'neutral']]});   // row 6: deadpan
shot(5, front(HP.pos, HP.yaw, {d: 5.6, side: 2.6, h: 3.0, ah: 4.0, lens: 28, tx: .5}), {size: 'medium', la: ['hero', 'lulu']});
// 6 Kevin deadpan, eyes wide, nodding slowly; 7 the hero calm by his fire; 8 he looks INTO THE LENS
shot(6, front(KP.pos, KP.yaw, {d: 3.6, side: 3.4, h: 3.5, ah: 3.9, lens: 50}), {size: 'close', la: ['kevin']});
shot(7, orb(HP.pos, 200, 6.8, 2.2, 3.4, 34), {size: 'medium', la: ['hero']});
shot(8, front(HP.pos, HP.yaw, {d: 4.6, side: 0, h: 4.0, ah: 4.3, lens: 55}), {to: front(HP.pos, HP.yaw, {d: 3.8, side: 0, h: 4.0, ah: 4.3, lens: 55}), size: 'close', la: ['hero']});
// 9 Lulu under her sleeping bag (tent 1): only her head peeks over the bag (body sunk), an owl silhouette on a branch above her
{ const t1 = TENTS[1], bag = [t1.x + Math.sin(t1.yaw * D2R) * 3.4, 0, t1.z + Math.cos(t1.yaw * D2R) * 3.4], toF = Math.atan2(-bag[0], -bag[2]) / D2R, f = fwd(toF), q = [bag[0] + f[0] * 6.2 + f[1] * 1.4, 0, bag[2] + f[1] * 6.2 - f[0] * 1.4];
  ap('lulu', PC.lulu, 9, 9, P(bag[0], bag[2], -1.3), r3(toF), {keys: [[S0(9), 'cower']], faces: [[S0(9), 'terrified']]});
  shot(9, look([q[0], 3.4, q[2]], [bag[0] + 1.0, 3.0, bag[2] - 1.0], 30), {size: 'medium'}); }
// 10 night 10: Mia's fire dies in the wind (tent 0's fire); board cut first
nightAt(10, 10); { const f = TENT_FIRES[0], m = P(f[0] - 1.6, f[2] + 2.0); fx3Out.tentfire0 = {at: T(10) + .05, dur: .8}; ap('mia', PC.mia, 10, 11, m, yawTo(m, [f[0], 0, f[2]]), {faces: [[S0(10), 'neutral'], [T(10), 'sad_soft']], la: ['lulu']});
  shot(10, orb([f[0], 0, f[2]], 60, 8.2, 2.6, 1.6, 34), {board: true, size: 'medium', seeAt: T(10) - S0(10) + .55}); }
// 11 two red eyes open in the black treeline beyond Mia's tent (the Deer far back in the trees, body black)
{ const t0 = TENTS[0], deer = P(t0.x + 5.5, t0.z + 17.5); ap('DEER', {}, 11, 11, deer, 180, {clips: [[S0(11), 'stillWatch']], eyes: [[S0(11), 'red']]});
  const f = TENT_FIRES[0]; shot(11, look([f[0] - 1, 2.6, f[2] - 2], [deer[0], 16.5, deer[2]], 34), {to: look([f[0] - 1, 2.6, f[2] - 2], [deer[0], 17.2, deer[2]], 34), unlit: true, size: 'wide', sub: 'DEER'}); }
// 12 dawn: Mia's tent empty, a neat line of large hoofprints leading away
shot(12, look([0.4, 3.0, 7.2], [6.2, 0.4, 27], 30), {variant: 'camp-dawn', size: 'wide', key: true});
// 13 night 30: Kevin asleep on the log pile, axe on his lap
nightAt(13, 30); ap('kevin', PC.kevin, 13, 14, P(-11.5, 6, 1.3), 90, {keys: [[S0(13), 'sit']], faces: [[S0(13), 'sleepy']], until: S0(14) + 1.9});   // gone before row 14's candidate frames
shot(13, look([-6.0, 3.6, 10.5], [-11.2, 2.6, 6], 34), {board: true, size: 'medium', la: ['kevin']});
// 14 "five more minutes": Kevin mumbling, then (a second later) his empty spot, the axe left behind
shot(14, look([-4.2, 5.6, 10.8], [-11.2, 3.6, 6], 34), {size: 'medium', part2: {at: 2.2, cam: look([-5.0, 3.6, 8.6], [-9.6, 1.4, 4.6], 30)}, la: ['kevin']});
// 15 night 50: three empty tents in a row (tents 1, 2, 3), flaps moving
nightAt(15, 50); shot(15, look([-7, 3.2, 1.2], [14, 2.6, 1.2], 28), {board: true, size: 'wide'});
// 16 the hero alone, awake, looking out while everyone sleeps
ap('hero', PC.hero, 16, 16, P(4.2, 3.0), 310, {faces: [[S0(16), 'thinking']]});
shot(16, orb(P(4.2, 3.0), 90, 6.8, 2.2, 4.4, 34), {size: 'medium', la: ['hero']});
// 17 the cliff lookout, a long lens: the single big orange glow deep in the valley forest (C2); fire ≥ 8 % of the frame height at 390 px
shot(17, look([KX, CLIFF_Y + 3.2, KZ - 2], [GLOW_FAR[0], GLOW_FAR[1] + 12, GLOW_FAR[2]], 85), {to: look([KX, CLIFF_Y + 3.2, KZ - 2], [GLOW_FAR[0], GLOW_FAR[1] + 16, GLOW_FAR[2]], 85), set: 'cliff', size: 'wide'});
// 18 night 98: rain begins, hiss
nightAt(18, 98); ap('hero', PC.hero, 18, 20, HP.pos, HP.yaw, {faces: [[S0(18), 'nervous_laugh']]});
shot(18, orb(HP.pos, 140, 6.6, 2.2, 4.6, 34), {board: true, size: 'medium', la: ['hero']});
// 19 the wave: campfires across the forest go out one after another (set CLIFF valley, 36 fires; lit until "out")
worldState.wave = [[0, {t0: 1e6}], [S0(19) - .02, {t0: 1e6}], [S0(19) - .01, {t0: r3(S0(19) - .2)}]];
shot(19, look([KX, CLIFF_Y + 18, KZ - 6], [KX - 6, 0, KZ + 150], 24), {set: 'cliff', size: 'wide', seeAt: 1.5});
// 20 their own fire dies; Lulu's terrified face in the last glow
ap('lulu', PC.lulu, 20, 20, LP.pos, LP.yaw, {keys: [[S0(20), 'cower']], faces: [[S0(20), 'terrified']]}); fx3Out.campfire = {at: T(20) - .25, dur: 1.4};
shot(20, front(LP.pos, LP.yaw, {d: 4.6, side: 1.0, h: 2.8, ah: 3.1, lens: 50}), {size: 'close', la: ['lulu']});
// 21 the Deer steps fully into camp, RED eyes, rain on its bark (first full reveal — cropped: legs → torso → eyes, tilt up)
{ const dp = P(-6.5, 0.6); ap('DEER', {}, 21, 23, dp, 90, {clips: [[S0(21), 'stalkWalk'], [T(21) + .6, 'stopAtLight'], [T(23), 'stalkWalk']], eyes: [[S0(21), 'red']], marks2: [[T(23) + .1, P(-9.2, .6), 270]]});
    shot(21, look([3.5, 1.0, 2.5], [dp[0], 7, dp[2]], 28), {to: look([3.5, 1.0, 2.5], [dp[0], 17.5, dp[2]], 28), size: 'wide', sub: 'DEER', unlit: true, key: true, seeAt: 1.7}); }
// 22 it lifts Lulu GENTLY, cradled in both arms; 23 walks back into the dark with her
ap('lulu', PC.lulu, 21, 23, LP.pos, LP.yaw, {keys: [[S0(21), 'cower'], [T(22) - .1, 'sit']], faces: [[S0(21), 'terrified'], [T(22), 'shock']], carried: [T(22) + .4, 'cradle']});
shot(22, look([6.2, 4.8, 5.4], [-2.2, 8.6, -1.8], 34), {size: 'medium', sub: 'DEER', seeAt: 1.0, warm: true, la: ['lulu']});   // Lulu rides at (-1.5, 9.5, -2.7) on the Deer's forearm: medium on the cradle, the skull out of frame
shot(23, look([-1.5, 2.4, 6.0], [-11, 9.5, .6], 32), {size: 'wide', sub: 'DEER', seeAt: 1.0, la: ['lulu']});
// 24 campers scatter
EX.forEach((c, i) => { const s = seat(EXA[i], 3.6 + (i % 2) * .8), a = EXA[i] * D2R; ap('e' + i, PC['e' + i], 24, 24, s.pos, r3(EXA[i] + 180), {keys: [[S0(24), 'run']], faces: [[S0(24), 'terrified']], travel: {dir: [Math.sin(a), Math.cos(a)], speed: 6}}); });
shot(24, look([-9, 3.6, 17], [1, 3.0, -1], 28), {size: 'wide', seeAt: .5, la: ['e0', 'e3']});
// 25 the hero runs after the red eyes (the Deer far ahead in the dark, eyes only)
ap('hero', PC.hero, 25, 25, P(-9.0, 2.0), 270, {keys: [[S0(25), 'run']], faces: [[S0(25), 'determined']], travel: {dir: [-1, 0], speed: 6}});
ap('DEER', {}, 25, 25, P(-34, 1), 90, {clips: [[S0(25), 'stalkWalk']], eyes: [[S0(25), 'red']]});
shot(25, look([-1.0, 3.0, 2.8], [-18, 9, 1.2], 30), {size: 'medium', unlit: true, sub: 'DEER', la: ['hero']});
// 26 they led me to that faraway fire: the glow grows bigger ahead (valley forest, the glow column ahead)
ap('hero', PC.hero, 26, 26, P(GLOW_FAR[0] - 38, GLOW_FAR[2] - 60), 14, {keys: [[S0(26), 'run']], faces: [[S0(26), 'determined']], travel: {dir: [Math.sin(14 * D2R), Math.cos(14 * D2R)], speed: 5}});
shot(26, look([GLOW_FAR[0] - 38 - 2, 3.4, GLOW_FAR[2] - 60 - 7], [GLOW_FAR[0], 12, GLOW_FAR[2]], 28), {set: 'cliff', size: 'medium'});
// 27 cave mouth opens into a huge chamber, bonfire taller than a house (reveal past the rock edge)
shot(27, look([VX + 3, 3.2, VZ + 52], [VX, 6.5, VZ + 8], 28), {to: look([VX + 3, 3.2, VZ + 40], [VX, 7.5, VZ + 4], 28), set: 'cave', size: 'wide'});
// 28–31 the missing kids around the bonfire; 29 Lulu set down among them; 30 Kevin on his third; 31 the Deer sits behind them
{ const ks = KID_SPOTS(10), cl = ['sit', 'idle', 'cheer', 'sit', 'idle', 'sit', 'cheer', 'idle'], cf = ['smile', 'grin', 'warm', 'smile', 'laugh', 'smile', 'grin', 'smile'];
  const around = i => ({pos: P(ks[i][0], ks[i][2]), yaw: yawTo(ks[i], [VX, 0, VZ])});
  EX.forEach((c, i) => { const a = around(i + 2); ap('e' + i, PC['e' + i], 28, 31, a.pos, a.yaw, {keys: [[S0(28), cl[i]]], faces: [[S0(28), cf[i]]]}); });
  const m = around(0), k = around(1), l = around(8), h = around(5);
  ap('mia', PC.mia, 28, 31, m.pos, m.yaw, {keys: [[S0(28), 'idle']], faces: [[S0(28), 'smile']]}); ap('kevin', PC.kevin, 28, 31, k.pos, k.yaw, {keys: [[S0(28), 'idle'], [S0(30), 'carryLog'], [S0(31), 'idle']], faces: [[S0(28), 'grin'], [S0(30), 'smile'], [S0(31), 'grin']]});
  ap('lulu', PC.lulu, 29, 31, l.pos, l.yaw, {keys: [[S0(29), 'idle']], faces: [[S0(29), 'smile']]}); ap('hero', PC.hero, 28, 31, h.pos, h.yaw, {keys: [[S0(28), 'idle']], faces: [[S0(28), 'warm']]});
  ap('DEER', {}, 31, 31, P(VX + 3, VZ - 9), 0, {clips: [[S0(31), 'hunchIdle']], eyes: [[S0(31), 'gold']]});
  shot(28, look([VX + 3, 4.6, VZ + 17.5], [VX - 3, 4.0, VZ - 2], 26), {set: 'cave', size: 'wide', la: ['mia', 'kevin']});
  shot(29, front(l.pos, l.yaw, {d: 4.5, side: 3.0, h: 3.0, ah: 2.6, lens: 34}), {set: 'cave', size: 'medium', la: ['lulu']});
  shot(30, front(k.pos, k.yaw, {d: 4.4, side: 1.4, h: 3.5, ah: 3.7, lens: 50}), {set: 'cave', size: 'close', la: ['kevin']});
  shot(31, look([VX - 7, 3.4, VZ + 13], [VX + 3, 9, VZ - 9], 30), {to: look([VX - 6, 3.4, VZ + 12], [VX + 3, 11, VZ - 9], 30), set: 'cave', size: 'medium', unlit: true, key: true, sub: 'DEER'}); }
// 32 flash-back image: the Deer carrying a shivering kid through the cold dark forest (camp edge, dark)
{ const dp = P(-14, 11); ap('DEER', {}, 32, 32, dp, 40, {clips: [[S0(32), 'carry']], eyes: [[S0(32), 'gold']]}); ap('e1', PC.e1, 32, 32, dp, 40, {keys: [[S0(32), 'cradled']], faces: [[S0(32), 'terrified']], carried: [S0(32), 'cradle']});
  shot(32, look([-5, 2.0, 25], [-14, 9, 11], 30), {size: 'wide', unlit: true, sub: 'DEER'}); }
// 33 the Deer fumbles the axe, drops it (cave; the axe prop lives in the camp set: the previs shows the Deer reaching down)
ap('DEER', {}, 33, 34, P(VX + 3, VZ - 9), 0, {clips: [[S0(33), 'reachDown']], eyes: [[S0(33), 'gold']]});
worldState.axeDrop = [[0, 0], [S0(33) - .01, 0], [S0(33), 1]];   // owner note: the axe LIES at the Deer's hooves from the row start (no fumble clip), the claw hovers over the handle (reachDown)
shot(33, look([VX - 8, 3.4, VZ + 8], [VX + 4.4, 6.6, VZ - 7.6], 36), {set: 'cave', size: 'medium', unlit: true, key: true, sub: 'DEER', seeAt: T(33) - S0(33) + .35});
// 34 the giant fire down to the last log
shot(34, look([VX + 6, 2.6, VZ + 16], [VX, 4.5, VZ], 30), {set: 'cave', variant: 'cave-low', size: 'medium', unlit: true, key: true, sub: 'DEER'});
// 35 the hero leads, kids pass logs along a line; 36 the bonfire roars back, sparks to the roof (crane up)
{ const line = [[-4, 15], [-2.4, 12.4], [-.8, 10], [.8, 7.6]].map(([x, z]) => P(VX + x * 1.3, VZ + z)); ['hero', 'e0', 'e1', 'e2'].forEach((n, i) => ap(n, PC[n], 35, 36, line[i], 90, {keys: [[S0(35), 'carryLog']], faces: [[S0(35), 'determined']]}));
  ap('DEER', {}, 35, 35, P(VX - 9, VZ + 12), 90, {clips: [[S0(35), 'stillWatch']], eyes: [[S0(35), 'gold']]});
  shot(35, look([VX + 5, 3.4, VZ + 17.5], [VX - 2.5, 3.4, VZ + 11.5], 30), {set: 'cave', size: 'medium', la: ['hero', 'e0']});
  shot(36, look([VX + 1, 2.4, VZ + 17], [VX, 6.5, VZ], 22), {to: look([VX + 1, 6, VZ + 17], [VX, 12, VZ], 22), set: 'cave', variant: 'cave-roar', size: 'wide'}); }
// 37 ECU the Deer's eyes fade RED → GOLD (eyes only, body black)
ap('DEER', {}, 37, 37, P(VX + 3, VZ - 9), 0, {clips: [[S0(37), 'stillWatch']], eyes: [[S0(37), 'gold']]});
shot(37, look([VX + 3, 18.0, VZ + 3.5], [VX + 3, 19.0, VZ - 9], 50), {set: 'cave', size: 'ecu', unlit: true, sub: 'DEER'});
// 38 night 99 → morning, kids walk out of the forest together (forest edge, camp set)
nightAt(38, 99); EX.slice(0, 5).forEach((c, i) => ap('e' + i, PC['e' + i], 38, 38, P(-18 - i * 1.6, 40 + (i % 2) * 2), 180, {keys: [[S0(38), 'walk']], faces: [[S0(38), 'smile']], travel: {dir: [.25, -1], speed: 1.4}}));
ap('hero', PC.hero, 38, 38, P(-17, 44), 180, {keys: [[S0(38), 'walk']], faces: [[S0(38), 'smile']], travel: {dir: [.25, -1], speed: 1.4}});
shot(38, look([-3, 3.2, 28], [-16, 4, 44], 32), {board: true, variant: 'camp-dawn', size: 'wide', key: true, la: ['hero', 'e0']});
// 39 night, camp: big hooves stop at the edge of the firelight
ap('DEER', {}, 39, 39, EDGE, EDGE_YAW, {clips: [[S0(39), 'stalkWalk'], [T(39) + .9, 'stopAtLight']], eyes: [[S0(39), 'gold']]});
shot(39, orb(EDGE, EDGE_YAW + 70, 8.5, .55, 1.0, 40), {to: orb(EDGE, EDGE_YAW + 70, 8.5, .55, 1.2, 40), size: 'insert', unlit: true, sub: 'DEER'});
// 40 an empty log seat by the fire between hero and Lulu; the Deer sits down, GOLD eyes (no sit clip in the Deer rig: it stands, hunched, behind the seat)
{ const sp = P(CX + 3.4, CZ + 5.0), hp = P(sp[0] - 2.2, sp[2] + .6), lp = P(sp[0] + 2.0, sp[2] - .7), dp = P(sp[0] + .6, sp[2] + 3.4);
  ap('hero', PC.hero, 40, 42, hp, yawTo(hp, [0, 0, 0]), {faces: [[S0(40), 'warm']]}); ap('lulu', PC.lulu, 40, 42, lp, yawTo(lp, [0, 0, 0]), {faces: [[S0(40), 'smile']]});
  ap('DEER', {}, 40, 42, dp, yawTo(dp, [0, 0, 0]), {clips: [[S0(40), 'hunchIdle'], [T(40) - .3, 'kneel']], eyes: [[S0(40), 'gold']]});
  shot(40, look([sp[0] - 1.5, 2.3, sp[2] - 9], [sp[0] + .3, 4.5, sp[2] + 1.5], 28), {size: 'medium', unlit: true, key: true, sub: 'DEER', la: ['hero', 'lulu']});
  ap('kevin', PC.kevin, 41, 41, P(sp[0] + 3.4, sp[2] + 2.2), yawTo(P(sp[0] + 3.4, 0, sp[2] + 2.2), dp), {faces: [[S0(41), 'grin']]});
  shot(41, look([sp[0] - 2.5, 2.3, sp[2] - 9.5], [sp[0] + 1.5, 5.0, sp[2] + 2.5], 28), {to: look([sp[0] - 1.5, 2.3, sp[2] - 9.0], [sp[0] + 1.5, 5.4, sp[2] + 2.5], 28), size: 'medium', unlit: true, key: true, sub: 'DEER', la: ['hero', 'kevin']});
  shot(42, look([sp[0] - 6.5, 2.4, sp[2] - 8.0], [dp[0] + .2, 9.0, dp[2]], 28), {size: 'close', unlit: true, key: true, sub: 'DEER', la: ['hero']}); }

// ---- E11 BLOCKING (director 2026-12-02, PRODUCTION E11): stage FOR the camera before any camera is searched ----
// Groups stand in an OPEN HALF-CIRCLE (arc ±95° round the far side of the fire), the open side toward the main camera side, ≥ 1.5 studs between kids
// (centre spacing ≥ 3.6 studs), bodies cheated ~30° toward the open side; the row's subjects stand DOWNSTAGE (front of the open side, beside the fire).
// Camp: open side east (+x) — the Deer always comes from the west (EDGE (-12.5, 0), rows 21–23), behind the kids. Cave: open side toward the mouth (+z).
const halfCircle = ({c, open, names, front = [], r = null}) => { const back = open + 180, n = names.filter(x => !front.includes(x)).length, rr = r ?? Math.max(5, 3.7 * Math.max(1, n - 1) / (190 * D2R)), out = {};
  const cheat = [c[0] + Math.sin(open * D2R) * rr * .5, 0, c[2] + Math.cos(open * D2R) * rr * .5];
  names.filter(x => !front.includes(x)).forEach((nm, k) => { const a = (back - 95 + (n > 1 ? 190 * k / (n - 1) : 95)) * D2R, pos = P(c[0] + Math.sin(a) * rr, c[2] + Math.cos(a) * rr); out[nm] = {pos, yaw: yawTo(pos, cheat)}; });
  front.forEach((nm, k) => { const off = front.length === 1 ? 50 : -50 + 100 * k / (front.length - 1), a = (open + off) * D2R, d = Math.max(rr * .55, front.length > 1 ? 1.85 / Math.sin(100 / (front.length - 1) / 2 * D2R) : 0),   /* ±50°: the fire stays visible between the downstage subjects */ pos = P(c[0] + Math.sin(a) * d, c[2] + Math.cos(a) * d);
    out[nm] = {pos, yaw: r3(open + off * .4)}; });   // downstage: facing the open side, turned a little back toward the group
  return out; };
// a split part keeps only its own timed keys (keys / faces / clips / eyes), and re-states the key in force at its first row (no stale key from a sibling part)
const trimPart = (orig, part) => { const t0 = S0(part.n0), t1 = part.n1 === ROWS.length ? END : R(part.n1).end, out = {...part};
  for (const f of ['keys', 'faces', 'clips', 'eyes']) { const L = orig[f]; if (!L) continue; const inW = L.filter(k => k[0] >= t0 - 1e-6 && k[0] < t1), prev = L.filter(k => k[0] < t0 - 1e-6).at(-1);
    out[f] = [...(prev && !inW.some(k => Math.abs(k[0] - t0) < 1e-6) ? [[t0, ...prev.slice(1)]] : []), ...inW]; }
  return out; };
const reblock = (n0, n1, lay) => { for (const [nm, L] of Object.entries(lay)) { const c = CH[nm]; if (!c) continue; const apps = [];
    for (const a of c.apps) { if (a.n1 < n0 || a.n0 > n1 || a.travel) { apps.push(a); continue; }
      if (a.n0 < n0) apps.push(trimPart(a, {...a, n1: n0 - 1})); apps.push(trimPart(a, {...a, n0: Math.max(a.n0, n0), n1: Math.min(a.n1, n1), pos: L.pos, yaw: L.yaw, until: a.n1 <= n1 ? a.until : undefined})); if (a.n1 > n1) apps.push(trimPart(a, {...a, n0: n1 + 1})); }
    c.apps = apps; } };
{ const camp = {c: [CX, 0, CZ], open: 90}, ring = [...EX.map((_, i) => 'e' + i)];
  reblock(1, 2, halfCircle({c: camp.c, open: 32, names: [...ring, 'hero', 'lulu'], front: ['hero', 'lulu']}));   // E12 hook: the open side faces the hook camera (SE), the Deer stands behind the closed (west) side
  reblock(5, 5, halfCircle({...camp, names: [...ring, 'hero', 'lulu', 'kevin'], front: ['e0', 'hero', 'lulu']}));   // the whisperers + the chomp mime (e0) + Lulu clinging to the hero
  reblock(6, 6, halfCircle({...camp, names: [...ring, 'hero', 'lulu', 'kevin'], front: ['kevin']}));
  reblock(7, 8, halfCircle({...camp, names: ['hero', 'kevin'], front: ['hero']}));
  reblock(18, 19, halfCircle({...camp, names: ['hero'], front: ['hero']}));
  reblock(20, 20, halfCircle({...camp, names: ['hero', 'lulu'], front: ['lulu']}));
  const cave = {c: [VX, 0, VZ], open: 0, r: 10.5}, kids = [...EX.map((_, i) => 'e' + i), 'mia', 'kevin', 'hero'];
  reblock(28, 28, halfCircle({...cave, names: kids, front: ['mia']}));
  reblock(29, 29, halfCircle({...cave, names: [...kids, 'lulu'], front: ['lulu']}));
  reblock(30, 31, halfCircle({...cave, names: [...kids, 'lulu'], front: ['kevin']}));
  reblock(35, 36, halfCircle({...cave, names: ['hero', 'e0', 'e1', 'e2'], front: ['hero']}));
  for (const a of CH.DEER.apps) if (a.n0 === 31 && a.n1 === 31) a.pos = P(VX + 3, VZ - 15);   // row 31: the Deer sits BEHIND the half-circle
}
// ---- DIRECTOR RE-BLOCK (2026-12-02, after the full-size review): rows 9, 13–14, 15, 28–31, 35, 38 ----
const setApp = (nm, n0, n1, o) => { const c = CH[nm]; if (!c) return; reblock(n0, n1, {[nm]: {pos: o.pos, yaw: o.yaw}}); for (const a of c.apps) if (a.n0 >= n0 && a.n1 <= n1) { if (o.keys) a.keys = o.keys; if (o.faces) a.faces = o.faces; if (o.clips) a.clips = o.clips; if (o.until !== undefined) a.until = o.until; } };
// 1 (E12 hook): the kids are UNAWARE of the Deer behind them: idle, calm faces, nobody looks at it
for (const nm of [...EX.map((_, i) => 'e' + i), 'hero', 'lulu']) { const a = CH[nm]?.apps.find(x => x.n0 <= 1 && x.n1 >= 1); if (a) setApp(nm, 1, 1, {pos: a.pos, yaw: a.yaw, keys: [[S0(1), 'idle']], faces: [[S0(1), nm === 'hero' || nm === 'lulu' ? 'warm' : 'smile']]}); }
// 9 Lulu SITTING on her sleeping bag (tent 1), hugging her knees, face front (toward the fire), the owl on its branch behind her
{ const t1 = TENTS[1], bag = [t1.x + Math.sin(t1.yaw * D2R) * 3.4, 0, t1.z + Math.cos(t1.yaw * D2R) * 3.4]; setApp('lulu', 9, 9, {pos: P(bag[0], bag[2]), yaw: yawTo(bag, [0, 0, 0]), keys: [[S0(9), 'sit']], faces: [[S0(9), 'terrified']]}); }
// 13 Kevin sitting BESIDE the log pile (the pile behind him), the axe across his lap (he sits on the axe's spot), eyes closed, face front (toward the fire)
{ const ax = [-8.6, 0, 3.2]; setApp('kevin', 13, 14, {pos: P(ax[0], ax[2]), yaw: yawTo(ax, [0, 0, 0]), keys: [[S0(13), 'sit']], faces: [[S0(13), 'sleepy']], until: S0(14) + 1.9}); }   // gone before row 14's candidate frames
// 28–31 cave: the kids SIT on the 9 log seats of the open half-circle (world.js CAVE_ARC, open toward the mouth), Mia downstage; 29: Lulu among them,
// sticks raised (cheer), smiling; 31: the Deer kneels BEHIND the half-circle (between the kids and the fire, offset so the flames never cover it)
{ const sl = arcSlots(CAVE_ARC.c, CAVE_ARC.open, CAVE_ARC.r, CAVE_ARC.n), seat = (q, nm) => ({pos: P(q.x, q.z), yaw: yawTo([q.x, 0, q.z], [CAVE_ARC.c[0], 0, CAVE_ARC.c[2] + 14])});
  const kids = ['e0', 'e1', 'e2', 'kevin', 'hero', 'e3', 'e4', 'e5'], front = P(CAVE_ARC.c[0] + 1.5, CAVE_ARC.c[2] + 5.2);
  kids.forEach((nm, k) => setApp(nm, 28, 28, {...seat(sl[k < 4 ? k : k + 1], nm), keys: [[S0(28), 'sit']], faces: [[S0(28), 'smile']]}));
  setApp('mia', 28, 29, {pos: front, yaw: 0, keys: [[S0(28), 'sit']], faces: [[S0(28), 'smile']]});
  [...kids.slice(0, 2), 'lulu', ...kids.slice(2)].forEach((nm, k) => setApp(nm, 29, 29, {...seat(sl[k], nm), keys: [[S0(29), nm === 'lulu' ? 'sit' : 'cheer']], faces: [[S0(29), nm === 'lulu' ? 'smile' : 'grin']]}));
  [...kids.slice(0, 4), 'lulu', ...kids.slice(4)].forEach((nm, k) => setApp(nm, 30, 31, {...seat(sl[k], nm), keys: [[S0(30), 'sit']], faces: [[S0(30), 'smile']]}));
  setApp('mia', 30, 31, {pos: front, yaw: 0, keys: [[S0(30), 'sit']], faces: [[S0(30), 'smile']]});
  for (const a of CH.DEER.apps) if (a.n0 === 31 && a.n1 === 31) { a.pos = P(VX + 9, VZ + 2.5); a.yaw = yawTo(a.pos, [CAVE_ARC.c[0], 0, CAVE_ARC.c[2] + 12]); a.clips = [[S0(31), 'kneel']]; } }
// 42 close two-shot (director): the kneeling Deer leans ~6 studs forward, so for row 42 it kneels 9 studs further back (behind the hero from the fire side)
{ const sp = P(CX + 3.4, CZ + 5.0), dp = P(sp[0] + .6, sp[2] + 3.4), o = [dp[0] / Math.hypot(dp[0], dp[2]), dp[2] / Math.hypot(dp[0], dp[2])], p2 = P(dp[0] + o[0] * 9, dp[2] + o[1] * 9); setApp('DEER', 42, 42, {pos: p2, yaw: yawTo(p2, [0, 0, 0])}); }
// 40 (rhyme): the Deer kneels AT the saved seat inside the circle, facing the camera (gold eyes), hero and lulu spread to either side
{ const sp = P(CX + 3.4, CZ + 5.0), hp2 = P(sp[0] - 4.6, sp[2] + .6), lp2 = P(sp[0] + 4.4, sp[2] - .7);
  setApp('DEER', 40, 40, {pos: P(sp[0], sp[2] + .4), yaw: 180}); setApp('hero', 40, 40, {pos: hp2, yaw: yawTo(hp2, [0, 0, 0])}); setApp('lulu', 40, 40, {pos: lp2, yaw: yawTo(lp2, [0, 0, 0])}); }
// 35 a LINE of 4 kids passing logs to the fire, in PROFILE (they face the fire, −z; the camera sits on the +x side), the hero leading nearest the fire
['hero', 'e0', 'e1', 'e2'].forEach((nm, i) => setApp(nm, 35, 36, {pos: P(VX - 1.5, VZ + 7.5 + i * 3.8), yaw: 180, keys: [[S0(35), 'carryLog']], faces: [[S0(35), 'determined']]}));
// 38 dawn: the kids walk out of the trees on the clear path (world.js EDGE_PATH) toward the camera, faces front
{ const [[ax, az], [bx, bz]] = EDGE_PATH, L = Math.hypot(bx - ax, bz - az), d = [(bx - ax) / L, (bz - az) / L], yw = r3(Math.atan2(d[0], d[1]) / D2R);
  ['hero', 'e0', 'e1', 'e2', 'e3', 'e4'].forEach((nm, i) => { const row = Math.floor(i / 2), side = i % 2 ? 1.9 : -1.9, p = [ax + d[0] * (6 + row * 3.2) + d[1] * side, az + d[1] * (6 + row * 3.2) - d[0] * side];
    const c = CH[nm]; if (!c) return; for (const a of c.apps) if (a.n0 === 38 && a.n1 === 38) { a.pos = P(p[0], p[1]); a.yaw = yw; a.travel = {dir: d, speed: 1.4}; } }); }
// ---- assemble ----
// shots → timeline (board rows start with a 0.45 s insert of the tally board; every spec carries ALL shots, one per row)
const frameOf = t => Math.round(t * F); let f = 0; const sh = [], see = [], tgtOf = c => c.target, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
for (const s of shots.sort((a, b) => a.n - b.n)) { const r = R(s.n), f0 = frameOf(r.start), f1 = s.n === ROWS.length ? frameOf(END) : frameOf(r.end);
  if (f0 !== f) throw Error(`row ${s.n}: frames not contiguous (${f0} ≠ ${f})`);
  const id = n => `R${String(s.n).padStart(2, '0')}${n}`; let cursor = f;
  // one segment = one spec shot + (non-unlit camp / tree / cave shots) one moon KEY window on its subject: a cool (warm for `warm`) practical at the camera side of the aim point
  const seg = (tag, frames, cam, to, extra = {}, keyOn = s.key) => { sh.push({id: id(tag), row: s.n, frames, move: 'push', size: s.size, from: cam, to: to ?? cam, set: s.set, variant: s.variant, ...(s.unlit ? {unlit: true} : {}), see: s.sub ? [s.sub] : [], ...extra});
    if (keyOn) { const tg = tgtOf(cam), cp = cam.position, d = dist(cp, tg), kid = `${s.n}${tag}`; keyWins.push({id: kid, base: s.set, variant: s.variant, t0: r3(cursor / F), t1: r3((cursor + frames) / F), at: [tg[0] + (cp[0] - tg[0]) * .3, Math.max(3.0, tg[1] + 1.8), tg[2] + (cp[2] - tg[2]) * .3], range: r3(Math.max(9, d * .85 + 4)), warm: s.warm}); }
    cursor += frames; };
  const bf = s.board ? Math.round(.45 * F) : 0, pf = s.part2 ? Math.round(s.part2.at * F) : 0, seeFrame = (tAbs, lo, hi) => Math.max(lo, Math.min(hi, frameOf(tAbs)));
  if (bf) { seg('a', bf, boardCam(), null, {size: 'insert', see: [], unlit: false, boardInsert: true}, s.set !== 'cliff'); see.push({row: s.n, tag: 'a', key: `${s.n}a`, frame: f + bf - 2, set: s.variant, t: r3((f + bf - 2) / F), vo: r.line, see: `NIGHT board (${r.see.split('→')[0].trim()})`}); }
  if (pf) { seg('a', pf, s.cam, s.to); see.push({row: s.n, tag: 'a', actors: s.la, key: `${s.n}a`, frame: seeFrame(r.start + s.part2.at - .1, f, f + pf - 1), set: s.variant, t: r3((f + pf - 6) / F), vo: r.line, see: r.see.split(';')[0]}); seg('b', f1 - f0 - pf, s.part2.cam, null); see.push({row: s.n, tag: 'b', key: `${s.n}b`, frame: seeFrame(r.end - .25, f + pf, f1 - 1), set: s.variant, t: r3((f1 - 15) / F), vo: r.line, see: r.see.split(';').slice(1).join(';').trim()}); }
  else { const tg = bf ? 'b' : ''; seg(tg, f1 - f0 - bf, s.cam, s.to);
    const seeT = Math.min(r.end - 2 / F, Math.max(r.start + (bf ? .6 : .05), s.seeAt !== null ? r.start + s.seeAt : r.syncT + .1)), fs = Math.max(f + bf, Math.min(f1 - 1, frameOf(seeT)));
    see.push({row: s.n, tag: tg, actors: s.la, key: s.key ? `${s.n}${tg}` : null, frame: fs, set: s.variant, t: r3(fs / F), vo: r.line, see: r.see}); }
  f = f1; }
// cast
const cast = {}, hide = [[0, false]];
for (const [name, c] of Object.entries(CH)) {
  const apps = c.apps.sort((a, b) => a.n0 - b.n0), vis = [[0, false]], marks = [], keys = [[0, 'idle']], faces = [], clips = [], eyes = [], carried = [];
  for (const a of apps) { const t0 = S0(a.n0), t1 = a.until ?? (a.n1 === ROWS.length ? END : R(a.n1).end); for (const m2 of a.marks2 ?? []) marks.push([m2[0], {origin: m2[1], yaw: m2[2]}]); vis.push([t0, true], [t1, false]); marks.push([t0, {origin: a.pos, yaw: a.yaw, ...(a.travel ? {travel: a.travel} : {})}]);
    for (const k of a.keys ?? []) keys.push(k); for (const x of a.faces ?? []) faces.push(x); for (const x of a.clips ?? []) clips.push(x); for (const x of a.eyes ?? []) eyes.push(x);
    if (a.carried) carried.push([a.carried[0], {by: 'DEER', carry: 'cradle'}], [t1 - .01, null]); }
  const dd = v => { const m = new Map(); for (const x of v) m.set(x[0], x); return [...m.values()].sort((a, b) => a[0] - b[0]); };   // last entry wins at an equal time
  if (name === 'DEER') cast.DEER = {creature6: 'cast/deer-99n.json', origin: apps[0].pos, yaw: apps[0].yaw, marks: dd(marks), clips: [[0, 'hunchIdle'], ...dd(clips)], eyes: [[0, 'red'], ...dd(eyes)], visible: dd(vis)};
  else cast[name] = {troupe: c.troupe, ...(c.costume ? {costume: c.costume} : {}), style: 'v5', faceStyle: 'v6', origin: apps[0].pos, yaw: apps[0].yaw, marks: dd(marks), visible: dd(vis), keys: dd(keys), faces: dd(faces.length ? faces : [[0, 'neutral']]), ...(carried.length ? {carriedBy: [[0, null], ...carried]} : {})};
}
const {shots: _s, cast: _c, effects: _e, ...baseRest} = BASE;
// spec variants: the base sets + 'camp-dawn' (look v3Sacred: low warm sun) + 'cave-low' / 'cave-roar' (bonfire scale 40 % / 160 %: fx3 has no scale keys — an animatic needs an engine add, see PROGRESS)
const FX_OF = {camp: FX3.camp, tree: FX3.tree, cliff: [], cave: FX3.cave}, VARIANTS = {camp: {base: 'camp'}, tree: {base: 'tree'}, cliff: {base: 'cliff'}, cave: {base: 'cave'}, 'camp-dawn': {base: 'camp', look4: LOOK.dawn},
  'cave-low': {base: 'cave', scale: 8.5 * .4}, 'cave-roar': {base: 'cave', scale: 8.5 * 1.6}};
const COOL = [.55, .72, 1], WARM = [1, .62, .3], KEY_I = 1.6, SC = .01;
const keyEntry = w => ({kind: 'campfire', id: 'key_' + w.id, at: w.at.map(r3), scale: SC, seed: 1, light: {color: w.variant === 'camp-dawn' ? [1, .82, .72] : w.warm ? WARM : COOL, i: r3(KEY_I * (KEYS[w.id] ?? 1) / SC), range: r3(w.range / Math.sqrt(SC)), up: 0}, fade: {at: w.t0, dur: .02, from: 0, to: 1}, out: {at: w.t1, dur: .02}});
const specFor = name => { const V = VARIANTS[name], keys = [];
  const fx3 = [...keys, ...FX_OF[V.base].map(e => ({...e, ...(fx3Out[e.id] && V.base === 'camp' ? {out: fx3Out[e.id]} : {}), ...(V.scale && e.id === 'bonfire' ? {scale: V.scale} : {})}))];
  return {...baseRest, slug: '99nights', fps: F, rig: 'r6', twos: false, lookV3: true, look4: V.look4 ?? LOOK.night, ...(V.look4 ? {hookLook: V.look4} : {}), labels: false, world: 'stories/99nights/world.js', end: END, cast, fx3, worldState, rain: {at: S0(18) + .2, dur: 1.0},
    note: `99 Nights PREVIS (${name}): brief2spec base + stories/99nights/previs.js blocking (hand cameras for the vo-sheet; the flight stops of the base spec are the ANIMATIC solve).`,
    shots: sh.map(({set: _s2, row, boardInsert, variant, ...x}) => ({...x, subject: undefined, ...(V.look4 ? {hookLight: true} : {})}))}; };
for (const name of Object.keys(VARIANTS)) writeFileSync(`${D}/build/previs-${name}.json`, JSON.stringify(specFor(name), null, 1) + '\n');
writeFileSync(`${D}/build/see.json`, JSON.stringify(see, null, 1) + '\n');
// ======================= ANIMATIC spec (episode.json) =======================
// brief2spec cannot see the n99* places (parts/library6.json is outside the episode lane), so it groups all 42 rows into 5 flights. Here the flight shots are regrouped by PLACE + LOOK (cut on a change),
// the stops come from the brief2spec stops (type / word times), the subjects from the blocking (`la`), the fires from spec.fireWin (world.js) + light-only fx3 entries with on-windows.
const rowInfo = {}; for (const s of shots) rowInfo[s.n] = {set: s.set, dawn: s.variant === 'camp-dawn', la: s.la, sub: s.sub, size: s.size, key: s.key, warm: s.warm};
const PLACE = {camp: [CX, 2.7, CZ], tree: [TX, 3, TZ], cliff: [KX, CLIFF_Y + 2, KZ], cave: [VX, 4, VZ]};
const absStops = BASE.shots.flatMap(b => b.flight.stops.map(st => ({...st, abs: r3(b.at + st.t), mood: b.mood, size0: b.size})));
const CUT_AT = {34: T(34), 36: T(36)};   // rows 34 / 36: CUT on the sync word to the cave-low / cave-roar fire (director): the first part of the row stays in the previous flight
const A = n => 'anchor:' + n;
const stopsOf = n => absStops.filter(x => +x.row === n).map(st => { const ri = rowInfo[n] ?? {}, subj = ri.la?.[0] ?? st.subject; let o = {...st};
  if (n === 1) { o.type = 'frame'; delete o.place; o.tpl = 'ms'; o.subject = 'hero'; }
  else if (o.type === 'establish') { o.subject = A(n === 19 ? 'estWave' : 'est' + (ri.set ?? 'camp')[0].toUpperCase() + (ri.set ?? 'camp').slice(1)); o.place = {r: n === 19 ? 70 : ri.set === 'cliff' ? 18 : 14}; }   // owner-approved `anchor:<name>` (world.js anchors); the place radius rides on the stop
  else if (n === 21) { o.type = 'reveal'; o.subject = 'DEER'; o.tpl = 'wide'; o.dutch = {}; }   // the 22-stud Deer, lowDutch (solves; the earlier null pose was row 22's two-shot, not this)
  else if (n === 22) { o.tpl = 'ms'; }   // 'two' on the carried Lulu has no partner actor (the Deer is a creature, not in ctx.names): zero candidates → null pose
  else if (n === 39) { o.subject = A('hoof'); o.tpl = 'insert'; }
  else if (n === 33) { o.type = 'frame'; o.tpl = 'ms'; o.subject = 'DEER'; delete o.place; }
  else if (o.type === 'crash') { o.subject = 'DEER'; }
  else if (o.type === 'follow') { o.subject = subj ?? o.subject; }
  else if (o.type !== 'establish') { o.subject = subj ?? o.subject; if (o.subject === 'DEER') o.subject = (ri.la?.[0]) ?? 'hero'; }
  if (o.tpl === 'two') o.tpl = 'ms';   // 'two' needs a second HUMAN actor in ctx.names (the Deer is a creature): with only the Deer behind there are zero candidates → null pose (rows 22, 40, 42)
  return o; });
const visAt = (name, t) => { const v = cast[name]?.visible ?? []; let r = false; for (const [t0, b] of v) if (t0 <= t + 1e-6) r = b; return r; };
const fixSubj = st => { if (st.type === 'establish' || /^anchor:/.test(st.subject ?? '') || st.tpl === 'insert' || !st.subject || visAt(st.subject, st.abs + .05)) return st; const alt = ['hero', 'lulu', 'kevin', 'mia', 'e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'DEER'].find(n => visAt(n, st.abs + .05));
  const set = rowInfo[+st.row]?.set ?? 'camp'; return alt ? {...st, subject: alt, fixedFrom: st.subject} : {...st, type: 'establish', tpl: undefined, place: {r: set === 'cliff' ? 18 : 14}, subject: A('est' + set[0].toUpperCase() + set.slice(1))}; };
const rowsAbs = []; for (const n of ROWS.map(r => r.n)) for (const st of stopsOf(n)) rowsAbs.push({...fixSubj(st), n});
const extra = (n, t, o) => rowsAbs.push({n, abs: t, type: 'frame', tpl: 'ms', word: '', row: String(n), ...o});
{ const r34 = rowsAbs.find(x => x.n === 34), r36 = rowsAbs.find(x => x.n === 36); extra(34, CUT_AT[34] + .02, {subject: 'hero', side: -1}); extra(36, CUT_AT[36] + .02, {tpl: 'wide', subject: 'hero', side: -1}); void r34; void r36; }
// owner-approved world anchors (world.js `anchors`, flight `anchor:<name>`): the closing frame an establish solves from, the tally board, the axe, the hoofprints
const BOARD_ROWS = [10, 13, 15, 38];   // row 18 (1.6 s) cannot hold a board insert + the rain push (each stop >= 1.2 s): reported
for (const n of BOARD_ROWS) { for (const x of rowsAbs) if (x.n === n && x.abs < S0(n) + 1.2) x.abs = r3(S0(n) + 1.2); if (n === 38) { const e = rowsAbs.findIndex(x => x.n === 38 && x.type === 'establish'); if (e >= 0) rowsAbs.splice(e, 1); }
  extra(n, r3(S0(n) + .02), {type: 'frame', tpl: 'insert', subject: A('board')}); }
extra(38, r3(S0(38) + 1.4), {subject: 'hero', tpl: 'ms'});
extra(3, r3(S0(3) + 1.4), {tpl: 'insert', subject: A('tent0')}); extra(4, r3(S0(4) + 1.1), {tpl: 'insert', subject: A('trunk')}); extra(12, r3(S0(12) + 1.1), {tpl: 'insert', subject: A('hoof')});
extra(17, r3(S0(17) + 1.3), {tpl: 'insert', subject: A('glowFar')}); extra(19, r3(S0(19) + .95), {tpl: 'insert', subject: A('waveFires')});
extra(14, r3(S0(14) + 1.7), {tpl: 'insert', subject: A('axeCamp')});
extra(33, r3(T(33) - .05), {tpl: 'ms', subject: A('axeCave')});
rowsAbs.sort((a, b) => a.abs - b.abs);
const keyOf = a => { const ri = rowInfo[a.n] ?? {}; const cutIx = a.abs >= CUT_AT[36] ? 2 : a.abs >= CUT_AT[34] ? 1 : 0; return `${ri.set ?? 'camp'}${ri.dawn ? 'D' : ''}${ri.set === 'cave' ? cutIx : ''}`; };
const groups = []; for (const a of rowsAbs) { const k = keyOf(a), g = groups.at(-1); if (!g || g.k !== k) groups.push({k, stops: [a], n0: a.n}); else g.stops.push(a); }
const moodOf = n => BASE.shots.find(b => b.rows.includes(`S${String(n).padStart(2, '0')}`))?.mood ?? 'fun';
const aShots = groups.map((g, i) => { const start = i === 0 ? 0 : (g.stops[0].n === ROWS.find(r => r.n === g.stops[0].n).n && g.stops[0].abs >= CUT_AT[34] - .01 && [CUT_AT[34] + .02, CUT_AT[36] + .02].includes(g.stops[0].abs) ? g.stops[0].abs - .02 : S0(g.stops[0].n)),
    end = i + 1 < groups.length ? null : END; return {g, start, end}; });
aShots.forEach((x, i) => { x.end = x.end ?? aShots[i + 1].start; });
const allRows = x => [...new Set(x.g.stops.map(s => s.n))];
// no dead stretch (plancheck6): a new camera arrival at least every 1.0 s before 12 s and every 1.4 s after (emotion / awe rows may hold 3 s): filler stops re-frame the previous subject from the other side / lens
for (const x of aShots) { const out = [], st = x.g.stops; const gap = t => t < 12 ? .85 : 1.4;
  st.forEach((a, i) => { out.push(a); if (!a.subject) return; const nxt = st[i + 1]?.abs ?? x.end, thr = gap(a.abs), n = Math.ceil((nxt - a.abs) / thr) - 1;
    for (let k = 1; k <= n; k++) { const ab = r3(a.abs + (nxt - a.abs) * k / (n + 1)); if (ab < a.abs + .6 || (st[i + 1] && ab > nxt - .6) || ab > x.end - .3) continue;
      const ins = a.tpl === 'insert', f = {...a, abs: ab, word: '', filler: true, side: (a.side ?? 1) * (k % 2 ? -1 : 1) * (a.filler ? 1 : 1)}; delete f.place; delete f.dutch; delete f.fg; delete f.punch; if (a.type !== 'frame' && a.type !== 'follow') { f.type = 'frame'; if (a.type === 'establish') { f.tpl = 'insert'; f.subject = a.subject; } else f.tpl = a.tpl ?? 'ms'; }
      if (!ins && f.tpl === 'ms') f.tpl = k % 2 ? 'mcu' : 'ms'; else if (!ins && f.tpl === 'wide') f.tpl = 'ms'; out.push(f); } });
  x.g.stops = out; }
const spShots = aShots.map(({g, start, end}) => { const rows = allRows({g}), first = g.stops[0], dawn = g.k.includes('D');
  const stops = g.stops.map((s, j) => { const {abs, n, mood, size0, ...rest} = s; return {...rest, t: r3(Math.max(j ? 0 : .1, abs - start)), row: String(n)}; });
  return {id: `A${String(rows[0]).padStart(2, '0')}${g.k.includes('cave') ? '-' + g.k.slice(-1) : ''}`, at: r3(start), move: 'flight', mood: moodOf(first.n), size: start === 0 ? 'wide' : (rowInfo[first.n]?.size ?? 'medium'), loc: 'n99camp', why: `rows ${rows.join(', ')}: ${(R(first.n).see.split(';')[0] || R(first.n).line).slice(0, 90)}`, see: (() => { const c = [...new Set(stops.map(x => x.subject).filter(x => x && !/^anchor:/.test(x)))]; return c.length ? c : [...new Set(stops.map(x => x.subject).filter(Boolean))].slice(0, 1); })(),
    rows: rows.map(n => `S${String(n).padStart(2, '0')}`), cue: [r3(start), r3(end)], vo: rows.map(n => R(n).line).join(' '), flight: {stops}, arrivals: stops.map(x => r3(Math.max(0, x.t - .1))), ...(start === 0 ? {openHit: true} : {}), ...(rows.includes(37) ? {twist: true} : {}), ...(rows.includes(42) ? {mood: 'payoff'} : {}), ...(dawn ? {hookLight: true} : {}), ...(g.k.startsWith('cave') ? {look: LOOK.cave} : {})}; });
// fires: world-owned visuals (spec.fireWin) + light-only fx3 entries (scale .01) with on-windows
const E9 = END + 1, win = (a, b) => [r3(a), r3(b)];
const FIREWIN = [{id: 'campfire', at: [0, .04, 0], scale: 1, seed: 3, logs: true, win: [win(0, T(20) + .35), win(S0(38), E9)], dur: 1.4, L: [1.15, 8, 1]},
  {id: 'tentfire0', at: TENT_FIRES[0], scale: .45, seed: 11, win: [win(0, T(10) + .05 + .8)], dur: .8, L: [1.15, 8, 1]},
  ...[1, 2, 3].map(k => ({id: 'tentfire' + k, at: TENT_FIRES[k], scale: .45, seed: 11 + k, win: [win(0, T(19))], dur: .6, L: [1.15, 8, 1]})),
  {id: 'bonfireBig', at: [VX, .04, VZ], scale: 8.5, seed: 7, logs: true, win: [win(S0(27) - 1.5, T(34))], dur: .05, L: [.65, 10, 1]},
  {id: 'bonfireLow', at: [VX, .04, VZ], scale: 8.5 * .4, seed: 7, logs: true, win: [win(T(34), T(36))], dur: .05, L: [.65, 10, 1]},
  {id: 'bonfireRoar', at: [VX, .04, VZ], scale: 8.5 * 1.6, seed: 7, logs: true, win: [win(T(36), E9)], dur: .05, L: [.65, 10, 1]}];
const lightOnly = e => e.win.map(([a, b], k) => { const s = e.scale, [li, lr, up] = e.L; return {kind: 'campfire', id: `L_${e.id}_${k}`, at: [e.at[0], e.at[1] + up * s, e.at[2]], scale: SC, seed: e.seed, light: {i: r3(li * s / SC), range: r3(lr * Math.sqrt(s) / Math.sqrt(SC)), up: 0},
  ...(a > 0 ? {fade: {at: a, from: 0, to: 1, dur: .04}} : {}), ...(b < 1e8 / 1 && b < E9 ? {out: {at: r3(b - (e.dur ?? .6)), dur: e.dur ?? .6}} : {})}; });
const fireLights = FIREWIN.flatMap(lightOnly);
// moon KEYS for the flight cameras: one cool practical per stop window, at the camera side of the stop's subject (the hand-camera keys.json windows above only fit the previs cameras).
// Needs build/rail.json (node scripts/v2/railreport.js --spec stories/99nights/episode.json --out stories/99nights/build/rail.json after a first previs.js run). Gains: keys-anim.json {row: gain}.
const KA = {}, RAIL = null;   // PICKER pass: key lights off
const AP = {board: [5.87, 5.3, -9.96], axeCamp: [-8.6, .45, 3.2], axeCave: [VX + 3.9, .45, VZ - 7.3], hoof: [TENTS[0].x * .86 + 3, .3, TENTS[0].z * .86 + 12.5], tent0: [TENTS[0].x * .93, 2.2, TENTS[0].z * .93], trunk: [TX + 2, 1.6, TZ], glowFar: GLOW_FAR, estCamp: [CX, 3.3, CZ], estTree: [TX, 3.8, TZ], estCliff: [KX, CLIFF_Y + 2.6, KZ], estCave: [VX, 4.6, VZ], estWave: [340, 3, 110], waveFires: [340, 1.5, 110]};
const markPos = (name, t) => { const m = cast[name]?.marks ?? []; let r = null; for (const [t0, v] of m) if (t0 <= t + 1e-6) r = v.origin; return r; };
const subjPos = (sub, t) => /^anchor:/.test(sub ?? '') ? AP[sub.slice(7)] : (markPos(sub, t) ? [...markPos(sub, t)] : null);
const keysStops = RAIL ? spShots.flatMap(sh => { const rs = RAIL.shots.find(x => x.id === sh.id); if (!rs) return []; const end = sh.cue[1];
  return sh.flight.stops.flatMap((st, i) => { const n = +st.row, ri = rowInfo[n]; if (!ri?.key) return []; const arr = r3(sh.at + (rs.report.stops[i]?.arrive ?? st.t - .1)), nxt = i + 1 < sh.flight.stops.length ? r3(sh.at + (rs.report.stops[i + 1]?.arrive ?? sh.flight.stops[i + 1].t - .1)) : end;
    const cam = rs.path[Math.min(rs.path.length - 1, Math.max(0, Math.round((arr - sh.at) * F) + 6))], sp = subjPos(st.subject, arr + .1); if (!cam || !sp) return [];
    const tg = [sp[0], sp[1] + (/^anchor:/.test(st.subject) ? 0 : 3.2), sp[2]], d = dist(cam, tg), w = {id: `${n}_${i}_${sh.id}`, variant: ri.dawn ? 'camp-dawn' : 'x', warm: ri.warm, range: Math.max(9, d * .85 + 4),
      at: [tg[0] + (cam[0] - tg[0]) * .3, Math.max(3.0, tg[1] + 1.8), tg[2] + (cam[2] - tg[2]) * .3], t0: arr, t1: nxt};
    return [{...keyEntry({...w, id: String(n)}), id: 'key_' + w.id, light: {...keyEntry({...w, id: String(n)}).light, i: r3(KEY_I * (KA[n] ?? 1) / SC)}, fade: {at: arr, from: 0, to: 1, dur: .04}, out: {at: nxt, dur: .04}}]; }); }) : [];
const keysW = [];
const fx3All = [...keysW, ...fireLights, ...FX3.tree.map(e => ({...e, fade: {at: S0(4) - .2, from: 0, to: 1, dur: .05}}))];
const dawnShot = x => x.hookLight;
// world.js `held` (story-local data): props parented to an actor part inside a window [t0, t1]; chew = cheek pulse (Hz)
const HELD = [
  ...['left', 'right'].map(side => ({id: `kevin_stick_${side}`, actor: 'kevin', part: side + 'Shoulder', prop: 'marshmallowStick', p: {state: 'toasted', len: 1.7}, pos: [0, -1.55, 1.55], rot: [0, 0, 90], scale: 2.4, win: [[S0(30), S0(31)]]})),
  {id: 'kevin_cheeks', actor: 'kevin', part: 'head', prop: 'cheekPuff', p: {color: '#e0a77a'}, pos: [0, .33, .46], rot: [0, 0, 0], scale: 1, win: [[S0(30), S0(31)]], chew: 3.2},
  ...['hero', 'e0', 'e1', 'e2'].map(n => ({id: `log_${n}`, actor: n, part: 'torso', prop: 'log', p: {len: 2.3, r: .34}, pos: [0, .2, 1.5], rot: [0, 0, 0], scale: 1, win: [[S0(35), S0(37)]]}))];
// rain rows 18–20 (LIGHT): v3 wet sheen (spec.rain level) + thin sparse streaks (weather layer) + a few splash sparkles at the camp fire
const RAIN0 = S0(18), RAIN1 = S0(21), RAIN_FX = [{type: 'weather', kind: 'rain', at: RAIN0, dur: r3(RAIN1 - RAIN0), density: .4, opacity: .4},
  ...Array.from({length: Math.floor((RAIN1 - RAIN0) / .8)}, (_, i) => ({type: 'particles', preset: 'splash', origin: [i % 2 ? .5 : -.4, .3, i % 3 ? -.3 : .4], at: r3(RAIN0 + .3 + i * .8), dur: .6, count: 5}))];
const animatic = {...baseRest, slug: '99nights', fps: F, rig: 'r6', twos: false, lookV3: true, look4: LOOK.night, hookLook: LOOK.dawn, labels: false, world: 'stories/99nights/world.js', end: END, cast: {...BASE.cast, ...cast}, fx3: fx3All,
  fireWin: FIREWIN.map(({L, ...e}) => e), worldState, rain: {at: S0(18) + .2, dur: 1.0, level: .45}, effects: RAIN_FX, held: HELD, shots: spShots,
  note: 'ANIMATIC spec: brief2spec stops (word times) regrouped by place + look, subjects from the previs blocking (stories/99nights/previs.js); fires = world.js fireWin + light-only fx3 windows.'};
writeFileSync(`${D}/episode.json`, JSON.stringify(animatic, null, 1) + '\n');
console.log(JSON.stringify({rows: ROWS.length, shotsInSpec: sh.length, frames: f, end: END, cast: Object.keys(cast).length, see: see.length, animaticShots: spShots.map(x => x.id + ':' + x.flight.stops.length).join(' ')}));
