// scripts/v2/searope-world.js — SEA-ROPE WORLD EXPORT for the storyboard (farm keyword `world`, 1 job). docs/STORYBOARD.md "Draw the board ON THE REAL WORLD".
// Exports what the layout reel renders (parts/seastage.js enterLayout = the REAL hero ship + the REAL fleet, same page, same code) to stories/sea-rope/board/world.json in BOARD scene-local studs,
// and renders 3 board cameras in the real engine (270 x 480) -> renders/world/eng-N.png. Nothing new is built: every number is read from the live page objects.
//   node scripts/v2/searope-world.js --out renders/world
// Board frame (engine/sealayout.js): origin = hero rail point abeam the hero deck mark; x = along the keel toward the bow; y up (0 = hero deck top); z across the gap to the sister's ship; yaw 0 = facing +z.
//   hull frame (hero group local, X across the beam toward the other ship = side, Z along the keel toward the bow): X = side (B/2 + z_b), Y = deckY + y_b, Z = zA + bowSign x_b.
import {writeFileSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/world'); mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const EP = JSON.parse(readFileSync('stories/sea-rope/episode.json', 'utf8')), SETS = JSON.parse(readFileSync('stories/sea-rope/sets.json', 'utf8')), LIGHT = SETS.light, BASE = SETS.sets[0];
const STAGES = JSON.parse(readFileSync('stories/sea-rope/stages.json', 'utf8'));
const {seaFlights, shots: _s, seaReel, seaCast, seaStages, ...world} = EP; void seaFlights; void _s; void seaReel; void seaCast; void seaStages;
const STUB = [{id: 'S1', at: 0, move: 'static-drift', duration: EP.end, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}];
// board cameras + marks are derived AFTER the dock report is known (the sister's rail z): see `boardNumbers` below. Board z: hero rail = hwHero - B/2 (the board origin is the hull-beam point B/2; the real rail line is measured in the page), sister rail = hero rail + gap.
const HERO_MARK = [0, 0, -1.5];   // board HERO mark (stories/sea-rope/board/layout.json); .36 = how far inside the hero deck edge it stands (edge -1.14); the MINNOW mark mirrors it on her rail
const boardNumbers = (DR, B) => { const hz = DR?.on ? DR.hwHero - B / 2 : 0, nz = DR?.on ? hz + DR.gap : 15.34, mz = +(nz + (hz - HERO_MARK[2])).toFixed(2);
  const MARKS = [{id: 'HERO', pos: HERO_MARK, yaw: 0, face: 'open'}, {id: 'SISTER', pos: [0, 0, mz], yaw: 180, face: 'open'}, {id: 'KNOTMASTER', pos: [-6, 0, -4], yaw: 0, face: 'open'}];
  const sp = {x: -237.2, z: -15.15}, dir = (a, b) => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d); return [d[0] / l, d[1] / l]; }, dc = dir([8, -10], [sp.x, sp.z]);
  const CAMS = [{id: 'C1', what: 'a: low across the gap from our deck at the Minnow mark (6 studs behind + 2 to the side of the HERO mark, 2.5 up)', pos: [-2, 2.5, HERO_MARK[2] - 6], look: [0, 3.8, mz], vfov: 72},
    {id: 'C2', what: 'b: the reverse from her deck onto the HERO mark', pos: [-2, 2.5, mz + 6], look: [0, 4, HERO_MARK[2]], vfov: 72},
    {id: 'C3', what: 'c: low wide over our deck toward the spiral centre', pos: [8, 2.2, -10], look: [8 + dc[0] * 60, 5, -10 + dc[1] * 60], vfov: 74}];
  return {MARKS, CAMS, heroEdge: +hz.toFixed(2), sisterEdge: +nz.toFixed(2)}; };
