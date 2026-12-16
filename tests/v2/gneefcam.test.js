// REEL 2 (THE LAST FLOOR fix round): the Gneef camera standard (docs/CAMERA.md) as pure cut planning + camera math (engine/presets/gneefcam.js)
// and the lastfloor Brief's opt-in `camera: gneef` expansion (engine/presets/lastfloor.js gneefExpand) on the committed episode.json.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GNEEF, splitBeat, planCuts, dollyK, punchFov, cutPose, growth, frameLow, reelLines} from '../../engine/presets/gneefcam.js';
import {parseSetup, SETUPS} from '../../engine/presets/lastfloor.js';

test('splitBeat: cuts land LEAD before stressed words, every cut within [min, max]', () => {
  const s = splitBeat({a: 10, b: 16, mood: 'fun', stressed: [12.5, 14.2], words: [10.4, 11, 11.7, 12.5, 13.1, 13.8, 14.2, 15, 15.6]});
  assert.equal(s[0], 10); assert.ok(s.includes(+(12.5 - GNEEF.lead).toFixed(3)) && s.includes(+(14.2 - GNEEF.lead).toFixed(3)));
  const all = [...s, 16]; for (let i = 0; i < s.length; i++) { const L = all[i + 1] - all[i]; assert.ok(L >= GNEEF.min.story - 1e-9 && L <= GNEEF.max + 1e-9, `cut ${i} ${L}`); }
  assert.equal(splitBeat({a: 0, b: 1.2, mood: 'awe', stressed: [.6], words: [.3, .6]}).length, 1);   // a calm 1.2 s beat stays one cut
  assert.ok(splitBeat({a: 0, b: 3, mood: 'tension', pace: 'action', words: [.4, .8, 1.2, 1.6, 2, 2.4]}).length >= 4);   // an action burst cuts fast
});

test('planCuts: punch-ins on one setup, never the same setup + size twice in a row (also across beats), dutch only when asked', () => {
  const st = {cut: 0, sinceTilt: 99, roll: 0, last: null};
  const a = planCuts({setups: ['X'], mood: 'fun', dutch: true}, 4, st), b = planCuts({setups: ['X'], mood: 'fun'}, 2, st);
  const all = [...a, ...b]; for (let i = 1; i < all.length; i++) assert.ok(!(all[i].setup === all[i - 1].setup && all[i].punch === all[i - 1].punch), `cut ${i} repeats`);
  for (const c of all) assert.ok(c.punch === 0 || (c.punch >= .1 && c.punch <= .2));
  for (const c of a) assert.ok(Math.abs(c.roll) >= 8 && Math.abs(c.roll) <= 15); for (const c of b) assert.equal(c.roll, 0);
  assert.ok(a.slice(1).some(c => Math.sign(c.roll) !== Math.sign(a[0].roll)));   // the dutch alternates
  const pulled = planCuts({setups: ['Y'], mood: 'emotion', pull: true}, 2, st); for (const c of pulled) assert.equal(c.move, 'pull');
});

test('camera math: dolly share for a growth, punch fov, push grows the subject by g, the low frame looks up', () => {
  assert.ok(Math.abs(dollyK(.06) - .0566) < 1e-3);
  const f = punchFov(40, .15), k = Math.tan(40 * Math.PI / 360) / Math.tan(f * Math.PI / 360); assert.ok(Math.abs(k - 1.15) < 1e-9);
  const P0 = {position: [0, 0, 10], target: [0, 0, 0], fov: 40}, end = cutPose(P0, {move: 'push', amt: .06}, 1, 10), d1 = Math.hypot(...end.position);
  assert.ok(Math.abs(10 / d1 - 1.06) < 1e-9, 'subject × 1.06');
  const pe = cutPose(P0, {move: 'pull', amt: .05}, 1, 10); assert.ok(Math.abs(10 / Math.hypot(...pe.position) - 1 / 1.05) < 1e-9);
  assert.ok(Math.abs(growth({move: 'push', amt: .06}) - .06) < 1e-12 && growth({move: 'pull', amt: .05}) < 0);
  const L = frameLow({foot: [0, 0, 0], H: 5, headW: 1.2, dir: [0, 1]}, 'mcu', 'knee'); assert.ok(L.upDeg > 5, 'looks up'); assert.ok(L.position[1] < 2, 'knee height');
  const w = 2 * L.d * Math.tan(L.fov * Math.PI / 360) * 9 / 16; assert.ok(1.2 / w >= .25 && 1.2 / w <= .4, 'face 25–40 % of the frame width');
});

test('lastfloor REEL 2: the committed episode.json meets the camera standard (setups ≤ 45, ~80–110 cuts, every cut moves, the rows it names)', () => {
  const spec = JSON.parse(readFileSync('stories/last-floor/episode.json', 'utf8')); if (spec.camera !== 'gneef') return;
  const sh = spec.shots, keys = new Set(sh.map(s => s.setupKey)), lens = sh.map((s, i) => (sh[i + 1]?.at ?? spec.end) - s.at);
  assert.ok(keys.size <= 45, `setups ${keys.size}`); assert.ok(sh.length >= 80 && sh.length <= 115, `cuts ${sh.length}`);
  for (const s of sh) { assert.ok(['push', 'pull', 'tilt', 'pan'].includes(s.cam.move), s.id); assert.ok(SETUPS[s.setup], s.id + ' setup'); }
  const rowsOf = s => s.rows; const dutchRows = new Set([1, 2, 29, 30, 31, 32, 33, 41, 42]), pullRows = new Set([14, 36, 37, 38, 50]);
  for (const s of sh) { if (s.cam.roll) assert.ok(rowsOf(s).some(r => dutchRows.has(r)), `${s.id} dutch outside the hook / tension rows`); if (s.cam.move === 'pull') assert.ok(rowsOf(s).some(r => pullRows.has(r)), `${s.id} push-out outside the sad / reveal rows`); }
  for (let i = 1; i < sh.length; i++) assert.ok(!(sh[i].setupKey === sh[i - 1].setupKey && sh[i].cam.punch === sh[i - 1].cam.punch), `${sh[i].id}: same setup + size as ${sh[i - 1].id}`);
  const tilts = sh.map((s, i) => ['tilt', 'pan'].includes(s.cam.move) ? i : -1).filter(i => i >= 0); for (let k = 1; k < tilts.length; k++) assert.ok(tilts[k] - tilts[k - 1] >= 4);
  assert.ok(sh.filter(s => s.cam.fg).length / sh.length > .5, 'a foreground layer on most cuts'); assert.ok(Math.min(...lens) >= .3);
  // fix 1: outside rows 1–3 and the bookends (44, 50) no beat reuses another beat's setup
  const owner = new Map(); for (const s of sh) { if (s.rows.some(r => [1, 2, 3, 44, 50].includes(r))) continue; const o = owner.get(s.setupKey); assert.ok(!o || o === s.beat, `${s.setupKey} in ${o} and ${s.beat}`); owner.set(s.setupKey, s.beat); }
  assert.ok(reelLines(sh, spec.end).length === sh.length + 2);
});

test('parseSetup reads the recipe tokens', () => {
  assert.deepEqual(parseSetup('FREF/knee/ms/town/az-30'), {id: 'FREF', height: 'knee', size: 'ms', az: -30, town: true});
  assert.equal(parseSetup('R1a/zz').bad, 'zz');
});
