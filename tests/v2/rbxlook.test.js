// SHIP-2 rbxlook: pure maths of parts/rbxlook.js + the preset data
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {atmosphereFog, postOptions, lanternPool, sway, catenary, rbxMaterialClass} from '../../parts/rbxlook.js';
const P = JSON.parse(readFileSync(new URL('../../data/rbxlook.json', import.meta.url)));
for (const k of ['dusk', 'night', 'morning']) { const L = P[k]; assert.ok(L.atmosphere.density > 0 && L.bloom.intensity > 0 && L.colorCorrection.tint.length === 3, k); }
const fog = {color: '#b9a194', near: 170, far: 820}, f = atmosphereFog(fog, P.dusk.atmosphere);
assert.ok(f.far < fog.far && f.near < fog.near && f.color !== fog.color);   // denser air = nearer fog
assert.ok(postOptions(P.dusk, [.5, .8]).rays.intensity > 0 && postOptions(P.night, [.5, .8]).rays === null && postOptions(P.dusk).rays === null);
assert.ok(lanternPool('high', 'night').a > lanternPool('high', 'dusk').a);
assert.deepEqual(sway(3.2, 4), sway(3.2, 4));   // stateless
assert.ok(Math.abs(sway(7, 2).roll) < .02);
assert.deepEqual(catenary([0, 5, 0], [10, 5, 0], 2, 0), [0, 5, 0]); assert.equal(catenary([0, 5, 0], [10, 5, 0], 2, .5)[1], 3);
assert.equal(rbxMaterialClass(1312), 'canvas'); assert.equal(rbxMaterialClass(256), null);
console.log('rbxlook PASS');
