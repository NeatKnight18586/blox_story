// engine/creature6rt.js — episode runtime for CREATURE6 cast entries (opt-in, E2-A1): a cast entry {creature6: 'cast/deer.json', origin | at,
// yaw, marks, clips: [[t, clip, {blend}]], stress, eyes: [[t, 'red' | 'gold', {dur}]], visible}. Loaded by engine/episode.js only when a
// spec has a creature6 entry; nothing else changes. Per frame: the clip pose (engine/creature6.js, antler lag), the eyes (red ↔ gold,
// timed), shot `unlit: true` → body black, eyes only. CARRY: an R6 cast entry with `carriedBy: [[t, {by, carry}] | [t, null]]` is seated
// on the creature's joint each frame (carrySolve: never floats, never cuts in); its own clip (e.g. 'cradled') keeps playing.
import * as T from 'three';
import {creatureLayout, creatureRegistry, jsonClips, sampleCreature, antlerLag, eyeState, carrySolve, RYXZ} from './creature6.js';
import {buildCreature6, applyCreatureSample} from '../avatar-style/creature6.js';
import {CLIPS} from './r6clips.js';

const D2R = Math.PI / 180, json = async (base, f) => (await fetch(new URL(f, base))).json();
export async function createCreatures6({spec, scene, base, tex = {}}) {
  const C = {}, kidFiles = new Set();
  for (const [name, c] of Object.entries(spec.cast ?? {})) { if (!c.creature6) continue;
    const data = await json(base, c.creature6); if (data.bodyKind !== 'creature6') throw Error(`creature6: ${c.creature6} has no bodyKind "creature6"`);
    const reg = creatureRegistry(data, CLIPS, data.clipsFile ? jsonClips(await json(base, data.clipsFile)) : {}), cr = buildCreature6(data, {name, tex, scale: c.scale ?? data.scale ?? 1});
    scene.add(cr.root); C[name] = {cr, reg, L: creatureLayout(data), data};
    for (const cs of Object.values(data.carries ?? {})) kidFiles.add(cs.kidFile ?? 'cast/clips/cradled.json'); }
  for (const f of kidFiles) for (const [k, v] of Object.entries(jsonClips(await json(base, f)))) CLIPS[k] ??= v;   // the carried kid's JSON clips (e.g. 'cradled') join the R6 library for this spec only
  const shotAt = (shots, FPS, t) => shots.findLast(s => Math.round(t * FPS) >= s.start);
  // E2-A1b rim: moon from above at night (a faint sky edge by day) + the NEAREST campfire (fx3), faded by its fire-out, a soft flicker
  const fires = (spec.fx3 ?? []).filter(e => e.kind === 'campfire'), sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const rimAt = (cr, at, t, sh) => { const R = cr.data.rim ?? {}, night = /night/i.test(sh?.look ?? spec.look4 ?? ''), moon = (night ? R.moon : R.sky) ?? (night ? [.32, .42, .66] : [.08, .08, .08]);
    let best = null; for (const e of fires) { const d = Math.hypot(e.at[0] - at[0], e.at[2] - at[2]); if (!best || d < best.d) best = {e, d}; }
    const e = best?.e, k = !e ? 0 : e.out && t >= e.out.at ? 1 - sm((t - e.out.at) / (e.out.dur ?? .6)) : 1, fl = 1 + .08 * Math.sin(t * 9.1) + .05 * Math.sin(t * 15.7), f = (R.fire ?? [1.6, .72, .3]).map(v => v * k * fl * (night ? 1 : .25));
    cr.setRim(moon, f, e ? [e.at[0], e.at[1] + 1.1 * (e.scale ?? 1), e.at[2]] : [0, -999, 0], night ? 1 : 0); };   // night: the boneWhite skull lift (E2-A1g)
  const last = {};
  return {
    names: Object.keys(C), get: n => C[n],
    // pose one creature at t: mark + clip pose + antler lag + eyes + unlit
    drive(name, x, t, {markAt, markOf, markPos, shots, FPS}) {
      const {cr, reg, L} = C[name], c = x.c, at = markAt(c, t), m = markOf(c, t), yaw = (m.yaw ?? 0) * D2R, tr = c.clips ?? [[0, 'idleBreath']], o = {seed: c.seed ?? 5, variant: c.variant ?? 0, phase: c.phase ?? null, stress: c.stress ?? []};
      const s = sampleCreature(tr, t, L, reg, o).sample, lag = antlerLag(tr, t, L, reg, o); s.pivots.antlers = s.pivots.antlers.map((v, i) => v + lag[i]);
      applyCreatureSample(cr, s, {position: at, yaw}); markPos[name] = [...at]; last[name] = {s, at, yaw};
      const sh = shotAt(shots, FPS, t); cr.setEyes(eyeState(cr.data.eyes, t, c.eyes)); cr.setUnlit(!!sh?.unlit);
      rimAt(cr, at, t, sh);
      if (c.visible !== undefined) { const v = Array.isArray(c.visible) ? (c.visible.findLast(k => k[0] <= t)?.[1] ?? true) : !!c.visible; cr.root.visible = v; }
      return at;
    },
    // after every actor is posed: seat carried R6 actors on their creature's joint (pure in t)
    carry(t, cast, out, markPos) {
      for (const [name, x] of Object.entries(cast)) { const cb = x.c?.carriedBy; if (!cb || !x.a?.root) continue; const k = cb.findLast(e => e[0] <= t)?.[1]; if (!k || !C[k.by] || !last[k.by]) continue;
        const {cr, L, data} = C[k.by], spec = {...data.carries[k.carry ?? 'cradle'], ...(k.spec ?? {})}, A = x.a, ks = A.root.scale.x / cr.root.scale.x, J5 = ['head', 'leftShoulder', 'rightShoulder', 'leftHip', 'rightHip'];
        // the kid's posed R6 sample, read back from its rig (pivot rotations + joint-mode offsets = pivot position − rest)
        const kid = {root: {dx: 0, dy: 0, dz: 0, lean: A.root.rotation.x, roll: A.root.rotation.z, yaw: 0}, pivots: Object.fromEntries(J5.map(j => [j, A.pivots[j].rotation.toArray().slice(0, 3)])),
          offsets: Object.fromEntries(J5.map(j => [j, A.pivots[j].position.toArray().map((v, i) => v - A.restPositions[j][i])]))};
        const sol = carrySolve(last[k.by].s, L, kid, A.build ?? 'youth', spec, ks), {at, yaw} = last[k.by], sc = cr.root.scale.x, cy = Math.cos(yaw), sy = Math.sin(yaw);
        const P = sol.p, w = [at[0] + (P[0] * cy + P[2] * sy) * sc, at[1] + P[1] * sc, at[2] + (-P[0] * sy + P[2] * cy) * sc];
        const Rw = new T.Matrix4().makeRotationY(yaw).multiply(new T.Matrix4().set(...sol.R[0], 0, ...sol.R[1], 0, ...sol.R[2], 0, 0, 0, 0, 1)).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(A.root.rotation.x, 0, A.root.rotation.z, 'YXZ')));
        A.root.position.set(...w); A.root.quaternion.setFromRotationMatrix(Rw); markPos[name] = w; out[name] = w; x.carried = sol.contact; }
    },
    // look v3: the creature's materials get the practical lights + rain wetness ('lit'); eyes / halos stay pure emissive
    patchV3(LV3, U) { for (const {cr} of Object.values(C)) for (const m of cr.body) { const mt = m.userData.mat0; if (!mt.userData.v3) LV3.patchMaterial(mt, U, 'lit'); } },
    tris: () => Object.fromEntries(Object.entries(C).map(([n, {cr}]) => [n, cr.tris()])),
  };
}
export {RYXZ};
