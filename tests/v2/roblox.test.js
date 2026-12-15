// R1 ROBLOX ASSET LAYER (owner D5–D10): the character-surface gate's Roblox clause, seeded hair picks, the manifest (ids + names only, D6),
// the vendored readers on synthetic bytes, and the animation clip list. Pure: no browser, no Roblox files (the cache is gitignored).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {robloxMapAllowed, hairPick, toOurAxes, robloxClipList, clipSample, ROBLOX_DIR} from '../../engine/roblox.js';
import {surfaceJudge} from '../../scripts/v2/framecheck5.js';
import {parseMesh} from '../../third_party/blockrig/mesh.js';
import {digestKeyframes, R6_HEAD_ATT, kindOf} from '../../scripts/v2/roblox-fetch.js';

const tex = (src, extra = {}) => ({userData: {roblox: true, src, ...extra}});
const mat = (role, t, slot = 'map') => ({[slot]: t, userData: role ? {roblox: {role}} : {}});

test('R1 surface gate: a Roblox map is allowed on hair / accessory / prop meshes from the Roblox cache only', () => {
  for (const role of ['hair', 'accessory', 'prop']) assert.equal(robloxMapAllowed(mat(role, tex(ROBLOX_DIR + 'tex/1.png')), 'map'), true, role);
  // served through the page's base URL
  assert.equal(robloxMapAllowed(mat('hair', tex('http://127.0.0.1:8000/' + ROBLOX_DIR + 'tex/1.png')), 'map'), true);
});
test('R1 surface gate: everything else still fails (no other slot; not from the cache; never the hero, D7; a clothing template only on a non-hero R6, D17)', () => {
  // D17 (engine/roblox.js ROBLOX_ROLES): a classic shirt / pants template is a Roblox map on a NON-hero R6 (cast5); the hero keeps the paint rule
  assert.equal(robloxMapAllowed(mat('clothing', tex(ROBLOX_DIR + 'tex/1.png')), 'map'), true, 'clothing role on a non-hero R6 (D17)');
  assert.equal(robloxMapAllowed(mat('clothing', tex(ROBLOX_DIR + 'tex/1.png')), 'map', {hero: true}), false, 'clothing role never on the hero');
  assert.equal(robloxMapAllowed(mat(null, tex(ROBLOX_DIR + 'tex/1.png')), 'map'), false, 'no role');
  assert.equal(robloxMapAllowed(mat('hair', tex('renders/cache/assets/fabric.png')), 'map'), false, 'not the Roblox cache');
  assert.equal(robloxMapAllowed(mat('hair', {userData: {src: ROBLOX_DIR + 'tex/1.png'}}), 'map'), false, 'texture not flagged');
  assert.equal(robloxMapAllowed(mat('hair', tex(ROBLOX_DIR + 'tex/1.png'), 'normalMap'), 'normalMap'), false, 'normal map');
  assert.equal(robloxMapAllowed(mat('hair', tex(ROBLOX_DIR + 'tex/1.png')), 'map', {hero: true}), false, 'hero');
  assert.equal(robloxMapAllowed(mat('prop', tex(ROBLOX_DIR + 'tex/1.png', {paint: true})), 'map'), false, 'paint maps keep the paint rule');
  // the gate's verdict line still fails any reported map
  assert.match(surfaceJudge({materials: 1, meshes: 1, bad: [{mesh: 'hair', material: 'roblox-hair:1', fails: ['roblox item on the hero (D7)']}]})[0], /D7/);
});

test('R1 hair pick: seeded, stable, hairless stays hairless, spreads over the curated set', () => {
  const H = Array.from({length: 20}, (_, i) => ({id: i}));
  assert.equal(hairPick(H, 7, 5), hairPick(H, 7, 5)); assert.equal(hairPick(H, 7, 5, true), null); assert.equal(hairPick([], 7, 5), null);
  const used = new Set(Array.from({length: 400}, (_, i) => hairPick(H, i, 5).id)); assert.ok(used.size >= 18, `only ${used.size} of 20 hairs used`);
  assert.notDeepEqual(Array.from({length: 30}, (_, i) => hairPick(H, i, 5).id), Array.from({length: 30}, (_, i) => hairPick(H, i, 6).id));
});

