// engine/fixtures/lastfloor/sets2.js — W-SETS 2 look-dev tiles (THE LAST FLOOR; stories/last-floor/PROMPT-SETS2.md), installed by hookworld.js `?set=sets&w2=1`
// into the SAME world, sun, HDRI, exposure and gates as the approved hook. The three owner-approved set rules (PREFLIGHT "W-SETS DECISIONS"):
//  1. ISLANDS, NOT PLAINS: every tier (mist / rain / white / gold / last) is a cloud ISLAND round the stalk (parts/tierdeck.js createDeckIsland: limited radius,
//     billowy uneven top, broken rim rolling into a thick belly, wisps at the feet); the wide volume decks are not drawn on this page. Every tier wide shows the
//     stems rising through the deck, the deck EDGE and the DROP (gates: stems pixel share > 0, a deck → sky / drop boundary in frame).
//  2. LIGHT TELLS THE RANK: the same one sun + one HDRI + one exposure. The islands are real meshes and CAST shadows: Mist and Rain sets stand on the side of
//     their island that lies in the shadow of the island above (the shade side = the sun's azimuth + 180° ± `az`); White and Gold sets on the sunlit side. The air
//     round each tier is a shared preset (engine/aerial.js TIERHAZE, baked once for the page): Mist dim / cool / foggy, Rain grey + damp, White a thin clean veil,
//     Gold none. Rain adds wet FX (puddles, drips: parts/tierprops.js). The LADDER strip films every tier from the same camera offset: the mean luma must rise.
//  3. BUILDINGS GROW ON THE BEANSTALK: Mist shacks sit on big leaves (the stalk's own leaf geometry + material, rooted on the outer stems just above the cloud),
//     Rain / White houses stand with their backs against (built into) the stems, rope bridges hang between stems / leaves, the Gold palace is built into the
//     stem column with Crest's roof tub pool + floaties + towel, and a rope line runs along the Gold island's edge. One style family per tier: Creator Store
//     models placed UNTOUCHED (engine/roblox.js robloxProp: native studs, scale 1, only a placement and a heading); nothing pinned (LESSONS 19).
// Tiles: <TIER>_W<k> drone wide per candidate (shot kit anchor framing: a cast kid = the foreground anchor) · <TIER>_G group view (the kid on the deck, feet ON it,
// a building close behind) · LADDER_<TIER> (one camera offset per tier: the light rising) · TILT_0 / TILT_8 / TILT_B (Gold edge + Crest's palace, one camera).
// A missing model / cast item = an error naming its id (never a stand-in; ?dev = local smoke test only).
import {measureTown} from '../../../parts/townkit.js';
import * as TD from '../../../parts/tierdeck.js';
import * as TP from '../../../parts/tierprops.js';
import {buildCastActor} from '../../cast5.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {loadItem, robloxProp} from '../../roblox.js';
import {stalkStill} from '../../../parts/beanstalk.js';
import {mapsReady} from './sets.js';

export const SETS2 = {
  islands: {mist: 225, rain: 212, white: 200, gold: 190, last: 115},   // the rim radius (studs from the axis; the rim wanders ± ~20 % with the lobes / billows)
  floorK: .1, buildSink: .5, swingsW: [[0, 38], [15, 34], [-15, 34], [0, 30], [25, 26], [-25, 26], [0, 46]],
  // the set's centre azimuth = the sun's azimuth + az (deg): shade side (under the island above) for Mist / Rain, the sunlit side for White / Gold
  tiers: {
    mist:  {kid: 'NEW13', scarf: 'MIST', az: 215, kind: 'leaves', leafLen: 64, leafH: 11, spread: 26, kidR: .94, anchorH: .11},
    rain:  {kid: 'NEW13', scarf: 'RAIN', az: 215, kind: 'stems', n: 3, embed: 2, puddles: 9, kidR: .94, anchorH: .11},
    white: {kid: 'NEW13', scarf: 'WHITE', az: -30, kind: 'stems', n: 4, embed: 2, kidR: .94, anchorH: .11},
    gold:  {kid: 'GOLDKID', az: -30, kind: 'palace', embedK: .22, ropeLine: 46, kidR: .94, anchorH: .11},
  },
  group: {fov: 34, fill: .5, el: 6, swings: [0, 25, -25, 50, -50]},
  ladder: {dist: 330, up: 58, aimUp: 18},     // every tier: the camera 330 studs from the axis on the set's side, 58 studs above the island floor, aimed at the axis 18 up
  edge: {minShare: .25, dropMin: .02}, stems: {min: 0},
  tiltCam: {swing: 22, min: 16, k: .42, up: .8, aimUp: 2, lerp: .4, fov: 55},
  tilt: [{id: 'TILT_0', label: 'lean 0°', seq: stalkStill({lean: 0})}, {id: 'TILT_8', label: 'lean 8°', seq: stalkStill({lean: 8})}, {id: 'TILT_B', label: 'bend', seq: [{preset: 'bend', t0: -1e6}]}],
};
const D = Math.PI / 180, allPass = g => ({...g, pass: Object.values(g).every(x => x?.pass !== false)}), NAMES = {mist: 'MIST', rain: 'RAIN', white: 'WHITE', gold: 'GOLD'};

