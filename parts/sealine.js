// parts/sealine.js — SEA-ROPE REEL FIX ROUND (owner 2026-12-16): the ROPE LINE preset + HAND PROPS + TROUPE ROWS. Opt-in, reusable by later episodes (brief2spec notes `rope:` `knot:` `soup` `nets` `tentacle:` `blind:`).
// Everything is a PURE function of t (LESSONS 10: shard seams match). Set coordinates: a = camera-right along the rail, b = toward the rail (patch centre 0, our rail at LB/2, the neighbour flat =
// the SISTER'S SHIP at LB/2 + gap), y above our deck. Same rope kit as the knots (parts/knots.js: one hemp tube along a sag / twitch curve), same props as seaprops (washing line + soup pot, baby net).
//   ropeShape(states, t, L0)   {slack, sag, twitch, drop, lift, pull}: states = [[t, 'taut' | 'slack' | 'tug' | 'free' | 'lift', {n, every, amp, to, dur}], …] shot-relative seconds
//   nbOffset(drift, t)         how far the sister's ship has drifted off (studs along +b): drift {t0, t1, d}
//   buildExtras(ctx, spec)     three: ropes + cleats, hand knots, the soup pot on the line, baby nets, the tentacle, blindfolds → {anim(t), nbMeshes}
import * as T from 'three';
import {createKnot, ropeLine, tube} from './knots.js';
const sm = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x)), lerp = (a, b, t) => a + (b - a) * t;
const SLACK = {taut: .04, slack: 1, tug: .3, free: 1, lift: .04}, SAG = .17, G = 40, XFADE = .3;
export const ROPE_STATES = Object.keys(SLACK);

// the state list with every 'tug' expanded into tug … taut (the rope tightens again after the last twitch)
export function expandStates(states = []) {
  const out = [];
  for (const s of [...states].sort((x, y) => x[0] - y[0])) { out.push(s); if (s[1] === 'tug') { const o = s[2] ?? {}, end = s[0] + (o.n ?? 2) * (o.every ?? .5) + .1; out.push([end, 'taut', {}]); } }
  return out.sort((x, y) => x[0] - y[0]);
}
export function ropeShape(states, t, L0 = 8) {
  const S = expandStates(states.length ? states : [[0, 'taut']]); let i = -1; S.forEach((s, k) => { if (t >= s[0]) i = k; });
  const cur = S[Math.max(0, i)], prev = S[Math.max(0, i - 1)], k = i <= 0 ? 1 : sm((t - cur[0]) / XFADE);
  const slack = lerp(SLACK[prev[1]], SLACK[cur[1]], k), o = cur[2] ?? {};
  let tug = null; for (const s of states) if (s[1] === 'tug' && t >= s[0] - .01 && t <= s[0] + (s[2]?.n ?? 2) * (s[2]?.every ?? .5) + .35) tug = {n: s[2]?.n ?? 2, t0: s[0], every: s[2]?.every ?? .5, dur: .3, amp: s[2]?.amp ?? .9};
  let lift = 0; for (const s of S) if (s[1] === 'lift' && t >= s[0]) lift = (s[2]?.to ?? 3) * sm((t - s[0]) / (s[2]?.dur ?? 1.2));
  const fr = cur[1] === 'free' ? t - cur[0] : -1, drop = fr >= 0 ? Math.min(L0 * .8, .5 * G * fr * fr) : 0, pull = fr >= 0 ? .5 * sm(fr / .7) : 0;   // free: the end falls and swings toward us
  return {slack, sag: L0 * SAG, twitch: tug, drop, lift, pull, name: cur[1]};
}
export const nbOffset = (d, t) => (d ? d.d * sm((t - (d.t0 ?? 0)) / Math.max(.01, (d.t1 ?? 3) - (d.t0 ?? 0))) : 0);

const woodMat = (patch, c = '#6e5233') => patch(new T.MeshStandardMaterial({color: c, roughness: .85}));
const addTo = (g, m) => { m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); g.add(m); return m; };

