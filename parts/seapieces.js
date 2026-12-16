// parts/seapieces.js — SEA-ROPE HOOK PIECES (opt-in `spec.seaPieces`, mounted by parts/seawire.js after the cast). Small, data-driven, STATELESS in t (every pose / offset below is a pure function of t):
//   drift     (row 2)  a ship drifts away from the spiral (translation along the outward direction, ease-in) and the rope it was tied to goes SLACK (the neighbour end drops into the sea, the rope trails)
//   handRope  (row 3)  a rope line from the hero's HAND (a marker on the R6 right arm, the shoulder pivot rotates it toward the rope) to his sister's ship
//   toddler   (row 6)  the TODDLER (R6 child, scale .55, catalog pieces, cast/searope.json) at the rail tugging a TAUT rope to the neighbour ship
//   cheer     (row 7)  families cheering on the neighbour deck: real cast (KID01-03, TODDLER, crew) with the crowd emote CHEER (arms up, small jumps, per-actor phase), a taut rope tied between the ships
//   blind     (row 10) BLINDFOLDED kids: KID01-03 (child-scale crew ~0.8) with the existing blindfold (avatar-style/extras-sea.js) tying
//   hammock   (row 18) the hero LYING in the hammock: root pitch -90° (rigid: every R6 joint stays intact), the body laid along the hammock's long axis on its canvas (ray down onto the sling)
// A state is applied with SEA.pieces.set(name) (one at a time; set() restores every actor first). NO stand-ins: a piece whose actor / prop / spot is missing is REPORTED in SEA.pieces.errors, never faked.
import {samplePose, applyPoseSample} from '../engine/poses.js';

const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => (x = clamp(x), x * x * (3 - 2 * x));
export const PRESETS = {
  none: {},
  drift: {drift: {t0: 0, dur: 4.6, dist: 220, release: .3}},
  handRope: {hold: {actor: 'HERO', to: 'SISTER', slack: .35}},
  toddler: {tug: {actor: 'TODDLER', slack: .04}},
  cheer: {cheer: {ids: ['KID01', 'KID02', 'KID03', 'TODDLER', 'CREW10', 'CREW11'], slack: .12}},
  blind: {blind: ['KID01', 'KID02', 'KID03']},
  hammock: {lie: {actor: 'HERO'}},
};
// ---- pure ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// drift: offset 0..dist along the outward direction, ease-in (a ship that slips its tie starts slowly)
export const driftK = (t, d) => { const u = clamp((t - (d.t0 ?? 0)) / (d.dur ?? 6)); return u * u * (3 - 2 * u) * .5 + u * u * u * .5; };
export const driftOffset = (t, d, dir) => { const k = driftK(t, d) * (d.dist ?? 170); return [dir[0] * k, 0, dir[1] * k]; };
// the rope of the drift: taut until `release` (fraction of the drift), then its neighbour end falls (0 → 1 over .35 of the drift) and the slack goes to 1
export const dropK = (t, d) => sm((driftK(t, d) - (d.release ?? .3)) / .35);
export const ropeSlackAt = (t, d) => dropK(t, d);
const blank = () => ({pivots: {head: [0, 0, 0], leftShoulder: [0, 0, 0], rightShoulder: [0, 0, 0], leftHip: [0, 0, 0], rightHip: [0, 0, 0]}, root: {dx: 0, dy: 0, dz: 0, lean: 0, roll: 0, yaw: 0}});
const make = (piv = {}, root = {}) => { const s = blank(); Object.assign(s.pivots, piv); Object.assign(s.root, root); return s; };
// crowd emote CHEER: arms up (a little pumping), small jumps (|sin|), the head tips back; ph = per-actor phase (seconds), rate = jumps / s
export const cheerPose = (t, ph = 0, rate = 1.5) => { const x = 2 * PI * (t * rate + ph), j = Math.abs(Math.sin(x)), p = .22 * Math.sin(2 * x);
  return make({leftShoulder: [-2.75 + p, 0, -.22], rightShoulder: [-2.75 - p, 0, .22], leftHip: [-.1 * j, 0, 0], rightHip: [.1 * j, 0, 0], head: [-.14, 0, 0]}, {dy: .55 * j}); };
