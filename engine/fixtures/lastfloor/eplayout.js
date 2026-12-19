// engine/fixtures/lastfloor/eplayout.js — the BOARD REEL driver (opt-in: spec.camera === 'layout', handed over by ep.js). COPY, DON'T SOLVE:
// every cut = its board shot's camera (pos / look / vfov / roll, through ONE rigid transform per scene: engine/lflayout.js) + its cast at the board marks
// (pos / yaw / pose / face). Shots 1–3 = the approved hook tiles R1a / R2b / R3b as they are (+ the board's punch-in). Deviation ONLY to clear a hard gate
// (an actor inside the bark: pushed out to the bark surface; the camera inside geometry: moved ≤ 1.5 studs) and logged per cut. Everything missing is a
// logged STAND-IN (never silent). window.__episode = {ready, renderFrame, planShot, shots, layoutLog}
import {toEngine, yawEngine, fromEngine, camAt, POSE, CROWD_POSE, FACE, GIANT_POSE, SCARF, D, faceOf2, CLEAR, matchShot, MOVE} from '../../lflayout.js';
import {samplePose, applyPoseSample, PIVOTS} from '../../poses.js';
import {setFace6} from '../../../avatar-style/faces6.js';
import {TIERLIGHT} from '../../presets/lastfloor.js';
import {dofOfSize} from '../../lookv3.js';
import {layoutShots} from '../../timeline.js';

