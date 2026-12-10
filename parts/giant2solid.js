// parts/giant2solid.js — RIG-3c (owner 2026-12-10, the hair-only pass before the giant lock), opt-in through GIANT_V3C (parts/giant2.js):
//  1. solidGiantHair: the beard, moustache and side/back hair as SOLID BASE volumes (parts/hairsolid.js kit) fitted to face A by rays, + edge cards only on the
//     outline (rooted inside the base) + a few dark-green leaf bits. Returns the meshes; giant2.js hairSpringRig drives the beard base AND its cards with the
//     same spring weights (the RIG-3b formula).
//  2. scarAcrossBrow: the brow scar as a SHORT pale diagonal ACROSS his left eyebrow (a break in the brow hair), placed in 3-D on the brow and mapped to the
//     skin / brow UVs through the triangles it lies on. ROOT CAUSE of the RIG-3b forehead streak: the scar was a long straight stroke drawn in a linear
//     eye-mouth "face frame" in UV space; MakeHuman's face UVs are stretched on the forehead, so it landed as a 1-F-long near-vertical line on the forehead
//     above the brow (the brow is a separate mesh it never touched), in a pale pink albedo (150,98,84 at α .75 over sun-brown skin) over a raised white ridge
//     in the normal map that caught the sky: a bright vertical streak, not a brow scar.
//  3. vestLeather: the vest's patched-leather texture (unique UVs over the tunic, CC0 leather grain + a procedural patch / stitch / scuff mask, worn darker
//     edges as vertex colours). The vest SHAPE is not touched.
import {beardField, fieldPos, moustachePath, MOUSTACHE as MOUSTACHE_DEF, strandMaps, solidHairMaterial, gridSheet, cardRibbons, clumpAtlas, leafCanvasTexture, leafQuads, rayTris, rng, smooth} from './hairsolid.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, f) => a + (b - a) * f;

