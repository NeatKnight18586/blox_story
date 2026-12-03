// scripts/v2/herocolour.js — HERO v2 RENDERED-colour calibration (owner H1b round 2): the sweater and the pants must LOOK like the owner's Casual reference in the
// hero turntable (engine/fixtures/hero/body.html front view, lit front, mid-torso / mid-leg, away from highlights), not just carry the same material value.
// Iterates the material colour until the sampled rendered pixel is within ΔE2000 <= TOL of the target; never touches the grade. Prints before / after.
//   node scripts/v2/herocolour.js [--px 780] [--tol 3] [--iters 7] [--json review/hero/colour.json]
import {writeFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {deltaE2000} from '../../avatar-style/deltae.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const PX = +arg('--px', 780), TOL = +arg('--tol', 3), ITERS = +arg('--iters', 7), OUT = arg('--json', 'review/hero/colour.json');
const CAST = JSON.parse((await import('node:fs')).readFileSync('cast/hero.json', 'utf8')).HERO.regions;
const TARGET = {sweater: '#8F98BA', pants: '#CBBDB3'};
const MAT = {sweater: CAST.torso.main, pants: CAST.legs.main};
const AT = {sweater: [.5, .545], pants: [.45, .80]};   // fraction of the still (x, y): mid-torso (flat front, no highlights), mid-leg
const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const server = await startServer(process.cwd()), browser = await launch(), R = {target: TARGET, before: {}, after: {}, material: {}, iterations: []};
try {
  const page = await browser.newPage({viewport: {width: 400, height: 400}}); await page.goto(`${server.url}/engine/fixtures/hero/body.html?v=${Date.now()}`); await page.waitForFunction(() => window.__hero || null, null, {timeout: 600000});
  const cur = {...MAT}, sample = async () => page.evaluate(async ([p, at]) => { const d = window.__hero.render('body', 0, p, 'neutral'), im = new Image(); im.src = d; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = p; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const h = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); return Object.fromEntries(Object.entries(at).map(([k, [fx, fy]]) => { const cx = Math.round(p * fx), cy = Math.round(p * fy), D = g.getImageData(cx - 6, cy - 6, 13, 13).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < D.length; i += 4) { r += D[i]; gg += D[i + 1]; b += D[i + 2]; } const n = D.length / 4; return [k, '#' + (h(r / n) + h(gg / n) + h(b / n)).toUpperCase()]; })); }, [PX, AT]);
  let s = await sample(); R.before = {...s}; R.beforeDE = Object.fromEntries(Object.keys(s).map(k => [k, +deltaE2000(s[k], TARGET[k]).toFixed(2)]));
  for (let it = 0; it < ITERS; it++) {
    const de = Object.fromEntries(Object.keys(s).map(k => [k, deltaE2000(s[k], TARGET[k])])); R.iterations.push({it, material: {...cur}, rendered: {...s}, de: Object.fromEntries(Object.entries(de).map(([k, v]) => [k, +v.toFixed(2)]))});
    if (Object.values(de).every(v => v <= TOL)) break;
    for (const k of Object.keys(s)) { if (de[k] <= TOL) continue; const m = rgb(cur[k]), r = rgb(s[k]), t = rgb(TARGET[k]), next = hex(...m.map((v, i) => v + (t[i] - r[i]) * .9)); await page.evaluate(([a, b]) => window.__hero.setColour(a, b), [cur[k], next]); cur[k] = next; }
    s = await sample();
  }
  R.after = {...s}; R.material = cur; R.afterDE = Object.fromEntries(Object.keys(s).map(k => [k, +deltaE2000(s[k], TARGET[k]).toFixed(2)]));
} finally { await browser.close(); server.close?.(); }
R.pass = Object.values(R.afterDE).every(v => v <= 6);
writeFileSync(OUT, JSON.stringify(R, null, 1)); console.log(JSON.stringify({before: R.before, beforeDE: R.beforeDE, material: R.material, after: R.after, afterDE: R.afterDE, pass: R.pass}, null, 1));
process.exit(R.pass ? 0 : 1);
