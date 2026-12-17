// scripts/v2/searope-clay.js — SEA-ROPE CLAY CHECK (farm keyword `clay`, docs/STORYBOARD.md "CLAY CHECK"; 20 shards, needs castprep).
// Every setup of stories/sea-rope/board/layout.json rendered in the REAL engine (the reel's layout path: the real hero ship + the docked sister + the real fleet + the real cast), the FIRST frame only, 270x480,
// the board camera EXACTLY (pos / look / vfov / roll: layClear is NOT called, a camera is never moved) beside its board panel. Reports (blocks nothing): camera inside geometry, an expect box below
// minVisible (ID buffer), an actor's centre off by > 0.05, luma < 0.38. Placement: board -> hull frame by the reel's ONE anchor (engine/sealayout.js = world.json frame.toWorld), then each actor is SNAPPED to the real
// deck / castle top under its mark by a downward raycast (the y change is logged, > 0.5 stud flagged).
//   node scripts/v2/searope-clay.js --out renders/clay [--w 270 --h 480] --shard i/N
// Writes <out>/C<NN>.png + <out>/clay-<i>.json {setups: {n: {...}}, errors}. Join: scripts/v2/searope-clay-join.py.
// The page library (R6 acting, actors, camera helpers, the layout camera mode) is the REEL's: its PAGE function is extracted from scripts/v2/searope-reel.js at run time (one code path, no copy).
import {writeFileSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {decodePng} from './png.js';
import {layoutSpec, VERB, NO_POSE} from '../../engine/sealayout.js';
import {actingOf} from '../../engine/seapresets.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/clay'), W = +arg('w', 270), H = +arg('h', 480), [si, sn] = arg('shard', '0/1').split('/').map(Number), FPS = 60;
const LAY = JSON.parse(readFileSync('stories/sea-rope/board/layout.json', 'utf8')).shots, EP = JSON.parse(readFileSync('stories/sea-rope/episode.json', 'utf8')), SETS = JSON.parse(readFileSync('stories/sea-rope/sets.json', 'utf8'));
const WORLD = JSON.parse(readFileSync('stories/sea-rope/board/world.json', 'utf8')), BASE = SETS.sets[0], LIGHT = SETS.light;
const {seaFlights, shots: _s, seaReel, seaCast, seaStages, ...world} = EP; void seaFlights; void _s; void seaCast; void seaStages;
const mine = LAY.filter((L, k) => k % sn === si), OLD = {tentacle: {on: 'r1', f: .7, t0: .1, wraps: 1.5, dur: 1.2}};
// the setup's first frame = the start of its reel shot (episode.json seaReel.shots[n-1].t0); the clay frame is the cut's frame 0
const T0 = Object.fromEntries(LAY.map((L, k) => [L.shot, seaReel.shots[k]?.t0 ?? 0]));
const LIGHTOF = {DK: 'dusk', DKN: 'night', DKM: 'morning', DKD: 'morning', UW: 'dusk'}, SIZEOF = {ESTABLISH: 'wide', WIDE: 'wide', MEDIUM: 'medium', CLOSE: 'close', INSERT: 'insert'};
const CH = [30, -2.3, 5.9], CS = [29, 7.8, 1.0];   // the rope: our forecastle rail cleat -> her rail cleat in sealine's [a = board x, b = board z, y] (board README: CH (30, 5.9, -2.3) -> CS (29, 1.0, 7.8))
// the clay's own krakenAt windows (the hook arm, the eye): a window of 1 s at the setup's frame time
const krakenAt = LAY.flatMap(L => (L.props ?? []).includes('hookArm') ? [{t0: T0[L.shot], t1: T0[L.shot] + 1, tau0: .2, rate: .8}] : (L.props ?? []).includes('eyeGap') ? [{t0: T0[L.shot], t1: T0[L.shot] + 1, eye: 'hero'}] : []);
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), res = {setups: {}, gates: {assets: []}}, errors = [];
const statsOf = b => { const im = decodePng(b); let s = 0, s2 = 0; const n = im.w * im.h; for (let k = 0; k < n; k++) { const y = (.299 * im.rgb[k * 3] + .587 * im.rgb[k * 3 + 1] + .114 * im.rgb[k * 3 + 2]) / 255; s += y; s2 += y * y; } const m = s / n; return {luma: +m.toFixed(4), std: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(4)}; };
const png = p => async () => Buffer.from((await p.evaluate(() => { const c = document.querySelector('canvas'); if (!window.__flipX) return c.toDataURL('image/png'); const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const x = o.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return o.toDataURL('image/png'); })).split(',')[1], 'base64');   // window.__flipX: the layout mode's mirrored world is flipped back to the board's picture
// the reel's page library: PAGE is extracted from scripts/v2/searope-reel.js (same code, same posing, same layout camera mode)
const reelSrc = readFileSync('scripts/v2/searope-reel.js', 'utf8'), m0 = reelSrc.indexOf('const PAGE = async () => {'), m1 = reelSrc.indexOf('window.__A = Q; return rep;\n  };', m0);
if (m0 < 0 || m1 < 0) throw Error('searope-clay: PAGE not found in scripts/v2/searope-reel.js');
const PAGE_SRC = '(' + reelSrc.slice(m0 + 'const PAGE = '.length, m1 + 'window.__A = Q; return rep;\n  }'.length) + ')()';
// the clay's page helpers (after PAGE): snap to the real deck by raycast, the screen box of an actor, the whirlpool swirl
const CLAYPAGE = async () => {
  const T3 = await import('three'), S = window.__episode.sea, Q = window.__A, C = S.FX.core;
  const mineOf = (o, roots) => { for (let p = o; p; p = p.parent) if (roots.has(p)) return true; return false; }, vis = o => { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; };
  // downward ray from 1.2 studs above the mark (after the engine's own walk-raster grounding in enterLayout): the first visible non-actor mesh within 1 stud below = the real floor (deck, castle top) -> the actor stands on it (a mesh deeper than that is a hull floor, not the deck)
  Q.snap = ids => { const rc = new T3.Raycaster(), roots = new Set(Object.values(S.cast.actors).map(a => a.root)), log = {}; C.scene.updateMatrixWorld(true); rc.camera = C.camera; const cand = []; C.scene.traverse(o => { if (o.isMesh && !o.isSprite && !o.isSkinnedMesh && vis(o) && !mineOf(o, roots) && !((o.geometry?.boundingSphere?.radius ?? 0) * Math.max(o.scale.x, o.scale.y, o.scale.z) > 1500)) cand.push(o); });   // meshes only (a Sprite needs a raycaster camera; the huge sea / sky domes are no floor)
    for (const id of ids) { const a = S.cast.actors[id]; if (!a) continue; const w0 = a.root.getWorldPosition(new T3.Vector3()), o = w0.clone(); o.y += 1.2; rc.set(o, new T3.Vector3(0, -1, 0)); rc.near = 0; rc.far = 2.2;
      const hit = rc.intersectObjects(cand, false).find(h => !mineOf(h.object, roots));
      if (!hit) { log[id] = {dy: null, note: 'no mesh floor within 1 stud under the mark: left on the engine / board y'}; continue; }
      const wn = new T3.Vector3(w0.x, hit.point.y, w0.z), par = a.root.parent, ln = par.worldToLocal(wn.clone()); a.root.position.y = ln.y; a.root.updateMatrixWorld(true); log[id] = {dy: +(hit.point.y - w0.y).toFixed(3), on: hit.object.name || hit.object.parent?.name || 'mesh'}; }
    return log; };
  // the screen box of an actor (union of its visible mesh boxes' 8 corners, camera space z > 0.05), unclipped + clipped to the frame, in render pixels / frame size
  Q.boxOf = id => { const a = S.cast.actors[id]; if (!a) return null; const cam = C.camera; cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); const inv = cam.matrixWorldInverse, pr = cam.projectionMatrix; let x0 = 9, y0 = 9, x1 = -9, y1 = -9, n = 0, behind = 0;
    a.root.updateMatrixWorld(true); a.root.traverse(o => { if (!o.isMesh || !vis(o) || o.userData.fg) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const p = new T3.Vector3(x, y, z).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (p.z > -.05) { behind++; continue; } const q = p.applyMatrix4(pr); x0 = Math.min(x0, (q.x + 1) / 2); x1 = Math.max(x1, (q.x + 1) / 2); y0 = Math.min(y0, (1 - q.y) / 2); y1 = Math.max(y1, (1 - q.y) / 2); n++; } });
    if (!n) return {box: null, behind}; const cl = v => Math.min(1, Math.max(0, v)); return {raw: [x0, y0, x1 - x0, y1 - y0].map(v => +v.toFixed(4)), box: [cl(x0), cl(y0), cl(x1) - cl(x0), cl(y1) - cl(y0)].map(v => +v.toFixed(4)), behind}; };
  // the whirlpool: drawCamSync resets the swirl to null every frame; this keeps the fixture's F11 funnel (centre of the spiral) on for the setups that ask for it
  Q.swirl = s => { const OC = C.OC; if (!OC.__orig) { OC.__orig = OC.setSwirl; OC.setSwirl = v => OC.__orig.call(OC, v === null && OC.__swirl ? OC.__swirl : v); } OC.__swirl = s; };
  return true; };

