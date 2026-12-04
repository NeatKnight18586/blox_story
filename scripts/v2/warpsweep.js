// scripts/v2/warpsweep.js — R2c constant-travel WARP SWEEP (pure maths, farm gates job: the Roblox clips exist only in the farm cache, D6).
// Pins every (blur, w) of engine/rbxclips.js strideConstant in turn (WARP_FORCE) and measures, per travel clip: the planted-foot slide (movegate's measure), the v2:smooth worst ratio
// (joints + root) and the warp's roughness. The picked values must satisfy slide ≤ 3 cm AND smooth ≤ 1 together; the table says which (blur, w) do.
//   node scripts/v2/warpsweep.js [--out review/move/warpsweep.txt] [--blurs .08,.06,...] [--ws 0,.2,...]
import {writeFileSync, mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {WARP_FORCE, footSlide, STUD_CM} from '../../engine/rbxclips.js';
import {loadRbx2, scenario, framesOf, judge} from './smoothgate.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BL = arg('--blurs', '.08,.07,.06,.05,.045,.04,.035,.03').split(',').map(Number), WS = arg('--ws', '0,.2,.4,.6,.8,1').split(',').map(Number), OUT = arg('--out', 'review/move/warpsweep.txt');
const rows = [];
for (const bl of BL) for (const w of WS) {
  WARP_FORCE.blur = bl; WARP_FORCE.w = w; const {reg, found} = loadRbx2(); if (!found) { console.log('no Roblox clips (farm only, D6)'); process.exit(0); }
  for (const n of ['rbx_walk', 'rbx_run']) { const sc = scenario(reg, n), j = judge(framesOf(reg, sc.track, sc.seconds, sc.travel)), fs = footSlide(reg, n), pk = reg[n].warpPick;
    const ok = fs.maxCm <= 3 && j.worst <= 1; rows.push(`${ok ? 'OK  ' : '    '} ${n.padEnd(8)} blur ${String(bl).padEnd(5)} w ${String(w).padEnd(3)} slide ${fs.maxCm.toFixed(2)} cm  smooth ${j.worst}  joints ${Math.max(...Object.values(j.joints).map(o => o.worst))}  root ${j.rootVel.worst}  rough ${pk?.rough}`); console.log(rows.at(-1)); }
}
WARP_FORCE.blur = null; WARP_FORCE.w = null;
mkdirSync(dirname(OUT), {recursive: true}); writeFileSync(OUT, rows.join('\n') + '\n');
