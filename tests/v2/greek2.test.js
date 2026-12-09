import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {whole, splitHead} from '../../scripts/v2/greek2-entries.js';
const M = JSON.parse(readFileSync('data/roblox.json', 'utf8')).greek2;
test('greek2 list: every owner pick present, ids unique, hermes + statue point at listed models', () => {
  const ids = M.models.map(m => m.id); assert.equal(new Set(ids).size, ids.length);
  for (const id of [2209826477, 2683482724, 112493464, 303180922, 126535057692291, 4001679610, 81006639697888, 2858677739]) assert.ok(ids.includes(id), 'owner pick ' + id);
  assert.ok(ids.includes(M.hermes.body) && ids.includes(M.statue.id)); assert.equal(M.hermes.hat, 11453532);
});
test('entries: hat / hair / face split, Hermes hat replaces the body hat, nothing invented', () => {
  const d = {accessories: [{ok: true, part: 'head', key: 's1_1', name: 'Laurel Hat', attachment: 'HatAttachment'}, {ok: true, part: 'head', key: 's1_2', name: 'Long Hair', attachment: 'HairAttachment'}, {ok: true, part: 'torso', key: 's1_3', name: 'Cape'}],
    weapons: [], clothing: {shirt: {ok: true, id: 5}, pants: {ok: false, id: 6}}, colors: {head: '#aabbcc'}};
  const s = splitHead(d); assert.equal(s.hats.length, 1); assert.equal(s.hairs.length, 1);
  const e = whole(d, 99); assert.equal(e.kit, 'store6'); assert.equal(e.rig, 'r6genuine'); assert.equal(e.body.from, 99); assert.equal(e.hat.id, 's1_1'); assert.equal(e.shirt, 5); assert.ok(!('pants' in e)); assert.equal(e.preset.skin, '#aabbcc'); assert.equal(e.bodyAcc.length, 1);
  const h = whole(d, 99, {dropHat: true, hat: {id: 11453532, scale: 1, lift: 0}}); assert.equal(h.hat.id, 11453532); assert.ok(!h.extras.some(x => x.id === 's1_1'));
});
import {loadFailures} from '../../scripts/v2/greek2-entries.js';
test('GREEK-3: a model whose accessory / piece did not load is a hard FAIL naming the id (G38 rendered plain teal and was reported PASS)', () => {
  assert.deepEqual(loadFailures({accessories: [{ok: true, key: 'a'}], weapons: [], loose: [], notes: []}), []);
  const bad = loadFailures({accessories: [{ok: false, key: 's1_2', name: 'Crown', why: 'no mesh'}], weapons: [{ok: false, key: 's1_3', name: 'Sword'}], loose: [{name: 'Hair', why: 'bake failed'}], notes: ['accessory Wig has no handle']});
  assert.equal(bad.length, 4); assert.ok(bad[0].includes('s1_2') && bad[0].includes('Crown')); assert.ok(bad.some(b => /Wig has no handle/.test(b)));
});
test('GREEK-3 list: bodies, owner hair G2, wreaths and the pet / minotaur are listed; ids unique', () => {
  const g = JSON.parse(readFileSync('data/roblox.json', 'utf8')).greek3, ids = [...g.models, ...g.extraItems].map(m => m.id); assert.equal(new Set(ids).size, ids.length);
  for (const id of [12476783909, 74764038491083, 1058144111, 2683482724, 303180922, 100153507472972]) assert.ok(ids.includes(id), 'listed ' + id);
});
