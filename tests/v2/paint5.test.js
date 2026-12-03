// H1d clothing paint: atlas layout, hero + crowd shape lists, the paint rule of the character-surface gate (≤ 12 flat colours, no noise)
import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas, faceUV, faceOf, atlasUV, partPaint, vNeck, CASUAL, DIMS, PX, crowdDetail, crowdPaint, CROWD_DETAILS, toneGain, paintJudge} from '../../engine/paint5.js';
import {crowdRows} from '../../engine/crowd5.js';
import {surfaceJudge} from '../../scripts/v2/framecheck5.js';

// tiny rasteriser for shape lists (no anti-aliasing): enough to run the pixel rule on the real hero shapes
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
function raster(shapes, dims) {
  const A = atlas(dims), px = new Uint8ClampedArray(A.w * A.h * 4).fill(255), faces = f => f === 'all' ? Object.values(A.faces) : f === 'sides' ? ['left', 'front', 'right', 'back'].map(k => A.faces[k]) : [A.faces[f]];
  const inPoly = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  for (const s of shapes) for (const R of faces(s.f)) for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
    const sx = (x + .5) / PX, sy = (y + .5) / PX; let hit = false;
    if (s.k === 'rect') hit = sx >= s.x && sx < s.x + s.w && sy >= s.y && sy < s.y + s.h; else if (s.k === 'ellipse') hit = ((sx - s.x) / s.rx) ** 2 + ((sy - s.y) / s.ry) ** 2 <= 1; else hit = inPoly(s.pts, [sx, sy]);
    if (hit) { const o = 4 * ((R.y + y) * A.w + R.x + x), c = hex(s.c); px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; } }
  return {px, w: A.w, h: A.h};
}

