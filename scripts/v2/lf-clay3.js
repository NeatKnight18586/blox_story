// scripts/v2/lf-clay3.js — CLAY v3 (THE LAST FLOOR, board v3 = docs/STORYBOARD.md "Who sets the camera numbers"): every cut of the listed setups is played through the
// REEL path (engine/lflayout.js layoutSpecLF, NOT clay mode: acts on, the locked R2c stack, crowd idles, light fill, hide-near, board faces) and its FIRST / MIDDLE / LAST
// frames are rendered at 270x480 by the page's own planShot (eplayout.js, opt-in {png: true}): the same hard gates, MATCH GATE (first: expect, last: expectEnd), GATE v3
// (per cut with `cutGate`) and motion audit as v2:plan. Writes renders/clay/<ver>/S04b-{0,1,2}.png, review/last-floor/clay-<ver>.json, then the sheets
// review/last-floor/clay-<ver>-p<k>.png (scripts/v2/lf-clay3-sheet.py: each cut first | middle | last, numbered, <= 1600 px).
//   node scripts/v2/lf-clay3.js [--layout stories/last-floor/board/layout3.json] [--shots 1-45] [--ver v3] [--dev]
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {withPage, arg} from './lfpage.js';
import {segmentPlan} from './segments.js';
import {layoutSpecLF} from '../../engine/lflayout.js';

const LAYOUT = arg('--layout', 'stories/last-floor/board/layout3.json'), VER = arg('--ver', 'v3'), DEV = process.argv.includes('--dev'), FR = `renders/clay/${VER}`;
const range = arg('--shots', null), only = range ? new Set(range.split(',').flatMap(t => { const [a, b] = t.split('-').map(Number); return b ? Array.from({length: b - a + 1}, (_, i) => a + i) : [a]; })) : null;
const layout = JSON.parse(readFileSync(LAYOUT, 'utf8')), cues = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8'));
const {spec, errors} = layoutSpecLF(layout, cues, {slug: 'last-floor', hideNear: layout.hideNear ?? 6, townFaces: true}); if (errors.length) throw new Error('clay v3 spec: ' + errors.join('; '));
spec.note = `CLAY v3 spec (scripts/v2/lf-clay3.js) from ${LAYOUT}: the reel path, first / middle / last frame per cut`;
const pick = s => !only || only.has(s.lay.n);   // the full spec stays (cut lengths come from the next cut); only the picked setups are evaluated
const dir = 'stories/last-floor/build/clay3'; mkdirSync(dir, {recursive: true}); mkdirSync(FR, {recursive: true}); const specPath = `${dir}/clay3.json`; writeFileSync(specPath, JSON.stringify(spec, null, 1));
const segments = segmentPlan(specPath).segments.filter(g => spec.shots.some(s => s.loc === g.loc && pick(s))), rows = [], pages = {};
for (const seg of segments) {
  const got = await withPage(seg, async (page, info) => { pages[seg.loc] = {loadS: info.loadS, errors: info.errors}; const out = [];
    for (const s of spec.shots.filter(q => q.loc === seg.loc && pick(q))) {
      const r = await page.evaluate(id => { const ep = window.__episode; return ep.planShot(ep.index(id), 270, 480, {png: true}); }, s.id).catch(e => ({id: s.id, hard: [e.message], frames: []}));
      (r.frames ?? []).forEach((g, k) => { if (g.png) { writeFileSync(`${FR}/${s.id}-${k}.png`, Buffer.from(g.png.split(',')[1], 'base64')); delete g.png; } });
      Object.assign(r, {shot: s.lay.n, beat: s.lay.beat ?? 0, word: s.lay.word, cut: s.lay.beat ? s.lay.cut : true, scene: s.lay.scene, size: s.lay.size, dur: +(s.frames / (spec.fps ?? 30)).toFixed(2)});
      out.push(r); console.log(`clay3 ${s.id} (${s.lay.scene}): ${r.hard?.length ? 'HARD ' + r.hard.join('; ') : 'ok'}${r.soft?.length ? ' | soft ' + r.soft.join('; ') : ''}`); }
    return out; }, {dev: DEV}).catch(e => { pages[seg.loc] = {error: e.message}; console.log('PAGE FAIL', seg.loc, e.message); return spec.shots.filter(q => q.loc === seg.loc && pick(q)).map(s => ({id: s.id, shot: s.lay.n, beat: s.lay.beat ?? 0, hard: ['page failed: ' + e.message.slice(0, 200)], frames: []})); });
  rows.push(...got); }
rows.sort((a, b) => a.shot - b.shot || a.beat - b.beat);
const rep = {layout: LAYOUT, board: layout.version, ver: VER, dev: DEV, size: [270, 480], cuts: rows.length, hardPass: rows.every(r => !r.hard?.length), pages, shots: rows};
mkdirSync('review/last-floor', {recursive: true}); writeFileSync(`review/last-floor/clay-${VER}.json`, JSON.stringify(rep, null, 1));
console.log(execFileSync('python3', ['scripts/v2/lf-clay3-sheet.py', '--frames', FR, '--json', `review/last-floor/clay-${VER}.json`, '--out', `review/last-floor/clay-${VER}`], {encoding: 'utf8'}).trim());
console.log(`clay ${VER}: ${rows.length} cuts, hard gates ${rep.hardPass ? 'PASS' : 'FAIL (' + rows.filter(r => r.hard?.length).map(r => r.id).join(' ') + ')'}`);