// ctx {G (set frame from SEA.stage.last()), patch, sp (parts/seaprops.js), hand(actor, side) → group-local point | null, actor(id) → Object3D | null, blindfold(opts) → Group, cam}
export function buildExtras(ctx, spec = {}) {
  const {G: S, patch} = ctx, root = new T.Group(); root.name = 'reel_extras'; S.grp.add(root); const P = ([a, b, y]) => new T.Vector3(S.X(b), S.F + y, S.Z(a)), anims = [], nbMeshes = [...(S.nbm ?? [])], base = new Map(nbMeshes.map(m => [m, m.position.clone()]));
  const drift = spec.drift ?? null, side = S.side ?? 1;
  // ---- A. ROPE LINES: a thick hemp rope cleat to cleat (or hand to cleat), pure in t ----------------------------------------------------------------------------------------------
  for (const r of spec.ropes ?? []) {
    const L0 = P(r.from).distanceTo(P(r.to)), rs = {rope: true, a: [0, 0, 0], b: [1, 0, 0], slack: 1, sag: L0 * SAG, r: r.r ?? .3, samples: 56}, rope = createKnot(T, rs, {patch}); rope.name = 'rope_' + r.id; root.add(rope); rope.traverse(o => { o.frustumCulled = false; });
    const cleats = r.cleats === false ? [{position: new T.Vector3(), visible: false}, {position: new T.Vector3(), visible: false}] : [r.from, r.to].map((c, k) => { const g = new T.Group(); const m = woodMat(patch); for (const [sx, sy, sz, px] of [[.7, .22, .3, 0], [.2, .5, .3, -.28], [.2, .5, .3, .28]]) { const q = new T.Mesh(new T.BoxGeometry(sx, sy, sz), m); q.position.set(px, sy / 2, 0); g.add(q); } g.position.copy(P(c)); g.position.y -= .1; g.rotation.y = k ? 0 : 0; addTo(root, g); return g; });
    const toBase = P(r.to).clone(), fromBase = P(r.from).clone();
    anims.push(t => { const sh = ropeShape(r.states ?? [[0, 'taut']], t, L0), off = nbOffset(drift, t) * side, B = toBase.clone(); B.x += off;
      let A = fromBase.clone(); if (r.holdA) { const h = ctx.hand?.(r.holdA.actor, r.holdA.side ?? 'right'); if (h) A = new T.Vector3(...h); }
      if (r.holdB) { const h = ctx.hand?.(r.holdB.actor, r.holdB.side ?? 'right'); if (h) B.set(h[0], h[1], h[2]); }
      B.y += sh.lift; if (sh.drop) { B.y -= sh.drop; B.lerp(A, sh.pull); B.y = Math.max(B.y, S.F - 5); }
      const L = Math.max(1, A.distanceTo(B)); rs.a = A.toArray(); rs.b = B.toArray(); rs.slack = sh.slack; rs.sag = L * SAG * (sh.drop ? 1.4 : 1) + (sh.name === 'slack' ? L * .08 : 0); rs.twitch = sh.twitch ? {n: sh.twitch.n, t0: sh.twitch.t0, every: sh.twitch.every, dur: sh.twitch.dur, amp: sh.twitch.amp} : null; rope.userData.setT(t);
      cleats[1].position.set(B.x, toBase.y - .1, toBase.z); if (sh.drop) cleats[1].visible = false; else cleats[1].visible = true; });
    if (r.nbCleatMoves !== false) nbMeshes.push(cleats[1]), base.set(cleats[1], cleats[1].position.clone());
  }
  // ---- B. HAND KNOTS: lumpy / perfect / cut / open / slip (parts/knots.js) at the hand, facing the camera --------------------------------------------------------------------------
  for (const k of spec.knots ?? []) {
    const g = new T.Group(), kn = createKnot(T, {kind: k.kind ?? 'reef', state: k.state, seed: k.seed ?? 2, open: k.open ?? .8, t0: k.t0 ?? 0, tOffset: 0}, {patch}); kn.scale.setScalar(k.scale ?? .3); g.add(kn); addTo(root, g); g.visible = false;
    anims.push(t => { const h = ctx.hand?.(k.actor, k.side ?? 'both'); g.visible = !!h && t >= (k.show?.[0] ?? -1) && t <= (k.show?.[1] ?? 1e9); if (!g.visible) return;
      g.position.set(h[0], h[1] + (k.dy ?? .15), h[2]); if (ctx.cam) g.lookAt(ctx.cam.x, ctx.cam.y, ctx.cam.z); kn.userData.setT(t); });
  }
  // ---- B. SOUP POT riding the washing line ---------------------------------------------------------------------------------------------------------------------------------------------
  if (spec.soup) {
    const s = spec.soup, A = s.A, B = s.B, h = s.h ?? 5.6, a0 = P([A.a, A.b, 0]), b0 = P([B.a, B.b, 0]), L = Math.hypot(b0.x - a0.x, b0.z - a0.z), g = new T.Group();
    g.position.set((a0.x + b0.x) / 2, S.F + (s.y0 ?? 0), (a0.z + b0.z) / 2); g.rotation.y = Math.atan2(-(b0.z - a0.z), b0.x - a0.x);   // opt-in s.y0 / s.hA / s.hB (a sloped line) / s.posts: false (the line is tied to masts)
    const prop = ctx.sp.SEAPROPS.soupPot({line: {a: [-L / 2, s.hA ?? h, 0], b: [L / 2, s.hB ?? h, 0], slack: 1, sag: s.sag ?? .7}, run: s.run ?? {t0: 0, t1: 3, from: .12, to: .88}}); g.add(prop);
    if (s.posts !== false) for (const sg of [-1, 1]) { const post = new T.Mesh(new T.CylinderGeometry(.16, .2, h + .3, 10), ctx.sp.PM.wood()); post.position.set(sg * L / 2, (h + .3) / 2, 0); g.add(post); }
    addTo(root, g); anims.push(t => prop.userData.anim(t));
  }
  // ---- B/C. BABY NETS: net pouch with a sleeping baby, slung between two posts (like the hammock) ------------------------------------------------------------------------
  for (const n of spec.nets ?? []) {
    const a0 = P([n.A.a, n.A.b, 0]), b0 = P([n.B.a, n.B.b, 0]), L = Math.hypot(b0.x - a0.x, b0.z - a0.z), g = new T.Group(), h = n.h ?? 3.4;
    g.position.set((a0.x + b0.x) / 2, S.F + (n.y0 ?? 0), (a0.z + b0.z) / 2); g.rotation.y = Math.atan2(-(b0.z - a0.z), b0.x - a0.x);   // opt-in n.y0: the deck the posts stand on (board y)
    const prop = ctx.sp.SEAPROPS.babyNet({len: Math.max(2, L - .8)}); prop.position.y = h; g.add(prop);
    for (const sg of [-1, 1]) { const post = new T.Mesh(new T.CylinderGeometry(.16, .2, h + .3, 10), ctx.sp.PM.wood()); post.position.set(sg * L / 2, (h + .3) / 2, 0); g.add(post); }
    addTo(root, g); anims.push(t => prop.userData.anim?.(t));
  }
  // ---- A. TENTACLE on HER rope: rises out of the water at the neighbour hull, curls round the rope and wraps it (pure in t) ---------------------------------------------------------
  if (spec.tentacle) {
    const tc = spec.tentacle, rp = (spec.ropes ?? []).find(r => r.id === tc.on) ?? spec.ropes?.[0], mat = patch(new T.MeshStandardMaterial({color: '#ffffff', vertexColors: true, roughness: .42, metalness: 0})), mesh = new T.Mesh(new T.BufferGeometry(), mat);
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.name = 'sea-tentacle'; addTo(root, mesh); const colour = [.30, .17, .34], dark = [.16, .08, .2];
    anims.push(t => { if (!rp) return; const st = rp.states ?? [[0, 'taut']], L0 = P(rp.from).distanceTo(P(rp.to)), sh = ropeShape(st, t, L0), A = P(rp.from).clone(), B = P(rp.to).clone(); B.x += nbOffset(drift, t) * side; B.y += sh.lift;
      const RS = {a: A.toArray(), b: B.toArray(), slack: sh.slack, sag: L0 * SAG, twitch: sh.twitch}, pts = ropeLine(RS, t, 48).pts, f = tc.f ?? .6, at = tc.t0 ?? 0, grow = sm((t - at) / (tc.dur ?? 1.6)), wr = (tc.wraps ?? 2.5) * sm((t - at - .5) / (tc.dur ?? 1.6));
      const idx = Math.round(f * 48), c = new T.Vector3(...pts[idx]), c2 = new T.Vector3(...pts[Math.min(48, idx + 1)]), c0 = new T.Vector3(...pts[Math.max(0, idx - 1)]), ax = c2.clone().sub(c0).normalize();
      const up = Math.abs(ax.y) < .9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0), u = new T.Vector3().crossVectors(ax, up).normalize(), v = new T.Vector3().crossVectors(ax, u).normalize(), rr = (rp.r ?? .3) + .26;
      const base = tc.base ? P(tc.base) : B.clone().add(new T.Vector3(side * 1.5, -9, -.6)), Q = []; const N = 40;   // opt-in tc.base [a, b, y]: where the arm leaves the water (the board's tentRope / tentPull)   // the arm: from below the water by her hull, up to the rope, then the wrap
      for (let i = 0; i <= N; i++) { const q = i / N; let p;
        if (q < .55) { const w = q / .55, e = w * w * (3 - 2 * w), top = c.clone().add(u.clone().multiplyScalar(rr)); p = base.clone().lerp(top, e); p.x += Math.sin(w * Math.PI) * side * 1.6 * (1 - grow * .4); p.y += Math.sin(w * Math.PI * 1.4) * .4; p.y = lerp(base.y, p.y, grow) + (1 - grow) * (-2); }
        else { const w = (q - .55) / .45, ang = w * wr * 2 * Math.PI, along = (w - .5) * 2.6 * Math.min(1, wr / 1.2 + .15); p = c.clone().add(ax.clone().multiplyScalar(along)).add(u.clone().multiplyScalar(Math.cos(ang) * rr)).add(v.clone().multiplyScalar(Math.sin(ang) * rr)); }
        Q.push(p.toArray()); }
      const tb = tube(Q, tc.r ?? .5, {radial: 10, lobes: 0, lobeDepth: 0, taper: x => 1 - .62 * x, colour, dark}), geo = mesh.geometry;
      if (!geo.attributes.position || geo.attributes.position.count * 3 !== tb.pos.length) { geo.setAttribute('position', new T.BufferAttribute(tb.pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(tb.nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(tb.uv, 2)); geo.setAttribute('color', new T.BufferAttribute(tb.col, 3)); geo.setIndex(new T.BufferAttribute(tb.idx, 1)); }
      else for (const [k, a] of [['position', tb.pos], ['normal', tb.nor], ['uv', tb.uv], ['color', tb.col]]) { geo.attributes[k].array.set(a); geo.attributes[k].needsUpdate = true; } });
  }
  // ---- C. BLINDFOLDS (knot class): a cloth band over the eyes of the named actors -----------------------------------------------------------------------------------------------
  for (const id of spec.blind ?? []) { const a = ctx.actor?.(id); if (!a) continue; const b = ctx.blindfold({r: .67, h: .4, color: '#d9d2c0'}); b.position.set(0, 4.6 - .66, 0); b.traverse(o => o.isMesh && patch(o.material)); a.add(b); anims.push(() => {}); root.userData.blind = (root.userData.blind ?? []).concat([[a, b]]); }
  const anim = t => { const off = nbOffset(drift, t) * side; for (const m of nbMeshes) { const b0 = base.get(m); if (!b0 || m.userData.reelRope) continue; if (m.isMesh && S.nbm?.includes(m)) m.position.set(b0.x + off, b0.y, b0.z); } for (const f of anims) f(t); };
  const dispose = () => { root.parent?.remove(root); for (const [a, b] of root.userData.blind ?? []) a.remove(b); root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); };
  return {anim, root, dispose, nbMeshes};
}
