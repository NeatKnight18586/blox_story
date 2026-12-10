// tests/v2/giant-polish.js — pure checks of the POLISH pose kit (giant-pose-lib.js): yaw 0 = the old head matrix, bendUpper pivots the
// upper body only, holdAt(t = 0) = the authored pose, the presets exist with a hold and birds only in HOOK_POWER.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {headMatrix, bendUpper, holdAt, segDist} from '../../scripts/v2/giant-pose-lib.js';
const J = k => JSON.parse(readFileSync(`stories/sunset-game/blockout/${k}.json`, 'utf8'));
assert.deepEqual(headMatrix({pitch: 7, roll: 3}), headMatrix({pitch: 7, roll: 3, yaw: 0}));
const M = headMatrix({yaw: 90}); assert.ok(Math.abs(M[0][2] - 1) < 1e-9, 'yaw + turns the face toward +x (screen right)');
const v = J('HOOK_POWER'), b = bendUpper(v, 30);
assert.deepEqual(b.legs, v.legs); assert.ok(b.head.c[1] < v.head.c[1] && b.head.c[2] > v.head.c[2], 'bend: head down + toward camera');
assert.equal(b.headRot.pitch, (v.headRot?.pitch ?? 0) + 30);
assert.deepEqual(holdAt(v, 0), v); const h = holdAt(v, 1.7); assert.notDeepEqual(h.head.c, v.head.c);
assert.ok(Math.abs(holdAt(v, 7.3 * 5.1 * 10).head.c[1] - v.head.c[1]) < 1e-6, 'sway is periodic (pure in t)');
assert.equal(segDist([0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0]), 1);
const P = JSON.parse(readFileSync('stories/sunset-game/blockout/presets.json', 'utf8'));
assert.deepEqual(Object.keys(P.poses), ['HOOK_POWER', 'LEAN_DOWN', 'TIRED_HUNCH', 'CHEST_TAP', 'KNEEL_SMILE']);
for (const k of Object.keys(P.poses)) { const p = J(k); assert.ok(p.hold, k + ' hold'); assert.equal(p.surface.steps.includes('birds'), k === 'HOOK_POWER', k + ' birds'); }
console.log('giant-polish: ok');
