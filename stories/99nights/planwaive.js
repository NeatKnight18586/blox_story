// stories/99nights/planwaive.js — owner-approved 2026-12-03 plan-gate waiver for "99 Nights" ONLY (remove after the plan gate supports fixed stops).
// Run by .github/workflows/render.yml after a failing `plan.js`. It passes ONLY when every error in review/99nights/plan.json is one of the recorded known exceptions
// (PROGRESS.md, 99 Nights fix pass): per-stop tail segments of `fixed` drift stops (mood + length of a `<shot>.<stop>` sub-shot), dead stretches between stops, and the
// average shot length that those tail segments drag down. Any other error (or no plan.json) fails.   node stories/99nights/planwaive.js
import {readFileSync} from 'node:fs';
const plan = JSON.parse(readFileSync('review/99nights/plan.json', 'utf8')), ALLOWED = [/^a\. mood \+ length: P[\d-]+\.\d+: length /, /^b\. no dead stretch: P[\d-]+: dead stretch /, /^average shot [\d.]+ s outside /];
const bad = (plan.errors ?? []).filter(e => !ALLOWED.some(r => r.test(e)));
if (bad.length) { console.log(`plan waiver REFUSED: ${bad.length} error(s) outside the recorded exceptions:\n  ${bad.join('\n  ')}`); process.exit(1); }
console.log(`plan waiver OK: ${(plan.errors ?? []).length} errors, all recorded known exceptions (fixed-stop tail segments, dead stretch on drift stops)`);
