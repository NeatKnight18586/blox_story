// S1 LOOK look5 (docs/STUDY_VOLZE.md §9): pure helpers — muted crowd colour, crowd layout, R6 member parts, location prism + props.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LOOK5, muted, hexToHsl, crowdLayout, memberParts, CROWD_POSES, dof5} from '../../engine/look5.js';
import {expandLayout, propInstances} from '../../parts/location.js';

test('muted caps HSL saturation, keeps hue + lightness; already-muted colours unchanged', () => {
  for (const c of ['#0d7cd4', '#ff0000', '#2bd45a', '#ffd542']) { const [h0, , l0] = hexToHsl(c), [h, s, l] = hexToHsl(muted(c)); assert.ok(s <= LOOK5.crowdSat + .01, c); assert.ok(Math.abs(h - h0) < 2 && Math.abs(l - l0) < .01, c); }
  assert.equal(muted('#6b7a8f'), '#6b7a8f');
});
test('look5 constants: plastic .55–.60 (S2b), no grain / outline, vignette ≤ .04, AgX, wides crisp + ECU strongest DOF', () => {
  assert.ok(LOOK5.plastic.roughness >= .55 && LOOK5.plastic.roughness <= .60); assert.equal(LOOK5.plastic.metalness, 0); assert.ok(LOOK5.plastic.specularIntensity <= .3 && LOOK5.plastic.clearcoat === 0); assert.equal(LOOK5.bevel, .08); assert.equal(LOOK5.grain, 0); assert.equal(LOOK5.outline, false); assert.ok(LOOK5.vignette <= LOOK5.maxVignette && LOOK5.maxVignette <= .04); assert.equal(LOOK5.tone, 'agx');
  assert.equal(dof5('ews'), 0); assert.equal(dof5('ws'), 0); assert.ok(dof5('ecu') >= dof5('cu') && dof5('cu') > dof5('ms'));
});
test('crowd layout: n people, deterministic, inside the rect, clear of avoid discs, clothes ≤ crowdSat', () => {
  const cfg = {n: 380, rect: {x0: -22, x1: 22, z0: -36, z1: 50}, spacing: 2.3, avoid: [{at: [0, -6], r: 8}], face: [0, -50], seed: 5};
  const a = crowdLayout(cfg), b = crowdLayout(cfg); assert.equal(a.length, 380); assert.deepEqual(a, b);
  for (const m of a) { assert.ok(m.x >= -22 && m.x <= 22 && m.z >= -36 && m.z <= 50); assert.ok(Math.hypot(m.x, m.z + 6) >= 8);
    for (const c of [m.shirt, m.pants]) assert.ok(hexToHsl(c)[1] <= LOOK5.crowdSat + .01); assert.ok(CROWD_POSES[m.pose]); }
});
test('member parts: finite matrices; limbs hang from their pivots (shoulder / hip joints stay attached in every pose)', () => {
  for (const pose of Object.keys(CROWD_POSES)) {
    const m = {x: 3, z: -2, yaw: .7, pose, scale: 1, hair: '#222222', hat: false}, P = memberParts(m);
    for (const k of ['head', 'torso', 'armL', 'armR', 'legL', 'legR', 'hair']) assert.ok(P[k].every(Number.isFinite), pose + k);
    const top = (M, pv) => { const c = [M[12] + M[4] * .5, M[13] + M[5] * .5, M[14] + M[6] * .5]; return Math.hypot(c[0] - pv[0], c[1] - pv[1], c[2] - pv[2]); };   // limb's top centre vs the pivot (world)
    const W = (lx, ly, lz) => [m.x + Math.cos(m.yaw) * lx + Math.sin(m.yaw) * lz, ly, m.z - Math.sin(m.yaw) * lx + Math.cos(m.yaw) * lz];
    const at = (M, k, pv) => { const c = [M[12] + M[4] * k, M[13] + M[5] * k, M[14] + M[6] * k]; return Math.hypot(c[0] - pv[0], c[1] - pv[1], c[2] - pv[2]); };   // S1b: shoulder joint .5 below the arm top
    assert.ok(at(P.armR, .25, W(1.5, 3.5, 0)) < 1e-6 && at(P.armL, .25, W(-1.5, 3.5, 0)) < 1e-6 && top(P.legL, W(-.5, 2, 0)) < 1e-6, pose);
  }
});
test('location: prism parts expand (opt-in shape), props rows expand; golden plaza fixture is valid', () => {
  const loc = JSON.parse(readFileSync(new URL('../../engine/fixtures/golden/plaza.json', import.meta.url)));
  const prims = expandLayout(loc); assert.ok(prims.some(p => p.kind === 'prism')); assert.ok(prims.every(p => loc.materials[p.mat]), 'every part has a palette material');
  const props = propInstances(loc); assert.ok(props.length >= 30); assert.ok(props.every(p => loc.modules[p.fallback]), 'every prop has a coded fallback module');
  for (const k of ['cobble', 'brick', 'plaster', 'roof', 'planks', 'grass']) assert.ok(loc.materials[k].set, k + ' is a CC0 set');
  const shots = JSON.parse(readFileSync(new URL('../../engine/fixtures/golden/shots.json', import.meta.url))); assert.deepEqual(shots.shots.map(s => s.id.slice(0, 2)), ['G1', 'G2', 'G3']); assert.equal(shots.crowd.kit, 'rows');   // S1b: G4 dropped (owner), crowd5 rows
});
