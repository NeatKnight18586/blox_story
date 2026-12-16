// scripts/v2/lf-world-export.js — BOARD v2 PREP (THE LAST FLOOR): WORLD EXPORT (opt-in, a pure READ of the real pages) -> stories/last-floor/board/world.json in BOARD
// scene-local studs (README anchors; engine/lflayout.js fromEngine / yawBoard = the inverse of the reel's transform), per scene RT, SK, TI-mist, TI-rain, TI-white, TI-gold, LF:
// the stalk table (r(y) every 4 studs + the outer radius per 15° azimuth, stems included), decks (top y + outline <= 48 pts), cloud layers, oriented boxes of the
// sets (<= 400 per scene), the leaves, the giant (root + head / beard / hands / arms in hug and wave), walkable tops, the climbable bark (+1.2); + the v2 props + face map.
// SELF-CHECK: the board-v1 cameras 1, 4, 16, 22, 34, 41 projected through world.json (pure maths, node) vs the engine's own pixel boxes of the same units rendered from
// the same cameras (the page, real geometry): centre offsets must be <= 3 % of the frame. Also the board camera through the anchor vs the reel's measured camera (plan.json).
//   node scripts/v2/lf-world-export.js [--layout stories/last-floor/board/layout.json] [--out stories/last-floor/board/world.json] [--check review/last-floor/world-check.json] [--dev]
import {writeFileSync, readFileSync, existsSync} from 'node:fs';
import {claySpec, withPage, PAGE_SCENES, arg} from './lfpage.js';
import {projectBox, projectPoint, boxCorners, toEngine, FACE2, FACE2_ROLE, CLEAR, MATCH} from '../../engine/lflayout.js';
import {PROPS2} from '../../engine/fixtures/lastfloor/lfprops.js';

const LAYOUT = arg('--layout', 'stories/last-floor/board/layout.json'), OUT = arg('--out', 'stories/last-floor/board/world.json'), CHECK = arg('--check', 'review/last-floor/world-check.json'), DEV = process.argv.includes('--dev');
const SELF = [1, 4, 16, 22, 34, 41], LIMIT = .03;   // the stalk check on a deck page (TI-*, LF) compares the stalk ABOVE the deck top (the deck hides the rest in the frame)
const {layout, segments} = claySpec(LAYOUT), world = {version: 'world v1 (BOARD v2 PREP, 2026-12-16)', units: 'studs, BOARD scene-local (x, y up, z; yaw 0 = facing +z, three Ry); az = atan2(x, z) deg',
  source: 'the real reel pages (parts/locations/lfbBase|lfbTiers|lfbSky.json), exported by scripts/v2/lf-world-export.js (engine/fixtures/lastfloor/lfworld.js)', dev: DEV, pages: {}, scenes: {},
  props: Object.fromEntries(Object.entries(PROPS2).map(([k, v]) => [k, v])), propNote: "board `props`: 'ladder' | 'plank' | 'balloons' | 'notches' | 'tub' (+ state {tubSlide: [k0, k1]}), or {kind, pos, yaw, ...} on a board mark; defaults sit on the hero's (or first cast member's) mark (ladder / notches on the bark at that azimuth)",
  faces: {map: FACE2, perRole: FACE2_ROLE, giant: {smile: 'mouth-corner bones (lfprops.js giantSmile)', other: "the giant's own face"}}, clear: CLEAR, match: MATCH};
