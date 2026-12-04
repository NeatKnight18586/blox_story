// scripts/v2/smoothgate.js — R2b2 SMOOTHNESS GATE (owner 2026-12-04; sibling of v2:joints, pure node; Roblox clips from the gitignored
// cache, D6). For every played Roblox clip (data/roblox.json animations.play → engine/rbxclips.js, R2b2 registry) the actor goes
// idle → clip → idle at 60 fps (travel clips: the R2b2 gait, start ramp + stop on a foot plant, the root moving by g.travel):
//   per frame f, every joint's angular velocity vector ω_f (head, shoulders, hips relative to the torso; the root rotation) and the root
//   velocity v_f (studs / frame, travel included) must be CONTINUOUS: the change a_f = |ω_f − ω_{f−1}| may not exceed
//   RATIO × the median of a over its neighbours (±WIN frames) + a small floor (noise), outside a deliberate spring snap (none in a clip).
// Also: R6 joints every frame, planted-foot slide (travel clips, ≤ 2 cm / frame), swing foot never below the floor, walk root lean /
// roll / yaw ≤ ROOT_MAX, walk hip swing ≤ ±45°.
//   node scripts/v2/smoothgate.js [--json review/move/smoothgate.json] [--old]   (--old: the R2b registry, for the before / after report)
import {readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {rbxRegistry, gait, GAIT, TRAVEL, STUD_CM, SLIDE_MAX_CM, SLIDE_MAX_CM_R2C, SLIDE_EXCEPTION_R2C, FLOOR_TOL, ROOT_MAX, SHARE} from '../../engine/rbxclips.js';
import {sampleClips} from '../../engine/r6clips.js';
import {r6Fk, jointGaps, limbPenetration, lowestR6, JOINT_GAP, JOINT_PEN} from '../../engine/r6.js';

export const RATIO = 3, WIN = 2, FLOOR_DEG = .35, FLOOR_STUD = .004, FPS = 60, HIP_LIMIT = 45, BUILD = 'adult_m';
const D = 180 / Math.PI, sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a);
const mmT = (A, B) => [0, 1, 2].map(i => [0, 1, 2].map(j => A[0][i] * B[0][j] + A[1][i] * B[1][j] + A[2][i] * B[2][j]));   // Aᵀ·B
// rotation vector (degrees) of R (log map)
const logR = R => { const c = Math.min(1, Math.max(-1, (R[0][0] + R[1][1] + R[2][2] - 1) / 2)), th = Math.acos(c); if (th < 1e-9) return [0, 0, 0];
  const k = th / (2 * Math.sin(th)) * D; return [(R[2][1] - R[1][2]) * k, (R[0][2] - R[2][0]) * k, (R[1][0] - R[0][1]) * k]; };
