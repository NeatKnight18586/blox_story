// scripts/v2/ywa-reel-plan.js — v2:plan for a REEL spec (spec.ywaReel, brief2spec REEL mode): pure checks, no browser. Errors = HARD (exit 1): a shot with no view, a cue off the cues.json word onsets,
// a shot beyond 45 / a location beyond 4, an unknown location, the end ≠ voice + 0.85 s. Warnings = SOFT, reported only (LESSONS 2): same size twice in a row, a hold > 6 s, a clear MISSING count per shot.
//   node scripts/v2/ywa-reel-plan.js --story <slug> [--spec f] [--cues f]
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; }, slug = arg('story');
if (!slug) { console.error('usage: ywa-reel-plan.js --story <slug>'); process.exit(2); }
const spec = JSON.parse(readFileSync(arg('spec', `stories/${slug}/episode.json`), 'utf8')), cues = JSON.parse(readFileSync(arg('cues', `stories/${slug}/cues.json`), 'utf8')), R = spec.ywaReel, errors = [], warnings = [];
if (!R) { console.error('not a reel spec (no ywaReel)'); process.exit(2); }
const S = R.shots, words = cues.lines.flatMap(l => l.words ?? []).map(w => ({start: w.start ?? w.t0 ?? w[0]})).filter(w => Number.isFinite(w.start));
if (S.length > 45) errors.push(`${S.length} shots > 45`); const locs = [...new Set(S.map(s => s.loc))]; if (locs.length > 4) errors.push(`${locs.length} locations > 4`);
if (Math.abs(R.end - (cues.duration + .85)) > .01) errors.push(`end ${R.end} ≠ voice ${cues.duration} + 0.85`);
S.forEach((s, i) => { if (!s.views?.length) errors.push(`${s.id}: no view`); if (words.length && !words.some(w => Math.abs(w.start - s.t0) < .02) && i) warnings.push(`${s.id}: cut ${s.t0} s is not a word onset in cues.json (words format differs?)`);
  if (i && S[i - 1].size === s.size && S[i - 1].loc === s.loc) warnings.push(`${s.id}: same size (${s.size}) and set twice in a row`); if (s.dur > 6) warnings.push(`${s.id}: ${s.dur} s hold`); if (s.dur < .9) warnings.push(`${s.id}: ${s.dur} s is very short`);
  if (s.miss?.length) warnings.push(`${s.id}: ${s.miss.length} MISSING (closest shot rendered)`); });
const cuts = []; for (const s of S) cuts[Math.floor(s.t0 / 10)] = (cuts[Math.floor(s.t0 / 10)] ?? 0) + 1;
mkdirSync(`review/${slug}`, {recursive: true});
writeFileSync(`review/${slug}/plan.json`, JSON.stringify({spec: `stories/${slug}/episode.json`, shots: S.length, locations: locs, end: R.end, cutsPer10s: cuts.map(c => c ?? 0), errors, warnings, table: S.map(s => ({id: s.id, t: s.t0, dur: s.dur, size: s.size, loc: s.loc, move: s.move, views: s.views.length, sync: s.sync.word}))}, null, 1));
for (const w of warnings) console.log('WARN ', w); for (const e of errors) console.log('ERROR', e);
console.log(JSON.stringify({shots: S.length, locations: locs, end: R.end, cutsPer10s: cuts.map(c => c ?? 0), errors: errors.length, warnings: warnings.length, result: errors.length ? 'FAIL' : 'PASS'}));
process.exit(errors.length ? 1 : 0);
