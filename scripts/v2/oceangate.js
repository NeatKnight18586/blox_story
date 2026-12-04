// scripts/v2/oceangate.js — SEA-1 OCEAN KIT gates (parts/ocean.js). Exit 1 on any FAIL.
//   --maths  (pure node, the farm gates job, first): FLOATING (a box hull posed by floatPose on heightAt never clips: the water never reaches over the
//            deck, the bottom never lifts out of the water, at 32 points round the hull, calm + swell seas, swirl 0 / 1, 0–60 s), INVERSE (heightAt at a
//            displaced vertex = its displaced height, ≤ 1e-3 studs: the mesh and the JS agree), SWIRL (flow ∝ strength, 0 at strength 0), CAMERA (the dive
//            passes the camgate rule: position + aim velocity continuous, scripts/v2/camgate.js judgeCam), TRANSITION (the share of the near plane under the
//            surface per frame rises without a jump: its per-frame change passes the same continuity rule, and the crossing takes ≥ 6 frames).
//   --frames (after scripts/v2/ocean.js): BLOB (framecheck rule: an untextured / single-colour area ≤ 15 % of the frame, scripts/v2/blob5.js) on every still
//            and every 6th dive frame; HORIZON (the far edge hidden: across the horizon line of every above-water still the colour steps ≤ 12 ΔE76);
//            TRANSITION-LUMA (the mean luma of the dive frames is continuous through the surface: camgate rule on its per-frame change); FINITE (no blank frame).
//   node scripts/v2/oceangate.js [--maths] [--frames --stills renders/ocean --flight renders/ocean-flight --json review/sea/ocean.json] [--out review/sea/oceangate.json]
import {readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {oceanState, floatPose, hullPoint, heightAt, dispAt, swirlAt, underAt} from '../../parts/ocean.js';
import {flightPath} from '../../engine/fixtures/ocean/flight.js';
import {judgeCam} from './camgate.js';
import {continuity} from './smoothgate.js';
import {blobShare} from './blob5.js';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const OUT = arg('--out', 'review/sea/oceangate.json'), SHOTS = JSON.parse(readFileSync('engine/fixtures/ocean/shots.json', 'utf8'));
const R = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}; R.fails = [];

