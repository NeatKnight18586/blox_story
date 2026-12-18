// parts/seawire.js — SEA-ROPE WIRE (opt-in; engine/episode.js loads it only when a spec carries one of these keys, existing behaviour unchanged).
// REUSE, not re-creation (owner review): spec.fleet / kraken / under / whirl / tod mount engine/fixtures/fleet/world.js (mountFleet) — the SAME code and data as the review fixture:
// Poly Haven CC0 ships (farm cache) + LOD, look5 post, tod.json HDRI + the one sun, the approved kraken skin (parts/kraken.js), SEA-2 underwater + the GodRaysShader pass, the whirlpool.
// mountWorld(T, renderer, spec, base) → {OC, FX, core, tod}: episode.js uses FX.core.OC as its ocean (no second ocean).
//   spec.tod     'dusk' | 'night' | 'morning' | 'use' (tod.json preset; the fixture's ?tod=)        spec.kraken {} mounts parts/kraken.js        spec.under {} / spec.whirl {} mount SEA-2
//   spec.fleet / kraken / under / whirl  {view: 'H4'|'D5'|'F1'|'D1'|'B2'|'F11'| any fixture id} or {views: [{t0, view|clip, n0?}]}  clip: flight | life | motion | dive | whirl (frame = n0 + t·fps)
//   view {cam: {p, t, fov, light, az, size, focus}} = a free camera in the same world (knots / clue / spec.deck props sit in that scene)
//   spec.deck   [{prop: soupPot|gangplank|hammock|babyNet|washingLine|blindfold, p, at: [x, z], dy, ry, bridge: z, crew: k}] props on the REAL hero deck (hull frame), CC0 wood / canvas / iron like the ships
//   Frames of those keys are drawn by the fixture's own functions (render / png) through window.__episode.renderFrameSea(n, w, h) (async: the fixture stages candidates + light first).
//   spec.clue   {az, spread, n, dist, el, I, px, wide: {t0, dur, n, spread}}  CLUE #1: n (3-5) faint warm lantern lights on the horizon inside the fog from frame 0; at wide.t0 more fade in (row 51). Stateless.
//   spec.knots  [{id, kind, state, at, rot, scale, t0, seed, open, visible, rope: {a, b, slack, twitch}}]  parts/knots.js, named knot_<id>
// Flight-rail subjects (SEA.subjectAt → {centre, H}; episode propAt falls back to it): 'ship:<i>' · 'hero' · 'knot:<id>' · 'rope:<id>' · 'pot'.
import {createKnot, ropeLine, ropeAt as lineAt, knotCentre} from './knots.js';

const D = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const VIEW_ALIAS = {H4: 'HERO34', D5: 'DECK', F1: 'F1_dusk', D1: 'D', F11: 'W4', F11b: 'W2', F3: 'F1_dusk', R8: 'ROPE', E1: 'E'};   // REEL (opt-in names): F3 / R8 / E1 = the owner's frame names (M1 = the kraken motion clip) (engine/seapresets.js)   // the owner's frame names → fixture ids (HERO34 cand 3 = H4, DECK3 cand 4 = D5, kraken view D, SEA-2 whirl t = 4)
export const needsFleet = spec => !!(spec.fleet || spec.kraken || spec.under || spec.whirl || spec.tod);

// the fixture page, in the episode's own renderer / scene / camera
export async function mountWorld(T, renderer, spec, base) {
  const {mountFleet} = await import('../engine/fixtures/fleet/world.js'), QS = new URLSearchParams();
  if (spec.kraken) QS.set('kraken', ''); if (spec.under || spec.whirl) QS.set('sea2', ''); if (spec.tod) QS.set('tod', typeof spec.tod === 'string' ? spec.tod : spec.tod.preset ?? 'use');
  const FX = await mountFleet({QS, renderer, ...(spec.fleet?.dock ? {dock: spec.fleet.dock} : {})});   // opt-in spec.fleet.dock {gap, lockDeck}: the sister's ship docks beside the hero's (engine/fixtures/fleet/world.js DOCK)
  return {OC: FX.core.OC, FX, core: FX.core, QS};
}

