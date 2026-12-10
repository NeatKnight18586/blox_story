// tests/v2/hookworld2.test.js — HOOK-WORLD-2 (THE LAST FLOOR, the five scale rules): the pure parts of the aerial haze (engine/aerial.js), the cloud decks
// (parts/cloudvol.js shape 'deck'), the shot kit's look-up anchor framing (engine/shotkit.js framing.lookUp), the town BESIDE the base (parts/townkit.js side)
// and the far horizon (parts/horizon.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {AERIAL, aerialT} from '../../engine/aerial.js';
import {cloudEnvelope, cloudDensity, cloudClearance, deckSlab, deckRadius} from '../../parts/cloudvol.js';
import {lookUpFrame, solveShot, heightFrac} from '../../engine/shotkit.js';
import {project} from '../../engine/cine.js';
import {placeTown, footprint, townClear} from '../../parts/townkit.js';
import {horizonHeight, HORIZON} from '../../parts/horizon.js';

const P = AERIAL.lastfloor;
test('aerial: transmittance falls with distance AND with height; k = 0 is no haze', () => {
  const c = [0, 2, 1500];
  assert.ok(aerialT(c, [0, 2, 0], P) > aerialT(c, [0, 2, -1500], P), 'farther = hazier');
  assert.ok(aerialT(c, [0, 100, 0], P) > aerialT(c, [0, 1100, 0], P), 'the stalk top is hazier than its foot');
  assert.equal(aerialT(c, [0, 1100, 0], P, 0), 1);
  const foot = 1 - aerialT(c, [0, 50, 0], P), top = 1 - aerialT(c, [0, 1150, 0], P), far = 1 - aerialT(c, [0, 300, -9000], P);
  assert.ok(foot > .1 && foot < .35, 'the foot ~20 % haze: ' + foot.toFixed(2)); assert.ok(top > foot + .15, 'the top clearly hazier: ' + top.toFixed(2)); assert.ok(far > .7, 'far hills mostly haze: ' + far.toFixed(2));
});

const D = {shape: 'deck', rIn: 70, a: 760, front: 165, back: 470, H: 36, seed: 3, axis: [0, 1]};
test('decks: a WIDE THIN layer with gaps, longer to the sides and back than to the front, a collar round the stalk', () => {
  const [y0, y1] = deckSlab(D); assert.ok(y1 - y0 < 3.6 * D.H, 'thin: the slab (collar included) is a few deck heights'); assert.ok(deckRadius(D) > 5 * D.rIn, 'wide: several stalk widths');
  const col = (x, z) => { for (let y = y0; y <= y1; y += 3) if (cloudDensity([x, y, z], D) > .05) return 1; return 0; };
  let n = 0, c = 0; for (let x = -450; x < 450; x += 15) for (let z = -100; z < 380; z += 15) { n++; c += col(x, z); }
  assert.ok(c / n > .5 && c / n < .92, 'broken cover in the core (sky between cells): ' + (c / n).toFixed(2));
  assert.equal(col(0, -400), 0, 'the deck does not reach 400 toward the front'); assert.ok([-600, 600].some(x => [0, 60, 120].some(z => col(x, z))), 'it reaches 600 to the side');
  let collar = 0; for (let a = 0; a < 24; a++) { const r = D.rIn * 1.3; for (let y = y0; y <= y1; y += 2) if (cloudEnvelope([Math.cos(a) * r, y, Math.sin(a) * r], D) > .2) { collar++; break; } }
  assert.equal(collar, 24, 'the collar is cloud all round the stalk (the stem tips stay buried)');
  assert.equal(cloudEnvelope([0, 0, 0], D), 0, 'the stalk core is not cloud'); assert.ok(cloudClearance([300, y0 - 20, 0], D) >= 2, 'K-CLOUD: 20 studs under the slab is clear');
});

test('shot kit lookUp: fixed lens, anchor at anchorH / anchorX, the subject foot at subjectX, the horizon at horizonY, the colossus leaves the top', () => {
  const hero = {min: [999, 0, -1], max: [1001, 5.3, 1]}, stalk = {min: [-110, 0, -110], max: [110, 1200, 110]};
  for (const fov of [35, 42, 50]) { const o = {fov, anchorH: .3, anchorX: -.5, subjectX: .04, horizonY: -.42, camH: 2.4}, r = lookUpFrame(hero, stalk, o);
    assert.equal(r.fov, fov); assert.ok(Math.abs(heightFrac(r, hero) - .3) < .01); assert.ok(Math.abs(project(r, [1000, 2.6, 0], 9 / 16).x + .5) < .02);
    assert.ok(Math.abs(project(r, [0, 0, 0], 9 / 16).x - .04) < .03, 'stalk foot x'); assert.ok(Math.abs(project(r, [-1e6, r.position[1], 0], 9 / 16).y + .42) < .01, 'horizon y');
    assert.ok(Math.abs(r.position[1] - 2.4) < 1e-9, 'a low lens'); }
  const S = solveShot({type: 'DRONE_WIDE', subjects: ['stalk'], anchor: 'hero', framing: {fov: 42, anchorH: .3, lookUp: {anchorX: -.5, subjectX: .04, horizonY: -.42, camH: 2.4}}}, [{name: 'hero', kind: 'actor', box: hero}, {name: 'stalk', kind: 'thing', box: stalk}]);
  assert.equal(S.sample(0).fov, 42, 'no fov widening (the old 80° clamp path is not used)'); assert.ok(project(S.sample(0), [0, 1200, 0], 9 / 16).y > 1, 'the top is never shown');
});

test('townkit side: the town stands BESIDE the base (not in front), nothing inside the stalk; default unchanged', () => {
  const m = {half: [158.5, 146], size: [317, 27, 292]}, dir = [1, 0];
  const front = placeTown(m, {stalkR: 171, dir}), beside = placeTown(m, {stalkR: 171, dir, side: 100});
  assert.ok(front.at[0] > 300 && Math.abs(front.at[1]) < 1e-9, 'default: on the camera side (unchanged)');
  assert.ok(Math.max(...footprint(m, beside).map(c => c[0])) < 171, 'side 100: no corner is between the stalk and the camera');
  assert.ok(townClear(m, beside) >= 171, 'no house inside the stalk');
});

test('horizon: flat (under the meadow) inside r0, rolling hills beyond, a far ridge', () => {
  assert.ok(horizonHeight(1000, 0) < 0); assert.ok(horizonHeight(HORIZON.r0 - 10, 500) < 0);
  let mx = 0; for (let a = 0; a < 6.28; a += .1) mx = Math.max(mx, horizonHeight(Math.cos(a) * 11500, Math.sin(a) * 11500)); assert.ok(mx > 300, 'a far ridge: ' + mx.toFixed(0));
});
