// scripts/v2/lf-props-faces.js — BOARD v2 PREP (THE LAST FLOOR): the proof of the five new props + the face map v2, rendered in the REAL engine through the same clay path
// (scripts/v2/lfpage.js: a synthetic board -> layoutSpecLF {clay} -> the reel pages -> eplayout.js clayShot) -> review/last-floor/props-faces.png (<= 1600 px) + props-faces.json.
// Rows = the cast (hero, mom, dad, new13 on the Roots page; crest, goldkid on the Gold deck), columns = the board faces at MS (a smile must read at MS); last columns =
// the props (ladder, plank, balloons, notches on the Roots bark; the Gold roof tub at tubSlide 0 / .5 / 1) and the giant (own face vs the v2 smile). Needs world.json.
//   node scripts/v2/lf-props-faces.js [--world stories/last-floor/board/world.json] [--dev]
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {claySpec, withPage, synthCues, arg} from './lfpage.js';
import {barkAt, FACE2} from '../../engine/lflayout.js';

const DEV = process.argv.includes('--dev'), W = JSON.parse(readFileSync(arg('--world', 'stories/last-floor/board/world.json'), 'utf8')), FR = arg('--frames', 'renders/propsfaces'); mkdirSync(FR, {recursive: true});
const FACES = ['open', 'smile', 'sad', 'calm', 'closed', 'smug', 'scared', 'determined'], shots = [], tiles = [];
let n = 0; const word = () => { n++; return `w${n}a w${n}b w${n}c`; };
const add = (row, col, label, s) => { const shot = 100 + shots.length; shots.push({shot, rows: '', vo: word(), size: 'MS', move: 'static', cuts: '', grade: '', note: label, props: [], ...s}); tiles.push({shot, row, col, label}); };
// faces at MS: one person alone on a clean mark, facing the lens (board yaw 180 = facing -z), the lens 5.4 studs away at chest height
const ms = (scene, at) => ({pos: [at[0], at[1] + 3.4, at[2] - 8.6], look: [at[0], at[1] + 2.9, at[2]], vfov: 50, roll: 0});   // MS: waist up, ~55 % of the frame height (DIRECTING.md)
for (const [r, who] of ['hero', 'mom', 'dad', 'new13'].entries()) for (const [c, f] of FACES.entries()) { const at = [-6, 0, -215]; add(r, c, `${who} ${f} → ${FACE2[f]}`, {scene: 'RT', cast: [{who, pos: at, yaw: 180, scale: 1, pose: 'stand', face: f}], camera: ms('RT', at)}); }
for (const [r, who] of ['crest', 'goldkid'].entries()) for (const [c, f] of FACES.entries()) { const at = [-14, 0, -200]; add(4 + r, c, `${who} ${f} → ${FACE2[f]}`, {scene: 'TI-gold', cast: [{who, pos: at, yaw: 180, scale: 1, pose: 'stand', face: f}], camera: ms('TI-gold', at)}); }
// props on the Roots bark at board az 180 (the hero's mark 3 studs out of the bark)
const RS = W.scenes.RT.stalk, rb = barkAt(RS, 3, 180) ?? 120, hero = [0, 0, -(rb + 3)], ws = (at, d = 15, up = 5, fov = 55) => ({pos: [at[0] + 6, at[1] + up, at[2] - d], look: [at[0], at[1] + 4, at[2] + 1], vfov: fov, roll: 0});
add(0, 8, 'ladder (row 11)', {scene: 'RT', cast: [{who: 'hero', pos: hero, yaw: 0, scale: 1, pose: 'stand', face: 'open'}], props: ['ladder'], camera: ws(hero, 18, 6)});
add(1, 8, 'plank (14)', {scene: 'RT', cast: [{who: 'hero', pos: [hero[0], .4, hero[2]], yaw: 90, scale: 1, pose: 'stand', face: 'open'}], props: ['plank'], camera: ws(hero, 12, 5)});
add(2, 8, 'balloons (4)', {scene: 'RT', cast: [{who: 'new13', pos: [-6, 0, -215], yaw: 180, scale: 1, pose: 'stand', face: 'smile'}], props: [{kind: 'balloons', pos: [-6, 0, -215]}], camera: {pos: [-3, 5, -229], look: [-6, 5.5, -215], vfov: 55, roll: 0}});
add(3, 8, 'notches (21)', {scene: 'RT', cast: [{who: 'hero', pos: hero, yaw: 0, scale: 1, pose: 'climb', face: 'determined'}], props: ['notches'], camera: ws(hero, 10, 5, 60)});
const tub = W.scenes['TI-gold'].boxes.find(b => /pooltub|tub/.test(b.name)), tc = tub?.c ?? [9, 21, -64], tcam = {pos: [tc[0] - 22, tc[1] + 14, tc[2] - 34], look: [tc[0], tc[1] - 3, tc[2]], vfov: 50, roll: 0};
for (const [i, k] of [0, .5, 1].entries()) add(i, 9, `tub slide ${k} (28)`, {scene: 'TI-gold', cast: [], props: ['tub'], state: {tubSlide: [k, k]}, camera: tcam});
const G = W.scenes.LF?.giant, hd = G?.poses?.hug?.head?.c ?? [0, 80, 16], gcam = {pos: [hd[0] + 6, hd[1] - 4, hd[2] - 70], look: [hd[0], hd[1] - 4, hd[2]], vfov: 40, roll: 0};
add(3, 9, 'giant: own face', {scene: 'LF', cast: [{who: 'giant', pos: G?.root?.pos ?? [0, 0, 0], yaw: 180, scale: 1, pose: 'hug', face: 'open'}], camera: gcam});
add(4, 9, 'giant: v2 smile (42)', {scene: 'LF', cast: [{who: 'giant', pos: G?.root?.pos ?? [0, 0, 0], yaw: 180, scale: 1, pose: 'hug', face: 'smile'}], camera: gcam});
const SC = arg('--scenes', null)?.split(','); if (SC) for (let i = shots.length - 1; i >= 0; i--) if (!SC.includes(shots[i].scene)) { tiles.splice(tiles.findIndex(t => t.shot === shots[i].shot), 1); shots.splice(i, 1); }
const layout = {title: 'props + faces proof', version: 'BOARD v2 PREP proof', v2: true, shots};
const {spec, segments} = claySpec(layout, {cues: synthCues(layout), name: 'propsfaces'}), rows = [];
for (const seg of segments) {
  await withPage(seg, async page => { for (const s of spec.shots.filter(q => q.loc === seg.loc)) { const r = await page.evaluate(id => { const ep = window.__episode; return ep.clayShot(ep.index(id)); }, s.id).catch(e => ({shot: s.lay.n, error: e.message}));
      if (r.png) { writeFileSync(`${FR}/S${r.shot}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; } rows.push(r); console.log(`propsfaces ${r.shot} ${tiles.find(t => t.shot === r.shot)?.label}: ${r.error ?? 'ok'} | ${(r.log ?? []).filter(l => /prop|face|tub|MISSING|giant/.test(l)).join(' · ').slice(0, 220)}`); } }, {dev: DEV})
    .catch(e => { console.log('PAGE FAIL', seg.loc, e.message); rows.push(...spec.shots.filter(q => q.loc === seg.loc).map(s => ({shot: s.lay.n, error: 'page failed: ' + e.message.slice(0, 160)}))); }) }
writeFileSync('review/last-floor/props-faces.json', JSON.stringify({dev: DEV, faces: FACE2, tiles, shots: rows}, null, 1));
writeFileSync(`${FR}/tiles.json`, JSON.stringify(tiles));
console.log(execFileSync('python3', ['scripts/v2/lf-grid.py', '--frames', FR, '--tiles', `${FR}/tiles.json`, '--out', 'review/last-floor/props-faces.png', '--title', `PROPS + FACES (BOARD v2 PREP) · real engine 270x480 · rows: hero, mom, dad, new13 (Roots), crest, goldkid (Gold) · columns: board faces at MS → Face Pack · right: props + giant${DEV ? ' · DEV STAND-INS' : ''}`], {encoding: 'utf8'}).trim());