// the root's ground speed must not pulse per step: over the cruise frames (|v − mean| / mean ≤ tol)
export function rootSpeed(xs, {from = 0, to = xs.length - 1, tol = .01} = {}) {
  const v = []; for (let i = from + 1; i <= to; i++) v.push((xs[i] - xs[i - 1]) * FPS);
  const mean = v.reduce((a, b) => a + b, 0) / (v.length || 1), dev = Math.max(0, ...v.map(x => Math.abs(x - mean) / (mean || 1)));
  return {mean: +mean.toFixed(3), dev: +dev.toFixed(4), pass: dev <= tol};
}
export const JOINTS = ['head', 'leftShoulder', 'rightShoulder', 'leftHip', 'rightHip'];
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
// the continuity test on a velocity series (vectors): → {worst ratio over (RATIO·median + floor), frame, fails}
export function continuity(vel, floor, skip = () => false) {
  const a = vel.map((v, i) => (i ? len(sub(v, vel[i - 1])) : 0)); let worst = 0, at = -1, fails = 0;
  for (let f = 2; f < a.length; f++) { if (skip(f)) continue; const nb = []; for (let k = f - WIN; k <= f + WIN; k++) if (k !== f && k >= 1 && k < a.length) nb.push(a[k]);
    const lim = RATIO * median(nb) + floor, r = a[f] / lim; if (r > worst) { worst = r; at = f; } if (r > 1) fails++; }
  return {worst: +worst.toFixed(3), at, fails};
}
// frames of an actor: {s (sample), p (root world position incl. travel along +Z), rel (joint rotations relative to the torso)}
export function framesOf(reg, track, seconds, travel = null, {seed = 7, build = BUILD} = {}) {
  const out = [];
  for (let f = 0; f <= Math.round(seconds * FPS); f++) { const t = f / FPS, s = sampleClips(track, t, {seed, build, clips: reg}).sample, k = r6Fk(s, build), z = travel ? travel(t) : 0;
    out.push({t, s, k, p: [k.root.p[0], k.root.p[1], k.root.p[2] + z], z, rel: Object.fromEntries(JOINTS.map(j => [j, mmT(k.root.R, k[j].R)])), R0: k.root.R}); }
  return out;
}
export function judge(fr, {build = BUILD} = {}) {
  const ang = j => fr.slice(0, -1).map((x, i) => logR(mmT(x.rel[j], fr[i + 1].rel[j]))), joints = {};
  for (const j of JOINTS) joints[j] = continuity(ang(j), FLOOR_DEG);
  joints.rootRot = continuity(fr.slice(0, -1).map((x, i) => logR(mmT(x.R0, fr[i + 1].R0))), FLOOR_DEG);
  // R2c: the ground-plane travel (x, z): the root's vertical bob is the clip's own authored pelvis motion (the steady camera ignores it) and at a constant ground speed it alone sets the median, so it is judged by the joint gates, not here
  const rootVel = continuity(fr.slice(0, -1).map((x, i) => [fr[i + 1].p[0] - x.p[0], 0, fr[i + 1].p[2] - x.p[2]]), FLOOR_STUD);
  let gap = 0, pen = 0, below = 0, corner = 0, slide = 0, slideAt = -1, lean = 0, hip = 0;
  fr.forEach((x, i) => { gap = Math.max(gap, ...Object.values(jointGaps(x.s, build))); pen = Math.max(pen, limbPenetration(x.s, build).max);
    const L = x.k.leftFoot.p, R = x.k.rightFoot.p; below = Math.min(below, L[1], R[1]); corner = Math.min(corner, lowestR6(x.s, build));   // R2c: every corner of both legs (the swing foot included), not only the foot point
    lean = Math.max(lean, ...['lean', 'roll', 'yaw'].map(a => Math.abs(x.s.root[a] * D))); hip = Math.max(hip, Math.abs(x.s.pivots.leftHip[0] * D), Math.abs(x.s.pivots.rightHip[0] * D));
    const y = fr[i + 1]; if (!y) return; const lo = Math.min(L[1], R[1]), lo2 = Math.min(y.k.leftFoot.p[1], y.k.rightFoot.p[1]);
    for (const [a, b] of [[L, y.k.leftFoot.p], [R, y.k.rightFoot.p]]) if (a[1] - lo <= SHARE && b[1] - lo2 <= SHARE && b[1] < .06 && a[1] < .06) { const w = Math.hypot(b[0] - a[0], b[2] + y.z - a[2] - x.z); if ((y.z === x.z || b[2] - a[2] < 0) && w > slide) { slide = w; slideAt = i; } } });   // travelling: only the stance foot (moving back in the root frame) counts; a swing foot brushing forward is not slide
  const worst = Math.max(...Object.values(joints).map(o => o.worst), rootVel.worst);
  return {pass: worst <= 1, worst: +worst.toFixed(3), joints, rootVel, gap: +gap.toFixed(4), pen: +pen.toFixed(4), belowCm: +(below * STUD_CM).toFixed(2), cornerCm: +(corner * STUD_CM).toFixed(2), slideCm: +(slide * STUD_CM).toFixed(2), slideAt, rootMaxDeg: +lean.toFixed(2), hipMaxDeg: +hip.toFixed(1)};
}
export function loadRbx2({old = false, r2b2 = false} = {}) {
  const M = JSON.parse(readFileSync('data/roblox.json', 'utf8')), p = 'assets/roblox/anims/r6.json', byId = {}, tse = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
  if (existsSync('assets/roblox/anims')) for (const f of readdirSync('assets/roblox/anims')) if (/^\d+\.json$/.test(f)) byId[f.replace('.json', '')] = JSON.parse(readFileSync('assets/roblox/anims/' + f, 'utf8'));
  return {M, reg: rbxRegistry({tse, byId}, M.animations.play, old ? {} : r2b2 ? {r2b2: true} : {r2c: true}), found: !!tse || Object.keys(byId).length > 0};
}
// the scenario of one clip: idle → clip → idle (travel clips: R2b2 gait over 1.8 s; --old: the R2b move-test walk, dead stop)
export function scenario(reg, n, {old = false} = {}) {
  const idle = 'rbx_idle' in reg ? 'rbx_idle' : 'idle', c = reg[n], t1 = .4;
  if (TRAVEL.includes(n) && c.loop) {
    if (old) { const W0 = .2, W1 = 2.0, D0 = c.travel(W1 - W0); return {track: [[0, idle], [W0, n, {blend: .15}], [W1, idle, {blend: .2}]], seconds: 3, travel: t => (t <= W0 ? 0 : t >= W1 ? D0 : c.travel(t - W0))}; }
    const g = gait(reg, n, {t0: .2, t1: 2.0}); return {track: [[0, idle], ...g.items], seconds: g.tStop + 1, travel: g.travel, cruise: [.2 + GAIT.lead + GAIT.up + .05, g.ts - .02], gait: {ts: +g.ts.toFixed(3), Td: +g.Td.toFixed(3), tStop: +g.tStop.toFixed(3), D: +g.D.toFixed(2), rate: g.rate}};
  }
  const span = c.loop ? c.T * 1.5 : c.dur + .4; return {track: [[0, idle], [t1, n], [t1 + span, idle]], seconds: t1 + span + .6, travel: null};
}
export function smoothGate({old = false} = {}) {
  const {reg, found} = loadRbx2({old}), R = {found, old, clips: {}, fails: []};
  for (const n of Object.keys(reg._sources)) { const sc = scenario(reg, n, {old}), j = judge(framesOf(reg, sc.track, sc.seconds, sc.travel)); R.clips[n] = {...j, ...(sc.gait ? {gait: sc.gait} : {}), ...(reg[n].warpPick ? {warp: reg[n].warpPick} : {})};
    const lim = reg._r2c ? SLIDE_EXCEPTION_R2C[n] ?? SLIDE_MAX_CM_R2C : SLIDE_MAX_CM; if (reg._r2c && SLIDE_EXCEPTION_R2C[n]) R.clips[n].slideException = lim;
    if (sc.cruise && reg._r2c) { const xs = Array.from({length: Math.round(sc.seconds * FPS) + 1}, (_, f) => sc.travel(f / FPS)), r = rootSpeed(xs, {from: Math.ceil(sc.cruise[0] * FPS), to: Math.floor(sc.cruise[1] * FPS)}); R.clips[n].rootSpeed = r; if (!r.pass) R.fails.push(`${n}: root speed pulses ${(r.dev * 100).toFixed(2)} % over the cruise`); }
    if (!j.pass) R.fails.push(`${n}: smoothness ${j.worst}× the limit`);
    if (j.gap > JOINT_GAP || j.pen > JOINT_PEN) R.fails.push(`${n}: R6 joints gap ${j.gap} pen ${j.pen}`);
    if (TRAVEL.includes(n)) { if (j.slideCm > lim) R.fails.push(`${n}: foot slide ${j.slideCm} cm`); if (j.belowCm < -.5) R.fails.push(`${n}: a foot ${j.belowCm} cm below the floor`); if (j.cornerCm < -FLOOR_TOL * STUD_CM) R.fails.push(`${n}: the swing foot (a leg corner) ${j.cornerCm} cm below the floor`); }
    if (n === 'rbx_walk') { if (j.rootMaxDeg > ROOT_MAX) R.fails.push(`walk root ${j.rootMaxDeg}° > ${ROOT_MAX}°`); if (j.hipMaxDeg > HIP_LIMIT) R.fails.push(`walk hip ${j.hipMaxDeg}° > ±${HIP_LIMIT}°`); } }
  // what the source clips carry: easing per pose (KeyframeSequence by id, kept by the reader) — the Town Story Engine r6.json stores CFrames only
  const {M} = loadRbx2({old: true}); R.easing = {};
  for (const [n, e] of Object.entries(M.animations.play)) { if (n.startsWith('_')) continue; const src = reg._sources[n] ?? '-', row = {played: src, styles: 'none'};
    if (e.id && existsSync(`assets/roblox/anims/${e.id}.json`)) { const c = JSON.parse(readFileSync(`assets/roblox/anims/${e.id}.json`, 'utf8')), st = new Set(); for (const k of Object.values(c.ease ?? {})) for (const x of k) if (x) st.add(x.join('/')); row.byId = c.ease ? [...st].join(' ') : 'no easing field (digest predates R2b2 or no Pose easing)'; }
    R.easing[n] = row; }
  if (reg.rbx_walk) R.walk = {weight: reg.rbx_walk.weight, speed: +reg.rbx_walk.speed.toFixed(2), K: reg.rbx_walk.K, swing: reg.rbx_walk.swing};
  R.pass = found && !R.fails.length; return R;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, old = process.argv.includes('--old'), R = smoothGate({old}), out = a('--json');
  if (out) { mkdirSync(dirname(out), {recursive: true}); writeFileSync(out, JSON.stringify(R, null, 1)); }
  for (const [n, c] of Object.entries(R.clips)) console.log(`${c.pass ? 'ok  ' : 'FAIL'} ${n.padEnd(10)} smooth ${String(c.worst).padEnd(6)} root ${c.rootVel.worst} joints ${Object.entries(c.joints).map(([k, v]) => k + ' ' + v.worst + (v.fails ? '@' + v.at : '')).join(' ')} | gap ${c.gap} pen ${c.pen} slide ${c.slideCm} cm below ${c.belowCm} cm hip ${c.hipMaxDeg}° root ${c.rootMaxDeg}°${c.gait ? ' gait ' + JSON.stringify(c.gait) : ''}${c.warp ? ' warp ' + JSON.stringify(c.warp) : ''}`);
  console.log('easing carried by the source clips: ' + Object.entries(R.easing).map(([n, e]) => `${n} ${e.played}: ${e.styles}${e.byId ? ' | by id: ' + e.byId : ''}`).join('; '));
  if (process.argv.includes('--keys') && R.found) { const {keyTable} = await import('../../engine/rbxclips.js'), c = JSON.parse(readFileSync('assets/roblox/anims/r6.json', 'utf8')).walk, f = v => v.map(x => x.toFixed(0).padStart(4)).join('');
    const rows = keyTable(c).map(r => `${r.t.toFixed(3)} | ${['Torso', 'Left Leg', 'Right Leg', 'Left Arm', 'Right Arm'].map(p => f(r.raw[p] ?? [0, 0, 0])).join(' |')} || ${[r.ours.lean, r.ours.roll, r.ours.yaw].map(x => x.toFixed(1).padStart(5)).join('')} |${f(r.ours.lH)} |${f(r.ours.rH)} |${f(r.ours.lS)} |${f(r.ours.rS)}`);
    writeFileSync(a('--keys'), 'R2b2 walk keys (Town Story Engine walk = Roblox 180426354): raw Motor6D.Transform XYZ° per part vs converted (ours, degrees)\n  t   | Torso (RootJoint) | Left Leg | Right Leg | Left Arm | Right Arm || lean roll yaw | lH xyz | rH xyz | lS xyz | rS xyz\n' + rows.join('\n') + '\n'); }
  console.log(`${R.pass ? 'PASS' : 'FAIL'} R2b2 smoothness gate${old ? ' (--old: R2b registry)' : ''}: ${Object.keys(R.clips).length} clips${R.fails.length ? '; ' + R.fails.join('; ') : ''}`);
  process.exit(R.pass ? 0 : 1);
}