export function floatingTest({seas = ['calm', 'swell'], swirls = [0, 1], T = 60, dt = .25, hull = {L: 24, B: 8, draft: 1.3, free: 2.2}} = {}) {
  let minSub = 1e9, minFree = 1e9, n = 0; const worst = {};
  for (const sea of seas) for (const sw of swirls) { const o = oceanState({sea, swirl: {at: [0, 0], strength: sw, radius: 90}});
    const ships = Array.from({length: 10}, (_, i) => ({at: [Math.cos(i * 2.1) * (20 + i * 9), Math.sin(i * 2.1) * (20 + i * 9)], yaw: i * 37, ...hull}));
    for (let t = 0; t <= T; t += dt) for (const sh of ships) { o.centre = sh.at; const p = floatPose(o, sh, t);
      for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), m = Math.max(Math.abs(c) / (sh.L / 2), Math.abs(s) / (sh.B / 2)), u = c / m, v = s / m;
        const bot = hullPoint(sh, p, u, v, -sh.draft), top = hullPoint(sh, p, u, v, sh.free), hb = heightAt(o, bot[0], bot[2], t), ht = heightAt(o, top[0], top[2], t);
        const sub = hb - bot[1], fr = top[1] - ht; n++;
        if (sub < minSub) { minSub = sub; worst.sub = {sea, swirl: sw, t, at: sh.at, k}; } if (fr < minFree) { minFree = fr; worst.free = {sea, swirl: sw, t, at: sh.at, k}; } } } }
  return {samples: n, minSubmerged: +minSub.toFixed(3), minFreeboard: +minFree.toFixed(3), worst, pass: minSub > .1 && minFree > .1};
}
export function inverseTest({n = 4000} = {}) {
  let worst = 0; const o = oceanState({sea: 'swell', swirl: {at: [10, -20], strength: 1, radius: 90}});
  for (let i = 0; i < n; i++) { const x = Math.sin(i * 12.9898) * 300, z = Math.cos(i * 78.233) * 300, t = (i % 97) * .37; o.centre = [x * .5, z * .5];
    const d = dispAt(o, x, z, t), e = Math.abs(heightAt(o, x + d[0], z + d[2], t) - (o.level + d[1])); worst = Math.max(worst, e); }
  return {samples: n, maxError: +worst.toExponential(2), pass: worst <= 1e-3};
}
export function swirlTest() {
  const a = oceanState({swirl: {at: [0, 0], strength: 1, radius: 90}}), b = oceanState({swirl: {at: [0, 0], strength: .5, radius: 90}}), c = oceanState({swirl: {at: [0, 0], strength: 0, radius: 90}});
  const va = Math.hypot(...swirlAt(a, 40, 0)), vb = Math.hypot(...swirlAt(b, 40, 0)), vc = Math.hypot(...swirlAt(c, 40, 0));
  return {flow1: +va.toFixed(3), flowHalf: +vb.toFixed(3), flow0: vc, pass: Math.abs(vb * 2 - va) < 1e-9 && vc === 0 && va > 0};
}
// share of the camera's near plane under the surface per dive frame (9 × 16 points), and the continuity of its change
export function transitionTest(FL = SHOTS.flight, fov = 60, near = .2, aspect = 9 / 16) {
  const o = oceanState({...SHOTS.ocean, swirl: {at: [0, 0], radius: 90, t0: 0, ...FL.swirl}}), cam = flightPath(FL, oceanState({...SHOTS.ocean, swirl: {at: [0, 0], radius: 90, t0: 0, ...FL.swirl}})), N = Math.round(FL.seconds * FL.fps), share = [];
  const th = Math.tan(fov * Math.PI / 360), tw = th * aspect;
  for (let n = 0; n < N; n++) { const c = cam(n), t = FL.t0 + n / FL.fps, f = c.fwd, yaw = FL.yaw * Math.PI / 180, r = [Math.cos(yaw), 0, -Math.sin(yaw)], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    o.centre = [c.p[0], c.p[2]]; let s = 0;
    for (let j = 0; j < 16; j++) for (let i = 0; i < 9; i++) { const x = ((i + .5) / 9 * 2 - 1) * tw * near, y = (1 - (j + .5) / 16 * 2) * th * near, p = [0, 1, 2].map(a => c.p[a] + f[a] * near + r[a] * x + u[a] * y); s += underAt(o, p, t); }
    share.push(s / 144); }
  const vel = share.slice(1).map((v, i) => [v - share[i]]), cont = continuity(vel, .02), first = share.findIndex(v => v > .02), last = share.findIndex(v => v > .98);
  return {frames: N, crossing: [first, last], crossingFrames: last - first, share: share.map(v => +v.toFixed(3)), continuity: cont, pass: first >= 0 && last - first >= 6 && cont.worst <= 1};
}
const rgbaOf = (png, w = 270, h = 480) => { const py = `import sys\nfrom PIL import Image\nsys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').resize((${w}, ${h}), Image.BOX).tobytes())`;
  return new Uint8Array(execFileSync('python3', ['-c', py, png], {maxBuffer: 1 << 26})); };
const lab = (r, g, b) => { const f = c => { c /= 255; c = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; return c; }, R = f(r), G = f(g), B = f(b);
  const X = (R * .4124 + G * .3576 + B * .1805) / .95047, Y = R * .2126 + G * .7152 + B * .0722, Z = (R * .0193 + G * .1192 + B * .9505) / 1.08883, k = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
  return [116 * k(Y) - 16, 500 * (k(X) - k(Y)), 200 * (k(Y) - k(Z))]; };
