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
assert.deepEqual(Object.keys(P.poses), ['HOOK_POWER', 'LEAN_DOWN', 'TIRED_HUNCH', 'IT_MARK', 'KNEEL_SMILE', 'EYE_ECU']);   // POLISH 2: CHEST_TAP retired (chest_tap_prev.json kept); POLISH 3: + EYE_ECU
assert.equal(J('chest_tap_prev').preset, false);
for (const k of Object.keys(P.poses)) { const p = J(k); assert.ok(p.hold, k + ' hold'); assert.equal(p.surface.steps.includes('birds'), k === 'HOOK_POWER', k + ' birds'); }
// POLISH 2: the IT mark timeline (pure in t): before = off, starts at .6, overshoots, formed = 1 at at + .4, then holds
const {itMark, itMarkAt} = await import('../../parts/frostletters.js');
const it = itMark({at: 3}); assert.deepEqual(it.grow, [3, 3.4]); assert.equal(itMarkAt(it, 2.99).on, false); assert.equal(itMarkAt(it, 3).scale, .6);
assert.ok(Math.max(...[3.1, 3.15, 3.2, 3.25].map(t => itMarkAt(it, t).scale)) > 1, 'overshoot'); assert.equal(itMarkAt(it, 3.4).scale, 1); assert.equal(itMarkAt(it, 9).phase, 'hold');
assert.deepEqual(itMarkAt(it, 3.2), itMarkAt(it, 3.2)); assert.throws(() => itMark({}));
const im = J('IT_MARK'); assert.equal(im.itMark.word, 'IT'); assert.equal(im.itMark.style, 'L3'); assert.equal(im.headRot.pitch, 0); assert.equal(im.expr, 'tired');
// POLISH 3: KIND = closed-mouth smile (no cavity), gold eyes x1.3; EYE_ECU = NEUTRAL, own camera kind; IT mark whiter (opt-in)
const F2 = J('F2').expr.kind; assert.deepEqual(F2.mouth.dr, [0, 0, 0]); assert.equal(F2._mouthIn, undefined); assert.equal(F2._marks.mouthCorner[1], .0375); assert.equal(F2.cheek.dc[1], .03); assert.equal(F2._glow.gain, 1.3);
assert.equal(J('EYE_ECU').shot.kind, 'ecu'); assert.equal(J('EYE_ECU').expr, 'neutral'); assert.equal(im.itMark.white, 1); assert.ok(im.itMark.albedo > 1);
console.log('giant-polish: ok');
