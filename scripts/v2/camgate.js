// scripts/v2/camgate.js — R2c CAMERA SMOOTHNESS GATE (owner 2026-12-04, D15; sibling of v2:smooth, pure node).
// The camera's POSITION velocity and AIM velocity (the turn of the look direction, degrees / frame) must be CONTINUOUS from frame to frame:
// the change a_f = |v_f − v_{f−1}| may not exceed RATIO (3) × the median of a over its neighbours (±WIN) + a small floor (noise) — the same
// rule as scripts/v2/smoothgate.js (`continuity`). A whip is a deliberate motion-blurred snap and is exempt (a cut is a shot boundary: judged per shot).
// Also reported (not gated): camera speed (studs / s) and aim speed (deg / s) over time, the root's ground speed, for review/move/cam-curves.png.
// Inputs (written by the farm renders): review/move/move.json `clip.cams` (the move test, 60 fps), review/golden/golden.json `flightCams.cams` (G5).
//   node scripts/v2/camgate.js [--move review/move/move.json] [--golden review/golden/golden.json] [--json review/move/camgate.json]   (exit 1 on FAIL)
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {continuity, rootSpeed} from './smoothgate.js';
export {rootSpeed};

export const FLOOR_POS = .004, FLOOR_AIM = .05, FPS = 60;
const D = 180 / Math.PI, sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// rotation vector (degrees) turning the unit direction a into b
export function turn(a, b) { const c = cross(a, b), s = len(c), th = Math.atan2(s, dot(a, b)); return s < 1e-12 ? [0, 0, 0] : c.map(v => v / s * th * D); }
// cams: [{p: [x,y,z], t: [x,y,z]}] one per frame → {pos: studs/frame vectors, aim: deg/frame vectors}
export function velocities(cams) {
  const dir = cams.map(c => unit(sub(c.t, c.p)));
  return {pos: cams.slice(1).map((c, i) => sub(c.p, cams[i].p)), aim: cams.slice(1).map((c, i) => turn(dir[i], dir[i + 1]))};
}
export function judgeCam(cams, skip = () => false) {
  const v = velocities(cams), pos = continuity(v.pos, FLOOR_POS, skip), aim = continuity(v.aim, FLOOR_AIM, skip);
  const speed = v.pos.map(x => len(x) * FPS), aimSpeed = v.aim.map(x => len(x) * FPS);
  return {pass: pos.worst <= 1 && aim.worst <= 1, pos, aim, maxSpeed: +Math.max(0, ...speed).toFixed(2), maxAimDegPerS: +Math.max(0, ...aimSpeed).toFixed(1), speed, aimSpeed};
}
export function camGate({movePath = null, goldenPath = null} = {}) {
  const R = {fails: [], move: null, flight: null};
  if (movePath && existsSync(movePath)) { const M = JSON.parse(readFileSync(movePath, 'utf8')), cams = M.clip?.cams;
    if (cams?.length) { const j = judgeCam(cams.map(c => ({p: c.p, t: c.t}))); R.move = {frames: cams.length, ...j, speed: undefined, aimSpeed: undefined}; if (!j.pass) R.fails.push(`move test: camera position ${j.pos.worst}× / aim ${j.aim.worst}× the limit`);
      if (M.clip.root) { const r = rootSpeed(M.clip.root.x, M.clip.root.cruise ?? {}); R.move.root = r; if (!r.pass) R.fails.push(`move test: root speed pulses ${(r.dev * 100).toFixed(1)} % over the cruise`); } }
    else R.fails.push('move test: no camera poses recorded (clip.cams)'); }
  if (goldenPath && existsSync(goldenPath)) { const G = JSON.parse(readFileSync(goldenPath, 'utf8')), cams = G.flightCams?.cams, segs = G.flightCams?.segs;
    if (cams?.length && segs?.length) { R.flight = {segments: []};
      for (const s of segs) { if (s.move === 'whip') continue; const f0 = Math.round(s.t[0] * FPS), f1 = Math.min(cams.length - 1, Math.round(s.t[1] * FPS)), part = cams.slice(f0, f1 + 1).map(c => ({p: c.p, t: c.t}));
        if (part.length < 8) continue; const j = judgeCam(part); R.flight.segments.push({id: s.id, frames: part.length, pos: j.pos, aim: j.aim, maxSpeed: j.maxSpeed, maxAimDegPerS: j.maxAimDegPerS}); if (!j.pass) R.fails.push(`G5 ${s.id}: camera position ${j.pos.worst}× / aim ${j.aim.worst}× the limit`); } }
    else R.fails.push('G5: no flight camera poses recorded (flight.cams)'); }
  R.pass = !R.fails.length; return R;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, R = camGate({movePath: a('--move', 'review/move/move.json'), goldenPath: a('--golden', 'review/golden/golden.json')}), out = a('--json', 'review/move/camgate.json');
  mkdirSync(dirname(out), {recursive: true}); writeFileSync(out, JSON.stringify(R, null, 1));
  if (R.move) console.log(`move test: ${R.move.frames} frames, camera position ${R.move.pos.worst}×, aim ${R.move.aim.worst}× (≤ 1), max camera speed ${R.move.maxSpeed} studs/s, aim ${R.move.maxAimDegPerS}°/s${R.move.root ? `, root ${R.move.root.mean} studs/s ±${(R.move.root.dev * 100).toFixed(2)} %` : ''}`);
  for (const s of R.flight?.segments ?? []) console.log(`G5 ${s.id}: ${s.frames} frames, position ${s.pos.worst}×, aim ${s.aim.worst}×, max ${s.maxSpeed} studs/s, ${s.maxAimDegPerS}°/s`);
  console.log(`${R.pass ? 'PASS' : 'FAIL'} R2c camera smoothness${R.fails.length ? ': ' + R.fails.join('; ') : ''}`);
  process.exit(R.pass ? 0 : 1);
}
