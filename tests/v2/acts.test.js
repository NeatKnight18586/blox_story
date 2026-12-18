// tests/v2/acts.test.js — the board-schema → clip-track COMPILER (engine/acts.js, docs/MOTION.md, LESSONS 24): word timing, end marks, the locked stack
// (gait walk / rbx clips / spring6 poses / climb clip on the climbed distance / aimArm handshake / crowdTracks), captions, the MATCH GATE v3.
// Without the Roblox clip cache (assets/roblox/anims, farm / local fetch) the r6clips stand-ins play; the real-clip checks run only when the cache is there.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import * as K from '../../engine/acts.js';
import {loadRbx} from '../../scripts/v2/movegate.js';
import {jointGaps} from '../../engine/r6.js';

const words = [{w: 'now', t: .1}, {w: 'every', t: .4}, {w: 'kid', t: .7}, {w: 'starts', t: 1.0}, {w: 'at', t: 1.3}, {w: 'the', t: 1.4}, {w: 'ROOTS', t: 1.6}, {w: 'kid', t: 2.0}, {w: 'took', t: 2.4}];
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const CACHE = existsSync('assets/roblox/anims/r6.json'), real = () => loadRbx().reg;

test('act timing: a word = its first occurrence, the same kind twice on a word = the next one, nth, `at` seconds, missing words reported', () => {
  const e = [], t = K.stepTimes([{t: 'face', word: 'roots'}, {t: 'turn', word: 'kid'}, {t: 'turn', word: 'kid'}, {t: 'face', word: 'kid', nth: 2}, {t: 'gesture', at: .25}, {t: 'walk', word: 'banana'}], words, e, 'hero');
  assert.deepEqual(t.slice(0, 5), [1.6, .7, 2.0, 2.0, .25]); assert.equal(t[5], null); assert.match(e[0], /banana/);
});

test('walk (stand-in, no cache): ends ON the mark, turns into the path, the r6clips walk plays, then idle', () => {
  const {plans, errors} = K.planCast([{who: 'hero', pos: [0, 0, -146], yaw: 0, act: [{t: 'walk', to: [0, 0, -150], word: 'every'}]}], {words, dur: 2.4});
  assert.deepEqual(errors, []); const P = plans.hero, m = P.moves[0]; assert.ok(m.standIn); assert.deepEqual(P.end.pos, [0, 0, -150]); assert.ok(near(Math.abs(P.end.yaw), 180, 1e-6));
  assert.deepEqual(K.posAt(P, .3), [0, 0, -146]); assert.ok(dist(K.posAt(P, 9), [0, 0, -150]) < 1e-9);
  assert.equal(K.sampleCast(P, (m.tb + m.tStop) / 2).clip, 'walk'); assert.equal(K.sampleCast(P, m.tStop + .5).clip, 'idle'); assert.ok(K.sampleCast(P, m.tb + .1).moving);
});

test('walk (real clips): the rbxclips gait, its speed solved so its own travel lands on the end mark; no scratch gaits left in the registry', {skip: !CACHE && 'no Roblox clip cache'}, () => {
  const reg = real(), n0 = Object.keys(reg).length;
  for (const [from, to] of [[[0, 0, -144], [0, 0, -150]], [[2, 0, 1], [5, 0, 3.5]], [[0, 0, 0], [8, 0, 0]]]) {
    const {plans, errors} = K.planCast([{who: 'hero', pos: from, yaw: 0, act: [{t: 'walk', to, word: 'every'}]}], {words, dur: 9, reg}), m = plans.hero.moves[0];
    assert.deepEqual(errors, []); assert.ok(!m.standIn); assert.ok(m.startErr < .15, "start " + m.startErr); assert.ok(m.speed <= K.WALK_SPEED[1] * reg.rbx_walk.speed + 1e-9 && m.speed >= K.WALK_SPEED[0] * reg.rbx_walk.speed - 1e-9);
    assert.ok(dist(K.posAt(plans.hero, m.tStop + .01), to) < 1e-9); let prev = -1; for (let t = m.tb; t < m.tStop; t += 1 / 60) { const s = m.travel(t); assert.ok(s >= prev - 1e-9); prev = s; }
    assert.match(plans.hero.clips.map(x => x[1]).join(' '), /rbx_walk@hero/); }
  assert.equal(Object.keys(reg).filter(k => /@gait/.test(k)).length, 0); assert.ok(Object.keys(reg).length <= n0 + 3);
});

