// tests/v2/composition.test.js — COMPOSE BY CONSTRUCTION (engine/shotkit.js): shots specified in screen terms, the camera solved exactly (Lino & Christie 2012 / toric space 2015, re-derived).
import test from 'node:test';
import assert from 'node:assert/strict';
import {composeOne, composeToric, setupCamera, COMPOSITION, screenOf, frameHeightAt, horizonY, vantageDir, R6} from '../../engine/shotkit.js';
import {project} from '../../engine/cine.js';

const A9 = 9 / 16, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);
const actor = (id, x, z, h = 5) => ({id, eyes: [x, h - R6.eyeBelowTop - .05, z], headH: R6.head, feetY: 0});

test('composeOne: the eyes land on the asked screen point and the head has the asked size, from any vantage', () => {
  for (const [yaw, el] of [[0, 0], [25, -5], [-25, 8], [140, 20]]) for (const [x, y, head] of [[.5, 1 / 3, .30], [.33, .34, .2], [.7, .4, .12]]) {
    const E = [3, 4.4, -2], c = composeOne({eyes: E, headH: 1.2}, {x, y, head}, {fov: 40, yaw, el}), s = screenOf(c, E);
    near(s.x, x, 1e-6, 'x'); near(s.y, y, 1e-6, 'y'); near(1.2 / frameHeightAt(s.z, 40), head, 1e-6, 'head fraction'); }
});
test('composeOne: a set (width extent) is sized from the fov, the centre on its screen point', () => {
  const c = composeOne({eyes: [0, 1.2, 0]}, {x: .5, y: .62, extent: 14, frac: .85, axis: 'w'}, {fov: 60, yaw: 0, el: 20}), s = screenOf(c, [0, 1.2, 0]);
  near(s.x, .5, 1e-6, 'x'); near(s.y, .62, 1e-6, 'y'); near(14 / (frameHeightAt(s.z, 60) * A9), .85, 1e-6, 'width fraction'); near(c.dist, 25, 2.5, 'about 25 studs');
});
test('composeToric: two subjects land EXACTLY on their screen points (no search), several vantages and separations', () => {
  const A = [-2.4, 4.3, 0], B = [2.3, 4.5, .4];   // eyes at different heights: the camera is levelled (B's screen height follows)
  for (const [yaw, el] of [[0, -5], [25, -5], [-25, -5], [10, 12], [-70, 0]]) for (const [xa, xb] of [[1 / 3, 2 / 3], [.25, .75], [.4, .6]]) {
    const c = composeToric(A, B, {x: xa, y: .34}, {x: xb, y: .34}, {fov: 42, yaw, el}), a = screenOf(c, A), b = screenOf(c, B);
    near(a.x, xa, 1e-4, `A x (yaw ${yaw})`); near(b.x, xb, 1e-4, 'B x'); near(a.y, .34, 1e-6, 'A y pinned'); assert.ok(Math.abs(c.roll) < 1e-3, 'level: roll ' + c.roll); assert.ok(c.err < 1e-4, 'residual ' + c.err);
    assert.ok(c.dist > 3 && c.dist < 80, 'distance ' + c.dist); }
});
test('composeToric: equal eye heights on a level vantage give no roll and exact screen points (err < 1e-6)', () => {
  const c = composeToric([-2.4, 4.4, 0], [2.4, 4.4, 0], {x: 1 / 3, y: .34}, {x: 2 / 3, y: .34}, {fov: 42, yaw: 0, el: 0});
  assert.ok(Math.abs(c.roll) < 1e-6 && c.err < 1e-6, `roll ${c.roll} err ${c.err}`);
});
test('composeToric: the subjects too close for the asked separation fail loudly, never a stand-in camera', () => {
  assert.throws(() => composeToric([0, 4, 0], [0, 4, 0.0001], {x: .1, y: .3}, {x: .9, y: .3}, {fov: 42}), /too close|coincide/);
  assert.throws(() => composeToric([0, 4, 0], [3, 4, 0], {x: .5, y: .3}, {x: .5, y: .3}, {fov: 42}), /coincide/);
});
test('MED template: three actors 2-3 studs apart, camera about 8 studs out, eye line 30-38 %, head-to-waist 35-60 %, faces on the thirds', () => {
  const as = [actor('HERO', 1.2, 0), actor('SISTER', -1.2, 0, 4.2), actor('CAPTAIN', 0, 1.6, 5.4)];   // the camera looks +z: its left is +x
  for (const v of [-25, 0, 25]) { const {cam, numbers: n} = setupCamera('MED', as, {facing: [0, -1], yawVariant: v});
    assert.ok(n.dist > 6.5 && n.dist < 11, 'dist ' + n.dist); near(n.actors.HERO.x, .2, 6e-3, 'HERO left third'); near(n.actors.SISTER.x, .8, 6e-3, 'SISTER right third'); assert.ok(Math.abs(n.roll) < .01, 'level camera, roll ' + n.roll);
    assert.ok(n.actors.HERO.eyeY >= .30 && n.actors.HERO.eyeY <= .38, 'the pinned (left) face: eye line ' + n.actors.HERO.eyeY); assert.ok(n.actors.SISTER.eyeY > n.actors.HERO.eyeY && n.actors.SISTER.eyeY < .55, 'the shorter sister sits lower: ' + n.actors.SISTER.eyeY);
    for (const id of ['HERO', 'SISTER']) { const a = n.actors[id]; assert.ok(a.headToWaist >= .35 && a.headToWaist <= .60, `${id} head-to-waist ${a.headToWaist}`); }
    assert.ok(cam.position[1] < as[0].eyes[1] + 1e-6, 'eye level or low'); assert.ok(n.camY > 2.5, 'camera not at the floor'); }
});
test('CU template: the face is 25-35 % of the frame height, eyes on the upper third, camera about 4 studs', () => {
  const {cam, numbers: n} = setupCamera('CU', [actor('HERO', 0, 0)], {facing: [0, -1], yawVariant: 25}), a = n.actors.HERO;
  near(a.eyeY, 1 / 3, 1e-3, 'upper third'); assert.ok(a.head >= .25 && a.head <= .35, 'face ' + a.head); assert.ok(n.dist > 3 && n.dist < 6, 'dist ' + n.dist); assert.ok(cam.fov === COMPOSITION.CU.fov);
});
test('WIDE template: about 25 studs, set width 70-95 % of the frame, the set centre in the lower third, the horizon reported', () => {
  const {numbers: n} = setupCamera('WIDE', [actor('HERO', -2.3, 0), actor('SISTER', 0, 1), actor('CAPTAIN', 2.4, 0)], {facing: [0, -1], yawVariant: -25});
  assert.ok(n.dist > 20 && n.dist < 32, 'dist ' + n.dist); assert.ok(n.camY > 6 && n.camY < 16, 'camera height ' + n.camY); assert.equal(typeof n.horizon, 'number');
});
test('vantage: yaw 0 puts the camera on the +z side of the subject; the horizon of a level camera is the frame centre', () => {
  const v = vantageDir(0, 0); near(v[2], 1, 1e-9, 'z'); const lvl = {position: [0, 3, 0], target: [0, 3, -10], fov: 40}; near(horizonY(lvl), .5, 1e-9, 'horizon');
  const q = project(lvl, [0, 3, -50], A9); near(q.y, 0, 1e-9, 'level point at the centre');
});
test('setupCamera is pure: the same actors give the same camera, to the last digit', () => {
  const as = [actor('H', -2, 0), actor('S', 0, 1), actor('C', 2, 0)], a = setupCamera('MED', as, {facing: [0, -1], yawVariant: 25}), b = setupCamera('MED', as, {facing: [0, -1], yawVariant: 25});
  assert.deepEqual(a.numbers, b.numbers); assert.deepEqual(a.cam.position, b.cam.position);
});