test('H1d: atlas = classic template layout, ≥ 512 px per part, faces tile the canvas without overlap', () => {
  for (const [k, d] of Object.entries(DIMS)) { const A = atlas(d); assert.ok(A.w >= 512 && A.h >= 512, `${k} ${A.w}x${A.h}`);
    let area = 0; for (const f of Object.values(A.faces)) area += f.w * f.h; assert.equal(area, 2 * (d[0] * d[1] + d[0] * d[2] + d[1] * d[2]) * PX * PX); }
  assert.deepEqual([atlas(DIMS.torso).w, atlas(DIMS.torso).h], [768, 512]); assert.deepEqual([atlas(DIMS.arm).w, atlas(DIMS.arm).h], [512, 512]);
});
test('H1d: face uv upright and continuous (front right edge meets the right face left edge)', () => {
  const d = DIMS.torso;
  assert.deepEqual(faceUV('front', [-1, 1, .5], d), [0, 0]); assert.deepEqual(faceUV('front', [1, -1, .5], d), [1, 1]);
  assert.deepEqual(faceUV('right', [1, 1, .5], d), [0, 0]);   // the right face's left edge is the front side
  assert.deepEqual(faceUV('left', [-1, 1, .5], d), [1, 0]);   // the left face's right edge is the front side
  assert.deepEqual(faceUV('top', [0, 1, .5], d), [.5, 1]); assert.deepEqual(faceUV('bottom', [0, -1, .5], d), [.5, 0]);
  assert.equal(faceOf([0, 0, 1]), 'front'); assert.equal(faceOf([-.9, .3, .1]), 'left'); assert.equal(faceOf([.1, -1, .2]), 'bottom');
});
test('H1d: atlasUV maps every vertex of a box into its own face rect (unit box and real-size box agree)', () => {
  const mk = s => { const P = [], N = []; for (const [n, f] of [[[1, 0, 0]], [[-1, 0, 0]], [[0, 1, 0]], [[0, -1, 0]], [[0, 0, 1]], [[0, 0, -1]]].map(a => [a[0]])) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const ax = n.findIndex(v => v), o = [0, 1, 2].filter(i => i !== ax), p = [0, 0, 0]; p[ax] = n[ax] * .5; p[o[0]] = a * .5; p[o[1]] = b * .5; P.push(p.map((v, i) => v * s[i])); N.push(n); }
    const pos = new Float32Array(P.flat()), nor = new Float32Array(N.flat()), uv = new Float32Array(P.length * 2), get = (a, n) => ({count: a.length / n, getComponent: (i, k) => a[i * n + k]});
    return {attributes: {position: get(pos, 3), normal: get(nor, 3), uv: {array: uv, needsUpdate: false}}, uv}; };
  const a = mk([2, 2, 1]), b = mk([1, 1, 1]); atlasUV(a, DIMS.torso); atlasUV(b, DIMS.torso);
  assert.deepEqual([...a.uv], [...b.uv]); assert.ok([...a.uv].every(v => v >= 0 && v <= 1));
});
test('H1d: hero Casual paint = the owner colours; no geometry, no extra colours', () => {
  assert.deepEqual(CASUAL, {sweater: '#808BBB', trim: '#6C77A7', skin: '#EECEBF', pants: '#CBBDB3', waist: '#B9AC9F', shoe: '#F1F0F2', sole: '#DAD8DC'});
  const cs = p => new Set(partPaint(p).map(s => s.c));
  assert.deepEqual([...cs('torso')].sort(), ['#6C77A7', '#808BBB', '#EECEBF']); assert.deepEqual([...cs('arm')].sort(), ['#6C77A7', '#808BBB', '#EECEBF']);
  assert.deepEqual([...cs('leg')].sort(), ['#B9AC9F', '#CBBDB3', '#DAD8DC', '#F1F0F2']);
  const v = vNeck(); assert.equal(+(v.inner[2][1]).toFixed(2), .25); assert.equal(+(v.outer[0][0] - v.inner[0][0]).toFixed(2), -.08);   // 0.25 deep, 0.08 band
  const shoe = partPaint('leg').find(s => s.c === '#F1F0F2'); assert.ok(Math.abs(shoe.h - .35) < 1e-9 && Math.abs(shoe.y + shoe.h - 2) < 1e-9);   // bottom ~0.35 studs
});
test('H1d: the paint rule PASSES the hero atlases (flat shapes, ≤ 12 colours, no noise)', () => {
  for (const [p, d] of [['torso', DIMS.torso], ['arm', DIMS.arm], ['leg', DIMS.leg]]) { const r = raster(partPaint(p), d), j = paintJudge(r.px, r.w, r.h); assert.deepEqual(j.fails, [], p); assert.ok(j.colours <= 12 && j.colours >= 2, p + j.colours); }
});
test('H1d: the paint rule FAILS noise, gradients, grain and > 12 colours; AA edges are not noise', () => {
  const W = 256, H = 256, flat = () => { const px = new Uint8ClampedArray(W * H * 4).fill(255); for (let i = 0; i < W * H; i++) { px[4 * i] = 128; px[4 * i + 1] = 139; px[4 * i + 2] = 187; } return px; };
  assert.deepEqual(paintJudge(flat(), W, H).fails, []);
  const noisy = flat(); let s = 7; for (let i = 0; i < W * H; i++) { s = (s * 1103515245 + 12345) >>> 0; const n = ((s >>> 16) % 41) - 20; for (let c = 0; c < 3; c++) noisy[4 * i + c] = Math.max(0, Math.min(255, noisy[4 * i + c] + n)); }
  assert.ok(paintJudge(noisy, W, H).fails.length, 'noise');
  const grad = flat(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = 4 * (y * W + x); grad[o] = x; grad[o + 1] = 100 + (y >> 1); grad[o + 2] = 200 - (x >> 1); }
  assert.ok(paintJudge(grad, W, H).fails.length, 'gradient');
  const many = flat(); for (let i = 0; i < 14; i++) for (let y = 0; y < H; y++) for (let x = i * 18; x < i * 18 + 18; x++) { const o = 4 * (y * W + x); many[o] = 20 + i * 17; many[o + 1] = 200 - i * 9; many[o + 2] = 60 + i * 12; }
  assert.match(paintJudge(many, W, H).fails.join(), /colours/);
  const aa = flat(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = 4 * (y * W + x), t = x < 120 ? 0 : x === 120 ? .5 : x === 121 ? .25 : 1; if (t > 0) { aa[o] = 128 + (255 - 128) * t | 0; aa[o + 1] = 139 + (255 - 139) * t | 0; aa[o + 2] = 187 + (255 - 187) * t | 0; } }
  assert.deepEqual(paintJudge(aa, W, H).fails, [], 'anti-aliased edge');
  const twelve = flat(); for (let i = 0; i < 11; i++) for (let y = 0; y < H; y++) for (let x = i * 20; x < i * 20 + 20; x++) { const o = 4 * (y * W + x); twelve[o] = 10 + i * 22; twelve[o + 1] = 30 + i * 9; twelve[o + 2] = 250 - i * 20; }
  assert.deepEqual(paintJudge(twelve, W, H).fails, [], '12 colours allowed');
});
test('H1d: surfaceJudge reports a failing paint map; a non-paint map still fails', () => {
  assert.deepEqual(surfaceJudge({materials: 2, meshes: 2, bad: [], paints: [{mesh: 'torso', colours: 3, noise: 0}]}), []);
  assert.match(surfaceJudge({materials: 1, meshes: 1, bad: [{mesh: 'torso', material: 'paint', fails: ['paint: 14 colours (max 12)']}]})[0], /14 colours/);
  assert.match(surfaceJudge({materials: 1, meshes: 1, bad: [{mesh: 'torso', material: 'fabric:wool', fails: ['maps: map, normalMap']}]})[0], /maps/);
});
test('H1d: crowd paint — about 30 % get ONE calm detail, deterministic, layouts untouched, no text / logo kinds', () => {
  const n = 4000, d = Array.from({length: n}, (_, i) => crowdDetail(i, 5)), share = d.filter(Boolean).length / n;
  assert.ok(share > .27 && share < .33, 'share ' + share); assert.deepEqual(d.slice(0, 50), Array.from({length: 50}, (_, i) => crowdDetail(i, 5)));
  assert.ok(d.filter(Boolean).every(x => CROWD_DETAILS.includes(x.kind) && ['dark', 'light'].includes(x.tone))); assert.ok(new Set(d.filter(Boolean).map(x => x.kind)).size === CROWD_DETAILS.length);
  assert.ok(!CROWD_DETAILS.some(k => /text|logo|brand|letter/.test(k)));
  const o = {rect: {x0: -20, x1: 20, z0: 0, z1: 30}, face: [0, -50], seed: 5}, a = crowdRows(o), b = crowdRows({...o, paint: true});
  assert.deepEqual(b.map(({paint, ...m}) => m), a.map(m => m)); assert.ok(b.filter(m => m.paint).length / b.length > .2); assert.ok(a.every(m => m.paint === undefined));
  for (const k of CROWD_DETAILS) for (const t of ['dark', 'light']) { const r = raster(crowdPaint(k, t), DIMS.torso), j = paintJudge(r.px, r.w, r.h); assert.deepEqual(j.fails, [], k + t); assert.equal(j.colours, 2, k + t); }
  assert.ok(toneGain('light') > 1.5 && toneGain('dark') === 1);
});
