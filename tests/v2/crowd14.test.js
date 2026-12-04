// R2c D14: the hero stands out (engine/crowd5.js CALM14, crowdRows colors 'calm14')
import test from 'node:test';
import assert from 'node:assert/strict';
import {crowdRows, CALM14, isBlue} from '../../engine/crowd5.js';
import {hexToHsl} from '../../engine/look5.js';

const HERO = [-2, 24.5], RECT = {x0: -24.6, x1: 24.6, z0: -40, z1: 34};
const mk = o => crowdRows({mode: 'crowd', colors: 'calm14', blueAround: [{at: HERO, r: 24}], rect: RECT, face: [0, -50], seed: 5, ...o});
test('D14 tops: light and mid tones only, no navy, no near-black', () => {
  for (const [c] of CALM14.shirts) { const [, , l] = hexToHsl(c); assert.ok(l >= .45, `${c} lightness ${l.toFixed(2)}`); }
  for (const [c] of CALM14.pants) { const [, , l] = hexToHsl(c); assert.ok(l >= .32, `pants ${c} lightness ${l.toFixed(2)}`); }
  for (const bag of [CALM14.shirts, CALM14.pants]) assert.equal(bag.reduce((a, [, w]) => a + w, 0), 100);
});
test('D14 blue family: ≤ 10 % of the tops, none within 24 studs of the hero (3 m + his frame)', () => {
  for (const seed of [5, 11, 23]) { const c = mk({seed}), blue = c.filter(m => isBlue(m.shirt));
    assert.ok(blue.length / c.length <= .10, `blue share ${blue.length / c.length}`);
    assert.equal(blue.filter(m => Math.hypot(m.x - HERO[0], m.z - HERO[1]) < 24).length, 0);
    for (const m of c) { const [, , l] = hexToHsl(m.shirt); assert.ok(l >= .45, 'top lightness ' + m.shirt); } }
});
test('D14 is opt-in and never changes a layout', () => {
  const a = mk({}), b = crowdRows({mode: 'crowd', colors: 'calm', rect: RECT, face: [0, -50], seed: 5});
  assert.equal(a.length, b.length); a.forEach((m, i) => { assert.equal(m.x, b[i].x); assert.equal(m.z, b[i].z); });
});
test('the hero sweater is not in the crowd bag', () => { const [h] = hexToHsl('#8F98BA'); assert.ok(h > 190 && isBlue('#8F98BA')); for (const [c] of CALM14.shirts) assert.ok(!isBlue(c) || c === '#7d9bbd'); });
