// tests/v2/golden-shots.test.js — GOLDEN SHOTS (owner 2026-12-10): approved set compositions can't silently break. Every approved shot in golden-shots.json is recomputed with the CURRENT code
// (engine/shotkit.js setupCamera from the stored spec + actor inputs) and must give the stored camera; its stored 270x480 thumbnail must still match its hash. The harness itself is proven below
// with a synthetic shot (never written to golden-shots.json): the test must FAIL when a template number moves.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {setupCamera, COMPOSITION} from '../../engine/shotkit.js';
import {decodePng, encodePng, thumb, dhash, hamming} from '../../scripts/v2/png.js';

const G = JSON.parse(readFileSync(new URL('./golden-shots.json', import.meta.url), 'utf8')), root = new URL('../../', import.meta.url);
const recompute = (s, spec = null) => setupCamera(s.spec.setup, s.inputs.map(a => ({id: a.id, eyes: a.eyes, headH: a.headH, feetY: a.feetY})), {facing: (th => [Math.sin(th), Math.cos(th)])(Math.atan2(s.inputs[0].facing[0], s.inputs[0].facing[1]) - (s.spec.turn ?? 0) * Math.PI / 180), yawVariant: s.spec.yaw, aspect: s.spec.aspect, spec: spec ?? s.spec.params ?? null});   // params = the frame's own screen-term numbers (sets.json frame.spec)
const drift = (a, b) => Math.max(...a.position.map((v, i) => Math.abs(v - b.position[i])), ...a.target.map((v, i) => Math.abs(v - b.target[i])), Math.abs(a.fov - b.fov));
const synthetic = () => { const act = (id, x, z, h = 5) => ({id, eyes: [x, h - .6, z], headH: 1.2, feetY: 0, facing: [0, -1]}), inputs = [act('HERO', 1.2, 0), act('SISTER', -1.2, 0, 4.2), act('KNOTMASTER', 0, 1.6, 5.4)], spec = {setup: 'MED', yaw: 25, aspect: 9 / 16};
  const s = {id: 'synthetic', spec, inputs}; s.camera = {...recompute(s).cam}; return s; };

test('every approved golden shot still composes to its stored camera', () => {
  for (const s of G.shots) { const r = recompute(s); assert.ok(drift(r.cam, s.camera) <= G.tol.cam, `${s.id}: camera moved ${drift(r.cam, s.camera).toExponential(2)} studs (tol ${G.tol.cam}) - a composition change broke an approved shot`); }
});
test('every approved golden shot keeps its 270x480 thumbnail and hash', () => {
  for (const s of G.shots) { const f = new URL(s.thumb, root); assert.ok(existsSync(f), `${s.id}: thumbnail ${s.thumb} missing`); const t = decodePng(readFileSync(f)); assert.deepEqual([t.w, t.h], [270, 480], s.id + ' thumbnail size'); assert.ok(hamming(dhash(t), s.hash) <= G.tol.hamming, s.id + ': thumbnail does not match its hash'); }
});
test('the harness catches a regression: the synthetic shot passes now and FAILS once a template number moves', () => {
  const s = synthetic(); assert.ok(drift(recompute(s).cam, s.camera) <= G.tol.cam, 'unchanged code reproduces the camera');
  const moved = recompute(s, {...COMPOSITION.MED, fov: COMPOSITION.MED.fov + 3}); assert.ok(drift(moved.cam, s.camera) > G.tol.cam * 100, 'a fov change of 3 degrees is caught');
  const moved2 = recompute(s, {...COMPOSITION.MED, xs: [.25, .75]}); assert.ok(drift(moved2.cam, s.camera) > G.tol.cam * 100, 'a screen-position change is caught');
});
test('the thumbnail hash separates a moved composition from a still one', () => {
  const mk = (cx) => { const w = 540, h = 960, rgb = Buffer.alloc(w * h * 3, 40); for (let y = 200; y < 700; y++) for (let x = cx - 60; x < cx + 60; x++) { const i = (y * w + x) * 3; rgb[i] = 220; rgb[i + 1] = 180; rgb[i + 2] = 120; } return {w, h, rgb}; };
  const a = dhash(thumb(mk(200))), a2 = dhash(thumb(decodePng(encodePng(mk(200))))), b = dhash(thumb(mk(380)));
  assert.equal(hamming(a, a2), 0, 'a PNG round trip is lossless'); assert.ok(hamming(a, b) > G.tol.hamming, 'a subject moved across the frame exceeds the tolerance: ' + hamming(a, b));
});
test('the golden file is well formed: tolerances, and every entry complete', () => {
  assert.ok(G.tol.cam > 0 && G.tol.hamming > 0); for (const s of G.shots) for (const k of ['id', 'spec', 'inputs', 'camera', 'thumb', 'hash']) assert.ok(s[k] != null, `${s.id}: ${k} missing`);
});
