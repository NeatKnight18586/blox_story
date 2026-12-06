// parts/seawire.js — SEA-ROPE WIRE (opt-in; engine/episode.js loads it only when a spec carries one of these keys, existing behaviour unchanged).
// createSea(T, scene, renderer, OC, spec, {base}) → SEA {frame(t, shot), subjectAt(name, t), ropeAt(name, f, t), godRays, errors}. Every key is a pure function of t (seek-safe).
//   spec.tod    {light: 'dusk'|'night'|'morning', az}  + shot.tod {light, az}: the ocean light preset, per-shot sun AZIMUTH (sun beside / behind the lens); one preset, one sun
//   spec.fleet  {layout: 'spiralF1'|'spiralPetal'|…, n, heroShip, hero: {...}}  the seeded spiral fleet (parts/shipkit.js shipFleet): hulls float on the sea (floatPose + bob), 3-4 ropes
//               per ship (sag; taut by the whirlpool warning), one lantern per ship (ocean reflections). Hulls here are the procedural STAND-IN (hull, deck, 2 masts, sails);
//               the Poly Haven PBR ships live in the fleet fixture (farm cache) and are not loaded by the episode renderer.
//   spec.kraken {preset, at, t, yaw} | {arms: [{preset, at, t, yaw, seq}], eye: {at, open, look}}  tentacles (parts/kraken.js jointsAt) + the giant eye
//   spec.under  {…}  the SEA-2 underwater look (ocean setUnder2(UNDER2)); god rays object exposed as SEA.godRays (screen-space pass, farm post)
//   spec.whirl  {at, open: {t0, dur}, …WHIRL}  the funnel opening (ocean funnel + look + swirl), fleet ships orbit, inner ropes go taut (parts/whirlpool.js)
//   spec.clue   {az, spread, n, dist, el, I, px, wide: {t0, dur, n, spread}}  CLUE #1: n (3-5) faint warm lantern lights on the horizon inside the fog from frame 0; at wide.t0 more fade in (row 51 reveals the cluster wider). Stateless.
//   spec.knots  [{id, kind, state, at, rot, scale, t0, seed, open, visible, rope: {a, b, slack, twitch}}]  parts/knots.js, named knot_<id>
// Flight-rail subjects (SEA.subjectAt → {centre, H}; episode propAt falls back to it): 'ship:<i>' · 'hero' · 'kraken:<k>' · 'eye' · 'knot:<id>' · 'rope:<id>' · 'pot'.
import {FLEET, spiralLayout} from './fleet.js';
import {shipFleet, bobAt} from './shipkit.js';
import {floatPose, OCEAN} from './ocean.js';
import {createKnot, ropeLine, ropeAt as lineAt, knotCentre} from './knots.js';

const D = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const dirOf = (az, el = 20) => [Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(az * D) * Math.cos(el * D)];
export const FLEET_DIMS = [{L: 101.4, B: 26}, {L: 96, B: 24}, {L: 88, B: 22}];   // stand-in hull sizes (deck ≈ 78 × 1.3 studs, as the farm ships)

