// tests/v2/hookprevis2.test.js — HOOK PREVIS 2 (THE LAST FLOOR rows 2-3): the pure parts of the new opt-ins: the low ground-haze layer (engine/aerial.js preset
// lastfloor3g) and the deck cloud-shadow opacity map (parts/cloudvol.js deckOpacityMap); the plan's pinned row-2 insert placement.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AERIAL, aerialOD, aerialLowOD, aerialT} from '../../engine/aerial.js';
import {deckOpacityMap} from '../../parts/cloudvol.js';

test('lastfloor3g: a lens on the ground gets lastfloor3 EXACTLY (the low layer and the bubble are closed)', () => {
  for (const [c, p] of [[[0, 2.4, 420], [0, 600, 0]], [[160, 9, 0], [3000, 0, 2000]], [[0, 150, 0], [5000, 0, 0]]]) {
    assert.equal(aerialLowOD(c, p, AERIAL.lastfloor3g), 0); assert.equal(aerialT(c, p, AERIAL.lastfloor3g), aerialT(c, p, AERIAL.lastfloor3)); }
});
test('lastfloor3g: from Gold height the ground far below is hazier than the decks between (haze between the decks and the ground)', () => {
  const c = [0, 980, 0], P = AERIAL.lastfloor3g, deck = [400, 480, 400], ground = [800, 0, 800];
  assert.ok(aerialLowOD(c, ground, P) > 5 * aerialLowOD(c, deck, P)); assert.ok(aerialT(c, ground, P) < aerialT(c, deck, P));
  assert.ok(aerialT(c, [6000, 0, 0], P) < aerialT(c, [1500, 0, 0], P), 'the far land fades');
});
test('lastfloor3g: the low layer integral is exact (analytic = numeric along the ray)', () => {
  const P = AERIAL.lastfloor3g, c = [0, 900, 0], p = [1200, 5, -700], [rho2, Hs] = P.low, N = 20000; let s = 0; const L = Math.hypot(1200, 895, 700);
  for (let i = 0; i < N; i++) { const t = (i + .5) / N, y = c[1] + (p[1] - c[1]) * t; s += Math.exp(-y / Hs) * L / N; }
  assert.ok(Math.abs(aerialLowOD(c, p, P) - rho2 * s) < 1e-6 + 1e-4 * rho2 * s);
  assert.equal(aerialLowOD(c, p, AERIAL.lastfloor3c), 0);
});
test('deck cloud shadow: opacity in [0, 1), broken (cells + gaps), zero outside the deck, thicker along a slanted sun', () => {
  const P = {shape: 'deck', rIn: 60, a: 540, front: 130, back: 300, H: 30, seed: 25, axis: [-1, 0]}, M = deckOpacityMap(P, {res: 64}), M2 = deckOpacityMap(P, {res: 64, slant: 1.35});
  const a = [...M.alpha]; assert.ok(a.every(v => v >= 0 && v < 1)); assert.ok(a.filter(v => v > .3).length > 20, 'some thick cells'); assert.ok(a.filter(v => v < .02).length > a.length / 2, 'gaps + outside');
  assert.equal(M.alpha[0], 0, 'a corner of the square is outside the ellipse'); assert.ok(M2.alpha.reduce((s, v) => s + v, 0) > M.alpha.reduce((s, v) => s + v, 0));
});
test('row 2 insert: the placement is pinned data (stem id, surface point, horizontal unit normal); row 1 = R1a only', () => {
  const HS = JSON.parse(readFileSync('stories/last-floor/hook-shots.json', 'utf8')), r2 = HS.rows.find(r => r.row === 2), ins = r2.insert;
  assert.match(ins.stem, /^stem\d+-big$/); assert.equal(ins.point.length, 3); assert.equal(ins.normal[1], 0); assert.ok(Math.abs(Math.hypot(ins.normal[0], ins.normal[2]) - 1) < 1e-3);
  assert.ok(r2.variants.every(v => v.insert && v.face === 'scared')); assert.deepEqual(HS.rows.find(r => r.row === 1).variants.map(v => v.id), ['R1a']);
});
