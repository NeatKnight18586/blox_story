// scripts/v2/ywa-hook-lib.js — pure helpers for the You Win Again HOOK previs (stories/you-win-again/hook.json): load, FAIR-PLAY check, sync-time check, the sequence-rule input. No DOM, no three.
import {readFileSync} from 'node:fs';
import {sequenceRules, SHOT_TYPES} from '../../engine/shotkit.js';
export const loadHook = (p = 'stories/you-win-again/hook.json') => JSON.parse(readFileSync(p, 'utf8'));
export const loadCues = (p = 'stories/you-win-again/cues.json') => JSON.parse(readFileSync(p, 'utf8'));
// FAIR-PLAY RULE (PICTURE_LOCK header): no grown-up or townsperson ever looks at, answers or touches the HERO. Only MAE, MEDUSA, PET look at him.
export const HERO_IDS = ['hero', 'heroKid'], MAY_LOOK = ['MAE', 'MEDUSA', 'PET'];
export function fairPlay(row) {
  const fails = [];
  for (const a of row.stage?.actors ?? []) if (HERO_IDS.includes(a.looks) && !HERO_IDS.includes(a.id) && !MAY_LOOK.includes(a.role)) fails.push(`row ${row.row}: ${a.id} (${a.role}) looks at ${a.looks}`);
  for (const a of row.stage?.actors ?? []) if (a.touches && HERO_IDS.includes(a.touches)) fails.push(`row ${row.row}: ${a.id} touches ${a.touches}`);
  return fails;
}
// every row's frame time = its SYNC word's start in cues.json
export function syncCheck(hook, cues) {
  const fails = [];
  for (const r of hook.rows) { const L = cues.lines[r.sync.line - 1], w = L?.words.find(x => x.w === r.sync.word); if (!w || w.start !== r.sync.t) fails.push(`row ${r.row}: sync ${r.sync.word} t=${r.sync.t} is not line ${r.sync.line}'s word time`); }
  return fails;
}
// the sequence the previs must pass: one pick per row {row, size, beat, chars: {name: heightFrac}, anchorH}
export const seqInput = (picks) => picks.map(p => ({row: p.row, size: SHOT_TYPES[p.shot].size, beat: p.beat ?? 'story', chars: p.chars ?? {}, anchorH: p.anchorH}));
export const checkSequence = picks => sequenceRules(seqInput(picks));
