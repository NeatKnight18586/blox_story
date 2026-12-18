// tests/v2/acts.test.js — the MOTION KIT (engine/acts.js, docs/MOTION.md): act timing, the walk path (planted feet, exact stop), the climb grip,
// turn / lookAt maths + eyelines, the handshake (palms meet), gestures (cheer = a V), alive + crowd variety, captions, the MATCH GATE v3 (first / last).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../../engine/acts.js';

const words = [{w: 'now', t: .1}, {w: 'every', t: .4}, {w: 'kid', t: .7}, {w: 'starts', t: 1.0}, {w: 'at', t: 1.3}, {w: 'the', t: 1.4}, {w: 'ROOTS', t: 1.6}, {w: 'kid', t: 2.0}];
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('act timing: a word = its first occurrence, the same kind twice on a word = the next one, nth, `at` seconds, missing words reported', () => {
  const e = [], t = K.stepTimes([{t: 'face', word: 'roots'}, {t: 'turn', word: 'kid'}, {t: 'turn', word: 'kid'}, {t: 'face', word: 'kid', nth: 2}, {t: 'gesture', at: .25}, {t: 'walk', word: 'banana'}], words, e, 'hero');
  assert.deepEqual(t.slice(0, 5), [1.6, .7, 2.0, 2.0, .25]); assert.equal(t[5], null); assert.match(e[0], /banana/);
});

test('walk: whole strides land EXACTLY on the mark, the stance foot never slides, turns into the path', () => {
  for (const [from, to, k] of [[[0, 0, 0], [0, 0, -4], 1], [[2, 0, 1], [5, 0, 3.5], 1], [[0, 0, 0], [7.3, 0, 0], .9], [[0, 0, 0], [.6, 0, 0], 1]]) {
    const W = K.walkPlan(from, to, {k});
    assert.ok(near(2 * W.L * W.N * Math.sin(W.A), W.dist, 1e-9), 'N strides cover the distance');
    assert.ok(near(K.walkPhase(W, W.T).s, W.dist, 1e-9) && near(K.walkPhase(W, 0).s, 0));
    // planted feet: inside one stance segment the stance foot's world position (body s + L sin θ) is constant
    const P = W.P, q = P / 4; let worst = 0;
    for (let lt = 0; lt <= W.T; lt += 1 / 120) { const a = K.walkPhase(W, lt), b = K.walkPhase(W, Math.min(W.T, lt + 1 / 240)); if (a.seg !== b.seg) continue; worst = Math.max(worst, Math.abs((b.s + W.L * Math.sin(b.theta)) - (a.s + W.L * Math.sin(a.theta)))); }
    assert.ok(worst < 1e-9, `foot slide ${worst}`); assert.ok(W.A <= K.GAIT.walk.A + 1e-9);
    void q; }
  const {plans, errors} = K.planCast([{who: 'hero', pos: [0, 0, -146], yaw: 0, act: [{t: 'walk', to: [0, 0, -150], word: 'every'}]}], {words, dur: 2.4});
  assert.deepEqual(errors, []); const P = plans.hero; assert.deepEqual(P.end.pos, [0, 0, -150]); assert.ok(near(Math.abs(P.end.yaw), 180, 1e-6));
  assert.deepEqual(K.posAt(P, .3), [0, 0, -146]); assert.ok(dist(K.posAt(P, 9), [0, 0, -150]) < 1e-9);
  const mid = K.sampleActor(P, .4 + K.TURN.pre + P.moves[0].W.T / 2, {plans}); assert.ok(mid.moving); assert.ok(Math.abs(mid.sample.pivots.rightHip[0]) > .05, 'legs swing');
});

test('walk / climb that cannot reach the end mark inside the cut = a hard report', () => {
  const r = K.planCast([{who: 'hero', pos: [0, 0, 0], yaw: 0, act: [{t: 'walk', to: [0, 0, 20], at: .2}]}], {dur: 2});
  assert.ok(r.errors.some(e => /cannot reach its end mark/.test(e)));
  const c = K.planCast([{who: 'kid', pos: [0, 3, 0], yaw: 0, act: [{t: 'climb', dy: 9, at: .1}]}], {dur: 2.4});
  assert.ok(c.errors.some(e => /climb cannot reach/.test(e)));
});

