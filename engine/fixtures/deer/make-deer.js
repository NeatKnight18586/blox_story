// engine/fixtures/deer/make-deer.js — THE DEER sheet scenes (E2-A1d final design, creature6): the wild-edge camp (parts/city world), look v3.
//   deer-night  v3ForestNight + campfire, every camera at kid eye height (3.2) with a 24 mm lens (vertical fov 74°):
//               (a) wide 32 studs out, the Deer hunched at the firelight edge, Lulu foreground · (b) E2-A1g: the skull fills the frame
//               (headLower, low lens, firelit from below) · (d) gold eyes carrying Lulu, centred two-shot by the fire · (c) eyes only (fire out, unlit)
//   deer-day    v3Day: turntable front / ¾ / side / back (whole body), stalkWalk 4 frames (side), silhouette masks front / ¾ / side
//               (unlit body shown vs hidden, same camera)
// Cameras are fixed per panel (push with from = to): a lookdev sheet, not an episode. Panel frames: PANELS (read by scripts/v2/deer-sheet.js).
//   node engine/fixtures/deer/make-deer.js
import {writeFileSync, readFileSync} from 'node:fs';
import {groundY, PLAN} from '../../../parts/city/plan.js';
import * as C from '../../creature6.js';
import {CLIPS} from '../../r6clips.js';
const OUT = 'engine/fixtures/deer/', D2R = Math.PI / 180, FPS = 60, r2 = v => +v.toFixed(2);
const g = (x, z) => +groundY(x, z).toFixed(3), at = (x, z, dy = 0) => [x, +(g(x, z) + dy).toFixed(3), z];
const [FX, FZ] = PLAN.wild.camp.fire, FIRE = at(FX, FZ, .04);
const data = JSON.parse(readFileSync('cast/deer.json', 'utf8')), L = C.creatureLayout(data), reg = C.creatureRegistry(data, CLIPS, C.jsonClips(JSON.parse(readFileSync(data.clipsFile, 'utf8'))));
// world point of a creature-local point on a joint at time t (pure FK, as the renderer poses it)
const jointWorld = (track, t, joint, local, origin, yaw = 0) => { const s = C.sampleCreature(track, t, L, reg, {seed: 5, variant: 0}).sample, f = C.creatureFk(s, L), j = f[joint];
  const p = j.p.map((v, i) => v + j.R[i][0] * local[0] + j.R[i][1] * local[1] + j.R[i][2] * local[2]), c = Math.cos(yaw * D2R), sn = Math.sin(yaw * D2R);
  return [origin[0] + p[0] * c + p[2] * sn, origin[1] + p[1], origin[2] - p[0] * sn + p[2] * c]; };
const EYE = [0, .92, .914];   // the face point (between the sockets, E2-A1g eye line; fixed so staging stays locked)
const cam = (pos, tgt, fov) => ({position: pos.map(r2), target: tgt.map(r2), fov});
const shot = (id, t0, c, extra = {}) => ({id, at: t0, move: 'push', size: extra.size ?? 'wide', from: c, to: c, see: extra.see ?? ['DEER'], ...extra});
const base = {fps: FPS, format: 8, world: 'parts/city/world.js', location: 'city', rig: 'r6', faceStyle: 'v6', acting: 6, labels: false, lookV3: true};
const KID = 3.2, LENS24 = 74, PANELS = {};
// the hunched body's bounding centre (creature frame) from the FK part boxes (+ the rack top, 17.5)
function bodyMid() { const s = C.sampleCreature([[0, 'hunchIdle']], 0, L, reg, {seed: 5, variant: 0}).sample, B = C.creatureBoxes(s, L), P = [];
  for (const b of Object.values(B)) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) P.push([0, 1, 2].map(i => b.c[i] + b.R[i][0] * x * b.h[0] + b.R[i][1] * y * b.h[1] + b.R[i][2] * z * b.h[2]));
  const lo = Math.min(...P.map(p => p[2])), hi = Math.max(...P.map(p => p[2]));
  return [0, 8.75, (lo + hi) / 2].map(r2); }

