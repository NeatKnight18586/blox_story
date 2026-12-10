// node --test tests/v2/giant-pose.test.js — Sunset Giant pose kit (scripts/v2/giant-pose-lib.js) + ram horns (scripts/v2/giant-horn.js), pure.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildForm, sdForm} from '../../scripts/v2/giant-sdf.js';
import {buildPoseForm, headMatrix, poseEyes, poseHorns} from '../../scripts/v2/giant-pose-lib.js';
import {hornCurve, hornGuards} from '../../scripts/v2/giant-horn.js';
const J = f => JSON.parse(readFileSync(`stories/sunset-game/blockout/${f}.json`, 'utf8'));

test('headRot pitch matches giant-sdf face.pitch (no roll, unrotated blobs)', () => {
  const v = J('V15b'), f = J('F2'), a = buildForm(v, f), b = buildPoseForm({...v, headRot: {pitch: f.pitch}}, f);
  // same signed distance near the face (the eye, the nose tip) within a hair (ellipsoid rot composition differs only for yawed blobs)
  for (const p of [[.05, .87, .3], [0, .8, .4], [.1, .9, .25]]) assert.ok(Math.abs(sdForm(a, ...p) - sdForm(b, ...p)) < .004);
});
test('head matrix is a rotation; roll tilts the top toward +x', () => {
  const M = headMatrix({pitch: 12, roll: 8}); const det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  assert.ok(Math.abs(det - 1) < 1e-9); assert.ok(headMatrix({roll: 10})[0][1] > 0);
});
test('ram horn: size, width, rings, taper; mirrored pair; eyes mirrored', () => {
  const h = {turns: .78, psi0: 110}, c = hornCurve(h), g = hornGuards(h, c).guards;
  assert.ok(g.curlDia[1] && g.width[1] && g.rings[1] && g.rootDia[1] && g.sweepsBack[1] && g.notUp[1]);
  assert.ok(c.pts.at(-1).r < c.pts[0].r / 2);
  const v = {...J('V15b'), horns: h}, hs = poseHorns(v); assert.equal(hs.length, 2); assert.ok(Math.abs(hs[0].pts[50].p[0] + hs[1].pts[50].p[0]) < 1e-9);
  const e = poseEyes(v, J('F2')); assert.ok(Math.abs(e[0][0] + e[1][0]) < 1e-9);
});