// the horizon row of a still (pitch from the forward vector, vertical fov), and the colour step across it (median over columns, 6 px bands)
export function horizonStep(px, w, h, fwd, fov) {
  const pitch = Math.asin(fwd[1]), y = Math.tan(-pitch) / Math.tan(fov * Math.PI / 360), row = Math.round((1 - y) / 2 * h); if (row < 12 || row > h - 12) return null;
  const at = (x, yy) => { const i = (yy * w + x) * 4; return lab(px[i], px[i + 1], px[i + 2]); }, steps = [];
  for (let x = 4; x < w - 4; x += 6) { const a = [0, 0, 0], b = [0, 0, 0]; for (let d = 4; d < 10; d++) { const p = at(x, row - d), q = at(x, row + d); for (let k = 0; k < 3; k++) { a[k] += p[k] / 6; b[k] += q[k] / 6; } }
    steps.push(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }
  steps.sort((p, q) => p - q); return {row, median: +steps[steps.length >> 1].toFixed(2)};
}

if (argv.includes('--maths')) {
  R.maths = {floating: floatingTest(), inverse: inverseTest(), swirl: swirlTest(), camera: null, transition: null};
  const cam = flightPath(SHOTS.flight, oceanState({...SHOTS.ocean, swirl: {at: [0, 0], radius: 90, t0: 0, ...SHOTS.flight.swirl}})), N = Math.round(SHOTS.flight.seconds * SHOTS.flight.fps), J = judgeCam(Array.from({length: N}, (_, n) => { const c = cam(n); return {p: c.p, t: c.t}; }));
  R.maths.camera = {frames: N, pos: J.pos, aim: J.aim, maxSpeed: J.maxSpeed, maxAimDegPerS: J.maxAimDegPerS, pass: J.pass};
  const tr = transitionTest(); R.maths.transition = {...tr, share: undefined};
  for (const [k, v] of Object.entries(R.maths)) { if (!v.pass) R.fails.push(`maths ${k}`); console.log(`${k.padEnd(11)} ${v.pass ? 'PASS' : 'FAIL'} ${JSON.stringify({...v, share: undefined, worst: undefined, pass: undefined})}`); }
}
if (argv.includes('--frames')) {
  const SD = arg('--stills', 'renders/ocean'), FD = arg('--flight', 'renders/ocean-flight'), meta = JSON.parse(readFileSync(arg('--json', 'review/sea/ocean.json'), 'utf8'));
  R.frames = {stills: [], flight: {blob: [], luma: []}};
  for (const s of meta.stills ?? []) { const px = rgbaOf(`${SD}/${s.id}.png`), b = blobShare(px, 270, 480), row = {id: s.id, blob: {share: b.share, sky: b.sky, ok: b.ok}, fails: []};
    let mean = 0; for (let i = 0; i < px.length; i += 4) mean += px[i] + px[i + 1] + px[i + 2]; mean /= px.length * .75; if (mean < 6 || mean > 250) row.fails.push('blank frame');
    if (!b.ok) row.fails.push(`blob ${(b.share * 100).toFixed(1)} %`);
    if (s.cam.under?.mode === 0 && s.cam.fwd) { const H = horizonStep(px, 270, 480, s.cam.fwd, s.cam.fov); row.horizon = H; if (H && H.median > 12) row.fails.push(`horizon step ${H.median} ΔE`); }
    R.frames.stills.push(row); row.fails.forEach(f => R.fails.push(`${s.id}: ${f}`)); console.log(s.id.padEnd(15), row.fails.length ? 'FAIL ' + row.fails.join('; ') : 'PASS', `blob ${(b.share * 100).toFixed(1)} %`, row.horizon ? `horizon ${row.horizon.median} ΔE` : ''); }
  const files = existsSync(FD) ? readdirSync(FD).filter(f => /^F\d{4}\.png$/.test(f)).sort() : [];
  if (files.length) { const step = Math.max(1, Math.round(files.length / 120));
    for (let i = 0; i < files.length; i++) { const px = rgbaOf(`${FD}/${files[i]}`, 54, 96); let l = 0; for (let k = 0; k < px.length; k += 4) l += .2126 * px[k] + .7152 * px[k + 1] + .0722 * px[k + 2]; R.frames.flight.luma.push(+(l / (px.length / 4) / 255).toFixed(4));
      if (i % 6 === 0 || i % step === 0 && false) { const b = blobShare(rgbaOf(`${FD}/${files[i]}`), 270, 480); R.frames.flight.blob.push({n: i, share: b.share, ok: b.ok}); if (!b.ok) R.fails.push(`dive F${i}: blob ${(b.share * 100).toFixed(1)} %`); } }
    const L = R.frames.flight.luma, cont = continuity(L.slice(1).map((v, i) => [v - L[i]]), .004); R.frames.flight.lumaContinuity = cont; if (cont.worst > 1) R.fails.push(`dive luma jump ${cont.worst}x at frame ${cont.at}`);
    console.log('dive', files.length, 'frames: luma continuity', cont.worst <= 1 ? 'PASS' : 'FAIL', JSON.stringify(cont), 'blob max', Math.max(...R.frames.flight.blob.map(b => b.share)).toFixed(3)); }
}
R.pass = !R.fails.length; mkdirSync(OUT.replace(/\/[^/]+$/, ''), {recursive: true}); writeFileSync(OUT, JSON.stringify(R, null, 1));
console.log(R.pass ? 'OCEAN GATE PASS' : 'OCEAN GATE FAIL: ' + R.fails.join(' · ')); process.exit(R.pass ? 0 : 1);
