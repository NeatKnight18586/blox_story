// tests/v2/shotkit.test.js — the SHOT KIT framing math (engine/shotkit.js): group framing fits every box, anchor framing, deoccluder slides, moves are pure in t, scale rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import {groupFrame, anchorFrame, viewDir, corners, heightFrac, deocclude, movePose, solveShot, sequenceRules, pickVariants, partBox, fitFov, SHOT_TYPES} from '../../engine/shotkit.js';
import {project} from '../../engine/cine.js';

const box = (c, s) => ({min: [c[0] - s[0] / 2, c[1], c[2] - s[2] / 2], max: [c[0] + s[0] / 2, c[1] + s[1], c[2] + s[2] / 2]});
const inside = (cam, bs, fill, aspect = 9 / 16) => bs.flatMap(corners).every(p => { const s = project(cam, p, aspect); return s.z > 0 && Math.abs(s.x) <= fill + 1e-6 && Math.abs(s.y) <= fill + 1e-6; });

test('group framing: every corner of every subject inside the fill, from several angles, tight on at least one edge', () => {
  const bs = [box([0, 0, 0], [2, 5, 1]), box([4, 0, 1], [2, 5, 1]), box([-3, 0, -2], [1.7, 4.2, 1])];
  for (const [yaw, el] of [[0, 5], [35, 38], [-60, 20], [180, 60], [10, 86]]) {
    const cam = groupFrame(bs, {dir: viewDir(yaw, el), fov: 40, fill: .85});
    assert.ok(inside(cam, bs, .85), `yaw ${yaw} el ${el}: a corner left the frame`);
    const m = Math.max(...bs.flatMap(corners).map(p => { const s = project(cam, p, 9 / 16); return Math.max(Math.abs(s.x), Math.abs(s.y)); }));
    assert.ok(m > .85 * .8, `yaw ${yaw} el ${el}: framing not tight (max ndc ${m.toFixed(2)})`);
  }
});
test('group framing: centred (the screen bounds are balanced)', () => {
  const bs = [box([10, 0, 0], [2, 5, 1]), box([16, 0, 3], [2, 5, 1])], cam = groupFrame(bs, {dir: viewDir(20, 10), fov: 34, fill: .8});
  const P = bs.flatMap(corners).map(p => project(cam, p, 9 / 16)), x0 = Math.min(...P.map(s => s.x)), x1 = Math.max(...P.map(s => s.x)), y0 = Math.min(...P.map(s => s.y)), y1 = Math.max(...P.map(s => s.y));
  assert.ok(Math.abs(x0 + x1) < .08 && Math.abs(y0 + y1) < .08, `off centre: x ${x0.toFixed(2)}..${x1.toFixed(2)} y ${y0.toFixed(2)}..${y1.toFixed(2)}`);
});
test('part boxes: waist up and head only for actors, whole box for things', () => {
  const b = box([0, 0, 0], [2, 5, 1]);
  assert.equal(partBox(b, 'waist', 'actor').min[1], 5 - .55 * 5); assert.ok(partBox(b, 'head', 'actor').min[1] > 3.7); assert.deepEqual(partBox(b, 'head', 'thing'), b);
});
test('anchor framing: the anchor is >= 1/6 of the frame height and the spectacle is in frame', () => {
  const hero = box([0, 0, 0], [2, 5, 1]), ship = box([0, -6, -60], [30, 40, 90]);
  const cam = anchorFrame(hero, [ship], {dir: {yaw: 20, el: 25}, fov: 50, anchorH: .22, fovMax: 85});
  assert.ok(heightFrac(cam, hero) >= 1 / 6, 'anchor too small ' + heightFrac(cam, hero).toFixed(3));
  assert.ok(inside(cam, [ship], .95) || cam.fov >= 84.9, 'spectacle outside the frame and fov not at its cap');
});
test('fitFov: the zoom that fits the points from a fixed position', () => {
  const pts = corners(box([0, 0, -20], [4, 4, 4])), f = fitFov(pts, [0, 2, 0], [0, 2, -20], 9 / 16, .9);
  assert.ok(pts.every(p => { const s = project({position: [0, 2, 0], target: [0, 2, -20], fov: f}, p, 9 / 16); return Math.abs(s.x) <= .9 + 1e-6 && Math.abs(s.y) <= .9 + 1e-6; }));
});
test('deoccluder: slides forward along the view ray until the wall is behind the camera; never reports a blocked pose as ok', () => {
  const base = {position: [0, 2, 20], target: [0, 2, 0], fov: 40}, wallZ = 14;   // a wall at z = 14 between camera and subject
  const ctx = {test: p => ({blocked: p.position[2] > wallZ ? ['HERO'] : [], clear: Math.abs(p.position[2] - wallZ)})};
  const r = deocclude((u, s) => movePose(base, {kind: 'static'}, u, s), ctx, {step: .5});
  assert.ok(r.ok); assert.ok(20 - r.slide <= wallZ - 2 + 1e-9, 'not 2 studs clear: z ' + (20 - r.slide)); assert.ok(r.slide > 0, 'forward first');
  const bad = deocclude((u, s) => movePose(base, {kind: 'static'}, u, s), {test: () => ({blocked: ['HERO'], clear: 0})});
  assert.equal(bad.ok, false);
});
test('moves: pure in t (same lt → same pose), slow (push travel = k x distance), the orbit is centred on the base pose', () => {
  const S = [{name: 'A', box: box([0, 0, 0], [2, 5, 1]), kind: 'actor'}, {name: 'B', box: box([3, 0, 0], [2, 5, 1]), kind: 'actor'}];
  for (const kind of ['static', 'push', 'rise', 'orbit', 'drift']) {
    const s = solveShot({type: 'GROUP', subjects: ['A', 'B'], move: {kind}, dur: 3}, S);
    assert.ok(s.ok); assert.deepEqual(s.sample(1.234), s.sample(1.234)); assert.deepEqual(s.sample(-1), s.sample(0)); assert.deepEqual(s.sample(9), s.sample(3));
    const a = s.sample(0).position, b = s.sample(3).position, d = Math.hypot(...[0, 1, 2].map(k => s.base.target[k] - s.base.position[k])), tr = Math.hypot(...[0, 1, 2].map(k => b[k] - a[k]));
    assert.ok(tr <= .2 * d + 1e-9, `${kind}: travel ${tr.toFixed(2)} > 20 % of the distance (no long flights)`);
    if (kind === 'orbit') { const m = s.sample(1.5).position; assert.ok(Math.hypot(...[0, 1, 2].map(k => m[k] - s.base.position[k])) < 1e-6); }
  }
});
test('solveShot: a missing subject is a hard failure naming it (no stand-in)', () => {
  const r = solveShot({type: 'CLOSE', subjects: ['SISTER']}, [{name: 'HERO', box: box([0, 0, 0], [2, 5, 1]), kind: 'actor'}]);
  assert.equal(r.ok, false); assert.deepEqual(r.missing, ['SISTER']);
  assert.throws(() => solveShot({type: 'NOPE', subjects: []}, []));
});
test('CLOSE frames the head big; GROUP keeps every character >= 1/6 of the frame height', () => {
  const S = [{name: 'HERO', box: box([0, 0, 0], [2, 5, 1]), kind: 'actor'}, {name: 'SISTER', box: box([3, 0, 1], [1.7, 4.25, .85]), kind: 'actor'}];
  const c = solveShot({type: 'CLOSE', subjects: ['HERO']}, S).sample(0); assert.ok(heightFrac(c, partBox(S[0].box, 'head', 'actor')) > .4);   // 9:16: a square head box fills ~fill x aspect of the height
  const g = solveShot({type: 'GROUP', subjects: ['HERO', 'SISTER']}, S).sample(0); for (const s of S) assert.ok(heightFrac(g, s.box) >= 1 / 6);
});
test('scale rules: story >= 1/6, spectacle needs an anchor, no two consecutive sizes', () => {
  assert.equal(sequenceRules([{row: 1, size: 'W', beat: 'spectacle', anchorH: .2}, {row: 2, size: 'CU', beat: 'story', chars: {HERO: .5}}]).pass, true);
  const r = sequenceRules([{row: 1, size: 'W', beat: 'spectacle', anchorH: .05}, {row: 2, size: 'W', beat: 'story', chars: {HERO: .1}}]);
  assert.equal(r.fails.length, 3);
  assert.deepEqual(Object.keys(SHOT_TYPES), ['DRONE_WIDE', 'GROUP', 'CLOSE', 'DETAIL', 'TOPDOWN']);
});
test('pickVariants: best passing variant, never the same size as the previous pick', () => {
  const p = pickVariants([{row: 1, variants: [{v: 'a', pass: true, size: 'W', score: 1}, {v: 'b', pass: true, size: 'M', score: .5}]}, {row: 2, variants: [{v: 'a', pass: true, size: 'W', score: 2}, {v: 'b', pass: true, size: 'CU', score: .1}]}]);
  assert.deepEqual(p.map(q => q.pick), ['a', 'b']); assert.ok(p.every(q => q.pass));
});

