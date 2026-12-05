import assert from 'node:assert/strict';
import {analyse, shortlist} from '../../scripts/v2/kraken-scan.js';
const mk = (name, x = 3, extra = {}) => ({name, pos: [0, 0, 0, x, 1, 1], idx: [0, 1, 0], ...extra});
const octo = {tris: 5000, meshes: [mk('Body', 3), mk('Eye', 1), ...[1, 2, 3, 4, 5, 6].map(i => mk('Tentacle' + i, 6))]};
const blob = {tris: 90000, meshes: [{name: 'Mesh', pos: [0, 0, 0, 5, 5, 5], idx: Array(270000).fill(0)}]};
const a = analyse(octo), b = analyse(blob);
assert.equal(a.separateTentacles, true); assert.equal(a.tentacleParts, 6); assert.equal(a.eye.name, 'Eye'); assert.equal(b.separateTentacles, false); assert.equal(b.oneBlob, true);
assert.ok(a.score > b.score);
assert.equal(analyse({meshes: [mk('Orb', 1, {material: 288})]}).eye.byName, false);   // a neon part counts as a lightable eye, flagged not-by-name
assert.deepEqual(shortlist([{ok: true, score: 1, tris: 1, id: 1}, {ok: false, score: 9, tris: 1, id: 2}, {ok: true, score: 3, tris: 1, id: 3}], 1).map(r => r.id), [3]);
console.log('kraken-scan ok');
