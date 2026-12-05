// SHIP-1b fleet kit (parts/shipkit.js): pure maths on synthetic digested items (no Roblox files: D6)
import test from 'node:test';
import assert from 'node:assert/strict';
import {SHIPKIT, measureShip, scaleFor, r6Fit, hullFrame, applyFrame, splitClusters, pickWhiteSail, archSpiral, fleetRopes, assignModels, neighbourClashes, dressing,
  shipFleet, ropesPerShip, floatCheck, cleanParts, hullOverlaps, clusterDecimate, lodNear, bobAt, itemTris} from '../../parts/shipkit.js';
import {FLEET} from '../../parts/fleet.js';
import {oceanState, floatPose, hullPoint, heightAt} from '../../parts/ocean.js';

const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const box = (size, pos, color = [.4, .3, .2], extra = {}) => ({color, prim: {shape: 1, size, cf: {rot: I3, pos}}, ...extra});
// a toy ship along +x (bow at +x: a long thin bowsprit), deck at y = 6, raised stern deck at the −x end, one mast + a sail
const toyShip = (dx = 0, sail = [.95, .95, .92], parent = 'Ship') => ({meshes: [
  box([40, 6, 12], [dx, 3, 0], [.4, .3, .2], {parent}),          // hull, top at y = 6
  box([8, 3, 12], [dx - 16, 7.5, 0], [.4, .3, .2], {parent}),    // raised stern deck
  box([14, .6, .6], [dx + 26, 7, 0], [.4, .3, .2], {parent}),    // bowsprit
  box([1, 30, 1], [dx, 21, 0], [.3, .2, .1], {parent}),          // mast
  box([.4, 16, 14], [dx + 2, 22, 0], sail, {parent}),            // sail
]});

test('measure: deck height, long axis, bow end, deck length / beam (toy ship)', () => {
  const m = measureShip(toyShip());
  assert.ok(Math.abs(m.deckY - 6) < 1.2, 'deck y ' + m.deckY);
  assert.ok(Math.abs(Math.abs(m.f[0]) - 1) < 1e-3, 'long axis = x');
  assert.equal(Math.sign(m.f[0]), 1, 'bow at +x (bowsprit overhang)');
  assert.ok(m.deck > 30 && m.deck <= 40.5, 'deck length ' + m.deck);
  assert.ok(m.deckB > 10 && m.deckB <= 12.5, 'deck beam ' + m.deckB);
  assert.ok(m.overall.L > 50, 'overall includes the bowsprit');
  // rotated 90°: same numbers, axis z
  const rot = {meshes: toyShip().meshes.map(b => ({...b, prim: {...b.prim, size: [b.prim.size[2], b.prim.size[1], b.prim.size[0]], cf: {rot: I3, pos: [0, b.prim.cf.pos[1], b.prim.cf.pos[0]]}}}))};
  const r = measureShip(rot); assert.ok(Math.abs(Math.abs(r.f[1]) - 1) < 1e-3); assert.equal(Math.sign(r.f[1]), 1); assert.ok(Math.abs(r.deck - m.deck) < .5);
});

test('scale: uniform factor puts the deck at the target, ≥ 15 R6 end to end', () => {
  const m = measureShip(toyShip()), k = scaleFor(m);
  assert.ok(Math.abs(m.deck * k - SHIPKIT.deckTarget) < .05);
  assert.ok(r6Fit(m.deck * k) >= 15 && SHIPKIT.deckTarget >= SHIPKIT.deckMin);
  // hull frame: bow tip lands at +z, the deck at y ≈ freeboard, the scale applies
  const F = hullFrame(m, k), bow = applyFrame(F, [33, 7, 0]), deck = applyFrame(F, [0, m.deckY, 0]);
  assert.ok(bow[2] > 0 && Math.abs(bow[0]) < 1e-6); assert.ok(Math.abs(deck[1] - m.freeboard * k) < .01);
  // a rotation, not a mirror: port (+x local) is to the LEFT of the bow with y up
  const port = applyFrame(F, [0, 6, -5]); assert.ok(port[0] > 0, 'Roblox −z (left of a +x bow) → local +x port');
});

