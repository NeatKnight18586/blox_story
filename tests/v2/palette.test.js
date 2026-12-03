// S2 CAMERA (owner 2026-12-03): the shot palette (engine/camtpl.js) solves every pose from positions and lands inside its bands;
// crowd mode packs a background crowd at a 0.3-stud gap with no intersection; the blob + face-cut + hold judges; look5's default grade.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {solvePalette, paletteMeasure, paletteJudge, whipPose, dronePassPose, throughPose, aboveHorizon, PALETTE, PALETTE_KINDS, KINDS} from '../../engine/camtpl.js';
import {crowdRows, minGap, CROWD_MODE} from '../../engine/crowd5.js';
import {blobShare, faceCut, BLOB} from '../../scripts/v2/blob5.js';
import {holdJudge, surfaceJudge} from '../../scripts/v2/framecheck5.js';
import {LOOK5} from '../../engine/look5.js';

// a hero 5.2 studs tall at (-2, 0, 24.5) turned 35°, the Hall box beyond, the fountain in between
const yaw = 35 * Math.PI / 180, foot = [-2, 0, 24.5], eyes = [-2, 4.55, 24.5];
const subject = {foot, top: [-2, 5.2, 24.5], chin: [-2, 4.0, 24.5], eyes, face: [Math.sin(yaw), Math.cos(yaw)], headW: 1.52, H: 5.2};
const hall = {min: [-21, 0, -58.6], max: [21, 38.1, -35]}, fountain = {min: [-6.5, 0, -12.5], max: [6.5, 4.2, 0.5]};
const crowd = []; for (let x = -22; x <= 22; x += 2.2) for (let z = -38; z <= 20; z += 1.6) crowd.push([x, 4.6, z]);
const layers = [{name: 'crowd', p: [-2, 4.6, 14]}, {name: 'hall', p: [0, 15, -35]}, {name: 'hallTop', p: [0, 38, -46]}];

