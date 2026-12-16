// scripts/v2/lf-clay.js — BOARD v2 PREP (THE LAST FLOOR): the CLAY CHECK. Given a board layout.json, every shot's FIRST frame is rendered in the real engine at 270x480
// (the reel's own pages + the layout driver, engine/fixtures/lastfloor/eplayout.js clayShot; the board camera even on 1–3) and put beside its board panel:
// review/last-floor/clay-<ver>-<page>.png (board panel | engine frame, <= 1600 px) + clay-<ver>.json (per shot: hard gates, MATCH GATE rows if the shot has `expect`, the log).
// The owner approves real-engine pictures, not drawings (README "v2 contract"). Local if the page runs here (--dev = stand-ins, smoke test only), else on the farm (`lfgeo`).
//   node scripts/v2/lf-clay.js [--layout stories/last-floor/board/layout.json] [--shots 1-12] [--ver v1] [--frames renders/clay] [--dev]
import {mkdirSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {claySpec, withPage, arg} from './lfpage.js';

const LAYOUT = arg('--layout', 'stories/last-floor/board/layout.json'), VER = arg('--ver', 'v1'), DEV = process.argv.includes('--dev'), FR = `${arg('--frames', 'renders/clay')}/${VER}`;
const range = arg('--shots', null), only = range ? range.split(',').flatMap(t => { const [a, b] = t.split('-').map(Number); return b ? Array.from({length: b - a + 1}, (_, i) => a + i) : [a]; }) : null;
const {layout, spec, segments} = claySpec(LAYOUT, {only}); mkdirSync(FR, {recursive: true});
const rows = [], pages = {};
for (const seg of segments) {
  const got = await withPage(seg, async (page, info) => { pages[seg.loc] = {loadS: info.loadS, errors: info.errors}; const out = [];
    for (const s of spec.shots.filter(q => q.loc === seg.loc)) { const r = await page.evaluate(id => { const ep = window.__episode; return ep.clayShot(ep.index(id)); }, s.id).catch(e => ({id: s.id, shot: s.lay.n, error: e.message}));
      if (r.png) { writeFileSync(`${FR}/S${String(r.shot).padStart(2, '0')}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
      const hard = []; if (r.error) hard.push(r.error); if (r.luma && (r.luma.mean < .04 || r.luma.std < .012)) hard.push(`black / empty frame (luma ${r.luma.mean}, std ${r.luma.std})`); if (r.match && !r.match.pass) hard.push(...r.match.fails.map(f => 'MATCH: ' + f));
      for (const l of r.log ?? []) if (/MISSING|RENDER ERROR/.test(l)) hard.push(l);
      r.hard = hard; out.push(r); console.log(`clay ${s.id} (board ${r.shot}, ${r.scene ?? s.lay.scene}): ${hard.length ? 'HARD ' + hard.join('; ') : 'ok'} | luma ${r.luma?.mean}/${r.luma?.std}`); }
    return out; }, {dev: DEV}).catch(e => { pages[seg.loc] = {error: e.message}; console.log('PAGE FAIL', seg.loc, e.message); return spec.shots.filter(q => q.loc === seg.loc).map(s => ({id: s.id, shot: s.lay.n, hard: ['page failed: ' + e.message.slice(0, 200)]})); });
  rows.push(...got); }
rows.sort((a, b) => a.shot - b.shot);
const rep = {layout: LAYOUT, board: layout.version, ver: VER, dev: DEV, size: [270, 480], shots: rows, pages, hardPass: rows.every(r => !r.hard?.length)};
mkdirSync('review/last-floor', {recursive: true}); writeFileSync(`review/last-floor/clay-${VER}.json`, JSON.stringify(rep, null, 1));
const sheets = execFileSync('python3', ['scripts/v2/lf-clay-sheet.py', '--layout', LAYOUT, '--frames', FR, '--json', `review/last-floor/clay-${VER}.json`, '--out', `review/last-floor/clay-${VER}`], {encoding: 'utf8'});
console.log(sheets.trim()); console.log(`clay ${VER}: ${rows.length} shots, hard gates ${rep.hardPass ? 'PASS' : 'FAIL'}`);
