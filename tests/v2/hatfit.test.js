// npm run v2:test — D16 hero accessory fit, pure parts (engine/hatfit5.js): band split + face sample points (no three, no Roblox files)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rowBands, faceSamples, DECAL, fanDirs, FAN} from '../../engine/hatfit5.js';

const plane = (w, h, rects) => { const a = new Uint8Array(w * h); for (const [x0, y0, x1, y1] of rects) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) a[y * w + x] = 255; return a; };
test('rowBands: empty rows split the bands', () => { const rows = Array(100).fill(0); for (let y = 10; y < 20; y++) rows[y] = 5; for (let y = 40; y < 60; y++) rows[y] = 5; assert.deepEqual(rowBands(rows, 10), [{y0: 10, y1: 19}, {y0: 40, y1: 59}]); });
test('face samples: brows + eyes kept, the mouth (lowest band) dropped, points on the head front', () => {
  const w = 256, h = 256, A = plane(w, h, [[60, 40, 100, 48], [156, 40, 196, 48], [70, 80, 90, 110], [166, 80, 186, 110], [100, 170, 156, 180]]), r = faceSamples(A, w, h, {stride: 8});
  assert.equal(r.bands.length, 3); assert.ok(r.counts.brow > 0 && r.counts.eye > 0);
  for (const s of r.samples) { assert.ok(Math.abs(s.p[0]) <= DECAL.W / 2 && s.p[2] > .4 && s.p[2] < .7); assert.ok(s.py < 112, 'the mouth is not a sample'); }
  const brows = r.samples.filter(s => s.kind === 'brow'), eyes = r.samples.filter(s => s.kind === 'eye'); assert.ok(Math.min(...brows.map(s => s.p[1])) > Math.max(...eyes.map(s => s.p[1])), 'brows above eyes');
  assert.ok(faceSamples(A, w, h, {stride: 8, drop: .09}).samples[0].p[1] < r.samples[0].p[1], 'face drop lowers every sample');
});
test('camera fan: unit directions, front and both sides', () => { const d = fanDirs(FAN); assert.equal(d.length, FAN.yaws.length * FAN.elevs.length); for (const v of d) assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-9); assert.ok(d.some(v => v[0] < -.7) && d.some(v => v[0] > .7) && d.some(v => v[2] > .95)); });
