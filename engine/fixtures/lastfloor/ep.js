// engine/fixtures/lastfloor/ep.js: the REEL driver for THE LAST FLOOR (opt-in, `&ep=<segment spec>` on hookworld.html / rig3c.html).
// One pipeline (LESSONS 0): brief2spec (preset lastfloor) → episode.json → segments (one page per location) → render.js / plan.js.
// Each shot names a SETUP = an existing, approved tile of the page (hook rows R1a/R2b/R3b, tier sets, giant rig3c tiles). The driver
// calls the tile once per shot (or every frame when the move is the tile's own, `tile`), then lays the preset camera move on top
// (engine/presets/lastfloor.js camMove) and an optional pose. Nothing here is look-dev: the page's own draw renders the frame.
// window.__episode = {ready, renderFrame(f, w, h), planShot(i, w, h), shots}
import {camMove, tileAt, SETUPS} from '../../presets/lastfloor.js';
import {layoutShots} from '../../timeline.js';
import {samplePose, applyPoseSample, PIVOTS} from '../../poses.js';

// host = {T, renderer, camera, scene, TILES, have, errors, defaultU(id), prep(w, h), draw(w, h, r), clearance(), kcloud(), visibility(subjects, min), boxOf(o), actors()}
export async function installEpisode(host) {
  const {T, renderer, camera, TILES, have} = host, Q = new URLSearchParams(location.search);
  const spec = await (await fetch(new URL('/' + Q.get('ep').replace(/^\/+/, ''), location.origin))).json();
  const shots = layoutShots(spec), fps = spec.fps ?? 30, mine = s => (s.loc ?? spec.locations?.[0] ?? spec.location) === spec.location;
  let cur = null;   // {key, r, P, dist}
  const shotAt = f => shots.findLast(s => f >= s.start) ?? shots[0];
  const uOf = (s, f) => s.frames > 1 ? Math.min(1, Math.max(0, (f - s.start) / (s.frames - 1))) : 0;
  function missingOf(id) { const t = TILES[id]; if (!t) return `tile ${id} is not on this page`; const m = t.need.filter(k => !have[k]); return m.length ? `missing asset(s) for ${id}: ${m.join(', ')}` : null; }
  function close() { if (cur) { try { cur.r?.after?.(); } catch (e) { host.errors.push('after: ' + e.message); } } cur = null; }
  function setup(s, f, w, h) {
    const u = uOf(s, f), id = tileAt(s, u), miss = missingOf(id); if (miss) throw new Error(`${s.id}: ${miss}`);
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
    const {r} = setup(s, f, w, h); renderer.info.reset?.(); host.draw(w, h, r);
    return {ms: Math.round(performance.now() - t0), shot: s.id, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls}; }
  // limbs: the pivots ride the root; a limb is DETACHED when its pivot left its rest socket (offset > 0.3 stud)
  function limbGap(A) { if (!A?.pivots) return null; let worst = 0, at = null; for (const p of PIVOTS) { const pv = A.pivots[p], rest = A.restPositions?.[p]; if (!pv || !rest) continue; const d = pv.position.distanceTo(new T.Vector3(...rest)) * (A.root.scale.y || 1); if (d > worst) { worst = d; at = p; } } return {gap: +worst.toFixed(3), at}; }
  function luma(w, h) { const c = renderer.domElement, g = document.createElement('canvas'); g.width = w; g.height = h; const x = g.getContext('2d'); x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data;
    let s = 0, s2 = 0, n = w * h, white = 0; for (let i = 0; i < n; i++) { const v = (.2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]) / 255; s += v; s2 += v * v; if (v > .93) white++; } const m = s / n; return {mean: +m.toFixed(3), std: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(3), white: +(white / n).toFixed(3)}; }
  // plan gates for one shot (first / middle / last frame). HARD: missing tile / asset (named), camera inside geometry, black / flat frame, detached limb. SOFT: the rest.
  function planShot(i, w = 180, h = 320) { const s = shots[i], hard = [], soft = [], frames = [];
    for (const f of [s.start, s.start + Math.floor(s.frames / 2), s.start + s.frames - 1]) {
      let g; try { const {id, r} = setup(s, f, w, h); host.draw(w, h, r); const L = luma(90, 160), cl = host.clearance(), kc = host.kcloud?.() ?? null, A = actorOf(id), lg = limbGap(A);
        const vis = r.subjects?.length ? host.visibility(r.subjects, r.min ?? 0) : null;
        g = {f, tile: id, luma: L, clear: cl.min, kcloud: kc?.clear ?? null, vis: vis && {coverage: vis.coverage, unoccluded: vis.unoccluded, min: vis.min}, limb: lg, cam: camera.position.toArray().map(v => +v.toFixed(1))};
        if (L.mean < .04 || L.std < .012) hard.push(`black / empty frame at ${f} (${id}: luma mean ${L.mean}, std ${L.std})`);
        if (typeof cl.min === 'number' && cl.min < .3) hard.push(`camera inside geometry at ${f} (${id}: nearest surface ${cl.min} stud)`);
        else if (typeof cl.min === 'number' && cl.min < 2) soft.push(`camera clearance ${cl.min} < 2 studs at ${f} (${id})`);
        if (lg && lg.gap > .3) hard.push(`detached limb at ${f} (${id}: ${lg.at} ${lg.gap} stud off its socket)`);
        if (kc && kc.pass === false) soft.push(`K-CLOUD clearance ${kc.clear} < 2 at ${f} (${id})`);
        if (vis && !vis.pass) soft.push(`visibility at ${f} (${id}): coverage ${vis.coverage} (min ${vis.min}), unoccluded ${vis.unoccluded}`);
        if (L.white > .3) soft.push(`white-out ${(L.white * 100).toFixed(0)} % at ${f} (${id})`);
        if (L.mean < .12 || L.mean > .8) soft.push(`luma mean ${L.mean} at ${f} (${id})`); }
      catch (e) { hard.push(String(e.message)); g = {f, error: e.message}; }
      frames.push(g); }
    close(); return {id: s.id, loc: spec.location, setup: s.setup, then: s.then ?? null, move: s.move, hard: [...new Set(hard)], soft: [...new Set(soft)], frames}; }
  const ep = {ready: true, location: spec.location, shots: shots.filter(mine).map(s => ({id: s.id, start: s.start, frames: s.frames, setup: s.setup})), renderFrame, planShot, index: id => shots.findIndex(s => s.id === id), errors: host.errors};
  window.__episode = ep; return ep;
}
