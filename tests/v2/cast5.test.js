// npm run v2:test — SEA-ROPE cast: the classic clothing template layout (engine/cast5.js templateRects, pure)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TEMPLATE, templateRects, sideOfX} from '../../engine/cast5.js';
import {ROBLOX_ROLES, robloxMapAllowed} from '../../engine/roblox.js';

const inside = ([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= TEMPLATE.w && y + h <= TEMPLATE.h;
const overlap = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
test('every template rect is inside the 585 x 559 image and none overlap', () => {
  const all = []; for (const [part, faces] of Object.entries({torso: TEMPLATE.torso, right: TEMPLATE.right, left: TEMPLATE.left})) for (const [f, r] of Object.entries(faces)) { assert.ok(inside(r), part + '.' + f); all.push([part + '.' + f, r]); }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(!overlap(all[i][1], all[j][1]), all[i][0] + ' x ' + all[j][0]);
});
test('face sizes: torso front 128 x 128, sides 64 x 128, limb faces 64 x 128, tops 64 x 64', () => {
  assert.deepEqual(TEMPLATE.torso.front.slice(2), [128, 128]); assert.deepEqual(TEMPLATE.torso.right.slice(2), [64, 128]); assert.deepEqual(TEMPLATE.torso.top.slice(2), [128, 64]);
  for (const s of ['right', 'left']) { assert.deepEqual(TEMPLATE[s].front.slice(2), [64, 128]); assert.deepEqual(TEMPLATE[s].top.slice(2), [64, 64]); }
});
test('atlas faces map to the right side: our +z-facing actor has the character right at -x', () => {
  assert.equal(sideOfX(-1.5), 'right'); assert.equal(sideOfX(1.5), 'left');
  const t = templateRects('torso'); assert.deepEqual(t.left, TEMPLATE.torso.right); assert.deepEqual(t.right, TEMPLATE.torso.left); assert.deepEqual(t.front, TEMPLATE.torso.front);
  const r = templateRects('arm', 'right'), l = templateRects('arm', 'left'); assert.deepEqual(r.left, TEMPLATE.right.outer); assert.deepEqual(r.right, TEMPLATE.right.inner); assert.deepEqual(l.right, TEMPLATE.left.outer); assert.deepEqual(l.left, TEMPLATE.left.inner);
  for (const x of [t, r, l]) assert.deepEqual(Object.keys(x).sort(), ['back', 'bottom', 'front', 'left', 'right', 'top']);
});
test('character-surface gate: a clothing map is allowed on a non-hero from the Roblox cache, never as paint, never on the hero', () => {
  assert.ok(ROBLOX_ROLES.includes('clothing'));
  const tex = {userData: {roblox: true, src: 'assets/roblox/tex/1.png'}}, m = (extra = {}) => ({map: {...tex, ...extra}, userData: {roblox: {role: 'clothing'}}});
  assert.equal(robloxMapAllowed(m(), 'map', {hero: false}), true); assert.equal(robloxMapAllowed(m(), 'map', {hero: true}), false);
  assert.equal(robloxMapAllowed(m({userData: {roblox: true, src: 'assets/roblox/tex/1.png', paint: true}}), 'map', {hero: false}), false);
  assert.equal(robloxMapAllowed({map: {userData: {roblox: true, src: 'somewhere/else.png'}}, userData: {roblox: {role: 'clothing'}}}, 'map', {hero: false}), false);
});