// world positions of a mesh's vertices at rest with one morph applied (relative glTF morphs)
export function restWorld(mesh, morphName = null) { const g = mesh.geometry, P = g.attributes.position, n = P.count, out = new Float32Array(n * 3), mi = morphName && mesh.morphTargetDictionary ? mesh.morphTargetDictionary[morphName] : undefined;
  const M = mi != null ? g.morphAttributes.position?.[mi] : null, e = mesh.matrixWorld.elements; mesh.updateMatrixWorld(true);
  for (let i = 0; i < n; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (M) { x += M.getX(i); y += M.getY(i); z += M.getZ(i); }
    out[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } return out; }
// a triangle soup (9 floats / tri) from (world positions, index), keeping triangles whose centroid passes keep(x, y, z)
export function soupOf(parts, keep) { const out = []; for (const {wp, index} of parts) for (let t = 0; t < index.length; t += 3) { const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
  const x = (wp[a] + wp[b] + wp[c]) / 3, y = (wp[a + 1] + wp[b + 1] + wp[c + 1]) / 3, z = (wp[a + 2] + wp[b + 2] + wp[c + 2]) / 3; if (!keep(x, y, z)) continue;
  out.push(wp[a], wp[a + 1], wp[a + 2], wp[b], wp[b + 1], wp[b + 2], wp[c], wp[c + 1], wp[c + 2]); } return new Float32Array(out); }
// the nearest point on the triangles of (wp, index) to p → {uv, d}; brute force over the triangles near p (radius r)
export function uvOnSurface(T, wp, index, UV, p, r) { const tri = new T.Triangle(), q = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(); let best = null;
  for (let t = 0; t < index.length; t += 3) { const a = index[t], b = index[t + 1], c = index[t + 2]; A.fromArray(wp, a * 3); if (Math.abs(A.x - p.x) > r || Math.abs(A.y - p.y) > r || Math.abs(A.z - p.z) > r) continue;
    B.fromArray(wp, b * 3); C.fromArray(wp, c * 3); tri.set(A, B, C); tri.closestPointToPoint(p, q); const d = q.distanceTo(p); if (best && d >= best.d) continue;
    const bc = tri.getBarycoord(q, new T.Vector3()); if (!bc) continue; best = {d, uv: [UV.getX(a) * bc.x + UV.getX(b) * bc.y + UV.getX(c) * bc.z, UV.getY(a) * bc.x + UV.getY(b) * bc.y + UV.getY(c) * bc.z], p: q.clone(), tri: [a, b, c]}; }
  return best; }

// the side / back hair region (RIG-3c): the scalp vertices minus the bald crown (a horseshoe fringe: higher at the back) and the ears (an ellipse at the side)
// → a weight 0..1 (soft: the shell dives under the skin where it falls to 0, so the bald line is a smooth crossing, not triangle steps)
export function scalpFringe(HS, {E, M, F, cx}, p) { const SC = HS.scalp, hz = E.z - SC.axisBack * F, back = smooth(hz + .2 * F, hz - 1.1 * F, p.z), topY = E.y + (SC.top + SC.topBack * back) * F;
  const e = ((p.y - (E.y + SC.ear[0] * F)) / (SC.ear[2] * F)) ** 2 + ((p.z - (hz + SC.ear[1] * F)) / (SC.ear[3] * F)) ** 2, ear = Math.abs(p.x - cx) > .5 * F ? smooth(1.15, .75, e) : 0;
  const hem = M.y + ((SC.hem ?? .2) + (SC.hemRag ?? .1) * Math.sin((p.x - cx) / F * 7.3) + .06 * Math.sin((p.x - cx) / F * 17.1 + 1) - (SC.nape ?? 0) * Math.exp(-(((p.x - cx) / F) ** 2) / .5)) * F;   // a ragged nape hem, not a bowl-cut line
  return smooth(topY + SC.soft * F, topY - SC.soft * F, p.y) * (1 - ear) * smooth(hem, hem + .22 * F, p.y); }

// (RIG-3d) the ear zone: the same ellipse as scalpFringe's ear cut-out (side of the head only), grown ×√k (k = 1: the cut-out itself)
export function earZone(HS, {E, F, cx}, p, k) { const SC = HS.scalp, hz = E.z - SC.axisBack * F;
  const e = ((p.y - (E.y + SC.ear[0] * F)) / (SC.ear[2] * F)) ** 2 + ((p.z - (hz + SC.ear[1] * F)) / (SC.ear[3] * F)) ** 2; return Math.abs(p.x - cx) > .5 * F && e < k; }

// ---- 1. THE SOLID HAIR -----------------------------------------------------------------------------------------------------------------------------------------
export function solidGiantHair(T, ctx) {
  const {G, patch, body, clothes, out, beardV, scalpV, E, M, F, cx, front, H, info, groomMaterial} = ctx, HS = G.hair.solid, V3 = (...a) => new T.Vector3(...a), rnd = rng(HS.seed ?? 31);
  const col = c => new T.Color(c).toArray(), mix = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)], mul = (a, k) => a.map(v => v * k);
  const ROOT = col(HS.colour.root), TIP = col(HS.colour.tip), MID = col(HS.colour.mid);
  const wB = restWorld(body, 'faceA'), wC = clothes ? restWorld(clothes) : null, wT = out.tunic ? restWorld(out.tunic) : null;
  // the ray soup: skin (face A) + shirt + vest round the head and chest (rays never see the arms: they are outside the box)
  const box = (x, y, z) => Math.abs(x - cx) < 2.6 * F && y > M.y - 3.4 * F && y < E.y + 2.2 * F && z > front - 3.6 * F;
  const parts = [{wp: wB, index: body.geometry.index.array}]; if (wC) parts.push({wp: wC, index: clothes.geometry.index.array}); if (wT) parts.push({wp: wT, index: out.tunic.geometry.index.array});
  const soup = soupOf(parts, box), hit = (ox, oy, oz, dx, dy, dz) => rayTris(soup, ox, oy, oz, dx, dy, dz);
  const zA = front - HS.axisBack * F, L = {cx, zA, F, Ey: E.y, My: M.y, front};
  const BF = beardField(HS.beard ?? {}, L, hit), NT = BF.NT, NY = BF.NY, tile = HS.tile * F;
  // -- the beard base: front sheet + back sheet (closed at the outline)
  const nv = NT * NY, bp = new Float32Array(nv * 6), buv = new Float32Array(nv * 4), bcol = new Float32Array(nv * 6), btan = new Float32Array(nv * 8);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NT; i++) { const k = j * NT + i, th = BF.th[i];
    const cl = 1 + .1 * Math.sin(th * 17 + 1.3) * Math.sin(th * 7.1), f = Math.pow(BF.fade[k], .7), c = mul(mix(ROOT, TIP, f), cl);
    for (const [s, R, dk] of [[0, BF.Rf[k], 1], [1, BF.Rb[k], .55]]) { const o = s * nv + k; bp.set(fieldPos(BF, i, j, R), o * 3); buv.set([th * 1.25 * F / tile, (BF.yHi - BF.ys[j]) / tile], o * 2);
      bcol.set(mul(c, dk * lerp(.75, 1, smooth(0, .35, BF.w[k]))), o * 3); btan.set([Math.cos(th), 0, -Math.sin(th), 1], o * 4); } }
  const inB = (i, j) => BF.w[j * NT + i] > 0 || BF.w[j * NT + i + 1] > 0 || BF.w[(j + 1) * NT + i] > 0 || BF.w[(j + 1) * NT + i + 1] > 0;
  const bidx = [...gridSheet(NT, NY, null, null, null, null, inB, false, 0), ...gridSheet(NT, NY, null, null, null, null, inB, true, nv)];
  // -- the moustache: a lumpy tube on each side along moustachePath, its centre buried 45 % in the skin, flowing into the beard
  const skinZ = (x, y) => { const t = hit(x, y, front + 4 * F, 0, 0, -1); return Number.isFinite(t) ? front + 4 * F - t : front; };
  const MSPEC = {...(HS.moustache ?? {})}, MP = Object.assign(moustachePath(Object.keys(MSPEC).length ? {...MOUSTACHE_DEF, ...MSPEC} : undefined), {bury: MSPEC.bury ?? MOUSTACHE_DEF.bury}), NR = 14, mpos = [], muv = [], mcol = [], mtan = [], midx = [], mring = [];
  for (const sg of [-1, 1]) { const C = [], NN = [];
    const lipZ = HS.moustacheLip ? (x, y) => Math.min(skinZ(x, y), skinZ(x, y - .06 * F), skinZ(x, y - .12 * F) + .03 * F) : skinZ;   // (opt-in) a ray under the nose can hit its underside (the RIG-3c profile "horn"): take the lip
    for (const q of MP) { const x = cx + sg * q.x * F, y = M.y + q.y * F, e = .04 * F, z = lipZ(x, y), gx = (skinZ(x + e, y) - skinZ(x - e, y)) / (2 * e), gy = (skinZ(x, y + e) - skinZ(x, y - e)) / (2 * e);
      const n = V3(-gx, -gy, 1).normalize(); NN.push(n); C.push(V3(x, y, z).addScaledVector(n, q.rd * F * (MP.bury ?? .55))); }
    const base = mpos.length / 3; let arc = 0;
    MP.forEach((q, k) => { const tg = C[Math.min(k + 1, C.length - 1)].clone().sub(C[Math.max(k - 1, 0)]).normalize(), B = V3().crossVectors(tg, NN[k]).normalize(), N2 = V3().crossVectors(B, tg).normalize(); if (k) arc += C[k].distanceTo(C[k - 1]);
      const fc = mix(mix(ROOT, MID, .5 + .5 * Math.min(1, q.u * 4)), TIP, .25 + .3 * q.u), ring = [];   // dark only right under the nose, grey-brown out to the ends
      for (let r = 0; r <= NR; r++) { const a = r / NR * 2 * Math.PI, p = C[k].clone().addScaledVector(N2, Math.cos(a) * q.rd * F).addScaledVector(B, Math.sin(a) * q.rh * F); mpos.push(p.x, p.y, p.z); ring.push(p);
        const under = Math.max(0, Math.sin(a)); mcol.push(...mul(fc, 1 - .25 * under)); const t2 = N2.clone().multiplyScalar(-Math.sin(a)).addScaledVector(B, Math.cos(a)).normalize();
        if (HS.moustacheFlow) { muv.push(arc / tile * 1.6, r / NR * (2 * Math.PI * q.rh * F) / tile * 1.3); mtan.push(tg.x, tg.y, tg.z, 1); }   // (opt-in) the strands run AROUND the tube (root at the lip → over → down): hair that falls, not a twisted rope
        else { muv.push(r / NR * (2 * Math.PI * q.rh * F) / tile * 1.3, arc / tile); mtan.push(t2.x, t2.y, t2.z, 1); } }
      mring.push({sg, k, u: q.u, ring, B, N2, c: C[k], q}); });
    for (let k = 0; k < MP.length - 1; k++) for (let r = 0; r < NR; r++) { const a = base + k * (NR + 1) + r, b = a + 1, c = a + NR + 1, d = c + 1; sg > 0 ? midx.push(a, c, b, b, c, d) : midx.push(a, b, c, b, d, c); } }
  // -- the side / back hair: a shell over the scalp region (body triangles), lifted by w = distance to the region's edge (thin at the edge, full inside)
  const inS = new Uint8Array(wB.length / 3); for (const i of scalpV) inS[i] = 1; const fw = new Float32Array(wB.length / 3); for (const i of scalpV) fw[i] = scalpFringe(HS, {E, M, F, cx}, {x: wB[i * 3], y: wB[i * 3 + 1], z: wB[i * 3 + 2]});
  const hz = E.z - HS.scalp.axisBack * F;
  // topology on WELDED vertices (the body's UV seams duplicate vertices: unwelded, the seam at the back of the head read as an open edge → a bald stripe)
  const weld = new Int32Array(wB.length / 3), wmap = new Map(); for (let i = 0; i < weld.length; i++) { const key = Math.round(wB[i * 3] * 50) + '_' + Math.round(wB[i * 3 + 1] * 50) + '_' + Math.round(wB[i * 3 + 2] * 50); if (!wmap.has(key)) wmap.set(key, i); weld[i] = wmap.get(key); }
  const ix = body.geometry.index.array, stri = [], edge = new Map(); for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (!(inS[a] && inS[b] && inS[c])) continue; if (Math.max(fw[a], fw[b], fw[c]) < .02) continue; stri.push(a, b, c);
    for (const [p0, q0] of [[a, b], [b, c], [c, a]]) { const p = weld[p0], q = weld[q0], key = p < q ? p + '_' + q : q + '_' + p; edge.set(key, (edge.get(key) ?? 0) + 1); } }
  const nbr = new Map(), dist = new Map(), WP = i => V3(wB[i * 3], wB[i * 3 + 1], wB[i * 3 + 2]);
  for (const key of edge.keys()) { const [a, b] = key.split('_').map(Number), l = WP(a).distanceTo(WP(b)); for (const [p, q] of [[a, b], [b, a]]) { if (!nbr.has(p)) nbr.set(p, []); nbr.get(p).push([q, l]); } }
  const queue = []; for (const [key, n] of edge) if (n === 1) for (const v of key.split('_').map(Number)) { dist.set(v, 0); queue.push(v); }
  for (let it = 0; it < 400 && queue.length; it++) { const nxt = new Set(); for (const v of queue) for (const [q, l] of nbr.get(v) ?? []) { const d = dist.get(v) + l; if (d < (dist.get(q) ?? Infinity)) { dist.set(q, d); nxt.add(q); } } queue.length = 0; queue.push(...nxt); }
  const BN = body.geometry.attributes.normal, nm = new T.Matrix3().getNormalMatrix(body.matrixWorld), sv = [...new Set(stri)], smap = new Map(), spos = [], suv = [], scol = [], stan = [], snrm = [], sinfo = [];
  for (const i of sv) { const n = V3(BN.getX(i), BN.getY(i), BN.getZ(i)).applyMatrix3(nm).normalize(), p = WP(i), w = smooth(0, HS.scalp.fall * F, dist.get(weld[i]) ?? 0);
    const low = smooth(E.y + .6 * F, M.y, p.y), f0 = Math.min(fw[i], smooth(0, .22 * F, dist.get(weld[i]) ?? 0)), a0 = Math.atan2(p.x - cx, -(p.z - hz)), yy = (E.y - p.y) / F;
    const lump = 1 + HS.scalp.lump * Math.sin(a0 * 11 + yy * .8) * Math.sin(a0 * 5.3 - yy * 1.3 + .7);   // clumps that run down the head (no smooth helmet)
    const th = lerp(-HS.scalp.dive, HS.scalp.min + w * HS.scalp.thick * (.65 + .55 * low) * lump, smooth(0, .6, f0)) * F, q = p.clone().addScaledVector(n, th);
    smap.set(i, spos.length / 3); spos.push(q.x, q.y, q.z); snrm.push(n.x, n.y, n.z);
    const ang = Math.atan2(p.x - cx, -(p.z - hz)); suv.push(ang * 1.4 * F / (tile * .7), (E.y + 2 * F - p.y) / (tile * .7));
    const f = clamp((HS.scalp.tone ?? .35) + .35 * (1 - w) + .3 * low), sc0 = mul(mix(ROOT, TIP, f), lerp(.8, 1, w) * (.94 + .12 * (lump - 1) / Math.max(.01, HS.scalp.lump))); scol.push(...sc0); const tg = V3(-(p.z - hz), 0, p.x - cx).normalize(); stan.push(tg.x, tg.y, tg.z, 1); sinfo.push({i, p: q, n, w: Math.min(w, f0), low, f0, c: sc0}); }
  const sidx = stri.map(i => smap.get(i));
  // -- the solid base meshes (one material, opaque)
  const maps = strandMaps(T, HS.strands ?? {}), mat = patch(solidHairMaterial(T, maps, HS.material ?? {})), mapsS = strandMaps(T, {...(HS.strands ?? {}), ...(HS.scalp.strands ?? {})}), matS = patch(solidHairMaterial(T, mapsS, HS.material ?? {}));
  const beardGeo = geoOf(T, bp, buv, bcol, btan, bidx), mouGeo = geoOf(T, new Float32Array(mpos), new Float32Array(muv), new Float32Array(mcol), new Float32Array(mtan), midx), scalpGeo = geoOf(T, new Float32Array(spos), new Float32Array(suv), new Float32Array(scol), new Float32Array(stan), sidx);
  // -- EDGE CARDS (outline only, rooted inside the base)
  const cardsB = [], cardsS = [], R3 = v => [v.x, v.y, v.z]; let earCut = 0;
  const pickW = (list, n, wt) => { const tot = list.reduce((a, x) => a + wt(x), 0), outL = []; for (let k = 0; k < n && list.length; k++) { let r = rnd() * tot; for (const x of list) { r -= wt(x); if (r <= 0) { outL.push(x); break; } } } return outL; };
  { const cand = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NT; i++) { const k = j * NT + i, w = BF.w[k]; if (w > .015 && w < HS.cards.band && BF.fade[k] >= (HS.cards.minFade ?? 0)) cand.push({i, j, k}); }   // (opt-in minFade) never on the top hairline (on the skin): only the outline
    for (const c of pickW(cand, HS.cards.beard, x => .3 + 2 * BF.fade[x.k])) { const th = BF.th[c.i], o = [Math.sin(th), 0, Math.cos(th)], t = [Math.cos(th), 0, -Math.sin(th)], depth = Math.min(.4 * (BF.Rf[c.k] - BF.Rb[c.k]), .12 * F);
      const root = fieldPos(BF, c.i, c.j, BF.Rf[c.k] - depth), side = Math.abs(th) > .8 ? Math.sign(th) * (HS.cards.sideLat ?? .25) : 0, lat = (rnd() - .5) * .3 + side;
      const dir = norm([o[0] * .12 + t[0] * lat, -1, o[2] * .12 + t[2] * lat]), f = BF.fade[c.k], r = rnd();
      const cb = mix(ROOT, TIP, Math.pow(f, .7)); cardsB.push({root, dir, nrm: o, len: (.18 + .3 * r) * F * (.7 + .6 * f), w: (.16 + .1 * rnd()) * F, col: Math.floor(rnd() * 8), c0: cb, c1: mix(cb, TIP, .4)}); }
    const surf = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NT; i++) { const k = j * NT + i; if (BF.w[k] > .6 && BF.hang[k]) surf.push({i, j, k}); }
    for (const c of pickW(surf, HS.cards.surface, () => 1)) { const th = BF.th[c.i], o = [Math.sin(th), 0, Math.cos(th)], f = BF.fade[c.k];
      cardsB.push({root: fieldPos(BF, c.i, c.j, BF.Rf[c.k] - .035 * F), dir: norm([o[0] * .07 + (rnd() - .5) * .2, -1, o[2] * .07]), nrm: o, len: (.2 + .12 * rnd()) * F, w: .1 * F, col: Math.floor(rnd() * 8), c0: mix(ROOT, TIP, Math.pow(f, .7)), c1: TIP}); }
    // the moustache's lower edge: short cards hanging over the lip line (breaks the band)
    for (const R of mring) { if (R.u < .04 || R.u > .9) continue; for (let m = 0; m < HS.cards.moustache; m++) { const a = Math.PI / 2 + (rnd() - .5) * .9, p = R.c.clone().addScaledVector(R.N2, Math.cos(a) * R.q.rd * F * .6).addScaledVector(R.B, Math.sin(a) * R.q.rh * F * .6);
      const mc = mix(mix(ROOT, MID, .5 + .5 * Math.min(1, R.u * 4)), TIP, .25 + .3 * R.u); cardsB.push({root: R3(p), dir: norm([R.sg * .35 * (rnd() + .3), -1, .2]), nrm: R3(R.N2), len: (HS.cards.mLen ?? [.08, .1])[0] * F + (HS.cards.mLen ?? [.08, .1])[1] * rnd() * F, w: (.06 + .04 * rnd()) * F, col: Math.floor(rnd() * 8), c0: mul(mc, .8), c1: mc}); } }
    // the side / back hair: the outline band (heavier at the lower edge), lying down + back along the shell; short near the top edge (no crown fans)
    for (const s of pickW(sinfo.filter(s => s.w < HS.cards.band && s.f0 > .35), HS.cards.scalp, s => .25 + 2.5 * s.low)) { const n = s.n, dd = V3((rnd() - .5) * .5, -1, -.35), dt = dd.clone().sub(n.clone().multiplyScalar(dd.dot(n))).normalize().addScaledVector(n, .1).normalize();
      const root = s.p.clone().addScaledVector(n, -.035 * F), card = {root: R3(root), dir: R3(dt), nrm: R3(n), len: (.1 + .28 * s.low * (.5 + rnd())) * F, w: (.12 + .07 * rnd()) * F, col: Math.floor(rnd() * 8), c0: mul(s.c, .85), c1: s.c};
      if (HS.cards.earClear && earZone(HS, {E, F, cx}, s.p, HS.cards.earClear)) { earCut++; continue; }   // (opt-in, RIG-3d) drawn, then dropped: the other cards keep their random draws
      cardsS.push(card); } }
  const atlas = clumpAtlas(T, {seed: 23}), cardMat = patch(groomMaterial()); cardMat.map = atlas;
  const cB = cardRibbons(cardsB, {seg: 5, droop: .15}), cS = cardRibbons(cardsS, {seg: 4, droop: .1});
  const cardBGeo = geoOf(T, cB.pos, cB.uv, cB.col, cB.tan, cB.idx), cardSGeo = geoOf(T, cS.pos, cS.uv, cS.col, cS.tan, cS.idx);
  // -- LEAF BITS: a few small dark-green leaves caught in the beard + side hair (half-buried in the base)
  const leaves = [], leafB = [], leafS = [];
  { const bw = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NT; i++) { const k = j * NT + i; if (BF.w[k] > .7 && BF.ys[j] < M.y - .3 * F) bw.push({i, j, k}); }
    for (const c of pickW(bw, HS.leaves.beard, () => 1)) { const th = BF.th[c.i], o = [Math.sin(th), 0, Math.cos(th)], a = (rnd() - .5) * 2.4, up2 = norm([Math.cos(th) * Math.sin(a), Math.cos(a), -Math.sin(th) * Math.sin(a)]);
      leafB.push({c: fieldPos(BF, c.i, c.j, BF.Rf[c.k] + .004 * F), nrm: norm([o[0], .25, o[2]]), up: up2, s: HS.leaves.size * F * (.8 + .4 * rnd())}); }
    for (const s of pickW(sinfo.filter(s => s.w > .6 && s.low > .2), HS.leaves.scalp, () => 1)) { const a = (rnd() - .5) * 2.4, t = V3(Math.cos(a), Math.sin(a), 0), u2 = t.sub(s.n.clone().multiplyScalar(t.dot(s.n))).normalize();
      leafS.push({c: R3(s.p.clone().addScaledVector(s.n, .004 * F)), nrm: R3(s.n), up: R3(u2), s: HS.leaves.size * F * (.8 + .3 * rnd())}); } }
  const leafMat = patch(new T.MeshStandardMaterial({map: leafCanvasTexture(T), color: new T.Color(HS.leaves.colour), alphaTest: .5, side: T.DoubleSide, roughness: .72, metalness: 0, envMapIntensity: .6}));
  const lB = leafQuads(leafB), lS = leafQuads(leafS);
  // -- skin weights from the nearest skin vertex of the region (the beard + moustache: beard skin; the side hair: scalp skin), then into the body's space
  const make = (geo, matl, name, src) => { weightsFromNearest(T, geo, src, wB, body.geometry.attributes.skinIndex, body.geometry.attributes.skinWeight); toLocal(geo, body);
    const m = new T.SkinnedMesh(geo, matl); m.name = name; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; body.parent.add(m); m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
    m.bind(body.skeleton, body.bindMatrix); ctx.meshes.push(m); return m; };
  const leafGeo = l => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(l.uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(l.nrm, 3)); g.setIndex(l.idx); return g; };
  // (moustacheOffset, opt-in) where the moustache flows into the beard the two surfaces coincide: z-fighting whose winner depended on the draw order (a shard
  // mismatch, H6d alone vs in the run); a polygon offset makes the moustache always win
  const beard = make(beardGeo, mat, 'giant_hair_beard', beardV), moustache = make(mouGeo, HS.moustacheOffset ? Object.assign(patch(solidHairMaterial(T, maps, HS.material ?? {})), {polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2}) : mat, 'giant_hair_moustache', beardV), scalp = make(scalpGeo, matS, 'giant_hair_scalp', scalpV);
  if (HS.shadowPush) for (const m of [beard, moustache, scalp]) m.customDepthMaterial = pushedDepth(T, HS.shadowPush * F);   // (opt-in) no hard self-shadow ovals on the solid hair; it still shadows the chest / neck
  const cardsBeard = make(cardBGeo, cardMat, 'giant_haircards_beard', beardV), cardsScalp = make(cardSGeo, cardMat, 'giant_haircards_scalp', scalpV);
  const leafBeard = leafB.length ? make(leafGeo(lB), leafMat, 'giant_leaves_beard', beardV) : null, leafScalp = leafS.length ? make(leafGeo(lS), leafMat, 'giant_leaves_scalp', scalpV) : null;
  info.solid = {beard: {verts: nv * 2, tris: bidx.length / 3, hang: BF.hang.reduce((a, b) => a + b, 0)}, moustache: {verts: mpos.length / 3, tris: midx.length / 3}, scalp: {verts: spos.length / 3, tris: sidx.length / 3},
    cards: {beard: cardsB.length, scalp: cardsS.length}, leaves: {beard: leafB.length, scalp: leafS.length}, ...(HS.cards.earClear ? {earCut} : {}), soupTris: soup.length / 9, axisBack: HS.axisBack};
  return {spring: [beard, moustache, cardsBeard, leafBeard].filter(Boolean), still: [scalp, cardsScalp, leafScalp].filter(Boolean), maps, field: BF};
}
// the shadow-map depth of a solid hair base pushed AWAY from the light by `push` (world units, light view space): the base does not hard-shadow itself (a
// smooth volume lit at a grazing sun read as dark holes), anything farther than `push` behind it (the chest, the neck) is still shadowed. Skinning as usual.
export function pushedDepth(T, push) { const m = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking}); m.onBeforeCompile = sh => { sh.uniforms.uPush = {value: push};
  sh.vertexShader = 'uniform float uPush;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tmvPosition.z -= uPush; gl_Position = projectionMatrix * mvPosition;'); }; m.customProgramCacheKey = () => 'pushedDepth' + push; return m; }
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
function geoOf(T, pos, uv, col, tan, idx) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(col, 3));
  g.setAttribute('tangent', new T.BufferAttribute(tan, 4)); g.setIndex(idx); g.computeVertexNormals(); return g; }
