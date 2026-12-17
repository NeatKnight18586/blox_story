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
// SEA-1 (opt-in, outside plan() so the R2c plan stays as it is): the ocean kit review job, keyword `ocean`; no Roblox cache needed
export const JOBS_OPT = {ocean: {stamp: 'review/sea/.inputs-ocean', files: [...CORE, 'scripts/v2/ocean.js', 'scripts/v2/oceangate.js', 'scripts/v2/ocean-sheet.py', 'scripts/v2/ocean-bake.py', 'scripts/v2/oceanspec.py', 'scripts/v2/lookmetrics.py', 'scripts/v2/blob5.js', 'scripts/v2/camgate.js', 'scripts/v2/smoothgate.js', 'assets/hdri/']},
  // SHIP-1b: the fleet kit review job, keyword `fleet` (fetches the 3 ships into the Roblox cache with the farm key, D6)
  fleet: {stamp: 'review/sea/.inputs-fleet', files: [...CORE, 'scripts/v2/fleet.js', 'scripts/v2/fleet-prep.js', 'scripts/v2/ship-real-prep.js', 'scripts/v2/fleet-real.py', 'scripts/v2/fleet-real-e.py', 'scripts/v2/fleet-ref-thumb.py', 'engine/fixtures/fleet/', 'engine/look5.js', 'assets/realism.json', 'parts/shipkit.js', 'scripts/v2/fetch-assets.py', '.github/workflows/farm.yml', 'scripts/v2/fleet-sheet.py', 'scripts/v2/cam-sheet.py', 'scripts/v2/ocean-bake.py', 'scripts/v2/lookmetrics.py', 'tests/roblox-tracked.js']},
  // SHIP-1c plan A: the processed ship cache as a 1-day artifact (keyword `shipcache`; never stamped, so it runs whenever asked)
  // KRAKEN-1b: the tentacle kit look-dev (fleet fixture ?kraken), keyword `kraken`, 20 shards
  kraken: {stamp: 'review/sea/.inputs-kraken', files: [...CORE, 'parts/kraken.js', 'parts/kraken-arm.json', 'scripts/v2/kraken.js', 'scripts/v2/kraken-sheet.py', 'scripts/v2/kraken-prep.js', 'engine/fixtures/fleet/', 'engine/look5.js', 'assets/realism.json', 'parts/shipkit.js', 'parts/ocean.js', 'scripts/v2/ship-real-prep.js', 'scripts/v2/ocean-bake.py', '.github/workflows/farm.yml', 'tests/roblox-tracked.js']},
  // SEA-2: underwater + whirlpool kit review (fleet fixture ?sea2), keyword `sea2`, 20 shards
  sea2: {stamp: 'review/sea/.inputs-sea2', files: [...CORE, 'parts/underwater.js', 'parts/whirlpool.js', 'parts/kraken.js', 'parts/kraken-arm.json', 'scripts/v2/sea2.js', 'scripts/v2/sea2-sheet.py', 'scripts/v2/lookmetrics.py', 'engine/fixtures/fleet/', 'parts/shipkit.js', 'parts/ocean.js', 'scripts/v2/ship-real-prep.js', 'scripts/v2/ocean-bake.py', '.github/workflows/farm.yml', 'tests/roblox-tracked.js']},
  // SEA-ROPE: knot kit + small props + the wire through engine/episode.html (keyword `searope`, 20 shards, props-sheet.png)
  searope: {stamp: 'review/sea-rope/.inputs-searope', files: [...CORE, 'parts/knots.js', 'parts/seaprops.js', 'parts/seawire.js', 'avatar-style/extras-sea.js', 'stories/sea-rope/world.js', 'scripts/v2/searope-sheet.js', 'scripts/v2/searope-sheet.py', 'scripts/v2/searope-match.js', 'engine/fixtures/fleet/world.js', 'engine/fixtures/fleet/fleet.js', 'engine/fixtures/fleet/kraken.js', 'engine/fixtures/fleet/sea2.js', 'engine/episode.js', 'scripts/v2/ocean-bake.py', 'parts/ocean.js', 'parts/kraken.js', 'parts/whirlpool.js', 'parts/underwater.js', 'engine/flight.js', 'tests/v2/knots.test.js', 'tests/v2/seaprops.test.js', '.github/workflows/farm.yml']},
  // SEA-ROPE CAST (D16/D17): hero beanie + pirate catalog + cast presets + lineup, keyword `cast`, 20 shards
  cast: {stamp: 'review/cast/.inputs-cast', files: [...CORE, 'engine/cand5.js', 'engine/hatfit5.js', 'engine/cast5.js', 'parts/seacast.js', 'parts/seawire.js', 'cast/hero.json', 'scripts/v2/roblox-fetch.js', 'scripts/v2/cast-pick.py', 'scripts/v2/cast-remix.py', 'scripts/v2/store-import.js', 'scripts/v2/noscripts.js', 'cast/captain.json', 'scripts/v2/cast-shard.js', 'scripts/v2/cast-join.py', 'engine/fixtures/cast/', 'data/roblox.json']},
  // SEA-ROPE animatic + previs (keyword `searopeanim`, 20 shards): every frame of the 60 fps low-res animatic through renderFrameSea + one frame per lock row
  searopeanim: {stamp: 'review/sea-rope/.inputs-searopeanim', files: [...CORE, 'parts/seawire.js', 'parts/seaflight.js', 'parts/seaprops.js', 'parts/knots.js', 'stories/sea-rope/episode.json', 'stories/sea-rope/cues.json', 'stories/sea-rope/world.js', 'scripts/v2/searope-anim.js', 'scripts/v2/searope-anim-join.py', 'engine/fixtures/fleet/', 'engine/episode.js', '.github/workflows/farm.yml']},
  // SEA-ROPE hook previs (keyword `hookprevis`, with `cast`; 20 shards): SHOT KIT variants of PICTURE_LOCK rows 1-18
  hookprevis: {stamp: 'review/sea-rope/.inputs-hookprevis', files: [...CORE, 'engine/shotkit.js', 'parts/seashot.js', 'parts/seawire.js', 'parts/seacast.js', 'parts/seagate.js', 'parts/seaprops.js', 'parts/knots.js', 'stories/sea-rope/episode.json', 'stories/sea-rope/hook-shots.json', 'stories/sea-rope/cues.json', 'scripts/v2/hook-previs.js', 'scripts/v2/hook-previs-join.py', 'engine/fixtures/fleet/', 'engine/episode.js', '.github/workflows/farm.yml']},
  // SEA-ROPE STAGES + MARKS (keyword `stagemarks`, with `cast`; 20 shards): 12 candidate camera marks per stage (stories/sea-rope/stages.json) on the real cast, gated, marks-<stage>.png
  stagemarks: {stamp: 'review/sea-rope/.inputs-stagemarks', files: [...CORE, 'engine/shotkit.js', 'parts/seastage.js', 'parts/seashot.js', 'parts/seawire.js', 'parts/seacast.js', 'parts/seagate.js', 'parts/seaprops.js', 'parts/knots.js', 'parts/ocean.js', 'stories/sea-rope/episode.json', 'stories/sea-rope/stages.json', 'stories/sea-rope/cues.json', 'scripts/v2/stage-marks.js', 'scripts/v2/stage-marks-join.py', 'engine/fixtures/fleet/', 'engine/episode.js', '.github/workflows/farm.yml']},
  // SEA-ROPE ANIMATION REVIEW (keyword `anim`, 20 shards; needs only castprep): the animation library on the dressed deck set, the golden DS-Ad composition: anim-sheet.png + anim.mp4
  anim: {stamp: 'review/sea-rope/.inputs-anim', files: [...CORE, 'engine/animlib.js', 'engine/rbxclips.js', 'engine/r6clips.js', 'engine/r6.js', 'engine/shotkit.js', 'parts/seastage.js', 'parts/seashot.js', 'parts/seawire.js', 'parts/seacast.js', 'parts/seagate.js', 'parts/seaprops.js', 'parts/knots.js', 'parts/ocean.js', 'data/animlib.json', 'stories/sea-rope/episode.json', 'stories/sea-rope/stages.json', 'stories/sea-rope/sets.json', 'scripts/v2/anim-set.js', 'scripts/v2/anim-join.py', 'scripts/v2/anim-fetch.js', 'scripts/v2/png.js', 'engine/fixtures/fleet/', 'engine/episode.js', '.github/workflows/farm.yml', 'tests/v2/golden-shots.json']},
  // SEA-ROPE STORY SET (keyword `deckset`, with `cast`; 8 shards): the deck set + 3 fixed setups + camera-relative light rig, deckset.png
  // SEA-ROPE REEL (keyword `reel`, 20 shards; needs castprep): the 45-shot low-res animatic from BRIEF.md (presets: golden deck cameras + spectacle cameras): animatic.mp4 + reel-sheet.png + reel.txt
  reel: {stamp: 'review/sea-rope/.inputs-reel', files: [...CORE, 'engine/seapresets.js', 'engine/animlib.js', 'engine/rbxclips.js', 'engine/r6clips.js', 'engine/r6.js', 'engine/shotkit.js', 'parts/seastage.js', 'parts/seashot.js', 'parts/seawire.js', 'parts/seacast.js', 'parts/seagate.js', 'parts/seaprops.js', 'parts/knots.js', 'parts/ocean.js', 'data/animlib.json', 'tests/v2/golden-shots.json', 'stories/sea-rope/BRIEF.md', 'stories/sea-rope/episode.json', 'stories/sea-rope/sets.json', 'stories/sea-rope/stages.json', 'stories/sea-rope/cues.json', 'stories/sea-rope/world.js', 'scripts/v2/searope-reel.js', 'scripts/v2/searope-reel-join.py', 'scripts/v2/reel2spec.js', 'scripts/v2/brief2spec.js', 'scripts/v2/plan.js', 'engine/fixtures/fleet/']},
  // SEA-ROPE WORLD EXPORT (keyword `world`, 1 job, needs castprep): the REAL sets the layout reel renders -> stories/sea-rope/board/world.json (board studs) + review/sea-rope/world-sheet.png
  world: {stamp: 'review/sea-rope/.inputs-world', files: [...CORE, 'parts/seastage.js', 'parts/seawire.js', 'parts/seacast.js', 'engine/sealayout.js', 'stories/sea-rope/episode.json', 'stories/sea-rope/sets.json', 'stories/sea-rope/stages.json', 'scripts/v2/searope-world.js', 'scripts/v2/searope-world-build.js', 'scripts/v2/searope-world-sheet.py', 'engine/fixtures/fleet/']},
  // SEA-ROPE CLAY CHECK (keyword `clay`, 20 shards, needs castprep): every board camera of stories/sea-rope/board/layout.json in the real engine (first frame, 270x480) beside its panel -> review/sea-rope/clay-1..4.png
  clay: {stamp: 'review/sea-rope/.inputs-clay', files: [...CORE, 'parts/seastage.js', 'parts/seawire.js', 'parts/seacast.js', 'parts/seagate.js', 'parts/sealine.js', 'parts/kraken.js', 'engine/fixtures/fleet/kraken.js', 'engine/r6keys.js', 'engine/animlib.js', 'parts/seaprops.js', 'engine/sealayout.js', 'engine/seapresets.js', 'engine/camrecipe.js', 'stories/sea-rope/episode.json', 'stories/sea-rope/sets.json', 'stories/sea-rope/stages.json', 'stories/sea-rope/board/layout.json', 'stories/sea-rope/board/world.json', 'stories/sea-rope/board/layout-p1.png', 'stories/sea-rope/board/layout-p2.png', 'stories/sea-rope/board/layout-p3.png', 'stories/sea-rope/board/layout-p4.png', 'scripts/v2/searope-clay.js', 'scripts/v2/searope-clay-join.py', 'scripts/v2/searope-reel.js']},
  deckset: {stamp: 'review/sea-rope/.inputs-deckset', files: [...CORE, 'engine/shotkit.js', 'parts/seastage.js', 'parts/seashot.js', 'parts/seawire.js', 'parts/seacast.js', 'parts/seagate.js', 'parts/seaprops.js', 'parts/knots.js', 'parts/ocean.js', 'stories/sea-rope/episode.json', 'stories/sea-rope/stages.json', 'stories/sea-rope/sets.json', 'stories/sea-rope/cues.json', 'scripts/v2/deck-set.js', 'scripts/v2/deck-set-join.py', 'scripts/v2/png.js', 'engine/fixtures/fleet/', 'engine/episode.js', '.github/workflows/farm.yml', 'tests/v2/golden-shots.json']},
  shipcache: {stamp: 'review/sea/.inputs-shipcache', files: ['scripts/v2/roblox-fetch.js', 'scripts/v2/fleet-prep.js', 'parts/shipkit.js', 'data/roblox.json']}};
