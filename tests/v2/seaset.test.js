// tests/v2/seaset.test.js — STORY SET pure helpers (parts/seastage.js): the head-height clip rule, mast base detection, the patch chooser (needs, props, clearance), camera offsets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {setHides, isSpar, isMastBase} from '../../parts/seastage.js';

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
