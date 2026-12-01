// scripts/v2/joints.js — L3 R6 JOINT GATE (owner rule PRODUCTION §B1): every authored R6 key (engine/r6keys.js, key / settle / antic),
// every clip of the movement library (engine/r6clips.js, every idle variant) and every joint-mode R6 cycle, sampled every 5th frame
// at 60 fps (plus each clip's blend in from idle and out to idle), for every build the R6 troupe uses. Per sample:
//   gap = the limb's attachment point (limb frame + the joint's local point) vs its torso socket (≤ 0.02 studs),
//   pen = the deepest limb surface point inside the torso box outside the joint's hinge slab (≤ 0.10 studs; engine/r6.js limbPenetration),
//   pop = the largest jump in per-frame pivot velocity on a clip switch frame (≤ 8°/frame; the shock snap is exempt).
// FAIL = exit 1. `npm run v2:joints [-- --json review/look3/joints.json]`; the format 8 plan gate (scripts/v2/plan.js) and
// scripts/v2/render.js call jointsReport() and stop a format 8 R6 spec on FAIL.
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as R from '../../engine/r6.js';
import {R6KEYS} from '../../engine/r6keys.js';
import {CLIPS, IDLE_VARIANTS, sampleClips} from '../../engine/r6clips.js';

export const BUILDS = ['adult_m', 'youth', 'adult_f', 'dummy'];
const FPS = 60, STEP = 5, POP = 8;
export function jointsReport({builds = BUILDS} = {}) {
  let gap = 0, pen = 0, pop = 0, n = 0; const worst = {gap: '', pen: '', pop: ''}, perClip = {};
  const check = (tag, s, b, clip = null) => { n++; const g = Math.max(...Object.values(R.jointGaps(s, b))), p = R.limbPenetration(s, b);
    if (g > gap) { gap = g; worst.gap = `${tag} ${b}`; } if (p.max > pen) { pen = p.max; worst.pen = `${tag} ${b} ${p.at}`; }
    if (clip) perClip[clip] = Math.max(perClip[clip] ?? 0, p.max); };
  for (const b of builds) {
    for (const [v, o] of Object.entries(R6KEYS)) for (const ph of ['key', 'settle', 'antic']) if (o[ph]) check(`key ${v}.${ph}`, R.r6FromChannelsJ({...o[ph]}, b), b);
    for (const c of R.R6CYCLE_NAMES) for (let f = 0; f < 60; f += STEP) check(`cycle ${c} f${f}`, R.r6CycleJ(c, f / FPS, {build: b}), b);
    for (const [name, c] of Object.entries(CLIPS)) {
      const span = c.loop ? c.T * 1.25 : c.dur + .6, nv = ['idle', 'sit', 'sleep', 'lookAround', 'carryLog'].includes(name) ? IDLE_VARIANTS.length : 1;
      for (let v = 0; v < nv; v++) for (let f = 0; f <= Math.round(span * FPS); f += STEP) check(`clip ${name} v${v} f${f}`, sampleClips([[0, name]], f / FPS, {variant: v, phase: 0, build: b}).sample, b, name);
      // blend in from idle at 0.5 s and back to idle at 0.5 s + span: every 5th frame, plus the pop on the two switch frames
      const t1 = .5, t2 = t1 + Math.max(span, .6), tr = [[0, 'idle'], [t1, name], [t2, 'idle']];
      for (let f = 0; f <= Math.round((t2 + .4) * FPS); f += STEP) check(`blend ${name} f${f}`, sampleClips(tr, f / FPS, {seed: 7, build: b}).sample, b, name);
      for (const ts of [t1, t2]) { if (name === 'shock' && ts === t1) continue; const f0 = Math.ceil(ts * FPS - 1e-9), at = f => sampleClips(tr, f / FPS, {seed: 7, build: b}).sample, [a, m, z] = [at(f0 - 2), at(f0 - 1), at(f0)];
        const acc = (g, i, x, y, w) => Math.abs((w - y) - (y - x)) * 180 / Math.PI;   // the jump in per-frame velocity on the switch frame
        const d = Math.max(...Object.keys(a.pivots).flatMap(k => a.pivots[k].map((x, i) => acc(k, i, x, m.pivots[k][i], z.pivots[k][i]))), acc(0, 0, a.root.lean, m.root.lean, z.root.lean));
        if (d > pop) { pop = d; worst.pop = `${name} @${ts.toFixed(2)} ${b}`; } }
    }
  }
  let legacy = 0; for (const o of Object.values(R6KEYS)) if (o.key) legacy = Math.max(legacy, ...Object.values(R.jointGaps(R.r6FromChannels({...o.key}), 'adult_m')));   // the pre-fix rig, for the record
  const pass = gap <= R.JOINT_GAP && pen <= R.JOINT_PEN && pop <= POP;
  return {pass, samples: n, maxGap: +gap.toFixed(4), maxPen: +pen.toFixed(4), maxPopDeg: +pop.toFixed(2), legacyMaxGap: +legacy.toFixed(3), worst, perClip: Object.fromEntries(Object.entries(perClip).map(([k, v]) => [k, +v.toFixed(4)])),
    limits: {gap: R.JOINT_GAP, pen: R.JOINT_PEN, popDeg: POP}};
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), out = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null, r = jointsReport();
  console.log(`v2:joints ${r.pass ? 'PASS' : 'FAIL'}  samples ${r.samples}  max gap ${r.maxGap} (≤ ${r.limits.gap})  max penetration ${r.maxPen} (≤ ${r.limits.pen})  max switch pop ${r.maxPopDeg}° (≤ ${r.limits.popDeg}°)  [pre-fix rig gap ${r.legacyMaxGap}]`);
  console.log(`  worst gap: ${r.worst.gap} · worst pen: ${r.worst.pen} · worst pop: ${r.worst.pop}`);
  if (out) writeFileSync(out, JSON.stringify(r, null, 1));
  process.exitCode = r.pass ? 0 : 1;
}
