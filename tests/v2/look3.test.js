// LOOK V3 (owner 2026-12-02): pure pieces — flicker / fireOut / practicals / DOF by size / adaptive blur count / natural palette / classic faces / fx3.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {flicker, fireOutAt, practicalsAt, dofAtStops, dofOfSize, cocAt, fadeAt, V3} from '../../engine/lookv3.js';
import {blurCount, blurSubframes, FLIGHT} from '../../engine/flight.js';
import {natColor} from '../../parts/city/kit/mats.js';
import {FACES_CLASSIC, CLASSIC_KEYS, CLASSIC_OF, FACES6, setFaceSet6, faceItems6} from '../../avatar-style/faces6.js';
import {emberAt, flameCardAt, fx3Practicals, CAMPFIRE} from '../../engine/fx3.js';
import * as T from 'three';

test('flicker is seeded, seek-safe and bounded', () => {
  for (let i = 0; i < 400; i++) { const t = i * .0371, f = flicker(t, 3); assert.ok(f > .6 && f < 1.25, `flicker ${f}`); assert.equal(f, flicker(t, 3)); }
  assert.notEqual(flicker(1.234, 1), flicker(1.234, 2));
});
test('fireOut: flame 1 → 0 over .6 s, smoke rises then fades', () => {
  const o = {at: 2, dur: .6};
  assert.deepEqual(fireOutAt(1.9, o), {k: 1, smoke: 0}); assert.ok(fireOutAt(2.3, o).k > .3 && fireOutAt(2.3, o).k < .7); assert.equal(fireOutAt(2.6, o).k, 0);
  assert.ok(fireOutAt(2.45, o).smoke > .8); assert.ok(fireOutAt(5, o).smoke < .01);
});
test('practicals: rain dims the fire, fireOut kills its light', () => {
  const L = fx3Practicals([{kind: 'campfire', at: [0, 0, 0], seed: 1, out: {at: 3}}]);
  const dry = practicalsAt(L, 1, {}), wet = practicalsAt(L, 1, {rain: 1, fireDim: .35});
  assert.ok(Math.abs(wet[0].color[0] / dry[0].color[0] - .65) < 1e-9); assert.equal(practicalsAt(L, 3.7, {}).length, 0);
  assert.equal(L[0].light.range, CAMPFIRE.light.range); assert.ok(L[0].light.range >= 8);   // lights faces within ~8 studs
});
test('DOF by shot size: close sizes blur, two / ots light, wides crisp', () => {
  assert.ok(dofOfSize('cu') > dofOfSize('two')); assert.ok(dofOfSize('two') > 0); assert.equal(dofOfSize('wide'), 0); assert.equal(dofOfSize('establish'), 0);
  const stops = [{type: 'establish', t: .6}, {t: 2, tpl: 'cu'}, {t: 3, tpl: 'two'}];
  assert.equal(dofAtStops(stops, .3), 0); assert.equal(dofAtStops(stops, 2.0), dofOfSize('cu')); assert.equal(dofAtStops(stops, 5), dofOfSize('two'));
  assert.equal(cocAt(8, 8, 1), 0); assert.ok(cocAt(40, 8, 1) <= V3.dof.maxCoC + 1e-12); assert.ok(cocAt(40, 8, 1) > cocAt(12, 8, 1));
  assert.equal(fadeAt(0, null), 1);
});
test('adaptive blur: slow pass-bys get 3 sub-frames, whips keep 8', () => {
  assert.equal(blurCount(.002, 1080), FLIGHT.blur.min); assert.equal(blurCount(.08, 1080), 8); assert.equal(blurCount(.02, 1080), 6);
  assert.equal(blurSubframes(3).length, 3); assert.ok(Math.abs(blurSubframes(3).reduce((a, b) => a + b, 0)) < 1e-12);
});
test('natural palette: candy pastels lose saturation and warm up; landmarks keep their hue', () => {
  const hsl = h => { const o = {}; new T.Color(h).getHSL(o); return o; };
  const mint = natColor('#a8e6cf'), keep = natColor('#55b4ee', true);
  assert.ok(hsl(mint).s < hsl('#a8e6cf').s * .6); assert.ok(Math.abs(hsl(keep).h - hsl('#55b4ee').h) < .01);
  assert.equal(natColor('#ffffff'), '#e6dccb');
});
test('classic faces: 8 keys, same names as v6, every v6 face maps 1:1', () => {
  assert.equal(CLASSIC_KEYS.length, 8);
  for (const k of CLASSIC_KEYS) if (k !== 'deadpan') assert.ok(FACES6[k], k);
  setFaceSet6('classic');
  for (const k of Object.keys(FACES6)) { const c = CLASSIC_KEYS.includes(k) ? k : CLASSIC_OF[k]; assert.ok(FACES_CLASSIC[c], k); assert.ok(faceItems6(k).every(i => i.kind !== 'fill'), k + ' has fills'); }
  setFaceSet6('v6'); assert.ok(faceItems6('grin').some(i => i.kind === 'fill'));
});
test('fx3 embers and flames are pure in t', () => {
  assert.deepEqual(emberAt(1.5, 3, 7), emberAt(1.5, 3, 7)); assert.deepEqual(flameCardAt(2.2, 1, 3), flameCardAt(2.2, 1, 3));
  for (let i = 0; i < 44; i++) { const e = emberAt(.77, i, 3); assert.ok(e.a >= 0 && e.a <= 1); }
  assert.ok(flameCardAt(1, 0, 3, 0).h === 0);
});
