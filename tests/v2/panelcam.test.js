// tests/v2/panelcam.test.js — the panel camera recipe: a known camera's projection of two heads is recovered by solvePanel; aimHold keeps faces in place under a punch-in.
import assert from 'node:assert/strict';
import {basis, project, sizeFrac, solvePanel, aimHold, aimAngles, heightClass, D} from '../../engine/panelcam.js';
const asp = 270 / 480, heads = [{p: [-1.2, 5, 0], u: 1}, {p: [1.2, 5.1, .2], u: 1}];
const pos = [0.4, 4.6, 7], a = aimAngles(pos, [0, 5, 0]), b = basis(a.psi, a.theta, 0), fov = 38;
const targets = heads.map((h, i) => { const q = project(pos, b, fov, asp, h.p); return {p: h.p, nx: q.nx, ny: q.ny, u: h.u, wf: sizeFrac(h.u, q.z, fov, asp), fwd: [0, 0, 1]}; });
const sol = solvePanel(targets, {aspect: asp, roll: 0, height: heightClass('eye', 5, 0), fov: [18, 70, 36]});
assert.ok(sol.length > 0 && sol[0].maxErr < .03, 'two faces land where drawn: ' + sol[0]?.maxErr);
assert.ok(sol[0].res.every(r => r.sz > .85 && r.sz < 1.15), 'sizes ' + JSON.stringify(sol[0].res));
// a roll of 10 deg is honoured
const roll = solvePanel(targets.map(t => ({...t, nx: t.nx * .8, ny: t.ny * .8})), {aspect: asp, roll: 10, height: heightClass('eye', 5, 0)});
assert.ok(roll[0].maxErr < .06, 'roll solve ' + roll[0].maxErr);
// punch-in: fov x .85 about the same faces
const base = sol[0], hold = targets.map(t => ({p: t.p, nx: t.nx, ny: t.ny})), ah = aimHold(base.pos, base.fov * .85, 0, asp, hold);
assert.ok(ah.err < .12, 'aimHold err ' + ah.err);
const b2 = basis(ah.psi, ah.theta, 0), q = project(base.pos, b2, base.fov * .85, asp, heads[0].p); assert.ok(q.ok);
console.log('panelcam ok: err', sol[0].maxErr.toFixed(4), 'starts', sol.length);
