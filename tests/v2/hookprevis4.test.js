// tests/v2/hookprevis4.test.js — HOOK PREVIS 4 (THE LAST FLOOR row 3): the pure parts of the new opt-ins: the Koschmieder colour-kept rule (engine/aerial.js
// aerialKept) + the corrected haze preset lastfloor3k, the local deck collar FILL (parts/cloudvol.js deckFillMask / deckEnvelope), the green ground palettes
// (parts/groundgreen.js), the plan's row-3 variants + colour lab.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AERIAL, aerialT, aerialKept} from '../../engine/aerial.js';
import {deckEnvelope, deckFillMask, deckDensity, CLOUDDECK} from '../../parts/cloudvol.js';
import {GROUND_LOOKS, meadowMacro, horizonGreen} from '../../parts/groundgreen.js';
import {HORIZON} from '../../parts/horizon.js';

test('aerialKept (Koschmieder): kept = T when the veil and the ground are equally bright; a bright veil keeps far less than T', () => {
  assert.ok(Math.abs(aerialKept(.83, .5, .5) - .83) < 1e-12); assert.equal(aerialKept(1, .05, .7), 1); assert.equal(aerialKept(0, .05, .7), 0);
  const k = aerialKept(.83, .07, .69); assert.ok(k > .3 && k < .36, 'PREVIS 3: T .83 over a ground 10x darker than the haze keeps ~1/3 (measured .34)');
});
test('lastfloor3k: the near drop from Gold height clears (T >= .9 at 45° down), the horizon still fades (T <= .3 at 5° down), never hazier than 3h', () => {
  const c = [0, 1037, 0], at = dep => { const L = 1037 / Math.sin(dep * Math.PI / 180); return [L * Math.cos(dep * Math.PI / 180), 0, 0]; };
  assert.ok(aerialT(c, at(45), AERIAL.lastfloor3k) >= .9); assert.ok(aerialT(c, at(5), AERIAL.lastfloor3k) <= .3); assert.ok(aerialT(c, at(3), AERIAL.lastfloor3k) <= .15);
  for (const d of [60, 45, 30, 15, 8, 5]) assert.ok(aerialT(c, at(d), AERIAL.lastfloor3k) >= aerialT(c, at(d), AERIAL.lastfloor3h));
  // a lens on the ground (rows 1-2 cameras): the low layer + bubble are closed as in every 3c-family preset
  const g = [0, 2.4, 420]; assert.ok(aerialT(g, [3000, 0, 2000], AERIAL.lastfloor3k) > 0);
});
test('deck fill: absent = the deck exactly; inside = the collar profile (always covered, a thicker cloud top), x k; zero outside the deck slab', () => {
  const P = {shape: 'deck', rIn: 60, a: 540, front: 130, back: 300, H: 34, seed: 25, axis: [-1, 0]}, F = {...P, fill: {c: [-250, 40], r: 90, soft: .4, k: 1.8}};
  let same = 0, n = 0, more = 0, inside = 0;
  for (let i = 0; i < 4000; i++) { const x = -420 + (i % 80) * 10, z = -300 + Math.floor(i / 80) * 12, y = -40 + (i * 7) % 80; const p = [x, y, z], a = deckEnvelope(p, P), b = deckEnvelope(p, F), m = deckFillMask(x, z, F);
    if (m === 0) { n++; if (a === b) same++; } else { inside++; if (b >= a) more++; } }
  assert.equal(same, n, 'outside the fill the deck is unchanged'); assert.ok(inside > 50 && more === inside, 'inside the fill the cloud only grows');
  assert.equal(deckFillMask(0, 0, P), 0); assert.equal(deckFillMask(-250, 40, F), 1);
  // the top rises (collar.h) but stays inside the deck slab bounds (K-CLOUD's twin = the shader's slab)
  const yTop = P.H * (CLOUDDECK.y0 + CLOUDDECK.baseVar + CLOUDDECK.thick[1] + CLOUDDECK.collar.h) + 1; assert.equal(deckDensity([-250, yTop + .5, 40], F), 0);
});
test('green ground: palettes are green (G > R > B), no khaki / straw stop, the darker look scales the albedo down', () => {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  for (const [c] of meadowMacro(GROUND_LOOKS.green)) { const [r, g, b] = rgb(c); assert.ok(g > r + 20 && r > b, c); }
  const H = horizonGreen(GROUND_LOOKS.green, HORIZON); for (const c of [...H.fields, H.forest]) { const [r, g, b] = rgb(c); assert.ok(g > r + 20 && r > b, c); }
  assert.equal(H.r0, HORIZON.r0, 'only the colours change'); const d = horizonGreen(GROUND_LOOKS.green3, HORIZON); assert.ok(rgb(d.fields[0])[1] < rgb(H.fields[0])[1]);
});
test('plan: row 3 = R3a/b/c around R3b with the fill on the White + Rain decks; the row-3 page = lastfloor3k2 + the green ground G4; the lab has a BEFORE entry', () => {
  const HS = JSON.parse(readFileSync('stories/last-floor/hook-shots.json', 'utf8')), r3 = HS.rows.find(r => r.row === 3);
  assert.deepEqual(r3.variants.map(v => v.id), ['R3a', 'R3b', 'R3c']); for (const v of r3.variants) { assert.ok(v.fill && v.fill.decks.includes('white')); assert.equal(v.groundF, 20); assert.equal(v.gap.cone, 45); }
  assert.ok(/haze=lastfloor3k2\b/.test(HS.pages['3']) && /ground=green4\b/.test(HS.pages['3'])); assert.ok(HS.lab.some(e => e.tag === 'H0G0' && /haze=lastfloor3h&/.test(e.q)));
  for (const e of HS.lab) { const m = /haze=([\w]+)/.exec(e.q)[1]; assert.ok(AERIAL[m], m); const g = /ground=(\w+)/.exec(e.q)?.[1]; if (g) assert.ok(GROUND_LOOKS[g], g); }
});
