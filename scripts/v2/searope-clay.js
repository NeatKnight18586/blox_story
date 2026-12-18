// scripts/v2/searope-clay.js — SEA-ROPE CLAY CHECK (farm keyword `clay`, docs/STORYBOARD.md "CLAY CHECK"; 20 shards, needs castprep).
// Every setup of stories/sea-rope/board/layout.json rendered in the REAL engine (the reel's layout path: the real hero ship + the docked sister + the real fleet + the real cast), the FIRST frame only, 270x480,
// the board camera EXACTLY (pos / look / vfov / roll: layClear is NOT called, a camera is never moved) beside its board panel. Reports (blocks nothing): camera inside geometry, an expect box below
// minVisible (ID buffer), an actor's centre off by > 0.05, luma < 0.38. Placement: board -> hull frame by the reel's ONE anchor (engine/sealayout.js = world.json frame.toWorld), then each actor is SNAPPED to the real
// deck / castle top under its mark by a downward raycast (the y change is logged, > 0.5 stud flagged).
//   node scripts/v2/searope-clay.js --out renders/clay [--w 270 --h 480] --shard i/N [--sync] [--walk] [--scout]
// CLAY 7 (opt-in flags, none changes a default run): --sync renders each setup at its SYNC moment (the stressed CAPS word's time, seaReel.shots[k].wordT from cues.json, with the reel's own cuts: the pose / action / punch-in at that time) instead of frame 0;
// --walk exports the engine's own walk raster (parts/seastage.js frame, engine fixture walk() + col()) of the hero ship, Minnow's ship and the 4 nearest fleet ships on a 1-stud BOARD grid (floor height, open sky = nothing within 7 studs above, rail edges) -> <out>/walk-raw.json (shard 0);
// --scout renders the location scout: the hero on 16 different open-sky floor spots of those 6 ships, a low wide (vFOV 72, camera 6 studs away, 2 up, facing him), dusk -> <out>/S01..S16.png (shard k renders spot k). Night (DKN): ONE lantern multiplier x1.5 + the character rig x1.5, no luma chase (luma + white-burn are reported).
// CLAY CHECK 2 (board v2.1): the story pieces the board names are IN FRAME at the board's own numbers (stories/sea-rope/board/extra2.py): the kraken arm / eye at their board spots (opt-in kraken.js place() eyeAt / reach), the hook rope, net + baby, washing line + pot,
// knots in hands, the sister's ship sailing out, a fog wall, the lanterns as practical PointLights at night, the held poses from the existing acting library (sit / kneel / lean / handUp ...). Nothing is moved to match.
// Writes <out>/C<NN>.png + <out>/clay-<i>.json {setups: {n: {...}}, errors}. Join: scripts/v2/searope-clay-join.py.
// The page library (R6 acting, actors, camera helpers, the layout camera mode) is the REEL's: its PAGE function is extracted from scripts/v2/searope-reel.js at run time (one code path, no copy).
import {writeFileSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {decodePng} from './png.js';
import {layoutSpec, VERB2, HELD} from '../../engine/sealayout.js';
import {actingOf} from '../../engine/seapresets.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const SYNC = A.includes('--sync'), WALK = A.includes('--walk'), SCOUT = A.includes('--scout'), NSWEEP = A.includes('--night-sweep');   // --night-sweep: the night proof setups (16 20 34 39) re-lit at a grid of (lantern k, rig k) -> R.sweep (luma + head / body white burn per face) + N<setup>-<i>.png, to PICK the multiplier from numbers
const out = arg('out', 'renders/clay'), W = +arg('w', 270), H = +arg('h', 480), [si, sn] = arg('shard', '0/1').split('/').map(Number), FPS = 60;
const LAY = JSON.parse(readFileSync('stories/sea-rope/board/layout.json', 'utf8')).shots, EP = JSON.parse(readFileSync('stories/sea-rope/episode.json', 'utf8')), SETS = JSON.parse(readFileSync('stories/sea-rope/sets.json', 'utf8'));
const WORLD = JSON.parse(readFileSync('stories/sea-rope/board/world.json', 'utf8')), BASE = SETS.sets[0], LIGHT = SETS.light;
const {seaFlights, shots: _s, seaReel, seaCast, seaStages, ...world} = EP; void seaFlights; void _s; void seaCast; void seaStages;
const mine = LAY.filter((L, k) => k % sn === si), OLD = {tentacle: {on: 'r1', f: .7, t0: .1, wraps: 1.5, dur: 1.2}};
// the setup's first frame = the start of its reel shot (episode.json seaReel.shots[n-1].t0); the clay frame is the cut's frame 0
const T0 = Object.fromEntries(LAY.map((L, k) => [L.shot, seaReel.shots[k]?.t0 ?? 0]));
// --sync: the SYNC moment of a setup = its stressed CAPS word (seaReel.shots[k].wordT, from cues.json) and the reel's own cuts (move / punch-in) frame-exact, the same f0 / f1 rule as scripts/v2/searope-reel.js
const SH = Object.fromEntries(LAY.map((L, k) => { const s = seaReel.shots[k], nx = seaReel.shots[k + 1], f0 = Math.round((s?.t0 ?? 0) * FPS), f1 = nx ? Math.round(nx.t0 * FPS) : Math.round(EP.end * FPS);
  const cuts = (s?.cuts ?? []).map(c => ({...c, f0: Math.max(f0, Math.round(c.t0 * FPS)), f1: Math.min(f1, Math.round(c.t1 * FPS))})); if (cuts.length) { cuts[0].f0 = f0; cuts[cuts.length - 1].f1 = f1; for (let q = 1; q < cuts.length; q++) cuts[q].f0 = cuts[q - 1].f1; }
  return [L.shot, {f0, f1, t1: f1 / FPS, wordT: s?.wordT ?? s?.t0 ?? 0, words: s?.words ?? [], cuts}]; }));
const TF = Object.fromEntries(LAY.map(L => [L.shot, SYNC ? SH[L.shot].wordT : T0[L.shot]]));
const wordFn = n => tok => { const q = String(tok).toLowerCase().replace(/[^a-z']/g, ''); return SH[n].words.find(w => String(w.word).toLowerCase().replace(/[^a-z']/g, '') === q)?.t ?? null; };
const LIGHTOF = {DK: 'dusk', DKN: 'night', DKM: 'morning', DKD: 'morning', UW: 'dusk'}, SIZEOF = {ESTABLISH: 'wide', WIDE: 'wide', MEDIUM: 'medium', CLOSE: 'close', INSERT: 'insert'};
const CH = [30, -2.3, 5.9], CS = [29, 7.8, 1.0];   // the rope: our forecastle rail cleat -> her rail cleat in sealine's [a = board x, b = board z, y] (board README: CH (30, 5.9, -2.3) -> CS (29, 1.0, 7.8))
// the kraken is staged per setup in WORLD coordinates (page: Q.kstage -> SEA.krakenAt, opt-in kraken.js place() eyeAt / reach): the spec starts with none
const krakenAt = [];
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), res = {setups: {}, gates: {assets: []}}, errors = [];
const statsOf = b => { const im = decodePng(b); let s = 0, s2 = 0; const n = im.w * im.h; for (let k = 0; k < n; k++) { const y = (.299 * im.rgb[k * 3] + .587 * im.rgb[k * 3 + 1] + .114 * im.rgb[k * 3 + 2]) / 255; s += y; s2 += y * y; } const m = s / n; return {luma: +m.toFixed(4), std: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(4)}; };
const pixDiff = (a, b) => { const A1 = decodePng(a), B1 = decodePng(b); let n = 0; const N = A1.w * A1.h; for (let k = 0; k < N; k++) if (Math.abs(A1.rgb[k * 3] - B1.rgb[k * 3]) + Math.abs(A1.rgb[k * 3 + 1] - B1.rgb[k * 3 + 1]) + Math.abs(A1.rgb[k * 3 + 2] - B1.rgb[k * 3 + 2]) > 24) n++; return {px: n, frac: +(n / N).toFixed(5)}; };
const markCount = b => { const im = decodePng(b); let mg = 0, cy = 0; for (let k = 0; k < im.w * im.h; k++) { const r = im.rgb[k * 3], g = im.rgb[k * 3 + 1], bl = im.rgb[k * 3 + 2]; if (r > 200 && bl > 200 && g < 90) mg++; else if (g > 200 && bl > 200 && r < 90) cy++; } return {depthTested: mg, always: cy}; };   // magenta = a marker that must pass the depth test (not behind water / hulls); cyan = always on top (only the frustum decides)
const boxStats = (b, box) => { const im = decodePng(b), reg = (x0f, y0f, wf, hf) => { const x0 = Math.max(0, Math.floor(x0f * im.w)), x1 = Math.min(im.w, Math.ceil((x0f + wf) * im.w)), y0 = Math.max(0, Math.floor(y0f * im.h)), y1 = Math.min(im.h, Math.ceil((y0f + hf) * im.h)); let n = 0, burn = 0, s2 = 0, hi = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = (y * im.w + x) * 3, r = im.rgb[k], g = im.rgb[k + 1], bl = im.rgb[k + 2], l = (.299 * r + .587 * g + .114 * bl) / 255; n++; s2 += l; if (Math.min(r, g, bl) >= 235) burn++; if (l > .85) hi++; }
    return n ? {px: n, luma: +(s2 / n).toFixed(3), burn: +(burn / n).toFixed(4), bright: +(hi / n).toFixed(4)} : null; };
  const body = reg(...box), head = reg(box[0], box[1], box[2], box[3] * .24); return body ? {...body, head} : null; };   // burn = share of the box with every channel >= 235 (white), bright = share with luma > .85; head = the same for the top 24 % of the actor's box (hat + face)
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
  // board -> world (the ONE anchor: hull frame X = side (B/2 + z), Y = deckY + y, Z = zA + x, then the hero group's matrix), the kraken staging (eye / arms at the board's numbers), the practical lanterns, the sister's ship sailing out, a fog wall
  const W = p => { const G = S.stage.last(); G.S.group.updateMatrixWorld(true); return G.S.group.localToWorld(new T3.Vector3(G.X(p[2]), G.F + p[1], G.Z(p[0]))).toArray(); }, WATER = -17.23;
  Q.bw = W;
  Q.kstage = d => { if (!d) { S.krakenAt = []; return null; } const G = S.stage.last(), cw = G.S.group.localToWorld(new T3.Vector3(...Q.layCam[0].p)).toArray(), wl = W([0, WATER, 0])[1], out = {};
    if (d.reach) out.reach = d.reach.map(r => { const a = W([r.at[0], WATER, r.at[1]]), tp = W(r.tip); return {at: [a[0], a[2]], tip: tp, vis: r.vis, wl: r.wlY != null ? W([0, r.wlY, 0])[1] : wl}; });   // r.wlY: a deeper 'water' for the arm's own FK (an arm that stays below the real surface)
    if (d.eyeAt) { const e = d.eyeAt, a = W([e.at[0], e.y ?? WATER, e.at[1]]); out.eyeAt = {at: [a[0], a[2]], y: e.y != null ? a[1] : undefined, scale: e.scale, face: e.face === 'cam' ? cw : Array.isArray(e.face) ? W(e.face) : e.face, open: e.open}; }
    // the real WORLD positions it is placed at (logged, marked in the frame by Q.mark): eye centre, arm base + tip(s)
    const marks = []; if (out.eyeAt) marks.push({n: 'eye', p: [out.eyeAt.at[0], out.eyeAt.y ?? wl, out.eyeAt.at[1]], r: 7.5 * (out.eyeAt.scale ?? 1)});
    (out.reach ?? []).forEach((r, k) => { marks.push({n: 'arm' + k + ' base', p: [r.at[0], r.wl ?? wl, r.at[1]]}); marks.push({n: 'arm' + k + ' tip', p: r.tip}); });
    S.krakenAt = [{t0: d.t0, t1: d.t1 ?? d.t0 + 1, stage: out}]; return {wl, out, marks}; };
  // KRAKEN DIAGNOSTICS (clay 7): where every kraken mesh really is vs the camera frustum, and whether a marker at the placed point is in view
  Q.kprobe = () => { const K = S.FX.kraken, cam = C.camera; cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); const inv = cam.matrixWorldInverse, fr = new T3.Frustum().setFromProjectionMatrix(new T3.Matrix4().multiplyMatrices(cam.projectionMatrix, inv));
    const chain = o => { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; }, out = {cam: {pos: cam.getWorldPosition(new T3.Vector3()).toArray().map(v => +v.toFixed(1)), dir: cam.getWorldDirection(new T3.Vector3()).toArray().map(v => +v.toFixed(2)), fov: cam.fov, aspect: +cam.aspect.toFixed(3)}, objs: []};
    const grp = K?.group; if (!grp) { out.noGroup = true; return out; } out.inScene = (() => { for (let p = grp; p; p = p.parent) if (p === C.scene) return true; return false; })();
    const ndc = v => { const q = v.clone().applyMatrix4(inv); if (q.z > -.05) return null; const r = q.applyMatrix4(cam.projectionMatrix); return [r.x, r.y]; };
    grp.traverse(o => { if (!(o.isMesh || o.isInstancedMesh)) return; const b = new T3.Box3().setFromObject(o, true); if (b.isEmpty()) { out.objs.push({name: o.name || o.type, visible: chain(o), empty: true}); return; }
      const cs = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) cs.push(ndc(new T3.Vector3(x, y, z)));
      const ok = cs.filter(Boolean), r = ok.length ? {x: [Math.min(...ok.map(q => q[0])), Math.max(...ok.map(q => q[0]))].map(v => +v.toFixed(2)), y: [Math.min(...ok.map(q => q[1])), Math.max(...ok.map(q => q[1]))].map(v => +v.toFixed(2))} : null;
      out.objs.push({name: o.name || o.type, visible: chain(o), box: [b.min, b.max].map(v => v.toArray().map(q => +q.toFixed(1))), inFrustum: fr.intersectsBox(b), behind: cs.length - ok.length, ndc: r, dist: +b.getCenter(new T3.Vector3()).distanceTo(cam.position).toFixed(1)}); });
    return out; };
  Q.markers = []; Q.unmark = () => { for (const m of Q.markers) { C.scene.remove(m); m.geometry.dispose(); } Q.markers = []; };
  Q.mark = pts => { Q.unmark(); for (const q of pts) for (const [col, dt] of [[new T3.Color(6, 0, 6), true], [new T3.Color(0, 6, 6), false]]) { const m = new T3.Mesh(new T3.SphereGeometry(q.r ?? 1.6, 10, 8), new T3.MeshBasicMaterial({color: col, toneMapped: false, depthTest: dt, fog: false})); m.position.set(...q.p); m.frustumCulled = false; m.renderOrder = 999; m.name = 'kmark'; C.scene.add(m); Q.markers.push(m); } return Q.markers.length; };
  Q.tentMesh = () => { let t = null; C.scene.traverse(o => { if (o.name === 'sea-tentacle') t = o; }); return t; };
  Q.force = () => { let n = 0; const g = S.FX.kraken?.group; if (!g) return 0; for (let p = g; p; p = p.parent) p.visible = true; g.traverse(o => { o.frustumCulled = false; n++; }); return n; };
  // the board's lanterns (extra2.py lanternsFC: 3 on our forecastle rail, 2 on hers) as practical key lights: a warm PointLight (the fleet's own lamp recipe: #ffb766, distance 48, decay 2) + an emissive core; always 5 lights (intensity 0 off) so no shader changes between setups
  const LAMPS = [[26, -2.4, 7.18], [33, -2.4, 7.18], [40, -2.4, 7.18], [24, 8.0, -1.1], [31, 8.0, -1.1]];
  Q.lamps = LAMPS.map(() => { const l = new T3.PointLight('#ffb766', 0, 48, 2); C.scene.add(l); const m = new T3.Mesh(new T3.SphereGeometry(.38, 12, 8), new T3.MeshBasicMaterial({color: new T3.Color(3.2, 1.9, .8), toneMapped: false})); m.frustumCulled = false; m.visible = false; C.scene.add(m); return {l, m}; });
  Q.lampsOn = (on, k = 1) => { if (!on) { Q.lamps.forEach(({l, m}) => { l.intensity = 0; m.visible = false; }); return false; } LAMPS.forEach((q, i) => { const w = W([q[0], q[2], q[1]]), {l, m} = Q.lamps[i]; l.position.set(...w); m.position.set(...w); m.visible = !!on; l.intensity = on ? 520 * k : 0; }); return on; };
  Q.nbAway = (xz, add) => { const nb = C.nb; if (!nb) return null; if (!nb.__home) nb.__home = {at: nb.at.slice(), yaw: nb.yaw}; if (!xz) { nb.at = nb.__home.at.slice(); nb.yaw = nb.__home.yaw; return {home: true}; } const w = W([xz[0], 0, xz[1]]); nb.at = [w[0], w[2]]; nb.yaw = nb.__home.yaw + (add ?? 0); return {at: nb.at.map(v => +v.toFixed(1)), yaw: nb.yaw}; };
  Q.fog = null; { const so = Q.stepOf; Q.stepOf = (n, l) => { so(n, l); if (Q.fog && S.viewOverride?.cam) S.viewOverride.cam.fog = Q.fog; }; }   // opt-in cam.fog (SEA.stageCam -> useLight fog override): the fog wall on the horizon
  Q.swirl = s => { const OC = C.OC; if (!OC.__orig) { OC.__orig = OC.setSwirl; OC.setSwirl = v => OC.__orig.call(OC, v === null && OC.__swirl ? OC.__swirl : v); } OC.__swirl = s; };
  return true; };

