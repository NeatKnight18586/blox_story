// tests/v2/townkit.test.js — the ROOTS TOWN KIT (parts/townkit.js): measure a digested model, place it at the stalk base on the camera side, nothing inside the stalk.
import test from 'node:test';
import assert from 'node:assert/strict';
import {measureTown, placeTown, footprint, townClear} from '../../parts/townkit.js';

const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const part = (pos, size) => ({prim: {shape: 1, size, cf: {rot: I3, pos}}});
// a toy village: a 200 × 1 × 80 baseplate (top at y = 0.5) + three 20-stud houses on it
const town = {meshes: [part([0, 0, 0], [200, 1, 80]), part([-60, 10.5, 0], [20, 20, 20]), part([0, 10.5, 10], [20, 20, 20]), part([60, 10.5, -10], [20, 20, 20])]};

test('measure: bounds, footprint, ground on the baseplate top, baseplate flagged', () => {
  const m = measureTown(town);
  assert.ok(m.ok); assert.deepEqual(m.size.map(v => +v.toFixed(3)), [200, 21, 80]); assert.deepEqual(m.half, [100, 40]);
  assert.ok(Math.abs(m.ground - .5) < 1e-6, 'ground ' + m.ground); assert.equal(m.baseplate, true); assert.equal(m.parts, 4);
  assert.equal(measureTown({meshes: town.meshes.slice(1)}).baseplate, false);
});

test('place: long side faces the camera, near edge = stalk radius + gap, nothing inside the stalk, any camera bearing', () => {
  const m = measureTown(town);
  for (const deg of [0, 35, 90, 170, -120]) {
    const a = deg * Math.PI / 180, dir = [Math.sin(a), Math.cos(a)], P = placeTown(m, {stalkR: 160, dir, gap: 14});
    assert.ok(Math.abs(P.d - (160 + 14 + 40)) < 1e-9); assert.equal(P.widthHalf, 100);
    assert.ok(Math.abs(townClear(m, P) - 174) < 1e-6, `bearing ${deg}: clear ${townClear(m, P)}`);
    const F = footprint(m, P), near = Math.min(...F.map(([x, z]) => x * dir[0] + z * dir[1]));   // the footprint's near-stalk edge along the camera bearing
    assert.ok(Math.abs(near - 174) < 1e-6, `bearing ${deg}: near edge ${near}`);
  }
  const deep = measureTown({meshes: [part([0, 0, 0], [60, 1, 300])]}), P = placeTown(deep, {stalkR: 100, dir: [0, 1]});   // long along z → turned 90°
  assert.equal(P.widthHalf, 150); assert.ok(Math.abs(townClear(deep, P) - 114) < 1e-6);
});
