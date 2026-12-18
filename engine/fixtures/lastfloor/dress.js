// engine/fixtures/lastfloor/dress.js — WORLD DRESSING (THE LAST FLOOR; stories/last-floor/PROMPT-DRESS.md, owner-approved pass after REEL 2). Opt-in `&dress=1`
// on hookworld.html (the reel pages lfBase / lfHigh / lfTiers, engine/presets/lastfloor.js PAGES): the SAME world, sun, HDRI, exposure, haze and tiles, made into
// LIVED-IN places you can film wide from any side. Existing kits + untouched Creator Store models only; nothing here is look-dev (no candidates).
//  ROOTS  the W1 farm village (Creator Store 89668928964280, untouched) placed THREE times round the stalk (the hook's side 115° + 245° + 180°), a village square
//         on the mud beside the roots: 2–4 market stalls (Creator Store, found by the farm's toolbox search `dressMarket`, picked by size: pickStalls), a hay pile,
//         Dad's turnip cart, a stepladder against the bark, the photo wall (five frames: the stalk leaning a little more each year, painted, no text), and
//         ~26 townsfolk (engine/crowd5.js calm crowd + ROOTS scarves, parts/scarf.js) idling / pointing / waving round it.
//  STALK  big leaves (the stalk's own leaf geometry + material) ringing the stalk below and above every tier, a few kids standing on the lower leaves.
//  TIERS  (the W-SETS 2 page, &w2=1): every island dressed at once, all round the ring: Mist shacks on big leaves + rope bridges, Rain ranch houses + puddles +
//         drips, White cottages, the Gold castle (Crest's palace + roof tub, the owner's pick) + gold banners along its front and the rope line; 20 people per
//         tier in that tier's scarf. The islands lose the puffball rim (billows hidden), retone to soft off-white tops + cool grey bellies (CLOUDTONE_DRESS),
//         the per-tier haze is lighter (TIERHAZE_DRESS: Mist / Rain still dim + cool, but the world behind stays visible: no grey studio wall).
//  Tiles  EST_ROOTS (lfBase), EST_STALK (lfHigh), EST_TIERS + EST_GOLD (lfTiers): the ESTABLISH frames Reel 3 opens each place with (a character visible).
// A missing model is an error naming its id (never a stand-in; ?dev = local smoke test only, box stand-ins).
import * as TD from '../../../parts/tierdeck.js';
import * as TP from '../../../parts/tierprops.js';
import {crowdRows, buildCrowd5} from '../../crowd5.js';
import {buildScarf} from '../../../parts/scarf.js';
import {smallProp} from '../../../parts/props.js';
import {photoFrame2} from '../../../parts/sets4/props6.js';
import {loadItem, robloxProp, loadManifest, robloxHair} from '../../roblox.js';
import {measureTown, placeTown} from '../../../parts/townkit.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {packImage6} from '../../../avatar-style/faces6.js';

export const DRESS = {
  towns: {sides: [-115, 180]},                         // extra copies of the Roots town (the hook's own copy stays at side 115)
  square: {az: 55, rK: 1.42, crowd: 26, seed: 11},     // the village square: azimuth from the hook side (deg), radius × the root flare
  stalls: {n: 3, size: {w: [5, 30], h: [5, 22]}, maxArea: 600},   // pickStalls: footprint w × d within w, height within h
  leaves: {rings: [{y: 38, n: 6, len: 46, az0: 10, people: 2}, {y: 96, n: 5, len: 52, az0: 40, people: 2}], tierBelow: 34, tierAbove: 26, perTier: [5, 3], len: [64, 50], people: 'scarf'},
  tiers: {extra: {mist: 2, rain: 2, white: 1}, crowd: 20, seed: 17, gap: 70},   // extra buildings per tier (round the ring, away from the W-SETS 2 set), people per tier
  gold: {banners: 8, bannerScale: 2.2},
  mud: {r: 1.5, lobe: .22, color: '#4a3a2b'},   // × the root flare
  est: {roots: {back: 100, camH: 15, aimIn: 120, aimH: 34, fov: 62, townIn: 15, hero: 52}, stalk: {az: 70, dist: 1050, y: 360, aimY: 600, fov: 58}, tiers: {az: 120, dist: 760, y: 560, aimY: 590, fov: 56}, gold: {fov: 52}},
};
const D = Math.PI / 180, POSES = ['idle', 'idle', 'idle', 'point', 'wave', 'hips', 'idle', 'phone'].filter(p => p !== 'phone');

// ---- pure: pick the market stalls from the farm's toolbox digest (assets/roblox/dressMarket.json: {candidates: [{id, ok, size, name}]}) — the first n DIGESTED
// models whose footprint + height fit a stall (search order kept: deterministic), never two of the same name, never one with brand-named parts (text / decals are never digested)
export function pickStalls(rep, o = DRESS.stalls) { const out = [], names = new Set();
  for (const c of rep?.candidates ?? []) { if (!c?.ok || !c.size || c.brandy?.length) continue; const [w, h, d] = c.size, n = String(c.name ?? '').toLowerCase();
    if (w < o.size.w[0] || w > o.size.w[1] || d < o.size.w[0] || d > o.size.w[1] || h < o.size.h[0] || h > o.size.h[1] || w * d > o.maxArea || names.has(n)) continue;
    names.add(n); out.push(c); if (out.length >= o.n) break; }
  return out; }