const check = {limit: LIMIT, shots: [], camVsReel: [], pass: true};
const shots = Object.fromEntries(layout.shots.map(s => [s.shot, s]));
for (const seg of segments) { const scenes = PAGE_SCENES[seg.loc]; if (!scenes) continue;
  const res = await withPage(seg, async (page, info) => { const W = await page.evaluate(sc => window.__episode.exportWorld(sc), scenes);
    // self-check items on this page: per board-v1 shot, up to 6 whole units in frame (largest on screen) + the stalk
    const items = []; for (const n of SELF) { const s = shots[n]; if (!s || !scenes.includes(s.scene)) continue; const S = W[s.scene]; if (!S?.boxes) continue;
      const cand = S.boxes.filter(b => !/#\d+/.test(b.name) && b.kind !== 'crowd').map(b => ({b, p: projectBox(s.camera, boxCorners(b))})).filter(x => x.p && !x.p.partial && x.p.box[0] >= 0 && x.p.box[1] >= 0 && x.p.box[0] + x.p.box[2] <= 1 && x.p.box[1] + x.p.box[3] <= 1 && x.p.box[2] * x.p.box[3] > .002)
        .sort((a, b) => b.p.box[2] * b.p.box[3] - a.p.box[2] * a.p.box[3]).slice(0, 6);
      items.push({shot: n, scene: s.scene, cam: s.camera, names: [...cand.map(x => x.b.name), '@stalk'], stalkY: [/^(TI-|LF)/.test(s.scene) ? 0 : S.stalk.rows[0].y, S.stalk.rows.at(-1).y], proj: Object.fromEntries(cand.map(x => [x.b.name, x.p.box]))}); }
    const eng = items.length ? await page.evaluate(it => window.__episode.worldCheck(it.map(({proj, ...r}) => r)), items) : [];
    const anchors = await page.evaluate(() => window.__episode.anchors()); return {W, info, items, eng, anchors}; }, {dev: DEV}).catch(e => ({error: e.message}));
  if (res.error) { world.pages[seg.loc] = {error: res.error}; console.log('PAGE FAIL', seg.loc, res.error); check.pass = false; continue; }
  world.pages[seg.loc] = {page: seg.page, loadS: res.info.loadS, errors: res.info.errors, notes: res.W.__notes};
  for (const sc of scenes) { world.scenes[sc] = res.W[sc]; const S = res.W[sc]; console.log(sc, S.error ? 'ERROR ' + S.error : `boxes ${S.boxes.length} (in range ${S.boxStats.inRange}), leaves ${S.leaves.length}, decks ${S.decks.length}, stalk rows ${S.stalk.rows.length}, clouds ${S.clouds.length}${S.giant ? ', giant ' + Object.keys(S.giant.poses).join('/') : ''}`); }
  for (const it of res.items) { const e = res.eng.find(q => q.shot === it.shot), rows = [], S = res.W[it.scene];
    for (const n of it.names) { const m = e?.boxes?.[n]; if (!m?.box) { rows.push({name: n, error: 'no engine pixels'}); continue; }
      let p = it.proj[n]; if (n === '@stalk') { const pts = []; for (const r of S.stalk.rows.filter(r => r.y >= it.stalkY[0] && r.y <= it.stalkY[1])) r.out.forEach((v, i) => { if (v != null) for (const da of [-7.4, -3.7, 0, 3.7, 7.4]) { const a = (S.stalk.az[i] + da) * Math.PI / 180; pts.push([v * Math.sin(a), r.y, v * Math.cos(a)]); } });   // each 15° bin = the max radius over its ±7.5° window
        const P = pts.map(q => projectPoint(it.cam, q)).filter(q => !q.behind && q.y >= 0 && q.y <= 1), xs = P.map(q => Math.min(1, Math.max(0, q.x))); p = xs.length ? [Math.min(...xs), 0, Math.max(...xs) - Math.min(...xs), 1] : null;
        if (!p) { rows.push({name: n, error: 'stalk not in frame (world.json)'}); continue; } const dl = Math.abs(p[0] - m.box[0]), dr = Math.abs(p[0] + p[2] - m.box[0] - m.box[2]); rows.push({name: n, kind: 'edges', dl: +dl.toFixed(4), dr: +dr.toFixed(4), off: +Math.max(dl, dr).toFixed(4), px: Math.round(Math.max(dl, dr) * 270)}); continue; }
      const dx = Math.abs(p[0] + p[2] / 2 - m.box[0] - m.box[2] / 2), dy = Math.abs(p[1] + p[3] / 2 - m.box[1] - m.box[3] / 2); rows.push({name: n, kind: 'centre', dx: +dx.toFixed(4), dy: +dy.toFixed(4), off: +Math.max(dx, dy).toFixed(4), px: [Math.round(dx * 270), Math.round(dy * 480)], world: p.map(v => +v.toFixed(3)), engine: m.box.map(v => +v.toFixed(3))}); }
    const worst = Math.max(0, ...rows.filter(r => r.off != null).map(r => r.off)), ok = rows.some(r => r.off != null) && worst <= LIMIT; if (!ok) check.pass = false;
    check.shots.push({shot: it.shot, scene: it.scene, worst: +worst.toFixed(4), worstPx: [Math.round(worst * 270), Math.round(worst * 480)], pass: ok, rows}); console.log(`self-check shot ${it.shot} ${it.scene}: worst ${(worst * 100).toFixed(2)} % of frame ${ok ? 'PASS' : 'FAIL'}`); }
  // the board camera through the page's anchor vs the camera the board reel measured (review/last-floor/plan.json, first frame)
  const plan = existsSync('review/last-floor/plan.json') ? JSON.parse(readFileSync('review/last-floor/plan.json', 'utf8')) : null;
  for (const n of SELF) { const s = shots[n], A = res.anchors[s?.scene]; if (!A || !plan) continue; const r = plan.shots.find(q => q.id === `S${String(n).padStart(2, '0')}` || q.id === `S${String(n).padStart(2, '0')}a`), f = r?.frames?.[0]?.cam; if (!f) continue;
    const e = toEngine(A, s.camera.pos); check.camVsReel.push({shot: n, scene: s.scene, board: e.map(v => +v.toFixed(1)), reel: f, studs: +Math.hypot(...e.map((v, i) => v - f[i])).toFixed(2), note: n <= 3 ? 'the reel used the approved hook tile here, not the board camera' : (r.log ?? []).filter(l => /camera moved|inside geometry/.test(l)).join('; ') || null}); } }
// CLAY v2: the Last Floor walk entry carries the board-v1 hero marks it must hold (shots 33-43, scene LF, y 0)
{ const W = world.scenes.LF?.walk?.find(w => w.name === 'lastfloor-top'); if (W) W.marks = layout.shots.filter(s => s.scene === 'LF' && s.shot >= 33 && s.shot <= 43).flatMap(s => s.cast.filter(c => c.who === 'hero' && Math.abs(c.pos[1]) < .5).map(c => ({shot: s.shot, pos: c.pos}))); }
world.selfCheck = {pass: check.pass, limit: LIMIT, worst: check.shots.map(s => ({shot: s.shot, worst: s.worst, px: s.worstPx}))};
let js = JSON.stringify(world); writeFileSync(OUT, js); writeFileSync(CHECK, JSON.stringify(check, null, 1));
console.log(`wrote ${OUT} (${(js.length / 1024).toFixed(0)} KB), ${CHECK}: self-check ${check.pass ? 'PASS' : 'FAIL'}`); for (const c of check.camVsReel) console.log(`cam vs reel shot ${c.shot}: ${c.studs} studs${c.note ? ' (' + c.note + ')' : ''}`);
process.exit(Object.keys(world.scenes).length ? 0 : 1);
