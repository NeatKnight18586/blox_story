// engine/camrecipe.js — the CAMERA.md recipe (opt-in `camera: gneef`): cuts on stressed words, punch-ins, push-in / push-out sizes, dutch only on hook + tension, tilt/pan cap, fg placement.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beatOf, splitCuts, recipeFor, poseAt, sizeFactor, capRotMoves, fgPlace, stressedWords, pitchOf, sizePct, PUNCH} from '../../engine/camrecipe.js';
import {readFileSync} from 'node:fs';

test('beats: calm / story / action from the mood', () => {
  assert.equal(beatOf('awe'), 'calm'); assert.equal(beatOf('payoff'), 'calm'); assert.equal(beatOf('comedy'), 'story'); assert.equal(beatOf('tension'), 'action');
});
test('cuts land on stressed words, respect the minimum length, punch in 0 → .15 → .32', () => {
  const st = [{t: 1.2}, {t: 2.0}, {t: 3.1}], w = [.3, .8, 1.2, 1.6, 2.0, 2.6, 3.1, 3.5].map(t => ({t}));
  const c = splitCuts({t0: 0, t1: 4, mood: 'fun'}, st, w);
  assert.ok(c.length >= 3 && c.length <= 5, `story beat ~1 s cuts: ${c.length}`);
  for (const k of c.slice(1)) assert.ok(w.some(x => Math.abs(x.t - k.t0) < 1e-9), 'every cut starts on a word onset');
  for (const k of c) assert.ok(k.dur >= .5 - 1e-9, 'story min length');
  assert.deepEqual(c.slice(0, 3).map(k => k.punch), PUNCH);
  const calm = splitCuts({t0: 0, t1: 1.6, mood: 'awe'}, st, w); assert.equal(calm.length, 1, 'a short calm setup stays one cut');
  const ex = splitCuts({t0: 0, t1: 4, mood: 'awe'}, st, w, {at: [2.0]}); assert.deepEqual(ex.map(k => k.t0), [0, 2]);
});
test('push-in grows the subject 2–10 %, push-out shrinks it, punch is same angle', () => {
  const base = {p: [0, 3, -10], t: [0, 4, 0], fov: 50};
  const r = recipeFor({punch: 0}, {mood: 'emotion'}); assert.equal(r.move, 'push-in'); assert.ok(r.amount >= .02 && r.amount <= .1); assert.equal(r.roll, 0, 'no dutch on calm');
  const a = poseAt(base, r, 0), b = poseAt(base, r, 1); assert.ok(b.dist < a.dist, 'dolly in');
  assert.ok(Math.abs(a.dist / b.dist - (1 + r.amount)) < 1e-3, 'subject grows by the amount');
  const o = recipeFor({punch: 0}, {mood: 'emotion', move: 'out'}); assert.ok(poseAt(base, o, 1).dist > poseAt(base, o, 0).dist, 'push-out');
  const p = recipeFor({punch: .15}, {mood: 'fun'}), q = poseAt(base, p, 0); const dir = v => { const d = [v.t[0] - v.p[0], v.t[1] - v.p[1], v.t[2] - v.p[2]], l = Math.hypot(...d); return d.map(x => x / l); };
  assert.deepEqual(dir(q).map(x => +x.toFixed(4)), dir(a).map(x => +x.toFixed(4)), 'punch keeps the angle'); assert.ok(Math.abs(sizeFactor(p, 0) - 1.15) < 1e-9);
  const L = recipeFor({punch: .15}, {mood: 'fun', lens: true}), lq = poseAt(base, L, 0); assert.deepEqual(lq.p, base.p); assert.ok(lq.fov < base.fov, 'lens punch');
});
test('dutch 8–15° only on the hook and tension; tilt/pan capped at 1 per 4 cuts', () => {
  assert.ok(Math.abs(recipeFor({}, {mood: 'tension'}).roll) >= 8 && Math.abs(recipeFor({}, {mood: 'tension'}).roll) <= 15);
  assert.ok(Math.abs(recipeFor({}, {mood: 'awe', hook: true}).roll) >= 8); assert.equal(recipeFor({}, {mood: 'fun'}).roll, 0);
  const rs = ['tilt', 'pan', 'push', 'push', 'tilt', 'push', 'pan'].map(m => recipeFor({}, {mood: 'awe', move: m})), down = capRotMoves(rs);
  assert.deepEqual(down, [1, 6]); assert.equal(rs.filter(r => r.move === 'tilt' || r.move === 'pan').length, 2);
  const tl = recipeFor({}, {mood: 'awe', move: 'tilt'}), base = {p: [0, 3, -10], t: [0, 4, 0], fov: 50}; assert.ok(poseAt(base, tl, 1).t[1] > poseAt(base, tl, 0).t[1], 'tilt up');
});
test('foreground layer sits in front of the lens on the asked lower side', () => {
  const pose = {p: [0, 3, -10], t: [0, 3, 0], fov: 50}, f = fgPlace(pose, 'rope', 1), g = fgPlace(pose, 'rail', -1);
  assert.ok(f.at[2] > -10 && f.at[2] < -8, 'about 1.6 studs in front'); assert.ok(f.at[1] < 3, 'below the lens axis'); assert.ok(f.at[0] < 0, 'frame right (camera looks +z, right = -x)');
  assert.ok(g.at[1] < f.at[1], 'the rail lies across the bottom');
  assert.equal(pitchOf({p: [0, 3, 0], t: [0, 4, 10]}), 5.7); assert.ok(sizePct({p: [0, 3, -10], t: [0, 3, 0], fov: 50}, [0, 5, 0], [0, 0, 0]) > 40);
});
test('stressed words come from the cues *marks*', () => {
  const cues = JSON.parse(readFileSync('stories/sea-rope/cues.json', 'utf8')), s = stressedWords(cues);
  assert.ok(s.length >= 8, `${s.length} stressed words`); assert.equal(s[0].n, 'rope'); assert.ok(Math.abs(s[0].t - 1.76) < 1e-6);
});
