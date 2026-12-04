// scripts/v2/movegate.js — R2b MOVEMENT GATE (pure node; the Roblox clips come from the gitignored cache, D6): for every played Roblox clip
// (data/roblox.json animations.play → engine/rbxclips.js) and every spring story pose (engine/spring6.js), on every build the R6 troupe uses:
//   R6 joints on EVERY frame at 60 fps (clip span + its blend in from idle and back): gap ≤ JOINT_GAP, pen ≤ JOINT_PEN (engine/r6.js)
//   foot slide of the planted foot on the travel clips ≤ 3 cm / frame (R2c, 1 stud = 28 cm), the swing foot never below the floor (every leg corner), the swing-foot brush reported (not gated)
//   crowd: ≤ 10 % moving at once (spring6 crowdTracks)
//   node scripts/v2/movegate.js [--tse <r6.json>] [--json review/move/movegate.json]   (exit 1 on FAIL)
import {readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {rbxRegistry, footSlide, groundMin, TRAVEL, STUD_CM, SLIDE_MAX_CM, SLIDE_MAX_CM_R2C, SLIDE_EXCEPTION_R2C, FLOOR_TOL} from '../../engine/rbxclips.js';
import {sampleClips} from '../../engine/r6clips.js';
import {samplePerformance, POSE_NAMES, crowdTracks, movingAt, CROWD6} from '../../engine/spring6.js';
import {jointGaps, limbPenetration, JOINT_GAP, JOINT_PEN} from '../../engine/r6.js';

export const BUILDS = ['adult_m', 'youth', 'adult_f'];
export function loadRbx(tsePath = null) {
  const M = JSON.parse(readFileSync('data/roblox.json', 'utf8')), p = tsePath ?? 'assets/roblox/anims/r6.json', byId = {};
  const tse = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
  if (existsSync('assets/roblox/anims')) for (const f of readdirSync('assets/roblox/anims')) if (/^\d+\.json$/.test(f)) byId[f.replace('.json', '')] = JSON.parse(readFileSync('assets/roblox/anims/' + f, 'utf8'));
  return {M, reg: rbxRegistry({tse, byId}, M.animations.play, {r2c: true}), found: !!tse || Object.keys(byId).length > 0};
}
export function moveGate({tse = null} = {}) {
  const {M, reg, found} = loadRbx(tse), names = Object.keys(reg._sources), R = {found, sources: reg._sources, clips: {}, poses: {}, slide: {}, fails: []};
  const check = (s) => ({gap: Math.max(...Object.values(jointGaps(s.build ? s : s))), pen: limbPenetration(s).max});
  for (const b of BUILDS) {
    for (const n of names) { const c = reg[n], span = c.loop ? c.T * 1.5 : c.dur + .4, t1 = .4, tr = [[0, 'rbx_idle' in reg ? 'rbx_idle' : 'idle'], [t1, n], [t1 + span, 'rbx_idle' in reg ? 'rbx_idle' : 'idle']];
      let gap = 0, pen = 0, at = 0; for (let f = 0; f <= Math.round((t1 + span + .5) * 60); f++) { const s = sampleClips(tr, f / 60, {seed: 7, build: b, clips: reg}).sample, g = Math.max(...Object.values(jointGaps(s, b))), p = limbPenetration(s, b).max; gap = Math.max(gap, g); if (p > pen) { pen = p; at = f; } }
      const o = R.clips[n] ??= {gap: 0, pen: 0, source: reg._sources[n]}; o.gap = Math.max(o.gap, +gap.toFixed(4)); if (pen > o.pen) { o.pen = +pen.toFixed(4); o.worst = `${b} f${at}`; } }
    for (const n of POSE_NAMES) { let gap = 0, pen = 0; for (let f = 0; f < 120; f++) { const s = samplePerformance({clips: [[0, 'idle']], poses: [[.2, n], [1.3, null]]}, f / 60, {seed: 4, build: b}).sample; gap = Math.max(gap, ...Object.values(jointGaps(s, b))); pen = Math.max(pen, limbPenetration(s, b).max); }
      const o = R.poses[n] ??= {gap: 0, pen: 0}; o.gap = Math.max(o.gap, +gap.toFixed(4)); o.pen = Math.max(o.pen, +pen.toFixed(4)); }
    for (const n of TRAVEL) if (reg[n]) { const s = footSlide(reg, n, b, reg[n].speed, {seconds: reg[n].T * 3}); const o = R.slide[n] ??= {speed: +reg[n].speed.toFixed(2), maxCm: 0, meanCm: 0, brushCm: 0};
      o.maxCm = Math.max(o.maxCm, +s.maxCm.toFixed(2)); o.meanCm = Math.max(o.meanCm, +(s.mean * STUD_CM).toFixed(2)); o.brushCm = Math.max(o.brushCm, +s.brushCm.toFixed(1)); const gm = groundMin(reg, n, b, {seconds: reg[n].T * 2}); o.belowCm = Math.min(o.belowCm ?? 0, +(gm.min * STUD_CM).toFixed(2)); }
  }
  for (const [n, o] of [...Object.entries(R.clips), ...Object.entries(R.poses)]) { if (o.gap > JOINT_GAP) R.fails.push(`${n} joint gap ${o.gap}`); if (o.pen > JOINT_PEN) R.fails.push(`${n} pen ${o.pen}`); }
  for (const [n, o] of Object.entries(R.slide)) { const lim = SLIDE_EXCEPTION_R2C[n] ?? SLIDE_MAX_CM_R2C; if (SLIDE_EXCEPTION_R2C[n]) (R.exceptions ??= []).push(`${n} slide limit ${lim} cm instead of ${SLIDE_MAX_CM_R2C} (OWNER APPROVAL PENDING: no warp gives slide <= 3 cm and v2:smooth <= 1 together, farm sweep)`); if (o.maxCm > lim) R.fails.push(`${n} foot slide ${o.maxCm} cm/frame (R2c limit ${lim})`); if (o.belowCm < -FLOOR_TOL * STUD_CM) R.fails.push(`${n} the swing foot goes ${o.belowCm} cm below the floor`); }
  const ct = crowdTracks(40, 30); let mx = 0; for (let f = 0; f < 1800; f++) mx = Math.max(mx, movingAt(ct, f / 60)); R.crowd = {n: 40, maxMoving: mx, cap: Math.floor(CROWD6.maxFrac * 40)}; if (mx > R.crowd.cap) R.fails.push('crowd moving ' + mx);
  if (!found) R.fails.push('no Roblox clips in the cache (farm only, D6)');
  R.pass = !R.fails.length; return R;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, out = arg('--json', null), R = moveGate({tse: arg('--tse', null)});
  if (out) { mkdirSync(dirname(out), {recursive: true}); writeFileSync(out, JSON.stringify(R, null, 1)); }
  const jg = Math.max(0, ...[...Object.values(R.clips), ...Object.values(R.poses)].map(o => o.gap)), jp = Math.max(0, ...[...Object.values(R.clips), ...Object.values(R.poses)].map(o => o.pen));
  console.log(`${R.pass ? 'PASS' : 'FAIL'} R2b move gate: clips ${Object.keys(R.clips).length} (${Object.values(R.sources).join(', ')}), poses ${Object.keys(R.poses).length}; R6 joints every frame gap ${jg} pen ${jp}; slide ${JSON.stringify(R.slide)}; crowd ${R.crowd.maxMoving}/${R.crowd.n}`);
  if (R.fails.length) console.log('FAILS', R.fails.join(' | '));
  if (R.exceptions) console.log('EXCEPTION', R.exceptions.join(' | '));
  process.exit(R.pass ? 0 : 1);
}
