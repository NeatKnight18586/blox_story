// ANIMATION LIBRARY — pure logic (no Roblox file: the Roblox clips are farm-cache only, D6; here the authored acting poses + the player)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildLibrary, libraryReport, playSample, gapReport, namesOf} from '../../engine/animlib.js';

const data = JSON.parse(readFileSync('data/animlib.json', 'utf8')), reg = buildLibrary({tse: {}}, {}, data), A = Object.keys(data.authored);
test('every authored acting pose exists and a Roblox clip without a source is reported MISSING (no stand-in)', () => {
  const r = libraryReport(reg, data); for (const n of A) assert.ok(r.have.includes(n), n);
  for (const n of Object.values(data.roblox)) assert.ok(r.missing.includes(n), n + ' has no source here and must be reported missing');
  assert.equal(namesOf(data).length, Object.values(data.roblox).length + A.length);
});
test('joint gaps = 0 for every authored clip frame (60 fps, 3 builds)', () => { const g = gapReport(reg, ['adult_m', 'youth', 'adult_f'], 60, A); assert.ok(g.max < 1e-6, JSON.stringify(g)); });
test('stateless: sampling out of order gives the same sample', () => {
  const tr = [[0, 'look_around'], [3.6, 'pull_rope', {blend: .2}], [6, 'shrug']], ts = [5.1, 0.3, 3.7, 2.2, 5.1];
  const a = ts.map(t => JSON.stringify(playSample(reg, tr, t, {seed: 7}).ch)), b = [...ts].reverse().map(t => JSON.stringify(playSample(reg, tr, t, {seed: 7}).ch)).reverse();
  assert.deepEqual(a, b);
});
test('crossfade 0.2 s: no pop (the largest step is the smoothstep peak of an 80-degree swing in 12 frames, ~13 deg/frame)', () => {
  const tr = [[0, 'hands_on_hips'], [1, 'arms_crossed', {blend: .2}], [2.5, 'reach_out', {blend: .2}], [3.5, 'pull_rope', {blend: .2}]]; let prev = null, worst = 0;
  for (let i = 0; i <= 5 * 60; i++) { const ch = playSample(reg, tr, i / 60).ch; if (prev) for (const k of Object.keys(ch)) if (/\.(x|y|z)$/.test(k)) worst = Math.max(worst, Math.abs(ch[k] - prev[k])); prev = ch; }
  assert.ok(worst < 14, 'largest per-frame joint step ' + worst);
});
test('pull_rope loops seamlessly', () => { const c = reg.pull_rope, a = JSON.stringify(c.fn(0)), b = JSON.stringify(c.fn(1)); assert.equal(a, b); });
