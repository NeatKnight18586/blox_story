// scripts/v2/lf-clay.js — BOARD v2 PREP (THE LAST FLOOR): the CLAY CHECK. Given a board layout.json, every shot's FIRST frame is rendered in the real engine at 270x480
// (the reel's own pages + the layout driver, engine/fixtures/lastfloor/eplayout.js clayShot; the board camera even on 1–3) and put beside its board panel:
// review/last-floor/clay-<ver>-<page>.png (board panel | engine frame, <= 1600 px) + clay-<ver>.json (per shot: hard gates, MATCH GATE rows if the shot has `expect`, the log).
// The owner approves real-engine pictures, not drawings (README "v2 contract"). Local if the page runs here (--dev = stand-ins, smoke test only), else on the farm (`lfgeo`).
//   node scripts/v2/lf-clay.js [--layout stories/last-floor/board/layout.json] [--shots 1-12] [--ver v1] [--frames renders/clay] [--dev]
// CLAY v2b (opt-in): --hooks = shots 1-3 (+ the v2 bookend 45) render the approved hook tiles the reel uses (hook-shots.json R1a / R2b / R3b), not the board cameras;
//   --hide-near 6 = dressed extras within 6 studs of the lens or in front of a cast member hidden per cut (logged, rows `hidden`); --beat-expect = every beat's MATCH
//   rows measured against boxes projected from THAT beat's own camera + cast (scripts/v2/lf-beat-expect.py: the board's own figures), not the setup's.
// REEL v2B (opt-in): --town-faces = every 'town' extra wears its board face (the cast's Face Pack table).
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {claySpec, withPage, arg} from './lfpage.js';
import {applyExpectFix} from '../../engine/lflayout.js';

const LAYOUT = arg('--layout', 'stories/last-floor/board/layout.json'), VER = arg('--ver', 'v1'), DEV = process.argv.includes('--dev'), FR = `${arg('--frames', 'renders/clay')}/${VER}`;
const range = arg('--shots', null), only = range ? range.split(',').flatMap(t => { const [a, b] = t.split('-').map(Number); return b ? Array.from({length: b - a + 1}, (_, i) => a + i) : [a]; }) : null;
const HOOKS = process.argv.includes('--hooks'), TF = process.argv.includes('--town-faces'), HN = arg('--hide-near', null), BEX = process.argv.includes('--beat-expect');
let BE = null; if (BEX) { const out = 'stories/last-floor/build/clay/beat-expect.json'; console.log(execFileSync('python3', ['scripts/v2/lf-beat-expect.py', '--layout', LAYOUT, '--out', out], {encoding: 'utf8'}).trim()); BE = JSON.parse(readFileSync(out, 'utf8')); }
const patch = BE ? sp => { for (const s of sp.shots) { const e = s.lay.beat ? BE[`${s.lay.n}|${s.lay.beat}`] : null; if (e) { s.lay.expect = e; s.lay.expectFrom = 'beat'; } } applyExpectFix(JSON.parse(readFileSync(LAYOUT, 'utf8')), sp.shots); } : null;   // REEL v2C: + layout expectFix
const {layout, spec, segments} = claySpec(LAYOUT, {only, clayHooks: HOOKS, hideNear: HN != null ? +HN : null, townFaces: TF, patch}); mkdirSync(FR, {recursive: true});
const V2B = !!(layout.v2 && layout.shots.some(s => Array.isArray(s.beats)));   // LAYOUT v2 (opt-in): beat frames (S12b.png), the MATCH rows reported beside the hard gates (the board is fixed in chat), fog std per frame
const rows = [], pages = {};
for (const seg of segments) {
  const got = await withPage(seg, async (page, info) => { pages[seg.loc] = {loadS: info.loadS, errors: info.errors}; const out = [];
    for (const s of spec.shots.filter(q => q.loc === seg.loc)) { const r = await page.evaluate(id => { const ep = window.__episode; return ep.clayShot(ep.index(id)); }, s.id).catch(e => ({id: s.id, shot: s.lay.n, error: e.message}));
      const tag = V2B ? `${r.shot ?? s.lay.n}${s.lay.beat ? 'abcdefgh'[s.lay.beat] : ''}` : null; if (V2B) Object.assign(r, {tag, beat: s.lay.beat ?? 0, word: s.lay.word, kind: s.lay.kind, do: s.lay.beatDo ?? null, cut: s.lay.beat ? s.lay.cut : true, fogStd: r.luma?.std ?? null, fog: r.luma ? r.luma.std < .06 : null, hook: s.lay.hook ?? null, expectFrom: s.lay.expectFrom ?? (s.lay.beat ? 'setup' : 'setup camera')});
      if (r.png) { writeFileSync(`${FR}/S${String(r.shot).padStart(2, '0')}${V2B && s.lay.beat ? 'abcdefgh'[s.lay.beat] : ''}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
      const hard = []; if (r.error) hard.push(r.error); if (r.luma && (r.luma.mean < .04 || r.luma.std < .012)) hard.push(`black / empty frame (luma ${r.luma.mean}, std ${r.luma.std})`); if (r.match && !r.match.pass) (V2B ? (r.matchFails = r.match.fails) : hard.push(...r.match.fails.map(f => 'MATCH: ' + f)));
      for (const l of r.log ?? []) if (/MISSING|RENDER ERROR/.test(l)) hard.push(l);
      r.hard = hard; out.push(r); console.log(`clay ${s.id} (board ${r.shot}, ${r.scene ?? s.lay.scene}): ${hard.length ? 'HARD ' + hard.join('; ') : 'ok'} | luma ${r.luma?.mean}/${r.luma?.std}`); }
    return out; }, {dev: DEV}).catch(e => { pages[seg.loc] = {error: e.message}; console.log('PAGE FAIL', seg.loc, e.message); return spec.shots.filter(q => q.loc === seg.loc).map(s => ({id: s.id, shot: s.lay.n, hard: ['page failed: ' + e.message.slice(0, 200)]})); });
  rows.push(...got); }
rows.sort((a, b) => a.shot - b.shot || (a.beat ?? 0) - (b.beat ?? 0));
const rep = {layout: LAYOUT, board: layout.version, ver: VER, dev: DEV, size: [270, 480], shots: rows, pages, hardPass: rows.every(r => !r.hard?.length)};
mkdirSync('review/last-floor', {recursive: true}); writeFileSync(`review/last-floor/clay-${VER}.json`, JSON.stringify(rep, null, 1));
if (V2B) { rep.frames = rows.length; rep.matchPass = rows.filter(r => !r.beat && r.match).every(r => r.match.pass); rep.note = 'LAYOUT v2: hard = page / asset / black frame / camera inside geometry; MATCH rows (the setup\'s expect, measured on every frame, beats included) are reported, never moved: the chat fixes the board'; writeFileSync(`review/last-floor/clay-${VER}.json`, JSON.stringify(rep, null, 1)); }
const sheets = execFileSync('python3', ['scripts/v2/lf-clay-sheet.py', '--layout', LAYOUT, '--frames', FR, '--json', `review/last-floor/clay-${VER}.json`, '--out', `review/last-floor/clay-${VER}`, ...(V2B ? ['--v2'] : [])], {encoding: 'utf8'});
console.log(sheets.trim()); console.log(`clay ${VER}: ${rows.length} shots, hard gates ${rep.hardPass ? 'PASS' : 'FAIL'}`);
