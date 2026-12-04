// scripts/v2/walkcurves.js — R2b2 review data: the walk's joint curves BEFORE (R2b registry) vs AFTER (R2b2 registry), as rendered
// (sampleClips → R6 joint solve), 2 walk cycles at 60 fps: hips / shoulders x (swing), root lean / roll / yaw; plus the move-test walk's
// root ground speed (R2b: dead stop at 2.0 s; R2b2: gait ramp up, stop on a foot plant). → review/move/walk-curves.json, then
// python3 scripts/v2/walkcurves.py draws review/move/walk-curves.png. Clips from the gitignored cache (D6).
//   node scripts/v2/walkcurves.js [--out review/move]
import {writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {loadRbx2, scenario, framesOf} from './smoothgate.js';
import {sampleClips} from '../../engine/r6clips.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, OUT = arg('--out', 'review/move'), D = 180 / Math.PI;
const cycles = reg => { const c = reg.rbx_walk, n = Math.round(c.T * 2 * 60), rows = [];
  for (let f = 0; f <= n; f++) { const s = sampleClips([[0, 'rbx_walk']], f / 60, {seed: 3, clips: reg, variant: 0, phase: 0}).sample;
    rows.push({t: f / 60, lH: s.pivots.leftHip[0] * D, rH: s.pivots.rightHip[0] * D, lS: s.pivots.leftShoulder[0] * D, rS: s.pivots.rightShoulder[0] * D, lean: s.root.lean * D, roll: s.root.roll * D, yaw: s.root.yaw * D}); }
  return rows; };
const speed = (reg, old) => { const sc = scenario(reg, 'rbx_walk', {old}), fr = framesOf(reg, sc.track, Math.min(sc.seconds, 3), sc.travel); return fr.slice(0, -1).map((x, i) => ({t: x.t, v: (fr[i + 1].z - x.z) * 60})); };
const A = loadRbx2({old: true}), B = loadRbx2({old: false});
if (!A.found) { console.log('no Roblox clips in the cache (D6): run on the farm'); process.exit(0); }
const R = {before: {cycle: cycles(A.reg), speed: speed(A.reg, true), weight: 1}, after: {cycle: cycles(B.reg), speed: speed(B.reg, false), weight: B.reg.rbx_walk.weight}};
mkdirSync(OUT, {recursive: true}); writeFileSync(`${OUT}/walk-curves.json`, JSON.stringify(R));
execFileSync('python3', ['scripts/v2/walkcurves.py', `${OUT}/walk-curves.json`, `${OUT}/walk-curves.png`], {stdio: 'inherit'});
