// scripts/v2/planlf.js — v2:plan for specs with `preset: 'lastfloor'` (REEL 1; plan.js hands over to it, opt-in by the spec).
// The episode rule profile (NEXT.md: the kids-format rules do not fit this episode):
//   HARD (exit 1): a page that does not load / a tile or asset missing (named by id), the camera inside geometry (nearest surface < 0.3 stud),
//                  a black or empty frame (luma mean < .04 or std < .012), a detached limb (a pivot > 0.3 stud off its socket).
//   SOFT (reported, never blocking): visibility, camera clearance < 2 studs, K-CLOUD, white-out, luma, and EVERY kids-format checkPlan rule
//                  (run as before, listed under `kidsRules`, so nothing is switched off silently).
// Measured on the real pages (one per location, engine/fixtures/lastfloor/ep.js planShot: first / middle / last frame at 180×320).
import {mkdir, writeFile} from 'node:fs/promises';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {segmentPlan} from './segments.js';
import {layoutShots} from '../../engine/timeline.js';
import {checkPlan} from '../../engine/plancheck.js';
import {labelIssues} from '../../engine/nolabels.js';

export async function planLF({spec, cues, specPath, cuesPath, slug, only = null}) {
  const shots = layoutShots(spec), fps = spec.fps ?? 30, {segments} = segmentPlan(specPath), hard = [], soft = [], rows = [], pages = {};
  const server = await startServer(), browser = await launch();
  try {
    for (const seg of segments) {
      if (only && !only.includes(seg.loc)) continue;
      if (!seg.page) { hard.push(`${seg.loc}: no page (parts/locations/${seg.loc}.json has no "page")`); continue; }
      const page = await browser.newPage({viewport: {width: 360, height: 640}}), perr = []; page.on('pageerror', e => perr.push(e.message));
      const t0 = Date.now(); await page.goto(`${server.url}/${seg.page}&ep=${encodeURIComponent(seg.specPath)}&aa=0`);
      await page.waitForFunction(() => window.__episode || document.title === 'error', null, {timeout: 900000}).catch(e => perr.push('timeout: ' + e.message));
      const pe = await page.evaluate(() => ({ok: !!window.__episode, errors: window.__hookworld?.errors ?? window.__rig3c?.errors ?? [], have: window.__hookworld?.info?.have ?? window.__rig3c?.info?.have ?? null}));
      pages[seg.loc] = {loadS: +((Date.now() - t0) / 1000).toFixed(1), pageErrors: [...pe.errors, ...perr], have: pe.have};
      if (!pe.ok) { hard.push(`${seg.loc}: page failed to load: ${[...pe.errors, ...perr].join('; ').slice(0, 400)}`); await page.close(); continue; }
      for (const e of pe.errors) soft.push(`${seg.loc}: page note: ${e}`);
      const ids = spec.shots.filter(s => seg.shotIds.has(s.id)).map(s => s.id);
      for (const id of ids) { const r = await page.evaluate(id => window.__episode.planShot(window.__episode.index(id)), id).catch(e => ({id, hard: ['planShot threw: ' + e.message], soft: [], frames: []}));
        rows.push(r); hard.push(...r.hard.map(m => `${id}: ${m}`)); soft.push(...r.soft.map(m => `${id}: ${m}`)); }
      if (perr.length) hard.push(...perr.map(m => `${seg.loc}: page error: ${m}`));
      await page.close();
    }
  } finally { await browser.close(); await server.close(); }
  // the kids-format rules, run as ever (format 6 length / cuts / sizes), REPORTED (episode profile), not blocking
  let kids = {errors: [], warnings: []}; try { kids = checkPlan({shots: shots.map(({subject, ...s}) => ({...s, why: s.why ?? s.code, see: s.see ?? s.setup})), cues, fps, end: spec.end, info: [], format: spec.format, hero: null}); } catch (e) { kids.errors.push('checkPlan threw: ' + e.message); }
  hard.push(...labelIssues(spec));
  const order = new Map(shots.map((s, i) => [s.id, i])); rows.sort((a, b) => order.get(a.id) - order.get(b.id));
  const out = {spec: specPath, cues: cuesPath, preset: 'lastfloor', synthetic: !!spec.synthetic, profile: 'episode (hard: page / asset / camera-in-geometry / black frame / detached limb; soft: the rest)',
    pages, hard, soft, kidsRules: {note: 'kids-format checkPlan rules, reported only (episode profile)', errors: kids.errors, warnings: kids.warnings},
    shots: shots.map(s => { const r = rows.find(q => q.id === s.id); return {id: s.id, t: +(s.start / fps).toFixed(2), dur: +(s.frames / fps).toFixed(2), loc: s.loc, setup: s.setup, then: s.then ?? null, move: s.move, size: s.size, standin: s.standin ?? null, hard: r?.hard ?? ['not measured'], soft: r?.soft ?? [], frames: r?.frames ?? [], ...(r?.log ? {log: r.log} : {})}; })};
  await mkdir(`review/${slug}`, {recursive: true}); await writeFile(`review/${slug}/plan.json`, JSON.stringify(out, null, 1));
  // BOARD v2 (opt-in: shots with `expect`, engine/fixtures/lastfloor/eplayout.js): the MATCH GATE per shot (first + last frame), a HARD gate already in `hard` above; listed here
  const mrows = rows.filter(r => r.match); if (mrows.length) await writeFile(`review/${slug}/match.json`, JSON.stringify({note: 'MATCH GATE (stories/last-floor/board/README.md v2 contract): a failing shot is reported, never moved; the chat fixes the BOARD', pass: mrows.every(r => r.match.pass), shots: mrows.map(r => ({id: r.id, ...r.match}))}, null, 1));
  console.table(out.shots.map(s => ({id: s.id, t: s.t, dur: s.dur, loc: s.loc, setup: s.setup + (s.then ? '→' + s.then : ''), move: s.move, hard: s.hard.length, soft: s.soft.length})));
  for (const w of soft) console.log('SOFT ', w); for (const w of kids.errors) console.log('KIDS ', w); for (const e of hard) console.log('HARD ', e);
  console.log(JSON.stringify({preset: 'lastfloor', shots: shots.length, hard: hard.length, soft: soft.length, kidsRules: kids.errors.length, result: hard.length ? 'FAIL' : 'PASS'}));
  return out;
}