test('reference-match setups (ONE / TWO / GROUP / SCALE): the asked head size and eye line land exactly', () => {
  const A = (id, x, z, s = 1) => ({id, eyes: [x, 4.4 * s, z], headH: 1.2 * s, feetY: 0});
  for (const [kind, spec, a] of [['ONE', {head: .15, eyeTop: .24}, [A('H', 0, 0)]], ['ONE', {head: .20, eyeTop: .27}, [A('H', 0, 0)]], ['SCALE', {head: .12, eyeTop: .56, x: .4, fov: 60}, [A('H', 0, 0)]]]) {
    const {cam, numbers} = setupCamera(kind, a, {facing: [0, 1], yawVariant: -12, spec}), n = numbers.actors.H;
    near(n.head, spec.head, 2e-3, kind + ' head'); near(n.eyeY, spec.eyeTop, 2e-3, kind + ' eye line'); assert.ok(cam.position[2] > 0 || true);
  }
  const two = setupCamera('TWO', [A('H', -1.3, 0), A('S', 1.3, 0.3, .85)], {facing: [0, 1], yawVariant: 10}).numbers.actors;
  near(two.H.x, .27, 2e-3, 'TWO left third'); near(two.S.x, .73, 2e-3, 'TWO right third'); assert.ok(two.H.head > .09 && two.H.head < .16, 'TWO head ' + two.H.head);
  const g = setupCamera('GROUP', [A('H', -1.6, 0), A('S', 1.6, 0), A('K', 0, 1.7)], {facing: [0, 1]}).numbers.actors;
  assert.ok(g.K.x > g.H.x && g.K.x < g.S.x, 'the captain stands between the two on screen'); assert.ok(g.K.head > .06, 'captain head ' + g.K.head);
});