test('palette kinds are additive: the old template kinds are unchanged', () => {
  assert.deepEqual(KINDS, ['establish', 'wide', 'ms', 'mcu', 'cu', 'ecu', 'ots', 'two', 'insert', 'beastHero', 'beastFace']);
  assert.deepEqual(PALETTE_KINDS, ['volzeCU', 'ecu', 'highDrone', 'topDown', 'dronePass', 'throughObject', 'superWide', 'whip']);
});
test('volzeCU: face 30–40 %, eyes on the third, centred, 3/4 turn, ≥ 2 layers behind, shallow DOF', () => {
  const P = solvePalette('volzeCU', {subject, layers});
  assert.deepEqual(P.fails, []); const m = P.measure;
  assert.ok(m.face >= .30 && m.face <= .40, 'face ' + m.face); assert.ok(Math.abs(m.eyeY - 1 / 3) <= .03); assert.ok(Math.abs(m.faceX - .5) <= .10);
  assert.ok(m.turn >= 25 && m.turn <= 50, 'turn ' + m.turn); assert.ok(m.layers >= 2); assert.ok(P.dof >= .5); assert.ok(m.headInside);
});
test('volzeCU kit framing (R2a): the whole hat + propeller in frame, the world at both sides, torso <= 30 %, no eye-line rule', () => {
  // a head kit box wider than the head: brim radius 1.15, propeller top 2.6 above the chin line (extreme points of a bucket hat + stem)
  const kit = []; for (let a = 0; a < 360; a += 30) { const r = a * Math.PI / 180; kit.push([-2 + Math.cos(r) * 1.15, 5.3, 24.5 + Math.sin(r) * 1.15], [-2 + Math.cos(r) * .9, 5.9, 24.5 + Math.sin(r) * .9]); } kit.push([-2, 6.6, 24.5]);
  const P = solvePalette('volzeCU', {subject: {...subject, kit}, layers}), m = P.measure;
  assert.deepEqual(P.fails, []); assert.ok(m.kit.ok && m.kit.x0 >= .02 && m.kit.x1 <= .98 && m.kit.y0 >= .03, JSON.stringify(m.kit)); assert.ok(m.torso <= .30 + 1e-6, 'torso ' + m.torso); assert.ok(m.face >= .24 && m.face <= .32, 'face ' + m.face);
  assert.ok(paletteJudge('volzeCU', {...m, kit: {...m.kit, x0: -.05}}).some(f => f.startsWith('hat + propeller')), 'a cut hat fails');
});
test('superWide: sky ≤ 30 %, hero whole in the bottom third, the Hall whole above, ≥ 350 people in frame', () => {
  const P = solvePalette('superWide', {subject, anchor: hall, crowd}, {minCrowd: 350}), m = P.measure;
  assert.deepEqual(P.fails, []); assert.ok(m.sky <= .30); assert.ok(m.body.y0 >= 2 / 3 && m.body.y1 <= .97 && m.body.x0 >= .05 && m.body.x1 <= .95); assert.ok(m.anchor.y0 >= .02 && m.anchor.y1 <= m.body.y0);
  assert.ok(m.crowdInFrame >= 350, 'crowd ' + m.crowdInFrame);
});
test('highDrone: 55–70° down, the anchor in the upper third, the hero readable', () => {
  const P = solvePalette('highDrone', {subject, anchor: fountain}), m = P.measure;
  assert.deepEqual(P.fails, []); assert.ok(-m.pitch >= 55 && -m.pitch <= 70); assert.ok(m.anchorY <= 1 / 3); assert.ok(m.bodyInside && m.body.y1 - m.body.y0 >= .035);
});
test('ecu fills ≥ 60 %; topDown is 90° with the pattern inside', () => {
  const E = solvePalette('ecu', {subject, target: [[-2.5, 4.4, 24.5], [-1.5, 4.7, 24.5]]}); assert.deepEqual(E.fails, []); assert.ok(E.measure.fill >= .6);
  const T = solvePalette('topDown', {pattern: {centre: [0, 0, -6], r: 12}}); assert.deepEqual(T.fails, []); assert.ok(-T.measure.pitch >= 89.5);
});
test('judges catch the bad poses', () => {
  const far = paletteMeasure('volzeCU', {position: [-2, 4.5, 40], target: eyes, fov: 40}, {subject, layers});
  assert.ok(paletteJudge('volzeCU', far).some(f => f.startsWith('face'))); assert.ok(paletteJudge('whip', {}, {dur: .6}).length === 1); assert.deepEqual(paletteJudge('whip', {}, {dur: .32}), []);
  assert.ok(aboveHorizon(0, 60) === .5 && aboveHorizon(-30, 60) === 0);
});
test('moves: whip ends on its poses with blur, dronePass clears the roofs, throughObject needs a gap', () => {
  const A = {position: [0, 5, 10], target: [0, 5, 0], fov: 60}, B = {position: [5, 4, 2], target: [-5, 4, 2], fov: 40};
  const w0 = whipPose(A, B, 0), w1 = whipPose(A, B, 1); assert.deepEqual(w0.position, A.position); assert.ok(Math.hypot(...w1.position.map((v, i) => v - B.position[i])) < 1e-9 && w1.blur);
  const d = dronePassPose([0, 0, 30], [0, 0, -30], [{min: [-5, 0, -5], max: [5, 16, 5]}], .5); assert.ok(d.position[1] >= 16 + PALETTE.dronePass.clear);
  assert.equal(throughPose([0, 3, 0], [.8, 3, 0], [0, 3, -10], .5), null); assert.ok(throughPose([-1, 3, 0], [1, 3, 0], [0, 3, -10], .5).gap === 2);
});
test('crowd mode: shoulder to shoulder at a 0.3-stud gap, never an intersection; staged keeps 1.2', () => {
  assert.equal(CROWD_MODE.staged.gap, 1.2); assert.equal(CROWD_MODE.crowd.gap, .3);
  const c = crowdRows({mode: 'crowd', rect: {x0: -24.6, x1: 24.6, z0: -40, z1: 22.6}, face: [0, -50], seed: 5, avoid: [{at: [0, -6], r: 7.4}]});
  const g = minGap(c); assert.ok(g >= .3 - 1e-9 && g > 0, 'gap ' + g); assert.ok(c.length >= 350, 'n ' + c.length);
  const s = crowdRows({rect: {x0: -22, x1: 22, z0: -34, z1: 21.5}, face: [0, -50], seed: 5, avoid: [{at: [0, -6], r: 8}]}); assert.ok(minGap(s) >= 1.2 - 1e-9);
});
test('blob gate: a flat single-colour patch > 15 % fails, texture passes, open blue sky is reported apart', () => {
  const w = 270, h = 480, img = f => { const a = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y), i = 4 * (y * w + x); a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; a[i + 3] = 255; } return a; };
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const noisy = img(() => { const v = 60 + rnd() * 140; return [v, v * .9, v * .8]; });
  assert.ok(blobShare(noisy, w, h).ok);
  const flat = img((x, y) => x > 40 && x < 230 && y > 100 && y < 300 ? [220, 190, 60] : (v => [v, v, v])(60 + rnd() * 140));
  const b = blobShare(flat, w, h); assert.ok(!b.ok && b.share > BLOB.max, 'share ' + b.share);
  const sky = img((x, y) => y < 150 ? [110, 160, 225] : (v => [v, v, v])(60 + rnd() * 140)); const k = blobShare(sky, w, h); assert.ok(k.ok && k.sky > .25);
});
test('face cut + hold judges', () => {
  assert.equal(faceCut({x0: .2, x1: .5, y0: .1, y1: .3}), false); assert.equal(faceCut({x0: -.1, x1: .2, y0: .1, y1: .3}), true); assert.equal(faceCut({x0: 1.2, x1: 1.5, y0: .1, y1: .3}), false);
  const still = Array.from({length: 61}, (_, n) => ({t: n / 60, dist: 10, position: [0, 0, 0]})), moving = still.map((f, n) => ({...f, position: [n * .01, 0, 0]}));
  assert.equal(holdJudge(still, 60).ok, false); assert.equal(holdJudge(moving, 60).ok, true);
});
test("look5's default grade is the gentle AgX curve; punchy stays opt-in", () => {
  assert.deepEqual(LOOK5.agxLook, {gain: 1.04, power: 1.25, sat: 1.0}); assert.equal(LOOK5.agxPunchy, 'punchy');
});

