// scripts/v2/searope-reel.js — SEA-ROPE REEL (farm keyword `reel`, 20 shards): the low-res 60 fps animatic of stories/sea-rope/episode.json (brief2spec REEL mode: spec.seaReel.shots).
// Every shot is a PRESET (engine/seapresets.js): a DECK shot = the golden deck camera (DS-Ad / DS-A2d / DS-B / DS-C / DS-E2, composed from the subject's own eyes by engine/shotkit.js setupCamera, the dressed
// deck set, the real cast on their marks, animlib clips from the shot's verbs, ONE episode exposure); a SPECTACLE shot = an approved fleet / kraken / dive / whirlpool camera (stills are rendered once and held, clips play).
// Same render path as scripts/v2/anim-set.js (deck) and scripts/v2/searope-match.js (views); every pose is a pure function of t (shard seams are re-rendered and compared by the join).
//   node scripts/v2/searope-reel.js --out renders/rl [--w 540 --h 960] --shard i/N [--seams]
// Writes <out>/F<frame 5 digits>.png (every frame of the shard's range; held stills are copies) + <out>/rl-<i>.json {frames, shots, gates, cast, lib, errors}. Join: scripts/v2/searope-reel-join.py.
// HARD gates (block): black / empty frame · missing asset or clip (named by id) · camera inside geometry (clearance < 0.3 studs) · detached limbs (joint gap > 0.01 studs). Everything else is REPORTED.
import {writeFileSync, mkdirSync, readFileSync, rmSync, copyFileSync} from 'node:fs';
import {launch} from './browser.js';
import {startServer} from './server.js';
import {decodePng} from './png.js';
import {sizeFactor, ease} from '../../engine/camrecipe.js';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out', 'renders/rl'), W = +arg('w', 540), H = +arg('h', 960), [si, sn] = arg('shard', '0/1').split('/').map(Number);
const EP = JSON.parse(readFileSync('stories/sea-rope/episode.json', 'utf8')), SETS = JSON.parse(readFileSync('stories/sea-rope/sets.json', 'utf8')), BASE = SETS.sets[0], LIGHT = SETS.light;
const {seaFlights, shots: _s, seaReel, seaCast, seaStages, ...world} = EP; void seaFlights; void _s; void seaCast; void seaStages;
const FPS = 60, TOTAL = Math.round(EP.end * FPS), SHOTS = seaReel.shots.map((s, k, all) => ({...s, f0: Math.round(s.t0 * FPS), f1: k + 1 < all.length ? Math.round(all[k + 1].t0 * FPS) : TOTAL}));
// CAMERA.md (opt-in: shots carry `cuts` when the Brief sets `camera: gneef`): cut k of a setup = [f0, f1) frames, u = the fraction inside the cut; LP = the light pass (bloom on highlights, golden / lantern-warm key, rig boost to the luma floor)
const GNEEF = SHOTS.some(s => s.cuts?.length), LP = {bloomK: 1.6, rigMax: 2.2, keyCol: {dusk: [1.0, 0.82, 0.55], night: [1.0, 0.74, 0.45]}, fillCol: {night: 1.25}};
for (const s of SHOTS) for (const c of s.cuts ?? []) { c.f0 = Math.max(s.f0, Math.round(c.t0 * FPS)); c.f1 = Math.min(s.f1, Math.round(c.t1 * FPS)); }
for (const s of SHOTS) if (s.cuts?.length) { s.cuts[0].f0 = s.f0; s.cuts[s.cuts.length - 1].f1 = s.f1; for (let k = 1; k < s.cuts.length; k++) s.cuts[k].f0 = s.cuts[k - 1].f1; }
const cutOf = (s, n) => s.cuts?.findLast(c => n >= c.f0) ?? null, uOf = (c, n) => c ? Math.min(1, Math.max(0, (n - c.f0) / Math.max(1, c.f1 - 1 - c.f0))) : 0, midOf = c => Math.floor((c.f0 + c.f1 - 1) / 2);
const shotOf = n => SHOTS.findLast(s => n >= s.f0), a0 = Math.floor(TOTAL * si / sn), a1 = Math.floor(TOTAL * (si + 1) / sn), seamN = si > 0 ? a0 - 1 : null;
const mine = []; for (let n = a0; n < a1; n++) mine.push(n); if (seamN != null) mine.push(seamN);   // the frame before this shard's range is re-rendered: the join compares it with the previous shard's last frame
const deckN = mine.filter(n => shotOf(n)?.kind === 'deck'), viewN = mine.filter(n => shotOf(n)?.kind === 'view');
const STUB = [{id: 'S1', at: 0, move: 'static-drift', duration: EP.end, from: {position: [0, 70, 20], target: [0, 0, -300], fov: 70}, size: 'wide', see: []}];
mkdirSync(out, {recursive: true}); mkdirSync('stories/sea-rope/smoke', {recursive: true});
const server = await startServer(process.cwd()), browser = await launch(), res = {cuts: {}, frames: {}, shots: {}, gates: {black: [], gaps: 0, clearMin: null, clearFails: [], assets: []}}, errors = [];
const png = p => async () => Buffer.from((await p.evaluate(() => { const c = document.querySelector('canvas'); if (!window.__flipX) return c.toDataURL('image/png'); const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const x = o.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return o.toDataURL('image/png'); })).split(',')[1], 'base64');   // window.__flipX: the layout mode's mirrored world (engine/sealayout.js frameOf.flip) is flipped back to the board's picture
const statsOf = b => { const im = decodePng(b); let s = 0, s2 = 0; const n = im.w * im.h; for (let k = 0; k < n; k++) { const y = (.299 * im.rgb[k * 3] + .587 * im.rgb[k * 3 + 1] + .114 * im.rgb[k * 3 + 2]) / 255; s += y; s2 += y * y; } const m = s / n; return {luma: +m.toFixed(4), std: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(4)}; };
const nameOf = n => n === seamN ? `SEAM${String(n).padStart(5, '0')}` : `F${String(n).padStart(5, '0')}`;   // the seam frame (the one before this shard's range) never overwrites the previous shard's last frame
const keep = (n, img, extra = {}) => { writeFileSync(`${out}/${nameOf(n)}.png`, img); const st = statsOf(img); res.frames[n] = {shot: shotOf(n).id, ...st, bytes: img.length, ...extra};
  if (st.luma < .03 || st.std < .012 || img.length < W * H / 80) res.gates.black.push({frame: n, shot: shotOf(n).id, ...st}); return st; };
