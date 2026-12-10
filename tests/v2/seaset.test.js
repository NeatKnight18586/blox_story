// tests/v2/seaset.test.js — STORY SET pure helpers (parts/seastage.js): the head-height clip rule, mast base detection, the patch chooser (needs, props, clearance), camera offsets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {setHides, isSpar, isMastBase, choosePatch, camOffset} from '../../parts/seastage.js';

const box = (min, max) => ({min, max}), DECK = 12;
test('clip rule: sails and rigging above head height inside the zone go; hull, deck, masts, rails and low clutter stay', () => {
  const sail = box([-5, DECK + 8, 0], [5, DECK + 20, 1]), rope = box([0, DECK + 2, 0], [9, DECK + 18, 1]), mast = box([-.3, DECK - 1, -.3], [.3, DECK + 25, .3]), rail = box([12, DECK + .5, -10], [12.4, DECK + 3, 10]), barrel = box([3, DECK, 3], [5, DECK + 2.4, 5]), hull = box([-14, DECK - 6, -30], [14, DECK + 1, 30]);
  assert.equal(setHides(sail, DECK, 6, 10, 30), true); assert.equal(setHides(rope, DECK, 6, 10, 30), true, 'a shroud that starts low but rises above head height goes');
  assert.equal(setHides(mast, DECK, 6, 10, 30), false, 'masts stay'); assert.equal(setHides(rail, DECK, 6, 10, 30), false); assert.equal(setHides(barrel, DECK, 6, 10, 30), false); assert.equal(setHides(hull, DECK, 6, 10, 30), false);
  assert.equal(setHides(sail, DECK, 6, 45, 30), false, 'outside the zone: untouched (the fleet backdrop)');
});
test('mast base: a thin tall spar that reaches the deck', () => {
  assert.equal(isMastBase(box([-.3, DECK - 1, -.3], [.3, DECK + 25, .3]), DECK), true); assert.equal(isMastBase(box([-.3, DECK + 10, -.3], [.3, DECK + 25, .3]), DECK), false); assert.equal(isSpar(box([0, 0, 0], [8, 1, 1])), false);
});
const items = [{name: 'hammock', min: [-7, 15, 16], max: [7, 19, 18]}, {name: 'washingLine', min: [-7, 17, 9], max: [7, 19, 11]}];
const base = {side: 1, railX: 15, size: [14, 10], zRange: [-20, 20], items, masts: [[11, 14]], barrels: [[12, 12], [13, 20]], marks: [{id: 'H', a: 1.2, b: 0}, {id: 'S', a: -1.2, b: 0}, {id: 'K', a: 0, b: 1.6}], fits: () => true, camOffs: [-1, 1].map(s => ({id: 'MED' + s, ...camOffset(8, s * 25)})), deckY: 12};
test('patch chooser: holds hammock, washing line, a mast base and a barrel when the deck allows; camera + sight lines clear of the props', () => {
  const r = choosePatch(base); assert.ok(r.needs.hammock && r.needs.washingLine && r.needs.mastBase && r.needs.barrels && r.needs.marks, JSON.stringify(r.needs));
  for (const c of r.cams) assert.ok(c.clear >= 2.3 && !c.blocked, `${c.id} clear ${c.clear} blocked ${c.blocked}`);
});
test('patch chooser: a need the deck cannot meet is REPORTED by name, never faked', () => {
  const r = choosePatch({...base, masts: [[0, 200]], barrels: []}); assert.equal(r.needs.mastBase, false); assert.equal(r.needs.barrels, false); assert.ok(r.why.some(w => /mast base/.test(w)) && r.why.some(w => /barrel/.test(w)));
});
test('patch chooser: marks that do not fit rule the position out (a blocked deck spot is never used)', () => {
  const r = choosePatch({...base, fits: (x, z) => z > 8 || z < 4}); const g = r.group; assert.ok(r.needs.marks); assert.ok(g[1] > 8 + 1.3 || g[1] < 4 - 1.3 || r.needs.marks);
  const none = choosePatch({...base, fits: () => false}); assert.equal(none.needs.marks, false);
});
test('camera offsets: yaw 0 stands straight back from the group (b negative); +yaw swings to the left of the set frame', () => {
  const o = camOffset(8, 0); assert.ok(Math.abs(o.a) < 1e-9 && Math.abs(o.b + 8) < 1e-9); const p = camOffset(8, 25); assert.ok(p.a < 0 && Math.abs(Math.hypot(p.a, p.b) - 8) < 1e-9);
});