// tugging a rope: arms forward gripping, the body leaning back, a pull every ~.9 s
export const tugPose = (t, ph = 0) => { const x = 2 * PI * (t / .9 + ph), p = .5 + .5 * Math.sin(x);
  return make({leftShoulder: [-1.25 - .12 * p, 0, -.08], rightShoulder: [-1.25 - .12 * p, 0, .08], leftHip: [.25, 0, 0], rightHip: [-.2, 0, 0], head: [.05, 0, 0]}, {lean: -.2 - .06 * p, dy: 0}); };
// holding a rope: the right arm forward (toward the rope), the left at the side; a calm sway
export const holdPose = (t) => make({rightShoulder: [-1.05 + .03 * Math.sin(t * 1.7), 0, -.12], leftShoulder: [.1, 0, -.06], head: [.02, 0, 0]}, {});
// blindfolded knot tying: both arms forward, hands working at chest height
export const tiePose = (t, ph = 0) => { const x = t * 3.1 + ph * 6.28; return make({leftShoulder: [-1.2 + .08 * Math.sin(x), 0, -.1], rightShoulder: [-1.2 + .08 * Math.sin(x + 1.7), 0, .1], head: [.12, 0, 0]}, {}); };
// LIE (the hammock): the whole body pitches -90° as ONE rigid root (lean about X in the 'YXZ' order of applyPoseSample): every R6 joint stays exactly as built; a relaxed arm / leg set on top (small angles)
export const liePose = (t = 0) => make({rightShoulder: [-.3, 0, .35], leftShoulder: [.1, 0, -.2], leftHip: [.04, 0, -.04], rightHip: [-.03, 0, .05], head: [.1 * Math.sin(t * .5) * .1, 0, 0]}, {lean: -PI / 2, dy: 0});