test('453235568 split: two ships side by side, keep the white sails, drop a Pearl-named half', () => {
  const two = {meshes: [...toyShip(0, [.95, .95, .92]).meshes, ...toyShip(0, [.08, .08, .09]).meshes.map(b => ({...b, prim: {...b.prim, cf: {rot: I3, pos: [b.prim.cf.pos[0], b.prim.cf.pos[1], b.prim.cf.pos[2] + 40]}}}))]};
  const S = splitClusters(two); assert.equal(S.clusters.length, 2); assert.equal(S.axis, 'z');
  const P = pickWhiteSail(two); assert.deepEqual(P.keep, [0, 1, 2, 3, 4]);
  const named = {meshes: [...toyShip(0, [.2, .2, .2], 'Ship').meshes, ...toyShip(0, [.9, .9, .9], 'Black Pearl').meshes.map(b => ({...b, prim: {...b.prim, cf: {rot: I3, pos: [b.prim.cf.pos[0], b.prim.cf.pos[1], b.prim.cf.pos[2] + 40]}}}))]};
  assert.deepEqual(pickWhiteSail(named).keep, [0, 1, 2, 3, 4]); assert.match(pickWhiteSail(named).why, /Pearl/);
});

test('fleet: side-by-side spiral, ≥ 3 ropes per ship, no spokes, no roped neighbours share a model', () => {
  const dims = [{L: 96, B: 24}, {L: 90, B: 27}, {L: 84, B: 22}], P = FLEET.spiralShips, F = shipFleet(P, dims);
  assert.equal(F.ships.length, P.n);
  assert.deepEqual(F.clashes, [], 'neighbour-distinct');
  assert.ok(Math.min(...ropesPerShip(F.ships.length, F.ropes)) >= 3, 'ropes per ship');
  assert.ok(F.spokes.radialShare < .25, 'radial share ' + F.spokes.radialShare);
  // even arc gaps ≥ the longest hull; the hull one turn in lies side by side (centre distance ≈ pitch, well under a hull length)
  for (let i = 1; i < F.ships.length; i++) { const a = F.ships[i], b = F.ships[i - 1]; assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > 96 * .97); }
  let minD = 1e9; for (let i = 0; i < F.ships.length; i++) for (let j = i + 1; j < F.ships.length; j++) minD = Math.min(minD, Math.hypot(F.ships[i].at[0] - F.ships[j].at[0], F.ships[i].at[1] - F.ships[j].at[1]));
  assert.ok(minD >= F.pitch * .95, 'no overlaps across a turn: ' + minD.toFixed(1) + ' vs pitch ' + F.pitch);
  const across = F.ropes.filter(r => r.kind === 'across'); assert.ok(across.length > 20);
  // models: all three used, the hero ship index carries the hero model when asked
  assert.equal(new Set(F.models).size, 3);
  const H = shipFleet({...P, heroShip: 12}, dims); assert.equal(H.models[12], 0); assert.deepEqual(H.clashes, []);
});

test('assignModels repairs a triangle-rich rope graph; dressing differs between neighbours and always has a high lantern', () => {
  const n = 30, ropes = []; for (let i = 1; i < n; i++) ropes.push({a: i, b: i - 1}); for (let i = 6; i < n; i++) ropes.push({a: i, b: i - 6});
  const m = assignModels(n, ropes, 3); assert.deepEqual(neighbourClashes(m, ropes), []);
  const d = dressing(n, ropes, 4); for (const r of ropes) assert.notEqual(d[r.a].key, d[r.b].key);
  for (const x of d) assert.ok(x.lanterns.some(l => l.kind !== 'rail'), 'one lantern visible from above');
});

