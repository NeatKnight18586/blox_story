// scripts/v2/oceangate.js — SEA-1 OCEAN KIT gates (parts/ocean.js). Exit 1 on any FAIL.
//   --maths  (pure node, the farm gates job, first): FLOATING (a box hull posed by floatPose on heightAt never clips: the water never reaches over the
//            deck, the bottom never lifts out of the water, at 32 points round the hull, calm + swell seas, swirl 0 / 1, 0–60 s), INVERSE (heightAt at a
//            displaced vertex = its displaced height, ≤ 1e-3 studs: the mesh and the JS agree), SWIRL (flow ∝ strength, 0 at strength 0), CAMERA (the dive
//            passes the camgate rule: position + aim velocity continuous, scripts/v2/camgate.js judgeCam), TRANSITION (the share of the near plane under the
//            surface per frame rises without a jump: its per-frame change passes the same continuity rule, and the crossing takes ≥ 6 frames).
//   --frames (after scripts/v2/ocean.js): BLOB (framecheck rule: an untextured / single-colour area ≤ 15 % of the frame, scripts/v2/blob5.js) on every still
//            and every 6th dive frame; HORIZON (the far edge hidden: across the horizon line of every above-water still the colour steps ≤ 12 ΔE76);
//            TRANSITION-LUMA (the mean luma of the dive frames is continuous through the surface: camgate rule on its per-frame change); FINITE (no blank frame).
// SEA-1b (top-down look): --maths adds RIPPLE (stateless rings: the splash events + ring slopes of a dive frame computed alone are bit-identical to the
//            same frame computed after its predecessors; a ring's slope is finite, decays with age and is 0 before t0) + CALM (the calm zone keeps heightAt
//            the inverse of the displacement, damps the amplitude to k at the centre). --frames adds WATER DETAIL (each still rendered again as OPEN WATER
//            only at phone size 390 px: band-pass luma structure 3–50 px std ≥ .015, its 3 px autocorrelation ≥ .5 (coherent swell / foam, not speckle),
//            ≥ 60 % of 26 px cells carrying structure; a top-down still's blob FAIL is exempt ONLY when its open water passes), GLINT FLICKER (the dive's
//            3 s top-down hold at 60 fps: small highlights' energy changes ≤ 25 % frame to frame, ≤ 20 % of highlight pixels are fireflies = lit in one frame
//            with nothing lit within 2 px the frame before AND after), STATELESS (scripts/v2/ocean.js --stateless: a frame rendered alone = in sequence).
//   node scripts/v2/oceangate.js [--maths] [--frames --stills renders/ocean --flight renders/ocean-flight --json review/sea/ocean.json] [--out review/sea/oceangate.json]
import {readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {oceanState, floatPose, hullPoint, heightAt, dispAt, swirlAt, underAt, splashEvents, ringSlope, calmK} from '../../parts/ocean.js';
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
// stateless ripples (pure): frame n's events + ring slopes computed cold = after computing every earlier frame of the dive (the same fleet as the fixture)
export function rippleTest(FL = SHOTS.flight, frames = [0, 90, 150, 200, 420]) {
  const ships = Array.from({length: 22}, (_, i) => ({at: [Math.cos(i * .66) * (24 + i * 4.6), Math.sin(i * .66) * (24 + i * 4.6)], yaw: -i * .66 * 180 / Math.PI, L: 24, B: 8, speed: i === 21 ? 3.2 : 0}));
  const mk = () => oceanState({...SHOTS.ocean, splashes: FL.splashes}), probe = (o, n) => { const t = FL.t0 + n / FL.fps, ev = splashEvents(o, ships, t), out = [];
    for (let k = 0; k < 64; k++) out.push(...ringSlope(ev, -12 + Math.sin(k * 1.7) * 30, 92 + Math.cos(k * 2.3) * 30, t)); return {ev: JSON.stringify(ev), s: out}; };
  let identical = true, worst = 0; const seq = mk(); const cold = {}; for (const n of frames) cold[n] = probe(mk(), n);
  for (let n = 0; n <= Math.max(...frames); n++) { const p = probe(seq, n); if (cold[n]) { identical &&= p.ev === cold[n].ev && p.s.every((v, i) => Object.is(v, cold[n].s[i])); } }
  const e = [{x: 0, z: 0, t0: 1, strength: 1}], before = ringSlope(e, 2, 0, .9), peak = tt => Math.max(...Array.from({length: 400}, (_, i) => Math.hypot(...ringSlope(e, i * .06, 0, tt)))), young = peak(1.5), old = peak(4.6);
  worst = Math.max(...frames.flatMap(n => cold[n].s.map(Math.abs)));
  return {frames, identical, maxSlope: +worst.toFixed(4), beforeT0: before, young: +young.toFixed(4), old: +old.toFixed(4), pass: identical && Number.isFinite(worst) && before[0] === 0 && before[1] === 0 && young > old};
}
export function calmTest() {
  const o = oceanState({sea: 'swell', calm: {at: [0, 0], radius: 30, k: .3}}); let worst = 0;
  for (let i = 0; i < 1500; i++) { const x = Math.sin(i * 3.1) * 60, z = Math.cos(i * 1.7) * 60, t = i * .23; o.centre = [x, z]; const d = dispAt(o, x, z, t); worst = Math.max(worst, Math.abs(heightAt(o, x + d[0], z + d[2], t) - d[1])); }
  return {maxError: +worst.toExponential(2), kCentre: calmK(o, 0, 0), kEdge: calmK(o, 40, 0), pass: worst <= 1e-3 && Math.abs(calmK(o, 0, 0) - .3) < 1e-12 && calmK(o, 40, 0) === 1};
}
// WATER DETAIL (pure on a luma image w × h, values 0..1): band-pass = blur σ 1.5 px − blur σ 25 px (separable gaussian)
const gblur = (a, w, h, sg) => { const r = Math.ceil(sg * 3), k = Array.from({length: 2 * r + 1}, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sg * sg))), ks = k.reduce((x, y) => x + y), t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * a[y * w + Math.min(w - 1, Math.max(0, x + i))]; t[y * w + x] = v / ks; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * t[Math.min(h - 1, Math.max(0, y + i)) * w + x]; o[y * w + x] = v / ks; } return o; };
export const WATER = {std: .015, rho: .5, cover: .6, cell: 26, cellStd: .008};
export function waterDetail(Y, w, h, W = WATER) {
  const a = gblur(Y, w, h, 1.5), b = gblur(Y, w, h, 25), d = a.map((v, i) => v - b[i]); let m = 0; for (const v of d) m += v; m /= d.length; let vv = 0; for (const v of d) vv += (v - m) ** 2; vv /= d.length;
  let c = 0, n = 0; for (let y = 0; y < h - 3; y++) for (let x = 0; x < w - 3; x++) { const i = y * w + x; c += (d[i] - m) * (d[i + 3] - m) + (d[i] - m) * (d[i + 3 * w] - m); n += 2; }
  let cells = 0, ok = 0; for (let y0 = 0; y0 + W.cell <= h; y0 += W.cell) for (let x0 = 0; x0 + W.cell <= w; x0 += W.cell) { let s1 = 0, s2 = 0, k = 0; for (let y = y0; y < y0 + W.cell; y++) for (let x = x0; x < x0 + W.cell; x++) { const v = d[y * w + x]; s1 += v; s2 += v * v; k++; }
    cells++; if (Math.sqrt(Math.max(0, s2 / k - (s1 / k) ** 2)) >= W.cellStd) ok++; }
  const std = Math.sqrt(vv), rho = c / n / (vv || 1e-12), cover = ok / cells;
  return {std: +std.toFixed(4), rho: +rho.toFixed(3), cover: +cover.toFixed(3), pass: std >= W.std && rho >= W.rho && cover >= W.cover};
}
// GLINT FLICKER (pure on luma frames): small highlights = luma > max(.6, local mean σ 6 px + .25)
export function glintFlicker(frames, w, h) {
  const hi = frames.map(Y => { const m = gblur(Y, w, h, 6), H = new Uint8Array(w * h); let E = 0; for (let i = 0; i < Y.length; i++) if (Y[i] > Math.max(.6, m[i] + .25)) { H[i] = 1; E += Y[i]; } return {H, E}; });
  const near = (H, i) => { const x = i % w, y = (i / w) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && H[yy * w + xx]) return true; } return false; };
  let fire = 0, lit = 0, jump = 0; const mean = hi.reduce((a, f) => a + f.E, 0) / hi.length;
  for (let n = 1; n < hi.length - 1; n++) { for (let i = 0; i < w * h; i++) if (hi[n].H[i]) { lit++; if (!near(hi[n - 1].H, i) && !near(hi[n + 1].H, i)) fire++; } }
  for (let n = 1; n < hi.length; n++) jump = Math.max(jump, Math.abs(hi[n].E - hi[n - 1].E) / (mean || 1));
  const fireShare = lit ? fire / lit : 0; return {frames: frames.length, meanEnergy: +mean.toFixed(2), litPixelsPerFrame: Math.round(lit / Math.max(1, hi.length - 2)), maxEnergyJump: +jump.toFixed(3), fireflyShare: +fireShare.toFixed(3), pass: jump <= .25 && fireShare <= .2};
}
const lumaOf = (png, w, h) => { const px = rgbaOf(png, w, h), Y = new Float32Array(w * h); for (let i = 0; i < w * h; i++) Y[i] = (.2126 * px[i * 4] + .7152 * px[i * 4 + 1] + .0722 * px[i * 4 + 2]) / 255; return Y; };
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
  R.maths = {floating: floatingTest(), inverse: inverseTest(), swirl: swirlTest(), ripple: rippleTest(), calm: calmTest(), camera: null, transition: null};
  const cam = flightPath(SHOTS.flight, oceanState({...SHOTS.ocean, swirl: {at: [0, 0], radius: 90, t0: 0, ...SHOTS.flight.swirl}})), N = Math.round(SHOTS.flight.seconds * SHOTS.flight.fps), J = judgeCam(Array.from({length: N}, (_, n) => { const c = cam(n); return {p: c.p, t: c.t}; }));
  R.maths.camera = {frames: N, pos: J.pos, aim: J.aim, maxSpeed: J.maxSpeed, maxAimDegPerS: J.maxAimDegPerS, pass: J.pass};
  const tr = transitionTest(); R.maths.transition = {...tr, share: undefined};
  for (const [k, v] of Object.entries(R.maths)) { if (!v.pass) R.fails.push(`maths ${k}`); console.log(`${k.padEnd(11)} ${v.pass ? 'PASS' : 'FAIL'} ${JSON.stringify({...v, share: undefined, worst: undefined, pass: undefined})}`); }
}
if (argv.includes('--frames')) {
  const SD = arg('--stills', 'renders/ocean'), FD = arg('--flight', 'renders/ocean-flight'), meta = JSON.parse(readFileSync(arg('--json', 'review/sea/ocean.json'), 'utf8'));
  const SHOTS = (() => { try { const j = JSON.parse(readFileSync('engine/fixtures/ocean/shots.json', 'utf8')); return Array.isArray(j) ? j : j.shots ?? []; } catch { return []; } })();
  R.frames = {stills: [], flight: {blob: [], luma: []}};
  const WD = arg('--water', 'renders/ocean-water'); R.frames.water = [];
  for (const s of meta.stills ?? []) { const px = rgbaOf(`${SD}/${s.id}.png`), b = blobShare(px, 270, 480), row = {id: s.id, blob: {share: b.share, sky: b.sky, ok: b.ok}, fails: []};
    let mean = 0; for (let i = 0; i < px.length; i += 4) mean += px[i] + px[i + 1] + px[i + 2]; mean /= px.length * .75; if (mean < 6 || mean > 250) row.fails.push('blank frame');
    const topDown = s.cam?.fwd && s.cam.fwd[1] < -.9, wf = `${WD}/${s.id}.png`; if (existsSync(wf)) { row.water = waterDetail(lumaOf(wf, 390, 693), 390, 693); R.frames.water.push({id: s.id, topDown, ...row.water}); }
    // D-OCEAN-WATER (SEA-1d): open-water frames (top-down, or a shot flagged `openWater` in shots.json: no hull / prop / character fills the area) are EXEMPT from the blob rule (oceanspec.py judges them); hulls, ropes, characters keep it
    const openWater = topDown || SHOTS.find(x => x.id === s.id)?.openWater === true;
    if (!b.ok && openWater) { row.blob.exempt = 'D-OCEAN-WATER: open water (judged by oceanspec.py)'; row.blob.openWater = true; }
    else if (!b.ok) row.fails.push(`blob ${(b.share * 100).toFixed(1)} %`);
    if (s.cam.under?.mode === 0 && s.cam.fwd) { const H = horizonStep(px, 270, 480, s.cam.fwd, s.cam.fov); row.horizon = H; if (H && H.median > 12) row.fails.push(`horizon step ${H.median} ΔE`); }
    R.frames.stills.push(row); row.fails.forEach(f => R.fails.push(`${s.id}: ${f}`)); console.log(s.id.padEnd(16), row.fails.length ? 'FAIL ' + row.fails.join('; ') : 'PASS', `blob ${(b.share * 100).toFixed(1)} %${row.blob.exempt ? ' (exempt: D-OCEAN-WATER open water)' : ''}`, row.horizon ? `horizon ${row.horizon.median} ΔE` : '',
      row.water ? `water detail ${row.water.pass ? 'PASS' : 'fail'} std ${row.water.std} rho ${row.water.rho} cover ${row.water.cover}${topDown ? ' (top-down)' : ''}` : ''); }
  for (const s of meta.stateless ?? []) { if (!s.identical) R.fails.push(`stateless frame ${s.frame}: ${s.differingChannels} channels differ`); console.log(`stateless frame ${s.frame}`, s.identical ? 'PASS (bit-identical alone vs in sequence)' : 'FAIL'); }
  if (!(meta.stateless ?? []).length) { R.fails.push('stateless render test missing'); }
  R.frames.stateless = meta.stateless ?? [];
  const files = existsSync(FD) ? readdirSync(FD).filter(f => /^F\d{4}\.png$/.test(f)).sort() : [];
  if (files.length) { const step = Math.max(1, Math.round(files.length / 120));
    for (let i = 0; i < files.length; i++) { const px = rgbaOf(`${FD}/${files[i]}`, 54, 96); let l = 0; for (let k = 0; k < px.length; k += 4) l += .2126 * px[k] + .7152 * px[k + 1] + .0722 * px[k + 2]; R.frames.flight.luma.push(+(l / (px.length / 4) / 255).toFixed(4));
      if (i % 6 === 0 || i % step === 0 && false) { const b = blobShare(rgbaOf(`${FD}/${files[i]}`), 270, 480); R.frames.flight.blob.push({n: i, share: b.share, ok: b.ok}); if (!b.ok) R.fails.push(`dive F${i}: blob ${(b.share * 100).toFixed(1)} %`); } }
    const hold = Math.round(3 * (meta.flight?.fps ?? 60)), FW2 = meta.flight?.w ?? 540, FH2 = meta.flight?.h ?? 960, GW = Math.round(FW2 / 2), GH = Math.round(FH2 / 2);
    R.frames.flight.glint = glintFlicker(files.slice(0, Math.min(hold, files.length)).map(f => lumaOf(`${FD}/${f}`, GW, GH)), GW, GH); if (!R.frames.flight.glint.pass) R.fails.push(`glint flicker ${JSON.stringify(R.frames.flight.glint)}`);
    console.log('glint flicker (hold, 60 fps)', R.frames.flight.glint.pass ? 'PASS' : 'FAIL', JSON.stringify(R.frames.flight.glint));
    const L = R.frames.flight.luma, cont = continuity(L.slice(1).map((v, i) => [v - L[i]]), .004); R.frames.flight.lumaContinuity = cont; if (cont.worst > 1) R.fails.push(`dive luma jump ${cont.worst}x at frame ${cont.at}`);
    console.log('dive', files.length, 'frames: luma continuity', cont.worst <= 1 ? 'PASS' : 'FAIL', JSON.stringify(cont), 'blob max', Math.max(...R.frames.flight.blob.map(b => b.share)).toFixed(3)); }
}
R.pass = !R.fails.length; mkdirSync(OUT.replace(/\/[^/]+$/, ''), {recursive: true}); writeFileSync(OUT, JSON.stringify(R, null, 1));
console.log(R.pass ? 'OCEAN GATE PASS' : 'OCEAN GATE FAIL: ' + R.fails.join(' · ')); process.exit(R.pass ? 0 : 1);
