// npm run v2:test — C1 candidate fit maths (engine/roblox.js fitHairUnderHat / hatSeat) + the candidate cast (cast/candidates/beanie.json): pure, no Roblox files needed.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fitHairUnderHat, hatSeat, pokeCount, hatTop, robloxMapAllowed} from '../../engine/roblox.js';
import {CREW, partPaint} from '../../engine/paint5.js';

const dome = (r, y0, n = 24, m = 8) => { const p = []; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const th = j / m * Math.PI / 2, ph = i / n * Math.PI * 2; p.push(r * Math.sin(th) * Math.cos(ph), y0 + r * Math.cos(th), r * Math.sin(th) * Math.sin(ph)); } return Float32Array.from(p); };
test('hair inside the beanie shell: no pokes, no change', () => { const f = fitHairUnderHat(dome(.62, 0), dome(.74, 0)); assert.equal(f.pass, true); assert.equal(f.drop, 0); assert.equal(f.scale, 1); });
test('hair spikes through the beanie: pushed down / scaled <= 8 % until clear, else FAIL', () => {
  const hat = dome(.74, 0), hair = dome(.62, 0); hair[1] += .0; for (let i = 0; i < hair.length; i += 3) if (hair[i + 1] > .55) hair[i + 1] += .12;   // a crown spike 0.12 over the shell
  const top = hatTop(hat), before = pokeCount(hair, top); assert.ok(before.pokes > 0);
  const f = fitHairUnderHat(hair, hat); assert.ok(f.scale >= .92 - 1e-9 && f.drop <= .12 + 1e-9); assert.equal(f.pass, f.after.pokes === 0);
  const big = hair.map((v, i) => i % 3 === 1 && v > .55 ? v + .6 : v), g = fitHairUnderHat(big, hat); assert.equal(g.pass, false);   // too far through: reported, never silently scaled past 8 %
  assert.ok(g.scale >= .92 - 1e-9);
});
test('hat seat: rim wraps the head (gap = inner radius over the half-width)', () => { const s = hatSeat(dome(.66, -.05)); assert.ok(s.gap <= .07); assert.ok(hatSeat(dome(.9, -.05)).gap > .25); });
test('candidate cast: targets + crew paint + Roblox ids (never the hero)', () => {
  const c = JSON.parse(readFileSync('cast/candidates/beanie.json', 'utf8')).CAND, M = JSON.parse(readFileSync('data/roblox.json', 'utf8'));
  assert.equal(c.robloxHair.id, 14921100234); assert.equal(c.robloxHat.id, 6413944746); assert.equal(c.skin, '#E3B9A2'); assert.equal(c.paint, 'crew');
  assert.deepEqual(M.candidates.map(x => x.id).sort((a, b) => a - b), [6413944746, 14921100234]);
  const H = JSON.parse(readFileSync('cast/hero.json', 'utf8')).HERO; assert.equal(H.paint, 'crew'); assert.equal(H.robloxHat.id, 6413944746); assert.equal(H.robloxHair.id, 14921100234); assert.ok(H.hatFit.solve);   // D16: the shipped hero IS the beanie
  assert.equal(JSON.parse(readFileSync('cast/hero-bucket.json', 'utf8')).HERO.paint, 'casual');   // the previous hero is kept
  for (const part of ['torso', 'arm', 'leg']) { const shapes = partPaint(part, CREW); assert.ok(shapes.length >= 1); assert.ok(shapes.every(s => /^#[0-9A-Fa-f]{6}$/.test(s.c))); }
  assert.ok(partPaint('torso', CREW).some(s => s.c === CREW.trim && s.h < .2));
});
test('Roblox maps: allowed on a candidate item, never on the hero', () => {
  const tex = {userData: {roblox: true, src: 'assets/roblox/tex/1.png'}}, m = ro => ({map: tex, userData: {roblox: {role: 'hair', ...ro}}});
  assert.equal(robloxMapAllowed(m({}), 'map', {hero: true}), false); assert.equal(robloxMapAllowed(m({candidate: true}), 'map', {hero: true}), true); assert.equal(robloxMapAllowed(m({}), 'map', {hero: false}), true);
});