test('LOD: vertex clustering keeps the silhouette bounds and cuts triangles; lodNear picks the nearest', () => {
  // a finely tessellated 10 × 10 grid of quads
  const P = [], idx = [], N = 40; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) P.push(i / N * 10, Math.sin(i / N * 3) , j / N * 10);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
  const D = clusterDecimate(P, idx, 1); assert.ok(D.idx.length / 3 < idx.length / 3 / 8, 'tris ' + D.idx.length / 3);
  const xs = D.keep.map(v => P[v * 3]), zs = D.keep.map(v => P[v * 3 + 2]); assert.ok(Math.min(...xs) < .3 && Math.max(...xs) > 9.7 && Math.min(...zs) < .3 && Math.max(...zs) > 9.7);
  const ships = [{at: [0, 0]}, {at: [100, 0]}, {at: [10, 0]}, {at: [500, 0]}];
  assert.deepEqual([...lodNear(ships, [0, 50, 0], 2)].sort(), [0, 2]);
});

test('bob is pure in t, small and phase-varied', () => {
  assert.deepEqual(bobAt(3, 1.7), bobAt(3, 1.7)); assert.notEqual(bobAt(3, 1.7).heave, bobAt(4, 1.7).heave);
  for (let t = 0; t < 10; t += .37) assert.ok(Math.abs(bobAt(5, t).heave) <= .18 && Math.abs(bobAt(5, t).roll) < .02);
});

test('itemTris: prim boxes = 12 triangles; keep filters meshes', () => {
  const t = itemTris(toyShip()); assert.equal(t.tri.length / 9, 60); assert.equal(itemTris(toyShip(), [0]).tri.length / 9, 12);
});

test('floating: the scaled fleet floats on the calm sea for 20 s (keel under, deck above, bob included)', () => {
  const dims = [{L: 96, B: 24}, {L: 90, B: 27}, {L: 84, B: 22}], F = shipFleet(FLEET.spiralShips, dims);
  const R = floatCheck(oceanState({sea: 'calm'}), F.ships, F.models.map(() => ({L: 78, B: 20, draft: 4, free: 6})), {floatPose, hullPoint, heightAt});
  assert.equal(R.bad, 0, JSON.stringify(R));
});

test('round 2 clean-up: a flat water slab under the hull and small parts touching nothing are dropped; the ship stays', () => {
  const ship = toyShip(), slab = box([120, .4, 60], [0, .5, 0], [.1, .2, .3], {name: 'Water'}), ring1 = box([.8, .8, .3], [10, 30, 15], [.3, .2, .1], {name: 'Block'}), ring2 = box([.8, .8, .3], [14, 26, 18], [.3, .2, .1], {name: 'Block'});
  const item = {meshes: [...ship.meshes, slab, ring1, ring2]}, C = cleanParts(item);
  assert.deepEqual(C.keep, [0, 1, 2, 3, 4]); assert.equal(C.base.length, 1); assert.equal(C.floaters, 2);
  const m = measureShip(item, C.keep); assert.ok(Math.abs(m.deckY - 6) < 1.2 && m.deck > 30 && m.deck <= 40.5, 'deck from the real hull, not the slab');
});

test('round 2 spiral town: 1.5–2 turns, outer radius ≤ 250, beam-to-beam gaps .3–.8 × beam, no hulls touching, ≥ 3 ropes, no clashes', () => {
  const dims = [{L: 108.5, B: 15.8}, {L: 101.4, B: 22.5}, {L: 106.3, B: 15.9}], F = shipFleet(FLEET.spiralTown, dims);
  assert.ok(F.turns >= 1.5 && F.turns <= 2.05, 'turns ' + F.turns); assert.ok(F.rOuter <= 250 && F.rOuter >= 200, 'rOuter ' + F.rOuter);
  assert.ok(F.ships.length >= 30, 'ships ' + F.ships.length); assert.ok(F.gapRatio.min >= .3 && F.gapRatio.max <= .8, JSON.stringify(F.gapRatio));
  assert.deepEqual(hullOverlaps(F.ships, F.dims), []); assert.deepEqual(F.clashes, []); assert.ok(Math.min(...ropesPerShip(F.ships.length, F.ropes)) >= 3);
  assert.equal(F.models[FLEET.spiralTown.heroShip], 0); assert.ok(F.spokes.radialShare < .15);
  const R = floatCheck(oceanState({sea: 'calm'}), F.ships, F.dims.map(() => ({L: 78, B: 16, draft: 4, free: 6})), {floatPose, hullPoint, heightAt}); assert.equal(R.bad, 0);
});

