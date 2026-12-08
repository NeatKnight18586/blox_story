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
export const VIEW_ALIAS = {H4: 'HERO34', D5: 'DECK', F1: 'F1_dusk', D1: 'D', F11: 'W4', F11b: 'W2'};   // the owner's frame names → fixture ids (HERO34 cand 3 = H4, DECK3 cand 4 = D5, kraken view D, SEA-2 whirl t = 4)
export const needsFleet = spec => !!(spec.fleet || spec.kraken || spec.under || spec.whirl || spec.tod);

// the fixture page, in the episode's own renderer / scene / camera
export async function mountWorld(T, renderer, spec, base) {
  const {mountFleet} = await import('../engine/fixtures/fleet/world.js'), QS = new URLSearchParams();
  if (spec.kraken) QS.set('kraken', ''); if (spec.under || spec.whirl) QS.set('sea2', ''); if (spec.tod) QS.set('tod', typeof spec.tod === 'string' ? spec.tod : spec.tod.preset ?? 'use');
  const FX = await mountFleet({QS, renderer}); return {OC: FX.core.OC, FX, core: FX.core, QS};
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
  SEA.viewAt = t => entries.findLast(e => t >= e.t0) ?? null;
  const resolve = id => { id = VIEW_ALIAS[id] ?? id; const ix = FX.shots.findIndex(s => s.id === id); if (ix >= 0) return ['fleet', ix]; if (FX.kraken?.views?.includes(id)) return ['kraken', id]; if (FX.sea2?.views?.includes(id)) return ['sea2', id]; return null; };
  SEA.drawView = async (e, t, w, h) => {
    if (e.cam) return SEA.drawFree(e, t, w, h);
    if (e.clip) { const C = {flight: FX.flight, life: FX.life, motion: FX.kraken?.motion, dive: FX.sea2?.dive, whirl: FX.sea2?.whirl}[e.clip]; if (!C) throw Error('seawire: no clip ' + e.clip); const n = clamp(Math.round((e.n0 ?? 0) + (t - e.t0) * C.fps), 0, C.frames - 1); return C.png(n, w, h); }
    const r = resolve(e.view); if (!r) throw Error('seawire: unknown view ' + e.view); return r[0] === 'fleet' ? FX.render(r[1], w, h) : r[0] === 'kraken' ? FX.kraken.png(r[1], w, h) : FX.sea2.png(r[1], w, h); };
  // ---- free camera in the fleet world (the same stage as the fixture's flight(): aim → placeShips twice (the LOD depends on the camera) → OC.update → draw) ----------------------------------
  //   view {cam: {p, t, fov, light: 'dusk', az, fog, size, focus, shadows}}: knots / props / clue of this spec sit in that scene
  // P2 (stateless): shadows are drawn fresh every frame: every shadow map is released before the draw, so nothing (a map, a culling sphere) carries over from the previously rendered frame
  const freshShadows = () => { FX.core.scene.traverse(o => { if (o.isLight && o.shadow) { o.shadow.map?.dispose(); o.shadow.map = null; o.shadow.needsUpdate = true; } }); renderer.shadowMap.needsUpdate = true; };
  SEA.freshShadows = freshShadows;
  SEA.drawFree = async (e, t, w, h) => { const C = FX.core, c = e.cam, cam = C.camera; renderer.setSize(w, h, false); cam.aspect = w / h;     const at = () => { if (c.on === 'hero') return [C.W(C.hero, ...c.p), C.W(C.hero, ...c.t)];   // cam given in the hero's hull frame: it rides the hull
      if (c.on === 'deck' || c.on === 'crew') { let g; if (c.on === 'crew') { const cr = C.hero.crew[c.k ?? 0]; g = [cr.x, cr.y + 4.6, cr.z]; } else { const [x, z] = C.hL.xz(c.u, c.v ?? 0); g = [x, C.deckYAt(x, z) + (c.h ?? 2), z]; }   // orbit a deck point / a crew head (hull frame)
        const y = (c.yaw ?? 90) * D, e = (c.el ?? 18) * D, d = c.dist ?? 20; return [C.W(C.hero, g[0] + Math.sin(y) * Math.cos(e) * d, g[1] + Math.sin(e) * d, g[2] + Math.cos(y) * Math.cos(e) * d), C.W(C.hero, ...g)]; }
      return [c.p, c.t]; };
    C.placeShips(t, {shadows: false}); for (let pass = 0; pass < 3; pass++) { const [P, G] = at(); C.aim(P, G, c.fov ?? 40); C.placeShips(t, {shadows: false}); }   // converge first (the LOD centre follows the camera, the hull follows the LOD centre): the sun azimuth below is then a pure function of t
    let az = c.az; if (az == null && c.azOff != null) { const [P, G] = at(); az = (Math.atan2(G[0] - P[0], G[2] - P[2]) / D + 180 + c.azOff + 720) % 360; }
    await C.useLight(c.light ?? 'dusk', c.fog ?? null, az != null ? {az} : {}); C.OC.setSwirl(null); C.OC.state.t = t;

    C.placeShips(t, {shadows: c.shadows !== false}); for (let pass = 0; pass < 2; pass++) { const [P, G] = at(); C.aim(P, G, c.fov ?? 40); C.placeShips(t, {shadows: c.shadows !== false}); deckFrame(t); } { const [P, G] = at(); C.aim(P, G, c.fov ?? 40); } C.placeShips(t, {shadows: c.shadows !== false}); deckFrame(t); { const [P, G] = at(); C.aim(P, G, c.fov ?? 40); } C.OC.update(t, cam); renderer.info.reset(); freshShadows();
    const [PF, GF] = at(), focus = c.focus ?? Math.hypot(PF[0] - GF[0], PF[1] - GF[1], PF[2] - GF[2]); C.draw(w, h, c.size ?? null, focus); return {ms: 0}; };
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
  SEA.has = !!(frames.length || entries.length);
  void ropeLine; void knotCentre;
  return SEA;
}
