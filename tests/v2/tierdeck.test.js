// W-SETS walkable tier decks (parts/tierdeck.js): the deck frame rides the stalk's tier frame (lean 0 / 8° / bend), the pure attach transform equals the tier
// group's own transform (three setFromUnitVectors, as createStalk), characters stood on a pad stay on it (feet in the soft top layer, never floating, never deep).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {STALK, stalkSpec, stalkJoints, stalkStill, stalkSpine, tierFrames} from '../../parts/beanstalk.js';
import {TIERDECK, deckFrame, deckToWorld, worldToDeck, deckAttach, padSurface, standH, walkable, onDeck, padRim} from '../../parts/tierdeck.js';

const arm = JSON.parse(readFileSync(new URL('../../parts/kraken-arm.json', import.meta.url))), spec = stalkSpec(arm);
const close = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const POSES = {lean0: stalkStill({lean: 0}), lean8: stalkStill({lean: 8}), bend: [{preset: 'bend', t0: -1e6}]};
const frames = seq => tierFrames(stalkSpine(spec, stalkJoints(spec, seq, 0, {anchor: [0, 0], yaw: 90}), 240));
// the tier group's transform exactly as createStalk sets it (beanstalk.js set(): position = c, quaternion = setFromUnitVectors(up, normal))
const groupOf = tf => { const g = new T.Object3D(); g.position.set(...tf.c); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...tf.normal)); g.updateMatrixWorld(true); return g; };
const PAD = {name: 'gold', c: [40, -120], r: 110, floor: 3, seed: 7};