function weightsFromNearest(T, geo, src, wB, SI, SW) { const P = geo.attributes.position, n = P.count, I = new Uint16Array(n * 4), Wt = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) { const x = P.getX(v), y = P.getY(v), z = P.getZ(v); let best = 1e18, b = src[0]; for (const i of src) { const d = (wB[i * 3] - x) ** 2 + (wB[i * 3 + 1] - y) ** 2 + (wB[i * 3 + 2] - z) ** 2; if (d < best) { best = d; b = i; } }
    for (let k = 0; k < 4; k++) { I[v * 4 + k] = SI.getComponent(b, k); Wt[v * 4 + k] = SW.getComponent(b, k); } }
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(I, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(Wt, 4)); }
function toLocal(geo, body) { const P = geo.attributes.position, inv = body.matrixWorld.clone().invert(), e = inv.elements; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
  P.setXYZ(i, e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); } P.needsUpdate = true;
  const N = geo.attributes.normal, TG = geo.attributes.tangent, r = inv.elements; const rot = (A, i) => { const x = A.getX(i), y = A.getY(i), z = A.getZ(i); const X = r[0] * x + r[4] * y + r[8] * z, Y = r[1] * x + r[5] * y + r[9] * z, Z = r[2] * x + r[6] * y + r[10] * z, l = Math.hypot(X, Y, Z) || 1; A.setX(i, X / l); A.setY(i, Y / l); A.setZ(i, Z / l); };
  for (let i = 0; i < P.count; i++) { if (N) rot(N, i); if (TG) rot(TG, i); } }