// ---- mount ----------------------------------------------------------------------------------------------------------------------------------------------------------------
export async function mountPieces(T, FX, SEA, spec) {
  const C = FX.core, cfg = spec.seaPieces; if (!cfg) return null;
  const {openSpotGrid} = await import('./seagate.js'), {createKnot} = await import('./knots.js'), {ACCESSORIES_SEA} = await import('../avatar-style/extras-sea.js');
  const P = {errors: [], state: null, report: {}}; SEA.pieces = P;
  const actors = () => SEA.cast?.actors ?? {}, moved = new Map(), ropes = [], marks = new Map(), extraObjs = [];
  const err = m => { if (!P.errors.includes(m)) P.errors.push(m); };
  const shipOf = k => (k === 'nb' ? C.nb : C.hero);
  // restore every actor moved by a state (parent, position, rotation, visibility, pose = idle) + hide the ropes / blindfolds
  const reset = () => { for (const [id, h] of moved) { const a = actors()[id]; if (!a) continue; h.parent.add(a.root); a.root.position.copy(h.pos); a.root.rotation.set(0, h.ry, 0); a.root.visible = h.visible; applyPoseSample(a, samplePose('idle', 0), {position: h.pos.toArray(), yaw: h.ry}); a.root.position.copy(h.pos); a.root.rotation.set(0, h.ry, 0); }
    moved.clear(); for (const r of ropes) r.g.visible = false; for (const o of extraObjs.splice(0)) o.parent?.remove(o); if (P.drift) P.drift.ship.at = P.drift.at0.slice(); P.live = null; P.drift = null; };
  const remember = (id) => { const a = actors()[id]; if (!a) { err('piece: no actor ' + id); return null; } if (!moved.has(id)) moved.set(id, {parent: a.root.parent, pos: a.root.position.clone(), ry: a.root.rotation.y, visible: a.root.visible}); return a; };
  // a rope between two world points (one mesh per rope, rewritten in place by update): spec.a / spec.b are the live arrays of the knot kit
  const rope = (i, o = {}) => { let r = ropes[i]; if (!r) { const sp = {rope: true, a: [0, 0, 0], b: [1, 0, 0], slack: .3, sag: 6, r: .2, samples: 48}; r = ropes[i] = {sp, g: createKnot(T, sp, {patch: m => C.OC.patch(m)})}; r.g.userData.live = true; r.g.name = 'piece_rope' + i; r.g.traverse(q => { if (q.isMesh) q.frustumCulled = false; }); C.scene.add(r.g); }
    r.g.visible = true; Object.assign(r.sp, o); return r; };
  const setRope = (r, a, b, slack, t) => { r.sp.a = a; r.sp.b = b; r.sp.slack = slack; r.sp.sag = Math.max(1.2, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * .09); r.g.userData.setT(t); };
  // open deck spots of a ship, nearest the rail that faces the other ship first (spaced >= `gap` studs); each a figFits result
  const spotsOn = (S, other, n, {gap = 2.6, vs = [.5, .42, .58, .34, .66, .26, .18, 0], us = [0, .1, -.1, .2, -.2, .3, -.3, .4, -.4, .5, -.5]} = {}) => { const side = Math.sign(S.group.worldToLocal(other.group.position.clone()).x) || 1, out = [];
    for (const v of vs) for (const u of us) { if (out.length >= n) break; const [x, z] = S.md.xz(u, side * v), q = C.figFits(S.md, x, z, 0); if (!q || out.some(o => Math.hypot(o.x - q.x, o.z - q.z) < gap)) continue; if (openSpotGrid((xx, zz, y0, y1) => C.blocked(S.md, xx, zz, y0, y1), q.x, q.y, q.z, {top: 7})) out.push({...q, side}); }
    return out; };
  const yawToward = (parent, from, toWorld) => { const l = parent.worldToLocal(toWorld.clone()); return Math.atan2(l.x - from.x, l.z - from.z); };
  const mark = (id, side) => { const k = id + side; if (marks.has(k)) return marks.get(k); const a = actors()[id], piv = a?.pivots?.[side + 'Shoulder']; if (!piv) return null; const o = new T.Object3D(); o.position.set(0, -1.85, 0); piv.add(o); marks.set(k, o); return o; };   // the hand of an R6 arm (arm = 2 studs below the shoulder pivot)
  const handW = (id, side) => { const o = mark(id, side); return o ? o.getWorldPosition(new T.Vector3()).toArray() : null; };
  const railPt = (S, from) => { const side = Math.sign(S.group.worldToLocal(from.clone()).x) || 1, r = C.railAt(S.md, 0, side); const lp = r ? new T.Vector3(r.x, r.y ?? S.md.deckY + 2.8, r.z) : new T.Vector3(side * 5, S.md.deckY + 2.8, 0); return S.group.localToWorld(lp).toArray(); };

  P.ropeRoot = () => (ropes[0]?.g.visible ? ropes[0].g : null);   // the piece rope as a shot subject ('piece:rope')
  P.set = name => { reset(); P.state = name; const d = PRESETS[name]; if (!d) { err('piece: unknown state ' + name); return P; }
    if (d.drift) { const out = C.ships.filter(s => s !== C.hero && s !== C.nb); if (!out.length) { err('drift: no other ship'); return P; }
      const cen = C.ships.reduce((a, s) => a.add(s.group.position.clone()), new T.Vector3()).multiplyScalar(1 / C.ships.length);
      const far = out.reduce((a, s) => (s.group.position.distanceTo(cen) > a.group.position.distanceTo(cen) ? s : a)), dir = [far.group.position.x - cen.x, far.group.position.z - cen.z], L = Math.hypot(...dir) || 1;
      const near = C.ships.filter(s => s !== far).reduce((a, s) => (s.group.position.distanceTo(far.group.position) < a.group.position.distanceTo(far.group.position) ? s : a));
      P.drift = {d: d.drift, ship: far, near, dir: [dir[0] / L, dir[1] / L], at0: far.at.slice()}; }
    if (d.hold) { const a = remember(d.hold.actor), s = actors()[d.hold.to]; if (!a || !s) return P; const cr = C.hero.crew.find(c => c.id === d.hold.actor); P.live = {kind: 'hold', id: d.hold.actor, to: d.hold.to, slack: d.hold.slack, home: a.root.position.clone(), parent: a.root.parent, cr}; mark(d.hold.actor, 'right'); }
    if (d.tug) { const a = remember(d.tug.actor); if (!a) return P; const sp = spotsOn(C.hero, C.nb, 1, {gap: 2.6}); if (!sp.length) { err('toddler: no open rail spot on the hero deck'); return P; } a.root.visible = true; C.hero.group.add(a.root);
      P.live = {kind: 'tug', id: d.tug.actor, spot: sp[0], slack: d.tug.slack}; mark(d.tug.actor, 'right'); }
    if (d.cheer) { const ids = d.cheer.ids, sp = spotsOn(C.nb, C.hero, ids.length, {gap: 2.3}); if (sp.length < ids.length) err(`cheer: only ${sp.length} of ${ids.length} open spots on the neighbour deck`);
      P.live = {kind: 'cheer', slack: d.cheer.slack, who: ids.slice(0, sp.length).map((id, i) => { const a = remember(id); if (!a) return null; C.nb.group.add(a.root); a.root.visible = true; return {id, spot: sp[i]}; }).filter(Boolean)}; }
    if (d.blind) { const sp = spotsOn(C.hero, C.nb, d.blind.length, {gap: 2.8, vs: [0, .12, -.12, .24, -.24, .36, -.36, .48, -.48], us: [.05, -.05, .15, -.15, .25, -.25, .35, -.35, .45, -.45]}); if (sp.length < d.blind.length) err(`blind: only ${sp.length} of ${d.blind.length} open spots`);
      P.live = {kind: 'blind', who: d.blind.slice(0, sp.length).map((id, i) => { const a = remember(id); if (!a) return null; C.hero.group.add(a.root); a.root.visible = true; const bf = ACCESSORIES_SEA.blindfold({r: .67, h: .4}); bf.position.set(0, 4.6 - .66, 0); bf.name = 'piece_blindfold'; bf.traverse(o => { if (o.isMesh) { C.OC.patch(o.material); o.frustumCulled = false; } }); a.root.add(bf); extraObjs.push(bf); return {id, spot: sp[i]}; }).filter(Boolean)}; }
    if (d.lie) { const a = remember(d.lie.actor), hg = C.scene.getObjectByName('deck_hammock'); if (!a) return P; if (!hg) { err('hammock: no deck_hammock prop in the scene'); return P; }
      hg.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(hg), c = bb.getCenter(new T.Vector3()), rc = new T.Raycaster(); rc.set(new T.Vector3(c.x, bb.max.y + 6, c.z), new T.Vector3(0, -1, 0)); rc.far = 30; const meshes = []; hg.traverse(o => { if (o.isMesh && o.geometry?.type !== 'CylinderGeometry') meshes.push(o); });
      const hit = rc.intersectObjects(meshes, false)[0]; if (!hit) { err('hammock: no canvas under the centre (ray down hit nothing)'); return P; }
      P.live = {kind: 'lie', id: d.lie.actor, hg, surfaceW: hit.point.clone(), centreW: c.clone()}; a.root.visible = true; }
    return P; };
  // the per-t update (after C.placeShips): drift offset, actor poses, rope endpoints. Pure in (state, t).
  P.update = t => { const L = P.live, D = P.drift;
    if (D) { const off = driftOffset(t, D.d, D.dir);   // the ship itself was moved BEFORE the placement (its .at), so its hull, lanterns and the neighbours' ropes follow
      const pf = D.ship.group.position, pn = D.near.group.position, u = new T.Vector3(pn.x - pf.x, 0, pn.z - pf.z).normalize(), k = dropK(t, D.d), r = rope(0), up = D.ship.md?.deckY ?? 6;
      const aFar = [pf.x + u.x * 5, pf.y + up + 2.5, pf.z + u.z * 5], aNear = [pn.x - u.x * 5, pn.y + (D.near.md?.deckY ?? 6) + 2.5, pn.z - u.z * 5];
      const end = [aNear[0] + (aFar[0] - aNear[0]) * .45 * k, aNear[1] * (1 - k) + (pf.y + .5) * k, aNear[2] + (aFar[2] - aNear[2]) * .45 * k]; setRope(r, aFar, end, ropeSlackAt(t, D.d) * .9 + .06, t); P.report.drift = {k: +k.toFixed(3), offset: +Math.hypot(off[0], off[2]).toFixed(1), slack: +ropeSlackAt(t, D.d).toFixed(2)}; }
    if (!L) return;
    const put = (id, sp, ry, sample, parent) => { const a = actors()[id]; if (!a) return; applyPoseSample(a, sample, {position: [sp.x, sp.y, sp.z], yaw: ry}); a.root.updateMatrixWorld(true); };
    if (L.kind === 'hold') { const a = actors()[L.id], sis = actors()[L.to]; if (!a || !sis) return; const hp = L.home, ry = yawToward(L.parent, hp, sis.root.getWorldPosition(new T.Vector3())); put(L.id, hp, ry, holdPose(t)); L.cr && (L.cr.x = hp.x);
      const hw = handW(L.id, 'right'), sp = sis.root.getWorldPosition(new T.Vector3()), hv = a.root.getWorldPosition(new T.Vector3()), dir = sp.clone().sub(hv).setY(0).normalize(), b = [sp.x - dir.x * 1.6, sp.y + 3.0 * (sis.root.scale.y || 1), sp.z - dir.z * 1.6];
      if (hw) { setRope(rope(0), hw, b, L.slack, t); P.report.hold = {hand: hw.map(x => +x.toFixed(1)), to: b.map(x => +x.toFixed(1))}; } else err('hold: no hand marker'); }
    if (L.kind === 'tug') { const a = actors()[L.id]; if (!a) return; const ry = yawToward(C.hero.group, L.spot, C.nb.group.getWorldPosition(new T.Vector3())); put(L.id, L.spot, ry, tugPose(t)); const hw = handW(L.id, 'right'); if (hw) setRope(rope(0), hw, railPt(C.nb, C.hero.group.getWorldPosition(new T.Vector3())), L.slack, t); }
    if (L.kind === 'cheer') { L.who.forEach(({id, spot}, i) => put(id, spot, spot.side * PI / 2 - spot.side * .3 + .15 * i * (i % 2 ? 1 : -1), cheerPose(t, i * .27 + .1 * (i % 3), 1.3 + .1 * (i % 4))));
      const aW = railPt(C.hero, C.nb.group.getWorldPosition(new T.Vector3())), bW = railPt(C.nb, C.hero.group.getWorldPosition(new T.Vector3())); setRope(rope(0), aW, bW, L.slack, t); }
    if (L.kind === 'blind') L.who.forEach(({id, spot}, i) => put(id, spot, PI + (i - 1) * .35, tiePose(t, i * .3)));
    if (L.kind === 'lie') { const a = actors()[L.id]; if (!a) return; const hg = L.hg, th = hg.rotation.y, psi = th - PI / 2, ax = [Math.cos(th), 0, -Math.sin(th)], sc = a.root.scale.y || 1, parent = a.root.parent, lenB = 5.2 * sc, ctr = L.centreW;
      // the hero's origin = feet: the body extends along the yaw frame's -z for lenB → feet = centre - axis * lenB / 2; y: the back (local z = -.5) on the canvas
      const feetW = new T.Vector3(ctr.x - ax[0] * lenB / 2, L.surfaceW.y + .5 * sc, ctr.z - ax[2] * lenB / 2), fl = parent.worldToLocal(feetW.clone()); put(L.id, fl, psi, liePose(t)); P.report.lie = {feet: fl.toArray().map(x => +x.toFixed(2)), yaw: +psi.toFixed(3)}; } };
  // C.placeShips is called from every draw path with the time t: the pieces follow it (opt-in wrapper, idempotent: placeShips re-places every ship from t each call). The drifting ship's .at is moved BEFORE the
  // placement (hull + lanterns + LOD follow); its own fleet ropes (instances j * 8 .. j * 8 + 7 of C.ropeMesh) are zero-scaled AFTER it: the tie is replaced by the slack rope of this piece
  const ZERO = new T.Matrix4().makeScale(0, 0, 0), SEG = 8, hideRopes = ship => { C.ropeEnds.forEach((e, j) => { if (e.A === ship || e.B === ship) for (let q = 0; q < SEG; q++) C.ropeMesh.setMatrixAt(j * SEG + q, ZERO); }); C.ropeMesh.instanceMatrix.needsUpdate = true; };
  const orig = C.placeShips.bind(C); C.placeShips = (t, o) => { const D = P.drift; if (D) { const off = driftOffset(t, D.d, D.dir); D.ship.at = [D.at0[0] + off[0], D.at0[1] + off[2]]; }
    const r = orig(t, o); if (D) hideRopes(D.ship); if (P.state && P.state !== 'none') P.update(t); return r; };
  return P;
}