test('deck frame = the tier group transform (lean 0 / 8° / bend, every tier): orthonormal, y = the tier normal, points agree to 1e-9', () => {
  for (const [k, seq] of Object.entries(POSES)) for (const tf of frames(seq)) { const F = deckFrame(tf), g = groupOf(tf);
    for (const a of [F.x, F.y, F.z]) assert.ok(close(Math.hypot(...a), 1, 1e-12));
    assert.ok(close(F.x[0] * F.y[0] + F.x[1] * F.y[1] + F.x[2] * F.y[2], 0, 1e-12) && close(F.z[0] * F.y[0] + F.z[1] * F.y[1] + F.z[2] * F.y[2], 0, 1e-12));
    F.y.forEach((v, i) => assert.ok(close(v, tf.normal[i] / Math.hypot(...tf.normal), 1e-12)));
    for (const L of [[0, 0, 0], [120, 3, -40], [-75, 10.5, 200], [33, -6, 0]]) { const w = deckToWorld(F, L), r = new T.Vector3(...L).applyMatrix4(g.matrixWorld);
      assert.ok(close(w[0], r.x, 1e-9) && close(w[1], r.y, 1e-9) && close(w[2], r.z, 1e-9), `${k} ${tf.name} ${L}`); const back = worldToDeck(F, w); back.forEach((v, i) => assert.ok(close(v, L[i], 1e-9))); } }
});
test('the deck tilts with the stalk: level at lean 0, ≈ 8° at lean 8, the bend tilts the Gold deck more than the Mist deck', () => {
  const g0 = frames(POSES.lean0), g8 = frames(POSES.lean8), gb = frames(POSES.bend), tilt = F => Math.acos(F.y[1]) * 180 / Math.PI;
  for (const tf of g0) assert.ok(tilt(deckFrame(tf)) < 1e-6); for (const tf of g8) assert.ok(close(tilt(deckFrame(tf)), 8, .05), tf.name);
  const gold = deckFrame(gb.find(q => q.name === 'gold')), mist = deckFrame(gb.find(q => q.name === 'mist')); assert.ok(tilt(gold) > tilt(mist) + 2, `bend: gold ${tilt(gold)} mist ${tilt(mist)}`);
});
test('attach transform under lean 0 / 8° / bend: a set piece yawed on the deck = the child of the tier group (position + axes)', () => {
  for (const [k, seq] of Object.entries(POSES)) { const tf = frames(seq).find(q => q.name === 'gold'), F = deckFrame(tf), g = groupOf(tf);
    for (const yaw of [0, 37, -120]) { const A = deckAttach(F, {at: [55, -80], h: 3.2, yaw}), c = new T.Object3D(); g.add(c); c.position.set(55, 3.2, -80); c.rotation.set(0, yaw * Math.PI / 180, 0); c.updateMatrixWorld(true);
      const p = new T.Vector3().setFromMatrixPosition(c.matrixWorld), ex = new T.Vector3(), ey = new T.Vector3(), ez = new T.Vector3(); c.matrixWorld.extractBasis(ex, ey, ez);
      assert.ok(close(A.position[0], p.x, 1e-9) && close(A.position[1], p.y, 1e-9) && close(A.position[2], p.z, 1e-9), `${k} yaw ${yaw} pos`);
      for (const [a, b] of [[A.x, ex], [A.y, ey], [A.z, ez]]) assert.ok(close(a[0], b.x, 1e-9) && close(a[1], b.y, 1e-9) && close(a[2], b.z, 1e-9), `${k} yaw ${yaw} axis`); g.remove(c); } }
});
test('pure in t: the same pose at the same t gives the same deck frame (farm shards match); a timeline frame between segments is reproducible', () => {
  const seq = [{preset: 'still', t0: 0}, {preset: 'bend', t0: 2}], at = t => deckFrame(tierFrames(stalkSpine(spec, stalkJoints(spec, seq, t, {yaw: 90}), 240)).find(q => q.name === 'gold'));
  for (const t of [0, 2.7, 3.9]) assert.deepEqual(at(t), at(t));
  assert.notDeepEqual(at(0).y, at(4.5).y);
});
test('the soft floor: walkable top inside the rim, rolls down at the rim, nothing outside; feet rest TIERDECK.sink below the top', () => {
  assert.ok(TIERDECK.sink > 0 && TIERDECK.sink <= .35, 'feet sink a little (≤ .35 studs), never to the knees'); assert.ok(TIERDECK.fuzz <= .8, 'the soft top layer stays under the R6 shin (~1 stud)');
  for (let a = 0; a < 360; a += 15) { const th = a * Math.PI / 180, R = padRim(PAD, th), at = d => [PAD.c[0] + Math.cos(th) * d, PAD.c[1] + Math.sin(th) * d];
    assert.ok(R > PAD.r * .85 && R < PAD.r * 1.15); const s0 = padSurface(PAD, ...at(R * .3)), sR = padSurface(PAD, ...at(R * .995));
    assert.ok(Math.abs(s0 - PAD.floor) <= TIERDECK.puff.amp + 1e-9, 'gentle top'); assert.ok(sR < s0 - TIERDECK.rim.drop * .8, 'rim rolls down (a soft edge, not a slab wall)');
    assert.equal(padSurface(PAD, ...at(R * 1.01)), null); assert.ok(walkable(PAD, ...at(R * .5)) && !walkable(PAD, ...at(R * .9)));
    const [u, v] = at(R * .4); assert.ok(close(standH(PAD, u, v), padSurface(PAD, u, v) - TIERDECK.sink, 1e-12)); }
});
test('characters stay on the deck: a kid stood at standH on the Gold pad keeps gap 0 and stays inside under lean 0 / 8° / bend (and after the tilt the same local spot)', () => {
  const spots = [[40, -120], [80, -90], [0, -150], [60, -170]];
  for (const [k, seq] of Object.entries(POSES)) { const F = deckFrame(frames(seq).find(q => q.name === 'gold'));
    for (const [u, v] of spots) { const h = standH(PAD, u, v), foot = deckToWorld(F, [u, h, v]), r = onDeck(F, PAD, foot);
      assert.ok(r.inside, `${k} (${u}, ${v}) inside`); assert.ok(close(r.gap, 0, 1e-9), `${k} (${u}, ${v}) gap ${r.gap}`);
      // the same foot 1 stud higher floats, 1 stud lower sinks too deep: the check sees both
      assert.ok(onDeck(F, PAD, deckToWorld(F, [u, h + 1, v])).gap > .99 && onDeck(F, PAD, deckToWorld(F, [u, h - 1, v])).gap < -.99); } }
});