export async function createSea(T, scene, renderer, OC, spec, {base} = {}) {
  const PATCH = m => OC ? OC.patch(m) : m, SEA = {errors: [], subjects: {}, ropes: {}, godRays: null}, st = OC?.state, lights = [], frames = [];
  // ---- tod: ocean light + per-shot azimuth -------------------------------------------------------------------------------------------------------------------
  let lightKey = null;
  const applyLight = shot => { const tod = {...(spec.tod ?? {}), ...(shot?.tod ?? {})}; if (!spec.tod && !shot?.tod) return; const name = tod.light ?? spec.ocean?.light ?? 'dusk', az = tod.az, key = name + '@' + (az ?? '');
    if (key === lightKey) return; lightKey = key; const L = OCEAN.lights[name]; if (!L) { SEA.errors.push('tod: unknown light ' + name); return; }
    OC?.setLight(az != null ? {...L, base: name, key: {...L.key, az}} : name); };   // setLight is sync until an HDRI is fetched (not used here)
  frames.push((t, shot) => applyLight(shot));
  // ---- under ---------------------------------------------------------------------------------------------------------------------------------------------------
  if (spec.under) { const {UNDER2, createGodRays} = await import('./underwater.js'); OC.setUnder2({...UNDER2, ...(typeof spec.under === 'object' ? spec.under : {})}); SEA.godRays = createGodRays(T, renderer); }
  // ---- whirl ---------------------------------------------------------------------------------------------------------------------------------------------------
  let WH = null, wlib = null; if (spec.whirl) { wlib = await import('./whirlpool.js'); WH = {...wlib.WHIRL, ...spec.whirl, open: {...wlib.WHIRL.open, ...(spec.whirl.open ?? {})}}; }
  const wAt = spec.whirl?.at ?? [0, 0];
  // ---- fleet ---------------------------------------------------------------------------------------------------------------------------------------------------
  let ships = [], ropeMesh = null, ropeEnds = [], FL = null;
  if (spec.fleet) {
    const F = spec.fleet, P = {...FLEET[F.layout ?? 'spiralPetal'], ...(F.params ?? {}), ...(F.n ? {n: F.n} : {})}; if (F.layout === 'spiralF1') { const r = spiralLayout(P); FL = {ships: r.ships, ropes: r.ropes, dims: r.ships.map(() => ({L: P.L, B: P.B}))}; } else FL = shipFleet(P, FLEET_DIMS);   // spiralF1 = the picture-lock F1 tight log spiral (hull-local ropes); default = the petal town
    if (!FL.ships.every(q => q.at.every(Number.isFinite) && Number.isFinite(q.yaw))) throw Error(`seawire: fleet layout "${F.layout}" gave non-finite ship positions (use spiralF1 | spiralPetal | spiralTown | spiralShips)`);
    const hullMat = PATCH(new T.MeshStandardMaterial({color: '#4a3524', roughness: .88})), deckMat = PATCH(new T.MeshStandardMaterial({color: '#7a5d3e', roughness: .9})), mastMat = PATCH(new T.MeshStandardMaterial({color: '#3b2c22', roughness: .85})),
      lanMat = PATCH(new T.MeshBasicMaterial({color: '#ffd08a'})), sailMats = ['#e8e1cf', '#d6c9ac', '#b9c4cf', '#d9b9a3'].map(c => PATCH(new T.MeshStandardMaterial({color: c, roughness: .95, side: T.DoubleSide})));
    const hullGeo = (L, B) => { const s = new T.Shape(); s.moveTo(-B / 2, -L / 2); s.lineTo(B / 2, -L / 2); s.bezierCurveTo(B / 2, L * .15, B * .28, L * .36, 0, L / 2); s.bezierCurveTo(-B * .28, L * .36, -B / 2, L * .15, -B / 2, -L / 2);
      const g = new T.ExtrudeGeometry(s, {depth: 5.2, bevelEnabled: true, bevelSize: .5, bevelThickness: .4, bevelSegments: 2, curveSegments: 14}); g.rotateX(-Math.PI / 2); g.translate(0, -3.2, 0); g.rotateY(Math.PI); return g; };   // after the rotations: length along +z (bow +z), y up, waterline y = 0
    ships = FL.ships.map((s, i) => { const dm = FL.dims[i] ?? FLEET_DIMS[0], g = new T.Group(), outer = new T.Group(), L = dm.L, B = dm.B; g.scale.setScalar(L / 101.4 * (L < 60 ? 1 : 1)); outer.add(g);
      const hull = new T.Mesh(hullGeo(101.4, B * 101.4 / L), hullMat); hull.castShadow = hull.receiveShadow = true; g.add(hull);
      const deck = new T.Mesh(new T.PlaneGeometry(B * .9 * 101.4 / L, 101.4 * .9), deckMat); deck.rotation.x = -Math.PI / 2; deck.position.y = 2.1; g.add(deck);
      const nm = 1 + (i % 2), sm = sailMats[i % sailMats.length];
      for (let m = 0; m < nm; m++) { const z = (m - (nm - 1) / 2) * L * .3 + L * .06, mast = new T.Mesh(new T.CylinderGeometry(.45, .6, 42, 8), mastMat); mast.position.set(0, 23, z); g.add(mast);
        const sail = new T.Mesh(new T.PlaneGeometry(B * 1.05 * 101.4 / L, 24, 6, 6), sm); sail.position.set(0, 27, z + .8); const pos = sail.geometry.attributes.position; for (let k = 0; k < pos.count; k++) pos.setZ(k, 2.2 * Math.sin(Math.PI * (pos.getX(k) / (B * 1.05 * 101.4 / L) + .5)) * Math.sin(Math.PI * (pos.getY(k) / 24 + .5))); sail.geometry.computeVertexNormals(); g.add(sail); }
      const lan = new T.Mesh(new T.SphereGeometry(.6, 10, 8), lanMat); lan.position.set(0, 6.4, -L * .42); g.add(lan); const pole = new T.Mesh(new T.CylinderGeometry(.12, .12, 4.4, 6), mastMat); pole.position.set(0, 4.2, -L * .42); g.add(pole);
      outer.position.set(s.at[0], 0, s.at[1]); if (!F.noMesh) scene.add(outer); outer.userData.live = true;
      return {i, at: s.at.slice(), at0: s.at.slice(), yaw: s.yaw, yaw0: s.yaw, L, B, group: outer, lanternBox: lan, speed: 0, draft: 3.2, free: 2.2, deckY: 2.1}; });
    SEA.ships = ships;
    const SEG = 8, th = P.ropes?.thick ?? .45, ropeMat = PATCH(new T.MeshStandardMaterial({color: '#7a6446', roughness: .95}));
    ropeMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), ropeMat, FL.ropes.length * SEG); ropeMesh.frustumCulled = false; ropeMesh.userData.live = true; if (!F.noRopes) scene.add(ropeMesh);
    ropeEnds = FL.ropes.map(r => ({A: ships[r.a], B: ships[r.b], la: new T.Vector3(r.from[1], r.from[2] + 1.4 + 1, r.from[0]), lb: new T.Vector3(r.to[1], r.to[2] + 1.4 + 1, r.to[0]), r}));   // hull-local (u fwd, v port, w up) → group-local (x = v, y, z = u)
    const rank = FL.ships.map((s, i) => i).sort((a, b) => Math.hypot(ships[a].at0[0] - wAt[0], ships[a].at0[1] - wAt[1]) - Math.hypot(ships[b].at0[0] - wAt[0], ships[b].at0[1] - wAt[1])), rk = []; rank.forEach((s, k) => { rk[s] = k; });
    const shipAt = (sh, t) => { const o = WH ? wlib.orbit(WH, wAt, {at: sh.at0, yaw: sh.yaw0}, t) : {at: sh.at0, yaw: sh.yaw0}, q = {...sh, at: o.at, yaw: o.yaw, ride: WH ? WH.rideMargin : undefined}, p = floatPose(st, q, t); return {at: o.at, yaw: o.yaw, y: p.y}; },   // pure in t (flight rail / subjects)
      worldOf = (sh, t, [x, y, z]) => { const a = shipAt(sh, t), c = Math.cos(a.yaw * D), sn = Math.sin(a.yaw * D); return [a.at[0] + sn * z + c * x, a.y + y, a.at[1] + c * z - sn * x]; };
    SEA.shipAt = shipAt;
    const _m = new T.Matrix4(), _q = new T.Quaternion(), _z = new T.Vector3(0, 0, 1), _s = new T.Vector3(), E = new T.Euler(0, 0, 0, 'YXZ'), RP = [];
    SEA.ropePts = RP;
    frames.push(t => {
      for (const sh of ships) { if (WH) { const o = wlib.orbit(WH, wAt, {at: sh.at0, yaw: sh.yaw0}, t); sh.at = o.at; sh.yaw = o.yaw; sh.ride = WH.rideMargin; } else { sh.at = sh.at0.slice(); sh.yaw = sh.yaw0; }
        const p = floatPose(st, sh, t), b = bobAt(sh.i, t); sh.pose = {y: p.y + b.heave, pitch: p.pitch + b.pitch, roll: p.roll + b.roll}; sh.yawNow = sh.yaw;
        sh.group.position.set(sh.at[0], sh.pose.y, sh.at[1]); E.set(-sh.pose.pitch, sh.yaw * D, sh.pose.roll, 'YXZ'); sh.group.rotation.copy(E); }
      scene.updateMatrixWorld(true);
      const lan = ships.map(sh => ({p: sh.lanternBox.getWorldPosition(new T.Vector3()).toArray(), color: '#ffb766', I: 1.1})); if (!F.noLan) OC.setLanterns(lan); if (!F.noShips) OC.setShips(ships);
      let k = 0; RP.length = 0; ropeEnds.forEach((e, j) => { const tk = WH ? wlib.ropeTaut(WH, rk[e.A.i] ?? 0, t) : 0, a = e.A.group.localToWorld(e.la.clone()), b = e.B.group.localToWorld(e.lb.clone()), len = a.distanceTo(b), sag = (P.ropes?.sag ?? 1.2 + .035 * len) * (1 - tk); let prev = a;
        e.pts = [a]; for (let s = 1; s <= SEG; s++) { const f = s / SEG, p = a.clone().lerp(b, f); p.y -= sag * 4 * f * (1 - f); e.pts.push(p); const d = p.clone().sub(prev), l = d.length(); RP.push(p);
          _q.setFromUnitVectors(_z, d.normalize()); _m.compose(prev.clone().add(p).multiplyScalar(.5), _q, _s.set(th, th, l + th * .4)); ropeMesh.setMatrixAt(k++, _m); prev = p; } });
      ropeMesh.instanceMatrix.needsUpdate = true; });
    SEA.subjects['hero'] = t => { const sh = ships[F.heroShip ?? P.heroShip ?? 0]; return sh ? {centre: worldOf(sh, t, [0, 6, 0]), H: 14} : null; };
    SEA.shipSubject = (i, t) => { const sh = ships[i]; return sh ? {centre: worldOf(sh, t, [0, 8, 0]), H: 20} : null; };
    SEA.ropeAt = (n, f, t) => { const m = /^(?:rope:)?(\d+)$/.exec(n), e = m && ropeEnds[+m[1]]; if (!e) return null; const a = worldOf(e.A, t, e.la.toArray()), b = worldOf(e.B, t, e.lb.toArray()), len = Math.hypot(b[0] - a[0], b[2] - a[2]), at = g => [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g - (1.2 + .035 * len) * 4 * g * (1 - g), a[2] + (b[2] - a[2]) * g], p = at(clamp(f)), q = at(clamp(f + .02)), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1; return {p, dir: d.map(v => v / l)}; };
  }
  // ---- whirl funnel / look -----------------------------------------------------------------------------------------------------------------------------------
  if (WH) frames.push(t => { const w = wlib.whirlAt(WH, wAt, t); OC.setFunnel(w.open > 0 ? w.funnel : null); OC.setFunnelLook(w.look); OC.setSwirl(w.swirl); });
  // ---- kraken ----------------------------------------------------------------------------------------------------------------------------------------------------
  if (spec.kraken) {
    const kr = await import('./kraken.js'), arm = await (await fetch(new URL('parts/kraken-arm.json', base))).json(), K = kr.createKraken(T, {arm, patch: m => PATCH(m)}); scene.add(K.group); K.group.userData.live = true; K.foam.visible = false;
    const KS = spec.kraken, arms = (KS.arms ?? [KS]).filter(a => a.preset || a.seq), tents = arms.map(a => ({a, mesh: K.tentacle('arm'), seq: a.seq ?? [{preset: 'rest', t0: -1e9}, {preset: a.preset, t0: a.t ?? 0, dur: a.dur}]}));
    const eye = KS.eye ? K.eye() : null; if (eye) { eye.group.position.set(KS.eye.at[0], KS.eye.at[1] ?? 0, KS.eye.at[2] ?? KS.eye.at[1]); if (KS.eye.at.length === 2) eye.group.position.set(KS.eye.at[0], 0, KS.eye.at[1]); eye.group.rotation.y = (KS.eye.yaw ?? 0) * D; K.group.add(eye.group); }
    SEA.kraken = {K, tents, eye};
    frames.push(t => { tents.forEach((q, k) => { const a = q.a, J = kr.jointsAt(K.spec, q.seq, t, {anchor: a.at, yaw: a.yaw ?? 0, wl: 0}); q.mesh.set(J); });
      if (eye) { const ks = KS.eye.keys ?? [{t0: 0, open: KS.eye.open ?? 1, look: KS.eye.look ?? null}], S = kr.eyeState(ks, KS.eye.blinks ?? [], t); eye.set(S); } });
    for (let k = 0; k < tents.length; k++) SEA.subjects['kraken:' + k] = t => { const q = tents[k], J = kr.jointsAt(K.spec, q.seq, t, {anchor: q.a.at, yaw: q.a.yaw ?? 0, wl: 0}); return {centre: J[J.length - 1].slice(), H: 6}; };
    if (eye) SEA.subjects['eye'] = () => ({centre: eye.group.getWorldPosition(new T.Vector3()).toArray(), H: 15});
  }
  // ---- clue #1: faint warm lights on the horizon (follow the camera = at infinity, inside the fog) ----------------------------------------------------------------
  if (spec.clue) {
    const Cq = {az: 20, spread: 10, n: 4, dist: 1800, el: -.02, elSpread: .22, I: .9, px: .011, ...spec.clue}, W = Cq.wide ? {t0: 9e9, dur: 1.2, n: 41, spread: 60, ...Cq.wide} : null, N = Cq.n + (W?.n ?? 0), hs = i => { const v = Math.sin((i + 1) * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    const L = []; for (let i = 0; i < N; i++) { const wide = i >= Cq.n, sp = wide ? W.spread : Cq.spread, az = Cq.az + (hs(i) - .5) * sp, el = Cq.el + (hs(i + 50) - .5) * Cq.elSpread, t0 = wide ? W.t0 + (i - Cq.n) / Math.max(1, W.n - 1) * W.dur : -1e9; L.push({az, el, t0, tw: hs(i + 9) * 6.28, I: wide ? .8 : 1}); }
    const geo = new T.BufferGeometry(), pos = new Float32Array(N * 3), alpha = new Float32Array(N); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('alpha', new T.BufferAttribute(alpha, 1));
    const mat = new T.ShaderMaterial({uniforms: {px: {value: 6}}, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, fog: false,
      vertexShader: 'attribute float alpha; varying float vA; uniform float px; void main() { vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = px; }',
      fragmentShader: 'varying float vA; void main() { vec2 c = gl_PointCoord - .5; float d = length(c) * 2.; float a = vA * (exp(-d * d * 5.) * .8 + .25 * (1. - smoothstep(0., 1., d))); gl_FragColor = vec4(vec3(1., .5, .16) * a * 1.15, a); }'});
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 4; pts.userData.live = true; scene.add(pts);
    pts.matrixAutoUpdate = false; pts.matrixWorldAutoUpdate = false;   // placed in onBeforeRender, before three computes modelViewMatrix: the lights sit at infinity round the render camera
    pts.onBeforeRender = (r, s, cam) => { const k = Math.min(Cq.dist, cam.far * .85); pts.matrixWorld.makeScale(k, k, k).setPosition(cam.position.x, cam.position.y, cam.position.z); mat.uniforms.px.value = Math.max(3, r.getSize(new T.Vector2()).y * Cq.px); };
    SEA.clue = {pts, L, visibleAt: t => L.filter(q => t >= q.t0).length};
    frames.push(t => { L.forEach((q, i) => { const a = 1, c = Math.cos(q.el * D); pos[i * 3] = Math.sin(q.az * D) * c * a; pos[i * 3 + 1] = Math.sin(q.el * D) * a; pos[i * 3 + 2] = Math.cos(q.az * D) * c * a;
      const f = clamp((t - q.t0) / .5), tw = .82 + .18 * Math.sin(t * 2.1 + q.tw); alpha[i] = f * f * (3 - 2 * f) * tw * Cq.I * q.I; }); geo.attributes.position.needsUpdate = true; geo.attributes.alpha.needsUpdate = true; });
  }
  // ---- knots ---------------------------------------------------------------------------------------------------------------------------------------------------
  const knots = (spec.knots ?? []).map(k => { const g = createKnot(T, k.rope ? {...k.rope, rope: true, r: k.r ?? k.rope.r} : k, {patch: PATCH}), root = new T.Group(); root.name = 'knot_' + k.id; root.add(g); root.position.set(...(k.at ?? [0, 0, 0])); root.rotation.set(...(k.rot ?? [0, 0, 0]).map(v => v * D)); root.scale.setScalar(k.scale ?? 1); root.userData.live = true; scene.add(root);
    SEA.subjects['knot:' + k.id] = t => ({centre: root.localToWorld(new T.Vector3(0, 0, 0)).toArray(), H: 2.2 * (k.scale ?? 1)});
    if (k.rope) SEA.ropes[k.id] = {spec: k.rope, root}; return {k, g, root}; });
  if (knots.length) { frames.push(t => { for (const {k, g, root} of knots) { root.visible = k.visible ? k.visible.reduce((v, [t0, on]) => t >= t0 ? on : v, false) : true; g.userData.setT(t - (k.tOffset ?? 0)); } });
    const prev = SEA.ropeAt; SEA.ropeAt = (n, f, t) => { const R = SEA.ropes[n.replace(/^rope:/, '')]; if (R) { const p = lineAt(R.spec, t, f), q = lineAt(R.spec, t, Math.min(1, f + .02)); return {p: R.root.localToWorld(new T.Vector3(...p)).toArray(), dir: R.root.localToWorld(new T.Vector3(...q)).sub(R.root.localToWorld(new T.Vector3(...p))).normalize().toArray()}; } return prev ? prev(n, f, t) : null; }; }
  SEA.frame = (t, shot) => { for (const f of frames) f(t, shot); };
  SEA.subjectAt = (n, t) => { const m = /^ship:(\d+)$/.exec(n); if (m && SEA.shipSubject) return SEA.shipSubject(+m[1], t); return SEA.subjects[n]?.(t) ?? null; };
  if (!OC && (spec.tod || spec.fleet || spec.kraken || spec.under || spec.whirl)) SEA.errors.push('seawire: tod / fleet / kraken / under / whirl need spec.ocean');
  SEA.has = !!(frames.length);
  void ropeLine; void knotCentre;
  return SEA;
}