const open = async (spec, tag) => { const rel = `stories/sea-rope/smoke/reel-${tag}-${si}.json`; writeFileSync(rel, JSON.stringify(spec)); const p = await browser.newPage({viewport: {width: 360, height: 640}});
  p.on('pageerror', e => errors.push(e.message)); p.on('response', r => r.status() === 404 && !/favicon|manifest|assets\/roblox\/anims/.test(r.url()) && errors.push('404 ' + r.url()));
  await p.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(rel)}&aa=0`); await p.waitForFunction(() => window.__episode, null, {timeout: 900000}); return {p, rel}; };
const T0 = Date.now(); let nRendered = 0;

// ================================================================ SPECTACLE shots: the fleet / kraken / dive / whirlpool cameras (a page without the deck set) ================================================================
async function viewPart() {
  if (!viewN.length) return; const spec = {...world, labels: false, shots: STUB, fleet: {}, kraken: {}, under: {}, whirl: {}, tod: 'use'}; delete spec.deck; delete spec.knots; delete spec.clue; delete spec.krakenAt;
  const {p, rel} = await open(spec, 'v');
  const draw = (n, w, h) => p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [n, w, h]);
  const setView = s => p.evaluate(s => { window.__episode.sea.viewOverride = s.clip ? {t0: s.t0, clip: s.clip, n0: s.n0 ?? 0} : {t0: 0, view: s.view}; }, s);
  const first = SHOTS.find(s => s.kind === 'view' && viewN.some(n => shotOf(n)?.id === s.id)); await setView(first); await draw(viewN[0], 64, 112);   // warm-up (HDRI / env finish loading)
  const held = {}, base = await p.evaluate(() => window.__episode.sea.setExposure()), trims = {}; let curV = null, firstFull = true;   // still shot → the first rendered frame of this shard (every other frame of the shot is a copy)
  const lumaNow = async (n) => { await draw(n, W, H); return statsOf(await png(p)()).luma; };
  for (const n of viewN) { const s = shotOf(n); try {
    const vc = cutOf(s, n); if (vc) { const u = uOf(vc, n); await p.evaluate(o => window.__episode.sea.camMod(o), {k: sizeFactor(vc, u), roll: (vc.roll ?? 0) + ((vc.rollTo ?? vc.roll ?? 0) - (vc.roll ?? 0)) * ease(u), bloomK: LP.bloomK}); }
    if (!s.clip && !vc && held[s.id] != null) { copyFileSync(`${out}/${nameOf(held[s.id])}.png`, `${out}/${nameOf(n)}.png`); res.frames[n] = {...res.frames[held[s.id]], copyOf: held[s.id]}; continue; }
    await setView(s);
    if (curV !== s.id) { curV = s.id;   // the allowed exposure trim (+-0.5 stop) on the SYNC frame: the same factor in every shard
      let f = 1; const nP = Math.min(shotOf(n).f1 - 1, Math.max(shotOf(n).f0, Math.round((s.wordT + .15) * FPS))), nn = s.clip || vc ? nP : n;
      for (let it = 0; it < 3; it++) { await p.evaluate(v => window.__episode.sea.setExposure(v), base * f); const L = await lumaNow(nn); if (L >= .38 || f >= Math.SQRT2 - 1e-6) break; f = Math.min(Math.SQRT2, f * Math.pow(.41 / Math.max(.02, L), .8)); }
      trims[s.id] = +f.toFixed(3); await p.evaluate(v => window.__episode.sea.setExposure(v), base * f); }
    if (firstFull) { await draw(n, W, H); firstFull = false; }   // SEAM FIX (frame 3755): the first frame of a shard is drawn twice at full size, so a clip / history buffer is warm (the previous shard's frame is the reference)
    const ms = Date.now(); await draw(n, W, H); const img = await png(p)(); const st = keep(n, img, {ms: Date.now() - ms}); nRendered++; if (!s.clip && !vc) held[s.id] = n; res.shots[s.id] ??= {kind: 'view', camera: s.camera, world: s.world, trim: trims[s.id]};
    if (vc && n === midOf(vc)) res.cuts[vc.id] = {shot: s.id, kind: 'view', luma: st.luma, face: null, fg: false, height: null, size: null, pitch: null, lens: true};
  } catch (e) { res.frames[n] = {shot: s.id, error: String(e.message).slice(0, 300)}; errors.push(`${s.id} ${s.camera} frame ${n}: ${String(e.message).slice(0, 200)}`); res.gates.assets.push(`${s.camera}: ${String(e.message).slice(0, 120)}`); } }
  res.viewTrims = trims;
  await p.close(); rmSync(rel, {force: true});
}

// ================================================================ DECK shots: golden cameras + SET cameras on the dressed deck set, the real cast, acting6 (R6 keys + idle life) / animlib clips, rope lines + hand props ================================================================
// FIX ROUND (owner 2026-12-16): REAL t for the ocean + ships (the camera rides the hull: cam.on = 'hero'), per-shot exposure TRIM (+-0.5 stop, floor luma .38), face / body measured AFTER the render (the old numbers read 0.00),
// the rope line / hand knots / soup line / nets / tentacle / blindfolds (parts/sealine.js), troupe kids on the deck, acting6 R6 verbs at the SYNC word with idle life between.
const ACTORS = ['HERO', 'SISTER', 'KNOTMASTER', 'CREW01', 'TODDLER', 'KID01', 'KID02', 'KID03'], KIDS = ACTORS.slice(4), SEEDS = {HERO: 1, SISTER: 2, KNOTMASTER: 3, CREW01: 4, TODDLER: 5, KID01: 6, KID02: 7, KID03: 8};
const LUMA_FLOOR = .38, LUMA_AIM = .41, TRIM_MAX = Math.SQRT2;   // the allowed trim is +-0.5 stop (a factor of 2^0.5)
async function deckPart() {
  if (!deckN.length) return;
  const deckShots = SHOTS.filter(s => s.kind === 'deck' && deckN.some(n => shotOf(n)?.id === s.id)), needKids = deckShots.some(s => (s.here ?? []).some(id => KIDS.includes(id)));
  const frameOf = s => { const g = BASE.frames.find(f => f.id === s.tpl.id); if (!g) throw Error('golden frame ' + s.tpl.id + ' is not in sets.json');
    const cu = !!s.tpl.custom, fr = {...g, id: s.id, n: 0, subjects: cu ? g.subjects : s.subjects, marks: s.marks, light: s.light, golden: 'reel ' + (s.tpl.custom ?? s.tpl.id)};
    if (cu) { fr.dress = null; delete fr.dress; delete fr.flatH; delete fr.clip; } if (s.tpl.flatH) fr.flatH = s.tpl.flatH; if (s.tpl.nbDeck) fr.nbDeck = s.tpl.nbDeck; if (s.tpl.noLine) fr.noLine = true; return fr; };
  const SET = {...BASE, actors: [...BASE.actors, {actor: 'CREW01', a: -10.5, b: 0}, ...(needKids ? KIDS.map(id => ({actor: id, a: -30, b: 0})) : [])], frames: [...BASE.frames, ...deckShots.map(frameOf)]};
  const setsRel = `stories/sea-rope/smoke/reel-sets-${si}.json`; writeFileSync(setsRel, JSON.stringify({...SETS, sets: [SET, ...SETS.sets.slice(1)]}));
  const spec = {...world, labels: false, shots: STUB, seaCast: {kit: 'store6', strict: true, open: true, yaw: 180, hideStandIns: true, extras: ['TODDLER', 'KID01', 'KID02', 'KID03']}, seaStages: {file: 'stories/sea-rope/stages.json', sets: setsRel}};
  spec.deck = (EP.deck ?? []).filter(d => d.prop !== 'blindfold');
  const {p, rel} = await open(spec, 'd'), rigOf = (tod, k = 1) => { const o = {mode: LIGHT.mode, keyOff: LIGHT.keyOff, keyEl: LIGHT.keyEl, fillOff: LIGHT.fillOff, fillEl: LIGHT.fillEl, rimOff: LIGHT.rimOff, rimEl: LIGHT.rimEl, rimPow: LIGHT.rimPow, ...LIGHT[tod]};
    if (GNEEF) { o.keyCol = LP.keyCol[tod] ?? o.keyCol; o.key *= k; o.fill *= k * (LP.fillCol[tod] ?? 1); }   // LIGHT PASS (CAMERA.md, owner-approved): golden key at dusk, lantern-warm key at night, the rig scaled up to the luma floor
    return o; };
  const nSet = Math.round(BASE.t * FPS), render = (n = nSet) => p.evaluate(([n, w, h]) => window.__episode.renderFrameSea(n, w, h), [n, W, H]), shoot = png(p);
  const warm = async light => { await p.evaluate(([light]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {p: [0, 60, 120], t: [0, 0, 0], fov: 50, light}}; }, [light]); await render(); };
  const lumaOf = b => statsOf(b).luma;
  const PAGE = async () => {   // library + the pure-in-t posing of one actor (the anim review's, scripts/v2/anim-set.js) + the reel's acting6 / extras / camera
    const L = await import('/engine/animlib.js'), AC = await import('/engine/actors.js'), R6 = await import('/engine/r6.js'), S = window.__episode.sea, PO = await import('/engine/poses.js'), T3 = await import('three'), A6 = await import('/engine/acting6.js');
    const CR = await import('/engine/camrecipe.js'), SL = await import('/parts/sealine.js'), SP = await import('/parts/seaprops.js'), EXS = await import('/avatar-style/extras-sea.js'), D = Math.PI / 180;
    const M = await (await fetch('/data/roblox.json')).json(), DD = await (await fetch('/data/animlib.json')).json(), tse = await fetch('/assets/roblox/anims/r6.json').then(r => (r.ok ? r.json() : null)).catch(() => null), byId = {};
    for (const e of Object.values(M.animations.play)) if (e?.id) { const r = await fetch(`/assets/roblox/anims/${e.id}.json`); if (r.ok) byId[e.id] = await r.json(); }
    const reg = L.buildLibrary({tse, byId}, M.animations.play, DD, {r2c: true}), rep = L.libraryReport(reg, DD), rest = {}, Q = {reg, rep, rest, gaps: {}, last: {}, tr6: {}, eng: {}, anim: {}};
    rep.ids = Object.fromEntries(Object.entries(M.animations.play).filter(([n, e]) => e?.id && !n.startsWith('_')).map(([n, e]) => [n, e.id]));
    const ids = () => Object.keys(S.cast.actors);
    Q.reset = () => { for (const id of ids()) { const a = S.cast.actors[id]; PO.applyPoseSample(a, PO.samplePose('idle', 0), {position: a.root.position.toArray(), yaw: a.root.rotation.y}); a.root.updateMatrixWorld(true); } };   // the rest pose every golden camera was solved from
    Q.capture = id => { const a = S.cast.actors[id]; if (!a) return null; a.root.updateMatrixWorld(true); rest[id] = {pos: a.root.position.toArray(), yaw: a.root.rotation.y, k: a.root.scale.y, build: a.build ?? 'adult_m'}; return rest[id]; };
    const lifeAdd = (s, t, seed) => { const l = A6.idleLife(t, seed), o = {...s, pivots: {...s.pivots, head: [...s.pivots.head]}, root: {...s.root}}; o.pivots.head[1] += (l['head.y'] ?? 0) * D; o.root.dx = (o.root.dx ?? 0) + (l['root.dx'] ?? 0); o.root.roll = (o.root.roll ?? 0) + (l['root.roll'] ?? 0) * D; o.squash = (o.squash ?? 0) + (l['torso.sq'] ?? 0); return o; };
    // acting for one shot: acting6 (R6 keys: anticipation, overshoot, settle, moving hold + idle life between) unless the actor has an animlib verb (wave / laugh / dance): then the animlib track + idle life on the idle
    Q.act = (sj, t0abs) => { Q.tr6 = {}; Q.eng = sj.engine ?? {}; Q.anim = sj.tracks ?? {};
      for (const [id, acts] of Object.entries(sj.acts ?? {})) { if (Q.eng[id] === 'animlib') continue; const actions = acts.filter(a => a.src === 'acting6').map(a => ({actor: id, verb: a.verb, at: t0abs + a.t, intensity: a.intensity ?? 1}));
        Q.tr6[id] = A6.compileActing(actions, {})[id] ?? {items: [], gestures: [], faces: [], props: [], cycles: [], memo: new Map()}; } };
    Q.pose = (id, tRel, tAbs) => { const a = S.cast.actors[id], r = rest[id]; if (!a || !r || !a.root.visible) return {gap: 0};
      const seed = SEEDS_[id] ?? 1; let sample, clip;
      if (Q.eng[id] === 'animlib') { const cl = L.playSample(reg, Q.anim[id] ?? [[0, 'rbx_idle']], tRel, {seed, build: r.build}); sample = cl.clip === 'rbx_idle' ? lifeAdd(cl.sample, tAbs, seed) : cl.sample; clip = cl.clip; }
      else { const tr = Q.tr6[id] ?? {items: [], gestures: [], faces: [], props: [], cycles: [], memo: new Map()}; sample = R6.sampleActingR6J(tr, tAbs, {seed, build: r.build}).sample; clip = 'acting6'; }
      Q.last[id] = sample; const dr = Q.sj?.extras?.drift, pos = dr?.riders?.includes(id) ? [r.pos[0] + SL.nbOffset(dr, tRel) * (Q.G?.side ?? 1), r.pos[1], r.pos[2]] : r.pos; AC.driveActor(a, tAbs, {keys: [[0, 'idle']], acting: () => sample, origin: {position: pos, yaw: r.yaw}, fps: 60, ...(Q.faceOf?.[id] ? {faces: Q.faceOf[id]} : {})}); a.root.updateMatrixWorld(true);
      const g = Math.max(...Object.values(R6.jointGaps(sample, r.build))); Q.gaps[id] = Math.max(Q.gaps[id] ?? 0, g); return {clip, gap: g}; };
    const SEEDS_ = {HERO: 1, SISTER: 2, KNOTMASTER: 3, CREW01: 4, TODDLER: 5, KID01: 6, KID02: 7, KID03: 8};
    // the hand of an actor in the set group's frame (r6Hand on the posed sample, root frame → world → group)
    Q.hand = (id, side) => { const a = S.cast.actors[id], r = rest[id], s = Q.last[id]; if (!a || !s || !a.root.visible) return null; a.root.updateMatrixWorld(true);
      const q = R6.r6Hand(s, side, r.build).p, w = a.root.localToWorld(new T3.Vector3(q[0], q[1], q[2])); return Q.G.S.group.worldToLocal(w).toArray(); };
    // one shot: the cameras in the hull frame, the extras, the hidden actors, the pose of every visible actor at the SYNC word (hands camera)
    Q.begin = (sj, worldCam) => { const G = Q.G = S.stage.last(), g = G.S.group; g.updateMatrixWorld(true); Q.sj = sj; Q.t0 = sj.t0;
      for (const id of sj.hide ?? []) { const a = S.cast.actors[id]; if (a) a.root.visible = false; }
      for (const id of ids()) Q.capture(id);   // every shot re-places the actors: capture the rest pose again
      Q.act(sj, sj.t0); Q.camW = new T3.Vector3();
      Q.X?.dispose(); Q.X = null; const ex = sj.extras ?? {};
      if (Object.keys(ex).length) Q.X = SL.buildExtras({G, patch: m => window.__episode.ocean.patch(m), sp: SP, hand: Q.hand, actor: id => S.cast.actors[id]?.root ?? null, blindfold: o => EXS.ACCESSORIES_SEA.blindfold(o), cam: Q.camW}, ex);
      const loc = v => g.worldToLocal(new T3.Vector3(...v)).toArray();
      if (sj.cam?.p) Q.cam = {p: [G.X(sj.cam.p[1]), G.F + sj.cam.p[2], G.Z(sj.cam.p[0])], t: [G.X(sj.cam.t[1]), G.F + sj.cam.t[2], G.Z(sj.cam.t[0])], fov: sj.cam.fov};
      else if (sj.cam?.hands) { const h = sj.cam.hands, who = h.actor ?? sj.subjects?.[0] ?? sj.here?.[0], tS = sj.wordT, tr = tS - sj.t0; Q.eng; for (const id of sj.here ?? []) Q.pose(id, tr, tS);
        const hp = Q.hand(who, h.side ?? 'both') ?? Q.hand(who, 'right'), sd = G.side;
        if (h.face && rest[who]) { const hy = rest[who].pos[1] + 4.3 * (rest[who].k ?? 1), my = hp[1] + (hy - hp[1]) * .5;   // CAMERA.md HANDF (opt-in hands.face): the knot in the hands AND the face in one frame, the camera below the hands looking up
          Q.cam = {p: [hp[0] - sd * h.dist, hp[1] + h.up, hp[2] + .6], t: [hp[0], my, hp[2]], fov: h.fov}; }
        else Q.cam = {p: [hp[0] - sd * h.dist, hp[1] + h.up + .2, hp[2] + .9], t: [hp[0], hp[1] + .15, hp[2]], fov: h.fov}; }
      else Q.cam = {p: loc(worldCam.position), t: loc(worldCam.target), fov: worldCam.fov};
      Q.fgDrop(); Q.fgCut = null;
      const pw = g.localToWorld(new T3.Vector3(...Q.cam.p)), cutW = (sj.cuts ?? []).map(c => [0, 1].map(u => g.localToWorld(new T3.Vector3(...CR.poseAt(Q.cam, c, u).p)).toArray()));
      return {cam: Q.cam, camWorld: pw.toArray(), cutWorld: cutW, hands: !!sj.cam?.hands}; };
    // CAMERA.md FOREGROUND layer (opt-in shot.fg {kind: rope | rail | lantern, side}): a real hemp rope / deck rail plank / warm lantern a lens-length in front of the camera on the non-subject lower third,
    // fixed in the hull frame at the cut's FIRST pose (the push-in then gives parallax); out of focus through the shallow depth of field. Never measured as clearance (it is a near-lens layer by design).
    Q.fgDrop = () => { if (Q.fgObj) { Q.fgObj.parent?.remove(Q.fgObj); Q.fgObj = null; } };
    Q.placeFg = c => { Q.fgDrop(); Q.fgCut = c.id; const fg = Q.sj.fg; if (!fg) return null; const G = Q.G, P0 = CR.poseAt(Q.cam, c, 0), f = CR.fgPlace(P0, fg.kind, fg.side ?? 1, 540 / 960), patch = m => window.__episode.ocean.patch(m);
      let o;
      if (fg.kind === 'lantern') { const sd = G.side, w = new T3.Vector3(...f.at); o = G.lantern({a: (w.z - G.Z(0)) * sd, b: (w.x - G.X(0)) * sd, y: w.y - G.F, col: [1, .62, .2], sc: 1.1}); }
      else { const geo = fg.kind === 'rail' ? new T3.BoxGeometry(f.len, .42, .5) : new T3.CylinderGeometry(.19, .19, f.len, 12), mat = patch(fg.kind === 'rail' ? SP.PM.wood() : SP.PM.hemp()); o = new T3.Mesh(geo, mat);
        const ax = new T3.Vector3(...f.axis).normalize(); o.quaternion.setFromUnitVectors(fg.kind === 'rail' ? new T3.Vector3(1, 0, 0) : new T3.Vector3(0, 1, 0), ax); o.position.set(...f.at); G.S.group.add(o); }
      o.traverse(m => { m.frustumCulled = false; m.castShadow = false; m.userData.fg = true; }); o.userData.fg = true; Q.fgObj = o; return f; };
    Q.fgVisible = v => { if (Q.fgObj) Q.fgObj.visible = v; };
    // the per-cut numbers of the frame just drawn: camera height above the deck, pitch, the main subject's size (% of frame height), foreground in frame
    Q.cutStats = (c, n) => { const sj = Q.sj, u = Math.min(1, Math.max(0, (n - c.f0) / Math.max(1, c.f1 - 1 - c.f0))), P = sj.layout ? Q.lastPose : CR.poseAt(Q.cam, c, u), G = Q.G, cam = S.FX?.core?.camera ?? window.__episode.sea.FX.core.camera;
      const id = sj.subjects?.[0] ?? (sj.here ?? []).find(x => x === 'HERO') ?? sj.here?.[0], a = id ? S.cast.actors[id] : null; let size = null;
      if (a && a.root.visible) { const b = new T3.Box3().setFromObject(a.root), ys = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const v = new T3.Vector3(x, y, z).project(cam); if (v.z < 1) ys.push(v.y); }
        if (ys.length) size = +(Math.min(1, (Math.max(...ys) - Math.min(...ys)) / 2) * 100).toFixed(1); }
      const headIn = {}; for (const h of sj.here ?? []) { const ah = S.cast.actors[h], r = rest[h]; if (!ah || !ah.root.visible || !r) continue; const v = ah.root.parent.localToWorld(new T3.Vector3(r.pos[0], r.pos[1] + 4.35 * (r.k ?? 1), r.pos[2])).project(cam); headIn[h] = v.z < 1 && Math.abs(v.x) < .96 && Math.abs(v.y) < .96; }
      return {height: +(P.p[1] - G.F).toFixed(2), pitch: CR.pitchOf(P), size, sizeOf: id ?? null, fg: !!Q.fgObj, roll: P.roll, fov: P.fov, headIn}; };
    Q.focusDist = cam => { const sj = Q.sj, id = sj.subjects?.[0] ?? (sj.here ?? [])[0], r = id ? rest[id] : null; if (!r) return Math.hypot(cam.p[0] - cam.t[0], cam.p[1] - cam.t[1], cam.p[2] - cam.t[2]);
      return Math.hypot(cam.p[0] - r.pos[0], cam.p[1] - (r.pos[1] + 4.3 * (r.k ?? 1)), cam.p[2] - r.pos[2]); };
    Q.step = (n, light) => { const sj = Q.sj, t = n / 60, tr = t - sj.t0; for (const id of sj.here ?? []) Q.pose(id, tr, t);
      const rl = sj.extras?.roll, roll = rl ? rl.from + (rl.to - rl.from) * Math.min(1, Math.max(0, (tr - rl.t0) / (rl.t1 - rl.t0))) : 0;
      let cam = Q.cam, extra = {}; const c = (sj.cuts ?? []).findLast(q => n >= q.f0) ?? null;   // CAMERA.md: the cut's pose (start → end, eased), dutch roll on top of an authored roll, DOF focused on the subject
      if (c) { const P = CR.poseAt(Q.cam, c, Math.min(1, Math.max(0, (n - c.f0) / Math.max(1, c.f1 - 1 - c.f0)))); cam = {p: P.p, t: P.t, fov: P.fov}; extra = {size: sj.dof ?? null, focus: +Q.focusDist(cam).toFixed(2)}; if (Q.fgCut !== c.id) Q.placeFg(c); }
      S.viewOverride = {t0: 0, cam: {id: sj.id, light, azOff: 55, on: 'hero', p: cam.p, t: cam.t, fov: cam.fov, roll: roll + (c ? CR.poseAt(Q.cam, c, Math.min(1, Math.max(0, (n - c.f0) / Math.max(1, c.f1 - 1 - c.f0)))).roll : 0), ...extra}};
      Q.G.S.group.updateMatrixWorld(true); Q.camW.copy(Q.G.S.group.localToWorld(new T3.Vector3(...cam.p))); Q.X?.anim(tr); };
    Q.end = () => { Q.X?.dispose(); Q.X = null; Q.fgDrop?.(); Q.fgCut = null; };
    // ================== LAYOUT camera mode (opt-in: shots with `layout`; engine/sealayout.js, docs/STORYBOARD.md): the board's cast marks + cameras, EXACTLY ==================
    const SLA = await import('/engine/sealayout.js'), nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
    Q.stepOf = (n, light) => (Q.sj.layout ? Q.layStep(n, light) : Q.step(n, light));
    // the camera of every cut in the hero hull frame: the board camera (base / punch cuts) or the insert's (resolved from the live actors), + the focus point of the cut
    Q.layPre = (sj, F) => { const G = Q.G = S.stage.last(), g = G.S.group; g.updateMatrixWorld(true); Q.sj = sj; Q.F = F;
      const L = sj.layout, deck = F.deckY, hull = pt => { const h = SLA.toHull(F, pt); return [h[0], deck + h[1], h[2]]; }, ids = sj.here ?? [];
      const base = {p: hull(L.camera.pos), t: hull(L.camera.look), fov: L.camera.vfov, roll: SLA.rollOf(F, L.camera.roll ?? 0)};
      const live = id => { const a = id ? S.cast.actors[id] : null; if (!a) return null; a.root.updateMatrixWorld(true); const w = a.root.getWorldPosition(new T3.Vector3()), q = a.root.getWorldQuaternion(new T3.Quaternion()), f = new T3.Vector3(0, 0, 1).applyQuaternion(q);
        const inv = g.matrixWorld.clone().invert(), fl = f.transformDirection(inv), pl = g.worldToLocal(w.clone()); return {pos: pl.toArray(), front: nrm([fl.x, 0, fl.z]), k: a.root.scale.y}; };
      const idOf = who => L.cast.find(c => c.who === who)?.id ?? null, A0 = live(ids[0]), head0 = A0 ? [A0.pos[0], A0.pos[1] + 4.35 * A0.k, A0.pos[2]] : base.t;
      const camOf = c => { const I = c.ins; if (!I) return {...base, ft: head0};
        if (I.rel) { const a = live(idOf(I.rel.who)); if (!a) return {...base, ft: head0, miss: 'insert actor ' + I.rel.who}; const k = Math.max(.6, a.k), fr = a.front, rt = [fr[2], 0, -fr[0]];
          const tg = I.rel.at === 'hands' ? [a.pos[0] + fr[0] * .7, a.pos[1] + 3.2 * a.k, a.pos[2] + fr[2] * .7] : [a.pos[0], a.pos[1] + 4.35 * a.k, a.pos[2]], d = I.rel.dist * k, sd = I.rel.side ?? 0;
          return {p: [tg[0] + fr[0] * d + rt[0] * sd, tg[1] + (I.rel.up ?? 0), tg[2] + fr[2] * d + rt[2] * sd], t: [tg[0], tg[1] + (I.rel.ldy ?? 0), tg[2]], fov: I.rel.fov, roll: 0, ft: tg}; }
        if (I.reverse) { const r = L.refCams?.[I.reverse]; if (!r) return {...base, ft: head0, miss: 'reverse camera ' + I.reverse}; return {p: hull(r.pos), t: hull(r.look), fov: r.vfov * (I.fovK ?? 1), roll: 0, ft: head0}; }
        if (I.sky) { const d = nrm([base.t[0] - base.p[0], 0, base.t[2] - base.p[2]]); return {p: base.p.slice(), t: [base.p[0] + d[0] * 100, base.p[1] + 9, base.p[2] + d[2] * 100], fov: 46, roll: 0, ft: [base.p[0] + d[0] * 100, base.p[1] + 9, base.p[2] + d[2] * 100]}; }
        if (I.cleat) { const c0 = I.cleat === 'S' ? SLA.CLEAT_S : SLA.CLEAT_H, tg = hull([c0[0], c0[2], c0[1]]), d = nrm(base.p.map((v, i) => v - tg[i])); return {p: [tg[0] + d[0] * I.dist, tg[1] + d[1] * I.dist + .6, tg[2] + d[2] * I.dist], t: tg, fov: I.fov, roll: 0, ft: tg}; }
        if (I.wide) return {p: base.p.map((v, i) => v + (v - base.t[i]) * .7 + (i === 1 ? 1.5 : 0)), t: base.t.slice(), fov: Math.min(76, base.fov * 1.15), roll: base.roll, ft: head0};
        return {...base, ft: head0}; };
      const dl = c => (c.move === 'push-in' ? c.amount : c.move === 'push-out' ? -c.amount : 0);
      Q.layCam = sj.cuts.map(c => ({...camOf(c), dolly: dl(c), pct: c.punch ?? 0}));
      Q.layNudge = []; const poses = [];
      sj.cuts.forEach((c, k) => { const cm = Q.layCam[k]; for (const u of [0, 1]) poses.push({p: SLA.poseAt(cm, cm, u).p, ids, cut: c.id}); });
      return {poses, miss: Q.layCam.map(c => c.miss).filter(Boolean)}; };
    // after the dressing: every cut start / end must clear the geometry by .3 studs; a camera that does not is moved <= 1.5 studs along its view ray or sideways (logged), nothing else is touched
    Q.layClear = () => { const sj = Q.sj, g = Q.G.S.group, st = S.stage, log = [], out = []; g.updateMatrixWorld(true);
      sj.cuts.forEach((c, k) => { const cm = Q.layCam[k]; let worst = 9;
        const test = () => { let w = 9; for (const u of [0, 1]) { const P = SLA.poseAt(cm, cm, u); w = Math.min(w, st.clearAt(g.localToWorld(new T3.Vector3(...P.p)).toArray())); } return w; };
        let cl = test(); if (cl < .3) { const d = nrm(cm.t.map((v, i) => v - cm.p[i])), rt = nrm([d[2], 0, -d[0]]), p0 = cm.p.slice(); let done = false;
          for (const m of [.5, 1, 1.5]) { for (const dir of [d, d.map(x => -x), rt, rt.map(x => -x)]) { cm.p = p0.map((v, i) => v + dir[i] * m); const c2 = test(); if (c2 >= .3) { cl = c2; done = true; log.push({cut: c.id, move: m, to: dir === d ? 'along' : dir === rt ? 'right' : 'other', clear: +c2.toFixed(2)}); break; } } if (done) break; }
          if (!done) { cm.p = p0; log.push({cut: c.id, move: 0, to: 'none', clear: +cl.toFixed(2), fail: true}); } }
        worst = cl; out.push({cut: c.id, clear: +worst.toFixed(2)}); });
      Q.layNudge = log; return {clear: out, nudges: log}; };
    Q.layBegin = (sj, F) => { const G = Q.G = S.stage.last(), g = G.S.group; g.updateMatrixWorld(true); Q.sj = sj; Q.t0 = sj.t0;
      for (const id of sj.hide ?? []) { const a = S.cast.actors[id]; if (a) a.root.visible = false; }
      for (const id of ids()) Q.capture(id);
      Q.act(sj, sj.t0); Q.camW = new T3.Vector3(); Q.faceOf = Object.fromEntries(sj.layout.cast.filter(c => c.id && c.face).map(c => [c.id, [[0, SLA.FACE[c.face] ?? 'neutral']]]));
      Q.X?.dispose(); Q.X = null; const ex = sj.extras ?? {};
      if (Object.keys(ex).length) Q.X = SL.buildExtras({G, patch: m => window.__episode.ocean.patch(m), sp: SP, hand: Q.hand, actor: id => S.cast.actors[id]?.root ?? null, blindfold: o => EXS.ACCESSORIES_SEA.blindfold(o), cam: Q.camW}, ex);
      Q.fgDrop(); Q.fgCut = null; const w = p => g.localToWorld(new T3.Vector3(...p)).toArray();
      return {cam: Q.layCam[0], camWorld: w(Q.layCam[0].p), cutWorld: Q.layCam.map(cm => [0, 1].map(u => w(SLA.poseAt(cm, cm, u).p))), hands: false}; };
    Q.layStep = (n, light) => { const sj = Q.sj, t = n / 60, tr = t - sj.t0; for (const id of sj.here ?? []) Q.pose(id, tr, t);
      const c = sj.cuts.findLast(q => n >= q.f0) ?? sj.cuts[0], cm = Q.layCam[c.k], u = Math.min(1, Math.max(0, (n - c.f0) / Math.max(1, c.f1 - 1 - c.f0))), P = SLA.poseAt(cm, cm, u); Q.lastPose = P;
      const focus = +Math.hypot(P.p[0] - cm.ft[0], P.p[1] - cm.ft[1], P.p[2] - cm.ft[2]).toFixed(2);
      S.viewOverride = {t0: 0, cam: {id: sj.id, light, azOff: 55, on: 'hero', p: P.p, t: P.t, fov: P.fov, roll: P.roll, size: sj.dof ?? null, focus}};
      Q.G.S.group.updateMatrixWorld(true); Q.camW.copy(Q.G.S.group.localToWorld(new T3.Vector3(...P.p))); Q.X?.anim(tr); };
    window.__A = Q; return rep;
  };
  const enter = async fr => { await warm('dusk'); const rep = await p.evaluate(([id, t, f]) => window.__episode.sea.stage.enter(id, t, f).then(r => JSON.parse(JSON.stringify(r))), [SET.id, BASE.t, fr]); await p.evaluate(() => window.__A.reset()); await warm('dusk');
    if (rep.fails?.length) throw Error('set not built: ' + rep.fails.join(' | ').slice(0, 400)); return rep; };
  const camFor = async (fr, light) => { const c = await p.evaluate(([sid, f]) => window.__episode.sea.stage.setCams(sid, f, 540, 960), [SET.id, fr]);
    await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(light)); await p.evaluate(([cid, light, cam]) => { window.__episode.sea.viewOverride = {t0: 0, cam: {id: cid, light, azOff: 55, p: cam.position, t: cam.target, fov: cam.fov}}; }, [fr.id, light, c.cam]); return c; };
  // ONE episode exposure (the deck-set calibration on its reference frame, snapped to a 1/6-stop grid, then the grid point whose DS-Ad rest frame is closest to luma 0.485): the same number in every shard and every shot; per shot only the allowed +-0.5 stop trim below
  async function exposureFor() { const E = BASE.exposure, ref = SET.frames.find(f => f.id === E.ref); let e = E.start; await enter(ref); const c = await camFor(ref, ref.light);
    for (let i = 0; i <= E.steps; i++) { await p.evaluate(v => window.__episode.sea.stage.setExposure(v), e); await render(); const L = lumaOf(await shoot()); if (Math.abs(L - E.target) < .01 || i === E.steps) break; e = Math.min(E.max, Math.max(E.min, e * Math.pow(E.target / L, .9))); } void c; return e; }
  try {
    const castRep = await p.evaluate(() => { const c = window.__episode.sea?.cast; return c ? {errors: c.errors, assetFails: c.assetFails ?? null} : null; }); res.cast = castRep;
    if (castRep && (castRep.errors?.length || castRep.assetFails?.length)) res.gates.assets.push(...[].concat(castRep.errors ?? [], castRep.assetFails ?? []).map(x => String(x).slice(0, 200)));
    const lib = await p.evaluate(PAGE); res.lib = {have: lib.have ?? null, missing: lib.missing ?? null, ids: lib.ids};
    const need = new Set(['rbx_idle', ...deckShots.flatMap(s => Object.values(s.tracks ?? {}).flatMap(t => t.map(k => k[1])))]), miss = (lib.missing ?? []).filter(n => need.has(n));
    if (miss.length) { res.gates.assets.push(...miss.map(n => `MISSING clip ${n} (id ${lib.ids?.[n] ?? 'authored'})`)); throw Error('MISSING clips: ' + miss.map(n => `${n} (id ${lib.ids?.[n] ?? 'authored'})`).join(', ')); }
    const expo = await exposureFor(), grid = k => Math.pow(2, k / 6), k0 = Math.round(Math.log2(expo) * 6), ad = SET.frames.find(f => f.id === 'DS-Ad'); await enter(ad); await camFor(ad, 'dusk'); let best = null;
    for (let k = k0 - 4; k <= k0 + 4; k++) { await p.evaluate(v => window.__episode.sea.stage.setExposure(v), grid(k)); await render(); const L = lumaOf(await shoot()); if (!best || Math.abs(L - .485) < Math.abs(best.L - .485)) best = {k, L}; }
    const ex = grid(best.k); res.exposure = {base: +expo.toFixed(4), k: best.k, value: +ex.toFixed(4), luma: +best.L.toFixed(3), trims: {}};
    let cur = null, trimOf = {};
    for (const n of deckN) { const s = shotOf(n), fr = SET.frames.find(f => f.id === s.id); try {
      if (cur !== s.id) { await p.evaluate(() => window.__A?.end?.()); let c = null, LF = null, lrep = null;
        if (s.layout) {   // LAYOUT: the real hero ship + fleet, the cast on the board's marks (parts/seastage.js enterLayout); the camera is the board's (Q.layPre)
          await warm('dusk'); const E = await p.evaluate(([t, cast]) => window.__episode.sea.stage.enterLayout(t, cast).then(r => JSON.parse(JSON.stringify(r))), [BASE.t, s.layout.cast.filter(q => q.id).map(q => ({id: q.id, pos: q.pos, yaw: q.yaw, face: q.face}))]);
          LF = E.F; lrep = E.rep; if (lrep.fails?.length) throw Error('layout: ' + lrep.fails.join(' | ').slice(0, 300)); await p.evaluate(() => window.__A.reset()); await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(s.light)); await p.evaluate(f => { window.__flipX = !!f; }, LF.flip); }
        else { await p.evaluate(() => { window.__flipX = false; }); await enter(fr); c = await camFor(fr, s.light); }
        await p.evaluate(v => window.__episode.sea.stage.setExposure(v), ex);
        const sj = {id: s.id, t0: s.t0, wordT: s.wordT, hide: s.hide ?? [], here: s.here ?? s.subjects ?? [], subjects: s.subjects ?? [], acts: s.acts ?? {}, tracks: s.tracks ?? {}, engine: s.engine ?? {}, extras: s.extras ?? {}, cam: s.cam ?? null,
          layout: s.layout ?? null, cuts: s.cuts ?? null, fg: s.fg ?? null, dof: s.cuts ? ({wide: 'two', medium: 'mcu', close: 'close', ecu: 'ecu', insert: 'ecu'}[s.size] ?? 'mcu') : null};
        if (GNEEF) await p.evaluate(o => window.__episode.sea.camMod(o), {bloomK: LP.bloomK});
        let bg, layInfo = null;
        if (s.layout) { const pre = await p.evaluate(([sj, F]) => window.__A.layPre(sj, F), [sj, LF]); const fade = await p.evaluate(poses => window.__episode.sea.stage.layoutDress(poses), pre.poses);
          const lc = await p.evaluate(() => window.__A.layClear()); bg = await p.evaluate(([sj, F]) => window.__A.layBegin(sj, F), [sj, LF]);
          layInfo = {F: LF, placed: lrep.placed, fade: {parts: fade.parts, dressing: fade.dressing}, nudges: lc.nudges, miss: pre.miss, flip: LF.flip}; }
        else bg = await p.evaluate(([sj, wc]) => window.__A.begin(sj, wc), [sj, c.cam]);
        cur = s.id;
        // the allowed exposure trim: probe the SYNC frame; a shot below the luma floor gets up to +0.5 stop (a factor 2^0.5), the same number in every shard
        const nProbe = Math.round((s.wordT + .15) * FPS); let f = trimOf[s.id] ?? null;
        if (f == null) { f = 1; for (let it = 0; it < 3; it++) { await p.evaluate(([n, l, v]) => { window.__A.stepOf(n, l); window.__episode.sea.stage.setExposure(v); }, [nProbe, s.light, ex * f]); await render(nProbe); const L = lumaOf(await shoot()); if (L >= LUMA_FLOOR || f >= TRIM_MAX - 1e-6) break; f = Math.min(TRIM_MAX, f * Math.pow(LUMA_AIM / Math.max(.02, L), .8)); } trimOf[s.id] = f; res.exposure.trims[s.id] = +f.toFixed(3); }
        await p.evaluate(v => window.__episode.sea.stage.setExposure(v), ex * f);
        let rigK = 1; if (GNEEF) { for (const k of [s.rigK0 ?? 1, 1.35, 1.75, LP.rigMax].filter((k, i, a) => i === 0 || k > a[0])) { rigK = k; await p.evaluate(r => window.__episode.sea.stage.setRig(r), rigOf(s.light, k)); await p.evaluate(([n, l]) => window.__A.stepOf(n, l), [nProbe, s.light]); await render(nProbe); if (lumaOf(await shoot()) >= LUMA_FLOOR) break; } }
        const cutClear = []; if (s.cuts) { await p.evaluate(() => window.__A.fgVisible(false)); for (const [k, pair] of bg.cutWorld.entries()) for (const q of pair) { const cl = await p.evaluate(p0 => window.__episode.sea.stage.clearAt(p0), q).catch(() => null); if (cl != null) cutClear.push({cut: s.cuts[k].id, clear: cl}); } await p.evaluate(() => window.__A.fgVisible(true)); }
        const wc = bg.camWorld, clear = await p.evaluate(p0 => window.__episode.sea.stage.clearAt(p0), wc).catch(() => null);
        await p.evaluate(([n, l]) => window.__A.stepOf(n, l), [nProbe, s.light]); await render(nProbe);
        const mids = (s.here ?? s.subjects ?? []).filter(id => ACTORS.includes(id)), m = mids.length ? await p.evaluate(([ids, w, h]) => window.__episode.sea.stage.measureView(ids, w, h), [mids, W, H]).catch(e => ({error: String(e.message).slice(0, 200)})) : [];
        res.shots[s.id] = {kind: 'deck', camera: s.camera, subjects: s.subjects, light: s.light, clear, rigK, cutClear, trim: +f.toFixed(3), measured: Array.isArray(m) ? Object.fromEntries(m.map(e => [e.id, {face: e.face, body: e.body, features: e.features ?? null}])) : null, cam: bg.cam, setup: fr?.setup, extras: Object.keys(s.extras ?? {}), ...(layInfo ? {layout: layInfo} : {})};
        if (clear != null) { res.gates.clearMin = res.gates.clearMin == null ? clear : Math.min(res.gates.clearMin, clear); if (clear < .3) res.gates.clearFails.push({shot: s.id, clear}); }
        for (const q of cutClear) { res.gates.clearMin = res.gates.clearMin == null ? q.clear : Math.min(res.gates.clearMin, q.clear); if (q.clear < .3) res.gates.clearFails.push({shot: q.cut, clear: q.clear}); } }
      const ps = await p.evaluate(([n, l]) => { window.__A.stepOf(n, l); return Object.values(window.__A.gaps).reduce((a, b) => Math.max(a, b), 0); }, [n, s.light]); if (ps > .01) res.gates.gaps = Math.max(res.gates.gaps, ps);
      const ms = Date.now(); await render(n); const img = await shoot(); const st = keep(n, img, {ms: Date.now() - ms}); nRendered++;
      const dc = cutOf(s, n); if (dc && n === midOf(dc)) {   // CAMERA.md per-cut numbers at the cut's middle frame (face: both eyes + mouth of anyone on the deck, size, height, pitch, fg)
        const ids = (s.here ?? s.subjects ?? []).filter(id => ACTORS.includes(id)), mv = ids.length ? await p.evaluate(([ids, w, h]) => window.__episode.sea.stage.measureView(ids, w, h), [ids, W, H]).catch(e => ({error: String(e.message).slice(0, 160)})) : [];
        const cs = await p.evaluate(([c, n]) => window.__A.cutStats(c, n), [dc, n]), faces = Array.isArray(mv) ? mv.filter(e => (e.face ?? 0) >= .8 && cs.headIn?.[e.id] !== false).map(e => e.id) : [];   // a face = both eyes + the mouth >= 80 % unoccluded AND the head inside the frame
        res.cuts[dc.id] = {shot: s.id, kind: 'deck', luma: st.luma, people: ids.length, face: ids.length ? faces.length > 0 : null, faces, measured: Array.isArray(mv) ? mv.map(e => ({id: e.id, face: e.face, features: e.features})) : mv, ...cs}; }
    } catch (e) { res.frames[n] = {shot: s.id, error: String(e.message).slice(0, 300)}; errors.push(`${s.id} frame ${n}: ${String(e.message).slice(0, 250)}`); cur = null; } }
    res.gaps = await p.evaluate(() => window.__A.gaps);
  } catch (e) { errors.push('deck: ' + String(e.message).slice(0, 400)); }
  await p.close(); rmSync(rel, {force: true}); rmSync(setsRel, {force: true});
}
try { await viewPart(); await deckPart(); } catch (e) { errors.push('page: ' + String(e.message).slice(0, 400)); }
const bad = mine.filter(n => !res.frames[n] || res.frames[n].error);
writeFileSync(`${out}/rl-${si}.json`, JSON.stringify({shard: `${si}/${sn}`, range: [a0, a1], seam: seamN, errors: errors.slice(0, 12), missing: bad.length, spf: +((Date.now() - T0) / 1000 / Math.max(1, nRendered)).toFixed(2), rendered: nRendered, ...res}, null, 1));
console.log(`shard ${si}/${sn}: frames ${a0}-${a1 - 1} (${deckN.length} deck, ${viewN.length} view), rendered ${nRendered}, missing ${bad.length}, black ${res.gates.black.length}, errors ${errors.length}`, errors.slice(0, 3).join(' | '));
await browser.close(); server.close?.();
process.exit(bad.length || errors.length ? 1 : 0);