// ---- WALK MAP (clay 7): the engine's own walk raster (fixture walk(): the first flat hit from the top with 6 studs of headroom whose 4 neighbours 1.2 studs away are flat; the grounding enterLayout / the clay snap use) of the hero ship, Minnow's ship and the
// 4 fleet ships nearest to them, sampled on a 1-stud grid in BOARD coordinates (x = along the keel toward the bow, z = across the gap, y up from the hero deck): floor y, open sky (col(): no hit within 7 studs above the floor), rail edges (walkable next to not walkable)
const WALKPAGE = async ([t, nNear]) => {
  const S = window.__episode.sea, C = S.FX.core, T3 = await import('three'), L = await import('/engine/sealayout.js');
  if (!C.col || !C.walk) throw Error('walk map: FX.core.col / walk missing');
  const E = await S.stage.enterLayout(t, []), F = E.F; C.scene.updateMatrixWorld(true);
  const hero = C.hero, nb = C.nb, V = (...a) => new T3.Vector3(...a), mid = hero.group.position.clone().add(nb.group.position).multiplyScalar(.5);
  const others = C.ships.filter(s => s !== hero && s !== nb).sort((a, b) => a.group.position.distanceTo(mid) - b.group.position.distanceTo(mid)).slice(0, nNear);
  const list = [[hero, 'hero'], [nb, 'minnow'], ...others.map((s, k) => [s, 'fleet' + (k + 1)])];
  const toW = (x, z) => { const h = L.toHull(F, [x, 0, z]); return hero.group.localToWorld(V(h[0], F.deckY, h[2])); };
  const toB = w => { const h = hero.group.worldToLocal(w.clone()); return [F.bowSign * (h.z - F.zA), h.y - F.deckY, F.side * h.x - F.B / 2]; };
  const ships = [], cells = [];
  for (const [sh, role] of list) { sh.group.updateMatrixWorld(true);
    const d = sh.md.dims, hl = d.overallL / 2 + 2, hb = d.overallB / 2 + 2; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [a, b] of [[-hb, -hl], [hb, -hl], [hb, hl], [-hb, hl]]) { const bb = toB(sh.group.localToWorld(V(a, 0, b))); x0 = Math.min(x0, bb[0]); x1 = Math.max(x1, bb[0]); z0 = Math.min(z0, bb[2]); z1 = Math.max(z1, bb[2]); }
    x0 = Math.floor(x0); z0 = Math.floor(z0); const W = Math.ceil(x1) - x0, H = Math.ceil(z1) - z0, Y = new Array(W * H).fill(null), SK = new Uint8Array(W * H), LX = new Float32Array(W * H), LZ = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const l = sh.group.worldToLocal(toW(x0 + i + .5, z0 + j + .5)); if (Math.abs(l.x) > hb || Math.abs(l.z) > hl) continue;
      const g = C.walk(sh.md, l.x, l.z); if (!g) continue; const hits = C.col(sh.md, l.x, l.z), k = j * W + i; SK[k] = hits.some(h => h.y > g.y + .05 && h.y < g.y + 7) ? 0 : 1; Y[k] = +toB(sh.group.localToWorld(V(l.x, g.y, l.z)))[1].toFixed(2); LX[k] = l.x; LZ[k] = l.z; }
    const EDGE = new Uint8Array(W * H), at = (i, j) => (i < 0 || j < 0 || i >= W || j >= H) ? null : Y[j * W + i];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (Y[j * W + i] != null && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(i + a, j + b) == null)) EDGE[j * W + i] = 1;
    const rows = (f) => Array.from({length: H}, (_, j) => Array.from({length: W}, (_, i) => f(j * W + i)).join(''));
    let nW = 0, nO = 0, nE = 0; const cl = []; for (let k = 0; k < W * H; k++) if (Y[k] != null) { nW++; if (SK[k]) nO++; if (EDGE[k]) nE++; cl.push([x0 + (k % W) + .5, z0 + Math.floor(k / W) + .5, Y[k], +LX[k].toFixed(2), +LZ[k].toFixed(2), SK[k], EDGE[k]]); }
    ships.push({role, i: sh.i, model: sh.model, at: sh.at, yawDeg: sh.yaw, overall: [+d.overallL.toFixed(1), +d.overallB.toFixed(1)], deckBoardY: +toB(sh.group.localToWorld(V(0, sh.md.deckY, 0)))[1].toFixed(2), x0, z0, w: W, h: H,
      floor: Array.from({length: H}, (_, j) => Y.slice(j * W, j * W + W)), sky: rows(k => Y[k] == null ? '.' : SK[k] ? 'o' : 'x'), edge: rows(k => EDGE[k] ? 'e' : '.'), walkable: nW, openSky: nO, edges: nE}); cells.push(cl); }
  return {frame: {side: F.side, B: F.B, zA: F.zA, bowSign: F.bowSign, deckY: F.deckY, flip: F.flip}, grid: 1, units: 'studs; board x = along the keel toward the bow, z = across the gap toward Minnow, y = up from the hero deck top (md.deckY)', ships, cells}; };
