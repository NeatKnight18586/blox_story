// tests/v2/ywa-reel.test.js — YWA-REEL-1: the presets cover every BRIEF shot, every mark ref resolves, every subject exists on the stage page, brief2spec REEL mode writes a clean spec.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SHOTS, TYPE_OF_SIZE, freeSeat} from '../../engine/ywapresets.js';
import {SHOT_TYPES} from '../../engine/shotkit.js';
import {stageMark, aislePath, seats, THEATRE} from '../../parts/locations/theatre.js';
import {mark as agoraMark} from '../../parts/locations/agora.js';
import {mark as houseMark} from '../../parts/locations/house.js';
import {parseBrief} from '../../scripts/v2/brief2spec.js';
import {ywaReelSpec, syncWord, locOf} from '../../scripts/v2/ywa-reel-spec.js';
import {cueWords} from '../../engine/plancheck6.js';

const brief = parseBrief(readFileSync('stories/you-win-again/BRIEF.md', 'utf8')), cues = JSON.parse(readFileSync('stories/you-win-again/cues.json', 'utf8'));
const stage = readFileSync('engine/fixtures/greek5/greek5.js', 'utf8');
const refOk = r => { if (Array.isArray(r)) return r.length === 3; const [k, a, b] = String(r).split(':'); if (k === 'AISLE') return aislePath(+a).points[+b] != null; if (k === 'SEAT') return seats({rows: [+a]}).some(s => s.s === +b);
  const f = {TH: stageMark, AG: agoraMark, HO: houseMark}[k]; try { return !!f(a); } catch { return false; } };
test('45 BRIEF shots, each staged, size -> a shotkit type', () => {
  assert.equal(brief.rows.length, 45);
  for (const r of brief.rows) { assert.ok(SHOTS[+r['#']], 'staging for shot ' + r['#']); assert.ok(SHOT_TYPES[TYPE_OF_SIZE[r.size]], 'type for ' + r.size); } });
test('every mark ref and subject name resolves on the stage page', () => {
  for (const [n, s] of Object.entries(SHOTS)) for (const v of s.views) {
    for (const a of v.stage.actors ?? []) { assert.ok(refOk(a.at), `shot ${n} actor ${a.id} at ${a.at}`); if (a.to) assert.ok(refOk(a.to), `shot ${n} to ${a.to}`); assert.ok(new RegExp(`\\b${a.id}\\b`).test(stage) || /kid\d|folk\d/.test(a.id), 'actor id ' + a.id); }
    for (const sub of v.subjects) assert.ok(stage.includes(`'${sub}'`) || stage.includes(`${sub}:`) || stage.includes(`'${sub}':`), `subject ${sub} (shot ${n})`);
    assert.ok(SHOT_TYPES[v.type ?? 'GROUP'], 'type'); } });
test('aisle + free seat helpers are real positions', () => { assert.ok(aislePath(3).points.length > 20); assert.ok(freeSeat(5, -4)); assert.equal(THEATRE.stage.h, 3); });
test('sync words + locs parse', () => { assert.equal(syncWord('lock rows 1 · loc: TH · sync: lose to MEDUSA… forgets you'), 'medusa'); assert.equal(locOf('x · loc: ho · y'), 'HO'); });
test('REEL mode builds a spec with no errors; end = voice + 0.85', () => {
  const r = ywaReelSpec(brief, cues, {slug: 'you-win-again', words: cueWords(cues)}); assert.deepEqual(r.errors, []); assert.equal(r.spec.ywaReel.shots.length, 45);
  assert.ok(Math.abs(r.spec.end - (cues.duration + .85)) < .01); for (const s of r.spec.ywaReel.shots) assert.ok(s.dur > .5 && s.views.length >= 1); });
