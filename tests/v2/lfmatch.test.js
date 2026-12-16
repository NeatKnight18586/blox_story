// npm run v2:test — BOARD v2 PREP (THE LAST FLOOR): the world.json box maths, the projection (identical to three's camera), the MATCH GATE, the cloud clear (engine/lflayout.js, pure)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {toEngine, fromEngine, yawEngine, yawBoard, boxCorners, projectPoint, projectBox, camBasis, matchExpect, matchShot, MATCH, faceOf2, FACE2, segDist, inClear, barkAt, D} from '../../engine/lflayout.js';

const near = (a, b, e = 1e-6, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} vs ${b}`);
test('toEngine / fromEngine and yawEngine / yawBoard are inverses (any anchor)', () => {
  for (const A of [{o: [0, 0, 0], az: 37.5}, {o: [12, 888, -40], az: 215 - 360}, {o: [-3, 1104, 7], az: 0}]) {
    for (const p of [[0, 0, 0], [20.9, 7.2, -148.5], [-16, 7, -292]]) fromEngine(A, toEngine(A, p)).forEach((v, i) => near(v, p[i], 1e-3));
    for (const y of [0, 90, 185, -170]) near(((yawBoard(A, yawEngine(A, y)) - y) % 360 + 540) % 360 - 180, 0, 1e-3); }
});
test('a board box -> engine: its corners equal the engine box built with the engine yaw (the rotation is proper)', () => {
  const A = {o: [5, 240, -9], az: 131}, b = {c: [10, 2, -150], s: [6, 4, 10], yaw: 33};
  const eng = {c: toEngine(A, b.c), s: b.s, yaw: yawEngine(A, b.yaw)}, ce = boxCorners(eng).map(p => fromEngine(A, p)), cb = boxCorners(b);
  for (const p of ce) assert.ok(cb.some(q => Math.hypot(...q.map((v, i) => v - p[i])) < 1e-3), 'corner ' + p);
});
test('boxCorners = three: a unit box rotated by rotation.y = yaw', () => {
  const b = {c: [1, 2, 3], s: [2, 4, 6], yaw: 50}, o = new T.Object3D(); o.position.set(...b.c); o.rotation.y = b.yaw * D; o.updateMatrixWorld(true);
  const mine = boxCorners(b); for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const w = new T.Vector3(sx, sy * 2, sz * 3).applyMatrix4(o.matrixWorld).toArray(); assert.ok(mine.some(q => Math.hypot(...q.map((v, i) => v - w[i])) < 1e-9)); }
});
test('projectPoint = three PerspectiveCamera lookAt + rotateZ(roll) + Vector3.project', () => {
  for (const cam of [{pos: [-16, 7, -292], look: [4.34, 27.79, -196.32], vfov: 58, roll: 0}, {pos: [3, 900, 40], look: [0, 880, -10], vfov: 40, roll: -12}, {pos: [0, 50, 0], look: [0, -760, -150], vfov: 50, roll: 4}]) {
    const c = new T.PerspectiveCamera(cam.vfov, 9 / 16, .3, 20000); c.position.set(...cam.pos); c.up.set(0, 1, 0); c.lookAt(...cam.look); if (cam.roll) c.rotateZ(cam.roll * D); c.updateMatrixWorld(true);
    for (const p of [[0, 20, -200], [10, 31, -180], [cam.look[0] + 3, cam.look[1] - 2, cam.look[2] + 1]]) { const v = new T.Vector3(...p).project(c), q = projectPoint(cam, p);
      near(q.x, (v.x + 1) / 2, 1e-9, 'x'); near(q.y, (1 - v.y) / 2, 1e-9, 'y'); } }
});
test('the look point projects to the frame centre; a point behind the lens is behind', () => {
  const cam = {pos: [0, 5, 10], look: [2, 4, -20], vfov: 60}; const q = projectPoint(cam, cam.look); near(q.x, .5, 1e-12); near(q.y, .5, 1e-12);
  assert.equal(projectPoint(cam, [0, 5, 40]).behind, true); assert.equal(projectBox(cam, [[0, 5, 40], [1, 5, 50]]), null);
  const B = camBasis(cam); near(B.x[0] * B.y[0] + B.x[1] * B.y[1] + B.x[2] * B.y[2], 0, 1e-12);
});
test('projectBox: a box straight ahead fills a centred screen box of the right height', () => {
  const cam = {pos: [0, 2.5, 10], look: [0, 2.5, 0], vfov: 60}, r = projectBox(cam, boxCorners({c: [0, 2.5, 0], s: [1, 5, .001], yaw: 0})), h = 5 / (2 * 10 * Math.tan(30 * D));
  near(r.box[3], h, 1e-3); near(r.box[1] + r.box[3] / 2, .5, 1e-6); near(r.box[0] + r.box[2] / 2, .5, 1e-6);
});
test('MATCH GATE: centre within 0.05, height within ±20 %, visible >= minVisible; fog = luma std < 0.06; never silent', () => {
  const e = {id: 'hero', box: [.4, .3, .2, .4]};
  assert.equal(matchExpect(e, {box: [.41, .31, .2, .42], visible: .9}).pass, true);
  assert.match(matchExpect(e, {box: [.5, .3, .2, .4], visible: .9}).fails[0], /centre off by 0\.100/);
  assert.match(matchExpect(e, {box: [.4, .25, .2, .5], visible: .9}).fails.join(), /height 25 %/);
  assert.match(matchExpect(e, {box: [.4, .3, .2, .4], visible: .5}).fails.join(), /visible 0\.50 < 0\.6/);
  assert.equal(matchExpect({...e, minVisible: .4}, {box: [.4, .3, .2, .4], visible: .5}).pass, true);
  assert.match(matchExpect(e, null).fails[0], /not in frame/);
  const s = matchShot([e], {hero: {box: [.4, .3, .2, .4], visible: 1}}, {std: .04}); assert.equal(s.pass, false); assert.match(s.fails.at(-1), /fog/);
  assert.equal(matchShot([e], {hero: {box: [.4, .3, .2, .4], visible: 1}}, {std: .2}).pass, true); assert.equal(MATCH.fogStd, .06);
});
test('face map: every board face resolves; a smile is the open-mouth pack smile', () => {
  for (const f of ['sad', 'calm', 'smile', 'smug', 'scared', 'determined', 'open', 'closed']) assert.ok(FACE2[f], f);
  assert.equal(faceOf2('mom', 'smile'), 'happy|e'); assert.equal(faceOf2('crest', 'nope'), 'neutral');
});
test('cloud clear: the capsule round the lens -> look segment', () => {
  const cam = {pos: [0, 0, 0], look: [0, 0, -100]}; near(segDist([30, 0, -50], cam.pos, cam.look), 30); near(segDist([0, 0, 20], cam.pos, cam.look), 20); near(segDist([0, 0, -130], cam.pos, cam.look), 30);
  assert.equal(inClear([30, 0, -50], cam, 40), true); assert.equal(inClear([50, 0, -50], cam, 40), false);
});
test('barkAt interpolates the stalk table (y rows x azimuth bins)', () => {
  const st = {dy: 4, az: [0, 90, 180, 270], rows: [{y: 0, out: [10, 20, 10, 20]}, {y: 4, out: [12, 22, 12, 22]}]};
  near(barkAt(st, 0, 0), 10); near(barkAt(st, 2, 0), 11); near(barkAt(st, 0, 45), 15); near(barkAt(st, 4, 315), 17);
});