// the 16 scout spots (deterministic from the walk map): [ship role, kind]; the pick = the open-sky cell with the most clearance in that kind's region (>= 1.5 studs of open floor around, else the best there is)
const SPOTS = [['hero', 'bow'], ['hero', 'stern'], ['hero', 'waist'], ['hero', 'forecastle top'], ['hero', 'aft castle top'], ['hero', 'bowsprit'], ['hero', 'gap canyon'], ['hero', 'lowest floor'],
  ['minnow', 'bow'], ['minnow', 'waist'], ['minnow', 'castle top'], ['fleet1', 'waist'], ['fleet2', 'bow'], ['fleet3', 'stern'], ['fleet4', 'castle top'], ['fleet1', 'lowest floor']];
const pickSpots = wk => { const chosen = [], out = [];
  wk.ships.forEach((sh, si2) => { const idx = new Map(); wk.cells[si2].forEach(c => idx.set(Math.floor(c[0]) + ',' + Math.floor(c[1]), c)); sh._idx = idx; sh._open = wk.cells[si2].filter(c => c[5]); });
  const clr = (sh, c) => { let r = 0; for (; r < 6; r++) { for (let a = -r - 1; a <= r + 1; a++) for (let b = -r - 1; b <= r + 1; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r + 1) continue; const q = sh._idx.get((Math.floor(c[0]) + a) + ',' + (Math.floor(c[1]) + b)); if (!q || !q[5] || Math.abs(q[2] - c[2]) > .6) return r; } } return r; };
  for (const [role, kind] of SPOTS) { const si2 = wk.ships.findIndex(q => q.role === role), sh = wk.ships[si2]; if (!sh) { out.push({role, kind, missing: 'no such ship'}); continue; }
    const rel = c => c[2] - sh.deckBoardY, open = sh._open.map(c => ({c, clr: clr(sh, c)})), main = o => Math.abs(rel(o.c)) <= 1.5, high = o => rel(o.c) >= 2.5;
    const rules = {bow: [o => main(o) && o.c[4] > 0, o => o.c[4]], stern: [o => main(o) && o.c[4] < 0, o => -o.c[4]], waist: [o => main(o), o => -Math.abs(o.c[4]) * 2 - Math.abs(o.c[3])],
      'forecastle top': [o => high(o) && o.c[4] > 0, o => o.clr * 10 + o.c[4] * .01], 'aft castle top': [o => high(o) && o.c[4] < 0, o => o.clr * 10 - o.c[4] * .01], 'castle top': [o => high(o), o => o.clr * 10 + rel(o.c) * .1],
      bowsprit: [o => true, o => o.c[4] * 10 - Math.abs(o.c[3])], 'gap canyon': [o => main(o), o => o.c[1] * 10 - Math.abs(o.c[4]) * .1], 'lowest floor': [o => true, o => -o.c[2] * 10 + o.clr * .01]};
    const [pred, score] = rules[kind]; const far = o => chosen.every(q => q.role !== role || Math.hypot(q.c[0] - o.c[0], q.c[1] - o.c[1]) >= 4);
    const cand = open.filter(o => pred(o) && far(o) && (kind === 'bowsprit' || kind === 'lowest floor' || kind === 'gap canyon' ? o.clr >= 1 : o.clr >= 1.5)); let pool = cand, fb = null;
    if (!pool.length) { pool = open.filter(o => pred(o) && far(o)); fb = 'clearance < 1.5'; } if (!pool.length) { pool = open.filter(o => far(o)); fb = 'no cell of this kind: the ship\'s best open cell'; }
    if (!pool.length) { out.push({role, kind, missing: 'no open-sky floor on this ship'}); continue; }
    pool.sort((a, b) => score(b) - score(a) || a.c[0] - b.c[0] || a.c[1] - b.c[1]); const o = pool[0]; chosen.push({role, c: o.c}); out.push({role, ship: sh.i, model: sh.model, kind, x: o.c[0], z: o.c[1], y: o.c[2], rel: +rel(o.c).toFixed(2), clr: o.clr, lx: o.c[3], lz: o.c[4], fallback: fb}); }
  return out; };