// ---- pure: the photo wall's lean per frame (deg): a little more each year
export const photoLean = k => +(1.5 + k * 2.2).toFixed(2);

export async function installDress(c) {
  const {T, scene, stalk, hero, TILES, have, info, errors, base, DEV, FPK, STALK_R, towns, look, fitShadow, sunAz, dirAz, boxOf} = c, R = info.dress = {towns: [], stalls: [], placed: []};
  const SETS = !!c.SETSR, rc = new T.Raycaster(), bark = []; stalk.stalk.traverse(m => { if (m.isMesh) bark.push(m); });
  const W = o => o.getWorldPosition(new T.Vector3()), hookAz = sunAz() + 35;
  // ---- the crowd (engine/crowd5.js, the locked calm crowd + Face Pack + Roblox hair as the golden fixture; members bucketed by ground height) + the tier scarves
  const RBM = await loadManifest(base).catch(() => null), rbHair = [];
  for (const h of (RBM?.hair ?? []).filter(h => h.use)) { const it = await loadItem(base, h.id).catch(() => null); if (it?.ok && it.mesh) rbHair.push({...robloxHair(T, base, it), tone: h.tone ?? null}); }
  R.crowdHairs = rbHair.length;
  const scarfGeo = {}, scarfOf = tier => { if (scarfGeo[tier]) return scarfGeo[tier]; const g = buildScarf(T, tier); g.updateMatrixWorld(true); const gs = []; let mat = null;
    g.traverse(o => { if (!o.isMesh) return; const q = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(q.attributes)) if (!['position', 'normal'].includes(k)) q.deleteAttribute(k); gs.push(q.index ? q.toNonIndexed() : q); mat ??= o.material; });
    return (scarfGeo[tier] = {geo: mergeGeometries(gs), mat}); };
  let crowdSeed = 0; const pool = crowdRows({mode: 'staged', rect: {x0: -40, x1: 40, z0: -40, z1: 40}, face: [0, 400], seed: 23, paint: true});
  // spots [{x, y, z, yaw, pose?}] in parent's local frame → instanced people + scarves (people wear `tier`'s scarf)
  async function crowdAt(parent, spots, tier, name) { const g = new T.Group(); g.name = 'dress-crowd-' + name; const by = new Map();
    spots.forEach((s, i) => { const m0 = pool[(crowdSeed++ * 7 + 3) % pool.length], m = {...m0, x: s.x, z: s.z, yaw: s.yaw, pose: s.pose ?? POSES[(i * 5 + crowdSeed) % POSES.length], turned: false, ...(s.face ? {packFace: s.face} : {})};   // REEL v2B (opt-in spot `face`: a Face Pack name)
      const k = Math.round(s.y * 4) / 4; if (!by.has(k)) by.set(k, []); by.get(k).push(m); });
    const S = scarfOf(tier), M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), FF = FPK?.loaded ? {...FPK.faces} : null;
    if (FF) for (const s of spots) if (s.face && !FF[s.face]) { const im = packImage6(s.face); if (im) FF[s.face] = im; else errors.push(`dress: crowd ${name}: Face Pack face "${s.face}" not in the pack`); }
    for (const [y, list] of by) { const cg = await buildCrowd5(T, list, {brows: true, paint: true, robloxHair: rbHair.length ? rbHair : null, hairSeed: 5, facePack: FF ? {faces: FF, mix: FPK.mix, seed: 5} : null});
      cg.position.y = y; g.add(cg); const sc = new T.InstancedMesh(S.geo, S.mat, list.length); sc.name = 'dress-scarves'; sc.castShadow = true; sc.receiveShadow = true;
      list.forEach((m, k) => { Q.setFromAxisAngle(Y, m.yaw); M.compose(new T.Vector3(m.x, y + 3 * m.scale, m.z), Q, new T.Vector3(m.scale, m.scale, m.scale)); sc.setMatrixAt(k, M); });
      sc.instanceMatrix.needsUpdate = true; sc.computeBoundingSphere(); sc.frustumCulled = false; g.add(sc); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); parent.add(g); R.placed.push({crowd: name, people: spots.length, scarf: tier}); return g; }
  // ---- a Creator Store model, untouched (native studs; only a placement + heading), or a box stand-in under ?dev
  const items = new Map(); async function storeProp(id, why) { if (!items.has(id)) { const it = await loadItem(base, id).catch(() => null); items.set(id, it?.meshes?.length ? {it, m: measureTown(it)} : null); }
    const e = items.get(id); if (!e) { if (DEV) { const g = new T.Group(), b = new T.Mesh(new T.BoxGeometry(12, 9, 10).translate(0, 4.5, 0), new T.MeshStandardMaterial({color: '#9a7b5a'})); g.add(b); g.userData.size = [12, 9, 10]; g.userData.lift = 0; return g; }
      errors.push(`dress: Creator Store model ${id} missing (${why}; assets/roblox/items/${id}.json)`); return null; }
    if (e.proto) return e.proto.clone(true);   // every further copy shares the first copy's geometry + materials (the Tiers page carries 4 house sets + the land)
    const p = robloxProp(T, base, e.it); p.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); p.userData.lift = (e.m.ground - e.m.min[1]) || 0; p.userData.size = p.userData.size ?? e.m.size; p.userData.m = e.m;
    e.proto = p; return p.clone(true); }
  // ---- stems: a ray from outside toward the axis at (azimuth deg, world y) → the bark surface point + its outward horizontal normal
  function stemAt(az, y, far = 700) { const d = [Math.sin(az * D), Math.cos(az * D)]; rc.set(new T.Vector3(d[0] * far, y, d[1] * far), new T.Vector3(-d[0], 0, -d[1])); rc.far = far; const x = rc.intersectObjects(bark, false)[0]; if (!x) return null;
    let n = x.face ? x.face.normal.clone().transformDirection(x.object.matrixWorld).setY(0) : new T.Vector3(d[0], 0, d[1]); if (n.lengthSq() < 1e-6 || n.dot(new T.Vector3(d[0], 0, d[1])) < .2) n = new T.Vector3(d[0], 0, d[1]); n.normalize(); return {p: x.point, n, r: Math.hypot(x.point.x, x.point.z)}; }
  // a big leaf (the stalk's own leaf geometry + material, as sets2 bigLeaf) rooted at a world bark point, pointing out along n, `lift` deg up; parent-local
  function bigLeaf(parent, p, n, len, lift = 5) { const out = new T.Vector3(n.x * Math.cos(lift * D), Math.sin(lift * D), n.z * Math.cos(lift * D)).normalize(), side = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), out).normalize(), up = new T.Vector3().crossVectors(out, side).normalize();
    const L = new T.Mesh(stalk.leaves.geometry, stalk.leaves.material); L.name = 'leaf-dress'; L.castShadow = true; L.receiveShadow = true; L.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(out, up, side.clone().negate()));
    parent.updateMatrixWorld(true); const inv = parent.matrixWorld.clone().invert(); L.position.copy(p.clone().addScaledVector(n, -1.2).applyMatrix4(inv)); const pq = parent.getWorldQuaternion(new T.Quaternion()).invert(); L.quaternion.premultiply(pq); L.scale.setScalar(len); parent.add(L); L.updateMatrixWorld(true); return L; }
  const topOf = (mesh, x, z, y0) => { rc.set(new T.Vector3(x, y0 + 60, z), new T.Vector3(0, -1, 0)); rc.far = 200; const h = rc.intersectObject(mesh, false)[0]; return h ? h.point.y : null; };

  // ===================== ROOTS (every hookworld page: the ground is in the high views too) =====================
  const roots = new T.Group(); roots.name = 'dress-roots'; scene.add(roots);
  const t0 = towns.find(Boolean); if (t0) for (const side of DRESS.towns.sides) { const d = dirAz(hookAz), P = placeTown(t0.m, {stalkR: STALK_R, dir: [d.x, d.z], side}), cp = t0.prop.clone(true); cp.name = 'dress-town-' + side; cp.visible = true;
    cp.position.set(P.at[0], 0, P.at[1]); cp.rotation.set(0, P.yaw, 0); roots.add(cp); R.towns.push({id: t0.id, side, at: P.at.map(v => +v.toFixed(0))}); }
  else errors.push('dress: the Roots town is missing (no copy to ring the stalk with)');
  const SQ = DRESS.square, sqAz = hookAz + SQ.az, out = dirAz(sqAz), tan = new T.Vector3(out.z, 0, -out.x), O = out.clone().multiplyScalar(STALK_R * SQ.rK);
  const at = (x, z) => O.clone().addScaledVector(tan, x).addScaledVector(out, z);   // square-local: x along the ring, z outward (+ away from the stalk)
  const face = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);
  const place = (obj, p, yaw, y = 0) => { obj.position.set(p.x, y, p.z); obj.rotation.set(0, yaw, 0); roots.add(obj); obj.updateMatrixWorld(true); return obj; };
  // the mud round the roots (a lobed disc under the root flare; the page's green4 meadow beyond): plain material, seeded lobes
  { const M = DRESS.mud, N = 160, sh = new T.Shape(); for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2, r = STALK_R * (M.r + M.lobe * (Math.sin(a * 3 + 1.3) * .6 + Math.sin(a * 7 + .4) * .3 + Math.sin(a * 13) * .1));
      k ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const mud = new T.Mesh(new T.ShapeGeometry(sh, 2).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({color: M.color, roughness: .82, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}));
    mud.name = 'ground-mud'; mud.position.y = .015; mud.receiveShadow = true; roots.add(mud); R.placed.push({prop: 'mud (in-repo disc)'}); }   // MOTION WIRE: y .015 = UNDER the page's CC0 mud decal (parts/roots.js, y .04, the same polygon offset): at the same height the two tied in depth and the Roots ground flickered gravel ↔ flat brown frame to frame
  // the market stalls (Creator Store via the farm's toolbox search; picked by size, untouched)
  const mrep = await (await fetch(new URL('assets/roblox/dressMarket.json', base)).catch(() => null))?.json?.().catch(() => null) ?? null, picks = pickStalls(mrep);
  if (picks.length < 2 && !DEV) errors.push(`dress: market stalls missing: ${picks.length} of ${DRESS.stalls.n} digested stall-sized models in assets/roblox/dressMarket.json (roblox-fetch --towns-discover --section dressMarket)`);
  const stallSpots = [[-24, 6], [-2, 13], [20, 7], [36, -2]], stallIds = picks.length ? picks.map(p => p.id) : DEV ? ['dev1', 'dev2', 'dev3'] : [];
  for (let k = 0; k < stallIds.length; k++) { const p = await storeProp(stallIds[k], 'market stall'); if (!p) continue; const s = at(...stallSpots[k]); place(p, s, face(s, at(4, -6)), .05 - p.userData.lift); R.stalls.push({id: stallIds[k], name: picks[k]?.name ?? 'DEV', size: picks[k]?.size ?? null}); }
  // the hay pile (where thrown-down kids land): sacks + a mound of the village kit's hay colour (in-repo props, plain materials)
  { const g = new T.Group(); g.name = 'prop-hay'; const hay = new T.MeshStandardMaterial({color: '#cfae58', roughness: 1}); for (let k = 0; k < 7; k++) { const m = new T.Mesh(new T.SphereGeometry(1, 18, 12), hay), a = k * 2.3, r = k ? 2.6 + (k % 3) : 0;
      m.scale.set(4.2 - r * .4, 2.6 - r * .3, 3.8 - r * .4); m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.add(m); } for (let k = 0; k < 3; k++) { const b = smallProp('sack', k + 2); b.scale.setScalar(1.6); b.position.set(-5 + k * 1.8, 0, 3.6); g.add(b); }
    place(g, at(-30, -16), 0); R.placed.push({prop: 'hay pile (in-repo spheres + parts/props.js sack)'}); }
  // Dad's turnip cart (parts/props.js cart) full of turnips (two-tone spheres + leaf tufts)
  { const g = new T.Group(); g.name = 'prop-turnipcart'; const cart = smallProp('cart', 3); cart.scale.setScalar(2.2); g.add(cart); const tw = new T.MeshStandardMaterial({color: '#ece3e8', roughness: .7}), tp = new T.MeshStandardMaterial({color: '#7b3f73', roughness: .7}), lf = new T.MeshStandardMaterial({color: '#5d8a3a', roughness: .9});
    for (let k = 0; k < 18; k++) { const x = -2.2 + (k % 6) * .88, z = -1.2 + Math.floor(k / 6) * 1.1, y = 2.85 + (k % 2) * .25, t = new T.Group(); const a = new T.Mesh(new T.SphereGeometry(.42, 12, 10), tw); a.scale.y = .9; const b = new T.Mesh(new T.SphereGeometry(.43, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.2), tp);
      const l = new T.Mesh(new T.ConeGeometry(.18, .7, 5), lf); l.position.y = .62; t.add(a, b, l); t.position.set(x, y, z); t.rotation.z = (k % 3 - 1) * .25; g.add(t); }
    place(g, at(12, 22), face(at(12, 22), at(0, 0)) + 1.3); R.placed.push({prop: "Dad's turnip cart (parts/props.js cart + turnips)"}); }
  // the stepladder against the bark (two wooden A-frame legs + rungs, in-repo boxes)
  { const s = stemAt(sqAz - 6, 6); if (s) { const g = new T.Group(); g.name = 'prop-stepladder'; const wood = new T.MeshStandardMaterial({color: '#a97c4a', roughness: .85}), H = 7.5;
      for (const sx of [-.9, .9]) for (const sz of [-.9, .9]) { const leg = new T.Mesh(new T.BoxGeometry(.22, H, .3), wood); leg.position.set(sx, H / 2 - .2, sz * .7); leg.rotation.x = -sz * .2; g.add(leg); }
      for (let k = 1; k < 6; k++) { const r = new T.Mesh(new T.BoxGeometry(2, .16, .5), wood); r.position.set(0, k * 1.2, -.7 + k * .02); g.add(r); }
      const p = s.p.clone().addScaledVector(s.n, 3.2); place(g, p, Math.atan2(s.n.x, s.n.z)); R.placed.push({prop: 'stepladder (in-repo boxes)'}); } }
  // the photo wall: a board on posts with five frames (parts/sets4/props6.js photoFrame2), each a painted photo of the stalk leaning a little more (no text)
  { const g = new T.Group(); g.name = 'prop-photowall'; const wood = new T.MeshStandardMaterial({color: '#7a5a3c', roughness: .9}), board = new T.Mesh(new T.BoxGeometry(17, 6, .35), wood); board.position.set(0, 4.4, -.25); g.add(board);
    for (const x of [-8.2, 8.2]) { const post = new T.Mesh(new T.BoxGeometry(.4, 7.6, .4), wood); post.position.set(x, 3.8, -.25); g.add(post); }
    const roof = new T.Mesh(new T.BoxGeometry(18, .3, 1.6), wood); roof.position.set(0, 7.6, .3); g.add(roof);
    for (let k = 0; k < 5; k++) { const f = photoFrame2(k), ph = f.getObjectByName('photo'), cv = document.createElement('canvas'); cv.width = 128; cv.height = 160; const x = cv.getContext('2d'), lean = photoLean(k);
      const sky = x.createLinearGradient(0, 0, 0, 160); sky.addColorStop(0, '#9cc3e6'); sky.addColorStop(1, '#dfe9ef'); x.fillStyle = sky; x.fillRect(0, 0, 128, 160); x.fillStyle = '#6f9a48'; x.fillRect(0, 128, 128, 32);
      x.fillStyle = 'rgba(255,255,255,.85)'; for (const [cy, w] of [[52, 70], [84, 80], [110, 88]]) { x.beginPath(); x.ellipse(64, cy, w / 2, 5, 0, 0, Math.PI * 2); x.fill(); }
      x.save(); x.translate(64, 132); x.rotate(lean * 3 * D); x.fillStyle = '#5b6b35'; x.beginPath(); x.moveTo(-11, 0); x.lineTo(-3, -128); x.lineTo(3, -128); x.lineTo(11, 0); x.closePath(); x.fill(); x.restore();
      x.fillStyle = '#c0392b'; x.fillRect(62, 136, 4, 6); x.fillStyle = '#5a7fb0'; x.fillRect(50 + k * 3, 138, 3, 6); x.fillRect(74 - k * 2, 137, 3, 6);   // a tiny birthday group at the base (no faces, no text)
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; ph.material = new T.MeshStandardMaterial({map: tx, roughness: .6}); f.position.set((k - 2) * 3.1, 4.4 + (k % 2) * .3, 0); f.rotation.z = (k - 2) * .02; g.add(f); }
    const p = at(-12, -4); place(g, p, face(p, at(-2, 30))); R.placed.push({prop: 'photo wall (parts/sets4/props6.js photoFrame2 × 5, painted lean ' + [0, 1, 2, 3, 4].map(photoLean).join('/') + '°)'}); }
  // the townsfolk (ROOTS scarves): in front of the stalls, at the photo wall, round the hay and the cart, a few walking the square
  { const spots = [], rnd = (() => { let s = SQ.seed * 9301; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), C = at(0, 6);
    const near = (x, z, n, r, look) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, q = at(x + Math.cos(a) * r * (.5 + rnd() * .5), z + Math.sin(a) * r * (.5 + rnd() * .5)); spots.push({x: q.x, y: 0, z: q.z, yaw: face(q, look ?? at(x, z)) + (rnd() - .5) * .8}); } };
    stallSpots.slice(0, Math.max(3, stallIds.length)).forEach(([x, z]) => near(x, z - 7, 3, 5)); near(-12, 1, 4, 4.5, at(-12, -4)); near(-30, -9, 3, 6); near(12, 16, 3, 5); near(0, 0, SQ.crowd - spots.length - 2, 16, C);
    spots.push({...(q => ({x: q.x, y: 0, z: q.z}))(at(-6, -12)), yaw: face(at(-6, -12), at(-6, -60)), pose: 'point'}); spots.push({...(q => ({x: q.x, y: 0, z: q.z}))(at(-3, -11)), yaw: face(at(-3, -11), at(-6, -60)), pose: 'idle'});
    await crowdAt(roots, spots, 'ROOTS', 'roots'); R.square = {az: +sqAz.toFixed(1), r: +(STALK_R * SQ.rK).toFixed(0), people: spots.length}; }
  const squareGroup = roots;

  // ===================== STALK: big leaves ringing the stalk + kids on the lower leaves =====================
  const leafG = new T.Group(); leafG.name = 'dress-leaves'; stalk.group.add(leafG); const lowLeaves = []; let leafN = 0;
  for (const ring of DRESS.leaves.rings) for (let k = 0; k < ring.n; k++) { const az = hookAz + ring.az0 + k * 360 / ring.n, s = stemAt(az, ring.y); if (!s) continue; const L = bigLeaf(leafG, s.p, s.n, ring.len, 4); leafN++; if (k < ring.people) lowLeaves.push({L, s, len: ring.len}); }
  stalk.tiers.forEach((tg, i) => { if (tg.name === 'tier-last') return; const y0 = W(tg).y; for (const [j, dy] of [[0, -DRESS.leaves.tierBelow], [1, DRESS.leaves.tierAbove]]) { const n = DRESS.leaves.perTier[j];
    for (let k = 0; k < n; k++) { const az = hookAz + 25 + i * 37 + j * 31 + k * 360 / n, s = stemAt(az, y0 + dy); if (!s) continue; bigLeaf(tg, s.p, s.n, DRESS.leaves.len[j], 6); leafN++; } } });
  R.leaves = leafN; scene.updateMatrixWorld(true);
  { const spots = []; for (const {L, s, len} of lowLeaves) for (const f of [.45, .62]) { const q = s.p.clone().addScaledVector(s.n, len * f), y = topOf(L, q.x, q.z, q.y); if (y == null) continue; spots.push({x: q.x, y: y - .05, z: q.z, yaw: Math.atan2(s.n.x, s.n.z) + (f > .5 ? .4 : -.3), pose: f > .5 ? 'wave' : 'idle'}); }
    if (spots.length) await crowdAt(scene, spots, 'ROOTS', 'leaves'); R.leafPeople = spots.length; }

  // ===================== TIERS (the W-SETS 2 page): every island dressed, all round the ring =====================
  const tierSets = {}; const Sx = c.SETSR;
  if (SETS && Sx) {
    for (const [tier, isl] of Object.entries(Sx.islands)) { isl.mesh.traverse(o => { if (o.name === 'deckpad-billows') o.visible = false; }); TD.toneDeck(T, isl.mesh, TD.CLOUDTONE_DRESS[tier] ?? TD.CLOUDTONE_DRESS.white); }   // no puffball rim; cloud tones
    const tierOf = n => stalk.tiers.find(t => t.name === 'tier-' + n), SC = {mist: 'MIST', rain: 'RAIN', white: 'WHITE', gold: 'GOLD'};
    for (const tier of ['mist', 'rain', 'white', 'gold']) { Sx.dress(tier, 0); }   // the W-SETS 2 sets (the owner's picks) on every tier at once
    for (const tier of ['mist', 'rain', 'white', 'gold']) { const tg = tierOf(tier), isl = Sx.islands[tier], pad = isl.pad, base0 = Sx.dress(tier, 0), A = Math.atan2(...(() => { const b = base0?.builds?.[0]; return b ? [b.at[0], b.at[1]] : [0, 1]; })()) / D;
      const g = new T.Group(); g.name = 'dress-tier-' + tier; tg.add(g); const builds = [], wy = W(tg).y, nExtra = DRESS.tiers.extra[tier] ?? 0, ids = tier === 'mist' ? (Sx.cands.mist ?? []).filter(Boolean).map(x => x.id) : [(Sx.cands[tier] ?? []).filter(Boolean)[0]?.id].filter(Boolean);
      for (let k = 0; k < nExtra && ids.length; k++) { const az = A + 180 + (k - (nExtra - 1) / 2) * DRESS.tiers.gap, id = ids[k % ids.length], p = await storeProp(id, tier + ' house'); if (!p) continue; const sz = p.userData.size;
        if (tier === 'mist') { const s = stemAt(az, wy + pad.floor + 11); if (!s) continue; const len = Math.max(64, Math.max(sz[0], sz[2]) * 1.55), L = bigLeaf(g, s.p, s.n, len, 4), q = s.p.clone().addScaledVector(s.n, len * .5), y = topOf(L, q.x, q.z, q.y);
          if (y == null) continue; const lp = g.worldToLocal(new T.Vector3(q.x, y - .5 - p.userData.lift, q.z)); p.position.copy(lp); p.rotation.set(0, Math.atan2(s.n.x, s.n.z), 0); g.add(p); builds.push({p, az, tip: s.p.clone().addScaledVector(s.n, len * .9), y}); }
        else { const s = stemAt(az, wy + pad.floor + 8); if (!s) continue; const hz = sz[2] / 2, hx = sz[0] / 2, ctr = s.p.clone().addScaledVector(s.n, hz - 2), lc = g.worldToLocal(ctr.clone()); const top = TD.padSurface(pad, lc.x, lc.z) ?? pad.floor;
          p.position.set(lc.x, top - .5 - p.userData.lift, lc.z); p.rotation.set(0, Math.atan2(s.n.x, s.n.z), 0); g.add(p); builds.push({p, az, hx, hz, lc}); } }
      if (tier === 'mist' && builds.length >= 2) for (let k = 0; k + 1 < builds.length; k++) { const a = g.worldToLocal(builds[k].tip.clone().setY(builds[k].y)), b = g.worldToLocal(builds[k + 1].tip.clone().setY(builds[k + 1].y)); g.add(TP.ropeBridge(T, a.toArray(), b.toArray())); }
      if (tier === 'rain') { const sp = []; builds.forEach(b => { for (let i = 0; i < 4; i++) { const r = Math.hypot(b.lc.x, b.lc.z) + b.hz + 4 + i * 3, a = Math.atan2(b.lc.x, b.lc.z) + (i - 1.5) * .06, x = Math.sin(a) * r, z = Math.cos(a) * r; if (TD.walkable(pad, x, z)) sp.push([x, TD.padSurface(pad, x, z) + .25, z, 1.2 + (i % 3) * .5]); } }); if (sp.length) g.add(TP.puddles(T, sp)); }
      if (tier === 'gold' && base0?.crest) { const cb = new T.Box3().setFromObject(base0.crest), cc = cb.getCenter(new T.Vector3()), n = DRESS.gold.banners, rr = Math.max(cb.max.x - cb.min.x, cb.max.z - cb.min.z) / 2 + 4, toAx = Math.atan2(-cc.x, -cc.z);
        for (let k = 0; k < n; k++) { const a = toAx + Math.PI + (k - (n - 1) / 2) * (2.4 / n), wp = new T.Vector3(cc.x + Math.sin(a) * rr, 0, cc.z + Math.cos(a) * rr), lp = g.worldToLocal(wp.clone()); if (!TD.walkable(pad, lp.x, lp.z)) continue;
          const b = smallProp('banner', k + 1, {color: k % 2 ? '#e2ac2c' : '#f0c75a', h: 5}); b.scale.setScalar(DRESS.gold.bannerScale); b.position.set(lp.x, TD.padSurface(pad, lp.x, lp.z) - .4, lp.z); b.rotation.y = a; g.add(b); } R.placed.push({prop: 'gold banners × ' + n + ' (parts/props.js banner) round the castle front'}); }
      // the people: in front of every building of the tier (base set + extras) and along the edge (gold: the rope line), feet in the cloud (TD.standH)
      const fronts = [...(base0?.builds ?? []).map(b => ({lc: new T.Vector3(b.at[0], 0, b.at[1]), hz: b.hz ?? 10})), ...builds.map(b => ({lc: b.lc ?? g.worldToLocal(b.tip.clone()), hz: b.hz ?? 6}))], spots = [], N = DRESS.tiers.crowd;
      let sd = DRESS.tiers.seed + tier.length * 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0, tries = 0; spots.length < N && tries < 400; tries++, i++) { const f = fronts[i % fronts.length]; if (!f) break; const r0 = Math.hypot(f.lc.x, f.lc.z), a0 = Math.atan2(f.lc.x, f.lc.z), gold = tier === 'gold' && i % 3 === 0;
        const rr = gold ? TD.padRim(pad, Math.atan2(f.lc.z, f.lc.x)) * (.84 + rnd() * .06) : r0 + f.hz + 3 + rnd() * 14, a = a0 + (rnd() - .5) * (gold ? .9 : .35), x = Math.sin(a) * rr, z = Math.cos(a) * rr;
        if (!TD.walkable(pad, x, z) || spots.some(s => Math.hypot(s.x - x, s.z - z) < 2.6)) continue; spots.push({x, y: TD.standH(pad, x, z), z, yaw: gold ? a : a + Math.PI + (rnd() - .5) * 1.2}); }
      await crowdAt(tg, spots, SC[tier], tier); tierSets[tier] = {g, builds: builds.length, base: base0?.builds?.length ?? 0, people: spots.length, A: +A.toFixed(0)}; }
    R.tiers = tierSets; }

  // ===================== the ESTABLISH tiles =====================
  const heroAt = (p, yaw) => { applyPoseSample(hero, samplePose('idle', 0), {position: p.toArray(), yaw}); hero.root.updateMatrixWorld(true); };
  const need = ['stalk', 'hero', 'dress'], E = DRESS.est; have.dress = true;
  const sideCommon = () => { c.setSun(); c.aerial?.set(1); c.showTownSide?.(0, 115); };
  if (!SETS) {
    TILES.EST_ROOTS = {title: 'ESTABLISH ROOTS: the village square at the stalk base (stalls, hay, cart, ladder, photo wall, townsfolk), houses beside, the stalk climbing out of frame', need,
      f: () => { sideCommon(); const e = E.roots, S = at(0, 4), toStalk = S.clone().setY(0).negate().normalize();
        // the nearest town copy (the hook's own at side 115 too) beside the stalk: turn from the stalk toward it until the town sits <= townIn deg off centre (portrait frame)
        const d0 = dirAz(hookAz), tw = [...R.towns.map(t => new T.Vector3(t.at[0], 0, t.at[1])), ...(t0 ? [placeTown(t0.m, {stalkR: STALK_R, dir: [d0.x, d0.z], side: 115}).at] : []).map(a => new T.Vector3(a[0], 0, a[1]))];
        const best = tw.map(t => ({t, a: toStalk.angleTo(t.clone().sub(S).setY(0).normalize())})).sort((x, y) => x.a - y.a)[0], view = toStalk.clone();
        if (best) { const tdir = best.t.clone().sub(S).setY(0).normalize(), turn = Math.max(best.a / 2, best.a - e.townIn * D), Y = new T.Vector3(0, 1, 0), v1 = toStalk.clone().applyAxisAngle(Y, turn), v2 = toStalk.clone().applyAxisAngle(Y, -turn); view.copy(v1.angleTo(tdir) < v2.angleTo(tdir) ? v1 : v2); (R.square ??= {}).townOffDeg = +((best.a - turn) / D).toFixed(1); }
        const cam = S.clone().addScaledVector(view, -e.back).setY(e.camH), aim = S.clone().addScaledVector(view, e.aimIn).setY(e.aimH), hp = cam.clone().addScaledVector(view, e.hero).setY(0).addScaledVector(new T.Vector3(view.z, 0, -view.x), 5);
        heroAt(hp, face(hp, S) - .5); look({position: cam.toArray(), target: aim.toArray(), fov: e.fov}); fitShadow(at(0, -10), 160);
        return {subjects: [squareGroup], min: .05, whole: hero.root, focus: cam.distanceTo(hp), extra: {est: 'ROOTS', towns: R.towns, stalls: R.stalls, square: R.square, cam: cam.toArray().map(v => +v.toFixed(1))}}; }};
    TILES.EST_STALK = {title: 'ESTABLISH STALK: the stalk from outside at Mist height, big leaves at every tier, kids on the lower leaves, the decks layered above', need,
      f: () => { sideCommon(); const e = E.stalk, d = dirAz(hookAz + e.az), cam = new T.Vector3(d.x * e.dist, e.y, d.z * e.dist), aim = new T.Vector3(0, e.aimY, 0); look({position: cam.toArray(), target: aim.toArray(), fov: e.fov});
        const lp = lowLeaves[0]; if (lp) { const q = lp.s.p.clone().addScaledVector(lp.s.n, lp.len * .3); heroAt(new T.Vector3(q.x, (topOf(lp.L, q.x, q.z, q.y) ?? q.y) - .05, q.z), Math.atan2(lp.s.n.x, lp.s.n.z)); }
        fitShadow(new T.Vector3(0, 300, 0), 520); return {subjects: [stalk.stalk], min: .08, focus: cam.distanceTo(aim), extra: {est: 'STALK', leaves: R.leaves, leafPeople: R.leafPeople}}; }};
  } else {
    const tierOf = n => stalk.tiers.find(t => t.name === 'tier-' + n);
    TILES.EST_TIERS = {title: 'ESTABLISH TIERS: Rain + White (+ Mist below, Gold above) as dressed island rings round the stalk, edges + drops, light rising by rank', need,
      f: () => { sideCommon(); for (const t of ['mist', 'rain', 'white', 'gold']) Sx.dress(t, 0); hero.root.visible = false; const e = E.tiers, d = dirAz(sunAz() + 180 + e.az), cam = new T.Vector3(d.x * e.dist, e.y, d.z * e.dist), aim = new T.Vector3(0, e.aimY, 0);
        look({position: cam.toArray(), target: aim.toArray(), fov: e.fov}); fitShadow(new T.Vector3(0, 600, 0), 700);
        return {subjects: ['rain', 'white'].map(t => Sx.islands[t].mesh), min: .05, focus: cam.distanceTo(aim), after: () => { hero.root.visible = true; }, extra: {est: 'TIERS', tiers: Object.fromEntries(Object.entries(tierSets).map(([k, v]) => [k, {base: v.base, extra: v.builds, people: v.people}]))}}; }};
    TILES.EST_GOLD = {title: 'ESTABLISH GOLD: from beyond the Gold island edge across the rope line to the castle (Crest\'s palace, roof tub) with gold banners, Gold people, the stalk rising behind', need,
      f: () => { sideCommon(); for (const t of ['mist', 'rain', 'white', 'gold']) Sx.dress(t, 0); hero.root.visible = false; const o = Sx.dress('gold', 0), tg = tierOf('gold'), kid = Sx.kids.gold; tg.updateMatrixWorld(true);
        const cb = new T.Box3().setFromObject(o.crest ?? o.group), cc = cb.getCenter(new T.Vector3()), ax = W(tg), dir = new T.Vector3(cc.x - ax.x, 0, cc.z - ax.z).normalize(), side = new T.Vector3(dir.z, 0, -dir.x), floorY = ax.y + o.pad.floor;
        const rim = TD.padRim(o.pad, Math.atan2(dir.z, dir.x)), cam = ax.clone().addScaledVector(dir, rim + 62).addScaledVector(side, 34).setY(floorY + 20), aim = cc.clone().setY(floorY + 22).addScaledVector(side, 8);
        if (kid) { const kp = ax.clone().addScaledVector(dir, rim * .9).addScaledVector(side, 10), lp = tg.worldToLocal(kp.clone()); if (TD.walkable(o.pad, lp.x, lp.z)) { applyPoseSample(kid, samplePose('idle', 0), {position: [lp.x, TD.standH(o.pad, lp.x, lp.z), lp.z], yaw: Math.atan2(cam.x - kp.x, cam.z - kp.z) - tg.rotation.y + .5}); kid.root.updateMatrixWorld(true); } }
        look({position: cam.toArray(), target: aim.toArray(), fov: E.gold.fov}); fitShadow(cc, 170);
        return {subjects: [o.crest ?? o.group], min: .05, whole: kid?.root ?? null, focus: cam.distanceTo(cc), after: () => { hero.root.visible = true; }, extra: {est: 'GOLD', pool: o.extra?.pool ?? null, banners: DRESS.gold.banners, people: tierSets.gold?.people ?? 0}}; }};
  }
  if (DEV) TILES.DBG_SQUARE = {title: 'dev: the square from above', need: [], f: () => { sideCommon(); const q = at(0, 6); look({position: q.clone().addScaledVector(out, 90).setY(110).toArray(), target: q.toArray(), fov: 50}); return {subjects: [roots], min: 0, extra: {}}; }};
  R.tiles = Object.keys(TILES).filter(k => /^EST_/.test(k));
  return {roots, leafG, tierSets, crowdAt};   // crowdAt: the BOARD REEL places its townsfolk with the same crowd builder (opt-in, eplayout.js)
}
