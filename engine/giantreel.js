// engine/giantreel.js — SUNSET GAME reel kit (opt-in: only a spec with `giantReel` loads it; episode.js calls install() before it publishes window.__episode).
// ONE PIPELINE (LESSONS 0, 5): the Brief's rows call the Giant presets / frostCall / itMark through brief2spec; this module only PLACES what the look-dev
// already builds, with the SAME code:
//   · the named Giant poses = scripts/v2/giant-build.js build() (the function scripts/v2/giant-pose.js has always run; moved verbatim, browser-loadable),
//     one build per preset, each kept in the scene and shown only in the shots that name it (frame C's camera places every pose);
//   · frost letters = parts/frostletters.js frostCall + createFrost (style L3 = D.chosen), itMark = itMark + itMarkAt + makeFrostWord;
//   · the kids' ice blocks = the world's own iceBlock kit (stories/sunset-game/world.js spec.giant.iceBlocks), moved to the frozen actor.
// Pure helpers (noteOf, KIT, PRESETS) are node-safe (brief2spec); everything else needs the page. Stateless in t: frame() is a pure function of the shot + time.
export const PRESETS = ['HOOK_POWER', 'LEAN_DOWN', 'TIRED_HUNCH', 'IT_MARK', 'KNEEL_SMILE', 'EYE_ECU'];
export const GCAMS = ['frameC', 'shoulder', 'mouth', 'ecu', 'plaza'];
export const KIT = {shoulder: 'LEAN_DOWN', plaza: 'TIRED_HUNCH', ecu: 'EYE_ECU'};   // the preset that owns each kit camera (frames.js, giant-pose.js shots)
export const FROST_MODES = ['hit', 'crumble'];
// BEATS notes: giant: PRESET · gcam: frameC|shoulder [actor]|mouth|ecu|plaza · frost: WORD actor hit|crumble @ word · itmark @ word · ice: a b c · unice: a · thaw @ word
export function noteOf(tok) {
  let g;
  if ((g = /^giant\s*:\s*([A-Z_]+)$/.exec(tok))) return {key: 'giant', preset: g[1]};
  if ((g = /^gcam\s*:\s*(\w+)(?:\s+(\w+))?$/.exec(tok))) return {key: 'gcam', cam: g[1], who: g[2] ?? null};
  if ((g = /^frost\s*:\s*(\S+)\s+(\w+)\s+(hit|crumble)\s*@\s*(\S+)$/.exec(tok))) return {key: 'frost', word: g[1], to: g[2].toLowerCase(), mode: g[3], at: g[4]};
  if ((g = /^itmark\s*@\s*(\S+)$/.exec(tok))) return {key: 'itmark', at: g[1]};
  if ((g = /^ice\s*:\s*([\w ]+)$/.exec(tok))) return {key: 'ice', who: g[1].trim().split(/\s+/).map(x => x.toLowerCase())};
  if ((g = /^unice\s*:\s*([\w ]+)$/.exec(tok))) return {key: 'unice', who: g[1].trim().split(/\s+/).map(x => x.toLowerCase())};
  if ((g = /^thaw\s*@\s*(\S+)$/.exec(tok))) return {key: 'thaw', at: g[1]};
  if ((g = /^gpulse\s*@\s*(\S+)$/.exec(tok))) return {key: 'gpulse', at: g[1]};   // SUNSET fix round (opt-in): the eye glow pulses on the word
  if ((g = /^gturn\s*:\s*(-?[\d.]+)\s*@\s*(\S+)$/.exec(tok))) return {key: 'gturn', deg: +g[1], at: g[2]};   // SUNSET fix round (opt-in): the Giant turns (yaw, degrees) to land on the word
  return null;
}
// SUNSET fix round (opt-in spec.giantReel.life): pure in t. breathe = slow scale swell; yaw = the last turn (eased over .5 s, landing on its word,
// overshoot 8 %); pulse = eye-glow gain (a .35 s swell on each pulse word); thawU = the ring's radius fraction of the thaw wave.
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const overshoot = x => { x = Math.min(1, Math.max(0, x)); const c = 1.70158 * .45; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export function lifeAt(L, t) {
  const b = L?.breathe ?? {amp: .0035, period: 3.4}, breathe = b.amp * Math.sin(2 * Math.PI * t / b.period);
  let yaw = 0, prev = 0; for (const q of L?.turns ?? []) { const t0 = q.t - (q.lead ?? .45), u = (t - t0) / (q.dur ?? .55); if (u <= 0) break; yaw = prev + (q.deg - prev) * overshoot(u); prev = q.deg; }
  let pulse = 0; for (const p of L?.pulses ?? []) { const d = t - p + .05; if (d > -.15 && d < 1.2) pulse = Math.max(pulse, d < 0 ? sm((d + .15) / .15) : Math.exp(-d / .35)); }
  return {breathe, yaw, pulse};
}
export const thawU = (th, t) => th ? Math.min(1, Math.max(0, (t - th.t) / (th.dur ?? 1.5))) : 0;
export const iceState = (ice, who, t) => { const w = ice.filter(q => q.who === who).findLast(q => t >= q.from - 1e-6 && (q.to == null || t < q.to)); return w ?? null; };   // pure: the window of `who` at t

// ---------------------------------------------------------------------------------------------------- page side
export async function install(E, spec) {
  const R = spec.giantReel, T = await import('three'), {build} = await import('/scripts/v2/giant-build.js'), PL = await import('/scripts/v2/giant-pose-lib.js');
  const {scene, renderer, camera} = E.debug, SS = window.__sunset, K = {}, orig = E.renderFrame, base = new URL('/', location.href);
  // frame C's camera places every pose (build() reads the engine camera after renderFrame(12)): hold it there while the poses are built
  const C = R.frameC; E.renderFrame = (n, w, h) => { const r = orig(0, w, h); camera.position.set(...C.position); camera.up.set(0, 1, 0); camera.lookAt(new T.Vector3(...C.target)); camera.fov = C.fov; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); return r; };
  const RIDGE = ['mountain', 'ridgeMountain', 'gripPeak', 'titanMountain'], under = (o, names) => { for (let p = o; p; p = p.parent) if (names.includes(p.name)) return true; return false; };
  const ridge0 = []; scene.traverse(o => { if (RIDGE.includes(o.name) && !(o.parent && under(o.parent, RIDGE))) ridge0.push([o, o.scale.y]); });
  try {
    for (const name of Object.keys(R.poses)) {
      for (const [o, y] of ridge0) o.scale.y = y;   // every build starts from the pristine ridge (it scales the ridge by v.ridge.ky and keeps it while kept)
      const t0 = performance.now(); await build({v: R.poses[name].v, face: R.poses[name].face, want: {keep: true}}); console.log(`giantreel: built ${name} in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
      const k = window.__giantKeep; k.G.name = 'giantPose:' + name; k.G.visible = false; k.eyeM.uniforms.uC.value.setRGB(...k.tint.map(x => x * k.gain * k.gainC), T.LinearSRGBColorSpace); K[name] = k; k.v = R.poses[name].v; k.face = R.poses[name].face;
    }
  } finally { E.renderFrame = orig; }
  for (const k of Object.values(K)) k.base = {p: k.G.position.clone(), q: k.G.quaternion.clone(), s: k.G.scale.clone(), eye: k.eyeM.uniforms.uC.value.clone()};   // SUNSET fix round: the life transform starts from the built pose
  // SUNSET fix round (opt-in R.thaw): the thaw wave ring (a flat glowing ring on the ground, centred on the Giant, sweeping out through the plaza)
  let ring = null; if (R.thaw) { const w = R.thaw.width ?? 7, g = new T.RingGeometry(1 - w / Math.max(w * 2, R.thaw.r1 ?? 100), 1, 512, 1).rotateX(-Math.PI / 2);
    ring = new T.Mesh(g, new T.MeshBasicMaterial({color: new T.Color(R.thaw.color ?? '#cfe9ff').multiplyScalar(2.2), transparent: true, opacity: .95, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false}));
    ring.name = 'thawRing'; ring.visible = false; ring.renderOrder = 5; scene.add(ring); }
  // the old look-dev Giant mesh never shows in the reel: the named poses are the Giant
  scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && under(o, ['sunsetGiant', 'giantAvalanche']) && !under(o, RIDGE)) o.visible = false; });
  const birds = scene.getObjectsByProperty('name', 'birds');   // the world's rig birds, re-aimed by the HOOK_POWER surface step: shown only with a pose whose surface has the `birds` step
  // frost letters (style L3) + the IT mark: the kit's own timelines, positioned by the Brief's word times
  const FL = R.frosts?.length || R.itmarks?.length ? await import('/parts/frostletters.js') : null, FR = FL ? await FL.preloadFrost(base) : null, roots = E.castRoots(), blocks = SS?.blocks ?? [];
  const blockOf = who => { const i = (R.iceWho ?? []).indexOf(who); return i >= 0 ? blocks[i] : null; }, head = id => new T.Box3().setFromObject(roots[id]).max.y;
  const frosts = (R.frosts ?? []).map(F0 => {
    // the Brief's word time is the IMPACT for a hit (the ice snaps shut on "Crack") and the first letter leaving the mouth for a crumble (frostCall times are relative to `at`)
    const lead = F0.anchor === 'impact' ? FL.frostCall({word: F0.word, to: F0.to, at: 0, mode: F0.mode, fps: 60}, FR.D).impact : 0, F = {...F0, at: +(F0.at - lead).toFixed(4)};
    const ev = FL.frostCall({word: F.word, to: F.to, at: F.at, mode: F.mode, fps: 60}, FR.D), kk = K[F.preset] ?? Object.values(K)[0], toward = (p, q) => new T.Vector3(q[0] - p.x, 0, q[2] - p.z).normalize();
    const FS = R.frostStyle, D2 = FS ? {...FR.D, layout: {...FR.D.layout, cap: FS.cap ?? FR.D.layout.cap}, motion: {...FR.D.motion, apex: FS.apex ?? FR.D.motion.apex}} : FR.D;   // SUNSET fix round (opt-in): letter size + a flatter path under the eyes
    const point = id => { if (id === 'giantMouth') return FS?.mouthDrop ? [kk.mouth[0], kk.mouth[1] - FS.mouthDrop, kk.mouth[2]] : kk.mouth; const r = roots[id].position, h = head(id) - r.y, d = toward(r, kk.mouth);
      if (F.mode === 'crumble' && FS?.crumbleNear) { const near = [r.x + d.x * FS.crumbleNear, r.y + h * .62, r.z + d.z * FS.crumbleNear], M = kk.mouth, a = FR.D.motion.crumble.at; return near.map((v, j) => M[j] + (v - M[j]) / a); }   // the letters crack ~crumbleNear studs in front of the hero
      return F.mode === 'crumble' ? [r.x + d.x * .2, r.y + h * .62, r.z + d.z * .2] : [r.x + d.x * .7, r.y + h * .6, r.z + d.z * .7]; };
    const n0 = scene.children.length, fx = FL.createFrost({scene, D: D2, font: FR.font, style: FR.D.chosen, events: [ev], fps: 60, resolve: {point, block: id => blockOf(id), blink: () => {}, hero: id => { const r = roots[id].position; return [r.x, r.y, r.z]; }}});
    const root = scene.children.slice(n0).find(o => o.name === 'frostLetters'); if (root) root.visible = false;
    return {F, ev, fx, root, until: ev.end + 1};
  });
  // IT mark: letters formed on the beard front (build() want.shot code), grown by itMarkAt, facing the camera
  const marks = (R.itmarks ?? []).map(M0 => { const kk = K[M0.preset], v = kk.v, M = v.itMark ?? {}, ev = FL.itMark({at: M0.at, word: M.word ?? 'IT', style: M.style ?? 'L3'});
    const lp = PL.poseMouth(v, {...kk.face, mouthAt: M.at ?? [0, -.175, .2]}, 0), wp = kk.G.localToWorld(new T.Vector3(...lp));
    const word = FL.makeFrostWord(ev.word, ev.style, {D: FR.D, font: FR.font, cap: (M.cap ?? .07) * kk.S}); word.group.position.copy(wp); scene.add(word.group); word.group.visible = false;
    const mats = []; word.group.traverse(o => { for (const m of [].concat(o.material ?? [])) { const u = m.userData?.frost; mats.push({m, u, e0: m.emissiveIntensity, rim0: u?.uRimC ? u.uRimC.value.clone() : null, c0: m.color?.clone?.(), em0: m.emissive?.clone?.()}); } });
    return {M0, M, ev, word, mats}; });
  const W1 = new T.Color(1, 1, 1), eyeOf = (k, i) => new T.Vector3(...k.eyes[i]), v3 = new T.Vector3();
  const reel = {K, frosts, marks, blocks,
    // per frame (episode.js drawFrame, after the look update): t = anim seconds, shot = the spec shot, W/H = render size
    frame(shot, t, W, H, u = 0) {
      const act = shot.giant?.preset ?? null;
      for (const [n, k] of Object.entries(K)) k.G.visible = n === act;
      if (R.life && act) { const k = K[act], L = lifeAt(R.life, t), b = k.base, piv = eyeOf(k, 0).clone().add(eyeOf(k, 1)).multiplyScalar(.5), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), L.yaw * Math.PI / 180);   // SUNSET fix round: breathe + turn (about the eyes' vertical line) + eye pulse
        k.G.scale.set(b.s.x * (1 + L.breathe * .5), b.s.y * (1 + L.breathe), b.s.z * (1 + L.breathe * .5));
        k.G.position.copy(b.p).sub(new T.Vector3(piv.x, 0, piv.z)).applyQuaternion(q).add(new T.Vector3(piv.x, 0, piv.z)); k.G.quaternion.copy(q).multiply(b.q);
        k.eyeM.uniforms.uC.value.copy(b.eye).multiplyScalar(1 + (R.life.pulseGain ?? 1.8) * L.pulse); }
      if (ring) { const th = R.thaw, uu = thawU(th, t); ring.visible = t >= th.t && uu < 1; if (ring.visible) { const r = th.r0 + (th.r1 - th.r0) * sm(uu); ring.scale.set(r, 1, r); ring.position.set(th.center[0], th.y ?? .25, th.center[1]); ring.material.opacity = .95 * (1 - sm((uu - .8) / .2)); } }
      for (const b of birds) b.visible = !!act && !!K[act].v.surface?.steps?.includes('birds');
      // frost words (frostCall): updated from their start on (the kit fixes its geometry at the first call); a hit grows + keeps its own block
      for (const q of frosts) { if (t < q.F.at - 1e-6) { if (q.root) q.root.visible = false; continue; } if (q.root) q.root.visible = true; q.fx.update(t, camera, H); }
      // ice blocks: at the frozen actor, hidden when the actor is not frozen (a window per actor); thaw shrinks them
      const wave = (b, w) => { const th = R.thaw; if (!th || !w || t < th.t || (w.to != null && w.to <= th.t)) return null; const d = Math.hypot(b.position.x - th.center[0], b.position.z - th.center[1]), tm = th.t + (th.dur ?? 1.5) * Math.min(1, Math.max(0, (d - th.r0) / (th.r1 - th.r0))); return t >= tm ? t - tm : null; };   // SUNSET fix round: the ring reaches the block
      const burst = (b, dt) => { if (dt < .1) { const k = 1 + .3 * sm(dt / .1); b.scale.set(k, k, k); b.visible = true; } else { const k = 1.3 * (1 - sm((dt - .1) / .12)); b.scale.set(k, k, k); b.visible = k > .01; } };
      blocks.forEach((b, i) => { const who = R.iceWho[i], w = iceState(R.ice ?? [], who, t), fr = frosts.find(q => q.F.to === who && q.F.mode === 'hit'), thaw = !R.thaw && w?.melt != null && t >= w.melt;
        if (fr && t >= fr.F.at - 1e-6) { const wv = wave(b, w ?? {to: null}); if (wv != null) { burst(b, wv); return; } if (thaw) { b.scale.y = Math.max(0, 1 - (t - w.melt) / .5); b.visible = b.scale.y > 0; } return; }   // the frost event drives its own block
        if (!w) { b.visible = false; return; }
        const r = roots[who]; if (!r) { b.visible = false; return; }
        b.position.set(r.position.x, r.position.y - .05, r.position.z); b.rotation.y = r.rotation.y; b.userData.frostRest ??= 1; b.scale.set(1, thaw ? Math.max(0, 1 - (t - w.melt) / .5) : 1, 1); b.visible = b.scale.y > 0;
        const wv = wave(b, w); if (wv != null) burst(b, wv); });
      // kit cameras (the Giant kit's own solved shots): shoulder / mouth / ecu / plaza, through the engine's post (same camera object)
      const gc = shot.giant?.cam, k = act ? K[act] : null;
      if (k && gc && gc !== 'frameC') {
        const c0 = new T.Vector3(...C.position), eyeMid = eyeOf(k, 0).clone().add(eyeOf(k, 1)).multiplyScalar(.5), S = k.S, kit = R.kit[gc] ?? {}; let pos, tgt, fov = kit.fov ?? 40, aspect = W / H;
        if (gc === 'shoulder') { const heroR = roots[shot.giant.who ?? 'hero'], hb = new T.Box3().setFromObject(heroR), hh = hb.max.y - hb.min.y, hp = heroR.position, headW = new T.Vector3(hp.x, hb.min.y + hh * (kit.headAt ?? .78), hp.z);
          const uu = (kit.alongC ? headW.clone().sub(c0) : eyeMid.clone().sub(headW)).setY(0).normalize(), sd = new T.Vector3(-uu.z, 0, uu.x), back = kit.backFrac ? kit.backFrac * Math.hypot(headW.x - c0.x, headW.z - c0.z) : kit.back ?? 5;
          pos = headW.clone().addScaledVector(uu, -back).addScaledVector(sd, kit.side ?? 1.6).add(new T.Vector3(0, kit.up ?? .4, 0)); if (kit.absY !== undefined) pos.y = c0.y + kit.absY;
          const dd = eyeMid.clone().sub(pos), ang = Math.atan((.5 - (kit.eyesY ?? .3)) * 2 * Math.tan(fov * Math.PI / 360)), ax = new T.Vector3().crossVectors(dd, new T.Vector3(0, 1, 0)).normalize(); tgt = pos.clone().add(dd.applyAxisAngle(ax, -ang)); }
        else if (gc === 'mouth') { const mouth = new T.Vector3(...k.mouth); tgt = mouth.clone().lerp(eyeMid, .45); const span = eyeMid.distanceTo(mouth) * 2.6, d = c0.distanceTo(tgt); pos = c0.clone(); fov = 2 * Math.atan(span / 2 / d) * 180 / Math.PI; }
        else if (gc === 'ecu') { const sep = eyeOf(k, 0).distanceTo(eyeOf(k, 1)), er = k.v.eyeR ?? .03, erW = (k.erW ?? er * S), dC = c0.distanceTo(eyeMid) * (kit.dist ?? 1); pos = eyeMid.clone().addScaledVector(c0.clone().sub(eyeMid).normalize(), dC);
          tgt = eyeMid.clone().add(new T.Vector3(0, (kit.lift ?? .5) * erW, 0)); const hf = 2 * Math.atan((sep + 2 * erW) * (kit.pad ?? 1.25) / 2 / dC); fov = 2 * Math.atan(Math.tan(hf / 2) / aspect) * 180 / Math.PI; }
        else { const fwd = eyeMid.clone().sub(c0).setY(0).normalize(), sd = new T.Vector3(-fwd.z, 0, fwd.x); pos = c0.clone().addScaledVector(sd, kit.lat ?? 0).add(new T.Vector3(0, kit.up ?? 0, 0));
          const lo = k.G.localToWorld(new T.Vector3(0, kit.fit[0], k.v.head.c[2])), hi = k.G.localToWorld(new T.Vector3(0, kit.fit[1], k.v.head.c[2])), mid = lo.clone().add(hi).multiplyScalar(.5);
          const a0 = Math.atan2(lo.y - pos.y, Math.hypot(lo.x - pos.x, lo.z - pos.z)), a1 = Math.atan2(hi.y - pos.y, Math.hypot(hi.x - pos.x, hi.z - pos.z)); fov = (a1 - a0) * 180 / Math.PI * (kit.margin ?? 1.15); tgt = mid; }
        if (R.life) { const e = sm(u), lt = t - (shot.at ?? 0), dist = pos.distanceTo(tgt);   // SUNSET fix round: eased push (8 %), crash-zoom on its word, handheld micro-drift (angular, ±0.12°)
          pos.addScaledVector(tgt.clone().sub(pos), (shot.gpush ?? .08) * e);
          if (shot.move === 'crashZoom' && shot.zoomAt != null) { const kz = Math.min(1, Math.max(0, (lt - shot.zoomAt) / .1)); fov *= 1 - (shot.crashK ?? .42) * (1 - (1 - kz) ** 3); }
          const a = (shot.shake ?? .0021) * dist, ph = (shot.seed ?? 1) * 1.7; tgt.add(new T.Vector3(a * (Math.sin(t * 1.3 + ph) + .5 * Math.sin(t * 2.9 + 2 * ph)), a * .7 * (Math.sin(t * 1.1 + 3 * ph) + .4 * Math.sin(t * 3.7 + ph)), 0)); }
        else pos.addScaledVector(tgt.clone().sub(pos), .05 * u);   // a slow 5 % push over the shot (the kit shots are static stills)
        camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(tgt); camera.fov = fov; camera.aspect = aspect; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld(true);
      // the IT mark (itMark + itMarkAt): pure in t
      for (const m of marks) { const s = FL.itMarkAt(m.ev, t), g = m.word.group, kk = K[m.M0.preset]; g.visible = s.on && act === m.M0.preset;
        if (g.visible) { g.scale.setScalar(s.scale); g.lookAt(camera.position);
          for (const x of m.mats) { if (x.u?.uRimC) x.u.uRimC.value.copy(x.rim0).multiplyScalar(s.glow * (m.M.rim ?? 1)); if (x.m.emissiveIntensity !== undefined) x.m.emissiveIntensity = x.e0 * (.35 + .65 * s.glow) * (m.M.emissive ?? 1);
            if (m.M.white && x.m.emissive && !x.m.transparent) { x.m.color.copy(x.c0).lerp(W1, m.M.white); x.m.emissive.copy(x.em0).lerp(W1, m.M.white); if (m.M.albedo) x.m.color.multiplyScalar(m.M.albedo); } } } }
    }};
  return reel;
}
