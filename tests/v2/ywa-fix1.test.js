// tests/v2/ywa-fix1.test.js — YWA-FIX-1: the reel v2 fix round is wired through the one reel path (marks resolved, stress words, life, sfx, the gags).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseBrief} from '../../scripts/v2/brief2spec.js';
import {ywaReelSpec, stressTimes} from '../../scripts/v2/ywa-reel-spec.js';
import {cueWords} from '../../engine/plancheck6.js';
const brief = parseBrief(readFileSync('stories/you-win-again/BRIEF.md', 'utf8')), cues = JSON.parse(readFileSync('stories/you-win-again/cues.json', 'utf8')), script = readFileSync('stories/you-win-again/script.txt', 'utf8');
const r = ywaReelSpec(brief, cues, {slug: 'you-win-again', words: cueWords(cues), script}), S = r.spec.ywaReel.shots, by = n => S.find(s => s.n === n), json = o => JSON.stringify(o);
test('stressed words of script.txt (*word*) get times; every shot has a punch', () => {
  const st = stressTimes(script, cues), starred = (script.match(/\*[^*]+\*/g) ?? []).map(x => x.split(/\s+/).length).reduce((a, b) => a + b, 0);
  assert.equal(st.length, starred); assert.ok(st.every(x => Number.isFinite(x.t)));
  for (const s of S) assert.ok(s.punch.length >= 1, 'punch ' + s.n); assert.ok(by(2).stress.length >= 2); });
test('no unresolved @ marks reach the stage page', () => { for (const s of S) assert.ok(!/"@/.test(json(s.views)), 'marks in shot ' + s.n); });
test('every shot has living actors or a living crowd (idle sway is on unless sway: 0)', () => { for (const s of S) assert.ok(s.views.every(v => (v.stage.actors ?? []).some(a => a.sway !== 0) || v.stage.pet || v.stage.dial || v.stage.props?.length || (v.stage.set === 'TH' && !v.stage.hideCrowd)), 'life in shot ' + s.n); });
test('the gags + beats from the fix list are staged', () => {
  assert.ok(json(by(9).views).includes('"sweep"'), 'D3 minotaur turns'); assert.ok(json(by(12).views).includes('"look":"chariot"'), 'D3 head follows the bus');
  assert.ok(json(by(23).views).includes('"turn"'), 'D5 crowd turns on Mae'); assert.ok(json(by(41).views).includes('statuesGone') && json(by(41).views).includes('"kids"'), 'plinths empty, kids return');
  assert.ok(json(by(40).views).includes('"headYaw"') && json(by(40).views).includes('"deg":70'), 'B3 medusa head yaw 70'); assert.ok(json(by(31).views).includes('facepalm'), 'B5 hands over eyes');
  assert.ok(by(37).views.length >= 2 && by(38).views.length >= 2, 'D7 cuts'); assert.ok(json(by(1).views).includes('"mult":1.6'), 'B1 Medusa 4x'); });
test('D6 sound cues: hiss under shot 1, a tick on each of the 4 blinks, murmur, cheer on 43, 0.7 s silence before 29', () => {
  const c = r.spec.sfxCues, n = k => c.filter(x => x[1] === k).length;
  assert.equal(n('hiss'), 1); assert.equal(n('tick'), 4); assert.ok(n('murmur') >= 3); assert.equal(n('cheer'), 1); assert.ok(Math.abs(c.find(x => x[1] === 'cheer')[0] - by(43).t0) < .01);
  const sil = r.spec.sfxSilence[0]; assert.ok(Math.abs(sil[1] - by(29).t0) < .01 && Math.abs(sil[1] - sil[0] - .7) < .01); });
