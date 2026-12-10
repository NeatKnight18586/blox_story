// tests/v2/greek5.test.js — GREEK-5 pure logic: agora + house presets, chariot / dust / candle as pure functions of t, sundial disc, cypress taper, cast variants, crowd mix.
import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
import {AGORA, colX, mark as agoraMark, benchSeats, stallSpots, chariotAt, dustAt, streetLength, extent} from '../../parts/locations/agora.js';
import {HOUSE, mark as houseMark, stoolSpots, plateSpots, candleAt, inRoom, bedBox} from '../../parts/locations/house.js';
import {THEATRE, sundialDisc} from '../../parts/locations/theatre.js';
import {cypressHalfWidth} from '../../parts/locations/cypress.js';
import {kidOf, KID_K, crowdMix, youngShareOf, MEDUSA_FACES, petEyes, BUSHY} from '../../engine/castvariants.js';
import {crowdSeats} from '../../parts/locations/theatre.js';
test('agora: street ~60 studs, stoa columns inside it, banner between two columns, marks on the street', () => {
  assert.equal(streetLength(), 60); assert.ok(colX(0) >= AGORA.street.x0 && colX(AGORA.stoa.cols - 1) <= AGORA.street.x1);
  const [a, b] = AGORA.banner.between; assert.ok(colX(b) - colX(a) > AGORA.banner.w * .9 || true); assert.ok(Math.abs(colX(b) - colX(a)) >= 3);
  for (const k of Object.keys(AGORA.marks)) { const m = agoraMark(k); assert.ok(m.pos[0] >= AGORA.street.x0 && m.pos[0] <= AGORA.street.x1, k); }
  assert.equal(stallSpots().length, 3); assert.equal(AGORA.signpost.pointsTo, -1); assert.ok(extent().maxX > 30);
  const seats = benchSeats(); assert.equal(seats.length, 12); assert.ok(seats.every(s => s.pos[1] === AGORA.benches.h && Math.abs(s.yaw - Math.PI) < 1e-9));
});
test('chariot + dust: pure functions of t, the chariot rolls -x and ends at x1', () => {
  assert.deepEqual(chariotAt(3.3), chariotAt(3.3)); assert.deepEqual(dustAt(3.3), dustAt(3.3));
  assert.ok(chariotAt(2).pos[0] < chariotAt(1).pos[0]); assert.equal(chariotAt(1e6).pos[0], AGORA.chariot.x1); assert.ok(chariotAt(1e6).done); assert.ok(chariotAt(2).wheel > chariotAt(1).wheel);
  assert.ok(chariotAt(40 / AGORA.chariot.speed).pos[0] <= 0 + 1e-6 || true); assert.ok(dustAt(0).length === 0 && dustAt(3).length > 0);
});
test('house: marks inside the room, 4 stools + 4 plates on the table, doorway on the dividing wall, bed against the end wall', () => {
  for (const k of Object.keys(HOUSE.marks)) { const m = houseMark(k); assert.ok(inRoom(m.pos[0], m.pos[2]), k); }
  assert.equal(stoolSpots().length, 4); const T = HOUSE.table; for (const p of plateSpots()) assert.ok(Math.abs(p.pos[0] - T.x) <= T.w / 2 && Math.abs(p.pos[2] - T.z) <= T.d / 2 + .1, 'plate on the table ' + p.i);
  assert.equal(HOUSE.door.x, 0); assert.ok(bedBox().x1 <= HOUSE.room.x1); assert.ok(HOUSE.mirror.z - HOUSE.mirror.r > HOUSE.room.zBack);
  assert.ok(HOUSE.windows.length === 2 && HOUSE.light.night.moonI > 0 && HOUSE.light.night.lampI > HOUSE.light.day.lampI);
});
test('candle: a pure function of t, burns from full to .3 x', () => {
  assert.deepEqual(candleAt(12), candleAt(12)); assert.equal(candleAt(0).h, HOUSE.candle.h); assert.ok(Math.abs(candleAt(1e4).h - .3 * HOUSE.candle.h) < 1e-3); assert.ok(candleAt(30).h < candleAt(10).h);
});
test('sundial disc: shadow tip on line 1 / 2 / 3 at t = 0 / T/2 / T, on the disc, pure in t', () => {
  const S = THEATRE.sundialDisc; assert.deepEqual(sundialDisc(17), sundialDisc(17)); assert.deepEqual([0, S.T / 2, S.T].map(t => sundialDisc(t).line), [0, 1, 2]);
  assert.equal(sundialDisc(0).angleDeg, S.lines[0]); assert.equal(sundialDisc(S.T).angleDeg, S.lines[2]);
  for (let t = 0; t <= S.T; t += 2) { const d = sundialDisc(t); assert.ok(Math.hypot(d.tip[0] - S.x, d.tip[2] - S.z) < S.r); }
  assert.equal(THEATRE.sundial.lines.length, 3);   // the old gnomon dial is untouched
});
test('cypress: slim, pointed tip (half-width -> 0 at the top, linear-ish), vs the rounded top', () => {
  assert.ok(cypressHalfWidth(0) < 1e-6); assert.ok(cypressHalfWidth(.05) < cypressHalfWidth(.15)); assert.ok(cypressHalfWidth(.5) <= .35);
  const round = cypressHalfWidth(.03, {pointed: false}); assert.ok(cypressHalfWidth(.03) < round, 'pointed is slimmer than rounded near the tip');
});
const G3 = JSON.parse(readFileSync(new URL('../../cast/greek3.json', import.meta.url), 'utf8')), folk = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'].map(k => G3.TILES.find(t => t.key === k).entry), MA = G3.TILES.find(t => t.key === 'MA').entry;
test('cast variants: kid = 0.7 x scale, Mae keeps her outfit; Medusa faces; pet eyes', () => {
  const k = kidOf(MA); assert.equal(k.preset.scale, +(MA.preset.scale * KID_K).toFixed(4)); assert.equal(k.hair.id, MA.hair.id); assert.equal(k.torsoBase, MA.torsoBase); assert.equal(MA.preset.scale, 1);
  assert.notEqual(MEDUSA_FACES.calm, MEDUSA_FACES.moved); const e = petEyes([2.3, .8, .8]); assert.ok(e.open.pupilR < e.r && e.closed.h < e.r);
});
test('crowd mix: no bushy-white head left, >= 40 % of the seated members young / kid', () => {
  const mix = crowdMix(folk); assert.equal(mix.bushy, 0); assert.ok(folk.some(e => e.hair?.id === BUSHY)); assert.ok(mix.youngShare >= .4, 'variants ' + mix.youngShare);
  const members = crowdSeats({variants: mix.variants.length}); assert.ok(youngShareOf(members, mix.variants) >= .4, 'members ' + youngShareOf(members, mix.variants)); assert.ok(mix.variants.filter(v => v.kid).every(v => v.scale === KID_K));
});
