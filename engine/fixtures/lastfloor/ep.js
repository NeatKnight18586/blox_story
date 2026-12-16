// engine/fixtures/lastfloor/ep.js: the REEL driver for THE LAST FLOOR (opt-in, `&ep=<segment spec>` on hookworld.html / rig3c.html).
// One pipeline (LESSONS 0): brief2spec (preset lastfloor) → episode.json → segments (one page per location) → render.js / plan.js.
// Each shot names a SETUP = an existing, approved tile of the page (hook rows R1a/R2b/R3b, tier sets, giant rig3c tiles). The driver
// calls the tile once per shot (or every frame when the move is the tile's own, `tile`), then lays the preset camera move on top
// (engine/presets/lastfloor.js camMove) and an optional pose. Nothing here is look-dev: the page's own draw renders the frame.
// window.__episode = {ready, renderFrame(f, w, h), planShot(i, w, h), shots}
import {camMove, tileAt, SETUPS, TIERLIGHT} from '../../presets/lastfloor.js';
import {CLOUDTONE, toneDeck} from '../../../parts/tierdeck.js';
import {layoutShots} from '../../timeline.js';
import {samplePose, applyPoseSample, PIVOTS} from '../../poses.js';
import {cutPose, frameLow, subjectShare, GNEEF} from '../../presets/gneefcam.js';   // REEL 2 (opt-in spec.camera 'gneef'): docs/CAMERA.md
import {fgPlace} from '../../cine.js';
import {dofOfSize} from '../../lookv3.js';