test('climb: believable speed, hands alternate, the gripping hand keeps its height (no slide on the bark)', () => {
  const C = K.climbPlan(4); assert.equal(C.n, 4); assert.ok(C.T / 4 >= .35 && 4 / C.T <= 2.5, `speed ${4 / C.T} studs/s`);
  const tip = x => -K.RIG.armL * Math.cos(x);   // the hand tip's height above the shoulder
  for (let i = 0; i < C.n; i++) { const gripR = i % 2 === 0, side = gripR ? 'rightShoulder' : 'leftShoulder', a = K.climbPose(C, i * C.Tp + .01), b = K.climbPose(C, i * C.Tp + C.Tp * .9);
    const ha = a.rise + tip(a.pivots[side][0]), hb = b.rise + tip(b.pivots[side][0]); assert.ok(Math.abs(ha - hb) < 1e-6, `grip moved ${ha - hb}`); }
  const {plans} = K.planCast([{who: 'kid', pos: [9.65, 3, -138], yaw: 0, act: [{t: 'climb', dy: 4, at: .2}]}], {dur: 2.4});
  assert.deepEqual(plans.kid.end.pos, [9.65, 7, -138]); assert.ok(K.posAt(plans.kid, 1.2)[1] > 3 && K.posAt(plans.kid, 1.2)[1] < 7);
});

test('turn / lookAt maths: yawTo, head leads the body, eyelines between two actors', () => {
  assert.ok(near(K.yawTo([0, 0, 0], [0, 0, 5]), 0) && near(K.yawTo([0, 0, 0], [3, 0, 0]), 90) && near(Math.abs(K.yawTo([0, 0, 0], [0, 0, -1])), 180));
  const cast = [{who: 'hero', pos: [0, 1.3, 0], yaw: 180, act: [{t: 'turn', lookAt: 'crest', at: .5}]}, {who: 'crest', pos: [4, 1.3, 0], yaw: 180, act: [{t: 'turn', lookAt: 'hero', at: .5}]}];
  const {plans, errors} = K.planCast(cast, {dur: 3}); assert.deepEqual(errors, []);
  assert.ok(near(plans.hero.end.yaw, 90, 1e-6) && near(Math.abs(plans.crest.end.yaw), 90, 1e-6) && plans.crest.end.yaw < 0, 'they face EACH OTHER');
  const s = K.sampleActor(plans.hero, .5 + K.TURN.head, {plans, alive: false}), body = K.yawAt(plans.hero, .5 + K.TURN.head);
  assert.ok(Math.abs(body - 180) < Math.abs(90 - 180) && s.sample.pivots.head[1] !== 0, 'the head leads while the body is still turning');
  const L = K.headLook([0, 0, 0], 0, 1, [0, 4.6, 10]); assert.ok(near(L.yaw, 0) && near(L.pitch, 0, 1e-9));
  assert.ok(K.headLook([0, 0, 0], 0, 1, [0, 9.6, 5]).pitch < 0, 'looking up = negative pitch (three x)');
});

test('aimDir: the arm (hanging along -y) points along the asked direction', () => {
  for (const u of [[0, 0, 1], [.3, -.5, .8], [-.2, .9, .3], [.6, -.6, .1]]) { const l = Math.hypot(...u), tip = K.armTip(K.aimDir(u), 1); for (let i = 0; i < 3; i++) assert.ok(near(tip[i], u[i] / l, 1e-9)); }
});

test('handshake: marks from handshakeMarks let the right palms meet at the midpoint; too far apart = a hard report', () => {
  const H = K.handshakeMarks([0, 1.3, -160], 90), cast = [{who: 'hero', ...H.A, act: [{t: 'gesture', clip: 'handshake', with: 'crest', at: .6}]}, {who: 'crest', ...H.B}];
  const {plans, errors} = K.planCast(cast, {dur: 3}); assert.deepEqual(errors, []);
  const t = .6 + K.ENV.in + .05, a = K.sampleActor(plans.hero, t, {plans, alive: false}), b = K.sampleActor(plans.crest, t, {plans, alive: false});
  const pa = K.palmOf(plans.hero, t, a.sample), pb = K.palmOf(plans.crest, t, b.sample), M = plans.hero.gestures[0].clasp.M;
  assert.ok(dist(pa, pb) < .35, `palms ${dist(pa, pb).toFixed(3)} apart`); assert.ok(dist(pa, M) < .3 && dist(pb, M) < .3);
  const far = K.planCast([{who: 'hero', pos: [0, 0, 0], yaw: 90, act: [{t: 'gesture', clip: 'handshake', with: 'crest', at: .5}]}, {who: 'crest', pos: [6, 0, 0], yaw: -90}], {dur: 3});
  assert.ok(far.errors.some(e => /hands cannot meet/.test(e)));
});

