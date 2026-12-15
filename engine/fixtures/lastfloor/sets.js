// engine/fixtures/lastfloor/sets.js — W-SETS look-dev tiles (THE LAST FLOOR; stories/last-floor/PROMPT-SETS.md), installed by hookworld.js `?set=sets` into the
// SAME world, light, haze and gates as the approved hook (HOOK-WORLD-3 page: decks, one HDRI + one sun, aerial lastfloor3k2, green4 ground, far land).
// Per tier (mist / rain / white / gold): the walkable deck (parts/tierdeck.js: a soft cloud pad riding the tier group, a gap opened in the volume deck under it),
// the Creator Store candidates (?sets=mist:id,id,id;rain:…) placed UNTOUCHED (engine/roblox.js robloxProp, native studs, uniform scale 1, only a placement and a
// heading), the in-repo props where no model fits (parts/tierprops.js: rope bridges, the Gold-edge rope line, Crest's solid pool tub + floaties + towel, Rain
// puddles / drips), and a cast kid (engine/cast5.js strict, cast/lastfloor.json look a + the tier scarf) standing ON the pad (feet TIERDECK.sink into the top).
// Tiles: <TIER>_W<k> = DRONE WIDE of the tier dressed with candidate k (shot kit anchor framing, the kid = the foreground anchor); <TIER>_G = GROUP-size view of
// the kid on the deck (full body, feet in frame) with candidate 1 behind; TILT_0 / TILT_8 / TILT_B = the Gold deck + Crest's palace at lean 0° / 8° / bend, one
// fixed camera (everything rides the tier group). A missing model / cast item is an error naming its id (never a stand-in; ?dev = local smoke test only).
import {measureTown} from '../../../parts/townkit.js';
import * as TD from '../../../parts/tierdeck.js';
import * as TP from '../../../parts/tierprops.js';
import {buildCastActor} from '../../cast5.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {loadItem, robloxProp} from '../../roblox.js';
import {stalkStill} from '../../../parts/beanstalk.js';
import {setDeckGap} from '../../../parts/cloudvol.js';

export const SETS = {
  // the pad stands beside the stalk on the sun's side + `az` (deg), its inner rim `inner` studs from the axis (clear of the stems: ≤ 40 studs at tier height)
  az: 70, inner: 52, floorK: .1, buildSink: .35, swing: -15, el: 34, anchorH: .2,
  tiers: {
    mist:  {kid: 'NEW13', scarf: 'MIST', n: 3, islands: true, gapK: 22, minR: 26, swings: [0, 30, -30, 50, -50], el: 46},
    rain:  {kid: 'NEW13', scarf: 'RAIN', n: 3, spread: 52, minR: 60, puddles: 7},
    white: {kid: 'NEW13', scarf: 'WHITE', n: 3, spread: 50, minR: 66},
    gold:  {kid: 'GOLDKID', n: 3, spread: 46, minR: 80, crest: 1, ropeLine: true},
  },
  group: {fov: 34, fill: .5, el: 6},
  wideSwings: [-15, 15, -40, 40, 0, -60, 60], groupSwings: [10, 35, -15, 60, -40, 85, -65],
  tilt: [{id: 'TILT_0', label: 'lean 0°', seq: stalkStill({lean: 0})}, {id: 'TILT_8', label: 'lean 8°', seq: stalkStill({lean: 8})}, {id: 'TILT_B', label: 'bend', seq: [{preset: 'bend', t0: -1e6}]}],
};
const D = Math.PI / 180, allPass = g => ({...g, pass: Object.values(g).every(x => x?.pass !== false)});