test('a walk / climb that cannot reach its end mark inside the cut = a hard report', () => {
  const {errors} = K.planCast([{who: 'hero', pos: [0, 0, 0], yaw: 0, act: [{t: 'walk', to: [0, 0, 40], word: 'ROOTS'}]}], {words, dur: 2.4}); assert.match(errors.join(), /cannot reach its end mark/);
  const c = K.planCast([{who: 'kid', pos: [0, 3, 0], yaw: 0, pose: 'climb', act: [{t: 'climb', dy: 30, word: 'kid'}]}], {words, dur: 2.4}); assert.match(c.errors.join(), /cannot reach/);
});

test('climb: the climb clip phase = the climbed distance (paused before / after), the root travels dy, the stance keeps hand + foot on the bark', () => {
  const reg = CACHE ? real() : null, {plans, errors} = K.planCast([{who: 'kid', pos: [0, 3, 0], yaw: 0, pose: 'climb', act: [{t: 'climb', dy: 4, word: 'every'}]}], {words, dur: 2.6, reg}), P = plans.kid, m = P.moves[0];
  assert.deepEqual(errors, []); assert.ok(P.climber); assert.ok(near(K.posAt(P, 0)[1], 3) && near(K.posAt(P, 9)[1], 7)); assert.ok(near(m.rate, K.CLIMB.speed / K.CLIMB.ref, 1e-9));
  const pv = t => K.sampleCast(P, t, {reg}).sample.pivots.leftShoulder[0]; assert.ok(near(pv(.05), pv(.3), 1e-9), 'paused before'); assert.ok(near(pv(m.tStop + .1), pv(m.tStop + .6), 1e-9), 'paused after');
  assert.ok(Math.abs(pv((m.tb + m.tStop) / 2) - pv(m.tb + .55)) > 1e-3, 'climbing moves the arms');
  for (let t = 0; t < 2.6; t += .05) { const y = K.posAt(P, t)[1]; assert.ok(y >= 3 - 1e-9 && y <= 7 + 1e-9); }
  if (reg) { const S = K.climbStance(reg, 'youth'); assert.ok(S.worst <= .3, JSON.stringify(S)); }
});

test('gestures: rbx clips (wave / point / cheer / sit / jump), spring6 poses (shrug / hug / look-up / nod / reach), stand-up, unknown reported', () => {
  const reg = CACHE ? real() : null, idle = K.clipIn(reg ?? {}, 'rbx_idle');
  const {plans, errors} = K.planCast([{who: 'a', pos: [0, 0, 0], yaw: 0, act: [{t: 'gesture', clip: 'wave', word: 'now'}, {t: 'gesture', clip: 'shrug', word: 'roots'}, {t: 'gesture', clip: 'look-up', word: 'took'}]},
    {who: 'b', pos: [5, 0, 0], yaw: 0, act: [{t: 'gesture', clip: 'sit', word: 'every'}, {t: 'gesture', clip: 'stand-up', word: 'took'}, {t: 'gesture', clip: 'moonwalk', word: 'kid'}]}], {words, dur: 4, reg});
  assert.match(errors.join(), /moonwalk/); const A = plans.a, B = plans.b;
  assert.equal(K.sampleCast(A, .6, {reg}).clip, K.clipIn(reg ?? {}, 'rbx_wave')); assert.equal(K.sampleCast(A, 3, {reg}).clip, reg ? 'rbx_idle' : 'idle'); void idle;
  assert.ok(A.poses.some(p => p[0] === 1.6 && p[1]?.lS), 'shrug pose'); assert.ok(A.poses.some(p => p[0] === 2.4 && p[1]?.head?.[0] < -20), 'look-up pose');
  assert.equal(K.sampleCast(B, 1.5, {reg}).clip, K.clipIn(reg ?? {}, 'rbx_sit')); assert.equal(K.sampleCast(B, 3.2, {reg}).clip, reg ? 'rbx_idle' : 'idle');
  const s0 = K.sampleCast(A, 1.5, {reg}).sample, s1 = K.sampleCast(A, 1.85, {reg}).sample; assert.ok(Math.abs(s1.pivots.rightShoulder[2] - s0.pivots.rightShoulder[2]) > .3, 'the shrug moves the arms');
});