const SIZE = {WS: 'ws', MS: 'ms', MCU: 'mcu', CU: 'cu', INSERT: 'insert', TOP: 'ws', OTS: 'ots'};
const CLIMBING = new Set(['climb', 'cling']);
export async function installLayout(host, spec) {
  const {T, renderer, camera, scene, TILES, errors} = host, L = host.layout; if (!L) throw new Error('layout: this page has no layout host (hookworld / rig3c &board=1)');
  const fps = spec.fps ?? 30, all = layoutShots(spec), mine = s => s.loc === spec.location, shots = all, here = all.filter(mine), HW = L.page === 'hookworld';
  const LOG = {}, log = (id, m) => (LOG[id] ??= []).push(m), log0 = log;
  // BOARD v2 PREP (opt-in: spec.v2 = a board v2 layout or a clay spec): the face map v2, the new props, the cloud clear, the MATCH GATE, world.json export (lfworld.js)
  const V2 = !!(spec.v2 || spec.clay), W2 = V2 ? await import('./lfworld.js') : null, P2 = V2 ? await import('./lfprops.js') : null, wctx = {T, scene, renderer, camera, L, errors, TD: null};
  // MOTION KIT (opt-in spec.acts + lay.v3, layout v3): acts / alive / crowd idles / eyelines / light fill from engine/acts.js; every other cut is unchanged
  const V3 = !!spec.acts && !spec.clay, AK = V3 ? await import('../../acts.js') : null, F6 = V3 ? await import('../../../avatar-style/faces6.js') : null, acting = (z, c) => V3 && z.v3 && c.who === 'town' && Array.isArray(c.act) && c.act.length;
  // MOTION WIRE (LESSONS 24): the movement is the style-locked R2c stack, loaded exactly as engine/fixtures/move does: real Roblox R6 clips from the clip cache
  // (TSE anims/r6.json + KeyframeSequences by id) → engine/rbxclips.js rbxRegistry({r2c: true}); engine/acts.js only compiles the board's acts onto it
  let REG = null; if (V3) { const RB = await import('../../roblox.js'), RC = await import('../../rbxclips.js'), base = new URL('../../../', import.meta.url), json = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.json(); };
    const M = await RB.loadManifest(base), tse = await json(new URL('assets/roblox/anims/r6.json', base)).catch(() => null), byId = {};
    for (const e of Object.values(M.animations?.play ?? {})) if (e?.id && !(e.tse && tse?.[e.tse])) { const c = await json(new URL(`assets/roblox/anims/${e.id}.json`, base)).catch(() => null); if (c) byId[e.id] = c; }
    REG = RC.rbxRegistry({tse, byId}, M.animations?.play, {r2c: true}); const have = Object.entries(REG._sources);
    (LOG.motion ??= []).push(`the locked R2c stack: rbxRegistry r2c, ${have.length} Roblox clips (${have.map(([k, v]) => k + ' = ' + v).join(', ')}); spring6 poses + crowdTracks; r6clips IDLE_VARIANTS`);
    if (!have.length) errors.push('acts: no Roblox clips in the clip cache (assets/roblox/anims): the locked movement cannot play (r6clips stand-ins are not the approved motion)'); }
  L.setSun?.();
  // ---- anchors (board origin + the engine azimuth of the board's -z), one per scene ----
  const {DRESS} = HW ? await import('./dress.js') : {DRESS: null}, SETS2 = HW && L.SETSR ? (await import('./sets2.js')).SETS2 : null, TD = HW ? await import('../../../parts/tierdeck.js') : null; wctx.TD = TD;
  const tierG = t => L.stalk.tiers.find(g => g.name === 'tier-' + t);
  const ANCH = {};
  function anchorOf(sc) { if (ANCH[sc]) return ANCH[sc]; let A = null;
    if (sc === 'RT' || sc === 'SK') { if (!DRESS) throw new Error(`layout: scene ${sc} needs the hookworld page`); A = {o: [0, 0, 0], az: L.sunAz() + 35 + DRESS.square.az}; }
    else if (sc.startsWith('TI-')) { const t = sc.slice(3), g = tierG(t), isl = L.SETSR?.islands?.[t]; if (!g || !isl || !SETS2) throw new Error(`layout: tier ${t} is not on this page`); g.updateMatrixWorld(true);
      const w = g.getWorldPosition(new T.Vector3()); A = {o: [w.x, w.y + isl.pad.floor, w.z], az: L.sunAz() + SETS2.tiers[t].az, tier: t, g, pad: isl.pad}; }
    else if (sc === 'LF') { if (!L.worldSpot) throw new Error('layout: LF needs rig3c &world=1'); L.giantStage?.(); const w = L.worldSpot(); A = {o: [w.gc.x, w.top, w.gc.z], az: 0, top: w.top}; }
    else throw new Error('layout: unknown scene ' + sc);
    return (ANCH[sc] = A); }
  // ---- the bark (stalk surface) along a radial: the surface radius at (azimuth from the axis, world y) ----
  const bark = []; L.stalk?.stalk?.traverse(m => { if (m.isMesh) bark.push(m); }); const rc = new T.Raycaster();
  function barkR(ax, az, y) { const d = [Math.sin(az), Math.cos(az)], far = 900; rc.set(new T.Vector3(ax[0] + d[0] * far, y, ax[2] + d[1] * far), new T.Vector3(-d[0], 0, -d[1])); rc.far = far; const h = rc.intersectObjects(bark, false)[0]; return h ? Math.hypot(h.point.x - ax[0], h.point.z - ax[2]) : null; }
  function groundY(x, z, y0) { const objs = L.groundObjs?.() ?? []; if (!objs.length) return null; rc.set(new T.Vector3(x, y0 + 30, z), new T.Vector3(0, -1, 0)); rc.far = 80; const h = rc.intersectObjects(objs, true)[0]; return h ? h.point.y : null; }
  // ---- placement of one board cast member (pure in the board data + the page's world): engine pos / yaw + deviations ----
  function place(id, sc, c, onLeaf = false, quiet = false) { const log = quiet ? () => {} : log0; const A = anchorOf(sc); let pos = toEngine(A, c.pos), dev = null; const yaw = yawEngine(A, c.yaw);
    if (sc === 'LF' && Math.abs(c.pos[1]) < .5) pos[1] += .3;   // feet on the top cloud (the giant page's own hero mark: top + .3)
    if (sc.startsWith('TI-') && Math.abs(c.pos[1]) < .5 && A.pad) { const w = A.g.getWorldPosition(new T.Vector3()), lx = pos[0] - w.x, lz = pos[2] - w.z; if (TD.walkable(A.pad, lx, lz)) { const y = w.y + TD.standH(A.pad, lx, lz); if (Math.abs(y - pos[1]) > .05) { log(id, `${c.who} feet on the cloud top (${(y - pos[1]).toFixed(2)} stud)`); dev = [0, y - pos[1], 0]; } pos[1] = y; } else log(id, `${c.who} stands off the walkable deck (board mark kept)`); }
    if ((sc === 'RT' || sc === 'SK') && Math.abs(c.pos[1]) < .5) { const y = groundY(pos[0], pos[2], 0); if (y != null && Math.abs(y) < 3) pos[1] = y; }
    // the bark: a climber on the surface (+.9), anyone inside it pushed out (hard gate: actor in bark)
    const g0 = dev, ax = A.o, az = Math.atan2(pos[0] - ax[0], pos[2] - ax[2]), r = Math.hypot(pos[0] - ax[0], pos[2] - ax[2]), rb = bark.length && r < 420 ? barkR(ax, az, pos[1] + 2.5) : null;
    if (rb != null && (r < rb + .7 || (CLIMBING.has(c.pose) && c.pos[1] > 1.5 && r > rb + 1.6 && !onLeaf))) { const r2 = rb + .9, d = r2 - r; pos = [ax[0] + Math.sin(az) * r2, pos[1], ax[2] + Math.cos(az) * r2]; dev = [Math.sin(az) * d, g0?.[1] ?? 0, Math.cos(az) * d];
      log(id, `${c.who} ${r < rb ? 'inside the bark' : 'off the bark (climbing)'}: moved ${d.toFixed(2)} studs radially to the bark surface${Math.abs(d) > 1.5 ? ' (OVER the 1.5 limit)' : ''}`); }
    return {pos, yaw, dev}; }
  // ---- the cast (built once per page): the hero, the roles (cast5 strict), townsfolk groups (dress crowd builder), the giant ----
  const roles = {}, need = new Set(), crowds = {}, cutsHere = here.map(s => s.lay);
  for (const z of cutsHere) for (const c of z.insCast ?? z.cast) if (!['hero', 'town', 'giant'].includes(c.who)) need.add(c.who); if (!HW && cutsHere.some(z => (z.insCast ?? z.cast).some(c => c.who === 'town'))) need.add('new13');
  if (V3 && cutsHere.some(z => (z.insCast ?? z.cast).some(c => acting(z, c)))) need.add('new13');   // v3: a 'town' extra with acts = the NEW13 cast actor (the instanced crowd cannot walk / climb)
  for (const r of need) { try { roles[r] = await host.castActor(r); } catch (e) { errors.push(`layout: cast ${r}: ${e.message}`); } }
  const actorOf = who => who === 'hero' ? L.hero : roles[who] ?? null;
  // townsfolk: one dress crowd group per board shot (the board's spots; poses from look5 CROWD_POSES; the scene's scarf), hidden until its cut
  for (const z of cutsHere) { const key = `${z.n}|${z.scene}`, town = (z.insCast ?? z.cast).filter(c => c.who === 'town' && !acting(z, c)); if (!town.length || crowds[key] || !HW) continue;
    if (!L.crowdAt) { errors.push('layout: no crowd builder on this page (dress.js crowdAt)'); break; }
    const spots = town.map(c => { const p = place(`S${String(z.n).padStart(2, '0')}`, z.scene, c); return {x: p.pos[0], y: p.pos[1], z: p.pos[2], yaw: p.yaw * D, pose: CROWD_POSE[c.pose] ?? 'idle', ...(z.townFaces && c.face ? {face: faceOf2('new13', c.face)} : {})}; });   // REEL v2B (opt-in lay.townFaces): each extra wears its board face (the cast's face table)
    try { const g = await L.crowdAt(scene, spots, SCARF(z.scene), 'board-' + z.n); g.visible = false; crowds[key] = g; } catch (e) { errors.push(`layout: town crowd shot ${z.n}: ${e.message}`); } }
  // props (the board's `props`): the first leaf (the stalk's own leaf geometry, as dress.js bigLeaf), the puddle (parts/tierprops.js); the rest = logged stand-ins
  const PROPS = {}; async function propOf(kind, sc) { const key = kind + '|' + sc; if (key in PROPS) return PROPS[key]; let g = null;
    if (kind === 'firstleaf' && HW && L.stalk?.leaves) { const A = anchorOf(sc), hb = toEngine(A, [20.9, 7.2, -148.5]), az = Math.atan2(hb[0] - A.o[0], hb[2] - A.o[2]), y = 7, rb = barkR(A.o, az, y) ?? 150, n = new T.Vector3(Math.sin(az), 0, Math.cos(az)), lift = -2 * D,
        len = Math.max(16, Math.hypot(hb[0] - A.o[0], hb[2] - A.o[2]) - rb + 7);   // the board's first leaf (layout.py leaf(7, az 172)): rooted on the REAL bark, long enough to carry the hero's board mark
      const out = new T.Vector3(n.x * Math.cos(lift), Math.sin(lift), n.z * Math.cos(lift)).normalize(), side = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), out).normalize(), up = new T.Vector3().crossVectors(out, side).normalize();
      g = new T.Mesh(L.stalk.leaves.geometry, L.stalk.leaves.material); g.name = 'board-firstleaf'; g.castShadow = g.receiveShadow = true; g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(out, up, side.clone().negate()));
      g.position.set(A.o[0] + n.x * (rb - 1.2), y - .6, A.o[2] + n.z * (rb - 1.2)); g.scale.setScalar(len); scene.add(g); }
    else if (kind === 'puddle' && HW) { const {puddles} = await import('../../../parts/tierprops.js'), p = toEngine(anchorOf(sc), [-2, .06, -196]); g = puddles(T, [[p[0], p[1], p[2], 3.2], [p[0] + 3.5, p[1], p[2] - 2, 1.6]]); scene.add(g); }
    if (g) g.visible = false; return (PROPS[key] = g); }
  const STANDIN_PROP = {birthday: 'birthday balloons (no balloon prop in the kit)', notches: 'climb notches on the bark (not in the kit)', bighand: "the giant's open hand stands in (openHand pose)", tub: 'the roof tub does not slide off (static on the palace roof, scaled up)', empty: null};
  for (const z of cutsHere) for (const k of z.props ?? []) await propOf(k, z.scene);
  // ---- BOARD v2 props (opt-in): 'ladder' | 'plank' | 'balloons' | 'notches' | 'tub' (the Gold roof tub, state tubSlide) or {kind, pos (board), yaw (board), ...builder options} ----
  const PROP2 = new Set(['ladder', 'plank', 'balloons', 'notches', 'tub', 'tubslide']), P2B = {};
  function props2(id, z, A, cast, undo) { const list = [...(z.props ?? [])]; if (z.state?.tubSlide != null && !list.some(k => (k?.kind ?? k) === 'tub' || (k?.kind ?? k) === 'tubslide')) list.push('tub');   // v2: state.tubSlide alone brings the tub
    for (const k of list) { const o = typeof k === 'object' ? k : {kind: k}; if (!PROP2.has(o.kind)) continue;
      if (o.kind === 'tub' || o.kind === 'tubslide') { const gold = L.SETSR?.dress?.('gold', 0), tub = gold?.tub, cs = gold?.crest; if (!tub) { log(id, 'MISSING prop tub: the Gold roof tub is not on this page'); continue; }
        const st = tub.userData.slide; if (!st) { tub.updateMatrixWorld(true); } const tw = tub.getWorldPosition(new T.Vector3()), cc = cs ? new T.Box3().setFromObject(cs).getCenter(new T.Vector3()) : tw.clone().add(new T.Vector3(1, 0, 0)), dir = [tw.x - cc.x, 0, tw.z - cc.z];
        const bb = cs ? new T.Box3().setFromObject(cs) : null, run = bb ? Math.max(4, Math.min(30, Math.abs(dir[0]) > Math.abs(dir[2]) ? (dir[0] > 0 ? bb.max.x - tw.x : tw.x - bb.min.x) : (dir[2] > 0 ? bb.max.z - tw.z : tw.z - bb.min.z)) + 1.5) : 8;
        cur_tub = {tub, ctx: {dir, run}}; undo.push(() => P2.tubSlide(T, tub, 0, {dir, run})); log(id, `prop tub: the Gold roof tub slides (tubSlide ${JSON.stringify(z.state?.tubSlide ?? 0)}, run ${run.toFixed(1)} studs to the roof edge)`); continue; }
      const who = cast.find(c => c.who === 'hero') ?? cast[0], bp = o.pos ?? who?.pos ?? z.cam.look, ax = A.o, g = P2[o.kind](T, o); g.name = 'lfw-' + o.kind; let pos, yaw;
      const e0 = toEngine(A, bp), az = Math.atan2(e0[0] - ax[0], e0[2] - ax[2]), rb = barkR(ax, az, e0[1] + 2.5) ?? Math.hypot(e0[0] - ax[0], e0[2] - ax[2]), out = [Math.sin(az), 0, Math.cos(az)];
      if (o.pos && o.yaw != null) { pos = e0; yaw = yawEngine(A, o.yaw) * D; }
      else if (o.kind === 'ladder') { pos = [ax[0] + out[0] * (rb + 3.4), e0[1], ax[2] + out[2] * (rb + 3.4)]; yaw = az; }              // the foot 3.4 studs out from the bark, leaning in (local -z = into the bark)
      else if (o.kind === 'notches') { pos = [ax[0] + out[0] * (rb + .1), e0[1] - 1, ax[2] + out[2] * (rb + .1)]; yaw = az; }           // on the bark surface, out of it = +z
      else if (o.kind === 'plank') { pos = [e0[0], e0[1] - .35, e0[2]]; yaw = az + Math.PI / 2; }                                       // under the feet, along the bark (the bridge to the next leaf)
      else { pos = [e0[0] + out[2] * .9, e0[1] + 3.1, e0[2] - out[0] * .9]; yaw = az; }                                                 // balloons: the strings meet at the hand
      g.position.set(...pos); g.rotation.y = yaw; scene.add(g); g.updateMatrixWorld(true); undo.push(() => { scene.remove(g); }); (P2B[id] ??= []).push({kind: o.kind, obj: g});
      log(id, `prop ${o.kind} (v2 primitive) at engine ${pos.map(v => v.toFixed(1))}${o.pos ? ' (board mark)' : ' (default: the ' + (who?.who ?? 'look') + '\'s mark' + (['ladder', 'notches'].includes(o.kind) ? ', on the bark' : '') + ')'}`); } }
  let cur_tub = null; const emptyUndo = [];
  // ---- the MATCH GATE (opt-in: the board shot's `expect`): measured boxes (ID buffer) of the current frame ----
  function targetsOf(z) { const tg = {}, reg = () => W2.registry(wctx), gp = () => W2.giantParts(wctx);
    for (const e of z.expect ?? []) { const id = e.id;
      if (id === 'hero') tg[id] = {objects: [L.hero.root]};
      else if (roles[id]) tg[id] = {objects: [roles[id].root]};
      else if (id.startsWith('giant.')) { const P = gp(), k = id.slice(6), b = k === 'hand' ? (P?.handR ?? P?.handL) : k === 'arm' ? (P?.armR ?? P?.armL) : P?.[k]; if (b) tg[id] = {proxies: [b], exclude: [L.giant.group]}; }
      else if (id === 'giant' && L.giant) tg[id] = {objects: [L.giant.group]};
      else if (id.startsWith('set:')) { const n = id.slice(4), R = reg(), u = R.units.find(q => q.name === n) ?? R.leaves.find(q => q.name === n); if (u) tg[id] = {proxies: [{c: u.c, s: u.s, yaw: u.yaw}], exclude: u.objs};
        else if (R.units.some(q => q.split === n)) { const us = R.units.filter(q => q.split === n); tg[id] = {proxies: us.map(q => ({c: q.c, s: q.s, yaw: q.yaw})), exclude: us[0].objs}; } }
      else if (id === 'town' || id === 'crowd') { const g = Object.entries(crowds).find(([k]) => k.startsWith(z.n + '|'))?.[1]; if (g) tg[id] = {objects: [g], untinted: true}; }   // REEL v2B: every part of the extras (legs, scarves, hair), as the cast
      if (!tg[id]) log(z.idd ?? '', `MATCH: expect ${id} has no object on this page`); }
    return tg; }
  function matchNow(z, L0) { const m = W2.idMeasure(wctx, targetsOf(z)); return matchShot(z.expect, m, {std: L0.std, mean: L0.mean}); }
  // ---- HIDE-NEAR (opt-in, layout v2: lay.hideNear = R studs; CLAY v2b): a DRESSED extra (the Roots square crowd, the tier crowds: dress-crowd-*, never the board's
  // own townsfolk dress-crowd-board-*) within R studs of the lens, or standing between the lens and a cast member (chest / head), is hidden for the cut
  // (its instances zero-scaled; restored on the next cut). cams = the lens at the cut's start and end of move. Logged per cut (never silent).
  const cast0Who = b => b.who ?? 'cast';
  const shownUp = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  function hideNearNow(id, R, cams, targets) { const out = {hidden: [], undo: []}, groups = []; scene.traverse(o => { if (o.isGroup && /^dress-crowd-(?!board-)/.test(o.name ?? '') && shownUp(o)) groups.push(o); });
    const V = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), IM = new T.Matrix4(), W = new T.Matrix4(), Z = new T.Matrix4().makeScale(0, 0, 0), P = new T.Vector3();
    for (const g of groups) { g.updateMatrixWorld(true); const heads = [];
      g.traverse(m => { if (!m.isInstancedMesh || !/:head$/.test(m.name)) return; for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, IM); W.multiplyMatrices(m.matrixWorld, IM); P.setFromMatrixPosition(W); if (W.getMaxScaleOnAxis() > 1e-6) heads.push(P.toArray()); } });
      const hid = [];
      for (const h of heads) { const axis = [0, 1, 2, 3, 4].map(k => [h[0], h[1] + .6 - k * 1.25, h[2]]); let why = null;
        for (const c of cams) { const d = Math.min(...axis.map(a => V(a, c))); if (d < R) { why = `${d.toFixed(1)} studs from the lens`; break; } }
        if (!why) search: for (const c of cams) for (const t of targets) { const ct = t.p.map((v, i) => v - c[i]), L2 = ct[0] ** 2 + ct[1] ** 2 + ct[2] ** 2, Lt = Math.sqrt(L2);
          for (const a of axis) { const u = ((a[0] - c[0]) * ct[0] + (a[1] - c[1]) * ct[1] + (a[2] - c[2]) * ct[2]) / L2; if (!(u > 0 && u < 1) || V(a, c) > Lt - 1) continue;
            const q = c.map((v, i) => v + ct[i] * u); if (V(a, q) < 1.5) { why = `between the lens and ${t.who}`; break search; } } }
        if (why) hid.push({h, why}); }
      if (!hid.length) continue;
      g.traverse(m => { if (!m.isInstancedMesh) return; const saved = [];
        for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, IM); W.multiplyMatrices(m.matrixWorld, IM); P.setFromMatrixPosition(W);
          if (hid.some(({h}) => Math.hypot(P.x - h[0], P.z - h[2]) < 2.2 && P.y > h[1] - 6 && P.y < h[1] + 1.5)) { saved.push([k, IM.clone()]); m.setMatrixAt(k, Z); } }
        if (saved.length) { m.instanceMatrix.needsUpdate = true; out.undo.push(() => { for (const [k, M0] of saved) m.setMatrixAt(k, M0); m.instanceMatrix.needsUpdate = true; }); } });
      for (const {h, why} of hid) { const b = fromEngine(cur?.A ?? {o: [0, 0, 0], az: 0}, h); out.hidden.push({crowd: g.name, board: b.map(v => +v.toFixed(1)), why}); } }
    return out; }
  // ---- cut state ----
  let cur = null;
  const shotAt = f => shots.findLast(s => f >= s.start) ?? shots[0];
  const managed = () => [...Object.values(roles), L.hero].filter(Boolean);
  function hideAll() { for (const a of managed()) a.root.visible = false; for (const g of Object.values(crowds)) g.visible = false; for (const g of Object.values(PROPS)) if (g) g.visible = false;
    for (const k of Object.values(host.actors?.().kids ?? {})) if (k?.root) k.root.visible = false;
    const rc0 = scene.getObjectByName('dress-crowd-roots'); if (rc0) rc0.visible = true; }
  function close() { if (cur) { try { cur.r?.after?.(); } catch (e) { errors.push('after: ' + e.message); } for (const f of (cur.undo2 ?? []).reverse()) { try { f(); } catch (e) { errors.push('undo: ' + e.message); } } } cur = null; }
  function setupCut(s, f, w, h) { const z = s.lay, id = s.id, t = (f - s.start) / fps, uShot = Math.min(1, Math.max(0, (f / fps - z.shotT0) / Math.max(.05, z.shotDur)));
    host.prep(w, h);
    if (z.hook) {   // the approved hook tile (R1a static; R2b / R3b move in u), then the board's punch (fov) + roll
      if (!TILES[z.hook]) throw new Error(`${id}: hook tile ${z.hook} is not on this page`);
      if (!cur || cur.id !== id) { close(); hideAll(); cur = {id, hook: true}; log(id, `hook tile ${z.hook} (approved), as it is` + (z.fovK < 1 ? `; punch ${Math.round((1 - z.fovK) * 100)} % on ${z.word}` : '') + (z.cam.roll ? `; board roll ${z.cam.roll}°` : '')); }
      for (const a of Object.values(roles)) a.root.visible = false;
      const r = TILES[z.hook].f(z.hook === 'R1a' ? undefined : uShot); cur.r = r; camera.fov = 2 * Math.atan(Math.tan(camera.fov * D / 2) * z.fovK) / D; if (z.cam.roll) camera.rotateZ(z.cam.roll * D);
      if (V2 && z.bookend && z.move === 'rise') { const k = uShot * uShot * (3 - 2 * uShot); camera.position.y += MOVE.rise.rise * 220 * k; if (!cur.bookendLog) { cur.bookendLog = true; log(id, `bookend: the R1a set-up + the board's rise (${(MOVE.rise.rise * 220).toFixed(1)} studs up over the shot); the waving giant is on the Last Floor page, not on the base page (fix list)`); } }
      camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); scene.updateMatrixWorld(true);
      return {r: {...r, focus: r.focus ?? 50}, post: {dofK: dofOfSize(SIZE[z.size] ?? 'ms'), focus: r.focus ?? 50, bloom: 1, ...(TIERLIGHT[z.light] ?? {})}}; }
    if (!cur || cur.id !== id) { close(); hideAll(); const A = anchorOf(z.scene), cast = z.insCast ?? z.cast, staged = [], devs = [];
      if (HW) { L.aerial?.set?.(1); L.showTownSide?.(0, 115); } else L.giantStage?.(GIANT_POSE[(V2 && z.giant) || (cast.find(c => c.who === 'giant')?.pose) || 'hug'] ?? 'hugLow');
      if (V2 && !HW && z.giant && L.giant) { const sm = z.giant === 'wave' ? 1 : 0; P2.giantSmile(T, L.giant, sm); log(id, `giant: board ${z.giant} (${GIANT_POSE[z.giant] ?? z.giant}), where the page stands him; face ${sm ? 'the v2 giant smile (the wave = the ending smile)' : 'his own'}`); }
      if (!HW && (z.props ?? []).includes('bighand')) { L.giantStage?.('openHand'); log(id, STANDIN_PROP.bighand); }
      if ((z.props ?? []).includes('empty')) { const nm = V2 && z.scene.startsWith('TI-') ? 'dress-crowd-' + z.scene.slice(3) : 'dress-crowd-roots', rc0 = scene.getObjectByName(nm); if (rc0) { const was = rc0.visible; rc0.visible = false; if (nm !== 'dress-crowd-roots') emptyUndo.push(() => { rc0.visible = was; }); }
        log(id, rc0 ? `the place emptied (the dressed crowd ${nm} hidden), as the board` : `empty: no dressed crowd ${nm} on this page (nothing to hide)`); }
      let townAlt = 0;
      for (const c of cast) { if (c.who === 'giant') { const g = L.giant?.group; if (g) { const gp = g.getWorldPosition(new T.Vector3()).toArray(), bp = toEngine(A, c.pos); log(id, `giant: the locked hug stays where the page stands him (board mark ${Math.hypot(gp[0] - bp[0], gp[2] - bp[2]).toFixed(0)} studs away horizontally, ${(gp[1] - bp[1]).toFixed(0)} vertically); pose ${GIANT_POSE[c.pose] ?? c.pose}; face: ${V2 ? (c.face === 'smile' || c.face === 'happy' ? 'the v2 giant smile (mouth-corner bones, lfprops.js giantSmile)' : 'the giant\'s own') : 'the giant\'s own (no face set)'}`); if (V2 && L.giant) P2.giantSmile(T, L.giant, c.face === 'smile' || c.face === 'happy' ? 1 : 0); } continue; }
        if (c.who === 'town' && HW && !acting(z, c)) { const g = crowds[`${z.n}|${z.scene}`]; if (g) { g.visible = true; } continue; }
        const who = c.who === 'town' ? 'new13' : c.who, a = actorOf(who); if (!a) { errors.push(`${id}: cast ${c.who} missing`); log(id, `MISSING cast ${c.who}`); continue; }
        if (c.who === 'town') log(id, acting(z, c) ? 'v3: the acting town kid = the NEW13 cast actor (the instanced crowd cannot walk / climb)' : 'town kid = the NEW13 cast actor (stand-in: no crowd builder on the giant page)');
        const p = place(id, z.scene, c, (z.props ?? []).includes('firstleaf') && c.who === 'hero'); if (p.dev) devs.push({who: c.who, at: c.pos, dev: p.dev}); const verb = (z.insPose?.[c.who]) ?? POSE[c.pose] ?? 'idle';
        a.root.visible = true; staged.push({a, pos: p.pos, yaw: p.yaw * D, verb, k: staged.length, who: c.who, c, onLeaf: (z.props ?? []).includes('firstleaf') && c.who === 'hero', face: c.face}); try { setFace6(a, V2 ? faceOf2(c.who === 'town' ? 'new13' : c.who, c.face) : FACE[c.face] ?? 'neutral'); } catch (e) { log(id, `face ${c.face}: ${e.message}`); }
        if (!POSE[c.pose]) log(id, `pose ${c.pose}: no clip (idle)`); }
      if (cast.some(c => c.who === 'town') && HW) log(id, `${cast.filter(c => c.who === 'town').length} townsfolk = the dressed crowd figures (look5 poses ${[...new Set(cast.filter(c => c.who === 'town').map(c => CROWD_POSE[c.pose] ?? 'idle'))].join('/')}; ${z.townFaces ? 'board faces ' + cast.filter(c => c.who === 'town').map(c => c.face ?? '-').join('/') : 'Face Pack mix, faces not set per person'}; ${SCARF(z.scene)} scarves)`);
      const undo2 = [...emptyUndo.splice(0)]; if (V2) props2(id, z, A, cast, undo2);
      for (const k of z.props ?? []) { if (V2 && (typeof k === 'object' || PROP2.has(k))) continue; const g = PROPS[k + '|' + z.scene]; if (g) g.visible = true; else if (STANDIN_PROP[k]) log(id, 'STAND-IN prop: ' + STANDIN_PROP[k]); }
      // the camera follows a pushed-out actor it is looking at (rigid: the board picture kept), else stays exactly at the board's
      const lk = z.cam.look, near = x => Math.hypot(lk[0] - x.at[0], lk[1] - x.at[1] - 3, lk[2] - x.at[2]), hit = devs.filter(x => near(x) < 12).sort((a, b) => near(a) - near(b))[0]; const shift = hit?.dev ?? [0, 0, 0];   // the subject = the moved actor nearest the board's look point
      if (hit) log(id, `camera moved ${Math.hypot(...shift).toFixed(2)} studs with ${hit.who} (rigid: the framing kept)${Math.hypot(...shift) > 1.5 ? ' (OVER the 1.5 limit)' : ''}`);
      cur = {id, A, staged, shift, camFix: null, tiltTo: z.tilt?.to ?? null, uLand: z.tilt?.uLand ?? 1, heroOn: staged.some(b => b.a === L.hero), undo2, clear: V2 && z.clear != null ? +z.clear || CLEAR.r : null, tub: cur_tub, scene: z.scene}; cur_tub = null;
      if (V3 && z.v3) setupActs(id, z, cur); }
    if (cur.acts) stepActs(z, cur, f / fps - z.shotT0);
    L.hero.root.visible = cur.heroOn;   // the page's prep shows the hero every frame: only where the board has him
    // acting: the clip sampled in time (never one held pose)
    for (const b of cur.staged) { if (b.plan) continue; applyPoseSample(b.a, samplePose(b.verb, t + b.k * .37), {position: b.pos, yaw: b.yaw}); b.a.root.updateMatrixWorld(true); }
    if (cur.acts?.crowds.length) { const subj = cur.acts.subject?.(), tt = f / fps - z.shotT0; for (const ca of cur.acts.crowds) ca.update(tt, subj); }
    // the camera: the board's, through the anchor (+ the rigid actor shift, + a logged ≤ 1.5 stud clearance fix)
    const P = camAt(z.cam, z.move, uShot, {tiltTo: cur.tiltTo, uLand: cur.uLand, fovK: z.fovK}), A = cur.A, sh = cur.shift, fix = cur.camFix ?? [0, 0, 0];
    const pos = toEngine(A, P.pos).map((v, i) => v + sh[i] + fix[i]), look = toEngine(A, P.look).map((v, i) => v + sh[i] + fix[i]);
    camera.position.set(...pos); camera.up.set(0, 1, 0); camera.lookAt(...look); camera.fov = P.vfov; if (P.roll) camera.rotateZ(P.roll * D);
    camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); scene.updateMatrixWorld(true);
    if (cur.camFix == null) { cur.camFix = [0, 0, 0]; const cl = host.clearance?.()?.min;   // HARD gate: the camera inside geometry -> back along the view ray, then up, ≤ 1.5 studs
      if (typeof cl === 'number' && cl < .3) { const fw = new T.Vector3(...look).sub(new T.Vector3(...pos)).normalize(); let done = false;
        for (const step of [[-.5, 0], [-1, 0], [-1.5, 0], [0, .75], [0, 1.5], [-1, 1]]) { const d = fw.clone().multiplyScalar(step[0]).add(new T.Vector3(0, step[1], 0)); camera.position.set(...pos).add(d); camera.updateMatrixWorld(true); const c2 = host.clearance?.()?.min;
          if (c2 === '>4' || c2 >= .3) { cur.camFix = d.toArray(); log(id, `camera inside geometry (${cl} stud): moved ${d.length().toFixed(2)} studs (${step[0] ? 'back along the view ray' : ''}${step[1] ? ' up' : ''})`); done = true; break; } }
        if (!done) log(id, `camera inside geometry (${cl} stud): no fix within 1.5 studs (left at the board mark)`);
        camera.position.set(...pos.map((v, i) => v + cur.camFix[i])); camera.lookAt(...look.map((v, i) => v + cur.camFix[i])); if (P.roll) camera.rotateZ(P.roll * D); camera.updateMatrixWorld(true); } }
    if (V2 && z.hideNear != null && !cur.hideDone) { cur.hideDone = true; const P1 = camAt(z.cam, z.move, 1, {tiltTo: cur.tiltTo, uLand: cur.uLand, fovK: z.fovK}), end = toEngine(A, P1.pos).map((v, i) => v + sh[i] + cur.camFix[i]);
      const targets = cur.staged.flatMap(b => { const k = b.a.root.scale?.y || 1, who = cast0Who(b); return [2.6, 4.4].map(y => ({who, p: [b.pos[0], b.pos[1] + y * k, b.pos[2]]})); });
      const H = hideNearNow(id, z.hideNear, [camera.position.toArray(), end], targets); cur.undo2.push(...H.undo); cur.hidden = H.hidden;
      log(id, H.hidden.length ? `hide-near (${z.hideNear} studs): ${H.hidden.length} dressed extra(s) hidden: ` + H.hidden.map(q => `${q.crowd.replace('dress-crowd-', '')} at board ${q.board.join(',')} (${q.why})`).join('; ') : `hide-near (${z.hideNear} studs): no dressed extra near the lens or in front of the cast`); }
    if (cur.acts?.fill) cur.acts.fill.rig.set(camera.position.toArray(), cur.acts.subject?.() ?? look, cur.acts.fill.spec);
    const focus = Math.hypot(...look.map((v, i) => v - pos[i]));
    if (V2 && cur.tub && z.state?.tubSlide) { const [k0, k1] = [].concat(z.state.tubSlide).length > 1 ? z.state.tubSlide : [0, +z.state.tubSlide]; P2.tubSlide(T, cur.tub.tub, k0 + (k1 - k0) * uShot, cur.tub.ctx); }
    if (cur.clear != null && !cur.cleared) { cur.cleared = true; const C = W2.cloudClear(wctx, {pos: camera.position.toArray(), look}, cur.clear); cur.undo2.push(C.undo); log(id, C.log);
      if (HW && L.aerial?.set) { L.aerial.set(CLEAR.haze); cur.undo2.push(() => L.aerial.set(1)); log(id, `haze x${CLEAR.haze} for the cut (cloud clear)`); } }
    return {r: {focus, fogGate: !HW && cur.clear == null, dressed: true}, post: {dofK: dofOfSize(SIZE[z.size] ?? 'ms'), focus, bloom: 1, ...(TIERLIGHT[z.light] ?? {})}}; }
  // ---- MOTION KIT (v3): plans per board shot (shared by its cuts), the alive layer on every cast member + dressed / board extra, the light fill, the gate ----
  const PLANS = new Map(), CROWD_ALIVE = new Map(); let FILL = null;
  function planOf(id, z) { const key = `${z.n}|${z.scene}`; if (PLANS.has(key)) return PLANS.get(key); const cast = (z.insCast ?? z.cast).filter(c => c.who !== 'giant' && (c.who !== 'town' || acting(z, c)) && Array.isArray(c.pos));
    const seen = new Set(), list = cast.map(c => ({...c, who: c.who === 'town' ? 'new13' : c.who})).filter(c => !seen.has(c.who) && seen.add(c.who));
    const builds = Object.fromEntries(list.map(c => [c.who, actorOf(c.who)?.build ?? 'adult_m']));
    const R = AK.planCast(list, {words: (z.words ?? []).map(w => ({n: w.n, t: w.t - z.shotT0})), dur: z.shotDur, seed: z.n, reg: REG, builds}); for (const e of R.errors) log(id, 'ACTS HARD: ' + e); for (const e of R.soft) log(id, 'acts: ' + e);
    const n = list.reduce((a, c) => a + (c.act?.length ?? 0), 0); log(id, `acts (v3): ${n} step(s) on ${list.filter(c => c.act?.length).map(c => c.who).join(', ') || 'nobody'}; idle = rbx_idle + IDLE_VARIANT on ${list.length} cast`);
    for (const P of Object.values(R.plans)) { const parts = [];
      for (const m of P.moves) parts.push(m.kind === 'walk' ? `walk ${m.standIn ? 'STAND-IN r6clips' : 'gait rbx_walk'} ${m.dist.toFixed(2)} studs, ${m.speed.toFixed(2)} studs/s (rate ${(m.rate ?? 1).toFixed(2)}), ${m.tb.toFixed(2)}-${m.tStop.toFixed(2)} s, start ${(m.startErr ?? 0).toFixed(3)} off`
        : `climb ${m.standIn ? 'STAND-IN r6clips' : 'rbx_climb'} dy ${m.dy}, ${m.v.toFixed(2)} studs/s (clip rate ${m.rate.toFixed(2)}), ${m.tb.toFixed(2)}-${m.tStop.toFixed(2)} s`);
      for (const g of P.gestures) parts.push(g.clip === 'handshake' ? `handshake with ${g.with} (aimArm, clasp gap ${g.clasp?.gap}, aim err ${g.aim?.hand}/${g.aim?.up})` : `${g.clip} → ${g.rbx ?? 'spring6 ' + (g.pose ?? []).join('+')} @ ${g.t0.toFixed(2)} s`);
      log(id, `motion ${P.who} (${P.build}, idle variant ${P.variant}): ${parts.join('; ') || 'idle'}${P.standIn.length ? ' | STAND-INS ' + P.standIn.join(',') : ''}`); }
    PLANS.set(key, R); return R; }
  function setupActs(id, z, C) { const R = planOf(id, z), crowdsA = [], undo = C.undo2;
    for (const b of C.staged) { const w = b.who === 'town' ? 'new13' : b.who; if (R.plans[w]) { b.plan = R.plans[w]; b.base = b.verb === 'idle' ? null : b.verb; } }
    const groups = []; scene.traverse(o => { if (o.isGroup && /^dress-crowd-/.test(o.name ?? '') && shownUp(o)) groups.push(o); });
    for (const g of groups) { let ca = CROWD_ALIVE.get(g); if (!ca) { try { ca = AK.crowdLife(T, g, {reg: REG, seed: 7 + CROWD_ALIVE.size}); CROWD_ALIVE.set(g, ca); } catch (e) { log(id, 'acts: crowd life ' + g.name + ': ' + e.message); continue; } } crowdsA.push(ca); undo.push(() => ca.reset()); }
    if (groups.length) { let mv = 0; for (let t = 0; t < z.shotDur; t += 1 / 30) mv = Math.max(mv, crowdsA.reduce((a, ca) => a + ca.moving(t), 0));
      log(id, `crowds (spring6 crowdTracks): ${crowdsA.map(ca => ca.members).reduce((a, b) => a + b, 0)} extras in ${crowdsA.length} group(s), clips ${[...new Set(crowdsA.flatMap(ca => ca.variants))].join('/')}, at most ${mv} moving at once in the cut`); }
    for (const b of C.staged) if (b.plan?.climber) { b.stance = AK.climbStance(REG, b.plan.build); log(id, `climb stance ${b.who}: ${b.stance.standoff} studs off the bark, lean ${AK.CLIMB.lean}° + the bark's own tilt (clip: nearest hand ${b.stance.hand.join('..')}, foot ${b.stance.foot.join('..')} forward; flat-wall worst ${b.stance.worst})`); }
    let fill = null; const LS = AK.lightOf(z.fill); if (LS) { FILL ??= AK.fillRig(T, scene, {sunI: 3.2}); fill = {rig: FILL, spec: LS}; undo.push(() => FILL.off()); log(id, `light fill ${LS.fill} (${LS.key}) toward the subject's face`); }
    const lead = C.staged.find(b => b.plan?.moves.length || b.plan?.gestures.length || b.plan?.turns.length) ?? C.staged[0];
    C.acts = {R, crowds: crowdsA, fill, subject: lead ? () => { const p = lead.a.root.position; return [p.x, p.y + AK.RIG.headC * (lead.a.root.scale.y || 1), p.z]; } : null}; }
  // the climber on the bark: the root at the stance standoff from the surface (radial, at the body's mid height), facing the stalk axis, tilted with the bark;
  // → the engine pos / yaw + the measured contact gaps (signed: < 0 = inside the bark) of the nearest hand and the nearest foot
  function barkStand(C, b, S) { const A = anchorOf(C.scene), k = b.a.root.scale.y || 1, pe = toEngine(A, S.pos), ax = A.o, az = Math.atan2(pe[0] - ax[0], pe[2] - ax[2]);
    const r0 = barkR(ax, az, pe[1] + 2.5 * k), rF = barkR(ax, az, pe[1] + .5 * k), rH = barkR(ax, az, pe[1] + 4.5 * k); if (r0 == null) return null;
    const tilt = rF != null && rH != null ? Math.atan2(rF - rH, 4 * k) : 0, r = r0 + b.stance.standoff * k, pos = [ax[0] + Math.sin(az) * r, pe[1], ax[2] + Math.cos(az) * r], yaw = az + Math.PI;
    return {pos, yaw, tilt, gaps: sample => { const c = AK.contactsOf(sample, b.plan.build, pos, yaw / D, k), g = p => { const a2 = Math.atan2(p[0] - ax[0], p[2] - ax[2]), rb = barkR(ax, a2, p[1]); return rb == null ? null : Math.hypot(p[0] - ax[0], p[2] - ax[2]) - rb; };
      const nearest = arr => arr.filter(v => v != null).sort((x, y) => x - y)[0] ?? null; return {hand: nearest([g(c.rightHand), g(c.leftHand)]), foot: nearest([g(c.rightFoot), g(c.leftFoot)])}; }}; }
  function stepActs(z, C, tt) { const out = [];
    for (const b of C.staged) { if (!b.plan) continue; const S = AK.sampleCast(b.plan, Math.max(0, tt), {reg: REG}); let pos, yaw, m = {who: b.who, sample: S.sample};
      const bs = S.climbing && b.stance ? barkStand(C, b, S) : null;
      if (bs) { pos = bs.pos; yaw = bs.yaw; S.sample.root.lean += bs.tilt; m.gaps = bs.gaps; m.tilt = bs.tilt; }
      else { const p = place(C.id, z.scene, {...b.c, pos: S.pos, yaw: S.yaw, pose: b.c.pose === 'climb' ? 'stand' : b.c.pose}, b.onLeaf, true); pos = p.pos; yaw = p.yaw * D; }
      b.now = {pos, yaw: yaw / D}; b.off = S.sample.offsets ?? null; applyPoseSample(b.a, S.sample, {position: pos, yaw}); b.a.root.updateMatrixWorld(true); m.pos = pos; m.yaw = yaw / D; m.k = b.a.root.scale.y || 1; out.push(m);
      const base = faceOf2(b.who === 'town' ? 'new13' : b.who, S.face ?? b.face), vv = AK.faceVariant(base, {blink: S.blink, dart: S.dart}), use = vv !== base && F6.packImage6(vv) ? vv : base;
      if (use !== b.faceNow) { try { setFace6(b.a, use); b.faceNow = use; } catch (e) { /* the base face stays */ } } }
    return out; }
  // MOTION AUDIT (plan): every frame of the cut (no draw): R6 joint gaps of every cast sample, the climbers' contact gaps on the bark, the handshake hands' distance
  async function motionAudit(s) { if (!cur?.acts) return null; const z = s.lay, R6 = await import('../../r6.js'), hs = []; const A = {frames: 0, jointGap: 0, climb: {}, hands: {}};
    for (const P of Object.values(cur.acts.R.plans)) for (const g of P.gestures) if (g.clip === 'handshake' && !g.partner) hs.push([P.who, g.with, g.t0 + .3, g.t0 + g.dur - .15]);
    for (let f = s.start; f < s.start + s.frames; f++) { const tt = f / fps - z.shotT0, ms = stepActs(z, cur, tt); A.frames++;
      for (const m of ms) { A.jointGap = Math.max(A.jointGap, ...Object.values(R6.jointGaps(m.sample, cur.acts.R.plans[m.who === 'town' ? 'new13' : m.who]?.build ?? 'adult_m')));
        if (m.gaps) { const g = m.gaps(m.sample), q = A.climb[m.who] ??= {hand: [Infinity, -Infinity], foot: [Infinity, -Infinity], tilt: +(m.tilt / D).toFixed(1)}; for (const k of ['hand', 'foot']) if (g[k] != null) { q[k][0] = Math.min(q[k][0], g[k]); q[k][1] = Math.max(q[k][1], g[k]); } } }
      for (const [a, b, t0, t1] of hs) { if (tt < t0 || tt > t1) continue; const ma = ms.find(m => (m.who === 'town' ? 'new13' : m.who) === a), mb = ms.find(m => (m.who === 'town' ? 'new13' : m.who) === b); if (!ma || !mb) continue;
        const ha = AK.contactsOf(ma.sample, cur.acts.R.plans[a].build, ma.pos, ma.yaw, ma.k).leftHand, hb = AK.contactsOf(mb.sample, cur.acts.R.plans[b].build, mb.pos, mb.yaw, mb.k).leftHand, d = Math.hypot(ha[0] - hb[0], ha[1] - hb[1], ha[2] - hb[2]);
        const q = A.hands[a + '+' + b] ??= [Infinity, -Infinity]; q[0] = Math.min(q[0], d); q[1] = Math.max(q[1], d); } }
    const r3 = v => +v.toFixed(3); A.jointGap = r3(A.jointGap); for (const q of Object.values(A.climb)) { q.hand = q.hand.map(r3); q.foot = q.foot.map(r3); } for (const k in A.hands) A.hands[k] = A.hands[k].map(r3);
    return A; }
  // GATE v3: the engine actor (as placed) on the FIRST frame vs its start mark, on the LAST frame vs its end mark (the same placement: deck / ground / bark)
  function gateActs(C, frame, tt = null) { const marks = tt == null ? AK.gateMarks(C.acts.R.plans)[frame] : Object.fromEntries(Object.values(C.acts.R.plans).map(P => [P.who, {pos: AK.posAt(P, Math.max(0, tt)), yaw: AK.yawAt(P, Math.max(0, tt))}])), meas = {}, exp = {};   // BOARD v3 (opt-in lay.cutGate): tt = the plan's marks at this frame
    for (const b of C.staged) { if (!b.plan || !b.now) continue; const m = marks[b.plan.who]; if (!m) continue; const climber = b.plan.moves.some(q => q.kind === 'climb') && (frame === 'last' || b.c.pose === 'climb');
      const e = place(C.id, C.scene, {...b.c, pos: m.pos, yaw: m.yaw, pose: climber ? 'climb' : b.c.pose}, b.onLeaf, true); meas[b.plan.who] = {pos: b.now.pos, yaw: b.now.yaw}; exp[b.plan.who] = {pos: e.pos, yaw: e.yaw}; }
    const G = AK.gateCheck(exp, meas, {frame}); return {pass: G.pass, fails: G.fails, marks: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, {pos: v.pos, yaw: +(+v.yaw).toFixed(1)}]))}; }
  // the exposure floor (as REEL 2): a cut whose first frame's luma mean is under .41 is lifted once (≤ 1.7×)
  function luma(w, h) { const c = renderer.domElement, g = document.createElement('canvas'); g.width = w; g.height = h; const x = g.getContext('2d'); x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data;
    let s = 0, s2 = 0, n = w * h, white = 0; for (let i = 0; i < n; i++) { const v = (.2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]) / 255; s += v; s2 += v * v; if (v > .93) white++; } const m = s / n; return {mean: +m.toFixed(3), std: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(3), white: +(white / n).toFixed(3)}; }
  function drawCut(w, h, r, post) { const t0 = post.trim ?? 1; host.draw(w, h, r, {...post, trim: t0 * (cur?.trimK ?? 1)});
    if (cur && cur.trimK == null) { const m = luma(36, 64).mean; cur.trimK = m < .41 ? +Math.min(1.7, Math.pow(.44 / Math.max(m, .05), 1.3)).toFixed(3) : 1; if (cur.trimK > 1) host.draw(w, h, r, {...post, trim: t0 * cur.trimK}); } }
  function renderFrame(f, w, h) { const t0 = performance.now(), s = shotAt(f); if (!mine(s)) throw new Error(`frame ${f} (${s.id}) is not on page ${spec.location}`);
    let info = null; try { const {r, post} = setupCut(s, f, w, h); renderer.info.reset?.(); drawCut(w, h, r, post); }
    catch (e) { errors.push(`${s.id} frame ${f}: ${e.message}`); log(s.id, 'RENDER ERROR: ' + e.message); info = e.message; renderer.setClearColor(0xff00ff, 1); renderer.clear(); }   // a loud magenta fail card, listed (never a silent fallback)
    return {ms: Math.round(performance.now() - t0), shot: s.id, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls, cam: camera.position.toArray().map(v => +v.toFixed(1)), ...(info ? {error: info} : {})}; }
  function limbGap(A, off = null) { if (!A?.pivots) return null; let worst = 0, at = null; for (const p of PIVOTS) { const pv = A.pivots[p], rest = A.restPositions?.[p]; if (!pv || !rest) continue; const o = off?.[p] ?? [0, 0, 0], d = pv.position.distanceTo(new T.Vector3(rest[0] + o[0], rest[1] + o[1], rest[2] + o[2])) * (A.root.scale.y || 1); if (d > worst) { worst = d; at = p; } } return {gap: +worst.toFixed(3), at}; }   // off: the R6 joint-mode pivot offsets the sample itself set (acts actors; their joints are gated by R6 jointGaps)
  async function planShot(i, w = 180, h = 320, opt = {}) { const s = shots[i], hard = [], soft = [], frames = [];   // CLAY v3 (opt-in opt.png): each of the 3 frames also returns its PNG
    for (const f of [s.start, s.start + Math.floor(s.frames / 2), s.start + s.frames - 1]) { let g;
      try { const {r, post} = setupCut(s, f, w, h); drawCut(w, h, r, post); const png = opt.png ? renderer.domElement.toDataURL('image/png') : null, Lm = luma(90, 160), cl = host.clearance?.() ?? {min: null}, lg = (cur?.staged ?? []).map(b => limbGap(b.a, b.off)).filter(Boolean).sort((a, b) => b.gap - a.gap)[0] ?? null;
        g = {f, luma: Lm, clear: cl.min, limb: lg, cam: camera.position.toArray().map(v => +v.toFixed(1)), fov: +camera.fov.toFixed(1), ...(png ? {png} : {}), ...(opt.png && cur?.hidden ? {hidden: cur.hidden} : {})};
        if (Lm.mean < .04 || Lm.std < .012) hard.push(`black / empty frame at ${f} (luma mean ${Lm.mean}, std ${Lm.std})`);
        if (typeof cl.min === 'number' && cl.min < .3) hard.push(`camera inside geometry at ${f} (nearest surface ${cl.min} stud)`); else if (typeof cl.min === 'number' && cl.min < 2) soft.push(`camera clearance ${cl.min} < 2 studs at ${f}`);
        if (lg && lg.gap > .3) hard.push(`detached limb at ${f} (${lg.at} ${lg.gap} stud off its socket)`);
        if (Lm.white > .3) soft.push(`white-out ${(Lm.white * 100).toFixed(0)} % at ${f}`); if (Lm.mean < .38) soft.push(`luma ${Lm.mean} < .38 at ${f}`);
        const fFirst = f === s.start, fLast = f === s.start + s.frames - 1, X = V3 && s.lay.v3 && fLast && s.lay.expectEnd ? s.lay.expectEnd : s.lay.expect;
        if (V2 && X?.length && f !== s.start + Math.floor(s.frames / 2)) { const M = matchNow({...s.lay, expect: X, idd: s.id}, Lm); g.match = M; for (const x of M.fails) hard.push(`MATCH at ${f}: ${x}`); }
        if (V3 && s.lay.v3 && cur?.acts && (fFirst || fLast)) { const G = gateActs(cur, fFirst ? 'first' : 'last', s.lay.cutGate ? f / fps - s.lay.shotT0 : null); g.gate3 = G; for (const x of G.fails) hard.push(`GATE v3 at ${f}: ${x}`); } }
      catch (e) { hard.push(String(e.message)); g = {f, error: e.message}; }
      frames.push(g); }
    let motion = null; if (V3 && s.lay.v3) { try { setupCut(s, s.start, w, h); motion = await motionAudit(s); if (motion) { log(s.id, 'MOTION AUDIT ' + JSON.stringify(motion));
        for (const [who, q] of Object.entries(motion.climb)) { const worst = Math.max(Math.abs(q.hand[0]), Math.abs(q.hand[1]), Math.abs(q.foot[0]), Math.abs(q.foot[1])); if (worst > .3) soft.push(`climb ${who}: a contact ${worst.toFixed(2)} stud off the bark (> 0.3)`); }
        for (const [pr, q] of Object.entries(motion.hands)) if (q[1] > .35) soft.push(`handshake ${pr}: the hands ${q[1].toFixed(2)} studs apart (> 0.35)`); if (motion.jointGap > .02) hard.push(`R6 joint gap ${motion.jointGap}`); } } catch (e) { soft.push('motion audit: ' + e.message); } }
    for (const m of LOG[s.id] ?? []) if (/RENDER ERROR|MISSING|ACTS HARD/.test(m)) hard.push(m);
    close(); return {id: s.id, ...(motion ? {motion} : {}), loc: spec.location, setup: `board ${s.lay.n} ${s.lay.name}`, move: s.move, size: s.size, hard: [...new Set(hard)], soft: [...new Set(soft)], frames, log: [...new Set(LOG[s.id] ?? [])], standin: s.lay.standin,
      ...(V2 && s.lay.expect?.length ? {match: {shot: s.lay.n, pass: !frames.some(q => q.match && !q.match.pass), first: frames[0]?.match ?? null, last: frames[2]?.match ?? null}} : {})}; }
  // ---- BOARD v2 PREP (opt-in): the clay frame of a cut (its FIRST frame) + its match; world.json of this page's scenes; the engine pixel boxes for the export self-check ----
  function clayShot(i, w = 270, h = 480) { const s = shots[i]; let png = null, err = null, match = null, Lm = null;
    try { const {r, post} = setupCut(s, s.start, w, h); drawCut(w, h, r, post); png = renderer.domElement.toDataURL('image/png'); Lm = luma(90, 160); if (s.lay.expect?.length) match = matchNow({...s.lay, idd: s.id}, Lm);
      const cl = host.clearance?.()?.min; if (typeof cl === 'number' && cl < .3) err = `camera inside geometry (${cl} stud)`; }
    catch (e) { err = e.message; } const out = {id: s.id, shot: s.lay.n, scene: s.lay.scene, png, error: err, luma: Lm, match, log: [...new Set(LOG[s.id] ?? [])], cam: camera.position.toArray().map(v => +v.toFixed(2)), fov: +camera.fov.toFixed(2), ...(cur?.hidden ? {hidden: cur.hidden} : {})}; close(); return out; }
  function exportWorld(scenes) { const out = {}; L.setSun?.(); if (HW) { L.aerial?.set?.(1); L.showTownSide?.(0, 115); }
    for (const sc of scenes) { try { out[sc] = W2.exportScene(wctx, sc, anchorOf(sc)); } catch (e) { out[sc] = {error: e.message + ' ' + (e.stack ?? '').split('\n')[1]}; } } out.__notes = W2.registry(wctx).notes; return out; }
  // the engine's own pixel boxes of named units (rendered alone, no occlusion) at a board camera: [{scene, cam (board), names}] -> {name: box}
  function worldCheck(items, w = 270, h = 480) { const out = []; host.prep(w, h);
    for (const it of items) { const A = anchorOf(it.scene), pos = toEngine(A, it.cam.pos), look = toEngine(A, it.cam.look); camera.position.set(...pos); camera.up.set(0, 1, 0); camera.lookAt(...look); camera.fov = it.cam.vfov; if (it.cam.roll) camera.rotateZ(it.cam.roll * D);
      camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); scene.updateMatrixWorld(true); const R = W2.registry(wctx), tg = {};
      for (const n of it.names) { if (n === '@stalk') { tg[n] = {objects: [L.stalk.stalk], clipY: it.stalkY ? it.stalkY.map(y => y + A.o[1]) : null}; continue; } const u = R.units.find(q => q.name === n); if (!u) continue; if (u.split) continue; tg[n] = {objects: u.objs}; }
      out.push({shot: it.shot, scene: it.scene, boxes: W2.idMeasure(wctx, tg, w, h)}); } return out; }
  // BOARD v3 (opt-in, read-only): the page's own bark radius (the climbers' barkStand ray) at board points [{az (deg, board), y (board)}] of a scene -> [r | null]
  function barkProbe(sc, pts) { const A = anchorOf(sc); return pts.map(({az, y}) => { const pe = toEngine(A, [Math.sin(az * D) * 300, y, Math.cos(az * D) * 300]), r = barkR(A.o, Math.atan2(pe[0] - A.o[0], pe[2] - A.o[2]), pe[1]); return r == null ? null : +r.toFixed(2); }); }
  function setState(st = {}) { if (st.tubSlide != null && cur?.tub) P2.tubSlide(T, cur.tub.tub, st.tubSlide, cur.tub.ctx); return true; }
  // the anchors in the log (board origin in engine studs + azimuth), once per scene on this page
  for (const z of cutsHere) { try { const A = anchorOf(z.scene); LOG['anchors'] ??= []; const m = `${z.scene}: o ${A.o.map(v => v.toFixed(1))} az ${A.az.toFixed(1)}`; if (!LOG.anchors.includes(m)) LOG.anchors.push(m); } catch (e) { errors.push(e.message); } }
  const ep = {ready: true, location: spec.location, layout: true, ...(V2 ? {v2: true, clayShot, exportWorld, worldCheck, setState, barkProbe, anchors: () => Object.fromEntries(Object.entries(ANCH).map(([k, a]) => [k, {o: a.o, az: a.az}]))} : {}), shots: here.map(s => ({id: s.id, start: s.start, frames: s.frames, setup: 'board ' + s.lay.n})), renderFrame, planShot, index: id => shots.findIndex(s => s.id === id), errors, layoutLog: LOG, fromEngine};
  window.__episode = ep; return ep;
}