export async function installSets(c) {
  const {T, scene, camera, stalk, TILES, have, info, errors, Q, base, FPK, DEV, sun, SUN} = c, R = info.sets = {w2: true, tiers: {}, cast: {}, islands: {}};
  const want = Object.fromEntries((Q.get('sets') ?? '').split(';').filter(Boolean).map(s => { const [k, v] = s.split(':'); return [k, (v ?? '').split(',').filter(Boolean)]; }));
  const castF = await (await fetch(new URL('cast/lastfloor.json', base))).json();
  const tierOf = name => stalk.tiers.find(tg => tg.name === 'tier-' + name), volOf = tg => tg.children.find(m => /^cloudvol-/.test(m.name));
  const tintOf = tier => c.STALK.tiers.find(q => q.name === tier)?.tint ?? '#ffffff';
  c.setPose(stalkStill({lean: 0})); scene.updateMatrixWorld(true);
  const S0 = c.sunAz(), dirOf = az => [Math.sin(az * D), Math.cos(az * D)];
  // ---- the stems: a ray from outside toward the axis at (azimuth, local height) → the first stem / core surface (lean 0: tier local = world − centre)
  const bark = []; stalk.stalk.traverse(m => { if (m.isMesh) bark.push(m); }); const rc = new T.Raycaster();
  // WORLD DRESSING (opt-in c.stemNudge, the dressed page): a stem miss (the known gap at az ~269) retries a few degrees either side, the nudge reported in `nudge`
  function stemHit(tier, az, h) { const x = stemHit0(tier, az, h); if (x || !c.stemNudge) return x; for (const dz of c.stemNudge) { const y = stemHit0(tier, az + dz, h); if (y) return {...y, nudge: dz}; } return null; }
  function stemHit0(tier, az, h) { const tg = tierOf(tier), o = tg.getWorldPosition(new T.Vector3()), d = dirOf(az), from = new T.Vector3(o.x + d[0] * 420, o.y + h, o.z + d[1] * 420);
    rc.set(from, new T.Vector3(-d[0], 0, -d[1])); rc.far = 420; const x = rc.intersectObjects(bark, false)[0]; if (!x) return null;
    const n = x.face ? x.face.normal.clone().transformDirection(x.object.matrixWorld).setY(0) : new T.Vector3(d[0], 0, d[1]); if (n.lengthSq() < 1e-6 || n.dot(new T.Vector3(d[0], 0, d[1])) < .2) n.set(d[0], 0, d[1]); n.normalize();
    const p = x.point.clone().sub(o); return {p: p.toArray(), n: [n.x, n.z], stem: x.object.name, r: Math.hypot(p.x, p.z), az}; }
  // ---- the islands (all five tiers): the volume decks are not drawn on this page
  const islands = {}, padOf = tier => { const tg = tierOf(tier), H = tg.userData.vol?.H ?? 30; return {name: tier, c: [0, 0], r: SETS2.islands[tier], floor: SETS2.floorK * H, seed: 7 + 13 * Object.keys(SETS2.islands).indexOf(tier), o: TD.TIERDECK_ISLAND}; };
  // the kid spots (pure numbers, fixed per tier: the wisps cluster round them)
  const spots = {}; for (const [tier, S] of Object.entries(SETS2.tiers)) { const pad = padOf(tier), A = S0 + S.az, d = dirOf(A + 9), rim = TD.padRim(pad, Math.atan2(d[1], d[0]));
    let k = S.kidR ?? .94, wide = [d[0] * rim * k, d[1] * rim * k]; while (!TD.walkable(pad, ...wide) && k > .5) { k -= .02; wide = [d[0] * rim * k, d[1] * rim * k]; } spots[tier] = {wide, A}; }
  for (const tier of Object.keys(SETS2.islands)) { const tg = tierOf(tier); if (!tg) { errors.push('tier missing: ' + tier); continue; } const v = volOf(tg); if (v) v.visible = false;
    const pad = padOf(tier), m = TD.createDeckIsland(T, pad, {tint: tintOf(tier), wispAt: spots[tier] ? [spots[tier].wide] : []}); tg.add(m); islands[tier] = {pad, mesh: m};
    R.islands[tier] = {r: pad.r, floor: +pad.floor.toFixed(1), seed: pad.seed}; }
  scene.updateMatrixWorld(true);
  // ---- the cast kids (strict: a missing hair / hat / face is a hard FAIL naming the id)
  const kids = {};
  for (const [tier, S] of Object.entries(SETS2.tiers)) { const e0 = castF.roles[S.kid]?.variants?.a; if (!e0) { errors.push('cast role missing: ' + S.kid); continue; }
    const entry = {...e0, ...(S.scarf ? {scarf: S.scarf} : {})};
    try { const r = await buildCastActor(T, base, entry, {name: 'kid-' + tier, loadItem, strict: !DEV, pack: FPK}); r.a.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      kids[tier] = r.a; R.cast[tier] = {role: S.kid, scarf: entry.scarf ?? null, missing: r.rep?.missing ?? null}; }
    catch (e) { errors.push('cast ' + S.kid + ' (' + tier + '): ' + String(e.message ?? e).slice(0, 300)); } }
  await mapsReady(Object.values(kids), errors);
  // ---- the candidates (Creator Store, untouched). MIST: the family pieces (ids[0] = the owner's pick #1, ids[1] = the matching shack) all in ONE set
  const cands = {};
  for (const tier of Object.keys(SETS2.tiers)) { cands[tier] = [];
    for (const id of want[tier] ?? []) { const it = await loadItem(base, id).catch(() => null);
      if (!it?.meshes?.length) { if (DEV) { cands[tier].push({id, dev: true, m: {half: [12, 10], size: [24, 18, 20], ground: 0, min: [0, 0, 0]}}); continue; }
        errors.push(`set candidate missing: Creator Store model ${id} (${tier}; assets/roblox/items/${id}.json, roblox-fetch --towns-discover --section)`); cands[tier].push(null); continue; }
      cands[tier].push({id, item: it, m: measureTown(it)}); } }
  const newProp = cd => { if (cd.dev) { const g = new T.Group(), b = new T.Mesh(new T.BoxGeometry(cd.m.size[0], cd.m.size[1], cd.m.size[2]).translate(0, cd.m.size[1] / 2, 0), new T.MeshStandardMaterial({color: '#a99'})); b.castShadow = true; g.add(b); g.name = 'devset'; g.userData.size = [...cd.m.size]; return g; }
    const p = robloxProp(T, base, cd.item); p.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return p; };
  // the footprint's top: the highest island surface under the box (so no corner floats; the rest sinks into the soft cloud)
  const baseH = (pad, cx, cz, hx, hz, yaw) => { let top = -Infinity; const cs = Math.cos(yaw), sn = Math.sin(yaw);
    for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = cx + (a * hx) * cs + (b * hz) * sn, z = cz - (a * hx) * sn + (b * hz) * cs, s = TD.padSurface(pad, x, z); if (s != null) top = Math.max(top, s); }
    return top > -Infinity ? top : pad.floor; };
  // a big leaf on a stem (the stalk's own leaf geometry + material): root = the stem surface point (tier local), out = the horizontal normal, lift (deg), length
  function bigLeaf(g, root, n, len, lift = 4) { const out = new T.Vector3(n[0] * Math.cos(lift * D), Math.sin(lift * D), n[1] * Math.cos(lift * D)).normalize(), side = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), out).normalize(), up = new T.Vector3().crossVectors(out, side).normalize();
    const L = new T.Mesh(stalk.leaves.geometry, stalk.leaves.material); L.name = 'leaf-set'; L.castShadow = true; L.receiveShadow = true; L.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(out, up, side.clone().negate()));
    L.position.set(root[0] - n[0] * 1.2, root[1], root[2] - n[1] * 1.2); L.scale.setScalar(len); g.add(L); L.updateMatrixWorld(true); return L; }
  // the leaf's top under a point (a ray straight down in the tier frame at lean 0)
  function leafTop(L, x, z, tg) { tg.updateMatrixWorld(true); const o = tg.getWorldPosition(new T.Vector3()); rc.set(new T.Vector3(o.x + x, o.y + 200, o.z + z), new T.Vector3(0, -1, 0)); rc.far = 400; const h = rc.intersectObject(L, false)[0]; return h ? h.point.y - o.y : null; }
  // ---- dress a tier with candidate k (everything a child of the tier group: it rides the lean / bend)
  const dressed = {};
  function dress(tier, k) { const key = tier + k; if (dressed[tier]?.key === key) return dressed[tier]; undress(tier); c.setPose(stalkStill({lean: 0})); scene.updateMatrixWorld(true);
    const S = SETS2.tiers[tier], tg = tierOf(tier), pad = islands[tier].pad, A = spots[tier].A, g = new T.Group(); g.name = 'set-' + tier; tg.add(g);
    const out = {key, tier, k, id: null, group: g, pad, builds: [], props: [], leaves: [], crest: null, extra: {az: +A.toFixed(1), errors: []}, stemPts: []}, err = m => { errors.push(m); out.extra.errors.push(m); };
    if (S.kind === 'leaves') { const fam = cands.mist.filter(Boolean); if (!fam.length) { undress(tier); return null; } out.id = fam.map(f => f.id).join('+');
      // three big leaves on the outer stems round A (−spread, 0, +spread), each holding one shack: #1, the matching shack, #1
      const ids = [fam[0], fam[1] ?? fam[0], fam[0]], h0 = pad.floor + S.leafH, tips = [];
      [-S.spread, 0, S.spread].forEach((da, i) => { const hit = stemHit(tier, A + da, h0); if (!hit) { err(`mist leaf ${i}: no stem at az ${(A + da).toFixed(0)}`); return; } out.stemPts.push(hit);
        const cd = ids[i], prop = newProp(cd), sz = prop.userData.size ?? cd.m.size, len = Math.max(S.leafLen, Math.max(sz[0], sz[2]) * 1.55), L = bigLeaf(g, hit.p, hit.n, len); out.leaves.push(L);
        const at = [hit.p[0] + hit.n[0] * len * .5, hit.p[2] + hit.n[1] * len * .5], top = leafTop(L, at[0], at[1], tg), lift = (cd.m.ground - cd.m.min[1]) || 0, yaw = Math.atan2(hit.n[0], hit.n[1]);
        if (top == null) { err(`mist leaf ${i}: no blade under the shack`); return; }
        prop.position.set(at[0], top - SETS2.buildSink - lift, at[1]); prop.rotation.set(0, yaw, 0); g.add(prop); out.builds.push({prop, at, h: top, leaf: i, id: cd.id});
        const tipAt = [hit.p[0] + hit.n[0] * len * .9, hit.p[2] + hit.n[1] * len * .9]; tips.push([tipAt[0], leafTop(L, ...tipAt, tg) ?? top, tipAt[1]]); });
      for (let i = 0; i + 1 < tips.length; i++) { const br = TP.ropeBridge(T, tips[i], tips[i + 1]); g.add(br); out.props.push(br); }   // kids cross between the leaves
      out.extra.leaves = out.leaves.length; out.extra.bridges = Math.max(0, tips.length - 1); }
    else { const cd = cands[tier][k]; if (!cd) { undress(tier); return null; } out.id = cd.id; const probe = newProp(cd), sz = probe.userData.size ?? cd.m.size;
      const n = S.kind === 'palace' ? 1 : S.n, hx = sz[0] / 2, hz = sz[2] / 2, h0 = pad.floor + 8;
      // spacing: each house's width + 6 studs of chord at the stems' radius; the row centred on A
      const r0 = stemHit(tier, A, h0)?.r ?? 90, step = 2 * Math.asin(Math.min(.95, (hx + 3) / (r0 + hz))) / D * 1.05, azs = Array.from({length: n}, (_, i) => A + (i - (n - 1) / 2) * step);
      azs.forEach((az, i) => { const hit = stemHit(tier, az, h0); if (!hit) { err(`${tier} building ${i}: no stem at az ${az.toFixed(0)}`); return; } out.stemPts.push(hit);
        const embed = S.kind === 'palace' ? sz[2] * S.embedK : S.embed, cx = hit.p[0] + hit.n[0] * (hz - embed), cz = hit.p[2] + hit.n[1] * (hz - embed), yaw = Math.atan2(hit.n[0], hit.n[1]);
        const prop = i === 0 ? probe : newProp(cd), lift = (cd.m.ground - cd.m.min[1]) || 0, top = baseH(pad, cx, cz, hx, hz, yaw);
        prop.position.set(cx, top - SETS2.buildSink - lift, cz); prop.rotation.set(0, yaw, 0); g.add(prop); out.builds.push({prop, at: [cx, cz], h: top, hx, hz, yaw, id: cd.id}); if (S.kind === 'palace' && i === 0) out.crest = prop; });
      // a rope bridge between two stems above the houses (the two outermost stem hits, if they are different stems)
      if (S.kind === 'stems' && out.stemPts.length >= 2) { const a = out.stemPts[0], b = out.stemPts[out.stemPts.length - 1], hb = pad.floor + Math.max(22, sz[1] + 6);
        const ha = stemHit(tier, a.az, hb), hb2 = stemHit(tier, b.az, hb); if (ha && hb2 && ha.stem !== hb2.stem) { const br = TP.ropeBridge(T, [ha.p[0] + ha.n[0] * .6, hb, ha.p[2] + ha.n[1] * .6], [hb2.p[0] + hb2.n[0] * .6, hb, hb2.p[2] + hb2.n[1] * .6]); g.add(br); out.props.push(br); out.extra.bridge = {from: ha.stem, to: hb2.stem, span: br.userData.span}; }
        else out.extra.bridge = {none: 'the two end stems are the same stem at bridge height'}; } }
    // RAIN: wet FX (small): puddle sheen on the cloud round the houses + drips off the eaves
    if (tier === 'rain') { const sp = []; for (let i = 0; i < SETS2.tiers.rain.puddles; i++) { const b = out.builds[i % out.builds.length]; if (!b) break; const a = A * D + (i - 4) * .21, rr = Math.hypot(...b.at) + b.hz + 4 + (i % 3) * 3.5, x = Math.sin(a) * rr, z = Math.cos(a) * rr;
        if (TD.walkable(pad, x, z)) sp.push([x, TD.padSurface(pad, x, z) + .25, z, 1.3 + (i % 3) * .6]); }
      const pu = TP.puddles(T, sp); g.add(pu); out.props.push(pu); tg.updateMatrixWorld(true);
      const dr = TP.drips(T, out.builds.flatMap(({prop}) => { const bb = new T.Box3().setFromObject(prop), inv = tg.matrixWorld.clone().invert(), lo = bb.min.clone().applyMatrix4(inv), hi = bb.max.clone().applyMatrix4(inv), y = lo.y + (hi.y - lo.y) * .62;
        return [[lo.x + 1, y, hi.z - 1], [hi.x - 1, y, hi.z - 1], [(lo.x + hi.x) / 2, y, lo.z + 1]]; })); g.add(dr); out.props.push(dr); out.extra.puddles = sp.length; }
    // GOLD: Crest's roof pool on the palace + the rope line along the island's edge
    if (tier === 'gold') { if (out.crest) out.extra.pool = placePool(tg, out);
      const pts = [], a0 = Math.atan2(...dirOf(A)); for (let a = -SETS2.tiers.gold.ropeLine; a <= SETS2.tiers.gold.ropeLine; a += 6) { const th = (A + a) * D, d = [Math.sin(th), Math.cos(th)], rim = TD.padRim(pad, Math.atan2(d[1], d[0]));
        let k2 = .9; while (k2 > .6 && !TD.walkable(pad, d[0] * rim * k2, d[1] * rim * k2)) k2 -= .01; const x = d[0] * rim * k2, z = d[1] * rim * k2; pts.push([x, TD.padSurface(pad, x, z) ?? pad.floor, z]); }
      const rl = TP.ropeLine(T, pts); g.add(rl); out.props.push(rl); out.extra.ropeLine = pts.length; out.extra.a0 = +a0.toFixed(2); }
    // the kid ON the island: feet at standH (the sole TIERDECK.sink into the soft top), facing the camera side (outward)
    placeKid(out, spots[tier].wide);
    dressed[tier] = out; return out; }
  function placeKid(o, at) { const kid = kids[o.tier]; if (!kid) return; const h = TD.standH(o.pad, ...at), tg = tierOf(o.tier); tg.add(kid.root);
    applyPoseSample(kid, samplePose('idle', 0), {position: [at[0], h, at[1]], yaw: Math.atan2(at[0], at[1]) + 20 * D}); kid.root.updateMatrixWorld(true); o.kid = {at: [...at], h}; }
  function undress(tier) { const o = dressed[tier]; if (!o) return; o.group.parent?.remove(o.group); const kid = kids[tier]; if (kid) kid.root.parent?.remove(kid.root); dressed[tier] = null; }
  // Crest's roof pool (as W-SETS sets.js): rays straight down over the palace footprint; the highest FLAT patch that holds the tub gets it; none = a reported FAIL
  function placePool(tg, out) { const prop = out.crest; tg.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(prop), inv = tg.matrixWorld.clone().invert(), meshes = []; prop.traverse(o => o.isMesh && meshes.push(o));
    const N = 28, hits = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = bb.min.x + (bb.max.x - bb.min.x) * (i / N), z = bb.min.z + (bb.max.z - bb.min.z) * (j / N);
      rc.set(new T.Vector3(x, bb.max.y + 5, z), new T.Vector3(0, -1, 0)); rc.far = 1e4; const h = rc.intersectObjects(meshes, false)[0]; if (h && h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > .95) hits.push({i, j, y: h.point.y, p: h.point}); }
    const tub = TP.poolTub(T), need = Math.ceil(tub.userData.W / ((bb.max.x - bb.min.x) / N)) * Math.ceil(tub.userData.D / ((bb.max.z - bb.min.z) / N)) * .5;
    const byY = [...hits].sort((a, b) => b.y - a.y); let best = null;
    for (const h0 of byY) { const near = hits.filter(q => Math.abs(q.y - h0.y) < .6 && Math.abs(q.i - h0.i) <= 6 && Math.abs(q.j - h0.j) <= 6); if (near.length >= Math.max(6, need)) { const cx = near.reduce((s, q) => s + q.p.x, 0) / near.length, cz = near.reduce((s, q) => s + q.p.z, 0) / near.length; best = {p: new T.Vector3(cx, h0.y, cz), n: near.length}; break; } }
    if (!best) return {pass: false, why: 'no flat roof patch on the palace holds the tub', hits: hits.length};
    const lp = best.p.clone().applyMatrix4(inv); tub.position.copy(lp); out.group.add(tub); out.props.push(tub);
    const f1 = TP.floaty(T, {colour: TP.TIERPROPS.floaty[0]}); f1.position.set(lp.x - 2, lp.y + tub.userData.waterY - .3, lp.z + .5); out.group.add(f1);
    const f2 = TP.floaty(T, {colour: TP.TIERPROPS.floaty[1]}); f2.position.set(lp.x + tub.userData.W / 2 + 2.2, lp.y + .02, lp.z - 1); out.group.add(f2);
    const tw = TP.towel(T); tw.position.set(lp.x - tub.userData.W / 2 - 2, lp.y + .02, lp.z + 1.5); tw.rotation.y = .4; out.group.add(tw);
    out.poolParts = [tub, f1, f2, tw]; out.tub = tub; return {pass: true, roofY: +lp.y.toFixed(1), patch: best.n, local: lp.toArray().map(v => +v.toFixed(1))}; }
  // ---- placement gates: the kid's sole vs the stand height (the deck's own frame: valid under any lean), inside the walkable top; buildings on the island
  function feetGate(o) { const tg = o.group.parent, kid = kids[o.tier]; if (!kid || !o.kid) return {pass: false, why: 'no kid'}; tg.updateMatrixWorld(true); kid.root.updateMatrixWorld(true);
    const inv = tg.matrixWorld.clone().invert(); let lo = Infinity; kid.root.traverse(m => { if (!m.isMesh || !m.visible || !m.geometry) return; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, M = inv.clone().multiply(m.matrixWorld);
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) lo = Math.min(lo, new T.Vector3(x, y, z).applyMatrix4(M).y); });
    const top = TD.padSurface(o.pad, ...o.kid.at), gap = lo - (top - TD.TIERDECK.sink), inside = TD.walkable(o.pad, ...o.kid.at);
    return {soleBelowTop: +(top - lo).toFixed(2), sink: TD.TIERDECK.sink, gap: +gap.toFixed(2), inside, pass: inside && Math.abs(gap) <= .25 && top - lo <= .6, rule: 'sole .2 ± .25 below the cloud top (never floating, never deeper than .6 = the ankle)'}; }
  function buildGate(o) { const fails = []; for (const b of o.builds) { if (b.leaf != null) continue; const d = Math.hypot(...b.at), R0 = TD.padRim(o.pad, Math.atan2(b.at[1], b.at[0])) * TD.TIERDECK_ISLAND.rim.roll; if (d + Math.max(b.hx, b.hz) > R0) fails.push(`building at ${b.at.map(v => v.toFixed(0))} overhangs the island`); }
    return {n: o.builds.length, onStalk: o.stemPts.map(s => s.stem), pass: !fails.length && o.builds.length > 0, fails}; }
  // ---- the mask gates (this camera): stems share (the stalk's own pixels, occluded by everything) · the deck EDGE (island pixels next to background =
  // sky / the drop / other tiers: nothing of this tier's island, set, kid or the stalk drawn there) + the background share in the lower 2/3 (the drop)
  function maskGates(o) { const isl = islands[o.tier].mesh, kid = kids[o.tier]?.root; const st = c.visibility([stalk.stalk], 0);
    const I = c.maskOf([isl], true).px.slice(), N = c.maskOf([isl, o.group, ...(kid ? [kid] : []), stalk.stalk], false).px.slice(), W = c.maskOf([isl], true).w, H = I.length / 4 / W;
    let edge = 0, bgLow = 0; const on = (A, x, y) => A[(y * W + x) * 4] > 127;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!on(N, x, y) && y < H * 2 / 3) bgLow++; if (!on(I, x, y)) continue;
      if ((x > 0 && !on(N, x - 1, y)) || (x < W - 1 && !on(N, x + 1, y)) || (y > 0 && !on(N, x, y - 1)) || (y < H - 1 && !on(N, x, y + 1))) edge++; }
    const E = SETS2.edge; return {stems: {share: st.coverage, min: SETS2.stems.min, pass: st.coverage > SETS2.stems.min}, edge: {px: edge, share: +(edge / W).toFixed(3), dropShare: +(bgLow / (W * H)).toFixed(3), min: E.minShare, dropMin: E.dropMin, pass: edge / W >= E.minShare && bgLow / (W * H) >= E.dropMin, rule: 'island pixels bordering sky / the drop >= .25 x the frame width; background (sky / drop / other tiers) in the lower 2/3 >= 2 %'}}; }
  // ---- shadows: the sun's shadow camera fitted round the set, starting beyond the island ABOVE (its shadow must land on this tier: rule 2)
  function fitSun(ctr, r) { const off = r * 3 + 760; sun.position.copy(ctr).addScaledVector(SUN.dir, off); sun.target.position.copy(ctr); const cam = sun.shadow.camera; cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 1; cam.far = off + r * 3; cam.updateProjectionMatrix(); sun.target.updateMatrixWorld(); }
  const fitSet = o => { const b = c.boxOf(o.group); if (kids[o.tier]) b.union(c.boxOf(kids[o.tier].root)); fitSun(b.getCenter(new T.Vector3()), Math.max(60, b.getSize(new T.Vector3()).length() * .62)); };
  // ---- cameras (the shot kit)
  const kidBox = tier => c.arr(c.boxOf(kids[tier].root)), setBox = o => { const b = new T.Box3(); for (const {prop} of o.builds) b.union(c.boxOf(prop)); for (const L of o.leaves) b.union(c.boxOf(L)); return c.arr(b); };
  // the stems column above the set: the stem points from the floor to +120 studs (so the stems rise through the frame)
  const stemsBox = o => { const tg = tierOf(o.tier), w = tg.getWorldPosition(new T.Vector3()), b = new T.Box3(); for (const s of o.stemPts) { b.expandByPoint(new T.Vector3(w.x + s.p[0], w.y + o.pad.floor, w.z + s.p[2])); b.expandByPoint(new T.Vector3(w.x + s.p[0] * .8, w.y + o.pad.floor + 45, w.z + s.p[2] * .8)); } return c.arr(b); };
  // the deck EDGE + the DROP under the kid: the rim round the kid's azimuth (± 6°), from the rim's lip 30 studs down (a subject: the kit frames it)
  const edgeBox = o => { const w = tierOf(o.tier).getWorldPosition(new T.Vector3()), th0 = Math.atan2(o.kid.at[1], o.kid.at[0]), b = new T.Box3();
    for (const da of [-6, 0, 6]) { const th = th0 + da * D, R0 = TD.padRim(o.pad, th); for (const rr of [R0 - 4, R0 + 3]) for (const y of [o.pad.floor - 2, o.pad.floor - 30]) b.expandByPoint(new T.Vector3(w.x + Math.cos(th) * rr, w.y + y, w.z + Math.sin(th) * rr)); } return c.arr(b); };
  const kidSamples = tier => () => { const b = c.boxOf(kids[tier].root), m = b.getCenter(new T.Vector3()); return [m, new T.Vector3(m.x, b.max.y - .4, m.z), new T.Vector3(m.x, b.min.y + .8, m.z)]; };
  const isKid = tier => o => { for (let p = o; p; p = p.parent) if (p === kids[tier].root) return true; return false; };
  // the drone wide: the first (swing, el) of the list whose pose passes the kit (clear, the kid unblocked) AND the stems + edge gates; else the best edge (reported)
  function shootWide(o) { const tier = o.tier, test = c.kitTest(c.rayObjs(), [['kid', kidSamples(tier)(), isKid(tier)]]), subj = [{name: 'kid', kind: 'actor', box: kidBox(tier)}, {name: 'set', kind: 'thing', box: setBox(o)}, {name: 'stems', kind: 'thing', box: stemsBox(o)}, {name: 'edge', kind: 'thing', box: edgeBox(o)}];
    let best = null; const tried = [];
    for (const [sw, el] of SETS2.swingsW) { const S = c.solveShot({type: 'DRONE_WIDE', subjects: ['set', 'edge'], anchor: 'kid', angle: {yaw: sw, el}, framing: {anchorH: SETS2.tiers[tier].anchorH}}, subj, {aspect: camera.aspect, test, deocc: {maxForward: .1, maxBack: .4, step: 2}});
      if (!S.sample) { tried.push([sw, el, 'no pose']); continue; } c.look(S.sample(0)); const kin = kidIn(tier), mg = maskGates(o), ok = S.ok && kin && mg.stems.pass && mg.edge.pass; tried.push([sw, el, ok ? 'ok' : (S.ok ? '' : 'kit ') + (kin ? '' : 'kid-out ') + (mg.stems.pass ? '' : 'stems ') + (mg.edge.pass ? '' : 'edge ' + mg.edge.share)]);
      const sc = (kin ? 3 : 0) + (S.ok ? 2 : 0) + (mg.stems.pass ? 1 : 0) + Math.min(1, mg.edge.share / SETS2.edge.minShare) + (mg.edge.dropShare >= SETS2.edge.dropMin ? .5 : 0);
      if (!best || sc > best.sc) best = {S, sc, sw, el}; if (ok) break; }
    c.look(best.S.sample(0)); const kc = c.boxOf(kids[tier].root).getCenter(new T.Vector3()), kq = kc.clone().project(camera); return {...best.S, swing: best.sw, el: best.el, tried, dbg: {kid: kc.toArray().map(v => +v.toFixed(1)), kidNdc: kq.toArray().map(v => +v.toFixed(2)), pose: best.S.sample(0), ...camRim(o)}}; }
  const camRim = o => { const w = tierOf(o.tier).getWorldPosition(new T.Vector3()), p = camera.position.clone().sub(w), th = Math.atan2(p.z, p.x); return {camR: +Math.hypot(p.x, p.z).toFixed(1), camUp: +(p.y - o.pad.floor).toFixed(1), rimAtCam: +TD.padRim(o.pad, th).toFixed(1), kidR: +Math.hypot(...o.kid.at).toFixed(1), rimAtKid: +TD.padRim(o.pad, Math.atan2(o.kid.at[1], o.kid.at[0])).toFixed(1)}; };
  const kidIn = tier => { const kb = c.boxOf(kids[tier].root); camera.updateMatrixWorld(); for (const x of [kb.min.x, kb.max.x]) for (const y of [kb.min.y, kb.max.y]) for (const z of [kb.min.z, kb.max.z]) { const q = new T.Vector3(x, y, z).project(camera); if (Math.abs(q.x) > .96 || Math.abs(q.y) > .96 || q.z > 1) return false; } return true; };
  function shootGroup(o) { const tier = o.tier, test = c.kitTest(c.rayObjs(), [['kid', kidSamples(tier)(), isKid(tier)]]), subj = [{name: 'kid', kind: 'actor', box: kidBox(tier)}], out0 = Math.atan2(o.kid.at[0], o.kid.at[1]) / D; let S = null; const tried = [];
    for (const sw of SETS2.group.swings) { S = c.solveShot({type: 'GROUP', subjects: ['kid'], angle: {yaw: out0 + sw, el: SETS2.group.el}, framing: {fov: SETS2.group.fov, fill: SETS2.group.fill, part: 'all'}}, subj, {aspect: camera.aspect, test, deocc: {maxForward: .3, maxBack: .6, step: .5}}); tried.push(sw); if (S.ok) break; }
    if (S.sample) c.look(S.sample(0)); return {...S, tried}; }
  // the group spot: a few studs in front of the nearest building (outward), on the walkable top
  function groupSpot(o) { const b = o.builds[Math.floor(o.builds.length / 2)] ?? o.builds[0]; if (!b) return o.kid.at; const r = Math.hypot(...b.at), d = [b.at[0] / r, b.at[1] / r];
    const front = b.leaf != null ? r + 4 : r + (b.hz ?? 10) + 7; let at = [d[0] * front, d[1] * front]; for (let k = 0; k < 30 && !TD.walkable(o.pad, ...at); k++) at = [at[0] * .97, at[1] * .97]; return at; }
  const common = () => { c.setSun(); c.aerial?.set(1); c.showTownSide(0, 115); c.hero.root.visible = false; };
  const only = tier => { for (const t of Object.keys(SETS2.tiers)) if (t !== tier) undress(t); };
  const need = ['stalk', 'hero', 'aerial'], kitX = S => ({ok: S.ok, why: S.why ?? null, swing: S.swing, el: S.el, tried: S.tried, fov: +camera.fov.toFixed(1), dbg: S.dbg});
  // ---- tiles
  for (const tier of Object.keys(SETS2.tiers)) { const list = tier === 'mist' ? [want.mist?.length ? 0 : -1].filter(k => k >= 0) : (want[tier] ?? []).map((_, k) => k); R.tiers[tier] = {candidates: (want[tier] ?? []).map(Number), side: SETS2.tiers[tier].az > 90 ? 'shade (under the island above)' : 'sun'};
    for (const k of list) { const id = `${NAMES[tier]}_W${k + 1}`, ok = tier === 'mist' ? cands.mist.some(Boolean) : !!cands[tier][k]; have['set2_' + tier + k] = ok && !!kids[tier];
      TILES[id] = {title: `${NAMES[tier]} tier${tier === 'mist' ? ' (set built from #1 + the matching shack)' : ', candidate ' + (k + 1) + ' (' + want[tier][k] + ')'}: drone wide, a cast kid as the foreground anchor, stems + edge + drop`, need: [...need, 'set2_' + tier + k],
        f: () => { common(); only(tier); const o = dress(tier, k); placeKid(o, spots[tier].wide); fitSet(o); const S = shootWide(o);
          return {subjects: [...o.builds.map(b => b.prop), ...o.leaves, ...o.props], min: .08, whole: kids[tier].root, kitOk: S.ok, gates: () => maskGates(o), placement: allPass({feet: feetGate(o), builds: buildGate(o), dress: {errors: o.extra.errors, pass: !o.extra.errors.length}, ...(o.extra.pool ? {pool: o.extra.pool} : {})}),
            extra: {tier, k: k + 1, candidate: o.id, kit: kitX(S), ...o.extra}}; }}; }
    const gid = `${NAMES[tier]}_G`; have['set2_' + tier + 'g'] = (tier === 'mist' ? cands.mist.some(Boolean) : !!cands[tier]?.[0]) && !!kids[tier];
    TILES[gid] = {title: `${NAMES[tier]} tier: GROUP view, the kid ON the deck (feet in the cloud), a building close behind`, need: [...need, 'set2_' + tier + 'g'],
      f: () => { common(); only(tier); const o = dress(tier, 0); placeKid(o, groupSpot(o)); fitSet(o); const S = shootGroup(o);
        return {subjects: [kids[tier].root], min: .02, whole: kids[tier].root, kitOk: S.ok, placement: allPass({feet: feetGate(o)}), extra: {tier, candidate: o.id, kit: kitX(S), kidAt: o.kid.at.map(v => +v.toFixed(1))}}; }}; }
  // the LADDER strip: one camera offset for every tier (the set's side, dist studs from the axis, up studs above the floor, aimed at the axis): the light rising
  for (const tier of Object.keys(SETS2.tiers)) { const id = 'LADDER_' + NAMES[tier]; TILES[id] = {title: `light ladder: ${NAMES[tier]} from the same camera offset (one sun, one HDRI, one exposure)`, need: [...need, 'set2_' + tier + 'g'],
    f: () => { common(); only(tier); const o = dress(tier, 0); placeKid(o, spots[tier].wide); fitSet(o); const L = SETS2.ladder, tg = tierOf(tier), w = tg.getWorldPosition(new T.Vector3()), d = dirOf(spots[tier].A);
      c.look({position: [w.x + d[0] * L.dist, w.y + o.pad.floor + L.up, w.z + d[1] * L.dist], target: [w.x, w.y + o.pad.floor + L.aimUp, w.z], fov: 60});
      return {subjects: [islands[tier].mesh], min: .05, gates: () => maskGates(o), extra: {tier, ladder: {...L}, az: +spots[tier].A.toFixed(1), side: R.tiers[tier].side}}; }}; }
  // the deck-tilt strip: ONE camera (fitted at lean 0 to the kid at the Gold rope line + the palace + its pool), following the deck centre, world orientation kept
  let tiltCam = null; const rest = new Map();
  for (const P of SETS2.tilt) TILES[P.id] = {title: `deck tilt: the Gold edge + Crest's palace at ${P.label} (one camera; the palace, the tub and the kid ride the deck)`, need: [...need, 'set2_gold0'],
    f: () => { common(); only('gold'); c.setPose(stalkStill({lean: 0})); const o = dress('gold', 0); const tg0 = tierOf('gold');
      const ra = spots.gold.wide, ri = Math.hypot(...ra); placeKid(o, ra.map(v => v * (ri - 6) / ri)); scene.updateMatrixWorld(true);
      if (!tiltCam) {
        // a plain camera in the deck's frame: outside the rim beyond the kid, swung toward the tub, high enough to see the roof pool (TILT in SETS2)
        tg0.updateMatrixWorld(true); const K = tg0.worldToLocal(c.boxOf(kids.gold.root).getCenter(new T.Vector3())), P0 = tg0.worldToLocal(c.boxOf(o.tub ?? o.crest ?? o.group).getCenter(new T.Vector3())), TL = SETS2.tiltCam, M = K.clone().lerp(P0, TL.lerp);
        const out = Math.atan2(K.z, K.x) + TL.swing * D, dist = Math.max(TL.min, TL.k * Math.hypot(K.x - P0.x, K.z - P0.z));
        tiltCam = {fov: TL.fov, pL: new T.Vector3(K.x + Math.cos(out) * dist, Math.max(K.y, P0.y) + dist * TL.up, K.z + Math.sin(out) * dist), aL: M.clone().add(new T.Vector3(0, TL.aimUp, 0))}; }
      c.setPose(P.seq); fitSet(o); scene.updateMatrixWorld(true); // the camera RIDES the deck (its position + aim point in the tier's frame), world-up kept: the deck slopes through the frame, the camera never ends inside the tilted rim
      c.look({position: tg0.localToWorld(tiltCam.pL.clone()).toArray(), target: tg0.localToWorld(tiltCam.aL.clone()).toArray(), fov: tiltCam.fov});
      tg0.updateMatrixWorld(true); const tilt = +(Math.acos(Math.min(1, new T.Vector3(0, 1, 0).applyQuaternion(tg0.getWorldQuaternion(new T.Quaternion())).y)) / D).toFixed(2);
      return {subjects: [o.group], min: .04, whole: kids.gold.root, placement: allPass({feet: feetGate(o), rides: ridesGate(o, tg0), ...(o.extra.pool ? {pool: o.extra.pool} : {})}), gates: () => ({tub: c.visibility([o.tub ?? o.group], 0), kid: c.visibility([kids.gold.root], 0)}), extra: {pose: P.label, deckTiltDeg: tilt, cam: camera.position.toArray().map(v => +v.toFixed(1)), pool: o.extra.pool ?? null}}; }};
  // everything rides the deck: every set piece's and the kid's transform RELATIVE to the tier group is the same as at lean 0 (a child keeps its local matrix)
  function ridesGate(o, tg) { const items = [...o.builds.map(b => b.prop), ...o.props, kids.gold.root, ...(o.poolParts ?? []), islands.gold.mesh]; let worst = 0; tg.updateMatrixWorld(true); const inv = tg.matrixWorld.clone().invert();
    for (const it of items) { it.updateMatrixWorld(true); const L = inv.clone().multiply(it.matrixWorld).elements; if (!rest.has(it)) rest.set(it, L.slice()); const R0 = rest.get(it); for (let i = 0; i < 16; i++) worst = Math.max(worst, Math.abs(L[i] - R0[i])); }
    return {items: items.length, maxLocalDelta: +worst.toExponential(2), pass: worst < 1e-6}; }
  if (DEV) for (const tier of Object.keys(SETS2.tiers)) TILES['DBG_' + NAMES[tier]] = {title: 'dev overview', need: [], f: () => { common(); only(tier); const o = dress(tier, 0); fitSet(o); if (Q.has('nohaze')) c.aerial?.set(0);
    const w = tierOf(tier).getWorldPosition(new T.Vector3()), d = dirOf(spots[tier].A + 25); c.look({position: [w.x + d[0] * 520, w.y + 160, w.z + d[1] * 520], target: [w.x, w.y - 10, w.z], fov: 45}); return {subjects: [islands[tier].mesh], min: 0, extra: {}}; }};
  R.rule = {islands: SETS2.islands, sides: Object.fromEntries(Object.entries(SETS2.tiers).map(([k, v]) => [k, v.az])), sunAz: +S0.toFixed(1), ladder: SETS2.ladder};
  return {kids, cands, dress, undress, islands};
}
