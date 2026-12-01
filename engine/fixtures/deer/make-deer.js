// engine/fixtures/deer/make-deer.js — THE DEER sheet scenes (E2-A1, creature6): the wild-edge camp (parts/city world), look v3.
//   deer-night  v3ForestNight + campfire: turntable front / ¾ / side / back, eyes ECU red → gold (2.0 s), carry with Lulu, stalkWalk side
//               strip, eyes-only in the dark (shot `unlit`, fire out)
//   deer-day    v3Day: turntable, the scale lineup (Deer, hero, Lulu, Kevin), the silhouette pair (Deer shown / hidden, same camera)
// Cameras are fixed per panel (push with from = to): a lookdev sheet, not an episode. Panel frames: PANELS (read by scripts/v2/deer-sheet.js).
//   node engine/fixtures/deer/make-deer.js
import {writeFileSync, readFileSync} from 'node:fs';
import {groundY, PLAN} from '../../../parts/city/plan.js';
import * as C from '../../creature6.js';
import {CLIPS} from '../../r6clips.js';
import {buildCreature6} from '../../../avatar-style/creature6.js';
const OUT = 'engine/fixtures/deer/', D2R = Math.PI / 180, FPS = 60, r2 = v => +v.toFixed(2);
const g = (x, z) => +groundY(x, z).toFixed(3), at = (x, z, dy = 0) => [x, +(g(x, z) + dy).toFixed(3), z];
const [FX, FZ] = PLAN.wild.camp.fire, FIRE = at(FX, FZ, .04), DX = FX, DZ = FZ - 6.5, D0 = at(DX, DZ);   // the Deer stands beyond the fire (north)
const data = JSON.parse(readFileSync('cast/deer.json', 'utf8')), L = C.creatureLayout(data), reg = C.creatureRegistry(data, CLIPS, C.jsonClips(JSON.parse(readFileSync(data.clipsFile, 'utf8'))));
// world point of a creature-local point on a joint at time t (pure FK, as the renderer poses it)
const jointWorld = (track, t, joint, local, origin, yaw) => { const s = C.sampleCreature(track, t, L, reg, {seed: 5, variant: 0}).sample, f = C.creatureFk(s, L), j = f[joint];
  const p = j.p.map((v, i) => v + j.R[i][0] * local[0] + j.R[i][1] * local[1] + j.R[i][2] * local[2]), c = Math.cos(yaw * D2R), sn = Math.sin(yaw * D2R);
  return [origin[0] + p[0] * c + p[2] * sn, origin[1] + p[1], origin[2] - p[0] * sn + p[2] * c]; };
const cam = (pos, tgt, fov) => ({position: pos.map(r2), target: tgt.map(r2), fov});
const shot = (id, t0, c, extra = {}) => ({id, at: t0, move: 'push', size: extra.size ?? 'wide', from: c, to: c, see: extra.see ?? ['DEER'], ...extra});
const base = {fps: FPS, format: 8, world: 'parts/city/world.js', location: 'city', rig: 'r6', faceStyle: 'v6', acting: 6, labels: false, lookV3: true};
const PANELS = {};
// E2-A1b: the Deer is ~21 studs to the antler tips with its head ~7 studs ahead of its root: wide lenses, cameras 22–24 studs out
const headAt = (track, t, local, origin, yaw = 0) => jointWorld(track, t, 'head', local, origin, yaw);
const headAxis = (track, t, c = 2) => { const s = C.sampleCreature(track, t, L, reg, {seed: 5, variant: 0}).sample, R = C.creatureFk(s, L).head.R; return [R[0][c], R[1][c], R[2][c]]; };
// the eye points as the renderer builds them (avatar-style/creature6.js skull sockets), world, at time t
const CR = buildCreature6(data), eyesWorld = (track, t, origin) => { const s = C.sampleCreature(track, t, L, reg, {seed: 5, variant: 0}).sample, f = C.creatureFk(s, L), h = f.head;
  return CR.eyes.map(e => { const q = e.position.toArray(), p = h.p.map((v, i) => v + h.R[i][0] * q[0] + h.R[i][1] * q[1] + h.R[i][2] * q[2]); return [origin[0] + p[0], origin[1] + p[1], origin[2] + p[2]]; }); };   // between the sockets, head frame (cast/deer.json skull: sockets at t .35 of 4.3 from −0.85)
