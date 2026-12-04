// scripts/v2/farminputs.js — PARALLEL FARM PLANNER (R2c round 3, owner 2026-12-04). Pure node, no render.
// Each render job of .github/workflows/farm.yml (golden · move · lock) is a function of a set of tracked files. The planner hashes them (sha256 of path + bytes,
// `git ls-files` order) and compares with the stamp the LAST successful job committed next to its result; when they match, the job is skipped and the committed
// result stands. `force` in the request line (first line of assets/realism.request) runs every wanted job anyway.
//   node scripts/v2/farminputs.js plan  "<request line>"   → GitHub `key=value` outputs (run_golden, run_flight, run_move, run_lock, gates, collect, why_*)
//   node scripts/v2/farminputs.js stamp <golden|move|lock> → writes the stamp file of that job
//   node scripts/v2/farminputs.js hash  <golden|move|lock> → prints the hash
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// shared by every render: the engine, the parts, the actors, the data, the asset list
const CORE = ['engine/', 'parts/', 'avatar-style/', 'cast/', 'beasts/', 'data/', 'assets/realism.json', 'package.json', 'package-lock.json', 'scripts/v2/browser.js', 'scripts/v2/tex4.js', 'scripts/v2/matcap4.js', 'scripts/v2/fetch-assets.py', 'scripts/v2/roblox-fetch.js'];
export const JOBS = {
  golden: {stamp: 'review/golden/.inputs-golden', files: [...CORE, 'scripts/v2/golden.js', 'scripts/v2/golden-sheet.py', 'scripts/v2/framecheck.js', 'scripts/v2/framecheck5.js', 'scripts/v2/lookmetrics.py']},
  move: {stamp: 'review/move/.inputs-move', files: [...CORE, 'scripts/v2/movesheet.js', 'scripts/v2/movegate.js', 'scripts/v2/smoothgate.js', 'scripts/v2/walkcurves.js', 'scripts/v2/lookmetrics.py', 'scripts/v2/sheet.py']},
  lock: {stamp: 'review/golden/.inputs-lock', files: [...CORE, 'scripts/v2/golden.js', 'scripts/v2/golden-sheet.py', 'scripts/v2/framecheck.js', 'scripts/v2/framecheck5.js', 'scripts/v2/lookmetrics.py', 'scripts/v2/goldencheck.js', 'scripts/v2/goldendiff.py', 'scripts/v2/camgate.js', 'review/golden/baseline/']},
};
const WANT = {golden: /^(?!.*\bherobody\b).*\bgolden\b/, move: /\bmovesheet\b/, lock: /\b(lock|r2c|goldencheck)\b/};
export function trackedFiles(prefixes, list = null) {
  const all = list ?? execFileSync('git', ['ls-files'], {encoding: 'utf8', maxBuffer: 1 << 28}).split('\n').filter(Boolean);
  return all.filter(f => prefixes.some(p => (p.endsWith('/') ? f.startsWith(p) : f === p)) && !/\/\.inputs/.test(f)).sort();
}
export function hashFiles(files, read = f => readFileSync(f)) { const h = createHash('sha256'); for (const f of files) { h.update(f + '\0'); h.update(read(f)); h.update('\0'); } return h.digest('hex'); }
export const hashJob = (name, list = null, read) => hashFiles(trackedFiles(JOBS[name].files, list), read);
// pure: the plan from the request line + the current / stamped hashes
export function plan(line, now, stamped) {
  const force = /\bforce\b/.test(line), want = Object.fromEntries(Object.keys(JOBS).map(k => [k, WANT[k].test(line)])), run = {}, why = {};
  for (const k of Object.keys(JOBS)) { run[k] = want[k] && (force || !stamped[k] || stamped[k] !== now[k]); why[k] = !want[k] ? 'not requested' : run[k] ? (force ? 'force' : !stamped[k] ? 'no earlier result' : 'inputs changed') : 'inputs unchanged: the committed result stands'; }
  const any = Object.values(want).some(Boolean) || /\bgates\b/.test(line);   // `gates` alone: only the pure-maths job (+ `sweep`: the warp sweep) and the collect commit
  return {run, why, gates: any, collect: any, flight: run.golden};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, a] = process.argv.slice(2);
  if (cmd === 'hash') console.log(hashJob(a));
  else if (cmd === 'stamp') { writeFileSync(JOBS[a].stamp, hashJob(a) + '\n'); console.log(`stamp ${JOBS[a].stamp}`); }
  else if (cmd === 'plan') {
    const now = {}, stamped = {}; for (const k of Object.keys(JOBS)) { now[k] = hashJob(k); stamped[k] = existsSync(JOBS[k].stamp) ? readFileSync(JOBS[k].stamp, 'utf8').trim() : null; }
    const P = plan(a ?? '', now, stamped), out = [`line=${a ?? ''}`, `gates=${P.gates}`, `collect=${P.collect}`, `flight=${P.flight}`, ...Object.keys(JOBS).flatMap(k => [`run_${k}=${P.run[k]}`, `why_${k}=${P.why[k]}`])];
    console.log(out.join('\n'));
  }
}