const server = await startServer(process.cwd()), browser = await launch(), errors = [];
const rel = 'stories/sea-rope/smoke/world-spec.json';
writeFileSync(rel, JSON.stringify({...world, labels: false, shots: STUB, seaCast: {kit: 'store6', strict: true, open: true, yaw: 180, hideStandIns: true, extras: ['TODDLER', 'KID01', 'KID02', 'KID03']}, seaStages: {file: 'stories/sea-rope/stages.json', sets: 'stories/sea-rope/sets.json'}, deck: (EP.deck ?? []).filter(d => d.prop !== 'blindfold')}));
const p = await browser.newPage({viewport: {width: 360, height: 640}});
p.on('pageerror', e => { errors.push(e.message); console.log('PAGEERROR ' + e.message); }); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE.ERROR ' + m.text().slice(0, 500)); });
await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000}); await p.waitForFunction(() => window.__episode.sea?.FX?.core, null, {timeout: 900000});
const T0 = BASE.t;
const DR0 = await p.evaluate(() => globalThis.__dockRep ?? null); console.log('DOCKREP ' + JSON.stringify(DR0)?.slice(0, 1500)); console.log('SEA ' + JSON.stringify(await p.evaluate(() => ({keys: Object.keys(window.__episode.sea ?? {}), fx: !!window.__episode.sea?.FX}))));
const {MARKS, CAMS, heroEdge, sisterEdge} = boardNumbers(DR0, DR0?.B ?? 0);
// ---------- raw export inside the page (world space + ship-local, converted to board coords below in node: pure maths)
const RAW = await p.evaluate(async ([t, marks, stages]) => {
  const S = window.__episode.sea, st = S.stage, FX = S.FX, C = FX.core, T = await import('three'), SS = await import('/parts/seastage.js'), FL = await import('/parts/fleet.js'), WH = await import('/parts/whirlpool.js');
  const E = await st.enterLayout(t, marks.map(m => ({id: m.id, pos: m.pos, yaw: m.yaw, face: m.face}))); const F = E.F, rep = E.rep;
  const r3 = v => +v.toFixed(3), arr = v => v.map(r3);
  const shipRaw = (sh, full) => { sh.group.updateMatrixWorld(true); const g = sh.group, inv = g.matrixWorld.clone().invert(), md = sh.md, deckY = md.deckY, o = {i: sh.i, model: sh.model, at: sh.at, yaw: sh.yaw, mw: g.matrixWorld.toArray().map(r3), L: sh.L, B: sh.B, overallL: md.dims.overallL, overallB: md.dims.overallB, deckY, top: md.top ? [md.top.x, md.top.y, md.top.z].map(r3) : null, parts: []};
    if (!full) return o;
    // deck outline: walkable raster at 1 stud (local x across, z along the keel)
    const rows = []; for (let z = -md.dims.overallL / 2; z <= md.dims.overallL / 2; z += 1) { let x0 = null, x1 = null; for (let x = -md.dims.overallB / 2; x <= md.dims.overallB / 2; x += .5) { const h = C.walk(md, x, z); if (h && Math.abs(h.y - deckY) < 1.5) { if (x0 == null) x0 = x; x1 = x; } } if (x0 != null) rows.push([r3(z), r3(x0), r3(x1)]); }
    o.deckRows = rows;
    // SPARS (owner 2026-12-17: the export held only a stub at x -45): every mast column + yard as it renders. Non-sail meshes, ship-local vertices above the deck: a MAST = a connected 1-stud cell cluster whose cells hold
    // vertices >= 12 studs apart in y inside one cell (a cylinder's two rings); a YARD = a thin horizontal triangle (dy <= 1.2, span >= 5) merged by height + z.
    { const cells = new Map(), yards = [], v = new T.Vector3(), up = deckY + 6; sh.full.traverse(m => { if (!m.isMesh || !m.geometry.index) return; let sail = false; for (let q = m; q; q = q.parent) if (q.userData?.sail) sail = true; if (sail) return; m.updateMatrixWorld(true);
        const M = inv.clone().multiply(m.matrixWorld), pos = m.geometry.attributes.position.array, ix = m.geometry.index.array;
        for (let tt = 0; tt < ix.length; tt += 3) { const P = [0, 1, 2].map(k => { const i = ix[tt + k]; v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(M); return [v.x, v.y, v.z]; });
          const lo = [0, 1, 2].map(a => Math.min(P[0][a], P[1][a], P[2][a])), hi = [0, 1, 2].map(a => Math.max(P[0][a], P[1][a], P[2][a]));
          if (hi[1] < up) continue;
          for (const q of P) { if (q[1] < up) continue; const k = Math.floor(q[0]) * 4096 + Math.floor(q[2]); let c = cells.get(k); if (!c) cells.set(k, c = {cx: Math.floor(q[0]), cz: Math.floor(q[2]), n: 0, y0: 1e9, y1: -1e9, sx: 0, sz: 0, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9}); c.n++; c.y0 = Math.min(c.y0, q[1]); c.y1 = Math.max(c.y1, q[1]); c.sx += q[0]; c.sz += q[2]; c.x0 = Math.min(c.x0, q[0]); c.x1 = Math.max(c.x1, q[0]); c.z0 = Math.min(c.z0, q[2]); c.z1 = Math.max(c.z1, q[2]); }
          if (hi[1] - lo[1] <= 1.2 && Math.max(hi[0] - lo[0], hi[2] - lo[2]) >= 5 && lo[1] >= deckY + 8) { const yc = (lo[1] + hi[1]) / 2, zc = (lo[2] + hi[2]) / 2, xc = (lo[0] + hi[0]) / 2, y = yards.find(q => Math.abs(q.yc - yc) < 1.5 && Math.abs(q.zc - zc) < 2 && Math.abs(q.xc - xc) < 14);
            if (y) { for (let a = 0; a < 3; a++) { y.lo[a] = Math.min(y.lo[a], lo[a]); y.hi[a] = Math.max(y.hi[a], hi[a]); } y.yc = (y.lo[1] + y.hi[1]) / 2; y.zc = (y.lo[2] + y.hi[2]) / 2; y.xc = (y.lo[0] + y.hi[0]) / 2; } else yards.push({lo, hi, yc, zc, xc}); } } });
      const col = [...cells.values()].filter(c => c.n >= 2 && c.y1 - c.y0 >= 12 && c.y1 >= deckY + 18), seen = new Set(), masts = [];
      for (const c of col) { if (seen.has(c)) continue; const st = [c], grp = []; seen.add(c); while (st.length) { const a = st.pop(); grp.push(a); for (const b of col) if (!seen.has(b) && Math.abs(b.cx - a.cx) <= 1 && Math.abs(b.cz - a.cz) <= 1) { seen.add(b); st.push(b); } }
        const n = grp.reduce((q, g) => q + g.n, 0), x0 = Math.min(...grp.map(g => g.x0)), x1 = Math.max(...grp.map(g => g.x1)), z0 = Math.min(...grp.map(g => g.z0)), z1 = Math.max(...grp.map(g => g.z1));
        masts.push({c: [r3(grp.reduce((q, g) => q + g.sx, 0) / n), r3(grp.reduce((q, g) => q + g.sz, 0) / n)], r: r3(Math.max(.3, Math.max(x1 - x0, z1 - z0) / 2)), y0: r3(Math.min(...grp.map(g => g.y0))), y1: r3(Math.max(...grp.map(g => g.y1))), cells: grp.length}); }
      masts.sort((a, b) => a.c[1] - b.c[1]); o.spars = {masts, yards: yards.slice(0, 80).map(q => ({min: arr(q.lo), max: arr(q.hi)})), yardsTotal: yards.length, cellsAbove: cells.size}; }
    const parts = [];
    sh.full.traverse(m => { if (!m.isMesh || !m.geometry.index) return; m.updateMatrixWorld(true); const gg = m.geometry, {comp, n} = SS.triComponents(gg.index.array, gg.attributes.position.count), pos = gg.attributes.position.array, M = inv.clone().multiply(m.matrixWorld);
      let sail = false; for (let q = m; q; q = q.parent) if (q.userData?.sail) sail = true;
      const bb = Array.from({length: n}, () => ({min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], tri: 0})), v = new T.Vector3();
      for (let tt = 0; tt < comp.length; tt++) { const c = comp[tt]; bb[c].tri++; for (let k = 0; k < 3; k++) { const i = gg.index.array[tt * 3 + k]; v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(M); for (let a = 0; a < 3; a++) { const x = [v.x, v.y, v.z][a]; if (x < bb[c].min[a]) bb[c].min[a] = x; if (x > bb[c].max[a]) bb[c].max[a] = x; } } }
      for (const b of bb) { const s = b.max.map((x, a) => x - b.min[a]); if (Math.max(...s) < .6 && s[1] < 1.2) continue; parts.push({min: arr(b.min), max: arr(b.max), tri: b.tri, sail}); } });
    parts.sort((a, b) => b.tri - a.tri); o.partsTotal = parts.length; o.parts = parts.slice(0, 700);
    // deck dressing = direct children of the ship group that are neither the model nor its LOD (lanterns, flags, crates, lines)
    o.dressing = []; for (const ch of g.children) { if (ch === sh.full || ch === sh.lod) continue; const bx = new T.Box3().setFromObject(ch); if (bx.isEmpty()) continue; const lo = [bx.min, bx.max].map(q => g.worldToLocal(q.clone())); o.dressing.push({name: ch.name || ch.type, kind: ch.userData?.kind ?? null, min: arr(lo[0].toArray().map((x, a) => Math.min(x, lo[1].toArray()[a]))), max: arr(lo[0].toArray().map((x, a) => Math.max(x, lo[1].toArray()[a])))}); }
    return o; };
  const out = {F: {...F}, rep: {placed: rep.placed, fails: rep.fails}, heroI: C.hero.i, nbI: C.nb.i, heroMW: C.hero.group.matrixWorld.toArray().map(r3)};
  out.ships = C.ships.map(s => shipRaw(s, s === C.hero || s === C.nb));
  out.waterY = FX.ocean?.level ?? 0; out.dock = globalThis.__dockRep ?? null;
  // walkable marks (stages.json actorMarks): hull (u, v) -> ship local x, z + the deck height there (the real floor)
  out.marks = []; for (const sg of stages.stages) for (const m of sg.actorMarks ?? []) { const sh = m.ship === 'hero' ? C.hero : C.nb, [x, z] = sh.md.xz(m.u, m.v), h = C.walk(sh.md, x, z); out.marks.push({stage: sg.id, id: m.id, actor: m.actor, ship: m.ship, u: m.u, v: m.v, local: [r3(x), r3(h?.y ?? sh.md.deckY), r3(z)], face: m.face, floor: !!h, shipI: sh.i}); }
  // cast: world box of every actor as built (R6 rig, idle)
  out.cast = {}; for (const [id, a] of Object.entries(S.cast.actors)) { a.root.updateMatrixWorld(true); const b = new T.Box3().setFromObject(a.root), s = b.getSize(new T.Vector3()); out.cast[id] = {height: r3(s.y), width: r3(s.x), depth: r3(s.z), scaleY: r3(a.root.scale.y), build: a.build ?? null}; }
  // spiral + whirlpool
  out.spiral = {at: FL.FLEET.spiralPetal.at, petal: FL.FLEET.spiralPetal}; out.whirl = {...WH.WHIRL, centreWorld: FL.FLEET.spiralPetal.at};
  // kraken: the approved look-dev views D1 (D), M1 (motion), E1 (E); the live arm / eye meshes after each view is set; B2 + F11 (W4) cameras from sea2
  out.kraken = {}; out.cams = {};
  const kmeshes = () => { const kg = C.scene.getObjectByName('kraken'); if (!kg) return null; const L = []; kg.traverse(o => { if (o.isMesh && o.visible) { const b = new T.Box3().setFromObject(o); if (!b.isEmpty()) L.push({name: o.name || o.parent?.name || 'mesh', min: arr(b.min.toArray()), max: arr(b.max.toArray())}); } }); return L; };
  if (FX.kraken) for (const [vid, id] of [['D1', 'D'], ['E1', 'E']]) { try { await FX.kraken.png(id, 64, 112); } catch (e) { out.kraken[vid] = {error: String(e.message).slice(0, 160)}; continue; } out.kraken[vid] = {meshes: kmeshes(), cam: {pos: arr(C.camera.position.toArray()), fov: r3(C.camera.fov)}}; }
  if (FX.kraken?.motion) try { await FX.kraken.motion.png(Math.round(4.45 * FX.kraken.motion.fps), 64, 112); out.kraken.M1 = {meshes: kmeshes(), cam: {pos: arr(C.camera.position.toArray()), fov: r3(C.camera.fov)}, note: 'motion frame at 4.45 s (the wrap)'}; } catch (e) { out.kraken.M1 = {error: String(e.message).slice(0, 160)}; }
  if (FX.sea2) for (const id of ['B2', 'W4']) { try { await FX.sea2.png(id, 64, 112); out.cams[id] = {pos: arr(C.camera.position.toArray()), fov: r3(C.camera.fov), q: arr(C.camera.quaternion.toArray())}; } catch (e) { out.cams[id] = {error: String(e.message).slice(0, 160)}; } }
  return out; }, [T0, MARKS, STAGES]);