// ---- night ----------------------------------------------------------------------------------------------------------------
{
  const deerTrack = [[0, 'idleBreath']], shots = [], frames = [], yawAt = [], mid = [DX, D0[1] + 10.4, DZ + 1.5];
  const TT = ['front', 'threeQ', 'side', 'back'], TY = [0, 40, 90, 180];
  let t = 0; const front = (d, h, yaw = 0, o = [DX, DZ]) => at(o[0] + Math.sin(yaw * D2R) * d, o[1] + Math.cos(yaw * D2R) * d, h);
  const midAt = yw => [DX + Math.sin(yw * D2R) * 3.2, mid[1], DZ + Math.cos(yw * D2R) * 3.2], camAt = yw => { const m = midAt(yw); return cam(at(m[0], DZ + 21, 10), [m[0], m[1] + .9, m[2]], 68); };   // the body's centre sits ~3 studs ahead of the root
  TT.forEach((nm, i) => { shots.push(shot('N_' + nm, t, camAt(TY[i]))); yawAt.push([t, {origin: D0, yaw: TY[i]}]); frames.push(['night ' + nm, Math.round((t + .5) * FPS)]); t += 1; });
  // eyes ECU (¾ front of the skull): red pinpoints → gold over 2.0 s (starts 0.3 s into the shot); frames red, 3 transition, gold
  const tE = t, tG = t + .3; deerTrack.push([tE - .4, 'stillWatch']); const ey = eyesWorld(deerTrack, tE + 1.2, D0), eM = ey[0].map((v, i) => (v + ey[1][i]) / 2); const ax = headAxis(deerTrack, tE + 1.2);
  const ay = headAxis(deerTrack, tE + 1.2, 1), axx = headAxis(deerTrack, tE + 1.2, 0), eR = ey[1]; shots.push(shot('N_eyes', tE, cam([0, 1, 2].map(i => eR[i] + axx[i] * 2.4 + ax[i] * 1.6 + ay[i] * .5), [0, 1, 2].map(i => eR[i] + ax[i] * .3), 34), {size: 'ecu'})); yawAt.push([tE, {origin: D0, yaw: 0}]);   // ¾ on the right socket
  [['eyes red', tG - .1], ['eyes 0.5 s', tG + .5], ['eyes 1.0 s', tG + 1.0], ['eyes 1.5 s', tG + 1.5], ['eyes gold', tG + 2.4]].forEach(([n, tt]) => frames.push([n, Math.round(tt * FPS)])); t += 3;
  // carry with Lulu (cradle in the huge right hand + forearm, against the chest)
  const tC = t; deerTrack.push([tC - 1, 'carry']); shots.push(shot('N_carry', tC, cam(front(17, 9, 24), [DX, D0[1] + 11.5, DZ + 4], 52), {see: ['DEER', 'LULU']})); yawAt.push([tC - 1, {origin: D0, yaw: 0}]);
  frames.push(['carry Lulu', Math.round((tC + .6) * FPS)]); t += 1.4; deerTrack.push([t, 'idleBreath']); t += 1.6;
  // hero POV: the lens at kid eye height (2.7 studs) south of the fire, the Deer frozen at the edge of the firelight (stopAtLight), red eyes
  const tP = t, DP = at(DX + 1.5, FZ - 9.5); deerTrack.push([tP - 1.4, 'stalkWalk'], [tP - .4, 'stopAtLight']); yawAt.push([tP - 1.4, {origin: DP, yaw: 0}]);
  shots.push(shot('N_pov', tP, cam(at(DX - 1, FZ + 5.5, 2.7), [DP[0], DP[1] + 13, DP[2] + 3], 66), {see: ['DEER']}));
  frames.push(['hero POV (kid eye height)', Math.round((tP + 1.8) * FPS)]); t += 2.4;
  // eyes only in the dark: fire out, shot unlit → body black, eyes only
  const tU = t; shots.push(shot('N_unlit', tU, cam(front(19, 7, -12), [DX, D0[1] + 11, DZ + 2], 58), {unlit: true})); yawAt.push([tU, {origin: D0, yaw: 0}]);
  frames.push(['eyes only (unlit)', Math.round((tU + 1.4) * FPS)]); t += 2;
  const lulu = {troupe: 'LITTLE', costume: 'LULU', style: 'v5', faceStyle: 'v6', origin: at(DX + 6, DZ + 9), yaw: 0, faces: [[0, 'shock']], clips: [[0, 'idle'], [tC - 1.1, 'cradled']],
    carriedBy: [[tC - 1.1, {by: 'DEER', carry: 'cradle'}]], visible: [[0, false], [tC - 1.05, true], [tC + 1.3, false]]};
  const spec = {slug: '_deer-night', note: 'THE DEER v2 sheet, night (engine/fixtures/deer/make-deer.js)', ...base, end: t, look4: 'v3ForestNight',
    cast: {DEER: {creature6: 'cast/deer.json', origin: D0, yaw: 0, marks: yawAt, clips: deerTrack, eyes: [[0, 'red'], [tG, 'gold', {dur: 2.0}], [tC - 1, 'red']]}, LULU: lulu},
    fx3: [{kind: 'campfire', id: 'campfire', at: FIRE, seed: 3, replaceCamp: true, light: {i: 3.2, range: 12}, out: {at: tU - .8, dur: .6}}], shots};
  writeFileSync(OUT + 'deer-night.json', JSON.stringify(spec, null, 1)); PANELS.night = frames;
}
// ---- day ------------------------------------------------------------------------------------------------------------------
{
  const shots = [], frames = [], yawAt = [], mid = [DX, D0[1] + 10.4, DZ + 1.5], TT = ['front', 'threeQ', 'side', 'back'], TY = [0, 40, 90, 180];
  const front = (d, h, yaw = 0, o = [DX, DZ]) => at(o[0] + Math.sin(yaw * D2R) * d, o[1] + Math.cos(yaw * D2R) * d, h);
  let t = 0;
  const midAt = yw => [DX + Math.sin(yw * D2R) * 3.2, mid[1], DZ + Math.cos(yw * D2R) * 3.2], camAt = yw => { const m = midAt(yw); return cam(at(m[0], DZ + 21, 10), [m[0], m[1] + .9, m[2]], 68); };
  TT.forEach((nm, i) => { shots.push(shot('D_' + nm, t, camAt(TY[i]))); yawAt.push([t, {origin: D0, yaw: TY[i]}]); frames.push(['day ' + nm, Math.round((t + .5) * FPS)]); t += 1; });
  // scale lineup: Deer, hero, Lulu, Kevin side by side (west → east), facing the lens
  const tL = t, LX = [0, 6.2, 8.4, 10.2].map(v => DX - 4.5 + v), lz = DZ + .5;
  shots.push(shot('D_lineup', tL, cam(front(21, 10), [DX - .6, D0[1] + 10.4, lz], 70), {see: ['DEER', 'HERO', 'LULU', 'KEVIN']})); yawAt.push([tL, {origin: at(LX[0], lz - 2), yaw: 0}]);
  frames.push(['scale lineup', Math.round((tL + .5) * FPS)]); t += 1.8;
  // stalkWalk side strip (in place, daylight): 4 key phases of the 2.6 s cycle
  const tW = t; shots.push(shot('D_walk', tW, camAt(90))); yawAt.push([tW - .6, {origin: D0, yaw: 90}]);
  [0, .65, 1.3, 1.95].forEach((u, i) => frames.push(['stalkWalk ' + (i + 1), Math.round((tW + .6 + u) * FPS)])); t += 3.2;
  // silhouettes (unlit = pure black body): ¾ and side shown, then hidden (same camera, same light) → the masks
  const tS = t, sc = camAt(22), sc90 = camAt(90); shots.push(shot('D_sil', tS, sc, {unlit: true}), shot('D_sil90', tS + 1, sc90, {unlit: true}), shot('D_sil0', tS + 2, sc, {unlit: true}), shot('D_sil090', tS + 3, sc90, {unlit: true}));
  yawAt.push([tS, {origin: D0, yaw: 22}], [tS + 1, {origin: D0, yaw: 90}]);
  frames.push(['sil shown', Math.round((tS + .5) * FPS)], ['sil side', Math.round((tS + 1.5) * FPS)], ['sil hidden', Math.round((tS + 2.5) * FPS)], ['sil side hidden', Math.round((tS + 3.5) * FPS)]); t += 4;
  const show = [[0, false], [tL, true], [tL + 1.2, false]], pal = (o, x) => ({style: 'v5', faceStyle: 'v6', origin: at(x, lz), yaw: 0, faces: [[0, 'smile']], clips: [[0, 'idle']], visible: show, ...o});
  const spec = {slug: '_deer-day', note: 'THE DEER v2 sheet, day (engine/fixtures/deer/make-deer.js)', ...base, end: t, look4: 'v3Day',
    cast: {DEER: {creature6: 'cast/deer.json', origin: D0, yaw: 0, marks: yawAt, clips: [[0, 'idleBreath'], [tW - .6, 'stalkWalk'], [tW + 2.9, 'idleBreath']], phase: 0, eyes: [[0, 'gold']], visible: [[0, true], [tS + 2, false]]},
      HERO: pal({troupe: 'HERO'}, LX[1]), LULU: pal({troupe: 'LITTLE', costume: 'LULU'}, LX[2]), KEVIN: pal({troupe: 'SECOND', costume: 'KEVIN'}, LX[3])},
    fx3: [{kind: 'campfire', id: 'campfire', at: FIRE, seed: 3, replaceCamp: true}], shots};
  writeFileSync(OUT + 'deer-day.json', JSON.stringify(spec, null, 1)); PANELS.day = frames;
}
writeFileSync(OUT + 'panels.json', JSON.stringify(PANELS, null, 1));
console.log('deer fixtures:', Object.fromEntries(Object.entries(PANELS).map(([k, v]) => [k, v.length])), {fire: FIRE, deer: D0});