test('S2b: the blob gate judges the WORLD only (actor mask); character surface is judged', () => {
  const w = 270, h = 480, a = new Uint8ClampedArray(w * h * 4), mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = 4 * (y * w + x), flat = x > 40 && x < 230 && y > 100 && y < 300; const v = flat ? 0 : 60 + ((x * 7 + y * 13) % 120); a[i] = flat ? 220 : v; a[i + 1] = flat ? 190 : v; a[i + 2] = flat ? 60 : v; a[i + 3] = 255; if (flat) mask[y * w + x] = 1; }
  assert.ok(!blobShare(a, w, h).ok, 'a flat patch is a blob'); const m = blobShare(a, w, h, undefined, mask); assert.ok(m.ok && m.share < .15, 'an ACTOR-covered flat patch is not judged: ' + m.share);
  assert.deepEqual(surfaceJudge({materials: 3, meshes: 3, bad: []}), []); assert.equal(surfaceJudge({materials: 3, meshes: 3, bad: [{mesh: 'torso', material: 'fabric:wool', fails: ['maps: map, normalMap']}]}).length, 1); assert.equal(surfaceJudge(undefined).length, 1);
});
test('S2b: look5 characters = solid plastic constants (roughness .55–.60, specular ≤ .3, no clearcoat, bevel .08, crowd sat .35–.70)', () => {
  assert.deepEqual(LOOK5.plastic.roughnessRange, [.55, .60]); assert.ok(LOOK5.plastic.roughness >= .55 && LOOK5.plastic.roughness <= .60); assert.equal(LOOK5.plastic.clearcoat, 0); assert.equal(LOOK5.bevel, .08); assert.deepEqual(LOOK5.crowdSatRange, [.35, .70]);
});