const ACTORS = ['HERO', 'SISTER', 'KNOTMASTER', 'CREW01', 'TODDLER', 'KID01', 'KID02', 'KID03'], KIDS = ACTORS.slice(4);
const LUMA_FLOOR = .38, LUMA_AIM = .41, TRIM_MAX = Math.SQRT2, LP = {bloomK: 1.6, rigMax: 2.2, keyCol: {dusk: [1.0, 0.82, 0.55], night: [1.0, 0.74, 0.45]}, fillCol: {night: 1.25}};
const T = Date.now(), WATER = -17.23, LAMP_K = +arg('lamp-k', 1.5), NIGHT_RIG = +arg('rig-k', 1.5);   // the one night lantern multiplier (owner 2026-12-18: x1.5, x3 burnt the faces white) and the same factor on the character rig   // the board's water level
let todo = mine;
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
  // ---- walk map + location scout (opt-in --walk / --scout): the raster of the 6 ships, the 16 spots, one scout frame per shard (spot k = shard k)
  if (WALK || SCOUT) { const wk = await p.evaluate(WALKPAGE, [BASE.t, 4]), plan = pickSpots(wk); res.walk = {frame: wk.frame, ships: wk.ships.map(q => ({role: q.role, i: q.i, model: q.model, walkable: q.walkable, openSky: q.openSky, edges: q.edges, deckBoardY: q.deckBoardY})), spots: plan};
    if (WALK && si === 0) writeFileSync(`${out}/walk-raw.json`, JSON.stringify({frame: wk.frame, grid: wk.grid, units: wk.units, ships: wk.ships.map(({_idx, _open, ...q}) => q), spots: plan}));
    if (SCOUT) { const sc = []; for (let k = 0; k < plan.length; k++) { if (k % sn !== si) continue; const sp0 = plan[k]; if (sp0.missing) { errors.push(`scout ${k + 1} (${sp0.role} ${sp0.kind}): ${sp0.missing}`); continue; }
        const cs = wk.cells[wk.ships.findIndex(q => q.role === sp0.role)], cx = cs.reduce((a, c) => a + c[0], 0) / cs.length, cz = cs.reduce((a, c) => a + c[1], 0) / cs.length; let ux = cx - sp0.x, uz = cz - sp0.z; const ln = Math.hypot(ux, uz);
        if (ln < 4 || sp0.kind === 'gap canyon') { ux = 0; uz = 1; } else { ux /= ln; uz /= ln; } const a0 = Math.atan2(ux, uz) * 180 / Math.PI; let pick = null;
        for (const off of [0, 45, -45, 90, -90, 135, -135, 180]) { const a = (a0 + off) * Math.PI / 180, dx = Math.sin(a), dz = Math.cos(a), cam = [sp0.x + 6 * dx, sp0.y + 2, sp0.z + 6 * dz], w = await p.evaluate(b => window.__A.bw(b), cam), cl = await p.evaluate(p0 => window.__episode.sea.stage.clearAt(p0), w).catch(() => null);
          if (!pick || (cl ?? -1) > pick.cl) pick = {cam, dx, dz, cl: cl ?? -1, off}; if ((cl ?? -1) >= 1.2) break; }
        const id = 101 + k; T0[id] = 0; TF[id] = 0;
        sc.push({shot: id, scout: {k, ...sp0, camBoard: pick.cam.map(v => +v.toFixed(2)), camClear: pick.cl, camOff: pick.off}, vo: '', size: 'WIDE', scene: 'DK', opts: {}, props: [], move: 'static', cuts: '', ncuts: 1, note: 'location scout',
          cast: [{who: 'hero', pos: [sp0.x, sp0.y, sp0.z], yaw: Math.round(Math.atan2(pick.dx, pick.dz) * 180 / Math.PI), scale: 1, pose: 'stand', face: 'open'}],
          camera: {pos: pick.cam.map(v => +v.toFixed(2)), look: [sp0.x, +(sp0.y + 3).toFixed(2), sp0.z], vfov: 72, roll: 0}, expect: []}); }
      todo = [...mine, ...sc]; } }
  // ---- one setup after the other
  for (const L of todo) { const n0 = L.shot, R = {shot: n0, scene: L.scene, size: L.size, vo: L.vo, light: LIGHTOF[L.scene] ?? 'dusk', flags: [], props: {drawn: [], notDrawn: []}, ...(L.scout ? {scout: L.scout} : {})}; res.setups[n0] = R;
    try {
      const light = R.light, nF = SYNC && SH[n0] ? Math.min(SH[n0].f1 - 1, Math.max(SH[n0].f0, Math.round(TF[n0] * FPS))) : Math.round(T0[n0] * FPS), tF = nF / FPS, o = L.opts ?? {}, sp = layoutSpec(L, SYNC && SH[n0] ? {t0: T0[n0], t1: SH[n0].t1} : {t0: T0[n0], t1: T0[n0] + 1}, SYNC && SH[n0] ? wordFn(n0) : () => null, OLD), ids = sp.cast.map(c => c.id).filter(Boolean);
      // ---- extras: the board rope (CH -> CS of the docked world), no rope when noRope; then every story piece the board names, at the board's own numbers (extra2.py; sealine coordinates [a = board x, b = board z, y])
      const exs = {...sp.extras}; if (exs.ropes) { exs.ropes = exs.ropes.map(r => r.id === 'r1' ? {...r, from: CH, to: CS, states: [[0, (o.sag ?? .6) >= .5 ? 'slack' : 'taut', {}]]} : r); if (o.noRope) exs.ropes = exs.ropes.filter(r => r.id !== 'r1'); if (!exs.ropes.length) delete exs.ropes; }
      const PR = L.props ?? [], has = q => PR.includes(q), idOf = w => sp.cast.find(c => c.who === w)?.id ?? null, drawn = R.props.drawn, notDrawn = R.props.notDrawn;
      delete exs.nets; delete exs.soup; delete exs.tentacle; exs.ropes = (exs.ropes ?? []).filter(r => !['r2', 'r3'].includes(r.id));
      const NOCL = {cleats: false, nbCleatMoves: false, states: [[0, 'taut', {}]]};
      let kstage = null; const knots = [], kn = (w, state, extra = {}) => { const id = idOf(w); if (id) knots.push({actor: id, kind: 'reef', state, side: 'both', scale: .36, seed: 2, ...extra}); return !!id; };
      if (has('wedding')) { exs.ropes.push({id: 'r2', from: [25, -2.3, 5.9], to: [25, 7.8, 1.0], r: .3, states: [[0, 'taut', {}]], ...(idOf('crew') ? {holdA: {actor: idOf('crew'), side: 'right'}} : {}), ...(idOf('mom') ? {holdB: {actor: idOf('mom'), side: 'left'}} : {})}); drawn.push('wedding (white rope, board numbers)'); }
      if (has('loose')) { exs.ropes.push({id: 'r3', from: [44, -2.3, 5.9], to: [45, 2, -17.23], r: .3, states: [[0, 'slack', {}]]}); drawn.push('loose (rope end down the hull, board numbers)'); }
      // 1 hookArm: the existing arm rises from board (76, -17, 54), its tip on (70, 34, 50), ONE rope from (58, 1.5, 28) over the tip to (90, 2.4, 66) (board x, y, z)
      if (has('hookArm')) { kstage = {reach: [{at: [76, 54], tip: [70, 34, 50]}]}; exs.ropes.push({id: 'hA', from: [58, 28, 1.5], to: [70, 50, 34], r: 1.1, ...NOCL}, {id: 'hB', from: [70, 50, 34], to: [90, 66, 2.4], r: 1.1, ...NOCL}); drawn.push('hookArm (the real kraken arm from (76,-17,54) to its tip (70,34,50) holding one rope)'); }
      // 23 eyeGap (owner): the existing eye at FULL size or bigger (x1.25, r ~9.4 vs the 8-stud gap), centre (29.5, -20, 2.7), looking up at the camera: the iris fills the gap edge to edge, both hulls cut it off
      if (has('eyeGap')) { kstage = {eyeAt: {at: [29.5, 2.7], y: -20, scale: 1.25, face: 'cam'}}; drawn.push('eyeGap (the real kraken eye FULL SIZE x1.25 centred under the gap at (29.5,-20,2.7), looking up: the gap shows a slice, both hulls cut it off)'); }
      // 24 UW establish: the eye + 2 arms below both hulls
      if (L.shot === 24) { kstage = {eyeAt: {at: [29.5, 2.7], y: -45, scale: 2.4, face: 'cam'}, reach: [{at: [-8, -70], tip: [6, -36, -10], wlY: -80}, {at: [-4, 80], tip: [14, -36, 18], wlY: -80}]}; drawn.push('kraken (UW): the real eye + 2 arms below the hero hull and Minnow\'s'); }
      // 25 / 29: a slim arm from the gap water to the rope / to her cleat (the sealine rope tentacle at the board's base point; t0 -3: already curled at the first frame)
      if (has('tentRope')) { exs.tentacle = {on: 'r1', f: .5, t0: -3, wraps: 2, dur: 1.6, r: 1.5, base: [30.5, 3.7, WATER]}; drawn.push('tentRope (a slim arm from the gap water curling round the rope)'); }
      if (has('tentPull')) { exs.tentacle = {on: 'r1', f: .93, t0: -3, wraps: 1.2, dur: 1.6, r: 1.6, base: [30.5, 5.7, WATER]}; drawn.push('tentPull (a slim arm from the gap water to her cleat)'); }
      // 5 net + baby (her fore deck y -3.5; the net kit has the sleeping baby), 7 washing line + soup pot (foremast to her ship, sloped)
      if (has('net') || has('baby')) { exs.nets = [{A: {a: 22.5, b: 22}, B: {a: 28.5, b: 22}, h: 2.1, y0: -3.5}]; drawn.push('net + baby (the seaprops babyNet between two posts at (22.5..28.5, 22), her deck)'); }
      if (has('washline')) { exs.soup = {A: {a: 35.8, b: -2.6}, B: {a: 26, b: 9.5}, hA: 16, hB: 11, y0: 0, sag: 1.4, posts: false, run: {t0: 0, t1: 3, from: .44, to: .88}}; drawn.push('washline (the seaprops washing line + soup pot, foremast (35.8,16,-2.6) to her ship (26,11,9.5); the board\'s 3 hung cloths: no preset)'); notDrawn.push('washline cloths (no preset)'); }
      // knots in hands: knotHand = the lumpy knot held up, bestKnot = her perfect knot, classKnots = a lumpy knot in each kneeling kid's lap, knife = the cut knot (the blade has no preset)
      if (has('knotHand')) { if (kn('hero', 'lumpy', {scale: .42})) drawn.push('knotHand (the lumpy knot in the hero\'s hands)'); }
      if (has('bestKnot')) { if (kn('minnow', 'perfect', {scale: .42})) drawn.push('bestKnot (her perfect knot held up)'); }
      if (has('classKnots')) { sp.cast.forEach(c => { if (c.id && c.pose === 'kneel') knots.push({actor: c.id, kind: 'reef', state: 'lumpy', side: 'both', scale: .3, seed: 2, dy: -.15}); }); drawn.push('classKnots (a lumpy knot in each kneeling kid\'s hands)'); }
      if (has('knife')) { if (kn('hero', 'cut', {scale: .4})) { drawn.push('knife (the CUT knot in his hands)'); notDrawn.push('knife blade (no preset)'); } }
      // class blindfolds (face blind) are the layout path's own extra (exs.blind)
      if (knots.length) exs.knots = knots; else delete exs.knots;
      if (!exs.ropes.length) delete exs.ropes;
      const night = R.light === 'night' && !o.whirl, lamps = has('lanternsFC') || night;   // the whirlpool establishers are far from every lantern: no lamp light there
      if (has('lanternsFC') || night) drawn.push('lanterns (the board\'s 5 as practical PointLights + glow cores)');
      const fogWall = has('fogwall'); if (fogWall) drawn.push('fogwall (opt-in cam.fog: a denser horizon fog, near 150 / far 520)');
      const away = has('sisterAway'); if (away) drawn.push('sisterAway (her real ship moved out toward board (60, 0, 260), turned 25 deg)');
      if (o.whirl) drawn.push(`whirlpool (the fixture's F11 funnel, board whirl ${o.whirl} not mapped)`);
      for (const q of PR) if (!['hookArm', 'eyeGap', 'tentRope', 'tentPull', 'wedding', 'loose', 'lanternsFC', 'net', 'baby', 'washline', 'knotHand', 'bestKnot', 'classKnots', 'knife', 'fogwall', 'sisterAway'].includes(q)) notDrawn.push(q + (q === 'drifter' ? ' (a lit ship drifting away: no preset)' : ''));
      // poses: the held poses from the existing acting library (VERB2); acting6 verbs get the key sampled after its settle, animlib clips run as a track; no idle stand-ins (a verb with no clip is REPORTED)
      const acts = {}, tracks = {}, engine = {}, miss = []; sp.cast.forEach(c => { if (!c.id) return; engine[c.id] = 'acting6'; if (c.pose === 'stand') return; const v = VERB2[c.pose];
        if (!v) { miss.push(`${c.who}: ${c.pose} has no mapped verb`); return; } const a = actingOf(v);
        if (a?.src === 'acting6') (acts[c.id] ??= []).push({t: HELD.includes(c.pose) ? -1.4 : -.6, ...a, intensity: 1}); else if (a?.src === 'animlib') { engine[c.id] = 'animlib'; tracks[c.id] = [[0, a.clip]]; (R.clips ??= []).push(a.clip); } else miss.push(`${c.who}: ${c.pose} (${v}) has no clip`); });
      for (const c of R.clips ?? []) if ((res.lib.missing ?? []).includes(c)) miss.push(`clip ${c} is MISSING from the library (the actor would stand)`);
      R.poseNotes = miss; R.cast = sp.cast.map(c => ({who: c.who, id: c.id, pose: c.pose, face: c.face}));
      const sj = {id: 'C' + String(n0).padStart(2, '0'), t0: T0[n0], wordT: TF[n0], hide: ACTORS.filter(id => !ids.includes(id)), here: ids, subjects: ids.slice(0, 1), acts, tracks, engine: Object.fromEntries(ids.map(id => [id, engine[id] ?? 'acting6'])), extras: exs, cam: null,
        layout: sp, cuts: SYNC && SH[n0]?.cuts?.length ? SH[n0].cuts : [{k: 0, id: `C${n0}c1`, f0: nF, f1: nF + 60, punch: 0, move: 'static', amount: 0, ins: null}], fg: null, dof: ({wide: 'two', medium: 'mcu', close: 'close', insert: 'ecu'})[SIZEOF[L.size] ?? 'wide']};
      await p.evaluate(() => { window.__A?.end?.(); window.__A.nbAway(null); window.__A.lampsOn(false); window.__A.kstage(null); window.__A.fog = null; }); await warm('dusk');
      const En = await p.evaluate(([t, cast]) => window.__episode.sea.stage.enterLayout(t, cast).then(r => JSON.parse(JSON.stringify(r))), [BASE.t, sp.cast.filter(q => q.id).map(q => ({id: q.id, pos: q.pos, yaw: q.yaw, face: q.face}))]);
      const LF = En.F, rep = En.rep; if (rep.fails?.length) throw Error('layout: ' + rep.fails.join(' | ').slice(0, 300));
      R.placed = rep.placed; R.snap = await p.evaluate(ids => window.__A.snap(ids), ids);
      R.notes = []; for (const [id, s] of Object.entries(R.snap)) { const who = sp.cast.find(c => c.id === id)?.who, pl = rep.placed[id]; if (pl?.kind === 'floating') R.notes.push(`${who}: no engine ground under the mark (floating on the board y)`); if (pl?.dy) { s.engineDy = pl.dy; if (Math.abs(pl.dy) > .5) R.flags.push(`y changed ${pl.dy > 0 ? '+' : ''}${pl.dy} studs (engine deck): ${who} (${id})`); }
        if (s.dy == null) R.notes.push(`${who}: ${s.note}`); else if (Math.abs(s.dy) > .5) R.flags.push(`y changed ${s.dy > 0 ? '+' : ''}${s.dy} studs (mesh floor): ${who} (${id}) on ${s.on}`); }
      await p.evaluate(() => window.__A.reset()); await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(light)); await p.evaluate(f => { window.__flipX = !!f; }, LF.flip); await p.evaluate(v => window.__episode.sea.stage.setExposure(v), ex);
      await p.evaluate(o => window.__episode.sea.camMod(o), {bloomK: LP.bloomK}); await p.evaluate(s => window.__A.swirl(s), o.whirl ? {at: WORLDSPIRAL, radius: 260, t0: 0, strength: .2} : null);
      const pre = await p.evaluate(([sj, F]) => window.__A.layPre(sj, F), [sj, LF]); const fade = await p.evaluate(poses => window.__episode.sea.stage.layoutDress(poses), pre.poses);   // NO layClear: the board camera is never moved
      const bg = await p.evaluate(([sj, F]) => window.__A.layBegin(sj, F), [sj, LF]); R.fade = {parts: fade.parts, dressing: fade.dressing};
      if (kstage) R.kraken = await p.evaluate(d => window.__A.kstage(d), {...kstage, t0: tF - .5, t1: tF + 1}).catch(e => ({error: String(e.message).slice(0, 200)}));
      if (fogWall) await p.evaluate(() => { window.__A.fog = {near: 150, far: 520}; });
      if (away) R.away = await p.evaluate(() => window.__A.nbAway([60, 260], 25));
      // night (owner): ONE lantern intensity for every DKN setup (LAMP_K, cap x3, no per-setup scaling), plus the approved character rig; the +-0.5 stop trim as before; setups still under 0.38 are REPORTED, not chased
      const lampK = lamps && light === 'night' ? LAMP_K : 0; if (lampK) { await p.evaluate(k2 => window.__A.lampsOn(true, k2), lampK); }
      // exposure trim (+-0.5 stop) + the rig boost on the first frame, the same rule as the reel
      // NIGHT (owner 2026-12-18, x3 burnt the faces white): lanterns x1.5 + the character rig x1.5, NO luma chase (no trim, no rig escalation): faces must read; luma + white-burn are reported, a dark frame is reported, not chased
      const isNight = light === 'night'; let f = 1, rigK = 1;
      if (isNight) { rigK = NIGHT_RIG; await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(light, NIGHT_RIG)); await p.evaluate(v => window.__episode.sea.stage.setExposure(v), ex); }
      else { for (let it = 0; it < 3; it++) { await p.evaluate(([n, l, v]) => { window.__A.stepOf(n, l); window.__episode.sea.stage.setExposure(v); }, [nF, light, ex * f]); await render(nF); const Lm = lumaOf(await shoot()); if (Lm >= LUMA_FLOOR || f >= TRIM_MAX - 1e-6) break; f = Math.min(TRIM_MAX, f * Math.pow(LUMA_AIM / Math.max(.02, Lm), .8)); }
        await p.evaluate(v => window.__episode.sea.stage.setExposure(v), ex * f);
        for (const k of [1, 1.35, 1.75, LP.rigMax]) { rigK = k; await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(light, k)); await p.evaluate(([n, l]) => window.__A.stepOf(n, l), [nF, light]); await render(nF); if (lumaOf(await shoot()) >= LUMA_FLOOR) break; } }
      const clear = await p.evaluate(p0 => window.__episode.sea.stage.clearAt(p0), bg.camWorld).catch(() => null);
      await p.evaluate(([n, l]) => window.__A.stepOf(n, l), [nF, light]); await render(nF); const img = await shoot(); const fname = L.scout ? `S${String(L.scout.k + 1).padStart(2, '0')}` : `C${String(n0).padStart(2, '0')}`; writeFileSync(`${out}/${fname}.png`, img); const st = statsOf(img);
      R.t = +tF.toFixed(3); R.sync = SYNC;
      // ---- KRAKEN DIAGNOSTICS (setups that stage a kraken / the slim tentacle): where it really is vs the frustum, a marker at the placed point, and the pixel diff with the kraken off = visible yes / no; then a ladder of fixes, logged
      if (kstage || exs.tentacle) { const K = R.kdiag = {marks: R.kraken?.marks ?? null, wl: R.kraken?.wl ?? null}; const diffOf = async off => { await off(); await p.evaluate(([n, l]) => window.__A.stepOf(n, l), [nF, light]); await render(nF); const b = await shoot(); return pixDiff(img, b); };
        const frame = async () => { await p.evaluate(([n, l]) => window.__A.stepOf(n, l), [nF, light]); await render(nF); return shoot(); };
        K.probe = await p.evaluate(() => window.__A.kprobe()); K.tent = exs.tentacle ? await p.evaluate(() => { const m = window.__A.tentMesh(); if (!m) return null; return {found: true, visible: (() => { for (let q = m; q; q = q.parent) if (q.visible === false) return false; return true; })(), verts: m.geometry.attributes.position?.count ?? 0}; }) : null;
        const pts = (K.marks ?? []).map(m => ({p: m.p, r: m.r ? Math.min(2.2, m.r * .3) : 1.6}));
        if (exs.tentacle) { const tb = exs.tentacle.base, rp = await p.evaluate(([a, b, c]) => window.__A.bw([a, b, c]), [tb[0], tb[2], tb[1]]); pts.push({p: rp, r: 1.2}); K.tentBase = rp.map(v => +v.toFixed(1)); }
        if (pts.length) { await p.evaluate(P => window.__A.mark(P), pts); const mk = await frame(); await p.evaluate(() => window.__A.unmark()); K.markers = markCount(mk); }
        if (kstage) { K.diff = await diffOf(async () => { await p.evaluate(() => window.__A.kstage(null)); }); await p.evaluate(d => window.__A.kstage(d), {...kstage, t0: tF - .5, t1: tF + 1}); }
        else if (exs.tentacle) { K.diff = await diffOf(async () => { await p.evaluate(() => { window.__A.tentMesh().visible = false; }); }); await p.evaluate(() => { window.__A.tentMesh().visible = true; }); }
        K.visible = K.diff != null && K.diff.frac > .0015; K.tries = [{try: 'as staged', diff: K.diff?.frac ?? null}];
        if (!K.visible && kstage) { const nf = await p.evaluate(() => window.__A.force()); const alt = await diffOf(async () => { await p.evaluate(() => { window.__A.kstage(null); }); }); await p.evaluate(d => window.__A.kstage(d), {...kstage, t0: tF - .5, t1: tF + 1}); await p.evaluate(() => window.__A.force()); K.tries.push({try: 'forced visible + frustumCulled off (' + nf + ' objects)', diff: alt?.frac ?? null}); if (alt && alt.frac > .0015) { K.visible = true; K.fixedBy = 'force'; } }
        R.flags.push(K.visible ? 'kraken visible (diff ' + (K.diff.frac * 100).toFixed(2) + '% of pixels)' : 'KRAKEN NOT VISIBLE (diff ' + ((K.diff?.frac ?? 0) * 100).toFixed(2) + '%; markers ' + JSON.stringify(K.markers) + ')'); }
      // ---- the faces (night proof): white burn + mean luma inside each actor's screen box, on the saved frame
      R.faces = {}; for (const x of L.expect ?? []) { const k2 = sp.cast.findIndex(c => c.who === x.id), id = k2 >= 0 ? sp.cast[k2].id : null; if (!id) continue; const bx = await p.evaluate(id2 => window.__A.boxOf(id2), id).catch(() => null); let box = bx?.box ?? null; if (box && LF.flip) box = [+(1 - box[0] - box[2]).toFixed(4), box[1], box[2], box[3]]; if (box) { R.faces[x.id] = boxStats(img, box); (R.boxes ??= {})[x.id] = box; } }
      if (NSWEEP && isNight && [16, 20, 34, 39].includes(n0)) { R.sweep = []; let i = 0; for (const [lk, rk] of [[1.5, 1.5], [1, 1], [.6, .6], [.4, .4], [.25, .25], [0, 1], [0, .6]]) { await p.evaluate(k2 => window.__A.lampsOn(true, k2), lk); await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(light, rk));
          await p.evaluate(([n, l]) => window.__A.stepOf(n, l), [nF, light]); await render(nF); const b = await shoot(), fc = {}; for (const [w, bx2] of Object.entries(R.boxes ?? {})) fc[w] = boxStats(b, bx2);
          R.sweep.push({lamp: lk, rig: rk, luma: statsOf(b).luma, faces: fc}); writeFileSync(`${out}/N${String(n0).padStart(2, '0')}-${i++}.png`, b); } }
      R.luma = st.luma; R.std = st.std; R.trim = +f.toFixed(3); R.rigK = rigK; R.lampK = lampK; R.clear = clear; R.camera = L.camera; R.flip = LF.flip;
      if (kstage) { R.krakenErr = await p.evaluate(() => window.__episode.sea.krakenErr ?? null); if (R.krakenErr) R.flags.push('kraken staging FAILED: ' + R.krakenErr.slice(0, 160)); }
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
const bad = todo.filter(L => !res.setups[L.shot] || res.setups[L.shot].error);
writeFileSync(`${out}/clay-${si}.json`, JSON.stringify({shard: `${si}/${sn}`, setups: Object.keys(res.setups).map(Number), errors: errors.slice(0, 12), missing: bad.length, sec: +((Date.now() - T) / 1000).toFixed(1), ...res}, null, 1));
console.log(`clay shard ${si}/${sn}: ${todo.length} setups (${todo.length - mine.length} scouts), rendered ${todo.length - bad.length}, errors ${errors.length}`, errors.slice(0, 3).join(' | '));
await browser.close(); server.close?.();
process.exit(bad.length || errors.length ? 1 : 0);
