// engine/fixtures/fleet/sea2.js — SEA-2 UNDERWATER + WHIRLPOOL review glue (opt-in: fleet fixture `?sea2`). Kit pieces: parts/underwater.js (UNDER2 preset + god rays),
// parts/whirlpool.js (WHIRL preset on the ocean funnel + swirl hooks), parts/kraken.js (tentacles, eye). Same look5 path as the fleet: its one HDRI env + one sun +
// one exposure (EXPO) + the look5 post (draw). Per shot only the sun's AZIMUTH turns (behind / beside the camera on hero shots; sky + env turn with it).
// window.__fleet.sea2 = {views, png(id, w, h), dive: {fps, frames, png(n, w, h)}, whirl: {fps, frames, png(n, w, h)}}
import {createKraken, radiusAt, fabrik} from '../../../parts/kraken.js';
import {WHIRL, whirlAt, orbit, ropeTaut, rimSpray, rimSplashes, openAt} from '../../../parts/whirlpool.js';
import {UNDER2, createGodRays, sunUnder} from '../../../parts/underwater.js';

export async function mountSea2(X) {
  const {T, scene, camera, OC, st, ships, hero, nb, hL, hd, W, placeShips, useLight, draw, size, shot, frameStats, renderer, base, EXPO, ENV, fleetP, ropeEnds, ropeHook} = X;
  const D = Math.PI / 180, V3 = a => new T.Vector3(...a), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
  const hAt = (x, z, t) => st.heightAt(x, z, t), C = fleetP.at ?? [0, 0];
  for (const sh of ships) { sh.at0 = sh.at.slice(); sh.yaw0 = sh.yaw; }
  const resetShips = () => { for (const sh of ships) { sh.at = sh.at0.slice(); sh.yaw = sh.yaw0; sh.ride = false; } };
  OC.setUnder2(UNDER2);   // only pixels under the surface change; above-water shots are untouched
  // ---- kit pieces in this scene
  const arm = await (await fetch(new URL('parts/kraken-arm.json', base))).json();
  const K = createKraken(T, {arm, patch: m => OC.patch(m)}), spec = K.spec; scene.add(K.group); K.foam.visible = false;
  const NT = 9, tents = Array.from({length: NT}, () => K.tentacle('arm')), eye = K.eye();
  const body = new T.Mesh(new T.SphereGeometry(1, 48, 32), OC.patch(new T.MeshStandardMaterial({color: '#2a141b', roughness: .55}))); body.scale.set(110, 70, 140); K.group.add(body);
  const ropeMat = OC.patch(new T.MeshStandardMaterial({color: fleetP.ropes?.color ?? '#8a7a5a', roughness: .9})), rope = new T.Group(); scene.add(rope);
  const sprayGeo = new T.BufferGeometry(); sprayGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(WHIRL.spray.n * 3), 3)); sprayGeo.setAttribute('alpha', new T.BufferAttribute(new Float32Array(WHIRL.spray.n), 1));
  const U = OC.uniforms, spray = new T.Points(sprayGeo, new T.ShaderMaterial({uniforms: {ocFoamCol: U.ocFoamCol, ocAmb: U.ocAmb, ocKeyCol: U.ocKeyCol}, transparent: true, depthWrite: false,
    vertexShader: 'attribute float alpha; varying float vA; void main() { vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(2600. / -mv.z, 1., 9.); }',
    fragmentShader: 'uniform vec3 ocFoamCol; uniform vec3 ocAmb; uniform vec3 ocKeyCol; varying float vA; void main() { vec2 c = gl_PointCoord - .5; float a = (1. - smoothstep(.1, .5, length(c))) * vA; gl_FragColor = vec4(ocFoamCol * (ocAmb + ocKeyCol * .35), a * .85);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
  spray.frustumCulled = false; scene.add(spray);
  const GR = createGodRays(T, renderer);
  const hideAll = () => { for (const q of tents) q.mesh.visible = q.suckers.visible = q.wet.visible = false; eye.group.visible = false; body.visible = false; rope.visible = false; spray.visible = false; };
  hideAll();
  // ---- helpers
  const aim = (pos, tgt, fov, up = [0, 1, 0]) => { camera.position.set(...pos); camera.fov = fov; camera.up.set(...up); camera.lookAt(...tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); };
  // the sun's azimuth for a shot: behind the camera (beside = degrees off the back axis); dirOf(az) = (sin az, ·, cos az)
  const sunAz = (pos, tgt, beside = 30) => { const fx = tgt[0] - pos[0], fz = tgt[2] - pos[2]; return (Math.atan2(-fx, -fz) / D + beside + 360) % 360; };
  const sideAway = (() => { const q = hero.group.worldToLocal(nb.group.position.clone()); return -(Math.sign(q.x) || 1); })();
  // a tentacle along a curve: control points → centripetal Catmull-Rom → joints at the rig's arc fractions (stretched uniformly onto the curve)
  function curveJoints(pts) { const cv = new T.CatmullRomCurve3(pts.map(V3), false, 'centripetal'); return spec.cum.map(c => cv.getPointAt(cl(c / spec.L)).toArray()); }
  // B2: a tentacle curled under a hull: from the murk (toward the body) up under the keel, along it, hooking round the bilge (hull frame → world)
  function underHull(sh, k) { const md = sh.md.dims, rr = radiusAt(spec, .8), side = k % 2 ? 1 : -1, L = md.overallL, Bw = md.overallB / 2, keel = -(sh.draft ?? md.draft ?? 6);
    const Lw = (x, y, z) => sh.group.localToWorld(new T.Vector3(x, y, z)).toArray(), kp = V3(Lw(0, keel - rr - 3, -L * .25)), dir = body.position.clone().sub(kp).normalize();
    const b0 = kp.clone().addScaledVector(dir, spec.L * .62).toArray(), b1 = kp.clone().addScaledVector(dir, spec.L * .3).add(new T.Vector3(0, -10, 0)).toArray();
    return curveJoints([b0, b1, kp.toArray(), Lw(side * Bw * .2, keel - rr - 2, L * .05), Lw(side * Bw * .75, keel - rr * .6, L * .22), Lw(side * (Bw + rr + 1.5), keel * .35, L * .27), Lw(side * (Bw + rr * .6 + 1), keel * .05 - 1, L * .3)]); }
  // ---- shared staging
  let ropeT = null, ropeRank = null;
  { const mid = ropeEnds.map((e, i) => ({i, r: Math.hypot((e.A.at0[0] + e.B.at0[0]) / 2 - C[0], (e.A.at0[1] + e.B.at0[1]) / 2 - C[1])})).sort((a, b) => a.r - b.r); ropeRank = new Array(ropeEnds.length); mid.forEach((m, k) => { ropeRank[m.i] = k; }); }
  ropeHook((j, e, t) => ropeT == null ? 0 : ropeTaut(WHIRL, ropeRank[j] ?? 0, ropeT));
  function whirlState(tw, t) { if (t == null) { OC.setFunnel(null); OC.setFunnelLook(null); OC.setSwirl(null); resetShips(); ropeT = null; spray.visible = false; return null; }
    const w = whirlAt(WHIRL, C, t); OC.setFunnel(w.funnel); OC.setFunnelLook(w.look); OC.setSwirl(w.swirl); ropeT = t;
    for (const sh of ships) { const o = orbit(WHIRL, C, {at: sh.at0, yaw: sh.yaw0}, t); sh.at = o.at; sh.yaw = o.yaw; sh.ride = WHIRL.rideMargin; sh.turn = o.turn; }
    for (const e of rimSplashes(WHIRL, C, t)) OC.splash(e.x, e.z, e.strength, e.t0 + (tw - t));
    const S = rimSpray(WHIRL, C, t, (x, z, tt) => hAt(x, z, tt + (tw - t))), P = sprayGeo.attributes.position.array, A = sprayGeo.attributes.alpha.array, n = S.alpha.length;
    P.set(S.pos.slice(0, n * 3)); A.fill(0); A.set(S.alpha); sprayGeo.setDrawRange(0, n); sprayGeo.attributes.position.needsUpdate = sprayGeo.attributes.alpha.needsUpdate = true; spray.visible = n > 0; return w; }
  // the B2 kraken under the fleet: the 9 hulls nearest the B2 view centre, each with a tentacle curled under it; the body a dark mass deep in the murk
  placeShips(6);   // the hull frames below are read from the floating fleet (t = 6), not the unplaced groups
  const zc = -hd.overallL * .05, out = (d, y, z = zc) => W(hero, sideAway * (hd.overallB / 2 + d), y, z), along = V3(W(hero, 0, 0, 1)).sub(V3(W(hero, 0, 0, 0))).normalize();
  const tang = V3(W(nb, 0, 0, 0)).sub(V3(W(hero, 0, 0, 0))).setY(0).normalize();   // toward the next hulls of the arm
  const B2 = (() => { const p = V3(out(26, -58)), tg = p.clone().addScaledVector(tang, 120).add(new T.Vector3(0, 62, 0)); return {pos: p.toArray(), tgt: tg.toArray(), fov: 72}; })();
  function stageKraken(t) { placeShips(t); body.position.copy(V3(B2.pos)).addScaledVector(tang, 210).add(new T.Vector3(0, -150, 0)); body.visible = true;
    const vc = V3(B2.pos).addScaledVector(tang, 140), list = [...ships].sort((a, b) => V3([a.at[0], 0, a.at[1]]).distanceTo(vc.clone().setY(0)) - V3([b.at[0], 0, b.at[1]]).distanceTo(vc.clone().setY(0))).slice(0, NT);
    list.forEach((sh, k) => { const q = tents[k]; q.set(underHull(sh, k)); q.mesh.visible = q.suckers.visible = true; q.wet.visible = false; }); return list.map(s => s.i); }
  // the rope over the hero's free rail into the water, a knot ~7 studs under; a tentacle tip picking at it (B3)
  function stageRope(t) { rope.clear(); const top = V3(W(hero, sideAway * (hd.B / 2), hL.deckY + 3, zc + 8)), mid = V3(W(hero, sideAway * (hd.overallB / 2 + 3.5), hL.deckY * .45, zc + 8.5));
    const wx = V3(W(hero, sideAway * (hd.overallB / 2 + 5), 0, zc + 9)); wx.y = hAt(wx.x, wx.z, t); const knot = wx.clone().add(new T.Vector3(0, -7, 0)), tail = knot.clone().add(new T.Vector3(.4, -3.5, .3));
    const cv = new T.CatmullRomCurve3([top, mid, wx, knot, tail], false, 'centripetal'); rope.add(new T.Mesh(new T.TubeGeometry(cv, 120, .32, 10), ropeMat));
    const kn = new T.Mesh(new T.TorusKnotGeometry(.75, .3, 80, 10, 2, 3), ropeMat); kn.position.copy(knot); kn.rotation.set(.4, .8, .2); rope.add(kn); rope.visible = true;
    const o = V3(out(70, -95)), m1 = V3(out(30, -40, zc + 20)), m2 = knot.clone().add(new T.Vector3(sideAway * 6, -6, 4)), J0 = curveJoints([o.toArray(), m1.toArray(), m2.toArray(), knot.clone().add(new T.Vector3(sideAway * 1.6, -.4, 1.2)).toArray()]);
    const q = tents[0]; q.set(fabrik(J0, spec.bones, knot.clone().add(new T.Vector3(sideAway * .9, .2, .6)).toArray(), 40)); q.mesh.visible = q.suckers.visible = true; return knot; }
  // ---- rendering: draw + god rays when the camera is under the surface (strength fades in over UNDER2.enter studs: no jump)
  function sunUV() { const s = sunUnder(OC.key.position.clone().normalize().toArray()); if (!s) return null; const vd = V3(s).transformDirection(camera.matrixWorldInverse);
    if (vd.z < -1e-3) { const q = camera.position.clone().addScaledVector(V3(s), 1000).project(camera); let x = q.x, y = q.y; const l = Math.hypot(x, y); if (l > 6) { x *= 6 / l; y *= 6 / l; } return [x / 2 + .5, y / 2 + .5]; }
    const l = Math.hypot(vd.x, vd.y) || 1; return [.5 + vd.x / l * 3, .5 + vd.y / l * 3]; }
  function render(w, h, tw, sz, focus) { scene.updateMatrixWorld(true); OC.update(tw, camera); renderer.info.reset(); const t0 = performance.now(); draw(w, h, sz, focus);
    const dc = hAt(camera.position.x, camera.position.z, tw) - camera.position.y, k = UNDER2.rays.k * sm(dc / UNDER2.enter), rays = k > 0 && !window.__noRays ? GR.apply(w, h, sunUV(), k) : false;
    return {ms: performance.now() - t0, tris: renderer.info.render.triangles, camDepth: +dc.toFixed(3), rays: +k.toFixed(3), raysOn: rays, png: shot()}; }
  // floating on the funnel (as rendered: the pose incl. the bob): max over the 15 footprint samples of sea − hull plane (> 0 = hull under the surface)
  function floatGate(tw) { let worst = -1e9, who = null; for (const sh of ships) { const p = sh.pose, y = sh.yawNow * D, fx = Math.sin(y), fz = Math.cos(y), px = fz, pz = -fx, L = sh.L / 2, B = sh.B / 2;
      for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const u = i / 2 * L, v = j * B, hw = hAt(sh.at[0] + fx * u + px * v, sh.at[1] + fz * u + pz * v, tw), d = hw - (p.y + u * Math.tan(p.pitch) + v * Math.tan(p.roll)); if (d > worst) { worst = d; who = sh.i; } } }
    return {under: +worst.toFixed(3), ship: who, pass: worst <= .5}; }
  const tilt = () => { const a = ships.map(sh => Math.hypot(sh.pose.pitch, sh.pose.roll) / D); return {max: +Math.max(...a).toFixed(2), mean: +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2)}; };
  // fleet sense: + = the spiral's θ grows from +x toward +z (consecutive hulls), as the whirlpool must turn
  const fleetSense = Math.sign(ships.slice(1).reduce((s, sh, i) => { const a = ships[i].at0, b = sh.at0; return s + ((a[0] - C[0]) * (b[1] - C[1]) - (a[1] - C[1]) * (b[0] - C[0])); }, 0));
  const turnOf = () => { let s = 0; for (const sh of ships) { const a0 = Math.atan2(sh.at0[1] - C[1], sh.at0[0] - C[0]), a1 = Math.atan2(sh.at[1] - C[1], sh.at[0] - C[0]); s += Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)); } return s / ships.length; };
  // ---- the dive (6 s, 60 fps): over the hero's free rail, down through the surface, under to the B2 framing (one sun azimuth for the clip)
  const zP = zc;
  const DK = [   // time, position, target, fov
    [0, W(hero, sideAway * (hd.B / 2 - 6), hL.deckY + 6.5, zP), out(46, -6, zP + 6), 50],
    [1.5, out(9, hL.deckY * .45 + 3, zP + 2), out(52, -12, zP + 14), 52],
    [2.55, out(20, 1.2, zP + 6), out(60, -14, zP + 26), 55],
    [3.25, out(25, -4, zP + 9), out(40, -6, zP + 60), 60],
    [6, B2.pos, B2.tgt, B2.fov]];
  const herm = (t, sel) => { let k = 0; while (k < DK.length - 2 && t > DK[k + 1][0]) k++; const [t0, t1] = [DK[k][0], DK[k + 1][0]], u = cl((t - t0) / (t1 - t0)), u2 = u * u, u3 = u2 * u;
    const P = i => sel(DK[cl(i, 0, DK.length - 1)]), tg = i => { const a = DK[cl(i - 1, 0, DK.length - 1)], b = DK[cl(i + 1, 0, DK.length - 1)]; return P(i + 1).map((_, j) => (sel(b)[j] - sel(a)[j]) / Math.max(1e-6, b[0] - a[0]) * (t1 - t0) * (i === 0 || i === DK.length - 1 ? 0 : 1)); };
    const p0 = P(k), p1 = P(k + 1), m0 = tg(k), m1 = tg(k + 1); return p0.map((_, j) => (2 * u3 - 3 * u2 + 1) * p0[j] + (u3 - 2 * u2 + u) * m0[j] + (-2 * u3 + 3 * u2) * p1[j] + (u3 - u2) * m1[j]); };
  const diveCam = t => ({pos: herm(t, k => k[1]), tgt: herm(t, k => k[2]), fov: herm(t, k => [k[3]])[0]});
  const diveAz = sunAz(DK[0][1], DK[0][2], 25);
  // ---- views
  const TW = 6;   // the sea clock of the stills
  const VIEWS = {
    // A: the surface seen from below (Snell window, TIR, ripples, the hero's hull bottom at the edge), ~9 studs under, looking up
    A_SURF: {async set(w, h) { const p = out(18, -9), tg = V3(out(4, 12, zc + 10)); await useLight('dusk', null, {az: sunAz(p, tg.toArray(), 70)}); placeShips(TW); stageKraken(TW); aim(p, tg.toArray(), 70); return {sz: 'medium', focus: 15}; }},
    // A: the waterline split frame (camera on the surface: hull above + below, meniscus), the hero beside, sun behind the camera
    A_SPLIT: {async set(w, h) { const p = V3(out(42, 0, zc + 4)); p.y = hAt(p.x, p.z, TW); const tg = V3(out(0, 0, zc)); tg.y = p.y; await useLight('dusk', null, {az: sunAz(p.toArray(), tg.toArray(), 25)}); placeShips(TW); stageKraken(TW);
      aim(p.toArray(), tg.toArray(), 62); return {sz: 'medium', focus: 42}; }},
    // B1: ECU the kraken eye opening underwater (iris glow carries the colour)
    B1: {async set(w, h) { const E = eye, r = 7.5, c = V3(out(36, -18, zc + 18)), p = c.clone().addScaledVector(tang, -r * 5.2).add(new T.Vector3(0, r * .4, 0)); E.group.position.copy(c); E.group.lookAt(p); E.group.updateMatrixWorld(true);
      E.set({open: .55}); E.group.visible = true; await useLight('dusk', null, {az: sunAz(p.toArray(), c.toArray(), 60)}); placeShips(TW); aim(p.toArray(), c.toArray(), 38); return {sz: 'mcu', focus: r * 5.2}; }},
    // B2: XW looking up: the hulls overhead, tentacles curled under many of them, the body a dark mass lost in the murk (the dive's last frame)
    B2: {async set(w, h) { await useLight('dusk', null, {az: diveAz}); const ids = stageKraken(TW); aim(B2.pos, B2.tgt, B2.fov); return {sz: 'medium', focus: 90, under: ids}; }},
    // B3: the rope into the water, a tentacle tip picking at its knot (ECU under the surface)
    B3: {async set(w, h) { placeShips(TW); const kn = stageRope(TW), p = kn.clone().addScaledVector(tang, -16).add(V3(out(0, 0)).sub(V3(out(-14, 0))).setY(0).normalize().multiplyScalar(4)).add(new T.Vector3(0, -2.5, 0));
      await useLight('dusk', null, {az: sunAz(p.toArray(), kn.toArray(), 70)}); aim(p.toArray(), kn.clone().add(new T.Vector3(0, 2.5, 0)).toArray(), 46); return {sz: 'mcu', focus: p.distanceTo(kn), extra: {knot: kn.toArray(), p: p.toArray(), tang: tang.toArray()}}; }},
    // F11 top-down at whirl t = 0 / 2 / 4 s; deck view of a tilted ship at t = 5
    ...Object.fromEntries([0, 2, 4].map(t => ['W' + t, {whirl: t, async set(w, h) { const p = [C[0], 1080, C[1] + 1], tg = [C[0], 0, C[1]]; await useLight('dusk', null, {az: 200}); aim(p, tg, 62, [0, 0, -1]); return {sz: null, focus: 1000}; }}])),
    WDECK: {whirl: 5, async set(w, h) { const sh = ships[hero.i + 2] ?? nb, p = V3(W(sh, -sideAway * (sh.md.dims.overallB / 2 + 10), sh.md.deckY + 14, sh.md.dims.overallL * .55)), tg = V3(W(sh, 0, sh.md.deckY * .4, -sh.md.dims.overallL * .1));
      await useLight('dusk', null, {az: sunAz(p.toArray(), tg.toArray(), 35)}); aim(p.toArray(), tg.toArray(), 55); return {sz: 'medium', focus: p.distanceTo(tg)}; }},
  };
  async function stageView(id, w, h) { size(w, h); hideAll(); OC.clearSplashes(); const V = VIEWS[id], tw = TW + (V.whirl ?? 0); st.t = tw;
    if (V.whirl != null) { whirlState(tw, V.whirl); } else whirlState(tw, null);
    placeShips(tw); const r = await V.set(w, h); if (V.whirl != null) { whirlState(tw, V.whirl); placeShips(tw, {lanterns: 'high', hullRefl: false, cheapRefl: true}); } else placeShips(tw); return {...r, tw, V}; }
  return {
    views: Object.keys(VIEWS), sideAway, fleetSense, whirl0: WHIRL,
    async png(id, w, h) { const r = await stageView(id, w, h), out2 = render(w, h, r.tw, r.sz, r.focus), look = frameStats(); const res = {id, ...out2, look, cam: {p: camera.position.toArray(), fwd: camera.getWorldDirection(new T.Vector3()).toArray().map(v => +v.toFixed(3)), fov: camera.fov}, expo: EXPO.v, env: ENV.info ?? null, sunAz: lightAz(), extra: r.extra};
      if (r.V.whirl != null) Object.assign(res, {float: floatGate(r.tw), tilt: tilt(), turn: +turnOf().toFixed(4), fleetSense, open: +openAt(WHIRL, r.V.whirl).toFixed(3)});
      return res; },
    dive: {fps: 60, frames: 360, async png(n, w, h) { const t = n / 60, tw = TW + t; size(w, h); hideAll(); OC.clearSplashes(); whirlState(tw, null); st.t = tw; await useLight('dusk', null, {az: diveAz});
        const c = diveCam(t); aim(c.pos, c.tgt, c.fov); stageKraken(tw); aim(c.pos, c.tgt, c.fov); placeShips(tw); const r = render(w, h, tw, 'medium', n < 150 ? 40 : 70);
        return {n, t, ...r, look: frameStats(), cam: {p: c.pos.map(v => +v.toFixed(2)), fov: +c.fov.toFixed(1)}}; }},
    whirl: {fps: 60, frames: 360, async png(n, w, h) { const t = n / 60, tw = TW + t; size(w, h); hideAll(); OC.clearSplashes(); st.t = tw; await useLight('dusk', null, {az: 200});
        aim([C[0], 1080, C[1] + 1], [C[0], 0, C[1]], 62, [0, 0, -1]); whirlState(tw, t); placeShips(tw, {lanterns: 'high', hullRefl: false, cheapRefl: true});
        const r = render(w, h, tw, null, 1000); return {n, t, ...r, look: n % 30 === 0 ? frameStats() : null, float: floatGate(tw), turn: +turnOf().toFixed(5), fleetSense, open: +openAt(WHIRL, t).toFixed(3)}; }},
  };
  function lightAz() { const k = OC.key.position; return +((Math.atan2(k.x, k.z) / D + 360) % 360).toFixed(1); }
}