// ---- 2. THE BROW SCAR: across his LEFT eyebrow (eye.L side), a short diagonal, upper-inner → lower-outer
export function scarAcrossBrow(T, {G, body, meshes, eL, cx, F, albedoCtx, AW, AH, heightCtx, MS, info}) {
  const S = G.face.scar, brow = meshes.find(m => /eyebrow/i.test(m.name)); if (!brow) throw new Error('giant v3c scar: no eyebrow mesh in the GLB');
  const wE = restWorld(brow, 'faceA'), sL = Math.sign(eL.x - cx) || 1, V3 = (...a) => new T.Vector3(...a), side = []; for (let i = 0; i < wE.length / 3; i++) if ((wE[i * 3] - cx) * sL > .05 * F) side.push(V3(wE[i * 3], wE[i * 3 + 1], wE[i * 3 + 2]));
  if (side.length < 6) throw new Error('giant v3c scar: the left eyebrow has too few vertices (' + side.length + ')');
  const xs = side.map(p => (p.x - cx) * sL), xc = lerp(Math.min(...xs), Math.max(...xs), S.at), near = side.filter(p => Math.abs((p.x - cx) * sL - xc) < .12 * F), Pc = near.reduce((a, p) => a.add(p), V3(0, 0, 0)).multiplyScalar(1 / Math.max(1, near.length));
  const A = Pc.clone().add(V3(-sL * S.dx * F, S.up * F, 0)), B = Pc.clone().add(V3(sL * S.dx * F, -S.down * F, 0)), wB = restWorld(body, 'faceA'), bi = body.geometry.index.array, BU = body.geometry.attributes.uv;
  // FRONT RAYS (−z) onto the skin and onto the brow card: a nearest-point lookup from a point behind the skin snapped up onto the brow ridge (RIG-3c probe)
  const near3 = (x, y, z) => Math.abs(x - Pc.x) < 1.2 * F && Math.abs(y - Pc.y) < 1.2 * F;
  const skinSoup = soupOf([{wp: wB, index: bi}], near3), browSoup = soupOf([{wp: wE, index: brow.geometry.index.array}], near3), z0 = Pc.z + 3 * F;
  const onto = (soup, wp, index, UV, p) => { const t = rayTris(soup, p.x, p.y, z0, 0, 0, -1); if (!Number.isFinite(t)) return null; return uvOnSurface(T, wp, index, UV, V3(p.x, p.y, z0 - t), .4 * F); };
  const P = []; for (let k = 0; k <= 10; k++) { const q = onto(skinSoup, wB, bi, BU, A.clone().lerp(B, k / 10)); if (q) P.push(q); }
  if (P.length < 4) throw new Error('giant v3c scar: no skin under the brow line');
  // UV scale (px per world unit) at the middle triangle
  const mid = P[Math.floor(P.length / 2)], [a, b] = mid.tri, ua = V3(BU.getX(a) * AW, BU.getY(a) * AH, 0), ub = V3(BU.getX(b) * AW, BU.getY(b) * AH, 0), pa = V3(wB[a * 3], wB[a * 3 + 1], wB[a * 3 + 2]), pb = V3(wB[b * 3], wB[b * 3 + 1], wB[b * 3 + 2]);
  const kpx = ua.distanceTo(ub) / Math.max(1e-6, pa.distanceTo(pb)), wpx = Math.max(2, S.w * F * kpx);
  const line = (g, Wd, Hd, width, style, blur) => { g.filter = blur ? `blur(${blur}px)` : 'none'; g.strokeStyle = style; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); P.forEach((q, k) => { const x = q.uv[0] * Wd, y = q.uv[1] * Hd; k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.filter = 'none'; };
  line(albedoCtx, AW, AH, wpx * 1.5, `rgba(120,80,60,${S.rim})`, 1.2); line(albedoCtx, AW, AH, wpx, `rgba(${S.colour},${S.alpha})`, .8);   // a slightly darker healed rim, a muted pale line inside (never brighter than the forehead's lit skin)
  const kh = MS / AW; line(heightCtx, MS, MS, wpx * kh * 1.2, `rgba(0,0,0,${S.depth})`, 1.5);   // a shallow DENT in the height map (no raised ridge: a ridge caught the sky as a white streak)
  // the BREAK in the brow hair: erase the brow texture's alpha along the same 3-D line (in the brow's own UVs)
  const bm = [].concat(brow.material)[0], img = bm.map?.image; if (!img) throw new Error('giant v3c scar: the eyebrow texture is missing');
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const BUe = brow.geometry.attributes.uv, be = brow.geometry.index.array, bp = []; for (let k = 0; k <= 20; k++) { const q = onto(browSoup, wE, be, BUe, A.clone().lerp(B, k / 20)); if (q) bp.push(q); }   // the brow card where the same line crosses it
  if (bp.length >= 2) { const m2 = bp[Math.floor(bp.length / 2)], [e0, e1] = m2.tri, kb = Math.hypot((BUe.getX(e0) - BUe.getX(e1)) * c.width, (BUe.getY(e0) - BUe.getY(e1)) * c.height) / Math.max(1e-6, V3(wE[e0 * 3], wE[e0 * 3 + 1], wE[e0 * 3 + 2]).distanceTo(V3(wE[e1 * 3], wE[e1 * 3 + 1], wE[e1 * 3 + 2])));
    x.globalCompositeOperation = 'destination-out'; x.strokeStyle = 'rgba(0,0,0,1)'; x.lineWidth = Math.max(2, S.gap * F * kb); x.lineCap = 'round'; x.beginPath(); bp.forEach((q, k) => { const X = q.uv[0] * c.width, Y = q.uv[1] * c.height; k ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke(); x.globalCompositeOperation = 'source-over';
    const t = new T.CanvasTexture(c); t.flipY = bm.map.flipY; t.colorSpace = T.SRGBColorSpace; t.wrapS = bm.map.wrapS; t.wrapT = bm.map.wrapT; bm.map = t; bm.needsUpdate = true; }
  info.scar = {side: sL > 0 ? 'eye.L' : 'eye.R', at: S.at, browY: +((Pc.y - eL.y) / F).toFixed(2), skinPts: P.length, browPts: bp.length, widthPx: +wpx.toFixed(1), lenF: +(A.distanceTo(B) / F).toFixed(2), cause: 'RIG-3b: UV-frame stroke on the stretched forehead UVs, pale albedo + raised normal ridge (sky highlight); never crossed the brow mesh'};
}

// ---- 3. THE VEST LEATHER: unique UVs over the whole tunic (u round the spine, seam at the back centre with split vertices; v from the hem to the neck), a
// canvas of square texels: CC0 leather grain (albedo luma + normal) tiled under 3–5 stitched patches in other leather tones, seams with stitches, scuffs;
// worn darker edges as vertex colours (distance to the vest's open edges).
export function vestLeather(T, {O, tunic, body, H, axis, hemY, neckY, leather, rnd, patch}) {
  // grain luma source: the CC0 albedo, else its AO, else its roughness map (some Poly Haven leathers ship no 1k Diffuse jpg; only the luma is used)
  const grainTex = leather?.map ?? leather?.aoMap ?? leather?.roughnessMap ?? null;
  if (!grainTex || !leather?.normalMap) throw new Error('giant v3c vest: the CC0 leather textures are missing (assets/realism.json slot giant_leather)');
  const g = tunic.geometry, wp = restWorld(tunic), n0 = wp.length / 3, ix = Array.from(g.index.array);
  // edges → open boundary → Dijkstra distance (world) to it
  const edge = new Map(); for (let t = 0; t < ix.length; t += 3) for (const [a, b] of [[ix[t], ix[t + 1]], [ix[t + 1], ix[t + 2]], [ix[t + 2], ix[t]]]) { const k = a < b ? a + '_' + b : b + '_' + a; edge.set(k, (edge.get(k) ?? 0) + 1); }
  const nb = Array.from({length: n0}, () => []), d = new Float32Array(n0).fill(1e9), L = (a, b) => Math.hypot(wp[a * 3] - wp[b * 3], wp[a * 3 + 1] - wp[b * 3 + 1], wp[a * 3 + 2] - wp[b * 3 + 2]);
  for (const k of edge.keys()) { const [a, b] = k.split('_').map(Number), l = L(a, b); nb[a].push([b, l]); nb[b].push([a, l]); }
  let q = []; for (const [k, c] of edge) if (c === 1) for (const v of k.split('_').map(Number)) { d[v] = 0; q.push(v); }
  for (let it = 0; it < 300 && q.length; it++) { const nx = new Set(); for (const v of q) for (const [w, l] of nb[v]) if (d[v] + l < d[w]) { d[w] = d[v] + l; nx.add(w); } q = [...nx]; }
  // UVs: u = angle round the spine from the back centre (front = .5), v = (y - hem) / (neck - hem)
  const top = neckY + .02 * H, U = new Float32Array(n0), Vv = new Float32Array(n0); let rs = 0;
  for (let i = 0; i < n0; i++) { const x = wp[i * 3] - axis.x, z = wp[i * 3 + 2] - axis.z, a = Math.atan2(z, x); U[i] = ((a + Math.PI / 2) / (2 * Math.PI) + 1) % 1; Vv[i] = (wp[i * 3 + 1] - hemY) / (top - hemY); rs += Math.hypot(x, z); }
  const circ = 2 * Math.PI * rs / n0, hgt = top - hemY;
  // split the seam: a triangle spanning u 0|1 gets copies of its low-u vertices at u + 1
  const P = g.attributes.position, SI = g.attributes.skinIndex, SWt = g.attributes.skinWeight, extra = [];
  for (let t = 0; t < ix.length; t += 3) { const us = [U[ix[t]], U[ix[t + 1]], U[ix[t + 2]]]; if (Math.max(...us) - Math.min(...us) < .5) continue; for (let k = 0; k < 3; k++) if (us[k] < .5) { extra.push(ix[t + k]); ix[t + k] = n0 + extra.length - 1; } }
  const n = n0 + extra.length, src = i => i < n0 ? i : extra[i - n0], pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), sk = new Uint16Array(n * 4), sw = new Float32Array(n * 4), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const s = src(i); pos.set([P.getX(s), P.getY(s), P.getZ(s)], i * 3); uv.set([U[s] + (i >= n0 ? 1 : 0), Vv[s]], i * 2); for (let k = 0; k < 4; k++) { sk[i * 4 + k] = SI.getComponent(s, k); sw[i * 4 + k] = SWt.getComponent(s, k); }
    const wear = 1 - O.wear.dark * (1 - smooth(0, O.wear.band * H, d[s])) - .12 * (1 - smooth(0, .05, Vv[s])); col.set([wear, wear, wear], i * 3); }
  const ng = new T.BufferGeometry(); ng.setAttribute('position', new T.BufferAttribute(pos, 3)); ng.setAttribute('uv', new T.BufferAttribute(uv, 2)); ng.setAttribute('skinIndex', new T.Uint16BufferAttribute(sk, 4)); ng.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
  ng.setAttribute('color', new T.BufferAttribute(col, 3)); ng.setIndex(ix); ng.computeVertexNormals(); tunic.geometry = ng;
  // the canvas: square texels (W px round the tunic, Hc px hem → neck); px per world unit
  const Wc = 2048, Hc = Math.round(Wc * hgt / circ), kp = Wc / circ, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ac = cv(Wc, Hc), ax = ac.getContext('2d', {willReadFrequently: true}), hc = cv(Wc, Hc), hx = hc.getContext('2d', {willReadFrequently: true});
  const tilePx = Math.round(O.grain * kp), grainC = cv(tilePx, tilePx), gx = grainC.getContext('2d', {willReadFrequently: true}); gx.drawImage(grainTex.image, 0, 0, tilePx, tilePx);
  { const I = gx.getImageData(0, 0, tilePx, tilePx), D = I.data; let m = 0; for (let i = 0; i < D.length; i += 4) m += .3 * D[i] + .59 * D[i + 1] + .11 * D[i + 2]; m /= D.length / 4;   // grain = the CC0 albedo's luma round its mean
    for (let i = 0; i < D.length; i += 4) { const l = clamp(128 + ((.3 * D[i] + .59 * D[i + 1] + .11 * D[i + 2]) - m) * 1.3, 0, 255); D[i] = D[i + 1] = D[i + 2] = l; } gx.putImageData(I, 0, 0); }
  ax.fillStyle = O.leather; ax.fillRect(0, 0, Wc, Hc); hx.fillStyle = 'rgb(128,128,128)'; hx.fillRect(0, 0, Wc, Hc);
  const grainOver = (clip, alpha = .55) => { ax.save(); if (clip) { ax.beginPath(); clip(ax); ax.clip(); } ax.globalCompositeOperation = 'overlay'; ax.globalAlpha = alpha; ax.fillStyle = ax.createPattern(grainC, 'repeat'); ax.fillRect(0, 0, Wc, Hc); ax.restore(); };
  grainOver(null);
  // mottling (large soft blotches) + scuffs
  for (let k = 0; k < 140; k++) { const x = rnd() * Wc, y = rnd() * Hc, r = (1 + rnd() * 5) * kp; const gr = ax.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < .5 ? 'rgba(25,15,8,.14)' : 'rgba(150,110,70,.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); ax.fillStyle = gr; ax.fillRect(x - r, y - r, 2 * r, 2 * r); }
  const stitchLine = (pts, closed) => { const step = O.stitchStep * kp, len = O.stitchLen * kp, segs = []; const P2 = closed ? [...pts, pts[0]] : pts;
    for (let s = 0; s < P2.length - 1; s++) { const [x0, y0] = P2[s], [x1, y1] = P2[s + 1], l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l; for (let t = step / 2; t < l; t += step) segs.push([x0 + ux * t, y0 + uy * t, ux, uy]); }
    for (const [x, y, ux, uy] of segs) { const a = .35, cx2 = Math.cos(a) * ux - Math.sin(a) * uy, cy2 = Math.sin(a) * ux + Math.cos(a) * uy;   // slanted stitches + their holes
      ax.strokeStyle = O.stitchCol; ax.lineWidth = Math.max(1.5, O.stitchW * kp); ax.lineCap = 'round'; ax.beginPath(); ax.moveTo(x - cx2 * len / 2, y - cy2 * len / 2); ax.lineTo(x + cx2 * len / 2, y + cy2 * len / 2); ax.stroke();
      hx.fillStyle = 'rgba(0,0,0,.7)'; for (const sgn of [-1, 1]) { hx.beginPath(); hx.arc(x + sgn * cx2 * len * .6, y + sgn * cy2 * len * .6, Math.max(1, O.stitchW * kp * .7), 0, 7); hx.fill(); }
      hx.strokeStyle = 'rgba(200,200,200,.6)'; hx.lineWidth = Math.max(1.5, O.stitchW * kp); hx.beginPath(); hx.moveTo(x - cx2 * len / 2, y - cy2 * len / 2); hx.lineTo(x + cx2 * len / 2, y + cy2 * len / 2); hx.stroke(); } };
  const toPx = (u, v) => [u * Wc, (1 - v) * Hc];   // canvas y down; the texture is flipY (default) so v = 0 is the bottom row
  // the seams (sides + a yoke across the chest) with stitches, a groove in the height map
  for (const s of O.seams) { const pts = s.map(([u, v]) => toPx(u, v)); hx.strokeStyle = 'rgba(0,0,0,.6)'; hx.lineWidth = .5 * kp; hx.filter = 'blur(2px)'; hx.beginPath(); pts.forEach(([x, y], k) => k ? hx.lineTo(x, y) : hx.moveTo(x, y)); hx.stroke(); hx.filter = 'none';
    ax.strokeStyle = 'rgba(20,12,6,.55)'; ax.lineWidth = .35 * kp; ax.beginPath(); pts.forEach(([x, y], k) => k ? ax.lineTo(x, y) : ax.moveTo(x, y)); ax.stroke();
    const off = .9 * kp; for (const sg of [-1, 1]) stitchLine(pts.map(([x, y], k) => { const [x2, y2] = pts[Math.min(k + 1, pts.length - 1)], [x1, y1] = pts[Math.max(k - 1, 0)], l = Math.hypot(x2 - x1, y2 - y1) || 1; return [x + sg * -(y2 - y1) / l * off, y + sg * (x2 - x1) / l * off]; }), false); }
  // the PATCHES: irregular rounded quads in other leather tones, raised a little, darker worn rims, stitched all round
  const patches = []; for (const [k, p] of O.patches.entries()) { const [u, v, wu, hv] = p, cxp = u * Wc, cyp = (1 - v) * Hc, hw = wu * circ * kp / 2, hh = hv * hgt * kp / 2, poly = [];
    const NC = 4 + Math.floor(rnd() * 3), rot = (rnd() - .5) * .25; for (let c = 0; c < NC; c++) { const a = rot + Math.PI / 4 + c * 2 * Math.PI / NC + (rnd() - .5) * .35, j = .05 + .15 * rnd(), sx = Math.sign(Math.cos(a)) * Math.min(1, Math.abs(Math.cos(a)) * 1.6), sy = Math.sign(Math.sin(a)) * Math.min(1, Math.abs(Math.sin(a)) * 1.6);
      poly.push([cxp + sx * hw * (1 - j), cyp + sy * hh * (1 - j)]); }   // a cut piece: 4–6 straight sides, slightly skewed
    const path = g => { const r = .9 * kp; g.moveTo((poly[0][0] + poly[NC - 1][0]) / 2, (poly[0][1] + poly[NC - 1][1]) / 2); for (let c = 0; c < NC; c++) { const a = poly[c], b = poly[(c + 1) % NC]; g.arcTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r); } g.closePath(); };
    ax.save(); ax.beginPath(); path(ax); ax.fillStyle = O.patchTones[k % O.patchTones.length]; ax.fill(); ax.clip(); ax.globalCompositeOperation = 'overlay'; ax.globalAlpha = .6; ax.translate(rnd() * tilePx, rnd() * tilePx); ax.fillStyle = ax.createPattern(grainC, 'repeat'); ax.fillRect(-tilePx, -tilePx, Wc + 2 * tilePx, Hc + 2 * tilePx); ax.restore();
    ax.save(); ax.beginPath(); path(ax); ax.clip(); ax.strokeStyle = 'rgba(15,8,3,.55)'; ax.lineWidth = 1.6 * kp; ax.filter = 'blur(4px)'; ax.beginPath(); path(ax); ax.stroke(); ax.restore(); ax.filter = 'none';   // worn darker rim
    ax.strokeStyle = 'rgba(12,7,3,.8)'; ax.lineWidth = .3 * kp; ax.beginPath(); path(ax); ax.stroke();   // the cut edge
    hx.save(); hx.filter = 'blur(3px)'; hx.fillStyle = 'rgba(175,175,175,1)'; hx.beginPath(); path(hx); hx.fill(); hx.restore(); hx.filter = 'none';
    const inset = .9 * kp, ins = poly.map(([x, y]) => { const dx = x - cxp, dy = y - cyp, l = Math.hypot(dx, dy) || 1; return [x - dx / l * inset * 1.2, y - dy / l * inset * 1.2]; });
    stitchLine(ins, true); patches.push({u, v, tone: O.patchTones[k % O.patchTones.length]}); }
  for (let k = 0; k < O.scuffs; k++) { const x = rnd() * Wc, y = rnd() * Hc, l = (.6 + rnd() * 2.2) * kp, a = rnd() * Math.PI;   // scuffs: short light scratches + a dark nick
    ax.strokeStyle = `rgba(170,135,95,${.12 + rnd() * .15})`; ax.lineWidth = Math.max(1, .12 * kp); ax.beginPath(); ax.moveTo(x, y); ax.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ax.stroke();
    hx.strokeStyle = 'rgba(60,60,60,.5)'; hx.lineWidth = Math.max(1, .12 * kp); hx.beginPath(); hx.moveTo(x, y); hx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); hx.stroke(); }
  // normal = the canvas height (patches, seams, stitches, scuffs) + the CC0 grain normal (tiled), combined (whiteout)
  const Ng = cv(tilePx, tilePx), ngx = Ng.getContext('2d', {willReadFrequently: true}); ngx.drawImage(leather.normalMap.image, 0, 0, tilePx, tilePx); const GN = ngx.getImageData(0, 0, tilePx, tilePx).data;
  const Hd = hx.getImageData(0, 0, Wc, Hc).data, nc = cv(Wc, Hc), nx = nc.getContext('2d'), NI = nx.createImageData(Wc, Hc), N = NI.data, h = (x, y) => Hd[(Math.min(Hc - 1, Math.max(0, y)) * Wc + ((x + Wc) % Wc)) * 4] / 255, k = O.bump;
  for (let y = 0; y < Hc; y++) for (let x = 0; x < Wc; x++) { const dx = (h(x + 1, y) - h(x - 1, y)) * k, dy = (h(x, y + 1) - h(x, y - 1)) * k, gi = ((y % tilePx) * tilePx + (x % tilePx)) * 4;
    const gxn = (GN[gi] / 255 * 2 - 1) * O.grainBump, gyn = -(GN[gi + 1] / 255 * 2 - 1) * O.grainBump;   // the CC0 map is OpenGL (+y up); the canvas y runs down
    let X = -dx + gxn, Y = dy + gyn, Z = 1; const l = Math.hypot(X, Y, Z), i = (y * Wc + x) * 4; N[i] = (X / l * .5 + .5) * 255; N[i + 1] = (Y / l * .5 + .5) * 255; N[i + 2] = (Z / l * .5 + .5) * 255; N[i + 3] = 255; }
  nx.putImageData(NI, 0, 0);
  const map = new T.CanvasTexture(ac), nmap = new T.CanvasTexture(nc); map.colorSpace = T.SRGBColorSpace; for (const t of [map, nmap]) { t.anisotropy = 8; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; }
  const rough = O.noRoughMap ? null : leather.roughnessMap ?? null; if (rough) { rough.wrapS = rough.wrapT = T.RepeatWrapping; rough.repeat.set(circ / O.grain, hgt / O.grain); }
  const m = patch(new T.MeshStandardMaterial({map, normalMap: nmap, normalScale: new T.Vector2(1, 1), roughnessMap: rough, roughness: O.roughness, metalness: 0, envMapIntensity: O.env ?? .7, side: T.DoubleSide, vertexColors: true}));
  tunic.material = m; return {canvas: [Wc, Hc], pxPerUnit: +kp.toFixed(2), circ: +circ.toFixed(1), patches: patches.length, seams: O.seams.length, seamSplit: extra.length, edgeBand: O.wear.band, grainFrom: leather.map ? "albedo" : leather.aoMap ? "ao" : "rough"};
}
