// tests/v2/store6.test.js — CAST-2 pure parts: the Creator Store importer (scripts/v2/store-import.js), the hero entry + asset needs (engine/cast5.js), the weapon rest rule + remix rules (engine/store6.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import {stripTree, weaponKind, injuryHits, findCharacter, digestCharacter, longAxis, refId, R6_PARTS} from '../../scripts/v2/store-import.js';
import {heroCastEntry, assetNeeds} from '../../engine/cast5.js';
import {restPlacement, weaponRestCheck, REST, genuineLayout, r6Gaps, storeNeeds} from '../../engine/store6.js';
import {readFileSync} from 'node:fs';

const M = JSON.parse(readFileSync('data/roblox.json', 'utf8')), S = M.store;
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1], cf = (x, y, z) => ({rot: I3, pos: [x, y, z]});
const node = (className, props = {}, children = []) => ({className, props, children});
const part = (Name, at, size, kids = []) => node('Part', {Name, CFrame: cf(...at), size}, kids);
function fakeModel() {
  const head = part('Head', [0, 4.5, 0], [2, 1, 1], [node('SpecialMesh', {MeshType: 0, Scale: [1.25, 1.25, 1.25]}), node('Decal', {Name: 'face', Texture: 'rbxassetid://111'})]);
  const torso = part('Torso', [0, 3, 0], [2, 2, 1], [node('Motor6D', {Name: 'Neck', C0: cf(0, 1, 0), C1: cf(0, -.5, 0)})]);
  const hat = node('Accessory', {Name: 'Pirate Hat'}, [part('Handle', [0, 5.2, 0], [2, .6, 2], [node('Attachment', {Name: 'HatAttachment', CFrame: cf(0, -.3, 0)}), node('SpecialMesh', {MeshType: 5, MeshId: 'rbxassetid://222', Scale: [1, 1, 1]})])]);
  const sword = node('Tool', {Name: 'Cutlass'}, [part('Handle', [1.5, 2, -1], [.2, .3, 3])]);
  const char = node('Model', {Name: 'Captain'}, [head, torso, part('Left Arm', [-1.5, 3, 0], [1, 2, 1]), part('Right Arm', [1.5, 3, 0], [1, 2, 1]), part('Left Leg', [-.5, 1, 0], [1, 2, 1]), part('Right Leg', [.5, 1, 0], [1, 2, 1]),
    node('Humanoid'), node('BodyColors', {HeadColor3: [.9, .7, .5], TorsoColor3: [.2, .3, .4]}), node('Shirt', {ShirtTemplate: 'rbxassetid://333'}), node('Pants', {PantsTemplate: 'http://www.roblox.com/asset/?id=444'}), hat, sword,
    node('Script', {Name: 'Fly', Source: 'while true do end'}), node('Part', {Name: 'Glow', CFrame: cf(0, 3, 0), size: [1, 1, 1]}, [node('ParticleEmitter', {Name: 'Sparkle'})])]);
  return [node('Model', {Name: 'root'}, [char])];
}
const ctx = {store: S, meshOf: async id => ({id}), texture: async id => ({id, file: `tex/${id}.png`}), bake: (m, o) => ({pos: [0, 0, 0, 1, 1, 1], nrm: [0, 1, 0, 0, 1, 0], uv: [0, 0, 1, 1], idx: [0, 1, 0]}),
  digestParts: async (parts, frame, o) => ({ok: true, key: o.key, tris: 1, size: [1, 1, 1], pos: /tool/.test(o.why) ? [0, 0, 0, 0, -3, 0] : [0, 0, 0, 1, 1, 1], grip: [0, 0, 0]})};

