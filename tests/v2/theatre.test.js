// tests/v2/theatre.test.js — GREEK-4 theatre kit: the pure layout maths of parts/locations/theatre.js (no three.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {THEATRE, rows, diazoma, aisleAngles, wedges, seats, crowdSeats, stageMark, statueSlot, aislePath, hillY, treeSpots, caveaOuter, capacity, halfArc, sundial, sundialStep} from '../../parts/locations/theatre.js';
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
test('rows: lower r_i = 16 + 2.4 i, h_i = 1.0 + 1.2 i; a 3-stud diazoma; 8 upper rows on the same tread / riser', () => {
  const R = rows(); assert.equal(R.length, 20); for (let i = 0; i < 12; i++) { assert.ok(near(R[i].inner, 16 + 2.4 * i)); assert.ok(near(R[i].top, 1 + 1.2 * i)); }
  const dz = diazoma(); assert.ok(near(dz.outer - dz.inner, 3)); assert.ok(near(R[12].inner, dz.outer)); assert.ok(near(R[12].top, R[11].top + 1.2));
  for (let k = 13; k < 20; k++) { assert.ok(near(R[k].inner - R[k - 1].inner, 2.4)); assert.ok(near(R[k].top - R[k - 1].top, 1.2)); }
});
test('aisles: 7 lower (8 wedges), 11 upper (12 wedges), inside the 200 degree arc', () => {
  assert.equal(aisleAngles('lower').length, 7); assert.equal(aisleAngles('upper').length, 11);
  assert.equal(wedges(rows()[0]).length, 8); assert.equal(wedges(rows()[15]).length, 12);
  for (const a of [...aisleAngles('lower'), ...aisleAngles('upper')]) assert.ok(Math.abs(a) < 100);
});
test('seats: face the orchestra centre, sit on their row, keep clear of aisles, 2.2 spacing', () => {
  const S = seats({rows: [0, 5, 15]}); assert.ok(S.length > 50);
  for (const s of S) { const [x, y, z] = s.pos, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), toC = [-x, -z], l = Math.hypot(...toC);
    assert.ok(fx * toC[0] / l + fz * toC[1] / l > .9999, 'yaw faces the centre'); assert.ok(near(y, rows()[s.row].top, 1e-3));
    const r = Math.hypot(x, z), row = rows()[s.row]; assert.ok(r > row.inner && r < row.outer);
    for (const a of aisleAngles(row.section)) assert.ok(Math.abs(s.deg - a) * Math.PI / 180 * r >= THEATRE.aisles.width / 2 + 1 - 1e-6); }
  const r0 = S.filter(s => s.row === 0); for (let i = 1; i < r0.length; i++) if (r0[i].s === r0[i - 1].s + 1) { const d = Math.hypot(r0[i].pos[0] - r0[i - 1].pos[0], r0[i].pos[2] - r0[i - 1].pos[2]); assert.ok(Math.abs(d - 2.2) < .01, 'chord ' + d); }
  assert.ok(seats({fromDeg: -10, toDeg: 10}).every(s => s.deg >= -10 && s.deg <= 10));
});
test('crowd: 300 members, pure (same call = same list), every-other seat, varied variants + head turns', () => {
  const a = crowdSeats(), b = crowdSeats(); assert.equal(a.length, 300); assert.deepEqual(a, b); assert.ok(capacity() > 600);
  assert.equal(new Set(a.map(m => m.variant)).size, 3); assert.ok(a.every(m => Math.abs(m.headYaw) <= 28 * Math.PI / 180 + 1e-4));
  for (let i = 1; i < a.length; i++) if (a[i].row === a[i - 1].row) assert.ok(Math.hypot(a[i].pos[0] - a[i - 1].pos[0], a[i].pos[2] - a[i - 1].pos[2]) >= 4.3);
});
test('stage marks, statue slots, aisle paths', () => {
  const m = stageMark('medusa'); assert.deepEqual(m.pos, [0, 3, -15.2]); assert.equal(stageMark('orchestra').pos[1], 0);
  assert.throws(() => stageMark('hades'));
  const z = stageMark('zeus'), c = stageMark('challenger'); assert.ok(z.pos[0] < 0 && c.pos[0] > 0);
  const toM = p => Math.atan2(0 - p.pos[0], -15.2 - p.pos[2]); assert.ok(Math.abs(c.yaw - toM(c)) < .05, 'challenger faces Medusa');
  const S = Array.from({length: 10}, (_, i) => statueSlot(i + 1)); assert.equal(S.filter(s => s.beanie).length, 1); assert.equal(S[5].beanie, true);
  const PK = THEATRE.paraskenia, K = THEATRE.skene, zb = THEATRE.stage.front - THEATRE.stage.d;
  for (const s of S) { const pl = s.plinth, x0 = Math.abs(pl.at[0]) - pl.w / 2, x1 = Math.abs(pl.at[0]) + pl.w / 2;
    assert.ok(x0 >= PK.from && x1 <= PK.to, 'on its paraskenion'); assert.ok(pl.at[2] - pl.d / 2 >= PK.back && pl.at[2] + pl.d / 2 <= PK.front); assert.equal(pl.h, 1); assert.equal(s.pos[1], THEATRE.stage.h + 1);
    assert.ok(pl.w >= 4 * s.scale, 'the plinth carries the whole statue footprint');
    for (const cx of K.columns) { const cz = zb + K.colR + .15, dx = Math.max(Math.abs(pl.at[0] - cx) - pl.w / 2, 0), dz = Math.max(Math.abs(pl.at[2] - cz) - pl.d / 2, 0); assert.ok(Math.hypot(dx, dz) >= K.colR + .15, 'clear of the skene columns'); } }
  for (const w of ['L', 'R']) { const row = S.filter(s => s.wing === w).sort((a, b) => a.pos[0] - b.pos[0]); assert.equal(row.length, 5); assert.ok(row.every(s => s.pos[2] === row[0].pos[2]), 'one row');
    for (let i = 1; i < row.length; i++) assert.ok(row[i].pos[0] - row[i - 1].pos[0] - row[i].plinth.w >= 1.5 - 1e-9, 'plinths >= 1.5 apart'); }
  const p = aislePath(3), q = aislePath(10); assert.equal(p.section, 'lower'); assert.equal(q.section, 'upper'); assert.equal(p.points.length, 1 + 24);
  for (let i = 2; i < p.points.length; i++) assert.ok(near(p.points[i][1] - p.points[i - 1][1], .6, 1e-3), 'half risers');
  assert.throws(() => aislePath(18));
});
test('hillside + trees: flat under the rows, the orchestra and the stage; the hill rises behind the cavea; trees on the terrain', () => {
  assert.equal(hillY(0, 30), 0); assert.equal(hillY(0, 0), 0); assert.equal(hillY(0, -17), 0); assert.equal(hillY(0, -30), 0); assert.ok(hillY(0, caveaOuter() + 40) > 24);
  assert.ok(hillY(0, THEATRE.hill.ridge.r) >= THEATRE.hill.ridge.h[0] - 1, 'the distant ridge'); assert.ok(hillY(0, caveaOuter() + 60) > hillY(0, caveaOuter() + 10) + 12, 'a readable hill behind the cavea');
  const T = treeSpots(), C = T.filter(t => t.kind === 'cypress'); assert.equal(T.length - C.length, THEATRE.trees.olives); assert.ok(C.length >= THEATRE.trees.clusters * 3);
  assert.ok(C.every(t => t.h >= 18), 'cypress >= 3 x the hero'); assert.equal(new Set(C.map(t => t.cluster)).size, THEATRE.trees.clusters);
  for (const t of T) { const r = Math.hypot(t.pos[0], t.pos[2]); assert.ok(near(t.pos[1], hillY(t.pos[0], t.pos[2]), 1e-3)); assert.ok(r > caveaOuter() || t.pos[2] < -40, JSON.stringify(t)); }
});
test('terrain: every visible slope <= 30 deg (no sheer walls; the rows and their retaining walls excluded)', () => {
  const Ro = caveaOuter(), ha = halfArc(), D = Math.PI / 180, h = .5, lim = THEATRE.hill.maxSlopeDeg; let worst = 0;
  for (let x = -600; x <= 600; x += 2.5) for (let z = -600; z <= 600; z += 2.5) { const r = Math.hypot(x, z), a = Math.abs(Math.atan2(x, z) / D); if (r > 620 || (r < Ro + 1 && a <= ha + 2 + THEATRE.cavea.wallT / Math.max(r, 1) / D)) continue;
    const gx = (hillY(x + h, z) - hillY(x - h, z)) / (2 * h), gz = (hillY(x, z + h) - hillY(x, z - h)) / (2 * h); worst = Math.max(worst, Math.atan(Math.hypot(gx, gz)) / D); }
  assert.ok(worst <= lim + .5, 'max slope ' + worst.toFixed(1));
});
test('sundial: the shadow tip is a pure function of t, from the first carved line to the last, on the front step', () => {
  const S = THEATRE.sundial, st = sundialStep(); assert.deepEqual(sundial(17), sundial(17));
  assert.equal(sundial(0).angleDeg, S.lines[0]); assert.equal(sundial(S.T / 2).angleDeg, S.lines[1]); assert.equal(sundial(S.T).angleDeg, S.lines[2]); assert.equal(sundial(-5).frac, 0); assert.equal(sundial(S.T * 3).frac, 1);
  assert.deepEqual([0, S.T / 2, S.T].map(t => sundial(t).line), [0, 1, 2]);
  for (let t = 0; t <= S.T; t += 1.5) { const d = sundial(t); assert.ok(d.tip[0] > st.x0 && d.tip[0] < st.x1 && d.tip[2] > st.z0 && d.tip[2] < st.z1, 'tip on the step ' + t); }
  assert.ok(st.z0 === THEATRE.stage.front && st.h < THEATRE.stage.h, 'a step in front of the stage');
});
