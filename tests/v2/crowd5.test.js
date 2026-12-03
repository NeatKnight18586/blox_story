// S1b crowd kit (engine/crowd5.js, owner review 2026-12-03): formation with a reason, ≥ 1.2-stud gaps, assembled members,
// outfit / hair variety, muted clothes.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crowdRows, footGap, minGap, memberJoints, CALM, OUTFITS, HAIR_STYLES, SHIRT_FABRICS, PANT_FABRICS} from '../../engine/crowd5.js';
import {hexToHsl, CROWD_POSES} from '../../engine/look5.js';

const RECT = {x0: -22, x1: 22, z0: -34, z1: 21.5}, FACE = [0, -50];
const crowd = crowdRows({rect: RECT, face: FACE, seed: 5, avoid: [{at: [0, -6], r: 8}], turnBack: {rows: 3, share: .5}, lookBack: [-2.6, 25]});

test('footGap: side by side 5.2 apart = 1.2; overlapping = 0', () => {
  const a = {x: 0, z: 0, yaw: 0, scale: 1}; assert.ok(Math.abs(footGap(a, {...a, x: 5.2}) - 1.2) < 1e-9); assert.equal(footGap(a, {...a, x: 1}), 0);
  assert.ok(Math.abs(footGap(a, {...a, z: 2.2}) - 1.2) < 1e-9);
});
test('rows face the Hall, ≥ 1.2 studs apart, denser at the back, ≥ 100 people, nobody in the fountain', () => {
  assert.ok(crowd.length >= 100, 'n ' + crowd.length); assert.ok(minGap(crowd) >= 1.2 - 1e-9, 'gap ' + minGap(crowd));
  const front = crowd.filter(m => m.z < -20).length / 14, back = crowd.filter(m => m.z > 7.5).length / 14; assert.ok(back > front * 1.1, `density front ${front} back ${back}`);
  for (const m of crowd) assert.ok(Math.hypot(m.x, m.z + 6) >= 8);
  const off = m => Math.abs(((m.yaw - (m.turned ? 0 : Math.PI)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);   // vs facing the Hall (−z) / turned round (+z)
  assert.ok(Math.max(...crowd.map(off)) < .3, 'max yaw off the row axis ' + Math.max(...crowd.map(off)));
  assert.ok(crowd.filter(m => m.turned).length >= 4);
  const rows = Math.max(...crowd.map(m => m.row)); assert.ok(crowd.filter(m => m.turned).every(m => m.row >= rows - 2));
});
test('every member assembled: joints on, no tilt (all poses)', () => {
  for (const pose of Object.keys(CROWD_POSES)) for (const m of crowd.slice(0, 40)) { const j = memberJoints({...m, pose}); assert.ok(j.gap < .01, pose + ' gap ' + j.gap); assert.ok(j.tilt < .01, pose + ' tilt ' + j.tilt); }
});
test('variety: ≥ 8 outfit combos, ≥ 6 hair styles, solid clothes: classic opt-in HSL sat .35–.70 (S2b); calm default (S2c)', () => {
  assert.ok(OUTFITS.length >= 8 && HAIR_STYLES.length >= 6);
  const combos = new Set(crowd.map(m => m.shirtFab + '/' + m.pantFab)); assert.ok(combos.size >= 8, 'combos ' + combos.size);
  assert.ok(new Set(crowd.map(m => m.hairStyle).filter(Boolean)).size >= 6);
  assert.ok(new Set(crowd.map(m => m.shirtFab)).size === SHIRT_FABRICS.length && new Set(crowd.map(m => m.pantFab)).size === PANT_FABRICS.length);
  const classic = crowdRows({rect: RECT, face: FACE, seed: 5, colors: 'classic', avoid: [{at: [0, -6], r: 8}]});
  for (const m of classic) for (const c of [m.shirt, m.pants]) { const sat = hexToHsl(c)[1]; assert.ok(sat >= .349 && sat <= .701, c + ' ' + sat); }
  const outfit = crowdRows({rect: RECT, face: FACE, seed: 5, colors: 'outfit', avoid: [{at: [0, -6], r: 8}]}); for (const m of outfit) for (const c of [m.shirt, m.pants]) assert.ok(hexToHsl(c)[1] <= .4501, c);   // the S1b muted outfits stay opt-in
  assert.equal(outfit.length, crowd.length > 0 ? crowdRows({rect: RECT, face: FACE, seed: 5, avoid: [{at: [0, -6], r: 8}]}).length : 0);   // same layout either way
});

test('S2c calm palette: ≥ 85 % neutrals, ≤ 15 % red / yellow / green accents, no purple / pink / lime, no accent within the hero disc, layout unchanged', () => {
  const R2 = {x0: -24.6, x1: 24.6, z0: -40, z1: 34}, around = [{at: [-2, 24.5], r: 20}], avoid = [{at: [0, -6], r: 7.4}, {at: [-2, 24.5], r: 5}];
  const c = crowdRows({mode: 'crowd', rect: R2, face: [0, -50], seed: 5, avoid, calmAround: around}), plain = crowdRows({mode: 'crowd', rect: R2, face: [0, -50], seed: 5, avoid, colors: 'classic'});
  assert.equal(c.length, plain.length); assert.deepEqual(c.map(m => [m.x, m.z]), plain.map(m => [m.x, m.z]));
  const acc = c.filter(m => m.accent); assert.ok(acc.length / c.length <= .15, 'accents ' + acc.length / c.length); assert.ok(acc.length / c.length >= .05, 'some accents remain');
  assert.equal(c.filter(m => m.accent && Math.hypot(m.x + 2, m.z - 24.5) < 20).length, 0);
  for (const m of c) for (const col of [m.shirt, m.pants]) { const [h, sat] = hexToHsl(col); if (sat > .3) assert.ok(CALM.accents.includes(col) || sat <= .4, col); assert.ok(!(h >= 255 && h <= 345 && sat > .2), 'purple/pink ' + col); }
  assert.ok(c.every(m => !/^#(f5cd30|e3c25a)$/i.test(m.skin)));   // no yellow heads: the hero's head is the yellow
});