export async function createSea(T, scene, renderer, OC, spec, {base, world = null} = {}) {
  const PATCH = m => OC ? OC.patch(m) : m, SEA = {errors: [], subjects: {}, ropes: {}, godRays: null, FX: world?.FX ?? null}, frames = [];
  const FX = SEA.FX;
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
  // ---- fixture views / clips (the match-gate path) ---------------------------------------------------------------------------------------------------------------
  const entries = []; for (const k of ['fleet', 'kraken', 'under', 'whirl']) { const o = spec[k]; if (!o || typeof o !== 'object') continue; if (o.view || o.cam) entries.push({t0: 0, view: o.view, cam: o.cam}); for (const v of o.views ?? []) entries.push({t0: 0, ...v}); }
  entries.sort((a, b) => a.t0 - b.t0);
  SEA.viewAt = t => { if (SEA.viewOverride) return SEA.viewOverride;   // opt-in (scripts): one view for every frame (previs variants: a fresh {t0, cam: {shot}} per variant)
    if (SEA.flightCam) { const c = SEA.flightCam(t); if (c?.clip) return {t0: c.t0, clip: c.clip, n0: c.n0 ?? 0}; if (c) return {flight: true, t, cam: c}; } return entries.findLast(e => t >= e.t0) ?? null; };
  const resolve = id => { id = VIEW_ALIAS[id] ?? id; const ix = FX.shots.findIndex(s => s.id === id); if (ix >= 0) return ['fleet', ix]; if (FX.kraken?.views?.includes(id)) return ['kraken', id]; if (FX.sea2?.views?.includes(id)) return ['sea2', id]; return null; };
  // a flight frame: the chained camera (pure in t) → clearance push → sun azimuth + light of the flight → the shared draw. e.flight → {cam: {p, t, fov, light, az}}
  const flightEntry = t => { const c = SEA.flightCam(t), L = SEA.flightLight(t), C = FX.core; C.placeShips(t, {shadows: false}); const fx = SEA.fixClear(c.p, t, !!SEA.flightList.find(f => f.id === c.id)?.under); SEA.lastClear = {clear: +fx.clear.toFixed(2), moved: +fx.moved.toFixed(2), row: c.row, flight: c.id};
    return {cam: {p: fx.p, t: c.t, fov: c.fov, light: L.light, fog: L.fog, az: SEA.sunAz(t), size: null}}; };
  SEA.flightFrame = flightEntry;
  // CAST-3 cam.gate (opt-in): {subjects: [slot k...], rule: 'principal' | 'wide', n: 4, face: true}. Up to n candidate cameras (free sight line + 2 studs clear, nearest to the asked yaw / el / dist first) are each MEASURED
  // (silhouette share, unoccluded share by rays through the silhouette pixels, clearance); the best by parts/seagate.js pickBest is kept and every number is REPORTED in SEA.gates[cam.id] (the join's visibility gate).
  // CAST-4 gate.each (opt-in): every subject is also measured ON ITS OWN (m.each: the other subjects then count as occluders = nobody covers anyone; seagate.verdict checks each)
  SEA.gates = {};
  SEA.gatePick = async (e, t, w, h) => { const G = await import('./seagate.js'), C = FX.core, c = e.cam, g = c.gate, ks = g.subjects ?? [c.k ?? 0], rule = g.rule === 'wide' ? G.WIDE_RULE : G.RULE;
    G.ctx.camera = C.camera; C.placeShips(t, {shadows: false}); const cr = C.hero.crew[c.k ?? 0], roots = ks.map(k => C.hero.crew[k]?.fig).filter(Boolean), mine = o => { for (let p = o; p; p = p.parent) if (roots.includes(p)) return true; return false; };
    const head = [cr.x, cr.y + (c.up ?? 4.6), cr.z], el0 = c.el ?? 18, d0 = c.dist ?? 20, base = {yaw: c.yaw ?? 180, el: el0, dist: d0}, ctx = {renderer, scene: C.scene, camera: C.camera, group: C.hero.group};
    const Gw = () => new T.Vector3(...C.W(C.hero, ...head)), at = (y, e_, d) => new T.Vector3(...C.W(C.hero, head[0] + Math.sin(y * D) * Math.cos(e_ * D) * d, head[1] + Math.sin(e_ * D) * d, head[2] + Math.cos(y * D) * Math.cos(e_ * D) * d));
    const face = y => { if (g.face !== false) for (const r of roots) r.rotation.y = (y + (c.turn ?? 0)) * D; C.hero.group.updateMatrixWorld(true); };
    const quickOk = (y, e_, d) => { face(y); const P = at(y, e_, d); return G.sightFree(T, C.hero.group, Gw(), P, mine) && G.clearance(T, C.hero.group, P, mine, rule.clear) >= rule.clear; };
    const cands = G.candidates(base, {quickOk, n: g.n ?? 4, ...(g.offs ? {offs: g.offs} : {}), ...(g.dEls ? {dEls: g.dEls} : {}), ...(g.scales ? {scales: g.scales} : {})}), tried = [];   // CAST-4 opt-in g.offs / dEls / scales: a front-only search (a side-on view lines the group up behind each other)
    for (const k of cands) { face(k.yaw); const P = at(k.yaw, k.el, k.dist), tg = Gw(); C.aim(P.toArray(), tg.toArray(), c.fov ?? 40); C.placeShips(t, {shadows: false}); C.aim(at(k.yaw, k.el, k.dist).toArray(), Gw().toArray(), c.fov ?? 40);
      C.scene.updateMatrixWorld(true); const m = G.measureView(T, ctx, roots, w, h); if (g.group) { m.groupMode = true; Object.assign(m, G.measureGroup(T, ctx, Object.fromEntries(ks.map(k => [C.hero.crew[k]?.id ?? 'k' + k, [C.hero.crew[k]?.fig].filter(Boolean)])), w, h)); } else if (g.each) m.each = ks.map(k => ({id: C.hero.crew[k]?.id ?? 'k' + k, ...G.measureView(T, ctx, [C.hero.crew[k]?.fig].filter(Boolean), w, h)}));  /* g.group (opt-in): the GROUP VISIBILITY RULE (face / body / edge cut / depth per actor) */ m.clear = +Math.min(99, G.clearance(T, C.hero.group, C.camera.position.clone(), mine, rule.clear + 1)).toFixed(2); tried.push({...k, m}); }
    const best = G.pickBest(tried, rule), rep = {id: c.id ?? null, rule: g.rule ?? 'principal', required: rule, tried: tried.map(({yaw, el, dist, off, scale, m}) => ({yaw, el, dist: +dist.toFixed(2), off, scale, ...m, pass: G.verdict(m, rule).pass})),
      chosen: best ? {yaw: best.yaw, el: best.el, dist: +best.dist.toFixed(2), ...best.m} : null, pass: !!best?.v.pass, fails: best ? best.v.fails : ['no candidate camera with a free sight line and 2 studs of clearance']};
    SEA.gates[c.id ?? ('k' + (c.k ?? 0))] = rep; if (!best) { e.cam = {...c, gate: null, _gated: true}; return rep; }
    face(best.yaw); const res = {...c, yaw: best.yaw, el: best.el, dist: best.dist, clear: false, gate: null, _gated: true}; e.cam = res; return rep; };
  SEA.drawView = async (e, t, w, h) => {
    if (e.cam?.gate && !e.cam._gated) await SEA.gatePick(e, t, w, h);
    if (e.cam?.shot && !e.cam._shot) await (await import('./seashot.js')).shotPick(T, SEA, FX, renderer, e, t, w, h);   // SHOT KIT (opt-in cam.shot): group framing + deoccluder + gate, report in SEA.shots[id]
    if (e.flight) return SEA.drawFree(flightEntry(t), t, w, h);
    if (e.cam) return SEA.drawFree(e, t, w, h);
    if (e.clip) { const C = {flight: FX.flight, life: FX.life, motion: FX.kraken?.motion, dive: FX.sea2?.dive, whirl: FX.sea2?.whirl}[e.clip]; if (!C) throw Error('seawire: no clip ' + e.clip); const n = clamp(Math.round((e.n0 ?? 0) + (t - e.t0) * C.fps), 0, C.frames - 1); return C.png(n, w, h); }
    const r = resolve(e.view); if (!r) throw Error('seawire: unknown view ' + e.view); return r[0] === 'fleet' ? FX.render(r[1], w, h) : r[0] === 'kraken' ? FX.kraken.png(r[1], w, h) : FX.sea2.png(r[1], w, h); };
  // ---- free camera in the fleet world (the same stage as the fixture's flight(): aim → placeShips twice (the LOD depends on the camera) → OC.update → draw) ----------------------------------
  //   view {cam: {p, t, fov, light: 'dusk', az, fog, size, focus, shadows}}: knots / props / clue of this spec sit in that scene
  // P2 (stateless): shadows are drawn fresh every frame: every shadow map is released before the draw, so nothing (a map, a culling sphere) carries over from the previously rendered frame
  const freshShadows = () => { FX.core.scene.traverse(o => { if (o.isLight && o.shadow) { o.shadow.map?.dispose(); o.shadow.map = null; o.shadow.needsUpdate = true; } }); renderer.shadowMap.needsUpdate = true; };
  SEA.freshShadows = freshShadows;
  // P3: ONE draw function for every path. SEA.stageCam (async: the sun azimuth + the light, i.e. the HDRI) → SEA.drawCamSync (sync: ships, props, ocean, draw). renderFrameSea awaits the first then calls the
  // second; renderFrame (the sync path of the flight rail) calls the second with the light already staged: the same pixels (match gate 0-2/255).
  // CAST-2 cam.clear: candidates = yaw offsets x distance scales (nearest to the asked ones first); blocked = a visible deck mesh (not the actor) between the head and the camera; cached on the cam object
  const clearCam = c => { if (c._res) return c._res; const C = FX.core, cr = C.hero.crew[c.k ?? 0], g = [cr.x, cr.y + (c.up ?? 4.6), cr.z], base = c.yaw ?? 180, el0 = (c.el ?? 18), d0 = c.dist ?? 20, rc = new T.Raycaster(), G = new T.Vector3(...C.W(C.hero, ...g));
    const vis = o => { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; }, mine = o => { for (let p = o; p; p = p.parent) if (p === cr.fig) return true; return false; };
    const blocked = (y, e, d) => { const P = new T.Vector3(...C.W(C.hero, g[0] + Math.sin(y * D) * Math.cos(e * D) * d, g[1] + Math.sin(e * D) * d, g[2] + Math.cos(y * D) * Math.cos(e * D) * d)), dir = P.clone().sub(G), far = dir.length(); rc.set(G, dir.normalize()); rc.far = far;
      return rc.intersectObject(C.hero.group, true).some(h => h.distance < far - .4 && vis(h.object) && !mine(h.object) && h.object.isMesh); };
    let pick = null; const offs = [0, 20, -20, 40, -40, 60, -60, 80, -80, 100, -100, 130, -130, 180];
    outer: for (const k of [1, .8, .65, .5, .4]) for (const dEl of [0, 7, 14]) for (const o of offs) { const y = base + o, e = el0 + dEl, d = d0 * k; if (!blocked(y, e, d)) { pick = {yaw: y, el: e, dist: d, scale: k, off: o}; break outer; } }
    const res = {...c, ...(pick ?? {}), clear: false, _picked: pick, _res: null}; c._res = res; res._res = res; if (!pick) { (SEA.camFails ??= []).push(c.k); }
    if (cr.fig && pick) cr.fig.rotation.y = (res.yaw + (c.turn ?? 0)) * D; (SEA.camPicks ??= {})[c.k ?? 0] = pick ?? 'none'; return res; };
  const atOf = c => { const C = FX.core;
    if (c.on === 'hero') return [C.W(C.hero, ...c.p), C.W(C.hero, ...c.t)];   // cam given in the hero's hull frame: it rides the hull
    if (c.on === 'crew' && c.clear) { try { c = clearCam(c); } catch (e) { (SEA.camErrors ??= []).push(String(e.message)); c = {...c, clear: false}; } }   // CAST-2: opt-in cam.clear = the nearest orbit whose sight line to the head is free of deck objects; the actor turns to face it
    if (c.on === 'deck' || c.on === 'crew') { let g; if (c.on === 'crew') { const cr = C.hero.crew[c.k ?? 0]; g = [cr.x, cr.y + (c.up ?? 4.6), cr.z]; }   // SEA-ROPE cast: `up` = the aim height above the feet (default: the head of a standard R6) else { const [x, z] = C.hL.xz(c.u, c.v ?? 0); g = [x, C.deckYAt(x, z) + (c.h ?? 2), z]; }   // orbit a deck point / a crew head (hull frame)
      const y = (c.yaw ?? 90) * D, e = (c.el ?? 18) * D, d = c.dist ?? 20; return [C.W(C.hero, g[0] + Math.sin(y) * Math.cos(e) * d, g[1] + Math.sin(e) * d, g[2] + Math.cos(y) * Math.cos(e) * d), C.W(C.hero, ...g)]; }
    return [c.p, c.t]; };
  SEA.stageCam = async (e, t) => { const C = FX.core, c = e.cam, cam = C.camera;
    C.placeShips(t, {shadows: false}); for (let pass = 0; pass < 3; pass++) { const [P, G] = atOf(c); C.aim(P, G, c.fov ?? 40); C.placeShips(t, {shadows: false}); }   // converge first (the LOD centre follows the camera, the hull follows the LOD centre): the sun azimuth below is then a pure function of t
    let az = c.az; if (az == null && c.azOff != null) { const [P, G] = atOf(c); az = (Math.atan2(G[0] - P[0], G[2] - P[2]) / D + 180 + c.azOff + 720) % 360; }
    await C.useLight(c.light ?? 'dusk', c.fog ?? null, az != null ? {az} : {}); return az; };
  // spec.krakenAt [{t0, t1, tau0?, rate?, eye?: 'hero'|'nb'|'open', open?}]: the kraken's arm (the fixture's 'motion' sequence, arm clock = tau0 + (t - t0) x rate) or its eye, posed as a pure function of t; outside every window it is hidden
  const krakenFrame = t => { const K = FX.kraken, ks = SEA.krakenAt ?? spec.krakenAt; if (!K?.place || !ks) return; const k = ks.find(q => t >= q.t0 && t < q.t1); if (!k) { K.place(null); return; }   // opt-in SEA.krakenAt (set at run time, world coordinates) overrides spec.krakenAt; k.stage = a free staging object for kraken.js place()
    if (k.stage) { try { K.place({...k.stage, tw: t}); SEA.krakenErr = null; } catch (e) { SEA.krakenErr = String(e?.stack ?? e).slice(0, 400); try { K.place(null); } catch (e2) { void e2; } } return; }   // a staging error is REPORTED (SEA.krakenErr), the frame still renders
    K.place(k.eye ? {eye: k.eye, tw: t, open: k.open, look: k.look} : {tau: Math.min(5.9, (k.tau0 ?? 0) + (t - k.t0) * (k.rate ?? 1)), tw: t}); };
  SEA.drawCamSync = (e, t, w, h) => { const C = FX.core, c = e.cam, cam = C.camera; renderer.setSize(w, h, false); cam.aspect = w / h;
    C.OC.setSwirl(null); C.OC.state.t = t; freshShadows(); krakenFrame(t);
    C.placeShips(t, {shadows: c.shadows !== false}); for (let pass = 0; pass < 2; pass++) { const [P, G] = atOf(c); C.aim(P, G, c.fov ?? 40); C.placeShips(t, {shadows: c.shadows !== false}); deckFrame(t); } { const [P, G] = atOf(c); C.aim(P, G, c.fov ?? 40); } C.placeShips(t, {shadows: c.shadows !== false}); deckFrame(t); { const [P, G] = atOf(c); C.aim(P, G, c.fov ?? 40); if (c.roll) { cam.rotateZ(c.roll * D); cam.updateMatrixWorld(true); } } C.OC.update(t, cam); renderer.info.reset();   // REEL (opt-in cam.roll, degrees): a ship tipping toward the whirlpool
    const [PF, GF] = atOf(c), focus = c.focus ?? Math.hypot(PF[0] - GF[0], PF[1] - GF[1], PF[2] - GF[2]); C.draw(w, h, c.size ?? null, focus); return {ms: 0}; };
  SEA.setExposure = v => { const o = FX.core.EXPO.v; if (v != null) FX.core.EXPO.v = v; return o; };   // REEL: the one episode exposure + the allowed per-shot trim (+-0.5 stop), read / set by the reel renderer
  // CAMERA.md (opt-in): a lens push / dutch roll on top of ANY view (fixture views have their own cameras: the reel's camera recipe reaches them here) + the light pass bloom; null = off
  SEA.camMod = o => { const M = FX?.core?.CAMMOD; if (!M) return false; M.bloomK = o?.bloomK ?? 1; if (!o || (!(o.k > 0 && o.k !== 1) && !o.roll)) { M.fn = null; return true; }
    M.fn = cam => { const f0 = cam.fov, q0 = cam.quaternion.clone(); if (o.k > 0) cam.fov = 2 * Math.atan(Math.tan(f0 * D / 2) / o.k) / D; if (o.roll) cam.rotateZ(o.roll * D); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      return () => { cam.fov = f0; cam.quaternion.copy(q0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); }; }; return true; };
  SEA.drawFree = async (e, t, w, h) => { await SEA.stageCam(e, t); return SEA.drawCamSync(e, t, w, h); };
  // ---- props / knots / blindfold on the REAL hero deck (hull frame, studs; floor from the fixture's own deck raycast): spec.deck [{prop, p, at: [x, z], dy, ry, bridge: z, crew: k}] ------------------------------
  const deckProps = []; let deckFrame = () => {};
  if (FX && spec.deck?.length) { const C = FX.core, sp = await import('./seaprops.js'), {ACCESSORIES_SEA, HEAD_SEA} = await import('../avatar-style/extras-sea.js'); sp.usePBR(C.heroTex, m => C.OC.patch(m)); void HEAD_SEA;
    for (const d of spec.deck) { let g, tgt = C.hero.group;
      if (d.prop === 'blindfold') { const cr = C.hero.crew[d.crew ?? 0]; if (!cr) { SEA.errors.push('deck: no crew ' + d.crew); continue; } g = ACCESSORIES_SEA.blindfold({r: .67, h: .4, color: d.color}); g.position.set(0, 4.6 - .66, 0); g.traverse(o => o.isMesh && C.OC.patch(o.material)); tgt = cr.fig; }
      else { const P0 = {...(d.p ?? {})}, fitAt = f => C.spot(C.hL, f.u, f.v, (x, z) => C.propFits(C.hL, x, z, f.r ?? .6, f.h ?? 6)), A = d.fit ? fitAt(d.fit) : null, B = d.fit2 ? fitAt(d.fit2) : null; g = new T.Group();
        if (d.fit && !A || d.fit2 && !B) { SEA.errors.push('deck: no free spot for ' + (d.id ?? d.prop)); continue; }
        if (A && B) { const L = Math.hypot(B.x - A.x, B.z - A.z), H = d.height ?? (d.prop === 'hammock' ? 3.2 : d.prop === 'babyNet' ? 4.6 : 5.4), mid = [(A.x + B.x) / 2, (A.z + B.z) / 2];   // two posts + the prop slung between them
          const prop = d.prop === 'washingLine' || d.prop === 'soupPot' ? sp.SEAPROPS[d.prop]({...P0, ...(d.prop === 'soupPot' ? {line: {a: [-L / 2, H, 0], b: [L / 2, H, 0], slack: 1, sag: P0.sag ?? .9}} : {a: [-L / 2, H, 0], b: [L / 2, H, 0]})}) : sp.SEAPROPS[d.prop]({...P0, len: Math.max(2, L - .8)});
          if (d.prop === 'hammock' || d.prop === 'babyNet') prop.position.y = H; g.add(prop); g.userData.anim = t => prop.userData.anim(t);
          for (const [q, sgn] of [[A, -1], [B, 1]]) { const post = new T.Mesh(new T.CylinderGeometry(.16, .2, H + .3, 10), sp.PM.wood()); post.position.set(sgn * L / 2, (q.y - (A.y + B.y) / 2) + (H + .3) / 2 - 0, 0); post.castShadow = true; g.add(post); }
          g.position.set(mid[0], (A.y + B.y) / 2, mid[1]); g.rotation.y = Math.atan2(-(B.z - A.z), B.x - A.x); }
        else { g = sp.SEAPROPS[d.prop](P0); const [x, z] = d.at ?? [0, 0]; g.position.set(x, C.deckYAt(x, z) + (d.dy ?? 0), z); g.rotation.y = (d.ry ?? 0) * D; }
        g.traverse(o => o.isMesh && (o.castShadow = o.receiveShadow = true)); }
      g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
      g.name = 'deck_' + (d.id ?? d.prop); tgt.add(g); deckProps.push({d, g}); }
    deckFrame = t => { for (const {d, g} of deckProps) { if (!g.userData.anim) continue; if (d.bridge != null) { const s = C.nbSide(), z = C.hL.xz(d.bridge, 0)[1], ax = s * (C.hd.B / 2 - .5), ex = C.gapEdge(z, s) - s * .5, yb = C.hero.group.worldToLocal(C.nb.group.localToWorld(new T.Vector3(0, C.nb.md.deckY, 0))).y;
          const a = [ax, C.deckYAt(ax, z) + .1, z], b = [ex, yb + .1, z]; g.position.set(0, 0, 0); g.userData.anim(t, {a, b}); } else g.userData.anim(t); } };
    frames.push(t => deckFrame(t)); }
  // ---- flight-rail subjects --------------------------------------------------------------------------------------------------------------------------------------
  if (FX) { const core = FX.core; SEA.shipSubject = (i, t) => { const sh = core.ships[i]; if (!sh) return null; core.placeShips(t); return {centre: core.W(sh, 0, sh.md.deckY + 8, 0), H: 20}; };
    SEA.subjects['hero'] = t => { core.placeShips(t); return {centre: core.W(core.hero, 0, core.hL.deckY + 6, 0), H: 14}; }; }
  SEA.knotScreenBox = (id, w, h) => { const q = knots.find(x => x.k.id === id), C = FX?.core; if (!q || !C) return null; const K = knotCentre(q.k, 0), cam = C.camera, v = new T.Vector3(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; cam.updateMatrixWorld(true);
    K.pieces.forEach((P, i) => { for (const p of K.body ? P.slice(K.body[i][0], K.body[i][1] + 1) : P) { v.set(...p); q.root.localToWorld(v); v.project(cam); const px = (v.x * .5 + .5) * w, py = (1 - (v.y * .5 + .5)) * h; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); } });
    return {w: x1 - x0, h: y1 - y0, area: (x1 - x0) * (y1 - y0), x0, y0, x1, y1}; };
  SEA.frame = (t, shot) => { for (const f of frames) f(t, shot); };
  SEA.subjectAt = (n, t) => { const m = /^ship:(\d+)$/.exec(n); if (m && SEA.shipSubject) return SEA.shipSubject(+m[1], t); return SEA.subjects[n]?.(t) ?? null; };
  // ---- stand-in cast (P6): R6 crew of the real hero deck: the hero = crew 0 with a RED top, Minnow = the neighbour's crew 0, the Knotmaster = crew 4 (a stand-in until the cast session) ----------------------------------
  // ---- SEA-ROPE cast (opt-in spec.seaCast, parts/seacast.js): the real cast in their Roblox outfits replaces the stand-in crew of the hero deck ----------------------------------------------------------
  if (FX && spec.seaCast) { const {mountSeaCast} = await import('./seacast.js'); await mountSeaCast(T, FX, SEA, spec, base); }
  if (FX && spec.seaPieces) { const {mountPieces} = await import('./seapieces.js'); await mountPieces(T, FX, SEA, spec); }
  if (FX && spec.seaStages) { const {mountStages} = await import('./seastage.js'); await mountStages(T, FX, SEA, spec, base); }   // STAGES-1 stages + marks (opt-in): actor marks, occlusion-fade dressing, character light rig + raised dusk sun   // CAST-5 hook pieces (drift + slack rope, hand rope, toddler, cheer, blindfolded kids, hammock lie), opt-in
  if (FX && spec.seaFlights) { const C = FX.core, torso = cr => { let hit = null; cr.fig.traverse(o => { if (o.isMesh && !hit) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (b.max.x - b.min.x > 1.8) hit = o; } }); return hit; };   // the R6 torso is the 2-stud-wide box
    if (!spec.seaCast) {   // the cast replaces the stand-ins: no recolouring then
    for (const sh of [C.hero, C.nb]) for (const cr of sh.crew) { const m = torso(cr); if (m) { const c = m.material.color; if (c.r > .55 && c.g < .35 && c.b < .35) { m.material = m.material.clone(); m.material.color.set('#3a6ea5'); } } }   // no other red top near the hero: the red is HIS
    { const m = torso(C.hero.crew[0]); if (m) { m.material = m.material.clone(); m.material.color.set('#d4262b'); } }
    }
    const {createSeaFlight} = await import('./seaflight.js'); createSeaFlight(T, SEA, FX, spec); }
  // P3: the SYNC draw (episode.renderFrame): the same shared draw as renderFrameSea, the light already staged (SEA.stageFlight awaits it)
  SEA.stageFlight = async t => { const e = flightEntry(t); await SEA.stageCam(e, t); return e; };
  SEA.drawFlightSync = (t, w, h) => SEA.drawCamSync(flightEntry(t), t, w, h);
  SEA.has = !!(frames.length || entries.length || spec.seaFlights);
  void ropeLine; void knotCentre;
  return SEA;
}
