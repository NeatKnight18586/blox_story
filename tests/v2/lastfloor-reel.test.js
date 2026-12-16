// REEL 1 (THE LAST FLOOR): the opt-in lastfloor preset — BRIEF → spec, camera moves, tile picks, segment pages. Pure.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {parseBrief, briefToSpec} from '../../scripts/v2/brief2spec.js';
import {segmentSpec} from '../../scripts/v2/segments.js';
import {camMove, tileAt, SETUPS, PAGES, MOVES} from '../../engine/presets/lastfloor.js';
import {synthCues} from '../../stories/last-floor/make_cues.js';

const brief = parseBrief(readFileSync('stories/last-floor/BRIEF.md', 'utf8')), cues = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8'));

test('the BRIEF converts to 45 shots on the four pages, every setup a known tile on its own page', () => {
  const {spec, errors} = briefToSpec(brief, cues, undefined, {slug: 'last-floor'});
  assert.deepEqual(errors, []); assert.equal(spec.preset, 'lastfloor'); assert.equal(spec.shots.length, 45);
  assert.deepEqual(spec.locations, ['lfBase', 'lfHigh', 'lfTiers', 'lfGiant']);
  for (const s of spec.shots) { assert.ok(SETUPS[s.setup], s.id); assert.equal(SETUPS[s.setup].page, s.loc, s.id); if (s.then) assert.equal(SETUPS[s.then].page, s.loc, s.id); assert.ok(MOVES.includes(s.move), s.id); }
  assert.deepEqual(spec.shots.slice(0, 3).map(s => s.setup), ['R1a', 'R2b', 'R3b']);   // rows 1–3: the approved hook cameras
  for (let i = 1; i < spec.shots.length; i++) assert.ok(spec.shots[i].at > spec.shots[i - 1].at);
  assert.ok(Array.isArray(spec.creatures) && spec.creatures.every(c => c.loc === 'lfGiant'));
  for (const L of spec.locations) { const f = `parts/locations/${L}.json`; assert.ok(existsSync(f), f); assert.equal(JSON.parse(readFileSync(f, 'utf8')).page, PAGES[L].page); assert.doesNotThrow(() => segmentSpec(spec, L, {})); }
});

test('the cues: the owner\'s voice aligned (BOARD REEL step 0; the synthetic REEL 1 cues replaced), every script word in order', () => {
  assert.notEqual(cues.synthetic, true); assert.ok(Math.abs(cues.duration - 114.73) < .05);
  const norm = w => w.toLowerCase().replace(/[^a-z0-9']/g, ''), script = readFileSync('stories/last-floor/script.txt', 'utf8').split(/\s+/).map(norm).filter(Boolean);
  const got = cues.lines.flatMap(l => l.words.map(w => norm(w.w))); assert.deepEqual(got, script);
  const t = cues.lines.flatMap(l => l.words.map(w => w.start)); for (let i = 1; i < t.length; i++) assert.ok(t[i] >= t[i - 1]);
  assert.equal(synthCues(readFileSync('stories/last-floor/script.txt', 'utf8')).synthetic ?? true, true);   // make_cues.js stays the synthetic tool
});

test('camMove: static keeps the pose, push closes in, drift / rise move lens and target together', () => {
  const P = {position: [0, 0, 0], target: [0, 0, -100], fov: 40};
  assert.deepEqual(camMove(P, 'static', .7), P); assert.deepEqual(camMove(P, 'tile', .7), P);
  assert.ok(camMove(P, 'push', 1).position[2] < -13); assert.equal(camMove(P, 'push', 0).position[2], 0);
  assert.ok(camMove(P, 'pull', 1).position[2] > 9);
  const d = camMove(P, 'drift', 1); assert.equal(d.position[0] - P.position[0], d.target[0] - P.target[0]);
  const r = camMove(P, 'rise', 0); assert.ok(r.position[1] < 0); assert.ok(camMove(P, 'rise', 1).position[1] > 0);
});

test('tileAt: the `then` setup from thenU on; the H6 strip stepped by u', () => {
  assert.equal(tileAt({setup: 'WHITE_W1', then: 'GOLD_W1', thenU: .8}, .5), 'WHITE_W1');
  assert.equal(tileAt({setup: 'WHITE_W1', then: 'GOLD_W1', thenU: .8}, .9), 'GOLD_W1');
  assert.equal(tileAt({setup: 'H6'}, 0), 'H6a'); assert.equal(tileAt({setup: 'H6'}, 1), 'H6f');
});
