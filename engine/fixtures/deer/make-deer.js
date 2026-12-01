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
const OUT = 'engine/fixtures/deer/', D2R = Math.PI / 180, FPS = 60, r2 = v => +v.toFixed(2);
const g = (x, z) => +groundY(x, z).toFixed(3), at = (x, z, dy = 0) => [x, +(g(x, z) + dy).toFixed(3), z];
const [FX, FZ] = PLAN.wild.camp.fire, FIRE = at(FX, FZ, .04), DX = FX, DZ = FZ - 6.5, D0 = at(DX, DZ);   // the Deer stands beyond the fire (north)
const data = JSON.parse(readFileSync('cast/deer.json', 'utf8')), L = C.creatureLayout(data), reg = {...CLIPS, ...C.jsonClips(JSON.parse(readFileSync(data.clipsFile, 'utf8')))};
// world point of a creature-local point on a joint at time t (pure FK, as the renderer poses it)
const jointWorld = (track, t, joint, local, origin, yaw) => { const s = C.sampleCreature(track, t, L, reg, {seed: 5, variant: 0}).sample, f = C.creatureFk(s, L), j = f[joint];
  const p = j.p.map((v, i) => v + j.R[i][0] * local[0] + j.R[i][1] * local[1] + j.R[i][2] * local[2]), c = Math.cos(yaw * D2R), sn = Math.sin(yaw * D2R);
  return [origin[0] + p[0] * c + p[2] * sn, origin[1] + p[1], origin[2] - p[0] * sn + p[2] * c]; };