test('SHIP-1c petal town: exact Archimedean stern line, beam to beam 6–8 studs, bows radially outward, ≥ 3 ropes, no clashes, floats', () => {
  const dims = [{L: 108.47, B: 15.81}, {L: 101.4, B: 22.45}, {L: 106.34, B: 15.93}], P = FLEET.spiralPetal, F = shipFleet(P, dims);
  assert.equal(F.ships.length, 45); assert.equal(F.r0, 70); assert.ok(Math.abs(2 * Math.PI * F.b - (108.47 + 40)) < .01, 'arm spacing = longest hull + 40');
  assert.ok(F.gaps.min >= 6 - 1e-6 && F.gaps.max <= 8 + 1e-6, JSON.stringify(F.gaps)); assert.equal(F.overlaps.length, 0); assert.deepEqual(F.clashes, []);
  for (const s of F.ships) { const b = [Math.sin(s.yaw * Math.PI / 180), Math.cos(s.yaw * Math.PI / 180)], o = [s.at[0] / Math.hypot(...s.at), s.at[1] / Math.hypot(...s.at)];
    assert.ok(b[0] * o[0] + b[1] * o[1] > .999, 'bow radially outward'); assert.ok(Math.abs(s.r - (70 + F.b * s.th)) < .02, 'stern on the spiral'); }
  for (let i = 1; i < F.ships.length; i++) assert.notEqual(F.models[i], F.models[i - 1]);
  assert.equal(F.models[P.heroShip], 0); assert.ok(Math.min(...ropesPerShip(45, F.ropes)) >= 3); assert.ok(F.ropes.some(r => r.kind === 'between'));
  const R = floatCheck(oceanState({sea: 'calm'}), F.ships, F.models.map(m => ({L: 78, B: dims[m].B, draft: 4.1, free: 6.2})), {floatPose, hullPoint, heightAt});
  assert.equal(R.bad, 0, JSON.stringify(R));
});

test('SHIP-1c clean-up: a flat slab INSIDE the hull is a deck (kept, reported as inner), only a footprint-wide plate is a base', () => {
  const ship = toyShip(), slab = box([30, .3, 11], [0, 1.5, 0], [.5, .35, .25], {name: 'Smooth Block Model'}), plate = box([120, .4, 60], [0, .5, 0], [.1, .2, .3], {name: 'Plate'});
  const C = cleanParts({meshes: [...ship.meshes, slab, plate]}, null, {wholeBase: true});
  assert.ok(C.keep.includes(ship.meshes.length), 'deck slab kept'); assert.ok(!C.keep.includes(ship.meshes.length + 1), 'plate dropped');
  const D = cleanParts({meshes: [...ship.meshes, slab]}, null, {wholeBase: true}); assert.ok(D.keep.includes(ship.meshes.length)); assert.deepEqual(D.inner, [ship.meshes.length]); assert.equal(D.base.length, 0);
});

test('SHIP-3: distinctColours (roped neighbours never share a sail tint / flag) + the 3 real ship slots', async () => {
  const {distinctColours, SAIL_TINTS, isSailMaterial} = await import('../../parts/shipkit.js');
  const F = shipFleet(FLEET.spiralPetal, [{L: 125, B: 28}, {L: 130, B: 30}, {L: 120, B: 27}]);
  for (const k of [SAIL_TINTS.length, 6]) { const c = distinctColours(F.ships.length, F.ropes, k, 2); assert.equal(c.clashes.length, 0, 'no roped neighbours alike (k ' + k + ')'); assert.ok(new Set(c.col).size >= 4, 'the palette shows: ' + new Set(c.col).size); }
  assert.deepEqual(SHIPKIT.real.map(s => s.slot), ['ship_pinnace', 'ship_dutch_01', 'ship_dutch_02']);
  assert.ok(isSailMaterial('ship_sails_cloth') && !isSailMaterial('hull_wood'));
});