export async function installSets(c) {
  const {T, scene, camera, stalk, TILES, have, info, errors, Q, base, FPK, DEV} = c, R = info.sets = {tiers: {}, cast: {}};
  const want = Object.fromEntries((Q.get('sets') ?? '').split(';').filter(Boolean).map(s => { const [k, v] = s.split(':'); return [k, (v ?? '').split(',').filter(Boolean)]; }));
  const castF = await (await fetch(new URL('cast/lastfloor.json', base))).json();
  const tierOf = name => stalk.tiers.find(tg => tg.name === 'tier-' + name), volOf = tg => tg.children.find(m => /^cloudvol-/.test(m.name));
  c.setPose(stalkStill({lean: 0}));
  // ---- the cast kids (strict: a missing hair / hat / face is a hard FAIL naming the id)
  const kids = {};
  for (const [tier, S] of Object.entries(SETS.tiers)) { const e0 = castF.roles[S.kid]?.variants?.a; if (!e0) { errors.push('cast role missing: ' + S.kid); continue; }
    const entry = {...e0, ...(S.scarf ? {scarf: S.scarf} : {})};
    try { const r = await buildCastActor(T, base, entry, {name: 'kid-' + tier, loadItem, strict: !DEV, pack: FPK}); r.a.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      kids[tier] = r.a; R.cast[tier] = {role: S.kid, scarf: entry.scarf ?? null, missing: r.rep?.missing ?? null}; }
    catch (e) { errors.push('cast ' + S.kid + ' (' + tier + '): ' + String(e.message ?? e).slice(0, 300)); } }
  await mapsReady(Object.values(kids), errors);
  // ---- the candidates (Creator Store, untouched)
  const cands = {};
  for (const tier of Object.keys(SETS.tiers)) { cands[tier] = [];
    for (const id of want[tier] ?? []) { const it = await loadItem(base, id).catch(() => null);
      if (!it?.meshes?.length) { if (DEV) { cands[tier].push({id, dev: true, m: {half: [12, 10], size: [24, 18, 20], ground: 0, min: [0, 0, 0], tris: 12, parts: 1}}); continue; }
        errors.push(`set candidate missing: Creator Store model ${id} (${tier}; assets/roblox/items/${id}.json, roblox-fetch --towns-discover --section)`); cands[tier].push(null); continue; }
      cands[tier].push({id, item: it, m: measureTown(it)}); } }
  const newProp = cd => { if (cd.dev) { const g = new T.Group(), b = new T.Mesh(new T.BoxGeometry(cd.m.size[0], cd.m.size[1], cd.m.size[2]).translate(0, cd.m.size[1] / 2, 0), new T.MeshStandardMaterial({color: '#a99'})); b.castShadow = true; g.add(b); g.name = 'devset'; return g; }
    const p = robloxProp(T, base, cd.item); p.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return p; };
  // ---- the layout (pure numbers in the tier group's local frame, computed at lean 0 where local = world − centre)
  const sunAz = c.sunAz(), dir = [Math.sin((sunAz + SETS.az) * D), Math.cos((sunAz + SETS.az) * D)];
  // the set runs ALONG the tangent t (az = the sun's − 20°): the kid at the +t end, the buildings behind along −t, so the camera (beyond the kid, the shot kit's
  // anchor framing) looks ACROSS the deck with the sun behind it and the stalk to one side (never a wall of stalk behind the set)
  const tan = [Math.sin((sunAz + SETS.az - 90) * D), Math.cos((sunAz + SETS.az - 90) * D)], tAz = Math.atan2(tan[0], tan[1]) / D;
  function layout(tier, cd) { const S = SETS.tiers[tier], tg = tierOf(tier), H = tg.userData.vol.H, floor = SETS.floorK * H, hd = Math.hypot(cd.m.half[0], cd.m.half[1]);
    if (S.islands) { const r = Math.max(S.minR, hd * 1.7 + 10), step = 2 * r + S.gapK, dmid = SETS.inner + r + 8, zig = [0, .35 * r, -.2 * r];
      const pads = [0, 1, 2].map(i => ({name: tier + i, c: [dir[0] * (dmid + zig[i]) + tan[0] * (1 - i) * step, dir[1] * (dmid + zig[i]) + tan[1] * (1 - i) * step], r, floor: floor + (i - 1) * 1.5, seed: 11 + i}));
      const builds = pads.map((p, i) => ({pad: i, at: [p.c[0] - tan[0] * r * (i ? .05 : .3) + dir[0] * r * (i ? .2 : .1), p.c[1] - tan[1] * r * (i ? .05 : .3) + dir[1] * r * (i ? .2 : .1)], yaw: tAz + (i - 1) * 25}));
      const kp = pads[0], kid = {pad: 0, at: [kp.c[0] + tan[0] * r * .5, kp.c[1] + tan[1] * r * .5]};
      return {pads, builds, kid, bridges: [[0, 1], [1, 2]], hd}; }
    const sp = S.spread * D, rho = Math.max(hd + 8, (2 * hd + 6) / (2 * Math.sin(sp / 2))), Rp = Math.max(S.minR, rho + hd + 12), d = SETS.inner + Rp, pc = [dir[0] * d, dir[1] * d];
    const pad = {name: tier, c: pc, r: Rp, floor, seed: 5 + tier.length}, back = Math.atan2(-tan[0], -tan[1]);
    const builds = Array.from({length: S.n}, (_, i) => { const a = back + (i - (S.n - 1) / 2) * sp; return {pad: 0, at: [pc[0] + Math.sin(a) * rho, pc[1] + Math.cos(a) * rho], yaw: a / D + 180, crest: S.crest === i}; });
    return {pads: [pad], builds, kid: {pad: 0, at: [pc[0] + tan[0] * Rp * .58, pc[1] + tan[1] * Rp * .58]}, hd}; }
  // ---- dress a tier with candidate k (everything a child of the tier group: it rides the lean / bend)
  const dressed = {};
  function dress(tier, k) { const key = tier + k; if (dressed[tier]?.key === key) return dressed[tier]; undress(tier); const cd = cands[tier][k]; if (!cd) return null;
    const tg = tierOf(tier), L = layout(tier, cd), g = new T.Group(); g.name = 'set-' + tier; tg.add(g); const out = {key, tier, k, id: cd.id, group: g, L, props: [], builds: [], crest: null, extra: {}};
    const pads = L.pads.map(p => { const m = TD.createDeckPad(T, p, {tint: stalk.tiers.indexOf(tg) >= 0 ? tintOf(tier) : '#fff'}); g.add(m); return m; });
    // the volume deck: one gap round the pad(s) (soft, noisy rim) so the walkable cloud is not buried in the volume
    const all = L.pads, gc = all.length === 1 ? all[0].c : all[1].c, gr = Math.max(...all.map(p => Math.hypot(p.c[0] - gc[0], p.c[1] - gc[1]) + p.r)) * 1.05;
    setDeckGap(volOf(tg), tg.userData.vol, {c: gc, r: gr, soft: .35, rim: .25}); out.extra.gap = {c: gc.map(v => +v.toFixed(1)), r: +gr.toFixed(1)};
    for (const b of L.builds) { const p = L.pads[b.pad], prop = newProp(cd), h = TD.standH(p, ...b.at) ?? p.floor, lift = (cd.m.ground - cd.m.min[1]) || 0;
      prop.position.set(b.at[0], h - SETS.buildSink - lift, b.at[1]); prop.rotation.set(0, b.yaw * D, 0); g.add(prop); out.builds.push({prop, b, h}); if (b.crest) out.crest = prop; }
    if (L.bridges) for (const [i, j] of L.bridges) { const A = L.pads[i], B = L.pads[j], v = [B.c[0] - A.c[0], B.c[1] - A.c[1]], l = Math.hypot(...v), u = [v[0] / l, v[1] / l];
      const ea = [A.c[0] + u[0] * A.r * .72, 0, A.c[1] + u[1] * A.r * .72], eb = [B.c[0] - u[0] * B.r * .72, 0, B.c[1] - u[1] * B.r * .72]; ea[1] = TD.padSurface(A, ea[0], ea[2]) ?? A.floor; eb[1] = TD.padSurface(B, eb[0], eb[2]) ?? B.floor;
      const br = TP.ropeBridge(T, ea, eb); g.add(br); out.props.push(br); }
    if (tier === 'rain') { const p = L.pads[0], sp = []; for (let i = 0; i < SETS.tiers.rain.puddles; i++) { const a = i * 2.39996, rr = p.r * (.18 + .45 * ((i * 37) % 10) / 10), x = p.c[0] + Math.sin(a) * rr, z = p.c[1] + Math.cos(a) * rr; if (TD.walkable(p, x, z)) sp.push([x, TD.padSurface(p, x, z) + .3, z, 1.4 + (i % 3) * .7]); }
      const pu = TP.puddles(T, sp); g.add(pu); out.props.push(pu);
      tg.updateMatrixWorld(true); const dr = TP.drips(T, out.builds.flatMap(({prop}) => { const bb = new T.Box3().setFromObject(prop), inv = tg.matrixWorld.clone().invert(), lo = bb.min.clone().applyMatrix4(inv), hi = bb.max.clone().applyMatrix4(inv), y = lo.y + (hi.y - lo.y) * .62;
        return [[lo.x + 1, y, hi.z - 1], [hi.x - 1, y, hi.z - 1], [(lo.x + hi.x) / 2, y, lo.z + 1]]; })); g.add(dr); out.props.push(dr); }
    if (tier === 'gold') { const p = L.pads[0];
      if (SETS.tiers.gold.ropeLine) { const a0 = Math.atan2(dir[0], dir[1]), pts = []; for (let a = -40; a <= 40; a += 8) { const th = a0 + a * D, rr = TD.padRim(p, Math.atan2(Math.cos(th), Math.sin(th))) * .7, x = p.c[0] + Math.sin(th) * rr, z = p.c[1] + Math.cos(th) * rr; pts.push([x, TD.padSurface(p, x, z) ?? p.floor, z]); }
        const rl = TP.ropeLine(T, pts); g.add(rl); out.props.push(rl); out.extra.ropeLine = pts.length; }
      if (out.crest) out.extra.pool = placePool(tg, out); }
    // the kid ON the pad: feet at standH (the sole TIERDECK.sink into the soft top), facing out toward the camera side
    const kid = kids[tier]; if (kid) { const p = L.pads[L.kid.pad], h = TD.standH(p, ...L.kid.at); tg.add(kid.root);
      applyPoseSample(kid, samplePose('idle', 0), {position: [L.kid.at[0], h, L.kid.at[1]], yaw: (tAz + 15) * D}); kid.root.updateMatrixWorld(true); out.kid = {at: L.kid.at, h, pad: L.kid.pad}; }
    dressed[tier] = out; return out; }
  function undress(tier) { const o = dressed[tier]; if (!o) return; o.group.parent?.remove(o.group); const tg = tierOf(tier); setDeckGap(volOf(tg), tg.userData.vol, null); const kid = kids[tier]; if (kid) kid.root.parent?.remove(kid.root); dressed[tier] = null; }
  const tintOf = tier => c.STALK.tiers.find(q => q.name === tier)?.tint ?? '#ffffff';
  // Crest's roof pool: rays straight down over the palace footprint (lean 0: local = world − centre); the highest FLAT patch that holds the tub (≥ the tub's
  // footprint of up-facing hits within .6 studs of each other) gets it; none = a reported FAIL (the tub is never floated in the air)
  function placePool(tg, out) { const prop = out.crest; tg.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(prop), inv = tg.matrixWorld.clone().invert(), meshes = []; prop.traverse(o => o.isMesh && meshes.push(o));
    const rc = new T.Raycaster(), N = 24, hits = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = bb.min.x + (bb.max.x - bb.min.x) * (i / N), z = bb.min.z + (bb.max.z - bb.min.z) * (j / N);
      rc.set(new T.Vector3(x, bb.max.y + 5, z), new T.Vector3(0, -1, 0)); const h = rc.intersectObjects(meshes, false)[0]; if (h && h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > .95) hits.push({i, j, y: h.point.y, p: h.point}); }
    const tub = TP.poolTub(T), need = Math.ceil(tub.userData.W / ((bb.max.x - bb.min.x) / N)) * Math.ceil(tub.userData.D / ((bb.max.z - bb.min.z) / N)) * .5;
    const byY = [...hits].sort((a, b) => b.y - a.y); let best = null;
    for (const h0 of byY) { const near = hits.filter(q => Math.abs(q.y - h0.y) < .6 && Math.abs(q.i - h0.i) <= 6 && Math.abs(q.j - h0.j) <= 6); if (near.length >= Math.max(6, need)) { const cx = near.reduce((s, q) => s + q.p.x, 0) / near.length, cz = near.reduce((s, q) => s + q.p.z, 0) / near.length; best = {p: new T.Vector3(cx, h0.y, cz), n: near.length}; break; } }
    if (!best) return {pass: false, why: 'no flat roof patch on the palace holds the tub', hits: hits.length};
    const lp = best.p.clone().applyMatrix4(inv); tub.position.copy(lp); out.group.add(tub); out.props.push(tub);
    const f1 = TP.floaty(T, {colour: TP.TIERPROPS.floaty[0]}); f1.position.set(lp.x - 2, lp.y + tub.userData.waterY - .3, lp.z + .5); out.group.add(f1);
    const f2 = TP.floaty(T, {colour: TP.TIERPROPS.floaty[1]}); f2.position.set(lp.x + tub.userData.W / 2 + 2.2, lp.y + .02, lp.z - 1); out.group.add(f2);
    const tw = TP.towel(T); tw.position.set(lp.x - tub.userData.W / 2 - 2, lp.y + .02, lp.z + 1.5); tw.rotation.y = .4; out.group.add(tw);
    out.poolParts = [tub, f1, f2, tw]; return {pass: true, roofY: +lp.y.toFixed(1), patch: best.n, local: lp.toArray().map(v => +v.toFixed(1))}; }
  // ---- gates (geometry): the kid's lowest point vs the stand height (in the deck's own frame: valid under any lean), inside the walkable top; buildings on the pad
  function feetGate(o) { const tg = o.group.parent, kid = kids[o.tier]; if (!kid || !o.kid) return {pass: false, why: 'no kid'}; tg.updateMatrixWorld(true); kid.root.updateMatrixWorld(true);
    const inv = tg.matrixWorld.clone().invert(); let lo = Infinity; kid.root.traverse(m => { if (!m.isMesh || !m.visible || !m.geometry) return; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, M = inv.clone().multiply(m.matrixWorld);
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) lo = Math.min(lo, new T.Vector3(x, y, z).applyMatrix4(M).y); });
    const p = o.L.pads[o.kid.pad], top = TD.padSurface(p, ...o.kid.at), gap = lo - (top - TD.TIERDECK.sink);
    return {soleBelowTop: +(top - lo).toFixed(2), sink: TD.TIERDECK.sink, gap: +gap.toFixed(2), inside: TD.walkable(p, ...o.kid.at), pass: TD.walkable(p, ...o.kid.at) && Math.abs(gap) <= .25 && top - lo <= .6, rule: 'sole .2 ± .25 below the cloud top (never floating, never deeper than .6 = the ankle)'}; }
  function buildGate(o) { const fails = []; for (const {b} of o.builds) { const p = o.L.pads[b.pad], d = Math.hypot(b.at[0] - p.c[0], b.at[1] - p.c[1]), R = TD.padRim(p, Math.atan2(b.at[1] - p.c[1], b.at[0] - p.c[0])); if (d + o.L.hd * .8 > R) fails.push(`building at ${b.at.map(v => v.toFixed(0))} overhangs the pad`); }
    return {n: o.builds.length, pass: !fails.length, fails}; }
  // ---- cameras (the shot kit)
  const kidBox = tier => c.arr(c.boxOf(kids[tier].root)), setBox = o => { const b = new T.Box3(); for (const {prop} of o.builds) b.union(c.boxOf(prop)); for (const p of o.props) b.union(c.boxOf(p)); return c.arr(b); };
  const kidSamples = tier => () => { const b = c.boxOf(kids[tier].root), m = b.getCenter(new T.Vector3()); return [m, new T.Vector3(m.x, b.max.y - .4, m.z), new T.Vector3(m.x, b.min.y + .8, m.z)]; };
  const isKid = tier => o => { for (let p = o; p; p = p.parent) if (p === kids[tier].root) return true; return false; };
  // the first clear angle of a short list (the stems' leaves / tendrils reach out round every tier): the kit's ray test + clearance decide, never a hand camera
  function shoot(o, kind) { const tier = o.tier, objs = c.rayObjs(), test = c.kitTest(objs, [['kid', kidSamples(tier)(), isKid(tier)]]), subj = [{name: 'kid', kind: 'actor', box: kidBox(tier)}, {name: 'set', kind: 'thing', box: setBox(o)}];
    const tries = kind === 'wide' ? (SETS.tiers[tier].swings ?? SETS.wideSwings) : SETS.groupSwings; let S = null, tried = [];
    for (const sw of tries) { S = kind === 'wide' ? c.solveShot({type: 'DRONE_WIDE', subjects: ['set'], anchor: 'kid', angle: {yaw: sw, el: SETS.tiers[tier].el ?? SETS.el}, framing: {anchorH: SETS.anchorH}}, subj, {aspect: camera.aspect, test, deocc: {maxForward: .4, maxBack: .4, step: 2}})
      : c.solveShot({type: 'GROUP', subjects: ['kid'], angle: {yaw: tAz + sw, el: SETS.group.el}, framing: {fov: SETS.group.fov, fill: SETS.group.fill, part: 'all'}}, subj, {aspect: camera.aspect, test, deocc: {maxForward: .3, maxBack: .6, step: .5}});
      tried.push(sw); if (S.ok) break; }
    if (S.sample) c.look(S.sample(0)); S.swing = tried[tried.length - 1]; S.triedSwings = tried;
    if (S.sample && kind === 'wide') { const P = S.sample(0), kb = c.boxOf(kids[tier].root), kc = kb.getCenter(new T.Vector3()); let n = 0;
      const out = () => { let m = 0; for (const x of [kb.min.x, kb.max.x]) for (const y of [kb.min.y, kb.max.y]) for (const z of [kb.min.z, kb.max.z]) { const q = new T.Vector3(x, y, z).project(camera); m = Math.max(m, Math.abs(q.x), Math.abs(q.y)); } return m; };
      while (out() > .92 && n < 60) { P.target = P.target.map((v, i) => v + (kc.getComponent(i) - v) * .05); c.look(P); n++; } S.nudge = n; }   // pull the aim toward the kid until the whole kid is inside the frame (bounded)
    return S; }
  const wholeOf = o => { const g = new T.Group(); return {traverse: f => { for (const {prop} of o.builds) prop.traverse(f); for (const p of o.props) p.traverse(f); kids[o.tier].root.traverse(f); }}; };
  const fitSun = o => { const b = c.boxOf(o.group); const ctr = b.getCenter(new T.Vector3()), r = b.getSize(new T.Vector3()).length() * .6; c.fitShadow(ctr, Math.max(40, r)); };
  const common = () => { c.setSun(); c.aerial?.set(1); c.showTownSide(0, 115); };
  // ---- tiles
  const NAMES = {mist: 'MIST', rain: 'RAIN', white: 'WHITE', gold: 'GOLD'}, need = ['stalk', 'hero', 'aerial'];
  for (const tier of Object.keys(SETS.tiers)) { R.tiers[tier] = {candidates: (want[tier] ?? []).map(Number)};
    cands[tier].forEach((cd, k) => { const id = `${NAMES[tier]}_W${k + 1}`; have['set_' + tier + k] = !!cd && !!kids[tier];
      TILES[id] = {title: `${NAMES[tier]} tier, candidate ${k + 1} (${want[tier][k]}): drone wide, a cast kid as the foreground anchor`, need: [...need, 'set_' + tier + k], f: () => { common(); c.setPose(stalkStill({lean: 0}));
        for (const t of Object.keys(SETS.tiers)) if (t !== tier) undress(t); c.hero.root.visible = false; const o = dress(tier, k); fitSun(o); const S = shoot(o, 'wide');
        return {subjects: [...o.builds.map(b => b.prop), ...o.props], min: .08, whole: kids[tier].root, kitOk: S.ok, placement: allPass({feet: feetGate(o), builds: buildGate(o), ...(o.extra.pool ? {pool: o.extra.pool} : {})}), extra: {tier, k: k + 1, candidate: cd.id, size: cd.m.size?.map(v => +v.toFixed(1)), kit: {ok: S.ok, why: S.why, slide: S.slide, swing: S.swing, tried: S.triedSwings, nudge: S.nudge ?? 0, fov: +camera.fov.toFixed(1)}, layout: {pads: o.L.pads.map(p => ({c: p.c.map(v => +v.toFixed(1)), r: +p.r.toFixed(1), floor: +p.floor.toFixed(1)})), builds: o.builds.length}, ...o.extra}}; }}; });
    const id = `${NAMES[tier]}_G`; have['set_' + tier + 0] ??= false;
    TILES[id] = {title: `${NAMES[tier]} tier: GROUP-size view, the kid standing on the deck (feet on the cloud), candidate 1 behind`, need: [...need, 'set_' + tier + 0], f: () => { common(); c.setPose(stalkStill({lean: 0}));
      for (const t of Object.keys(SETS.tiers)) if (t !== tier) undress(t); c.hero.root.visible = false; const o = dress(tier, 0); fitSun(o); const S = shoot(o, 'group');
      return {subjects: [kids[tier].root], min: .02, whole: kids[tier].root, kitOk: S.ok, placement: allPass({feet: feetGate(o)}), extra: {tier, candidate: o.id, kit: {ok: S.ok, why: S.why, slide: S.slide, swing: S.swing, tried: S.triedSwings, nudge: S.nudge ?? 0, fov: +camera.fov.toFixed(1)}}}; }}; }
  // the deck-tilt strip: ONE camera for all three poses (fitted to the Gold set's boxes in every pose), so the tilt reads against the fixed horizon
  let tiltCam = null;
  for (const P of SETS.tilt) TILES[P.id] = {title: `deck tilt: the Gold deck + Crest's palace at ${P.label} (one fixed camera; the set, the pool tub and the kid ride the deck)`, need: [...need, 'set_gold0'], f: () => { common();
    for (const t of Object.keys(SETS.tiers)) if (t !== 'gold') undress(t); c.hero.root.visible = false; c.setPose(stalkStill({lean: 0})); const o = dress('gold', 0);
    // ONE camera framing, FOLLOWING the deck centre (the bend carries the Gold tier sideways), world orientation kept: the horizon is fixed, the tilt reads
    const tg0 = tierOf('gold'); if (!tiltCam) { c.setPose(stalkStill({lean: 0})); const u = setBox(o), k = kidBox('gold'), all = {min: [0, 1, 2].map(i => Math.min(u.min[i], k.min[i])), max: [0, 1, 2].map(i => Math.max(u.max[i], k.max[i]))};
      const S = c.solveShot({type: 'DRONE_WIDE', subjects: ['all'], angle: {yaw: tAz + 50, el: 16}, framing: {fill: .95}}, [{name: 'all', kind: 'thing', box: all}], {aspect: camera.aspect}); tiltCam = {...S.sample(0), c0: tg0.getWorldPosition(new T.Vector3())}; }
    c.setPose(P.seq); fitSun(o); const dc = tg0.getWorldPosition(new T.Vector3()).sub(tiltCam.c0); c.look({position: new T.Vector3(...tiltCam.position).add(dc).toArray(), target: new T.Vector3(...tiltCam.target).add(dc).toArray(), fov: tiltCam.fov}); const tg = tierOf('gold'); tg.updateMatrixWorld(true); const tilt = +(Math.acos(Math.min(1, new T.Vector3(0, 1, 0).applyQuaternion(tg.getWorldQuaternion(new T.Quaternion())).y)) / D).toFixed(2);
    return {subjects: [o.group], min: .04, whole: wholeOf(o), placement: allPass({feet: feetGate(o), rides: ridesGate(o, tg)}), extra: {pose: P.label, deckTiltDeg: tilt, pool: o.extra.pool ?? null}}; }};
  // everything rides the deck: every set piece's and the kid's transform RELATIVE to the tier group is the same as at lean 0 (a child keeps its local matrix)
  const rest = new Map(); function ridesGate(o, tg) { const items = [...o.builds.map(b => b.prop), ...o.props, kids.gold.root, ...(o.poolParts ?? [])]; let worst = 0; tg.updateMatrixWorld(true); const inv = tg.matrixWorld.clone().invert();
    for (const it of items) { it.updateMatrixWorld(true); const L = inv.clone().multiply(it.matrixWorld).elements; if (!rest.has(it)) rest.set(it, L.slice()); const R0 = rest.get(it); for (let i = 0; i < 16; i++) worst = Math.max(worst, Math.abs(L[i] - R0[i])); }
    return {items: items.length, maxLocalDelta: +worst.toExponential(2), pass: worst < 1e-6}; }
  R.layoutRule = {az: SETS.az, inner: SETS.inner, sink: TD.TIERDECK.sink, fuzz: TD.TIERDECK.fuzz};
  return {kids, cands, dress, undress};
}
// every map of every built kid must arrive before the first frame (CAST 3 texture race, engine/fixtures/lastfloor/cast.js); a map that never loads = hard FAIL
export async function mapsReady(actors, errors, timeoutMs = 30000) { const pending = () => { const l = []; for (const a of actors) a.root.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { const t = m?.map; if (t && !(t.image && (t.image.width ?? 0) > 0)) l.push(t.userData?.src ?? t.uuid); } }); return [...new Set(l)]; };
  const t0 = performance.now(); let p = pending(); while (p.length && performance.now() - t0 < timeoutMs) { await new Promise(r => setTimeout(r, 50)); p = pending(); }
  if (p.length) errors.push('asset_loaded FAIL: texture never loaded: ' + p.join(', '));
  for (const a of actors) a.root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.map) m.map.needsUpdate = true; }); }