export function planOpt(line, now, stamped, name = 'ocean') { const force = /\bforce\b/.test(line), want = new RegExp(`\\b${name}\\b`).test(line), run = want && (force || !stamped[name] || stamped[name] !== now[name]);
  return {want, run, why: !want ? 'not requested' : run ? (force ? 'force' : !stamped[name] ? 'no earlier result' : 'inputs changed') : 'inputs unchanged: the committed result stands'}; }
const WANT = {golden: /^(?!.*\bherobody\b).*\bgolden\b/, move: /\bmovesheet\b/, lock: /\b(lock|r2c|goldencheck)\b/};
export function trackedFiles(prefixes, list = null) {
  const all = list ?? execFileSync('git', ['ls-files'], {encoding: 'utf8', maxBuffer: 1 << 28}).split('\n').filter(Boolean);
  return all.filter(f => prefixes.some(p => (p.endsWith('/') ? f.startsWith(p) : f === p)) && !/\/\.inputs/.test(f)).sort();
}
export function hashFiles(files, read = f => readFileSync(f)) { const h = createHash('sha256'); for (const f of files) { h.update(f + '\0'); h.update(read(f)); h.update('\0'); } return h.digest('hex'); }
export const hashJob = (name, list = null, read) => hashFiles(trackedFiles((JOBS[name] ?? JOBS_OPT[name]).files, list), read);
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
  else if (cmd === 'stamp') { const J = JOBS[a] ?? JOBS_OPT[a]; writeFileSync(J.stamp, hashJob(a) + '\n'); console.log(`stamp ${J.stamp}`); }
  else if (cmd === 'plan') {
    const now = {}, stamped = {}; for (const k of Object.keys(JOBS)) { now[k] = hashJob(k); stamped[k] = existsSync(JOBS[k].stamp) ? readFileSync(JOBS[k].stamp, 'utf8').trim() : null; }
    const P = plan(a ?? '', now, stamped), oNow = {}, oSt = {}; for (const k of Object.keys(JOBS_OPT)) { oNow[k] = hashJob(k); oSt[k] = existsSync(JOBS_OPT[k].stamp) ? readFileSync(JOBS_OPT[k].stamp, 'utf8').trim() : null; }
    const O = Object.fromEntries(Object.keys(JOBS_OPT).map(k => [k, planOpt(a ?? '', oNow, oSt, k)])), anyOpt = Object.values(O).some(o => o.want);
    const out = [`line=${a ?? ''}`, `gates=${P.gates || anyOpt}`, `collect=${P.collect || anyOpt}`, `flight=${P.flight}`, ...Object.keys(JOBS).flatMap(k => [`run_${k}=${P.run[k]}`, `why_${k}=${P.why[k]}`]), ...Object.keys(JOBS_OPT).flatMap(k => [`run_${k}=${O[k].run}`, `why_${k}=${O[k].why}`])];
    console.log(out.join('\n'));
  }
}
