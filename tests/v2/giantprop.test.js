// look-dev 4: scripts/v2/giantprop-lib.js on two synthetic BOX figures (8-corner point sets per bone): a troll that passes P1–P7, a chibi that fails
import test from 'node:test';
import assert from 'node:assert/strict';
import {summarise, check, boneExtent} from '../../scripts/v2/giantprop-lib.js';
const cube = ([x0, y0, z0], [x1, y1, z1]) => { const o = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) o.push([x, y, z]); return o; };
// a figure from part boxes (x is mirrored for R); head h = head box height; arms hang (rest = arms down here, which the checker allows)
function figure({head, chest, shoulder, hips, upperArm, thigh, shin, hand, foot, hipJ, idleTip}) {
  const byBone = {chest: cube(...chest), shoulderL: cube(...shoulder), shoulderR: cube(...shoulder.map(p => [-p[0], p[1], p[2]])).map(p => p),
    hip: cube(...hips), hipL: cube(...hips), hipR: cube(...hips), upperhandL: cube(...upperArm), leg1L: cube(...thigh), leg2L: cube(...shin), leg2R: cube(...shin), footL: cube(...foot), indexf1L: cube(...hand)};
  const bones = {upperhandL: [upperArm[0][0], upperArm[1][1], 0], armL: [upperArm[0][0], upperArm[0][1], 0], leg1L: [0, thigh[1][1], 0], leg2L: [0, thigh[0][1], 0], footL: [0, shin[0][1], 0],
    indexf1L: [hand[0][0], hand[0][1], 0], hipL: [0, hipJ, 0], hipR: [0, hipJ, 0]};
  bones.armL = [upperArm[0][0], hand[1][1], 0];
  const rest = {byBone, headPts: cube(...head), bones};
  const idle = {byBone: {...byBone, indexf1L: cube([hand[0][0], idleTip, 0], [hand[1][0], idleTip + 1, 1])}};
  return {rest, idle};
}
test('boneExtent: a 1 x 4 x 2 box along y', () => { const e = boneExtent(cube([0, 0, 0], [1, 4, 2]), [0, 1, 0]); assert.equal(e.along, 4); assert.equal(e.wide, 2); assert.equal(e.thick, 1.5); });
test('troll figure (8 heads, sunk head, top-heavy, huge hands + feet) passes P1–P7', () => {
  const f = figure({head: [[-.5, 6.9, 0], [.5, 7.9, 1]], chest: [[-2.2, 4.5, -1.5], [2.2, 7.9, 1.5]], shoulder: [[1.5, 6, -1], [2.2, 7.8, 1]], hips: [[-1.2, 2.6, -1], [1.2, 3.4, 1]],
    upperArm: [[2.2, 5.5, -.8], [3.8, 7.5, .8]], thigh: [[-1, 1.6, -.8], [.8, 2.9, .8]], shin: [[-.8, .3, -.8], [.8, 1.6, .8]], hand: [[2.2, 2.5, -1], [3.9, 4.1, 1]], foot: [[-.9, -.1, -1.2], [.9, .3, 1.5]], hipJ: 2.9, idleTip: .3});
  const r = check(summarise(f.rest, f.idle)); for (const k of ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']) assert.ok(r[k].pass, k + ' ' + JSON.stringify(r[k])); assert.equal(r.passed, 7);
});
test('chibi figure (3 heads, head on top, thin shoulders, little hands) fails P1 P2 P3 P5', () => {
  const f = figure({head: [[-1.1, 3.6, 0], [1.1, 5.4, 1.4]], chest: [[-.9, 2.2, -.5], [.9, 3.6, .5]], shoulder: [[.6, 3, -.4], [1, 3.6, .4]], hips: [[-.9, 1.4, -.6], [.9, 2.2, .6]],
    upperArm: [[1, 2.4, -.3], [1.4, 3.5, .3]], thigh: [[-.3, .8, -.3], [.3, 1.6, .3]], shin: [[-.3, 0, -.3], [.3, .8, .3]], hand: [[1, 1.6, -.2], [1.4, 2.4, .2]], foot: [[-.3, -.1, -.3], [.3, .1, .4]], hipJ: 1.6, idleTip: 1.6});
  const r = check(summarise(f.rest, f.idle)); for (const k of ['P1', 'P2', 'P3', 'P5', 'P6', 'P7']) assert.ok(!r[k].pass, k + ' should fail ' + JSON.stringify(r[k])); assert.ok(r.P1.headsTall < 3.5);
});