test('stripTree drops every script + effect, keeps no Source', () => {
  const {roots, dropped} = stripTree(fakeModel(), S.dropClasses);
  assert.equal(dropped.Script, 1); assert.equal(dropped.ParticleEmitter, 1);
  assert.ok(!JSON.stringify(roots).includes('Source')); assert.ok(!JSON.stringify(roots).includes('"Script"'));
});
test('character digest: R6 parts, colours, clothing, face, accessory on the head, weapon as a rest prop', async () => {
  const {roots} = stripTree(fakeModel(), S.dropClasses), d = await digestCharacter(1, roots, ctx);
  assert.ok(d.ok); assert.equal(d.body.source, 'r6'); assert.deepEqual(d.body.parts.torso.size, [2, 2, 1]); assert.deepEqual(d.body.parts.head.at, [0, 1.5, 0]);
  assert.deepEqual(d.body.parts.leftArm.at, [1.5, 0, 0], 'Roblox Right Arm → our leftArm slot'); assert.equal(d.body.motors.Neck.from, 'model'); assert.equal(d.body.motors['Right Shoulder'].from, 'default');
  assert.equal(d.colors.head, '#e6b380'); assert.equal(d.clothing.shirt.id, 333); assert.equal(d.clothing.pants.id, 444); assert.equal(d.face.id, 111);
  assert.equal(d.accessories.filter(a => a.part === 'head').length, 1); assert.equal(d.accessories[0].part, 'head'); assert.equal(d.weapons.length, 1, 'only the Tool is a weapon (the glow block is a plain welded piece)'); assert.equal(d.weapons[0].weapon, 'sword'); assert.equal(d.weapons[0].source, 'tool');
  assert.equal(d.accessories.find(a => a.attachment === 'welded')?.part, 'torso', 'a loose welded torso piece = a torso accessory (invisible ones are not: bakeParts ok false)');
});
test('names: weapons, injury words (scarf is not a scar), ids', () => {
  assert.equal(weaponKind('Old Cutlass', S.weaponWords), 'sword'); assert.equal(weaponKind('Flintlock', S.weaponWords), 'pistol'); assert.equal(weaponKind('Spyglass', S.weaponWords), null);
  assert.equal(injuryHits(['Red Scarf'], S.injuryWords).length, 0); assert.ok(injuryHits(['bloody shirt'], S.injuryWords).length);
  assert.equal(refId({Uri: 'rbxassetid://12'}), 12); assert.equal(Object.keys(R6_PARTS).length, 6);
  assert.ok(findCharacter(fakeModel()));
});
test('excluded models never fetched; the 3 owner exclusions are listed', () => {
  const ex = new Set(S.excluded.map(e => e.id)); for (const id of [7048398778, 10422477, 99389777934758]) assert.ok(ex.has(id)); for (const m of S.models) assert.ok(!ex.has(m.id));
});
test('hero entry = the HERO block (CAST-1 audit bug), every hero part listed', () => {
  const H = JSON.parse(readFileSync('cast/hero-beanie.json', 'utf8')), e = heroCastEntry(H);   // THE LAST FLOOR port: the beanie hero lives in cast/hero-beanie.json here (cast/hero.json = the style-locked golden hero, not ported)
  assert.equal(e.hair.id, 14921100234); assert.equal(e.hat.id, 6413944746); assert.equal(e.preset.paint, 'crew');
  assert.deepEqual(assetNeeds(e).map(n => n.id), ['14921100234', '6413944746']);
  assert.throws(() => heroCastEntry({}), /asset_loaded/);
  const ids = M.castHero.items.map(i => i.id); assert.ok(ids.includes(14921100234) && ids.includes(6413944746));
});
test('weapon rest rule: every slot points down, never forward; a forward-pointing weapon fails', () => {
  for (const kind of ['sword', 'pistol', 'dagger']) { const r = restPlacement(kind, {axis: 2, dir: [0, 0, 1]}); const c = weaponRestCheck(r.tipWorld, r.parent); assert.ok(c.pass, kind + ' ' + JSON.stringify(c)); }
  assert.equal(weaponRestCheck([0, 0, 1], 'torso').pass, false); assert.equal(weaponRestCheck([0, -1, 0], 'leftArm').pass, false);
  assert.ok(REST.maxFromDown <= 45);
});
test('genuine R6 layout: real pivots, limbs attached; a store recipe lists every asset', () => {
  const L = genuineLayout(null); assert.deepEqual(L.torso.centre, [0, 3, 0]); assert.deepEqual(L.leftArm.pivot, [-1.5, 4, 0]); assert.deepEqual(L.head.pivot, [0, 4, 0]); assert.ok(r6Gaps(L).pass);
  const L2 = genuineLayout({parts: {leftArm: {at: [1.5, 0, 0], size: [1, 2, 1]}}}); assert.deepEqual(L2.leftArm.centre, [-1.5, 3, 0], 'Roblox +x → our -x');
  const bad = genuineLayout({parts: {leftArm: {at: [2.5, 0, 0], size: [1, 2, 1]}}}); assert.equal(r6Gaps(bad).pass, false, 'a detached arm fails');
  const n = storeNeeds({kit: 'store6', preset: {}, body: {from: 1}, shirt: 2, pants: 3, hat: {id: 's1_1'}, weapons: [{key: 's1_2', kind: 'sword'}]}).map(x => x.id);
  assert.deepEqual(n.sort(), ['2', '3', 's1_1', 's1_2', 'store:1'].sort());
  const a = longAxis([0, 0, 0, 0, -3, 0, .1, .2, 0], [0, 0, 0]); assert.equal(a.axis, 1); assert.deepEqual(a.dir, [0, -1, 0]);
});

test('no stand-ins: a digest without the importer version / mark is refused by the loader source', async () => {
  const src = (await import('node:fs')).readFileSync('engine/store6.js', 'utf8');
  assert.ok(/d\.v >= STORE_V/.test(src) && /it\.source !== 'store'/.test(src));
  // (the sea-rope cast-remix.py check is not ported: that sea-only file is not on this branch)
});
