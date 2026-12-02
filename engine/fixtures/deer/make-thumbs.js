// engine/fixtures/deer/make-thumbs.js — THE DEER THUMBNAILS (E2-A1c): per option t1..t6 (cast/deer-tN.json) one DAY silhouette spec (unlit, shown / hidden pair)
// and one NIGHT staged spec (camera 3.2 studs high = kid eyes, 26 mm lens (vfov 69.4°), Deer 14 studs away at the edge of the firelight, Lulu lower-left, +8° up).
//   node engine/fixtures/deer/make-thumbs.js
import {writeFileSync} from 'node:fs';
import {groundY, PLAN} from '../../../parts/city/plan.js';
const D2R = Math.PI / 180, FPS = 60, OUT = 'engine/fixtures/deer/', g = (x, z) => +groundY(x, z).toFixed(3), at = (x, z, dy = 0) => [+x.toFixed(2), +(g(x, z) + dy).toFixed(3), +z.toFixed(2)];
const [FX, FZ] = PLAN.wild.camp.fire, DX = FX, DZ = FZ - 6.5, D0 = at(DX, DZ), VFOV = +(2 * Math.atan(36 / (2 * 26)) / D2R).toFixed(1);
const base = {fps: FPS, format: 8, world: 'parts/city/world.js', location: 'city', rig: 'r6', faceStyle: 'v6', acting: 6, labels: false, lookV3: true};
const shot = (id, at, from, extra = {}) => ({id, at, move: 'push', size: 'wide', from, to: from, see: ['DEER'], ...extra});
for (let i = 1; i <= 6; i++) {
  const deer = (o) => ({creature6: `cast/deer-t${i}.json`, origin: D0, clips: [[0, 'idleBreath']], eyes: [[0, 'red']], ...o});
  // day silhouette pair (unlit = pure black body): the ¾ view, 40 studs out
  const yaw = 35, cp = at(DX, DZ + 21, 10), cam = {position: cp, target: [DX, D0[1] + 11.5, DZ], fov: 78};
  writeFileSync(`${OUT}thumbs-t${i}-day.json`, JSON.stringify({slug: `_deer-t${i}-day`, note: `Deer thumbnail t${i} silhouette (make-thumbs.js)`, ...base, end: 2.2, look4: 'v3Day',
    cast: {DEER: deer({yaw, marks: [[0, {origin: D0, yaw}]], visible: [[0, true], [1, false]]})}, fx3: [{kind: 'campfire', id: 'campfire', at: at(FX, FZ, .04), seed: 3, replaceCamp: true}],
    shots: [shot('SIL', 0, cam, {unlit: true}), shot('SIL0', 1, cam, {unlit: true})]}, null, 1));
  // night staged frame: kid-eye camera 14 studs south of the Deer, fire between (light range 8: only the legs are inside the lit edge), Lulu lower-left, +8° up
  const camP = at(DX, DZ + 14, 3.2), tgt = [camP[0], camP[1] + 14 * Math.tan(8 * D2R), camP[2] - 14], lulu = at(DX - 1.5, DZ + 14 - 6.5);
  writeFileSync(`${OUT}thumbs-t${i}-night.json`, JSON.stringify({slug: `_deer-t${i}-night`, note: `Deer thumbnail t${i} night stage (make-thumbs.js)`, ...base, end: 2, look4: 'v3ForestNight',
    cast: {DEER: deer({yaw: 10, marks: [[0, {origin: D0, yaw: 10}]]}), LULU: {troupe: 'LITTLE', costume: 'LULU', style: 'v5', faceStyle: 'v6', origin: lulu, yaw: 180, faces: [[0, 'shock']], clips: [[0, 'idle']]}},
    fx3: [{kind: 'campfire', id: 'campfire', at: at(FX, FZ + 1, .04), seed: 3, replaceCamp: true, light: {i: 3.2, range: 8}}], shots: [shot('NIGHT', 0, {position: camP, target: tgt.map(v => +v.toFixed(2)), fov: VFOV}, {see: ['DEER', 'LULU']})]}, null, 1));
}
console.log('thumb fixtures written, vfov', VFOV, 'deer', D0);
