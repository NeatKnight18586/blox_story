// GREEK-1: pure logic of roblox-fetch.js --greek (rig detection, IP screen); no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {rigInfo, ipScreen} from '../../scripts/v2/roblox-fetch.js';
const n = (className, Name, children = [], props = {}) => ({className, props: {Name, ...props}, children});
test('rigInfo: R6 with face decal, parts and meshes', () => {
  const r = rigInfo([n('Model', 'Zeus', [n('Humanoid', 'Humanoid'), n('Part', 'Torso'), n('Part', 'Left Arm'), n('Part', 'Right Leg'), n('Part', 'Head', [n('Decal', 'face')]), n('MeshPart', 'Beard')])]);
  assert.deepEqual([r.rig, r.parts, r.meshes, r.face, r.humanoid], ['R6', 5, 1, true, true]);
});
test('rigInfo: R15 and no-rig set', () => {
  assert.equal(rigInfo([n('Model', 'm', [n('Part', 'UpperTorso'), n('Part', 'LowerTorso')])]).rig, 'R15');
  const s = rigInfo([n('Model', 'Temple', [n('Part', 'Column'), n('UnionOperation', 'Roof'), n('Script', 's')])]);
  assert.deepEqual([s.rig, s.parts, s.scripts, s.face], ['none', 2, 1, false]);
});
test('ipScreen: text hits and manual ids', () => {
  assert.equal(ipScreen({id: 1, name: 'Kratos Armor', desc: ''}), 'IP-RED');
  assert.equal(ipScreen({id: 2, name: 'Toga', desc: 'from Disney Hercules'}), 'IP-RED');
  assert.equal(ipScreen({id: 3, name: 'Greek Tunic', desc: ''}), 'OK');
  assert.equal(ipScreen({id: 4, name: 'Greek Tunic', desc: ''}, [4]), 'IP-RED');
});