const ACTORS = ['HERO', 'SISTER', 'KNOTMASTER', 'CREW01', 'TODDLER', 'KID01', 'KID02', 'KID03'], KIDS = ACTORS.slice(4);
const LUMA_FLOOR = .38, LUMA_AIM = .41, TRIM_MAX = Math.SQRT2, LP = {bloomK: 1.6, rigMax: 2.2, keyCol: {dusk: [1.0, 0.82, 0.55], night: [1.0, 0.74, 0.45]}, fillCol: {night: 1.25}};
const T = Date.now();
async function run() {
  if (!mine.length) return;
  const SET = {...BASE, actors: [...BASE.actors, {actor: 'CREW01', a: -10.5, b: 0}, ...KIDS.map(id => ({actor: id, a: -30, b: 0}))], frames: [...BASE.frames]};
  const setsRel = `stories/sea-rope/smoke/clay-sets-${si}.json`; writeFileSync(setsRel, JSON.stringify({...SETS, sets: [SET, ...SETS.sets.slice(1)]}));
  const STUB = [{id: 'S1', at: 0, move: 'static-drift', duration: EP.end, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}];
  const spec = {...world, labels: false, shots: STUB, krakenAt, seaCast: {kit: 'store6', strict: true, open: true, yaw: 180, hideStandIns: true, extras: ['TODDLER', 'KID01', 'KID02', 'KID03']}, seaStages: {file: 'stories/sea-rope/stages.json', sets: setsRel}};
  spec.deck = (EP.deck ?? []).filter(d => d.prop !== 'blindfold');
  const rel = `stories/sea-rope/smoke/clay-${si}.json`; writeFileSync(rel, JSON.stringify(spec));
  const p = await browser.newPage({viewport: {width: 360, height: 640}}); p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest|assets\/roblox\/anims/.test(r.url()) && errors.push('404 ' + r.url()));
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000});
  const rigOf = (tod, k = 1) => { const o = {mode: LIGHT.mode, keyOff: LIGHT.keyOff, keyEl: LIGHT.keyEl, fillOff: LIGHT.fillOff, fillEl: LIGHT.fillEl, rimOff: LIGHT.rimOff, rimEl: LIGHT.rimEl, rimPow: LIGHT.rimPow, ...LIGHT[tod === 'night' ? 'night' : 'dusk']};
    o.keyCol = LP.keyCol[tod] ?? o.keyCol; o.key *= k; o.fill *= k * (LP.fillCol[tod] ?? 1); return o; };   // the reel's LIGHT PASS (golden key at dusk, lantern-warm at night, the rig scaled up to the luma floor)
  const nSet = Math.round(BASE.t * FPS), render = (n = nSet) => p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [n, W, H]), shoot = png(p);
  const warm = async light => { await p.evaluate(([light]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {p: [0, 60, 120], t: [0, 0, 0], fov: 50, light}}; }, [light]); await render(); };
  const lumaOf = b => statsOf(b).luma;
  const castRep = await p.evaluate(() => { const c = window.__episode.sea?.cast; return c ? {errors: c.errors, assetFails: c.assetFails ?? null} : null; }); res.cast = castRep;
  if (castRep && (castRep.errors?.length || castRep.assetFails?.length)) { res.gates.assets.push(...[].concat(castRep.errors ?? [], castRep.assetFails ?? []).map(x => String(x).slice(0, 200))); }
  const lib = await p.evaluate(PAGE_SRC); res.lib = {have: lib.have ?? null, missing: lib.missing ?? null}; await p.evaluate(CLAYPAGE);
  // the one episode exposure (the reel's calibration on its reference frame) so the clay frame is the reel's frame
  const enter = async fr => { await warm('dusk'); const rep = await p.evaluate(([id, t, f]) => window.__episode.sea.stage.enter(id, t, f).then(r => JSON.parse(JSON.stringify(r))), [SET.id, BASE.t, fr]); await p.evaluate(() => window.__A.reset()); await warm('dusk'); if (rep.fails?.length) throw Error('set not built: ' + rep.fails.join(' | ').slice(0, 400)); return rep; };
  const camFor = async (fr, light) => { const c = await p.evaluate(([sid, f]) => window.__episode.sea.stage.setCams(sid, f, 540, 960), [SET.id, fr]); await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(light));
    await p.evaluate(([cid, light, cam]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {id: cid, light, azOff: 55, p: cam.position, t: cam.target, fov: cam.fov}}; }, [fr.id, light, c.cam]); return c; };
  const E = BASE.exposure, ref = SET.frames.find(f => f.id === E.ref); let e = E.start; await enter(ref); await camFor(ref, ref.light);
  for (let i = 0; i <= E.steps; i++) { await p.evaluate(v => window.__episode.sea.stage.setExposure(v), e); await render(); const L = lumaOf(await shoot()); if (Math.abs(L - E.target) < .01 || i === E.steps) break; e = Math.min(E.max, Math.max(E.min, e * Math.pow(E.target / L, .9))); }
  const grid = k => Math.pow(2, k / 6), k0 = Math.round(Math.log2(e) * 6), ad = SET.frames.find(f => f.id === 'DS-Ad'); await enter(ad); await camFor(ad, 'dusk'); let best = null;
  for (let k = k0 - 4; k <= k0 + 4; k++) { await p.evaluate(v => window.__episode.sea.stage.setExposure(v), grid(k)); await render(); const L = lumaOf(await shoot()); if (!best || Math.abs(L - .485) < Math.abs(best.L - .485)) best = {k, L}; }
  const ex = grid(best.k); res.exposure = {k: best.k, value: +ex.toFixed(4)};
  // ---- one setup after the other
  for (const L of mine) { const n0 = L.shot, R = {shot: n0, scene: L.scene, size: L.size, vo: L.vo, light: LIGHTOF[L.scene] ?? 'dusk', flags: [], props: {drawn: [], notDrawn: []}}; res.setups[n0] = R;
    try {
      const light = R.light, nF = Math.round(T0[n0] * FPS), o = L.opts ?? {}, sp = layoutSpec(L, {t0: T0[n0], t1: T0[n0] + 1}, () => null, OLD), ids = sp.cast.map(c => c.id).filter(Boolean);
      // ---- extras: the board rope (CH -> CS of the docked world), no rope when noRope, the tentacle / nets / wedding / washline / loose line the layout path already draws
      const exs = {...sp.extras}; if (exs.ropes) { exs.ropes = exs.ropes.map(r => r.id === 'r1' ? {...r, from: CH, to: CS, states: [[0, (o.sag ?? .6) >= .5 ? 'slack' : 'taut', {}]]} : r); if (o.noRope) exs.ropes = exs.ropes.filter(r => r.id !== 'r1'); if (!exs.ropes.length) delete exs.ropes; }
      if (exs.tentacle && !exs.ropes?.some(r => r.id === 'r1') && !(L.props ?? []).some(q => /^tent/.test(q))) delete exs.tentacle;
      // the v2 board's own numbers (extra2.py, board x / y / z -> sealine [a = x, b = z, y]): the wedding rope, the loose rope; the old-board net / washline are NOT drawn (their positions belong to the old board)
      delete exs.nets; delete exs.soup; exs.ropes = (exs.ropes ?? []).filter(r => !['r2', 'r3'].includes(r.id));
      if ((L.props ?? []).includes('wedding')) exs.ropes.push({id: 'r2', from: [25, -2.3, 5.9], to: [25, 7.8, 1.0], r: .3, states: [[0, 'taut', {}]], ...(sp.cast.find(c => c.who === 'crew')?.id ? {holdA: {actor: sp.cast.find(c => c.who === 'crew').id, side: 'right'}} : {}), ...(sp.cast.find(c => c.who === 'mom')?.id ? {holdB: {actor: sp.cast.find(c => c.who === 'mom').id, side: 'left'}} : {})});
      if ((L.props ?? []).includes('loose')) exs.ropes.push({id: 'r3', from: [44, -2.3, 5.9], to: [45, 2, -17.23], r: .3, states: [[0, 'slack', {}]]});
      if (!exs.ropes.length) delete exs.ropes;
      for (const q of L.props ?? []) { if (['hookArm', 'eyeGap'].includes(q)) R.props.drawn.push(q + ' (the real kraken arm / eye at its pinned world spot, NOT at the board position)'); else if (['tentRope', 'tentPull'].includes(q)) R.props.drawn.push(q + ' (the rope tentacle)'); else if (['wedding', 'loose'].includes(q)) R.props.drawn.push(q + ' (board rope numbers)'); else if (q === 'lanternsFC') R.props.drawn.push('lanternsFC (the ships\' own lanterns)'); else R.props.notDrawn.push(q); }
      if ((L.props ?? []).includes('fogwall')) R.props.notDrawn.push('fogwall: the real fleet fog only'); if (o.whirl) R.props.drawn.push(`whirlpool (the fixture's F11 funnel, board whirl ${o.whirl} not mapped)`);
      const acts = {}, miss = []; sp.cast.forEach(c => { if (!c.id) return; const v = VERB[c.pose]; if (v) { const a = actingOf(v); if (a?.src === 'acting6') (acts[c.id] ??= []).push({t: -.6, ...a, intensity: 1}); else miss.push(`${c.who}: ${c.pose} (${v}) has no acting6 verb`); } else if (NO_POSE.includes(c.pose)) miss.push(`${c.who}: ${c.pose} = idle (no ${c.pose} clip)`); });
      R.poseNotes = miss; R.cast = sp.cast.map(c => ({who: c.who, id: c.id, pose: c.pose, face: c.face}));
      const sj = {id: 'C' + String(n0).padStart(2, '0'), t0: T0[n0], wordT: T0[n0], hide: ACTORS.filter(id => !ids.includes(id)), here: ids, subjects: ids.slice(0, 1), acts, tracks: {}, engine: Object.fromEntries(ids.map(id => [id, 'acting6'])), extras: exs, cam: null,
        layout: sp, cuts: [{k: 0, id: `C${n0}c1`, f0: nF, f1: nF + 60, punch: 0, move: 'static', amount: 0, ins: null}], fg: null, dof: ({wide: 'two', medium: 'mcu', close: 'close', insert: 'ecu'})[SIZEOF[L.size] ?? 'wide']};
      await p.evaluate(() => window.__A?.end?.()); await warm('dusk');
      const En = await p.evaluate(([t, cast]) => window.__episode.sea.stage.enterLayout(t, cast).then(r => JSON.parse(JSON.stringify(r))), [BASE.t, sp.cast.filter(q => q.id).map(q => ({id: q.id, pos: q.pos, yaw: q.yaw, face: q.face}))]);
      const LF = En.F, rep = En.rep; if (rep.fails?.length) throw Error('layout: ' + rep.fails.join(' | ').slice(0, 300));
      R.placed = rep.placed; R.snap = await p.evaluate(ids => window.__A.snap(ids), ids);
      R.notes = []; for (const [id, s] of Object.entries(R.snap)) { const who = sp.cast.find(c => c.id === id)?.who, pl = rep.placed[id]; if (pl?.kind === 'floating') R.notes.push(`${who}: no engine ground under the mark (floating on the board y)`); if (pl?.dy) { s.engineDy = pl.dy; if (Math.abs(pl.dy) > .5) R.flags.push(`y changed ${pl.dy > 0 ? '+' : ''}${pl.dy} studs (engine deck): ${who} (${id})`); }
        if (s.dy == null) R.notes.push(`${who}: ${s.note}`); else if (Math.abs(s.dy) > .5) R.flags.push(`y changed ${s.dy > 0 ? '+' : ''}${s.dy} studs (mesh floor): ${who} (${id}) on ${s.on}`); }
      await p.evaluate(() => window.__A.reset()); await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(light)); await p.evaluate(f => { window.__flipX = !!f; }, LF.flip); await p.evaluate(v => window.__episode.sea.stage.setExposure(v), ex);
      await p.evaluate(o => window.__episode.sea.camMod(o), {bloomK: LP.bloomK}); await p.evaluate(s => window.__A.swirl(s), o.whirl ? {at: WORLDSPIRAL, radius: 260, t0: 0, strength: .2} : null);
      const pre = await p.evaluate(([sj, F]) => window.__A.layPre(sj, F), [sj, LF]); const fade = await p.evaluate(poses => window.__episode.sea.stage.layoutDress(poses), pre.poses);   // NO layClear: the board camera is never moved
      const bg = await p.evaluate(([sj, F]) => window.__A.layBegin(sj, F), [sj, LF]); R.fade = {parts: fade.parts, dressing: fade.dressing};
      // exposure trim (+-0.5 stop) + the rig boost on the first frame, the same rule as the reel
      let f = 1; for (let it = 0; it < 3; it++) { await p.evaluate(([n, l, v]) => { window.__A.stepOf(n, l); window.__episode.sea.stage.setExposure(v); }, [nF, light, ex * f]); await render(nF); const Lm = lumaOf(await shoot()); if (Lm >= LUMA_FLOOR || f >= TRIM_MAX - 1e-6) break; f = Math.min(TRIM_MAX, f * Math.pow(LUMA_AIM / Math.max(.02, Lm), .8)); }
      await p.evaluate(v => window.__episode.sea.stage.setExposure(v), ex * f); let rigK = 1;
      for (const k of [1, 1.35, 1.75, LP.rigMax]) { rigK = k; await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(light, k)); await p.evaluate(([n, l]) => window.__A.stepOf(n, l), [nF, light]); await render(nF); if (lumaOf(await shoot()) >= LUMA_FLOOR) break; }
      const clear = await p.evaluate(p0 => window.__episode.sea.stage.clearAt(p0), bg.camWorld).catch(() => null);
      await p.evaluate(([n, l]) => window.__A.stepOf(n, l), [nF, light]); await render(nF); const img = await shoot(); writeFileSync(`${out}/C${String(n0).padStart(2, '0')}.png`, img); const st = statsOf(img);
      R.luma = st.luma; R.std = st.std; R.trim = +f.toFixed(3); R.rigK = rigK; R.clear = clear; R.camera = L.camera; R.flip = LF.flip;
      if (clear != null && clear < .3) R.flags.push(`camera inside geometry (clearance ${clear} studs)`);
      // ---- the expect boxes: ID buffer visibility + the screen box of the actor against the board's
      R.expect = []; const used = new Set(); try {
      for (const x of L.expect ?? []) { const k = sp.cast.findIndex((c, i) => c.who === x.id && !used.has(i)); if (k < 0) continue; used.add(k); const id = sp.cast[k].id; if (!id) continue;
        const mv = await p.evaluate(([ids, w, h]) => window.__episode.sea.stage.measureView(ids, w, h), [[id], W, H]).catch(e2 => ({error: String(e2.message).slice(0, 160)})), bx = await p.evaluate(id => window.__A.boxOf(id), id);
        let box = bx?.box ?? null; if (box && LF.flip) box = [+(1 - box[0] - box[2]).toFixed(4), box[1], box[2], box[3]];   // the renderer flips the finished frame (the world is the board's mirror image): the box is in the board's frame
        const vis = Array.isArray(mv) ? mv[0]?.body ?? null : null, eb = x.box, dx = box ? (box[0] + box[2] / 2) - (eb[0] + eb[2] / 2) : null, dy = box ? (box[1] + box[3] / 2) - (eb[1] + eb[3] / 2) : null, hk = box && eb[3] > 0 ? box[3] / eb[3] : null;
        const q = {who: x.id, id, expect: eb, box, visible: vis, minVisible: x.minVisible ?? .6, dx: dx == null ? null : +dx.toFixed(3), dy: dy == null ? null : +dy.toFixed(3), heightK: hk == null ? null : +hk.toFixed(2), face: Array.isArray(mv) ? mv[0]?.face ?? null : null, behind: bx?.behind ?? 0}; R.expect.push(q);
        if (vis != null && vis < q.minVisible) R.flags.push(`${x.id} visible ${(vis * 100).toFixed(0)}% < ${(q.minVisible * 100).toFixed(0)}% (ID buffer)`);
        if (box == null) R.flags.push(`${x.id} not in frame`); else if (Math.max(Math.abs(dx), Math.abs(dy)) > .05) R.flags.push(`${x.id} centre off by ${Math.max(Math.abs(dx), Math.abs(dy)).toFixed(2)} (dx ${dx.toFixed(2)}, dy ${dy.toFixed(2)})`); }
      } catch (e3) { R.flags.push('measure failed (the frame is rendered): ' + String(e3.message).slice(0, 160)); errors.push(`setup ${n0} measure: ${String(e3.message).slice(0, 160)}`); }
      if (st.luma < LUMA_FLOOR) R.flags.push(`luma ${st.luma} < 0.38`);
    } catch (e) { R.error = String(e.message).slice(0, 400); R.flags.push('NOT RENDERED: ' + R.error); errors.push(`setup ${n0}: ${R.error}`); } }
  await p.close(); rmSync(rel, {force: true}); rmSync(setsRel, {force: true});
}
const WORLDSPIRAL = WORLD.spiral?.params?.at ?? [0, 0];
try { await run(); } catch (e) { errors.push('page: ' + String(e.stack ?? e.message).slice(0, 600)); }
const bad = mine.filter(L => !res.setups[L.shot] || res.setups[L.shot].error);
writeFileSync(`${out}/clay-${si}.json`, JSON.stringify({shard: `${si}/${sn}`, setups: Object.keys(res.setups).map(Number), errors: errors.slice(0, 12), missing: bad.length, sec: +((Date.now() - T) / 1000).toFixed(1), ...res}, null, 1));
console.log(`clay shard ${si}/${sn}: ${mine.length} setups, rendered ${mine.length - bad.length}, errors ${errors.length}`, errors.slice(0, 3).join(' | '));
await browser.close(); server.close?.();
process.exit(bad.length || errors.length ? 1 : 0);
