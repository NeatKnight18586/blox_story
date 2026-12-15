// scripts/v2/giantprop.js — Sunset Giant PROPORTION checker (look-dev round 4): builds the Giant from parts/icegiant.json through
// parts/icegiant.js (scripts/v2/giantprop.html, the same code path as every tile), samples its skinned vertices per dominant bone + the stone
// head's blocks in the REST pose (bind skeleton + pose layer, no bend) and the hunched IDLE (t 1.2), and scores P1–P7 in head units
// (scripts/v2/giantprop-lib.js). Real assets (CC0 granite + pine) like the tiles; --standin for local code tests only.
//   node scripts/v2/giantprop.js [--over '<json preset override>'] [--out review/sunset-giant/prop4.json] [--label R1]
import {writeFileSync, readFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {summarise, check} from './giantprop-lib.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const over = JSON.parse(arg('--over', '{}')), OUT = arg('--out', null), LABEL = arg('--label', 'now');
const server = await startServer(process.cwd()), browser = await launch(); let res;
try { const page = await browser.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(`${server.url}/scripts/v2/giantprop.html`); await page.waitForFunction(() => window.giantProbeReady, null, {timeout: 120000}).catch(e => { throw Error(errs.join('\n') || e.message); });
  const r = await page.evaluate(([o, s]) => window.giantProbe(o, {standIn: s}), [over, process.argv.includes('--standin')]);
  res = check(summarise(r.rest, r.idle)); }
finally { await browser.close(); await server.close(); }
console.log(JSON.stringify(res));
if (OUT) { let prev = {}; try { prev = JSON.parse(readFileSync(OUT, 'utf8')); } catch { /* new */ }
  prev.note ??= 'Sunset Giant look-dev 4: scripts/v2/giantprop.js per ladder step (P1–P7 in head units h; rest pose = bind + pose layer without the bend; P7 in the hunched idle t 1.2).';
  prev.steps = {...(prev.steps ?? {}), [LABEL]: res}; writeFileSync(OUT, JSON.stringify(prev, null, 1)); }
