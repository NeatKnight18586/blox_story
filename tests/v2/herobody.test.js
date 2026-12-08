import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {faceItems6, setFaceSet6, setDashBrows6, HERO_FACES, FACE_NAMES6, DASH, faceError6} from '../../avatar-style/faces6.js';
import {crowdRuleViolations, crowdRows, HAIR_COLOURS} from '../../engine/crowd5.js';
import {flaredBox, BODY, collarPath, CASUAL_GEO} from '../../avatar-style/herobody.js';
import {browReport} from '../../scripts/v2/herobrows.js';

test('dash brows: every face has 2 brows, 1.6 x eye width long, .45 x thick, clear of the eye', () => {
  setFaceSet6('classic'); setDashBrows6(true);
  try {
    for (const n of [...HERO_FACES, ...FACE_NAMES6]) {
      const it = faceItems6(n), brows = it.filter(i => i.kind === 'brow'), eyes = it.filter(i => i.kind === 'eye');
      assert.equal(brows.length, 2, n); assert.ok(!faceError6(n), n);
      for (const b of brows) { const len = Math.hypot(b.line[1][0] - b.line[0][0], b.line[1][1] - b.line[0][1]) + b.w, ew = DASH.eyeW * .8;
        assert.ok(Math.abs(len - DASH.len * ew) < 1e-3 && Math.abs(b.w - DASH.thick * ew) < 1e-3, n);
        assert.ok(Math.min(...b.line.map(p => p[1])) - b.w / 2 > Math.max(...eyes.flatMap(e => (e.line ? e.line.map(p => p[1] + e.w / 2) : [])), -1) - 1e-6, n + ' touches the eye'); }
    }
  } finally { setDashBrows6(false); setFaceSet6('v6'); }
});
test('brow tilt: worried / scared inner ends up, determined inner ends down, smug raises one brow', () => {
  setFaceSet6('classic'); setDashBrows6(true);
  try { const tilt = n => { const [l, r] = faceItems6(n).filter(i => i.kind === 'brow'); return [l.line[1][1] - l.line[0][1], r.line[1][1] - r.line[0][1]]; };   // inner end minus outer end, left / right
    for (const n of ['worried', 'scared']) tilt(n).forEach(v => assert.ok(v > 0, n)); tilt('determined').forEach(v => assert.ok(v < 0)); tilt('neutral').forEach(v => assert.ok(v > 0));   // neutral: inner ends up 4 degrees (soft, never flat or down)
    assert.ok(tilt('determined').every(v => v < 0));
    const mid = n => faceItems6(n).filter(i => i.kind === 'brow').map(b => (b.line[0][1] + b.line[1][1]) / 2); assert.ok(Math.abs(mid('smug')[0] - mid('smug')[1]) > .02);
    assert.ok(Math.min(...mid('scared')) > Math.min(...mid('neutral'))); }
  finally { setDashBrows6(false); setFaceSet6('v6'); }
});
test('dash brows are opt-in: off by default, the v6 set is unchanged', () => { setFaceSet6('v6'); assert.ok(!faceItems6('neutral').some(i => i.kind === 'brow')); });
test('hero cast: v2 is shipped, v1 kept', () => {
  const h = JSON.parse(readFileSync('cast/hero-bucket.json', 'utf8')).HERO, v1 = JSON.parse(readFileSync('cast/hero-v1.json', 'utf8')).HERO;
  assert.equal(h.headKit, 'hero2'); assert.equal(h.bodyKit, 'paint'); assert.equal(h.paint, 'casual'); assert.equal(h.skin, '#E3B9A2'); assert.equal(h.face, 'neutral'); assert.equal(h.regions.torso.main, '#808BBB'); assert.equal(h.regions.arms.lower, '#EECEBF'); assert.equal(h.regions.legs.main, '#CBBDB3'); assert.equal(h.browStyle, 'hero'); assert.equal(v1.skin, '#FFD542');
});
test('crowd rule: no hats, no propeller, no silver-white hair', () => {
  const rows = crowdRows({rect: {x0: -40, x1: 40, z0: 0, z1: 40}, face: [0, -30], seed: 3}); assert.deepEqual(crowdRuleViolations(rows), []);
  assert.ok(HAIR_COLOURS.every(c => !crowdRuleViolations([{hairColor: c}]).length));
  assert.equal(crowdRuleViolations([{hat: true}, {hairColor: '#F1EDF0'}, {hairColor: '#2a1f18'}]).length, 2);
});
test('pants: flared (hem wider than the top), hem covers the sneaker top', () => {
  const g = flaredBox(BODY.pants); g.computeBoundingBox(); const w = g.boundingBox.max.x - g.boundingBox.min.x; assert.ok(w > BODY.pants.top + .3 && w <= BODY.pants.hemW);
  const hem = BODY.pants.y - BODY.pants.h / 2, N = BODY.sneaker, shoeTop = N.y + N.soleH / 2 + N.h / 2; assert.ok(hem < shoeTop);
});
test('hero brows: 1.2 x eye width long, .35 x thick, warm grey, never black; clear of hair + hat from every angle for all 6 expressions', () => {
  setFaceSet6('classic'); setDashBrows6(true);
  try { for (const n of HERO_FACES.concat('neutral')) { const b = faceItems6(n, {browStyle: 'hero'}).filter(i => i.kind === 'brow'); assert.equal(b.length, 2);
    for (const x of b) { const ew = DASH.eyeW * .8, len = Math.hypot(x.line[1][0] - x.line[0][0], x.line[1][1] - x.line[0][1]) + x.w; assert.ok(Math.abs(len - 1.2 * ew) < 1e-3 && Math.abs(x.w - .35 * ew) < 1e-3, n); assert.equal(x.color, '#8A8288'); } } }
  finally { setDashBrows6(false); setFaceSet6('v6'); }
  assert.equal(browReport().pass, true);
});
test('casual collar: shallow V (~.25 deep) at the centre front, round at the back', () => {
  const p = collarPath(), top = CASUAL_GEO.collar.y, apex = p.reduce((a, v) => v[1] < a[1] ? v : a);
  assert.ok(Math.abs(apex[0]) < 1e-6 && Math.abs((top - apex[1]) - .25) < 1e-6 && apex[2] > .5);   // the apex sits on the torso front face
  const back = p.filter(v => v[2] < 0); assert.ok(back.length > 10 && back.every(v => v[1] === top));   // the back and sides stay level
  assert.ok(p.filter(v => v[2] > .5).every(v => Math.abs(v[0]) <= CASUAL_GEO.collar.vHalf + 1e-9));
});
