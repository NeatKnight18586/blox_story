// scripts/v2/goldencheck.js — R2c GOLDEN CHECK (`npm run golden:check`; docs/STYLE_LOCK.md, owner 2026-12-04). The style lock is enforced by re-rendering the golden set
// G1-G5 (engine/fixtures/golden: three 540 x 960 stills + the 6 s 60 fps flight) and comparing it with the committed baseline (review/golden/baseline/):
//   1. renders        scripts/v2/golden.js (the 3 stills + the 3 flight frames of the baseline + all camera poses)
//   2. lookmetrics    the golden sheet inside the Volze bands (docs/STUDY_VOLZE.md V1) AND no drift past DRIFT of the baseline medians
//   3. framecheck     scripts/v2/framecheck.js --golden --quick (flight gates every 30th frame; the golden job runs them every 4th-6th): 0 FAIL (palette, face cut, blob, occlusion, hero visible, sweater colour, stability, character surface, joints)
//   4. camera         scripts/v2/camgate.js: G5 camera position + aim continuous
//   5. perceptual     scripts/v2/goldendiff.py: every baseline picture (G1, G2, G3 and G5 at 0.9 / 2.9 / 5.4 s) within mean dE 2.0, worst tile 8.0, dHash 12
// The set needs the farm cache (CC0 textures + HDRI, Roblox hair / props / face pack): a render with fallbacks is not comparable → exit 2 ("run it on the farm").
//   node scripts/v2/goldencheck.js [--dir renders/goldencheck] [--update]   (--update: after 1-4 pass, write the baseline; exit 0 PASS, 1 FAIL, 2 not the farm)
import {existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync, readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {camGate} from './camgate.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
export const DRIFT = {luma: .03, rms_contrast: .02, tonal_range: .04, colourfulness: 4, saturation: .03, detail: .2 /* relative */};
export const BASE = 'review/golden/baseline', FLIGHT_FRAMES = {'G5_t0.9': 54, 'G5_t2.9': 174, 'G5_t5.4': 324}, STILLS = ['G1_superwide', 'G2_volzeCU', 'G3_highDrone'];
const DIR = arg('--dir', 'renders/goldencheck'), UPDATE = process.argv.includes('--update'), ALLOW = process.argv.includes('--allow-fallbacks');
const run = (cmd, args, o = {}) => { const r = spawnSync(cmd, args, {encoding: 'utf8', maxBuffer: 1 << 28, ...o}); if (r.stdout && !o.quiet) process.stdout.write(r.stdout); if (r.stderr && !o.quiet) process.stderr.write(r.stderr); return r; };
// pure: the lookmetrics medians vs the bands and vs the baseline medians → {fails}
export function lookJudge(median, bands, base = null, drift = DRIFT) {
  const fails = [];
  for (const [k, [lo, hi]] of Object.entries(bands)) if (median[k] < lo || median[k] > hi) fails.push(`${k} ${median[k].toFixed(3)} outside ${lo}-${hi}`);
  if (base) for (const [k, d] of Object.entries(drift)) { const b = base[k], v = median[k], lim = k === 'detail' ? b * d : d; if (Math.abs(v - b) > lim) fails.push(`${k} drifted ${b.toFixed(3)} → ${v.toFixed(3)} (> ${k === 'detail' ? (d * 100) + ' %' : d})`); }
  return fails;
}
if (import.meta.url === new URL(process.argv[1], 'file://').href || process.argv[1]?.endsWith('goldencheck.js')) {
  const fails = [], R = {fails};
  rmSync(DIR, {recursive: true, force: true}); mkdirSync(`${DIR}/stills`, {recursive: true});
  // 1. renders
  const g = run('node', ['scripts/v2/golden.js', '--out', DIR, '--stills', `${DIR}/stills`, '--n', '1', '--w', '540', '--h', '960', '--flight', `${DIR}/flight`, '--frames', Object.values(FLIGHT_FRAMES).join(',')]);   // R2c farm: only the 3 flight frames the baseline holds (the full 360-frame flight is the golden job's)
  if (g.status !== 0) { console.log('FAIL golden render'); process.exit(1); }
  const gj = JSON.parse(readFileSync(`${DIR}/golden.json`, 'utf8')), fb = (gj.build?.fallbacks ?? []).filter(f => !/^prop /.test(f));   // a coded prop (golden_flag has no CC0 model) is the farm's own build, not a missing texture
  if (fb.length && !ALLOW) { console.log(`NOT THE FARM: the render used ${fb.length} fallbacks (${fb.slice(0, 3).join('; ')}…): run golden:check on the farm (request line \`roblox facepack goldencheck\`)`); process.exit(2); }
  // 2. lookmetrics
  run('python3', ['scripts/v2/golden-sheet.py', '--dir', `${DIR}/stills`, '--out', DIR, '--n', '3']);
  run('python3', ['scripts/v2/lookmetrics.py', `${DIR}/golden-sheet.png`, '--tiles', '3x1', '--json', `${DIR}/look.json`], {quiet: true});
  const look = JSON.parse(readFileSync(`${DIR}/look.json`, 'utf8')), bj = existsSync(`${BASE}/baseline.json`) ? JSON.parse(readFileSync(`${BASE}/baseline.json`, 'utf8')) : null;
  const lf = lookJudge(look.median, look.bands, UPDATE ? null : bj?.look?.median); R.look = {median: look.median, fails: lf}; console.log(`${lf.length ? 'FAIL' : 'PASS'} lookmetrics${bj && !UPDATE ? ' (bands + drift)' : ' (bands)'}: ${JSON.stringify(Object.fromEntries(Object.entries(look.median).map(([k, v]) => [k, +v.toFixed(3)])))}${lf.length ? ' → ' + lf.join('; ') : ''}`); fails.push(...lf.map(x => 'lookmetrics: ' + x));
  // 3. framecheck
  const fc = run('node', ['scripts/v2/framecheck.js', '--golden', '--quick', '--out', `${DIR}/framecheck.json`]); if (fc.status !== 0) fails.push('framecheck: FAIL (see the lines above)');
  // 4. camera
  const cg = camGate({goldenPath: `${DIR}/golden.json`}); R.camera = cg; console.log(`${cg.pass ? 'PASS' : 'FAIL'} camera smoothness G5${cg.fails.length ? ': ' + cg.fails.join('; ') : ''}`); fails.push(...cg.fails.map(x => 'camera: ' + x));
  // 5. perceptual: the pictures to compare, at 270 x 480
  mkdirSync(`${DIR}/pics`, {recursive: true});
  const py = (code, args) => run('python3', ['-c', code, ...args]);
  const small = (src, dst) => py("import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').resize((270, 480), Image.LANCZOS).save(sys.argv[2], optimize=True)", [src, dst]);
  for (const s of STILLS) small(`${DIR}/stills/${s}.png`, `${DIR}/pics/${s}.png`);
  for (const [n, f] of Object.entries(FLIGHT_FRAMES)) small(`${DIR}/flight/F${String(f).padStart(4, '0')}.png`, `${DIR}/pics/${n}.png`);
  if (UPDATE) {
    if (fails.length) { console.log('FAIL: the baseline is written only from a set that passes steps 2-4: ' + fails.join('; ')); process.exit(1); }
    mkdirSync(BASE, {recursive: true}); for (const f of readdirSync(`${DIR}/pics`)) copyFileSync(`${DIR}/pics/${f}`, `${BASE}/${f}`);
    writeFileSync(`${BASE}/baseline.json`, JSON.stringify({note: 'R2c golden baseline (docs/STYLE_LOCK.md): lookmetrics medians + the pictures G1-G3, G5 at 0.9 / 2.9 / 5.4 s (270 x 480). Re-baseline only with the owner\'s approval.', look: {median: look.median, bands: look.bands}, drift: DRIFT, hero: gj.heroFill, build: {crowd: gj.build?.crowd, props: gj.build?.props}}, null, 1));
    console.log('BASELINE written to ' + BASE); process.exit(0);
  }
  if (!existsSync(`${BASE}/baseline.json`)) { console.log('FAIL: no baseline in ' + BASE + ' (run with --update on the farm)'); process.exit(1); }
  const pd = run('python3', ['scripts/v2/goldendiff.py', '--base', BASE, '--new', `${DIR}/pics`, '--json', `${DIR}/diff.json`]); if (pd.status !== 0) fails.push('perceptual: ' + (JSON.parse(readFileSync(`${DIR}/diff.json`, 'utf8')).fails.join('; ')));
  writeFileSync(`${DIR}/goldencheck.json`, JSON.stringify(R, null, 1));
  console.log(fails.length ? 'FAIL golden:check — ' + fails.join(' | ') : 'PASS golden:check — look in bands + no drift, framecheck 0 FAIL, camera smooth, G1-G3 + G5 perceptually unchanged');
  process.exit(fails.length ? 1 : 0);
}