test('idle: rbx_idle + a seeded IDLE_VARIANT per actor (spring6 base pose, breathing); two actors never identical', () => {
  const {plans} = K.planCast([{who: 'a', pos: [0, 0, 0], yaw: 0}, {who: 'b', pos: [2, 0, 0], yaw: 0}, {who: 'c', pos: [4, 0, 0], yaw: 0}], {words, dur: 3});
  const v = Object.values(plans).map(P => P.variant); assert.ok(new Set(v).size >= 2);
  const a = K.sampleCast(plans.a, 1).sample.pivots, b = K.sampleCast(plans.b, 1).sample.pivots; assert.notDeepEqual(a, b);
  const a2 = K.sampleCast(plans.a, 2.3).sample.pivots; assert.notDeepEqual(a, a2, 'idle never frozen');
});

test('turn / lookAt: the body turns to the asked yaw (Humanoid turn in place), lookAt another actor = facing them', () => {
  assert.ok(near(K.yawTo([0, 0, 0], [0, 0, 5]), 0) && near(K.yawTo([0, 0, 0], [5, 0, 0]), 90));
  const {plans, errors} = K.planCast([{who: 'a', pos: [0, 0, 0], yaw: 0, act: [{t: 'turn', lookAt: 'b', word: 'now'}]}, {who: 'b', pos: [5, 0, 0], yaw: -90, act: [{t: 'turn', yaw: -90, word: 'now'}]}], {words, dur: 3});
  assert.deepEqual(errors, []); assert.ok(near(K.yawAt(plans.a, 2), 90, 1e-6)); assert.ok(Math.abs(K.yawAt(plans.a, .2)) < 45);
});

test('handshake: handshakeMarks put both natural (anatomical right) hand points on one clasp; aimArm aims both arms; the hands meet', {skip: !CACHE && 'no Roblox clip cache'}, () => {
  const reg = real(), H = K.handshakeMarks([0, 1.3, -160], 90, {cheat: 20}); assert.ok(dist(H.A.pos, H.B.pos) > 1.5);
  const {plans, errors} = K.planCast([{who: 'hero', pos: H.B.pos, yaw: H.B.yaw, act: [{t: 'gesture', clip: 'handshake', with: 'crest', word: 'kid'}]}, {who: 'crest', pos: H.A.pos, yaw: H.A.yaw}], {words, dur: 4, reg});
  assert.deepEqual(errors, []); const g = plans.hero.gestures[0]; assert.ok(g.clasp.ok && g.clasp.gap < .01);
  let worst = 0; for (let t = g.t0 + .3; t < g.t0 + g.dur - .15; t += 1 / 15) { const a = K.sampleCast(plans.hero, t, {reg}), b = K.sampleCast(plans.crest, t, {reg});
    const ha = K.contactsOf(a.sample, 'adult_m', a.pos, a.yaw).leftHand, hb = K.contactsOf(b.sample, 'adult_m', b.pos, b.yaw).leftHand; worst = Math.max(worst, dist(ha, hb)); assert.ok(Math.max(...Object.values(jointGaps(a.sample))) < .02); }
  assert.ok(worst < .35, 'hands ' + worst);
  const far = K.planCast([{who: 'a', pos: [0, 0, 0], yaw: 90, act: [{t: 'gesture', clip: 'handshake', with: 'b', word: 'kid'}]}, {who: 'b', pos: [9, 0, 0], yaw: -90}], {words, dur: 4, reg}); assert.match(far.errors.join(), /cannot meet/);
});

