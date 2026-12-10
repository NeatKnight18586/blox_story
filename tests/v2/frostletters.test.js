// tests/v2/frostletters.test.js — B3 FROST LETTERS pure timeline (parts/frostletters.js frostCall / frostPath / debrisAt; three in node, no DOM).
import test from 'node:test';
import assert from 'node:assert/strict';
import {frostCall, frostPath, debrisAt, faceAngle, blockScale} from '../../parts/frostletters.js';
import D from '../../parts/frostletters.json' with {type: 'json'};
const geo = {from: [-220, 155, 110], to: [14, 3, -33], right: [.8, 0, -.6], up: [0, 1, 0], offsets: [-6, -2, 2, 6], cap: 4.2, hero: [6, 0, -35]};
test('MILO hit: spill stagger, strike over 0.1 s, spill+flight+hit <= 1.3 s, 3 block frames after the impact frame', () => {
  const ev = frostCall({word: 'MILO', to: 'kid1', at: .2, mode: 'hit'}, D);
  assert.deepEqual(ev.letters.map(l => +l.start.toFixed(3)), [.2, .26, .32, .38]);
  assert.ok(Math.abs(ev.strike[1] - ev.strike[0] - D.motion.hitSpread) < 1e-9);
  assert.ok(ev.total <= 1.3, 'total ' + ev.total);
  assert.deepEqual(ev.blockFrames, [ev.impactFrame + 1, ev.impactFrame + 2, ev.impactFrame + 3]);
  assert.equal(blockScale(ev, ev.impactFrame, D), null); assert.equal(blockScale(ev, ev.impactFrame + 3, D), 1);
});
test('flight keeps order + spacing (before the hit phase), letters face the camera within 25°, pure in t', () => {
  const ev = frostCall({word: 'MILO', to: 'kid1', at: 0, mode: 'hit'}, D);
  for (let t = ev.fly[0] + D.motion.pop + .01; t < ev.fly[0] + .7 * D.motion.flight; t += .05) {
    const P = [0, 1, 2, 3].map(i => frostPath(ev, geo, i, t, D)), gap = (a, b) => Math.hypot(...a.pos.map((v, k) => v - b.pos[k]));
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(gap(P[i], P[i + 1]) - (geo.offsets[i + 1] - geo.offsets[i])) < 1e-6);
    for (const p of P) assert.ok(faceAngle(p.tumble) <= D.motion.faceMax);
    assert.deepEqual(frostPath(ev, geo, 2, t, D), frostPath(ev, geo, 2, t, D));
  }
});
test('NOBODY crumble: cracks at 65 % of the path, debris never lands on the hero', () => {
  const ev = frostCall({word: 'NOBODY', to: 'hero', at: 0, mode: 'crumble'}, D), g = {...geo, offsets: [-10, -6, -2, 2, 6, 10]};
  const L = ev.letters[0], p = frostPath(ev, g, 0, L.crack + 1e-6, D); assert.ok(Math.abs(p.u - D.motion.crumble.at) < 1e-4);
  assert.equal(frostPath(ev, g, 0, L.break + .01, D).on, false);
  const tEnd = L.break + D.motion.crumble.fall;
  for (let i = 0; i < 6; i++) for (let k = 0; k < 12; k++) { const d = debrisAt(ev, g, i, k, tEnd, D); if (d) assert.ok(Math.hypot(d.pos[0] - g.hero[0], d.pos[2] - g.hero[2]) >= D.motion.crumble.ring[0] - 1e-6); }
});