// ---- night (all cameras at kid eye height, 24 mm) ---------------------------------------------------------------------------
{
  const shots = [], frames = [], marks = [], lmarks = [], track = [[0, 'hunchIdle']];
  // the camp sits on a slope rising north; the flat shelf runs WEST of the fire (z ≈ fire − 6), so the night staging runs along x:
  // Lulu stands east of the fire's latitude facing west (yaw −90), the Deer comes from the west facing east (yaw 90)
  const ZL = FZ - 6, LP = at(FX + 4, ZL), YD = 90;
  // (a) wide: the lens 7 studs behind Lulu, the Deer 32 studs from the lens at the edge of the firelight
  let t = 0; const DA = at(FX - 13, FZ - 3), CA = at(FX + 19, FZ - 4.5, KID), LA = at(FX + 12.5, FZ - 2.8);   // the Deer 11 studs from the fire; the lens 32.6 out
  marks.push([0, {origin: DA, yaw: r2(Math.atan2(CA[0] - DA[0], CA[2] - DA[2]) / D2R)}]);   // E2-A1g-fix: the face toward the lens lmarks.push([0, {origin: LA, yaw: -100}]);
  shots.push(shot('N_wide', t, cam(CA, [DA[0] + 2, DA[1] + 7.4, DA[2] + .4], LENS24), {see: ['DEER', 'LULU']})); frames.push(['(a) wide 32 studs', Math.round((t + .9) * FPS)]); t += 1.5;
  // (b) headLower: the Deer's eyes stop 3 studs from Lulu's face (eye line 3.2); the lens over her shoulder at 3.2
  const tH = t, hl = jointWorld([[0, 'headLower']], 3, 'head', EYE, [0, 0, 0], YD);   // the eye point relative to the root (yawed) at the end
  const DB = at(LP[0] - 3.25 - hl[0], ZL - hl[2]), eyeB = [DB[0] + hl[0], DB[1] + hl[1], DB[2] + hl[2]];
  marks.push([tH, {origin: DB, yaw: YD}]); lmarks.push([tH, {origin: LP, yaw: -90}]); track.push([tH, 'stillWatch']);
  const CB = [LP[0] + 3.0, LP[1] + KID, LP[2] + 2.4];
  // E2-A1g (b): the skull fills the frame — a low lens under the lowered face (the fire below lights it), 40° lens
  const face = (dir, dist) => { const n = Math.hypot(...dir), F = [0, EYE[1] - .2, EYE[2] + .9]; return [jointWorld([[0, 'headLower']], 3, 'head', F.map((v, i) => v + dir[i] / n * dist), DB, YD), jointWorld([[0, 'headLower']], 3, 'head', F, DB, YD)]; };
  const FB = [0, EYE[1] - .35, EYE[2] + .6], tB = jointWorld([[0, 'stillWatch']], 1, 'head', FB, DB, YD), pB = jointWorld([[0, 'stillWatch']], 1, 'head', [FB[0], FB[1] + 1.3, FB[2] + 9.6], DB, YD);   // on the face's own axis, a little below: it looks DOWN into the lens, firelit from below
  shots.push(shot('N_skull', tH, cam(pB, tB, 24), {see: ['DEER'], size: 'ecu'})); frames.push(['(b) skull ECU', Math.round((tH + 2.7) * FPS)]); t += 3.0;
  // (d) gold eyes, head tilted, carrying Lulu (cradle on the right forearm), ¾ front
  // E2-A1g (d): centred two-shot — the Deer 6 studs west of the fire facing it (Lulu on the forearm, firelit), the lens square-on, 40° lens
  const tC = t + 1.6, DC = at(FX - 6.5, FZ - 1.5); marks.push([tC - 1.4, {origin: DC, yaw: YD}]); track.push([tC - 1.4, 'carry']);
  const chest = jointWorld([[0, 'carry']], 3, 'rightElbow', [0, -2.3, 0], DC, YD), skullD = jointWorld([[0, 'carry']], 3, 'head', EYE, DC, YD), midD = [(chest[0] + skullD[0]) / 2, (chest[1] + skullD[1]) / 2, (chest[2] + skullD[2]) / 2];
  shots.push(shot('N_carry', tC, cam([midD[0] + 10.5, midD[1] + .4, midD[2] + 9.5], [midD[0], midD[1] + .5, midD[2]], 46), {see: ['DEER', 'LULU']}));
  frames.push(['(d) gold eyes, carrying Lulu', Math.round((tC + .9) * FPS)]); t = tC + 1.6;
  // (c) eyes only in the dark: fire out, shot unlit → body black, eyes only
  const tU = t, DU = at(FX - 12, ZL - 1); marks.push([tU, {origin: DU, yaw: YD}]); track.push([tU, 'hunchIdle']);
  const eyeU = jointWorld([[0, 'hunchIdle']], 0, 'head', EYE, DU, YD);
  shots.push(shot('N_unlit', tU, cam(at(eyeU[0] + 13, eyeU[2], KID), [eyeU[0], eyeU[1] - 3.2, eyeU[2]], LENS24), {unlit: true}));
  frames.push(['(c) eyes only (dark)', Math.round((tU + 1.4) * FPS)]); t += 2;
  const lulu = {troupe: 'LITTLE', costume: 'LULU', style: 'v5', faceStyle: 'v6', origin: LA, yaw: -100, marks: lmarks, faces: [[0, 'shock'], [tC - 1.3, 'smile']], clips: [[0, 'idle'], [tC - 1.3, 'cradled']],
    carriedBy: [[tC - 1.3, {by: 'DEER', carry: 'cradle'}]], visible: [[0, true], [tU - .2, false]]};
  const spec = {slug: '_deer-night', note: 'THE DEER final design sheet, night (engine/fixtures/deer/make-deer.js)', ...base, end: t, look4: 'v3ForestNight',
    cast: {DEER: {creature6: 'cast/deer.json', origin: DA, yaw: 0, marks, clips: track, eyes: [[0, 'red'], [tC - 1.3, 'gold', {dur: 2.0}], [tU - .1, 'red', {dur: .05}]]}, LULU: lulu},
    fx3: [{kind: 'campfire', id: 'campfire', at: FIRE, seed: 3, replaceCamp: true, light: {i: 3.4, range: 14}, out: {at: tU - .8, dur: .6}}], shots};
  writeFileSync(OUT + 'deer-night.json', JSON.stringify(spec, null, 1)); PANELS.night = frames;
}
// ---- day ------------------------------------------------------------------------------------------------------------------
{
  const shots = [], frames = [], marks = [], ZL = FZ - 6, D0 = at(FX - 16, ZL), MID = bodyMid(), F0 = 90;   // the hunched body's centre, creature frame; front = facing east
  // turntable about the BODY centre: the centre stays at M (the clear shelf), the Deer's root moves round it; the lens sits east of M
  const M = [D0[0] + 6, D0[1] + MID[1], D0[2]], rootAt = yw => { yw += F0; return at(M[0] - MID[2] * Math.sin(yw * D2R), M[2] - MID[2] * Math.cos(yw * D2R)); };
  const camAt = (yw, d = 27, fov = 60) => cam([M[0] + d, M[1] - .15, M[2]], M, fov);
  let t = 0; const TT = [['front', 0], ['3/4', 40], ['side', 90], ['back', 180]];
  TT.forEach(([nm, y]) => { shots.push(shot('D_' + nm, t, camAt(y))); marks.push([t, {origin: rootAt(y), yaw: F0 + y}]); frames.push(['day ' + nm, Math.round((t + .5) * FPS)]); t += 1; });
  const tW = t + .8; shots.push(shot('D_walk', t, camAt(90))); marks.push([tW - .6, {origin: rootAt(90), yaw: F0 + 90}]);
  [0, .85, 1.7, 2.55].forEach((u, i) => frames.push(['stalkWalk ' + (i + 1), Math.round((tW + .6 + u) * FPS)])); t = tW + 3.8;
  // silhouettes (unlit = pure black body): front / ¾ / side shown, then hidden (same camera, same light) → the masks
  const tS = t, SV = [['front', 0], ['3/4', 40], ['side', 90]];
  SV.forEach(([nm, y], i) => { shots.push(shot('D_sil' + i, tS + i, camAt(y, 31), {unlit: true}), shot('D_silh' + i, tS + 3 + i, camAt(y, 31), {unlit: true}));
    marks.push([tS + i, {origin: rootAt(y), yaw: F0 + y}], [tS + 3 + i, {origin: rootAt(y), yaw: F0 + y}]);
    frames.push(['sil ' + nm, Math.round((tS + i + .5) * FPS)], ['sil ' + nm + ' hidden', Math.round((tS + 3 + i + .5) * FPS)]); });
  t += 6; marks.sort((a, b) => a[0] - b[0]); shots.sort((a, b) => a.at - b.at);
  const spec = {slug: '_deer-day', note: 'THE DEER final design sheet, day (engine/fixtures/deer/make-deer.js)', ...base, end: t, look4: 'v3Day',
    cast: {DEER: {creature6: 'cast/deer.json', origin: rootAt(0), yaw: F0, marks, clips: [[0, 'stillWatch'], [tW - .6, 'stalkWalk'], [tW + 3.5, 'stillWatch']], phase: 0, eyes: [[0, 'red']], visible: [[0, true], [tS + 3, false]]}},
    fx3: [{kind: 'campfire', id: 'campfire', at: FIRE, seed: 3, replaceCamp: true}], shots};
  writeFileSync(OUT + 'deer-day.json', JSON.stringify(spec, null, 1)); PANELS.day = frames;
}
writeFileSync(OUT + 'panels.json', JSON.stringify(PANELS, null, 1));
console.log('deer fixtures:', Object.fromEntries(Object.entries(PANELS).map(([k, v]) => [k, v.length])), {fire: FIRE});