test('R1 axes: Roblox (-Z front) → ours (+Z front) is a 180° turn about Y', () => {
  const {P, N} = toOurAxes([1, 2, -3], [0, 0, -1]); assert.deepEqual([...P], [-1, 2, 3]); assert.deepEqual([...N].map(v => v + 0), [0, 0, 1]);
  assert.deepEqual(R6_HEAD_ATT.HairAttachment, [0, .6, 0]);
});

test('R1 manifest (D6): ids + names only, ~20 curated hairs, ~15 props with name + creator + real height, never Roblox bytes', () => {
  const M = JSON.parse(readFileSync('data/roblox.json', 'utf8')), hairs = M.hair.filter(h => h.use), props = M.props.filter(p => p.use !== false);
  assert.ok(hairs.length >= 15 && hairs.length <= 24, `${hairs.length} curated hairs`);
  assert.ok(props.length >= 12 && props.length <= 20, `${props.length} curated props`);
  for (const h of hairs) { assert.ok(Number.isInteger(h.id) && h.name, JSON.stringify(h)); assert.ok(!/logo|brand|text|roblox\b/i.test(h.name), h.name); }
  for (const p of props) { assert.ok(Number.isInteger(p.id) && p.name && p.creator, JSON.stringify(p)); assert.ok(p.height > .5 && p.height < 20, p.name + ' height'); }
  // only small JSON: no embedded geometry / base64
  assert.ok(readFileSync('data/roblox.json').length < 48000);   // merge of main (sea-rope sections) + last-floor (cast / sets sections): still ids + names only
  assert.equal(execFileSync('git', ['ls-files', '--', 'assets/roblox'], {encoding: 'utf8'}).trim(), '', 'nothing under assets/roblox is tracked');
});

test('R1 readers: vendored BlockRig mesh reader on a synthetic v2 mesh; file kinds', () => {
  const head = Buffer.from('version 2.00\n'), h = Buffer.alloc(12); h.writeUInt16LE(12, 0); h.writeUInt8(36, 2); h.writeUInt8(12, 3); h.writeUInt32LE(3, 4); h.writeUInt32LE(1, 8);
  const v = Buffer.alloc(36 * 3); [[0, 0, 0], [1, 0, 0], [0, 1, 0]].forEach((p, i) => { p.forEach((x, k) => v.writeFloatLE(x, i * 36 + k * 4)); v.writeFloatLE(1, i * 36 + 20); });
  const f = Buffer.alloc(12); f.writeUInt32LE(0, 0); f.writeUInt32LE(1, 4); f.writeUInt32LE(2, 8);
  const m = parseMesh(Buffer.concat([head, h, v, f])); assert.equal(m.vertexCount, 3); assert.equal(m.faceCount, 1); assert.deepEqual([...m.positions.slice(3, 6)], [1, 0, 0]);
  assert.equal(kindOf(Buffer.from('<roblox!\x89\xff')), 'rbxm'); assert.equal(kindOf(Buffer.from('version 4.00\n')), 'mesh'); assert.equal(kindOf(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0])), 'png');
});

test('R1 animations: KeyframeSequence → clip; clip list + sampling (R2 plays them)', () => {
  const pose = (name, y, ch = []) => ({className: 'Pose', props: {Name: name, CFrame: {rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], pos: [0, y, 0]}}, children: ch});
  const kf = (t, y) => ({className: 'Keyframe', props: {Time: t}, children: [pose('HumanoidRootPart', 0, [pose('Torso', y)])]});
  const c = digestKeyframes([{className: 'KeyframeSequence', props: {Loop: true, Priority: 0}, children: [kf(1, 2), kf(0, 0)]}]);
  assert.deepEqual(c.times, [0, 1]); assert.equal(c.loop, true); assert.equal(c.tracks.Torso[1][1], 2);
  assert.equal(clipSample(c, .5).Torso[1], 1);
  const list = robloxClipList({idle: {length: 1, loop: true, times: [0, 1], tracks: {Torso: []}}}, {180435571: {...c, name: 'idle (Animate)'}});
  assert.deepEqual(list.map(r => r.name), ['idle', 'idle (Animate)']); assert.equal(list[1].source, 'id 180435571');
  if (existsSync('assets/roblox/anims/r6.json')) assert.ok(robloxClipList(JSON.parse(readFileSync('assets/roblox/anims/r6.json', 'utf8'))).length >= 20);
});
