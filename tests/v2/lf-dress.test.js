// WORLD DRESSING (THE LAST FLOOR): the pure picks of engine/fixtures/lastfloor/dress.js + the ESTABLISH list on the reel pages. Pure.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pickStalls, photoLean, DRESS} from '../../engine/fixtures/lastfloor/dress.js';
import {PAGES, ESTABLISH, SETUPS} from '../../engine/presets/lastfloor.js';

test('pickStalls: first n digested stall-sized models, in search order, no duplicate names, no brand parts', () => {
  const c = (id, size, o = {}) => ({id, ok: true, size, name: 'n' + id, ...o});
  const rep = {candidates: [c(1, [60, 10, 60]), c(2, [10, 9, 8]), c(3, [12, 10, 9], {ok: false}), c(4, [11, 9, 9], {name: 'n2'}), c(5, [14, 12, 10], {brandy: ['Logo']}), c(6, [16, 11, 12]), c(7, [8, 3, 8]), c(8, [20, 14, 18]), c(9, [9, 9, 9])]};
  assert.deepEqual(pickStalls(rep).map(x => x.id), [2, 6, 8]);
  assert.equal(pickStalls(rep).length, DRESS.stalls.n);
  assert.deepEqual(pickStalls(null), []);
});

test('photoLean rises every year', () => { for (let k = 1; k < 5; k++) assert.ok(photoLean(k) > photoLean(k - 1)); });

test('five ESTABLISH frames, one per place, each on a dressed reel page with its own setup', () => {
  assert.deepEqual(ESTABLISH.map(e => e.id), ['EST_ROOTS', 'EST_STALK', 'EST_TIERS', 'EST_GOLD', 'EST_GIANT']);
  for (const e of ESTABLISH) { assert.ok(PAGES[e.page], e.id); assert.match(PAGES[e.page].page, /dress=1/); assert.equal(SETUPS[e.id]?.loc ?? SETUPS[e.id]?.page ?? e.page, e.page); }
  for (const L of ['lfBase', 'lfHigh', 'lfTiers', 'lfSky']) assert.equal(JSON.parse(readFileSync(`parts/locations/${L}.json`, 'utf8')).page, PAGES[L].page);
});