// ---------- 3 engine frames at 270 x 480 from the board cameras (cast on the board v1 marks; the real engine dresses what blocks the lens, the camera stays on the numbers)
const flipPng = async () => Buffer.from((await p.evaluate(() => { const c = document.querySelector('canvas'); if (!window.__flipX) return c.toDataURL('image/png'); const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const x = o.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return o.toDataURL('image/png'); })).split(',')[1], 'base64');
const rig = {mode: LIGHT.mode, keyOff: LIGHT.keyOff, keyEl: LIGHT.keyEl, fillOff: LIGHT.fillOff, fillEl: LIGHT.fillEl, rimOff: LIGHT.rimOff, rimEl: LIGHT.rimEl, rimPow: LIGHT.rimPow, ...LIGHT.dusk}, frames = [];
const nSet = Math.round(T0 * 60);
await p.evaluate(() => { window.__episode.sea.viewOverride = {t0: 0, cam: {p: [0, 60, 120], t: [0, 0, 0], fov: 50, light: 'dusk'}}; }); await p.evaluate(([n]) => window.__episode.renderFrameSea(n, 64, 112), [nSet]);
for (const c of CAMS) { try {
  const res = await p.evaluate(async ([t, marks, c, rig, ex0]) => { const S = window.__episode.sea, st = S.stage, T = await import('three'), PO = await import('/engine/poses.js'), SL = await import('/engine/sealayout.js');
    const E = await st.enterLayout(t, marks.map(m => ({id: m.id, pos: m.pos, yaw: m.yaw, face: m.face}))), F = E.F, g = st.last().S.group; g.updateMatrixWorld(true);
    for (const [id, a] of Object.entries(S.cast.actors)) if (a.root.visible) { PO.applyPoseSample(a, PO.samplePose('idle', 0), {position: a.root.position.toArray(), yaw: a.root.rotation.y}); a.root.updateMatrixWorld(true); }
    const hull = pt => { const h = SL.toHull(F, pt); return [h[0], F.deckY + h[1], h[2]]; }, P = hull(c.pos), Tg = hull(c.look);
    st.layoutDress([{p: P, ids: marks.map(m => m.id)}]); st.setRig(rig); st.setExposure(ex0);
    S.viewOverride = {t0: 0, cam: {id: c.id, light: 'dusk', azOff: 55, on: 'hero', p: P, t: Tg, fov: c.vfov, roll: 0}}; window.__flipX = !!F.flip; return {flip: F.flip, clear: st.clearAt(g.localToWorld(new T.Vector3(...P)).toArray())}; }, [T0, MARKS, c, rig, BASE.exposure?.start ?? 1]);
  await p.evaluate(([n]) => window.__episode.renderFrameSea(n, 270, 480), [nSet]); await p.evaluate(([n]) => window.__episode.renderFrameSea(n, 270, 480), [nSet]);
  writeFileSync(`${out}/eng-${c.id}.png`, await flipPng()); frames.push({...c, ...res});
} catch (e) { errors.push(`${c.id}: ${String(e.message).slice(0, 300)}`); } }
writeFileSync(`${out}/raw.json`, JSON.stringify({raw: RAW, frames, cams: CAMS, marks: MARKS, edges: {hero: heroEdge, sister: sisterEdge}, errors}));
await p.close(); rmSync(rel, {force: true}); await browser.close(); server.close?.();
console.log(`world raw: ships ${RAW.ships.length}, hero parts ${RAW.ships.find(s => s.i === RAW.heroI)?.parts.length}, marks ${RAW.marks.length}, cast ${Object.keys(RAW.cast).length}, frames ${frames.length}, errors ${errors.length}`, errors.join(' | '));
process.exit(errors.length ? 1 : 0);
