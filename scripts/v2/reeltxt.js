#!/usr/bin/env node
// scripts/v2/reeltxt.js — reel.txt: one line per CUT (docs/CAMERA.md "report only"), opt-in for `camera: 'gneef'` specs (REEL 2, THE LAST FLOOR).
//   node scripts/v2/reeltxt.js <episode.json> [plan.json] [out=reel.txt]
// Planned columns come from the spec (engine/presets/gneefcam.js reelLines: length, move + amount, punch, camera height, roll, size, fg);
// measured columns, when plan.json is given and holds that cut (engine/fixtures/lastfloor/ep.js planShot frames[].cut / luma), are appended:
// subject share of frame height (%), camera height above the subject's feet (studs), luma mean. Report only: never blocks.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {reelLines} from '../../engine/presets/gneefcam.js';

export function reelTxt(spec, plan = null) {
  const shots = spec.shots, end = spec.end ?? (shots.at(-1).at + (shots.at(-1).dur ?? 2)), byId = new Map((plan?.shots ?? []).map(r => [r.id, r]));
  const L = reelLines(shots, end);
  return L.map((line, i) => { if (i === 0) return line + (plan ? ' · measured: share % · cam above feet · luma' : '');
    const s = shots[i - 1]; if (!s) return line; const r = byId.get(s.id); if (!r?.frames?.length) return line;
    const fr = r.frames, mid = fr[Math.floor(fr.length / 2)], c = mid.cut ?? {}, luma = Math.min(...fr.map(f => f.luma?.mean ?? 1));
    return line + ` · measured share ${c.share != null ? Math.round(c.share * 100) + '%' : '-'} · cam ${c.camAbove != null ? c.camAbove.toFixed(1) : '-'} · luma ${luma.toFixed(2)}${luma < .38 ? ' (<.38)' : ''}`; }).join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [specPath, planPath, out = 'reel.txt'] = process.argv.slice(2), spec = JSON.parse(readFileSync(specPath, 'utf8'));
  const plan = planPath && existsSync(planPath) ? JSON.parse(readFileSync(planPath, 'utf8')) : null;
  writeFileSync(out, reelTxt(spec, plan)); console.log(`reel.txt: ${spec.shots.length} cuts → ${out}${plan ? ' (with measured columns)' : ''}`);
}
