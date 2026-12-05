// engine/fixtures/fleet/kraken.js — KRAKEN-1b tentacle look-dev glue (opt-in: fleet fixture `?kraken`). The kit is parts/kraken.js; this file only places it
// in the fleet scene and renders the review views on the SAME look5 path as the fleet: the fleet's one HDRI (scene.environment, envFor) + its one sun
// (the ocean key) + its one exposure (EXPO) + the look5 post (draw). No light, gain or grade of its own.
// window.__fleet.kraken = {views: [id], png(id, w, h), motion: {fps, frames, png(n, w, h)}, gates()}
import {createKraken, jointsAt, crossings, splashesAt, eyeState, KRAKEN, radiusAt} from '../../../parts/kraken.js';

export async function mountKraken(X) {
  const {T, scene, camera, OC, st, ships, hero, nb, hL, hd, W, candCam, placeShips, useLight, draw, size, shot, frameStats, meshDist, insideHull, renderer, base, SHAD, EXPO, ENV} = X;
  const arm = await (await fetch(new URL('parts/kraken-arm.json', base))).json();
  console.log('KRK mount');
  const K = createKraken(T, {arm, patch: m => OC.patch(m)}), spec = K.spec, tent = K.tentacle('arm'), eye = K.eye(); scene.add(K.group);
  if (SHAD) for (const m of [tent.mesh, tent.suckers]) m.castShadow = m.receiveShadow = true;
  const V3 = (a) => new T.Vector3(...a), D = Math.PI / 180, sm = x => x * x * (3 - 2 * x);
  const hAt = (x, z, t) => st.heightAt(x, z, t), nAt = (x, z, t) => st.normalAt(x, z, t);

  // ---- places (solved from the floating fleet at t = 6; everything relative to the measured hulls)
  placeShips(6);
  const sideAway = (() => { const q = hero.group.worldToLocal(nb.group.position.clone()); return -(Math.sign(q.x) || 1); })();   // hero side with no neighbour
  // the neighbour's main mast (hull frame): the column of vertices near the centre line above the deck with the most points
  function mastOf(sh) { const md = sh.md, pts = []; for (const c of md.full.children) { const P = c.geometry.attributes.position.array; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (Math.abs(x) < 2.5 && y > md.deckY + 12 && y < md.deckY + 50 && Math.abs(z) < md.dims.overallL * .35) pts.push([x, z]); } }
    const bins = new Map(); for (const [x, z] of pts) { const k = Math.round(z / 2); bins.set(k, (bins.get(k) ?? 0) + 1); } let bk = 0, bn = -1; for (const [k, n] of bins) if (n > bn) { bn = n; bk = k; }
    const col = pts.filter(([, z]) => Math.abs(z - bk * 2) < 2.5), xs = col.map(p => p[0]).sort((a, b) => a - b), zs = col.map(p => p[1]).sort((a, b) => a - b), mx = xs[xs.length >> 1] ?? 0, mz = zs[zs.length >> 1] ?? bk * 2;
    const r = Math.min(3, Math.max(.7, (col.map(p => Math.hypot(p[0] - mx, p[1] - mz)).sort((a, b) => a - b)[Math.floor(col.length * .8)] ?? 1)));
    return {x: mx, z: mz, r, n: col.length}; }
  const mast = mastOf(nb), nbSideCam = (() => { const q = nb.group.worldToLocal(hero.group.position.clone()); return -(Math.sign(q.x) || 1); })();   // the neighbour's side away from the hero
  // open water for the turntable / eye: beyond the outermost hull, toward the hero from the town centre
  const cen = ships.reduce((s, q) => [s[0] + q.at[0] / ships.length, s[1] + q.at[1] / ships.length], [0, 0]), Rmax = Math.max(...ships.map(q => Math.hypot(q.at[0] - cen[0], q.at[1] - cen[1]) + q.md.dims.overallL / 2));
  const dirH = Math.atan2(hero.at[1] - cen[1], hero.at[0] - cen[0]), open = [cen[0] + Math.cos(dirH) * (Rmax + 190), cen[1] + Math.sin(dirH) * (Rmax + 190)];
  const awayYaw = Math.atan2(open[0] - cen[0], open[1] - cen[1]) / D;   // heading pointing away from the fleet

  // anchors are solved below (open water, every hull clear): hull-frame {side, z, off} of the hero (view D) and of the neighbour (wrap + motion)
  // anchors in a ship's hull frame {lx, lz} + the outward heading `oa` (deg, hull frame) + a yaw offset; solved below (open water, every hull clear)
  const PL = {hero: {lx: sideAway * (hd.overallB / 2 + spec.R0 + 14), lz: -.12 * hd.overallL, oa: sideAway * 90, yaw: 0}, nb: {lx: nbSideCam * (nb.md.dims.overallB / 2 + spec.R0 + 8), lz: mast.z - 14, oa: nbSideCam * 90, yaw: 0}};
  const inHull = (sh, q) => sh.group.localToWorld(new T.Vector3(q.lx, 0, q.lz));
  // open-water distance: from a hull-frame point to a ship's footprint rectangle (overall length × beam)
  const footDist = (sh, w) => { const q = sh.group.worldToLocal(w.clone()), d = sh.md.dims; return Math.hypot(Math.max(0, Math.abs(q.x) - d.overallB / 2), Math.max(0, Math.abs(q.z) - d.overallL / 2)); };
  // candidate anchors round a ship: every 15° (hull frame, 0 = bow), pushed out until the arm at the waterline (radius rw) clears the hull by `off`, then kept only if every other hull is clear too
  function ring(sh, rw, offs) { const out = []; for (const off of offs) for (let a = 0; a < 360; a += 15) { const sx = Math.sin(a * D), sz = Math.cos(a * D); let r = 0, w = null;
      for (; r < 400; r += 1.5) { w = sh.group.localToWorld(new T.Vector3(sx * r, 0, sz * r)); if (footDist(sh, w) >= rw + off) break; }
      if (ships.every(o => o === sh || footDist(o, w) >= rw + 6)) out.push({lx: sx * r, lz: sz * r, oa: a, off}); } return out; }
  const heroAnchor = () => { const p = inHull(hero, PL.hero); return [p.x, p.z]; };
  const nbAnchor = () => { const p = inHull(nb, PL.nb); return [p.x, p.z]; };
  const outYaw = (sh, oa) => { const o = sh.group.localToWorld(new T.Vector3(0, 0, 0)), p = sh.group.localToWorld(new T.Vector3(Math.sin(oa * D), 0, Math.cos(oa * D))); return Math.atan2(p.x - o.x, p.z - o.z) / D; };   // world heading of a hull-frame direction
  const mastTarget = () => { const y0 = nb.md.deckY + 9, p = nb.group.localToWorld(new T.Vector3(mast.x, y0, mast.z)), a = nbAnchor(); return {at: [p.x, p.z], y0: p.y, r: mast.r, from: a, dir: 1}; };
  const yawToward = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / D;

  // ---- the arm at t for a sequence
  const seqs = {
    still: ({anchor, yaw, preset = 'rise', pose}) => [{preset, t0: -10, anchor, yaw, pose}],
    // rise + curl lean OUT over the water (away from the neighbour's hull), then the wrap swings in over the rail, the sink falls back out
    motion: () => { const a = nbAnchor(), tg = mastTarget(), yaw = outYaw(nb, PL.nb.oa) + (PL.nb.yaw ?? 0);
      return [{preset: 'rest', t0: -1, anchor: a, yaw}, {preset: 'rise', t0: 0, anchor: a, yaw, pose: {out: .5}}, {preset: 'curl', t0: 1.5, anchor: a, yaw, pose: {out: .52}}, {preset: 'wrap', t0: 2.5, anchor: a, target: tg}, {preset: 'sink', t0: 4.5, anchor: a, yaw, dur: 1.5}]; },
  };
  let lastSeq = null, lastCtx = null;
  const crossCache = new Map();
  function armAt(seq, t, ctx) { lastSeq = seq; lastCtx = ctx; const J = jointsAt(spec, seq, t, ctx); tent.set(J); return J; }
  // crossings of the arm (arm clock tau) with the sea (sea clock tau + dt)
  function crossAt(seq, ctx, tau, dt) { const k = tau.toFixed(3); if (crossCache.has(k)) return crossCache.get(k); tent.pose(jointsAt(spec, seq, tau, ctx)); const c = crossings(tent.spine(), (x, z) => hAt(x, z, tau + dt), tau + dt); crossCache.set(k, c); return c; }
  // water at t: foam at every crossing + the stateless splash rings (entry / exit / moving) pushed into the ocean
  // ta = arm clock, tw = sea clock (the ocean's own t); splash t0 are written on the sea clock
  function water(seq, ctx, ta, tw) { const dt = tw - ta;
    const now = crossings(tent.spine(), (x, z) => hAt(x, z, tw), tw); K.setFoam(now, nAt, tw); OC.clearSplashes(); crossCache.clear();
    const ev = splashesAt(tau => crossAt(seq, ctx, tau, dt), ta); for (const e of ev) OC.splash(e.x, e.z, e.strength, e.t0 + dt);
    armAt(seq, ta, ctx);   // crossAt re-posed the mesh: put the frame's pose back
    const covered = now.filter(c => ev.some(q => Math.hypot(q.x - c.x, q.z - c.z) < Math.max(14, 3 * c.r))).length;
    return {crossings: now.length, foam: K.foam.count, splashes: ev.length, entries: ev.filter(e => e.kind !== 'move').length, covered, ev}; }

  // ---- hull gate: tentacle samples (centre, radius) vs every hull (solid triangles + inside); `exempt` = the wrapped ship
  function hullGate(exempt = null) { let worst = 1e9, hits = 0, who = null, first = null; const F0 = tent.spine(), S = tent.samples(Math.max(1, Math.round(F0.length / 110)));
    for (const q of S) { if (q.p[1] < -40) continue; const v = V3(q.p);
      for (const sh of ships) { if (sh === exempt) continue; const d = sh.md.dims, L = sh.group.worldToLocal(v.clone()); if (Math.abs(L.x) > d.overallB / 2 + q.r + 2 || Math.abs(L.z) > d.overallL / 2 + q.r + 2 || L.y > d.H + q.r || L.y < -d.draft - q.r) continue;
        const m = meshDist(sh.md, L.toArray(), q.r + 2).solid, gap = m - q.r * .92; if (gap < worst) { worst = gap; who = sh.i; } const ins = gap < 0 || insideHull(q.p); if (ins) { hits++; if (!first) first = {s: +q.s.toFixed(3), r: +q.r.toFixed(1), local: L.toArray().map(v => +v.toFixed(1)), gap: +gap.toFixed(2), ship: sh.i, inside: gap >= 0}; } } }
    return {hits, minGap: +worst.toFixed(2), ship: who, exempt: exempt ? exempt.i : null, first, hero: hero.i, nb: nb.i}; }

  // ---- views
  const show = ({arm = true, eyeOn = false} = {}) => { tent.mesh.visible = tent.suckers.visible = K.foam.visible = arm; eye.group.visible = eyeOn; };
  const aim = (pos, tgt, fov) => { camera.position.set(...pos); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(...tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); };
  const ttPose = {out: .62, lean: 8, curl: 200, bias: 2.6, twist: 38, sway: 4};
  function midOf() { const F = tent.spine(), up = F.filter(f => f.c[1] > hAt(f.c[0], f.c[2], 6)); const lo = up[0]?.c ?? F[0].c, hi = up.reduce((a, f) => f.c[1] > a[1] ? f.c : a, lo); return {lo, hi, mid: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], H: hi[1] - lo[1]}; }
  function eyePlace(t, at, faceYaw) { const E = KRAKEN.eye, y = hAt(at[0], at[1], t) + E.rise * E.r; eye.group.position.set(at[0], y, at[1]); eye.group.rotation.set(0, faceYaw * D, 0); eye.group.updateMatrixWorld(true); }
  const VIEWS = {
    // (a) turntable: 4 angles around the arm in open water
    ...Object.fromEntries([0, 90, 180, 270].map((az, k) => ['TT' + k, {size: 'medium', t: 6, set(t) { show(); const seq = seqs.still({anchor: open, yaw: awayYaw, preset: 'idle', pose: ttPose}); armAt(seq, t, {anchor: open}); const m = midOf(), a = (awayYaw + 90 + az) * D, d = m.H * 1.75 + 50;
      aim([m.mid[0] + Math.sin(a) * d, Math.max(hAt(m.mid[0], m.mid[2], t) + 14, m.mid[1] - m.H * .18), m.mid[2] + Math.cos(a) * d], m.mid, 50); return {seq, ctx: {anchor: open}, focus: d}; }}])),
    // (b) suckers macro: the underside at s = .6, from below-side, ~5 suckers across
    MACRO: {size: 'mcu', t: 6, set(t) { show(); const seq = seqs.still({anchor: open, yaw: awayYaw, preset: 'idle', pose: {...ttPose, curl: 70}}); armAt(seq, t, {anchor: open}); const F = tent.spine(); let i = Math.round(.58 * (F.length - 1));
      while (i > 0 && F[i].c[1] < hAt(F[i].c[0], F[i].c[2], t) + 14) i++; const f = F[Math.min(F.length - 1, i)], a = f.r * KRAKEN.suckers.k, p = f.c.map((c, j) => c + f.n[j] * f.r * .85), dist = a * 11, side = f.b.map(v => v * .45), up = f.t.map(v => v * .15), dir = f.n.map((v, j) => v + side[j] + up[j]), l = Math.hypot(...dir);
      const cam = p.map((c, j) => c + dir[j] / l * dist); aim(cam, p, 40); return {seq, ctx: {anchor: open}, focus: dist}; }},
    // (c) eye: open / blink / look-at (the arm hidden, the eye alone just above the water)
    ...Object.fromEntries([['EYE_OPEN', {open: 1}], ['EYE_BLINK', {open: .12}], ['EYE_LOOK', {open: 1, look: true}]].map(([id, o]) => [id, {size: 'mcu', t: 6, set(t) { show({arm: false, eyeOn: true}); const E = KRAKEN.eye, at = open, camYaw = awayYaw + 180;
      eyePlace(t, at, camYaw); const c = V3([at[0], hAt(at[0], at[1], t) + E.rise * E.r, at[1]]), fw = new T.Vector3(Math.sin(camYaw * D), 0, Math.cos(camYaw * D)), dist = E.r * 6.2, side = new T.Vector3(fw.z, 0, -fw.x);
      const look = o.look ? c.clone().addScaledVector(side, 60).addScaledVector(fw, 40).add(new T.Vector3(0, 8, 0)).toArray() : null; eye.set({open: o.open, look});
      const cam = c.clone().addScaledVector(fw, dist).addScaledVector(side, o.look ? -dist * .25 : 0).add(new T.Vector3(0, E.r * .55, 0)); aim(cam.toArray(), c.clone().add(new T.Vector3(0, E.r * .1, 0)).toArray(), 38); OC.clearSplashes(); K.setFoam([], null, t); return {focus: dist, eye: true}; }}])),
    // (d) H4 framing (fleet kit camera HERO34 #4) + the arm rising off the hero's free side, crew on deck
    D: {size: 'medium', t: 6, h4: true, set(t) { show(); for (let p = 0; p < 2; p++) { candCam('HERO34', 3, camera.aspect); placeShips(t, {shadows: true}); } const a = heroAnchor(), seq = seqs.still({anchor: a, yaw: outYaw(hero, PL.hero.oa) + PL.hero.yaw, preset: 'idle', pose: PL.hero.pose});
      armAt(seq, t, {anchor: a}); return {seq, ctx: {anchor: a}, focus: camera.position.distanceTo(V3(W(hero, 0, hL.deckY, 0)))}; }},
    // (e) wrap around the neighbour's main mast; camera from open water off the neighbour's far side, the whole mast + the water entry in frame
    E: {size: 'medium', t: 6, set(t) { show(); placeShips(t); const seq = seqs.motion(); armAt(seq, 4.45, {anchor: nbAnchor()}); camE(); placeShips(t, {}); const g = mastTarget(); return {seq, ctx: {anchor: nbAnchor()}, at: 4.45, focus: camera.position.distanceTo(V3([g.at[0], g.y0 + 20, g.at[1]])), exempt: nb}; }},
  };
  // camera for (e) / the motion: from the neighbour's free side, 3/4 toward its bow, framing deck → mast top + the water entry
  // camera for (e) / the motion: side-on to the line anchor → mast (the side away from the hero), framing the water entry, the deck and the coil;
  // the first distance / side whose camera is in open water (every hull footprint ≥ 15 studs away)
  function camE(aspect = camera.aspect) { if (camE.c) { aim(camE.c.pos.toArray(), camE.c.mid.toArray(), camE.c.fov); return camE.c; }
    const a = nbAnchor(), g = mastTarget(), fov = 50, seq = seqs.motion(), ctx = {anchor: a}, pts = [];
    for (const t of ARMT) { tent.pose(jointsAt(spec, seq, t, ctx)); for (const q of tent.samples(4)) if (q.p[1] > hAt(q.p[0], q.p[2], 6) - 2) pts.push(V3(q.p)); }
    pts.push(V3([g.at[0], g.y0 - 12, g.at[1]]), V3([g.at[0], g.y0 + 60, g.at[1]]));
    const bb = new T.Box3().setFromPoints(pts), mid = bb.getCenter(new T.Vector3()), along = new T.Vector3(g.at[0] - a[0], 0, g.at[1] - a[1]).normalize(), perp = new T.Vector3(-along.z, 0, along.x), away = nb.group.position.clone().sub(hero.group.position).setY(0);
    if (perp.dot(away) < 0) perp.negate();
    const vh = Math.tan(fov * D / 2), hh = vh * aspect, ext = bb.getSize(new T.Vector3()), wide = Math.abs(ext.x * along.x) + Math.abs(ext.z * along.z), dFit = 1.12 * Math.max(ext.y / 2 / vh, wide / 2 / hh) + 20;
    const blocked = p => [mid, V3([a[0], hAt(a[0], a[1], 6) + 4, a[1]]), V3([g.at[0], g.y0 + 10, g.at[1]])].some(tg => { for (let k = 1; k < 24; k++) { const q = p.clone().lerp(tg, k / 24);
      if (ships.some(o => o !== nb && footDist(o, q) < 3 && q.y < o.md.deckY + 60)) return true; } return false; });
    let best = null;
    for (const d of [dFit, dFit * 1.2, dFit * .9, dFit * 1.45]) for (const sw of [0, .35, -.35, .7, -.7]) for (const y of [26, 55, 90]) { if (best) break; const dir = perp.clone().addScaledVector(along, sw).normalize(), p = mid.clone().addScaledVector(dir, d); p.y = Math.max(y, hAt(p.x, p.z, 6) + 20);
      if (ships.every(o => footDist(o, p) >= 15) && !blocked(p)) best = p; }
    const pos = best ?? mid.clone().addScaledVector(perp, dFit * 1.3).setY(120); camE.c = {pos, mid, fov, fit: +dFit.toFixed(1), blockedFallback: !best}; aim(pos.toArray(), mid.toArray(), fov); return camE.c; }

  // ---- anchor solve (once, t = 6): every candidate in open water; the hull gate must pass (D: the still pose; wrap: the whole motion, the neighbour exempt
  // only while wrapping 2.5–5.3 s); D also scores the share of the arm in the H4 frame and the crew heads it would hide
  const ARMT = [.4, .9, 1.5, 2.0, 2.5, 3.2, 4.0, 4.45, 5.0, 5.6], SOLVE = {hero: [], nb: []};
  function heads() { return hero.crew.map(c => V3(W(hero, c.x, c.y + 4.6, c.z))); }
  const tS = performance.now(); { placeShips(6, {shadows: true}); for (let p = 0; p < 2; p++) { camera.aspect = 9 / 16; candCam('HERO34', 3, 9 / 16); placeShips(6, {shadows: true}); }
    const H = heads(), Hs = H.map(h => h.clone().project(camera)), poses = [{out: .62, lean: 8, curl: 200, bias: 2.6, twist: 38, sway: 4}, {out: .55, lean: 4, curl: 260, bias: 3, twist: 44, sway: 4}, {out: .5, lean: 14, curl: 170, bias: 2.4, twist: 30, sway: 4}];
    for (const c of ring(hero, radiusAt(spec, .4), [8, 22])) for (const yaw of [-40, 0, 40]) for (let pi = 0; pi < poses.length; pi++) {
      const q = {...c, yaw, pose: poses[pi]}, pa = inHull(hero, q), a = [pa.x, pa.z];
      tent.pose(jointsAt(spec, seqs.still({anchor: a, yaw: outYaw(hero, q.oa) + yaw, preset: 'idle', pose: q.pose}), 6, {anchor: a})); const g = hullGate(null); if (g.hits) { SOLVE.hero.push({...q, hits: g.hits}); continue; }
      let n = 0, inF = 0, hid = 0; const S = tent.samples(2).filter(o => o.p[1] > hAt(o.p[0], o.p[2], 6)), P = S.map(o => ({v: V3(o.p).project(camera), d: camera.position.distanceTo(V3(o.p)), r: o.r}));
      for (const o of P) { n++; if (o.v.z < 1 && Math.abs(o.v.x) < .92 && o.v.y < .9 && o.v.y > -.95) inF++; }
      H.forEach((h, k) => { const hv = Hs[k], hd2 = camera.position.distanceTo(h); if (P.some(o => o.d < hd2 && Math.hypot((o.v.x - hv.x) * 9 / 16, o.v.y - hv.y) < o.r / o.d * 1.2)) hid++; });
      const top = Math.max(...P.map(o => o.v.y)), mx = P.reduce((q, o) => q + o.v.x, 0) / Math.max(1, P.length), score = inF / Math.max(1, n) - .08 * hid - (top > .95 ? .25 : 0) + .25 * Math.min(1, Math.abs(mx) / .45);
      SOLVE.hero.push({...q, hits: 0, inFrame: +(inF / Math.max(1, n)).toFixed(3), hid, minGap: g.minGap, score: +score.toFixed(3)}); }
    console.log('KRK hero solve', SOLVE.hero.length, 'cands', ((performance.now() - tS) / 1000).toFixed(1), 's');
    const okH = SOLVE.hero.filter(c => !c.hits).sort((a, b) => b.score - a.score); if (okH[0]) Object.assign(PL.hero, okH[0]);
    SOLVE.heroPick = okH[0] ?? null; SOLVE.heroTried = SOLVE.hero.length; SOLVE.heroOk = okH.length; delete SOLVE.hero;
    const nbC = ring(nb, radiusAt(spec, .3), [6, 16]).map(c => ({...c, d: Math.hypot(c.lx - mast.x, c.lz - mast.z)})).sort((p, q) => p.d - q.d);
    for (const c of nbC.slice(0, 24)) for (const yaw of [0, -35, 35]) {
      Object.assign(PL.nb, {...c, yaw}); const seq = seqs.motion(), ctx = {anchor: nbAnchor()}; let hits = 0, gap = 1e9, fail = null;
      for (const t of ARMT) { tent.pose(jointsAt(spec, seq, t, ctx)); const g = hullGate(t >= 2.5 && t < 5.3 ? nb : null); hits += g.hits; gap = Math.min(gap, g.minGap); if (hits) { fail = {t, ...g.first}; break; } }
      SOLVE.nb.push({...c, yaw, hits, minGap: +gap.toFixed(2), fail}); if (!hits) break; }
    const okN = SOLVE.nb.filter(c => !c.hits); Object.assign(PL.nb, okN[0] ?? SOLVE.nb.sort((a, b) => a.hits - b.hits)[0]); SOLVE.nbPick = okN[0] ?? null; SOLVE.nbTried = SOLVE.nb.length; SOLVE.nbFails = SOLVE.nb.slice(0, 12).map(c => [c.oa, c.off, c.yaw, c.fail]); delete SOLVE.nb; console.log('KRK nb solve', SOLVE.nbTried, ((performance.now() - tS) / 1000).toFixed(1), 's'); }
  const viewIds = Object.keys(VIEWS);
  async function stageView(id, w, h) { const V = VIEWS[id], t = V.t; size(w, h); await useLight('dusk'); OC.setSwirl(null); st.t = t;
    placeShips(t, {shadows: !!V.h4}); const r = V.set(t); if (r.seq) { if (r.at != null) armAt(r.seq, r.at, r.ctx); const wv = water(r.seq, r.ctx, r.at ?? t, t); delete wv.ev; r.water = wv; }
    placeShips(t, {shadows: !!V.h4}); scene.updateMatrixWorld(true); OC.update(t, camera); return r; }

  // id masks (same technique as the fleet's maskPixels): `sub` white, every other ship / crew / kraken mesh black, sea + sky hidden
  const maskRT = new Map(), white = new T.MeshBasicMaterial({color: 0xffffff}), black = new T.MeshBasicMaterial({color: 0});
  function mask(sub, w, h) { const key = w + 'x' + h; let rt = maskRT.get(key); if (!rt) maskRT.set(key, rt = new T.WebGLRenderTarget(w, h)); const keep = new Set([K.group, ...ships.map(q => q.group)]), vis = [], saved = [];
    for (const o of [...scene.children, ...camera.children]) if (!keep.has(o) && o !== camera) { vis.push([o, o.visible]); o.visible = false; }
    scene.traverse(o => { if (o.isSprite || o.isPoints) { vis.push([o, o.visible]); o.visible = false; } else if (o.isMesh) { saved.push([o, o.material]); o.material = sub.has(o) ? white : black; } });
    const bg = scene.background, fog = scene.fog, sh = renderer.shadowMap.enabled; scene.background = new T.Color(0); scene.fog = null; renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera);
    const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); renderer.shadowMap.enabled = sh;
    for (const [o, m] of saved) o.material = m; for (const [o, v] of vis) o.visible = v; scene.background = bg; scene.fog = fog; return px; }
  const meshes = groups => { const a = new Set(); for (const g of groups) g.traverse(o => o.isMesh && a.add(o)); return a; };
  function satOf(img, M, w, h) { let n = 0, s = 0, l = 0; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const m = ((h - 1 - r) * w + c) * 4; if (M[m] < 128) continue; const f = (r * w + c) * 4, R = img[f] / 255, G = img[f + 1] / 255, B = img[f + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B); if (mx < .04) continue; n++; s += (mx - mn) / mx; l += .299 * R + .587 * G + .114 * B; }
    return {px: n, sat: n ? +(s / n).toFixed(4) : null, luma: n ? +(l / n).toFixed(4) : null}; }
  function pixels(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(renderer.domElement, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; }

  const motionCtx = () => ({anchor: nbAnchor()}), MO = {fps: 60, seconds: 6};
  let moCam = null;
  return {
    views: viewIds, mast, solve: SOLVE, camE: () => camE.c && {pos: camE.c.pos.toArray(), mid: camE.c.mid.toArray(), fit: camE.c.fit, fallback: camE.c.blockedFallback}, places: {open, heroAnchor: heroAnchor(), nbAnchor: nbAnchor(), mastTarget: mastTarget(), sideAway, nbSideCam}, spec: {L: spec.L, R0: spec.R0, n: spec.n, rigBones: spec.rigBones, tipR: radiusAt(spec, 1), suckers: tent.count, source: spec.source},
    async png(id, w, h) { const r = await stageView(id, w, h), V = VIEWS[id]; renderer.info.reset(); const t0 = performance.now(); draw(w, h, V.size, r.focus); const ms = performance.now() - t0, png = shot();
      const out = {id, png, ms, tris: renderer.info.render.triangles, look: frameStats(), water: r.water ?? null, hull: r.seq ? hullGate(r.exempt ?? null) : null, cam: {p: camera.position.toArray(), fov: camera.fov}, expo: EXPO.v, env: ENV.info ?? null};
      if (id === 'D') { const img = pixels(w, h), crew = satOf(img, mask(meshes(ships.flatMap(q => q.crew.map(c => c.fig))), w, h), w, h), kr = satOf(img, mask(new Set([tent.mesh, tent.suckers]), w, h), w, h);
        out.sat = {crew, kraken: kr, pass: crew.sat != null && kr.sat != null && crew.sat > kr.sat}; }
      return out; },
    motion: {fps: MO.fps, frames: MO.fps * MO.seconds, async png(n, w, h) { const t = n / MO.fps, tw = 6 + t; size(w, h); await useLight('dusk'); OC.setSwirl(null); st.t = tw; show();
        placeShips(tw); if (!moCam) { camE(w / h); moCam = {p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov}; }
        const e = sm(n / (MO.fps * MO.seconds - 1)), fw = new T.Vector3(0, 0, -1).applyQuaternion(moCam.q); camera.position.copy(moCam.p).addScaledVector(fw, 14 * e); camera.quaternion.copy(moCam.q); camera.fov = moCam.fov; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
        // the arm's own clock is t (0..6 s); the sea + ships run on tw; the motion's anchor follows the floating neighbour
        const seq = seqs.motion(), ctx = motionCtx(); armAt(seq, t, ctx);
        const wv = water(seq, ctx, t, tw), now = {length: wv.crossings}, ev = wv.ev;
        const wrapOn = t >= 2.5 && t < 6, hg = hullGate(wrapOn ? nb : null); placeShips(tw); OC.update(tw, camera);
        renderer.info.reset(); const t0 = performance.now(); draw(w, h, 'medium', camera.position.distanceTo(V3([mastTarget().at[0], mastTarget().y0, mastTarget().at[1]]))); const png = shot(), ms = performance.now() - t0;
        return {png, ms, t, crossings: wv.crossings, foam: wv.foam, splashes: wv.splashes, entries: ev.filter(q => q.kind !== 'move').map(q => [q.kind, +q.t0.toFixed(2)]), covered: wv.covered, hull: hg, look: n % 30 === 0 ? frameStats() : null}; }},
  };
}
