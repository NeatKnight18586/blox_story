// SEA-ROPE REEL fix round (parts/sealine.js + engine/seapresets.js SETCAMS): the rope states are pure functions of t, the extras build and re-pose without errors headless,
// the set cameras frame what their shots need (projection of the cleats / actors), the acting6 R6 tracks are joint-clean.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ropeShape, expandStates, nbOffset, buildExtras} from '../../parts/sealine.js';
import {SETCAMS, actingOf} from '../../engine/seapresets.js';
import {compileActing, idleLife} from '../../engine/acting6.js';
import {sampleActingR6J as sampleActingR6, jointGaps} from '../../engine/r6.js';
import * as SP from '../../parts/seaprops.js';

test('rope shape: taut / slack / tug / free / lift are pure in t', () => {
  const st = [[0, 'taut'], [1, 'tug', {n: 2}], [2.5, 'slack'], [3, 'free'], [4, 'lift', {to: 2}]];
  assert.deepEqual(ropeShape(st, 1.3, 8), ropeShape(st, 1.3, 8));
  assert.ok(ropeShape(st, .2, 8).slack < .06, 'taut');
  assert.ok(ropeShape(st, 2.9, 8).slack > .9, 'slack');
  assert.ok(ropeShape(st, 1.2, 8).twitch?.n === 2, 'tug carries a twitch');
  assert.equal(ropeShape(st, 2.42, 8).twitch, null, 'the tug is over (the rope tightens again)');
  assert.ok(ropeShape(st, 3.6, 8).drop > 1 && ropeShape(st, 3.0, 8).drop === 0, 'free: the end falls');
  assert.ok(Math.abs(ropeShape([[0, 'lift', {to: 3}]], 5, 8).lift - 3) < 1e-9, 'lift reaches its height');
  assert.equal(expandStates([[1, 'tug', {n: 2}]]).length, 2);
  assert.equal(nbOffset({d: 9, t0: 0, t1: 2}, 5), 9); assert.equal(nbOffset(null, 1), 0);
});
const mockG = () => { const grp = new T.Group(), root = new T.Group(); root.add(grp); return {grp, X: b => b, Z: a => a, F: 0, nbm: [], side: 1, S: {group: root}}; };
test('extras build headless and re-pose (rope, hand knots, soup line, nets, tentacle) at any t', () => {
  const G = mockG(), hands = {HERO: [-1, 1.8, 11], SISTER: [1, 1.8, 20]}, ctx = {G, patch: m => m, sp: SP, hand: (id) => hands[id] ?? null, actor: () => null, blindfold: () => new T.Group(), cam: new T.Vector3(0, 3, -5)};
  const X = buildExtras(ctx, {ropes: [{id: 'r1', from: [0, 13.85, 3.1], to: [0, 19.95, 2.6], r: .3, states: [[0, 'taut'], [1, 'tug', {n: 2}], [2.5, 'free']], holdA: {actor: 'HERO', side: 'right'}}],
    knots: [{id: 'k0', state: 'lumpy', kind: 'reef', actor: 'HERO', side: 'both', scale: .2, show: [0, 2], seed: 2, t0: 0}, {id: 'k1', state: 'slip', kind: 'overhand', actor: 'HERO', side: 'both', scale: .2, show: [2, 99], seed: 3, t0: 2}],
    soup: {A: {a: -7, b: 10.5}, B: {a: 7, b: 10.5}, h: 5.6, run: {t0: 0, t1: 3, from: .1, to: .9}}, nets: [{A: {a: -4, b: 12.2}, B: {a: -1, b: 12.2}, h: 3.4}],
    tentacle: {on: 'r1', f: .6, t0: 0, wraps: 2, dur: 1.4}, drift: {d: 6, t0: 0, t1: 2}});
  for (const t of [0, .5, 1.2, 2.2, 3, 4.5]) X.anim(t);
  const rope = X.root.children.find(c => c.name === 'rope_r1'), box = new T.Box3().setFromObject(rope); assert.ok(isFinite(box.min.x) && box.getSize(new T.Vector3()).length() > 3, 'the rope has a body');
  X.anim(1.2); const a = box.clone().setFromObject(rope).min.toArray().join(); X.anim(1.2); assert.equal(new T.Box3().setFromObject(rope).min.toArray().join(), a, 'same t, same rope');
  X.dispose();
});
test('acting6 R6 tracks: verb at the SYNC word + idle life between, joints clean', () => {
  for (const verb of ['tug_pull', 'point', 'look_around', 'shrug', 'cheer', 'arms_cross', 'head_nod']) {
    const tr = compileActing([{actor: 'A', verb, at: 3}], {})['A'];
    for (const t of [0, 1.5, 2.9, 3, 3.3, 4, 6]) { const s = sampleActingR6(tr, t, {seed: 1, build: 'adult_m'}).sample, g = Math.max(...Object.values(jointGaps(s, 'adult_m'))); assert.ok(g < .01, `${verb} t=${t} joint gap ${g}`); }
  }
  assert.ok(Object.keys(idleLife(2, 1)).length > 2);
  assert.equal(actingOf('wave').src, 'animlib'); assert.equal(actingOf('pull_rope').src, 'acting6'); assert.equal(actingOf('nonsense'), null);
});
// projection of set coordinates [a, b, y] (world x = b, y = y, z = a), portrait 540 x 960
function project(cam, pt, aspect = 540 / 960) {
  const W = q => new T.Vector3(q[1], q[2], q[0]), P = W(cam.p), f = W(cam.t).sub(P).normalize(), r = new T.Vector3().crossVectors(f, new T.Vector3(0, 1, 0)).normalize(), u = new T.Vector3().crossVectors(r, f), e = W(pt).sub(P), z = e.dot(f), ty = Math.tan(cam.fov * Math.PI / 360);
  return {x: (e.dot(r) / z / (ty * aspect) + 1) / 2, y: (1 - e.dot(u) / z / ty) / 2, z};
}
test('set cameras frame the rope ends and the people they are for', () => {
  const inFrame = (c, p, pad = .02) => { const s = project(c, p); return s.z > 0 && s.x > pad && s.x < 1 - pad && s.y > pad && s.y < 1 - pad; };
  assert.ok(inFrame(SETCAMS.RS, [0, 13.85, 3.1]) && inFrame(SETCAMS.RS, [0, 19.95, 4.4]), 'RS: both cleats of a rope at a = 0');
  assert.ok(inFrame(SETCAMS.RD, [-1.4, 13.85, 3.1]) && inFrame(SETCAMS.RD, [-1.4, 19.95, 2.6]), 'RD: both cleats at a = -1.4');
  assert.ok(inFrame(SETCAMS.RD, [-3.4, 11.4, 2.5]) && inFrame(SETCAMS.RD, [1.6, 22.6, 4.2]), 'RD: the hero at the rail and the sister on her ship');
  assert.ok(inFrame(SETCAMS.LO, [-1.4, 11, 4.6]) && inFrame(SETCAMS.LO, [1.8, 11, 4.6]), 'LO: two crew at the rail');
  assert.ok(inFrame(SETCAMS.LA, [-4.6, 12.1, 4.6]) && inFrame(SETCAMS.LA, [-0.6, 12.1, 4.6]), 'LA: crew along the rail');
  assert.ok(inFrame(SETCAMS.NETS, [-1.3, 10.5, 3]) && inFrame(SETCAMS.NETS, [1.5, 10.6, 3]), 'NETS: both kids');
  assert.ok(inFrame(SETCAMS.KC, [-3.3, 9.5, 5]) && inFrame(SETCAMS.KC, [3.3, 9.5, 0.5]), 'KC: the row of four');
  assert.ok(inFrame(SETCAMS.SOUP, [0, 10.5, 3.2]) && inFrame(SETCAMS.SOUP, [0.8, 9, 4.6]), 'SOUP: the pot and the hero');
});