test('gestures: every clip samples; cheer is a natural V (never arms straight out); point has a lead-in; unknown clip reported', () => {
  for (const n of K.CLIP_NAMES) { if (n === 'handshake') continue; const {plans, errors} = K.planCast([{who: 'a', pos: [0, 0, 0], yaw: 0, act: [{t: 'gesture', clip: n, at: .1}]}], {dur: 3}); assert.deepEqual(errors, []);
    for (const t of [0, .3, .8, 1.5, 2.5]) { const s = K.sampleActor(plans.a, t, {plans}); for (const v of Object.values(s.sample.pivots)) assert.ok(v.every(Number.isFinite), n); } }
  const c = K.CLIPS.cheer.f(.3); for (const z of [c.leftShoulder[2], c.rightShoulder[2]]) { const deg = Math.abs(z) / K.D; assert.ok(deg > 110 && deg < 150, `cheer arm ${deg.toFixed(0)}° from hanging (a V, not straight out at 90°, not straight up)`); }
  assert.ok(K.CLIPS.point.f(.07).rightShoulder[0] > 0 && K.CLIPS.point.f(.5).rightShoulder[0] < -1.3, 'point: back first, then out');
  assert.ok(K.planCast([{who: 'a', pos: [0, 0, 0], yaw: 0, act: [{t: 'gesture', clip: 'dab', at: .1}]}]).errors.length === 1);
});

test('alive: breathing + blinks every 2-5 s + eye darts; two actors never in sync', () => {
  const b = K.blinkTimes(11, 0, 60); assert.ok(b.length >= 10); for (let i = 1; i < b.length; i++) { const g = b[i] - b[i - 1]; assert.ok(g >= 2 - 1e-9 && g <= 5 + 1e-9, `blink gap ${g}`); }
  let darts = 0, diff = 0; for (let t = 0; t < 20; t += 1 / 30) { const a = K.alive(11, t), c = K.alive(12, t); if (a.dart) darts++; diff += Math.abs(a.headYaw - c.headYaw) + Math.abs(a.dy - c.dy); }
  assert.ok(darts > 0 && diff > 1, 'eye darts happen, two seeds differ');
  const s0 = K.sampleActor(K.planCast([{who: 'x', pos: [0, 0, 0], yaw: 0}]).plans.x, 1.1), s1 = K.sampleActor(K.planCast([{who: 'x', pos: [0, 0, 0], yaw: 0}]).plans.x, 2.3);
  assert.notDeepEqual(s0.sample.pivots.head, s1.sample.pivots.head, 'a held actor still moves');
});

test('crowds: ≥ 4 idle variants, talkers paired with a neighbour, lookers, no neighbours in sync', () => {
  const m = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) m.push({x: i * 2.2 + (j % 2) * .7, z: j * 2.4, i: m.length});
  const A = K.crowdAssign(m, {seed: 3, target: true}); assert.ok(new Set(A.map(a => a.variant)).size >= 4, [...new Set(A.map(a => a.variant))].join());
  for (const [i, a] of A.entries()) if (a.variant === 'talk') { assert.ok(a.partner >= 0 && A[a.partner].partner === i); assert.ok(Math.hypot(m[i].x - m[a.partner].x, m[i].z - m[a.partner].z) < 4); }
  assert.ok(A.some(a => a.variant === 'look')); assert.deepEqual(K.crowdSyncPairs(m, A), []);
  const q = K.crowdMotion(m[0], A[0], 1.3), r = K.crowdMotion(m[1], A[1], 1.3); assert.notDeepEqual(q, r);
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