test('crowds: spring6 crowdTracks (≤ 10 % moving at once, idle variants per member)', () => {
  const tr = K.crowdPlan(40, {dur: 30}); let mx = 0; for (let t = 0; t < 30; t += .1) mx = Math.max(mx, K.crowdMoving(tr, t)); assert.ok(mx <= 4 && mx >= 1, 'moving ' + mx);
  assert.ok(tr.every(x => x[0][1] === 'idle'));
});

test('faces: blinks every 2-5 s, darts; two actors never in sync', () => {
  const a = K.blinkTimes(11, 0, 20), b = K.blinkTimes(12, 0, 20); assert.ok(a.length >= 4 && a.length <= 11); for (let i = 1; i < a.length; i++) assert.ok(a[i] - a[i - 1] >= 2 - 1e-9 && a[i] - a[i - 1] <= 5 + 1e-9);
  assert.notDeepEqual(a.slice(0, 3), b.slice(0, 3)); assert.equal(K.faceLife(11, a[1] + .02).blink, true); assert.equal(K.faceLife(11, a[1] + .3).blink, false);
});

test('captions: 1-3 words, CAPS stressed + popped, band 58-70 %, nudged off a face', () => {
  const ch = K.captionChunks([{w: 'Root', t: 0}, {w: 'kids', t: .3}, {w: 'get', t: .5}, {w: 'the', t: .7}, {w: 'MUD.', t: .9, end: 1.2}, {w: "That's", t: 1.5}, {w: 'me.', t: 1.8, end: 2.1}]);
  assert.ok(ch.every(c => c.words.length >= 1 && c.words.length <= 3)); assert.ok(ch.flatMap(c => c.words).find(w => w.w.startsWith('MUD')).stress);
  const cap = K.captionAt(ch, 1.0); assert.ok(cap && cap.words.some(w => w.stress)); assert.equal(K.captionAt(ch, .4).words.length, 2, 'word by word');
  const L0 = K.captionLayout(cap, [], {t: 1.0}); assert.ok(L0.y - L0.h / 2 >= .58 - 1e-9 && L0.y + L0.h / 2 <= .70 + 1e-9 && L0.x === .5); assert.ok(L0.words.find(w => w.stress).scale > 1);
  const face = [.3, .6, .4, .07], L1 = K.captionLayout(cap, [face], {t: 1.0}); assert.ok(L1.faceOverlap < K.captionLayout(cap, [], {}).h * L1.w, 'nudged'); assert.notEqual(L1.y, L0.y);
});

test('MATCH GATE v3: the first frame vs the start marks, the last frame vs the end marks (motion between is free)', () => {
  const {plans} = K.planCast([{who: 'hero', pos: [0, 0, -146], yaw: 180, act: [{t: 'walk', to: [0, 0, -150], at: .2}]}], {dur: 2.4}), G = K.gateMarks(plans);
  assert.deepEqual(G.first.hero.pos, [0, 0, -146]); assert.deepEqual(G.last.hero.pos, [0, 0, -150]);
  assert.ok(K.gateCheck(G.first, {hero: {pos: K.posAt(plans.hero, 0), yaw: K.yawAt(plans.hero, 0)}}).pass);
  assert.ok(K.gateCheck(G.last, {hero: {pos: K.posAt(plans.hero, 2.39), yaw: K.yawAt(plans.hero, 2.39)}}, {frame: 'last'}).pass);
  const bad = K.gateCheck(G.last, {hero: {pos: [0, 0, -147], yaw: 180}}, {frame: 'last'}); assert.ok(!bad.pass && /end mark/.test(bad.fails[0]));
});

test('face variants for the Face Pack blink / dart composition', () => {
  assert.equal(K.faceVariant('happy|e', {blink: true}), 'happy|e|@blink'); assert.equal(K.faceVariant('neutral', {dart: -1}), 'neutral||@dart:-1'); assert.equal(K.faceVariant('sad', {}), 'sad');
});