import {groupRule, depthBands, staggerOffsets, isGroupShot, GROUP_RULE} from '../../engine/shotkit.js';
test('GROUP RULE: passes a staggered full-body group, names every failing number', () => {
  const ok = {sil: .27, each: [{id: 'A', face: 1, unocc: .97, cut: false}, {id: 'B', face: 1, unocc: .9, cut: false}, {id: 'C', face: 1, unocc: .86, cut: false}], depths: [10, 12.5, 15]};
  assert.ok(groupRule(ok).pass);
  const bad = groupRule({sil: .15, each: [{id: 'A', face: .8, unocc: .8, cut: true}, {id: 'B', face: 1, unocc: .9}], depths: [10, 10.2]});
  assert.ok(!bad.pass); for (const w of ['silhouette', 'A: face', 'A: body', 'A: cut', 'staggered']) assert.ok(bad.fails.some(f => f.includes(w)), w);
  assert.ok(!groupRule({sil: .3, each: [], depths: []}).pass, 'missing numbers fail, never assumed');
});
test('GROUP RULE: depth bands + stagger offsets + group shots are framed full body', () => {
  assert.equal(depthBands([10, 10.2, 10.3]).bands, 1); assert.equal(depthBands([10, 12, 14.5]).bands, 3);
  const o = staggerOffsets(3); assert.equal(o.length, 3); assert.ok(new Set(o.map(p => p[1])).size === 3, 'front / middle / back');
  const S = [{name: 'A', kind: 'actor', box: box([0, 0, 0], [2, 5, 1])}, {name: 'B', kind: 'actor', box: box([3, 0, 0], [2, 5, 1])}];
  assert.ok(isGroupShot({type: 'GROUP', subjects: ['A', 'B']}, S)); assert.ok(!isGroupShot({type: 'GROUP', subjects: ['A']}, S)); assert.ok(!isGroupShot({type: 'CLOSE', subjects: ['A', 'B']}, S));
  const full = solveShot({type: 'GROUP', subjects: ['A', 'B'], angle: {yaw: 0, el: 8}}, S), one = solveShot({type: 'GROUP', subjects: ['A'], angle: {yaw: 0, el: 8}}, S);
  assert.ok(full.base.dist > one.base.dist * .9 && inside(full.base, S.map(s => s.box), .86), 'both bodies fully inside the frame (nobody cut)');
  assert.equal(GROUP_RULE.sil, .25);
});
