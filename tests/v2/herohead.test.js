// tests/v2/herohead.test.js — HERO v2 HEAD kit (avatar-style/herohead.js, docs/hero/HERO_V2.md): propeller param, hat geometry,
// the Blender hair GLB (budget, V10 surface, fit), and the Python script's hat constants staying in sync.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as H from '../../avatar-style/herohead.js';

test('propeller: idle drifts, spin is fast, stop is dead still, angle continuous across keys', () => {
  const w = (spec, t, dt = .01) => (H.propellerAngle(spec, t + dt) - H.propellerAngle(spec, t)) / dt;
  assert.ok(w({state: 'idle'}, 1) > 0 && w({state: 'idle'}, 1) < 5);
  assert.ok(w({state: 'spin'}, 1) > 10 * w({state: 'idle'}, 1));
  assert.equal(w({state: 'stop'}, 1), 0);
  assert.ok(Math.abs(w({state: 'spin', rpm: 60}, 1) - 2 * Math.PI) < 1e-6);
  const keys = [[0, 'idle'], [2, 'spin'], [3, {state: 'stop'}]];
  for (const t of [2, 3]) assert.ok(Math.abs(H.propellerAngle(keys, t + 1e-6) - H.propellerAngle(keys, t - 1e-6)) < 1e-3);
  assert.equal(H.propellerAngle(keys, 3.5), H.propellerAngle(keys, 9));
  assert.throws(() => H.propellerAngle({state: 'wobble'}, 1));
});

test('hat: wide brim is the silhouette, front edge near eyebrow height, crown closes at the button', () => {
  assert.ok(H.HAT.Ro / H.HAT.Rb > 1.3 && H.HAT.Ro >= 1.1);
  const e = H.brimEdgeY(), tl = H.HAT.tilt * Math.PI / 180, front = e * Math.cos(tl) + H.HAT.Ro * Math.sin(tl);
  assert.ok(e > .125 && front < .45, `brim front edge ${front}`);       // above the classic eyes (top .125), low on the forehead
  assert.deepEqual(H.crownProfile(0).map(v => +v.toFixed(4)), [H.HAT.Rb, H.HAT.y0]);
  const top = H.crownProfile(1); assert.ok(top[0] < 1e-6 && Math.abs(top[1] - H.HAT.y0 - H.HAT.H) < 1e-9);
  assert.equal(H.HERO2.panels.length, 3); assert.equal(H.HERO2.beads.length, 3);
  const g = H.crownPanel(0), p = g.attributes.position; let rMid = 0, rEdge = 0; const nu = 10;
  rMid = Math.hypot(p.getX(nu / 2), p.getZ(nu / 2)); rEdge = Math.hypot(p.getX(0), p.getZ(0));
  assert.ok(rMid - rEdge > .01, 'seam groove dips in at the panel edge');
});

test('hero hair GLB: one file, shell + clumps, ≤ 4k triangles, no maps / vertex colours, every clump fits', () => {
  const glb = H.readGlb(readFileSync(H.HAIR_GLB)), names = glb.meshes.map(m => m.name).sort();
  assert.deepEqual(names, ['hair_clumps', 'hair_shell']);
  const tris = glb.meshes.reduce((a, m) => a + H.triCount(m), 0); assert.ok(tris <= H.HAIR_BUDGET, `${tris} tris`);
  assert.equal(glb.textures, 0); assert.equal(glb.images, 0);
  for (const m of glb.meshes) assert.ok(!m.attributes.some(k => /COLOR|TEXCOORD/.test(k)), m.attributes.join());
  const fit = H.hairFit(glb); assert.ok(fit.clumps >= 30 && fit.clumps <= 45, `${fit.clumps} clumps`); assert.ok(fit.pass, JSON.stringify(fit.floating));
  // nothing hangs over the eyes: no clump vertex in front of the eye boxes (x .085–.175, y .02–.125)
  const c = glb.meshes.find(m => m.name === 'hair_clumps').position;
  for (let i = 0; i < c.length; i += 3) assert.ok(!(Math.abs(c[i]) > .085 && Math.abs(c[i]) < .175 && c[i + 1] > .02 && c[i + 1] < .125 && c[i + 2] > .4), 'hair over an eye');
});

test('hero-hair.py hat constants = HAT', () => {
  const py = readFileSync('scripts/v2/hero-hair.py', 'utf8'), m = py.match(/HAT_Y0, HAT_RB, HAT_TILT = ([\d.]+), ([\d.]+), ([\d.]+)/), n = py.match(/HAT_H, HAT_TAPER, HAT_N = ([\d.]+), ([\d.]+), ([\d.]+)/);
  assert.deepEqual(m.slice(1).map(Number), [H.HAT.y0, H.HAT.Rb, H.HAT.tilt]);
  assert.deepEqual(n.slice(1).map(Number), [H.HAT.H, H.HAT.taper, H.HAT.n]);
});

test('headSdf / hatDist sanity', () => {
  assert.ok(H.headSdf([0, 0, 0]) < 0); assert.ok(Math.abs(H.headSdf([0, .6, 0])) < .02); assert.ok(H.headSdf([0, 0, .9]) > .2);
  assert.equal(H.hatDist([0, H.HAT.y0 + .2, 0]), 0); assert.ok(H.hatDist([0, 2, 0]) > 0);
});