// host = {T, renderer, camera, scene, TILES, have, errors, defaultU(id), prep(w, h), draw(w, h, r), clearance(), kcloud(), visibility(subjects, min), boxOf(o), actors()}
export async function installEpisode(host) {
  const {T, renderer, camera, TILES, have} = host, Q = new URLSearchParams(location.search);
  const spec = await (await fetch(new URL('/' + Q.get('ep').replace(/^\/+/, ''), location.origin))).json();
  if (spec.camera === 'layout') { const {installLayout} = await import('./eplayout.js'); return installLayout(host, spec); }   // BOARD REEL (opt-in): the board copied (engine/lflayout.js)
  const shots = layoutShots(spec), fps = spec.fps ?? 30, mine = s => (s.loc ?? spec.locations?.[0] ?? spec.location) === spec.location;
  let cur = null;   // {key, r, P, dist}
  const shotAt = f => shots.findLast(s => f >= s.start) ?? shots[0];
  const uOf = (s, f) => s.frames > 1 ? Math.min(1, Math.max(0, (f - s.start) / (s.frames - 1))) : 0;
  function missingOf(id) { const t = TILES[id]; if (!t) return `tile ${id} is not on this page`; const m = t.need.filter(k => !have[k]); return m.length ? `missing asset(s) for ${id}: ${m.join(', ')}` : null; }
  function close() { if (cur) { try { cur.r?.after?.(); } catch (e) { host.errors.push('after: ' + e.message); } if (cur.undo) for (const f of cur.undo.reverse()) f(); } cur = null; }
  // ---- REEL 2 (opt-in spec.camera === 'gneef'): the cut's camera recipe (docs/CAMERA.md) on the setup's tile ---------------------------------------
  const GN = spec.camera === 'gneef', CINE = GN && spec.post === 'cine', roleActors = {};
  if (GN) { const need = new Set(); for (const s of shots.filter(mine)) { if (s.swap) need.add(s.swap); for (const w of s.with ?? []) need.add(w.role); if (SETUPS[s.setup]?.actor === 'hero' || s.subject === 'hero') need.add('hero'); }
    for (const role of need) { try { roleActors[role] = role === 'hero' ? host.actors().hero : await host.castActor(role); } catch (e) { host.errors.push(`cast ${role}: ${e.message}`); } } }
  // CLOUDTONE (opt-in, REEL 2 fix 6): the tier islands on this page retoned once (darker belly, off-white lit top, warm Gold) so they read as cloud, not snow
  if (GN) { const isl = [], CT = host.cloudTone ?? CLOUDTONE; host.scene.traverse(o => { const m = /^deckisland-(\w+)$/.exec(o.name ?? ''); if (m && CT[m[1]]) isl.push([o, m[1]]); }); for (const [o, k] of isl) toneDeck(T, o, CT[k]); }
  const PROPS = {};   // existing in-repo props, built once per page (parts/tierprops.js puddles, parts/sets4/props6.js photoFrame2, parts/sets4/props7.js crate)
  async function propOf(kind) { if (PROPS[kind]) return PROPS[kind]; let g = null;
    if (kind === 'puddles') g = (await import('../../../parts/tierprops.js')).puddles(T, [[1.6, 0, .8, 1.1], [-1.4, 0, 1.6, .8], [.3, 0, 2.6, .6]]);
    else if (kind === 'frames') { const P6 = await import('../../../parts/sets4/props6.js'); g = new T.Group(); g.name = 'prop-frames'; for (let k = 0; k < 5; k++) { const f = P6.photoFrame2(k); f.position.set((k - 2) * 2.9, 3.4 + (k % 2) * .25, 0); f.rotation.z = (k - 2) * .02; g.add(f); }
      const board = new T.Mesh(new T.BoxGeometry(15.5, 5.2, .3), new T.MeshStandardMaterial({color: '#7a5a3c', roughness: .9})); board.position.set(0, 3.5, -.25); g.add(board); for (const x of [-7.4, 7.4]) { const post = new T.Mesh(new T.BoxGeometry(.35, 6.2, .35), board.material); post.position.set(x, 3.1, -.25); g.add(post); } }
    else if (kind === 'crate') { const P7 = await import('../../../parts/sets4/props7.js'); g = new T.Group(); g.name = 'prop-crate'; for (const [x, z, s] of [[0, 0, 1.6], [1.8, .3, 1.3], [.9, 1.6, 1.1]]) { const c = P7.crate({size: s}); c.position.set(x, 0, z); g.add(c); } }
    else if (kind === 'banners') { const {smallProp} = await import('../../../parts/props.js'); g = new T.Group(); g.name = 'prop-banners'; for (let k = 0; k < 3; k++) { const b = smallProp('banner', k + 1, {color: k % 2 ? '#e7b53a' : '#f0c75a', h: 5}); b.scale.setScalar(1.5); b.position.set((k - 1) * 4.2, 0, -Math.abs(k - 1) * .8); g.add(b); } }   // Gold tier trims (fix list 6: gold banners, in-repo props)
    if (!g) throw new Error(`unknown prop "${kind}" (puddles | frames | crate | banners)`); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.visible = false; host.scene.add(g); return (PROPS[kind] = g); }
  if (GN) for (const k of new Set(shots.filter(mine).flatMap(s => s.props ?? []))) { try { await propOf(k); } catch (e) { host.errors.push(e.message); } }
  const FGZ = {leaves: {size: 1.6, k: .22}, rope: {size: 4.2, k: .55}, rail: {size: 4.4, k: .55}, post: {size: 9, k: 1.1}, crowd: {size: 3.5, k: .5}, lantern: {size: 1.7, k: .2}};   // nominal element size (studs) → share k of the frame height at its depth
  const FGM = {}; let buildFg = null; if (GN) { try { buildFg = (await import('../../cinelook.js')).buildFgElement; } catch (e) { host.errors.push('fg: ' + e.message); } }
  const fgOf = kind => { if (!FGM[kind] && buildFg) { FGM[kind] = buildFg(kind);
      FGM[kind].traverse(o => { if (!o.isMesh || !o.material?.color) return; const m = o.material.clone(); m.side = T.DoubleSide; m.emissive = m.color.clone().multiplyScalar(.5); m.emissiveIntensity = 1; o.material = m; });   // REEL 2: the fg element self-lit (never a black silhouette against the sky)
      host.scene.add(FGM[kind]); } return FGM[kind] ?? null; };
  const W3 = o => o.getWorldPosition(new T.Vector3());
  const rc = new T.Raycaster();
  // borrow an actor into a parent at a local pose (restored when the cut closes)
  function borrow(A, parent, pos, quat, undo) { const was = {parent: A.root.parent, p: A.root.position.clone(), q: A.root.quaternion.clone(), v: A.root.visible}; parent.add(A.root); A.root.position.copy(pos); A.root.quaternion.copy(quat); A.root.visible = true;
    undo.push(() => { (was.parent ?? host.scene).add(A.root); A.root.position.copy(was.p); A.root.quaternion.copy(was.q); A.root.visible = was.v; }); }
  function subjectOf(A) { A.root.updateMatrixWorld(true); const b = new T.Box3().setFromObject(A.root), c = b.getCenter(new T.Vector3()); return {foot: [c.x, b.min.y, c.z], H: b.max.y - b.min.y, headW: (b.max.y - b.min.y) * .24, center: c, box: b}; }
  function setupGN(s, f, w, h, u, id) {
    const key = `${s.id}|${id}`; host.prep(w, h); if (cur?.key === key) for (const o of cur.hide ?? []) o.visible = false;   // prep shows the hero again every frame: a swapped-out actor stays hidden for the whole cut
    if (!cur || cur.key !== key) {
      close(); const u0 = SETUPS[id]?.u ? (host.defaultU(id) ?? 0) : host.defaultU(id), r = TILES[id].f(u0); camera.updateMatrixWorld(true); const undo = [];
      const A0 = actorOf(id), staged = [], hide = [];
      // the cast: the beat's role in the setup actor's place (same parent, same spot), then `with` roles beside it
      let A = A0; const roleA = s.swap ? roleActors[s.swap] : null;
      if (roleA && A0 && roleA !== A0) { borrow(roleA, A0.root.parent ?? host.scene, A0.root.position, A0.root.quaternion, undo); const v0 = A0.root.visible; A0.root.visible = false; hide.push(A0.root); undo.push(() => { A0.root.visible = v0; }); A = roleA; }
      else if (s.swap && !roleA) throw new Error(`${s.id}: cast role ${s.swap} was not built on this page`);
      if (A) staged.push(A);
      // `with` roles: beside the subject as seen from the lens (camera right × side, a step behind it), placed once the lens direction is known (below)
      const withs = (s.with ?? []).map(wi => ({wi, B: roleActors[wi.role]})).filter(({B}) => B && A && B !== A);
      const placeWiths = dirW => { const par = A.root.parent ?? host.scene, Aw = A.root.getWorldPosition(new T.Vector3()), right = new T.Vector3(dirW.z, 0, -dirW.x).normalize();   // dirW: subject → lens (horizontal)
        withs.forEach(({wi, B}, k) => { const sd = wi.side === 'left' ? 1 : -1, wpos = Aw.clone().addScaledVector(right, sd * 2.5).addScaledVector(dirW, -.9 - .4 * k), lp = par.worldToLocal(wpos.clone()); lp.y = A.root.position.y;
          borrow(B, par, lp, A.root.quaternion, undo); staged.push(B); }); };
      // the camera: the tile's own pose, or the LOW reframe on the subject actor
      let P = {position: camera.position.toArray(), target: camera.position.clone().addScaledVector(camera.getWorldDirection(new T.Vector3()), r.focus ?? 50).toArray(), fov: camera.fov}, dist = r.focus ?? 50, info = {};
      const S = A ? subjectOf(A) : null;
      if (s.frame && S) { const cp = camera.position.clone(); let dir0 = new T.Vector3(cp.x - S.center.x, 0, cp.z - S.center.z); if (s.frame.town && host.townCenter?.()) { const tc = host.townCenter(); dir0 = new T.Vector3(S.center.x - tc.x, 0, S.center.z - tc.z); }
        if (dir0.lengthSq() < 1e-6) dir0.set(0, 0, 1); dir0.normalize();
        // camera collision (REEL 2 fix round): per candidate angle, nothing between the aim point and the lens (the lens comes in front of the first surface,
        // never nearer than 2.4 studs to the aim point) and the lens >= .6 stud from any surface (host.clearance); the asked angle first, then ± 35 / 70 / 180°
        const occ = host.occluders?.() ?? [], Y = new T.Vector3(0, 1, 0);
        const tryAz = az => { const dir = dir0.clone().applyAxisAngle(Y, az * Math.PI / 180), L = frameLow({foot: S.foot, H: S.H, headW: S.headW, dir: [dir.x, dir.z]}, s.frame.size, s.frame.height, w / h);
          const aim = new T.Vector3(...L.target), cam = new T.Vector3(...L.position), d0 = cam.distanceTo(aim); let pos = cam, hit = null;
          if (occ.length) { rc.set(aim, cam.clone().sub(aim).normalize()); rc.far = d0; hit = rc.intersectObjects(occ, false).find(x => { for (let o = x.object; o; o = o.parent) if (!o.visible) return false; return !staged.some(B => { for (let o = x.object; o; o = o.parent) if (o === B.root) return true; return false; }); }) ?? null;   // hidden objects (a swapped-out actor) never block
            if (hit && hit.distance < d0) pos = aim.clone().addScaledVector(cam.clone().sub(aim).normalize(), Math.max(2.4, hit.distance - .8)); else hit = null; }
          camera.position.copy(pos); camera.updateMatrixWorld(true); const cm = host.clearance?.()?.min, clear = cm == null || cm === '>4' ? 4 : cm;
          return {az, dir, L, aim, pos, ratio: Math.min(1, pos.distanceTo(aim) / d0), clear, hit}; };
        const az0 = s.frame.az ?? 0; let best = null;
        for (const az of [az0, -az0, az0 + 35, az0 - 35, az0 + 70, az0 - 70, az0 + 180]) { const c = tryAz(az); c.score = c.ratio + Math.min(1, c.clear / .6); if (!best || c.score > best.score) best = c; if (c.ratio >= .85 && c.clear >= .6) { best = c; break; } }
        camera.position.copy(cp); camera.updateMatrixWorld(true);
        const dir = best.dir, L = best.L, pos = best.pos, aim = best.aim;
        placeWiths(dir);
        // the actors with a verb turn to the lens (a 3/4 turn: 25° off), so the face reads
        const away = B => new T.Vector3(0, 0, 1).applyQuaternion(B.root.getWorldQuaternion(new T.Quaternion())).setY(0).normalize().dot(dir) < -.2;   // the subject faces away from the lens
        for (const B of staged) if (s.pose || B !== A || away(B)) { const yaw = Math.atan2(dir.x, dir.z) + (B === A ? .44 : -.3); const lp = B.root.position.clone(); B.root.rotation.set(0, yaw - (B.root.parent?.getWorldQuaternion ? new T.Euler().setFromQuaternion(B.root.parent.getWorldQuaternion(new T.Quaternion()), 'YXZ').y : 0), 0); B.root.position.copy(lp); }
        if (best.hit) { info.collide = +best.hit.distance.toFixed(1); info.hit = (best.hit.object.name || '?') + '<' + (best.hit.object.parent?.name || '?') + '<' + (best.hit.object.parent?.parent?.name || '?'); }
        if (best.az !== az0) info.az = best.az; info.clear = best.clear;
        P = {position: pos.toArray(), target: L.target, fov: L.fov}; dist = pos.distanceTo(aim); info.upDeg = L.upDeg; info.size = L.size; }
      else { if (A && withs.length) placeWiths(camera.position.clone().sub(A.root.getWorldPosition(new T.Vector3())).setY(0).normalize());
        const fwd = camera.getWorldDirection(new T.Vector3()), ds = [...(r.subjects ?? []), ...(A ? [A.root] : [])].map(o => host.boxOf(o)).filter(b => !b.isEmpty()).map(b => b.getCenter(new T.Vector3()).sub(camera.position).dot(fwd)).filter(d => d > 0);
        if (ds.length) dist = Math.max(4, Math.min(...ds)); P.target = camera.position.clone().addScaledVector(fwd, dist).toArray(); }
      // props by the subject (world-fixed for the cut): in front of / beside the subject, on its ground
      for (const k of s.props ?? []) { const g = PROPS[k]; if (!g || !S) continue; const toCam = new T.Vector3(P.position[0] - S.center.x, 0, P.position[2] - S.center.z).normalize(), side = new T.Vector3(toCam.z, 0, -toCam.x);
        const at = k === 'puddles' ? new T.Vector3(...S.foot).addScaledVector(toCam, .6) : k === 'frames' ? new T.Vector3(...S.foot).addScaledVector(toCam, -3.2).addScaledVector(side, -1.5) : k === 'banners' ? new T.Vector3(...S.foot).addScaledVector(toCam, -5.5) : new T.Vector3(...S.foot).addScaledVector(side, 2.6).addScaledVector(toCam, -.4);
        g.position.copy(at); g.rotation.set(0, Math.atan2(toCam.x, toCam.z), 0); g.visible = true; undo.push(() => { g.visible = false; }); }
      // the foreground layer (world-fixed at the cut's first camera: parallax), on the non-subject third
      let fgk = null; if (s.cam?.fg) { const g = fgOf(s.cam.fg); if (g) { const ndc = S ? new T.Vector3(...S.foot).setY(S.foot[1] + S.H * .7) : null; let sx = 0; if (ndc) { const c2 = camera.clone(); c2.position.set(...P.position); c2.fov = P.fov; c2.aspect = w / h; c2.updateProjectionMatrix(); c2.lookAt(...P.target); c2.updateMatrixWorld(true); sx = ndc.clone().project(c2).x; }
        // REEL 2 scale: the element sits at ~0.3 × the subject distance (well in front of the focus: the DOF blurs it) and spans FGK of the frame height there
        const z = Math.min(8, Math.max(1.6, dist * .3)), pl = fgPlace(s.cam.fg, {...P, position: P.position, target: P.target}, sx, w / h), FG0 = FGZ[s.cam.fg] ?? FGZ.leaves, cz = pl.cameraSpace[2] || -1, k = z / -cz;
        const fwd = new T.Vector3(...P.target).sub(new T.Vector3(...P.position)).normalize(), rt = new T.Vector3().crossVectors(fwd, new T.Vector3(0, 1, 0)).normalize(), up = new T.Vector3().crossVectors(rt, fwd);
        const at = new T.Vector3(...P.position).addScaledVector(fwd, z).addScaledVector(rt, pl.cameraSpace[0] * k).addScaledVector(up, pl.cameraSpace[1] * k), Hf = 2 * z * Math.tan(P.fov * Math.PI / 360);
        g.position.copy(at); g.scale.setScalar(Hf * FG0.k / FG0.size); g.lookAt(...P.position); g.visible = true; fgk = s.cam.fg; undo.push(() => { g.visible = false; }); } }
      cur = {key, r, P, id, dist, undo, staged, hide, A, base: staged.map(B => ({B, position: B.root.position.toArray(), yaw: B.root.rotation.y})), info: {...info, fg: fgk, H: S?.H ?? null, footY: S?.foot?.[1] ?? null}};
    }
    // acting: the cut's verb on the subject (and a partner beside it), sampled in time (never one held pose)
    if (s.pose) for (const [k, b] of cur.base.entries()) { const verb = k === 0 ? s.pose : (s.pose === 'holdHands' ? 'holdHands' : 'idle'); applyPoseSample(b.B, samplePose(verb, (f - s.start) / fps + k * .37), {position: b.position, yaw: b.yaw}); b.B.root.updateMatrixWorld(true); }
    const Pm = cutPose(cur.P, s.cam ?? {move: 'push', amt: .05}, u, cur.dist);
    camera.position.fromArray(Pm.position); camera.up.set(0, 1, 0); camera.lookAt(...Pm.target); camera.fov = Pm.fov; if (Pm.roll) camera.rotateZ(Pm.roll * Math.PI / 180);
    camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); host.scene.updateMatrixWorld(true);
    const grow = Pm.position.map((v, i) => v - cur.P.position[i]), dNow = Math.max(.5, cur.dist - Math.hypot(...grow) * (s.cam?.move === 'pull' ? -1 : 1));
    return {u, id, r: {...cur.r, focus: dNow}, post: CINE ? {dofK: dofOfSize(s.cam?.size ?? s.size), focus: dNow, bloom: 1, ...(TIERLIGHT[s.light] ?? {})} : null};
  }
  function cutInfo(s) { return cur ? {setup: s.setupKey ?? s.setup, ...cur.info, share: cur.info.H ? subjectShare(cur.info.H, cur.dist, camera.fov) : null, camY: +camera.position.y.toFixed(1), camAbove: cur.info.footY != null ? +(camera.position.y - cur.info.footY).toFixed(2) : null, near: nearActors(), trimK: cur.trimK ?? null} : null; }
  // report only: every visible cast actor within 12 studs of the lens (name, distance, in front of the lens y/n)
  function nearActors() { const out = [], fwd = camera.getWorldDirection(new T.Vector3()), L = [['hero', host.actors().hero], ...Object.entries(roleActors)]; const seen = new Set();
    for (const [n, B] of L) { if (!B?.root || seen.has(B)) continue; seen.add(B); let v = true; for (let o = B.root; o; o = o.parent) if (!o.visible) v = false; if (!v) continue; const c = new T.Box3().setFromObject(B.root).getCenter(new T.Vector3()), d = c.distanceTo(camera.position); if (d < 12) out.push(`${n} ${d.toFixed(1)}${c.clone().sub(camera.position).dot(fwd) > 0 ? '' : ' behind'}`); } return out; }
  function setup(s, f, w, h) {
    const u = uOf(s, f), id = tileAt(s, u), miss = missingOf(id); if (miss) throw new Error(`${s.id}: ${miss}`);
    if (GN) return setupGN(s, f, w, h, u, id);
    const own = s.move === 'tile' && SETUPS[id]?.u, key = `${s.id}|${id}|${own ? f : ''}`;
    host.prep(w, h);
    if (!cur || cur.key !== key) {
      close(); const u0 = own ? u : (SETUPS[id]?.u ? (host.defaultU(id) ?? 0) : host.defaultU(id));
      const r = TILES[id].f(u0); camera.updateMatrixWorld(true);
      const fwd = camera.getWorldDirection(new T.Vector3()); let dist = r.focus ?? 50;
      // the move's scale = the NEAREST subject's distance along the lens (a push closes in on the hero, not on the 1000-stud stalk behind him)
      const ds = (r.subjects ?? []).map(o => host.boxOf(o)).filter(b => !b.isEmpty()).map(b => b.getCenter(new T.Vector3()).sub(camera.position).dot(fwd)).filter(d => d > 0);
      if (ds.length) dist = Math.max(4, Math.min(...ds));
      const Ab = actorOf(id) && host.boxOf(actorOf(id).root), da = Ab && !Ab.isEmpty() ? Ab.getCenter(new T.Vector3()).sub(camera.position).dot(fwd) : 0; if (da > 0) dist = Math.max(4, da);   // the setup's actor first
      const P = {position: camera.position.toArray(), target: camera.position.clone().addScaledVector(fwd, dist).toArray(), fov: camera.fov};
      cur = {key, r, P, id, base: null};
      // pose (opt-in per shot): the setup's actor re-posed where the tile put it (same root position / yaw)
      const A = actorOf(id); if (A && s.pose) cur.base = {position: A.root.position.toArray(), yaw: A.root.rotation.y};
    }
    const A = actorOf(cur.id); if (A && s.pose && cur.base) { applyPoseSample(A, samplePose(s.pose, (f - s.start) / fps), cur.base); A.root.updateMatrixWorld(true); }
    if (!own && s.move !== 'tile') { const Pm = camMove(cur.P, s.move, u); camera.position.fromArray(Pm.position); camera.lookAt(...Pm.target); camera.fov = Pm.fov; }
    camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); host.scene.updateMatrixWorld(true);
    return {u, id, r: cur.r};
  }
  function actorOf(id) { const a = host.actors(), S = SETUPS[id]; if (!S?.actor) return null; const x = S.actor === 'kid' ? a.kids?.[S.tier] : a.hero; return x?.root?.visible !== false ? x : null; }
  function renderFrame(f, w, h) { const t0 = performance.now(), s = shotAt(f); if (!mine(s)) throw new Error(`frame ${f} (${s.id}) is not on page ${spec.location}`);
    const {r, post} = setup(s, f, w, h); renderer.info.reset?.(); drawCut(w, h, r, post);
    return {ms: Math.round(performance.now() - t0), shot: s.id, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls, ...(GN ? {cut: cutInfo(s), cam: camera.position.toArray().map(v => +v.toFixed(1))} : {})}; }
  // limbs: the pivots ride the root; a limb is DETACHED when its pivot left its rest socket (offset > 0.3 stud)
  function limbGap(A) { if (!A?.pivots) return null; let worst = 0, at = null; for (const p of PIVOTS) { const pv = A.pivots[p], rest = A.restPositions?.[p]; if (!pv || !rest) continue; const d = pv.position.distanceTo(new T.Vector3(...rest)) * (A.root.scale.y || 1); if (d > worst) { worst = d; at = p; } } return {gap: +worst.toFixed(3), at}; }
  // REEL 2 (post 'cine'): the cut's exposure is lifted once (first frame drawn) when its luma mean is under .41, so no cut sits under the CAMERA.md floor (.38)
  function drawCut(w, h, r, post) { if (!post || !cur) return host.draw(w, h, r, post); const t0 = post.trim ?? 1; host.draw(w, h, r, {...post, trim: t0 * (cur.trimK ?? 1)});
    if (cur.trimK == null) { const m = luma(36, 64).mean; cur.trimK = m < .41 ? +Math.min(1.7, Math.pow(.44 / Math.max(m, .05), 1.3)).toFixed(3) : 1; if (cur.trimK > 1) host.draw(w, h, r, {...post, trim: t0 * cur.trimK}); } }
  function luma(w, h) { const c = renderer.domElement, g = document.createElement('canvas'); g.width = w; g.height = h; const x = g.getContext('2d'); x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data;
    let s = 0, s2 = 0, n = w * h, white = 0; for (let i = 0; i < n; i++) { const v = (.2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]) / 255; s += v; s2 += v * v; if (v > .93) white++; } const m = s / n; return {mean: +m.toFixed(3), std: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(3), white: +(white / n).toFixed(3)}; }
  // plan gates for one shot (first / middle / last frame). HARD: missing tile / asset (named), camera inside geometry, black / flat frame, detached limb. SOFT: the rest.
  function planShot(i, w = 180, h = 320) { const s = shots[i], hard = [], soft = [], frames = [];
    for (const f of [s.start, s.start + Math.floor(s.frames / 2), s.start + s.frames - 1]) {
      let g; try { const {id, r, post} = setup(s, f, w, h); drawCut(w, h, r, post); const L = luma(90, 160), cl = host.clearance(), kc = host.kcloud?.() ?? null, A = actorOf(id), lg = limbGap(A);
        const vis = r.subjects?.length ? host.visibility(r.subjects, r.min ?? 0) : null;
        g = {f, tile: id, ...(GN ? {cut: cutInfo(s)} : {}), luma: L, clear: cl.min, kcloud: kc?.clear ?? null, vis: vis && {coverage: vis.coverage, unoccluded: vis.unoccluded, min: vis.min}, limb: lg, cam: camera.position.toArray().map(v => +v.toFixed(1))};
        if (L.mean < .04 || L.std < .012) hard.push(`black / empty frame at ${f} (${id}: luma mean ${L.mean}, std ${L.std})`);
        if (typeof cl.min === 'number' && cl.min < .3) hard.push(`camera inside geometry at ${f} (${id}: nearest surface ${cl.min} stud)`);
        else if (typeof cl.min === 'number' && cl.min < 2) soft.push(`camera clearance ${cl.min} < 2 studs at ${f} (${id})`);
        if (lg && lg.gap > .3) hard.push(`detached limb at ${f} (${id}: ${lg.at} ${lg.gap} stud off its socket)`);
        if (kc && kc.pass === false) soft.push(`K-CLOUD clearance ${kc.clear} < 2 at ${f} (${id})`);
        if (vis && !vis.pass) soft.push(`visibility at ${f} (${id}): coverage ${vis.coverage} (min ${vis.min}), unoccluded ${vis.unoccluded}`);
        if (L.white > .3) soft.push(`white-out ${(L.white * 100).toFixed(0)} % at ${f} (${id})`);
        if (L.mean < .12 || L.mean > .8) soft.push(`luma mean ${L.mean} at ${f} (${id})`);
        if (GN && L.mean < .38) soft.push(`luma ${L.mean} < .38 (CAMERA.md: never murky) at ${f} (${id})`); }
      catch (e) { hard.push(String(e.message)); g = {f, error: e.message}; }
      frames.push(g); }
    close(); return {id: s.id, loc: spec.location, setup: s.setup, then: s.then ?? null, move: s.move, hard: [...new Set(hard)], soft: [...new Set(soft)], frames}; }
  const ep = {ready: true, location: spec.location, shots: shots.filter(mine).map(s => ({id: s.id, start: s.start, frames: s.frames, setup: s.setup})), renderFrame, planShot, index: id => shots.findIndex(s => s.id === id), errors: host.errors};
  window.__episode = ep; return ep;
}