const cam = (pos, tgt, fov) => ({position: pos.map(r2), target: tgt.map(r2), fov});
const shot = (id, t0, c, extra = {}) => ({id, at: t0, move: 'push', size: extra.size ?? 'wide', from: c, to: c, see: extra.see ?? ['DEER'], ...extra});
const base = {fps: FPS, format: 8, world: 'parts/city/world.js', location: 'city', rig: 'r6', faceStyle: 'v6', acting: 6, labels: false, lookV3: true};
const PANELS = {};
// ---- night ----------------------------------------------------------------------------------------------------------------
{
  const deerTrack = [[0, 'idleBreath']], shots = [], frames = [], yawAt = [], camDist = 21, camH = 7.2, mid = [DX, D0[1] + 6.4, DZ];
  const TT = ['front', 'threeQ', 'side', 'back'], TY = [0, 40, 90, 180];
  let t = 0; const front = (d, h, yaw = 0) => at(DX + Math.sin(yaw * D2R) * d, DZ + Math.cos(yaw * D2R) * d, h);
  TT.forEach((nm, i) => { shots.push(shot('N_' + nm, t, cam(front(camDist, camH), mid, 41))); yawAt.push([t, {origin: D0, yaw: TY[i]}]); frames.push(['night ' + nm, Math.round((t + .5) * FPS)]); t += 1; });
  // eyes ECU: red → gold over 2.0 s (starts 0.3 s into the shot); frames red, 3 transition, gold
  const tE = t, tG = t + .3, eyeMid = jointWorld(deerTrack, tE + 1.2, 'head', [0, 1.33, .45], D0, 0);
  shots.push(shot('N_eyes', tE, cam([eyeMid[0], eyeMid[1] + .15, eyeMid[2] + 3.4], eyeMid, 26), {size: 'ecu'})); yawAt.push([tE, {origin: D0, yaw: 0}]);
  [['eyes red', tG - .1], ['eyes 0.5 s', tG + .5], ['eyes 1.0 s', tG + 1.0], ['eyes 1.5 s', tG + 1.5], ['eyes gold', tG + 2.4]].forEach(([n, tt]) => frames.push([n, Math.round(tt * FPS)])); t += 3;
  // carry with Lulu (cradle): the Deer settles into 'carry' 1 s before the shot
  const tC = t; deerTrack.push([tC - .9, 'carry']); shots.push(shot('N_carry', tC, cam(front(15, 6.8, 22), [DX, D0[1] + 7.4, DZ], 42), {see: ['DEER', 'LULU']})); yawAt.push([tC - .9, {origin: D0, yaw: 0}]);
  frames.push(['carry Lulu', Math.round((tC + .6) * FPS)]); t += 1.5; deerTrack.push([t - .3, 'idleBreath']);
  deerTrack.push([t + .2, 'stopAtLight']);
  // eyes only in the dark: fire out, shot unlit → body black, eyes only
  const tU = t; shots.push(shot('N_unlit', tU, cam(front(15, 5.2, -12), [DX, D0[1] + 6.8, DZ], 40), {unlit: true})); yawAt.push([tU, {origin: D0, yaw: 0}]);
  frames.push(['eyes only (unlit)', Math.round((tU + 1.4) * FPS)]); t += 2;
  const lulu = {troupe: 'LITTLE', costume: 'LULU', style: 'v5', faceStyle: 'v6', origin: at(DX + 6, DZ + 9), yaw: 0, faces: [[0, 'shock']], clips: [[0, 'idle'], [tC - 1, 'cradled']],
    carriedBy: [[tC - 1, {by: 'DEER', carry: 'cradle'}]], visible: [[0, false], [tC - .95, true], [tC + 1.4, false]]};
  const spec = {slug: '_deer-night', note: 'THE DEER sheet, night (engine/fixtures/deer/make-deer.js)', ...base, end: t, look4: 'v3ForestNight',
    cast: {DEER: {creature6: 'cast/deer.json', origin: D0, yaw: 0, marks: yawAt, clips: deerTrack, eyes: [[0, 'red'], [tG, 'gold', {dur: 2.0}], [tC - 1, 'red'], [tU, 'red']]}, LULU: lulu},
    fx3: [{kind: 'campfire', id: 'campfire', at: FIRE, seed: 3, replaceCamp: true, light: {i: 3.2, range: 12}, out: {at: tU - .8, dur: .6}}], shots};
  writeFileSync(OUT + 'deer-night.json', JSON.stringify(spec, null, 1)); PANELS.night = frames;
}
// ---- day ------------------------------------------------------------------------------------------------------------------
{
  const shots = [], frames = [], yawAt = [], mid = [DX, D0[1] + 6.4, DZ], TT = ['front', 'threeQ', 'side', 'back'], TY = [0, 40, 90, 180];
  const front = (d, h, yaw = 0, o = [DX, DZ]) => at(o[0] + Math.sin(yaw * D2R) * d, o[1] + Math.cos(yaw * D2R) * d, h);
  let t = 0;
  TT.forEach((nm, i) => { shots.push(shot('D_' + nm, t, cam(front(21, 7.2), mid, 41))); yawAt.push([t, {origin: D0, yaw: TY[i]}]); frames.push(['day ' + nm, Math.round((t + .5) * FPS)]); t += 1; });
  // scale lineup: Deer, hero, Lulu, Kevin side by side (west → east), facing the lens
  const tL = t, LX = [0, 3.8, 6.2, 8.2].map(v => DX - 2 + v), lz = DZ + .5, lc = [(LX[0] + LX[3]) / 2, g(DX, lz) + 5.6, lz];   // the turntable spot, the others to the east
  shots.push(shot('D_lineup', tL, cam(front(21, 7.2), [DX + 2, D0[1] + 5.4, lz], 56), {see: ['DEER', 'HERO', 'LULU', 'KEVIN']})); yawAt.push([tL, {origin: at(LX[0], lz), yaw: 0}]);
  frames.push(['scale lineup', Math.round((tL + .5) * FPS)]); t += 1.8;   // the walk lead-in (0.6 s) starts after the lineup frame
  // stalkWalk side strip (in place, daylight): 4 phases of the 1.8 s cycle
  const tW = t; shots.push(shot('D_walk', tW, cam(front(21, 7.2), mid, 41))); yawAt.push([tW - .6, {origin: D0, yaw: 90}]);   // the Deer walks (in place) east, seen from the side
  [0, .45, .9, 1.35].forEach((u, i) => frames.push(['stalkWalk ' + (i + 1), Math.round((tW + .3 + u) * FPS)])); t += 2.4;   // phase 0: the four key poses
  // silhouette: the ¾ view with the Deer shown, then hidden (same camera, same light) → the mask
  const tS = t, sc = cam(front(21, 7.2), mid, 41); shots.push(shot('D_sil', tS, sc, {unlit: true}), shot('D_sil0', tS + 1, sc, {unlit: true})); yawAt.push([tS, {origin: D0, yaw: 22}]);   // unlit: the body is pure black (the mask)
  frames.push(['sil shown', Math.round((tS + .5) * FPS)], ['sil hidden', Math.round((tS + 1.5) * FPS)]); t += 2;
  const show = [[0, false], [tL, true], [tL + 1.2, false]], pal = (o, x) => ({style: 'v5', faceStyle: 'v6', origin: at(x, lz), yaw: 0, faces: [[0, 'smile']], clips: [[0, 'idle']], visible: show, ...o});
  const spec = {slug: '_deer-day', note: 'THE DEER sheet, day (engine/fixtures/deer/make-deer.js)', ...base, end: t, look4: 'v3Day',
    cast: {DEER: {creature6: 'cast/deer.json', origin: D0, yaw: 0, marks: yawAt, clips: [[0, 'idleBreath'], [tW - .6, 'stalkWalk'], [tW + 2.2, 'idleBreath']], phase: 0, eyes: [[0, 'gold']], visible: [[0, true], [tS + 1, false]]},
      HERO: pal({troupe: 'HERO'}, LX[1]), LULU: pal({troupe: 'LITTLE', costume: 'LULU'}, LX[2]), KEVIN: pal({troupe: 'SECOND', costume: 'KEVIN'}, LX[3])},
    fx3: [{kind: 'campfire', id: 'campfire', at: FIRE, seed: 3, replaceCamp: true}], shots};
  writeFileSync(OUT + 'deer-day.json', JSON.stringify(spec, null, 1)); PANELS.day = frames;
}
writeFileSync(OUT + 'panels.json', JSON.stringify(PANELS, null, 1));
console.log('deer fixtures:', Object.fromEntries(Object.entries(PANELS).map(([k, v]) => [k, v.length])), {fire: FIRE, deer: D0});
