// engine/fixtures/fleet/kraken.js — KRAKEN-1b tentacle look-dev glue (opt-in: fleet fixture `?kraken`). The kit is parts/kraken.js; this file only places it
// in the fleet scene and renders the review views on the SAME look5 path as the fleet: the fleet's one HDRI (scene.environment, envFor) + its one sun
// (the ocean key) + its one exposure (EXPO) + the look5 post (draw). No light, gain or grade of its own.
// window.__fleet.kraken = {views: [id], png(id, w, h), motion: {fps, frames, png(n, w, h)}, gates()}
import {createKraken, jointsAt, crossings, splashesAt, eyeState, KRAKEN, radiusAt, spine} from '../../../parts/kraken.js';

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
  // KRAKEN-1d wet skin (stateless): a ring is wet by how recently it was under the sea (sampled back over KRAKEN.water.wetFade s on the same clocks)
  function wetAt(seq, ctx, ta, tw) { const RN = tent.rings, NR = 120, FD = KRAKEN.water.wetFade, back = []; for (let k = 1; k <= 10; k++) { const tau = k * FD / 10; if (ta - tau < -1) break;
      const F = spine(spec, jointsAt(spec, seq, ta - tau, ctx), NR); back.push({tau, under: F.map(f => f.c[1] < hAt(f.c[0], f.c[2], tw - tau))}); }
    const F0 = spine(spec, jointsAt(spec, seq, ta, ctx), NR), W = new Float32Array(RN);
    for (let r = 0; r < RN; r++) { const x = r / (RN - 1) * (NR - 1), j = Math.round(x), f0 = F0[j]; if (f0.c[1] < hAt(f0.c[0], f0.c[2], tw)) { W[r] = 1; continue; }
      const b = back.find(q => q.under[j]); W[r] = b ? 1 - b.tau / FD * (b.tau > 0 ? 1 : 0) : 0; }
    return W; }
  function water(seq, ctx, ta, tw) { const dt = tw - ta;
    tent.setWet(wetAt(seq, ctx, ta, tw), tw);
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
  const show = ({arm = true, eyeOn = false} = {}) => { tent.mesh.visible = tent.suckers.visible = K.foam.visible = arm; tent.wet.visible = false; eye.group.visible = eyeOn; };
  const aim = (pos, tgt, fov) => { camera.position.set(...pos); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(...tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); };
  const ttPose = {out: .62, lean: 8, curl: 200, bias: 2.6, twist: 38, sway: 4};
  function midOf() { const F = tent.spine(), up = F.filter(f => f.c[1] > hAt(f.c[0], f.c[2], 6)); const lo = up[0]?.c ?? F[0].c, hi = up.reduce((a, f) => f.c[1] > a[1] ? f.c : a, lo); return {lo, hi, mid: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], H: hi[1] - lo[1]}; }
  function eyePlace(t, at, faceYaw, ex = null) { const E = KRAKEN.eye, y = ex?.y ?? hAt(at[0], at[1], t) + E.rise * E.r * (ex?.scale ?? 1); eye.group.position.set(at[0], y, at[1]); eye.group.rotation.order = 'YXZ'; eye.group.rotation.set(-(ex?.pitch ?? 0) * D, faceYaw * D, 0); eye.group.scale.setScalar(ex?.scale ?? 1); eye.group.updateMatrixWorld(true); }   // opt-in ex {y (world), pitch (deg up), scale}: the clay check puts the eye in the gap, looking up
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
    // (d) KRAKEN-1c: the arm rises in front of / beside the hero's bow, between the camera and the ship, 40–60 % of the frame height, against the sky
    D: {size: 'medium', t: 6, h4: true, set(t) { show(); placeShips(t, {shadows: true}); const c = pickCam('D'); useCam(c); const a = c.anchor, seq = seqs.still({anchor: a, yaw: c.yaw, preset: 'idle', pose: PD});
      armAt(seq, t, {anchor: a}); return {seq, ctx: {anchor: a}, focus: c.focus, cam: c}; }},
    // (g) KRAKEN-1d scale frame: the hero's deck + crew in the foreground, the arm towering beyond the rail
    G: {size: 'medium', t: 6, h4: true, set(t) { show(); placeShips(t, {shadows: true}); const c = pickCam('G'); useCam(c); const a = c.anchor, seq = seqs.still({anchor: a, yaw: c.yaw, preset: 'idle', pose: PD});
      armAt(seq, t, {anchor: a}); return {seq, ctx: {anchor: a}, focus: c.focus, cam: c}; }},
    // (e) the wrap round the near neighbour's main mast, close (≥ 25 % of the frame)
    E: {size: 'medium', t: 6, set(t) { show(); placeShips(t); const c = pickCam('E'); useCam(c); const seq = seqs.motion(); armAt(seq, 4.45, {anchor: nbAnchor()}); return {seq, ctx: {anchor: nbAnchor()}, at: 4.45, focus: c.focus, exempt: nb, cam: c}; }},
  };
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
  // ---- KRAKEN-1c STAGING: every camera is picked from 6 RENDERED candidates by the tentacle's measured coverage (id-mask renders, occluders = ships):
  //   D  = the arm by the hero's bow between camera and ship, low camera (silhouette against the sky), arm 40–60 % of the frame height;
  //   M  = the motion clip: a camera near the hero (H4-like: over the water, 3/4, el ~15–25°), arm ≥ 40 % of the frame height at its peak, the wrap unoccluded;
  //   E  = the wrap close (arm ≥ 25 % of the frame height, unoccluded).
  // Candidates are generated + pre-ranked by projection (pure), the best 6 per shot are mask-rendered at 90 × 160, the pick is the best measured one.
  const PD = {out: .45, lean: 16, curl: 230, bias: 2.8, twist: 40, sway: 4};
  const useCam = c => { aim(c.pos, c.tgt, c.fov); };
  const PUSH = 8, MW = 90, MH = 160, ARMM = [1.0, 1.6, 2.2, 3.0, 3.8, 4.45];
  function maskStats(alone = false) { const hidden = []; if (alone) for (const sh of ships) { hidden.push([sh.group, sh.group.visible]); sh.group.visible = false; }
    const px = mask(new Set([tent.mesh, tent.suckers]), MW, MH); for (const [o, v] of hidden) o.visible = v; let n = 0, y0 = MH, y1 = -1, x0 = MW, x1 = -1;
    for (let r = 0; r < MH; r++) for (let c = 0; c < MW; c++) if (px[(r * MW + c) * 4] > 127) { n++; y0 = Math.min(y0, r); y1 = Math.max(y1, r); x0 = Math.min(x0, c); x1 = Math.max(x1, c); }
    return {px: n, area: +(n / (MW * MH)).toFixed(4), hf: n ? +((y1 - y0 + 1) / MH).toFixed(3) : 0, edges: n ? (y0 === 0) + (y1 === MH - 1) + (x0 === 0) + (x1 === MW - 1) : 0, sides: n ? (x0 <= 1) + (x1 >= MW - 2) : 0}; }
  function projHf(S) { let lo = 9, hi = -9, inF = 0; const cp = camera.position; for (const q of S) { const v = V3(q.p).project(camera); if (v.z >= 1) continue; const rr = q.r / Math.max(1, cp.distanceTo(V3(q.p))) / Math.tan(camera.fov * D / 2);
      lo = Math.min(lo, Math.max(-1, v.y - rr)); hi = Math.max(hi, Math.min(1, v.y + rr)); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) inF++; } return {hf: hi > lo ? (hi - lo) / 2 : 0, inF: S.length ? inF / S.length : 0}; }
  const openAt = (p, m) => ships.every(o => footDist(o, p) >= m);
  const above = S => S.filter(q => q.p[1] > hAt(q.p[0], q.p[2], 6) - 1);
  function farFrom(p, S, m) { return S.every(q => p.distanceTo(V3(q.p)) > q.r + m); }
  const CAMS = {};
  function genD() { const out = [], HB = new T.Box3().setFromObject(hero.group); HB.min.y = Math.max(HB.min.y, 0); camera.aspect = 9 / 16;
    const ancs = ring(hero, radiusAt(spec, .5), [8, 16]).filter(c => { const a = ((c.oa + 180) % 360) - 180; return Math.abs(a) <= 75; });
    for (const c of ancs) { const pa = inHull(hero, c), a = [pa.x, pa.z], yaw = outYaw(hero, c.oa); tent.pose(jointsAt(spec, seqs.still({anchor: a, yaw, preset: 'idle', pose: PD}), 6, {anchor: a}));
      if (hullGate(null).hits) continue; const S = above(tent.samples(3)), bb = new T.Box3().setFromPoints(S.map(q => V3(q.p))), mid = bb.getCenter(new T.Vector3()), bow = V3(W(hero, 0, hL.deckY + 6, hd.overallL * .3));
      const out0 = new T.Vector3(pa.x - hero.group.position.x, 0, pa.z - hero.group.position.z).normalize();
      for (const sw of [-50, -30, -10, 10, 30, 50]) for (const dc of [100, 140, 180, 230]) for (const y of [8, 16, 26]) { const dir = out0.clone().applyAxisAngle(new T.Vector3(0, 1, 0), sw * D), p = pa.clone().addScaledVector(dir, dc); p.y = Math.max(y, hAt(p.x, p.z, 6) + 5);
        if (!openAt(p, 12) || !farFrom(p, S, 8)) continue; const tgt = mid.clone().lerp(bow, .4); aim(p.toArray(), tgt.toArray(), 50); const pr = projHf(S), sv = bow.clone().project(camera), hv = V3(W(hero, 0, hL.deckY, 0)).project(camera);
        const shipIn = Math.abs(sv.x) < .95 && Math.abs(sv.y) < .95 && Math.abs(hv.x) < 1 && Math.abs(hv.y) < 1;
        // the hero's apparent size (its hull box incl. the rig) + its side of the arm: the ship must read big BEHIND / beside the arm, not as a speck in the fog
        const hp = []; for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) hp.push(new T.Vector3(HB[x ? 'max' : 'min'].x, HB[y ? 'max' : 'min'].y, HB[z ? 'max' : 'min'].z).project(camera));
        const hy = hp.map(v => Math.max(-1, Math.min(1, v.y))), heroHf = (Math.max(...hy) - Math.min(...hy)) / 2;
        out.push({kind: 'D', anchor: a, oa: c.oa, off: c.off, yaw, sw, dc, pos: p.toArray(), tgt: tgt.toArray(), fov: 50, focus: p.distanceTo(mid), projHf: +pr.hf.toFixed(3), inF: +pr.inF.toFixed(3), shipIn, heroHf: +heroHf.toFixed(3), score: Math.abs(pr.hf - .5) + (shipIn ? 0 : .6) + (pr.inF < .9 ? .4 : 0) + 1.2 * Math.max(0, .45 - heroHf)}); } }
    return out; }
  function genM() { const out = [], a = nbAnchor(), g = mastTarget(), seq = seqs.motion(), ctx = {anchor: a}, per = [];
    for (const t of ARMM) { tent.pose(jointsAt(spec, seq, t, ctx)); per.push({t, S: above(tent.samples(3))}); }
    const all = per.flatMap(q => q.S), bb = new T.Box3().setFromPoints([...all.map(q => V3(q.p)), V3([g.at[0], g.y0 - 8, g.at[1]])]), mid = bb.getCenter(new T.Vector3()), hc = hero.group.position;
    const mp = V3([g.at[0], g.y0 + 10, g.at[1]]);
    for (let az = 0; az < 360; az += 30) for (const d of [120, 160, 200, 250]) for (const y of [30, 48]) for (const tk of [0, .35]) { const p = mid.clone().add(new T.Vector3(Math.sin(az * D) * d, 0, Math.cos(az * D) * d)); p.y = y; const tg = mid.clone().lerp(mp, tk);
      if (!openAt(p, 8) || !farFrom(p, all, 10)) continue; aim(p.toArray(), tg.toArray(), 50); let peak = 0, wrapIn = 1;
      for (const q of per) { const pr = projHf(q.S); peak = Math.max(peak, pr.hf); if (q.t >= 3.8) wrapIn = Math.min(wrapIn, pr.inF); }
      const nearHero = p.distanceTo(hc) / hd.overallL;
      out.push({kind: 'M', az, d, tk, pos: p.toArray(), tgt: tg.toArray(), fov: 50, focus: p.distanceTo(V3([g.at[0], g.y0, g.at[1]])), projPeak: +peak.toFixed(3), wrapIn: +wrapIn.toFixed(3), nearHero: +nearHero.toFixed(2),
        score: Math.abs(peak - .62) + (peak < .45 ? .5 : 0) + (wrapIn < .95 ? .6 : 0) + .15 * Math.max(0, nearHero - 1.2)}); }
    return out; }
  function genE() { const out = [], a = nbAnchor(), g = mastTarget(), seq = seqs.motion(); tent.pose(jointsAt(spec, seq, 4.45, {anchor: a})); const S = above(tent.samples(3)), F = tent.spine(), k0 = Math.round(KRAKEN.motion.wrap.startS * (F.length - 1));
    const hel = F.slice(k0).map(f => V3(f.c)), bb = new T.Box3().setFromPoints(hel), mid = bb.getCenter(new T.Vector3());
    for (let az = 0; az < 360; az += 30) for (const d of [75, 100, 130]) for (const dy of [0, 18]) { const p = mid.clone().add(new T.Vector3(Math.sin(az * D) * d, dy, Math.cos(az * D) * d));
      if (!openAt(p, 6) || !farFrom(p, S, 8) || p.y < hAt(p.x, p.z, 6) + 6) continue; aim(p.toArray(), mid.toArray(), 50); const pr = projHf(S.filter(q => q.s >= KRAKEN.motion.wrap.startS - .08));
      out.push({kind: 'E', az, d, pos: p.toArray(), tgt: mid.toArray(), fov: 50, focus: p.distanceTo(mid), projHf: +pr.hf.toFixed(3), inF: +pr.inF.toFixed(3), score: Math.abs(pr.hf - .5) + (pr.hf < .3 ? .5 : 0) + (pr.inF < .95 ? .6 : 0)}); }
    return out; }
  // the best 6 by the projection score, spread out (no two within 20 studs), then measured on id masks
  function topN(list, N) { const out = []; for (const c of [...list].sort((x, y) => x.score - y.score)) { if (out.some(o => V3(o.pos).distanceTo(V3(c.pos)) + V3(o.tgt).distanceTo(V3(c.tgt)) < 20)) continue; out.push(c); if (out.length === N) break; } return out; }
  function measure(c) { useCam(c); camera.aspect = 9 / 16; camera.updateProjectionMatrix();
    if (c.kind === 'G') { tent.set(jointsAt(spec, seqs.still({anchor: c.anchor, yaw: c.yaw, preset: 'idle', pose: PD}), 6, {anchor: c.anchor})); const v = maskStats(), al = maskStats(true), cm = mask(meshes(hero.crew.map(q => q.fig)), MW, MH);
      let crew = 0; for (let i = 0; i < cm.length; i += 4) if (cm[i] > 127) crew++; return {hf: v.hf, area: v.area, edges: v.edges, vis: al.px ? +(v.px / al.px).toFixed(3) : 0, crew}; }
    if (c.kind === 'D') { tent.set(jointsAt(spec, seqs.still({anchor: c.anchor, yaw: c.yaw, preset: 'idle', pose: PD}), 6, {anchor: c.anchor})); const v = maskStats(), al = maskStats(true); return {hf: v.hf, area: v.area, edges: v.edges, vis: al.px ? +(v.px / al.px).toFixed(3) : 0}; }
    const seq = seqs.motion(), ctx = {anchor: nbAnchor()};
    if (c.kind === 'E') { tent.set(jointsAt(spec, seq, 4.45, ctx)); const v = maskStats(), al = maskStats(true); return {hf: v.hf, area: v.area, edges: v.edges, vis: al.px ? +(v.px / al.px).toFixed(3) : 0}; }
    let peak = 0, area = 0, edges = 0; for (const t of [1.2, 1.6, 2.0, 2.4]) { tent.set(jointsAt(spec, seq, t, ctx)); const v = maskStats(); peak = Math.max(peak, v.hf); area = Math.max(area, v.area); edges = Math.max(edges, v.edges); }
    // the wrap must sit wholly inside the frame, also at the end of the clip's push-in (PUSH studs along the view)
    tent.set(jointsAt(spec, seq, 4.3, ctx)); const fw = new T.Vector3(); camera.getWorldDirection(fw); camera.position.addScaledVector(fw, PUSH); camera.updateMatrixWorld(true); const vp = maskStats(); useCam(c); camera.aspect = 9 / 16; camera.updateProjectionMatrix();
    tent.set(jointsAt(spec, seq, 3.9, ctx)); const v = maskStats(), al = maskStats(true); return {hf: peak, area, edges: Math.max(edges, v.edges), wrapSides: v.sides + vp.sides, wrapHf: v.hf, vis: al.px ? +(v.px / al.px).toFixed(3) : 0}; }
  // KRAKEN-1d (g) SCALE FRAME (H4-like): the camera on the hero's deck behind the crew cluster, the arm (the approved D1 anchor + pose) rising beyond the rail
  // and towering over them (≥ 60 % of the frame height); 4 candidates (2 set-backs × 2 sides), the crew sharp (focus on the crew)
  function genG() { const out = [], loc = hero.crew.map(c => new T.Vector3(c.x, c.y, c.z)), ancs = ring(hero, radiusAt(spec, .5), [8, 16]);
    // H4-like: the camera just off the hero's near rail, above the deck, looking across the deck + the crew cluster (6 nearest midship) at the arm rising beyond the FAR rail
    const cc = loc.map(p => ({p, d: Math.hypot(p.x, p.z)})).sort((x, y) => x.d - y.d).slice(0, 6).reduce((m, q) => m.add(q.p.clone().divideScalar(6)), new T.Vector3()), crewW = V3(W(hero, cc.x, hL.deckY + 4, cc.z));
    for (const side of [1, -1]) for (const dz of [-16, 16]) for (const up of [10, 17]) { const zc = cc.z + dz * .35, an = ancs.filter(c => Math.sign(c.lx) === side).sort((x, y) => Math.abs(x.lz - zc) - Math.abs(y.lz - zc))[0]; if (!an) continue;
      const pa = inHull(hero, an), a = [pa.x, pa.z], yaw = outYaw(hero, an.oa); tent.pose(jointsAt(spec, seqs.still({anchor: a, yaw, preset: 'idle', pose: PD}), 6, {anchor: a})); if (hullGate(null).hits) continue;
      const S = above(tent.samples(3)), mid = S[Math.floor(S.length * .35)]?.p ?? [a[0], 40, a[1]];
      const p = V3(W(hero, -side * (hd.overallB / 2 + 3), hL.deckY + up, cc.z + dz)); if (ships.some(o => o !== hero && footDist(o, p) < 3)) continue;
      const tgt = crewW.clone().lerp(V3(mid), .42); out.push({kind: 'G', side, dz, up, anchor: a, yaw, pos: p.toArray(), tgt: tgt.toArray(), fov: 55, focus: p.distanceTo(crewW), score: up}); }
    return out; }
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  // the approved 1c picks (D1, M1, E1) are pinned as data (engine/fixtures/fleet/kraken-pins.json, dumped from the 1c staging): the art may change, the cameras do not
  const PINS = await fetch(new URL('engine/fixtures/fleet/kraken-pins.json', base)).then(r => r.ok ? r.json() : null).catch(() => null);
  const NEED = {D: [.4, .6], M: [.4, 1], E: [.25, 1], G: [.6, 1]};
  function pickCam(kind) { if (CAMS[kind]) return CAMS[kind].pick; placeShips(6, {shadows: kind === 'D' || kind === 'G'}); const keepA = camera.aspect;
    if (PINS?.[kind]) { const c = {kind, ...PINS[kind], k: 1, pinned: true}; c.m = measure(c); c.pass = true; CAMS[kind] = {list: [c], pick: c, generated: 0, measured: 1, pinned: true}; camera.aspect = keepA; camera.updateProjectionMatrix(); return c; }
    if (kind === 'G') { const gen = genG(); for (const c of gen) c.m = measure(c); const ok = c => c.m.hf >= .6 && c.m.vis >= .8 && c.m.crew >= 60, sc = c => (ok(c) ? 2 : 0) + Math.min(1, c.m.crew / 900) + c.m.vis * 1.5 + Math.min(c.m.hf, .8);   // the 4 best of 2 sides x 2 stations x 2 heights
      const list = [...gen].sort((x, y) => sc(y) - sc(x)).slice(0, 4); list.forEach((c, k) => { c.k = k + 1; c.pass = ok(c); }); const pick = list[0]; CAMS.G = {list, pick, generated: gen.length, measured: gen.length}; camera.aspect = keepA; camera.updateProjectionMatrix(); return pick; }
    // 18 spread candidates by projection → measured on masks → the best 6 are the rendered candidates (kraken-cams.png), the pick is the best of those
    const gen = kind === 'D' ? genD() : kind === 'M' ? genM() : genE(), meas = topN(gen, 18); for (const c of meas) c.m = measure(c);
    const [lo, hi] = NEED[kind], ok = c => c.m.hf >= lo && c.m.hf <= hi && c.m.vis >= (kind === 'D' ? .85 : .7) && !c.m.wrapSides;
    const sc = c => (ok(c) ? 0 : 1) + Math.abs(c.m.hf - (kind === 'D' ? .5 : kind === 'M' ? .6 : .45)) - .5 * c.m.vis + .25 * Math.max(0, (c.m.edges ?? 0) - 1) + (kind === 'D' ? 1.2 * Math.max(0, .45 - c.heroHf) : 0);
    const list = [...meas].sort((x, y) => sc(x) - sc(y)).slice(0, 6), pick = list[0] ?? null; list.forEach((c, k) => { c.k = k + 1; c.pass = ok(c); }); CAMS[kind] = {list, pick, generated: gen.length, measured: meas.length};
    camera.aspect = keepA; camera.updateProjectionMatrix(); return pick; }
  const viewIds = Object.keys(VIEWS);
  async function stageView(id, w, h) { const V = VIEWS[id], t = V.t; size(w, h); await useLight('dusk'); OC.setSwirl(null); st.t = t;
    placeShips(t, {shadows: !!V.h4}); const r = V.set(t); if (r.seq) { if (r.at != null) armAt(r.seq, r.at, r.ctx); const wv = water(r.seq, r.ctx, r.at ?? t, t); delete wv.ev; r.water = wv; }
    placeShips(t, {shadows: !!V.h4}); scene.updateMatrixWorld(true); OC.update(t, camera); return r; }

  // id masks (same technique as the fleet's maskPixels): `sub` white, every other ship / crew / kraken mesh black, sea + sky hidden
  const maskRT = new Map(), white = new T.MeshBasicMaterial({color: 0xffffff}), black = new T.MeshBasicMaterial({color: 0});
  function mask(sub, w, h, all = false) { const key = w + 'x' + h; let rt = maskRT.get(key); if (!rt) maskRT.set(key, rt = new T.WebGLRenderTarget(w, h)); const keep = new Set([K.group, ...ships.map(q => q.group), OC.mesh]), vis = [[tent.wet, tent.wet.visible]], saved = []; tent.wet.visible = false;   // the sea stays as a black occluder (the arm under water is not seen)
    if (!all) for (const o of [...scene.children, ...camera.children]) if (!keep.has(o) && o !== camera) { vis.push([o, o.visible]); o.visible = false; }   // all: every other mesh (ropes, boats) stays as a black occluder
    scene.traverse(o => { if (o.isSprite || o.isPoints) { vis.push([o, o.visible]); o.visible = false; } else if (o.isMesh) { saved.push([o, o.material]); o.material = sub.has(o) ? white : black; } });
    const bg = scene.background, fog = scene.fog, sh = renderer.shadowMap.enabled; scene.background = new T.Color(0); scene.fog = null; renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera);
    const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); renderer.shadowMap.enabled = sh;
    for (const [o, m] of saved) o.material = m; for (const [o, v] of vis) o.visible = v; scene.background = bg; scene.fog = fog; return px; }
  const meshes = groups => { const a = new Set(); for (const g of groups) g.traverse(o => o.isMesh && a.add(o)); return a; };
  function satOf(img, M, w, h) { let n = 0, s = 0, l = 0; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const m = ((h - 1 - r) * w + c) * 4; if (M[m] < 128) continue; const f = (r * w + c) * 4, R = img[f] / 255, G = img[f + 1] / 255, B = img[f + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B); if (mx < .04) continue; n++; s += (mx - mn) / mx; l += .299 * R + .587 * G + .114 * B; }
    return {px: n, sat: n ? +(s / n).toFixed(4) : null, luma: n ? +(l / n).toFixed(4) : null}; }
  // KRAKEN-1d sea gate: sea pixels (id mask of the ocean mesh, ships + kraken occlude) darker than luma .05 in the shaded frame; `map` = their rows / cols (debug)
  const DEBUG_SEA = new URLSearchParams(location.search).has('seadebug');
  function seaDark(w, h, img = pixels(w, h)) { const M = mask(new Set([OC.mesh]), w, h, true); let n = 0, dark = 0, mn = 1, x0 = w, x1 = -1, y0 = h, y1 = -1; const pts = [];
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { if (M[((h - 1 - r) * w + c) * 4] < 128) continue; const f = (r * w + c) * 4, l = (.299 * img[f] + .587 * img[f + 1] + .114 * img[f + 2]) / 255; n++; mn = Math.min(mn, l);
      if (l < .05) { dark++; if (pts.length < 400) pts.push([c, r]); x0 = Math.min(x0, c); x1 = Math.max(x1, c); y0 = Math.min(y0, r); y1 = Math.max(y1, r); } }
    return {seaPx: n, dark, darkFrac: n ? +(dark / n).toFixed(6) : 0, minLuma: +mn.toFixed(4), box: dark ? [x0, y0, x1, y1] : null, pts: DEBUG_SEA ? pts : undefined, pass: dark <= Math.max(4, n * 2e-5)}; }
  function pixels(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(renderer.domElement, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; }

  const motionCtx = () => ({anchor: nbAnchor()}), MO = {fps: 60, seconds: 6};
  let moCam = null;
  // P5 (opt-in): free staging for the episode. place({seq: 'motion', tau, tw, at: 'nb'}) poses the arm (arm clock tau, sea clock tw) at the neighbour's anchor and puts the foam + splashes in the water; place({eye: 'hero'|'open', tw, open, look}) puts the eye above the water at that anchor; place(null) hides both.
  // P5b (opt-in, REEL clay check 2): FREE STAGING in WORLD coordinates. place({eyeAt: {at: [x, z], y, face: [x, y, z] | yaw, pitch, scale, open, look}, reach: [{at: [x, z], tip: [x, y, z], vis, wl}], tw}):
  // `reach` = the existing arm FK-rises to `vis` studs above the water at `at`, then FABRIK (the existing 'pick' preset) puts its tip on `tip` (first reach = the main arm with foam + splashes, the others extra arms of the same kit, no foam);
  // `eyeAt.face` = a world point the eye looks at (yaw + pitch from it). Nothing else changes: without eyeAt / reach the old place() is called.
  const extraArms = [];
  const reachSeq = r => { const L = spec.L, d = Math.hypot(r.tip[0] - r.at[0], r.tip[2] - r.at[1]), vis = r.vis ?? 1.15 * Math.hypot(d, Math.max(0, r.tip[1] - (r.wl ?? 0))), out = Math.min(.95, Math.max(.05, vis / L)), yaw = Math.atan2(r.tip[0] - r.at[0], r.tip[2] - r.at[1]) / D;
    return [{preset: 'rest', t0: -1, anchor: r.at, yaw}, {preset: 'pick', t0: 0, anchor: r.at, yaw, point: r.tip, pose: {out, curl: 0, lean: 0, twist: 0, sway: 0}}]; };
  const place0 = o => {
    if (o.eyeAt || o.reach) {
      const arms = o.reach ?? [], E = o.eyeAt; show({arm: arms.length > 0, eyeOn: !!E});
      arms.forEach((r, k) => { const seq = reachSeq(r), ctx = {anchor: r.at, wl: r.wl ?? 0};
        if (k === 0) { const wv = water(seq, ctx, 5, o.tw); return wv; }
        const t2 = extraArms[k - 1] ??= K.tentacle('arm' + k); t2.mesh.visible = t2.suckers.visible = true; if (t2.wet) t2.wet.visible = false; t2.set(jointsAt(spec, seq, 5, ctx)); });
      extraArms.forEach((t2, k) => { if (k + 1 >= arms.length) t2.mesh.visible = t2.suckers.visible = false; });
      if (!arms.length) { K.setFoam([], null, o.tw); OC.clearSplashes(); }
      if (E) { const at = E.at, yy = E.y ?? hAt(at[0], at[1], o.tw) + KRAKEN.eye.rise * KRAKEN.eye.r * (E.scale ?? 1); let yaw = typeof E.face === 'number' ? E.face : 0, pitch = E.pitch ?? 0;
        if (Array.isArray(E.face)) { const dx = E.face[0] - at[0], dz = E.face[2] - at[1], dy = E.face[1] - yy; yaw = Math.atan2(dx, dz) / D; pitch = Math.atan2(dy, Math.hypot(dx, dz)) / D; }
        eyePlace(o.tw, at, yaw, {y: yy, pitch, scale: E.scale}); eye.set({open: E.open ?? 1, look: E.look ?? null}); if (!arms.length) { OC.clearSplashes(); K.setFoam([], null, o.tw); } }
      return {free: true, arms: arms.length, eye: !!E}; }
    return null; };
  const place = o => { const hide = extraArms.forEach(t2 => { t2.mesh.visible = t2.suckers.visible = false; }); void hide; if (o?.eyeAt || o?.reach) return place0(o);
    if (!o) { show({arm: false, eyeOn: false}); K.setFoam([], null, 0); OC.clearSplashes(); return null; }
    if (o.eye) { show({arm: false, eyeOn: true}); const E = KRAKEN.eye, at = o.eye === 'hero' ? heroAnchor() : o.eye === 'nb' ? nbAnchor() : open, face = o.yaw ?? (awayYaw + 180); eyePlace(o.tw, at, face); eye.set({open: o.open ?? 1, look: o.look ?? null}); OC.clearSplashes(); K.setFoam([], null, o.tw); return {eye: at}; }
    show(); const seq = seqs.motion(), ctx = motionCtx(); armAt(seq, o.tau, ctx); const wv = water(seq, ctx, o.tau, o.tw); return {anchor: ctx.anchor, crossings: wv.crossings}; };
  return {
    place, group: K.group, anchors: {hero: heroAnchor, nb: nbAnchor, open: () => open},   // group: the shot kit's 'kraken' subject (read only)
    views: viewIds, mast, solve: SOLVE, cams: () => Object.fromEntries(Object.entries(CAMS).map(([k, v]) => [k, {pick: v.pick && v.pick.k, generated: v.generated, measured: v.measured, list: v.list.map(c => ({k: c.k, pass: c.pass, m: c.m, heroHf: c.heroHf, pos: c.pos.map(x => +x.toFixed(1)), proj: c.projHf ?? c.projPeak}))}])), places: {open, heroAnchor: heroAnchor(), nbAnchor: nbAnchor(), mastTarget: mastTarget(), sideAway, nbSideCam}, spec: {L: spec.L, R0: spec.R0, n: spec.n, rigBones: spec.rigBones, tipR: radiusAt(spec, 1), suckers: tent.count, source: spec.source},
    async png(id, w, h) { const r = await stageView(id, w, h), V = {...VIEWS[id], cam: r.cam}; renderer.info.reset(); const t0 = performance.now(); draw(w, h, V.size, r.focus); const ms = performance.now() - t0, png = shot();
      const out = {id, png, ms, tris: renderer.info.render.triangles, look: frameStats(), water: r.water ?? null, hull: r.seq ? hullGate(r.exempt ?? null) : null, cam: {p: camera.position.toArray(), fov: camera.fov}, expo: EXPO.v, env: ENV.info ?? null};
      if (id === 'G') { const img = pixels(w, h), crew = satOf(img, mask(meshes(hero.crew.map(c => c.fig)), w, h), w, h), kr = satOf(img, mask(new Set([tent.mesh, tent.suckers]), w, h), w, h); out.sat = {crew, kraken: kr, pass: crew.sat != null && kr.sat != null && crew.sat > kr.sat}; }
      if (id === 'D') { const img = pixels(w, h), crew = satOf(img, mask(meshes(ships.flatMap(q => q.crew.map(c => c.fig))), w, h), w, h), kr = satOf(img, mask(new Set([tent.mesh, tent.suckers]), w, h), w, h);
        out.sat = {crew, kraken: kr, pass: crew.sat != null && kr.sat != null && crew.sat > kr.sat};
        // luma gate: the tentacle's mean luma vs the SKY behind it (pixels with no ship / kraken, above the horizon, inside the tentacle's columns)
        const KM = mask(new Set([tent.mesh, tent.suckers]), w, h), AM = mask(meshes([K.group, ...ships.map(q => q.group)]), w, h), fw = new T.Vector3(); camera.getWorldDirection(fw); fw.y = 0; fw.normalize();
        const hz = camera.position.clone().addScaledVector(fw, 8000).setY(0).project(camera), hzRow = Math.round((1 - hz.y) / 2 * h); let c0 = w, c1 = -1;
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (KM[((h - 1 - r) * w + c) * 4] > 127) { c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
        let n = 0, l = 0; for (let r = 0; r < Math.min(h, hzRow - 2); r++) for (let c = c0; c <= c1; c++) { if (AM[((h - 1 - r) * w + c) * 4] > 127) continue; const f = (r * w + c) * 4; n++; l += (.299 * img[f] + .587 * img[f + 1] + .114 * img[f + 2]) / 255; }
        const sky = n ? l / n : null; out.luma = {tentacle: kr.luma, sky: sky && +sky.toFixed(4), ratio: sky && kr.luma != null ? +(kr.luma / sky).toFixed(3) : null, skyPx: n, horizonRow: hzRow}; out.luma.pass = out.luma.ratio != null && out.luma.ratio <= .6; }
      if (V.cam) out.cov = maskStats();
      if (V.cam || id === 'G') out.sea = seaDark(w, h);
      return out; },
    // the 6 measured candidates of a shot ('D' | 'M' | 'E'), rendered shaded for review/sea/kraken-cams.png (M at the arm's peak t = 2.0)
    async cand(kind, k, w, h) { size(w, h); await useLight('dusk'); OC.setSwirl(null); const t = 6; st.t = t; show(); pickCam(kind); placeShips(t, {shadows: kind === 'D' || kind === 'G'}); const c = CAMS[kind].list[k]; if (!c) return null;
      const still = kind === 'D' || kind === 'G', seq = still ? seqs.still({anchor: c.anchor, yaw: c.yaw, preset: 'idle', pose: PD}) : seqs.motion(), ctx = {anchor: still ? c.anchor : nbAnchor()}, ta = still ? t : kind === 'M' ? 2.0 : 4.45;
      armAt(seq, ta, ctx); const wv = water(seq, ctx, ta, t); camera.aspect = w / h; useCam(c); placeShips(t, {shadows: kind === 'D' || kind === 'G'}); scene.updateMatrixWorld(true); OC.update(t, camera);
      const t0 = performance.now(); draw(w, h, 'medium', c.focus); const ms = performance.now() - t0, png = shot();
      return {kind, k: c.k, pick: CAMS[kind].pick === c, pass: c.pass, m: c.m, png, ms, crossings: wv.crossings, sea: seaDark(w, h)}; },
    motion: {fps: MO.fps, frames: MO.fps * MO.seconds, async png(n, w, h) { const t = n / MO.fps, tw = 6 + t; size(w, h); await useLight('dusk'); OC.setSwirl(null); st.t = tw; show();
        placeShips(tw); if (!moCam) { const c = pickCam('M'); placeShips(tw); camera.aspect = w / h; useCam(c); moCam = {p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov, focus: c.focus}; }
        const e = sm(n / (MO.fps * MO.seconds - 1)), fw = new T.Vector3(0, 0, -1).applyQuaternion(moCam.q); camera.position.copy(moCam.p).addScaledVector(fw, PUSH * e); camera.quaternion.copy(moCam.q); camera.fov = moCam.fov; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
        // the arm's own clock is t (0..6 s); the sea + ships run on tw; the motion's anchor follows the floating neighbour
        const seq = seqs.motion(), ctx = motionCtx(); armAt(seq, t, ctx);
        const wv = water(seq, ctx, t, tw), now = {length: wv.crossings}, ev = wv.ev;
        const wrapOn = t >= 2.5 && t < 6, hg = hullGate(wrapOn ? nb : null); placeShips(tw); OC.update(tw, camera);
        renderer.info.reset(); const t0 = performance.now(); draw(w, h, 'medium', moCam.focus); const png = shot(), ms = performance.now() - t0, sea = n % 10 === 0 ? seaDark(w, h) : null, cov = maskStats();
        return {png, ms, t, crossings: wv.crossings, foam: wv.foam, splashes: wv.splashes, entries: ev.filter(q => q.kind !== 'move').map(q => [q.kind, +q.t0.toFixed(2)]), covered: wv.covered, hull: hg, cov, sea, look: n % 30 === 0 ? frameStats() : null}; }},
  };
}
